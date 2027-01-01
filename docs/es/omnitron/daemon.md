---
sidebar_position: 4
id: "es/omnitron/daemon"
slug: "/es/docs/omnitron/daemon"
title: "Demonio"
description: "El supervisor de larga ejecución: su ciclo de vida, estado y superficie RPC."
locale: "es"
canonicalId: "omnitron/daemon"
canonicalSha256: "9d0443788e1eede7"
---

# Demonio {#daemon}

El backend atiende a la CLI, a Console y a la malla. En el modo acoplado
predeterminado también gestiona los procesos de aplicación. La ejecución residente
opcional mantiene esos procesos en un propietario independiente para que el backend
pueda reemplazarse sin reiniciarlos. Consulta [reemplazo del backend](./backend-handoff.md)
para conocer la ventana de mantenimiento inicial, los entornos compatibles, la
validación de artefactos y la recuperación.

El ciclo de vida siguiente describe el modo acoplado. En el modo residente, la
retirada del backend conserva al propietario; un apagado explícito sigue deteniendo
las aplicaciones.

Verificado respecto a `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — clase principal del demonio
- `daemon.rpc-service.ts` — servicio expuesto a Netron
- `daemon.module.ts` — cableado del módulo de Titan
- `daemon-client.ts` — cliente RPC tipado (usado por la CLI)
- `daemon-entry.ts` — punto de entrada independiente
- `daemon-scheduler.ts` — programador de tareas periódicas
- `pid-manager.ts` — bloqueo mediante archivo PID y barrido de actividad
- `daemon-state-store.service.ts` — almacenamiento transaccional de estado en SQLite
- `state-store.ts` — instantáneas de aplicaciones e intención de ejecución
- `execution-owner.ts` — propietario independiente de aplicaciones
- `backend-supervisor.ts` — guardián del backend
- `backend-upgrade.ts` — traspaso validado del backend
:::

## Ciclo de vida {#lifecycle}

```mermaid
sequenceDiagram
  participant Init as omnitron up
  participant PM as PID manager
  participant SS as State store
  participant N as Netron bus
  participant SVC as RPC services
  participant Orch as Orchestrator
  participant Apps

  Init->>PM: acquire ~/.omnitron/daemon.pid
  alt lock held by live process
    PM-->>Init: error — already running
    Init->>Init: exit 1
  end
  Init->>SS: open durable state and project registry
  Init->>Init: register cleanup before signal handlers
  Init->>N: bind Unix socket + [TCP / HTTP]
  Init->>SVC: register all services
  Init->>Orch: read registered projects and enabled stacks
  loop per enabled stack
    Orch->>Apps: resume selected release or development configuration
  end
  Init-->>Init: ready
  Note over Init: serve indefinitely
  Note over Init: SIGTERM
  Init->>Init: cancel remaining startup steps, join in-flight work
  Init->>Orch: stopAll (coupled mode)
  Init->>SS: persist final state
  Init->>PM: release lock
  Init->>Init: exit 0
