---
sidebar_position: 6
id: "de/titan/netron/multi-backend"
slug: "/de/docs/titan/netron/multi-backend"
title: "Mehrere Backends"
description: "Ein Client, viele Server — Pools, Failover, Routing auf Methodenebene."
locale: "de"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# Mehrere Backends {#multi-backend}

Ein `MultiBackendClient` ist ein Netron-Client, der Anfragen an mehrere
Server verteilt. Er stellt dieselbe Schnittstelle wie ein Single-Backend-Client bereit; die
Backend-Auswahl erfolgt intern. Er wird aus
`@omnitron-dev/titan/netron/multi-backend` exportiert, und die Struktur seiner Optionen entspricht dem
`MultiBackendClientOptions`-Interface in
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

Verwenden Sie ihn, wenn Sie folgende Anforderungen haben:

- **Read-Replikas.** Round-Robin-Lesezugriffe über Replikas hinweg; Schreibzugriffe gehen
  an den Primary.
- **Geshardete Backends.** Routing anhand eines Request-Schlüssels (User-ID, Tenant-ID).
- **Failover-Ziele.** Gesunde Backends bedienen den Traffic; fehlerhafte
  fallen aus der Rotation und kehren zurück, sobald Prüfungen erfolgreich sind.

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
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `getMetrics()` und
`getBackendStatuses()`. Der Client emittiert die Events `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` und
`'failover'`.

Schlägt der Aufruf fehl und ist `failover` aktiviert (Standardwert),
versucht der Client den Aufruf auf einem anderen Backend erneut (bis zu `maxFailoverAttempts`, Standardwert 2).

## Strategien {#strategies}

Die Load-Balancing-Strategie ist ein `LoadBalancingStrategy` (`LoadBalancingStrategy` in `types.ts`),
das für eine Route (`router.routes[].strategy`) oder als
`router.defaultStrategy` (Standardwert `round-robin`) festgelegt wird. Der Router verzweigt
darauf in `ServiceRouter.selectBackend`:

| Strategie            | Verhalten                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Gleichmäßiges Durchwechseln durch die Backends (Standard) |
| `random`             | Zufällige Auswahl eines Backends                       |
| `least-connections`  | Weiterleitung an das Backend mit den wenigsten aktiven Verbindungen |
| `weighted`           | Gewichtete Zufallsauswahl über `BackendConfig.weight` (geführt auf `BackendStatus.weight`; nicht gesetzt entspricht standardmäßig `1`, explizit `<= 0` leitet Traffic mit Gewicht `0` ab und fällt nur dann auf gleichverteilte Zufallsauswahl zurück, wenn das Gesamtgewicht `<= 0` ist) |

Diese vier sind die einzigen Werte, die der Typ und der Dispatch zulassen. Es
gibt keine Strategien `sticky`, `least-busy` oder `primary` und keinen
`stickyKey`/`sessionAffinity`-Hook. Eine „Primary/Fallback“-Semantik wird
über die Listen `backends` gegenüber `fallback` einer Route abgebildet
(die `backends`/`fallback`-Verarbeitung der Route in `ServiceRouter`), nicht über einen Strategienamen.

## Routing-Regeln auf Service-Ebene {#service-level-routing-rules}

Das Routing gleicht den **Service-Namen** ab (mit `*`-Wildcards) — nicht die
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

