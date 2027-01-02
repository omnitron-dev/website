---
sidebar_position: 2
id: "it/titan/di/providers"
slug: "/it/docs/titan/di/providers"
title: "Provider"
description: "I tipi di provider supportati da Nexus e gli helper per costruirli."
locale: "it"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# Provider {#providers}

Un provider indica al container *come* produrre un valore per un token.
Nexus espone quattro forme principali oltre alle varianti async / condizionali / multi
— e funzioni helper per costruirle.

```typescript
import {
  createValueProvider,
  createFactoryProvider,
  createClassProvider,
  createTokenProvider,
  createMultiProvider,
  createConditionalProvider,
  isAsyncProvider,
  isMultiProvider,
  isConstructor,
  hasScope,
} from '@omnitron-dev/titan/nexus';
```

## 1. ClassProvider — `useClass` {#1-classprovider--useclass}

La forma predefinita. Il container invoca `new` sulla classe, risolvendo prima
le dipendenze del suo costruttore.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Un `ClassProvider` accetta anche `condition` (un predicato sul contesto) e
`fallback` (un provider da utilizzare quando la condizione non è soddisfatta). `async` e
`timeout`/`retry` appartengono a `FactoryProvider`, non a `ClassProvider`.

In Titan, è ciò in cui si trasforma `@Module({ providers: [ConsoleLogger] })`.
La forma con la sola classe è una scorciatoia:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Quando usarlo: il valore è una classe sotto il proprio controllo e il container
è in grado di istanziarla.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Un valore già costruito. Il container restituisce sempre lo stesso valore.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Oppure tramite helper — si noti che gli helper accettano il token e restituiscono una
tupla `[token, provider]` pronta per essere espansa con spread in `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Quando usarlo: il valore è costituito da dati, un oggetto esterno o una costante.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Una funzione invocata una sola volta (per scope) per produrre il valore. La factory
può dichiarare le proprie dipendenze tramite `inject`.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [CONFIG_SERVICE_TOKEN],
  scope:  Scope.Singleton,
});
```

La factory può restituire una Promise; dichiarala con `async: true` oppure usa
`resolveAsync` lato chiamante:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [CONFIG_SERVICE_TOKEN],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Quando si utilizza `resolveAsync` (o `resolveManyAsync`), un `FactoryProvider` può anche
dichiarare `timeout` (ms) e `retry`:

- Un `timeout` positivo limita la durata di ogni tentativo della factory — incluse le semplici funzioni
  che restituiscono una Promise anche senza `async: true` (imposta `async: true` sulle
  factory asincrone incapsulate per evitare una chiamata sincrona accidentale a `resolve()`).
- Le dipendenze iniettate vengono risolte prima dell'avvio del timer di scadenza: il tentativo 1
  riutilizza tali dipendenze risolte senza risolvere due volte i transient, mentre
  i tentativi successivi risolvono nuove dipendenze transient. L'inizializzazione viene eseguita
  solo dopo il successo della factory e i timer di scadenza vengono cancellati immediatamente
  al completamento (settlement).
- Lo scadere del timeout **non** annulla il corpo di una factory già in esecuzione — abilita
  `retry` solo su factory sicure in caso di sovrapposizione.
- `clearCache()` isola le risoluzioni asincrone obsolete in modo che le factory in corso non possano
  ripopolare le cache svuotate, preservando al contempo il tracciamento del rilascio (disposal);
  `destroyInstances()` e `dispose()` rifiutano le creazioni tardive ancora in corso con
  `ContainerDisposedError` e rilasciano le risorse tardive non reclamate.

Quando usarlo: il valore richiede una configurazione asincrona, una logica di costruzione
complessa o una decisione a runtime.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Crea un alias da un token a un altro. Risolvere l'alias restituisce ciò a cui
si risolve l'altro token.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Quando usarlo: quando si desidera che due token facciano riferimento allo stesso oggetto —
feature flag che selezionano l'implementazione, wrapper di astrazione,
migrazione graduale tra due interfacce.

## 5. MultiProvider — `multi: true` (o `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Più provider vengono registrati sullo stesso multi-token. Usa `resolveAll`
(oppure `@InjectAll` da `@omnitron-dev/titan/decorators` in un costruttore) per
risolverli tutti come un array (`container.resolve(VALIDATORS)` restituisce solo
il **primo** provider registrato e lancia `DependencyNotFoundError` se non ne è stato
registrato nessuno):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Consulta [Multi-iniezione](./multi-injection.md) per il pattern completo.

