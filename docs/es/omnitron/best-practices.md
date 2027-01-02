---
sidebar_position: 12
id: "es/omnitron/best-practices"
slug: "/es/docs/omnitron/best-practices"
title: "Mejores prácticas en producción"
description: "Patrones probados en despliegues reales multiaplicación de Omnitron."
locale: "es"
canonicalId: "omnitron/best-practices"
canonicalSha256: "e6aa213145d8a31e"
---

# Mejores prácticas en producción {#production-best-practices}

Un ecosistema Omnitron multiaplicación en funcionamiento tiene un aspecto muy distinto
al de un `defineSystem` de tipo «hola mundo». Esta página recopila los
patrones que surgen una vez que ejecutas varias aplicaciones juntas: autenticación
compartida, arranque ordenado, infraestructura personalizada, orden de
apagado controlado, integración con gateway y la media docena de
decisiones prácticas que marcan la diferencia entre «arranca» y
«se mantiene en pie».

Cada ejemplo utiliza nombres de marcador de posición genéricos (`auth`, `ledger`,
`media`, `realtime`, `analytics`). Sustitúyelos por los nombres que se ajusten
a tu dominio.

## El patrón fan-out de cinco aplicaciones {#the-five-app-fan-out}

Una estructura habitual en producción: **una aplicación es dueña de la identidad**; **N
aplicaciones especialistas delegan la autenticación de vuelta a ella** mediante un
JWT compartido. Cada especialista gestiona su propio plano de datos (base de datos,
colas, daemon de blockchain, almacenamiento de objetos, websockets), pero confía en
la autenticación central.

```mermaid
flowchart LR
  Client[Browser / mobile]
  Gateway[OpenResty<br/>gateway]
  Auth[App: auth<br/>identity, sessions, RBAC]
  Ledger[App: ledger<br/>payments + bookkeeping]
  Media[App: media<br/>object storage + transforms]
  Realtime[App: realtime<br/>websockets + presence]
  Analytics[App: analytics<br/>market data + aggregates]
  Redis[(Redis<br/>session registry)]
  PG[(Postgres<br/>per-app schemas)]

  Client --> Gateway
  Gateway --> Auth
  Gateway --> Ledger
  Gateway --> Media
  Gateway --> Realtime
  Gateway --> Analytics

  Auth -- writes sessions --> Redis
  Ledger -- reads sessions --> Redis
  Media -- reads sessions --> Redis
  Realtime -- reads sessions --> Redis
  Analytics -- reads sessions --> Redis

  Auth --> PG
  Ledger --> PG
  Media --> PG
  Realtime --> PG
  Analytics --> PG
```

Propiedades de esta estructura:

- **Una sola clave de firma**, un solo formato JWT: `auth` emite; todos los
  demás verifican.
- **La revocación de sesiones es instantánea**, porque cada backend consulta
  el registro de sesiones en Redis en cada llamada.
- **Cada especialista escala de forma independiente**: solo `media` necesita
  más CPU cuando aumentan los picos de subida de archivos.
- **La aplicación `auth` tiene `critical: true`**; las demás normalmente no.

Un `omnitron.config.ts` mínimo para esta estructura:

```typescript
export default defineEcosystem({
  project: 'platform',
  infrastructure: {
    services: {
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
    // postgres / redis / minio are auto-provisioned from app requirements
  },
  apps: [
    { name: 'auth',      bootstrap: './apps/auth/dist/bootstrap.js',      critical: true,
      watch: { directory: './apps/auth' } },
    { name: 'media',     bootstrap: './apps/media/dist/bootstrap.js',     dependsOn: ['auth'],
      startupTimeout: 90_000,  watch: { directory: './apps/media' } },
    { name: 'analytics', bootstrap: './apps/analytics/dist/bootstrap.js',
      watch: { directory: './apps/analytics' } },
    { name: 'ledger',    bootstrap: './apps/ledger/dist/bootstrap.js',    dependsOn: ['auth'],
      startupTimeout: 120_000, watch: { directory: './apps/ledger' } },
    { name: 'realtime',  bootstrap: './apps/realtime/dist/bootstrap.js',  dependsOn: ['auth'],
      watch: { directory: './apps/realtime' } },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
  monitoring: { healthCheck: { interval: 15_000, timeout: 5_000 },
                metrics: { interval: 5_000, retention: 3_600 } },
  logging:    { level: 'info', maxSize: '50mb', maxFiles: 10, compress: true },
});
```

