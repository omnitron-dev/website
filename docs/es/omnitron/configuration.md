---
sidebar_position: 7
id: "es/omnitron/configuration"
slug: "/es/docs/omnitron/configuration"
title: "Configuración"
description: "Todos los campos de omnitron.config.ts, defineEcosystem() y defineSystem()."
locale: "es"
canonicalId: "omnitron/configuration"
canonicalSha256: "1ccc3c62490236fa"
---

# Configuración {#configuration}

Un repositorio es un [proyecto con múltiples stacks](./projects.md). Use la configuración raíz para las definiciones compartidas de aplicaciones; las configuraciones adicionales pueden aportar stacks con nombre sin crear proyectos adicionales.

Omnitron se controla mediante dos archivos:

| Archivo | Propósito | Importaciones |
| ------- | --------- | ------------- |
| `omnitron.config.ts` (raíz del repositorio) | **Ecosistema** — qué aplicaciones existen, stacks, infraestructura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (por aplicación) | **Sistema** — qué procesos ejecuta la aplicación | `defineSystem({ ... })` |

El ecosistema exporta datos o una factoría como `default`; el bootstrap exporta su definición de sistema. El cargador del ecosistema busca en el directorio del proyecto seleccionado `omnitron.config.ts`, luego `.js` y después `.mjs`. Se puede seleccionar un archivo explícito con `loadEcosystemConfigFile`. El daemon lee el bootstrap de cada aplicación al iniciar.

Verificado contra `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
define-system.ts, defaults.ts).

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

El supervisor, la monitorización y el registro usan sus valores predeterminados cuando se omiten sus secciones de configuración.

### Factorías y lecturas frescas de configuración {#factories-and-fresh-configuration-reads}

Una factoría asíncrona puede separar las entradas de compilación de los secretos en tiempo de ejecución:

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` es la fase predeterminada. El compilador de lanzamientos habitual proporciona `release`; no necesita leer el token del ejemplo. La aplicación seleccionada del ejemplo debe seguir declarando un bootstrap, un script o una referencia exacta de lanzamiento. Las entradas de compilación y los registros importados participan en la [admisión de fuentes](./releases.md).

Cada lectura evalúa el archivo real y su grafo completo de importaciones nativas en un proceso nuevo de corta duración. Cambiar una importación transitiva surte efecto en la siguiente recarga; no queda ninguna caché de ESM o CommonJS retenida de una selección anterior. TypeScript, `import.meta.url`, `createRequire`, el directorio de trabajo invocador y el entorno actual conservan su significado habitual. Posteriormente, las rutas relativas de las aplicaciones se anclan al directorio de configuración; un `cwd` absoluto explícito se conserva.

La factoría devuelve objetos declarativos simples, arreglos y valores primitivos finitos. Los valores `undefined` opcionales se conservan. Las funciones dentro del resultado, los descriptores de acceso, las instancias de clase, los ciclos, los símbolos y los valores bigint se rechazan en lugar de eliminarse o convertirse silenciosamente. Coloque los hooks de ciclo de vida ejecutables en `defineSystem`, no en el resultado del ecosistema. Una factoría no debe iniciar servicios ni depender de modificar `process.env` del controlador: su proceso finaliza tras la lectura. La configuración sigue siendo código ejecutable de confianza con acceso al sistema de archivos y a la red; este aislamiento controla la frescura y el tiempo de vida, no los permisos.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` tiene un valor predeterminado de 60 segundos y acepta un valor positivo de hasta diez minutos. Las lecturas de definición y de ecosistema utilizan el mismo ciclo de vida hijo: el llamador espera el resultado y la salida del proceso, un plazo límite finaliza el lector y la desconexión del padre termina una lectura asíncrona pendiente. La salida es privada y está limitada a 1 MiB; los datos devueltos están limitados a 16 MiB. Los fallos conservan una razón y una causa acotadas y con credenciales censuradas. La salida de importación no contamina el JSON de la CLI.

### Campos de nivel superior — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Campo          | Tipo                                                       | Requerido | Valor predeterminado                 |
| -------------- | ---------------------------------------------------------- | :-------: | ------------------------------------ |
| `project`      | `string`                                                   |           | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |     ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |           | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |           | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |           | puerto `8080`, imagen `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |           | one_for_one / 5 / 60 000 ms / expo (opcional en `defineEcosystem`, rellenado en el `IEcosystemConfig` resuelto) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |           | 15 s / 5 s (opcional en `defineEcosystem`, rellenado en el `IEcosystemConfig` resuelto) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |           | info / 50 MB / 10 / true / 14 días (opcional en `defineEcosystem`, rellenado en el `IEcosystemConfig` resuelto) |

