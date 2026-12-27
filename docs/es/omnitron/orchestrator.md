---
sidebar_position: 5
id: "es/omnitron/orchestrator"
slug: "/es/docs/omnitron/orchestrator"
title: "Orquestador"
description: "El pipeline de lanzamiento por aplicación — bootstrap, fork, vigilancia y entrega."
locale: "es"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "663ff1f555d764bb"
---

# Orquestador {#orchestrator}

El orquestador es el pipeline de lanzamiento por aplicación del daemon. El
daemon decide **cuándo** iniciar una aplicación; el orquestador se encarga del
**cómo**: localizar el bootstrap, compilar TypeScript si es necesario,
resolver dependencias, bifurcar los procesos hijo adecuados, conectar la DI,
adjuntar un observador de archivos en desarrollo, supervisar fallos y realizar
un apagado limpio.

Verificado contra `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — servicio de nivel superior
- `app-handle.ts` — estado del supervisor por aplicación
- `bootstrap-loader.ts` — localiza y carga bootstrap.{js,ts}
- `bootstrap-process.ts` — punto de entrada de bootstrap por aplicación (clásico)
- `module-worker-process.ts` — punto de entrada por proceso (modo worker)
- `classic-launcher.ts` — bifurca el bootstrap en modo clásico
- `ts-compiler.ts` — compilación TypeScript JIT
- `file-watcher.ts` — recarga en caliente en desarrollo
- `dependency-resolver.ts` — orden de arranque según la topología
- `service-router.ts` — enrutamiento RPC hacia aplicaciones
- `process-janitor.ts` — recolección de procesos huérfanos y zombis
- `build-service.ts` — paquete de producción / tarball
:::

## Dos modos de lanzamiento {#two-launch-modes}

El orquestador admite dos formas distintas de lanzamiento de aplicaciones. El
modo viene determinado por la estructura de `defineSystem(...)` de la aplicación
y las exportaciones de `bootstrap.{js,ts}`.

### Modo clásico {#classic-mode}

Un único proceso hijo ejecuta el archivo `bootstrap.{js,ts}` de la aplicación de
principio a fin. El bootstrap es responsable de crear cada `Application`, cada
`@Module` y cualquier gestión interna de subprocesos.

| Rasgo                          | Comportamiento                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------ |
| Forks                          | 1 por aplicación                                                               |
| Memoria                        | Todos los módulos de Titan en un solo proceso                                  |
| Tiempo de arranque             | Mayor — carga todo                                                             |
| Caso de uso                    | Aplicaciones heredadas, servicios de estilo monolítico                         |
| Semántica de fallos            | A nivel de aplicación; todo el bootstrap muere, el daemon lo reinicia          |

### Modo module-worker (predeterminado para aplicaciones nuevas) {#module-worker-mode-default-for-new-apps}

Un proceso hijo por cada `IProcessEntry` declarado en
`defineSystem({processes: [...]})`. Cada hijo importa **únicamente** el archivo
de módulo de ese proceso y ejecuta `Application.create(module)` directamente.

| Rasgo                          | Comportamiento                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| Forks                          | N — uno por cada `IProcessEntry` (× `instances`)                                           |
| Memoria                        | Mínima por proceso — solo lo que usa ese módulo                                            |
| Tiempo de arranque             | Menor por proceso; el total puede ser similar, pero paralelizable                          |
| Caso de uso                    | Aplicaciones modernas multiproceso, pools de workers, requisitos de aislamiento            |
| Semántica de fallos            | Por proceso; el daemon reinicia únicamente el proceso que falló                            |

El orquestador selecciona automáticamente el modo en función de si el bootstrap
exporta un resultado de `defineSystem()` con `processes: [...]` (modo
module-worker) o un módulo clásico de aplicación única (modo clásico).

## Manejador de aplicación {#app-handle}

`AppHandle` es el registro de supervisor por aplicación que se mantiene dentro
del orquestador. Contiene:

```typescript
class AppHandle {
  readonly entry:      IEcosystemAppEntry;
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;        // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Timer for classic-mode crash restart backoff (cleared on explicit stop)
  crashRestartTimer:   ReturnType<typeof setTimeout> | null;
  // Restart accounting
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Un `AppHandle` por aplicación. El manejador sobrevive a los reinicios; la
referencia `childProcess` / `supervisor` se reemplaza en cada relanzamiento.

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
    Orch->>CL: fork bootstrap-process.js
    CL-->>Child: spawn
    Child->>Child: import(bootstrap)
    Child->>Child: run app
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

El handshake de disponibilidad es obligatorio — el daemon no considera que una
aplicación esté «en ejecución» hasta que al menos un proceso hijo informa que
está listo.

## Cargador de bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Localiza y carga el módulo de bootstrap de la aplicación. Orden de resolución:

1. Ruta explícita desde `IEcosystemAppEntry.bootstrap`.
2. `<cwd>/dist/bootstrap.js` (compilaciones de producción).
3. `<cwd>/src/bootstrap.ts` (modo de desarrollo — requiere el compilador de TS).

Cuando el código fuente es TypeScript, se canaliza a través del compilador de TS
integrado. Cuando el código fuente ya es JS compilado, lo importa mediante
`import` directamente.

## Compilador de TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

El lector de declaraciones compila las definiciones de bootstrap en TypeScript
con esbuild para que Node estándar pueda inspeccionar la topología actualizada
antes de iniciar los workers. Las lecturas de declaraciones, las compilaciones de
workers y las recompilaciones vigiladas comparten `runtime-package-resolution.ts`:

- Las dependencias del espacio de trabajo en TypeScript se compilan con sus
  importaciones relativas, decoradores y propiedades de parámetros del
  constructor. Las exportaciones de paquetes solo ESM funcionan correctamente.
- Los paquetes compilados del SDK y del registro permanecen externos,
  preservando las identidades de sus módulos instalados y de DI. Cada
  importación conserva la dependencia seleccionada de su paquete original,
  incluida la versión de dependencia privada de una biblioteca.
- Las rutas externas son relativas al **directorio de salida físico**. Un
  proyecto registrado puede ser un enlace simbólico de directorio; Node resuelve
  ese enlace simbólico al importar la salida. Usar su profundidad léxica
  produciría una ruta de dependencia no válida. Las rutas ESM también conservan
  los espacios, `#` y `%` mediante codificación de URL.

Califica una pila de desarrollo a través de su ruta registrada, incluido
cualquier enlace simbólico, no solo a través del checkout físico. Verifica un
lanzamiento inicial, una edición de biblioteca compartida que active una
recompilación vigilada y un reinicio manual desde cero tras deshabilitar la
vigilancia. Esto comprueba la misma política de compilación que utiliza el
propietario residente.

> Este módulo está marcado como `@deprecated` — sustituido por `BuildService`,
> que preempaqueta cada punto de entrada. Se conserva como respaldo para
> bootstrap-loader y por compatibilidad con classic-launcher.

| Comportamiento                     | Cuándo                                                                                                                           |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Compilación nueva                  | Arranque en frío; fallo de caché (por mtime del código fuente)                                                                   |
| Reutilización de la salida en caché | El `mtime` del código fuente no ha cambiado desde la última compilación                                                         |
| Errores de compilación             | Se lanzan — se propagan al invocador                                                                                             |
| Mapas de origen (source maps)      | No se emiten (`sourcemap: false`)                                                                                                |
| Ubicación de salida                | Junto al código fuente como `<name>.omnitron-compiled.mjs` (ignorado por Git), desvinculado tras la importación en la ruta del daemon — sin directorio de caché global |

## Resolutor de dependencias — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Lee el grafo de topología implícito en las declaraciones `topology` (`expose` /
`access`) de cada proceso. Calcula un orden de arranque tal que los
**proveedores** inicien antes que los **consumidores**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Un proceso que declara `topology: { access: ['SomeService'] }` espera a que el
proceso que declara `topology: { expose: true }` en `SomeService` esté listo.
Los ciclos se detectan y se notifican como errores de configuración en el
arranque.

