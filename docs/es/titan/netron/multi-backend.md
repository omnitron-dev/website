---
sidebar_position: 6
id: "es/titan/netron/multi-backend"
slug: "/es/docs/titan/netron/multi-backend"
title: "Múltiples backends"
description: "Un cliente, muchos servidores: grupos de servidores, conmutación por error y enrutamiento a nivel de método."
locale: "es"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# Múltiples backends {#multi-backend}

Un `MultiBackendClient` es un cliente de Netron que distribuye solicitudes hacia múltiples
servidores. Expone la misma interfaz que un cliente de un solo backend; la
selección del backend es interna. Se exporta desde
`@omnitron-dev/titan/netron/multi-backend` y la estructura de sus opciones corresponde a la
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

- **Réplicas de lectura.** Lecturas por turno (`round-robin`) entre réplicas; las escrituras van
  al primario.
- **Backends particionados (sharding).** Enruta según una clave de solicitud (ID de usuario, ID de inquilino).
- **Destinos de conmutación por error (failover).** Los backends saludables atienden el tráfico; los que no están
  saludables salen de la rotación y regresan cuando las sondas tienen éxito.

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

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Si la llamada falla y `failover` está activado (el valor predeterminado), el cliente
reintenta en otro backend (hasta `maxFailoverAttempts`, 2 por defecto).

## Estrategias {#strategies}

La estrategia de balanceo de carga es un tipo `LoadBalancingStrategy` (`LoadBalancingStrategy` en `types.ts`),
configurado en una ruta (`router.routes[].strategy`) o como
`router.defaultStrategy` (por defecto `round-robin`). El enrutador realiza el despacho
según esta en `ServiceRouter.selectBackend`:

| Estrategia           | Comportamiento                                         |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Recorre los backends de forma uniforme (valor predeterminado) |
| `random`             | Elige un backend al azar                               |
| `least-connections`  | Envía al backend con menos conexiones activas          |
| `weighted`           | Diseñada para ponderar según `BackendConfig.weight`, pero **actualmente recurre a la selección aleatoria** — `selectWeighted` delega en `selectRandom` (`selectWeighted`) porque `weight` no se incluye en el estado por backend a partir del cual selecciona |

Esos cuatro son los únicos valores que permiten el tipo y el despacho. No
existe ninguna estrategia `sticky`, `least-busy` ni `primary`, ni ningún
hook `stickyKey`/`sessionAffinity`. La semántica de «primario/respaldo» se
expresa mediante las listas `backends` frente a `fallback` de una ruta
(el manejo de `backends`/`fallback` de la ruta en `ServiceRouter`), no mediante un nombre de estrategia.

## Reglas de enrutamiento a nivel de servicio {#service-level-routing-rules}

El enrutamiento coincide según el **nombre del servicio** (con comodines `*`), no según el
método. Configúralo en `router.routes`:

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
`backends` primarios no están disponibles. Para separar lecturas de escrituras por
método, exponlos como servicios independientes (p. ej., `orders` y
`orders-read`) y enruta por servicio.

## Monitoreo de salud {#health-monitoring}

Las opciones de comprobación de salud son campos **planos** de nivel superior (`MultiBackendClientOptions` en `types.ts`),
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

No existe un campo `timeoutMs` por comprobación. El enrutador descarta cualquier
backend cuyo estado `health` sea `'unhealthy'` antes de seleccionar
(en `ServiceRouter`, antes de la selección), por lo que los backends no saludables salen de la
rotación; el pool sigue sondeándolos y vuelven a entrar una vez que se alcanza el
umbral `healthyThreshold` de éxitos consecutivos.

## Conmutación por error {#failover}

`failover` es un **booleano** (por defecto `true`), no un objeto de opciones,
y `maxFailoverAttempts` (por defecto 2) limita los reintentos:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

El bucle de conmutación por error (el `catch` en el bucle de failover de `MultiBackendClient`) reintenta ante **cualquier**
error lanzado; no hay un hook clasificador `retriableErrors`, por lo que el
bloque `catch` no inspecciona el error antes de reintentar. Sin embargo,
omitirá un candidato cuyo disyuntor (circuit breaker) esté abierto
(`isCircuitClosed`). Una llamada individual puede desactivar por completo la conmutación por error
mediante un `hints.noFailover` por solicitud (`hints.noFailover`).

Para el *aislamiento* de fallos, configura el **disyuntor** (`circuitBreaker` en `types.ts`)
— este es el mecanismo real para descartar un backend defectuoso. Registra los
fallos por backend y realiza transiciones cerrado → abierto → semiabierto
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Solo los fallos dentro de `window` cuentan para `threshold`; los más antiguos
expiran. Un éxito en estado semiabierto cierra el circuito y limpia el
historial. De este modo, el disyuntor mide una *tasa* de fallos: tres fallos separados
por un minuto con una ventana de 60 s nunca coinciden, y el circuito permanece
cerrado.

## Modelo de conexiones {#connection-model}

No existe un pool de conexiones con tamaño configurable. El `BackendPool` mantiene un
`BackendClient` por cada id de backend (`BackendPool`), y cada
`BackendClient` mantiene como máximo un transporte: un único
`HttpTransportClient` *o* una única `WebSocketConnection`
(`BackendClient`), elegido mediante el campo `transport` del backend.
La opción `pool: { min, max, idleTimeoutMs }` por backend no es una opción real.

## Observabilidad {#observability}

Registra la latencia por llamada y el backend elegido (la forma exacta de la métrica
depende de tu capa de métricas; ejemplo ilustrativo):

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

Útil para detectar tráfico desbalanceado, backends lentos o
eventos de conmutación por error que pasan desapercibidos.

## Cuándo no usar MultiBackend {#when-not-to-use-multibackend}

- **Un solo backend.** Conecta un único par
  (`netron.connect(url)` → `queryInterface`) — es más simple.
- **Enrutamiento entre regiones.** Un cliente en una región enrutando hacia otras
  regiones añade latencia de ida y vuelta que un balanceador de carga regional
  oculta mejor. Coloca la lógica multibackend en el balanceador de carga.
- **Sesiones con estado.** Las conexiones WebSocket transportan estado de sesión.
  Un cliente multibackend puede re-enrutar a mitad de sesión, lo que rompe el
  estado. Para sesiones con estado, fija la conexión a un backend.

## Antipatrones {#anti-patterns}

- **Enrutar todo un servicio con mucho tráfico a un solo backend.** Una ruta que fija un
  servicio de alto tráfico a un único id de backend renuncia a la distribución de carga. Asigna
  múltiples backends a los servicios ocupados con `round-robin` /
  `least-connections`.
- **`unhealthyThreshold` demasiado agresivo.** Marcar un backend como no saludable
  tras un solo fallo es frágil frente al ruido. Tres (el valor predeterminado) es un buen
  punto de partida; súbelo en redes muy inestables.
- **Confiar en la conmutación por error para ocultar errores de aplicación.** Actualmente, el failover
  reintenta ante cualquier error, por lo que un error determinista de aplicación se
  reintentará contra cada backend y seguirá fallando. Prefiere el disyuntor
  para fallos de infraestructura y no te apoyes en el failover para
  encubrir errores de clase 4xx.
