---
sidebar_position: 5
id: "es/omnitron/orchestrator"
slug: "/es/docs/omnitron/orchestrator"
title: "Orquestador"
description: "El pipeline de lanzamiento por aplicación — arranque, fork, observación y transferencia."
locale: "es"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "08c870760fea48af"
---

# Orquestador {#orchestrator}

El orquestador es el pipeline de lanzamiento por aplicación del daemon. El
daemon decide **cuándo** iniciar una aplicación; el orquestador gestiona
**cómo** — localizar el arranque, compilar TypeScript si es necesario,
resolver dependencias, bifurcar los procesos hijos adecuados, conectar la DI,
adjuntar un observador de archivos en desarrollo, supervisar fallos y detener
todo limpiamente.

Verificado respecto a `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — servicio de nivel superior
- `app-handle.ts` — estado del supervisor por aplicación
- `bootstrap-loader.ts` — localiza y carga bootstrap.{js,ts}
- `bootstrap-process.ts` — punto de entrada de arranque por aplicación (clásico)
- `module-worker-process.ts` — punto de entrada por proceso (modo worker)
- `classic-launcher.ts` — bifurca el arranque en modo clásico
- `ts-compiler.ts` — compilación JIT de TypeScript
- `file-watcher.ts` — recarga en caliente en desarrollo
- `dependency-resolver.ts` — ordenamiento de inicio por topología
- `service-router.ts` — enrutamiento RPC hacia aplicaciones
- `process-janitor.ts` — limpieza de procesos huérfanos y zombis
- `build-service.ts` — paquete / tarball de producción
:::

## Dos modos de lanzamiento {#two-launch-modes}

El orquestador admite dos formas distintas de lanzamiento de aplicaciones. El modo
se selecciona estrictamente a partir de la declaración `IEcosystemAppEntry`: las
entradas que configuran `bootstrap` se ejecutan en **modo bootstrap (module-worker)**,
mientras que las entradas que configuran `script` se ejecutan en **modo clásico**.

### Modo clásico {#classic-mode}

Un único proceso hijo ejecuta directamente el archivo `script` de la entrada en
un grupo de procesos separado. Ese punto de entrada es responsable de crear cada
`Application`, cada `@Module` y cualquier gestión interna de subprocesos.

| Característica                 | Comportamiento                                                |
| ------------------------------ | ------------------------------------------------------------- |
| Bifurcaciones (forks)          | 1 por aplicación                                              |
| Memoria                        | Todos los módulos de Titan en un solo proceso                 |
| Tiempo de arranque             | Mayor — carga todo                                            |
| Caso de uso                    | Aplicaciones heredadas, servicios de estilo monolítico        |
| Semántica de fallos            | A nivel de aplicación; todo el proceso muere y el daemon lo reinicia |

### Modo module-worker (predeterminado para aplicaciones nuevas) {#module-worker-mode-default-for-new-apps}

Un proceso hijo por cada `IProcessEntry` declarado en
`defineSystem({processes: [...]})`. Cada hijo importa **únicamente**
el archivo de módulo de ese proceso y ejecuta `Application.create(module)`
directamente.

| Característica                 | Comportamiento                                                      |
| ------------------------------ | ------------------------------------------------------------------- |
| Bifurcaciones (forks)          | N — una por cada `IProcessEntry` (× `instances`)                    |
| Memoria                        | Mínima por proceso — solo lo que usa ese módulo                     |
| Tiempo de arranque             | Menor por proceso; el total puede ser similar pero paralelizable    |
| Caso de uso                    | Aplicaciones multiproceso modernas, pools de workers, requisitos de aislamiento |
| Semántica de fallos            | Por proceso; el daemon reinicia únicamente el proceso fallido       |

Configura `bootstrap` en `IEcosystemAppEntry` para el modo module-worker
(`defineSystem` con `processes: [...]`), o `script` para el modo clásico de
un solo proceso.

## Manejador de aplicación {#app-handle}

`AppHandle` es el registro de supervisor por aplicación que mantiene el
orquestador internamente. Contiene:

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
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

El handshake de disponibilidad (`ready`) es obligatorio — el daemon no considera
que una aplicación está "en ejecución" hasta que al menos un proceso hijo reporta
que está listo.

## Cargador de arranque — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Carga el `bootstrapPath` explícito declarado en `IEcosystemAppEntry.bootstrap`.
En producción, cuando `bootstrapPath` apunta a `/src/<rel>.ts` y existe el
resultado de compilación correspondiente `/dist/<rel>.js`, `bootstrap-loader.ts`
asigna automáticamente ese archivo compilado (`toCompiledPath()`); no descubre
automáticamente archivos `<cwd>/dist/bootstrap.js` o `<cwd>/src/bootstrap.ts` no
declarados.

Cuando el archivo resuelto es TypeScript, se enruta a través del compilador TS
integrado. Cuando ya es JS compilado, se importa (`import`) directamente.

## Compilador TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

El lector de declaraciones compila las definiciones de arranque en TypeScript
con esbuild para que Node plano pueda inspeccionar la topología actualizada antes
de iniciar los workers. Las lecturas de declaraciones, las compilaciones de
workers y las recompilaciones observadas comparten `runtime-package-resolution.ts`:

- Las dependencias del espacio de trabajo en TypeScript se compilan con sus
  importaciones relativas, decoradores y propiedades de parámetros de constructor.
  Las exportaciones de paquetes solo ESM funcionan.
- Los paquetes compilados de SDK y del registro permanecen externos, preservando
  sus identidades de módulo e inyección de dependencias (DI) instaladas. Cada
  importación conserva la dependencia seleccionada desde su paquete original,
  incluida la versión de dependencia privada de una biblioteca.
- Las rutas externas son relativas al **directorio físico de salida**. Un proyecto
  registrado puede ser un enlace simbólico de directorio; Node resuelve ese enlace
  simbólico al importar la salida. Usar su profundidad léxica produciría una ruta
  de dependencia inválida. Las rutas ESM también preservan espacios, `#` y `%`
  mediante codificación de URL.

