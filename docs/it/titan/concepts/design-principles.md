---
sidebar_position: 1
id: "it/titan/concepts/design-principles"
slug: "/it/docs/titan/concepts/design-principles"
title: "Principi di progettazione"
description: "Le sette decisioni ingegneristiche che modellano ogni API in Titan."
locale: "it"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "c26af7e112795a5f"
---

# Principi di progettazione {#design-principles}

Ogni framework si fonda su alcune decisioni portanti. Titan ne ha sette. Non
sono negoziabili all'interno del framework: rappresentano il modo in cui è stato
progettato, il motivo per cui le API hanno questa forma e ciò che cambia quando
ci costruisci sopra.

## 1. Esplicitezza al posto della magia {#1-explicitness-over-magic}

Registra esplicitamente i provider e gli import dell'applicazione:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Alcune API utilizzano anche discovery e convenzioni: i decoratori di
scheduling ed eventi scansionano i provider registrati, la discovery dei moduli
può caricare percorsi configurati e determinati decoratori di metodo leggono
campi d'istanza convenzionali o un fallback di contesto. Verifica il contratto
di wiring di ciascun decoratore invece di dare per scontato che l'iniezione
tramite costruttore sia l'unica fonte di una dipendenza.

## 2. Paga solo per ciò che usi {#2-pay-only-for-what-you-use}

I moduli Titan sono pacchetti workspace separati, ma il core di Titan dipende
già da Pino, Zod, supporto WebSocket e altre librerie runtime. Config e Logger
vengono caricati per impostazione predefinita, a meno che i moduli core non
siano disabilitati. Un'integrazione inutilizzata può evitare l'inizializzazione
senza rimuovere il proprio pacchetto dal grafo di installazione.

Usa l'[inventario delle dipendenze dei moduli](../modules/module-map.mdx#install-footprint)
e i manifest dei pacchetti per comprendere il costo di installazione. La sola
separazione dei pacchetti non determina un footprint runtime inferiore né una
compatibilità di versione indipendente.

## 3. Le stesse primitive gestiscono il sistema {#3-the-same-primitives-operate-the-system}

Omnitron si basa sul ciclo di vita di Titan, sulla DI e su Netron RPC. La CLI
e la Console utilizzano i servizi daemon pubblicati. I servizi Titan standalone
necessitano comunque del proprio wiring, autenticazione e strumentazione; non
acquisiscono il server HTTP delle metriche del daemon né i bridge
dell'orchestratore semplicemente importando un modulo.

Health RPC e probe HTTP sono entry point diversi. Traccia la route effettiva o
il metodo di servizio utilizzato da un operatore prima di attribuirne il
comportamento a un modulo.

## 4. Il contratto è un tipo TypeScript {#4-the-contract-is-a-typescript-type}

Il contratto di trasmissione tra il server e qualsiasi chiamante — browser,
mobile, service-to-service, CLI — è **l'interfaccia di servizio TypeScript
stessa**. Non c'è alcun passaggio di codegen. Nessuna specifica OpenAPI da
mantenere sincronizzata. Nessuna compilazione protobuf.

```typescript
// Server — the contract is the class.
@Service('users@1.0.0')
export class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { … }
}

// Client — the same type, imported from a shared package.
const users = await client.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
//    ^? User | null   — the *server's* return type
```

Una modifica della firma sul server fa fallire la build su ogni chiamante nella
stessa invocazione di `tsc`. Il disallineamento è un errore di compilazione, non
un avviso di emergenza alle 3 di notte in produzione.

## 5. Gli errori sono valori {#5-errors-are-values}

I metodi di servizio che possono fallire lanciano errori tipizzati
(`TitanError` e le sue sottoclassi), ciascuno dotato di uno stato in stile HTTP,
un payload `details` strutturato e un `code` stabile. Il client riceve lo
stesso errore tipizzato con lo stesso payload.

