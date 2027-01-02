---
sidebar_position: 5
id: "es/omnitron/orchestrator"
slug: "/es/docs/omnitron/orchestrator"
title: "Orquestador"
description: "El pipeline de lanzamiento por aplicación: bootstrap, bifurcación, vigilancia y traspaso."
locale: "es"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "9d558d7902eb47d5"
---

# Orquestador {#orchestrator}

El orquestador es el pipeline de lanzamiento por aplicación del daemon. El
daemon decide **cuándo** iniciar una aplicación; el orquestador gestiona el
**cómo**: localizar el bootstrap, compilar TypeScript si es necesario,
resolver dependencias, bifurcar los procesos hijos adecuados, conectar la DI,
adjuntar un observador de archivos en desarrollo, supervisar fallos y realizar el apagado
de forma limpia.

Verificado contra `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — servicio de nivel superior
- `app-handle.ts` — estado del supervisor por aplicación
- `bootstrap-loader.ts` — localiza + carga bootstrap.{js,ts}
- `bootstrap-process.ts` — punto de entrada de bootstrap por aplicación (clásico)
- `module-worker-process.ts` — punto de entrada por proceso (modo worker)
- `classic-launcher.ts` — bifurca el bootstrap en modo clásico
- `ts-compiler.ts` — compilación TypeScript JIT
- `file-watcher.ts` — recarga en caliente en desarrollo
- `dependency-resolver.ts` — orden de inicio según la topología
- `service-router.ts` — enrutamiento RPC hacia aplicaciones
- `process-janitor.ts` — recolección de procesos huérfanos y zombis
- `build-service.ts` — paquete / tarball de producción
:::

## Dos modos de lanzamiento {#two-launch-modes}

El orquestador admite dos formas distintas de lanzamiento de aplicaciones. El modo se
selecciona estrictamente a partir de la declaración `IEcosystemAppEntry`: las entradas que definen `bootstrap`
se ejecutan en **modo bootstrap (module-worker)**, mientras que las que definen `script` se ejecutan en
**modo clásico**.

### Modo clásico {#classic-mode}

Un único proceso hijo ejecuta directamente el archivo `script` de la entrada en un grupo de procesos
desacoplado. Ese punto de entrada es responsable de crear cada
`Application`, cada `@Module` y cualquier gestión interna de
subprocesos.

| Rasgo                          | Comportamiento                                     |
| ------------------------------ | -------------------------------------------------- |
| Bifurcaciones                  | 1 por aplicación                                   |
| Memoria                        | Todos los módulos de Titan en un solo proceso      |
| Tiempo de arranque             | Mayor — carga todo                                 |
| Caso de uso                    | Aplicaciones heredadas, servicios de estilo monolítico |
| Semántica de fallos            | A nivel de aplicación; todo el proceso muere y el daemon lo reinicia |

### Modo module-worker (predeterminado para aplicaciones nuevas) {#module-worker-mode-default-for-new-apps}

Un proceso hijo por cada `IProcessEntry` declarado en
`defineSystem({processes: [...]})`. Cada proceso hijo importa **únicamente**
el archivo de módulo de ese proceso y ejecuta `Application.create(module)`
directamente.

| Rasgo                          | Comportamiento                                                  |
| ------------------------------ | --------------------------------------------------------------- |
| Bifurcaciones                  | N — una por cada `IProcessEntry` (× `instances`)                |
| Memoria                        | Mínima por proceso — solo lo que usa ese módulo                 |
| Tiempo de arranque             | Menor por proceso; el total puede ser similar pero paralelizable |
| Caso de uso                    | Aplicaciones multiproceso modernas, pools de workers, requisitos de aislamiento |
| Semántica de fallos            | Por proceso; el daemon reinicia únicamente el proceso que falló |

Defina `bootstrap` en `IEcosystemAppEntry` para el modo module-worker (`defineSystem`
con `processes: [...]`), o `script` para el modo clásico de un solo proceso.

## Manejador de aplicación {#app-handle}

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

Un `AppHandle` por aplicación. El manejador sobrevive a los reinicios; la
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
que una aplicación esté "en ejecución" hasta que al menos un proceso hijo informa que está listo.

## Cargador de bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Carga la ruta explícita `bootstrapPath` declarada en `IEcosystemAppEntry.bootstrap`.
En producción, cuando `bootstrapPath` apunta a `/src/<rel>.ts` y existe la salida compilada
correspondiente `/dist/<rel>.js`, `bootstrap-loader.ts` apunta automáticamente a ese
archivo compilado (`toCompiledPath()`); no descubre automáticamente archivos no declarados
como `<cwd>/dist/bootstrap.js` o `<cwd>/src/bootstrap.ts`.

Cuando el archivo resuelto es TypeScript, se enruta a través del compilador
de TS integrado. Cuando ya es JS compilado, se importa directamente mediante `import`.

## Compilador de TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

El lector de declaraciones compila definiciones de bootstrap en TypeScript con esbuild para que
Node estándar pueda inspeccionar la topología reciente antes de iniciar los workers. Las lecturas de declaraciones,
las compilaciones de workers y las recompilaciones vigiladas comparten `runtime-package-resolution.ts`:

- Las dependencias TypeScript del espacio de trabajo se compilan con sus importaciones relativas,
  decoradores y propiedades de parámetros del constructor. Las exportaciones de paquetes exclusivamente ESM funcionan.
- Los paquetes compilados de SDK y del registro permanecen externos, preservando sus identidades de
  módulo y DI instaladas. Cada importación conserva la dependencia seleccionada de su
  paquete original, incluida la versión de dependencia privada de una biblioteca.
- Las rutas externas son relativas al **directorio físico de salida**. Un proyecto registrado
  puede ser un enlace simbólico de directorio; Node resuelve ese enlace simbólico al importar
  la salida. Usar su profundidad léxica produciría una ruta de dependencia inválida.
  Las rutas ESM también preservan espacios, `#` y `%` mediante codificación de URL.

