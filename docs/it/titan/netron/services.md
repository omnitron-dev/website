---
sidebar_position: 1
id: "it/titan/netron/services"
slug: "/it/docs/titan/netron/services"
title: "Servizi"
description: "@Service, @Public, descrittori di servizio e peer."
locale: "it"
canonicalId: "titan/netron/services"
canonicalSha256: "7f4d298b51d69b57"
---

# Servizi {#services}

Un servizio Netron è una classe TypeScript che il framework associa a un
identificatore con nome e versione sulla rete (*wire*).

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

L'identificatore è `name@semver`. Insieme formano l'*identità pubblica*
del servizio, cioè ciò che i client passano a `queryInterface`.

La versione fa parte dell'identità, non è un dettaglio implementativo.
`users@1.0.0` e `users@2.0.0` sono **servizi distinti** che possono
coesistere nella stessa applicazione, esporre firme di metodi diverse
ed essere invocati da client vincolati all'una o all'altra versione.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Questo è il modo canonico per gestire il versioning delle API. I client
si vincolano alla versione per cui sono stati scritti; i server possono
eseguire più versioni affiancate finché i client non effettuano la migrazione.

## `@Public()` — esposizione opt-in {#public--opt-in-exposure}

Per impostazione predefinita, i metodi sono privati all'interno del
processo. `@Public()` ne contrassegna uno come invocabile tramite RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

Si tratta di un punto di attrito *intenzionale*. Molti framework espongono
automaticamente ogni metodo pubblico; Netron non lo fa. Il motivo è che
metodi apparentemente innocui all'interno del processo possono diventare
pericolosi se esposti (operazioni esclusivamente interne, metodi helper
che aggirano la validazione, route deprecate). `@Public()` impone una
decisione esplicita per ogni metodo.

## Descrittori di servizio {#service-descriptors}

Quando registri una classe `@Service`, Netron estrae i *metadati del
servizio*: un record costruito a partire dai design type di
`reflect-metadata`:

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

(La reflection registra i *nomi dei tipi* a runtime, non gli schemi
completi — ad esempio `Promise`, `String`, `Object`. Gli argomenti di
tipo generici vengono cancellati.)

Questi metadati sono ciò rispetto a cui risolve `queryInterface<T>()`.
Il generico `<T>` è la tua interfaccia TypeScript, fornita lato client;
la rete trasporta i metadati visti sopra.

I metadati del descrittore vengono impressi sulla classe dal decoratore
`@Service` (tramite `reflect-metadata`) e riletti quando il servizio
viene esposto. Il peer locale è raggiungibile tramite l'istanza
`Netron` in esecuzione:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

La console di Omnitron espone gli stessi metadati tramite il servizio
operatore.

## Selezione della versione di un servizio {#selecting-a-service-version}

I trasporti Netron HTTP e persistenti risolvono i nomi allo stesso modo.
Una pubblicazione esatta senza versione come `orders` ha la precedenza
su `orders@2.0.0` quando il chiamante richiede `orders`. Se non esiste
alcuna pubblicazione senza versione, una richiesta non qualificata
seleziona la versione semantica valida più alta. Una richiesta esplicita
per `orders@1.0.0` richiede quella pubblicazione esatta; non ripiega
mai su un'altra versione. L'ordine di registrazione non modifica questa
decisione. La rimozione di una pubblicazione lascia disponibili le altre
versioni. Usa versioni esplicite quando un'applicazione dipende da un
contratto di rete specifico.

## Peer {#peers}

Il modello di runtime di Netron prevede due tipi di peer:

- **`LocalPeer`** — rappresenta il processo corrente. Possiede l'insieme
  dei servizi registrati. Ce n'è uno per `Application`.
- **`RemotePeer`** — un proxy verso un altro processo. Le chiamate sul
  proxy vengono serializzate come pacchetti RPC.

Il `LocalPeer` dell'applicazione è accessibile tramite
`app.netron?.getLocalPeer()`. Raramente interagisci direttamente con
esso: il framework collega i servizi al posto tuo.

`RemotePeer` è la vista lato client. `netron.connect(address)` ne
restituisce uno; ottieni il proxy tipizzato tramite il suo metodo
`queryInterface<T>('name@version')`.

## Chiamate locali e remote — lo stesso codice {#local-vs-remote-calls--the-same-code}

Un servizio nello stesso processo è invocabile come un normale metodo,
senza alcuna RPC coinvolta:

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

Il framework rileva che `users` è un provider locale e instrada le
chiamate direttamente. Nessuna serializzazione, nessun trasporto, nessun
middleware. Lo stesso codice eseguito dall'esterno del processo passa
invece attraverso la rete.

Ciò significa che **scrivi i servizi allo stesso modo indipendentemente
da dove vengono chiamati**. L'ottimizzazione tra locale e rete è
trasparente.

## Più servizi per classe? No. {#multiple-services-per-class-no}

Una classe = un servizio = un identificatore. Se una classe contiene
metodi che appartengono a servizi diversi, dividila in due classi.

Questa scelta è intenzionale. Raggruppare metodi non correlati in un
unico servizio rende il contratto di rete meno coerente e complica il
versioning.

## Decoratori a livello di servizio {#service-level-decorators}

Oltre ai decoratori a livello di metodo, puoi applicare `@Auth` a
livello di **classe**: in tal caso copre ogni metodo `@Public` della
classe:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
@Auth({ scopes: ['orders:read'] })                    // class-level auth
class OrdersService {
  @Public() async list() { /* … */ }
  @Public() async get(id: string) { /* … */ }
  @Public()
  @Auth({ scopes: ['orders:write'] })                 // override for this method
  async create(input: CreateInput) { /* … */ }
}
```

Un `@Auth` a livello di metodo **sovrascrive** la configurazione a
livello di classe per quel metodo (usa i flag `inherit` / `override` su
`AuthConfig` per un controllo più granulare). Per consentire l'accesso
anonimo su un singolo metodo, dichiara `@Auth({ allowAnonymous: true })`.

> `@Auth` è l'unico decoratore che si combina in questo modo a livello di
> classe. `@RateLimit`, `@Cache` e le altre opzioni di `@Public` sono
> esclusivamente a livello di metodo.

## Anti-pattern {#anti-patterns}

- **Stato mutabile del servizio.** I servizi singleton sono condivisi tra
  le chiamate. Lo stato memorizzato in `this` è stato condiviso, con
  tutti i rischi di concorrenza che ciò comporta. Limita lo stato
  dell'istanza del servizio ai soli riferimenti (database, cache,
  configurazione); lo stato per chiamata appartiene alle variabili locali
  del metodo o a un contesto con scope `Request`.
- **Decorare metodi privati con `@Public`.** I metodi privati non sono
  pensati per essere chiamati dall'esterno. Se hai bisogno di un metodo
  pubblico, rinominalo e rendilo parte del contratto.
- **Mescolare identità di servizio in una sola classe.** "UsersService"
  e "AdminService" dovrebbero essere due classi distinte, anche se
  condividono degli helper. Il contratto di rete è per singola classe.
- **Omettere la versione.** `@Service('users')` lascia la versione
  **vuota** (il nome qualificato è semplicemente `users`, non
  `users@1.0.0`). È un'identità valida, ma i client risolvono `'users'`
  senza alcun vincolo di versione. Scrivi sempre la versione esplicita.
