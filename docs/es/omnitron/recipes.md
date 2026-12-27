---
sidebar_position: 13
id: "es/omnitron/recipes"
slug: "/es/docs/omnitron/recipes"
title: "Recetas"
description: "Soluciones paso a paso para patrones multiproceso comunes."
locale: "es"
canonicalId: "omnitron/recipes"
canonicalSha256: "fd7e9ee1228310f4"
---

# Recetas {#recipes}

Patrones listos para copiar y adaptar para las formas operativas que
se repiten en producción. Cada receta muestra la topología, la
estructura de `defineSystem` que la materializa y los puntos a tener
en cuenta que conviene conocer.

En todos los ejemplos se usan nombres genéricos: sustitúyelos por lo que
se ajuste a tu dominio.

## 1. Fan-in basado en streams (ingesta → agregación → servicio) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Cuándo usarlo:** datos en tiempo real que fluyen desde muchas fuentes
externas (WebSockets de exchanges, sensores IoT, API de socios) y
requieren agregación antes de almacenarse y servirse.

### Topología {#topology}

```mermaid
flowchart LR
  Ext1[Exchange A WS] -->|tick| C
  Ext2[Exchange B WS] -->|tick| C
  Ext3[Exchange C WS] -->|tick| C

  subgraph App["App: market"]
    C[collector<br/>process]
    SA[stream-aggregator<br/>process]
    O1[ohlcv-aggregator #1]
    O2[ohlcv-aggregator #2]
    H[http<br/>process]
  end

  C -- Redis stream XADD --> RS[(Redis Stream:<br/>raw.ticks)]
  RS -- XREADGROUP --> SA
  SA -- VWAP + write --> DB[(Postgres)]
  SA -- publish --> Cache[(Redis cache)]

  H -- @Cron triggers --> O1
  H -- @Cron triggers --> O2
  O1 -- candle compute --> DB
  O2 -- candle compute --> DB

  Browser -- REST/RPC --> H
  H -- read --> DB
  H -- read --> Cache
```

Cuatro `IProcessEntry`, cada uno con una función distinta:

- **`collector`** — un único proceso mantiene todas las conexiones WS
  externas y publica ticks sin procesar en un stream de Redis. Instancia
  única (no quieres N pods abriendo cada uno el mismo WS del exchange).
- **`stream-aggregator`** — consume el stream, calcula VWAP / resúmenes
  por símbolo y escribe en Postgres + caché. Una instancia única con un
  grupo de consumidores permite escalar horizontalmente más adelante
  añadiendo más instancias.
- **`ohlcv-aggregator`** — generación de velas limitada por CPU
  (5m / 1h / 1d). Pool de N workers con balanceo de carga P2C.
- **`http`** — API pública de lectura + disparadores `@Cron` que envían
  trabajo al pool de ohlcv mediante `topology.access`.

### `defineSystem` {#definesystem}

```typescript
export default defineSystem({
  name: 'market',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      transports: { http: { port: 3003, host: '0.0.0.0', cors: true } },
      topology: { access: ['OhlcvAggregatorWorker'] },   // ← consume sibling
      hooks: { afterCreate: wireAuth },
    },
    {
      name: 'collector',
      module: './workers/collector.module.js',
      health: { enabled: true, interval: 15_000, timeout: 10_000 },
    },
    {
      name: 'stream-aggregator',
      module: './workers/stream-aggregator.module.js',
      health: { enabled: true, interval: 15_000, timeout: 5_000 },
    },
    {
      name: 'ohlcv-aggregator',
      module: './workers/ohlcv-aggregator.module.js',
      instances: 2,
      health: { enabled: true, interval: 30_000, timeout: 5_000 },
      topology: { expose: true },                        // ← exposed for siblings
    },
  ],
  shutdown: { priority: 20, timeout: 15_000, drainConnections: true },
});
```

Drena en orden inverso de dependencias: http deja de aceptar solicitudes
primero, luego ohlcv termina las velas en curso, después los agregadores
drenan el stream y, por último, collector cierra las conexiones WS.

### ¿Por qué streams de Redis (y no pub/sub)? {#why-redis-streams-not-pubsub}

- **Durabilidad** — XADD persiste; los suscriptores pueden desconectarse
  y reanudar desde el último id confirmado (ack).
- **Grupos de consumidores** — múltiples pods agregadores pueden dividir
  el trabajo con entrega al menos una vez.
- **Reproducción** — depura volviendo a ejecutar un agregador desde un
  id anterior del stream.