## Enrutador de servicios — `service-router.ts` {#service-router--service-routerts}

Enruta llamadas RPC entre el orquestador y los procesos individuales de la
aplicación. Cuando llega `exec({name, service, method, args})` del daemon, el
enrutador:

1. Busca el `AppHandle` por el nombre de la aplicación.
2. Encuentra el proceso dentro de la aplicación que aloja el servicio solicitado
   (mediante el mapa de servicios descubierto).
3. Reenvía la llamada a través del transporte Netron de ese proceso.
4. Devuelve el resultado.

Para el modo pool (`instances > 1`), el enrutador despacha a través de
`execute()` del pool de PM, que balancea la carga entre las instancias usando
una política de elección entre dos opciones aleatorias (power-of-two-choices,
P2C).

## Observador de archivos — `file-watcher.ts` {#file-watcher--file-watcherts}

En modo desarrollo (o cuando la opción `watch` de una aplicación está
habilitada), el orquestador ejecuta un `FileWatcher` por aplicación basado en el
método nativo `fs.watch({ recursive: true })` de Node (no en chokidar). Cuando
cambia un archivo:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heurísticas:

- **Las aplicaciones en modo bootstrap omiten `fs.watch` por completo.** Su grafo
  de importaciones es vigilado con precisión por `BuildService` (`context.watch`
  de esbuild), que sabe exactamente qué archivos contribuyen al paquete —
  ejecutar `fs.watch` sobre el mismo árbol además de eso producía disparadores
  de reinicio duplicados y escalonados (una causa principal de las tormentas de
  reinicios en modo desarrollo).