Califique un stack de desarrollo a través de su ruta registrada, incluido cualquier enlace simbólico,
y no solo a través del checkout físico. Verifique un lanzamiento inicial, una edición de biblioteca compartida
que active una recompilación vigilada y un reinicio manual limpio después de desactivar
la vigilancia. Esto comprueba la misma política de compilación utilizada por el propietario residente.

| Comportamiento                     | Cuándo                                        |
| ---------------------------------- | --------------------------------------------- |
| Compilación limpia                 | En cada llamada a `compileBootstrap` (sin caché de mtime ni reutilización entre lanzamientos) |
| Errores de compilación             | Se lanzan — expuestos al llamador             |
| Source maps                        | Externos (`sourcemap: 'external'`) cuando se proporciona `onInputs`; en caso contrario `false` |
| Ubicación de salida                | Junto al origen como un archivo oculto exclusivo `0o600` `.${name}.<uuid>.omnitron-compiled.mjs` (ignorado por git), desvinculado al liberar / salir del proceso — sin directorio de caché global |

## Resolvedor de dependencias — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Lee el grafo de topología implícito en las declaraciones `topology` de cada proceso
(`expose` / `access`). Calcula un orden de inicio tal que los
**proveedores** inicien antes que los **consumidores**:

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
errores de configuración durante el arranque.

## Enrutador de servicios — `service-router.ts` {#service-router--service-routerts}

Enruta llamadas RPC entre el orquestador y los procesos individuales de las
aplicaciones. Cuando llega `exec({name, service, method,
args})` del daemon, el enrutador:

1. Busca el `AppHandle` por nombre de aplicación.
2. Encuentra el proceso dentro de la aplicación que aloja el servicio
   solicitado (mediante el mapa de servicios descubierto).
3. Redirige la llamada a través del transporte Netron de ese proceso.
4. Devuelve el resultado.

Para el modo pool (`instances > 1`), el enrutador despacha a través de
`execute()` del pool de PM, que balancea la carga entre instancias
mediante una política de elección entre dos opciones (P2C).

## Observador de archivos — `file-watcher.ts` {#file-watcher--file-watcherts}

En modo desarrollo (o cuando `watch` está habilitado en una aplicación), el
orquestador ejecuta un `FileWatcher` por aplicación basado en el
`fs.watch({ recursive: true })` nativo de Node (no en chokidar). Cuando cambia un archivo:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heurísticas:

- **Las aplicaciones en modo bootstrap omiten `fs.watch` por completo.** Su grafo de
  importación es vigilado con precisión por `BuildService` (`context.watch` de esbuild),
  que sabe exactamente qué archivos contribuyen al paquete; ejecutar `fs.watch` sobre el
  mismo árbol además de eso producía disparadores de reinicio duplicados y escalonados
  (una causa principal de tormentas de reinicios en modo desarrollo).
- **Las aplicaciones clásicas / sin bootstrap** obtienen el observador `fs.watch`,
  que ante un cambio aplica debounce y luego llama a `restartApp`.
