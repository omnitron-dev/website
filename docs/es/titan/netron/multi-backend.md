---
sidebar_position: 6
id: "es/titan/netron/multi-backend"
slug: "/es/docs/titan/netron/multi-backend"
title: "Múltiples backends"
description: "Un cliente, múltiples servidores — pools, conmutación por error y enrutamiento a nivel de método."
locale: "es"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "41bf6f735bdfec3f"
---

# Múltiples backends {#multi-backend}

Un `MultiBackendClient` es un cliente de Netron que distribuye las solicitudes entre múltiples
servidores. Expone la misma interfaz que un cliente de un solo backend; la
selección del backend es interna. Se exporta desde
`@omnitron-dev/titan/netron/multi-backend`, y la estructura de sus opciones corresponde a la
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

- **Réplicas de lectura.** Lecturas en round-robin entre réplicas; las escrituras
  van al nodo primario.
- **Backends particionados (sharded).** Enrutamiento según la clave de la solicitud (ID de usuario, ID de inquilino).
- **Destinos de conmutación por error (failover).** Los backends saludables atienden el tráfico; los que
  no están saludables salen de rotación y vuelven cuando las sondas tienen éxito.

## Ejemplo mínimo {#the-minimal-example}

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

De forma predeterminada, cada llamada (incluidas las llamadas mediante `client.service<T>()`) realiza
**un intento** incluso cuando `failover` es `true`. La conmutación por error solo se ejecuta cuando
`failover: true` **y** la llamada individual la habilita explícitamente con `hints: { idempotent: true }`
(sin `hints.noFailover: true`), hasta `maxFailoverAttempts` (2 por defecto).

## Estrategias {#strategies}

La estrategia de balanceo de carga es de tipo `LoadBalancingStrategy` (`LoadBalancingStrategy` en `types.ts`),
configurada en una ruta (`router.routes[].strategy`) o como
`router.defaultStrategy` (`round-robin` por defecto). El enrutador la utiliza para
despachar en `ServiceRouter.selectBackend`:

| Estrategia           | Comportamiento                                         |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Alternar entre backends de manera uniforme (predeterminado) |
| `random`             | Elegir un backend al azar                              |
| `least-connections`  | Enviar al backend con menos conexiones activas         |
| `weighted`           | Selección aleatoria ponderada mediante `BackendConfig.weight` (reflejado en `BackendStatus.weight`; si no se define, toma el valor `1`; un valor explícito `<= 0` drena el tráfico con peso `0`, recurriendo a selección aleatoria uniforme solo si el peso total es `<= 0`) |

Esos cuatro son los únicos valores que permiten el tipo y la lógica de despacho. No
existen estrategias `sticky`, `least-busy` ni `primary`, ni tampoco un
hook `stickyKey`/`sessionAffinity`. La semántica de «primario/respaldo» se
expresa mediante las listas `backends` y `fallback` de una ruta
(el manejo de `backends`/`fallback` de la ruta en `ServiceRouter`), no mediante el nombre de una estrategia.

## Reglas de enrutamiento a nivel de servicio {#service-level-routing-rules}

