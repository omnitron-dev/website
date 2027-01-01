---
sidebar_position: 6
id: "de/titan/netron/multi-backend"
slug: "/de/docs/titan/netron/multi-backend"
title: "Mehrere Backends"
description: "Ein Client, viele Server – Pools, Failover, Routing auf Methodenebene."
locale: "de"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "41bf6f735bdfec3f"
---

# Mehrere Backends {#multi-backend}

Ein `MultiBackendClient` ist ein Netron-Client, der Anfragen auf mehrere Server verteilt. Er stellt dieselbe Schnittstelle wie ein Client für ein einzelnes Backend bereit; die Backend-Auswahl erfolgt intern. Er wird aus `@omnitron-dev/titan/netron/multi-backend` exportiert, und die Struktur seiner Optionen entspricht dem Interface `MultiBackendClientOptions` in `packages/titan/src/netron/multi-backend/types.ts`.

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

Verwenden Sie ihn, wenn Sie Folgendes benötigen:

- **Lesereplikate (Read Replicas).** Lesezugriffe per Round-Robin über Replikate verteilen; Schreibzugriffe gehen an das Primary-Backend.
- **Sharded Backends.** Routing anhand eines Anfrage-Schlüssels (Benutzer-ID, Tenant-ID).
- **Failover-Ziele.** Gesunde Backends verarbeiten den Datenverkehr; fehlerhafte Backends fallen heraus und kehren zurück, sobald die Health-Probes erfolgreich sind.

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

Zu den Lebenszyklus- und Topologiemethoden von `MultiBackendClient` gehören `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`, `getMetrics()` und `getBackendStatuses()` (jeder `BackendStatus` stellt `draining` und `inFlight` bereit). Der Client löst die Events `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` und `'failover'` aus.

Standardmäßig unternimmt jeder Aufruf (einschließlich Aufrufen über `client.service<T>()`) **einen Versuch**, selbst wenn `failover` auf `true` gesetzt ist. Ein Failover wird nur ausgeführt, wenn `failover: true` gilt **und** der einzelne Aufruf sich explizit mit `hints: { idempotent: true }` dafür entscheidet (ohne `hints.noFailover: true`), bis zu maximal `maxFailoverAttempts` Versuchen (Standardwert: 2).

## Strategien {#strategies}

Die Load-Balancing-Strategie ist vom Typ `LoadBalancingStrategy` (`LoadBalancingStrategy` in `types.ts`) und wird für eine Route (`router.routes[].strategy`) oder als `router.defaultStrategy` (Standardwert: `round-robin`) festgelegt. Der Router wertet sie in `ServiceRouter.selectBackend` aus:

| Strategie            | Verhalten                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Backends gleichmäßig der Reihe nach durchlaufen (Standard) |
| `random`             | Ein Backend zufällig auswählen                         |
| `least-connections`  | An das Backend mit den wenigsten aktiven Verbindungen senden |
| `weighted`           | Gewichtete Zufallsauswahl mithilfe von `BackendConfig.weight` (gespeichert auf `BackendStatus.weight`; nicht gesetzt entspricht standardmäßig `1`, ein expliziter Wert `<= 0` leitet Traffic mit Gewicht `0` ab (Draining), wobei nur dann auf eine gleichmäßige Zufallsauswahl zurückgefallen wird, wenn das Gesamtgewicht `<= 0` ist) |

Diese vier sind die einzigen Werte, die der Typ und die Verteilung zulassen. Es gibt keine Strategien namens `sticky`, `least-busy` oder `primary` und keinen `stickyKey`-/`sessionAffinity`-Hook. Eine „Primary/Fallback“-Semantik wird über die Listen `backends` bzw. `fallback` einer Route ausgedrückt (die Behandlung von `backends`/`fallback` der Route in `ServiceRouter`), nicht über einen Strategienamen.

## Routing-Regeln auf Service-Ebene {#service-level-routing-rules}

Das Routing gleicht anhand des **Service-Namens** ab (mit `*`-Platzhaltern) – nicht anhand der Methode. Konfigurieren Sie dies unter `router.routes`:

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

