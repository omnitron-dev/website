---
sidebar_position: 4
id: "de/frontend/netron/transports"
slug: "/de/docs/frontend/netron/transports"
title: "Transporte"
description: "Wählen Sie einen Netron-Transport, begrenzen Sie die Lebensdauer eines Aufrufs und überwachen Sie die Wiederherstellung von Verbindungen."
locale: "de"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# Transporte {#transports}

Wählen Sie den Transport, den der Dienst unter der von Ihnen aufgerufenen URL bereitstellt. Ein Gateway kann HTTP-RPC unter einem Pfad und WebSocket-Upgrades unter einem anderen bedienen.

| Client | Verwendungszweck | Transportauswahl |
| --- | --- | --- |
| `createClient` / `NetronClient` | Framework-unabhängiges RPC zu einem Backend | Standardmäßig `http` oder explizit `websocket` |
| `HttpClient` | HTTP-RPC mit Authentifizierung oder benutzerdefinierter Middleware | HTTP |
| `WebSocketClient` | Binäres RPC, serverinitiierte Tasks und Reconnect-Events | WebSocket |
| `createMultiBackendClient` | Mehrere Backends mit separaten Endpunkten und Richtlinien | `http` oder `websocket` pro Backend konfigurieren |
| `NetronReactClient` | React-Queries, Mutations und Event-Subscriptions | `http`, `websocket` oder React-spezifisches `auto` |

## HTTP {#http}

Geben Sie eine absolute Basis-URL an. Der Browser-Client hängt `/netron/invoke` an und sendet einen JSON-POST-Request. `connect()` initialisiert den Client bei HTTP lokal. Um zu prüfen, ob ein Dienst erreichbar ist, rufen Sie einen erlaubten Lesevorgang oder dessen Readiness-Probe auf.

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  timeout: 10_000,
  headers: { 'X-Client': 'web/1.0' },
  http: { retry: true, maxRetries: 3, redirect: 'error' },
});
await client.connect();
```

### Lebensdauer von Aufrufen und Replay {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` ist ein lokaler Steuerungszustand und niemals Teil der Wire-Payload. Ein Abbruch führt zu einer Rejection mit `signal.reason`. Die Aufruf-Deadline beginnt **vor der `PRE_REQUEST`-Middleware** (eine Middleware kann `ctx.request.timeout` verkürzen, die Uhr aber nicht neu starten oder verlängern) und umfasst `PRE_REQUEST`, WebSocket-Discovery, Transportversuche, Backoff, die Dekodierung des Response-Bodys sowie die `POST_RESPONSE`-Middleware. Eine Antwort, deren Header vor Ablauf der Deadline eintreffen, kann dennoch während des Einlesens des Bodys in ein Timeout laufen. Der Aufruf von `disconnect()` auf `HttpClient` oder das Schließen bzw. Trennen von `WebSocketClient` bricht alle aktiven und eingereihten Aufrufe ab, sodass sie niemals über eine Ersatzverbindung fortgesetzt werden. Abbruch und Ablauf der Deadline lösen weder einen Netzwerk-Retry noch einen Auth-Refresh aus. Das Abbrechen auf Aufruferseite macht einen bereits vom Server akzeptierten Vorgang nicht rückgängig.

Netzwerk-Retries erfordern **sowohl** `http.retry: true` auf Client-Seite als auch `idempotent: true` beim Aufruf. Die zweite Option ist eine Zusicherung des Aufrufers über die Operation, kein Idempotenzschlüssel und keine serverseitige Deduplizierungsgarantie. Setzen Sie sie nicht für einen Schreibvorgang ein, nur weil eine fehlgeschlagene Verbindung keine Antwort geliefert hat. Verwenden Sie eine domänenspezifische Operations-ID mit serverseitiger Replay-Semantik, wenn ein Schreibvorgang wiederholt werden können muss. Der direkte HTTP-Client leitet diese Eigenschaft nicht aus einem Methodennamen ab.

Für einen festen RPC-Endpunkt verwenden Sie `http.redirect` bei `createClient` oder übergeben `redirect: 'error'` direkt an `HttpClient`. Fetch lehnt dann eine Weiterleitung ab, bevor die Anfrage erneut an eine andere Adresse gesendet wird. Dies schützt Publication-Bodys und benutzerdefinierte Credential-Header. Bei mehreren Backends setzen Sie `http.redirect` für das Backend, das diese Richtlinie benötigt. Wenn Sie die Option weglassen, bleibt das Standard-Redirect-Verhalten von Fetch erhalten.

Service-Query-Hooks leiten das Abbruchsignal der Query weiter. Das Unmounten einer Komponente bricht eine Mutation nicht automatisch ab: Ihr serverseitiges Ergebnis wurde möglicherweise bereits festgeschrieben.

### HTTP-Wire-Format {#http-wire-format}

