---
sidebar_position: 2
id: "it/titan/netron/transports"
slug: "/it/docs/titan/netron/transports"
title: "Trasporti"
description: "HTTP, WebSocket, TCP, Unix — come scegliere e come configurare."
locale: "it"
canonicalId: "titan/netron/transports"
canonicalSha256: "fc36c063e97b8338"
---

# Trasporti {#transports}

Un trasporto è il protocollo di rete parlato da Netron. Quattro sono integrati;
ciascuno è opt-in. La stessa classe `@Service` è raggiungibile su qualsiasi
trasporto collegato, con la stessa convenzione di chiamata e lo stesso
stack di middleware.

## I quattro trasporti {#the-four-transports}

| Trasporto | Ideale per                                             | Latenza | Throughput  | Streaming |
| --------- | ------------------------------------------------------ | ------- | ----------- | --------- |
| HTTP      | Browser, integrazioni REST, ambienti con reverse-proxy | Media   | Basso–medio | No        |
| WebSocket | Sottoscrizioni browser, sessioni client persistenti    | Bassa   | Alto        | Sì        |
| TCP       | Comunicazione service-to-service dentro un cluster     | Minima  | Massimo     | Sì        |
| Unix      | Sidecar, CLI ↔ daemon, IPC locale a basso overhead     | Minima  | Massimo     | Sì        |

## Configurazione dei trasporti {#configuring-transports}

Registra i trasporti sull'istanza `Netron` dell'applicazione **prima
dell'avvio**. `registerTransportServer` salva una configurazione server;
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
trasporto, un'etichetta server e un oggetto `options` (`{ host?, port?, path?, … }`).
Vengono associati solo i trasporti che avvii. Un servizio pubblicato senza restrizioni
è raggiungibile su ciascun trasporto attivo. Limita la sua superficie remota alla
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
`ws` viene normalizzato in `websocket`. I trasporti personalizzati usano il `name` della
loro implementazione, non l'etichetta di un listener. Dichiarazioni non valide falliscono
durante la pubblicazione. Le restrizioni non avviano i listener né sostituiscono
l'autenticazione e i permessi.

Il server determina il trasporto di ingresso. Un header di richiesta o un argomento RPC
non può selezionare un'altra identità di trasporto. Chiamate HTTP e batch, chiamate a
metodi persistenti e operazioni sulle proprietà applicano tutti lo stesso confine.
Discovery, OpenAPI e le interfacce di servizi annidati restituite mostrano la superficie
corrispondente; chiamare un nome di servizio o un ID di definizione noto non aggira il
vincolo. Le chiamate fidate in-process restano operazioni locali.

Se la discovery dell'interfaccia viene negata da una restrizione sul trasporto, il client
riceve la stessa risposta di servizio non trovato prevista per un servizio sconosciuto.
Il server registra un warning con il servizio richiesto, il peer ID e il trasporto di
ingresso effettivo, così gli operatori possono distinguere una rotta negata da una
pubblicazione mancante senza rivelare un servizio privato al chiamante.