`StackName` es `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Cada entrada en `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
  internalServices?: InternalServicePlan; // owner-generated internal-group launch pins; forbidden in project input
}
```

| Campo           | Propósito                                                                 |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID único de aplicación — usado por todos los comandos de la CLI           |
| `bootstrap`     | Ruta de bootstrap fuente o compilada, relativa a `cwd` o absoluta         |
| `script`        | Ruta a un `main.ts` clásico (aplicaciones heredadas de un solo proceso)   |
| `enabled`       | `false` la omite durante `startAll`                                       |
| `critical`      | Fallar más allá de `maxRestarts` detiene el **daemon**                    |
| `dependsOn`     | Espera hasta que estas aplicaciones informen estado saludable antes de iniciar esta |
| `env`           | Variables de entorno a nivel de aplicación combinadas sobre el entorno del proceso |
| `cwd`           | Base para rutas relativas; asignada automáticamente al directorio de la configuración |
| `restartPolicy` | Anulación por aplicación de `supervision` del ecosistema (incluido `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) que importa un artefacto de lanzamiento verificado del productor |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Punto de entrada compilado, entrada de verificación solo de solicitud y raíz de límite instalada para aplicaciones respaldadas por lanzamientos |
| `startupTimeout`| Milisegundos máximos para el handshake de disponibilidad antes de considerarse fallido (valores predeterminados: `60_000` ms para hijos con bootstrap, `30_000` ms para aplicaciones clásicas con `script`) |
| `watch`         | Observación de archivos en modo desarrollo: cadena=directorio; configuración completa; o `false` |
| `staticCheckoutFiles` | Activos estáticos de navegador exactos rastreados y relativos a cwd (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) en aplicaciones clásicas con `watch: false` elegibles para `omnitron sdk reattest` solo de checkout |
| `internalServices` | `InternalServicePlan` generado por el propietario que transporta metadatos fijados de contenedor en red aislada y endpoints para workers instalados; se rechaza si se suministra en la configuración del proyecto |