- Un directorio de vigilancia faltante se registra en nivel **error** (de lo contrario la
  recarga en caliente falla silenciosamente), no en warn.
- **Compilar antes de detener e incidentes de vigilancia:** antes de detener la generación en servicio,
  el propietario de ejecución prepara todos los paquetes de procesos (o compila TypeScript clásico /
  ejecuta una verificación de sintaxis de Node en JavaScript clásico). Una compilación fallida deja intactos
  el PID en servicio y el registro de vigilancia, registra un `SourceWatchReading` estructurado
  (`build.state`, `attempt`, `accepted` e `issue` saneado expuesto por
  `omnitron watch status` y Console), y elimina los puntos de entrada compilados temporales propios
  al salir el proceso hijo.

El debounce predeterminado es de **300 ms**, sobrescribible por aplicación mediante la
configuración `watch`; los guardados del editor a menudo generan múltiples eventos, por lo que
el observador colapsa una ráfaga en un único reinicio por ventana.

## Lanzador clásico — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Bifurca `entry.script` directamente en un grupo de procesos desacoplado (compilando `.ts` mediante
esbuild con un respaldo de `tsx`) y espera la disponibilidad. Gestiona:

- Canalización de stdio para la recolección de logs.
- Reenvío de señales (`SIGTERM` → hijo).
- Detección de fallos mediante observación del código de salida y limpieza de puntos de entrada compilados temporales propios al salir el proceso hijo (ignorados por el observador de archivos; los temporizadores de retroceso de enfriamiento para reinicio tras fallo en modo clásico los gestiona `OrchestratorService.coolDownTimers`).

## Punto de entrada de module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

La clase genérica compatible con `@Process` que el runtime de workers de PM
instancia para cada entrada de topología basada en módulos (una por cada
`IProcessEntry`). El orquestador las conecta mediante un
`ProcessSupervisor` de PM en lugar de bifurcar este archivo directamente. Cada
worker:

1. Recibe su `bootstrapPath` + `processName` mediante
   `init(bootstrapPath, processName)`.
2. Carga la definición de bootstrap para encontrar el
   `IProcessEntry` coincidente.
3. Importa el archivo `module` del proceso.
4. Descubre el proveedor decorado con `@Service` en los metadatos
   del módulo.
5. Crea una `Application` de Titan con el módulo de la entrada.
6. Ejecuta el ciclo de vida (`onInit` → `onStart`; cuando se declara `activation: 'after-ready'`,
   `hooks.prepare(app, signal)` devuelve una `PreparedOperation`, y el propietario verifica
   todos los workers y las sondas antes de llamar a `claim` y nuevamente antes de `activate`, drenando
   el trabajo preparado antes de descartar los proveedores).
7. Expone los métodos del servicio mediante RPC de Netron e informa que está
   listo.

Un invariante clave: el proceso hijo importa el **único archivo de módulo**
declarado en `IProcessEntry.module` —no todo el bootstrap—,
de modo que una aplicación con 10 procesos carga 10 subconjuntos disjuntos de código.

## Identidad de Titan y rutas de aplicaciones instaladas {#titan-identity-and-installed-application-paths}

La aplicación y su adaptador de arranque deben resolver la misma instalación física de Titan. Dos copias de la misma versión exportan clases `Container` diferentes. Si la inyección de dependencias reporta una discordancia de identidad, verifique ambas rutas en el diagnóstico de inicio y restaure la instalación congelada de la aplicación.

Tanto los demonios acoplados como los residentes resuelven el adaptador a partir de las dependencias actuales de la aplicación. Un lector nuevo se ejecuta una vez por generación de la aplicación, de modo que los procesos únicos y los workers del pool comparten el adaptador elegido. Un adaptador dañado o una instalación de Titan diferente impiden el lanzamiento. Cuando solo Titan está instalado, la aplicación puede usar un adaptador del propietario que resuelva ese mismo Titan.

El modo acoplado también acepta un arranque simple sin ningún paquete de framework instalado ni declarado. En ese caso, el demonio proporciona su propio adaptador.

Este comportamiento se anuncia como la capacidad del propietario `applicationRuntimeResolution: 1`, reportada en `execution.ownerCapabilities` por `omnitron status --json` y la API compartida de estado del demonio. Los propietarios anteriores pueden retener resoluciones de paquetes de Node entre reinicios de la aplicación. Reemplazar `node_modules` bajo la misma ruta absoluta de arranque puede entonces lanzar el adaptador anterior contra la nueva aplicación. Actualizar solo el backend no actualiza el resolvedor del propietario. Restaure el SDK coherente anterior de la aplicación o prepare una transición calificada del propietario con una pausa de la aplicación y reversión.

