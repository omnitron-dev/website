---
sidebar_position: 6
id: "it/titan/di/contextual-injection"
slug: "/it/docs/titan/di/contextual-injection"
title: "Iniezione contestuale"
description: "Risolvi provider diversi in base al contesto di runtime — utente corrente, ambiente, feature flag, tenant."
locale: "it"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "b6a4be3835113072"
---

# Iniezione contestuale {#contextual-injection}

L'iniezione contestuale consente a un singolo token di risolversi in **provider
diversi** a seconda del contesto di runtime — l'utente corrente, il
tenant attivo, l'ambiente o un feature flag. Stessa dipendenza,
implementazione diversa, scelta per richiesta o per scope.

L'intero sottosistema risiede in
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.47/packages/titan/src/nexus/context.ts).
È composto da quattro elementi:

- **`ContextProvider`** — un contenitore chiave/valore di valori di contesto
  (`get`/`set`/`has`/…), con ereditarietà concatenata al genitore.
- **`ContextManager`** — detiene il `ContextProvider` attivo
  (isolato per flusso asincrono tramite `AsyncLocalStorage`) e il registro
  delle strategie di risoluzione.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`;
  dato un array di provider candidati e un `ResolutionContext`, ne
  seleziona uno.
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }`;
  un provider il cui valore viene calcolato a partire dal contesto di risoluzione.

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## Quando serve {#when-you-need-it}

Tre scenari che si riducono tutti a «questa dipendenza dipende da chi
la richiede»:

1. **Multi-tenancy.** Il tenant A utilizza un backend di storage diverso
   rispetto al tenant B.
2. **Feature flag.** I nuovi utenti ottengono il nuovo processore di pagamenti;
   i vecchi utenti ottengono quello legacy.
3. **Comportamento per ruolo.** Gli amministratori vedono query con tracciamento di audit; gli utenti
   normali vedono query semplici.

Senza l'iniezione contestuale, dovresti scrivere
`if (tenant === 'X') { useA() } else { useB() }` in ogni consumer.
L'iniezione contestuale sposta la decisione all'interno del container.

## Come la risoluzione propaga il contesto {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

Vale la pena fissare subito due aspetti fondamentali di questo flusso:

1. **I valori di contesto risiedono su un `ContextProvider`, non sul
   `ContextManager`.** `ContextManager.getCurrentContext()` restituisce il
   `ContextProvider` attivo, e `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` sono tutti metodi di *quell'*oggetto
   (l'interfaccia `ContextProvider` in `nexus/context.ts`).
2. **La selezione della strategia è una chiamata esplicita.** Una strategia non viene mai eseguita
   «automaticamente» su una semplice chiamata `container.resolve(token)`. Il codice che
   dispone di più provider candidati per un token chiama
   `ContextManager.selectProvider(token, providers, resolutionContext)`,
   che scorre le strategie registrate e restituisce un singolo provider
   (`ContextManager.selectProvider`). Il campo `ResolutionContext.metadata` che legge viene
   costruito da `createResolutionContext`, che appiattisce il
   `ContextProvider` corrente in un oggetto semplice tramite `toObject()`
   (`createResolutionContext`).

I quattro elementi costitutivi:

- **`ContextProvider`** — il contenitore chiave/valore per singolo flusso.
- **`ContextKey<T>`** — chiave tipizzata per un singolo dato di contesto.
- **`ResolutionStrategy`** — mappa `(provider candidati, contesto) →
  un provider`.
- **`ContextAwareProvider`** — un provider il cui valore viene calcolato a partire
  dal contesto di risoluzione.

## Strategie integrate {#built-in-strategies}

| Strategia               | Cosa legge                         |
| ----------------------- | ---------------------------------- |
| `TenantStrategy`        | ID del tenant dal contesto         |
| `RoleBasedStrategy`     | Ruolo dell'utente corrente         |
| `EnvironmentStrategy`   | `context.metadata['environment']` (impostato tramite `ContextKeys.Environment` — non legge automaticamente `process.env.NODE_ENV`) |
| `FeatureFlagStrategy`   | Query del flag                     |

Queste strategie si compongono con il `ContextManager` per guidare la risoluzione.

## Definire una chiave di contesto {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` è un registro di chiavi predefinite utilizzate dal framework
(consulta il codice sorgente per l'insieme canonico).

## Impostare il contesto per richiesta {#setting-context-per-request}

Il `ContextManager` gestisce il registro delle strategie e il contesto
attivo. I metodi di accesso chiave/valore —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
risiedono sul **`ContextProvider`** restituito da `getCurrentContext()`,
quindi il middleware di richiesta passa attraverso il manager per impostare i valori:

`ContextManager` non viene registrato automaticamente come provider del container; registra
esplicitamente un'istanza oppure chiama `getContextManager()` da
`@omnitron-dev/titan/nexus`.

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

Per associare un contesto a un singolo flusso asincrono — in modo che richieste concorrenti non
vedano i valori reciproci — racchiudi l'handler della richiesta in
`runWithContext`. Il `ContextProvider` attivo viene memorizzato in un
frame `AsyncLocalStorage`, così ogni chiamata a `getCurrentContext()` all'interno
della callback (anche attraverso gli `await`) vede lo stesso provider
(`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Il `Container` di Nexus detiene il proprio `ContextManager` e un
> `ContextProvider` radice. `container.getContext()` restituisce tale provider e
> `container.withContext(fn)` esegue `fn` all'interno del frame di contesto del container
> (`Container.getContext` / `Container.withContext`) — utile quando colleghi
> il contesto al di fuori di un livello HTTP.

## End-to-end: selezione del provider guidata dal contesto {#end-to-end-context-driven-provider-selection}

Ecco il ciclo completo, che rispecchia il test di integrazione in
`test/nexus/context/context.spec.ts`. Popoliamo un contesto con scope di richiesta,
eseguiamo un handler al suo interno, costruiamo un `ResolutionContext` e lasciamo che
le strategie scelgano il provider giusto da un array di candidati:

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

Analizzando `ContextManager.selectProvider` passo dopo passo:

- `selectProvider` esegue uno short-circuit quando ci sono 0 o 1 candidati.
- Altrimenti itera le strategie **in ordine di registrazione**
  (`environment`, poi `feature-flag`, poi `tenant`, poi
  `role-based` per impostazione predefinita) e chiama `applies(token, ctx)` su ciascuna.
- La prima strategia il cui metodo `applies` restituisce `true` esegue
  `select(providers, ctx)`; se questo restituisce un provider truthy,
  vince. Qui `EnvironmentStrategy.applies` è vero (i metadati contengono
  `environment`) e il suo `select` trova corrispondenza con `provider.environment ===
  'production'`.
- Se nessuna strategia si applica (o nessuna seleziona un provider), ripiega su
  `providers[0]`.

Poiché `environment` è registrata per prima, ha la precedenza su
`tenant` quando entrambe potrebbero corrispondere — l'ordine di registrazione funge da criterio di spareggio.

## Creare un provider consapevole del contesto {#building-a-context-aware-provider}

`createContextAwareProvider` è un helper identità sull'interfaccia
`ContextAwareProvider` — `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` in `nexus/context.ts`). Restituisce il proprio argomento invariato; il suo unico scopo
è fornire la struttura tipizzata. La callback `provide` riceve il
`ResolutionContext` attivo e restituisce il valore (o una Promise di esso);
il metodo opzionale `canProvide` consente a un provider di escludersi da un contesto:

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

Tutta la logica condizionale risiede all'interno di `provide`; leggi ciò di cui hai bisogno da
`context.metadata`, che `createResolutionContext` ha popolato dal
`ContextProvider` corrente tramite `toObject()` — quindi una chiave impostata come
`ContextKeys.Tenant` (nome `'tenant'`) è leggibile in
`context.metadata['tenant']`.

Questo è un meccanismo **distinto** rispetto a `ResolutionStrategy`. Un
provider consapevole del contesto calcola *un singolo* valore a partire dal contesto;
le strategie *scelgono tra più* provider predefiniti. Usa un
provider consapevole del contesto quando il valore è economico da calcolare inline; usa
le strategie (+ `selectProvider`) quando hai più implementazioni concrete
tra cui scegliere.

## Composizione con gli scope {#composition-with-scopes}

I provider contestuali vivono solitamente nello scope `Request` — il contesto
varia per richiesta, quindi dovrebbe farlo anche la risoluzione. Un provider
contestuale `Singleton` verrebbe risolto una sola volta e metterebbe in cache il risultato,
vanificandone lo scopo.

| Scope         | Comportamento con l'iniezione contestuale                     |
| ------------- | ------------------------------------------------------------- |
| `Singleton`   | La strategia viene eseguita una sola volta alla prima risoluzione; risultato in cache per sempre |
| `Request`     | La strategia viene eseguita una volta per richiesta; risultato in cache per la richiesta |
| `Transient`   | La strategia viene eseguita a ogni risoluzione                |

`Request` è quasi sempre la risposta giusta. (Questo presuppone che tu abbia
collegato `selectProvider`/`provide` in una factory registrata con tale
scope — lo scope determina la frequenza con cui tale factory viene rieseguita, e la
factory è il punto in cui viene invocata la strategia o il metodo `provide` consapevole del contesto.)

## Decoratore `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` è un decoratore di **parametro** che contrassegna un
parametro di costruttore (o di metodo) per ricevere un singolo **valore**
di contesto, identificato dalla sua `ContextKey` — non inietta il
`ContextManager`:

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

Sotto il cofano il decoratore registra soltanto metadati: scrive la chiave
in una mappa `context:inject` indicizzata per indice del parametro, tramite
`Reflect.defineMetadata('context:inject', …)` (il decoratore `InjectContext`).
Né `container.resolve()` né alcun livello di servizio Titan integrato legge attualmente
in modo automatico i metadati `'context:inject'` — leggili nella tua
factory o nel tuo resolver personalizzato, oppure chiama direttamente `getContextManager().getCurrentContext().get(key)`.

Usalo con parsimonia. Portare il contesto nel codice di business sfuma il confine
che l'iniezione contestuale intende tracciare: idealmente un servizio
riceve l'*implementazione* corretta e non ispeziona mai direttamente il
contesto.

## Strategie personalizzate {#custom-strategies}

Implementa `ResolutionStrategy` — `{ name, applies(token, ctx), select(providers, ctx) }`
— e registrala con `contextManager.registerStrategy(...)`:

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select` riceve l'**array** dei provider candidati e il
`ResolutionContext`, e restituisce il provider scelto. `applies` determina
se la strategia debba essere eseguita per un determinato token/contesto.

`registerStrategy` indicizza le strategie per `name`, quindi registrare una
strategia il cui nome corrisponde a una strategia integrata la sostituisce; usa un nome
nuovo per aggiungerla accanto a quelle predefinite, oppure `unregisterStrategy('environment')`
per rimuovere una strategia integrata. Le strategie appena registrate vengono accodate, quindi
vengono consultate *dopo* le quattro predefinite — l'ordine è importante perché vince
la prima strategia per cui `applies` restituisce true e che ritorna un provider
(registrazione della strategia e `selectProvider`).

## Anti-pattern {#anti-patterns}

- **Usare il contesto per decisioni statiche.** Se «quale storage usare» viene
  deciso all'avvio, usa un provider normale (oppure
  `EnvironmentStrategy` al momento della registrazione). L'iniezione contestuale aggiunge
  un costo a runtime.
- **Leggere il contesto manualmente dentro i servizi.** Lo scopo
  dell'iniezione contestuale è spostare la decisione in una strategia o in un
  provider consapevole del contesto, non nella logica di business.
- **Dimenticare di impostare il contesto.** Una strategia che legge `tenant` da un
  contesto mai impostato non ha nulla su cui fare corrispondenza, quindi
  `selectProvider` ripiega su `providers[0]`. Assicurati che il middleware
  che imposta il contesto venga eseguito (all'interno di `runWithContext`) prima che avvenga la
  selezione.
- **Strategia con effetti collaterali.** Le strategie vengono interrogate durante la
  risoluzione; dovrebbero essere funzioni pure del contesto.
