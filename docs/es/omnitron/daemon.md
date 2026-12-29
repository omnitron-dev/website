---
sidebar_position: 4
id: "es/omnitron/daemon"
slug: "/es/docs/omnitron/daemon"
title: "Demonio"
description: "El supervisor de larga ejecución: su ciclo de vida, estado y superficie RPC."
locale: "es"
canonicalId: "omnitron/daemon"
canonicalSha256: "cfe593c26e9bbd78"
---

# Demonio {#daemon}

El backend da servicio a la CLI, la Console y la malla. En el modo acoplado
predeterminado también es propietario de los procesos de las aplicaciones. La
ejecución residente opcional mantiene esos procesos en un propietario separado
para poder reemplazar el backend sin reiniciarlo. Consulta
[reemplazo del backend](./backend-handoff.md) para conocer la ventana de
mantenimiento inicial, los entornos compatibles, la validación de artefactos y
la recuperación.

El ciclo de vida siguiente describe el modo acoplado. En el modo residente, la
retirada del backend preserva al propietario; un apagado explícito sigue
deteniendo las aplicaciones.

Verificado respecto a `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — clase principal del daemon
- `daemon.rpc-service.ts` — servicio orientado a Netron
- `daemon.module.ts` — cableado de módulos de Titan
- `daemon-client.ts` — cliente RPC tipado (usado por la CLI)
- `daemon-entry.ts` — punto de entrada independiente
- `daemon-scheduler.ts` — planificador de tareas periódicas
- `pid-manager.ts` — bloqueo mediante archivo PID y barrido de actividad
- `daemon-state-store.service.ts` — almacenamiento de estado transaccional en SQLite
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

Un nodo maestro prepara su base de datos del plano de control antes de que Titan
inicialice los proveedores de forma temprana. La CLI en primer plano, la CLI en
segundo plano y la supervisión nativa comparten esta ruta. Si se configura
`OMNITRON_DATABASE_URL`, se utiliza la base de datos proporcionada sin crear un
contenedor PostgreSQL local. `--no-infra` omite el aprovisionamiento con Docker,
pero sigue inicializando el esquema del maestro mediante el ejecutor de
migraciones compartido de Kysera. Un nodo esclavo mantiene su ciclo de vida en
SQLite y no se conecta a PostgreSQL.

Durante el traspaso del backend, esta etapa solo verifica la compatibilidad del
esquema; no aprovisiona ni migra. Los fallos de base de datos o de migración
detienen el arranque antes de reclamar el propietario residente o publicar los
listeners, preservando la causa concreta en el diagnóstico de arranque. Prepara
los cambios de esquema antes de reemplazar un backend.

`omnitron up` inicia un daemon desacoplado y libera tanto las referencias del
proceso hijo como las del bucle de eventos IPC. La CLI finaliza tras sus
comprobaciones de disponibilidad mientras el daemon sigue ejecutándose. La salida
stderr del arranque se añade al registro de arranque que reporta el comando,
incluidos los fallos ocurridos antes de que RPC esté disponible.

La API de Nodes expone `getNodeDaemonStatus`, `getNodeDaemonHealth` y
`getNodeDaemonMetrics` para cada nodo registrado. Las solicitudes locales usan
los mismos lectores en vivo del daemon que la CLI; las solicitudes remotas usan
la malla autenticada. `reachable: false` incluye el motivo del fallo y ninguna
respuesta. No es un veredicto de salud, y un fallo remoto nunca recurre a los
datos del nodo local.

### Apagado durante el arranque {#shutdown-during-startup}

El daemon registra la limpieza antes de que Titan instale sus manejadores de
señales. Si llega `SIGTERM` o `SIGINT` durante el arranque, deja de iniciar
nuevas fases de arranque y pilas habilitadas. La primera tarea de apagado de
Titan espera a que concluya la operación de arranque en curso y cualquier
lanzamiento o reinicio en vuelo del monitor de salud antes de que la limpieza
cierre sus recursos. El plazo límite de apagado existente de Titan sigue
aplicándose: una operación que no puede finalizar se reporta como un fallo de
apagado, no como una limpieza exitosa.

Un arranque interrumpido no anuncia `daemon.started` ni la disponibilidad de un
backend de reemplazo. El diagnóstico de arranque permanece como error si una
operación real falló mientras el apagado estaba pendiente. Las aplicaciones de un
propietario residente continúan ejecutándose cuando solo finaliza su backend;
`omnitron down` explícito sigue solicitando el apagado de las aplicaciones. La
monitorización del bucle de eventos y el manejador de la señal de recarga se
liberan junto con el backend.

## Gestor de PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Es propietario del archivo de bloqueo del daemon `~/.omnitron/daemon.pid`. Responsabilidades:

- **Adquirir** en el arranque: escribir `process.pid` en el archivo con una
  apertura exclusiva. Si el archivo existe y el PID que contiene sigue
  vivo, abortar.
- **Verificación de firma.** El archivo PID registra `${process.pid}\n${process.argv[1]}\n`
  (el PID más la ruta del script de punto de entrada, `PidManager.currentSignature()`).
  Antes de enviar una señal a un proceso en ejecución (`SIGTERM`/`SIGKILL`),
  `PidManager` verifica el tiempo de vida del proceso activo en el sistema
  operativo (`readProcessLifetime(pid)`) para no enviar nunca por error una señal
  a un PID reciclado.
- **Limpieza bajo demanda de bloqueos obsoletos.** `cleanupStale(socketPath)`
  comprueba la actividad del proceso y la accesibilidad del socket bajo demanda
  (por ejemplo, durante `omnitron up` y `awaitExit`) y reclama el bloqueo si su
  titular anterior sufrió un fallo sin liberarlo.
- **Liberar** ante `SIGTERM` / `SIGINT` / salida normal.

Cuando `omnitron up` informa "daemon already running", esta es la comprobación
que se activó.

## Almacén de estado — `state-store.ts` {#state-store--state-storets}

Persiste la intención del daemon en una fila clave/valor **respaldada por SQLite**
(`DaemonStateStore`, clave `orchestrator:persisted-state` en `state_kv`)
ubicada junto con el resto de las superficies de estado del daemon (bloqueo PID,
registro de proyectos, registro de nodos, índice de copias de seguridad). Las
transacciones en modo WAL de SQLite eliminan el riesgo de escritura parcial
contra el que protegía la antigua receta JSON de `fsync` + renombrado atómico.
Las escrituras se serializan mediante una cadena interna de promesas para que
las llamadas consecutivas a `save()` nunca se intercalen; quienes llaman usan
una API síncrona y la escritura real se espera en segundo plano.

Cada entrada de aplicación persistida registra `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts` y `port`:

| Modo        | Cuándo                                                            | Disposición                                                     |
| ----------- | ----------------------------------------------------------------- | --------------------------------------------------------------- |
| `classic`   | La aplicación se inició mediante el lanzador clásico (fork único) | Un PID + estado por aplicación                                  |
| `bootstrap` | La aplicación se inició mediante el supervisor PM (por proceso)   | PID + estado por proceso; la aplicación padre agrega resultados |

**Migración heredada.** En el primer arranque del código respaldado por SQLite,
si existe un antiguo `~/.omnitron/state.json`, se lee una sola vez, se migra a
la fila de SQLite y se elimina del sistema de archivos. Después de eso, el
archivo JSON nunca vuelve a aparecer.

El estado se persiste en cada transición de estado (inicio, detención, fallo,
reinicio). Una caída del propio daemon deja la fila en un estado coherente: en
el siguiente arranque, el daemon rehidrata y vuelve a lanzar lo que estaba en
ejecución.

### Permisos de archivos y bloqueos de SQLite {#file-permissions-and-sqlite-locks}

El estado, los certificados de recuperación y el diario de registros usan
directorios exclusivos del propietario (`0700`) y archivos (`0600`) en sistemas
POSIX. Las comprobaciones de permisos sobre una base de datos SQLite abierta
inspeccionan los metadatos sin abrir ni cerrar otro descriptor. Cerrar cualquier
descriptor para el mismo inodo puede cancelar los bloqueos de SQLite del
proceso, incluso cuando el descriptor se abrió únicamente para restringir
permisos ([guía de bloqueo de SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Si los permisos existentes necesitan reparación, Omnitron realiza la operación
sin seguimiento de enlaces y con comprobación de propietario en un proceso Node
independiente de corta duración y verifica el resultado. Las bases de datos que
ya son privadas no requieren subproceso. Se rechazan los enlaces simbólicos y los
enlaces duros adicionales. La protección equivalente en Windows depende de las
ACL del sistema operativo; los modos POSIX no establecen control de acceso en
Windows.

Usa la API de respaldo en línea de SQLite para bases de datos activas. No
copies, reemplaces ni elimines los archivos WAL/SHM de una base de datos activa.
Un estado de recuperación mantenido en memoria no es evidencia suficiente para la
activación: las transiciones de esquema requieren un certificado vigente y legible
de forma duradera que identifique al backend y al propietario en ejecución.
`pnpm --filter @omnitron-dev/omnitron test:private-storage` comprueba la
exclusión de escritores entre procesos, los lectores repetidos, la visibilidad
confirmada y los permisos de archivos frente al entorno de ejecución compilado;
la compilación de CI lo ejecuta antes de aceptar cambios.

## Planificador del daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Un pequeño conjunto de trabajos periódicos registrados en `titan-scheduler`
y vinculados al ciclo de vida del daemon. `registerDaemonJobs()` conecta:

| Trabajo              | Cadencia                                                | Notas                                                                                       |
| -------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (predeterminado 5 s)      | Consulta el estado de la aplicación y lo registra mediante `titan-metrics`                  |
| `log-rotation`       | 60 s                                                    | `LogManager.checkRotation`                                                                  |
| `session-cleanup`    | 5 min                                                   | Solo maestro (requiere el servicio de autenticación / PG)                                   |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (predeterminado 15 s) | Maestro y esclavo (se ejecuta inmediatamente al admitir y luego según `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (predeterminado 15 s) | Solo maestro (requiere PG)                                                                  |

