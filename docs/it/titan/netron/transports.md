---
sidebar_position: 2
id: "it/titan/netron/transports"
slug: "/it/docs/titan/netron/transports"
title: "Trasporti"
description: "HTTP, WebSocket, TCP, Unix — come scegliere e come configurare."
locale: "it"
canonicalId: "titan/netron/transports"
canonicalSha256: "98f84a6370ebdf1d"
---

# Trasporti {#transports}

Un trasporto è il protocollo di rete parlato da Netron. Quattro sono integrati;
ciascuno è opt-in. La stessa classe `@Service` è raggiungibile su qualsiasi
trasporto associato, con la stessa convenzione di chiamata e lo stesso
stack di middleware.

## I quattro trasporti {#the-four-transports}

| Trasporto  | Ideale per                                            | Latenza | Throughput | Streaming |
| ---------- | ----------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | Browser, integrazioni REST, ambienti con reverse proxy | Media   | Basso–medio | No        |
| WebSocket  | Sottoscrizioni dal browser, sessioni client persistenti | Bassa   | Alto       | Sì        |
| TCP        | Comunicazione tra servizi all'interno di un cluster   | Minima  | Massimo    | Sì        |
| Unix       | Sidecar, CLI ↔ daemon, IPC locale a basso overhead    | Minima  | Massimo    | Sì        |

## Configurare i trasporti {#configuring-transports}

Registra i trasporti sull'istanza `Netron` dell'applicazione **prima
dell'avvio**. `registerTransportServer` salva una configurazione del server;
`app.start()` avvia i listener registrati:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node; HTTP must be
// registered explicitly.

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

La superficie effettiva è l'intersezione delle restrizioni del servizio e del membro.
Omettere `transports` non aggiunge alcuna restrizione; `[]` nega tutti i trasporti remoti.
`ws` viene normalizzato in `websocket`. I trasporti personalizzati usano il `name`
della propria implementazione, non un'etichetta di listener. Dichiarazioni non valide
falliscono durante la pubblicazione. Le restrizioni non avviano listener né sostituiscono
autenticazione e permessi.

È il server a determinare il trasporto di ingresso. Un header di richiesta o un argomento RPC
non può selezionare un'altra identità di trasporto. Chiamate HTTP e batch, chiamate a metodi
persistenti e operazioni su proprietà applicano tutti lo stesso confine. Discovery,
OpenAPI e le interfacce dei servizi annidati restituiti mostrano la superficie corrispondente;
chiamare un nome di servizio noto o un ID di definizione non aggira la restrizione. Le chiamate
in-process attendibili restano operazioni locali.

Se la discovery dell'interfaccia viene negata da una restrizione di trasporto, il client riceve
la stessa risposta di servizio non trovato prevista per un servizio sconosciuto. Il server registra
un avviso con il servizio richiesto, l'ID del peer e il trasporto di ingresso effettivo, così
gli operatori possono distinguere una rotta negata da una pubblicazione mancante senza
rivelare un servizio privato al chiamante.

