---
sidebar_position: 6
id: "de/titan/netron/multi-backend"
slug: "/de/docs/titan/netron/multi-backend"
title: "Mehrere Backends"
description: "Ein Client, viele Server – Pools, Failover, Routing auf Methodenebene."
locale: "de"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "180e046dab0a9da1"
---

# Mehrere Backends {#multi-backend}

Ein `MultiBackendClient` ist ein Netron-Client, der Anfragen auf mehrere
Server verteilt. Er bietet dieselbe Schnittstelle wie ein Single-Backend-Client;
die Backend-Auswahl erfolgt intern. Er wird aus
`@omnitron-dev/titan/netron/multi-backend` exportiert, und die Struktur seiner
Optionen ist als Interface `MultiBackendClientOptions` in
`packages/titan/src/netron/multi-backend/types.ts` definiert.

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

Verwenden Sie ihn in folgenden Szenarien:

- **Read Replicas.** Lesezugriffe im Round-Robin-Verfahren auf Replicas
  verteilen; Schreibzugriffe gehen an den Primary.
- **Sharded Backends.** Routing anhand eines Request-Keys (Benutzer-ID, Mandanten-ID).
- **Failover-Ziele.** Gesunde Backends verarbeiten den Traffic; ausgefallene
  fallen heraus und kehren zurück, sobald die Health-Probes erfolgreich sind.

## Das Minimalbeispiel {#the-minimal-example}

Jedes Backend benötigt eine eindeutige `id` und eine `url`:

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

Zu den Lifecycle- und Topologie-Methoden auf `MultiBackendClient` gehören `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`,
`getMetrics()` und `getBackendStatuses()` (jedes `BackendStatus` stellt `draining`
und `inFlight` bereit). Der Client emittiert die Events `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` und
`'failover'`.

Standardmäßig führt jeder Aufruf (einschließlich Aufrufen über `client.service<T>()`)
**einen einzigen Versuch** durch, selbst wenn `failover` auf `true` steht. Ein
Failover findet nur statt, wenn `failover: true` gesetzt ist **und** der einzelne
Aufruf explizit über `hints: { idempotent: true }` (ohne `hints.noFailover: true`)
dafür freigegeben wird – bis zu `maxFailoverAttempts` (Standard: 2).

## Strategien {#strategies}

Die Load-Balancing-Strategie ist vom Typ `LoadBalancingStrategy` (`LoadBalancingStrategy` in `types.ts`)
und wird auf einer Route (`router.routes[].strategy`) oder als
`router.defaultStrategy` (Standard: `round-robin`) festgelegt. Der Router verteilt
anhand dieser Strategie in `ServiceRouter.selectBackend`:

| Strategie            | Verhalten                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Backends gleichmäßig der Reihe nach durchlaufen (Standard) |
| `random`             | Ein Backend zufällig auswählen                         |
| `least-connections`  | An das Backend mit den wenigsten aktiven Verbindungen senden |
| `weighted`           | Gewichtete Zufallsauswahl anhand von `BackendConfig.weight` (übernommen in `BackendStatus.weight`; nicht gesetzt entspricht standardmäßig `1`, explizites `<= 0` leitet Traffic mit Gewicht `0` ab, wobei nur dann auf gleichverteilten Zufall zurückgefallen wird, wenn das Gesamtgewicht `<= 0` ist) |

Diese vier Werte sind die einzigen, die der Typ und der Dispatch zulassen. Es
gibt keine `sticky`-, `least-busy`- oder `primary`-Strategie und keinen
`stickyKey`-/`sessionAffinity`-Hook. Eine „Primary/Fallback“-Semantik wird
über die Listen `backends` vs. `fallback` einer Route abgebildet
(die `backends`/`fallback`-Verarbeitung der Route in `ServiceRouter`), nicht über einen Strategienamen.

## Routing-Regeln auf Service-Ebene {#service-level-routing-rules}

Das Routing gleicht den **Service-Namen** ab (mit `*`-Wildcards) – nicht die
Methode. Konfigurieren Sie es unter `router.routes`:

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

