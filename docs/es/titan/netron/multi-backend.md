---
sidebar_position: 6
id: "es/titan/netron/multi-backend"
slug: "/es/docs/titan/netron/multi-backend"
title: "Múltiples backends"
description: "Un cliente, muchos servidores: grupos de backends, conmutación por error y enrutamiento a nivel de método."
locale: "es"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# Múltiples backends {#multi-backend}

Un `MultiBackendClient` es un cliente de Netron que distribuye solicitudes hacia múltiples
servidores. Expone la misma interfaz que un cliente de un solo backend; la
selección del backend es interna. Se exporta desde
`@omnitron-dev/titan/netron/multi-backend`, y la forma de sus opciones es la
interfaz `MultiBackendClientOptions` en
`packages/titan/src/netron/multi-backend/types.ts`.

```mermaid
flowchart LR
  Caller[Caller: users.findById]
  Client[MultiBackendClient]
  Router[ServiceRouter<br/>rule match]
  Pool[BackendPool<br/>health-aware]
  B1[backend-1]
  B2[backend-2]
  B3[backend-3]

  Caller --> Client --> Router
  Router -->|matched rule| Pool
  Pool -->|pick by strategy| B1
  Pool -.->|round-robin| B2
  Pool -.->|sticky / weighted| B3
  Pool -.->|fail → retry| Pool
```

Úsalo cuando tengas:

- **Réplicas de lectura.** Lecturas en round-robin entre réplicas; las escrituras van
  al primario.
- **Backends particionados.** Enruta por clave de solicitud (ID de usuario, ID de inquilino).
- **Destinos de conmutación por error.** Los backends saludables atienden el tráfico; los que no lo están
  salen de rotación y luego regresan cuando las sondas tienen éxito.

## El ejemplo mínimo {#the-minimal-example}

Cada backend necesita un `id` único y una `url`:

```typescript
import { MultiBackendClient } from '@omnitron-dev/titan/netron/multi-backend';

const client = new MultiBackendClient({
  backends: [
    { id: 'api-1', url: 'http://api-1.internal' },
    { id: 'api-2', url: 'http://api-2.internal' },
    { id: 'api-3', url: 'http://api-3.internal' },
  ],
  // strategy is set per-route (see below), not at the top level.
});

// Connect before invoking (invoking while disconnected throws SERVICE_UNAVAILABLE).
await client.connect();

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Los métodos de ciclo de vida y topología en `MultiBackendClient` incluyen `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `getMetrics()` y
`getBackendStatuses()`. El cliente emite los eventos `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` y
`'failover'`.

Si la llamada falla y `failover` está activado (valor predeterminado), el cliente
reintenta en otro backend (hasta `maxFailoverAttempts`, por defecto 2).

## Estrategias {#strategies}

La estrategia de balanceo de carga es una `LoadBalancingStrategy` (`LoadBalancingStrategy` en `types.ts`),
configurada en una ruta (`router.routes[].strategy`) o como
`router.defaultStrategy` (por defecto `round-robin`). El enrutador la despacha
en `ServiceRouter.selectBackend`:

| Estrategia           | Comportamiento                                         |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Alterna entre los backends de manera uniforme (predeterminado) |
| `random`             | Elige un backend al azar                               |
| `least-connections`  | Envía al backend con menos conexiones activas          |
| `weighted`           | Selección aleatoria ponderada usando `BackendConfig.weight` (propagado en `BackendStatus.weight`; si no se establece toma `1` por defecto, un valor explícito `<= 0` drena el tráfico con peso `0`, recurriendo a selección aleatoria uniforme solo si el peso total es `<= 0`) |

Esos cuatro son los únicos valores que permiten el tipo y el despacho. No
existe ninguna estrategia `sticky`, `least-busy` ni `primary`, ni ningún
hook `stickyKey`/`sessionAffinity`. La semántica de «primario/respaldo» se
expresa mediante las listas `backends` frente a `fallback` de una ruta
(el manejo de `backends`/`fallback` de la ruta en `ServiceRouter`), no mediante el nombre de una estrategia.

## Reglas de enrutamiento a nivel de servicio {#service-level-routing-rules}

El enrutamiento coincide por el **nombre del servicio** (con comodines `*`), no por
método. Configúralo bajo `router.routes`:

```typescript
new MultiBackendClient({
  backends: [
    { id: 'primary',  url: '…primary'  },
    { id: 'replica1', url: '…replica1' },
    { id: 'replica2', url: '…replica2' },
  ],
  router: {
    routes: [
      { service: 'orders@*', backends: ['primary'], fallback: ['replica1', 'replica2'] },
      { service: 'reports@*', backends: ['replica1', 'replica2'], strategy: 'round-robin' },
    ],
    defaultBackends: ['primary'],
    defaultStrategy: 'round-robin',
  },
});
```