Eine Route adressiert Backend-**IDs**. `fallback`-IDs werden ausprobiert, wenn die primären `backends` nicht verfügbar sind; sind die primäre Liste und die Fallback-Liste einer expliziten Route erschöpft, wird `null` zurückgegeben, statt auf `defaultBackends` zurückzufallen. Setzen Sie `router.localityAware: true` zusammen mit `router.clientRegion` und `BackendConfig.region` pro Backend, um lokale Backends zu bevorzugen, bevor regionsübergreifend ausgewichen wird. Die alleinige Übergabe von `context.backendId` drückt eine **Präferenz** innerhalb der Route-Allowlist aus; kombinieren Sie `context.backendId` mit `hints: { noFailover: true }`, um dieses Backend strikt vorauszusetzen (sodass der Aufruf vor dem Versand fehlschlägt, wenn es nicht verfügbar ist). Um Lese- und Schreibzugriffe nach Methode aufzuteilen, stellen Sie diese als separate Services bereit (z. B. `orders` und `orders-read`) und definieren Sie das Routing pro Service.

## Health-Monitoring {#health-monitoring}

Optionen für Health-Checks sind **flache** Felder auf oberster Ebene (`MultiBackendClientOptions` in `types.ts`), kein verschachteltes `health`-Objekt:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Es gibt kein `timeoutMs`-Feld pro Prüfung. Der Router filtert vor der Auswahl jedes Backend heraus, dessen `health` den Wert `'unhealthy'` hat (in `ServiceRouter`, vor der Auswahl), sodass fehlerhafte Backends aus der Rotation fallen; der Pool fragt sie weiterhin regelmäßig ab und nimmt sie wieder auf, sobald die unter `healthyThreshold` festgelegte Anzahl aufeinanderfolgender Erfolge erreicht ist.

## Failover {#failover}

`failover` ist ein **Boolean** (Standardwert: `true`), kein Optionsobjekt, und `maxFailoverAttempts` (Standardwert: 2) begrenzt die zusätzlichen Wiederholungsversuche:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Failover ist pro Aufruf per Opt-in aktiviert und nach Fehlern klassifiziert.** Jeder Aufruf (einschließlich Proxys aus `client.service<T>()`) unternimmt **standardmäßig einen Versuch**. Ein Failover erfolgt nur, wenn:

1. `failover: true` und `maxFailoverAttempts > 0` auf dem Client konfiguriert sind.
2. Der Aufruf `hints: { idempotent: true }` übergibt und `hints.noFailover: true` **nicht** gesetzt hat.
3. Der Fehler ein wiederholbarer `TitanError` (`error.isRetryable()`) mit `retryDelayFloorMs(error) === 0` ist – Authentifizierungsablehnungen per HTTP `401`/`403` und Antworten mit einem `Retry-After`-Wert ungleich null lösen niemals ein Failover aus, und `401`/`403` oder ein Abbruch durch den Aufrufer (`hints.signal`) lösen keine Circuit Breaker aus und erhöhen auch keine Backend-Fehlerzähler.

Alle Routing-Vorgänge, Failover-Listener und Versuche teilen sich eine gemeinsame End-to-End-Deadline, die durch eine etwaige übergeordnete Aufruf-Deadline sowie `min(client.timeout, hints.timeout)` begrenzt wird (übergeben Sie `hints.signal` für einen Abbruch durch den Aufrufer). Direkte HTTP-POST-Anfragen an `/netron/invoke` erzwingen `redirect: 'error'`.

### Draining und Fehleranalyse {#draining-and-failure-inspection}

