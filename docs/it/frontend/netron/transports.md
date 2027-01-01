---
sidebar_position: 4
id: "it/frontend/netron/transports"
slug: "/it/docs/frontend/netron/transports"
title: "Trasporti"
description: "Scegli un trasporto Netron, delimita il ciclo di vita di una chiamata e osserva il ripristino della connessione."
locale: "it"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# Trasporti {#transports}

Scegli il trasporto esposto dal servizio all'URL che stai chiamando. Un gateway può servire RPC HTTP su un percorso e upgrade WebSocket su un altro.

| Client | Utilizzo | Selezione del trasporto |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC indipendente dal framework verso un singolo backend | `http` per impostazione predefinita, oppure `websocket` esplicito |
| `HttpClient` | RPC HTTP con autenticazione o middleware personalizzato | HTTP |
| `WebSocketClient` | RPC binario, task avviati dal server ed eventi di riconnessione | WebSocket |
| `createMultiBackendClient` | Più backend con endpoint e policy separati | Configura `http` o `websocket` per ciascun backend |
| `NetronReactClient` | Query React, mutation e sottoscrizioni a eventi | `http`, `websocket` o `auto` specifico per React |

## HTTP {#http}

Fornisci un URL di base assoluto. Il client browser accoda `/netron/invoke` e invia una POST JSON. HTTP `connect()` inizializza il client localmente. Per verificare se un servizio è raggiungibile, invoca una lettura consentita o il relativo probe di readiness.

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

### Ciclo di vita dell'invocazione e replay {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` è uno stato di controllo locale, mai parte del payload sul wire. L'annullamento rifiuta la Promise con `signal.reason`. La scadenza dell'invocazione inizia **prima del middleware `PRE_REQUEST`** (il middleware può ridurre `ctx.request.timeout`, ma non può riavviare né estendere il timer) e copre `PRE_REQUEST`, discovery WebSocket, tentativi di trasporto, backoff, decodifica del corpo della risposta e middleware `POST_RESPONSE`. Una risposta i cui header arrivano prima della scadenza può comunque andare in timeout durante la lettura del corpo. La chiamata a `disconnect()` su `HttpClient` o la chiusura/disconnessione di `WebSocketClient` interrompe tutte le invocazioni attive e in coda, in modo che non riprendano mai su una connessione sostitutiva. L'annullamento e la scadenza del timeout non attivano tentativi di rete né il refresh dell'autenticazione. L'interruzione lato chiamante non annulla un'operazione già accettata dal server.

I tentativi di rete richiedono **sia** `http.retry: true` sul client **sia** `idempotent: true` sull'invocazione. La seconda opzione è un'asserzione del chiamante sull'operazione, non una chiave di idempotenza né una garanzia di deduplicazione lato server. Non impostarla per una scrittura solo perché una connessione fallita non ha restituito risposta. Usa un ID di operazione di dominio con semantica di replay lato server quando una scrittura deve essere ritentata. Il client HTTP diretto non deduce questa proprietà dal nome di un metodo.

Per un endpoint RPC fisso, usa `http.redirect` su `createClient` oppure passa `redirect: 'error'` direttamente a `HttpClient`. Fetch rifiuterà quindi un redirect prima di ripetere la richiesta verso un altro indirizzo. Questo protegge i body di pubblicazione e gli header di credenziali personalizzati. Con più backend, imposta `http.redirect` sul backend che richiede questa policy. Omettendo l'opzione viene mantenuto il comportamento predefinito di Fetch per i redirect.

Gli hook di query del servizio inoltrano il segnale di annullamento della query. Lo smontaggio di un componente non annulla automaticamente una mutation: il suo esito lato server potrebbe essere già stato consolidato.

### Formato wire HTTP {#http-wire-format}

