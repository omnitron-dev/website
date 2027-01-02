---
sidebar_position: 4
id: "de/frontend/netron/transports"
slug: "/de/docs/frontend/netron/transports"
title: "Transporte"
description: "Wählen Sie einen Netron-Transport, begrenzen Sie die Lebensdauer eines Aufrufs und beobachten Sie die Verbindungswiederherstellung."
locale: "de"
canonicalId: "frontend/netron/transports"
canonicalSha256: "04c16a36e3fcd684"
---

# Transporte {#transports}

Wählen Sie den Transport, den der Dienst unter der von Ihnen aufgerufenen URL bereitstellt. Ein Gateway kann HTTP-RPC unter einem Pfad und WebSocket-Upgrades unter einem anderen bereitstellen.

| Client | Verwendung | Transportauswahl |
| --- | --- | --- |
| `createClient` / `NetronClient` | Framework-unabhängiges RPC zu einem Backend | Standardmäßig `http` oder explizit `websocket` |
| `HttpClient` | HTTP-RPC mit Authentifizierung oder benutzerdefinierter Middleware | HTTP |
| `WebSocketClient` | Binäres RPC, serverinitiierte Tasks und Reconnect-Ereignisse | WebSocket |
| `createMultiBackendClient` | Mehrere Backends mit separaten Endpunkten und Richtlinien | `http` oder `websocket` pro Backend konfigurieren |
| `NetronReactClient` | React-Queries, Mutations und Event-Subscriptions | `http`, `websocket` oder React-spezifisches `auto` |

## HTTP {#http}

Geben Sie eine absolute Basis-URL an. Der Browser-Client hängt `/netron/invoke` an und sendet einen JSON-POST. HTTP `connect()` initialisiert den Client lokal. Um zu prüfen, ob ein Dienst erreichbar ist, rufen Sie einen zulässigen Lesevorgang oder dessen Readiness-Probe auf.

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

`signal` ist ein lokaler Steuerungszustand und niemals Teil der Wire-Payload. Ein Abbruch lehnt mit `signal.reason` ab. Die Aufruf-Deadline beginnt **vor der `PRE_REQUEST`-Middleware** (Middleware darf `ctx.request.timeout` verkürzen, kann die Uhr jedoch nicht neu starten oder verlängern) und umfasst `PRE_REQUEST`, WebSocket-Discovery, Transportversuche, Backoff, die Dekodierung des Response-Body sowie die `POST_RESPONSE`-Middleware. Eine Antwort, deren Header vor Ablauf der Deadline eintreffen, kann beim Lesen ihres Body dennoch in ein Timeout laufen. Der Aufruf von `disconnect()` auf `HttpClient` oder das Schließen/Trennen von `WebSocketClient` bricht alle aktiven und in der Warteschlange befindlichen Aufrufe ab, sodass sie niemals über eine Ersatzverbindung fortgesetzt werden. Abbruch und Ablauf der Deadline lösen weder einen Netzwerk-Retry noch einen Auth-Refresh aus. Das Abbrechen auf Aufruferseite macht eine bereits vom Server akzeptierte Operation nicht rückgängig.

Netzwerk-Retries erfordern **sowohl** `http.retry: true` auf dem Client als auch `idempotent: true` beim Aufruf. Die zweite Option ist eine Zusicherung des Aufrufers über die Operation, kein Idempotenzschlüssel und keine serverseitige Deduplizierungsgarantie. Setzen Sie sie bei einem Schreibvorgang nicht einfach deshalb, weil eine fehlgeschlagene Verbindung keine Antwort geliefert hat. Verwenden Sie eine fachliche Operations-ID mit serverseitiger Replay-Semantik, wenn ein Schreibvorgang wiederholt werden muss. Der direkte HTTP-Client leitet diese Eigenschaft nicht aus einem Methodennamen ab.

Für einen festen RPC-Endpunkt verwenden Sie `http.redirect` auf `createClient` oder übergeben `redirect: 'error'` direkt an `HttpClient`. Fetch lehnt eine Weiterleitung dann ab, bevor die Anfrage an eine andere Adresse erneut gesendet wird. Dies schützt Publication-Bodies und benutzerdefinierte Credential-Header. Bei mehreren Backends setzen Sie `http.redirect` auf dem Backend, das diese Richtlinie benötigt. Das Weglassen der Option behält das Standard-Redirect-Verhalten von Fetch bei.

Service-Query-Hooks leiten das Query-Abbruchsignal weiter. Das Unmounten einer Komponente bricht eine Mutation nicht automatisch ab: Ihr serverseitiges Ergebnis kann bereits festgeschrieben sein.

