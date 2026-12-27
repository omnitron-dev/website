---
sidebar_position: 2
id: "it/titan/di/providers"
slug: "/it/docs/titan/di/providers"
title: "Provider"
description: "I tipi di provider riconosciuti da Nexus e gli helper per costruirli."
locale: "it"
canonicalId: "titan/di/providers"
canonicalSha256: "7f1a3f6a4d0efb5d"
---

# Provider {#providers}

Un provider indica al container *come* produrre un valore per un token.
Nexus espone quattro forme principali oltre a varianti asincrone, condizionali e
multi — e le funzioni helper che le producono.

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

Il caso predefinito. Il container invoca `new` sulla classe, risolvendo
prima le sue dipendenze nel costruttore.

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
La forma con la sola classe è una scorciatoia:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Quando usarlo: il valore è una classe che controlli e che il container può
istanziare.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Un valore già costruito. Il container restituisce lo stesso valore ogni volta.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Oppure tramite helper — nota che gli helper accettano il token e restituiscono
una tupla `[token, provider]` pronta per essere espansa con lo spread in `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Quando usarlo: il valore è un dato, un oggetto esterno o una costante.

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

La factory può restituire una Promise; dichiaralo con `async: true` oppure usa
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

Quando usarlo: il valore richiede un'inizializzazione asincrona, una logica di
costruzione complessa o una decisione a runtime.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Crea un alias da un token a un altro. Risolvere l'alias restituisce ciò a cui
viene risolto l'altro token.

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

Più provider registrati sullo stesso multi-token. La risoluzione
restituisce un array.

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator, multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

const validators = container.resolve(VALIDATORS);  // IValidator[]
```

Vedi [Multi-injection](./multi-injection.md) per il pattern completo.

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

| Opzione      | Predefinito          | Effetto                                                               |
| ------------ | -------------------- | --------------------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Ciclo di vita — vedi [Scope](./scopes.md)                             |
| `inject`     | `[]`                 | Token per gli argomenti di `useFactory` o i parametri del costruttore |
| `multi`      | `false`              | Multi-injection — più provider per token                              |
| `async`      | `false`              | Solo `FactoryProvider` — il provider produce una Promise              |
| `condition`  | —                    | Predicato sul contesto; ripiega su `fallback` quando è falso          |
| `fallback`   | —                    | Provider usato quando `condition` restituisce false                   |

## Predicati dei provider {#provider-predicates}

Predicati helper per l'introspezione:

| Funzione                       | Cosa verifica                                    |
| ------------------------------ | ------------------------------------------------ |
| `isConstructor(value)`         | Il valore è un costruttore di classe?            |
| `isAsyncProvider(provider)`    | Il provider produce una Promise?                 |
| `isMultiProvider(provider)`    | È registrato con `multi: true`?                  |
| `hasScope(provider)`           | Il provider ha uno scope esplicito?              |

## Scegliere tra i tipi di provider {#choosing-between-provider-types}

| Se hai …                                                     | Usa                              |
| ------------------------------------------------------------ | -------------------------------- |
| Una classe che puoi istanziare direttamente con `new`        | `useClass`                       |
| Un oggetto già costruito, un letterale o una costante        | `useValue`                       |
| Una funzione che produce il valore (sincrona o asincrona)    | `useFactory`                     |
| Un token che deve rispecchiarne un altro                     | `useToken`                       |
| Più contributi indipendenti per un unico consumer            | `multi: true`                    |
| Condizionale in base al contesto o alla configurazione       | `createConditionalProvider`      |

## Anti-pattern {#anti-patterns}

- **`useFactory` per costruzioni banali.** Se la factory è semplicemente
  `() => new MyClass()`, usa `useClass`.
- **`useValue` per stato condiviso mutabile.** Un provider `useValue`
  restituisce lo *stesso riferimento* ogni volta. Se i consumer lo mutano,
  lo stato diventa globale. Incapsula lo stato mutabile in una classe.
- **Provider asincroni nei percorsi critici.** La risoluzione asincrona attende una
  Promise a ogni chiamata (per scope). Preferisci un'inizializzazione asincrona anticipata
  negli hook del ciclo di vita `onStart`.