Una ruta apunta a **ids** de backend. Los ids de `fallback` se prueban cuando los
`backends` principales no están disponibles. Establece `router.localityAware: true` junto con
`router.clientRegion` y `BackendConfig.region` por backend para preferir backends
locales antes de recurrir a otras regiones; pasa un
`context.backendId` por llamada para forzar el enrutamiento hacia un backend específico. Para separar lecturas y
escrituras por método, exponlas como servicios separados (p. ej., `orders` y
`orders-read`) y enruta por servicio.

## Monitoreo de salud {#health-monitoring}

Las opciones de verificación de salud son campos **planos** de nivel superior (`MultiBackendClientOptions` en `types.ts`),
no un objeto `health` anidado:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

No existe un campo `timeoutMs` por verificación. El enrutador filtra cualquier
backend cuyo `health` sea `'unhealthy'` antes de seleccionar
(en `ServiceRouter`, antes de la selección), de modo que los backends no saludables salen de la
rotación; el pool continúa sondeándolos y vuelven a entrar una vez que se cumple el
umbral `healthyThreshold` de éxitos consecutivos.

## Conmutación por error (Failover) {#failover}

`failover` es un **booleano** (por defecto `true`), no un objeto de opciones,
y `maxFailoverAttempts` (por defecto 2) limita los reintentos:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

El bucle de conmutación por error (el bloque catch en el bucle de failover de `MultiBackendClient`) reintenta ante **cualquier**
error lanzado; no hay un hook clasificador `retriableErrors`, por lo que el
bloque catch no inspecciona el error antes de reintentar. Sin embargo, sí
omitirá un candidato cuyo disyuntor esté abierto
(`isCircuitClosed`). Una sola llamada puede excluirse del failover
por completo mediante un `hints.noFailover` por solicitud (`hints.noFailover`).

Para el *aislamiento* de fallos, configura el **disyuntor (circuit breaker)** (`circuitBreaker` en `types.ts`):
este es el mecanismo real para apartar un backend defectuoso. Rastrea
los fallos por backend y realiza la transición cerrado → abierto → semiabierto
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Solo los fallos dentro de `window` cuentan para `threshold`; los más antiguos caducan.
Un éxito mientras está semiabierto cierra el circuito y limpia el
historial. Así que el disyuntor mide una *tasa* de fallos: tres fallos con un
minuto de diferencia con una ventana de 60 s nunca coinciden y el circuito permanece
cerrado.

## Modelo de conexiones {#connection-model}

No existe un pool de conexiones dimensionado. `BackendPool` mantiene un
`BackendClient` por cada id de backend (`BackendPool`), y cada
`BackendClient` mantiene como máximo un transporte: un único
`HttpTransportClient` *o* una única `WebSocketConnection`
(`BackendClient`), elegido mediante el campo `transport` del backend.
`pool: { min, max, idleTimeoutMs }` por backend no es una opción real.

## Observabilidad {#observability}

Registra la latencia por llamada y el backend elegido (la forma exacta de la métrica
depende de tu capa de métricas; ejemplo ilustrativo):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Útil para detectar tráfico desbalanceado, backends lentos o
eventos de failover que hayan pasado desapercibidos.

## Cuándo no usar MultiBackend {#when-not-to-use-multibackend}

- **Un solo backend.** Conecta un único par
  (`netron.connect(url)` → `queryInterface`); es más simple.
- **Enrutamiento entre regiones.** Un cliente en una región que enruta entre
  regiones añade latencia de ida y vuelta que un balanceador de carga regional
  oculta mejor. Coloca la lógica multibackend en el balanceador de carga.
- **Sesiones con estado.** Las conexiones WebSocket mantienen estado de sesión.
  Un cliente multibackend puede reenrutar a mitad de la sesión, lo que rompe
  el estado. Para sesiones con estado, fíjate a un único backend.

## Antipatrones {#anti-patterns}

- **Enrutar todo un servicio muy demandado a un solo backend.** Una ruta que fija un
  servicio de alto tráfico a un único id de backend renuncia a la distribución de carga. Asigna
  a los servicios ocupados múltiples backends con `round-robin` /
  `least-connections`.
- **Un `unhealthyThreshold` agresivo.** Marcar un backend como no saludable
  tras un solo fallo es frágil ante el ruido. Tres (el valor predeterminado) es una buena
  referencia; auméntalo para redes muy inestables.
- **Confiar en el failover para ocultar errores de aplicación.** Actualmente el failover
  reintenta ante cualquier error, por lo que un error determinista de la aplicación se
  reintentará contra cada backend y seguirá fallando. Prefiere el disyuntor
  para fallos de infraestructura y no te apoyes en el failover para
  encubrir errores de clase 4xx.