Le definizioni inoltrate portano con sé restrizioni di trasporto opzionali. Un gateway non può
ampliarle; le definizioni provenienti da publisher più vecchi privi di questi campi restano
senza restrizioni per trasporto. L'inoltro remoto richiede inoltre una
[ACL del gateway](./authentication.md#forwarding-through-a-gateway) esplicita.

## Quando scegliere cosa {#when-to-choose-what}

### HTTP {#http}

Scegli HTTP quando:

- I browser chiamano direttamente il tuo servizio. (Usa WebSocket solo se hai
  bisogno di streaming o sessioni a lunga durata.)
- Un reverse proxy si trova tra client e server (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 li attraversa senza configurazioni
  particolari.
- Vuoi endpoint facili da debuggare con curl.

Costo: overhead di framing HTTP per singola chiamata (~50–200 µs). Trascurabile per
traffico guidato da utenti umani; significativo per i percorsi critici service-to-service.

### WebSocket {#websocket}

Scegli WebSocket quando:

- Hai bisogno di server-push (sottoscrizioni, eventi a lunga durata).
- Hai bisogno di sessioni persistenti (autenticazione impostata una volta per connessione,
  riutilizzata su molte chiamate).
- Vuoi un basso overhead per chiamata da un browser.

Costo: stato della connessione sul server. WebSocket è stateful; si applica un
limite di connessioni per pod.

### TCP {#tcp}

Scegli TCP quando:

- Comunichi server-to-server dentro un cluster, dietro una rete privata.
- Hai bisogno della latenza più bassa possibile.
- Non hai bisogno di un reverse proxy (TCP non attraversa la maggior parte dei
  proxy solo HTTP).

Costo: una connessione TCP persistente per coppia di peer. Le chiamate RPC sono multiplexate su
quella connessione; non è necessario un connection pool aggiuntivo.

### Socket Unix {#unix-sockets}

Scegli Unix quando:

- Due processi sullo stesso host devono comunicare (pattern sidecar,
  CLI ↔ daemon).
- Vuoi controllo degli accessi a livello di sistema operativo tramite permessi del filesystem.
- Vuoi zero overhead TCP/TLS.

Limitazione: solo sullo stesso host. La CLI di Omnitron usa i socket Unix per
parlare con i supervisor locali.

## Opzioni di trasporto — comuni {#transport-options--common}

Tutti i trasporti estendono una base condivisa `TransportOptions`
(`netron/transport/types.ts`). I campi più usati:

| Opzione             | Predefinito            | Effetto                                         |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Dove mettersi in ascolto (impostato tramite `options` del server) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interfaccia su cui effettuare il bind |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Limite massimo rigido per un pacchetto in ingresso, verificato prima della decodifica |
| `connectTimeout`    | `10_000`               | Scadenza per l'instaurazione del trasporto e il greeting tra peer, su client e server |
| `requestTimeout`    | `5_000`                | Timeout per singola richiesta                   |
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

**Non** esiste un'opzione unificata `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — quei nomi non esistono; usa quelli reali
elencati sopra.

## Condividere un budget di richieste tra HTTP e WebSocket {#share-a-request-budget-across-http-and-websocket}

Crea un limiter per processo e passa lo stesso oggetto ai listener che servono gli stessi client. Una chiave client ha una sola finestra fissa condivisa tra entrambi i trasporti. Il limiter ha anche una finestra fissa globale per tutti i client. Ogni finestra inizia alla prima richiesta accettata e si azzera dopo `windowMs`.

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

HTTP riserva un'unità prima di leggere il body. Un batch di N chiamate richiede altre N−1 unità prima che venga eseguito il primo handler. Se il batch supera la quota residua, la richiesta in ingresso viene comunque conteggiata e nessun handler viene eseguito. Aprire un WebSocket e avviare una chiamata o un task consumano ciascuno un'unità. Le risposte alle richieste già in corso possono completarsi quando la finestra è esaurita.

La chiave predefinita è l'indirizzo remoto del socket. Abilita `trustProxy` solo su un listener raggiungibile esclusivamente attraverso un proxy attendibile che sovrascrive gli header di inoltro sulle richieste ordinarie e sugli upgrade. Una richiesta HTTP o un upgrade che esaurisce il budget riceve `429` e `Retry-After` in secondi. Su un WebSocket già stabilito il chiamante riceve un errore di rate limit di Netron. Uno stream che non può consegnare il frame successivo, o un peer che continua a inviare mentre il rifiuto è ancora in sospeso, si chiude con il codice WebSocket 1013. Gestisci quella chiusura con un backoff limitato sui tentativi di riconnessione. Una chiave presente nella `whitelist` opzionale aggira entrambi i limiti. Processi daemon separati mantengono finestre indipendenti. L'autorizzazione dei metodi si applica comunque dopo l'ammissione al trasporto.

## Limiti di connessione e ciclo di vita {#connection-limits-and-lifecycle}

`Netron` applica `maxTotalConnections` (predefinito **100**) e
`maxConnectionsPerPeer` (predefinito **10**) tramite un unico connection manager. I greeting
in ingresso in attesa occupano capacità. Anche gli handle peer HTTP in uscita vengono conteggiati;
le richieste HTTP in ingresso usano i limiti del proprio middleware di trasporto. Configura i limiti
in base alla concorrenza di picco misurata prima di aggiornare da una build precedente in cui queste
impostazioni emettevano soltanto un avviso.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` restituisce le connessioni effettive, i conteggi per peer
e i totali di byte del trasporto. Gli slot vengono rilasciati alla disconnessione, al rifiuto
dell'handshake e allo shutdown, inclusi i client che non avviano mai un server in ascolto.

Un ID peer è un'identità di routing, **non autenticazione**. I greeting in ingresso non possono
sostituire un'identità già connessa. Usa un'istanza `Netron` separata per ciascun
principal autenticato concorrente; disconnetti la vecchia connessione prima di riutilizzarne
l'identità sullo stesso server. Gli ID sono limitati a 256 caratteri senza
spazi bianchi o caratteri di controllo. Un greeting deve rientrare in 4096 byte e completarsi entro
`connectTimeout`.

Netron gestisce il reconnect insieme all'handshake tra peer. Il reconnect del trasporto raw
è disabilitato per i socket di sua proprietà, evitando loop di ripristino concorrenti. Fermare
Netron annulla gli handshake e i reconnect in sospeso; i risultati tardivi vengono chiusi.

L'avvio riesce solo quando ogni trasporto server configurato è disponibile ed è stato
avviato. Se un qualsiasi listener fallisce, Netron attende che le altre factory si completino,
quindi chiude tutti i listener e le connessioni create seguendo lo stesso percorso di pulizia
di `stop()`. Una factory tardiva non può lasciare un socket aperto dopo un avvio fallito.
La disponibilità di WebSocket attende il listener nativo, inclusa la risoluzione dell'host e
un server HTTP esterno. Gli errori di bind fanno fallire l'avvio invece di restituire un adapter
pronto. La porta `0`, nelle opzioni o in un indirizzo `ws://host:0`, chiede al sistema operativo una porta
libera; non seleziona mai la porta predefinita del protocollo.
Un `stop()` concorrente si unisce a quel ciclo di vita; un nuovo `start()` o `connect()` viene rifiutato
mentre la pulizia è in corso. La configurazione resta disponibile per un nuovo tentativo.

Un errore in fase di chiusura viene segnalato invece di essere trattato come uno stop pulito. Le altre risorse
vengono comunque rilasciate; i listener falliti restano registrati così che `stop()` possa riprovare.
`start()` non può dichiararsi pronto sopra un listener lasciato da una pulizia incompleta.
Ispeziona l'errore di avvio originale ed eventuali errori di pulizia prima di riprovare.

Le connessioni RPC persistenti restano assegnate fino alla disconnessione. Le opzioni relative a dimensione del pool, pulizia per inattività
e heartbeat del pool si applicano alle connessioni di riserva non assegnate gestite direttamente
tramite `connectionManager`; non creano socket RPC aggiuntivi né rimuovono
un peer persistente altrimenti inattivo. Il keepalive del trasporto ne gestisce la liveness.

## TLS {#tls}

I trasporti di Netron attualmente non espongono un'opzione TLS/`tls`
integrata. Termina TLS sul load balancer, sull'ingress o sul reverse proxy
davanti al processo — HTTP e WebSocket li attraversano senza problemi.
Per TCP tra host, eseguilo su una rete privata o tramite un tunnel.

I socket Unix non necessitano di cifratura del trasporto; il loro controllo degli accessi è affidato ai
permessi del filesystem.

## Stesso servizio, più trasporti — cosa cambia? {#same-service-multiple-transports--what-changes}

Nulla nel codice del servizio. Stessa logica di dispatch, stesso stack di
middleware, stessa mappatura degli errori. Il trasporto è invisibile al corpo del
metodo.

Alcune differenze lato client:

- **Il browser** può usare solo HTTP e WebSocket.
- **I metodi in streaming** (che restituiscono `AsyncIterable<T>`) richiedono WS, TCP
  o Unix — HTTP non supporta lo streaming.
- **Lo stato della connessione WS** persiste tra le chiamate. La credenziale iniziale viene
  rivalidata prima di ogni invocazione; revoche e modifiche ai ruoli non restano congelate
  al momento della connessione. HTTP autentica a ogni richiesta.

## Il registro dei trasporti {#the-transport-registry}

I trasporti sono estensibili tramite plugin. **Ogni istanza `Netron` possiede il proprio
registro** (`new TransportRegistry()` nel costruttore), che
registra automaticamente `tcp`, `ws`/`websocket` e `unix`. Aggiungi il tuo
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

`registerTransportServer` lancia `NotFound` se il nome non è stato
registrato prima, quindi l'ordine delle due chiamate è vincolante.

Registra i trasporti personalizzati su ogni istanza Netron che li serve. L'istanza possiede il proprio registro dei trasporti.

## Disponibilità dei transport cross-runtime {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Una nuova istanza di `Netron` include già `tcp`, `ws`/`websocket` e `unix`.
**HTTP non viene mai registrato automaticamente** — registralo sull'istanza prima di
avviare un server HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Per i browser, utilizza [il client browser Netron](../../frontend/netron/browser.md).

## Errori HTTP e deadline {#http-failures-and-deadlines}

Titan e il client browser decodificano gli errori HTTP attraverso lo stesso
contratto `netron-protocol`. I codici numerici, in stringa decimale e simbolici condivisi
mantengono la propria categoria sui percorsi relativi a peer, connessione diretta e hint per richiesta.
I simboli applicativi sconosciuti rimangono in `details.errorCode`, con lo status di errore
HTTP come categoria. Gli header di richiesta, correlazione e tracciamento vengono preservati durante la decodifica.
Un rifiuto 401/403 non deve trasformarsi in un errore interno o in un disservizio ritentabile.

La deadline di una richiesta copre sia gli header di risposta sia il consumo del body. Ogni
richiesta concorrente ha il proprio controller di cancellazione; la chiusura della connessione
annulla tutte le richieste in sospeso. Una richiesta valida inviata tramite `connection.send()`
propaga al chiamante gli errori di trasporto e i rifiuti remoti. Un timeout indica
che la conferma non è stata ricevuta, non che una mutazione remota sia stata annullata.

## Anti-pattern {#anti-patterns}

- **Esporre tutti e quattro i transport per impostazione predefinita.** Ogni transport aperto
  è una porta e una superficie di attacco. Esponi solo ciò che è necessario.
- **HTTP per hot path da servizio a servizio.** Il costo di framing per chiamata
  domina. Usa TCP o WS all'interno del cluster.
- **WebSocket per client a breve durata.** Un client a breve durata che
  si connette, esegue una chiamata e si disconnette paga continuamente il costo
  di instaurazione della connessione. HTTP è più semplice.
- **Lasciare il limite dei pacchetti al valore predefinito di 16 MiB.** Dimensiona
  `maxPacketSize` (e `maxRequestSize` per HTTP) in base a ciò di cui il tuo
  contratto ha effettivamente bisogno — protegge dall'amplificazione accidentale
  della memoria sui transport con peer non attendibili.