Eine Route adressiert Backend-**IDs**. `fallback`-IDs werden verwendet, wenn die
primären `backends` nicht verfügbar sind; sind sowohl die primäre Liste als auch
die Fallback-Liste einer expliziten Route erschöpft, wird `null` zurückgegeben,
anstatt auf `defaultBackends` zurückzufallen. Setzen Sie `router.localityAware: true`
zusammen mit `router.clientRegion` und `BackendConfig.region` je Backend, um lokale
Backends zu bevorzugen, bevor regionsübergreifend ausgewichen wird. Die alleinige
Übergabe von `context.backendId` drückt eine **Präferenz** innerhalb der
Routen-Allowlist aus; kombinieren Sie `context.backendId` mit `hints: { noFailover: true }`,
um dieses Backend strikt vorauszusetzen (sodass vor dem Dispatch ein Fehler ausgelöst
wird, falls es nicht verfügbar ist). Um Lese- und Schreibzugriffe nach Methode zu
trennen, stellen Sie diese als getrennte Services bereit (z. B. `orders` und
`orders-read`) und routen Sie pro Service.

## Health-Monitoring {#health-monitoring}

Health-Check-Optionen sind **flache** Top-Level-Felder (`MultiBackendClientOptions` in `types.ts`),
kein verschachteltes `health`-Objekt:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Es gibt kein separates `timeoutMs`-Feld pro Check. Der Router filtert vor der
Auswahl jedes Backend heraus, dessen `health` auf `'unhealthy'` steht
(in `ServiceRouter`, vor der Auswahl), sodass ungesunde Backends aus der Rotation
entfernt werden; der Pool prüft sie weiterhin per Polling, und sie werden wieder
aufgenommen, sobald die in `healthyThreshold` festgelegte Anzahl
aufeinanderfolgender Erfolge erreicht ist.

## Failover {#failover}

`failover` ist ein **Boolean** (Standard: `true`), kein Optionsobjekt,
und `maxFailoverAttempts` (Standard: 2) begrenzt die zusätzlichen Wiederholungsversuche:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Failover erfordert ein Opt-in pro Aufruf und ist fehlerklassifiziert.** Jeder
Aufruf (einschließlich Proxys aus `client.service<T>()`) unternimmt **standardmäßig
einen Versuch**. Ein Failover erfolgt nur, wenn:

1. auf dem Client `failover: true` und `maxFailoverAttempts > 0` gesetzt sind.
2. der Aufruf `hints: { idempotent: true }` übergibt und `hints.noFailover: true` **nicht** setzt.
3. der Fehler ein wiederholbarer `TitanError` (`error.isRetryable()`) mit `retryDelayFloorMs(error) === 0` ist – HTTP-`401`/`403`-Authentifizierungsablehnungen und Antworten mit einer `Retry-After`-Verzögerung ungleich null lösen niemals ein Failover aus, und weder `401`/`403` noch ein Abbruch durch den Aufrufer (`hints.signal`) lösen Circuit Breaker aus oder erhöhen Backend-Fehlerzähler.

Alle Routing-Schritte, Failover-Listener und Versuche teilen sich eine gemeinsame
End-to-End-Deadline, die durch eine übergeordnete Aufruf-Deadline sowie
`min(client.timeout, hints.timeout)` begrenzt wird (übergeben Sie `hints.signal`
für einen Abbruch durch den Aufrufer). Direkte HTTP-POST-Anfragen an `/netron/invoke`
erzwingen `redirect: 'error'`.

### Draining und Fehleranalyse {#draining-and-failure-inspection}