```

## Arranque y diagnóstico de nodos {#startup-and-node-diagnostics}

Un maestro prepara su base de datos del plano de control antes de que Titan
inicialice los proveedores de forma temprana. La CLI en primer plano, la CLI
desacoplada y la supervisión nativa comparten esta ruta. Una variable
`OMNITRON_DATABASE_URL` configurada utiliza la base de datos proporcionada sin
crear un contenedor local de PostgreSQL. `--no-infra` omite el aprovisionamiento
con Docker, pero aun así inicializa el esquema del maestro mediante el ejecutor
compartido de migraciones de Kysera. Un esclavo mantiene su ciclo de vida en
SQLite y no se conecta a PostgreSQL.

Durante el traspaso del backend, esta etapa solo verifica la compatibilidad del
esquema; no aprovisiona ni migra. Los fallos de base de datos o migración detienen
el arranque antes de reclamar el propietario residente o publicar listeners,
conservando la causa concreta en el diagnóstico de arranque. Prepara los cambios
de esquema antes de reemplazar un backend.

`omnitron up` lanza un demonio desacoplado y libera tanto las referencias del
proceso hijo como las del bucle de eventos IPC. La CLI finaliza tras sus
comprobaciones de disponibilidad mientras el demonio sigue ejecutándose. La salida
`stderr` del arranque se añade al registro de arranque informado por el comando,
incluidos los fallos ocurridos antes de que el RPC esté disponible.

La API de nodos expone `getNodeDaemonStatus`, `getNodeDaemonHealth` y
`getNodeDaemonMetrics` para cada nodo registrado. Las solicitudes locales utilizan
los mismos lectores de demonio en vivo que la CLI; las solicitudes remotas
utilizan la malla autenticada. `reachable: false` incluye el motivo del fallo y
ninguna respuesta. No constituye un veredicto de estado de salud, y un fallo
remoto nunca recurre a los datos del nodo local.

### Apagado durante el arranque {#shutdown-during-startup}

El demonio registra la limpieza antes de que Titan instale sus manejadores de
señales. Si llega `SIGTERM` o `SIGINT` durante el arranque, deja de iniciar nuevas
fases de arranque y stacks habilitados. La primera tarea de apagado de Titan espera
a la operación de arranque en curso y a cualquier lanzamiento o reinicio en curso
del monitor de salud antes de que la limpieza cierre sus recursos. El tiempo límite
de apagado existente de Titan sigue aplicándose: una operación que no pueda
finalizar se informa como un fallo de apagado, no como una limpieza exitosa.

Un arranque interrumpido no anuncia `daemon.started` ni la disponibilidad de un
backend de reemplazo. El diagnóstico de arranque sigue siendo un error si una
operación real falló mientras el apagado estaba pendiente. Las aplicaciones de un
propietario residente continúan ejecutándose cuando solo termina su backend; un
`omnitron down` explícito sigue solicitando el apagado de las aplicaciones. La
monitorización del bucle de eventos y el manejador de señales de recarga se
liberan junto con el backend.

## Gestor de PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Gestiona el archivo de bloqueo del demonio `~/.omnitron/daemon.pid`. Responsabilidades:

- **Adquisición** al arrancar: escribe `process.pid` en el archivo con una
  apertura exclusiva. Si el archivo existe y el PID que contiene sigue vivo,
  aborta.
- **Verificación de firma.** El archivo PID registra `${process.pid}\n${process.argv[1]}\n`
  (PID más la ruta del script de punto de entrada, `PidManager.currentSignature()`).
  Antes de enviar señales a un proceso en ejecución (`SIGTERM`/`SIGKILL`),
  `PidManager` verifica el tiempo de vida del proceso en el sistema operativo en
  vivo (`readProcessLifetime(pid)`) para no enviar nunca una señal por error a un
  PID reciclado.
- **Limpieza bajo demanda de bloqueos obsoletos.** `cleanupStale(socketPath)`
  comprueba la actividad y la accesibilidad del socket bajo demanda (como durante
  `omnitron up` y `awaitExit`) y reclama el bloqueo si su titular anterior falló
  sin liberarlo.
- **Liberación** en `SIGTERM` / `SIGINT` / salida normal.

Cuando `omnitron up` informa "daemon already running", esta es la comprobación que
se activó.

## Almacén de estado — `state-store.ts` {#state-store--state-storets}

Persiste la intención del demonio en una fila clave/valor **respaldada por SQLite**
(`DaemonStateStore`, clave de `state_kv` `orchestrator:persisted-state`) ubicada
junto a las demás superficies de estado del demonio (bloqueo PID, registro de
proyectos, registro de nodos, índice de copias de seguridad). Las transacciones en
modo WAL de SQLite eliminan el riesgo de escritura parcial frente al que protegía
la receta heredada de JSON con `fsync` + renombrado atómico. Las escrituras se
serializan mediante una cadena interna de promesas para que las llamadas
consecutivas a `save()` nunca se intercalen; los llamadores utilizan una API
síncrona y la escritura real se espera en segundo plano.

Cada entrada de aplicación persistida registra `name`, `pid`, `status`, `mode`
(`classic` | `bootstrap`), `startedAt`, `restarts` y `port`:

| Modo        | Cuándo                                                        | Disposición                                            |
| ----------- | ------------------------------------------------------------- | ------------------------------------------------------ |
| `classic`   | La app se lanzó mediante el lanzador clásico (fork único)     | Un PID + estado por aplicación                         |
| `bootstrap` | La app se lanzó mediante el supervisor PM (por proceso)       | PID + estado por proceso, la app padre agrega          |

**Migración heredada.** En el primer arranque del código respaldado por SQLite,
si existe un `~/.omnitron/state.json` antiguo se lee una vez, se migra a la fila
de SQLite y se desvincula. Después de eso, el archivo JSON no vuelve a aparecer.

El estado se persiste en cada transición de estado (inicio, detención, caída,
reinicio). Una caída del propio demonio deja la fila en un estado coherente: en
el siguiente arranque, el demonio se rehidrata y relanza lo que estaba en ejecución.

### Permisos de archivo y bloqueos de SQLite {#file-permissions-and-sqlite-locks}

El estado, los certificados de recuperación y el diario de registros utilizan
directorios (`0700`) y archivos (`0600`) exclusivos del propietario en sistemas
POSIX. Las comprobaciones de permisos sobre una base de datos SQLite abierta
inspeccionan los metadatos sin abrir ni cerrar otro descriptor. Cerrar cualquier
descriptor para el mismo inodo puede cancelar los bloqueos de SQLite del proceso,
incluso cuando el descriptor se abrió únicamente para restringir permisos
([guía de bloqueo de SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Si es necesario reparar los permisos existentes, Omnitron realiza la operación sin
seguimiento de enlaces y con comprobación de propietario en un proceso Node
independiente de corta duración y verifica el resultado. Las bases de datos que ya
son privadas no necesitan ningún subproceso. Se rechazan los enlaces simbólicos y
los enlaces duros adicionales. La protección equivalente en Windows depende de las
ACL del sistema operativo; los modos POSIX no establecen control de acceso en
Windows.

Usa la API de copia de seguridad en línea de SQLite para bases de datos activas.
No copies, reemplaces ni elimines los archivos WAL/SHM de una base de datos
activa. Un estado de recuperación mantenido en memoria no es evidencia suficiente
para la activación: las transiciones de esquema requieren un certificado actual y
legible de forma duradera que identifique al backend y al propietario en
ejecución. `pnpm --filter @omnitron-dev/omnitron test:private-storage` comprueba la
exclusión de escritores entre procesos, los lectores repetidos, la visibilidad
confirmada y los permisos de archivo frente al entorno de ejecución compilado; la
compilación de CI lo ejecuta antes de aceptar cambios. Los planificadores por lotes
de confianza que usan [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs)
aplican los mismos invariantes `0700`/`0600` de enlace único más el modo defensivo
de SQLite (`enableDefensive`).

## Programador del demonio — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Un pequeño conjunto de trabajos periódicos registrados en `titan-scheduler` y
vinculados al ciclo de vida del demonio. `registerDaemonJobs()` conecta:

| Trabajo              | Cadencia                                         | Notas                                        |
| -------------------- | ------------------------------------------------ | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (5 s por defecto)  | Sondea el estado de las apps y registra mediante `titan-metrics` (en maestros gestionados con `storageRoots` virtuales, controlado por [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)) |
| `log-rotation`       | 60 s                                             | `LogManager.checkRotation`                   |
| `session-cleanup`    | 5 min                                            | Solo maestro (requiere el servicio de autenticación / PG) |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (15 s por defecto) | Maestro y esclavo (se ejecuta inmediatamente en la admisión y luego según `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (15 s por defecto) | Solo maestro (requiere PG)                |

