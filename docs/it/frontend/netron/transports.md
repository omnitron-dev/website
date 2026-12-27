---
sidebar_position: 4
id: "it/frontend/netron/transports"
slug: "/it/docs/frontend/netron/transports"
title: "Trasporti"
description: "Scegli un trasporto Netron, delimita la durata di una chiamata e monitora il ripristino della connessione."
locale: "it"
canonicalId: "frontend/netron/transports"
canonicalSha256: "9c09021dbb39c9a8"
---

# Trasporti {#transports}

Scegli il trasporto esposto dal servizio all'URL che stai chiamando. Un gateway
può servire RPC HTTP su un percorso e upgrade WebSocket su un altro.

| Client | Utilizzo | Selezione del trasporto |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC indipendente dal framework verso un singolo backend | `http` per impostazione predefinita, oppure `websocket` esplicito |
| `HttpClient` | RPC HTTP con autenticazione o middleware personalizzati | HTTP |
| `WebSocketClient` | RPC binario, task avviati dal server ed eventi di riconnessione | WebSocket |
| `createMultiBackendClient` | Più backend con endpoint e policy separati | Configura `http` o `websocket` per ciascun backend |
| `NetronReactClient` | Query, mutation e sottoscrizioni a eventi in React | `http`, `websocket` o `auto` specifico per React |

## HTTP {#http}

Fornisci un URL di base assoluto. Il client browser aggiunge `/netron/invoke` e
invia una POST JSON. `connect()` su HTTP inizializza il client localmente. Per
verificare che un servizio sia raggiungibile, invoca una lettura consentita o il
relativo probe di readiness.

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

### Durata dell'invocazione e replay {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` è uno stato di controllo locale, mai parte del payload di rete.
L'annullamento viene rifiutato con `signal.reason`. La deadline copre i
tentativi di trasporto, il backoff, la decodifica del corpo della risposta e i
middleware di risposta. Una risposta i cui header arrivano prima della deadline
può comunque andare in timeout durante la lettura del corpo. L'annullamento e
la scadenza della deadline non attivano ritentativi di rete né il refresh
dell'autenticazione. L'interruzione lato chiamante non annulla un'operazione già
accettata dal server.

I ritentativi di rete richiedono **sia** `http.retry: true` sul client sia
`idempotent: true` sull'invocazione. La seconda opzione è un'asserzione del
chiamante sull'operazione, non una chiave di idempotenza né una garanzia di
deduplicazione lato server. Non impostarla per una scrittura solo perché una
connessione fallita non ha restituito risposta. Usa un ID di operazione di dominio
con semantica di replay lato server quando una scrittura deve essere ritentata.
Il client HTTP diretto non deduce questa proprietà dal nome di un metodo.

Per un endpoint RPC fisso, usa `http.redirect` su `createClient` oppure passa
`redirect: 'error'` direttamente a `HttpClient`.
Fetch rifiuterà quindi un redirect prima di rieseguire la richiesta verso un
altro indirizzo. Questo protegge i corpi di pubblicazione e gli header di
credenziali personalizzati. Con più backend, imposta `http.redirect` sul
backend che richiede questa policy. Omettendo l'opzione viene mantenuto il
comportamento predefinito di Fetch per i redirect.

Gli hook di query del servizio inoltrano il segnale di annullamento della query.
Lo smontaggio di un componente non annulla automaticamente una mutation: il suo
esito lato server potrebbe essere già stato consolidato.

### Formato wire HTTP {#http-wire-format}

Il trasporto diretto da browser invia JSON tramite POST a `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Una risposta riuscita contiene lo stesso `id`, `success: true` e `data`.
Un'invocazione fallita contiene `success: false` e un oggetto `error`
strutturato. Titan può anche rifiutare una richiesta prima dell'ammissione RPC
con un errore di trasporto HTTP. Il client distingue tale rifiuto da un envelope
RPC riuscito. Un ID non corrispondente, un envelope malformato o un errore HTTP
che trasporta un successo RPC vengono rifiutati. I payload applicativi richiedono
comunque i propri schemi a runtime; un tipo di ritorno TypeScript non può
validare i byte ricevuti dalla rete.

## WebSocket {#websocket}

Usa l'URL di un listener WebSocket binario Netron. Attendi `connect()` prima di
effettuare chiamate: attende l'handshake Netron. Usa il client diretto per
eventi di connessione, service discovery o handler di task avviati dal server.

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

Il service discovery risolve l'ID di definizione wire di un servizio sul server
connesso. È opt-in: abilitalo solo per un endpoint attendibile. In alternativa,
fornisci una mappa `serviceDefinitions` nota. Registra un task avviato dal
server con nome tramite `socket.onTask(name, handler)` quando il contratto del
servizio lo richiede.

### Comportamento di riconnessione {#reconnect-behaviour}

La riconnessione automatica è abilitata per impostazione predefinita.
L'intervallo base di tentativo è di 1.000 ms e il limite predefinito di
tentativi è `Infinity`. I tentativi ordinari usano un backoff esponenziale con
jitter, limitato a 30 secondi con la base predefinita. Un riavvio del server
annunciato dal codice di chiusura 1012 riceve un ritardo iniziale con jitter di
1–3 secondi. L'evento `reconnecting` espone il ritardo effettivo. L'esaurimento
di un limite finito imposta lo stato su `failed` ed emette `reconnect-failed`.
Una chiamata esplicita a `disconnect()` termina il ciclo di riconnessione.

Un socket chiuso rifiuta le invocazioni in sospeso. Per una scrittura
interrotta, controlla l'esito registrato prima di inviarla nuovamente. Per gli
eventi, il gestore delle sottoscrizioni React registra nuovamente i nomi
sottoscritti dopo la riconnessione. Recupera gli eventi persi durante
l'interruzione usando il cursore del servizio o un nuovo snapshot.

## Selezione del trasporto in React {#react-transport-selection}

Usa `transport: 'http'` per un'API solo HTTP, inclusa un'applicazione React
dietro un gateway HTTP. Usa `'websocket'` per un servizio solo WebSocket.

`NetronReactClient` usa `'auto'` come valore predefinito. Senza un oggetto
`window` del browser seleziona HTTP. Nel browser apre prima WebSocket, attende
l'handshake, quindi inizializza HTTP con lo stesso URL configurato. Le chiamate
preferiscono il WebSocket connesso e possono usare il client HTTP inizializzato
mentre il socket è inattivo. Se la connessione WebSocket iniziale fallisce,
`connect()` rifiuta prima dell'inizializzazione HTTP. Per questa modalità,
fornisci una base HTTP(S) assoluta che serva sia l'upgrade WebSocket sia il
percorso RPC HTTP. Per endpoint separati, configura esplicitamente ciascun
backend.

## Stato della connessione e metriche {#connection-state-and-metrics}

I client browser diretti espongono `getState()` e `getMetrics()`.
Gli stati della connessione sono `disconnected`, `connecting`, `connected`,
`reconnecting` e `failed`. Un componente React all'interno di `NetronProvider`
può leggere `state`, `error` e `reconnect` da `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Questi contatori appartengono a questo client. `avgLatency` è opzionale ed è
misurata in millisecondi. Usa una query cache o l'[interfaccia HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
quando singole letture richiedono caching o deduplicazione.

## Vedi anche {#see-also}

- [Client HTTP e WebSocket](./browser.md)
- [Autenticazione e trasporto cookie](./auth.md)
- [Sottoscrizioni React](./react.md)
- [Routing multi-backend](./multi-backend.md)