Los trabajos exclusivos del maestro se omiten en una configuración
independiente de un solo nodo donde los servicios de autenticación, alertas o
flota no están conectados.

## Configuración del daemon {#daemon-configuration}

La configuración propia del daemon (no la configuración del proyecto / ecosistema) reside en
el objeto `DEFAULT_DAEMON_CONFIG` — la mayoría de los operadores nunca la modifican.
Valores:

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
| `cluster.discovery`                  | `postgres`                                      |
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

Sobrescriba mediante opciones de CLI en `omnitron up` o a través del archivo de
configuración del daemon (avanzado — no forma parte de la configuración del ecosistema
del proyecto).

### Límites de solicitudes de Console {#console-request-limits}

El daemon comparte un limitador de Netron entre HTTP y WebSocket. Configure `requestRateLimit` en los ajustes del daemon. Sus valores predeterminados son 3,000 solicitudes por cliente y 6,000 en total por ventana de 60 segundos. Cambiar de transporte o abrir otra pestaña consume la misma cuota. El ajuste heredado `httpRateLimit` cubre ambos listeners. Si existen ambos ajustes, `requestRateLimit` tiene prioridad.

La pasarela de Console sobrescribe `X-Forwarded-For` y `X-Real-IP` en HTTP y WebSocket. Con el valor predeterminado `trustProxy: false`, los clientes detrás del mismo proxy comparten la cuota de su dirección de socket. Establezca `trustProxy: true` únicamente cuando el acceso a los listeners ascendentes esté restringido a ese proxy de confianza. El socket Unix administrativo local tiene su propio límite de acceso del sistema operativo. [Presupuestos de solicitudes de Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Superficie RPC — servicio `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

El daemon registra `@Service({ name: 'OmnitronDaemon' })` en
el bus de Netron. Verificado a partir de
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts).

El daemon comprueba estos roles para cada solicitud.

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
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` requiere un proceso de pool declarado explícitamente y un entero seguro positivo.
Devuelve el `ProcessInfoDto` existente; lea `processes` para obtener las `instances`
observadas del pool seleccionado y `declaredInstances` sin cambios. El redimensionamiento dura hasta
el reinicio y deja habilitado el escalado automático. El propietario aplica los límites
configurados del pool y debe anunciar `processPoolResize@1`; un propietario anterior
rechaza la operación antes de realizar mutaciones. Esta capacidad opcional no impide una
actualización del backend cuando el propietario permanece sin cambios.

`restartAfterChange` es la operación automática de actualización de origen utilizada por el
modo de observación del SDK. Proporcione el nombre canónico de la aplicación, la generación y la revisión de declaración
observadas en `getWatchStatus()`. El propietario de ejecución debe anunciar
`sourceRefresh@1`; rechaza enlaces obsoletos, la observación deshabilitada y aplicaciones de versión
fijada antes de reiniciar. La respuesta es el `SourceRefreshReceipt` exacto del propietario:
`{ process, source }`. `process` confirma una nueva generación en línea;
`source` transporta esa misma generación con su `name`, `directory` y
`definitionRevision`. Una lectura posterior del inventario no debe sustituir a esta
confirmación. Una compilación exitosa por sí sola no demuestra que una aplicación
la haya cargado. Las sondas de salud de la aplicación permanecen separadas del recibo de actualización.

#### Inspección (`viewer`) {#inspection-viewer}

| Método                                                          | Devuelve                         |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Evidencia de artefactos instalados por aplicación |
| `getDependencyGraph({ name })`                                  | Objeto de grafo                  |
| `inspectSourceWatch({ name })`                                  | La observación de origen actual de la aplicación y el último recibo del propietario |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspección del propietario y del entorno {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` devuelve la
marca de compilación limpia del propietario observado. El nodo comprueba su concesión de controlador
activa. Para un propietario heredado, verifica el proceso supervisado y el entorno de ejecución sellado
antes de volver a comprobar la concesión. El sondeo de estado normal no realiza ningún escaneo de disco.
Consulte [admisión de versiones de aplicaciones](./releases.md#build-and-inspect).

`getEnv({ name })` devuelve valores de entorno censurados. `revealEnv({ name })`
requiere un administrador y libera los valores en texto claro solo después de que la base de datos de auditoría
confirme la escritura. Un nodo sin almacenamiento de auditoría aún puede devolver valores censurados.

#### Control de observación (`operator`) {#watch-control-operator}

| Método                                                          | Devuelve                         |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch`                                            | Pausa la observación de una aplicación y devuelve su recibo |
| `resumeSourceWatch`                                             | Restaura el registro identificado por ese recibo |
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

`exec` es aquello a través de lo cual se enruta `omnitron exec api users findById u_42`.
Está **restringido a administradores** — invocar métodos arbitrarios en una
aplicación gestionada es una operación privilegiada.

## Flujo de autenticación {#auth-flow}

La autenticación se divide intencionadamente entre transportes:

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
significa que solo el UID del daemon puede abrirlo. Si el sistema operativo confía en usted para
escribir en el socket, el daemon confía en la solicitud. TCP y HTTP siempre requieren JWT.

## Cliente del daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

La API de operador expone el cliente local tipado a través de
`@omnitron-dev/omnitron/operations`. Se conecta al socket Unix del propietario del daemon
y tiene la misma autoridad que la CLI local. Manténgalo en el host del operador,
no en código del navegador.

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

Los clientes TCP locales y de flota comparten la gestión del ciclo de vida de la conexión. Las
llamadas concurrentes comparten un único intento de conexión; los manejadores de servicio retenidos se reconectan tras
un reemplazo del backend. La conexión, la accesibilidad y el cierre tienen límites
separados. Una respuesta en curso perdida rechaza la llamada sin reintentarla.
`@omnitron-dev/omnitron/operations` también exporta `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning` y `compileCustomRoutes` para la automatización
del host y las comprobaciones de capacidades. Consulte
[clientes RPC de larga duración](./backend-handoff.md#long-lived-rpc-clients) antes de
actualizar una aplicación que retiene un cliente entre reemplazos del backend.

## Reinicio automático y backoff {#auto-restart-and-backoff}

Las aplicaciones heredan la configuración de `supervision` del ecosistema. Anúlela para
una aplicación con `apps[].restartPolicy`. De forma predeterminada, pueden iniciarse hasta cinco reinicios automáticos
en una ventana móvil de 60 segundos. El primer reintento espera 1 s. Los reintentos
posteriores en la misma ventana utilizan un backoff exponencial de hasta 30 s.
Establezca `maxRestarts: 0` o `enabled: false` en la política de reinicio de la aplicación para
deshabilitar los reintentos automáticos.

Si un script clásico agota sus reintentos y vuelve a fallar, el propietario lo marca como
`crashed`, emite `app:escalated` y espera diez minutos antes de intentarlo de nuevo
con un presupuesto renovado. En el caso de los hijos supervisados por Titan, un presupuesto agotado
pone fin a la recuperación automática de ese hijo. Un fallo de un hijo crítico escala
a su supervisor.

Use `omnitron stop <app>` durante el backoff o el periodo de espera para cancelar el lanzamiento
pendiente. La aplicación permanece detenida hasta que se solicite un nuevo inicio. Cuando esté listo, ejecute
`omnitron start <app>`. Para una pila detenida, use
`omnitron stack start <project> <stack>` para restaurar sus aplicaciones en conjunto.

## Escenarios de fallo {#failure-scenarios}

| Escenario | Qué hace el daemon |
| ----------------------------------------- | ----------------------------------------------------------------- |
| La aplicación clásica sale durante una detención solicitada | Marca la aplicación como detenida |
| La aplicación clásica sale de forma inesperada | Registra la salida y aplica la política de reinicio configurada |
| El proceso hijo se bloquea (sin latido) | La sonda de salud falla; reinicia tras el periodo de gracia |
| El propio daemon falla | systemd / launchd lo reinicia; el estado persistido en SQLite se rehidrata |
| El PID del archivo de bloqueo está activo pero el daemon está colgado | `omnitron kill` elimina el bloqueo a la fuerza |
| Dos `omnitron up` compiten entre sí | El segundo pierde el bloqueo de PID; sale con error |
| Fallo de almacenamiento al persistir el estado | Registra a nivel de error; el estado en memoria continúa; el siguiente volcado reintenta |
| Disco lleno | La persistencia del estado y los registros fallan de forma explícita |
| Partición del clúster (cluster.enabled) | El controlador particionado pierde su autoridad de concesión en PostgreSQL y pasa a seguidor; los trabajadores rechazan operaciones sin aislamiento o con época obsoleta (consulte [Conmutación por error del clúster](./cluster.md#connectivity-loss-and-database-failover)) |

## Manual operativo {#operating-runbook}

| Objetivo | Comando |
| ------------------------------------- | ------------------------------------------------ |
| ¿Está activo el daemon? | `omnitron ping` |
| ¿Qué se está ejecutando ahora mismo? | `omnitron status` / `omnitron --json status` |
| Apagado forzado | `omnitron down` (ordenado) u `omnitron kill` (forzado) |
| Aplicar cambios en la política de inicio del daemon | Prepare y revise un [reemplazo del backend](./backend-handoff.md), o programe un reinicio |
| Ver el titular del bloqueo | `cat ~/.omnitron/daemon.pid` |
| Inspeccionar el estado de reemplazo/recuperación | `omnitron backend status` |

No elimine `daemon-state.db` para restablecer un proceso: contiene los registros de proyectos y nodos,
el almacén cifrado de secretos (`state_kv`), la intención de ejecución y
el índice de copias de seguridad (cualquier archivo heredado `secrets.enc` se importa en `daemon-state.db`
y se elimina en la primera carga). Recupere estos almacenes únicamente desde una copia de seguridad verificada
con un plan revisado de pérdida de datos y reversión. Utilice los comandos habituales de ciclo de vida de aplicaciones y pilas
para realizar cambios en los procesos.

## Antipatrones {#anti-patterns}

- **Editar manualmente la base de datos de estado del daemon.** El estado persistido reside
  en una base de datos SQLite (`~/.omnitron/data/daemon-state.db`), no en un
  archivo JSON editable a mano. El esquema puede evolucionar; si la manipula directamente,
  se arriesga a romper el próximo reinicio. Es preferible usar la CLI para
  realizar cambios de estado.
- **Ejecutar dos daemons contra el mismo `~/.omnitron/`.** Compiten
  por el bloqueo. Múltiples daemons necesitan directorios personales
  diferentes.
- **Exponer el puerto TCP sin un secreto JWT.** Cualquiera que alcance
  el puerto puede inspeccionar como mínimo, y operar o administrar con los roles
  predeterminados. Configure la autenticación antes de abrir el puerto `9700`.
- **Tratar `kill` como algo rutinario.** El cierre forzado omite el apagado
  ordenado: pueden perderse registros pendientes y los procesos hijos pueden pasar
  a depender de init. Use `down` primero.
- **Eliminar el archivo de bloqueo mientras el daemon está en ejecución.** Provoca
  un estado inconsistente en el que dos daemons pueden iniciarse posteriormente.

## Actualización de un entorno de ejecución desde el código fuente {#updating-a-source-runtime}

En modo acoplado, el daemon supervisa directamente los procesos de la aplicación. Reemplazarlo
requiere una ventana de mantenimiento controlada. Un propietario residente puede mantener las aplicaciones en ejecución
durante una actualización del backend. Compruebe el modo de ejecución informado antes de
elegir el [procedimiento de traspaso](./backend-handoff.md).

1. Registre la compilación activa, las pilas habilitadas, los estados de las aplicaciones y los ID de proceso
   de los nodos remotos. Guarde la configuración del daemon, la base de datos de cuentas, el registro de proyectos,
   las dependencias de ejecución y las compilaciones necesarias para la reversión. Conserve los volúmenes de datos
   persistentes y los registros de experimentos existentes.
2. Compile y valide la revisión de destino por separado. Utilice la versión exacta de
   `packageManager` del repositorio y pruebe las dependencias nativas con el ejecutable de Node
   utilizado por el servicio instalado. Mantenga el gestor de paquetes en una ruta permanente
   disponible para ese servicio.
3. Descargue el supervisor del sistema operativo antes de reemplazar una copia de trabajo vigilada. Espere a que se detengan
   los procesos de aplicación propios. Avance rápidamente las copias de trabajo limpias e instale
   a partir de los archivos de bloqueo verificados; conserve las demás ramas y la configuración local.
4. Instale el adaptador y Titan de cada aplicación desde el código fuente a partir de su archivo de bloqueo congelado.
   Deben resolver un único paquete físico de Titan. El daemon puede usar su propio
   SDK. Compruebe las capacidades del propietario activo al actualizar una instalación
   anterior. Los despliegues publicados utilizan sus artefactos de framework fijados.
5. Compile el daemon y la Console desde la misma revisión y luego restaure la supervisión del sistema operativo.
   Compruebe cada pila habilitada y sus procesos hijos frente a la línea base guardada.
   Que el daemon responda no significa que sus aplicaciones hayan terminado de iniciarse.
6. Recargue la Console y verifique los [controles de acceso](./access.md),
   la [identidad de host SSH y sesiones](./terminal.md), el estado de salud de las aplicaciones y los registros de
   auditoría. Confirme que los procesos de los nodos remotos permanecen sin cambios en una actualización local.

Mantenga intactos los manifiestos de experimentos inmutables cuando sus árboles de paquetes registrados no estén
disponibles. Recupere el entorno original o cree un experimento registrado por separado;
cambiar los hashes antiguos invalidaría su reproducibilidad.


### Traspaso de ejecución: límite arquitectónico {#execution-handoff-architecture-boundary}

En modo acoplado, el daemon de control es propietario de los supervisores Titan PM, los canales IPC de bifurcación,
los hilos de trabajo y el enrutamiento de aplicaciones. Los trabajadores bifurcados terminan al desconectarse el padre; el vigilante de muerte del padre
y el limpiador de arranque en frío hacen cumplir esa propiedad. Simplemente deshabilitar `stopAll` o
reutilizar PID haría que se perdieran trabajadores en proceso o que se crearan procesos no gestionados.

En modo residente, un propietario de ejecución supervisado por separado utiliza Titan PM para gestionar
procesos de aplicación, hilos, políticas de reinicio, captura de registros, métricas y el
registro de hijos entre reemplazos del backend. Omnitron
conserva la orquestación de proyectos y el RBAC, comunicándose mediante RPC local
autenticado de Netron. Deben verificarse un socket privado y una identidad de host persistente
antes de que un controlador pueda acoplarse; la mera existencia de un PID no es prueba de identidad.

La transferencia de propiedad requiere una época de aislamiento monótona y un único escritor activo.
Prepare el nuevo controlador, concilie su configuración deseada con el registro real
del host y luego transfiera atómicamente la concesión de escritura. Los comandos llevan la época
y la identidad de operación; el host rechaza los escritores antiguos y deduplica los reintentos.
Una interrupción del controlador deja el trabajo existente supervisado, mientras que las nuevas mutaciones se detienen
hasta que se puedan verificar la autorización y la propiedad. La telemetría tiene un búfer acotado
y observable y se reanuda con confirmaciones en lugar de pérdidas silenciosas.

Utilice el [procedimiento de traspaso del backend](./backend-handoff.md) para inspeccionar
las capacidades, preparar el candidato, cambiar de controlador y verificar la reversión. La migración de trabajadores acoplados existentes requiere un reinicio controlado;
solo los trabajadores que ya son propiedad del host de ejecución pueden sobrevivir a actualizaciones posteriores del daemon de control.
Los entornos de ejecución de aplicaciones inmutables y los registros de experimentos deben permanecer
separados de las actualizaciones del controlador.

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — dónde encaja el daemon en
  el panorama general
- [Orquestador](./orchestrator.md) — a qué entrega el daemon las aplicaciones
- [Referencia de servicios](./services-reference.md) — los 35 servicios RPC del daemon (36 incluyendo `Health` importado, más `OmnitronPreservedDataOwner` local del host)
- [CLI](./cli.md) — cada comando que se comunica con este daemon
