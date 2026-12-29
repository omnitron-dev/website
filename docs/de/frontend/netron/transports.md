---
sidebar_position: 4
id: "de/frontend/netron/transports"
slug: "/de/docs/frontend/netron/transports"
title: "Transporte"
description: "Wählen Sie einen Netron-Transport, begrenzen Sie die Lebensdauer eines Aufrufs und überwachen Sie die Wiederherstellung der Verbindung."
locale: "de"
canonicalId: "frontend/netron/transports"
canonicalSha256: "31abc4a471d5b770"
---

# Transporte {#transports}

Wählen Sie den Transport, den der Dienst unter der von Ihnen aufgerufenen URL bereitstellt. Ein Gateway kann HTTP-RPC unter einem Pfad und WebSocket-Upgrades unter einem anderen anbieten.

| Client | Verwendungszweck | Transportauswahl |
| --- | --- | --- |
| `createClient` / `NetronClient` | Framework-unabhängiger RPC zu einem Backend | Standardmäßig `http` oder explizit `websocket` |
| `HttpClient` | HTTP-RPC mit Authentifizierung oder benutzerdefinierter Middleware | HTTP |
| `WebSocketClient` | Binärer RPC, serverinitiierte Tasks und Reconnect-Events | WebSocket |
| `createMultiBackendClient` | Mehrere Backends mit separaten Endpoints und Richtlinien | `http` oder `websocket` pro Backend konfigurieren |
| `NetronReactClient` | React-Queries, -Mutations und Event-Subscriptions | `http`, `websocket` oder React-spezifisches `auto` |

## HTTP {#http}

Geben Sie eine absolute Basis-URL an. Der Browser-Client hängt `/netron/invoke` an und sendet einen JSON-POST. HTTP `connect()` initialisiert den Client lokal. Um zu prüfen, ob ein Dienst erreichbar ist, rufen Sie eine zulässige Leseoperation oder dessen Readiness-Probe auf.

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

### Lebensdauer von Aufrufen und Wiederholung {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` ist ein lokaler Steuerungszustand und niemals Teil der Wire-Payload. Ein Abbruch wird mit `signal.reason` abgelehnt. Die Frist (Deadline) eines Aufrufs beginnt **vor der `PRE_REQUEST`-Middleware** (eine Middleware kann `ctx.request.timeout` verkürzen, die Uhr aber nicht neu starten oder verlängern) und umfasst `PRE_REQUEST`, die WebSocket-Erkennung (Discovery), Transportversuche, Backoff, die Dekodierung des Response-Bodys und die `POST_RESPONSE`-Middleware. Eine Antwort, deren Header vor Ablauf der Frist eintreffen, kann dennoch während des Lesens ihres Bodys in ein Timeout laufen. Der Aufruf von `disconnect()` auf `HttpClient` oder das Schließen/Trennen von `WebSocketClient` bricht alle aktiven und in der Warteschlange stehenden Aufrufe ab, sodass sie niemals über eine Ersatzverbindung fortgesetzt werden. Abbruch und Fristablauf lösen keinen Netzwerk-Retry und keine Auth-Aktualisierung (Auth Refresh) aus. Das Abbrechen auf Aufruferseite macht eine vom Server bereits akzeptierte Operation nicht rückgängig.

Netzwerk-Retries erfordern **sowohl** `http.retry: true` auf dem Client als auch `idempotent: true` beim Aufruf. Die zweite Option ist die Zusicherung des Aufrufers über die Operation – kein Idempotenzschlüssel und keine serverseitige Deduplizierungsgarantie. Setzen Sie diese Option nicht für einen Schreibvorgang, nur weil eine fehlgeschlagene Verbindung keine Antwort geliefert hat. Verwenden Sie eine fachliche Operations-ID mit serverseitiger Replay-Semantik, wenn ein Schreibvorgang wiederholt werden muss. Der direkte HTTP-Client leitet diese Eigenschaft nicht aus einem Methodennamen ab.

Für einen festen RPC-Endpoint verwenden Sie `http.redirect` bei `createClient` oder übergeben Sie `redirect: 'error'` direkt an `HttpClient`. Fetch lehnt eine Weiterleitung dann ab, bevor die Anfrage an eine andere Adresse erneut gesendet wird. Dies schützt Publikations-Bodys und benutzerdefinierte Credential-Header. Bei mehreren Backends setzen Sie `http.redirect` für das Backend, das diese Richtlinie benötigt. Wenn Sie die Option weglassen, bleibt das Standardverhalten von Fetch für Weiterleitungen erhalten.

Service-Query-Hooks leiten das Query-Abbruchsignal weiter. Das Unmounten einer Komponente bricht eine Mutation nicht automatisch ab: Ihr serverseitiges Ergebnis kann bereits festgeschrieben (committed) sein.

### HTTP-Wire-Format {#http-wire-format}