## Autenticación compartida entre aplicaciones {#shared-authentication-across-apps}

Utiliza el [preset shared-session](../titan/modules/shared-session.md) en lugar de
implementar la validación de tokens, sesiones y roles en cada arranque. Un adaptador
compartido del espacio de trabajo conecta el emisor de la aplicación, la jerarquía de roles y la autoridad
canónica de sesiones. La autoridad es propietaria del esquema de cuentas y lee los permisos actuales
en una única instantánea consistente de la base de datos. Otros backends la invocan a través de Netron
con una credencial de servicio restringida a `sessions.resolve`.

```ts
import { createSharedSessionAuthManager }
  from '@omnitron-dev/titan-auth/preset/shared-session';
import { withAuthRLSContext, type AuthContext }
  from '@omnitron-dev/titan/netron/auth';

app.netron.configureAuth(createSharedSessionAuthManager({
  logger, jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookupCurrentSessionAndGrants,
  roleExpander: applicationRoles.expandRoleSet,
}));

// Pass to the application's invocationWrapper option.
const invocationWrapper = (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
  const auth = metadata.get('authContext') as AuthContext | undefined;
  // Anonymous calls receive an empty frame instead of inheriting outer authority.
  return withAuthRLSContext(auth ?? { userId: '', roles: [], permissions: [] }, fn);
};
```

Configura los plazos límite y la limpieza del ciclo de vida para el cliente de la autoridad. Despliega su
endpoint antes que los consumidores y proporciona propietarios redundantes para garantizar alta disponibilidad.
Una consulta fallida a la autoridad rechaza el tráfico protegido con 503; los permisos en caché
no deben convertir una caída en una omisión de permisos. Las cachés de firmas permanecen
independientes de las comprobaciones de sesión en vivo.

### Vinculación de tokens (`cnf.fp`) {#token-binding-cnffp}

Con `cnfHmacSecret`, un token de acceso puede vincularse al ID del token de actualización activo.
El adaptador canónico devuelve ese ID desde la misma instantánea que la sesión.
Cuando desaparece o cambia, la confirmación anterior es rechazada. El modo de
compatibilidad del registro no puede ofrecer esta garantía para entradas heredadas sin un
ID de token de actualización, y el preset nunca reescribe las entradas del registro por sí mismo.

## Arranque ordenado con `dependsOn` {#ordered-startup-with-dependson}

Las aplicaciones especialistas que necesitan que la aplicación `auth` esté lista antes de arrancar:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

El orquestador espera a que todas las dependencias en `dependsOn[]` de una aplicación informen
estado saludable antes de arrancarla. El apagado invierte el orden
automáticamente.

## Ajuste de `startupTimeout` por aplicación {#tuning-startuptimeout-per-app}

Los procesos hijo en modo bootstrap tienen por defecto un tiempo de espera de arranque de 60 s (`60_000` ms)
(las aplicaciones `script` clásicas tienen por defecto 30 s / `30_000` ms). Las aplicaciones
que inicializan recursos pesados necesitan más tiempo:

| Perfil de aplicación | `startupTimeout` típico |
| -------------------- | ----------------------- |
| Servicio HTTP simple | 60 000 (por defecto en bootstrap; 30 000 en clásico) |
| Calentamiento de procesador de imágenes + conexión S3 | 90 000 |
| Comprobación de conexión RPC de billetera blockchain + arranque | 120 000 |
| Calentamiento de proveedor criptográfico de hardware | 300 000 |

Configúralo por aplicación en `IEcosystemAppEntry.startupTimeout`. Si una aplicación
alcanza el tiempo límite sin informar que está lista, el supervisor lo contabiliza
como un arranque fallido y aplica la política de reinicio.

