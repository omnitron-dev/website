---
sidebar_position: 1
id: "it/titan/netron/services"
slug: "/it/docs/titan/netron/services"
title: "Servizi"
description: "@Service, @Public, descrittori dei servizi e peer."
locale: "it"
canonicalId: "titan/netron/services"
canonicalSha256: "28f576d92a033162"
---

# Servizi {#services}

Un servizio Netron è una classe TypeScript che il framework associa a un
identificatore con nome e versione sul canale di rete.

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
ed essere invocati da client fissati sull'una o sull'altra versione.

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
eseguire più versioni affiancate finché i client non vengono migrati.

## `@Public()` — esposizione esplicita {#public--opt-in-exposure}

Per impostazione predefinita, i metodi sono privati al processo.
`@Public()` contrassegna un metodo come invocabile via RPC.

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

Si tratta di un punto di attrito *intenzionale*. Molti framework
espongono automaticamente ogni metodo pubblico; Netron non lo fa. Il
motivo è che metodi del tutto innocui all'interno del processo possono
diventare pericolosi se esposti (operazioni esclusivamente interne,
metodi helper che aggirano la validazione, route deprecate). `@Public()`
impone una decisione esplicita per ogni singolo metodo.

## Descrittori dei servizi {#service-descriptors}

Quando registri una classe `@Service`, Netron estrae i *metadati del
servizio*: un record costruito a partire dai tipi di design di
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

Questi metadati sono ciò su cui risolve `queryInterface<T>()`. Il
generico `<T>` è la tua interfaccia TypeScript, fornita lato client;
sul wire viaggiano i metadati mostrati sopra.

I metadati del descrittore vengono impressi sulla classe dal
decoratore `@Service` (tramite `reflect-metadata`) e riletti quando il
servizio viene esposto. Il peer locale è raggiungibile attraverso
l'istanza `Netron` in esecuzione:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Contratti tipizzati condivisi — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Invece di ripetere nomi di stringhe e tipi generici lato client su
entrambi i lati, definisci un unico `ServiceDescriptor` condiviso in un
pacchetto di contratto usando `@omnitron-dev/netron-protocol` e passalo
a `@Service(...)` sul server e a `client.service(...)` /
`client.invoke(...)` sui client browser e React:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

All'interno di qualsiasi handler `@Public()`, chiama
`getCurrentInvocationContext()` da `@omnitron-dev/titan/netron` per
ispezionare `serviceName`, `methodName`, `requestId`, `peerId`,
`transport` e il contesto `auth` verificato della chiamata attiva,
senza dover inventare decoratori di parametro.

La console di Omnitron espone gli stessi metadati tramite il servizio
operatore.

## Selezione della versione di un servizio {#selecting-a-service-version}

I trasporti Netron HTTP e persistenti risolvono i nomi in modo identico.
Una pubblicazione esatta senza versione, come `orders`, ha la precedenza
su `orders@2.0.0` quando il chiamante richiede `orders`. Se non esiste
alcuna pubblicazione senza versione, una richiesta non qualificata
seleziona la versione semantica valida più alta. Una richiesta esplicita
per `orders@1.0.0` richiede esattamente quella pubblicazione e non
ripiega mai su un'altra versione. L'ordine di registrazione non modifica
questa decisione. La rimozione di una pubblicazione lascia disponibili
le altre versioni. Usa versioni esplicite quando un'applicazione
dipende da uno specifico contratto sul wire.

## Peer {#peers}

Il modello di runtime di Netron prevede due tipi di peer:

- **`LocalPeer`** — rappresenta il processo corrente. Possiede
  l'insieme dei servizi registrati. Ce n'è uno per `Application`.
- **`RemotePeer`** — un proxy verso un altro processo. Le chiamate sul
  proxy vengono serializzate come pacchetti RPC.

Il `LocalPeer` dell'applicazione è accessibile tramite
`app.netron?.getLocalPeer()`. Raramente ci interagisci direttamente:
è il framework a collegare i servizi per tuo conto.