Una entrada del ecosistema describe una aplicación. Declare los recuentos de réplicas en las entradas de proceso individuales de `defineSystem` con `processes[].instances`; una entrada clásica de `script` inicia un proceso. No existe una anulación de `instances` para toda la aplicación. Un multiplicador distinto de uno en una configuración existente se rechaza antes de los cambios de ciclo de vida en lugar de iniciar silenciosamente menos procesos de los solicitados. El redimensionamiento del grupo en tiempo de ejecución utiliza `omnitron scale <app> <count> --process <pool>` y no reescribe la topología declarada.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` contiene entre 1 y 16 comprobaciones con nombres únicos. `intervalMs` (de 1 a 300 segundos; 5 segundos por defecto) acota la reutilización de resultados; `timeoutMs` (de 100 ms a 10 segundos; 3 segundos por defecto) acota cada comprobación HTTP. Las sondas HTTP declaran `url`, un `expectedStatus` opcional de éxito y un `expect` opcional con entre 1 y 16 campos escalares JSON exactos.
Una sonda de latido (heartbeat) por aplicación clásica declara `file` relativo a `cwd` y `maxAgeMs` (de 1 segundo a 24 horas). Combine múltiples comprobaciones de dominio en ese informe.
Las aplicaciones bootstrap informan el trabajo completado mediante `hooks.onHealthCheck`.
Consulte los [ejemplos de disponibilidad y latido](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

El observador del sistema de archivos compara segmentos de ruta completos: `['test']` excluye un directorio de pruebas; `['test/**']` no es un patrón glob y no coincide con ningún segmento. Los valores predeterminados incluyen `node_modules`, `dist`, `.git` y directorios de pruebas. Los cambios en el código fuente bootstrap utilizan el grafo de importaciones del compilador, incluidas las bibliotecas del espacio de trabajo. Consulte la [receta de desarrollo](./recipes.md) para conocer ambos modos del observador.

Watch es una política de aplicación dentro de un propietario compartido. Las versiones instaladas se excluyen tanto de los observadores como de la compilación de código fuente, incluso cuando otras aplicaciones utilizan el modo de desarrollo. Su `releaseRoot` marca el límite de ejecución instalada; los recibos de lanzamiento y las comprobaciones de integridad siguen autenticando sus archivos. No añada `releaseRoot` a una entrada de código fuente para omitir la admisión de versiones.

`watch: false` suprime la recompilación y el reinicio automáticos para una entrada de código fuente; un reinicio explícito sigue compilando sus fuentes TypeScript actuales. Deshabilitar watch espera la eliminación del observador y cancela los reinicios automáticos en cola. Habilitarlo reconcilia los cambios realizados mientras estaba deshabilitado, sin requerir otra edición.

Si una aplicación se redefine explícitamente mientras un reinicio ya la está deteniendo, la solicitud de reinicio anterior se cancela, incluida una redefinición idéntica. La aplicación permanece detenida con su definición actual; inspecciónela e iníciela explícitamente. Deshabilitar solo el watch global permite que un reinicio ya admitido finalice cuando la definición de la aplicación no ha cambiado.

Detener y reanudar un stack instalado conserva su versión verificada de forma independiente de esta política de watch. Estas garantías requieren un propietario de ejecución actualizado; actualizar solo el controlador no puede cambiar el observador ya cargado en un propietario anterior.

### `IStackConfig` {#istackconfig}

Un stack delimita un entorno dentro de un proyecto. El arranque y la recuperación automática admiten los stacks habilitados de forma independiente: la disponibilidad local de Docker no condiciona la conexión remota ni los stacks que utilizan infraestructura externa. Los fallos de aprovisionamiento permanecen asociados al stack afectado, que reintenta con su propio retroceso exponencial de uno a quince minutos. Los stacks en ejecución y degradados permanecen bajo la supervisión de aplicaciones; la recuperación no los reinicia por completo.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  managedServiceGroups?: ReadonlyArray<{ app: string; service: string; group: string }>; // controller-generated allocation metadata for isolated internal groups
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| Campo             | Efecto                                                                              |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — un solo host; `remote` — un solo host remoto; `cluster` — multinodo       |
| `infrastructureOwnership` | `stack` (predeterminado) posee el aprovisionamiento y las migraciones; `controller` es una asignación de nodo generada sin propiedad; `external` utiliza servicios existentes configurados explícitamente |
| `managedOrigin`   | Vinculación de proyecto/stack de origen requerida para asignaciones `controller`; nunca se infiere a partir del nombre base de un proyecto |
| `managedServiceGroups` | Vinculaciones `{ app, service, group }` generadas por el controlador y propagadas a las asignaciones de nodos para [grupos de servicios internos aislados](./infrastructure.md#isolated-internal-service-groups) |
| `watch`           | Predeterminado `true` para aplicaciones de código fuente gestionadas; deshabilítelo explícitamente cuando sea necesario |
| `nodes`           | Para `remote`/`cluster`: lista de participantes `IStackNode`                        |
| `infrastructure`  | Sobrescritura por stack de `infrastructure` del ecosistema                          |
| `settings`        | Prefijo de contenedor, desplazamientos de puertos, entorno, nivel de registro       |
| `apps`            | `'all'` o lista explícita — qué aplicaciones del ecosistema se ejecutan en este stack |
| `portRange`       | Asigna puertos automáticamente para los servicios del stack dentro de esta ventana  |
| `serviceOverrides`| Sobrescritura por servicio de la infraestructura declarada (`external`, `docker`, `bareMetal`, `startupTimeout`, `critical: true`, `internalProbeAuth: 'basic' \| 'digest'`, `disabled`) |
| `capacity`        | `StackCapacity` opcional (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, `monthlyCostPerHost` opcional) utilizado por `omnitron topology capacity` y la admisión de pausa en despliegues continuos |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Punteros locales del destinatario a la instalación de versión verificada (nunca se suministran por RPC de traspaso) |

Los modos sin propiedad se aplican únicamente a asignaciones de aplicaciones locales. Conservan los ajustes de conexión explícitos de la aplicación, rechazan declaraciones de infraestructura a nivel de stack y `serviceOverrides`, e ignoran los valores predeterminados de infraestructura del ecosistema que puedan pertenecer a otros stacks. El descubrimiento de requisitos no autoriza a un nodo a crear servicios de reemplazo ni a ejecutar sus migraciones. Consulte [propiedad de la infraestructura](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

Cada nodo remoto ejecuta su propio daemon de omnitron (normalmente como
**slave**). El daemon maestro coordina la replicación de estado mediante
el servicio `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