## Procesos worker dentro de una aplicación {#worker-processes-within-an-app}

`defineSystem` te permite distribuir workers como procesos independientes
dentro de la misma aplicación:

```typescript
export default defineSystem({
  name: 'media',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      critical: true,
      transports: { http: { port: 3002 } },
      topology: { access: ['ImageTransformWorker'] },   // ← consumes sibling
    },
    {
      name: 'image-transform',
      module: './workers/image-transform.module.js',
      critical: false,            // worker pool — don't kill the app if it dies
      startupTimeout: 30_000,
      health: { enabled: true, interval: 30_000 },
      topology: { expose: true }, // ← exposes ImageTransformWorker @Service
    },
    {
      name: 'thumbnail-generator',
      module: './workers/thumbnail.module.js',
      critical: false,
      health: { enabled: false }, // burst worker — no need for health probe
    },
  ],
});
```

El patrón:
- El proceso **http** expone la API pública; nunca bloquea el bucle de eventos
  con trabajo intensivo de CPU.
- El proceso **image-transform** expone `ImageTransformWorker` mediante
  `@Service`; `http` lo consume mediante `topology.access`.
- **thumbnail-generator** se ejecuta como un worker de tipo «disparar y olvidar» (fire-and-forget): baja
  criticidad, sin sobrecarga de sondas de salud.

Resultado: el trabajo intensivo de CPU ocurre fuera del bucle de eventos de las peticiones;
los reinicios del pool de workers no tumban la superficie HTTP.

## Prioridad de apagado {#shutdown-priority}

Cuando el daemon apaga aplicaciones (`stopAll()`), el orden de apagado se
rige únicamente por el grafo inverso de `dependsOn` (`resolveShutdownOrder`): una
aplicación que *depende de* otra se detiene **primero**. (`IAppDefinition.shutdown.priority`
es aceptado y recibe un valor por defecto en `defineSystem()`, pero `stopAll()` no lo lee).
Declara `dependsOn` en `omnitron.config.ts` para controlar el orden de drenado, y mantén
`shutdown.timeout` / `shutdown.drainConnections` en `defineSystem` para el drenado
controlado por aplicación:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Heurística: una aplicación que *depende de* otra la declara en `dependsOn` para que
arranque **después** y se detenga **antes** que su dependencia.

## Infraestructura personalizada con variantes de `networkMode` {#custom-infrastructure-with-networkmode-variants}

Cuando una aplicación necesita un servicio que los presets no cubren (un motor de
búsqueda, un daemon de blockchain, un broker de colas personalizado), decláralo
en el archivo `config/default.json` de la aplicación bajo `omnitron.infrastructure`:

```jsonc
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "infrastructure": {
      "search": {
        "description": "Search engine for full-text indexing",
        "type": "daemon",
        "version": ">=8.10.0",
        "networkMode": "single-node",
        "ports": { "http": 9200, "transport": 9300 },
        "env": {
          "SEARCH_URL":      "http://${host}:${port:http}",
          "SEARCH_API_KEY":  "${secret:search_api_key}"
        },
        "secrets": {
          "search_api_key": { "secret": "search_api_key" }
        },
        "healthCheck": {
          "type": "command",
          "target": "curl -sf http://localhost:9200/_cluster/health",
          "interval": "30s", "timeout": "10s", "retries": 5, "startPeriod": "60s"
        },
        "startupTimeout": 120000,
        "docker": {
          "image": "elasticsearch:8.11.0",
          "environment": { "discovery.type": "single-node" },
          "resources": { "memory": "1G" },
          "variants": {
            "cluster": {
              "environment": { "cluster.name": "platform-search" },
              "resources":   { "memory": "4G", "memoryReservation": "2G" }
            }
          }
        },
        "bareMetal": {
          "systemdUnit": "elasticsearch",
          "dataDir": "/var/lib/elasticsearch",
          "user": "elasticsearch",
          "validateCommand": "elasticsearch --version"
        }
      }
    }
  }
}
```