Il trasporto diretto del browser invia una POST JSON a `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Una risposta riuscita contiene lo stesso `id`, `success: true` e `data`. Un'invocazione fallita contiene `success: false` e un oggetto `error` strutturato. Titan o un gateway a monte possono anche rifiutare una richiesta prima dell'ammissione RPC con un rifiuto HTTP `429`/`503` non correlato (`{ success: false, error: { code, message, details? } }` senza `id`/`data`/`result`, oppure la forma piatta di Titan `error: true` senza `id`/`success`/`data`/`result`), preservando `Retry-After` come `HttpRefusalError.retryAfterMs`. Un ID non corrispondente, un envelope misto/malformato o un errore HTTP che trasporta un successo RPC viene rifiutato con `InvalidResponseError`. I payload applicativi richiedono comunque i propri schemi a runtime; un tipo di ritorno TypeScript non può validare i byte ricevuti dalla rete.

## WebSocket {#websocket}

Usa l'URL di un listener WebSocket Netron binario. Attendi `connect()` prima di effettuare chiamate: attende il completamento dell'handshake Netron. Usa il client diretto per gli eventi di connessione, la service discovery o i gestori di task avviati dal server.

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

La service discovery risolve l'ID di definizione wire di un servizio sul server connesso. È opt-in: abilitala solo per un endpoint fidato. In alternativa, fornisci una mappa `serviceDefinitions` nota. Registra un task nominativo avviato dal server con `socket.onTask(name, handler)` quando il contratto del servizio lo richiede. `discoverServices()` unifica le ricerche concorrenti con la discovery automatica di `invoke()`, mentre `clearDiscoveredDefinitions()` e le riconnessioni ritirano le ricerche in sospeso (le risposte tardive vengono rifiutate con `ConnectionError`). Se un'invocazione incontra un errore di definizione obsoleta, `WebSocketClient` cancella il `defId` in cache ed esegue nuovamente la discovery + un nuovo tentativo nella stessa chiamata **solo quando `options.idempotent === true`**; le chiamate non idempotenti invalidano la definizione in cache e rilanciano l'errore.

`isConnected()` diventa `true` e `'connect'` viene emesso solo dopo il completamento dell'handshake Netron. I listener del socket sono associati strettamente all'istanza corrente del socket, in modo da ignorare callback o risposte di task provenienti da un socket ritirato o chiuso.

Per le connessioni WebSocket peer-to-peer, `WebSocketPeer.connect()` abilita `netronHandshake: true` per impostazione predefinita (coprendo il saluto testuale o piccolo binario UTF-8 `{ type: 'id' }` / `{ type: 'client-id' }` entro `connectTimeout`; il `WebSocketConnection` grezzo imposta `netronHandshake` a `false` per impostazione predefinita, chiude qualsiasi socket `CLOSING` prima di riconnettersi e associa i pong di keep-alive strettamente tramite `keepAlivePingId`). `WebSocketPeer` invia `set`, `get`, `call`, `query_interface` e `invalidate_cache` nel formato wire ad array posizionale di Titan, delega i task `subscribe`/`unsubscribe`/`emit` in ingresso a `RemoteSubscriptions` condiviso ed elimina sia le cache delle definizioni sia le voci/alias dei servizi di discovery alla chiamata a `invalidateDefinitionCache(pattern)` o alla disconnessione.

### Comportamento di riconnessione {#reconnect-behaviour}

La riconnessione automatica è abilitata per impostazione predefinita. L'intervallo base dei tentativi è 1.000 ms e il limite predefinito dei tentativi è `Infinity`. I tentativi ordinari usano un backoff esponenziale con jitter, limitato a un massimo di 30 secondi con la base predefinita. Un riavvio del server annunciato dal codice di chiusura 1012 riceve un ritardo iniziale con jitter di 1–3 secondi. L'evento `reconnecting` espone il ritardo effettivo. L'esaurimento di un limite finito imposta lo stato a `failed` ed emette `reconnect-failed`. La chiamata esplicita a `disconnect()` termina il ciclo di riconnessione.

Un socket chiuso rifiuta le invocazioni in sospeso. Per una scrittura interrotta, verificane l'esito registrato prima di inviarla nuovamente. Per gli eventi, il gestore delle sottoscrizioni React registra nuovamente i nomi sottoscritti dopo la riconnessione. Recupera gli eventi persi durante l'interruzione utilizzando il cursore del servizio o un nuovo snapshot.

Le classi dei client diretti possono anche essere importate singolarmente da `@omnitron-dev/netron-browser/client/http` e `@omnitron-dev/netron-browser/client/websocket`.

### Elezione del leader WebSocket multi-tab {#multi-tab-leader-election}

Per mantenere un solo WebSocket condiviso per profilo browser tra più schede aperte, usa `createLeaderElection` da `@omnitron-dev/netron-browser` (supportato da `createWebLocksAdapter` e `createBroadcastChannelAdapter`, o da adapter iniettabili `ILeaderLock` / `ILeaderChannel` nei test; lancia `LeaderElectionUnavailableError` quando né Web Locks né BroadcastChannel sono presenti, a meno che non si scelga `fallback: 'single-tab'`, che viene eseguito in `mode: 'single-tab'` con auto-consegna locale tramite microtask):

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

L'handle espone `mode` (`'coordinated' | 'single-tab'`) e `leaderStatus` (`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), utilizzando un canale di controllo heartbeat separato affinché il controllo di attività non usurpi mai la titolarità del Web Lock. Su `pagehide` o sul `freeze` del documento, una scheda rilascia il proprio Web Lock (interrompendo eventuali `ILeaderLock.acquire(..., signal)` in coda), mette in pausa `broadcast`/la consegna mentre è nascosta o congelata e si riunisce su `pageshow`/`resume`. Quando la scheda leader viene chiusa o chiama `dispose()`, il browser rilascia il Web Lock e promuove automaticamente la scheda successiva in attesa.

## Selezione del trasporto React {#react-transport-selection}

Usa `transport: 'http'` per un'API solo HTTP, inclusa un'applicazione React dietro un gateway HTTP. Usa `'websocket'` per un servizio solo WebSocket.

`NetronReactClient` usa `'auto'` per impostazione predefinita. Senza un oggetto `window` del browser seleziona HTTP. Nel browser apre prima WebSocket, attende l'handshake e poi inizializza HTTP con lo stesso URL configurato. Le chiamate preferiscono il WebSocket connesso e possono usare il client HTTP inizializzato mentre il socket non è disponibile. Se la connessione WebSocket iniziale fallisce, `connect()` rifiuta prima dell'inizializzazione HTTP. Per questa modalità, fornisci una base HTTP(S) assoluta che serva sia l'upgrade WebSocket sia il percorso RPC HTTP. Per endpoint separati, configura ciascun backend in modo esplicito.

## Stato della connessione e metriche {#connection-state-and-metrics}

I client diretti per browser espongono `getState()` e `getMetrics()`. Gli stati della connessione sono `disconnected`, `connecting`, `connected`, `reconnecting` e `failed`. Un componente React all'interno di `NetronProvider` può leggere `state`, `error` e `reconnect` da `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Questi contatori appartengono a questo client. `avgLatency` è opzionale ed è misurata in millisecondi. Usa una cache di query o l'[interfaccia HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) quando le singole letture richiedono caching o deduplicazione.

## Vedi anche {#see-also}

- [Client HTTP e WebSocket](./browser.md)
- [Autenticazione e trasporto tramite cookie](./auth.md)
- [Sottoscrizioni React](./react.md)
- [Routing multi-backend](./multi-backend.md)
