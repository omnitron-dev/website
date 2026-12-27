---
sidebar_position: 2
id: "pl/titan/di/providers"
slug: "/pl/docs/titan/di/providers"
title: "Dostawcy"
description: "Typy dostawców rozumiane przez Nexus oraz funkcje pomocnicze, które je tworzą."
locale: "pl"
canonicalId: "titan/di/providers"
canonicalSha256: "7f1a3f6a4d0efb5d"
---

# Dostawcy {#providers}

Dostawca mówi kontenerowi, *jak* wyprodukować wartość dla tokena.
Nexus udostępnia cztery podstawowe formy oraz warianty asynchroniczne,
warunkowe i wielokrotne — a także funkcje pomocnicze, które je tworzą.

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

Wariant domyślny. Kontener wywołuje `new` na klasie, rozwiązując
najpierw zależności jej konstruktora.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` akceptuje również `condition` (predykat kontekstu) oraz
`fallback` (dostawcę używanego, gdy warunek nie jest spełniony). Opcje
`async` oraz `timeout`/`retry` należą do `FactoryProvider`, a nie do
`ClassProvider`.

W Titan to właśnie w tę postać przekształca się
`@Module({ providers: [ConsoleLogger] })`. Sama klasa jest skróconą
formą zapisu:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Kiedy używać: gdy wartością jest klasa pod Twoją kontrolą i kontener
może ją utworzyć.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Gotowa wartość. Kontener zwraca za każdym razem tę samą wartość.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Lub za pomocą funkcji pomocniczej — zwróć uwagę, że funkcje pomocnicze
przyjmują token i zwracają krotkę `[token, provider]` gotową do
przekazania przez operator spread do `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Kiedy używać: gdy wartością są dane, zewnętrzny obiekt lub stała.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Funkcja wywoływana raz (na dany zakres) w celu wyprodukowania wartości.
Fabryka może deklarować własne zależności przez `inject`.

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

Fabryka może zwracać obiekt Promise; zadeklaruj to za pomocą
`async: true` lub użyj `resolveAsync` po stronie wywołującej:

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

Kiedy używać: gdy wartość wymaga asynchronicznej konfiguracji, złożonej
logiki tworzenia lub decyzji w czasie wykonywania.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Tworzy alias jednego tokena na inny. Rozwiązanie aliasu zwraca to, na
co wskazuje drugi token.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Kiedy używać: gdy chcesz, aby dwa tokeny wskazywały na ten sam obiekt —
flagi funkcji sterujące wyborem implementacji, wrappery abstrakcji czy
stopniowa migracja między dwoma interfejsami.

## 5. MultiProvider — `multi: true` (lub `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Wielu dostawców rejestruje się pod tym samym multi-tokenem.
Rozwiązanie zwraca tablicę.

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator, multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

const validators = container.resolve(VALIDATORS);  // IValidator[]
```

Zobacz [Wielokrotne wstrzykiwanie](./multi-injection.md), aby poznać pełny wzorzec.

## Dostawcy warunkowi — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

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

Predykat `condition` jest uruchamiany w czasie rozwiązywania zależności
względem `ResolutionContext`; jeśli zwróci false, używany jest dostawca
`fallback`. (`condition` i `fallback` są pełnoprawnymi polami każdej
formy dostawcy — zobacz `types.ts`.)

## Podsumowanie opcji dostawcy {#provider-options-summary}

| Opcja        | Wartość domyślna     | Działanie                                                       |
| ------------ | -------------------- | --------------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Czas życia — zobacz [Zakresy](./scopes.md)                      |
| `inject`     | `[]`                 | Tokeny dla argumentów `useFactory` lub parametrów konstruktora  |
| `multi`      | `false`              | Wielokrotne wstrzykiwanie — wielu dostawców dla jednego tokena  |
| `async`      | `false`              | Tylko `FactoryProvider` — dostawca zwraca Promise               |
| `condition`  | —                    | Predykat kontekstu; przełącza na `fallback`, gdy zwróci false   |
| `fallback`   | —                    | Dostawca używany, gdy `condition` zwróci false                  |

## Predykaty dostawców {#provider-predicates}

Predykaty pomocnicze do introspekcji:

| Funkcja                        | Co sprawdza                                 |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Czy wartość jest konstruktorem klasy?       |
| `isAsyncProvider(provider)`    | Czy dostawca zwraca Promise?                |
| `isMultiProvider(provider)`    | Czy jest zarejestrowany z `multi: true`?    |
| `hasScope(provider)`           | Czy dostawca ma jawnie określony zakres?    |

## Wybór między typami dostawców {#choosing-between-provider-types}

| Jeśli masz …                                                 | Użyj                             |
| ------------------------------------------------------------ | -------------------------------- |
| Klasę, którą możesz bezpośrednio utworzyć przez `new`        | `useClass`                       |
| Gotowy obiekt, literał lub stałą                             | `useValue`                       |
| Funkcję tworzącą wartość (synchroniczną lub asynchroniczną)  | `useFactory`                     |
| Jeden token, który powinien odzwierciedlać inny              | `useToken`                       |
| Wiele niezależnych wartości dostarczanych jednemu odbiorcy   | `multi: true`                    |
| Warunkowy wybór zależny od kontekstu / konfiguracji          | `createConditionalProvider`      |

## Antywzorce {#anti-patterns}

- **`useFactory` do trywialnego tworzenia obiektów.** Jeśli fabryka
  wykonuje tylko `() => new MyClass()`, użyj `useClass`.
- **`useValue` dla mutowalnego stanu współdzielonego.** Dostawca
  `useValue` zwraca za każdym razem *tę samą referencję*. Jeśli odbiorcy
  ją modyfikują, stan staje się globalny. Opakuj mutowalny stan w klasę.
- **Asynchroniczni dostawcy na gorących ścieżkach.** Asynchroniczne
  rozwiązywanie oczekuje na Promise przy każdym wywołaniu (w ramach
  zakresu). Preferuj wczesną asynchroniczną inicjalizację w hookach
  cyklu życia `onStart`.