Lo que esto ofrece:
- Los stacks de desarrollo y pruebas obtienen el contenedor Docker automáticamente.
- Los stacks de producción apuntan al servicio en bare-metal mediante el
  bloque `bareMetal` + sobrescritura por stack.
- La aplicación recibe un literal `SEARCH_URL=http://localhost:9200`
  y `SEARCH_API_KEY=<decrypted>` al arrancar.
- `networkMode: 'cluster'` intercambia la configuración de Docker cuando un stack
  lo declara.

## Redis: un cliente, múltiples bases de datos lógicas {#redis-one-client-many-logical-databases}

Evita ejecutar múltiples contenedores de Redis. Una sola instancia con
clientes con nombre por responsabilidad:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Configura las bases de datos por cliente en la configuración de la aplicación:

```jsonc
{
  "redis": {
    "clients": {
      "sessions":  { "db": 0 },
      "cache":     { "db": 1 },
      "queue":     { "db": 2 },
      "ratelimit": { "db": 3 },
      "locks":     { "db": 4 }
    }
  }
}
```

`sessions` se comparte intencionadamente entre todos los backends en la
arquitectura fan-out: cada aplicación lee de la DB 0 para validar
sesiones.

→ La división recomendada de bases de datos también está documentada en
[el mapa de módulos de titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Ajuste del transporte HTTP por aplicación {#per-app-http-transport-tuning}

Ajuste del transporte HTTP por proceso según el caso de uso:

```typescript
// Auth — short connections, fast turnaround
transports: { http: {
  port: 3001, host: '0.0.0.0', cors: true,
  requestTimeout: 30_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
}}

// Media — big uploads, long sessions
transports: { http: {
  port: 3002, host: '0.0.0.0', cors: true,
  requestTimeout: 300_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
  maxRequestSize: '10gb',
}}

// Realtime — HTTP for RPC + WebSocket for live
transports: {
  http:      { port: 3005, host: '0.0.0.0', cors: true,
               requestTimeout: 120_000, keepAliveTimeout: 65_000, headersTimeout: 70_000 },
  websocket: { port: 3006, host: '0.0.0.0', path: '/ws',
               keepAlive: { interval: 30_000, timeout: 10_000 } },
}
```

`headers-timeout > keep-alive-timeout > request-timeout` es el
orden habitual; establecerlos todos explícitamente es más fiable
que depender de los valores por defecto de Node.

## Rutas HTTP personalizadas junto a RPC {#custom-http-routes-alongside-rpc}

Co-ubica endpoints que no son RPC (servido de objetos, streaming de archivos,
transformaciones de imágenes, webhooks) junto con la superficie RPC:

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: { http: { port: 3002, host: '0.0.0.0' } },
  customRoutes: [
    {
      method: 'GET',
      pattern: '/render/image/*',
      handler: async (req: Request): Promise<Response | null> => {
        const url = new URL(req.url);
        if (!url.pathname.startsWith('/render/image/')) return null;
        // Resolve bucket from path; verify auth; transform; serve.
        // Use the SAME services available via Netron (objectService, transformService)
        // so policy is identical across the RPC + REST surfaces.
        // ...
      },
    },
    {
      method: 'POST',
      pattern: '/webhooks/payment-provider',
      handler: async (req) => verifyAndRoute(req),
    },
  ],
}]
```

**Trampa de seguridad**: si tu ruta personalizada omite una comprobación que
la superficie RPC sí exige, tendrás dos niveles de acceso. La ruta
anterior debe invocar la misma puerta `assertAccess('read')` que utiliza la ruta
RPC. No omitas la autenticación en rutas personalizadas solo porque la
capa RPC «normalmente se encarga de ello».

## Ajustes de tiempo de ejecución recargables en caliente {#hot-reloadable-runtime-settings}

Para ajustes que deben cambiar sin reiniciar (tasa de comisión,
feature flags, reglas de negocio), guárdalos en la
base de datos y cárgalos al arrancar:

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring above ...

    // Apply persisted runtime settings
    const settingsService = await app.container.resolveAsync(RUNTIME_SETTINGS_SERVICE_TOKEN);
    if (settingsService && typeof settingsService.loadAndApply === 'function') {
      await settingsService.loadAndApply();
    }
  },
}
```

