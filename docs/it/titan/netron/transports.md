---
sidebar_position: 2
id: "it/titan/netron/transports"
slug: "/it/docs/titan/netron/transports"
title: "Trasporti"
description: "HTTP, WebSocket, TCP, Unix — come scegliere e come configurare."
locale: "it"
canonicalId: "titan/netron/transports"
canonicalSha256: "7517a70b16ea8eb6"
---

# Trasporti {#transports}

Un trasporto è il protocollo di rete parlato da Netron. Quattro sono integrati;
ciascuno è opzionale (opt-in). La stessa classe `@Service` è raggiungibile su qualsiasi
trasporto associato, con la stessa convenzione di chiamata e lo stesso
stack di middleware.

## I quattro trasporti {#the-four-transports}

| Trasporto  | Ideale per                                            | Latenza | Throughput | Streaming |
| ---------- | ----------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | Browser, integrazioni REST, ambienti con reverse proxy | Media  | Basso–medio | No        |
| WebSocket  | Sottoscrizioni browser, sessioni client persistenti   | Bassa   | Alto       | Sì        |
| TCP        | Comunicazione service-to-service dentro un cluster    | Minima  | Massimo    | Sì        |
| Unix       | Sidecar, CLI ↔ demone, IPC locale a basso overhead    | Minima  | Massimo    | Sì        |

## Configurare i trasporti {#configuring-transports}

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
Vengono associati solo i trasporti che avvii. Un servizio pubblicato senza restrizioni
è raggiungibile su ciascun trasporto associato. Limita la sua superficie remota nella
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
della propria implementazione, non l'etichetta di un listener. Dichiarazioni non valide falliscono durante la pubblicazione.
Le restrizioni non avviano listener né sostituiscono l'autenticazione e i permessi.

Il server determina il trasporto di ingresso. Un header di richiesta o un argomento RPC
non può selezionare un'altra identità di trasporto. Chiamate HTTP e batch, chiamate a
metodi persistenti e operazioni sulle proprietà applicano tutti lo stesso confine. Discovery,
OpenAPI e le interfacce dei servizi annidati restituiti mostrano la superficie corrispondente;
chiamare un nome di servizio noto o un ID di definizione non la aggira. Le chiamate
attendibili in-process rimangono operazioni locali.

Se la discovery dell'interfaccia viene negata da una restrizione di trasporto, il client riceve
la stessa risposta di servizio non trovato prevista per un servizio sconosciuto. Il server registra
un avviso con il servizio richiesto, il peer ID e l'effettivo trasporto di ingresso, così che
gli operatori possano distinguere una rotta negata da una pubblicazione mancante senza
rivelare un servizio privato al chiamante.

