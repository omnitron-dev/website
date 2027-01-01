---
sidebar_position: 2
id: "it/titan/netron/transports"
slug: "/it/docs/titan/netron/transports"
title: "Trasporti"
description: "HTTP, WebSocket, TCP, Unix — come scegliere e come configurare."
locale: "it"
canonicalId: "titan/netron/transports"
canonicalSha256: "20c1e87cf940b905"
---

# Trasporti {#transports}

Un trasporto è il protocollo di rete parlato da Netron. Quattro sono integrati;
ciascuno è opt-in. La stessa classe `@Service` è raggiungibile su qualsiasi
trasporto associato, con la stessa convenzione di chiamata e lo stesso
stack di middleware.

## I quattro trasporti {#the-four-transports}

| Trasporto  | Ideale per                                            | Latenza | Throughput | Streaming |
| ---------- | ----------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | Browser, integrazioni REST, ambienti con reverse proxy | Media  | Basso–medio | No        |
| WebSocket  | Sottoscrizioni browser, sessioni client persistenti   | Bassa   | Alto       | Sì        |
| TCP        | Comunicazione service-to-service all'interno di un cluster | Minima | Massimo | Sì        |
| Unix       | Sidecar, CLI ↔ demone, IPC locale a basso overhead    | Minima  | Massimo    | Sì        |

## Configurazione dei trasporti {#configuring-transports}

Registra i trasporti sull'istanza `Netron` dell'applicazione **prima
dell'avvio**. `registerTransportServer` salva la configurazione di un server;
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
è raggiungibile su ciascun trasporto associato. Limita la sua superficie remota nella
dichiarazione del servizio o del membro:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

La superficie effettiva è l'intersezione tra le restrizioni del servizio e del membro.
Omettere `transports` non aggiunge alcuna restrizione; `[]` nega tutti i trasporti remoti.
`ws` viene normalizzato in `websocket`. I trasporti personalizzati usano il campo
`name` della propria implementazione, non l'etichetta di un listener. Dichiarazioni non valide falliscono in fase di pubblicazione.
Le restrizioni non avviano listener né sostituiscono autenticazione e permessi.

Il server determina il trasporto in ingresso. Un header di richiesta o un argomento RPC
non possono selezionare un'altra identità di trasporto. Chiamate HTTP e batch, chiamate a metodi
persistenti e operazioni sulle proprietà applicano tutti lo stesso confine. Discovery,
OpenAPI e le interfacce dei servizi annidati restituite mostrano la superficie corrispondente;
chiamare un nome di servizio o un ID di definizione noto non la aggira. Le chiamate affidabili
in-process rimangono operazioni locali.

Se il discovery dell'interfaccia viene negato da una restrizione di trasporto, il client riceve
la stessa risposta di servizio non trovato prevista per un servizio sconosciuto. Il server registra
un warning con il servizio richiesto, l'ID del peer e l'effettivo trasporto in ingresso, così
gli operatori possono distinguere una rotta negata da una pubblicazione mancante senza
rivelare un servizio privato al chiamante.