- **Las aplicaciones clásicas / sin bootstrap** obtienen el observador
  `fs.watch`, que ante un cambio aplica un debounce y luego llama a
  `restartApp`.
- Un directorio de vigilancia inexistente se registra con nivel **error** (de lo
  contrario la recarga en caliente falla silenciosamente), no con nivel warn.

El debounce predeterminado es de **300 ms**, anulable por aplicación mediante la
configuración de `watch`; los guardados en el editor suelen producir múltiples
eventos, por lo que el observador colapsa una ráfaga en un único reinicio por
ventana.

## Lanzador clásico — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Bifurca `bootstrap-process.js` (un envoltorio ligero) y espera el handshake de
disponibilidad. Gestiona:

- Redirección de stdio para la recopilación de registros.
- Reenvío de señales (`SIGTERM` → proceso hijo).
- Detección de fallos mediante la observación del código de salida.
- Temporizador de retroceso (backoff) por aplicación para reinicios tras fallos.

## Punto de entrada de module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

La clase genérica compatible con `@Process` que el runtime de workers de PM
instancia para cada entrada de topología basada en módulos (una por cada
`IProcessEntry`). El orquestador conecta estas instancias mediante un
`ProcessSupervisor` de PM en lugar de bifurcar este archivo directamente. Cada
worker:

1. Recibe su `bootstrapPath` + `processName` a través de
   `init(bootstrapPath, processName)`.
2. Carga la definición de bootstrap para encontrar el `IProcessEntry`
   correspondiente.
3. Importa el archivo `module` del proceso.
4. Descubre el proveedor decorado con `@Service` en los metadatos del módulo.
5. Crea una `Application` de Titan con el módulo de la entrada.
6. Ejecuta el ciclo de vida (`onInit` → `onStart`).
7. Expone los métodos del servicio a través de Netron RPC e informa que está
   listo.

Una invariante clave: el proceso hijo importa el **único archivo de módulo**
declarado en `IProcessEntry.module` — no todo el bootstrap — de modo que una
aplicación con 10 procesos carga 10 subconjuntos disjuntos de código.

## Identidad de Titan y rutas de aplicaciones instaladas {#titan-identity-and-installed-application-paths}

La aplicación y su adaptador de bootstrap deben resolver la misma instalación física de Titan. Dos copias de la misma versión exportan clases `Container` diferentes. Si la inyección de dependencias informa una discrepancia de identidad, revisa ambas rutas en el diagnóstico de arranque y restaura la instalación congelada de la aplicación.

Tanto los daemons acoplados como los residentes resuelven el adaptador a partir de las dependencias actuales de la aplicación. Un lector nuevo se ejecuta una vez por generación de aplicación, de modo que los procesos individuales y los workers del pool comparten el adaptador elegido. Un adaptador dañado o una instalación diferente de Titan impide el lanzamiento. Cuando solo está instalado Titan, la aplicación puede usar un adaptador del propietario que resuelva ese mismo Titan.

El modo acoplado también acepta un bootstrap simple sin ningún paquete de framework instalado ni declarado. En ese caso, el daemon proporciona su propio adaptador.

Este comportamiento se anuncia como la capacidad del propietario `applicationRuntimeResolution: 1`, notificada en `execution.ownerCapabilities` por `omnitron status --json` y la API compartida de estado del daemon. Los propietarios anteriores pueden retener las resoluciones de paquetes de Node entre reinicios de la aplicación. Reemplazar `node_modules` bajo la misma ruta absoluta de bootstrap puede entonces lanzar el adaptador anterior contra la nueva aplicación. Actualizar solo el backend no actualiza el resolutor del propietario. Restaura el SDK coherente anterior de la aplicación o prepara una transición calificada del propietario con una pausa de la aplicación y reversión (rollback).