Eine Route zielt auf Backend-**IDs** ab. `fallback`-IDs werden versucht, wenn die
primären `backends` nicht verfügbar sind. Setzen Sie `router.localityAware: true` zusammen mit
`router.clientRegion` und `BackendConfig.region` pro Backend, um lokale
Backends zu bevorzugen, bevor regionsübergreifend zurückgefallen wird; übergeben Sie pro Aufruf
`context.backendId`, um das Routing auf ein bestimmtes Backend zu erzwingen. Um Lese- und
Schreibzugriffe nach Methode aufzutrennen, stellen Sie diese als separate Services bereit (z. B. `orders` und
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

Es gibt kein `timeoutMs`-Feld pro Prüfung. Der Router filtert vor der Auswahl jedes
Backend heraus, dessen `health` den Wert `'unhealthy'` hat
(in `ServiceRouter`, vor der Auswahl), sodass fehlerhafte Backends aus der
Rotation fallen; der Pool fragt sie weiterhin ab, und sie kehren zurück, sobald
`healthyThreshold` aufeinanderfolgende Erfolge erreicht sind.

## Failover {#failover}

`failover` ist ein **Boolean** (Standardwert `true`), kein Options-Objekt,
und `maxFailoverAttempts` (Standardwert 2) begrenzt die Wiederholungsversuche:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Die Failover-Schleife (der catch-Block in der Failover-Schleife von `MultiBackendClient`) wiederholt bei **jedem**
geworfenen Fehler — es gibt keinen `retriableErrors`-Klassifizierungs-Hook, sodass der
catch-Block den Fehler vor dem erneuten Versuch nicht prüft. Ein Kandidat wird
jedoch übersprungen, wenn dessen Circuit Breaker offen ist
(`isCircuitClosed`). Ein einzelner Aufruf kann über
`hints.noFailover` (`hints.noFailover`) pro Request vollständig auf das Failover verzichten.

Zur Fehler-*Isolation* konfigurieren Sie den **Circuit Breaker** (`circuitBreaker` in `types.ts`)
— das ist der eigentliche Mechanismus, um ein fehlerhaftes Backend auszusortieren. Er erfasst
Fehler pro Backend und wechselt zwischen closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Nur Fehler innerhalb von `window` zählen für `threshold`; ältere
verfallen. Ein Erfolg im Zustand half-open schließt den Circuit und löscht den
Verlauf. Der Breaker misst also eine Fehler-*Rate* — drei Fehler im Abstand
von jeweils einer Minute bei einem 60s-Fenster fallen nie zusammen, und der Circuit bleibt
geschlossen.

## Verbindungsmodell {#connection-model}

Es gibt keinen größenbegrenzten Connection-Pool. Der `BackendPool` hält einen
`BackendClient` pro Backend-ID (`BackendPool`), und jeder
`BackendClient` hält höchstens einen Transport — einen einzelnen
`HttpTransportClient` *oder* eine einzelne `WebSocketConnection`
(`BackendClient`), ausgewählt durch das `transport`-Feld des Backends.
Ein `pool: { min, max, idleTimeoutMs }` pro Backend ist keine reale Option.

## Observability {#observability}

Erfassen Sie die Latenz pro Aufruf und das gewählte Backend (die genaue Metrikstruktur
hängt von Ihrer Metrik-Schicht ab — beispielhaft):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Hilfreich, um ungleichmäßig verteilten Traffic, langsame Backends oder
übersehene Failover-Ereignisse zu erkennen.

## Wann Sie MultiBackend nicht verwenden sollten {#when-not-to-use-multibackend}

- **Ein einzelnes Backend.** Verbinden Sie einen einzelnen Peer
  (`netron.connect(url)` → `queryInterface`) — das ist einfacher.
- **Regionsübergreifendes Routing.** Ein Client in einer Region, der über
  Regionen hinweg routet, fügt Round-Trip-Latenz hinzu, die ein regionaler Load Balancer
  besser abfängt. Verlagern Sie die Multi-Backend-Logik in den Load Balancer.
- **Zustandsbehaftete Sessions.** WebSocket-Verbindungen tragen Session-Zustand.
  Ein Multi-Backend-Client kann mitten in einer Session umrouten, was den
  Zustand unterbricht. Pinnen Sie für zustandsbehaftete Sessions auf ein Backend.

## Anti-Patterns {#anti-patterns}

- **Einen gesamten stark frequentierten Service auf ein einzelnes Backend routen.** Eine Route, die einen
  stark belasteten Service an eine einzelne Backend-ID bindet, verschenkt die Lastverteilung. Geben Sie
  stark genutzten Services mehrere Backends mit `round-robin` /
  `least-connections`.
- **Aggressives `unhealthyThreshold`.** Ein Backend bereits nach einem einzigen Fehler
  als fehlerhaft zu markieren, ist anfällig für kurzzeitige Störungen. Drei (der Standardwert) ist ein guter
  Ausgangswert; erhöhen Sie ihn bei sehr instabilen Netzwerken.
- **Sich auf Failover verlassen, um Anwendungsfehler zu kaschieren.** Failover wiederholt derzeit
  bei jedem Fehler, sodass ein deterministischer Anwendungsfehler auf
  jedem Backend erneut versucht wird und dennoch fehlschlägt. Bevorzugen Sie den Circuit
  Breaker für Infrastrukturfehler und nutzen Sie Failover nicht, um
  Fehler der 4xx-Klasse zu überdecken.
