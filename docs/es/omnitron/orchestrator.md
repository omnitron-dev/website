---
sidebar_position: 5
id: "es/omnitron/orchestrator"
slug: "/es/docs/omnitron/orchestrator"
title: "Orquestador"
description: "El pipeline de lanzamiento por aplicación: bootstrap, fork, vigilancia y traspaso."
locale: "es"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "616b8d8d033c30ca"
---

# Orquestador {#orchestrator}

El orquestador es el pipeline de lanzamiento por aplicación del daemon. El
daemon decide **cuándo** iniciar una aplicación; el orquestador se encarga del
**cómo**: localizar el bootstrap, compilar TypeScript si es necesario,
resolver dependencias, hacer fork del o los procesos hijos adecuados, conectar la DI,
adjuntar un observador de archivos en desarrollo, supervisar fallos y realizar un cierre
limpio.

Verificado con `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — servicio de nivel superior
- `app-handle.ts` — estado del supervisor por aplicación
- `bootstrap-loader.ts` — localiza y carga bootstrap.{js,ts}
- `bootstrap-process.ts` — punto de entrada de bootstrap por aplicación (clásico)
- `module-worker-process.ts` — punto de entrada por proceso (modo worker)
- `classic-launcher.ts` — realiza fork del bootstrap en modo clásico
- `ts-compiler.ts` — compilación TypeScript JIT
- `file-watcher.ts` — recarga en caliente en desarrollo
- `dependency-resolver.ts` — orden de inicio según topología
- `service-router.ts` — enrutamiento RPC hacia aplicaciones
- `process-janitor.ts` — recolección de procesos huérfanos y zombis
- `build-service.ts` — bundle de producción / tarball
:::

## Dos modos de lanzamiento {#two-launch-modes}

El orquestador admite dos formas distintas de lanzamiento de aplicaciones. El modo se selecciona
estrictamente a partir de la declaración `IEcosystemAppEntry`: las entradas que definen `bootstrap`
se ejecutan en **modo bootstrap (module-worker)**, mientras que las entradas que definen `script` se ejecutan en
**modo clásico**.

### Modo clásico {#classic-mode}

Un único proceso hijo ejecuta directamente el archivo `script` de la entrada en un grupo de
procesos desacoplado. Ese punto de entrada es responsable de crear cada
`Application`, cada `@Module` y cualquier gestión interna de subprocesos.

| Característica                 | Comportamiento                                     |
| ------------------------------ | -------------------------------------------------- |
| Forks                          | 1 por aplicación                                   |
| Memoria                        | Todos los módulos de Titan en un solo proceso      |
| Tiempo de arranque             | Mayor — carga todo                                 |
| Caso de uso                    | Aplicaciones heredadas, servicios de estilo monolito |
| Semántica de fallos            | A nivel de aplicación; todo el proceso muere y el daemon lo reinicia |

### Modo module-worker (predeterminado para aplicaciones nuevas) {#module-worker-mode-default-for-new-apps}

Un proceso hijo por cada `IProcessEntry` declarado en
`defineSystem({processes: [...]})`. Cada proceso hijo importa **únicamente**
el archivo de módulo de ese proceso y ejecuta `Application.create(module)`
directamente.

| Característica                 | Comportamiento                                                  |
| ------------------------------ | --------------------------------------------------------------- |
| Forks                          | N — uno por cada `IProcessEntry` (× `instances`)                |
| Memoria                        | Mínima por proceso — solo lo que usa ese módulo                 |
| Tiempo de arranque             | Menor por proceso; el total puede ser similar pero paralelizable |
| Caso de uso                    | Aplicaciones multiproceso modernas, pools de workers, requisitos de aislamiento |
| Semántica de fallos            | Por proceso; el daemon reinicia únicamente el proceso fallido   |

Establece `bootstrap` en `IEcosystemAppEntry` para el modo module-worker (`defineSystem`
con `processes: [...]`), o `script` para el modo clásico de un solo proceso.

## Handle de aplicación {#app-handle}

`AppHandle` es el registro de supervisor por aplicación que se mantiene dentro del
orquestador. Contiene:

```typescript
class AppHandle {
  get entry():         IEcosystemAppEntry; // updated via redefine()
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;             // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Restart accounting (classic crash-restart cooldown timers live on OrchestratorService.coolDownTimers)
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Un `AppHandle` por aplicación. El handle sobrevive a los reinicios; la
referencia `childProcess` / `supervisor` se reemplaza en cada
relanzamiento.

## Pipeline de lanzamiento {#launch-pipeline}

```mermaid
sequenceDiagram
  participant D as Daemon
  participant Orch as Orchestrator
  participant BL as BootstrapLoader
  participant TSC as TS compiler
  participant DR as DepResolver
  participant CL as Launcher
  participant Child as Child process

  D->>Orch: launch(name)
  Orch->>BL: locate bootstrap path
  alt bootstrap is TypeScript (dev)
    BL->>TSC: compile to ESM
    TSC-->>BL: compiled artefact path
  end
  BL->>BL: import(bootstrap)
  BL-->>Orch: { mode, definition }
  alt mode = bootstrap (module-worker)
    Orch->>DR: resolve startup order
    DR-->>Orch: ordered processes
    loop per process
      Orch->>CL: fork module-worker-process.js
      CL-->>Child: spawn
      Child->>Child: init({bootstrapPath, processName})
      Child->>Child: Application.create(module)
      Child->>Child: onInit → onStart
      Child-->>Orch: ready handshake
    end
  else mode = classic
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

El handshake de disponibilidad es obligatorio: el daemon no considera
que una aplicación esté «en ejecución» hasta que al menos un proceso hijo informe que está listo.

## Cargador de bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Carga la ruta explícita `bootstrapPath` declarada en `IEcosystemAppEntry.bootstrap`.
En producción, cuando `bootstrapPath` apunta a `/src/<rel>.ts` y existe el
resultado de compilación correspondiente en `/dist/<rel>.js`, `bootstrap-loader.ts` mapea a ese
archivo compilado automáticamente (`toCompiledPath()`); no descubre automáticamente
archivos no declarados como `<cwd>/dist/bootstrap.js` o `<cwd>/src/bootstrap.ts`.

Cuando el archivo resuelto es TypeScript, se enruta a través del compilador
de TS integrado. Cuando ya es JS compilado, lo importa (`import`) directamente.

## Compilador de TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

El lector de declaraciones compila definiciones de bootstrap en TypeScript con esbuild para que
Node plano pueda inspeccionar la topología actualizada antes de iniciar los workers. Las lecturas de declaraciones,
las compilaciones de workers y las recompilaciones bajo observación comparten `runtime-package-resolution.ts`:

- Las dependencias TypeScript del espacio de trabajo se compilan con sus importaciones relativas,
  decoradores y propiedades de parámetros del constructor. Las exportaciones de paquetes solo ESM funcionan.
- Los paquetes compilados del SDK y del registro permanecen externos, preservando sus identidades
  de módulo y de DI instaladas. Cada importación conserva la dependencia seleccionada de su
  paquete original, incluida la versión de dependencia privada de una biblioteca.
- Las rutas externas son relativas al **directorio de salida físico**. Un proyecto registrado
  puede ser un enlace simbólico de directorio; Node resuelve ese enlace simbólico al importar
  la salida. Usar su profundidad léxica produciría una ruta de dependencia inválida.
  Las rutas ESM también preservan espacios, `#` y `%` mediante codificación URL.

Califica un stack de desarrollo a través de su ruta registrada, incluido cualquier enlace simbólico,
no solo a través de la copia física. Verifica un lanzamiento inicial, una edición en una biblioteca
compartida que active una recompilación bajo observación y un reinicio manual limpio tras deshabilitar
la observación. Esto comprueba la misma política de compilación utilizada por el propietario residente.

| Comportamiento                     | Cuándo                                        |
| ---------------------------------- | --------------------------------------------- |
| Compilación limpia                 | En cada llamada a `compileBootstrap` (sin caché por mtime ni reutilización entre lanzamientos) |
| Errores de compilación             | Se lanzan como excepción — expuestos al invocador |
| Source maps                        | Externos (`sourcemap: 'external'`) cuando se proporciona `onInputs`; de lo contrario `false` |
| Ubicación de salida                | Junto al código fuente como un dotfile exclusivo `0o600` `.${name}.<uuid>.omnitron-compiled.mjs` (ignorado por git), eliminado al liberar o al salir del proceso — sin directorio de caché global |

## Resolvedor de dependencias — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Lee el grafo de topología implícito en las declaraciones `topology`
de cada proceso (`expose` / `access`). Calcula un orden de inicio tal
que los **proveedores** inicien antes que los **consumidores**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Un proceso que declara `topology: { access: ['SomeService'] }`
espera a que el proceso que declara `topology: { expose: true }` sobre
`SomeService` esté listo. Los ciclos se detectan y se notifican como
errores de configuración en el arranque.

## Enrutador de servicios — `service-router.ts` {#service-router--service-routerts}

Enruta llamadas RPC entre el orquestador y los procesos individuales de la
aplicación. Cuando llega la llamada `exec({name, service, method,
args})` del daemon, el enrutador:

1. Busca el `AppHandle` por el nombre de la aplicación.
2. Encuentra el proceso dentro de la aplicación que aloja el servicio
   solicitado (mediante el mapa de servicios descubierto).
3. Redirige la llamada a través del transporte Netron de ese proceso.
4. Devuelve el resultado.

Para el modo pool (`instances > 1`), el enrutador despacha a través de
`execute()` del pool de PM, que balancea la carga entre instancias
usando una política de elección entre dos opciones (power-of-two-choices, P2C).

## Observador de archivos — `file-watcher.ts` {#file-watcher--file-watcherts}

En modo de desarrollo (o cuando el `watch` de una aplicación está habilitado), el
orquestador ejecuta un `FileWatcher` por aplicación construido sobre el
`fs.watch({ recursive: true })` nativo de Node (no chokidar). Ante un cambio de archivo:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heurísticas:

- **Las aplicaciones en modo bootstrap omiten `fs.watch` por completo.** Su grafo de
  importaciones es observado con precisión por `BuildService` (`context.watch`
  de esbuild), que sabe exactamente qué archivos contribuyen al
  bundle; ejecutar `fs.watch` sobre el mismo árbol además de eso
  producía disparadores de reinicio duplicados y escalonados (una causa principal
  de tormentas de reinicios en modo de desarrollo).
- **Las aplicaciones clásicas / sin bootstrap** obtienen el observador `fs.watch`,
  el cual ante un cambio aplica debounce y luego llama a `restartApp`.
- Un directorio de observación faltante se registra con nivel **error** (de lo contrario
  la recarga en caliente queda rota silenciosamente), no como advertencia.
- **Compilar antes de detener e incidentes de observación:** antes de detener la generación que está sirviendo,
  el propietario de ejecución prepara todos los bundles de procesos (o compila TypeScript clásico /
  ejecuta una verificación de sintaxis de Node en JavaScript clásico). Una compilación fallida deja intactos
  el PID en servicio y el registro de observación, registra un `SourceWatchReading` estructurado
  (`build.state`, `attempt`, `accepted` e `issue` saneado expuesto por
  `omnitron watch status` y Console), y elimina los puntos de entrada compilados temporales propios
  al salir el proceso hijo.

El debounce predeterminado es de **300 ms**, anulable por aplicación mediante la
configuración `watch`; al guardar en el editor suelen producirse múltiples eventos, por lo que
el observador agrupa una ráfaga en un único reinicio por ventana.

## Lanzador clásico — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Realiza un fork de `entry.script` directamente en un grupo de procesos desacoplado (compilando `.ts` mediante
esbuild con respaldo de `tsx`) y espera a que esté listo. Gestiona:

- Tuberías de stdio para la recolección de registros.
- Reenvío de señales (`SIGTERM` → proceso hijo).
- Detección de fallos mediante observación del código de salida y limpieza de puntos de entrada compilados temporales propios al salir el proceso hijo (ignorados por el observador de archivos; los temporizadores de espera de retroceso para reinicio tras fallo en modo clásico son gestionados por `OrchestratorService.coolDownTimers`).

## Punto de entrada module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

La clase genérica compatible con `@Process` que el runtime de workers de PM
instancia para cada entrada de topología basada en módulos (una por
`IProcessEntry`). El orquestador conecta estas instancias mediante un
`ProcessSupervisor` de PM en lugar de hacer fork directamente sobre este archivo. Cada
worker:

1. Recibe su `bootstrapPath` + `processName` mediante
   `init(bootstrapPath, processName)`.
2. Carga la definición de bootstrap para encontrar la entrada
   `IProcessEntry` coincidente.
3. Importa el archivo `module` del proceso.
4. Descubre el proveedor decorado con `@Service` en los metadatos
   del módulo.
5. Crea una instancia de `Application` de Titan con el módulo de la entrada.
6. Ejecuta el ciclo de vida (`onInit` → `onStart`; cuando se declara `activation: 'after-ready'`,
   `hooks.prepare(app, signal)` devuelve un `PreparedOperation`, y el propietario verifica
   todos los workers y sondas antes de llamar a `claim` y nuevamente antes de `activate`, drenando
   el trabajo preparado antes de descartar el proveedor).
