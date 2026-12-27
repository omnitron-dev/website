---
sidebar_position: 6
id: "de/titan/netron/multi-backend"
slug: "/de/docs/titan/netron/multi-backend"
title: "Mehrere Backends"
description: "Ein Client, viele Server – Pools, Failover und Routing auf Methodenebene."
locale: "de"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# Mehrere Backends {#multi-backend}

Ein `MultiBackendClient` ist ein Netron-Client, der Anfragen auf mehrere
Server verteilt. Er stellt dasselbe Interface wie ein Client für ein
einzelnes Backend bereit; die Auswahl des Backends erfolgt intern. Er
wird aus `@omnitron-dev/titan/netron/multi-backend` exportiert, und die
Struktur seiner Optionen entspricht dem Interface
`MultiBackendClientOptions` in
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

Verwenden Sie ihn, wenn Sie Folgendes betreiben:

- **Read Replicas.** Lesezugriffe werden per Round-Robin auf die
  Replicas verteilt; Schreibzugriffe gehen an den Primary.
- **Sharded Backends.** Routing anhand eines Request-Keys
  (Benutzer-ID, Mandanten-ID).
- **Failover-Ziele.** Gesunde Backends verarbeiten den Traffic;
  fehlerhafte fallen heraus und kehren zurück, sobald die Probes
  wieder erfolgreich sind.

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

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Schlägt der Aufruf fehl und ist `failover` aktiviert (Standardeinstellung),
wiederholt der Client den Versuch auf einem anderen Backend (bis zu
`maxFailoverAttempts`, standardmäßig 2).

## Strategien {#strategies}

Die Load-Balancing-Strategie ist ein `LoadBalancingStrategy` (`LoadBalancingStrategy` in `types.ts`),
das für eine Route (`router.routes[].strategy`) oder als
`router.defaultStrategy` (Standard `round-robin`) festgelegt wird. Der
Router entscheidet darüber in `ServiceRouter.selectBackend`:

| Strategie            | Verhalten                                                                                                                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `round-robin`        | Backends gleichmäßig der Reihe nach durchlaufen (Standard)                                                                                                                                                   |
| `random`             | Ein Backend zufällig auswählen                                                                                                                                                                               |
| `least-connections`  | An das Backend mit den wenigsten aktiven Verbindungen senden                                                                                                                                                 |
| `weighted`           | Vorgesehen für eine Gewichtung über `BackendConfig.weight`, **fällt derzeit jedoch auf zufällige Auswahl zurück** – `selectWeighted` delegiert an `selectRandom` (`selectWeighted`), da `weight` im Status pro Backend, aus dem ausgewählt wird, nicht enthalten ist |

Diese vier Werte sind die einzigen, die der Typ und der Dispatch
zulassen. Es gibt keine `sticky`-, `least-busy`- oder
`primary`-Strategie und keinen `stickyKey`/`sessionAffinity`-Hook. Eine
„Primary/Fallback“-Semantik wird über die `backends`- und
`fallback`-Listen einer Route abgebildet (die
`backends`/`fallback`-Verarbeitung der Route in `ServiceRouter`), nicht
über einen Strategienamen.

## Routing-Regeln auf Service-Ebene {#service-level-routing-rules}

Das Routing gleicht auf den **Service-Namen** ab (mit `*`-Wildcards) –
nicht auf die Methode. Konfigurieren Sie dies unter `router.routes`:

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

Eine Route verweist auf Backend-**IDs**. `fallback`-IDs werden versucht,
wenn die primären `backends` nicht verfügbar sind. Um Lese- und
Schreibzugriffe nach Methode zu trennen, stellen Sie diese als separate
Services bereit (z. B. `orders` und `orders-read`) und routen Sie pro
Service.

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

Es gibt kein `timeoutMs`-Feld pro Prüfung. Der Router filtert vor der
Auswahl jedes Backend heraus, dessen `health` den Wert `'unhealthy'`
hat (in `ServiceRouter`, vor der Auswahl), sodass fehlerhafte Backends
aus der Rotation herausfallen; der Pool fragt sie weiterhin ab und sie
werden wieder aufgenommen, sobald `healthyThreshold` aufeinanderfolgende
Erfolge erreicht sind.

## Failover {#failover}