Der direkte Browser-Transport sendet JSON per POST an `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Eine erfolgreiche Antwort enthält dieselbe `id`, `success: true` und `data`. Ein fehlgeschlagener Aufruf enthält `success: false` und ein strukturiertes `error`. Titan oder ein vorgeschaltetes Gateway kann eine Anfrage auch bereits vor der RPC-Annahme mit einer unkorrelierten HTTP-`429`/`503`-Ablehnung abweisen (`{ success: false, error: { code, message, details? } }` ohne `id`/`data`/`result` oder Titans flaches `error: true` ohne `id`/`success`/`data`/`result`), wobei `Retry-After` als `HttpRefusalError.retryAfterMs` erhalten bleibt. Eine nicht übereinstimmende ID, ein gemischter/fehlerhafter Envelope oder ein HTTP-Fehler, der einen RPC-Erfolg trägt, wird mit `InvalidResponseError` abgelehnt. Anwendungs-Payloads benötigen weiterhin eigene Laufzeit-Schemas; ein TypeScript-Rückgabetyp kann über das Netzwerk empfangene Bytes nicht validieren.

## WebSocket {#websocket}

Verwenden Sie die URL eines binären Netron-WebSocket-Listeners. Warten Sie auf `connect()`, bevor Sie Aufrufe absetzen. Dabei wird der Netron-Handshake abgewartet. Verwenden Sie den direkten Client für Verbindungs-Events, Service-Discovery oder serverinitiierte Task-Handler.

```typescript
import { WebSocketClient } from '@omnitron-dev/netron-browser';

const socket = new WebSocketClient({
  url: 'wss://api.example.com/rpc',
  enableServiceDiscovery: true,
  reconnect: true,
  reconnectInterval: 1_000,
  maxReconnectAttempts: 12,
});