```typescript
// Server — typed failure.
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

class Users {
  @Public()
  async findById(id: string): Promise<User> {
    const user = await usersRepo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }
}

// Client — discriminate by code (or by class for AuthError /
// PermissionError / RateLimitError subclasses).
try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    /* handle */
  }
}
```

Sul trasporto **HTTP**, le istanze `Error` native che emergono dal tuo codice
vengono convertite tramite `toTitanError` in `ErrorCode.INTERNAL_ERROR` (stato
`500`) e registrate nei log sul server. Sui **trasporti Netron binari**
(WebSocket, TCP, Unix), le sottoclassi standard di `Error` vengono
serializzate tramite msgpack ext `126` mantenendo intatti l'identità della
classe e il messaggio (gli stack trace vengono omessi per impostazione
predefinita). Lancia istanze esplicite di `TitanError` con messaggi
intenzionali per gli errori destinati al client, anziché lasciare che messaggi
`Error` grezzi attraversino la rete.

## 6. Il ciclo di vita è osservabile {#6-lifecycle-is-observable}

I provider dichiarano `onInit` e `onDestroy` (oppure `@PostConstruct` /
`@PreDestroy`), mentre le classi `@Module` dichiarano `onStart(app)` e
`onStop(app)`. Titan esegue l'avvio e l'arresto dei moduli in ordine di
dipendenza / dipendenza inversa ed elimina le istanze dei provider DI prima
del teardown dei moduli. Un errore in fase di avvio interrompe la transizione ed
esegue il rollback dei moduli già avviati, in modo che non esista uno stato di
esecuzione "inizializzato a metà".

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnDestroy {
  async onInit() { await this.cache.warm(); }
  async onDestroy() { await this.queue.flush(); }
}
```

Lo shutdown esegue gli hook del ciclo di vita in ordine inverso con un watchdog
globale `gracefulShutdownTimeout`. Un'uscita forzata garantisce l'assenza di
processi zombie.

## 7. Il container è l'unica fonte di verità {#7-the-container-is-the-single-source-of-truth}

Ogni oggetto gestito da Titan appartiene al container Nexus. Il container
risolve le dipendenze, gestisce gli scope, applica i middleware e attiva gli
hook del ciclo di vita. Tre corollari:

- **Nessun globale.** Un "servizio globale" è un provider con scope singleton
  nel container.
- **Nessuna perdita di istanze.** I test istanziano un nuovo container per
  ciascun test; nulla viene mantenuto tra un test e l'altro.
- **Un unico punto in cui guardare.** Quando chiedi "cosa contiene questa app?",
  la risposta è "tutto ciò che il container contiene, nella topologia
  dichiarata dai moduli."

## La forma prodotta da queste decisioni {#the-shape-these-decisions-produce}

Un'app Titan, vista dall'esterno, è:

- Un singolo oggetto `Application` che possiede tutto.
- Un albero di moduli con import / export / provider dichiarati.
- Un insieme di servizi esposti su Netron.
- Un insieme di moduli opzionali dell'ecosistema (config, logger, db, cache, ecc.).
- Zero stato ambientale.

Un'app Titan, vista dall'interno di un metodo di servizio, è:

- `this` è l'istanza del servizio, con le proprie dipendenze iniettate tramite
  costruttore.
- Gli argomenti di input vengono validati automaticamente quando un `@Contract`
  a livello di classe è dichiarato sopra `@Service` (oppure tramite validazione
  completa di input/output con `ValidationMiddleware`).
- Quando configurato nel middleware di ingress (`extractTraceparent` +
  `withTrace`), un contesto di trace W3C rimane associato allo scope asincrono
  corrente tramite `@omnitron-dev/titan/tracing`.
- Il logging strutturato viene iniettato tramite `LOGGER_TOKEN` (`ILogger`) o
  `@Logger()`.
- Gli errori lanciati diventano risposte strutturate sulla rete (`TitanError` su
  tutti i trasporti; HTTP incapsula i semplici `Error` come `500 INTERNAL_ERROR`).

Questo è l'intero framework. Continua a leggere per scoprire i meccanismi interni.
