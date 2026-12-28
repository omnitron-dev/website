---
sidebar_position: 4
id: "de/frontend/netron/transports"
slug: "/de/docs/frontend/netron/transports"
title: "Transporte"
description: "Wählen Sie einen Netron-Transport, begrenzen Sie die Lebensdauer eines Aufrufs und überwachen Sie die Wiederherstellung der Verbindung."
locale: "de"
canonicalId: "frontend/netron/transports"
canonicalSha256: "c1d29e861c45552e"
---

# Transporte {#transports}

Wählen Sie den Transport, den der Service unter der von Ihnen aufgerufenen URL bereitstellt. Ein Gateway
kann HTTP-RPC unter einem Pfad und WebSocket-Upgrades unter einem anderen bedienen.

| Client | Einsatzbereich | Transportauswahl |
| --- | --- | --- |
| `createClient` / `NetronClient` | Framework-unabhängiges RPC zu einem Backend | Standardmäßig `http` oder explizit `websocket` |
| `HttpClient` | HTTP-RPC mit Authentifizierung oder benutzerdefinierter Middleware | HTTP |
| `WebSocketClient` | Binäres RPC, vom Server initiierte Tasks und Reconnect-Ereignisse | WebSocket |
| `createMultiBackendClient` | Mehrere Backends mit separaten Endpunkten und Richtlinien | `http` oder `websocket` pro Backend konfigurieren |
| `NetronReactClient` | React-Queries, Mutations und Event-Subscriptions | `http`, `websocket` oder React-spezifisches `auto` |

## HTTP {#http}

Geben Sie eine absolute Basis-URL an. Der Browser-Client hängt `/netron/invoke` an und
sendet einen JSON-POST-Request. HTTP `connect()` initialisiert den Client lokal. Um zu prüfen,
ob ein Service erreichbar ist, rufen Sie einen zulässigen Lesevorgang oder dessen Readiness-Probe auf.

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

### Lebensdauer und Wiederholung von Aufrufen {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` ist ein lokaler Steuerungszustand und niemals Teil der Wire-Payload. Ein Abbruch
weist mit `signal.reason` zurück. Die Frist (Deadline) umfasst Transportversuche, Backoff,
die Dekodierung des Response-Bodys und Response-Middleware. Eine Antwort, deren Header
vor Ablauf der Frist eintreffen, kann dennoch während des Lesens des Bodys in ein Timeout laufen.
Ein Abbruch oder das Ablaufen der Frist lösen weder einen Netzwerk-Retry noch einen Auth-Refresh aus.
Das Abbrechen auf Aufruferseite macht eine bereits vom Server akzeptierte Operation nicht rückgängig.

Netzwerk-Retries erfordern **sowohl** `http.retry: true` auf Client-Seite **als auch**
`idempotent: true` beim Aufruf. Die zweite Option ist eine Zusicherung des Aufrufers über die Operation,
kein Idempotenzschlüssel und keine serverseitige Deduplizierungsgarantie. Setzen Sie diese Option bei einem
Schreibvorgang nicht allein deshalb, weil eine fehlgeschlagene Verbindung keine Antwort geliefert hat. Verwenden Sie
eine fachliche Operations-ID mit serverseitiger Replay-Semantik, wenn ein Schreibvorgang wiederholt werden muss.
Der direkte HTTP-Client leitet diese Eigenschaft nicht aus einem Methodennamen ab.

Verwenden Sie für einen festen RPC-Endpunkt `http.redirect` in `createClient` oder übergeben Sie
`redirect: 'error'` direkt an `HttpClient`.
Fetch weist eine Weiterleitung dann zurück, bevor die Anfrage an eine andere Adresse erneut gesendet wird.
Dies schützt Publikations-Bodys und benutzerdefinierte Credential-Header. Bei mehreren
Backends setzen Sie `http.redirect` für das jeweilige Backend, das diese Richtlinie benötigt. Wird die Option
weggelassen, bleibt das standardmäßige Redirect-Verhalten von Fetch erhalten.

Service-Query-Hooks leiten das Abbruchsignal der Query weiter. Das Unmounten einer Komponente
bricht eine Mutation nicht automatisch ab: Ihr serverseitiges Ergebnis wurde möglicherweise bereits festgeschrieben.

### HTTP-Wire-Format {#http-wire-format}