socket.on('reconnecting', ({ attempt, delay, announced }) => {
  console.info(announced ? 'Server restarting' : 'Connection lost', { attempt, delay });
});
await socket.connect();
try {
  const items = await socket.invoke('Catalog@1.0.0', 'list', []);
  console.info(items);
} finally {
  await socket.disconnect();
}
```

Die Service-Discovery löst die Wire-Definitions-ID eines Dienstes auf dem verbundenen Server auf. Sie ist Opt-in. Aktivieren Sie sie nur für einen vertrauenswürdigen Endpunkt. Alternativ können Sie eine bekannte `serviceDefinitions`-Zuordnung übergeben. Registrieren Sie einen benannten serverinitiierten Task mit `socket.onTask(name, handler)`, wenn der Service-Vertrag dies erfordert. `discoverServices()` fasst gleichzeitige Lookups mit der automatischen `invoke()`-Discovery zusammen, während `clearDiscoveredDefinitions()` und Reconnects ausstehende Lookups verwerfen (verspätete Antworten werden mit `ConnectionError` abgelehnt). Trifft ein Aufruf auf einen Fehler wegen einer veralteten Definition, löscht `WebSocketClient` die zwischengespeicherte `defId` und führt Discovery + Retry **nur dann automatisch im selben Aufruf** aus, wenn `options.idempotent === true` gilt; nicht-idempotente Aufrufe invalidieren die zwischengespeicherte Definition und werfen den Fehler erneut.

`isConnected()` wird erst dann `true` und `'connect'` wird erst dann ausgelöst, wenn der Netron-Handshake abgeschlossen ist. Socket-Listener sind strikt an die aktuelle Socket-Instanz gebunden, sodass Callbacks oder Task-Antworten eines ausgemusterten bzw. geschlossenen Sockets ignoriert werden.

Bei Peer-to-Peer-WebSocket-Verbindungen aktiviert `WebSocketPeer.connect()` standardmäßig `netronHandshake: true` (was die Begrüßung `{ type: 'id' }` / `{ type: 'client-id' }` als Text oder kleines binäres UTF-8 innerhalb von `connectTimeout` abdeckt; die einfache `WebSocketConnection` setzt `netronHandshake` standardmäßig auf `false`, schließt jeden Socket im Zustand `CLOSING` vor dem erneuten Verbinden und ordnet Keep-Alive-Pongs strikt anhand von `keepAlivePingId` zu). `WebSocketPeer` sendet `set`, `get`, `call`, `query_interface` und `invalidate_cache` in Titans positionellem Array-Wire-Format, delegiert `subscribe`/`unsubscribe`/eingehende `emit`-Tasks an gemeinsame `RemoteSubscriptions` und entfernt bei `invalidateDefinitionCache(pattern)` oder Verbindungsabbau sowohl Definitions-Caches als auch Discovery-Service-Einträge und -Aliase.

### Reconnect-Verhalten {#reconnect-behaviour}

Der automatische Reconnect ist standardmäßig aktiviert. Das Basis-Wiederholungsintervall beträgt 1.000 ms und das Standardlimit für Versuche ist `Infinity`. Reguläre Wiederholungsversuche verwenden exponentielles Backoff mit Jitter, bei der Standardbasis auf 30 Sekunden gedeckelt. Ein durch den Close-Code 1012 angekündigter Server-Neustart erhält eine initiale Verzögerung mit Jitter von 1–3 Sekunden. Das Event `reconnecting` stellt die tatsächliche Verzögerung bereit. Ist ein endliches Limit erschöpft, wechselt der Zustand auf `failed` und es wird `reconnect-failed` ausgelöst. Ein explizites `disconnect()` beendet die Reconnect-Schleife.

Ein geschlossener Socket lehnt seine ausstehenden Aufrufe ab. Prüfen Sie bei einem unterbrochenen Schreibvorgang das protokollierte Ergebnis, bevor Sie ihn erneut absenden. Bei Events registriert der React-Subscription-Manager abonnierte Namen nach dem Reconnect neu. Stellen Sie während des Ausfalls verpasste Events mithilfe des Cursors des Dienstes oder eines frischen Snapshots wieder her.

Direkte Client-Klassen lassen sich auch einzeln aus `@omnitron-dev/netron-browser/client/http` und `@omnitron-dev/netron-browser/client/websocket` importieren.

### Tab-übergreifende WebSocket-Leader-Election {#multi-tab-leader-election}

Um über mehrere geöffnete Tabs hinweg genau einen gemeinsamen WebSocket pro Browser-Profil zu halten, verwenden Sie `createLeaderElection` aus `@omnitron-dev/netron-browser` (gestützt durch `createWebLocksAdapter` und `createBroadcastChannelAdapter` oder injizierbare `ILeaderLock`- / `ILeaderChannel`-Adapter in Tests; wirft `LeaderElectionUnavailableError`, wenn weder Web Locks noch BroadcastChannel verfügbar sind, sofern Sie sich nicht für `fallback: 'single-tab'` entscheiden, das im Modus `mode: 'single-tab'` mit lokaler Microtask-Selbstzustellung läuft):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
    heartbeatIntervalMs: 5_000, // default 5000 ms; pass `heartbeatChannel` when supplying a custom `channel`
    fallback: 'single-tab',
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onLeaderStatusChange((status) => {
    console.debug('leader liveness:', status); // 'unknown' | 'alive' | 'stale' (after 3 missed intervals)
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Das Handle stellt `mode` (`'coordinated' | 'single-tab'`) und `leaderStatus` (`LeaderStatus`: `'unknown' | 'alive' | 'stale'`) bereit und nutzt einen separaten Heartbeat-Steuerungskanal, sodass Liveness niemals die Web-Lock-Eigentümerschaft an sich reißt. Bei `pagehide` oder einem `freeze` des Dokuments gibt ein Tab seinen Web Lock frei (wobei jedes eingereihte `ILeaderLock.acquire(..., signal)` abgebrochen wird), pausiert `broadcast`/Zustellung während er verborgen oder eingefroren ist, und tritt bei `pageshow`/`resume` wieder bei. Wenn der Leader-Tab geschlossen wird oder `dispose()` aufruft, gibt der Browser den Web Lock frei und befördert automatisch den nächsten wartenden Tab.

## Transportauswahl in React {#react-transport-selection}

Verwenden Sie `transport: 'http'` für eine reine HTTP-API, einschließlich einer React-Anwendung hinter einem HTTP-Gateway. Verwenden Sie `'websocket'` für einen reinen WebSocket-Dienst.

`NetronReactClient` nutzt standardmäßig `'auto'`. Ohne Browser-`window` wählt er HTTP. Im Browser öffnet er zuerst WebSocket, wartet auf den Handshake und initialisiert anschließend HTTP mit derselben konfigurierten URL. Aufrufe bevorzugen den verbundenen WebSocket und können auf den initialisierten HTTP-Client ausweichen, während der Socket nicht verfügbar ist. Schlägt die initiale WebSocket-Verbindung fehl, schlägt `connect()` vor der HTTP-Initialisierung fehl. Geben Sie für diesen Modus eine absolute HTTP(S)-Basis-URL an, die sowohl das WebSocket-Upgrade als auch den HTTP-RPC-Pfad bedient. Für getrennte Endpunkte konfigurieren Sie jedes Backend explizit.

## Verbindungsstatus und Metriken {#connection-state-and-metrics}

Die direkten Browser-Clients stellen `getState()` und `getMetrics()` bereit. Verbindungszustände sind `disconnected`, `connecting`, `connected`, `reconnecting` und `failed`. Eine React-Komponente innerhalb von `NetronProvider` kann `state`, `error` und `reconnect` über `useNetronConnection()` auslesen.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Diese Zähler gehören zu diesem Client. `avgLatency` ist optional und wird in Millisekunden gemessen. Verwenden Sie einen Query-Cache oder die [Fluent-HTTP-Schnittstelle](./browser.md#fluent-http-interface--caching-retry-circuit-breaking), wenn einzelne Lesevorgänge Caching oder Deduplizierung erfordern.

## Siehe auch {#see-also}

- [HTTP- und WebSocket-Clients](./browser.md)
- [Authentifizierung und Cookie-Transport](./auth.md)
- [React-Subscriptions](./react.md)
- [Multi-Backend-Routing](./multi-backend.md)