Le definizioni inoltrate portano con sé restrizioni di trasporto opzionali. Un gateway non
può ampliarle; le definizioni provenienti da publisher precedenti privi di questi campi
restano prive di restrizioni per trasporto. L'inoltro remoto richiede anche un'esplicita
[ACL del gateway](./authentication.md#forwarding-through-a-gateway).

## Quando scegliere cosa {#when-to-choose-what}

### HTTP {#http}

Scegli HTTP quando:

- I browser chiamano direttamente il tuo servizio. (Usa WebSocket solo se
  hai bisogno di streaming o sessioni di lunga durata.)
- Un reverse proxy si trova tra client e server (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 li attraversa senza configurazioni
  particolari.
- Vuoi endpoint facili da testare con curl.

Costo: overhead di framing HTTP per singola chiamata (~50–200 µs). Trascurabile per
traffico guidato da utenti; significativo per hot path service-to-service.

### WebSocket {#websocket}

Scegli WebSocket quando:

- Hai bisogno di server-push (sottoscrizioni, eventi di lunga durata).
- Hai bisogno di sessioni persistenti (setup dell'autenticazione una volta per connessione,
  riutilizzato su molte chiamate).
- Vuoi un basso overhead per chiamata da un browser.

Costo: stato della connessione sul server. WebSocket è stateful; si applica
un limite di connessioni per pod.

### TCP {#tcp}

Scegli TCP quando:

- La comunicazione è server-to-server dentro un cluster, dietro una rete privata.
- Hai bisogno della latenza più bassa possibile.
- Non ti serve un reverse proxy (TCP non attraversa la maggior parte dei proxy
  solo HTTP).

Costo: una connessione TCP persistente per coppia di peer. Le chiamate RPC vengono
multiplexate su quella connessione; non è richiesto un pool di connessioni aggiuntivo.

### Socket Unix {#unix-sockets}

Scegli Unix quando:

- Due processi sullo stesso host devono comunicare (pattern sidecar,
  CLI ↔ daemon).
- Vuoi un controllo degli accessi a livello di sistema operativo tramite i permessi del filesystem.
- Vuoi zero overhead TCP/TLS.

Limitazione: solo sullo stesso host. La CLI di Omnitron usa i socket Unix per
parlare con i supervisor locali.

## Opzioni di trasporto — comuni {#transport-options--common}

Tutti i trasporti estendono una base comune `TransportOptions`
(`netron/transport/types.ts`). I campi più utilizzati:

| Opzione             | Predefinito            | Effetto                                          |
| ------------------- | ---------------------- | ------------------------------------------------ |
| `port` / `path`     | —                      | Dove mettersi in ascolto (impostato tramite `options` del server) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interfaccia su cui effettuare il bind |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Limite massimo per un pacchetto in ingresso, verificato prima della decodifica |
| `connectTimeout`    | `10_000`               | Scadenza per l'instaurazione del trasporto e il greeting del peer, su client e server |
| `requestTimeout`    | `5_000`                | Timeout per singola richiesta                    |
| `streamTimeout`     | `30_000`               | Timeout per stream inattivo                      |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Oggetto di configurazione keepalive  |
| `compression`       | `false`                | Abilita la compressione dei messaggi             |

Le opzioni specifiche per trasporto si sovrappongono a queste:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (disabilita Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (ad es. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Non** esistono opzioni unificate `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — quei nomi non esistono; usa i nomi reali
elencati sopra.

## Condividere un budget di richieste tra HTTP e WebSocket {#share-a-request-budget-across-http-and-websocket}

Crea un limiter per processo e passa lo stesso oggetto ai listener che servono gli stessi client. Una chiave client ha un'unica finestra fissa su entrambi i trasporti. Il limiter ha inoltre una finestra fissa per tutti i client. Ogni finestra inizia alla prima richiesta accettata e si azzera dopo `windowMs`.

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

La chiave predefinita è l'indirizzo del socket remoto. Abilita `trustProxy` solo su un listener raggiungibile esclusivamente tramite un proxy fidato che sovrascrive gli header di forwarding su richieste ordinarie e upgrade. Una richiesta HTTP o un upgrade esauriti ricevono `429` e `Retry-After` in secondi. Su un WebSocket già stabilito il chiamante riceve un errore di rate-limit di Netron. Uno stream che non riesce a consegnare il frame successivo, oppure un peer che continua a inviare mentre il rifiuto è ancora pendente, si chiude con codice WebSocket 1013. Gestisci tale chiusura con un backoff limitato per la riconnessione. Una chiave presente nella `whitelist` opzionale aggira entrambi i limiti. Processi daemon separati mantengono finestre indipendenti. L'autorizzazione dei metodi continua ad applicarsi dopo l'ammissione del trasporto.

## Limiti di connessione e ciclo di vita {#connection-limits-and-lifecycle}

`Netron` applica `maxTotalConnections` (predefinito **100**) e
`maxConnectionsPerPeer` (predefinito **10**) tramite un unico connection manager. I greeting
in ingresso in attesa occupano capacità. Anche gli handle dei peer HTTP in uscita vengono conteggiati;
le richieste HTTP in ingresso usano i limiti del middleware del proprio trasporto. Configura i limiti
in base alla concorrenza di picco misurata prima di aggiornare da una build precedente in cui queste
impostazioni emettevano soltanto un warning.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` riporta le connessioni effettive, i conteggi per peer
e i totali dei byte del trasporto. Gli slot vengono rilasciati alla disconnessione, al rifiuto
dell'handshake e allo shutdown, inclusi i client che non avviano mai un server in ascolto.

Un peer ID è un'identità di instradamento, **non un'autenticazione**. I greeting in ingresso non possono
sostituire un'identità già connessa. Usa un'istanza `Netron` separata per ciascun
principal autenticato concorrente; disconnetti la vecchia connessione prima di riutilizzarne
l'identità sullo stesso server. Gli ID sono limitati a 256 caratteri senza
spazi bianchi o caratteri di controllo. Un greeting deve rientrare in 4096 byte e completarsi entro
`connectTimeout`.

Netron gestisce la riconnessione insieme all'handshake tra peer. La riconnessione grezza del trasporto
è disabilitata per i socket di sua proprietà, evitando cicli di ripristino in competizione. L'arresto di
Netron annulla gli handshake e le riconnessioni in sospeso; eventuali risultati tardivi vengono chiusi.

L'avvio riesce solo quando ogni trasporto server configurato è disponibile e si è
avviato. Se un qualsiasi listener fallisce, Netron attende che le altre factory si stabilizzino,
quindi chiude tutti i listener e le connessioni create tramite lo stesso percorso di pulizia
di `stop()`. Una factory tardiva non può lasciare un socket aperto dopo un avvio fallito.
La prontezza di WebSocket attende il listener nativo, inclusa la risoluzione dell'host e
un server HTTP esterno. Gli errori di bind fanno fallire l'avvio invece di restituire un adapter
pronto. La porta `0`, nelle opzioni o in un indirizzo `ws://host:0`, chiede al sistema operativo una porta
libera; non seleziona mai la porta predefinita del protocollo.
Un `stop()` concorrente si unisce a quel ciclo di vita; un nuovo `start()` o `connect()` viene rifiutato
mentre la pulizia è in corso. La configurazione rimane disponibile per un nuovo tentativo.

Un errore di chiusura viene segnalato anziché essere trattato come un arresto pulito. Le altre risorse
vengono comunque rilasciate; i listener falliti restano registrati così che `stop()` possa riprovare.
`start()` non può dichiararsi pronto sopra un listener lasciato da una pulizia incompleta.
Ispeziona l'errore di avvio originale ed eventuali errori di pulizia prima di riprovare.

Le connessioni RPC persistenti restano assegnate fino alla disconnessione. Dimensione del pool, pulizia per inattività
e opzioni di heartbeat del pool si applicano alle connessioni di riserva non assegnate gestite direttamente
tramite `connectionManager`; non creano socket RPC aggiuntivi né espellono
un peer persistente altrimenti inattivo. Il keepalive del trasporto ne gestisce la liveness.

## TLS {#tls}

I trasporti di Netron attualmente non espongono un'opzione TLS/`tls`
integrata. Termina TLS sul load balancer, ingress o reverse proxy
davanti al processo — HTTP e WebSocket li attraversano senza problemi.
Per TCP tra host, eseguilo su una rete privata o tramite un tunnel.

I socket Unix non necessitano di cifratura del trasporto; il loro controllo degli accessi è
affidato ai permessi del filesystem.

## Stesso servizio, trasporti multipli — cosa cambia? {#same-service-multiple-transports--what-changes}

Nulla nel codice del servizio. Stessa logica di dispatch, stesso stack
di middleware, stessa mappatura degli errori. Il trasporto è invisibile al corpo
del metodo.

Alcune differenze lato client:

- **Browser** può usare solo HTTP e WebSocket.
- **Metodi in streaming** (che restituiscono `AsyncIterable<T>`) richiedono WS, TCP
  o Unix — HTTP non supporta lo streaming.
- **Stato della connessione WS** persiste tra le chiamate. La credenziale iniziale viene
  rivalidata prima di ogni invocazione; revoche e cambi di ruolo non restano congelati
  al momento della connessione. HTTP autentica a ogni richiesta.

## Il registro dei trasporti {#the-transport-registry}

I trasporti sono estensibili tramite plugin. **Ogni istanza `Netron` possiede il proprio
registro** (`new TransportRegistry()` nel costruttore), che
registra automaticamente `tcp`, `ws`/`websocket` e `unix`. Aggiungine uno personalizzato
implementando l'interfaccia del trasporto e registrandolo **sull'istanza**:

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

`registerTransportServer` lancia `NotFound` a meno che il nome non sia stato
registrato prima, quindi l'ordine delle due chiamate è vincolante.

Registra i trasporti personalizzati su ogni istanza Netron che li serve. L'istanza possiede il proprio registro dei trasporti.

## Disponibilità dei trasporti cross-runtime {#cross-runtime-transport-availability}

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

## Errori HTTP e deadline {#http-failures-and-deadlines}

Titan e il client browser decodificano gli errori HTTP attraverso lo stesso
contratto `netron-protocol`. I codici numerici, le stringhe decimali e i codici simbolici condivisi
mantengono la propria categoria sui percorsi peer, di connessione diretta e per-request-hint.
I simboli applicativi sconosciuti rimangono in `details.errorCode`, con lo stato di errore HTTP
come categoria. Gli header di richiesta, correlazione e traccia vengono preservati durante la decodifica.
Un rifiuto 401/403 non deve trasformarsi in un errore interno né in un'interruzione ritentabile.

La deadline di una richiesta copre sia gli header di risposta sia il consumo del body. Ogni
richiesta concorrente dispone del proprio controller di cancellazione; la chiusura della connessione
annulla tutte le richieste in sospeso. Una richiesta valida inviata tramite `connection.send()`
propaga gli errori di trasporto e i rifiuti remoti al chiamante. Un timeout significa
che la conferma non è stata ricevuta, non che una mutazione remota sia stata annullata.

## Anti-pattern {#anti-patterns}

- **Esporre tutti e quattro i trasporti per impostazione predefinita.** Ogni trasporto aperto
  rappresenta una porta e una superficie di attacco. Esponi solo ciò che è necessario.
- **Usare HTTP per hot path tra servizi.** Il costo di framing per singola chiamata
  diventa dominante. Usa TCP o WS all'interno del cluster.
- **Usare WebSocket per client di breve durata.** Un client di breve durata che si
  connette, effettua una sola chiamata e si disconnette paga ripetutamente il costo di
  inizializzazione della connessione. HTTP è più semplice.
- **Lasciare il limite massimo dei pacchetti al valore predefinito di 16 MiB.** Dimensiona
  `maxPacketSize` (e `maxRequestSize` per HTTP) in base a ciò che il tuo
  contratto richiede effettivamente — protegge da amplificazioni accidentali della memoria
  sui trasporti verso peer non attendibili.