Califica un stack de desarrollo a través de su ruta registrada, incluido
cualquier enlace simbólico, no solo a través del checkout físico. Verifica un
lanzamiento inicial, una edición en una biblioteca compartida que active una
recompilación observada y un reinicio manual limpio después de desactivar la
observación. Esto comprueba la misma política de compilación usada por el
propietario residente.

> Este módulo está marcado como `@deprecated` — reemplazado por `BuildService`,
> que preempaqueta cada punto de entrada. Se mantiene como respaldo para
> `bootstrap-loader` y por compatibilidad con `classic-launcher`.

| Comportamiento                     | Cuándo                                        |
| ---------------------------------- | --------------------------------------------- |
| Compilación nueva                  | Arranque en frío; fallo de caché (por mtime de origen) |
| Salida en caché reutilizada        | El `mtime` de origen no ha cambiado desde la última compilación |
| Errores de compilación             | Lanzados — propagados al invocador            |
| Mapas de origen (source maps)      | No se emiten (`sourcemap: false`)             |
| Ubicación de salida                | Junto al origen como `<name>.omnitron-compiled.mjs` (ignorado por git), desvinculado tras importarse en la ruta del daemon — sin directorio de caché global |

## Resolvedor de dependencias — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Lee el grafo de topología implícito en las declaraciones `topology` de cada
proceso (`expose` / `access`). Calcula un orden de inicio tal que los
**proveedores** inicien antes que los **consumidores**:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Un proceso que declara `topology: { access: ['SomeService'] }` espera a que el
proceso que declara `topology: { expose: true }` sobre `SomeService` esté listo.
Los ciclos se detectan y se reportan como errores de configuración al arrancar.

## Enrutador de servicios — `service-router.ts` {#service-router--service-routerts}

Enruta las llamadas RPC entre el orquestador y los procesos individuales de la
aplicación. Cuando llega `exec({name, service, method, args})` del daemon, el
enrutador:

1. Busca el `AppHandle` por el nombre de la aplicación.
2. Encuentra el proceso dentro de la aplicación que aloja el servicio solicitado
   (mediante el mapa de servicios descubierto).
3. Reenvía la llamada a través del transporte Netron de ese proceso.
4. Devuelve el resultado.

Para el modo pool (`instances > 1`), el enrutador despacha mediante `execute()`
del pool de PM, que balancea la carga entre instancias usando una política de
elección entre dos opciones aleatorias (power-of-two-choices, P2C).

## Observador de archivos — `file-watcher.ts` {#file-watcher--file-watcherts}

En modo de desarrollo (o cuando `watch` está habilitado para una aplicación), el
orquestador ejecuta un `FileWatcher` por aplicación construido sobre el método
nativo de Node `fs.watch({ recursive: true })` (no chokidar). Al cambiar un
archivo:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heurísticas:

- **Las aplicaciones en modo bootstrap omiten `fs.watch` por completo.** Su grafo
  de importaciones es observado con precisión por `BuildService` (`context.watch`
  de esbuild), que sabe exactamente qué archivos contribuyen al paquete — ejecutar
  `fs.watch` sobre el mismo árbol además de eso producía disparadores de reinicio
  duplicados y escalonados (una causa principal de tormentas de reinicios en modo
  desarrollo).
- **Las aplicaciones clásicas / sin bootstrap** obtienen el observador `fs.watch`,
  que ante un cambio aplica debounce y luego llama a `restartApp`.
- Un directorio de observación faltante se registra en nivel **error** (de lo
  contrario la recarga en caliente falla silenciosamente), no en advertencia.
- **Compilar antes de detener e incidentes de observación:** antes de detener la
  generación que está sirviendo, el propietario de ejecución prepara todos los
  paquetes de procesos (o compila TypeScript clásico / ejecuta una comprobación de
  sintaxis de Node en JavaScript clásico). Una compilación fallida deja intactos el
  PID en servicio y el registro de observación, registra una lectura estructurada
  `SourceWatchReading` (`build.state`, `attempt`, `accepted` y un `issue` saneado
  expuesto por `omnitron watch status` y Console), y elimina los puntos de entrada
  compilados temporales propios al salir el proceso hijo.

El debounce predeterminado es de **300 ms**, sobrescribible por aplicación mediante
la configuración `watch`; al guardar desde el editor suelen generarse múltiples
eventos, por lo que el observador colapsa una ráfaga en un único reinicio por
ventana.

## Lanzador clásico — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Bifurca `entry.script` directamente en un grupo de procesos separado (compilando
`.ts` con esbuild con un respaldo en `tsx`) y espera a que esté listo. Gestiona:

- Redirección de stdio para recopilación de logs.
- Reenvío de señales (`SIGTERM` → hijo).
- Detección de fallos mediante observación del código de salida y limpieza de
  puntos de entrada compilados temporales propios al salir el hijo (ignorados por
  el observador de archivos).
- Temporizador de retroceso (backoff) para reinicio tras fallos por aplicación.

## Punto de entrada de module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

La clase genérica compatible con `@Process` que el runtime de workers de PM
instancia para cada entrada de topología basada en módulos (una por cada
`IProcessEntry`). El orquestador las conecta a través de un `ProcessSupervisor`
de PM en lugar de bifurcar este archivo directamente. Cada worker:

1. Recibe su `bootstrapPath` + `processName` mediante
   `init(bootstrapPath, processName)`.
2. Carga la definición de arranque para encontrar el `IProcessEntry`
   correspondiente.
3. Importa el archivo `module` del proceso.
4. Descubre el proveedor decorado con `@Service` en los metadatos del módulo.
5. Crea una `Application` de Titan con el módulo de la entrada.
6. Ejecuta el ciclo de vida (`onInit` → `onStart`; cuando se declara
   `activation: 'after-ready'`, `hooks.prepare(app, signal)` devuelve un
   `PreparedOperation`, y el propietario verifica todos los workers y sondas
   antes de llamar a `claim` y nuevamente antes de `activate`, drenando el
   trabajo preparado antes de la eliminación de proveedores).
7. Expone los métodos del servicio sobre Netron RPC y reporta que está listo.

Una invariante clave: el proceso hijo importa el **único archivo de módulo**
declarado en `IProcessEntry.module` — no todo el arranque — de modo que una
aplicación con 10 procesos carga 10 subconjuntos disjuntos de código.

## Identidad de Titan y rutas de aplicaciones instaladas {#titan-identity-and-installed-application-paths}

La aplicación y su adaptador de arranque deben resolver la misma instalación física de Titan. Dos copias de la misma versión exportan clases `Container` diferentes. Si la inyección de dependencias informa una discrepancia de identidad, comprueba ambas rutas en el diagnóstico de inicio y restaura la instalación congelada de la aplicación.

Tanto los daemons acoplados como los residentes resuelven el adaptador a partir de las dependencias actuales de la aplicación. Un lector nuevo se ejecuta una vez por generación de aplicación, de modo que los procesos únicos y los workers del pool comparten el adaptador elegido. Un adaptador dañado o una instalación de Titan diferente impiden el lanzamiento. Cuando solo está instalado Titan, la aplicación puede usar un adaptador del propietario que resuelva ese mismo Titan.

El modo acoplado también acepta un arranque simple sin ningún paquete del framework instalado ni declarado. En ese caso, el daemon proporciona su propio adaptador.