Setzen Sie `draining: true` in einer `BackendConfig` oder rufen Sie `client.setBackendDraining(backendId, true)` auf, um ein Backend vom neuen Routing auszuschließen (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` und direktes `BackendClient.invoke`), während Health-Probes aktiv bleiben und laufende Aufrufe noch abgeschlossen werden können (`BackendStatus.draining` und `BackendStatus.inFlight`). `removeBackend(id)` versetzt das Backend zuerst in den Draining-Zustand und bereinigt den Router- und Circuit-Breaker-Zustand synchron beim Event `backendRemoved`.

Um lokale Dispatch-Nachweise bei einem fehlgeschlagenen Aufruf zu untersuchen, übergeben Sie den Fehler an `getBackendCallFailure(error)` aus `@omnitron-dev/titan/netron/multi-backend`:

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

Konfigurieren Sie zur *Fehlerisolierung* den **Circuit Breaker** (`circuitBreaker` in `types.ts`) – das ist der eigentliche Mechanismus zum Abtrennen eines fehlerhaften Backends. Er erfasst Fehler pro Backend und wechselt zwischen den Zuständen closed → open → half-open (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Nur Fehler innerhalb von `window` zählen für `threshold`; ältere Fehler verfallen. Ein Erfolg im Zustand half-open schließt den Circuit und löscht den Verlauf. Der Circuit Breaker misst also eine Fehler*rate* – drei Fehler im Abstand von je einer Minute bei einem 60-Sekunden-Fenster fallen nie zusammen, und der Circuit bleibt geschlossen.

## Verbindungsmodell {#connection-model}

Es gibt keinen Connection-Pool mit konfigurierbarer Größe. Der `BackendPool` hält genau einen `BackendClient` pro Backend-ID (`BackendPool`), und jeder `BackendClient` hält höchstens einen Transport – einen einzelnen `HttpTransportClient` *oder* eine einzelne `WebSocketConnection` (`BackendClient`), ausgewählt über das Feld `transport` des Backends. Eine Option `pool: { min, max, idleTimeoutMs }` pro Backend existiert nicht.

## Observability {#observability}

Erfassen Sie die Latenz pro Aufruf sowie das gewählte Backend (die genaue Struktur der Metrik hängt von Ihrer Metrik-Schicht ab – hier nur beispielhaft):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Nützlich, um unausgeglichenen Datenverkehr, langsame Backends oder übersehene Failover-Ereignisse zu erkennen.

## Wann Sie MultiBackend nicht verwenden sollten {#when-not-to-use-multibackend}

- **Ein einzelnes Backend.** Verbinden Sie einen einzelnen Peer (`netron.connect(url)` → `queryInterface`) – das ist einfacher.
- **Regionsübergreifendes Routing.** Ein Client in einer Region, der Anfragen über Regionsgrenzen hinweg routet, verursacht zusätzliche Round-Trip-Latenz, die ein regionaler Load Balancer besser abfängt. Verlagern Sie die Multi-Backend-Logik in den Load Balancer.
- **Zustandsbehaftete Sitzungen (Stateful Sessions).** WebSocket-Verbindungen tragen Sitzungszustand. Ein Multi-Backend-Client kann mitten in der Sitzung umleiten, wodurch der Zustand verloren geht. Binden Sie zustandsbehaftete Sitzungen fest an ein Backend.

## Anti-Patterns {#anti-patterns}

- **Einen stark frequentierten Service vollständig an ein Backend binden.** Eine Route, die einen stark belasteten Service auf eine einzige Backend-ID festlegt, verzichtet auf Lastverteilung. Geben Sie stark beanspruchten Services mehrere Backends mit `round-robin` / `least-connections`.
- **Aggressives `unhealthyThreshold`.** Ein Backend bereits nach einem einzigen Fehler als fehlerhaft zu markieren, ist anfällig für kurzzeitige Störungen. Drei (der Standardwert) ist ein guter Ausgangswert; erhöhen Sie ihn bei sehr instabilen Netzwerken.
- **`hints.idempotent: true` bei Schreibvorgängen mit Seiteneffekten setzen.** Failover wiederholt nur Aufrufe, die mit `idempotent: true` markiert sind, und überspringt `401`/`403`- sowie `Retry-After`-Antworten; reservieren Sie `idempotent: true` strikt für Lesezugriffe oder durch Idempotency-Keys abgesicherte Schreibzugriffe und prüfen Sie `getBackendCallFailure(error)`, wenn `outcome === 'unknown'` gilt, bevor Sie eine Mutation wiederholen.