Der direkte Browser-Transport sendet JSON per POST an `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Eine erfolgreiche Antwort enthält dieselbe `id`, `success: true` und `data`. Ein fehlgeschlagener Aufruf enthält `success: false` und ein strukturiertes `error`. Titan kann eine Anfrage auch bereits vor der RPC-Zulassung mit einem HTTP-Transportfehler ablehnen. Der Client unterscheidet diese Ablehnung von einem erfolgreichen RPC-Envelope. Eine nicht übereinstimmende ID, ein fehlerhaft formatierter Envelope oder ein HTTP-Fehler, der einen RPC-Erfolg trägt, wird abgelehnt. Anwendungs-Payloads benötigen weiterhin eigene Runtime-Schemas; ein TypeScript-Rückgabetyp kann über das Netzwerk empfangene Bytes nicht validieren.

## WebSocket {#websocket}

Verwenden Sie die URL eines binären Netron-WebSocket-Listeners. Warten Sie mit `await` auf `connect()`, bevor Sie Aufrufe absetzen. Die Methode wartet auf den Netron-Handshake. Verwenden Sie den direkten Client für Verbindungsereignisse, Service-Discovery oder Handler für serverinitiierte Tasks.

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

Service-Discovery löst die Wire-Definitions-ID eines Dienstes auf dem verbundenen Server auf. Sie ist Opt-in. Aktivieren Sie sie nur für einen vertrauenswürdigen Endpoint. Alternativ können Sie eine bekannte `serviceDefinitions`-Zuordnung bereitstellen. Registrieren Sie einen benannten serverinitiierten Task mit `socket.onTask(name, handler)`, wenn der Servicevertrag dies erfordert. `discoverServices()` fasst gleichzeitige Lookups mit der automatischen `invoke()`-Discovery zusammen, während `clearDiscoveredDefinitions()` und Reconnects ausstehende Lookups verwerfen (verspätete Antworten werden mit `ConnectionError` abgelehnt). Trifft ein Aufruf auf einen Fehler wegen einer veralteten Definition, löscht `WebSocketClient` die zwischengespeicherte `defId` und führt innerhalb desselben Aufrufs **nur dann** automatisch eine erneute Discovery und einen Retry durch, **wenn `options.idempotent === true` gilt**; nicht-idempotente Aufrufe invalidieren die zwischengespeicherte Definition und werfen den Fehler erneut.

`isConnected()` wird erst `true` und `'connect'` wird erst ausgelöst, nachdem der Netron-Handshake abgeschlossen ist. Socket-Listener sind strikt an die aktuelle Socket-Instanz gebunden, sodass Callbacks oder Task-Antworten von einem ausgemusterten/geschlossenen Socket ignoriert werden.

### Verhalten bei der Wiederverbindung {#reconnect-behaviour}

Automatische Wiederverbindung (Reconnect) ist standardmäßig aktiviert. Das Basis-Retry-Intervall beträgt 1.000 ms und das Standardlimit für Versuche ist `Infinity`. Reguläre Retries verwenden exponentielles Backoff mit Jitter, beim Standard-Basiswert gedeckelt auf 30 Sekunden. Ein durch den Close-Code 1012 angekündigter Server-Neustart erhält eine anfängliche Verzögerung mit Jitter von 1–3 Sekunden. Das Event `reconnecting` gibt die tatsächliche Verzögerung aus. Das Ausschöpfen eines endlichen Limits setzt den Zustand auf `failed` und löst `reconnect-failed` aus. Ein explizites `disconnect()` beendet die Reconnect-Schleife.

Ein geschlossener Socket lehnt seine ausstehenden Aufrufe ab. Prüfen Sie bei einem unterbrochenen Schreibvorgang dessen protokolliertes Ergebnis, bevor Sie ihn erneut absenden. Bei Events registriert der React-Subscription-Manager abonnierte Namen nach der Wiederverbindung erneut. Stellen Sie während des Ausfalls verpasste Events mithilfe des Cursors des Dienstes oder eines frischen Snapshots wieder her.

Direkte Client-Klassen lassen sich auch einzeln aus `@omnitron-dev/netron-browser/client/http` und `@omnitron-dev/netron-browser/client/websocket` importieren.

### Multi-Tab-WebSocket-Leader-Wahl {#multi-tab-leader-election}

Um pro Browser-Profil einen gemeinsamen WebSocket über mehrere offene Tabs hinweg zu halten, verwenden Sie `createLeaderElection` aus `@omnitron-dev/netron-browser` (gestützt durch `createWebLocksAdapter` und `createBroadcastChannelAdapter` oder injizierbare `ILeaderLock`- / `ILeaderChannel`-Adapter in Tests; wirft `LeaderElectionUnavailableError`, wenn weder Web Locks noch BroadcastChannel verfügbar sind):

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

Wenn der Leader-Tab geschlossen wird oder `dispose()` aufruft, gibt der Browser den Web Lock frei und befördert automatisch den nächsten wartenden Tab.

## Auswahl des React-Transports {#react-transport-selection}

Verwenden Sie `transport: 'http'` für eine reine HTTP-API, einschließlich einer React-Anwendung hinter einem HTTP-Gateway. Verwenden Sie `'websocket'` für einen reinen WebSocket-Dienst.

`NetronReactClient` verwendet standardmäßig `'auto'`. Ohne ein Browser-`window` wählt er HTTP. Im Browser öffnet er zuerst WebSocket, wartet auf den Handshake und initialisiert dann HTTP mit derselben konfigurierten URL. Aufrufe bevorzugen den verbundenen WebSocket und können den initialisierten HTTP-Client verwenden, solange der Socket nicht verfügbar ist. Schlägt die anfängliche WebSocket-Verbindung fehl, wird `connect()` vor der HTTP-Initialisierung abgelehnt. Geben Sie für diesen Modus eine absolute HTTP(S)-Basis-URL an, die sowohl das WebSocket-Upgrade als auch den HTTP-RPC-Pfad bedient. Für getrennte Endpoints konfigurieren Sie jedes Backend explizit.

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