Pub/sub es de tipo «disparar y olvidar» (fire-and-forget): sirve para
invalidación de caché, pero no para datos sin procesar que no puedes
permitirte perder.

### Puntos a tener en cuenta {#gotchas}

- **Proceso collector único.** Si escalas collector a `instances: 2`,
  ambos se conectarán al mismo exchange: o bien superarás los límites
  de tasa o recibirás ticks duplicados.
- **Acumulación en el stream.** Si el agregador se retrasa, XADD
  acabará fallando o el stream crecerá sin límite. Supervisa la longitud
  del stream (`XLEN`) y configura un límite de recorte `MAXLEN ~` en el
  productor.
- **Conflictos de ID en grupos de consumidores durante reinicios graduales.**
  Usa IDs de consumidor estables para que el reequilibrio sea limpio.
  Omnitron inyecta `OMNITRON_APP_NAME` (además de `OMNITRON_PROJECT` /
  `OMNITRON_STACK` en modo stack) en cada proceso gestionado: deriva el
  id del consumidor a partir de esas variables en lugar de usar un valor
  aleatorio por arranque. (No existe `OMNITRON_INSTANCE_ID` por
  instancia; las instancias del pool no son direccionables
  individualmente por variables de entorno, lo cual es otra razón para
  mantener aquí los consumidores de stream como instancia única.)

## 2. Pool de workers limitado por CPU con balanceo P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Cuándo usarlo:** rutas de solicitud que requieren trabajo intensivo de
CPU (transformaciones de imagen, transcodificación de video, generación
de pruebas ZK, inferencia de ML, agregación de velas).

### Topología {#topology-1}

```mermaid
flowchart LR
  HTTP[http process<br/>request thread]
  HTTP -- queryInterface<br/>'topology:Worker' --> Pool
  subgraph Pool["Worker pool"]
    W1[worker #1]
    W2[worker #2]
    W3[worker #3]
  end
  Pool -- power-of-two-choices<br/>pick least-busy of 2 random --> Selected
  Selected --> Compute[CPU work]
  Compute --> HTTP
```

### `defineSystem` {#definesystem-1}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['ImageTransformWorker'] },
  },
  {
    name: 'image-transform',
    module: './workers/image-transform.module.js',
    instances: 4,                          // 4 forks — one CPU core each
    health: { enabled: true, interval: 30_000, timeout: 5_000 },
    topology: { expose: true },            // exposed to siblings
    // Optional autoscaling — pool resizes between 4 and 8:
    scaling: { strategy: 'auto', maxInstances: 8, targetCPU: 70 },
  },
]
```

El balanceador de carga del orquestador usa **power-of-two-choices**:
elige 2 workers al azar y despacha al menos cargado. Es barato de
calcular y ofrece un equilibrio casi óptimo, superando a round-robin bajo
carga sesgada.

### Llamadas al pool {#calling-the-pool}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

const TRANSFORM_POOL_TOKEN = createToken<ImageTransformWorker>('topology:ImageTransformWorker');

@Injectable()
class ImageService {
  constructor(@Inject(TRANSFORM_POOL_TOKEN) private readonly pool: ImageTransformWorker) {}

  async transform(buffer: Buffer, opts: TransformOptions) {
    return this.pool.transform(buffer, opts);   // dispatches to least-busy
  }
}
```

### Puntos a tener en cuenta {#gotchas-1}

- **Los workers deben ser sin estado entre llamadas.** El despacho del
  pool elige cualquier worker; si una solicitud guarda estado en la
  memoria del worker para la siguiente solicitud, obtendrás
  inconsistencias.
- **Arranque pesado por worker.** N forks implican N copias de cualquier
  módulo en proceso: Sharp / Tensorflow / etc. consumen RAM de forma
  proporcional. Dimensiona `instances` adecuadamente.
- **`topology.access` es obligatorio.** Sin él, `queryInterface` en el
  servicio worker no devuelve nada: el proceso http recurre en silencio
  al trabajo en proceso y te preguntas por qué el pool permanece inactivo.

## 3. Tareas activadas por planificador enviadas a un pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Cuándo usarlo:** trabajo periódico de CPU (generación nocturna de
velas, resúmenes de informes, precalentamiento de caché).

### Topología {#topology-2}

El planificador se ejecuta en el proceso http (o en cualquier proceso
siempre activo); despacha trabajo a un pool hermano mediante `topology`.