Le definizioni inoltrate portano restrizioni di trasporto opzionali. Un gateway non può
ampliarle; le definizioni provenienti da publisher precedenti privi di questi campi restano
senza restrizioni per trasporto. L'inoltro remoto richiede inoltre una esplicita
[ACL del gateway](./authentication.md#forwarding-through-a-gateway).

## Quando scegliere cosa {#when-to-choose-what}

### HTTP {#http}

Scegli HTTP quando:

- I browser chiamano direttamente il tuo servizio. (Usa WebSocket solo se ti
  servono lo streaming o sessioni di lunga durata.)
- Un reverse proxy si trova tra client e server (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 li attraversa senza configurazioni
  speciali.
- Vuoi endpoint facili da debuggare con curl.

Costo: overhead di framing HTTP per singola chiamata (~50–200 µs). Trascurabile per il
traffico guidato da utenti umani; significativo per gli hot path service-to-service.

### WebSocket {#websocket}

Scegli WebSocket quando:

- Ti serve il server-push (sottoscrizioni, eventi di lunga durata).
- Ti servono sessioni persistenti (configurazione dell'autenticazione una volta per connessione,
  riutilizzata su molte chiamate).
- Vuoi un basso overhead per singola chiamata da un browser.

Costo: stato della connessione sul server. WebSocket è stateful; si applica
un limite di connessioni per pod.

### TCP {#tcp}

Scegli TCP quando:

- Comunichi server-to-server dentro un cluster, dietro una rete privata.
- Ti serve la latenza più bassa possibile.
- Non hai bisogno di un reverse proxy (TCP non attraversa la maggior parte dei proxy
  solo HTTP).

Costo: una connessione TCP persistente per coppia di peer. Le chiamate RPC vengono multiplexate su
quella connessione; non è richiesto un pool di connessioni aggiuntivo.

### Socket Unix {#unix-sockets}

Scegli Unix quando:

- Due processi sullo stesso host devono comunicare (pattern sidecar,
  CLI ↔ demone).
- Vuoi controllo degli accessi a livello di sistema operativo tramite i permessi del filesystem.
- Vuoi zero overhead TCP/TLS.

Limitazione: solo sullo stesso host. La CLI di Omnitron usa i socket Unix per
parlare con i supervisor locali.

## Opzioni di trasporto — comuni {#transport-options--common}

Tutti i trasporti estendono una base condivisa `TransportOptions`
(`netron/transport/types.ts`). I campi più usati:

| Opzione             | Predefinito            | Effetto                                          |
| ------------------- | ---------------------- | ------------------------------------------------ |
| `port` / `path`     | —                      | Dove mettersi in ascolto (impostato tramite `options` del server) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interfaccia su cui effettuare il bind |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Limite massimo per un pacchetto in ingresso, verificato prima della decodifica |
| `connectTimeout`    | `10_000`               | Scadenza per l'instaurazione del trasporto e il greeting del peer, su client e server |
| `requestTimeout`    | `5_000`                | Timeout per singola richiesta                    |
| `streamTimeout`     | `30_000`               | Timeout per stream inattivo                      |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Oggetto di configurazione del keepalive |
| `compression`       | `false`                | Abilita la compressione dei messaggi             |

Le opzioni specifiche del trasporto si sovrappongono a questa base:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (disabilita Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ad es. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

Non esiste **alcuna** opzione unificata `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — quei nomi non esistono; usa quelli reali
elencati sopra.

## Condividere un budget di richieste tra HTTP e WebSocket {#share-a-request-budget-across-http-and-websocket}

Crea un limiter per processo e passa lo stesso oggetto ai listener che servono gli stessi client. Una chiave client ha una finestra fissa condivisa tra entrambi i trasporti. Il limiter ha anche una finestra fissa globale per tutti i client. Ciascuna finestra inizia alla prima richiesta accettata e si azzera dopo `windowMs`.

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

HTTP riserva un'unità prima di leggere il body. Un batch di N chiamate richiede altre N−1 unità prima che venga eseguito il primo handler. Se il batch supera la quota residua, la richiesta in ingresso viene comunque conteggiata e nessun handler viene eseguito. L'apertura di un WebSocket e l'avvio di una chiamata o di un task consumano ciascuno un'unità. Le risposte alle richieste già in volo possono essere completate quando la finestra è piena.

La chiave predefinita è l'indirizzo remoto del socket. Abilita `trustProxy` solo su un listener raggiungibile esclusivamente tramite un proxy attendibile che sovrascrive gli header di forwarding sia sulle richieste ordinarie sia sugli upgrade. Una richiesta HTTP o un upgrade che esaurisce la quota riceve `429` e `Retry-After` in secondi (che `HttpClient` analizza in `retryAfterMs` senza emettere un secondo invio). Quando sia la finestra per client sia quella globale si esauriscono contemporaneamente, il limiter conta il rifiuto una sola volta sotto `clientRefusals` senza consumare nessuno dei due budget, riporta `limit: maxRequests` e calcola `resetAt = Math.max(client.resetAt, global.resetAt)` in modo che `retryAfter` copra entrambe le finestre.

Chiama `requestLimiter.getStats()` per ispezionare i totali di ammissione in tempo reale sotto `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (che contano le unità di costo ammesse/rimborsate e i rifiuti dalla creazione o dall'ultimo `destroy()`, il quale reimposta tutti e quattro i contatori a `0`). Su un WebSocket già stabilito il chiamante riceve un errore di rate-limit di Netron. Uno stream che non riesce a consegnare il proprio frame successivo, o un peer che continua a inviare mentre il suo rifiuto è ancora pendente, si chiude con il codice WebSocket 1013. Gestisci quella chiusura con un backoff di riconnessione limitato. Una chiave presente nella `whitelist` opzionale aggira entrambi i limiti massimi. Processi demone separati mantengono finestre indipendenti. L'autorizzazione dei metodi si applica comunque dopo l'ammissione a livello di trasporto.

## Limiti di connessione e ciclo di vita {#connection-limits-and-lifecycle}

`Netron` applica `maxTotalConnections` (predefinito **100**) e
`maxConnectionsPerPeer` (predefinito **10**) tramite un unico connection manager. I
greeting in ingresso pendenti occupano capacità. Contano anche gli handle dei peer HTTP
in uscita; le richieste HTTP in ingresso usano i limiti del rispettivo middleware di trasporto. Configura i limiti
in base alla concorrenza di picco misurata prima di aggiornare una build precedente in cui queste
impostazioni emettevano soltanto un avviso.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` riporta le connessioni effettive, i conteggi per peer
e i totali di byte del trasporto. Gli slot vengono rilasciati alla disconnessione, al rifiuto dell'handshake
e allo spegnimento, inclusi i client che non avviano mai un server in ascolto.

Un peer ID è un'identità di instradamento, **non autenticazione**. I greeting in ingresso non possono
sostituire un'identità già connessa. Usa un'istanza `Netron` separata per ciascun
principal autenticato concorrente; disconnetti la vecchia connessione prima di riutilizzare
la sua identità sullo stesso server. Gli ID sono limitati a 256 caratteri privi di
spazi bianchi o caratteri di controllo. Un greeting deve rientrare in 4096 byte e completarsi entro
`connectTimeout`.

Netron gestisce la riconnessione insieme all'handshake del peer. La riconnessione grezza del trasporto
è disabilitata per i socket che possiede, evitando cicli di ripristino in competizione. L'arresto di
Netron annulla gli handshake e le riconnessioni pendenti; i risultati tardivi vengono chiusi.

L'avvio riesce solo quando ogni trasporto server configurato è disponibile ed è stato
avviato. Se un qualsiasi listener fallisce, Netron attende che le altre factory si stabilizzino,
poi chiude tutti i listener e le connessioni create attraverso lo stesso percorso di pulizia
di `stop()`. Una factory tardiva non può lasciare un socket aperto dopo un avvio fallito.
La prontezza di WebSocket attende il listener nativo, inclusa la risoluzione dell'host e
un server HTTP esterno. Gli errori di bind fanno fallire l'avvio invece di restituire un adapter
pronto. La porta `0`, nelle opzioni o in un indirizzo `ws://host:0`, richiede al sistema operativo una porta
libera; non seleziona mai la porta predefinita del protocollo.
Una chiamata concorrente a `stop()` si unisce a quel ciclo di vita; un nuovo `start()` o `connect()` viene rifiutato
mentre la pulizia è in corso. La configurazione rimane disponibile per un nuovo tentativo.

Un errore di chiusura viene segnalato anziché essere trattato come un arresto pulito. Le altre risorse
vengono comunque rilasciate; i listener falliti restano registrati affinché `stop()` possa riprovare.
`start()` non può dichiarare la prontezza su un listener lasciato da una pulizia incompleta.
Ispeziona l'errore di avvio originale e gli eventuali errori di pulizia prima di riprovare.

Le connessioni RPC persistenti restano assegnate fino alla disconnessione. Le opzioni di dimensione del pool, pulizia per inattività
e heartbeat del pool si applicano alle connessioni di riserva non assegnate gestite direttamente
tramite `connectionManager`; non creano socket RPC aggiuntivi né espellono
un peer persistente altrimenti inattivo. Il keepalive del trasporto ne gestisce la liveness.

## TLS {#tls}

I trasporti di Netron attualmente non espongono un'opzione TLS/`tls`
integrata. Termina TLS al load balancer, all'ingress o al reverse proxy
davanti al processo — HTTP e WebSocket li attraversano senza problemi.
Per TCP tra host, eseguilo su una rete privata o tramite un tunnel.

I socket Unix non necessitano di cifratura del trasporto; il loro controllo degli accessi è
affidato ai permessi del filesystem.

## Stesso servizio, più trasporti — cosa cambia? {#same-service-multiple-transports--what-changes}

Nulla nel codice del servizio. Stessa logica di dispatch, stesso stack di
middleware, stessa mappatura degli errori. Il trasporto è invisibile al corpo del
metodo.

Alcune differenze lato client:

- **Il browser** può usare solo HTTP e WebSocket.
- **I metodi in streaming** (che restituiscono `AsyncIterable<T>`) richiedono WS, TCP
  o Unix — HTTP non supporta lo streaming.
- **Lo stato della connessione WS** persiste tra le chiamate. Le credenziali iniziali vengono
  rivalidate prima di ciascuna invocazione; revoche e cambi di ruolo non restano congelati
  al momento della connessione. HTTP autentica per singola richiesta.

## Il registro dei trasporti {#the-transport-registry}

I trasporti sono estensibili. **Ogni istanza di `Netron` possiede il proprio
registro** (`new TransportRegistry()` nel costruttore), che
registra automaticamente `tcp`, `ws`/`websocket` e `unix`. È possibile aggiungere un trasporto personalizzato
implementando l'interfaccia di trasporto e registrandolo **sull'istanza**:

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

`registerTransportServer` solleva `NotFound` se il nome non è stato
registrato prima, quindi le due chiamate devono seguire questo ordine.

Registra i trasporti personalizzati su ogni istanza Netron che li espone. L'istanza è proprietaria del proprio registro dei trasporti.

## Disponibilità dei trasporti tra i runtime {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Una nuova istanza di `Netron` dispone già di `tcp`, `ws`/`websocket` e `unix`.
**HTTP non viene mai registrato automaticamente** — registralo sull'istanza prima
di avviare un server HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Per i browser, usa [il client browser di Netron](../../frontend/netron/browser.md).

## Fallimenti HTTP e scadenze {#http-failures-and-deadlines}

Titan e il client browser decodificano gli errori HTTP attraverso lo stesso
contratto `netron-protocol`. I codici numerici, le stringhe decimali e i codici simbolici condivisi
mantengono la propria categoria nei percorsi peer, di connessione diretta e con hint per richiesta.
I simboli applicativi sconosciuti rimangono in `details.errorCode`, con lo stato di errore
HTTP come categoria. Gli header di richiesta, correlazione e tracciamento vengono preservati durante la decodifica.
Un rifiuto 401/403 non deve trasformarsi in un errore interno né in un'indisponibilità ritentabile.

La scadenza di una richiesta copre sia gli header della risposta sia il consumo del corpo. Ogni
richiesta concorrente dispone del proprio controller di cancellazione; la chiusura della connessione
annulla tutte le richieste in sospeso. Una richiesta valida inviata tramite `connection.send()`
propaga al chiamante i guasti di trasporto e i rifiuti remoti. Un timeout significa
che non è stata ricevuta conferma, non che una mutazione remota sia stata annullata.

## Anti-pattern {#anti-patterns}

- **Collegare tutti e quattro i trasporti per impostazione predefinita.** Ogni trasporto aperto
  rappresenta una porta e una superficie di attacco. Collega solo ciò che serve.
- **HTTP per i percorsi critici service-to-service.** Il costo di framing per ogni chiamata
  diventa dominante. Usa TCP o WS all'interno del cluster.
- **WebSocket per client di breve durata.** Un client di breve durata che
  si connette, esegue una chiamata e si disconnette paga ripetutamente il costo di configurazione
  della connessione. HTTP è più semplice.
- **Lasciare il limite dei pacchetti al valore predefinito di 16 MiB.** Dimensiona
  `maxPacketSize` (e `maxRequestSize` di HTTP) riducendolo a quanto richiesto effettivamente dal tuo
  contratto — questo protegge da un'amplificazione accidentale della memoria
  sui trasporti con peer non attendibili.