Para una actualización del SDK de desarrollo, pausa únicamente los observadores de código fuente y las aplicaciones afectadas, realiza la instalación normal de dependencias congeladas y luego reinicia esas aplicaciones a través de Omnitron para recompilar sus puntos de entrada. Conserva las selecciones de observadores de los demás proyectos. Verifica que estén listas antes de restaurar la selección original. La calificación debe ejercitar la actualización y la reversión bajo un mismo propietario residente; una importación exitosa desde un shell nuevo no cubre su historial de resolución en caché.

Para una aplicación instalada, mantén cada revisión de código y sus dependencias en un directorio físico distinto. Conserva las rutas de registro y estado del proyecto. Verifica el nuevo lanzamiento a través del propietario existente, repite el arranque ordinario de la aplicación y prueba el retorno a la instalación anterior. Comprueba los comandos de tareas por separado cuando una tarea programada lance su propio intérprete. Una pila de desarrollo local ordinaria ejecuta su árbol de trabajo.

## Limpiador de procesos — `process-janitor.ts` {#process-janitor--process-janitorts}

Barrido en segundo plano que recolecta:

- **Huérfanos** — procesos hijo cuyo `AppHandle` ya no
  existe (por ejemplo, el demonio fue terminado a mitad del lanzamiento).
- **Zombis** — procesos hijo finalizados cuyo estado de salida no ha sido
  recogido.

Se ejecuta periódicamente; nunca es tan agresivo como para matar procesos hijo
legítimos. La existencia del limpiador garantiza que un reinicio del demonio no
deje una fuga de PIDs hijo huérfanos.

## Servicio de compilación — `build-service.ts` {#build-service--build-servicets}

Preempaqueta cada punto de entrada de proceso (mediante esbuild) en el
directorio `.omnitron-build/` de la aplicación para que el demonio importe un único
`bootstrap.js` compilado en lugar de recompilar el código fuente en cada lanzamiento.
Esta es la ruta de empaquetado en tiempo de ejecución; también impulsa el observador del grafo
de importaciones de esbuild utilizado para la recarga en caliente en modo bootstrap.

