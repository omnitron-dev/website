---
sidebar_position: 2
id: "it/titan/netron/transports"
slug: "/it/docs/titan/netron/transports"
title: "Trasporti"
description: "HTTP, WebSocket, TCP, Unix — come scegliere e come configurare."
locale: "it"
canonicalId: "titan/netron/transports"
canonicalSha256: "fda5b2ac3cad52a5"
---

# Trasporti {#transports}

Un trasporto è il protocollo di rete utilizzato da Netron. Quattro sono integrati;
ciascuno è opt-in. La stessa classe `@Service` è raggiungibile su qualsiasi
trasporto associato, con la stessa convenzione di chiamata, autorizzazione
delle invocazioni e mappatura degli errori (HTTP esegue in aggiunta
`MiddlewarePipeline`).

## I quattro trasporti {#the-four-transports}

| Trasporto  | Ideale per                                             | Latenza | Throughput  | Streaming |
| ---------- | ------------------------------------------------------ | ------- | ----------- | --------- |
| HTTP       | Browser, integrazioni REST, ambienti con reverse proxy | Media   | Basso–medio | No        |
| WebSocket  | Sottoscrizioni browser, sessioni client persistenti    | Bassa   | Alto        | Sì        |
| TCP        | Comunicazione service-to-service dentro un cluster     | Minima  | Massimo     | Sì        |
| Unix       | Sidecar, CLI ↔ daemon, IPC locale a basso overhead     | Minima  | Massimo     | Sì        |

## Configurazione dei trasporti {#configuring-transports}