Los trabajos exclusivos del maestro se omiten en una configuración independiente de
un solo nodo donde los servicios de autenticación, alertas o flota no están
conectados.

## Configuración del daemon {#daemon-configuration}

La propia configuración del daemon (no la configuración del proyecto / ecosistema) reside en
el objeto `DEFAULT_DAEMON_CONFIG`; la mayoría de los operadores nunca la
tocan. Valores:

| Campo                                | Valor predeterminado                            |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                       |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                         |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file` (bóveda activa en SQLite `daemon-state.db`) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (ruta de importación heredada) |
| `healthMonitor.intervalMs`           | `60 000` (1/min)                                |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (historial de disponibilidad)              |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 h por segmento de barra)       |

Sobrescribe estos valores mediante flags de CLI en `omnitron up` o mediante el archivo de
configuración del daemon (avanzado; no forma parte de la configuración del ecosistema
del proyecto).

### Límites de solicitudes de la Console {#console-request-limits}

El daemon comparte un único limitador de Netron entre HTTP y WebSocket. Configura `requestRateLimit` en los ajustes del daemon. Sus valores predeterminados son 3000 solicitudes por cliente y 6000 en total por ventana de 60 segundos. Cambiar de transporte o abrir otra pestaña consume el mismo cupo. El ajuste heredado `httpRateLimit` cubre ambos listeners. Si existen ambos ajustes, `requestRateLimit` tiene prioridad.

La puerta de enlace de Console sobrescribe `X-Forwarded-For` y `X-Real-IP` en HTTP y WebSocket. Con el valor predeterminado `trustProxy: false`, los clientes detrás del mismo proxy comparten el cupo de su dirección de socket. Establece `trustProxy: true` solo cuando el acceso a los listeners ascendentes esté restringido a ese proxy de confianza. El socket Unix administrativo local tiene su propio límite de acceso a nivel de sistema operativo. [Presupuestos de solicitudes de Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Superficie RPC — Servicio `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