> El **tarball** de despliegue para `omnitron deploy build <app>` sigue
> una ruta separada: pasa por `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), que ejecuta el comando
> `pnpm build` de la aplicación, resuelve las dependencias del espacio de trabajo y escribe
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. La
> CLI informa la ruta del artefacto, la versión, el tamaño y la suma de verificación.

## Semántica de recarga {#reload-semantics}

`omnitron reload <app>` desencadena un reinicio **controlado**:

- En **modo module-worker**: los workers se reciclan uno por uno; el tamaño del pool
  se mantiene durante todo el proceso; no hay pérdida de solicitudes.
- En **modo clásico**: se bifurca un nuevo bootstrap en paralelo; al
  anterior se le envía una señal para drenar (`SIGTERM`) y el nuevo toma el
  relevo una vez que informa que está listo.

La recarga difiere del reinicio: el reinicio detiene todo primero,
incurriendo en una ventana de inactividad; la recarga mantiene la capacidad en línea
en todo momento.

## Control de observación (API de operador) {#watch-control-operator-api}

El servicio `OmnitronDaemon` expone:

| Método                                    | Efecto                                                                 |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| `enableWatch({apps?})`                    | Inicia la observación de las aplicaciones listadas (todas si se omite) |
| `disableWatch()`                          | Detiene todos los observadores de archivos                             |
| `getWatchStatus()`                        | `{ enabled, apps: [{name, directory}] }`                               |

La CLI expone estas opciones implícitamente mediante la bandera `--no-watch`
en `omnitron up` — en tiempo de ejecución, puedes alternarlas sin reiniciar.

## Observabilidad por aplicación {#per-app-observability}

Cada aplicación lanzada informa:

- **Registros stdio** → ingeridos por el servicio recolector de registros del demonio.
- **Métricas de proceso** son muestreadas por el demonio. Las muestras de los workers llegan al controlador a través de la bandeja de salida de replicación autenticada.
- **Sondas de salud** → extraídas por el planificador de salud del demonio.
- **Listo / apagado** → protocolo de enlace IPC en el canal de bifurcación.

El orquestador instrumenta cada bifurcación para que estas señales sean
automáticas — las aplicaciones no tienen que conectar nada explícitamente más allá
de cargar los módulos `titan-health` / `titan-metrics`.

## Recuperación ante fallos {#failure-recovery}

| Síntoma                                              | Respuesta del orquestador                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------- |
| El proceso hijo sale con código distinto de cero     | Aplicar política de reinicio; espera exponencial; persistir `restarts++`              |
| El proceso hijo agota el tiempo en el enlace de listo | Tratar como fallo de inicio; espera exponencial; reintentar hasta `maxRestarts`      |
| Discordancia de identidad del contenedor             | Exponer el error; marcar la aplicación como `crashed`; sin reintento automático       |
| Error de compilación de TS                           | Exponer el error; en modo dev, el observador reintentará en el próximo guardado       |
| Módulo bootstrap no encontrado                       | Marcar como `crashed`; exponer el error del cargador                                  |
| El limpiador encuentra un huérfano                   | Enviar `SIGKILL` al huérfano; registrar en el log                                     |

## Antipatrones {#anti-patterns}

- **Un único bootstrap enorme con muchos `@Module` en modo clásico.**
  Carga todo en un solo proceso. Prefiere el modo module-worker con
  un proceso por responsabilidad.
- **Manipular la base de datos de estado del demonio para eliminar una aplicación fallida.** Usa
  `omnitron stop project/stack/app` para gestionar la aplicación afectada.
- **Observador de archivos en producción.** Desperdicia CPU y conlleva el riesgo de
  recargar producción en caliente accidentalmente al enviar un cambio de configuración. Los ecosistemas
  de producción deben establecer `watch.enabled: false`.
- **Declaraciones de topología cíclicas.** El resolvedor de dependencias
  detecta los ciclos y rechaza iniciar. Refactoriza para romper el
  ciclo (a menudo: introduce un módulo de interfaz compartido que ambos
  lados importen).
- **Mezclar el modo clásico y el modo worker en una misma aplicación.** Elige uno. El
  orquestador puede ejecutar ambos modos en paralelo, pero solo entre
  aplicaciones distintas — dentro de una misma aplicación, el modo es global.

## Confirmaciones de detención {#stop-acknowledgements}

Una aplicación se marca como `stopped` únicamente después de que su supervisor, el grupo de procesos
clásico y los pools de topología confirmen la terminación. Los pools con fallos conservan sus identificadores para
recuperación. El lanzador clásico utiliza el asistente de terminación de procesos de Titan; una señal
enviada o una espera expirada no pueden convertirse en una detención exitosa.

El desmontaje de infraestructura informa los contenedores con fallos y conserva la propiedad de la pila y
las reservas de puertos hasta que la eliminación tenga éxito. El adaptador Docker de Xec resuelve un nombre
a un ID de contenedor inmutable y verifica su ausencia tras la eliminación. Un nombre reemplazado,
un demonio no disponible o una solicitud denegada constituyen un fallo explícito.

El adaptador Docker de Xec preserva el período de gracia de detención solicitado y concede
tiempo para la confirmación de transporte. Si el plazo expira, el resultado
es desconocido. Inspecciona el contenedor por su ID original antes de reintentar o
escalar.

La retirada del servicio RPC forma parte de la confirmación. Una retirada fallida conserva
su enrutador para reintentarlo mientras la terminación del proceso sigue ejecutándose. Los pools destruidos rechazan
lanzamientos tardíos en segundo plano; la destrucción es terminal.

El propietario almacena una barrera (fence) SQLite de durabilidad FULL por proyecto/pila. Esta vincula la detención
a generaciones exactas de identificadores y a una identidad de operación. La reanudación automática no puede
anular una detención deliberada. Consulta [detenciones confirmadas de pila](./projects.md#confirmed-stack-stops)
para obtener información sobre recibos de controlador/nodo, requisitos previos de despliegue y límites de asignación restantes.

## Véase también {#see-also}

- [Demonio](./daemon.md) — qué invoca al orquestador
- [Arquitectura](./architecture.md) — dónde encaja el orquestador
- [titan-pm](../titan/modules/pm.mdx) — el gestor de procesos sobre el que
  se construye el orquestador
- [Referencia de servicios](./services-reference.md) — `OmnitronDaemon.exec`
  se enruta a través del enrutador de servicios
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