```typescript
// In the http process (which holds the scheduler):
@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron('0 */5 * * * *')                            // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron('0 0 * * * *')                              // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` se importa desde `@omnitron-dev/titan-scheduler` (un paquete
separado de los decoradores principales de `@omnitron-dev/titan`). La
forma de 6 campos mostrada aquí incluye un campo inicial de segundos; la
forma estándar de 5 campos también funciona.

Patrón: **los procesos siempre activos mantienen la programación; los
pools ejecutan el trabajo.** Mantiene el bucle de eventos http
responsivo (solo despacha) y el pool aislado del tráfico de solicitudes.

### Punto a tener en cuenta — `instances > 1` en el host del planificador {#gotcha--instances--1-on-the-scheduler-host}

Si el proceso http se ejecuta a su vez como un pool (`instances: 4`), el
`@Cron` se dispara 4× por tick. Puedes elegir entre:

- Ejecutar el planificador en un proceso dedicado de instancia única, o
- Usar `titan-scheduler.persistence` con bloqueo distribuido para que
  solo una instancia se dispare por tick.

## 4. Aplicación WebSocket en tiempo real junto con RPC HTTP {#4-websocket-realtime-app-alongside-http-rpc}

**Cuándo usarlo:** cualquier aplicación que sirva tanto RPC de
solicitud/respuesta como envío en vivo (chat, notificaciones, paneles de
control).

### `defineSystem` {#definesystem-2}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  critical: true,
  transports: {
    http: {
      port: 3005, host: '0.0.0.0', cors: true,
      requestTimeout:    120_000,
      keepAliveTimeout:   65_000,
      headersTimeout:     70_000,
    },
    websocket: {
      port: 3006, host: '0.0.0.0', path: '/ws',
      keepAlive: { interval: 30_000, timeout: 10_000 },
    },
  },
  hooks: { afterCreate: wireAuth },
}],
```

Un solo proceso sirve ambos transportes; los clientes pueden usar el que
mejor se adapte a su patrón de sesión. El gateway enruta
`/api/realtime/` a `:3005` y `/ws/` a `:3006`.

### Fragmento de gateway {#gateway-snippet}

```nginx
upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

location /api/realtime/ {
  proxy_pass http://realtime_backend;
}

location /ws/ {
  proxy_pass http://realtime_ws;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_read_timeout 7d;
}
```

`proxy_read_timeout 7d` permite que las conexiones de larga duración
sobrevivan a la inactividad del gateway.

### Puntos a tener en cuenta {#gotchas-2}

- **La autenticación en WS** se ejecuta únicamente en la **solicitud de
  actualización (upgrade)**. Cerrar y volver a abrir el WS tras la
  rotación del token es el patrón más seguro; no intentes reautenticar un
  socket activo.
- **Sesión persistente (sticky session)** al escalar realtime a múltiples
  pods. Usa un balanceador de carga con afinidad o enruta por hash de
  user-id.
- **No compartas los puertos `realtime` y `http` entre pods.** WS debe
  aterrizar en el pod que mantiene el socket del usuario.

## 5. Pipeline multipaso de depósitos / liquidación {#5-multi-step-deposit--settlement-pipeline}

**Cuándo usarlo:** flujos de trabajo que abarcan múltiples procesos o
sistemas externos (procesamiento de pagos, pasos de cadena de suministro,
pipelines de ML multietapa).

### Topología {#topology-3}

```mermaid
flowchart LR
  External[External daemon] -->|polled| Worker
  subgraph App["App: ledger"]
    HTTP[http process<br/>RPC + scheduler]
    Worker[deposit-worker<br/>process]
  end
  Worker -- ACID transaction --> DB[(Postgres)]
  Worker -- enqueue notification --> Q[(Redis queue)]
  Q --> NotifyWorker[notification consumer]
