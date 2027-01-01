---
sidebar_position: 2
id: "it/titan/di/providers"
slug: "/it/docs/titan/di/providers"
title: "Provider"
description: "I tipi di provider riconosciuti da Nexus e gli helper per costruirli."
locale: "it"
canonicalId: "titan/di/providers"
canonicalSha256: "8ef7881ccbbc1411"
---

# Provider {#providers}

Un provider indica al container *come* produrre un valore per un token.
Nexus espone quattro forme principali oltre alle varianti asincrone, condizionali e
multiple — insieme alle funzioni helper per crearle.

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

La modalità predefinita. Il container invoca `new` sulla classe, risolvendo prima le
dipendenze del suo costruttore.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Un `ClassProvider` accetta anche `condition` (un predicato sul contesto) e
`fallback` (un provider da usare quando la condizione non è soddisfatta). `async` e
`timeout`/`retry` appartengono a `FactoryProvider`, non a `ClassProvider`.

In Titan, questo è ciò in cui si trasforma `@Module({ providers: [ConsoleLogger] })`.
La forma con la sola classe è un'abbreviazione:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Quando usarlo: il valore è una classe sotto il tuo controllo e il container può
istanziarla.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Un valore già costruito. Il container restituisce sempre lo stesso valore a ogni richiesta.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Oppure tramite helper — nota che gli helper accettano il token e restituiscono una
tupla `[token, provider]` pronta per essere espansa in `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Quando usarlo: il valore è un dato, un oggetto esterno o una costante.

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
  inject: [ConfigService],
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
  inject: [ConfigService],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Quando si utilizza `resolveAsync` (o `resolveManyAsync`), un `FactoryProvider` può anche
dichiarare `timeout` (in ms) e `retry`:

- Un `timeout` positivo limita ogni tentativo della factory — incluse le normali funzioni
  che restituiscono una Promise anche senza `async: true` (imposta `async: true` sulle
  factory asincrone avvolte in wrapper per evitare chiamate sincrone accidentali a `resolve()`).
- Le dipendenze iniettate vengono risolte prima che inizi il timer della scadenza: il tentativo 1
  riutilizza tali dipendenze risolte senza risolvere due volte i transient, mentre i
  tentativi successivi risolvono dipendenze transient fresche. L'inizializzazione viene eseguita
  solo dopo il successo della factory e i timer della scadenza vengono cancellati immediatamente
  al completamento.
- Lo scadere del timeout **non** annulla il corpo di una factory già in esecuzione — abilita
  `retry` solo su factory sicure in caso di sovrapposizione.
- `clearCache()` isola le risoluzioni asincrone obsolete in modo che le factory in corso non possano
  ripopolare le cache svuotate, preservando al contempo il tracciamento per il rilascio;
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

Quando usarlo: vuoi che due token facciano riferimento allo stesso oggetto —
feature flag che selezionano l'implementazione, wrapper di astrazione,
migrazione graduale tra due interfacce.

## 5. MultiProvider — `multi: true` (o `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Più provider si registrano sullo stesso multi-token. Usa `resolveAll`
(oppure `@InjectAll` da `@omnitron-dev/titan/decorators` in un costruttore) per
risolverli tutti come array (`container.resolve(VALIDATORS)` restituisce solo
il **primo** provider registrato e lancia `DependencyNotFoundError` se non ne è
registrato alcuno):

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

Il predicato `condition` viene eseguito al momento della risoluzione rispetto al
`ResolutionContext`; se restituisce false viene utilizzato il provider
`fallback`. (`condition` e `fallback` sono campi di prima classe su ogni
forma di provider — vedi `types.ts`.)

## Riepilogo delle opzioni dei provider {#provider-options-summary}

| Opzione      | Valore predefinito   | Effetto                                                      |
| ------------ | -------------------- | ------------------------------------------------------------ |
| `scope`      | `Scope.Singleton`    | Ciclo di vita — vedi [Scope](./scopes.md)                    |
| `inject`     | `[]`                 | Token per gli argomenti di `useFactory` o i parametri del costruttore |
| `multi`      | `false`              | Multi-iniezione — più provider per un singolo token          |
| `async`      | `false`              | Solo `FactoryProvider` — il provider produce una Promise (blocca `resolve()` sincrono) |
| `timeout`    | —                    | Solo `FactoryProvider` — scadenza per tentativo in ms con `resolveAsync` (limita anche le factory Promise non `async`) |
| `retry`      | —                    | Solo `FactoryProvider` — politica di retry per factory asincrone sicure alla sovrapposizione con `resolveAsync` |
| `condition`  | —                    | Predicato sul contesto; ripiega su `fallback` quando è false |
| `fallback`   | —                    | Provider utilizzato quando `condition` restituisce false     |

## Predicati dei provider {#provider-predicates}

Predicati helper per l'introspezione:

| Funzione                       | Cosa verifica                               |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Il valore è un costruttore di classe?       |
| `isAsyncProvider(provider)`    | Il provider produce una Promise?            |
| `isMultiProvider(provider)`    | È registrato con `multi: true`?             |
| `hasScope(provider, scope)`    | Il `provider` dichiara lo `Scope` specificato (`provider.scope === scope`)? |

## Scegliere tra i tipi di provider {#choosing-between-provider-types}

| Se hai …                                                     | Usa                              |
| ------------------------------------------------------------ | -------------------------------- |
| Una classe che puoi istanziare direttamente con `new`        | `useClass`                       |
| Un oggetto già costruito, un letterale o una costante        | `useValue`                       |
| Una funzione che produce il valore (sincrona o asincrona)    | `useFactory`                     |
| Un token che deve rispecchiarne un altro                     | `useToken`                       |
| Più contributi indipendenti verso un unico consumatore       | `multi: true`                    |
| Selezione condizionale basata su contesto o configurazione   | `createConditionalProvider`      |

## Anti-pattern {#anti-patterns}

- **`useFactory` per costruzioni banali.** Se la factory è semplicemente
  `() => new MyClass()`, usa `useClass`.
- **`useValue` per stato condiviso mutabile.** Un provider `useValue`
  restituisce sempre lo *stesso riferimento* a ogni chiamata. Se i consumatori lo
  mutano, lo stato diventa globale. Incapsula lo stato mutabile in una classe.
- **Provider asincroni nei percorsi critici (hot path).** La risoluzione asincrona attende
  una Promise a ogni chiamata (per scope). Preferisci un'inizializzazione asincrona anticipata
  negli hook del ciclo di vita `onStart`.

## Rilascio delle risorse e pulizia della cache {#disposal-and-cache-clearing}

`container.clearCache()` svuota sia le istanze memorizzate nella cache del container sia
le voci correnti in corso in `resolutionState.resolved` senza mutare gli
`scopedInstances` del genitore. Le chiamate concorrenti a `container.dispose()` tracciano il grafo
di rilascio attivo tramite `AsyncLocalStorage`: i chiamanti indipendenti attendono il teardown
completo prima che venga emesso `LifecycleEvent.ContainerDisposed` (verificabile tramite
`LifecycleManager.hasListeners(event)`), mentre le chiamate annidate cicliche a `dispose()`
ritornano immediatamente invece di andare in deadlock.