Este comportamiento se anuncia mediante la capacidad del propietario `applicationRuntimeResolution: 1`, reportada en `execution.ownerCapabilities` por `omnitron status --json` y la API compartida de estado del daemon. Los propietarios más antiguos pueden retener resoluciones de paquetes de Node entre reinicios de la aplicación. Reemplazar `node_modules` bajo la misma ruta absoluta de arranque puede entonces lanzar el adaptador anterior contra la nueva aplicación. Actualizar solo el backend no actualiza el resolvedor del propietario. Restaura el SDK coherente anterior de la aplicación o prepara una transición cualificada del propietario con una pausa y reversión de la aplicación.

Para una actualización del SDK en desarrollo, pausa únicamente los observadores de código fuente y las aplicaciones afectadas, realiza la instalación congelada normal de dependencias y luego reinicia esas aplicaciones mediante Omnitron para reconstruir sus puntos de entrada. Conserva las selecciones de observadores de otros proyectos. Verifica la disponibilidad antes de restaurar la selección original. La cualificación debe probar la actualización y la reversión bajo un mismo propietario residente; una importación exitosa desde una shell nueva no cubre su historial de resoluciones en caché.

Para una aplicación instalada, mantén cada revisión de código y sus dependencias en un directorio físico distinto. Conserva las rutas de registro y de estado del proyecto. Verifica el nuevo lanzamiento a través del propietario existente, repite el inicio ordinario de la aplicación y prueba el retorno a la instalación anterior. Comprueba los comandos de tareas por separado cuando una tarea programada lance su propio intérprete. Un stack de desarrollo local ordinario ejecuta su árbol de trabajo.

## Limpiador de procesos — `process-janitor.ts` {#process-janitor--process-janitorts}

Barrido en segundo plano que recoge:

- **Huérfanos** — procesos hijos cuyo `AppHandle` ya no
  existe (p. ej., el daemon fue terminado a mitad de la creación del proceso).
- **Zombis** — hijos finalizados cuyo estado de salida no ha sido
  recolectado.

Se ejecuta periódicamente; nunca es lo suficientemente agresivo como para terminar con hijos legítimos. La existencia del limpiador implica que un reinicio del daemon no deja una fuga de PIDs hijos huérfanos.

## Servicio de compilación — `build-service.ts` {#build-service--build-servicets}

Preempaqueta cada punto de entrada de proceso (mediante esbuild) en el directorio `.omnitron-build/` de la aplicación para que el daemon importe un único `bootstrap.js` compilado en lugar de recompilar el código fuente en cada lanzamiento. Esta es la ruta de empaquetado en tiempo de ejecución; también impulsa el observador del grafo de importaciones de esbuild utilizado para la recarga en caliente en modo bootstrap.