Un método RPC administrativo independiente llama a `setAndReload(key, value)` para
actualizar en tiempo de ejecución; los suscriptores dentro del proceso reciben la notificación mediante
`titan-events`.

Este patrón es para **ajustes de lógica de negocio**, no para cadenas de
conexión; esas siguen perteneciendo a la configuración estática.

## Carga anticipada de servicios pesados {#eager-loading-heavy-services}

Algunos servicios (clientes RPC de blockchain, proveedores de cifrado,
cargadores de modelos de aprendizaje automático) tardan segundos en inicializarse.
La resolución diferida (lazy) provoca que la primera petición tras el arranque quede colgada
esperándolos. Cárgalos de forma anticipada (eager-load) en `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring ...

    // Eagerly resolve to fire @PostConstruct initializers
    try {
      logger.info('eagerly resolving wallet providers');
      await app.container.resolveAsync(WALLET_PROVIDER_A_TOKEN);
      await app.container.resolveAsync(WALLET_PROVIDER_B_TOKEN);
      logger.info('wallet providers warm');
    } catch (err) {
      logger.warn({ err }, 'could not eagerly resolve wallet providers');
    }
  },
}
```

Sin esto, el supervisor informa que la aplicación está «lista», pero la
primera petición del usuario sigue pagando el coste del arranque en frío en una
ruta crítica.

## Proxy inverso con indicador de modo mantenimiento en Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Un gateway delante de cada aplicación que puede cambiarse a
modo mantenimiento sin reiniciar:

```nginx
# infra/nginx/nginx.conf
worker_processes auto;

env REDIS_HOST;
env REDIS_PORT;
env REDIS_PASSWORD;

http {
  lua_package_path "/etc/nginx/lua/?.lua;;";
  lua_shared_dict maintenance_cache 1m;

  upstream auth_backend     { server ${UPSTREAM_AUTH_HOST}:${UPSTREAM_AUTH_PORT}; }
  upstream media_backend    { server ${UPSTREAM_MEDIA_HOST}:${UPSTREAM_MEDIA_PORT}; }
  upstream ledger_backend   { server ${UPSTREAM_LEDGER_HOST}:${UPSTREAM_LEDGER_PORT}; }
  upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
  upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

  server {
    listen 80;
    access_by_lua_file /etc/nginx/lua/maintenance_check.lua;

    location /api/auth/     { proxy_pass http://auth_backend; }
    location /api/media/    { proxy_pass http://media_backend; }
    location /api/ledger/   { proxy_pass http://ledger_backend; }
    location /api/realtime/ { proxy_pass http://realtime_backend; }
    location /ws/           {
      proxy_pass http://realtime_ws;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
    }
  }
}
```

`maintenance_check.lua` lee un indicador de Redis y sirve
`maintenance.html` si está activado. Los operadores activan el indicador con un solo
comando de Redis: sin reinicio del daemon, sin cambios de DNS, sin reconfiguración
del balanceador de carga.

```lua
-- infra/nginx/lua/maintenance_check.lua
local cache = ngx.shared.maintenance_cache
local cached = cache:get("flag")
if cached == nil then
  local redis = require("resty.redis")
  local r = redis:new()
  r:set_timeout(50)
  if r:connect(os.getenv("REDIS_HOST"), os.getenv("REDIS_PORT")) == 1 then
    if os.getenv("REDIS_PASSWORD") then r:auth(os.getenv("REDIS_PASSWORD")) end
    local v = r:get("platform:maintenance")
    cached = (v == "1") and "1" or "0"
    cache:set("flag", cached, 1)   -- 1s TTL; minimal Redis chatter
  else
    cached = "0"   -- fail-open
  end
end
if cached == "1" then
  ngx.status = 503
  ngx.header.content_type = "text/html"
  ngx.say(io.open("/etc/nginx/maintenance.html"):read("*all"))
  ngx.exit(503)
end
```

Configura el gateway de OpenResty como un preset bajo
`infrastructure.services`:

```typescript
infrastructure: {
  services: {
    gateway: {
      preset: 'openresty',
      config: { configDir: './infra/nginx' },
      ports:  { http: 8080 },
    },
  },
}
```

## Servicio oculto de Tor para la consola de operador {#tor-hidden-service-for-operator-console}

Para superficies sensibles de operador (la aplicación web, un portal de administración),
expónlas mediante una dirección `.onion`: sin DNS, sin SNI y sin terminación
TLS pública que gestionar:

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
}
```

Las direcciones `.onion` se derivan de claves en un volumen
persistente. Imprímelas después del bootstrap con `omnitron tor`.

Esta es una comodidad del plano de control para equipos distribuidos, no un
sustituto de un RBAC adecuado. Defensa en profundidad.

## Propagación del contexto RLS {#rls-context-propagation}

Cada aplicación en el patrón fan-out tiene el mismo wrapper de autenticación:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

El wrapper mapea el `authContext` de Netron a un ámbito RLS de kysera
antes de cada invocación; las políticas a nivel de fila en la base de datos
ven las variables de sesión `app.user_id` / `app.is_system` / `app.tenant_id`
correctas.

Incluso la aplicación `auth` utiliza este wrapper: sus propias consultas contra
`user_sessions` / `refresh_tokens` se benefician igualmente de RLS.

## Configuración por aplicación con sobrescritura mediante variables de entorno {#per-app-config-with-env-override}

Un patrón de dos fuentes funciona para casi todas las aplicaciones:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

En `config/default.json`: valores por defecto, reglas de negocio y declaraciones
declarativas de infraestructura. Las variables de entorno sobrescriben: se usan para
secretos, interruptores por entorno y cualquier valor que no deba
aparecer en archivos confirmados en el repositorio.

El prefijo importa: `MEDIA_` para `media`, `LEDGER_` para `ledger`, etc.
Evita colisiones de variables de entorno entre aplicaciones.

## Políticas de reinicio: usa `critical` con moderación {#restart-policies--be-sparing-with-critical}

`critical: true` significa «si esto falla superando `maxRestarts`, marca la
aplicación como `crashed`, escala el fallo a su supervisor (retirando los hijos hermanos bajo
`one_for_all` / `rest_for_one`) y emite `app:escalated`»; **no**
termina el daemon de Omnitron ni las aplicaciones no relacionadas. Resérvalo para
la aplicación o proceso central cuya ausencia invalida su stack:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Si marcas todo como crítico, cualquier bucle de reinicios agotado escala
toda la aplicación (y derriba a los hijos hermanos en el mismo supervisor)
incluso cuando solo falló un worker no esencial.

## Workers: `critical: false` y ajuste de comprobaciones de salud {#workers-critical-false--health-check-tuning}

Los subprocesos worker (`captcha-generator`, `notification-worker`,
`deposit-worker`) tienen diferentes necesidades de comprobación de salud:

| Tipo de worker | `critical` | `health.enabled` | Motivo |
| -------------- | :--------: | :--------------: | ------ |
| Ráfaga / disparar y olvidar | `false` | `false` | Sin superficie externa que sondear; el reinicio del supervisor es suficiente |
| Consumidor continuo (worker de colas) | `false` | `true` (60 s) | Detectar bloqueos silenciosos; reiniciar en caso de fallo |
| Pipeline crítico (depósitos, liquidaciones) | `false` | `true` (30 s) | Sondeos más frecuentes; recuperación más rápida |

Las sondas de salud por worker se ejecutan dentro del proceso worker: establece
`health.enabled: false` en workers sin una señal de salud
fiable para ahorrar la sobrecarga del sondeo.

## Línea base de monitorización y supervisión {#monitoring--supervision-baseline}

El mismo bloque de supervisión encaja en aproximadamente el 90 % de los despliegues:

```typescript
supervision: {
  strategy:    'one_for_one',
  maxRestarts: 5,
  window:      60_000,
  backoff:     { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
},
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000,  retention: 3_600 },
},
logging: {
  level:    'info',
  maxSize:  '50mb',
  maxFiles: 10,
  compress: true,
},
```

Ajusta a partir de aquí:
- **`maxRestarts: 5 / 60s`** es adecuado para la mayoría. Auméntalo para cargas de trabajo
  más ruidosas, redúcelo en desarrollo propenso a fallos.
- **`backoff.max: 30_000`** limita el retraso de reinicio a 30 s;
  más allá de eso, esperas más largas dejan de ayudar (el problema subyacente
  no es transitorio).
- **`healthCheck.interval: 15_000`**: cada 15 s. Redúcelo si
  necesitas una conmutación por error más rápida; el coste es principalmente sobrecarga RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 MB por aplicación
  de retención de registros. Ajústalo según el presupuesto de disco.

## Modo de desarrollo sin sorpresas {#dev-mode-without-surprises}

Para obtener registros detallados durante el desarrollo local, configura `stacks.dev.settings.logLevel`
en `omnitron.config.ts` (o `observability: { logging: { level: 'debug' } }`
dentro del `defineSystem` de una aplicación; no existe un bloque `dev: { logLevel, sourceMaps }`
en `IAppDefinition` ni en `IEcosystemAppEntry`):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

a nivel de aplicación, que `omnitron up` detectará automáticamente (vigila los archivos de
los stacks de desarrollo de forma predeterminada; pasa `--no-watch` para desactivarlo). Además,
usa `watch: { directory: './apps/X' }` por aplicación a nivel de
ecosistema para HMR.

No vigiles `node_modules`, `dist` ni ningún directorio de salida de pruebas;
las exclusiones predeterminadas del observador de archivos cubren los más comunes, pero
amplía `watch.ignore` si es necesario.

## Cómo se ve esto a escala {#what-this-looks-like-at-scale}

Cinco aplicaciones + una puerta de enlace + Postgres + Redis + almacenamiento
compatible con S3 + un daemon de blockchain personalizado = aproximadamente 12 procesos
supervisados en un solo nodo. La huella del daemon se mantiene por debajo de
~50 MB; cada aplicación aporta entre ~50 y 150 MB propios según lo que
cargue. Memoria para el operador:

| Presupuesto de memoria | Qué se ejecuta |
| ---------------------- | -------------- |
| 1 GB | Daemon + 3-4 aplicaciones ligeras (VM de desarrollo) |
| 4 GB | Daemon + 5 aplicaciones + Postgres + Redis (máquina de desarrollo de un solo nodo) |
| 8 GB | Todo lo anterior + compatible con S3 + daemons de blockchain |
| 16 GB+ | Entorno de pruebas de un solo nodo similar a producción |

CPU: cada aplicación en reposo consume casi cero; los picos siguen a la carga. El
mayor consumidor de CPU suele ser la puerta de enlace (Lua + nginx) bajo
tráfico intenso.

## Cuándo es inadecuada esta arquitectura fan-out {#when-this-fan-out-shape-is-wrong}

- **Un solo inquilino, una sola responsabilidad.** No dividas solo por
  dividir; una sola aplicación con múltiples procesos `IProcessEntry` suele
  ser más limpia.
- **Sin dominio de identidad compartido.** Si el dominio de autenticación
  difiere genuinamente entre servicios, sepáralos por completo (daemons /
  bases de datos / instancias de Redis independientes).
- **Requisito de aislamiento estricto.** Si "los datos del inquilino A no
  pueden estar nunca junto a los datos del inquilino B" es un requisito de cumplimiento,
  los despliegues por inquilino pueden ser mejores que un único despliegue compartido.
- **Necesitas un despliegue en frío de < 100 ms.** Los arranques con múltiples aplicaciones tardan más.
  Un único binario puede ser mejor opción.

## Véase también {#see-also}

- [Configuración](./configuration.md) — cada campo utilizado anteriormente
- [Infraestructura](./infrastructure.md) — análisis en profundidad de `OmnitronAppConfig` e `IServiceRequirement`
- [Clúster + Flota](./cluster.md) — cuando un solo nodo se queda pequeño
- [Observabilidad](./observability.md) — la línea base de supervisión
- [Arquitectura](./architecture.md) — dónde se ubica cada pieza