Los desplazamientos de puertos le permiten ejecutar stacks `dev` y `staging` en paralelo
en el mismo host:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — política de reinicio {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Estrategia      | Comportamiento                                                     |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | Reinicia solo la aplicación caída; las demás continúan             |
| `one_for_all`   | Reinicia todas las aplicaciones cuando una cae (reinicio atómico del stack) |
| `rest_for_one`  | Reinicia la aplicación caída + cada aplicación iniciada después de ella (corrección en cascada) |

Valores predeterminados: `one_for_one` / `5` reinicios / ventana de `60 000` ms /
retroceso exponencial `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Campo                     | Efecto                                          |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Frecuencia con la que se ejecutan las sondas (predeterminado 15 s) |
| `healthCheck.timeout`     | Tiempo límite por sonda (predeterminado 5 s)    |
| `metrics.interval`        | Cadencia de muestreo (predeterminado 5 s)       |
| `metrics.historyMaxAge`   | Duración del historial persistente (`7d` por defecto); Titan valida la duración. En maestros gestionados con `storageRoots` virtuales, `ControllerMetricsStorage` protege las reservas del host y adapta la cadencia de archivado ([observabilidad](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Configuración numérica heredada; no controla el almacén persistente |
| `alertSink`               | Destino de entrega Netron opcional `{ app, service, method, host? }` para alertas del daemon |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` y `maxFiles` acotan los **archivos** rotados en disco.
`databaseRetentionDays` acota la **tabla** — un almacén distinto con un
modo de fallo distinto, y hasta que existió la tabla no tenía ningún límite: el
host de desarrollo alcanzó 13 GB de `logs`. Dos semanas es tiempo suficiente para
investigar un incidente del fin de semana y lo bastante corto como para que la tabla deje
de ser lo que más ocupa en el disco.

La retención elimina filas; no reduce el tamaño del archivo. Postgres mantiene las páginas
liberadas dentro de la tabla y las reutiliza, por lo que una tabla que ha sido grande sigue siendo
grande en disco — `doctor` informa de ello por separado como `db.bloated` y le indica
que lo recupere con `VACUUM FULL` o `pg_repack`. Una tabla `logs` mucho mayor que
su recuento de filas activas significa que la retención está funcionando y el espacio simplemente no se está
devolviendo.

El daemon **desactiva** la retención cuando la clave está ausente en la configuración que
recibe — un valor predeterminado erróneo elegido dentro del recolector borraría un historial
que nadie le pidió borrar. Las configuraciones cargadas de la forma habitual incluyen el valor predeterminado
anterior; una ensamblada a mano no.

Las sobrescrituras por aplicación residen en `IAppDefinition.observability.logging`
(véase `defineSystem` más abajo).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Cuando se configura, Omnitron aprovisiona un contenedor gateway OpenResty/Lua
por stack — proxy inverso, modo de mantenimiento (controlado
desde Redis), limitación de tasa y futuro captcha PoW.

## `defineSystem(definition)` — `bootstrap.ts` por aplicación {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### Campos de nivel superior — `IAppDefinition` {#top-level-fields--iappdefinition}

| Campo            | Tipo                                                                                                                                | Obligatorio |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :---------: |
| `name`           | `string`                                                                                                                            |      ✓      |
| `version`        | `string`                                                                                                                            |      ✓      |
| `processes`      | `IProcessEntry[]` — debe contener ≥ 1                                                                                               |      ✓      |
| `requires`       | `IAppRequirements` *(obsoleto; use `omnitronConfig.infrastructure` en `config/default.json`)*                                       |             |
| `auth`           | Configuración del gestor de autenticación / JWT a nivel de aplicación                                                               |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |             |
| `omnitronConfig` | `OmnitronAppConfig` — infraestructura declarativa (base de datos, redis, s3, servicios personalizados)                               |             |
| `env`            | `Record<string, string>`                                                                                                            |             |
| `cwd`            | `string`                                                                                                                            |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |             |

### `IProcessEntry` — el núcleo de `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Cada entrada se convierte exactamente en un fork (o un pool de N forks cuando
`instances > 1`).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
  observability?:  { metrics?, logging? };
}
```

#### Topología — malla de servicios entre procesos {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron detecta automáticamente los metadatos de `@Service`
  de este proceso y registra un proxy en el contexto privado de Netron de la
  aplicación. Los pools usan despacho con balanceo de carga; los singletons siguen
  a su proceso hijo actual.
- `access: [...]` — lista de nombres de servicios Netron que este proceso
  necesita. El arranque inyecta proxies en DI bajo
  `createToken('topology:{ServiceName}')`.

Los nombres de servicio se resuelven dentro de un mismo lanzamiento de aplicación.
Nombres idénticos en otro proyecto o stack son independientes; los proveedores
duplicados dentro de una misma aplicación fallan al iniciar. Consulte
[aislamiento de servicios de aplicación](./topology.md#application-service-isolation).

`access` declara los proxies hermanos inyectados. Los procesos de una misma
aplicación comparten su espacio de nombres de servicios privado. No crea
aislamiento a nivel de sistema operativo ni autorización por método entre esos
hermanos.

#### Transportes {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

Establezca `transports.http.port` o `.websocket.port` para exponer Netron
en esos protocolos desde este proceso específico.

#### Escalado (modo pool, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

La estrategia `auto` usa el autoescalador de `titan-pm`: el orquestador
agrega o elimina workers según los objetivos (con valores predeterminados
`maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`,
`queueThreshold: 10` y `cooldownPeriod: 30_000` cuando se omiten). `fixed`
mantiene el recuento declarado de `instances` sin importar la carga.

#### Autenticación por proceso {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` la deshabilita explícitamente; si se omite, hereda la
autenticación de la aplicación.