> El **tarball** de despliegue para `omnitron deploy build <app>` sigue
> una ruta separada: pasa por `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), que ejecuta el comando
> `pnpm build` de la aplicación, resuelve las dependencias del espacio de trabajo y escribe
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. La
> CLI informa la ruta, versión, tamaño y suma de verificación del artefacto.

## Semántica de recarga {#reload-semantics}

`omnitron reload <app>` activa una recarga progresiva donde sea compatible:

- En **modo module-worker**: `ProcessSupervisor.restartChild()` reinicia cada
  proceso hijo declarado de forma secuencial, **deteniéndose en el primer fallo de un hijo,
  cambio de identidad o tiempo de espera de salud de 30 segundos** en lugar de continuar con los hijos
  siguientes. Los pools de múltiples instancias (`instances > 1`)
  drenan los workers mientras preparan los reemplazos; los hijos de instancia única se detienen
  y se reinician con una breve interrupción.
- En **modo clásico** (o cualquier aplicación sin supervisor): recurre directamente a
  `restartApp(name)` (detener y luego iniciar; sin bifurcación paralela).

(Omitir `<app>` en `omnitron reload` invoca `restartAll()`.)

## Control de observación (API del operador) {#watch-control-operator-api}

El servicio `OmnitronDaemon` expone:

| Método                                    | Efecto                                                |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Inicia la observación de las aplicaciones listadas (todas si se omite) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Detiene todos los observadores de archivos            |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` donde cada entrada incluye `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Inspecciona, pausa o reanuda la observación de código fuente por aplicación con recibos |

La CLI expone esto implícitamente mediante la bandera `--no-watch`
en `omnitron up`; en tiempo de ejecución, puedes alternar el estado sin reiniciar.

## Observabilidad por aplicación {#per-app-observability}

Cada aplicación lanzada informa:

- **Registros de stdio** → ingeridos por el servicio recopilador de registros del daemon.
- **Métricas de proceso** muestreadas por el daemon. Las muestras de los workers llegan al controlador a través del buzón de salida de replicación autenticado.
- **Sondas de salud** → consultadas por el planificador de salud del daemon.
- **Listo / apagado** → negociación IPC en el canal de bifurcación.

El orquestador instrumenta cada bifurcación para que estas señales sean
automáticas; las aplicaciones no tienen que cablear nada explícitamente más allá de
cargar los módulos `titan-health` / `titan-metrics`.

## Recuperación ante fallos {#failure-recovery}

| Síntoma                            | Respuesta del orquestador                                      |
| ---------------------------------- | -------------------------------------------------------------- |
| El hijo finaliza con código distinto de cero | Aplica la política de reinicio; retroceso exponencial; persiste `restarts++` |
| El hijo agota el tiempo de espera en la negociación de disponibilidad | Se trata como fallo de inicio; retroceso exponencial; reintenta hasta `maxRestarts` |
| Discrepancia de identidad del contenedor | Expone el error; marca la aplicación como `crashed`; sin reintento automático |
| Error de compilación de TS         | Expone el error; en modo desarrollo, el observador volverá a intentarlo al siguiente guardado |
| Módulo de arranque no encontrado   | Marca `crashed`; expone el error del cargador                  |
| El limpiador encuentra un huérfano | Envía `SIGKILL` al huérfano; registra el evento                |

## Antipatrones {#anti-patterns}

- **Un único arranque enorme con muchos `@Module` en modo clásico.**
  Carga todo en un solo proceso. Prefiere el modo module-worker con
  un proceso por responsabilidad.
- **Manipular la base de datos de estado del daemon para eliminar una aplicación fallida.** Usa
  `omnitron stop project/stack/app` para gestionar la aplicación afectada.
- **Observador de archivos en producción.** Desperdicia CPU y conlleva el riesgo de
  recargar producción en caliente por accidente al enviar una configuración. Los ecosistemas de
  producción deben establecer `watch: false` en la entrada del stack o de la aplicación
  (o iniciar el daemon con `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Declaraciones de topología cíclicas.** El resolvedor de dependencias
  detecta ciclos y rechaza el inicio. Refactoriza para romper el
  ciclo (a menudo: introduce un módulo de interfaz compartida que ambos
  lados importen).
- **Mezclar modo clásico y modo worker en una misma aplicación.** Elige uno. El
  orquestador puede ejecutar ambos modos en paralelo, pero solo entre
  aplicaciones; dentro de una misma aplicación, el modo es global.

## Confirmaciones de detención {#stop-acknowledgements}

Una aplicación se marca como `stopped` solo después de que su supervisor, el grupo de procesos clásico y los pools de topología confirmen la terminación. Los pools con fallos conservan sus identificadores para recuperación. El lanzador clásico utiliza el asistente de terminación de procesos de Titan; una señal enviada o una espera expirada no pueden convertirse en una detención exitosa.

El desmontaje de infraestructura informa los contenedores con fallos y conserva la propiedad del stack y las reservas de puertos hasta que la eliminación tenga éxito. El adaptador de Docker de Xec resuelve un nombre a un ID de contenedor inmutable y verifica su ausencia tras la eliminación. Un nombre reemplazado, un daemon no disponible o una solicitud denegada constituyen un fallo explícito.

El adaptador de Docker de Xec respeta el período de gracia de detención solicitado y da margen temporal para la confirmación del transporte. Si el plazo expira, el resultado es desconocido. Inspecciona el contenedor por su ID original antes de reintentar o escalar.

La retirada del servicio RPC forma parte de la confirmación. Una retirada fallida conserva su enrutador para reintentos mientras la terminación del proceso continúa ejecutándose. Los pools destruidos rechazan creaciones tardías en segundo plano; la destrucción es terminal.

El propietario almacena una barrera SQLite de durabilidad FULL por proyecto/stack. Vincula la detención a generaciones exactas de identificadores y a una identidad de operación. La reanudación automática no puede anular una detención deliberada. Consulta [detenciones confirmadas de stack](./projects.md#confirmed-stack-stops) para ver los recibos de controlador/nodo, los requisitos previos de despliegue y los límites de asignación restantes.

## Véase también {#see-also}

- [Daemon](./daemon.md) — qué invoca al orquestador
- [Arquitectura](./architecture.md) — dónde encaja el orquestador
- [titan-pm](../titan/modules/pm.mdx) — el gestor de procesos sobre el que se
  construye el orquestador
- [Referencia de servicios](./services-reference.md) — `OmnitronDaemon.exec`
  enruta a través del enrutador de servicios
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