El daemon registra `@Service({ name: 'OmnitronDaemon' })` en
el bus de Netron. Verificado a partir de
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/src/daemon/daemon.rpc-service.ts).

El daemon comprueba estos roles en cada solicitud.

| Rol          | Miembros                             | Métodos                                                                 |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Lectura del plano de control | `viewer`, `operator`, `admin`, `service_role` autenticado | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Operación del plano de control | `operator`, `admin`, `service_role` autenticado | `getEnv` (valores censurados), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | solo `admin`                         | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anónimo      | cualquiera con acceso al socket      | `ping` (allowAnonymous) |

### Métodos, por intención {#methods-by-intent}

#### Ciclo de vida de aplicaciones (`operator`) {#app-lifecycle-operator}

| Método                                                          | Devuelve                         |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                                    | `ProcessInfoDto`                 |

`scale` requiere un proceso de pool declarado explícitamente y un entero seguro positivo.
Devuelve el `ProcessInfoDto` existente; lee `processes` para obtener las
`instances` observadas del pool seleccionado y `declaredInstances` sin cambios. El redimensionamiento dura hasta
el reinicio y deja habilitado el escalado automático. El propietario aplica los límites
configurados del pool y debe anunciar `processPoolResize@1`; un propietario anterior
rechaza la operación antes de realizar mutaciones. Esta capacidad opcional no impide una actualización del backend
cuando el propietario permanece sin cambios.

`restartAfterChange` es la operación automática de actualización de código fuente utilizada por el modo
watch del SDK. Proporciona el nombre canónico de la aplicación, la generación y la revisión de declaración
observadas en `getWatchStatus()`. El propietario de ejecución debe anunciar
`sourceRefresh@1`; rechaza enlaces obsoletos, la vigilancia deshabilitada y aplicaciones con versión fijada
antes de reiniciar. La respuesta es el
`SourceRefreshReceipt` exacto del propietario: `{ process, source }`. `process` confirma una nueva generación en línea;
`source` incluye esa misma generación con su `name`, `directory` y
`definitionRevision`. No debe sustituirse este acuse de recibo por una lectura de inventario posterior.
Una compilación exitosa por sí sola no demuestra que una aplicación
la haya cargado. Las sondas de salud de la aplicación siguen siendo independientes del recibo de actualización.

#### Inspección (`viewer`) {#inspection-viewer}