Der direkte Browser-Transport sendet JSON per POST an `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Eine erfolgreiche Antwort enthält dieselbe `id`, `success: true` und `data`.
Ein fehlgeschlagener Aufruf enthält `success: false` und ein strukturiertes `error`. Titan kann
eine Anfrage auch bereits vor der RPC-Annahme mit einem HTTP-Transportfehler abweisen. Der
Client unterscheidet diese Abweisung von einem erfolgreichen RPC-Envelope. Eine nicht übereinstimmende
ID, ein fehlerhafter Envelope oder ein HTTP-Fehler, der einen RPC-Erfolg trägt, wird zurückgewiesen.
Anwendungs-Payloads benötigen weiterhin eigene Runtime-Schemas; ein TypeScript-Rückgabetyp
kann über das Netzwerk empfangene Bytes nicht validieren.

## WebSocket {#websocket}

Verwenden Sie die URL eines binären Netron-WebSocket-Listeners. Warten Sie auf `connect()`, bevor
Sie Aufrufe absetzen. Dabei wird auf den Netron-Handshake gewartet. Verwenden Sie den direkten Client für
Verbindungsereignisse, Service Discovery oder vom Server initiierte Task-Handler.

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

Service Discovery löst die Wire-Definitions-ID eines Service auf dem verbundenen
Server auf. Sie ist opt-in. Aktivieren Sie sie nur für einen vertrauenswürdigen Endpunkt. Alternativ
können Sie eine bekannte `serviceDefinitions`-Map übergeben. Registrieren Sie einen benannten, vom Server initiierten Task
mit `socket.onTask(name, handler)`, wenn der Service-Contract dies erfordert.

### Reconnect-Verhalten {#reconnect-behaviour}

Die automatische Wiederverbindung (Reconnect) ist standardmäßig aktiviert. Das Basis-Wiederholungsintervall beträgt 1.000 ms
und das Standardlimit für Versuche ist `Infinity`. Reguläre Wiederholungen verwenden ein exponentielles
Backoff mit Jitter, das bei der Standardbasis auf 30 Sekunden begrenzt ist. Ein über den Close-Code 1012
angekündigter Server-Neustart erhält eine anfängliche, mit Jitter versehene Verzögerung von 1–3 Sekunden.
Das Event `reconnecting` gibt die tatsächliche Verzögerung preis. Wird ein endliches Limit ausgeschöpft,
wechselt der Zustand auf `failed` und es wird `reconnect-failed` ausgelöst. Ein explizites `disconnect()`
beendet die Reconnect-Schleife.

Ein geschlossener Socket weist seine ausstehenden Aufrufe zurück. Prüfen Sie bei einem unterbrochenen Schreibvorgang
das aufgezeichnete Ergebnis, bevor Sie ihn erneut absenden. Bei Events registriert der React-Subscription-Manager
die abonnierten Namen nach dem Reconnect erneut. Stellen Sie während des Ausfalls verpasste Events
mithilfe des Cursors des Service oder eines neuen Snapshots wieder her.

Direkte Client-Klassen lassen sich auch einzeln aus
`@omnitron-dev/netron-browser/client/http` und
`@omnitron-dev/netron-browser/client/websocket` importieren.

### Multi-Tab-WebSocket-Leader-Election {#multi-tab-leader-election}

Um einen gemeinsamen WebSocket pro Browser-Profil über mehrere geöffnete Tabs hinweg beizubehalten, verwenden Sie
`createLeaderElection` aus `@omnitron-dev/netron-browser` (gestützt durch
`createWebLocksAdapter` und `createBroadcastChannelAdapter` oder injizierbare
`ILeaderLock`- / `ILeaderChannel`-Adapter in Tests; wirft
`LeaderElectionUnavailableError`, wenn weder Web Locks noch BroadcastChannel
verfügbar sind):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Wenn der Leader-Tab geschlossen wird oder `dispose()` aufruft, gibt der Browser den Web
Lock frei und befördert automatisch den nächsten wartenden Tab.

## Transportauswahl in React {#react-transport-selection}

Verwenden Sie `transport: 'http'` für eine reine HTTP-API, einschließlich einer React-Anwendung
hinter einem HTTP-Gateway. Verwenden Sie `'websocket'` für einen reinen WebSocket-Service.

`NetronReactClient` verwendet standardmäßig `'auto'`. Ohne ein Browser-`window` wählt er
HTTP. Im Browser öffnet er zuerst WebSocket, wartet auf den Handshake und initialisiert dann
HTTP mit derselben konfigurierten URL. Aufrufe bevorzugen den verbundenen
WebSocket und können auf den initialisierten HTTP-Client ausweichen, solange der Socket nicht verfügbar ist.
Schlägt die initiale WebSocket-Verbindung fehl, weist `connect()` vor der HTTP-Initialisierung
zurück. Geben Sie für diesen Modus eine absolute HTTP(S)-Basis-URL an, die
sowohl das WebSocket-Upgrade als auch den HTTP-RPC-Pfad bedient. Konfigurieren Sie bei separaten Endpunkten
jedes Backend explizit.

## Verbindungszustand und Metriken {#connection-state-and-metrics}

Die direkten Browser-Clients stellen `getState()` und `getMetrics()` bereit.
Verbindungszustände sind `disconnected`, `connecting`, `connected`,
`reconnecting` und `failed`. Eine React-Komponente innerhalb von `NetronProvider`
kann `state`, `error` und `reconnect` über `useNetronConnection()` auslesen.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Diese Zähler gehören zu diesem Client. `avgLatency` ist optional und wird
in Millisekunden gemessen. Verwenden Sie einen Query-Cache oder die [Fluent-HTTP-Schnittstelle](./browser.md#fluent-http-interface--caching-retry-circuit-breaking),
wenn einzelne Lesevorgänge Caching oder Deduplizierung erfordern.

## Siehe auch {#see-also}

- [HTTP- und WebSocket-Clients](./browser.md)
- [Authentifizierung und Cookie-Transport](./auth.md)
- [React-Subscriptions](./react.md)
- [Multi-Backend-Routing](./multi-backend.md)