7. Expone los métodos del servicio a través de Netron RPC e informa que está
   listo.

Una invariante clave: el proceso hijo importa el **único archivo de módulo**
declarado en `IProcessEntry.module` —no todo el bootstrap—,
por lo que una aplicación con 10 procesos carga 10 subconjuntos disjuntos de código.

## Observación de grupos de servicios internos {#internal-service-group-observation}

Cuando una aplicación de arranque instalada depende de un
[grupo de servicios internos aislado](./infrastructure.md#isolated-internal-service-groups)
(`docker.network: { name, internal: true }`), el controlador propaga
`managedServiceGroups` a la asignación del nodo y el propietario de ejecución
adjunta un `internalServices` (`InternalServicePlan`) generado por el propietario
antes de crear workers (se rechaza si se declara directamente en la entrada del proyecto):

- **Fijación y criticidad forzada:** Antes de iniciar los workers, el propietario fija
  los contenedores, los volúmenes rootless, el comando de sonda y los endpoints de
  loopback de cada grupo interno, y fuerza a `critical: true` cada proceso supervisado
  de esa aplicación. La misma fijación se vuelve a verificar antes de `claim` y
  `activate` en `activation: 'after-ready'`.
- **IPC de worker con alcance del propietario (`RUNTIME_CONTEXT.observeInternalGroup`):**
  Los workers instalados verificados reciben
  `observeInternalGroup(group): Promise<RuntimeInternalGroupObservation>` en
  `InstalledRuntimeContext` (`@omnitron-dev/omnitron/runtime`), respaldado por un
  IPC reservado entre padre e hijo (`omnitron:observe-internal-services`, una única
  solicitud en curso por worker, tiempo de espera de 12 segundos, cancelada al apagar
  y restringida estrictamente al fork propietario).
- **Disponibilidad confirmada de pares (`workersReady`):** `workersReady` es `true` solo
  cuando el worker solicitante, todos los workers hermanos en todos los pools de procesos
  y su versión de lanzamiento verificada se confirman en línea tanto antes como después de
  inspeccionar el grupo interno, lo que permite a los workers condicionar el trabajo en
  segundo plano hasta que toda la generación esté activa. Los propietarios que admiten este
  contrato anuncian `internalServiceObservation: 1` en `execution.ownerCapabilities`.

## Identidad de Titan y rutas de aplicaciones instaladas {#titan-identity-and-installed-application-paths}

La aplicación y su adaptador de arranque deben resolver la misma instalación física de Titan. Dos copias de la misma versión exportan clases `Container` diferentes. Si la inyección de dependencias informa una discrepancia de identidad, comprueba ambas rutas en el diagnóstico de inicio y restaura la instalación congelada de la aplicación.

Tanto los daemons acoplados como los residentes resuelven el adaptador a partir de las dependencias actuales de la aplicación. Un lector nuevo se ejecuta una vez por generación de la aplicación, de modo que los procesos únicos y los workers del pool comparten el adaptador elegido. Un adaptador dañado o una instalación diferente de Titan impide el lanzamiento. Cuando solo Titan está instalado, la aplicación puede usar un adaptador del propietario que resuelva ese mismo Titan.

El modo acoplado también acepta un arranque simple sin ningún paquete de framework instalado ni declarado. En ese caso, el daemon proporciona su propio adaptador.

Este comportamiento se anuncia como la capacidad del propietario `applicationRuntimeResolution: 1`, informada en `execution.ownerCapabilities` por `omnitron status --json` y la API compartida de estado del daemon. Los propietarios más antiguos pueden retener resoluciones de paquetes de Node entre reinicios de la aplicación. En ese caso, reemplazar `node_modules` bajo la misma ruta absoluta de arranque puede iniciar el adaptador anterior con la nueva aplicación. Actualizar solo el backend no actualiza el resolutor del propietario. Restaura el SDK de aplicación coherente anterior o prepara una transición calificada del propietario con pausa de la aplicación y reversión.

Para una actualización del SDK en desarrollo, pausa únicamente los observadores de código fuente y las aplicaciones afectadas, realiza la instalación normal de dependencias congeladas y luego reinicia esas aplicaciones a través de Omnitron para recompilar sus puntos de entrada. Conserva las selecciones de observadores de otros proyectos. Verifica la disponibilidad antes de restaurar la selección original. La calificación debe ejercitar la actualización y la reversión bajo un mismo propietario residente; una importación exitosa desde una shell nueva no cubre su historial de resoluciones en caché.

Para una aplicación instalada, mantén cada revisión de código y sus dependencias en un directorio físico distinto. Conserva el registro del proyecto y las rutas de estado. Verifica el nuevo lanzamiento a través del propietario existente, repite el inicio ordinario de la aplicación y prueba el retorno a la instalación anterior. Comprueba los comandos de tareas por separado cuando una tarea programada inicia su propio intérprete. Un stack ordinario de desarrollo local ejecuta su árbol de trabajo.

## Limpiador de procesos — `process-janitor.ts` {#process-janitor--process-janitorts}

Barrido en segundo plano que recolecta:

- **Huérfanos** — procesos hijo cuyo `AppHandle` ya no
  existe (por ejemplo, el daemon terminó abruptamente en medio de la creación del proceso).
- **Zombis** — hijos finalizados cuyo estado de salida no se ha
  recolectado.

Se ejecuta periódicamente; nunca es lo suficientemente agresivo como para terminar
hijos legítimos. La existencia del limpiador implica que un reinicio del daemon no
deja fugas de PIDs hijos huérfanos.

## Servicio de compilación — `build-service.ts` {#build-service--build-servicets}

Preempaqueta cada punto de entrada de proceso (mediante esbuild) en el
directorio `.omnitron-build/` de la aplicación para que el daemon importe un único
`bootstrap.js` compilado en lugar de recompilar el código fuente en cada lanzamiento.
Esta es la ruta de empaquetado en tiempo de ejecución; también controla el observador
del grafo de importaciones de esbuild usado para la recarga en caliente en modo bootstrap.

> El **tarball** de despliegue para `omnitron deploy build <app>` sigue
> una ruta independiente: pasa por `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), que ejecuta el `pnpm build` de
> la aplicación, resuelve las dependencias del espacio de trabajo y escribe
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. La
> CLI informa la ruta del artefacto, la versión, el tamaño y la suma de verificación.

## Semántica de recarga {#reload-semantics}

`omnitron reload <app>` activa una recarga gradual donde sea compatible:

- En **modo module-worker**: `ProcessSupervisor.restartChild()` reinicia cada
  proceso hijo declarado secuencialmente, **deteniéndose en el primer fallo de un hijo,
  cambio de identidad o tiempo de espera de salud de 30 segundos** en lugar de continuar
  con los hijos siguientes. Los pools de múltiples instancias (`instances > 1`)
  drenan los workers mientras preparan los reemplazos; los hijos de instancia única se
  detienen y reinician con una breve interrupción.
- En **modo clásico** (o cualquier aplicación sin supervisor): recurre directamente a
  `restartApp(name)` (detener y luego iniciar — sin fork en paralelo).

(Omitir `<app>` en `omnitron reload` llama a `restartAll()`.)

## Control de observación (API de operador) {#watch-control-operator-api}

El servicio `OmnitronDaemon` expone:

| Método                                    | Efecto                                                |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Inicia la observación de las aplicaciones indicadas (todas si se omite) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Detiene todos los observadores de archivos            |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` donde cada entrada incluye `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Inspecciona, pausa o reanuda la observación del código fuente por aplicación con recibos |

La CLI expone esto implícitamente mediante la opción `--no-watch`
en `omnitron up` — en tiempo de ejecución, puedes alternar el estado sin reiniciar.

## Observabilidad por aplicación {#per-app-observability}

Cada aplicación iniciada informa:

- **Registros stdio** → ingeridos por el servicio de recolección de registros del daemon.
- **Las métricas de proceso** son muestreadas por el daemon. Las muestras de los workers llegan al controlador a través de la bandeja de salida de replicación autenticada.
- **Sondas de salud** → consultadas por el planificador de salud del daemon.
- **Listo / apagado** → protocolo de enlace IPC en el canal del fork.

El orquestador instrumenta cada fork para que estas señales sean
automáticas — las aplicaciones no tienen que conectar nada explícitamente más allá
de cargar los módulos `titan-health` / `titan-metrics`.

## Recuperación ante fallos {#failure-recovery}

| Síntoma                            | Respuesta del orquestador                                      |
| ---------------------------------- | -------------------------------------------------------------- |
| El hijo termina con código distinto de cero | Aplicar política de reinicio; backoff; persistir `restarts++` |
| Tiempo de espera agotado en el protocolo de enlace de listo del hijo | Tratar como fallo de inicio; backoff; reintentar hasta `maxRestarts` |
| Discrepancia de identidad de contenedor | Mostrar error; marcar aplicación como `crashed`; sin reintento automático |
| Error de compilación de TS         | Mostrar error; en modo dev, el observador volverá a intentarlo al guardar |
| Módulo de arranque no encontrado   | Marcar como `crashed`; mostrar error del cargador              |
| El limpiador encuentra un huérfano | Enviar `SIGKILL` al huérfano; registrar                       |

## Antipatrones {#anti-patterns}

- **Un único arranque enorme con muchos `@Module` en modo clásico.**
  Carga todo en un solo proceso. Prefiere el modo module-worker con
  un proceso por responsabilidad.
- **Manipular directamente la BD de estado del daemon para eliminar una aplicación fallida.** Usa
  `omnitron stop project/stack/app` para tratar la aplicación afectada.
- **Observador de archivos en producción.** Desperdicia CPU y corre el riesgo
  de recargar en caliente producción accidentalmente al enviar una configuración. Los
  ecosistemas de producción deben establecer `watch: false` en el stack o en la entrada de
  la aplicación (o iniciar el daemon con `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Declaraciones de topología cíclicas.** El resolutor de dependencias
  detecta ciclos y se niega a iniciar. Refactoriza para romper el
  ciclo (a menudo: introduce un módulo de interfaz compartido que ambos
  lados importen).
- **Mezclar modo clásico y modo worker en una misma aplicación.** Elige uno. El
  orquestador puede ejecutar ambos modos en paralelo, pero solo entre
  aplicaciones distintas — dentro de una misma aplicación, el modo es global.

## Confirmaciones de detención {#stop-acknowledgements}

Una aplicación se marca como `stopped` solo después de que su supervisor, su grupo de procesos
clásico y sus pools de topología confirmen la terminación. Los pools fallidos conservan sus
identificadores para recuperación. El lanzador clásico utiliza el asistente de terminación de
procesos de Titan; una señal enviada o una espera agotada no puede convertirse en una detención exitosa.

El desmontaje de infraestructura informa los contenedores fallidos y conserva la propiedad del stack
y las reservas de puertos hasta que la eliminación tenga éxito. El adaptador Docker de Xec resuelve
un nombre a un ID de contenedor inmutable y verifica su ausencia tras la eliminación. Un nombre
reemplazado, un daemon no disponible o una solicitud denegada constituyen un fallo explícito.

El adaptador Docker de Xec conserva el período de gracia de detención solicitado y concede
tiempo para la confirmación del transporte. Si el plazo expira, el resultado es
desconocido. Inspecciona el contenedor por su ID original antes de reintentar o
escalar.

La retirada del servicio RPC forma parte de la confirmación. Una retirada fallida conserva
su enrutador para reintentar mientras la terminación del proceso sigue en curso. Los pools
destruidos rechazan las creaciones tardías en segundo plano; la destrucción es terminal.

El propietario almacena una barrera SQLite de durabilidad FULL por proyecto/stack. Vincula la detención
a generaciones exactas de identificadores y a una identidad de operación. La reanudación automática no puede
borrar una detención deliberada. Consulta [detenciones confirmadas de stacks](./projects.md#confirmed-stack-stops)
para conocer los recibos de controlador/nodo, los requisitos previos de despliegue y los límites de asignación restantes.

## Véase también {#see-also}

- [Daemon](./daemon.md) — qué invoca al orquestador
- [Arquitectura](./architecture.md) — dónde encaja el orquestador
- [titan-pm](../titan/modules/pm.mdx) — el gestor de procesos sobre el que se
  construye el orquestador
- [Referencia de servicios](./services-reference.md) — `OmnitronDaemon.exec`
  enruta a través del enrutador de servicios
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
