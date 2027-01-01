---
sidebar_position: 7
id: "es/omnitron/configuration"
slug: "/es/docs/omnitron/configuration"
title: "Configuración"
description: "Todos los campos de omnitron.config.ts, defineEcosystem() y defineSystem()."
locale: "es"
canonicalId: "omnitron/configuration"
canonicalSha256: "9583dafb299a4363"
---

# Configuración {#configuration}

Un repositorio es un [proyecto con múltiples stacks](./projects.md). Utiliza la configuración raíz para definiciones de aplicaciones compartidas; las configuraciones adicionales pueden aportar stacks con nombre sin crear proyectos adicionales.

Omnitron se rige por dos archivos:

| Archivo | Propósito | Importaciones |
| ------- | --------- | ------------- |
| `omnitron.config.ts` (raíz del repositorio) | **Ecosistema** — qué aplicaciones existen, stacks e infraestructura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (por aplicación) | **Sistema** — qué procesos ejecuta la aplicación | `defineSystem({ ... })` |

El ecosistema exporta datos o una fábrica como `default`; el bootstrap exporta su definición del sistema. El cargador del ecosistema busca en el directorio del proyecto seleccionado `omnitron.config.ts`, luego `.js` y luego `.mjs`. Se puede seleccionar un archivo explícito mediante `loadEcosystemConfigFile`. El daemon lee el bootstrap de cada aplicación al iniciar.

Verificado con `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts).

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

El supervisor, el monitoreo y el registro de logs utilizan sus valores predeterminados cuando se omiten sus secciones de configuración.

### Fábricas y lecturas de configuración actualizadas {#factories-and-fresh-configuration-reads}

Una fábrica asíncrona puede separar las entradas de compilación de los secretos en tiempo de ejecución:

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

`runtime` es la fase predeterminada. El constructor de releases ordinario proporciona `release`; no necesita leer el token del ejemplo. La aplicación seleccionada del ejemplo debe seguir declarando un bootstrap, un script o una referencia de release exacta. Las entradas de compilación y los registros importados participan en la [admisión de fuentes](./releases.md).

Cada lectura evalúa el archivo real y su grafo completo de importaciones nativas en un proceso nuevo y de corta duración. Cambiar una importación transitiva surte efecto en la siguiente recarga; no se conserva ninguna caché ESM o CommonJS de una selección anterior. TypeScript, `import.meta.url`, `createRequire`, el directorio de trabajo invocador y el entorno actual conservan sus significados habituales. Posteriormente, las rutas relativas de las aplicaciones se anclan al directorio de configuración; un `cwd` absoluto explícito se mantiene.

La fábrica devuelve objetos declarativos simples, arreglos y valores primitivos finitos. Los valores opcionales `undefined` se conservan. Las funciones dentro del resultado, los accesores, las instancias de clase, los ciclos, los símbolos y los valores bigint se rechazan en lugar de eliminarse o convertirse silenciosamente. Coloca los hooks ejecutables del ciclo de vida en `defineSystem`, no en el resultado del ecosistema. Una fábrica no debe iniciar servicios ni depender de modificar el `process.env` del controlador: su proceso finaliza tras la lectura. La configuración sigue siendo código ejecutable de confianza con acceso al sistema de archivos y a la red; este aislamiento controla la actualización y el tiempo de vida, no los permisos.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` tiene un valor predeterminado de 60 segundos y acepta un valor positivo de hasta diez minutos. Las lecturas de definición y de ecosistema utilizan el mismo ciclo de vida hijo: el invocador espera el resultado y la salida del proceso, un plazo límite finaliza el lector y la desconexión del padre termina una lectura asíncrona pendiente. La salida es privada y está limitada a 1 MiB; los datos devueltos están limitados a 16 MiB. Los fallos conservan un motivo y una causa acotados con las credenciales censuradas. La salida de las importaciones no contamina el JSON de la CLI.

### Campos de nivel superior — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Campo          | Tipo                                                       | Obligatorio | Predeterminado                       |
| -------------- | ---------------------------------------------------------- | :---------: | ------------------------------------ |
| `project`      | `string`                                                   |             | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓      | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |             | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |             | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |             | puerto `8080`, imagen `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |      ✓      | one_for_one / 5 / 60 000 ms / expo  |
| `monitoring`   | `{ healthCheck, metrics }`                                 |      ✓      | 15 s / 5 s                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |      ✓      | info / 50 MB / 10 / true / 14 días   |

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
}
```