### `OmnitronAppConfig` — infraestructura declarativa (`config/default.json` por aplicación) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Reside en `config/default.json` bajo la clave `omnitron` (no en
`bootstrap.ts`):

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

| Campo             | Tipo                                                          |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` no se lee; cada aplicación obtiene su propia base de datos en el contenedor PostgreSQL compartido del stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` no se lee; cada aplicación comparte el contenedor Redis del stack con un índice de BD asignado) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — contenedores personalizados |

`services` activa capacidades compartidas que el daemon conecta por usted, en
lugar de infraestructura que aprovisiona:

| Indicador | Qué conecta |
| --------- | ----------- |
| `discovery` | Registra la aplicación en el descubrimiento de servicios |
| `notifications` | Conecta la aplicación a la base de datos Redis de notificaciones |
| `pricing` | Inyecta `pricingRedis` — host, puerto, contraseña y el **índice de base de datos Redis propio de la aplicación de precios** — para que esta aplicación pueda leer los datos de precios en origen en lugar de solicitarlos por RPC |

`pricing` es la opción que conviene saber que existe: es entre aplicaciones por
diseño, el índice de base de datos lo asigna el daemon en lugar de escribirlo
usted, y ninguna otra opción proporciona a una aplicación una conexión al Redis
de otra aplicación.

Omnitron lee estos valores, aprovisiona la infraestructura faltante e
inyecta las variables de entorno resueltas (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) en la aplicación al iniciar. La aplicación nunca codifica de forma
fija las direcciones de infraestructura.

→ Referencia completa: [Infraestructura](./infrastructure.md).

### Hooks del ciclo de vida {#lifecycle-hooks}