El enrutamiento coincide según el **nombre del servicio** (con comodines `*`), no por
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
`backends` primarios no están disponibles; al agotarse las listas primaria y de
respaldo de una ruta explícita se devuelve `null` en lugar de recurrir a `defaultBackends`.
Configura `router.localityAware: true` junto con `router.clientRegion` y
`BackendConfig.region` por backend para dar prioridad a los backends locales antes de recurrir a
otras regiones. Pasar solo `context.backendId` expresa una **preferencia** dentro de
la lista permitida de la ruta; combina `context.backendId` con `hints: { noFailover: true }`
para exigir estrictamente ese backend (fallando antes del despacho si no está disponible). Para separar lecturas y
escrituras por método, exponlas como servicios distintos (por ejemplo, `orders` y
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

No existe un campo `timeoutMs` por comprobación. El enrutador descarta cualquier
backend cuyo `health` sea `'unhealthy'` antes de seleccionar
(en `ServiceRouter`, antes de la selección), por lo que los backends no saludables salen de la
rotación; el pool sigue sondeándolos y vuelven a entrar una vez alcanzado el
`healthyThreshold` de éxitos consecutivos.

## Conmutación por error {#failover}

`failover` es un **booleano** (`true` por defecto), no un objeto de opciones,
y `maxFailoverAttempts` (2 por defecto) limita los reintentos adicionales:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**La conmutación por error es opcional por llamada y clasificada según el error.** Cada invocación (incluidos
los proxies de `client.service<T>()`) realiza **un intento por defecto**. La conmutación por error
solo ocurre cuando:

1. `failover: true` y `maxFailoverAttempts > 0` en el cliente.
2. La llamada pasa `hints: { idempotent: true }` y **no** establece `hints.noFailover: true`.
3. El fallo es un `TitanError` reintentable (`error.isRetryable()`) con `retryDelayFloorMs(error) === 0` — los rechazos de autenticación HTTP `401`/`403` y las respuestas con un retraso `Retry-After` distinto de cero nunca hacen failover, y ni los códigos `401`/`403` ni la cancelación por parte del llamador (`hints.signal`) disparan los circuit breakers ni los contadores de fallos del backend.

Todo el enrutamiento, los listeners de failover y los intentos comparten un único plazo límite de extremo a extremo
acotado por cualquier plazo de invocación padre y por `min(client.timeout, hints.timeout)`
(pasa `hints.signal` para la cancelación por parte del llamador). Las peticiones POST HTTP directas a `/netron/invoke`
aplican `redirect: 'error'`.

### Drenado e inspección de fallos {#draining-and-failure-inspection}

Establece `draining: true` en un `BackendConfig` o llama a
`client.setBackendDraining(backendId, true)` para excluir un backend del nuevo
enrutamiento (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` y
`BackendClient.invoke` directo), manteniendo activas las sondas de estado y dejando que
finalicen las llamadas en curso (`BackendStatus.draining` y `BackendStatus.inFlight`).
`removeBackend(id)` drena primero el backend y limpia de forma síncrona el estado del
enrutador y del circuit breaker en `backendRemoved`.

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
este es el mecanismo real para retirar un backend defectuoso. Registra los
fallos por backend y realiza transiciones de cerrado → abierto → semiabierto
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
Un éxito en estado semiabierto cierra el circuito y borra el
historial. Así, el circuit breaker mide una *tasa* de fallos: tres fallos separados por un
minuto con una ventana de 60s nunca coinciden, y el circuito permanece
cerrado.

## Modelo de conexiones {#connection-model}

No existe un pool de conexiones dimensionado. `BackendPool` mantiene un
`BackendClient` por cada id de backend (`BackendPool`), y cada
`BackendClient` mantiene como máximo un transporte: un único
`HttpTransportClient` *o* una única `WebSocketConnection`
(`BackendClient`), según el campo `transport` del backend.
La configuración por backend `pool: { min, max, idleTimeoutMs }` no es una opción real.

## Observabilidad {#observability}

Registra la latencia por llamada y el backend elegido (la estructura exacta de la métrica
depende de tu capa de métricas — ejemplo ilustrativo):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Resulta útil para detectar tráfico desbalanceado, backends lentos o
eventos de failover que pasan desapercibidos.

## Cuándo no usar MultiBackend {#when-not-to-use-multibackend}

- **Un solo backend.** Conectar un único par
  (`netron.connect(url)` → `queryInterface`) es más sencillo.
- **Enrutamiento entre regiones.** Un cliente en una región que enruta entre
  regiones añade latencia de ida y vuelta que un balanceador de carga regional
  oculta mejor. Coloca la lógica multibackend en el balanceador de carga.
- **Sesiones con estado.** Las conexiones WebSocket transportan estado de sesión.
  Un cliente multibackend puede re-enrutar a mitad de sesión, lo que rompe el
  estado. Para sesiones con estado, fija la conexión a un backend.

## Antipatrones {#anti-patterns}

- **Enrutar todo un servicio de alta carga a un solo backend.** Una ruta que fija un
  servicio con mucho tráfico a un único id de backend renuncia a la distribución de carga. Asigna
  múltiples backends a los servicios ocupados con `round-robin` /
  `least-connections`.
- **Un `unhealthyThreshold` agresivo.** Marcar un backend como no saludable
  tras un solo fallo es frágil ante el ruido. Tres (el valor predeterminado) es una buena
  base; auméntalo en redes muy inestables.
- **Establecer `hints.idempotent: true` en escrituras con efectos secundarios.** La conmutación por error
  solo reintenta llamadas marcadas con `idempotent: true` y omite respuestas `401`/`403` y
  `Retry-After`; reserva `idempotent: true` estrictamente para lecturas o
  escrituras con clave de idempotencia, e inspecciona `getBackendCallFailure(error)` cuando
  `outcome === 'unknown'` antes de reintentar una mutación.