Setzen Sie `draining: true` in einer `BackendConfig` oder rufen Sie
`client.setBackendDraining(backendId, true)` auf, um ein Backend vom neuen
Routing auszuschließen (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` und
direktes `BackendClient.invoke`), während Health-Probes aktiv bleiben und laufende
Aufrufe noch abgeschlossen werden können (`BackendStatus.draining` und `BackendStatus.inFlight`).
`removeBackend(id)` versetzt das Backend zuerst in den Draining-Zustand und bereinigt
beim Event `backendRemoved` synchron den Zustand von Router und Circuit Breaker.

Um lokale Dispatch-Informationen zu einem fehlgeschlagenen Aufruf zu untersuchen,
übergeben Sie den Fehler an `getBackendCallFailure(error)` aus
`@omnitron-dev/titan/netron/multi-backend`:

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

Für die Fehler-*Isolation* konfigurieren Sie den **Circuit Breaker** (`circuitBreaker` in `types.ts`)
– das ist der eigentliche Mechanismus, um ein fehlerhaftes Backend aus dem Verkehr
zu ziehen. Er verfolgt Fehler je Backend und wechselt zwischen closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Nur Fehler innerhalb von `window` zählen für `threshold`; ältere verfallen. Ein
Erfolg im Zustand half-open schließt den Circuit und löscht die Historie. Der
Breaker misst also eine Fehler-*Rate* – drei Fehler im Abstand von jeweils einer
Minute bei einem 60-Sekunden-Fenster fallen niemals zusammen, und der Circuit
bleibt geschlossen.

## Verbindungsmodell {#connection-model}

Es gibt keinen größenbegrenzten Connection-Pool. Der `BackendPool` hält einen
`BackendClient` pro Backend-ID (`BackendPool`), und jeder
`BackendClient` hält höchstens einen Transport – einen einzelnen
`HttpTransportClient` *oder* eine einzelne `WebSocketConnection`
(`BackendClient`), ausgewählt über das Feld `transport` des Backends.
Eine Option `pool: { min, max, idleTimeoutMs }` pro Backend existiert nicht.

## Observability {#observability}

Erfassen Sie die Latenz pro Aufruf und das gewählte Backend (das genaue Metrikformat
hängt von Ihrem Metrics-Layer ab – rein illustrativ):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Hilfreich, um unausgeglichenen Traffic, langsame Backends oder
übersehene Failover-Ereignisse aufzudecken.

## Wann Sie MultiBackend nicht verwenden sollten {#when-not-to-use-multibackend}

- **Nur ein Backend.** Verbinden Sie sich mit einem einzelnen Peer
  (`netron.connect(url)` → `queryInterface`) – das ist einfacher.
- **Regionsübergreifendes Routing.** Ein Client in einer Region, der über
  Regionsgrenzen hinweg routet, verursacht zusätzliche Round-Trip-Latenz,
  die ein regionaler Load Balancer besser abfängt. Legen Sie die
  Multi-Backend-Logik in den Load Balancer.
- **Zustandsbehaftete Sessions.** WebSocket-Verbindungen tragen Session-Zustand.
  Ein Multi-Backend-Client kann mitten in der Session neu routen, was den
  Zustand zerstört. Pinnen Sie zustandsbehaftete Sessions auf ein einzelnes Backend.

## Anti-Patterns {#anti-patterns}

- **Einen gesamten stark frequentierten Service auf ein einzelnes Backend routen.**
  Eine Route, die einen stark belasteten Service an eine einzelne Backend-ID bindet,
  verschenkt Lastverteilung. Geben Sie stark beanspruchten Services mehrere Backends
  mit `round-robin` / `least-connections`.
- **Zu aggressiver `unhealthyThreshold`.** Ein Backend schon nach einem einzigen
  Fehler als ungesund zu markieren, ist anfällig für Störungen. Drei (der Standardwert)
  ist ein guter Ausgangspunkt; erhöhen Sie ihn bei sehr instabilen Netzwerken.
- **`hints.idempotent: true` bei Schreibvorgängen mit Seiteneffekten setzen.** Failover
  wiederholt nur Aufrufe, die mit `idempotent: true` markiert sind, und überspringt
  `401`/`403`- sowie `Retry-After`-Antworten; reservieren Sie `idempotent: true` strikt
  für Lesezugriffe oder Schreibvorgänge mit Idempotenzschlüssel und prüfen Sie bei
  `outcome === 'unknown'` über `getBackendCallFailure(error)`, bevor Sie eine
  Mutation erneut ausführen.