```

### `defineSystem` {#definesystem-3}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    critical: true,
    transports: { http: { port: 3004 } },
    hooks: {
      afterCreate: async (app) => {
        await wireAuth(app);
        // Eager-load wallet providers so first request doesn't pay cold start:
        await app.container.resolveAsync(WALLET_PROVIDER_A);
        await app.container.resolveAsync(WALLET_PROVIDER_B);
        // Hot-reload runtime settings (commission rate, escrow days):
        const settings = await app.container.resolveAsync(RUNTIME_SETTINGS);
        await settings.loadAndApply();
      },
    },
  },
  {
    name: 'deposit-worker',
    module: './workers/deposit-worker.module.js',
    critical: false,
    startupTimeout: 120_000,         // wallet RPC warm-up takes time
    health: { enabled: true, interval: 30_000 },
  },
],
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

El worker tiene `critical: false`: su ausencia no derriba el daemon. Los
depósitos fallidos se reflejan en las métricas y se reintentan en el
siguiente sondeo.

### ¿Por qué usar un proceso worker separado? {#why-a-separate-worker-process}

- **Aislamiento de fallos.** Una entrada defectuosa en el mempool mata al
  worker, no a la superficie http.
- **Observabilidad independiente.** Los registros del worker se pueden
  filtrar por separado; las métricas se etiquetan por worker.
- **Libertad de reinicio.** `omnitron restart deposit-worker` reinicia
  el worker sin tumbar la API.

## 6. Almacenamiento de objetos con transformaciones de imagen {#6-object-storage-with-image-transforms}

**Cuándo usarlo:** cualquier servicio que sirva multimedia subida por
usuarios y aplique transformaciones bajo demanda (redimensionamiento,
conversión de formato, marcas de agua).

### Topología {#topology-4}

```mermaid
flowchart LR
  Browser -->|GET /render/image/...| HTTP
  subgraph App["App: media"]
    HTTP[http process<br/>3002]
    TW[transform-worker pool<br/>3 instances]
  end
  HTTP -- objectService.get --> S3[(S3-compatible)]
  HTTP -- topology dispatch --> TW
  TW -- Sharp pipeline --> CDN[(transform cache)]
  CDN --> Browser
```

### Ruta personalizada junto con RPC {#custom-route-alongside-rpc}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: {
    http: {
      port: 3002,
      requestTimeout: 300_000,             // big uploads
      maxRequestSize: '10gb',
    },
  },
  topology: { access: ['ImageTransformWorker'] },
  customRoutes: [{
    method: 'GET',
    pattern: '/render/image/*',
    handler: async (req: Request): Promise<Response | null> => {
      const url = new URL(req.url);
      if (!url.pathname.startsWith('/render/image/')) return null;

      const { bucketId, objectName } = parsePath(url.pathname);
      const opts = transformService.parseTransformOptions(url.searchParams);

      // SAME auth gate as the RPC path — no auth bypass.
      const bucket = await bucketService.get('default', bucketId);
      if (!bucket.public) {
        const token = extractBearer(req);
        if (!token) return new Response('Unauthorized', { status: 401 });
        const authCtx = await jwtService.verify(token);
        await bucketService.assertAccess(bucket, authCtx, 'read');
      }

      const out = await transformService.render(bucketId, objectName, opts);
      return new Response(out.stream, {
        headers: {
          'content-type':   out.mime,
          'cache-control':  'public, max-age=31536000, immutable',
          'etag':           out.etag,
        },
      });
    },
  }],
}]
```

### Puntos a tener en cuenta {#gotchas-3}

- **Las rutas personalizadas pueden omitir la autenticación RPC.** El
  ejemplo anterior llama explícitamente a `assertAccess('read')`. No lo
  omitas: la historia está llena de rutas de «vista previa pública» que
  filtraron datos privados.
- **`maxRequestSize: '10gb'`** es uno de los pocos lugares donde los
  valores predeterminados de Node no son realistas. Configúralo
  explícitamente.
- **Transmite la respuesta en streaming.** No almacenes en memoria las
  imágenes transformadas; canalízalas directamente a `Response.body`.

## 7. Aislamiento de datos por inquilino mediante RLS {#7-per-tenant-data-isolation-via-rls}

**Cuándo usarlo:** SaaS multiinquilino donde una instancia de Postgres
almacena datos de muchos inquilinos y la aplicación aplica el
aislamiento.

### Patrón {#pattern}

```typescript
import { defineRLSSchema, filter } from '@kysera/rls';   // re-exported by @omnitron-dev/titan-database

// 1. Define the policy — policies are factory functions (filter / allow / validate),
//    and a filter returns a column-value object, not a raw sql`` fragment:
const schema = defineRLSSchema({
  users: {
    policies: [
      filter('read', ctx => ({ tenant_id: ctx.auth.tenantId })),
    ],
  },
});

// 2. Wire the RLS context wrapper
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),   // sets tenantId in AsyncLocalStorage
},

// 3. Repositories pick it up automatically. Inject the Kysely connection
//    directly with @InjectConnection() (DatabaseManager has no `.connection`
//    getter — it exposes `await db.getConnection()`):
@Injectable()
class UserRepository {
  constructor(@InjectConnection() private db: Kysely<Database>) {}

  async findAll() {
    return this.db.selectFrom('users').selectAll().execute();
    // Kysera RLS plugin auto-adds `WHERE tenant_id = $current_tenant`
  }
}
```