| Método                                                          | Devuelve                         |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto` (las entradas por aplicación incluyen `observedAt` opcional) |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Evidencia de artefactos instalados por aplicación |
| `getDependencyGraph({ name })`                                  | Objeto de grafo                  |
| `inspectSourceWatch({ name })` | La observación de código fuente actual de la aplicación y el último recibo del propietario |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspección de propietario y entorno {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` devuelve la
marca de compilación limpia del propietario observado. El nodo comprueba su concesión (lease) de controlador
activa. Para un propietario heredado, verifica el proceso supervisado y el entorno de ejecución sellado
antes de volver a comprobar la concesión. El sondeo normal de estado no realiza ningún escaneo en disco.
Consulta [admisión de versiones de aplicaciones](./releases.md#build-and-inspect).

`getEnv({ name })` devuelve valores de entorno censurados. `revealEnv({ name })`
requiere un administrador y entrega los valores en claro solo después de que la base de datos de auditoría
confirme la escritura. Un nodo sin almacenamiento de auditoría aún puede devolver valores censurados.

#### Control de vigilancia (`operator`) {#watch-control-operator}

| Método                                                          | Devuelve                         |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Mantiene en pausa la observación de una aplicación y devuelve su recibo |
| `resumeSourceWatch` | Restaura el registro identificado por ese recibo |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Administración (`admin`) {#admin-admin}

| Método                                                          | Devuelve                         |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Latido (anónimo) {#heartbeat-anonymous}

| Método                                                          | Devuelve                         |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Infraestructura RPC (`admin`) {#rpc-plumbing-admin}

| Método                                                          | Devuelve                         |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (lo que devuelva el método invocado) |

`exec` es el mecanismo a través del cual se enruta `omnitron exec api users findById u_42`.
Está **restringido a administradores**: invocar métodos arbitrarios en una
aplicación gestionada es una operación con privilegios.

## Flujo de autenticación {#auth-flow}

La autenticación está dividida intencionadamente entre transportes:

```mermaid
flowchart LR
  CLI[CLI command]
  Webapp[Webapp]
  Remote[Remote daemon]

  CLI -- Unix socket<br/>OS-level identity --> AuthBypass[implicit admin]
  Webapp -- HTTP + JWT --> JWT
  Remote -- TCP + JWT --> JWT

  JWT[Verify JWT<br/>read roles]
  JWT --> RoleCheck{Role enough<br/>for method?}
  RoleCheck -- yes --> Invoke[Run method]
  RoleCheck -- no --> Reject[403 / FORBIDDEN]
```

La omisión de autenticación en el socket Unix es **deliberada**: el modo de archivo `0o600`
implica que solo el UID del daemon puede abrirlo. Si el sistema operativo confía en ti para
escribir en el socket, el daemon confía en la solicitud. TCP y HTTP
siempre requieren JWT.

## Cliente del daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

La API de operador expone el cliente local tipado a través de
`@omnitron-dev/omnitron/operations`. Se conecta al socket Unix del propietario
del daemon y tiene la misma autoridad que la CLI local. Mantenlo en el host
del operador, no en código de navegador.

```typescript
import { createDaemonClient } from '@omnitron-dev/omnitron/operations';

const client = createDaemonClient();
try {
  await client.ping();
  await client.startApp({ name: 'api' });
  const metrics = await client.getMetrics({ name: 'api' });
  console.log(metrics);
} finally {
  await client.disconnect();
}
```

Los clientes TCP locales y de flota comparten la gestión del tiempo de vida de la conexión. Las
llamadas concurrentes comparten un único intento de conexión; los manejadores de servicio retenidos se reconectan tras
el reemplazo del backend. La conexión, la accesibilidad y el cierre tienen límites
separados. Una respuesta perdida en tránsito rechaza la llamada sin reintentarla.
`@omnitron-dev/omnitron/operations` también exporta `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning`, `compileCustomRoutes` y
`verifyLocalAssets` (`LocalAssetProof`) para automatización de hosts,
verificación de activos estáticos y comprobaciones de capacidades. Consulta
[clientes RPC de larga duración](./backend-handoff.md#long-lived-rpc-clients) antes
de actualizar una aplicación que retenga un cliente entre reemplazos de backend.

## Reinicio automático y backoff {#auto-restart-and-backoff}

Las aplicaciones heredan la configuración de `supervision` del ecosistema. Sobrescríbela para
una aplicación con `apps[].restartPolicy`. De forma predeterminada, pueden iniciarse hasta cinco
reinicios automáticos en una ventana móvil de 60 segundos. El primer reintento espera 1 s. Los
reintentos posteriores dentro de la misma ventana usan backoff exponencial de hasta 30 s.
Establece `maxRestarts: 0` o `enabled: false` en la política de reinicio de la aplicación para
deshabilitar los reintentos automáticos.

Si un script clásico agota sus reintentos y vuelve a fallar, el propietario lo marca como
`crashed`, emite `app:escalated` y espera diez minutos antes de intentarlo de nuevo
con un presupuesto renovado. Para los procesos hijos supervisados por Titan, un presupuesto agotado
finaliza la recuperación automática de ese hijo. Un fallo crítico de un hijo escala
a su supervisor.

Usa `omnitron stop <app>` durante el backoff o el periodo de enfriamiento para cancelar el lanzamiento
pendiente. La aplicación permanece detenida hasta que se solicite un nuevo inicio. Cuando esté lista, ejecuta
`omnitron start <app>`. Para un stack detenido, usa
`omnitron stack start <project> <stack>` para restaurar sus aplicaciones en conjunto.

## Escenarios de fallo {#failure-scenarios}

| Escenario                                 | Qué hace el daemon                                                |
| ----------------------------------------- | ----------------------------------------------------------------- |
| La aplicación clásica finaliza durante una detención solicitada | Marca la aplicación como detenida |
| La aplicación clásica finaliza de forma inesperada | Registra la salida y aplica la política de reinicio configurada |
| El proceso hijo se cuelga (sin latido)    | La sonda de salud falla; reinicia tras el periodo de gracia       |
| El propio daemon falla                    | systemd / launchd lo relanza; el estado persistido en SQLite se rehidrata |
| El PID del archivo de bloqueo está vivo pero el daemon se colgó | `omnitron kill` elimina por la fuerza el bloqueo |
| Dos `omnitron up` compiten                | El segundo pierde el bloqueo de PID; finaliza con error           |
| Fallo de almacenamiento al persistir el estado | Registra a nivel error; el estado en memoria continúa; el siguiente volcado reintenta |
| Disco lleno                               | La persistencia del estado + los registros fallan explícitamente  |
| Partición de clúster (cluster.enabled)    | El controlador particionado pierde su autoridad de arrendamiento en PostgreSQL y se degrada a seguidor; los workers rechazan operaciones sin fencing o con época obsoleta (consulta [Conmutación por error del clúster](./cluster.md#connectivity-loss-and-database-failover)) |

## Manual de operación {#operating-runbook}

| Objetivo                              | Comando                                          |
| ------------------------------------- | ------------------------------------------------ |
| ¿Está activo el daemon?               | `omnitron ping`                                  |
| ¿Qué se está ejecutando ahora mismo?  | `omnitron status` / `omnitron --json status`    |
| Forzar apagado                        | `omnitron down` (ordenado) o `omnitron kill` (forzado) |
| Aplicar una política de inicio del daemon modificada | Prepara y revisa un [reemplazo del backend](./backend-handoff.md), o programa un reinicio |
| Ver el titular del bloqueo            | `cat ~/.omnitron/daemon.pid`                     |
| Inspeccionar el estado de reemplazo/recuperación | `omnitron backend status` |

No elimines `daemon-state.db` para restablecer un proceso: almacena los registros de proyectos
y nodos, la bóveda cifrada de secretos (`state_kv`), la intención de ejecución y
el índice de copias de seguridad (cualquier archivo heredado `secrets.enc` se importa en `daemon-state.db`
y se elimina en la primera carga). Recupera estos almacenes únicamente desde una copia de seguridad verificada
con un plan revisado de pérdida de datos y reversión. Usa los comandos normales del ciclo de vida de aplicaciones y stacks
para los cambios de procesos.

## Antipatrones {#anti-patterns}

- **Editar a mano la base de datos de estado del daemon.** El estado persistido reside
  en una base de datos SQLite (`~/.omnitron/data/daemon-state.db`), no en un
  archivo JSON editable manualmente. El esquema puede evolucionar; si lo modificas directamente,
  corres el riesgo de romper el siguiente reinicio. Prefiere usar la CLI para
  impulsar los cambios de estado.
- **Ejecutar dos daemons sobre el mismo `~/.omnitron/`.** Compiten
  por el bloqueo. Múltiples daemons necesitan directorios home
  diferentes.
- **Exponer el puerto TCP sin un secreto JWT.** Cualquiera que alcance
  el puerto puede inspeccionar como mínimo, y operar / administrar con los roles
  predeterminados. Configura la autenticación antes de abrir el puerto `9700`.
- **Tratar `kill` como algo rutinario.** La terminación forzada omite el apagado
  ordenado: se pueden perder registros pendientes y los procesos hijos pueden
  reasignarse a init. Usa `down` primero.
- **Eliminar el archivo de bloqueo mientras el daemon está en ejecución.** Provoca
  un estado inconsistente en el que dos daemons pueden iniciarse posteriormente.

## Actualización de un runtime desde código fuente {#updating-a-source-runtime}

En modo acoplado, el daemon supervisa directamente los procesos de las aplicaciones. Reemplazarlo
requiere una ventana de mantenimiento controlada. Un propietario residente puede mantener las aplicaciones
en ejecución durante una actualización del backend. Comprueba el modo de ejecución reportado antes
de elegir el [procedimiento de traspaso](./backend-handoff.md).

1. Registra la compilación activa, los stacks habilitados, los estados de las aplicaciones y los ID de proceso
   de los nodos remotos. Guarda la configuración del daemon, la base de datos de cuentas, el registro de proyectos,
   las dependencias de ejecución y las compilaciones necesarias para la reversión. Preserva los volúmenes de datos
   persistentes y los registros de experimentos existentes.
2. Compila y valida la revisión objetivo por separado. Usa la versión exacta de
   `packageManager` del repositorio y prueba las dependencias nativas con el ejecutable de Node
   utilizado por el servicio instalado. Mantén el gestor de paquetes en una ruta permanente
   disponible para ese servicio.
3. Descarga el supervisor del sistema operativo antes de reemplazar una copia de trabajo supervisada. Espera a que se detengan
   los procesos de las aplicaciones en propiedad. Haz fast-forward en las copias de trabajo limpias e instala
   desde los archivos lockfile verificados; preserva otras ramas y la configuración local.
4. Instala el adaptador de cada aplicación desde código fuente y Titan desde su lockfile congelado.
   Deben resolver un único paquete físico de Titan. El daemon puede usar su propio
   SDK. Comprueba las capacidades del propietario activo al actualizar una instalación
   anterior. Los despliegues publicados usan sus artefactos de framework fijados.
5. Compila el daemon y la Console desde la misma revisión y luego restaura la supervisión del sistema operativo.
   Comprueba cada stack habilitado y sus procesos hijos frente a la línea base guardada.
   Que un daemon responda no significa que sus aplicaciones hayan terminado de iniciarse.
6. Recarga la Console y verifica los [controles de acceso](./access.md),
   la [identidad de host SSH y sesiones](./terminal.md), el estado de salud de las aplicaciones y los registros
   de auditoría. Confirma que los procesos de los nodos remotos permanecen sin cambios en una actualización local.

Mantén intactos los manifiestos de experimentos inmutables cuando sus árboles de paquetes registrados no estén
disponibles. Recupera el entorno original o crea un experimento registrado por separado;
cambiar hashes antiguos invalidaría su reproducibilidad.


### Traspaso de ejecución: límite de arquitectura {#execution-handoff-architecture-boundary}

En modo acoplado, el daemon de control es propietario de los supervisores de Titan PM, los canales
IPC de fork, los hilos worker y el enrutamiento de aplicaciones. Los workers de fork terminan al desconectarse el padre; el watchdog de muerte del padre
y el janitor de inicio en frío garantizan esa propiedad. Simplemente deshabilitar `stopAll` o
reutilizar PIDs perdería los workers en proceso o crearía procesos sin gestionar.

En modo residente, un propietario de ejecución supervisado por separado utiliza Titan PM para gestionar
los procesos de las aplicaciones, los hilos, la política de reinicio, la captura de registros, las métricas y el
registro de hijos entre reemplazos del backend. Omnitron
conserva la orquestación de proyectos y el RBAC, comunicándose mediante Netron RPC
local autenticado. Se deben verificar un socket privado y una identidad de host persistente
antes de que un controlador pueda conectarse; la mera existencia del PID no es prueba de identidad.

La transferencia de propiedad requiere una época de fencing monótona y un único escritor activo.
Prepara el nuevo controlador, concilia su configuración deseada con el registro real
del host y luego transfiere atómicamente el arrendamiento de escritor. Los comandos llevan la época
y la identidad de operación; el host rechaza escritores antiguos y deduplica los reintentos.
Una caída del controlador deja el trabajo existente supervisado, mientras que las nuevas mutaciones se detienen
hasta que se puedan verificar la autorización y la propiedad. La telemetría tiene un búfer
acotado y observable, y se reanuda con confirmaciones en lugar de perderse silenciosamente.

Usa el [procedimiento de traspaso del backend](./backend-handoff.md) para inspeccionar
las capacidades, preparar el candidato, cambiar de controlador y verificar la reversión. La migración de workers acoplados existentes requiere un reinicio controlado;
solo los workers que ya pertenecen al host de ejecución pueden sobrevivir a actualizaciones posteriores
del daemon de control. Los runtimes de aplicaciones inmutables y los registros de experimentos deben mantenerse
separados de las actualizaciones del controlador.

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — dónde encaja el daemon en
  el panorama general
- [Orquestador](./orchestrator.md) — aquello a lo que el daemon delega las aplicaciones
- [Referencia de servicios](./services-reference.md) — los 35 servicios RPC del daemon (36 incluyendo el `Health` importado, más `OmnitronPreservedDataOwner` local del host)
- [CLI](./cli.md) — cada comando que se comunica con este daemon