`RemotePeer` rappresenta la vista lato client. `netron.connect(address)`
ne restituisce uno; ottieni il proxy tipizzato tramite il suo metodo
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

Il framework rileva che `users` è un provider locale e instrada
direttamente le chiamate. Nessuna serializzazione, nessun trasporto,
nessun middleware. Lo stesso codice eseguito dall'esterno del processo
passa invece attraverso il wire.

Ciò significa che **scrivi i servizi allo stesso modo indipendentemente
da dove vengono chiamati**. L'ottimizzazione tra chiamata locale e su
wire è completamente trasparente.

## Più servizi per classe? No. {#multiple-services-per-class-no}

Una classe = un servizio = un identificatore. Se una classe contiene
metodi che appartengono a servizi diversi, dividila in due classi.

Questa scelta è intenzionale. Raggruppare metodi non correlati in un
unico servizio rende il contratto sul wire meno coerente e complica il
versioning.

## Autorizzazione a livello di servizio vs a livello di metodo {#service-level-decorators}

`@Service` individua i campi di istanza `@Public()` dai metadati del
prototipo (`netron:public-fields`) senza istanziare la classe al momento
dell'importazione, e le sottoclassi ereditano e possono sovrascrivere i
metadati dei campi senza mutare la classe genitore. I task wire core di
Netron (`CORE_TASK_*`) sono registrati con nomi wire espliciti
(`TaskManager.addTask(fn, wireName)`), quindi la minificazione non
compromette mai il routing.

In `v0.4.46`, `@Auth(...)` è un **decoratore esclusivamente a livello di
metodo**: non compila su una dichiarazione di classe e l'autorizzatore di
metodi di Netron non legge mai i metadati `@Auth` a livello di classe
(né `AuthConfig.inherit` / `override`). Dichiara `@Auth(...)` (oppure
`@Public({ auth: ... })`) su ogni metodo `@Public()` esposto:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

Per regole predefinite valide per l'intero servizio su ogni metodo (con
eventuali override per singolo metodo tramite `methodACL.__override`),
registra una ACL di servizio su `AuthorizationManager` e abilita
`authDefaultDeny: true` in modo che qualsiasi metodo privo di policy
esplicita o ACL fallisca in modo chiuso (fail-closed). Consulta
[Autenticazione](./authentication.md#class-level-vs-method-level).

> Anche `@RateLimit`, `@Cache` e le opzioni di `@Public` sono valide
> esclusivamente a livello di metodo (e tieni presente che `@RateLimit` e
> `@Cache` da `@omnitron-dev/titan/decorators` memorizzano soltanto
> metadati — consulta [Middleware RPC](./middleware.md#per-method-policy-via-decorators)).

## Anti-pattern {#anti-patterns}

- **Stato mutabile nel servizio.** I servizi singleton sono condivisi
  tra le chiamate. Lo stato memorizzato in `this` è stato condiviso, con
  tutti i rischi di concorrenza che ciò comporta. Limita lo stato
  dell'istanza del servizio ai soli riferimenti (database, cache,
  configurazione); lo stato per singola chiamata appartiene alle
  variabili locali del metodo o a un contesto con scope `Request`.
- **Decorare metodi privati con `@Public`.** I metodi privati non sono
  pensati per essere invocati dall'esterno. Se ti serve un metodo
  pubblico, rinominalo e rendilo parte del contratto.
- **Mescolare identità di servizi nella stessa classe.** "UsersService"
  e "AdminService" dovrebbero essere due classi distinte, anche se
  condividono degli helper. Il contratto sul wire è per classe.
- **Omettere la versione.** `@Service('users')` lascia la versione
  **vuota** (il nome qualificato è semplicemente `users`, non
  `users@1.0.0`). È un'identità valida, ma in quel caso i client
  risolvono `'users'` senza alcun vincolo di versione. Specifica sempre
  la versione esplicita.
