---
sidebar_position: 4
id: "de/frontend/netron/transports"
slug: "/de/docs/frontend/netron/transports"
title: "Transporte"
description: "Wählen Sie einen Netron-Transport, begrenzen Sie die Lebensdauer eines Aufrufs und überwachen Sie die Wiederherstellung der Verbindung."
locale: "de"
canonicalId: "frontend/netron/transports"
canonicalSha256: "9c09021dbb39c9a8"
---

# Transporte {#transports}

Wählen Sie den Transport, den der Service unter der aufgerufenen URL bereitstellt. Ein Gateway kann HTTP-RPC unter einem Pfad und WebSocket-Upgrades unter einem anderen Pfad bedienen.

| Client | Verwendungszweck | Transportauswahl |
| --- | --- | --- |
| `createClient` / `NetronClient` | Framework-unabhängiges RPC zu einem Backend | Standardmäßig `http` oder explizit `websocket` |
| `HttpClient` | HTTP-RPC mit Authentifizierung oder eigener Middleware | HTTP |
| `WebSocketClient` | Binäres RPC, serverinitiierte Tasks und Reconnect-Events | WebSocket |
| `createMultiBackendClient` | Mehrere Backends mit getrennten Endpunkten und Richtlinien | `http` oder `websocket` pro Backend konfigurieren |
| `NetronReactClient` | React-Queries, Mutations und Event-Subscriptions | `http`, `websocket` oder das React-spezifische `auto` |

## HTTP {#http}

Geben Sie eine absolute Basis-URL an. Der Browser-Client hängt `/netron/invoke` an und sendet einen JSON-POST. `connect()` initialisiert den Client bei HTTP lokal. Um zu prüfen, ob ein Service erreichbar ist, rufen Sie einen zulässigen Lesevorgang oder dessen Readiness-Probe auf.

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

### Aufruflebensdauer und Replay {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` ist ein lokaler Steuerungszustand und niemals Teil der Wire-Payload. Ein Abbruch weist das Promise mit `signal.reason` zurück. Die Deadline umfasst Transportversuche, Backoff, die Dekodierung des Response-Bodys und die Response-Middleware. Eine Antwort, deren Header vor Ablauf der Deadline eintreffen, kann beim Lesen des Bodys dennoch in ein Timeout laufen. Ein Abbruch oder das Ablaufen der Deadline löst weder einen erneuten Netzwerkversuch noch eine Aktualisierung der Authentifizierung aus. Das Abbrechen auf Aufruferseite macht eine bereits vom Server angenommene Operation nicht rückgängig.

Netzwerk-Retries erfordern **sowohl** `http.retry: true` am Client **als auch** `idempotent: true` beim Aufruf. Die zweite Option ist eine Zusicherung des Aufrufers über die Operation, kein Idempotenzschlüssel und keine serverseitige Deduplizierungsgarantie. Setzen Sie sie nicht für einen Schreibvorgang ein, nur weil eine fehlgeschlagene Verbindung keine Antwort geliefert hat. Verwenden Sie eine fachliche Operations-ID mit serverseitiger Replay-Semantik, wenn ein Schreibvorgang wiederholt werden muss. Der direkte HTTP-Client leitet diese Eigenschaft nicht aus dem Methodennamen ab.

Verwenden Sie für einen festen RPC-Endpunkt `http.redirect` bei `createClient` oder übergeben Sie `redirect: 'error'` direkt an `HttpClient`. Fetch lehnt dann eine Weiterleitung ab, bevor die Anfrage an eine andere Adresse erneut gesendet wird. Dies schützt Publication-Bodys und benutzerdefinierte Credential-Header. Bei mehreren Backends setzen Sie `http.redirect` für das Backend, das diese Richtlinie benötigt. Wenn Sie die Option weglassen, bleibt das Standard-Redirect-Verhalten von Fetch erhalten.

Service-Query-Hooks leiten das Abbruchsignal der Query weiter. Das Unmounten einer Komponente bricht eine Mutation nicht automatisch ab: Ihr serverseitiges Ergebnis könnte bereits festgeschrieben sein.

### HTTP-Wire-Format {#http-wire-format}