Cada backend en tu fan-out usa el **mismo** wrapper de invocación, por lo
que la política se aplica de manera uniforme tanto si la llamada llega
por http, websocket o de servicio a servicio.

### Omitir RLS para operaciones de administración {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` es visible a propósito: destaca en los diffs de revisión
de código. Búscalo durante las auditorías.

## 8. Modo de mantenimiento recargable en caliente {#8-hot-reloadable-maintenance-mode}

**Cuándo usarlo:** tiempo de inactividad programado, respuesta ante
emergencias o degradación controlada.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

El bloque Lua del gateway (consulta [Buenas prácticas](./best-practices.md#reverse-proxy-with-maintenance-mode-flag-in-redis))
lee un indicador de Redis en cada solicitud, almacenado en caché durante
1 s. Cambia el indicador desde cualquier interfaz de operador: CLI,
webapp o directamente mediante `redis-cli`.

```bash
# Enable maintenance
redis-cli SET platform:maintenance 1
# Disable
redis-cli DEL platform:maintenance
```

Sin reinicio del daemon, sin reconfiguración del balanceador de carga,
cambio instantáneo.

## 9. Consola de operador enrutada por Onion {#9-onion-routed-operator-console}

**Cuándo usarlo:** superficies de operador sensibles (webapp de
administración, paneles de incidentes) que no deberían tener DNS / TLS
públicos.

```typescript
infrastructure: {
  services: {
    gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    tor: {
      preset: 'tor',
      config: {
        hiddenServices: [
          { name: 'webapp', virtualPort: 80, target: 'host.docker.internal:9800' },
          { name: 'admin',  virtualPort: 80, target: 'host.docker.internal:8080' },
        ],
      },
    },
  },
},
```

`omnitron tor` imprime las direcciones `.onion` después de que el
contenedor tor arranque (normalmente 30–90 s). Las claves residen en un
volumen persistente; la misma dirección sobrevive al reinicio.

Defensa en profundidad: no sustituye a RBAC, pero elimina por completo la
superficie de operador del escaneo público.

## 10. Malla de servicios entre aplicaciones mediante topología {#10-cross-app-service-mesh-via-topology}

**Cuándo usarlo:** aplicaciones que necesitan llamar directamente a
servicios de otras aplicaciones, no solo a través de infraestructura
compartida (base de datos, cola).

```typescript
// app: ledger
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { access: ['PriceFeed'] },        // ← from a different app
  // ...
}]

// app: market — exposes PriceFeed
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { expose: true },                  // ledger can now resolve it
}]
```

Entre bastidores, Omnitron registra `PriceFeed` en el bus Netron del
daemon cuando arranca `market`. El proceso `http` de Ledger recibe un
proxy balanceado e inyectado mediante DI bajo
`createToken('topology:PriceFeed')`.

Sin URLs, sin código de descubrimiento de servicios, sin DNS: puramente
declarativo.

## 11. Base de datos por aplicación con infraestructura compartida {#11-per-app-database-with-shared-infrastructure}

**Cuándo usarlo:** aplicaciones que necesitan aislamiento de datos sin
proliferación de infraestructura.

```jsonc
// apps/ledger/config/default.json
{
  "omnitron": {
    "database": true,        // ← shared Postgres, dedicated database
    "redis":    true,
    "services": { "notifications": true }
  }
}

// apps/media/config/default.json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       true
  }
}
```

Omnitron detecta ambas declaraciones `database: true`, aprovisiona un
contenedor Postgres, crea una base de datos `ledger` y una base de datos
`media` dentro de él e inyecta la `DATABASE_URL` por aplicación con el
nombre de base de datos correcto.

Cada aplicación lee su `DATABASE_URL` del entorno y no tiene idea de que
la otra existe. Las copias de seguridad pueden apuntar a una base de
datos sin tocar la otra.

## 12. Recarga en caliente en desarrollo con dependencias compartidas del espacio de trabajo {#12-dev-hot-reload-with-shared-workspace-deps}

**Cuándo usarlo:** un monorrepositorio cuyas aplicaciones y bibliotecas compartidas se desarrollan juntas desde el código fuente.

Usa puntos de entrada desde el código fuente, con rutas relativas a la configuración del proyecto:

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

En `omnitron.stacks.json`:

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

El compilador de arranque y el empaquetador de la aplicación deben usar la misma política de resolución de paquetes. Los puntos de entrada TypeScript del espacio de trabajo pertenecen al grafo de importación compilado, incluidas sus importaciones relativas y sus decoradores. Los paquetes compilados y los módulos integrados de Node permanecen externos. Entonces, Esbuild observa los cambios en las fuentes del espacio de trabajo importadas y reconstruye la aplicación afectada; no es necesario un segundo observador de bibliotecas para los paquetes que exportan código fuente.

Una biblioteca compartida conserva la propiedad de sus dependencias. Si importa un paquete compilado declarado únicamente en esa biblioteca, la compilación en tiempo de ejecución debe mantener esa resolución y versión exactas. Las aplicaciones no deben repetir esas dependencias simplemente para lograr que se cargue una entrada de desarrollo empaquetada. Las compilaciones locales generadas se mueven con la instalación del espacio de trabajo; los archivos de lanzamiento usan su cierre de dependencias verificado de forma independiente.

Las aplicaciones de arranque usan este grafo de importación. `watch.directory`, `watch.include` y `watch.ignore` configuran el observador del sistema de archivos para las aplicaciones basadas en comandos; agregar directorios allí no extiende el grafo de importación de una aplicación de arranque. Un paquete que solo exporta `dist` es una dependencia compilada: editar su `src` no importado no puede reconstruir automáticamente a un consumidor.

Antes de aceptar una configuración de desarrollo, modifica una biblioteca compartida en un entorno de prueba aislado y verifica tanto una lectura nueva de la definición como la reconstrucción de la aplicación. Una compilación de lanzamiento exitosa por sí sola no verifica esta ruta de código fuente. Un propietario residente anterior aún puede usar un compilador de definiciones incompatible después de una actualización del backend. Inspecciona `omnitron backend status` y valida la ruta de código fuente de ese propietario; reemplázalo únicamente mediante una transición revisada que preserve las demás cargas de trabajo.

## 13. Despliegue con dos bases de datos por stack {#13-two-database-deploy-per-stack}

**Cuándo usarlo:** al ejecutar desarrollo y staging en el mismo host sin colisiones.

```typescript
stacks: {
  dev: {
    type: 'local',
    settings: {
      redisDbOffset:  0,
      portOffsets:    { postgres: 0,  redis: 0,  minio: 0  },
      containerPrefix: 'platform-dev',
    },
  },
  staging: {
    type: 'local',
    settings: {
      redisDbOffset:  5,
      portOffsets:    { postgres: 10, redis: 10, minio: 10 },
      containerPrefix: 'platform-staging',
    },
  },
}
```

Ambos stacks se ejecutan en paralelo. `omnitron stack start <project> dev` ejecuta el stack de desarrollo; lo mismo para staging. No comparten estado.

## 14. Receptor de webhooks junto con RPC {#14-webhook-receiver-alongside-rpc}

**Cuándo usarlo:** al integrarse con servicios de terceros que envían eventos (proveedores de pagos, plataformas Git, notificaciones SaaS).

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  customRoutes: [{
    method: 'POST',
    pattern: '/webhooks/payments',
    handler: async (req: Request): Promise<Response> => {
      // 1. Verify signature
      const body = await req.text();
      const sig  = req.headers.get('x-signature');
      if (!verifySignature(body, sig)) return new Response('unauthorized', { status: 401 });

      // 2. Idempotency
      const id = JSON.parse(body).id;
      if (await redis.exists(`webhook:processed:${id}`)) {
        return new Response('already processed', { status: 200 });
      }
      await redis.setex(`webhook:processed:${id}`, 86_400, '1');

      // 3. Hand off to a worker (no inline DB writes here)
      await queueClient.publish('payment.event', body);
      return new Response('ok', { status: 200 });
    },
  }],
}]
```

Patrón: **confirma rápido, procesa de forma asíncrona.** Los emisores de webhooks de terceros aplican tiempos de espera muy cortos (a menudo de 5 s); responder `200 OK` en cuestión de milisegundos evita que entres en su lista de reintentos.

## Véase también {#see-also}

- [Buenas prácticas](./best-practices.md) — patrones que aparecen en todas las recetas
- [Configuración](./configuration.md) — cada opción utilizada aquí
- [Infraestructura](./infrastructure.md) — aprovisionamiento declarativo
- [Orquestador](./orchestrator.md) — cómo ejecuta el orquestador todo esto
