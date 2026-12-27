---
sidebar_position: 1
id: "it/titan/concepts/design-principles"
slug: "/it/docs/titan/concepts/design-principles"
title: "Principi di progettazione"
description: "Le sette decisioni ingegneristiche che plasmano ogni API in Titan."
locale: "it"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "f03494cb9d62041c"
---

# Principi di progettazione {#design-principles}

Ogni framework si fonda su alcune decisioni portanti. Titan ne ha sette. Non sono
negoziabili all'interno del framework: definiscono il modo in cui è stato
progettato, il motivo per cui le API hanno questa forma e ciò che cambia quando
sviluppi sopra di esso.

## 1. Esplicitezza al posto della magia {#1-explicitness-over-magic}

Registra esplicitamente i provider e gli import dell'applicazione:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Alcune API utilizzano anche meccanismi di discovery e convenzioni: i decoratori di
scheduler/eventi eseguono la scansione dei provider registrati, il module discovery
può caricare percorsi configurati e determinati decoratori di metodo leggono campi
di istanza convenzionali o un fallback ambientale. Esamina il contratto di cablaggio
di ogni decoratore invece di dare per scontato che l'iniezione tramite costruttore
sia l'unica fonte di una dipendenza.

## 2. Paga solo per ciò che usi {#2-pay-only-for-what-you-use}

I moduli di Titan sono pacchetti workspace separati, ma il core di Titan dipende già
da Pino, Zod, dal supporto WebSocket e da altre librerie di runtime. Config e Logger
vengono caricati per impostazione predefinita, a meno che i moduli core non vengano
disabilitati. Un'integrazione inutilizzata può evitare l'inizializzazione senza
rimuovere il proprio pacchetto dal grafo di installazione.

Consulta l'[inventario delle dipendenze dei moduli](../modules/module-map.mdx#install-footprint)
e i manifest dei pacchetti per comprendere il costo di installazione. La sola
separazione dei pacchetti non garantisce un footprint di runtime ridotto né una
compatibilità di versione indipendente.

## 3. Le stesse primitive governano il sistema {#3-the-same-primitives-operate-the-system}

Omnitron si basa sul ciclo di vita, sulla DI di Titan e su Netron RPC. La CLI e la
Console utilizzano i servizi esposti dal daemon. I servizi Titan standalone necessitano
comunque del proprio cablaggio, della propria autenticazione e della propria
strumentazione; importare un modulo non conferisce loro automaticamente il server
HTTP delle metriche del daemon né i bridge dell'orchestratore.

Le chiamate RPC di health e i probe HTTP sono punti di ingresso differenti. Traccia
la rotta effettiva o il metodo di servizio utilizzato da un operatore prima di
attribuirne il comportamento a un modulo.

## 4. Il contratto è un tipo TypeScript {#4-the-contract-is-a-typescript-type}

Il contratto di rete tra il server e qualsiasi chiamante — browser, mobile,
service-to-service, CLI — è l'**interfaccia TypeScript del servizio stessa**. Non
c'è alcun passaggio di generazione del codice. Nessuna specifica OpenAPI da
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

Una modifica alla firma sul server fa fallire la build su ogni chiamante nella
stessa invocazione di `tsc`. Il disallineamento è un errore di compilazione, non
un allarme in produzione alle 3 di notte.

## 5. Gli errori sono valori {#5-errors-are-values}

I metodi di servizio che possono fallire lanciano errori tipizzati (`TitanError` e
le sue sottoclassi), ciascuno dotato di uno stato in stile HTTP, un payload
`details` strutturato e un `code` stabile. Il client riceve lo stesso errore
tipizzato con il medesimo payload.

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

Le istanze native di `Error` che si propagano dal tuo codice vengono incapsulate
con `ErrorCode.INTERNAL_ERROR` (stato 500) e registrate nei log del server con lo
stack originale. Il client non riceve mai un 500 opaco privo di struttura.

## 6. Il ciclo di vita è osservabile {#6-lifecycle-is-observable}

Ogni servizio può dichiarare `onInit`, `onStart`, `onStop`, `onDestroy`. Il
container li invoca in **ordine di dipendenza**: i servizi con più dipendenze
vengono inizializzati dopo le rispettive dipendenze e arrestati prima di esse. Un
fallimento in qualsiasi fase interrompe la transizione corrispondente con un errore
tipizzato. Non esiste alcuno stato "semi-inizializzato" in cui alcuni servizi sono
pronti e altri no.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnStop {
  async onInit() { await this.cache.warm(); }
  async onStop() { await this.queue.flush(); }
}
```

Lo shutdown esegue gli hook del ciclo di vita in ordine inverso con un watchdog
globale `gracefulShutdownTimeout`. Un'uscita forzata garantisce l'assenza di
processi zombie.

## 7. Il container è l'unica fonte di verità {#7-the-container-is-the-single-source-of-truth}

Ogni oggetto gestito da Titan appartiene al container Nexus. Il container risolve le
dipendenze, gestisce gli scope, applica i middleware ed esegue gli hook del ciclo di
vita. Ne derivano tre corollari:

- **Nessuna variabile globale.** Un "servizio globale" è un provider con scope
  singleton all'interno del container.
- **Nessun leak tra istanze.** I test istanziano un nuovo container per ciascun
  test; nulla viene condiviso tra l'uno e l'altro.
- **Un unico punto di riferimento.** Alla domanda "cosa contiene questa app?", la
  risposta è "tutto ciò che il container custodisce, nella topologia dichiarata dai
  moduli."

## La forma prodotta da queste decisioni {#the-shape-these-decisions-produce}

Un'app Titan, vista dall'esterno, è:

- Un singolo oggetto `Application` che possiede tutto.
- Un albero di moduli con import / export / provider dichiarati.
- Un insieme di servizi esposti su Netron.
- Un insieme di moduli opzionali dell'ecosistema (config, logger, db, cache, ecc.).
- Zero stato ambientale.

Un'app Titan, vista dall'interno di un metodo di servizio, è:

- `this` è l'istanza del servizio, con le sue dipendenze iniettate tramite costruttore.
- I parametri del metodo vengono validati rispetto allo schema che hai dichiarato.
- Il contesto di trace è associato allo scope asincrono corrente.
- Il logger accessibile tramite `this.logger` è associato al nome del servizio.
- Gli errori lanciati diventano risposte tipizzate sul canale di rete.

Questo è l'intero framework. Prosegui la lettura per scoprirne i meccanismi.
