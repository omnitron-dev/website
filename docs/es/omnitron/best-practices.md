---
sidebar_position: 12
id: "es/omnitron/best-practices"
slug: "/es/docs/omnitron/best-practices"
title: "Buenas prácticas en producción"
description: "Patrones probados en despliegues reales de Omnitron con múltiples aplicaciones."
locale: "es"
canonicalId: "omnitron/best-practices"
canonicalSha256: "fbcd22a06476c8e7"
---

# Buenas prácticas en producción {#production-best-practices}

Un ecosistema Omnitron funcional con múltiples aplicaciones tiene un aspecto notablemente distinto al de un `defineSystem` tipo «hola mundo». Esta página recopila los patrones que surgen cuando ejecuta varias aplicaciones juntas: autenticación compartida, arranque ordenado, infraestructura personalizada, orden de apagado elegante, integración con pasarelas y esa media docena de decisiones prácticas que marcan la diferencia entre «arranca» y «se mantiene en pie».

Todos los ejemplos usan nombres de marcador genéricos (`auth`, `ledger`, `media`, `realtime`, `analytics`). Sustitúyalos por los nombres que se ajusten a su dominio.

## La arquitectura en abanico de cinco aplicaciones {#the-five-app-fan-out}

Una estructura habitual en producción: **una aplicación es propietaria de la identidad**; **N aplicaciones especializadas delegan la autenticación en ella** mediante un JWT compartido. Cada aplicación especializada gestiona su propio plano de datos (base de datos, cola, daemon de blockchain, almacenamiento de objetos, websockets), pero confía en la autenticación central.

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

- **Una única clave de firma**, un único formato JWT: `auth` emite; todas las demás verifican.
- **La revocación de sesiones es instantánea** porque cada backend consulta el registro de sesiones en Redis en cada llamada.
- **Cada aplicación especializada escala de forma independiente**: solo `media` necesita más CPU cuando aumentan las cargas de archivos.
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

Utilice el [preset de sesión compartida](../titan/modules/shared-session.md) en lugar de implementar la validación de tokens, sesiones y roles en cada arranque. Un adaptador compartido del espacio de trabajo conecta el emisor de la aplicación, la jerarquía de roles y la autoridad canónica de sesiones. La autoridad es propietaria del esquema de cuentas y lee los permisos actuales en una única instantánea coherente de la base de datos. Los demás backends la invocan a través de Netron con una credencial de servicio restringida a `sessions.resolve`.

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

Configure los plazos límite y la limpieza del ciclo de vida para el cliente de la autoridad. Despliegue su endpoint antes que los consumidores y proporcione instancias redundantes para garantizar alta disponibilidad. Una consulta fallida a la autoridad rechaza el tráfico protegido con 503; los permisos en caché no deben convertir una caída en una omisión de permisos. Las cachés de firmas permanecen independientes de las comprobaciones de sesión en vivo.

### Vinculación de tokens (`cnf.fp`) {#token-binding-cnffp}

Con `cnfHmacSecret`, un token de acceso puede vincularse al ID del token de actualización activo. El adaptador canónico devuelve ese ID desde la misma instantánea que la sesión. Cuando desaparece o cambia, la confirmación anterior es rechazada. El modo de compatibilidad del registro no puede ofrecer esta garantía para entradas heredadas sin un ID de token de actualización, y el preset nunca reescribe entradas del registro por sí mismo.

## Arranque ordenado con `dependsOn` {#ordered-startup-with-dependson}

Las aplicaciones especializadas que necesitan que la aplicación `auth` esté lista antes de arrancar:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

El orquestador espera a que todas las entradas de `dependsOn[]` de una aplicación informen estar saludables antes de iniciarla. El apagado invierte el orden automáticamente.

## Ajuste de `startupTimeout` por aplicación {#tuning-startuptimeout-per-app}

El tiempo de espera de arranque predeterminado de 30 s es suficiente para la mayoría de las aplicaciones. Las aplicaciones que inicializan recursos pesados necesitan más:

| Perfil de aplicación | `startupTimeout` típico |
| -------------------- | ----------------------- |
| Servicio HTTP simple | 30 000 (predeterminado) |
| Calentamiento de procesador de imágenes + conexión S3 | 90 000 |
| Comprobación de conexión RPC de cartera blockchain + inicialización | 120 000 |
| Calentamiento de proveedor criptográfico por hardware | 300 000 |

Se configura por aplicación en `IEcosystemAppEntry.startupTimeout`. Si una aplicación alcanza el tiempo de espera sin informar que está lista, el supervisor lo contabiliza como un arranque fallido y aplica la política de reinicio.

## Procesos worker dentro de una aplicación {#worker-processes-within-an-app}

`defineSystem` le permite distribuir workers como procesos separados dentro de la misma aplicación:

```typescript
export default defineSystem({
  name: 'media',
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
- El proceso **http** expone la API pública; nunca bloquea el bucle de eventos con trabajo limitado por CPU.
- El proceso **image-transform** expone `ImageTransformWorker` mediante `@Service`; http lo consume a través de `topology.access`.
- **thumbnail-generator** se ejecuta como un worker «disparar y olvidar»: baja criticidad, sin sobrecarga de sondas de salud.

Resultado: el trabajo intensivo de CPU ocurre fuera del bucle de eventos de las peticiones; los reinicios del grupo de workers no tumban la superficie HTTP.

## Prioridad de apagado {#shutdown-priority}

Cuando el daemon apaga aplicaciones, los números más bajos de `shutdown.priority` se detienen primero; los números más altos se detienen después. Úselo para drenar en orden de dependencias:

```typescript
// apps/auth/src/bootstrap.ts
shutdown: { priority: 0, timeout: 10_000, drainConnections: true },

// apps/ledger/src/bootstrap.ts — should outlive auth on shutdown so
// in-flight transactions can complete before sessions become invalid
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },

// apps/realtime/src/bootstrap.ts — must shut first to send
// disconnect frames to clients
shutdown: { priority: -10, timeout: 5_000, drainConnections: true },
```

Heurística: una aplicación que *depende de* otra debe apagarse **primero**.

## Infraestructura personalizada con variantes de `networkMode` {#custom-infrastructure-with-networkmode-variants}

Cuando una aplicación necesita un servicio que los presets no cubren (un motor de búsqueda, un daemon de blockchain, un broker de colas personalizado), declárelo en el `config/default.json` de la aplicación bajo `omnitron.infrastructure`:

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

Lo que esto proporciona:
- Las pilas de desarrollo / pruebas obtienen el contenedor Docker automáticamente.
- Las pilas de producción apuntan al servicio bare-metal mediante el bloque `bareMetal` + sobrescritura por pila.
- La aplicación recibe un literal `SEARCH_URL=http://localhost:9200` y `SEARCH_API_KEY=<decrypted>` al arrancar.
- `networkMode: 'cluster'` intercambia la configuración de Docker cuando una pila lo declara.

## Redis: un cliente, múltiples bases de datos lógicas {#redis-one-client-many-logical-databases}

Evite ejecutar múltiples contenedores de Redis. Una sola instancia con clientes con nombre por responsabilidad:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Configure las bases de datos por cliente en la configuración de la aplicación:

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

`sessions` se comparte intencionadamente entre todos los backends en la arquitectura en abanico: todas las aplicaciones leen de la BD 0 para validar sesiones.

