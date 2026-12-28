---
sidebar_position: 2
id: "it/titan/di/providers"
slug: "/it/docs/titan/di/providers"
title: "Provider"
description: "I tipi di provider supportati da Nexus e gli helper che li costruiscono."
locale: "it"
canonicalId: "titan/di/providers"
canonicalSha256: "f5ed3b8f9485830b"
---

# Provider {#providers}

Un provider indica al container *come* produrre un valore per un token.
Nexus espone quattro forme principali più varianti async / condizionali / multi — e le funzioni helper che le producono.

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

L'opzione predefinita. Il container invoca `new` sulla classe, risolvendo prima le dipendenze del suo costruttore.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Un `ClassProvider` accetta anche `condition` (un predicato di contesto) e
`fallback` (un provider da usare quando la condizione non è soddisfatta). `async` e
`timeout`/`retry` appartengono a `FactoryProvider`, non a `ClassProvider`.

In Titan, questo è ciò in cui si trasforma `@Module({ providers: [ConsoleLogger] })`.
La forma con la sola classe è un'abbreviazione:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Quando usarlo: quando il valore è una classe sotto il tuo controllo e il container può istanziarla.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Un valore preesistente. Il container restituisce sempre lo stesso valore.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Oppure tramite helper — nota che gli helper accettano il token e restituiscono una
tupla `[token, provider]` pronta per essere passata con spread a `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Quando usarlo: quando il valore è costituito da dati, un oggetto esterno o una costante.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Una funzione chiamata una sola volta (per scope) per produrre il valore. La factory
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

Quando usarlo: quando il valore richiede un'inizializzazione asincrona, una logica di costruzione
complessa o una decisione a runtime.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Crea un alias da un token a un altro. Risolvendo l'alias si ottiene ciò a cui
risolve l'altro token.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Quando usarlo: quando vuoi che due token facciano riferimento allo stesso oggetto —
feature flag che selezionano l'implementazione, wrapper di astrazione,
migrazione graduale tra due interfacce.

## 5. MultiProvider — `multi: true` (o `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Più provider vengono registrati sullo stesso multi-token. Usa `resolveAll`
(oppure `@InjectAll` da `@omnitron-dev/titan/decorators` in un costruttore) per
risolverli tutti come array (`container.resolve(VALIDATORS)` restituisce solo
il **primo** provider registrato e lancia `DependencyNotFoundError` se non ne è
registrato nessuno):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Consulta [Multi-injection](./multi-injection.md) per il pattern completo.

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
`ResolutionContext`; se restituisce false viene usato il provider `fallback`.
(`condition` e `fallback` sono campi di prima classe su ogni forma di
provider — vedi `types.ts`.)

## Riepilogo delle opzioni dei provider {#provider-options-summary}

| Opzione      | Predefinito          | Effetto                                                      |
| ------------ | -------------------- | ------------------------------------------------------------ |
| `scope`      | `Scope.Singleton`    | Ciclo di vita — vedi [Scope](./scopes.md)                    |
| `inject`     | `[]`                 | Token per gli argomenti di `useFactory` o i parametri del costruttore |
| `multi`      | `false`              | Multi-injection — più provider per token                     |
| `async`      | `false`              | Solo `FactoryProvider` — il provider produce una Promise     |
| `condition`  | —                    | Predicato di contesto; ripiega su `fallback` quando è false  |
| `fallback`   | —                    | Provider usato quando `condition` restituisce false          |

## Predicati dei provider {#provider-predicates}

Predicati helper per l'introspezione:

| Funzione                       | Cosa verifica                               |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Il valore è il costruttore di una classe?   |
| `isAsyncProvider(provider)`    | Il provider produce una Promise?            |
| `isMultiProvider(provider)`    | È registrato come `multi: true`?            |
| `hasScope(provider, scope)`    | `provider` dichiara lo `Scope` specificato (`provider.scope === scope`)? |

## Scegliere tra i tipi di provider {#choosing-between-provider-types}

| Se hai …                                                     | Usa                              |
| ------------------------------------------------------------ | -------------------------------- |
| Una classe che puoi istanziare direttamente con `new`        | `useClass`                       |
| Un oggetto preesistente, un letterale o una costante         | `useValue`                       |
| Una funzione che produce il valore (sincrona o asincrona)    | `useFactory`                     |
| Un token che deve rispecchiarne un altro                     | `useToken`                       |
| Più contributi indipendenti verso un singolo consumer        | `multi: true`                    |
| Selezione condizionale basata su contesto / configurazione   | `createConditionalProvider`      |

## Anti-pattern {#anti-patterns}

- **`useFactory` per costruzioni banali.** Se la factory è semplicemente
  `() => new MyClass()`, usa `useClass`.
- **`useValue` per stato condiviso mutabile.** Un provider `useValue`
  restituisce sempre lo *stesso riferimento*. Se i consumer lo mutano,
  lo stato diventa globale. Incapsula lo stato mutabile in una classe.
- **Provider asincroni nei percorsi critici.** La risoluzione asincrona attende una
  Promise a ogni chiamata (per scope). Preferisci un'inizializzazione asincrona anticipata negli
  hook del ciclo di vita `onStart`.