Los `hooks` a nivel de aplicación y de proceso tienen la misma estructura:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Los hooks a nivel de proceso sobrescriben los de nivel de aplicación. Para
entradas de módulo de clase (incluidas exportaciones con nombre),
`afterCreate(app, RootModule)` recibe exactamente el `ModuleConstructor` cargado
que se pasó a `Application.create` para que los enlaces locales del worker y
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
compartan identidad de clase sin discrepancias por doble empaquetado (ausente en
alternativas de fábrica o espacio de nombres; los hooks `afterCreate(app)`
existentes de un solo argumento siguen siendo compatibles). Use `beforeStart` para
comprobaciones de integridad de esquema, `prepare` (con `activation: 'after-ready'` en
procesos de instancia única, en lugar de `afterStart`) para condicionar la
activación a la disponibilidad verificada de workers y sondas (cuando cualquier
proceso declara `activation`, el valor predeterminado de `shutdown.timeout` pasa a ser
`15_000` ms / `PREPARED_SHUTDOWN_MS`), `afterStart` para precargar cachés y
`onHealthCheck` para exponer comprobaciones personalizadas a la sonda de salud.
Los workers de arranque instalados asignados a un grupo de servicios aislado también
reciben `observeInternalGroup?: (group: string) => Promise<RuntimeInternalGroupObservation>`
en el `InstalledRuntimeContext` verificado (`RUNTIME_CONTEXT` desde
`@omnitron-dev/omnitron/runtime`), que devuelve el estado fijado del servicio y
`workersReady: boolean` para que los trabajos en segundo plano puedan esperar a
workers pares confirmados. Devuelva `checks` con nombre y valores `message`
accionables: campos arbitrarios como `details` no forman parte del contrato de
salud del proceso. El daemon conserva los nombres y mensajes de las
comprobaciones tanto para la CLI como para la Consola. Consulte
[preparación de dominio](./diagnostics.md#domain-readiness).

### Rutas personalizadas {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

Las rutas personalizadas conviven junto a los servicios expuestos por Netron en
el mismo transporte HTTP.

## Configuración del daemon — `IDaemonConfig` (no project-config) {#daemon-config--idaemonconfig-not-project-config}

La propia configuración del daemon — rutas, puertos, rol, clúster, secretos,
monitor de salud — **no** está en `omnitron.config.ts`. Los valores
predeterminados están integrados (consulte
[Daemon / valores predeterminados de configuración](./daemon.md#daemon-configuration)).
Persista la política de instancia admitida en `~/.omnitron/config.json` (o en el
`OMNITRON_HOME` seleccionado). Los indicadores de CLI y las variables de entorno
sobrescriben únicamente los ajustes que exponen explícitamente. Son ajustes de
inicio, no mutaciones en vivo.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Tres ajustes adicionales a nivel de instancia se almacenan en
`SavedDaemonConfig` (`~/.omnitron/config.json`) en lugar de en `IDaemonConfig`:
`webapp?: boolean` (si se inicia automáticamente el servidor de la Consola),
`releaseStore?: ReleaseStoreConfig` (almacén de artefactos compatible con S3
`{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
y `storageRoots?: StorageRootPolicy` (identidades de sistema de archivos locales
de la instancia guardadas mediante `omnitron storage roots`, inicialmente
inicializables mediante `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` y `OMNITRON_STORAGE_SCRATCH_ROOT`, nunca
fusionadas en los ajustes del daemon visibles por RPC, y que también activan
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)
en maestros gestionados cuando se configuran en modo virtual).

### Política de copias de seguridad de bases de datos {#database-backup-policy}

Fusione este campo en el `config.json` existente del daemon, conservando sus
demás ajustes y permisos privados de archivo:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

El valor es un entero positivo en milisegundos, como máximo `86400000` (24 horas).
Si se omite, se seleccionan 30 minutos. El mismo presupuesto cubre cada volcado
y restauración local o en Docker de PostgreSQL, incluidos flujos, compresión y
publicación durable de archivos. Los valores inválidos rechazan el inicio antes de
que queden disponibles el RPC y las programaciones de copias de seguridad. Las
transferencias de objetos S3 y los archivos Tor no usan este ajuste.

Cargue una política modificada mediante un reinicio planificado o un
[reemplazo de backend](./backend-handoff.md) revisado. Lea el
`databaseTimeoutMs` efectivo y la última pasada programada con
`omnitron backup schedules --json`. El plazo incluye el tiempo empleado en
escribir un archivo en crecimiento. Al vencer, el diagnóstico informa la fase y
los bytes de archivo procesados. Para un volcado gzip este recuento corresponde a
bytes comprimidos. PostgreSQL informa por separado el progreso de transferencia
sin comprimir. Confirme que el almacenamiento tenga espacio para todo el archivo
al aumentar el presupuesto. El SQL aplicado antes de que expire una restauración
puede permanecer en la base de datos. Consulte
[copias de seguridad y restauración](./cli.md#backups).

#### Excluir bases de datos locales de los volcados programados {#scheduled-database-exclusions}

El código fuente 0.4.13 agrega `backups.scheduledDatabaseExclusions` al
`config.json` del daemon. Establézcalo como una lista de destinos exactos
`project/stack/database`. Una entrada que nombre `project/stack` cubre cada base
de datos PostgreSQL de ese stack en este host. Por ejemplo, un desarrollador
puede excluir una caché reproducible y un entorno temporal mientras la
programación horaria existente sigue protegiendo las demás bases de datos.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Una lista omitida o vacía incluye todas las bases de datos elegibles. El daemon
aplica la política al iniciar a las pasadas programadas `all`, `full` y de una
sola base de datos. Las copias de seguridad del plano de control, del estado del
daemon y de otros recursos mantienen su alcance normal. Tras un reinicio o
reemplazo de backend revisado, `omnitron backup schedules --json` muestra las
exclusiones cargadas, las bases de datos alcanzables que cubren y las
exclusiones registradas por cada pasada. Las copias de seguridad y restauraciones
manuales siguen usando el origen de base de datos registrado. La rotación
programada conserva los archivos pertenecientes a una base de datos excluida.
También preserva archivos antiguos cuando su origen registrado pudiera coincidir
con una exclusión. Las demás bases de datos mantienen su rotación normal.

## DTO de tiempo de ejecución (devueltos por RPC) {#runtime-dtos-returned-by-rpc}

Estas estructuras aparecen en la salida JSON de `omnitron status` y en los datos de la aplicación web.

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Están definidos en `src/config/types.ts` — consulta ese archivo para ver las estructuras exactas de los campos (`AggregatedHealthDto.apps[name]` también incluye el campo opcional `observedAt`). La CLI y la aplicación web los consumen directamente a través del cliente tipado `DaemonClient`.

## Validación {#validation}

`defineSystem()` valida de forma síncrona al cargar el módulo mediante `validateProcessTopology` (también exportada desde `@omnitron-dev/omnitron` y `@omnitron-dev/omnitron/config`):

| Comprobación                                  | Lanza                                           |
| --------------------------------------------- | ----------------------------------------------- |
| `name` ausente o no es una cadena             | `DefineSystemError`                             |
| `processes` vacío                             | `DefineSystemError('At least one process must be defined')` |
| Descriptores de proceso no planos o no enumerables | `DefineSystemError` (`validateProcessTopology`) |
| Proceso sin `name`                            | `DefineSystemError('Every process must have a name')` |
| Proceso sin `module`                          | `DefineSystemError('Process X must have a module path')` |
| Nombre de proceso duplicado                   | `DefineSystemError('Duplicate process name X')` |
| Puerto HTTP no es un entero entre 1 y 65535   | `DefineSystemError('Process X has invalid HTTP port N')` |
| Puerto WebSocket no es un entero entre 1 y 65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Puerto HTTP/WS fijo con `instances > 1` o direcciones de enlace superpuestas (`0.0.0.0`, `[::]`, IPv6 canonicalizada) | `DefineSystemError` (`validateProcessTopology`) |
| Límites de autoescalado no válidos (debe cumplirse `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` con `instances > 1`, sin `hooks.prepare` o combinado con `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` en un proceso sin puerto HTTP/WS o con una política no serializable | `DefineSystemError` (`validateRateLimits`) |

Las configuraciones no válidas fallan en `import('bootstrap.js')` — el daemon expone el error y marca la aplicación como `errored`.

## Comportamiento del cargador {#loader-behaviour}

`loadEcosystemConfig(cwd)` en `loader.ts` busca `omnitron.config.ts`, `omnitron.config.js` y `omnitron.config.mjs` **directamente dentro de `cwd`** — no recorre directorios superiores. Al ejecutar `omnitron up`, la resolución comprueba:

1. La opción explícita `--config <path>`.
2. La opción explícita `--project <name>` en el registro de proyectos.
3. El proyecto registrado que coincida con `cwd` (`omnitron.config.ts` directamente en `cwd`).
4. El primer proyecto registrado y, después, `loadEcosystemConfig(cwd)`.

Los stacks definidos por el usuario y guardados en `omnitron.stacks.json` dentro del directorio del proyecto se fusionan por debajo de las declaraciones de `omnitron.config.ts` (`config.stacks` tiene prioridad en caso de colisión de nombres). `@omnitron-dev/omnitron/config` también exporta `createOmnitronConfigSchema(z)` (validador Zod para el bloque `omnitron` en `config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`, `DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` y `DAEMON_SERVICE_ID`.

`cwd` en `IEcosystemAppEntry` se asigna automáticamente al directorio de la configuración que declaró la aplicación — las rutas relativas dentro de la entrada de la aplicación se resuelven respecto a la raíz del proyecto, no al directorio de trabajo del daemon. Rara vez es necesario sobrescribirlo manualmente.

## Estructura recomendada {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — artefacto compilado
  - `ingest/`
- `infra/`
  - `nginx/` — configuraciones de gateway (referenciadas por ecosystem.gateway)
- `package.json`
:::

## Antipatrones {#anti-patterns}

- **Guardar secretos en `omnitron.config.ts`.** Este archivo se incluye en el repositorio. Usa `omnitron secret set` y léelos mediante `process.env` dentro de la aplicación.
- **Mezclar `bootstrap` y `script` en la misma aplicación.** Elige uno: `bootstrap` para código nuevo y `script` solo para aplicaciones clásicas heredadas.
- **Fijar números de puerto de forma estática entre stacks.** Usa `portOffsets` para que los entornos de desarrollo y staging puedan coexistir en un mismo host.
- **`instances > 1` sin `topology.expose`.** Los workers del pool son invisibles para sus procesos hermanos sin `expose`. Agrégalo o elimina el pool.
- **`critical: true` en todas partes.** En ese caso, cualquier bucle de reinicios agotado marca la aplicación como `crashed` y escala a su supervisor (retirando los hijos hermanos bajo `one_for_all` / `rest_for_one`, sin detener el daemon ni otras aplicaciones no relacionadas). Reserva `critical` para procesos o aplicaciones cuya ausencia invalide realmente el stack.
- **Editar manualmente `config/default.json` para añadir infraestructura** en lugar de usar `OmnitronAppConfig`. El esquema está validado — el enfoque declarativo es la vía adecuada.

## Política de SSH interactivo {#interactive-ssh-policy}

`IDaemonConfig.terminal` acepta `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` y `disconnectTimeoutMs` al construir o iniciar un daemon de forma programática (`DaemonStartOptions`). No se lee desde `omnitron.config.ts`. Consulta la [tabla de políticas de SSH y valores predeterminados](./terminal.md#session-lifetime-and-limits).

## Exportaciones del espacio de trabajo de archivos {#file-workspace-exports}

`files` en `~/.omnitron/config.json` configura el acceso a archivos para administradores por nodo; no es una configuración del ecosistema del proyecto. Su omisión expone el sistema de archivos `/` dentro de los permisos del sistema operativo del daemon. Establece `enabled: false` o `roots: []` para deshabilitar las exportaciones. Un arreglo `roots` explícito reemplaza el valor predeterminado con entradas `{ id, label, path, readOnly?, protectedPaths? }` (hasta 128 rutas protegidas relativas a la raíz por cada raíz). Consulta [Espacio de trabajo de archivos](./files.md#configure-access-per-node) para ver ejemplos de configuración y límites.

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — qué controlan estas configuraciones
- [Daemon](./daemon.md) — configuración propia y ciclo de vida
- [Orquestador](./orchestrator.md) — en qué se convierte `defineSystem` al iniciar
- [Infraestructura](./infrastructure.md) — análisis en profundidad de `OmnitronAppConfig`
- [CLI](./cli.md) — comandos que leen esta configuración