Le definizioni inoltrate trasportano restrizioni di trasporto opzionali. Un gateway non può
ampliarle; le definizioni provenienti da publisher più vecchi privi di questi campi restano
senza restrizioni di trasporto. L'inoltro remoto richiede inoltre una
[ACL del gateway](./authentication.md#forwarding-through-a-gateway) esplicita.

## Quando scegliere cosa {#when-to-choose-what}

### HTTP {#http}

Scegli HTTP quando:

- I browser chiamano direttamente il tuo servizio. (Usa WebSocket solo se
  hai bisogno di streaming o sessioni di lunga durata.)
- Un reverse proxy si trova tra client e server (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 li attraversa senza configurazioni
  speciali.
- Desideri endpoint facilmente verificabili tramite curl.

Costo: overhead di framing HTTP per chiamata (~50–200 µs). Trascurabile per
traffico guidato da utenti umani; significativo per i percorsi critici service-to-service. Su Node.js,
`HttpNativeServer` associa un `AbortController` a `res.once('close', ...)`
(chiudendo il rate limiter con stato `499` se il client si disconnette durante la
lettura del body), riutilizza le istanze `Request` prive di body senza clonarle e
scrive le risposte piccole HTTP `200` `application/json` `/netron/invoke`
(`<= 4096` caratteri, senza `content-encoding`) direttamente su
`ServerResponse` gestendo il drenaggio della backpressure invece di incapsularle in un Web
`ReadableStream`.

### WebSocket {#websocket}

Scegli WebSocket quando:

- Hai bisogno di server-push (sottoscrizioni, eventi di lunga durata).
- Hai bisogno di sessioni persistenti (autenticazione eseguita una sola volta per connessione,
  riutilizzata tra molte chiamate).
- Vuoi un basso overhead per chiamata da browser.

Costo: stato della connessione sul server. WebSocket è stateful; si applica
un limite di connessioni per pod.

### TCP {#tcp}

Scegli TCP quando:

- Comunichi server-to-server all'interno di un cluster, dietro una rete privata.
- Hai bisogno della latenza più bassa possibile.
- Non hai bisogno di un reverse proxy (TCP non attraversa la maggior parte dei proxy
  solo HTTP).

Costo: una connessione TCP persistente per coppia di peer. Le chiamate RPC vengono multiplexate su
quella connessione; non è necessario un connection pool aggiuntivo.

### Socket Unix {#unix-sockets}

Scegli Unix quando:

- Due processi sullo stesso host devono comunicare (pattern sidecar,
  CLI ↔ demone).
- Vuoi controllo degli accessi a livello di sistema operativo tramite permessi del filesystem.
- Vuoi zero overhead TCP/TLS.

Limitazione: solo sullo stesso host. La CLI di Omnitron usa i socket Unix per
comunicare con i supervisor locali.

## Opzioni di trasporto — comuni {#transport-options--common}

Tutti i trasporti estendono una base comune `TransportOptions`
(`netron/transport/types.ts`). I campi più usati:

| Opzione             | Predefinito            | Effetto                                         |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Dove mettersi in ascolto (impostato tramite `options` del server) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interfaccia su cui fare il bind |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Limite massimo su un pacchetto in ingresso, verificato prima della decodifica |
| `connectTimeout`    | `10_000`               | Scadenza per stabilire il trasporto e il greeting del peer, su client e server |
| `requestTimeout`    | `5_000` (base); `30_000` su `HttpNativeServer` (`0` disabilita) | Timeout per singola richiesta |
| `streamTimeout`     | `30_000`               | Timeout per stream inattivo                     |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Oggetto di configurazione del keepalive |
| `compression`       | `false`                | Abilita la compressione dei messaggi            |

Le opzioni specifiche del trasporto si sovrappongono a queste:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (disabilita l'algoritmo di Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (es. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Non** esiste alcuna opzione unificata `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — quei nomi non esistono; usa i nomi reali
elencati sopra.

## Condividere un budget di richieste tra HTTP e WebSocket {#share-a-request-budget-across-http-and-websocket}

Crea un limiter per processo e passa lo stesso oggetto ai listener che servono gli stessi client. Una chiave client dispone di un'unica finestra fissa condivisa tra entrambi i trasporti. Il limiter ha inoltre una finestra fissa per tutti i client. Ciascuna finestra inizia alla prima richiesta accettata e si azzera dopo `windowMs`.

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

HTTP riserva un'unità prima di leggere il body. Un batch di N chiamate richiede altre N−1 unità prima che venga eseguito il primo handler. Se il batch supera la quota residua, la richiesta in ingresso viene comunque conteggiata e nessun handler viene eseguito. L'apertura di un WebSocket e l'avvio di una chiamata o di un task consumano ciascuno un'unità. Le risposte alle richieste già in corso possono completarsi quando la finestra è piena.

La chiave predefinita è l'indirizzo del socket remoto. Abilita `trustProxy` solo su un listener raggiungibile esclusivamente tramite un proxy attendibile che sovrascrive gli header di inoltro sulle richieste ordinarie e sugli upgrade. Una richiesta HTTP o un upgrade in esaurimento di quota riceve `429` e `Retry-After` in secondi (che `HttpClient` analizza in `retryAfterMs` senza emettere un secondo invio; la policy predefinita condivisa `RetryManager` richiede `idempotent: true` prima di ritentare automaticamente HTTP `429`, poiché un handler può restituire `429` dopo aver eseguito una scrittura). Quando sia la finestra per client sia la finestra globale sono esaurite simultaneamente, il limiter conteggia il rifiuto una sola volta sotto `clientRefusals` senza consumare alcuno dei due budget, segnala `limit: maxRequests` e calcola `resetAt = Math.max(client.resetAt, global.resetAt)` in modo che `retryAfter` copra entrambe le finestre.

Chiama `requestLimiter.getStats()` per ispezionare i totali di ammissione in tempo reale sotto `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (che conteggiano le unità di costo ammesse/rimborsate e i rifiuti dalla creazione o dall'ultimo `destroy()`, il quale azzera tutti e quattro i contatori a `0`). Su un WebSocket già stabilito, il chiamante riceve un errore di rate-limit Netron. Uno stream che non riesce a consegnare il frame successivo, o un peer che continua a inviare mentre il suo rifiuto è ancora pendente, si chiude con codice WebSocket 1013. Gestisci tale chiusura con un backoff di riconnessione limitato. Una chiave presente nella `whitelist` opzionale aggira entrambi i limiti massimi. Processi demone separati mantengono finestre indipendenti. L'autorizzazione dei metodi continua ad applicarsi dopo l'ammissione del trasporto.

## Limiti di connessione e ciclo di vita {#connection-limits-and-lifecycle}

`Netron` applica `maxTotalConnections` (predefinito **100**) e
`maxConnectionsPerPeer` (predefinito **10**) tramite un unico connection manager. I greeting
in ingresso pendenti occupano capacità. Anche gli handle dei peer HTTP in uscita vengono conteggiati;
le richieste HTTP in ingresso usano i limiti del rispettivo middleware di trasporto. Configura i limiti
in base alla concorrenza di picco misurata prima di aggiornare da una build precedente in cui queste
impostazioni emettevano soltanto un warning.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` riporta le connessioni effettive, i conteggi per peer
e i totali dei byte di trasporto. Gli slot vengono rilasciati alla disconnessione, al rifiuto dell'handshake
e allo shutdown, inclusi i client che non avviano mai un server in ascolto.

Un ID peer è un'identità di instradamento, **non un'autenticazione**. I greeting in ingresso non possono
sostituire un'identità già connessa. Usa un'istanza `Netron` separata per ciascun
principal autenticato concorrente; disconnetti la vecchia connessione prima di riutilizzarne
l'identità sullo stesso server. Gli ID sono limitati a 256 caratteri senza
spazi bianchi o caratteri di controllo. Un greeting deve rientrare in 4096 byte e concludersi entro
`connectTimeout`.

Netron gestisce la riconnessione insieme all'handshake del peer. La riconnessione grezza del trasporto
è disabilitata per i socket di sua proprietà, evitando cicli di ripristino concorrenti. L'arresto di
Netron annulla gli handshake e le riconnessioni pendenti; gli esiti tardivi vengono chiusi.

L'avvio riesce solo quando ogni trasporto server configurato è disponibile ed è stato
avviato. Se un qualsiasi listener fallisce, Netron attende che le altre factory si completino,
quindi chiude tutti i listener e le connessioni creati tramite lo stesso percorso di pulizia
di `stop()`. Una factory tardiva non può lasciare un socket aperto dopo un avvio fallito.
La prontezza di WebSocket attende il listener nativo, inclusi la risoluzione dell'host e
un server HTTP esterno. Gli errori di bind fanno fallire l'avvio anziché restituire un adapter
pronto. La porta `0`, nelle opzioni o in un indirizzo `ws://host:0`, richiede al sistema operativo una porta
libera; non seleziona mai la porta predefinita del protocollo.
Un `stop()` concorrente si unisce a quel ciclo di vita; un nuovo `start()` o `connect()` viene rifiutato
mentre la pulizia è in corso. La configurazione rimane disponibile per un nuovo tentativo.

Un errore di chiusura viene segnalato invece di essere trattato come un arresto pulito. Le altre risorse
vengono comunque rilasciate; i listener falliti restano registrati così `stop()` può riprovare.
`start()` non può dichiarare la prontezza su un listener lasciato da una pulizia incompleta.
Ispeziona l'errore di avvio originale ed eventuali errori di pulizia prima di riprovare.

Le connessioni RPC persistenti rimangono in lease fino alla disconnessione. La dimensione del pool, la pulizia
delle connessioni inattive e le opzioni di heartbeat del pool si applicano alle connessioni di riserva non in lease gestite direttamente
tramite `connectionManager`; non creano socket RPC aggiuntivi né rimuovono
un peer persistente altrimenti inattivo. `ConnectionManager` annulla i probe di stato obsoleti
su checkout/acquire/error/close, serializza le chiusure del trasporto (attendendo le connessioni
già in chiusura in `stop()`), ricontrolla i candidati inattivi dopo
`connection:idle` e isola le eccezioni dei listener. `BaseConnection` consegna un
pacchetto binario decodificato direttamente a un unico listener `BinaryTransportAdapter` → `RemotePeer`
senza ricodifica, continuando comunque a consegnare eventi ordinati `'packet'` /
`'message'` ogni volta che sono registrati listener aggiuntivi. Il keepalive del trasporto ne gestisce la liveness.

## TLS {#tls}

Attualmente i trasporti di Netron non espongono un'opzione integrata per TLS/`tls`.
Termina TLS sul load balancer, sull'ingress o sul reverse proxy davanti al
processo — HTTP e WebSocket li attraversano senza problemi. Per TCP tra
host diversi, eseguilo su una rete privata o tramite un tunnel.

I socket Unix non necessitano di cifratura del trasporto; il loro controllo degli
accessi è gestito dai permessi del filesystem.

## Stesso servizio, più trasporti — cosa cambia? {#same-service-multiple-transports--what-changes}

Nulla nel codice del servizio. Stessa logica di dispatch, stesso stack di
middleware, stesso mapping degli errori. Il trasporto è invisibile al corpo del
metodo.

Alcune differenze lato client:

- **Il browser** può utilizzare solo HTTP e WebSocket.
- **I metodi in streaming** (che restituiscono `AsyncIterable<T>`) richiedono WS, TCP
  o Unix — HTTP non supporta lo streaming.
- **Lo stato della connessione WS** persiste tra le chiamate. La credenziale iniziale
  viene rivalidata prima di ogni invocazione; la revoca e le modifiche ai ruoli non
  restano congelate al momento della connessione. HTTP autentica a ogni richiesta.

## Il registro dei trasporti {#the-transport-registry}

I trasporti sono estensibili tramite plugin. **Ogni istanza di `Netron` possiede il proprio
registro** (`new TransportRegistry()` nel costruttore), che registra automaticamente
`tcp`, `ws`/`websocket` e `unix`. Puoi aggiungerne di personalizzati implementando
l'interfaccia di trasporto e registrandoli **sull'istanza**:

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

`registerTransportServer` lancia `NotFound` se il nome non è stato registrato
prima, quindi l'ordine delle due chiamate è vincolante.

Registra i trasporti personalizzati su ogni istanza di Netron che li espone. L'istanza è proprietaria del proprio registro dei trasporti.

## Disponibilità dei trasporti tra runtime {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Una nuova istanza `Netron` dispone già di `tcp`, `ws`/`websocket` e `unix`.
**HTTP non viene mai registrato automaticamente** — registralo sull'istanza prima
di avviare un server HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Per i browser, usa [il client browser di Netron](../../frontend/netron/browser.md).

## Errori HTTP e scadenze {#http-failures-and-deadlines}

Titan e il client browser decodificano gli errori HTTP attraverso lo stesso
contratto `netron-protocol`. I codici numerici, le stringhe decimali e i codici
simbolici condivisi mantengono la propria categoria nei percorsi peer, di
connessione diretta e con hint per singola richiesta. I simboli applicativi
sconosciuti restano in `details.errorCode`, utilizzando lo stato di errore HTTP
come categoria. Gli header di richiesta, correlazione e tracciamento sopravvivono
alla decodifica. Un rifiuto 401/403 non deve trasformarsi in un errore interno o
in un'interruzione ripetibile.

La scadenza di una richiesta copre sia gli header di risposta che il consumo del
body. Sul server HTTP, la scadenza effettiva dell'invocazione è il valore positivo
più breve tra `requestTimeout` e `hints.timeout` del chiamante (con limite massimo
di `2_147_483_647` ms; `requestTimeout: 0` disabilita il limite del server mentre
gli hint positivi del chiamante restano applicabili). Gli elementi sequenziali di
un batch misurano ciascuno la propria scadenza dall'inizio del batch e mantengono
l'ordine mentre un predecessore andato in timeout completa lo svolgimento. Sia le
invocazioni fast-path che quelle tramite middleware espongono `signal`
(`AbortSignal`) e `deadline` (clock locale `performance.now()`) su
`getCurrentInvocationContext()` e `NetronMiddlewareContext`, verificando
l'annullamento attorno ai middleware, agli handler e agli yield dei generatori
asincroni; gli handler interrotti restano tracciati in `finishing` in modo che
`HttpServer.drain()` li attenda (fino al timeout di drain). I client HTTP Netron
per Node (`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) ereditano
automaticamente `signal`/`deadline` dell'invocazione padre, trasmettono in rete
solo il valore relativo rimanente di `hints.timeout` e impongono
`redirect: 'error'` sulle POST verso `/netron/invoke`. Ogni richiesta concorrente
ha il proprio controller di annullamento; la chiusura della connessione annulla
tutte le richieste in sospeso. Una richiesta valida inviata tramite
`connection.send()` propaga al chiamante i guasti di trasporto e i rifiuti remoti.
Un timeout significa che la conferma non è stata ricevuta, non che una mutazione
remota sia stata annullata.

## Anti-pattern {#anti-patterns}

- **Esporre tutti e quattro i trasporti per impostazione predefinita.** Ogni trasporto
  aperto rappresenta una porta e una superficie di attacco. Esponi solo ciò che serve.
- **HTTP per hot path service-to-service.** Il costo di framing per ogni chiamata
  diventa dominante. Usa TCP o WS all'interno del cluster.
- **WebSocket per client a breve durata.** Un client a breve durata che si
  connette, esegue una chiamata e si disconnette paga ripetutamente il costo di
  inizializzazione della connessione. HTTP è più semplice.
- **Lasciare il limite dei pacchetti al valore predefinito di 16 MiB.** Dimensiona
  `maxPacketSize` (e `maxRequestSize` per HTTP) in base a ciò che il tuo contratto
  richiede effettivamente — protegge da un'amplificazione accidentale della memoria
  su trasporti con peer non attendibili.
