---
sidebar_position: 2
id: "pl/titan/di/providers"
slug: "/pl/docs/titan/di/providers"
title: "Dostawcy"
description: "Typy dostawców rozpoznawane przez Nexus oraz funkcje pomocnicze do ich tworzenia."
locale: "pl"
canonicalId: "titan/di/providers"
canonicalSha256: "f5ed3b8f9485830b"
---

# Dostawcy {#providers}

Dostawca określa, *w jaki sposób* kontener ma utworzyć wartość dla tokenu.
Nexus udostępnia cztery podstawowe formy oraz warianty asynchroniczne,
warunkowe i wielokrotne (`multi`) — a także funkcje pomocnicze, które je tworzą.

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

Domyślna forma. Kontener wywołuje `new` na klasie, rozwiązując najpierw
zależności jej konstruktora.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` akceptuje również pola `condition` (predykat kontekstu) oraz
`fallback` (dostawcę używanego, gdy warunek nie jest spełniony). Opcje `async` oraz
`timeout`/`retry` należą do `FactoryProvider`, a nie do `ClassProvider`.

W Titan właśnie w taką postać przekształca się `@Module({ providers: [ConsoleLogger] })`.
Zapis samej klasy jest skrótem:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Kiedy używać: gdy wartość jest klasą, nad którą masz kontrolę i którą kontener
może utworzyć.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Gotowa, wcześniej utworzona wartość. Kontener zwraca tę samą wartość za każdym razem.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Lub za pomocą funkcji pomocniczej — zwróć uwagę, że funkcje pomocnicze przyjmują
token i zwracają krotkę `[token, provider]` gotową do przekazania za pomocą
operatora spread do `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Kiedy używać: gdy wartość to dane, obiekt zewnętrzny lub stała.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Funkcja wywoływana jednokrotnie (w ramach danego zakresu) w celu utworzenia wartości.
Fabryka może zadeklarować własne zależności za pomocą `inject`.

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

Fabryka może zwracać `Promise`; zadeklaruj ją z `async: true` lub użyj
`resolveAsync` po stronie wywołującej:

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

Kiedy używać: gdy wartość wymaga asynchronicznej inicjalizacji, złożonej logiki
tworzenia lub decyzji podejmowanej w czasie wykonania.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Tworzy alias jednego tokenu na inny. Rozwiązanie aliasu zwraca to,
do czego rozwiązuje się drugi token.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Kiedy używać: gdy chcesz, aby dwa tokeny wskazywały ten sam obiekt —
flagi funkcji (feature flags) sterujące wyborem implementacji, wrappery abstrakcji,
stopniowa migracja między dwoma interfejsami.

## 5. MultiProvider — `multi: true` (lub `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Wielu dostawców rejestruje się pod tym samym multi-tokenem. Użyj `resolveAll`
(lub `@InjectAll` z `@omnitron-dev/titan/decorators` w konstruktorze), aby
rozwiązać je wszystkie jako tablicę (`container.resolve(VALIDATORS)` zwraca tylko
**pierwszego** zarejestrowanego dostawcę i rzuca `DependencyNotFoundError`, jeśli
żaden nie jest zarejestrowany):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Pełny opis wzorca znajdziesz w [Multi-wstrzykiwanie](./multi-injection.md).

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

Predykat `condition` jest uruchamiany w czasie rozwiązywania zależności względem
`ResolutionContext`; jeśli zwróci `false`, użyty zostanie dostawca `fallback`.
(`condition` i `fallback` są pełnoprawnymi polami w każdym typie dostawcy — zobacz `types.ts`.)

## Podsumowanie opcji dostawcy {#provider-options-summary}

| Opcja        | Wartość domyślna     | Działanie                                                             |
| ------------ | -------------------- | --------------------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Czas życia — zobacz [Zakresy](./scopes.md)                            |
| `inject`     | `[]`                 | Tokeny dla argumentów `useFactory` lub parametrów konstruktora        |
| `multi`      | `false`              | Multi-wstrzykiwanie — wiele dostawców dla jednego tokenu              |
| `async`      | `false`              | Tylko dla `FactoryProvider` — dostawca zwraca `Promise`               |
| `condition`  | —                    | Predykat kontekstu; gdy zwraca `false`, używa `fallback`              |
| `fallback`   | —                    | Dostawca używany, gdy `condition` zwraca `false`                      |

## Predykaty dostawców {#provider-predicates}

Pomocnicze predykaty do introspekcji:

| Funkcja                        | Co sprawdza                                                            |
| ------------------------------ | ---------------------------------------------------------------------- |
| `isConstructor(value)`         | Czy wartość jest konstruktorem klasy?                                  |
| `isAsyncProvider(provider)`    | Czy dostawca zwraca `Promise`?                                         |
| `isMultiProvider(provider)`    | Czy jest zarejestrowany jako `multi: true`?                            |
| `hasScope(provider, scope)`    | Czy `provider` deklaruje określony `Scope` (`provider.scope === scope`)? |

## Wybór typu dostawcy {#choosing-between-provider-types}

| Jeśli masz…                                                         | Użyj                             |
| ------------------------------------------------------------------- | -------------------------------- |
| Klasę, na której możesz bezpośrednio wywołać `new`                  | `useClass`                       |
| Gotowy obiekt, literał lub stałą                                    | `useValue`                       |
| Funkcję wytwarzającą wartość (synchronicznie lub asynchronicznie)   | `useFactory`                     |
| Jeden token, który powinien odzwierciedlać inny                     | `useToken`                       |
| Wiele niezależnych elementów przekazywanych do jednego konsumenta   | `multi: true`                    |
| Wybór warunkowy na podstawie kontekstu / konfiguracji               | `createConditionalProvider`      |

## Antywzorce {#anti-patterns}

- **`useFactory` do trywialnego tworzenia instancji.** Jeśli fabryka to jedynie
  `() => new MyClass()`, użyj `useClass`.
- **`useValue` do współdzielonego stanu mutowalnego.** Dostawca `useValue`
  zwraca za każdym razem *tę samą referencję*. Jeśli konsumenci ją
  modyfikują, stan staje się globalny. Opakuj mutowalny stan w klasę.
- **Dostawcy asynchroniczni w gorących ścieżkach (hot paths).** Rozwiązywanie
  asynchroniczne oczekuje na `Promise` przy każdym wywołaniu (w ramach zakresu).
  Preferuj wcześniejszą inicjalizację asynchroniczną w hookach cyklu życia `onStart`.