### HTTP-Wire-Format {#http-wire-format}

Der direkte Browser-Transport sendet JSON per POST an `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Eine erfolgreiche Antwort enthält dieselbe `id`, `success: true` und `data`. Ein fehlgeschlagener Aufruf enthält `success: false` und ein strukturiertes `error`. Titan oder ein vorgeschaltetes Gateway können eine Anfrage auch bereits vor der RPC-Annahme mit einer unkorrelierten HTTP-`429`/`503`-Zurückweisung ablehnen (`{ success: false, error: { code, message, details? } }` ohne `id`/`data`/`result` oder Titans flaches `error: true` ohne `id`/`success`/`data`/`result`), wobei `Retry-After` als `HttpRefusalError.retryAfterMs` erhalten bleibt. Eine nicht übereinstimmende ID, ein gemischter oder fehlerhafter Envelope oder ein HTTP-Fehler, der einen RPC-Erfolg trägt, wird mit `InvalidResponseError` abgelehnt. Anwendungs-Payloads erfordern weiterhin eigene Laufzeit-Schemas; ein TypeScript-Rückgabetyp kann über das Netzwerk empfangene Bytes nicht validieren.

## WebSocket {#websocket}

Verwenden Sie die URL eines binären Netron-WebSocket-Listeners. Warten Sie mit `await` auf `connect()`, bevor Sie Aufrufe absetzen. Dabei wird auf den Netron-Handshake gewartet. Verwenden Sie den direkten Client für Verbindungsereignisse, Service Discovery oder serverinitiierte Task-Handler.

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

Service Discovery löst die Wire-Definitions-ID eines Dienstes auf dem verbundenen Server auf. Sie ist Opt-in. Aktivieren Sie sie nur für einen vertrauenswürdigen Endpunkt. Alternativ können Sie eine bekannte `serviceDefinitions`-Map übergeben. Registrieren Sie einen benannten serverinitiierten Task mit `socket.onTask(name, handler)`, wenn der Dienstvertrag dies erfordert. `discoverServices()` fasst gleichzeitige Lookups mit der automatischen `invoke()`-Discovery zusammen, während `clearDiscoveryCache()` und Reconnects ausstehende Lookups beenden (verspätete Antworten werden mit `ConnectionError` abgelehnt). Trifft ein Aufruf auf einen Fehler wegen einer veralteten Definition, löscht `WebSocketClient` die zwischengespeicherte `defId` und führt innerhalb desselben Aufrufs **nur dann** automatisch eine erneute Discovery samt Retry durch, **wenn `options.idempotent === true` gilt**; nicht-idempotente Aufrufe invalidieren die zwischengespeicherte Definition und werfen den Fehler erneut.

`isConnected()` wird erst `true` und `'connect'` wird erst ausgelöst, nachdem der Netron-Handshake abgeschlossen ist. Socket-Listener sind strikt an die aktuelle Socket-Instanz gebunden, sodass Callbacks oder Task-Antworten eines veralteten oder geschlossenen Sockets ignoriert werden.

Bei Peer-to-Peer-WebSocket-Verbindungen aktiviert `WebSocketPeer.connect()` standardmäßig `netronHandshake: true` (und deckt die Text- oder kleine binäre UTF-8-Begrüßung `{ type: 'id' }` / `{ type: 'client-id' }` innerhalb von `connectTimeout` ab; eine reine `WebSocketConnection` setzt `netronHandshake` standardmäßig auf `false`, schließt jeden `CLOSING`-Socket vor dem erneuten Verbinden und ordnet Keep-Alive-Pongs strikt über `keepAlivePingId` zu). `WebSocketPeer` sendet `set`, `get`, `call`, `query_interface` und `invalidate_cache` in Titans positionellem Array-Wire-Format, delegiert `subscribe`/`unsubscribe`/eingehende `emit`-Tasks an gemeinsame `RemoteSubscriptions` und entfernt bei `invalidateDefinitionCache(pattern)` oder beim Trennen sowohl Definitions-Caches als auch Discovery-Diensteinträge und -Aliase.

### Reconnect-Verhalten {#reconnect-behaviour}

Automatischer Reconnect ist standardmäßig aktiviert. Das Basis-Retry-Intervall beträgt 1.000 ms und das Standard-Versuchslimit ist `Infinity`. Reguläre Retries verwenden exponentielles Backoff mit Jitter, das bei der Standardbasis auf 30 Sekunden begrenzt ist. Ein durch Close-Code 1012 angekündigter Server-Neustart erhält eine initiale Jitter-Verzögerung von 1–3 Sekunden. Das Ereignis `reconnecting` gibt die tatsächliche Verzögerung bekannt. Das Ausschöpfen eines endlichen Limits setzt den Zustand auf `failed` und löst `reconnect-failed` aus. Ein explizites `disconnect()` beendet die Reconnect-Schleife.

Ein geschlossener Socket lehnt seine ausstehenden Aufrufe ab. Prüfen Sie bei einem unterbrochenen Schreibvorgang dessen protokolliertes Ergebnis, bevor Sie ihn erneut absenden. Bei Ereignissen registriert der React-Subscription-Manager abonnierte Namen nach einem Reconnect erneut. Stellen Sie während des Ausfalls verpasste Ereignisse mithilfe des Cursors des Dienstes oder eines neuen Snapshots wieder her.

Direkte Client-Klassen können auch einzeln aus `@omnitron-dev/netron-browser/client/http` und `@omnitron-dev/netron-browser/client/websocket` importiert werden.

### Multi-Tab-WebSocket-Leader-Election {#multi-tab-leader-election}

Um über mehrere geöffnete Tabs hinweg einen einzigen gemeinsamen WebSocket pro Browserprofil zu betreiben, verwenden Sie `createLeaderElection` aus `@omnitron-dev/netron-browser` (gestützt durch `createWebLocksAdapter` und `createBroadcastChannelAdapter` oder injizierbare `ILeaderLock`- / `ILeaderChannel`-Adapter in Tests; wirft `LeaderElectionUnavailableError`, wenn weder Web Locks noch BroadcastChannel verfügbar sind, es sei denn, Sie wählen ausdrücklich `fallback: 'single-tab'`, was im `mode: 'single-tab'` mit lokaler Mikrotask-Selbstzustellung läuft):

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

Das Handle stellt `mode` (`'coordinated' | 'single-tab'`) und `leaderStatus` (`LeaderStatus`: `'unknown' | 'alive' | 'stale'`) bereit und nutzt einen separaten Heartbeat-Steuerkanal, sodass die Liveness-Prüfung niemals die Web-Lock-Eigentümerschaft verdrängt. Bei `pagehide` oder Document-`freeze` gibt ein Tab seinen Web Lock frei (bricht jedes wartende `ILeaderLock.acquire(..., signal)` ab), pausiert `broadcast`/Zustellung während er verborgen oder eingefroren ist, und tritt bei `pageshow`/`resume` wieder bei. Wenn der Leader-Tab geschlossen wird oder `dispose()` aufruft, gibt der Browser den Web Lock frei und befördert automatisch den nächsten wartenden Tab.

## React-Transportauswahl {#react-transport-selection}

Verwenden Sie `transport: 'http'` für eine reine HTTP-API, einschließlich einer React-Anwendung hinter einem HTTP-Gateway. Verwenden Sie `'websocket'` für einen reinen WebSocket-Dienst.

`NetronReactClient` verwendet standardmäßig `'auto'`. Ohne ein Browser-`window` wählt er HTTP. Im Browser öffnet er zuerst den WebSocket, wartet auf den Handshake und initialisiert dann HTTP mit derselben konfigurierten URL. Aufrufe bevorzugen den verbundenen WebSocket und können den initialisierten HTTP-Client nutzen, solange der Socket getrennt ist. Schlägt die initiale WebSocket-Verbindung fehl, lehnt `connect()` bereits vor der HTTP-Initialisierung ab. Geben Sie für diesen Modus eine absolute HTTP(S)-Basis-URL an, die sowohl das WebSocket-Upgrade als auch den HTTP-RPC-Pfad bedient. Für getrennte Endpunkte konfigurieren Sie jedes Backend explizit.

## Verbindungszustand und Metriken {#connection-state-and-metrics}

Die direkten Browser-Clients stellen `getState()` und `getMetrics()` bereit. Verbindungszustände sind `disconnected`, `connecting`, `connected`, `reconnecting` und `failed`. Eine React-Komponente innerhalb von `NetronProvider` kann `state`, `error` und `reconnect` über `useNetronConnection()` auslesen.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Diese Zähler gehören zu diesem Client. `avgLatency` ist optional und wird in Millisekunden gemessen. Verwenden Sie einen Query-Cache oder das [fluente HTTP-Interface](./browser.md#fluent-http-interface--caching-retry-circuit-breaking), wenn einzelne Lesevorgänge Caching oder Deduplizierung erfordern.

## Siehe auch {#see-also}

- [HTTP- und WebSocket-Clients](./browser.md)
- [Authentifizierung und Cookie-Transport](./auth.md)
- [React-Subscriptions](./react.md)
- [Multi-Backend-Routing](./multi-backend.md)