→ La división recomendada de BD también está documentada en el [mapa de módulos de titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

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

Headers-timeout > keep-alive-timeout > request-timeout es el orden habitual; configurarlos todos explícitamente es más fiable que depender de los valores predeterminados de Node.

## Rutas HTTP personalizadas junto a RPC {#custom-http-routes-alongside-rpc}

Ubique juntos los endpoints no RPC (servicio de objetos, transmisión de archivos, transformación de imágenes, webhooks) y la superficie RPC:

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

**Trampa de seguridad**: si su ruta personalizada omite una comprobación que la superficie RPC exige, tendrá dos niveles de acceso. La ruta anterior debe invocar la misma puerta `assertAccess('read')` que utiliza la ruta RPC. No omita la autenticación en rutas personalizadas solo porque la capa RPC «normalmente se encarga de ello».

## Ajustes en tiempo de ejecución recargables en caliente {#hot-reloadable-runtime-settings}

Para ajustes que deben cambiar sin reiniciar (tasa de comisión, indicadores de funcionalidades, reglas de negocio), guárdelos en la base de datos y cárguelos en el arranque:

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

Un método RPC de administración separado invoca `setAndReload(key, value)` para actualizar en tiempo de ejecución; los suscriptores dentro del proceso reciben la notificación mediante `titan-events`.

Este patrón es para **ajustes de lógica de negocio**, no para cadenas de conexión; esas siguen perteneciendo a la configuración estática.

## Carga anticipada de servicios pesados {#eager-loading-heavy-services}

Algunos servicios (clientes RPC de blockchain, proveedores de cifrado, cargadores de modelos de aprendizaje automático) tardan segundos en inicializarse. La resolución diferida implica que la primera petición tras el arranque se queda colgada esperándolos. Cárguelos de forma anticipada en `afterCreate`:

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

Sin esto, el supervisor informa que la aplicación está «lista», pero la primera petición de usuario sigue pagando el coste de arranque en frío en una ruta crítica.

## Proxy inverso con indicador de modo mantenimiento en Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Una pasarela delante de cada aplicación que puede activarse en modo mantenimiento sin reiniciar:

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
    listen 8080;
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

`maintenance_check.lua` lee un indicador de Redis y sirve `maintenance.html` si está activado. Los operadores activan el indicador con un solo comando de Redis: sin reinicio del daemon, sin cambios de DNS, sin reconfiguración del balanceador de carga.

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

Configure la pasarela OpenResty como un preset bajo `infrastructure.services`:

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

## Servicio oculto de Tor para la consola de operadores {#tor-hidden-service-for-operator-console}

Para superficies sensibles de operadores (la aplicación web, un portal de administración), expóngalas mediante una dirección `.onion`: sin DNS, sin SNI y sin terminación TLS pública que gestionar:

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

Las direcciones `.onion` se derivan de claves en un volumen persistente. Imprímalas tras el arranque inicial con `omnitron tor`.

Es una comodidad del plano de control para equipos distribuidos, no un sustituto de un RBAC adecuado. Defensa en profundidad.

## Propagación del contexto RLS {#rls-context-propagation}

Cada aplicación en la arquitectura en abanico tiene el mismo envoltorio de autenticación:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

El envoltorio mapea el `authContext` de Netron a un ámbito RLS de kysera antes de cada invocación; las políticas a nivel de fila en la base de datos ven las variables de sesión `app.user_id` / `app.is_system` / `app.tenant_id` correctas.

Incluso la aplicación `auth` utiliza este envoltorio: sus propias consultas contra `user_sessions` / `refresh_tokens` se benefician igualmente de RLS.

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

En `config/default.json`: valores predeterminados, reglas de negocio, declaraciones de infraestructura declarativa. Las variables de entorno sobrescriben: se usan para secretos, conmutadores por entorno y cualquier valor que no deba aparecer en archivos confirmados en el repositorio.

El prefijo importa: `MEDIA_` para `media`, `LEDGER_` para `ledger`, etc. Evita colisiones de variables de entorno entre aplicaciones.

## Políticas de reinicio — sea moderado con `critical` {#restart-policies--be-sparing-with-critical}

`critical: true` significa «detener todo el daemon si esto falla más allá de `maxRestarts`». Resérvelo para la **única** aplicación cuya ausencia inutiliza al resto:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Si marca todo como crítico, cualquier fallo individual tumba todo el daemon, incluidas las aplicaciones que funcionaban correctamente.

## Workers: `critical: false` y ajuste de comprobaciones de salud {#workers-critical-false--health-check-tuning}

Los subprocesos worker (`captcha-generator`, `notification-worker`, `deposit-worker`) tienen distintas necesidades de comprobación de salud:

| Tipo de worker | `critical` | `health.enabled` | Motivo |
| -------------- | :--------: | :--------------: | ------ |
| Ráfaga / disparar y olvidar | `false` | `false` | Sin superficie externa que sondear; el reinicio del supervisor es suficiente |
| Consumidor continuo (worker de colas) | `false` | `true` (60 s) | Detectar bloqueos silenciosos; reiniciar ante fallos |
| Canalización crítica (depósitos, liquidaciones) | `false` | `true` (30 s) | Sondas más frecuentes; recuperación más rápida |

Las sondas de salud por worker se ejecutan dentro del proceso worker; establezca `health.enabled: false` en workers sin una señal de salud fiable para ahorrar la sobrecarga de la sonda.

## Línea base de monitorización y supervisión {#monitoring--supervision-baseline}

El mismo bloque de supervisión encaja en ~90 % de los despliegues:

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

Ajuste a partir de aquí:
- **`maxRestarts: 5 / 60s`** es adecuado para la mayoría. Auméntelo para cargas de trabajo más ruidosas, redúzcalo para desarrollo propenso a fallos.
- **`backoff.max: 30_000`** limita el retardo de reinicio a 30 s; pasado ese punto, esperas más largas dejan de ayudar (el problema subyacente no es transitorio).
- **`healthCheck.interval: 15_000`** — cada 15 s. Redúzcalo si necesita una conmutación por error más rápida; el coste es principalmente sobrecarga RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 MB por aplicación de retención de registros. Ajústelo según su presupuesto de disco.

## Modo desarrollo sin sorpresas {#dev-mode-without-surprises}

Para la experiencia de desarrollo:

```typescript
dev: {
  logLevel:   'debug',
  sourceMaps: true,
},
```

a nivel de aplicación — recogido por `omnitron up` (que observa archivos en pilas de desarrollo de forma predeterminada; pase `--no-watch` para desactivarlo). Además de `watch: { directory: './apps/X' }` por aplicación a nivel de ecosistema para HMR.

No observe `node_modules`, `dist` ni ningún directorio de salida de pruebas: las exclusiones predeterminadas del observador de archivos cubren los habituales, pero amplíe `watch.ignore` si es necesario.

## Cómo se ve esto a escala {#what-this-looks-like-at-scale}

Cinco aplicaciones + un gateway + Postgres + Redis + almacenamiento
compatible con S3 + un daemon de blockchain personalizado = aproximadamente 12 procesos
supervisados en un solo nodo. La huella de memoria del daemon se mantiene por debajo de
~50 MB; cada aplicación aporta sus propios ~50–150 MB según lo que
cargue. Memoria del operador:

| Presupuesto de memoria | Qué se ejecuta |
| ------------- | --------- |
| 1 GB | Daemon + 3-4 aplicaciones ligeras (VM de desarrollo) |
| 4 GB | Daemon + 5 aplicaciones + Postgres + Redis (entorno de desarrollo de un solo nodo) |
| 8 GB | Todo lo anterior + almacenamiento compatible con S3 + daemons de blockchain |
| 16 GB+ | Entorno de pruebas de un solo nodo similar a producción |

CPU: cada aplicación en reposo consume casi cero; los picos siguen la carga. El
mayor consumidor de CPU suele ser el gateway (Lua + nginx) bajo
tráfico intenso.

## Cuándo esta forma de distribución (fan-out) no es adecuada {#when-this-fan-out-shape-is-wrong}

- **Un solo inquilino, una sola responsabilidad.** No dividas solo por
  dividir; una única aplicación con múltiples procesos `IProcessEntry` suele ser
  más limpia.
- **Sin dominio de identidad compartido.** Si el dominio de autenticación realmente
  difiere entre servicios, sepáralos por completo (daemons /
  bases de datos / instancias de Redis independientes).
- **Requisito de aislamiento estricto.** Si «los datos del inquilino A nunca
  pueden coexistir junto a los datos del inquilino B» es un requisito de cumplimiento,
  los despliegues por inquilino pueden ser preferibles a un único despliegue compartido.
- **Necesitas un despliegue en frío de < 100 ms.** Los arranques multiaplicación tardan más.
  Un único binario puede ganar.

## Véase también {#see-also}

- [Configuración](./configuration.md) — cada campo utilizado anteriormente
- [Infraestructura](./infrastructure.md) — análisis en profundidad de `OmnitronAppConfig` e `IServiceRequirement`
- [Clúster + Flota](./cluster.md) — cuando un solo nodo se queda pequeño
- [Observabilidad](./observability.md) — la base de supervisión
- [Arquitectura](./architecture.md) — dónde se ubica cada pieza