Der direkte Browser-Transport sendet JSON per POST an `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Eine erfolgreiche Antwort enthält dieselbe `id`, `success: true` und `data`. Ein fehlgeschlagener Aufruf enthält `success: false` und ein strukturiertes `error`-Objekt. Titan kann eine Anfrage auch bereits vor der RPC-Zulassung mit einem HTTP-Transportfehler ablehnen. Der Client unterscheidet diese Ablehnung von einem erfolgreichen RPC-Envelope. Eine nicht übereinstimmende ID, ein fehlerhafter Envelope oder ein HTTP-Fehler, der einen RPC-Erfolg trägt, wird zurückgewiesen. Anwendungs-Payloads benötigen weiterhin eigene Runtime-Schemas; ein TypeScript-Rückgabetyp kann über das Netzwerk empfangene Bytes nicht validieren.

## WebSocket {#websocket}

Verwenden Sie die URL eines binären Netron-WebSocket-Listeners. Warten Sie mit `await connect()`, bevor Sie Aufrufe absetzen. Dieser Aufruf wartet auf den Netron-Handshake. Nutzen Sie den direkten Client für Verbindungs-Events, Service Discovery oder Handler für serverinitiierte Tasks.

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

Service Discovery löst die Wire-Definitions-ID eines Service auf dem verbundenen Server auf. Sie ist Opt-in. Aktivieren Sie sie nur für vertrauenswürdige Endpunkte. Alternativ können Sie eine bekannte `serviceDefinitions`-Map angeben. Registrieren Sie einen benannten serverinitiierten Task mit `socket.onTask(name, handler)`, wenn der Service-Contract dies erfordert.

### Reconnect-Verhalten {#reconnect-behaviour}

Der automatische Reconnect ist standardmäßig aktiviert. Das Basis-Retry-Intervall beträgt 1.000 ms und das Standard-Versuchslimit ist `Infinity`. Reguläre Retries verwenden exponentiellen Backoff mit Jitter, bei der Standardbasis begrenzt auf 30 Sekunden. Ein durch den Close-Code 1012 angekündigter Server-Neustart erhält eine anfängliche Verzögerung mit Jitter von 1–3 Sekunden. Das Event `reconnecting` gibt die tatsächliche Verzögerung aus. Wird ein endliches Limit ausgeschöpft, wechselt der Zustand auf `failed` und es wird `reconnect-failed` ausgelöst. Ein explizites `disconnect()` beendet die Reconnect-Schleife.

Ein geschlossener Socket weist seine ausstehenden Aufrufe zurück. Prüfen Sie bei einem unterbrochenen Schreibvorgang dessen protokolliertes Ergebnis, bevor Sie ihn erneut absenden. Bei Events registriert der React-Subscription-Manager abonnierte Namen nach dem Reconnect erneut. Stellen Sie während des Ausfalls verpasste Events über den Cursor des Service oder einen neuen Snapshot wieder her.

## Transportauswahl in React {#react-transport-selection}

Verwenden Sie `transport: 'http'` für eine reine HTTP-API, einschließlich einer React-Anwendung hinter einem HTTP-Gateway. Verwenden Sie `'websocket'` für einen reinen WebSocket-Service.

`NetronReactClient` verwendet standardmäßig `'auto'`. Ohne ein Browser-`window` wird HTTP gewählt. Im Browser öffnet der Client zuerst WebSocket, wartet auf den Handshake und initialisiert anschließend HTTP mit derselben konfigurierten URL. Aufrufe bevorzugen den verbundenen WebSocket und können auf den initialisierten HTTP-Client ausweichen, solange der Socket nicht verfügbar ist. Schlägt die initiale WebSocket-Verbindung fehl, lehnt `connect()` noch vor der HTTP-Initialisierung ab. Geben Sie für diesen Modus eine absolute HTTP(S)-Basis-URL an, die sowohl das WebSocket-Upgrade als auch den HTTP-RPC-Pfad bedient. Konfigurieren Sie bei getrennten Endpunkten jedes Backend explizit.

## Verbindungszustand und Metriken {#connection-state-and-metrics}

Die direkten Browser-Clients stellen `getState()` und `getMetrics()` bereit. Die Verbindungszustände sind `disconnected`, `connecting`, `connected`, `reconnecting` und `failed`. Eine React-Komponente innerhalb von `NetronProvider` kann `state`, `error` und `reconnect` über `useNetronConnection()` auslesen.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Diese Zähler gehören zu diesem Client. `avgLatency` ist optional und wird in Millisekunden gemessen. Verwenden Sie einen Query-Cache oder das [Fluent-HTTP-Interface](./browser.md#fluent-http-interface--caching-retry-circuit-breaking), wenn einzelne Lesevorgänge Caching oder Deduplizierung erfordern.

## Siehe auch {#see-also}

- [HTTP- und WebSocket-Clients](./browser.md)
- [Authentifizierung und Cookie-Transport](./auth.md)
- [React-Subscriptions](./react.md)
- [Multi-Backend-Routing](./multi-backend.md)
