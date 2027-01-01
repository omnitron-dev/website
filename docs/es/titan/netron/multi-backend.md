---
sidebar_position: 6
id: "es/titan/netron/multi-backend"
slug: "/es/docs/titan/netron/multi-backend"
title: "Múltiples backends"
description: "Un cliente, múltiples servidores: pools, conmutación por error y enrutamiento por método."
locale: "es"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "180e046dab0a9da1"
---

# Múltiples backends {#multi-backend}

Un `MultiBackendClient` es un cliente de Netron que distribuye las solicitudes hacia múltiples
servidores. Expone la misma interfaz que un cliente de un solo backend; la
selección del backend es interna. Se exporta desde
`@omnitron-dev/titan/netron/multi-backend` y la forma de sus opciones corresponde a la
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
  Pool -.->|least-connections / weighted| B3
  Pool -.->|fail → retry| Pool
```

Úsalo cuando tengas:

- **Réplicas de lectura.** Lecturas en round-robin entre réplicas; las escrituras van
  al primario.
- **Backends particionados (sharded).** Enruta por clave de solicitud (ID de usuario, ID de inquilino).
- **Destinos de conmutación por error (failover).** Los backends saludables atienden el tráfico; los
  no saludables salen de rotación y vuelven cuando las sondas tienen éxito.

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
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`,
`getMetrics()` y `getBackendStatuses()` (cada `BackendStatus` expone `draining`
e `inFlight`). El cliente emite los eventos `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` y
`'failover'`.

De forma predeterminada, cada llamada (incluidas las llamadas a través de `client.service<T>()`) realiza
**un solo intento**, incluso cuando `failover` es `true`. La conmutación por error se ejecuta únicamente cuando
`failover: true` **y** la llamada individual la habilita explícitamente mediante `hints: { idempotent: true }`
(sin `hints.noFailover: true`), hasta un máximo de `maxFailoverAttempts` (por defecto, 2).

## Estrategias {#strategies}

La estrategia de balanceo de carga es un tipo `LoadBalancingStrategy` (`LoadBalancingStrategy` en `types.ts`),
que se configura en una ruta (`router.routes[].strategy`) o mediante
`router.defaultStrategy` (por defecto `round-robin`). El enrutador despacha
según esta en `ServiceRouter.selectBackend`:

| Estrategia           | Comportamiento                                         |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Recorre los backends de manera uniforme (predeterminado) |
| `random`             | Elige un backend al azar                               |
| `least-connections`  | Envía al backend con menos conexiones activas          |
| `weighted`           | Selección aleatoria ponderada mediante `BackendConfig.weight` (reflejado en `BackendStatus.weight`; si no se define toma el valor `1`, un valor explícito `<= 0` drena el tráfico con peso `0` y solo recurre a selección aleatoria uniforme si el peso total es `<= 0`) |

Esos cuatro son los únicos valores que permiten el tipo y el despacho. No
existe ninguna estrategia `sticky`, `least-busy` ni `primary`, ni tampoco un
hook `stickyKey`/`sessionAffinity`. La semántica de «primario/respaldo» se
expresa mediante las listas `backends` frente a `fallback` de una ruta
(el manejo de `backends`/`fallback` de la ruta en `ServiceRouter`), no mediante un nombre de estrategia.

## Reglas de enrutamiento a nivel de servicio {#service-level-routing-rules}

El enrutamiento coincide con el **nombre del servicio** (con comodines `*`), no con el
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

Una ruta apunta a **identificadores** (`id`) de backend. Los identificadores de `fallback` se prueban cuando los
`backends` primarios no están disponibles; agotar las listas primaria y de respaldo de una ruta explícita
devuelve `null` en lugar de recurrir a `defaultBackends`.
Configura `router.localityAware: true` junto con `router.clientRegion` y `BackendConfig.region`
por backend para preferir backends locales antes de conmutar entre
regiones. Pasar únicamente `context.backendId` expresa una **preferencia** dentro de
la lista permitida de la ruta; combina `context.backendId` con `hints: { noFailover: true }`
para exigir estrictamente ese backend (fallando antes del despacho si no está disponible). Para separar lecturas y
escrituras por método, exponlas como servicios distintos (p. ej., `orders` y
`orders-read`) y enruta por servicio.

## Supervisión de estado {#health-monitoring}

Las opciones de comprobación de estado son campos **planos** de nivel superior (`MultiBackendClientOptions` en `types.ts`),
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

No existe un campo `timeoutMs` por comprobación. El enrutador filtra cualquier
backend cuyo estado `health` sea `'unhealthy'` antes de realizar la selección
(en `ServiceRouter`, antes de la selección), por lo que los backends no saludables salen de la
rotación; el pool sigue sondeándolos y vuelven a entrar una vez que se alcanza el umbral
`healthyThreshold` de éxitos consecutivos.

## Conmutación por error {#failover}

`failover` es un **booleano** (por defecto `true`), no un objeto de opciones,
y `maxFailoverAttempts` (por defecto, 2) limita los reintentos adicionales:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**La conmutación por error es opcional por llamada y está clasificada por tipo de error.** Cada invocación (incluidos los
proxies de `client.service<T>()`) realiza **un solo intento de forma predeterminada**. La conmutación por error
solo ocurre cuando:

1. `failover: true` y `maxFailoverAttempts > 0` están configurados en el cliente.
2. La llamada pasa `hints: { idempotent: true }` y **no** establece `hints.noFailover: true`.
3. El fallo es un `TitanError` reintentable (`error.isRetryable()`) con `retryDelayFloorMs(error) === 0`: los rechazos de autenticación HTTP `401`/`403` y las respuestas que incluyen un retardo `Retry-After` distinto de cero nunca hacen failover, y ni los códigos `401`/`403` ni la cancelación por parte del llamador (`hints.signal`) disparan los circuit breakers ni los contadores de fallos del backend.

Todo el enrutamiento, los listeners de failover y los intentos comparten un único plazo límite de extremo a extremo
acotado por cualquier plazo límite de invocación padre y por `min(client.timeout, hints.timeout)`
(pasa `hints.signal` para la cancelación por parte del llamador). Las solicitudes POST HTTP directas a `/netron/invoke`
aplican `redirect: 'error'`.

### Drenado e inspección de fallos {#draining-and-failure-inspection}

Establece `draining: true` en un `BackendConfig` o llama a
`client.setBackendDraining(backendId, true)` para excluir un backend de todo nuevo
enrutamiento (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` e
invocaciones directas a `BackendClient.invoke`), manteniendo activas las sondas de estado y permitiendo que
finalicen las llamadas en curso (`BackendStatus.draining` y `BackendStatus.inFlight`).
`removeBackend(id)` drena primero el backend y limpia de forma síncrona el estado del enrutador y del circuit breaker
en el evento `backendRemoved`.

Para inspeccionar la evidencia de despacho local en cualquier llamada fallida, pasa el error a
`getBackendCallFailure(error)` desde `@omnitron-dev/titan/netron/multi-backend`:

```typescript
import {
  getBackendCallFailure,
  type BackendCallFailure,
} from '@omnitron-dev/titan/netron/multi-backend';

export function describeFailure(error: unknown): BackendCallFailure | undefined {
  // { outcome: 'not-sent' | 'rejected' | 'unknown', cancelled: boolean, backendId?: string }
  return getBackendCallFailure(error);
}
```

Para el *aislamiento* de fallos, configura el **circuit breaker** (`circuitBreaker` en `types.ts`):
este es el mecanismo real para apartar un backend defectuoso. Realiza el seguimiento de los
fallos por backend y transiciona entre cerrado → abierto → semiabierto
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Solo los fallos dentro de `window` cuentan hacia `threshold`; los más antiguos
expiran. Un éxito en estado semiabierto cierra el circuito y borra el
historial. Así, el circuit breaker mide una *tasa* de fallos: tres fallos separados
por un minuto con una ventana de 60s nunca coinciden, y el circuito permanece
cerrado.

## Modelo de conexión {#connection-model}

No existe un pool de conexiones dimensionado. `BackendPool` mantiene un
`BackendClient` por cada identificador de backend (`BackendPool`), y cada
`BackendClient` mantiene como máximo un transporte: un único
`HttpTransportClient` *o* una única `WebSocketConnection`
(`BackendClient`), elegido según el campo `transport` del backend.
La opción `pool: { min, max, idleTimeoutMs }` por backend no es una opción real.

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

Resulta útil para detectar tráfico desbalanceado, backends lentos o
eventos de conmutación por error que pasan desapercibidos.

## Cuándo no usar MultiBackend {#when-not-to-use-multibackend}

- **Un solo backend.** Conecta un único par
  (`netron.connect(url)` → `queryInterface`): es más sencillo.
- **Enrutamiento entre regiones.** Un cliente en una región que enruta entre
  regiones añade latencia de ida y vuelta que un balanceador de carga regional
  oculta mejor. Ubica la lógica multi-backend en el balanceador de carga.
- **Sesiones con estado.** Las conexiones WebSocket mantienen estado de sesión.
  Un cliente multi-backend puede re-enrutar a mitad de sesión, lo que rompe el
  estado. Para sesiones con estado, fija la conexión a un backend.

## Antipatrones {#anti-patterns}

- **Enrutar todo un servicio de alto tráfico a un solo backend.** Una ruta que fija un
  servicio de mucho tráfico a un único identificador de backend renuncia al reparto de carga. Asigna
  múltiples backends a los servicios más ocupados con `round-robin` /
  `least-connections`.
- **Un `unhealthyThreshold` agresivo.** Marcar un backend como no saludable
  tras un solo fallo resulta frágil frente al ruido. Tres (el valor predeterminado) es una buena
  línea base; auméntalo en redes muy inestables.
- **Establecer `hints.idempotent: true` en escrituras con efectos secundarios.** La conmutación por error
  solo reintenta llamadas marcadas con `idempotent: true` y omite las respuestas `401`/`403` y
  `Retry-After`; reserva `idempotent: true` estrictamente para lecturas o
  escrituras con clave de idempotencia, e inspecciona `getBackendCallFailure(error)` cuando
  `outcome === 'unknown'` antes de reintentar una mutación.