Para una actualización del SDK de desarrollo, pause únicamente los observadores de código fuente y las aplicaciones afectadas, realice la instalación normal de dependencias congeladas y luego reinicie esas aplicaciones a través de Omnitron para reconstruir sus puntos de entrada. Preserve las selecciones de observadores de otros proyectos. Verifique la disponibilidad antes de restaurar la selección original. La calificación debe probar la actualización y la reversión bajo un mismo propietario residente; una importación exitosa desde un shell nuevo no cubre su historial de resoluciones en caché.

Para una aplicación instalada, mantenga cada revisión de código y sus dependencias en un directorio físico distinto. Preserve las rutas de registro y estado del proyecto. Verifique el nuevo lanzamiento a través del propietario existente, repita el inicio ordinario de la aplicación y pruebe el retorno a la instalación anterior. Verifique los comandos de trabajo por separado cuando un trabajo programado lance su propio intérprete. Un stack ordinario de desarrollo local ejecuta su árbol de trabajo.

## Limpiador de procesos — `process-janitor.ts` {#process-janitor--process-janitorts}

Barrido en segundo plano que recolecta:

- **Huérfanos** — procesos hijo cuyo `AppHandle` ya no
  existe (p. ej., el demonio fue terminado a mitad de la creación del proceso).
- **Zombis** — procesos hijo finalizados cuyo estado de salida no ha sido
  recolectado.

Se ejecuta periódicamente; nunca es tan agresivo como para terminar hijos
legítimos. La existencia del limpiador significa que un reinicio del demonio no
deja una fuga de PID de hijos huérfanos.

## Servicio de compilación — `build-service.ts` {#build-service--build-servicets}

Preempaqueta cada punto de entrada de proceso (mediante esbuild) en el
directorio `.omnitron-build/` de la aplicación para que el demonio importe un único
archivo compilado `bootstrap.js` en lugar de recompilar el código fuente en cada lanzamiento.
Esta es la ruta de empaquetado en tiempo de ejecución; también controla el observador
del grafo de importación de esbuild utilizado para la recarga en caliente en modo bootstrap.

> El **archivo tar** de despliegue para `omnitron deploy build <app>` sigue
> una ruta separada: pasa por `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), que ejecuta el
> `pnpm build` de la aplicación, resuelve las dependencias del espacio de trabajo y escribe
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. La
> CLI informa la ruta del artefacto, la versión, el tamaño y la suma de verificación.

## Semántica de recarga {#reload-semantics}

`omnitron reload <app>` activa una recarga progresiva donde sea compatible:

- En **modo module-worker**: `ProcessSupervisor.restartChild()` reinicia cada
  proceso hijo declarado de forma secuencial, **deteniéndose ante el primer fallo de un hijo,
  cambio de identidad o tiempo de espera de salud de 30 segundos** en lugar de continuar con los
  hijos siguientes. Los pools de múltiples instancias (`instances > 1`)
  drenan los workers mientras preparan los reemplazos; los hijos de instancia única se detienen
  y reinician con una breve interrupción.
- En **modo clásico** (o cualquier aplicación sin supervisor): recurre directamente a
  `restartApp(name)` (detener y luego iniciar; sin bifurcación paralela).

(Omitir `<app>` en `omnitron reload` llama a `restartAll()`.)

## Control de observación (API de operador) {#watch-control-operator-api}

El servicio `OmnitronDaemon` expone:

| Método                                    | Efecto                                                |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Inicia la observación de las aplicaciones indicadas (todas si se omite) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Detiene todos los observadores de archivos            |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` donde cada entrada incluye `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Inspecciona, pausa o reanuda la observación de código fuente por aplicación con recibos |

La CLI expone estas opciones implícitamente mediante la bandera `--no-watch`
en `omnitron up` — en tiempo de ejecución, puede alternarlas sin reiniciar.

## Observabilidad por aplicación {#per-app-observability}

Cada aplicación lanzada reporta:

- **Registros de stdio** → ingeridos por el servicio recopilador de registros del demonio.
- **Métricas de proceso** muestreadas por el demonio. Las muestras de los workers llegan al controlador a través de la bandeja de salida de replicación autenticada.
- **Sondas de salud** → extraídas por el planificador de salud del demonio.
- **Listo / apagado** → protocolo de enlace IPC en el canal fork.

El orquestador instrumenta cada proceso bifurcado para que estas señales sean
automáticas — las aplicaciones no tienen que conectar nada explícitamente más allá
de cargar los módulos `titan-health` / `titan-metrics`.

## Recuperación ante fallos {#failure-recovery}

| Síntoma                            | Respuesta del orquestador                                          |
| ---------------------------------- | ------------------------------------------------------------------ |
| El hijo sale con código distinto de cero | Aplica la política de reinicio; espera exponencial; persiste `restarts++` |
| El hijo agota el tiempo de espera en el handshake de disponibilidad | Lo trata como fallo de inicio; espera exponencial; reintenta hasta `maxRestarts` |
| Discordancia de identidad del contenedor | Expone el error; marca la aplicación como `crashed`; sin reintento automático |
| Error de compilación de TS         | Expone el error; si está en modo dev, el observador volverá a intentarlo al guardar de nuevo |
| Módulo de arranque no encontrado   | Marca como `crashed`; expone el error del cargador                 |
| El limpiador encuentra un huérfano | Envía `SIGKILL` al huérfano; registra en el log                    |

## Antipatrones {#anti-patterns}

- **Un único arranque enorme con muchos `@Module` en modo clásico.**
  Carga todo en un solo proceso. Prefiera el modo module-worker con
  un proceso por responsabilidad.
- **Manipular la base de datos de estado del demonio para eliminar una aplicación caída.** Use
  `omnitron stop project/stack/app` para gestionar la aplicación afectada.
- **Observador de archivos en producción.** Desperdicia CPU y conlleva el riesgo de
  recargar en caliente producción accidentalmente al enviar una configuración. Los ecosistemas
  de producción deben establecer `watch: false` en la entrada del stack o de la aplicación
  (o iniciar el demonio con `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Declaraciones de topología cíclicas.** El resolvedor de dependencias
  detecta ciclos y se niega a iniciar. Refactorice para romper el
  ciclo (a menudo: introduzca un módulo de interfaz compartido que ambos
  lados importen).