| Campo           | Propósito                                                                 |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID único de la aplicación — utilizado por todos los comandos de la CLI    |
| `bootstrap`     | Ruta del bootstrap fuente o compilado, relativa a `cwd` o absoluta        |
| `script`        | Ruta a un `main.ts` clásico (aplicaciones heredadas de un solo proceso)   |
| `enabled`       | `false` omite la aplicación durante `startAll`                            |
| `critical`      | Fallar más allá de `maxRestarts` detiene el **daemon**                    |
| `dependsOn`     | Esperar hasta que estas aplicaciones informen estado saludable antes de iniciar esta |
| `env`           | Variables de entorno de la aplicación combinadas sobre el entorno del proceso |
| `cwd`           | Base para rutas relativas; se establece automáticamente al directorio de la configuración |
| `restartPolicy` | Anulación por aplicación de `supervision` del ecosistema (incluido `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) que importa un artefacto de release verificado de un productor |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Punto de entrada compilado, entrada de verificación de solo solicitud y raíz límite instalada para aplicaciones respaldadas por releases |
| `startupTimeout`| Milisegundos máximos para el handshake de disponibilidad antes de considerarse fallido (valores predeterminados: `60_000` ms para hijos de bootstrap, `30_000` ms para aplicaciones `script` clásicas) |
| `watch`         | Observación de archivos en modo desarrollo: string=directorio; configuración completa; o `false` |
| `staticCheckoutFiles` | Activos estáticos de navegador exactos y rastreados relativos a cwd (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) en aplicaciones clásicas con `watch: false` elegibles para `omnitron sdk reattest` solo desde el checkout |

Una entrada del ecosistema describe una aplicación. Declara el número de réplicas en las entradas de proceso individuales de `defineSystem` con `processes[].instances`; una entrada `script` clásica inicia un proceso. No existe una anulación de `instances` a nivel de aplicación. Un multiplicador distinto de la unidad en una configuración existente se rechaza antes de los cambios del ciclo de vida, en lugar de iniciar silenciosamente menos procesos de los solicitados. El redimensionamiento del pool en tiempo de ejecución utiliza `omnitron scale <app> <count> --process <pool>` y no reescribe la topología declarada.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` contiene entre 1 y 16 comprobaciones con nombres únicos. `intervalMs` (1–300 segundos, predeterminado 5 segundos) limita la reutilización de resultados; `timeoutMs` (100 ms–10 segundos, predeterminado 3 segundos) limita cada comprobación HTTP. Las sondas HTTP declaran `url`, un `expectedStatus` opcional de éxito y un `expect` opcional con entre 1 y 16 campos escalares JSON exactos. Una sonda de latido (heartbeat) por aplicación clásica declara `file` relativo a `cwd` y `maxAgeMs` (1 segundo–24 horas). Combina múltiples comprobaciones de dominio en ese informe. Las aplicaciones bootstrap informan el trabajo completado mediante `hooks.onHealthCheck`. Consulta los [ejemplos de disponibilidad y latido](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

El observador del sistema de archivos compara segmentos de ruta completos: `['test']` excluye un directorio de pruebas; `['test/**']` no es un glob y no coincide con ningún segmento. Los valores predeterminados incluyen `node_modules`, `dist`, `.git` y los directorios de pruebas. Los cambios en el código fuente de arranque utilizan el grafo de importaciones del compilador, incluidas las bibliotecas del espacio de trabajo. Consulta la [receta de desarrollo](./recipes.md) para ambos modos del observador.

La observación (`watch`) es una política de aplicación dentro de un propietario compartido. Las versiones instaladas se excluyen tanto de los observadores como de la compilación de código fuente, incluso cuando otras aplicaciones usan el modo de desarrollo. Su `releaseRoot` marca el límite de ejecución instalada; los recibos de lanzamiento y las comprobaciones de integridad siguen autenticando sus archivos. No agregues `releaseRoot` a una entrada de código fuente para omitir la admisión de versiones.

`watch: false` suprime la recompilación y el reinicio automáticos para una entrada de código fuente; un reinicio explícito sigue compilando sus fuentes TypeScript actuales. Deshabilitar la observación espera a la eliminación del observador y cancela los reinicios automáticos en cola. Habilitarla reconcilia los cambios realizados mientras estaba deshabilitada, sin requerir otra edición.

Si una aplicación se redefine explícitamente mientras un reinicio ya la está deteniendo, la solicitud de reinicio anterior se cancela, incluida una redefinición idéntica. La aplicación permanece detenida con su definición actual; inspecciónala e iníciala explícitamente. Deshabilitar únicamente la observación global permite que un reinicio ya admitido finalice cuando la definición de la aplicación no ha cambiado.

Detener y reanudar un stack instalado conserva su versión verificada de forma independiente de esta política de observación. Estas garantías requieren un propietario de ejecución actualizado; actualizar solo el controlador no puede cambiar el observador ya cargado en un propietario anterior.

### `IStackConfig` {#istackconfig}

Un stack delimita un entorno dentro de un proyecto. El arranque y la recuperación automática admiten stacks habilitados de forma independiente: la disponibilidad local de Docker no bloquea la conexión remota ni los stacks que utilizan infraestructura externa. Los fallos de aprovisionamiento permanecen asociados al stack afectado, que reintenta con su propio retroceso exponencial de uno a quince minutos. Los stacks en ejecución y degradados permanecen bajo supervisión de aplicaciones; la recuperación no los reinicia por completo.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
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
| `type`            | `local` — host único; `remote` — host remoto único; `cluster` — multinodo           |
| `infrastructureOwnership` | `stack` (predeterminado) posee el aprovisionamiento/migraciones; `controller` es una asignación de nodo generada sin propiedad; `external` utiliza servicios existentes configurados explícitamente |
| `managedOrigin`   | Vinculación requerida de proyecto/stack de origen para asignaciones `controller`; nunca se infiere de un nombre base de proyecto |
| `watch`           | Predeterminado `true` para aplicaciones de código fuente gestionadas; deshabilitar explícitamente cuando sea necesario |
| `nodes`           | Para `remote`/`cluster`: lista de participantes `IStackNode`                        |
| `infrastructure`  | Anulación por stack de `infrastructure` del ecosistema                              |
| `settings`        | Prefijo de contenedores, desplazamientos de puertos, entorno, nivel de registro    |
| `apps`            | `'all'` o lista explícita — qué aplicaciones del ecosistema se ejecutan en este stack |
| `portRange`       | Asignar puertos automáticamente para los servicios del stack dentro de esta ventana |
| `serviceOverrides`| Anulación por servicio de la infraestructura declarada (apuntar a un host externo, etc.) |
| `capacity`        | `StackCapacity` opcional (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, `monthlyCostPerHost` opcional) utilizado por `omnitron topology capacity` y la admisión de pausa de despliegues progresivos |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Punteros locales del destinatario a instalaciones de versiones verificadas (nunca se suministran por RPC de traspaso) |

Los modos sin propiedad se aplican solo a asignaciones locales de aplicaciones. Conservan la configuración explícita de conexión de las aplicaciones, rechazan las declaraciones de infraestructura a nivel de stack y `serviceOverrides`, e ignoran los valores predeterminados de infraestructura del ecosistema que puedan pertenecer a otros stacks. El descubrimiento de requisitos no autoriza a un nodo a crear servicios de reemplazo ni a ejecutar sus migraciones. Consulta [propiedad de infraestructura](./infrastructure.md#infrastructure-ownership).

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
**slave**). El daemon maestro coordina la replicación de estado a través
del servicio `OmnitronSync`.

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

Los desplazamientos de puertos te permiten ejecutar los stacks `dev` y `staging`
simultáneamente en el mismo host:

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
| `healthCheck.timeout`     | Límite de tiempo por sonda (predeterminado 5 s) |
| `metrics.interval`        | Cadencia de muestreo (predeterminado 5 s)       |
| `metrics.historyMaxAge`   | Duración del historial persistente (`7d` de forma predeterminada); Titan valida la duración |
| `metrics.retention`       | Configuración numérica heredada; no controla el almacenamiento persistente |
| `alertSink`               | Destino de entrega opcional de Netron `{ app, service, method, host? }` para alertas del daemon |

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
`databaseRetentionDays` acota la **tabla** — un almacén diferente con un
modo de fallo diferente, y hasta que existió la tabla no tenía ningún límite: el
host de desarrollo alcanzó 13 GB de `logs`. Dos semanas es tiempo suficiente para
investigar un incidente del fin de semana y lo bastante corto como para que la tabla deje
de ser lo más grande en el disco.

La retención elimina filas; no reduce el archivo. Postgres mantiene las páginas
liberadas dentro de la tabla y las reutiliza, por lo que una tabla que ha sido grande sigue siendo
grande en disco — `doctor` informa de eso por separado como `db.bloated` y te indica
recuperar el espacio con `VACUUM FULL` o `pg_repack`. Una tabla `logs` mucho mayor que
su recuento de filas activas significa que la retención está funcionando y simplemente no se está
devolviendo el espacio.

El daemon desactiva la retención cuando la clave falta en la configuración que
recibe — un valor predeterminado incorrecto elegido dentro del recopilador eliminaría historial
que nadie le pidió eliminar. Las configuraciones cargadas de la forma habitual incluyen el valor predeterminado
anterior; una ensamblada a mano no lo incluye.

Las anulaciones por aplicación viven en `IAppDefinition.observability.logging`
(consulta `defineSystem` más abajo).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Cuando está configurado, Omnitron aprovisiona un contenedor de puerta de enlace
OpenResty/Lua por stack — proxy inverso, modo de mantenimiento (controlado
desde Redis), limitación de tasa, futuro captcha PoW.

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

| Campo            | Tipo                                                                                                                                      | Obligatorio |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | :---------: |
| `name`           | `string`                                                                                                                                  |      ✓      |
| `version`        | `string`                                                                                                                                  |      ✓      |
| `processes`      | `IProcessEntry[]` — debe contener ≥ 1                                                                                                     |      ✓      |
| `requires`       | `IAppRequirements` *(obsoleto; use `omnitronConfig.infrastructure` en `config/default.json`)*                                             |             |
| `auth`           | Configuración de administrador de autenticación / JWT a nivel de aplicación                                                               |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                                |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                              |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                    |             |
| `omnitronConfig` | `OmnitronAppConfig` — infraestructura declarativa (base de datos, redis, s3, servicios personalizados)                                     |             |
| `env`            | `Record<string, string>`                                                                                                                  |             |
| `cwd`            | `string`                                                                                                                                  |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                        |             |

### `IProcessEntry` — el núcleo de `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Cada entrada se convierte exactamente en un fork (o en un pool de N forks cuando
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

- `expose: true` — Omnitron descubre automáticamente los metadatos de `@Service`
  de este proceso y registra un proxy en el contexto privado de Netron
  de la aplicación. Los pools usan envío con balanceo de carga; los singletons siguen a su
  proceso hijo actual.
- `access: [...]` — lista de nombres de servicios de Netron que necesita este proceso.
  El bootstrap inyecta proxies en DI bajo
  `createToken('topology:{ServiceName}')`.

Los nombres de servicio se resuelven dentro de un mismo lanzamiento de aplicación. Nombres idénticos en otro
proyecto o stack son independientes; los proveedores duplicados dentro de una misma aplicación fallan
al iniciar. Consulte [aislamiento de servicios de aplicación](./topology.md#application-service-isolation).

`access` declara proxies hermanos inyectados. Los procesos de una misma aplicación comparten
su espacio de nombres de servicio privado. No crea aislamiento a nivel de sistema operativo ni autorización por método
entre esos hermanos.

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
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

La estrategia `auto` utiliza el autoescalador `titan-pm`: el orquestador
agrega o elimina workers según los objetivos. `fixed` mantiene el
número de `instances` declarado independientemente de la carga.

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

`auth: false` la deshabilita explícitamente; si se omite, hereda la autenticación de la
aplicación.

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

| Campo            | Tipo                                                          |
| ---------------- | ------------------------------------------------------------- |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` no se lee; cada aplicación obtiene su propia base de datos en el contenedor PostgreSQL compartido del stack) |
| `redis`          | `boolean \| { prefix?, dedicated? }` (`dedicated` no se lee; cada aplicación comparte el contenedor Redis del stack con un índice de BD asignado) |
| `s3`             | `boolean \| { bucket?, quota? }`                              |
| `services`       | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure` | `Record<string, IServiceRequirement>` — contenedores personalizados |

`services` activa capacidades compartidas que el daemon conecta por usted en lugar
de infraestructura que aprovisiona:

| Indicador | Qué conecta |
| --------- | ----------- |
| `discovery` | Registra la aplicación en el descubrimiento de servicios |
| `notifications` | Conecta la aplicación a la base de datos Redis de notificaciones |
| `pricing` | Inyecta `pricingRedis` — host, puerto, contraseña y el **propio índice de base de datos Redis de la aplicación de precios** — para que esta aplicación pueda leer los datos de precios en origen en lugar de solicitarlos por RPC |

`pricing` es la opción que conviene tener presente: es entre aplicaciones por diseño, el
índice de base de datos lo asigna el daemon en lugar de escribirlo usted, y
nada más le da a una aplicación una conexión al Redis de otra aplicación.

Omnitron lee estas opciones, aprovisiona la infraestructura faltante e
inyecta las variables de entorno resueltas (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) en la aplicación al iniciar. La aplicación nunca codifica de forma rígida
las direcciones de infraestructura.

→ Referencia completa: [Infraestructura](./infrastructure.md).

### Hooks del ciclo de vida {#lifecycle-hooks}

Los `hooks` a nivel de aplicación y de proceso comparten la misma estructura:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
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

Los hooks a nivel de proceso sobrescriben los de nivel de aplicación. Use `beforeStart` para
verificaciones básicas de esquema, `prepare` (con `activation: 'after-ready'` en procesos de instancia
única, en lugar de `afterStart`) para condicionar la activación a que los workers y las sondas estén
verificados y listos (cuando cualquier proceso declara `activation`, el valor predeterminado de `shutdown.timeout`
pasa a ser `15_000` ms / `PREPARED_SHUTDOWN_MS`), `afterStart` para precarga de caché y
`onHealthCheck` para exponer comprobaciones personalizadas a la sonda de estado. Devuelva `checks`
con nombre y valores `message` accionables: campos arbitrarios como `details`
no forman parte del contrato de estado del proceso. El daemon conserva los nombres de las comprobaciones
y los mensajes tanto para la CLI como para la Console. Consulte [disponibilidad del dominio](./diagnostics.md#domain-readiness).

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

Las rutas personalizadas conviven junto a los servicios expuestos de Netron en el
mismo transporte HTTP.

## Configuración del daemon — `IDaemonConfig` (no es configuración de proyecto) {#daemon-config--idaemonconfig-not-project-config}

La propia configuración del daemon —rutas, puertos, rol, clúster, secretos,
monitor de estado— **no** está en `omnitron.config.ts`. Los valores predeterminados
vienen integrados (consulte [Daemon / valores predeterminados de configuración](./daemon.md#daemon-configuration)).
Conserve las políticas de instancia admitidas en `~/.omnitron/config.json` (o en el
`OMNITRON_HOME` seleccionado). Los indicadores de CLI y las variables de entorno sobrescriben únicamente los ajustes
que exponen explícitamente. Son ajustes de inicio, no mutaciones en caliente.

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Tres ajustes adicionales a nivel de instancia se almacenan en `SavedDaemonConfig`
(`~/.omnitron/config.json`) en lugar de en el propio `IDaemonConfig`: `webapp?: boolean`
(si se debe iniciar automáticamente el servidor de la Console), `releaseStore?: ReleaseStoreConfig`
(almacén de artefactos compatible con S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`),
y `storageRoots?: StorageRootPolicy` (identidades de sistema de archivos locales de la instancia guardadas por
`omnitron storage roots`, inicializables mediante `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` y `OMNITRON_STORAGE_SCRATCH_ROOT`, y que nunca se fusionan
en los ajustes del daemon visibles por RPC).

### Política de copias de seguridad de bases de datos {#database-backup-policy}

Fusione este campo en el `config.json` existente del daemon, conservando sus demás
ajustes y permisos privados de archivo:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

El valor es un entero positivo en milisegundos, como máximo `86400000` (24 horas).
Si se omite, se seleccionan 30 minutos. El mismo presupuesto cubre cada volcado y restauración
de PostgreSQL local o en Docker, incluidos flujos, compresión y publicación duradera de archivos.
Los valores no válidos rechazan el inicio antes de que estén disponibles la RPC y las programaciones de copias de seguridad.
Las transferencias de objetos S3 y los archivos de Tor no utilizan este ajuste.

Cargue una política modificada mediante un reinicio planificado o un
[reemplazo de backend](./backend-handoff.md) revisado. Lea el `databaseTimeoutMs`
efectivo y la última pasada programada con
`omnitron backup schedules --json`. El plazo límite incluye el tiempo dedicado a escribir un
archivo en crecimiento. Al expirar, el diagnóstico informa la fase y los bytes de archivo
procesados. Para un volcado gzip, este recuento corresponde a bytes comprimidos. PostgreSQL informa
el progreso de transferencia sin comprimir por separado. Confirme que el almacenamiento tenga espacio para
todo el archivo al aumentar el presupuesto. El SQL aplicado antes de que expire una restauración
puede permanecer en la base de datos. Consulte [copias de seguridad y restauración](./cli.md#backups).

#### Excluir bases de datos locales de los volcados programados {#scheduled-database-exclusions}

La fuente 0.4.13 agrega `backups.scheduledDatabaseExclusions` al `config.json` del
daemon. Establézcalo en una lista de destinos exactos
`project/stack/database`. Una entrada que nombra `project/stack` cubre todas las
bases de datos PostgreSQL de ese stack en este host. Por ejemplo, un desarrollador puede
excluir una caché reproducible y un entorno temporal mientras la programación horaria existente
sigue protegiendo las demás bases de datos.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Una lista omitida o vacía incluye todas las bases de datos elegibles. El daemon aplica
la política al iniciar a las pasadas programadas `all`, `full` y de una sola base de datos.
Las copias de seguridad del plano de control, del estado del daemon y de otros recursos conservan su alcance normal.
Después de un reinicio revisado o un reemplazo de backend, `omnitron backup schedules --json`
muestra las exclusiones cargadas, las bases de datos alcanzables que cubren y las exclusiones
registradas por cada pasada. La copia de seguridad y restauración manuales siguen utilizando el origen registrado de la base de datos.
La rotación programada conserva los archivos que pertenecen a una base de datos excluida. También
conserva archivos más antiguos cuando su origen registrado pudiera coincidir con una exclusión.
Las demás bases de datos mantienen su rotación normal.

## DTO en tiempo de ejecución (devueltos por RPC) {#runtime-dtos-returned-by-rpc}

Estas estructuras aparecen en la salida JSON de `omnitron status` y en los
datos de la aplicación web.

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
  workspace?: string;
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

Definidos en `src/config/types.ts` — consúltelo para ver las estructuras exactas de
campos (`AggregatedHealthDto.apps[name]` también incluye `observedAt` opcional). La CLI y la aplicación web los consumen directamente a través del
`DaemonClient` tipado.

## Validación {#validation}

`defineSystem()` valida de forma síncrona al cargar el módulo mediante `validateProcessTopology`
(también exportada desde `@omnitron-dev/omnitron` y `@omnitron-dev/omnitron/config`):

| Comprobación                                  | Lanza                                           |
| --------------------------------------------- | ----------------------------------------------- |
| `name` ausente o no es una cadena             | `DefineSystemError`                             |
| `processes` vacío                             | `DefineSystemError('At least one process must be defined')` |
| Descriptores de proceso no planos o no enumerables | `DefineSystemError` (`validateProcessTopology`) |
| Proceso sin `name`                            | `DefineSystemError('Every process must have a name')` |
| Proceso sin `module`                          | `DefineSystemError('Process X must have a module path')` |
| Nombre de proceso duplicado                   | `DefineSystemError('Duplicate process name X')` |
| Puerto HTTP no entero entre 1 y 65535         | `DefineSystemError('Process X has invalid HTTP port N')` |
| Puerto WebSocket no entero entre 1 y 65535    | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Puerto HTTP/WS fijo con `instances > 1` o direcciones de enlace superpuestas (`0.0.0.0`, `[::]`, IPv6 canonicalizado) | `DefineSystemError` (`validateProcessTopology`) |
| Límites de autoescalado no válidos (debe cumplir `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` con `instances > 1`, sin `hooks.prepare` o combinado con `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` en un proceso sin puerto HTTP/WS o con una política no serializable | `DefineSystemError` (`validateRateLimits`) |

Las configuraciones no válidas fallan en `import('bootstrap.js')` — el daemon
expone el error y marca la aplicación como `errored`.

## Comportamiento del cargador {#loader-behaviour}

`loadEcosystemConfig(cwd)` en `loader.ts` busca `omnitron.config.ts`,
`omnitron.config.js` y `omnitron.config.mjs` **directamente dentro de `cwd`** — no
recorre los directorios padre. Al ejecutar `omnitron up`, la resolución comprueba:

1. `--config <path>` explícito.
2. `--project <name>` explícito en el registro de proyectos.
3. Proyecto registrado que coincida con `cwd` (`omnitron.config.ts` directamente en `cwd`).
4. Primer proyecto registrado y, después, `loadEcosystemConfig(cwd)`.

Los stacks definidos por el usuario y guardados en `omnitron.stacks.json` dentro del directorio del proyecto se
fusionan por debajo de las declaraciones de `omnitron.config.ts` (`config.stacks` tiene
prioridad en caso de colisión de nombres). `@omnitron-dev/omnitron/config` también exporta
`createOmnitronConfigSchema(z)` (validador Zod para el bloque `omnitron` en
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` y `DAEMON_SERVICE_ID`.

`cwd` en `IEcosystemAppEntry` se asigna automáticamente al directorio de
la configuración que declaró la aplicación — las rutas relativas dentro de la entrada de la aplicación
se resuelven respecto a la raíz del proyecto, no respecto al directorio de trabajo del
daemon. Rara vez es necesario anularlo manualmente.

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

- **Guardar secretos en `omnitron.config.ts`.** El archivo se
  confirma en el repositorio. Usa `omnitron secret set` y léelos mediante `process.env`
  dentro de la aplicación.
- **Mezclar `bootstrap` y `script` en la misma aplicación.** Elige uno:
  `bootstrap` para código nuevo, `script` solo para aplicaciones clásicas
  heredadas.
- **Fijar números de puerto de forma estática entre stacks.** Usa `portOffsets` para que
  dev y staging puedan coexistir en un mismo host.
- **`instances > 1` sin `topology.expose`.** Los workers del pool
  son invisibles para sus hermanos sin `expose`. Añádelo o
  elimina el pool.
- **`critical: true` en todas partes.** Así cualquier fallo detiene el
  daemon. Reserva `critical` para la única aplicación cuya ausencia
  realmente invalide el despliegue.
- **Editar manualmente `config/default.json` para añadir infraestructura**
  en lugar de usar `OmnitronAppConfig`. El esquema se
  valida — el enfoque declarativo es el camino correcto.

## Política de SSH interactivo {#interactive-ssh-policy}

`IDaemonConfig.terminal` acepta `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` y `disconnectTimeoutMs` al construir o iniciar un daemon mediante programación (`DaemonStartOptions`). No se lee desde `omnitron.config.ts`. Consulta la [tabla de políticas de SSH y valores predeterminados](./terminal.md#session-lifetime-and-limits).


## Exportaciones del espacio de trabajo de archivos {#file-workspace-exports}

`files` en `~/.omnitron/config.json` configura el acceso a archivos del administrador por nodo; no es una opción del ecosistema del proyecto. Su omisión expone el sistema de archivos `/` dentro de los permisos del sistema operativo del daemon. Establece `enabled: false` o `roots: []` para deshabilitar las exportaciones. Un arreglo `roots` explícito reemplaza el valor predeterminado por entradas `{ id, label, path, readOnly? }`. Consulta [Espacio de trabajo de archivos](./files.md#configure-access-per-node) para ver ejemplos de configuración y límites.

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — qué controlan estas configuraciones
- [Daemon](./daemon.md) — configuración propia y ciclo de vida
- [Orquestador](./orchestrator.md) — en qué se convierte `defineSystem`
  al iniciar
- [Infraestructura](./infrastructure.md) — análisis detallado de `OmnitronAppConfig`
- [CLI](./cli.md) — comandos que leen esta configuración