## Provider condizionali — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

```typescript
import { createConditionalProvider } from '@omnitron-dev/titan/nexus';

// createConditionalProvider(token, provider, condition, fallback?)
// returns a [token, provider] tuple with `condition`/`fallback` attached.
const [token, provider] = createConditionalProvider(
  BILLING_SERVICE,
  { useClass: StripeBillingService, scope: Scope.Singleton },
  (ctx) => ctx.metadata?.billingProvider === 'stripe',
  { useClass: NoopBillingService },
);

container.register(token, provider);
```

Il predicato `condition` viene eseguito al momento della risoluzione rispetto a
`ResolutionContext`; se restituisce `false`, viene utilizzato il provider `fallback`.
(`condition` e `fallback` sono campi di prima classe su ogni
forma di provider — vedi `types.ts`.)

## Riepilogo delle opzioni dei provider {#provider-options-summary}

| Opzione      | Predefinito          | Effetto                                                     |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Ciclo di vita — vedi [Scope](./scopes.md)                   |
| `inject`     | `[]`                 | Token per gli argomenti di `useFactory` o i parametri del costruttore |
| `multi`      | `false`              | Multi-iniezione — più provider per un singolo token         |
| `async`      | `false`              | Solo `FactoryProvider` — il provider produce una Promise (blocca `resolve()` sincrono) |
| `timeout`    | —                    | Solo `FactoryProvider` — scadenza per singolo tentativo in ms con `resolveAsync` (limita anche factory Promise senza `async`) |
| `retry`      | —                    | Solo `FactoryProvider` — policy di retry per factory asincrone sicure in sovrapposizione con `resolveAsync` |
| `condition`  | —                    | Predicato di contesto; ripiega su `fallback` se restituisce false |
| `fallback`   | —                    | Provider utilizzato quando `condition` restituisce false    |

## Predicati dei provider {#provider-predicates}

Predicati helper per l'introspezione:

| Funzione                       | Cosa verifica                               |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Il valore è un costruttore di classe?       |
| `isAsyncProvider(provider)`    | Il provider produce una Promise?            |
| `isMultiProvider(provider)`    | È registrato con `multi: true`?             |
| `hasScope(provider, scope)`    | `provider` dichiara lo `Scope` specificato (`provider.scope === scope`)? |

## Scelta tra i tipi di provider {#choosing-between-provider-types}

| Se hai …                                                     | Usa                              |
| ------------------------------------------------------------ | -------------------------------- |
| Una classe che puoi istanziare direttamente con `new`        | `useClass`                       |
| Un oggetto già costruito, un letterale o una costante        | `useValue`                       |
| Una funzione che produce il valore (sincrona o asincrona)    | `useFactory`                     |
| Un token che deve fare da alias a un altro                   | `useToken`                       |
| Più contributi indipendenti verso un unico consumatore       | `multi: true`                    |
| Comportamento condizionale basato su contesto / configurazione | `createConditionalProvider`    |

## Anti-pattern {#anti-patterns}

- **`useFactory` per costruzioni banali.** Se la factory è semplicemente
  `() => new MyClass()`, usa `useClass`.
- **`useValue` per stato condiviso mutabile.** Un provider `useValue`
  restituisce sempre lo *stesso riferimento*. Se i consumatori lo mutano,
  lo stato diventa globale. Incapsula lo stato mutabile in una classe.
- **Provider asincroni nei percorsi critici (hot path).** La risoluzione asincrona attende una
  Promise a ogni chiamata (per scope). Preferisci una configurazione asincrona anticipata negli
  hook del ciclo di vita `onStart`.

## Rilascio delle risorse e pulizia della cache {#disposal-and-cache-clearing}

`container.clearCache()` svuota sia le istanze memorizzate nella cache del container sia
le voci correnti in corso in `resolutionState.resolved` senza mutare gli `scopedInstances`
del padre. Chiamate concorrenti a `container.dispose()` tracciano il grafo di rilascio attivo
tramite `AsyncLocalStorage`: i chiamanti indipendenti attendono il teardown completo
prima che venga emesso `LifecycleEvent.ContainerDisposed` (verificabile tramite
`LifecycleManager.hasListeners(event)`), mentre le chiamate annidate cicliche a `dispose()`
ritornano immediatamente invece di andare in deadlock.