- **Mezclar modo clásico y modo worker en una misma aplicación.** Elija uno. El
  orquestador puede ejecutar ambos modos en paralelo, pero solo entre
  aplicaciones distintas — dentro de una misma aplicación, el modo es global.

## Confirmaciones de detención {#stop-acknowledgements}

Una aplicación se marca como `stopped` únicamente después de que su supervisor, grupo de procesos clásico
y pools de topología confirmen la terminación. Los pools fallidos conservan sus identificadores para su
recuperación. El lanzador clásico utiliza el asistente de terminación de procesos de Titan; una señal
enviada o una espera expirada no pueden convertirse en una detención exitosa.

El desmontaje de infraestructura reporta los contenedores fallidos y retiene la propiedad del stack y
las reservas de puertos hasta que la eliminación tenga éxito. El adaptador Docker de Xec resuelve un nombre
a un ID de contenedor inmutable y verifica su ausencia después de la eliminación. Un nombre reemplazado,
un demonio no disponible o una solicitud denegada constituyen un fallo explícito.

El adaptador Docker de Xec preserva el período de gracia de detención solicitado y concede
tiempo para la confirmación de transporte. Si el plazo expira, el resultado
es desconocido. Inspeccione el contenedor por su ID original antes de reintentar o
escalar.

La retirada del servicio RPC forma parte de la confirmación. Una retirada fallida conserva
su enrutador para reintentos mientras la terminación del proceso sigue ejecutándose. Los pools destruidos rechazan
las creaciones tardías en segundo plano; la destrucción es terminal.

El propietario almacena una barrera SQLite de durabilidad FULL por proyecto/stack. Esta vincula la detención
con generaciones exactas de identificadores y una identidad de operación. La reanudación automática no puede
anular una detención deliberada. Consulte [detenciones confirmadas de stack](./projects.md#confirmed-stack-stops)
para ver los recibos de controlador/nodo, los requisitos previos de despliegue y los límites de asignación restantes.

## Véase también {#see-also}

- [Demonio](./daemon.md) — qué invoca al orquestador
- [Arquitectura](./architecture.md) — dónde encaja el orquestador
- [titan-pm](../titan/modules/pm.mdx) — el gestor de procesos sobre el que
  se construye el orquestador
- [Referencia de servicios](./services-reference.md) — `OmnitronDaemon.exec`
  se enruta a través del enrutador de servicios
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