`failover` ist ein **Boolean** (Standard `true`), kein Optionsobjekt,
und `maxFailoverAttempts` (Standard 2) begrenzt die Wiederholungsversuche:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Die Failover-Schleife (der Catch-Block in der Failover-Schleife von `MultiBackendClient`)
wiederholt den Versuch bei **jedem** ausgelösten Fehler – es gibt keinen
`retriableErrors`-Klassifizierungs-Hook, sodass der Catch-Block den
Fehler vor dem erneuten Versuch nicht prüft. Ein Kandidat, dessen
Circuit Breaker geöffnet ist (`isCircuitClosed`), wird jedoch
übersprungen. Ein einzelner Aufruf kann das Failover über ein
Request-spezifisches `hints.noFailover` (`hints.noFailover`)
vollständig deaktivieren.

Zur *Fehlerisolation* konfigurieren Sie den **Circuit Breaker** (`circuitBreaker` in `types.ts`)
– dies ist der eigentliche Mechanismus, um ein fehlerhaftes Backend vom
Traffic zu trennen. Er erfasst Fehler pro Backend und wechselt zwischen
closed → open → half-open (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Nur Fehler innerhalb von `window` zählen für `threshold`; ältere
verfallen. Ein Erfolg im Zustand „half-open“ schließt den Circuit und
löscht die Historie. Der Circuit Breaker misst also eine *Fehlerrate* –
drei Fehler im Abstand von jeweils einer Minute bei einem
60-Sekunden-Fenster fallen nie zusammen, und der Circuit bleibt
geschlossen.

## Verbindungsmodell {#connection-model}

Es gibt keinen größenbegrenzten Connection-Pool. Der `BackendPool` hält
einen `BackendClient` pro Backend-ID (`BackendPool`), und jeder
`BackendClient` hält höchstens einen Transport – einen einzelnen
`HttpTransportClient` *oder* eine einzelne `WebSocketConnection`
(`BackendClient`), festgelegt durch das Feld `transport` des Backends.
Ein `pool: { min, max, idleTimeoutMs }` pro Backend ist keine reale
Option.

## Observability {#observability}

Erfassen Sie die Latenz pro Aufruf und das ausgewählte Backend (das
genaue Format der Metrik hängt von Ihrer Metrik-Schicht ab – rein
illustrativ):

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

Dies hilft dabei, ungleichmäßig verteilten Traffic, langsame Backends
oder übersehene Failover-Ereignisse zu erkennen.

## Wann Sie MultiBackend nicht verwenden sollten {#when-not-to-use-multibackend}

- **Ein einzelnes Backend.** Verbinden Sie einen einzelnen Peer
  (`netron.connect(url)` → `queryInterface`) – das ist einfacher.
- **Regionsübergreifendes Routing.** Wenn ein Client aus einer Region
  Anfragen über mehrere Regionen hinweg routet, entsteht zusätzliche
  Round-Trip-Latenz, die ein regionaler Load Balancer besser abfängt.
  Platzieren Sie die Multi-Backend-Logik am Load Balancer.
- **Zustandsbehaftete Sessions.** WebSocket-Verbindungen tragen
  Session-Zustand. Ein Multi-Backend-Client kann mitten in einer Session
  umrouten, wodurch der Zustand verloren geht. Binden Sie
  zustandsbehaftete Sessions fest an ein Backend.

## Anti-Patterns {#anti-patterns}

- **Einen stark ausgelasteten Service komplett auf ein einziges Backend routen.**
  Eine Route, die einen Service mit hohem Traffic auf eine einzelne
  Backend-ID festlegt, verzichtet auf Lastverteilung. Geben Sie stark
  frequentierten Services mehrere Backends mit `round-robin` /
  `least-connections`.
- **Zu aggressiver `unhealthyThreshold`.** Ein Backend bereits nach
  einem einzelnen Fehler als fehlerhaft zu markieren, ist anfällig für
  kurzzeitige Störungen. Drei (der Standardwert) sind ein guter
  Ausgangswert; erhöhen Sie diesen Wert bei sehr instabilen Netzwerken.
- **Sich auf Failover verlassen, um Anwendungsfehler zu kaschieren.**
  Failover wiederholt den Versuch derzeit bei jedem Fehler, sodass ein
  deterministischer Anwendungsfehler gegen jedes Backend erneut versucht
  wird und dennoch fehlschlägt. Nutzen Sie für Infrastrukturfehler
  bevorzugt den Circuit Breaker und verlassen Sie sich nicht auf
  Failover, um Fehler der 4xx-Klasse zu überdecken.