Registra i trasporti sull'istanza `Netron` dell'applicazione **prima
dell'avvio**. `registerTransportServer` salva una configurazione del server;
`app.start()` avvia i listener registrati:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node (and are also
// directly importable from `@omnitron-dev/titan/netron/transport/websocket`,
// `/transport/tcp`, and `/transport/unix`). HTTP must be registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` accetta una chiave di
trasporto, un'etichetta del server e un oggetto `options` (`{ host?, port?, path?, … }`).
Vengono associati solo i trasporti avviati. Un servizio pubblicato senza restrizioni
è raggiungibile su ogni trasporto associato. Limita la sua superficie remota nella
dichiarazione del servizio o del membro:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

La superficie effettiva è l'intersezione delle restrizioni del servizio e del membro.
Omettere `transports` non aggiunge alcuna restrizione; `[]` nega tutti i trasporti remoti.
`ws` viene normalizzato in `websocket`. I trasporti personalizzati usano il `name`
della propria implementazione, non l'etichetta di un listener. Le dichiarazioni non
valide falliscono durante la pubblicazione. Le restrizioni non avviano i listener né
sostituiscono l'autenticazione e i permessi.

È il server a determinare il trasporto in ingresso. Un header di richiesta o un argomento
RPC non può selezionare un'altra identità di trasporto. Le chiamate e i batch HTTP, le
chiamate persistenti ai metodi e le operazioni sulle proprietà applicano tutti lo stesso
confine. Il discovery, OpenAPI e le interfacce di servizio annidate restituite mostrano
la superficie corrispondente; chiamare un nome di servizio noto o un ID di definizione
non aggira questo limite. Le chiamate attendibili in-process restano operazioni locali.

Se il discovery dell'interfaccia viene negato da una restrizione di trasporto, il client
riceve la stessa risposta di servizio non trovato prevista per un servizio sconosciuto.
Il server registra un avviso con il servizio richiesto, il peer ID e il trasporto in
ingresso effettivo, in modo che gli operatori possano distinguere una rotta negata da
una pubblicazione mancante senza rivelare un servizio privato al chiamante.

Le definizioni inoltrate includono restrizioni di trasporto opzionali. Un gateway non
può ampliarle; le definizioni provenienti da publisher precedenti privi di questi campi
restano senza restrizioni di trasporto. L'inoltro remoto richiede inoltre un'[ACL del gateway](./authentication.md#forwarding-through-a-gateway)
esplicita.

## Quando scegliere quale trasporto {#when-to-choose-what}

### HTTP {#http}

Scegli HTTP quando:

- I browser chiamano direttamente il tuo servizio. (Usa WebSocket solo se hai
  bisogno di streaming o sessioni a lunga durata.)
- Tra client e server è interposto un reverse proxy (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 li attraversa senza configurazioni
  speciali.
- Vuoi endpoint facilmente ispezionabili tramite curl.

Costo: overhead di framing HTTP per singola chiamata (~50–200 µs). Trascurabile
per il traffico guidato da utenti umani; significativo per gli hot path service-to-service.
Su Node.js, `HttpNativeServer` associa un `AbortController` a `res.once('close', ...)`
(chiudendo il rate limiter con stato `499` se il client si disconnette durante la
lettura del body), riutilizza le istanze `Request` prive di body senza clonarle e
scrive le risposte HTTP `200` `application/json` `/netron/invoke` di piccole dimensioni
(`<= 4096` caratteri, senza `content-encoding`) direttamente su `ServerResponse`
con gestione della backpressure tramite draining invece di incapsularle in un
`ReadableStream` Web.

### WebSocket {#websocket}

Scegli WebSocket quando:

- Hai bisogno di server-push (sottoscrizioni, eventi a lunga durata).
- Hai bisogno di sessioni persistenti (autenticazione configurata una volta per
  connessione e riutilizzata su molte chiamate).
- Vuoi un basso overhead per chiamata da un browser.

Costo: stato della connessione sul server. WebSocket è stateful; si applica un
limite di connessioni per pod.

### TCP {#tcp}

Scegli TCP quando:

- Comunicazione server-to-server all'interno di un cluster, dietro una rete privata.
- Hai bisogno della latenza più bassa possibile.
- Non hai bisogno di un reverse proxy (TCP non attraversa la maggior parte dei
  proxy esclusivamente HTTP).

Costo: una connessione TCP persistente per coppia di peer. Le chiamate RPC vengono
multiplexate su quella connessione; non è necessario un pool di connessioni aggiuntivo.

### Socket Unix {#unix-sockets}

Scegli Unix quando:

- Due processi sullo stesso host devono comunicare (pattern sidecar,
  CLI ↔ daemon).
- Vuoi il controllo degli accessi a livello di sistema operativo tramite i permessi del filesystem.
- Vuoi zero overhead TCP/TLS.

Limitazione: solo sullo stesso host. La CLI di Omnitron utilizza i socket Unix per
comunicare con i supervisor locali.

## Opzioni di trasporto — comuni {#transport-options--common}

Tutti i trasporti estendono una base condivisa `TransportOptions`
(`netron/transport/types.ts`). I campi più utilizzati:

| Opzione             | Predefinito            | Effetto                                         |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Dove mettersi in ascolto (impostato tramite `options` del server) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interfaccia su cui effettuare il bind |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Limite massimo rigido su un pacchetto in ingresso, verificato prima della decodifica |
| `connectTimeout`    | `10_000`               | Scadenza per l'instaurazione del trasporto e l'handshake iniziale del peer, su client e server |
| `requestTimeout`    | `5_000` (base); `30_000` su `HttpNativeServer` (`0` disabilita) | Timeout per singola richiesta |
| `streamTimeout`     | `60_000` (su `NetronOptions`) | Timeout per stream inattivo (`NetronReadableStream` legge `NetronOptions.streamTimeout`, non le `TransportOptions` per singolo trasporto) |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Oggetto di configurazione del keepalive |
| `compression`       | `false`                | Abilita la compressione dei messaggi            |

Le opzioni specifiche del trasporto si sovrappongono a queste:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (disabilita Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (es. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Non** esiste alcuna opzione unificata `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — quei nomi non esistono; usa i nomi reali indicati sopra.

## Condividere un budget di richieste tra HTTP e WebSocket {#share-a-request-budget-across-http-and-websocket}

Crea un solo limiter per processo e passa lo stesso oggetto ai listener che servono gli stessi client. Una chiave client dispone di un'unica finestra fissa condivisa tra entrambi i trasporti. Il limiter ha inoltre una finestra fissa globale per tutti i client. Ciascuna finestra inizia con la prima richiesta accettata e si azzera dopo `windowMs`.

```typescript
import { TransportRequestLimiter } from '@omnitron-dev/titan/netron';

const requestLimiter = new TransportRequestLimiter({
  enabled: true, windowMs: 60_000, maxRequests: 300, globalMaxRequests: 2_000,
});
netron.registerTransportServer('http', {
  name: 'api', options: { host: '127.0.0.1', port: 8010, requestLimiter },
});
netron.registerTransportServer('websocket', {
  name: 'events', options: { host: '127.0.0.1', port: 8011, requestLimiter },
});
```

HTTP riserva una unità prima di leggere il body. Un batch di N chiamate richiede altre N−1 unità prima che venga eseguito il primo handler. Se il batch supera la quota residua, la richiesta in ingresso viene comunque conteggiata e nessun handler viene eseguito. L'apertura di un WebSocket e l'avvio di una chiamata o di un task consumano ciascuno una unità. Le risposte alle richieste già in corso possono completarsi quando la finestra è piena.

La chiave predefinita è l'indirizzo del socket remoto. Abilita `trustProxy` solo su un listener raggiungibile esclusivamente tramite un proxy attendibile che sovrascrive gli header di inoltro sulle richieste ordinarie e sugli upgrade. Una richiesta HTTP o un upgrade respinti per esaurimento della quota ricevono `429` e `Retry-After` in secondi (che `HttpClient` analizza in `retryAfterMs` senza effettuare un secondo invio; la policy predefinita condivisa `RetryManager` richiede `idempotent: true` prima di ritentare automaticamente un HTTP `429`, perché un handler può restituire `429` dopo aver eseguito una scrittura). Quando sia la finestra per client sia la finestra globale sono esaurite contemporaneamente, il limiter conteggia il rifiuto una sola volta sotto `clientRefusals` senza consumare nessuno dei due budget, riporta `limit: maxRequests` e calcola `resetAt = Math.max(client.resetAt, global.resetAt)` in modo che `retryAfter` copra entrambe le finestre.

Chiama `requestLimiter.getStats()` per ispezionare in tempo reale i totali di ammissione sotto `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (che conteggiano le unità di costo ammesse/rimborsate e i rifiuti dalla creazione o dall'ultimo `destroy()`, che riporta tutti e quattro i contatori a `0`). Su un WebSocket già stabilito il chiamante riceve un errore di rate limit Netron. Uno stream che non riesce a consegnare il frame successivo, oppure un peer che continua a inviare mentre il rifiuto è ancora pendente, si chiude con codice WebSocket 1013. Gestisci tale chiusura con un backoff di riconnessione limitato. Una chiave presente nella `whitelist` opzionale aggira entrambi i limiti. Processi daemon separati mantengono finestre indipendenti. L'autorizzazione dei metodi continua ad applicarsi dopo l'ammissione del trasporto.

## Limiti di connessione e ciclo di vita {#connection-limits-and-lifecycle}

`Netron` applica `maxTotalConnections` (valore predefinito **100**) e
`maxConnectionsPerPeer` (valore predefinito **10**) tramite un unico connection manager. I saluti in ingresso in sospeso occupano capacità. Anche gli handle dei peer HTTP in uscita vengono conteggiati; le richieste HTTP in ingresso usano i limiti del proprio middleware di trasporto. Configura i limiti in base al picco di concorrenza misurato prima di aggiornare da una build precedente in cui queste impostazioni emettevano soltanto un avviso.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` riporta le connessioni effettive, i conteggi per peer e i totali dei byte di trasporto. Gli slot vengono rilasciati alla disconnessione, al rifiuto dell'handshake e allo spegnimento, inclusi i client che non avviano mai un server in ascolto.

Un ID peer è un'identità di routing, **non di autenticazione**. I saluti in ingresso non possono sostituire un'identità già connessa. Usa un'istanza `Netron` separata per ciascun principal autenticato concorrente; disconnetti la vecchia connessione prima di riutilizzarne l'identità sullo stesso server. Gli ID sono limitati a 256 caratteri privi di spazi bianchi o caratteri di controllo. Un saluto deve rientrare in 4096 byte e completarsi entro `connectTimeout`.

Netron gestisce la riconnessione insieme all'handshake tra peer. La riconnessione a livello di trasporto raw è disabilitata per i socket di sua proprietà, evitando cicli di ripristino concorrenti. L'arresto di Netron annulla gli handshake e le riconnessioni in sospeso; eventuali risultati tardivi vengono chiusi.

L'avvio ha successo solo quando ogni trasporto server configurato è disponibile ed è stato avviato. Se un qualsiasi listener fallisce, Netron attende che le altre factory si completino, quindi chiude tutti i listener e le connessioni create seguendo lo stesso percorso di pulizia di `stop()`. Una factory tardiva non può lasciare un socket aperto dopo un avvio fallito. La disponibilità di WebSocket attende il listener nativo, inclusa la risoluzione dell'host e un server HTTP esterno. Gli errori di bind rifiutano l'avvio anziché restituire un adapter pronto. La porta `0`, nelle opzioni o in un indirizzo `ws://host:0`, richiede al sistema operativo una porta libera; non seleziona mai la porta predefinita del protocollo.
Una chiamata concorrente a `stop()` si unisce a quel ciclo di vita; una nuova `start()` o `connect()` viene rifiutata mentre la pulizia è in corso. La configurazione rimane disponibile per un nuovo tentativo.

Un errore di chiusura viene segnalato anziché essere trattato come un arresto pulito. Le altre risorse vengono comunque rilasciate; i listener falliti rimangono registrati in modo che `stop()` possa riprovare. `start()` non può dichiarare la disponibilità su un listener lasciato da una pulizia incompleta. Esamina l'errore di avvio originale ed eventuali errori di pulizia prima di riprovare.

Le connessioni RPC persistenti restano assegnate in lease fino alla disconnessione. Le opzioni relative a dimensione del pool, pulizia delle connessioni inattive e heartbeat del pool si applicano alle connessioni di riserva non assegnate gestite direttamente tramite `connectionManager`; non creano socket RPC aggiuntivi né rimuovono un peer persistente altrimenti inattivo. `ConnectionManager` annulla i probe di stato obsoleti su checkout/acquire/error/close, serializza le chiusure di trasporto (attendendo in `stop()` le connessioni già in fase di chiusura), ricontrolla i candidati inattivi dopo `connection:idle` e isola le eccezioni dei listener. `BaseConnection` consegna un pacchetto binario decodificato direttamente a un unico listener `BinaryTransportAdapter` → `RemotePeer` senza ricodificarlo, continuando comunque a emettere in ordine gli eventi `'packet'` / `'message'` ogni volta che sono registrati altri listener. Il keepalive del trasporto ne gestisce la liveness.

## TLS {#tls}

I trasporti di Netron attualmente non espongono un'opzione TLS/`tls` integrata. Termina TLS sul load balancer, sull'ingress o sul reverse proxy davanti al processo — HTTP e WebSocket li attraversano senza problemi. Per il traffico TCP tra host, eseguilo su una rete privata o tramite un tunnel.

I socket Unix non richiedono cifratura a livello di trasporto; il controllo degli accessi è affidato ai permessi del filesystem.

## Stesso servizio, più trasporti — cosa cambia? {#same-service-multiple-transports--what-changes}

Nulla nel codice del servizio. Stessa logica di dispatch, stessa autorizzazione delle invocazioni e stessa mappatura degli errori (HTTP esegue in aggiunta `MiddlewarePipeline`). Il trasporto è invisibile al corpo del metodo.

Alcune differenze lato client:

- I **browser** possono utilizzare solo HTTP e WebSocket.
- I **metodi in streaming** (che restituiscono `AsyncIterable<T>`) richiedono WS, TCP o Unix — HTTP non supporta lo streaming.
- Lo **stato della connessione WS** persiste tra una chiamata e l'altra. La credenziale iniziale viene riconvalidata prima di ogni invocazione; revoche e modifiche ai ruoli non restano congelate al momento della connessione. HTTP autentica per singola richiesta.

## Il registro dei trasporti {#the-transport-registry}

I trasporti sono modulari ed estensibili. **Ogni istanza di `Netron` possiede il proprio registro** (`new TransportRegistry()` nel costruttore), che registra automaticamente `tcp`, `ws`/`websocket` e `unix`. Puoi aggiungerne di personalizzati implementando l'interfaccia di trasporto e registrandoli **sull'istanza**:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
// ITransport ships from the http entry point — that is currently its only
// public path, though the interface itself is transport-agnostic.
import type {
  ITransport, ITransportConnection, ITransportServer,
  TransportOptions, TransportAddress,
} from '@omnitron-dev/titan/netron/transport/http';

class QuicTransport implements ITransport {
  readonly name = 'quic';
  readonly capabilities = {
    streaming: true, bidirectional: true, binary: true,
    reconnection: true, multiplexing: true, server: true,
  };

  async connect(address: string, options?: TransportOptions): Promise<ITransportConnection> {
    throw new Error('not implemented');
  }
  async createServer(options?: TransportOptions): Promise<ITransportServer> {
    throw new Error('not implemented');
  }
  isValidAddress(address: string) { return address.startsWith('quic://'); }
  parseAddress(address: string): TransportAddress {
    return { protocol: 'quic', host: 'localhost', port: 4433 };
  }
}

// registerTransport takes a *factory*, not the class itself.
netron.registerTransport('quic', () => new QuicTransport());
netron.registerTransportServer('quic', { name: 'quic', options: { port: 4433 } });
```

`registerTransportServer` lancia `NotFound` se il nome non è stato registrato prima, quindi le due chiamate devono seguire questo ordine.

Registra i trasporti personalizzati su ogni istanza Netron che li espone. È l'istanza a possedere il proprio registro dei trasporti.

## Disponibilità dei trasporti tra i diversi runtime {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Un'istanza `Netron` appena creata dispone già di `tcp`, `ws`/`websocket` e `unix`. **HTTP non viene mai registrato automaticamente** — registralo sull'istanza prima di avviare un server HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Per i browser, usa [il client browser di Netron](../../frontend/netron/browser.md).

## Errori HTTP e deadline {#http-failures-and-deadlines}

Titan e il client browser decodificano gli errori HTTP attraverso lo stesso contratto `netron-protocol`. I codici numerici, le stringhe decimali e i codici simbolici condivisi mantengono la propria categoria sui percorsi peer, connessione diretta e hint per singola richiesta. I simboli applicativi sconosciuti rimangono in `details.errorCode`, con lo stato di errore HTTP come categoria. Gli header di richiesta, correlazione e traccia vengono preservati dopo la decodifica. Un rifiuto 401/403 non deve trasformarsi in un errore interno o in un'indisponibilità ripetibile.

La deadline di una richiesta copre sia gli header di risposta sia la lettura del body. Sul server HTTP, la deadline effettiva dell'invocazione è il valore positivo minore tra `requestTimeout` e `hints.timeout` del chiamante (limitato a `2_147_483_647` ms; `requestTimeout: 0` disabilita il limite lato server mentre gli hint positivi del chiamante continuano ad applicarsi). Gli elementi sequenziali di un batch misurano ciascuno la propria deadline dall'inizio del batch e mantengono l'ordine mentre un predecessore scaduto completa lo svolgimento. Sia le invocazioni su fast-path sia quelle con middleware espongono `signal` (`AbortSignal`) e `deadline` (clock locale `performance.now()`) su `getCurrentInvocationContext()` e `NetronMiddlewareContext`, verificando la cancellazione attorno a middleware, handler e yield dei generatori asincroni; gli handler interrotti restano tracciati in `finishing` in modo che `HttpServer.drain()` attenda il loro completamento (fino al timeout di drain). I client HTTP Netron per Node (`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) ereditano automaticamente `signal`/`deadline` dell'invocazione padre, trasmettono sul wire solo il valore relativo residuo di `hints.timeout` e impongono `redirect: 'error'` sulle richieste POST verso `/netron/invoke`. Ogni richiesta concorrente dispone del proprio controller di cancellazione; la chiusura della connessione annulla tutte le richieste in sospeso. Una richiesta valida inviata tramite `connection.send()` propaga al chiamante i guasti del trasporto e i rifiuti remoti. Un timeout indica che la conferma non è stata ricevuta, non che una mutazione remota sia stata annullata.

## Anti-pattern {#anti-patterns}

- **Esporre per impostazione predefinita tutti e quattro i trasporti.** Ogni trasporto aperto rappresenta una porta e una superficie di attacco. Attiva il binding solo per ciò che serve.
- **HTTP per i percorsi critici service-to-service.** Il costo di framing per singola chiamata diventa predominante. Usa TCP o WS all'interno del cluster.
- **WebSocket per client di breve durata.** Un client effimero che si connette, esegue una sola chiamata e si disconnette paga ripetutamente il costo di configurazione della connessione. HTTP è più semplice.
- **Lasciare il limite dei pacchetti al valore predefinito di 16 MiB.** Dimensiona `maxPacketSize` (e `maxRequestSize` per HTTP) su ciò di cui il tuo contratto ha effettivamente bisogno — protegge dall'amplificazione accidentale della memoria sui trasporti con peer non attendibili.
