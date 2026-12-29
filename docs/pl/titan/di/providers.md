---
sidebar_position: 2
id: "pl/titan/di/providers"
slug: "/pl/docs/titan/di/providers"
title: "Dostawcy"
description: "Typy dostawców obsługiwane przez Nexus oraz funkcje pomocnicze, które je tworzą."
locale: "pl"
canonicalId: "titan/di/providers"
canonicalSha256: "cd0f1b834e9ff4b2"
---

# Dostawcy {#providers}

Dostawca informuje kontener, *jak* utworzyć wartość dla tokenu.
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

Domyślna forma. Kontener wywołuje `new` na klasie, rozwiązując
najpierw zależności jej konstruktora.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` akceptuje również opcje `condition` (predykat kontekstu) oraz
`fallback` (dostawcę używanego, gdy warunek nie zostanie spełniony). Opcje `async`
oraz `timeout`/`retry` należą do `FactoryProvider`, a nie do `ClassProvider`.

W Titan właśnie do takiej postaci sprowadza się zapis
`@Module({ providers: [ConsoleLogger] })`. Sama klasa to forma skrócona:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Kiedy używać: gdy wartością jest klasa, nad którą masz kontrolę i którą
kontener potrafi utworzyć.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Gotowa, wcześniej utworzona wartość. Kontener zwraca za każdym razem tę samą wartość.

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

Kiedy używać: gdy wartością są dane, obiekt zewnętrzny lub stała.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Funkcja wywoływana raz (w ramach zakresu) w celu utworzenia wartości. Fabryka
może zadeklarować własne zależności poprzez `inject`.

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

Fabryka może zwracać Promise; zadeklaruj to za pomocą `async: true` lub użyj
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

Podczas korzystania z `resolveAsync` (lub `resolveManyAsync`), `FactoryProvider`
może również deklarować opcje `timeout` (ms) oraz `retry`:

- Dodatni `timeout` ogranicza czas trwania każdej próby wywołania fabryki —
  dotyczy to również zwykłych funkcji zwracających Promise nawet bez `async: true`
  (ustaw `async: true` na opakowanych fabrykach asynchronicznych, aby zapobiec
  przypadkowemu synchronicznemu wywołaniu `resolve()`).
- Wstrzykiwane zależności są rozwiązywane przed uruchomieniem licznika limitu czasu:
  próba 1 ponownie wykorzystuje te rozwiązane zależności bez podwójnego
  rozwiązywania zależności przejściowych, natomiast kolejne ponowienia rozwiązują
  świeże zależności przejściowe. Inicjalizacja jest uruchamiana dopiero po
  pomyślnym zakończeniu fabryki, a liczniki limitu czasu są czyszczone
  natychmiast po rozstrzygnięciu.
- Przekroczenie limitu czasu **nie** anuluje już działającego ciała fabryki —
  włączaj `retry` wyłącznie dla fabryk, które mogą bezpiecznie nakładać się w czasie.
- `clearCache()` izoluje nieaktualne asynchroniczne rozwiązania, dzięki czemu
  fabryki w trakcie wykonywania nie mogą ponownie zapełnić wyczyszczonej pamięci
  podręcznej, przy jednoczesnym zachowaniu śledzenia zwalniania zasobów;
  `destroyInstances()` oraz `dispose()` odrzucają spóźnione wywołania tworzące
  będące w toku z błędem `ContainerDisposedError` i zwalniają spóźnione
  nieodebrane zasoby.

Kiedy używać: gdy wartość wymaga asynchronicznej konfiguracji, złożonej logiki
tworzenia lub decyzji w czasie wykonywania.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Tworzy alias jednego tokenu na inny. Rozwiązanie aliasu zwraca to samo,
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

Kiedy używać: gdy chcesz, aby dwa tokeny odnosiły się do tego samego obiektu —
flagi funkcji sterujące wyborem implementacji, wrappery abstrakcji,
stopniowa migracja między dwoma interfejsami.

## 5. MultiProvider — `multi: true` (lub `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Wielu dostawców rejestruje się pod tym samym tokenem wielokrotnym. Użyj `resolveAll`
(lub `@InjectAll` z `@omnitron-dev/titan/decorators` w konstruktorze), aby
rozwiązać ich wszystkich jako tablicę (`container.resolve(VALIDATORS)` zwraca tylko
**pierwszego** zarejestrowanego dostawcę i rzuca `DependencyNotFoundError`, jeśli
żaden nie został zarejestrowany):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Zobacz [Wstrzykiwanie wielokrotne](./multi-injection.md), aby poznać pełny wzorzec.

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

Predykat `condition` jest uruchamiany w czasie rozwiązywania względem
`ResolutionContext`; jeśli zwróci wartość fałszywą, używany jest dostawca
`fallback`. (`condition` i `fallback` są pełnoprawnymi polami w każdej
formie dostawcy — zobacz `types.ts`.)

## Podsumowanie opcji dostawców {#provider-options-summary}

| Opcja        | Domyślnie            | Efekt                                                                                                              |
| ------------ | -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `scope`      | `Scope.Singleton`    | Czas życia — zobacz [Zakresy](./scopes.md)                                                                         |
| `inject`     | `[]`                 | Tokeny dla argumentów `useFactory` lub parametrów konstruktora                                                     |
| `multi`      | `false`              | Wstrzykiwanie wielokrotne — wielu dostawców na jeden token                                                         |
| `async`      | `false`              | Tylko `FactoryProvider` — dostawca zwraca Promise (blokuje synchroniczne `resolve()`)                              |
| `timeout`    | —                    | Tylko `FactoryProvider` — limit czasu pojedynczej próby w ms przy `resolveAsync` (ogranicza też fabryki Promise bez `async`) |
| `retry`      | —                    | Tylko `FactoryProvider` — polityka ponowień dla bezpiecznych przy nakładaniu się fabryk asynchronicznych przy `resolveAsync` |
| `condition`  | —                    | Predykat kontekstu; przełącza na `fallback`, gdy zwróci false                                                      |
| `fallback`   | —                    | Dostawca używany, gdy `condition` zwróci false                                                                     |

## Predykaty dostawców {#provider-predicates}

Pomocnicze predykaty do introspekcji:

| Funkcja                        | Co sprawdza                                                                |
| ------------------------------ | -------------------------------------------------------------------------- |
| `isConstructor(value)`         | Czy wartość jest konstruktorem klasy?                                      |
| `isAsyncProvider(provider)`    | Czy dostawca zwraca Promise?                                               |
| `isMultiProvider(provider)`    | Czy jest zarejestrowany z `multi: true`?                                   |
| `hasScope(provider, scope)`    | Czy `provider` deklaruje określony `Scope` (`provider.scope === scope`)?   |

## Wybór typu dostawcy {#choosing-between-provider-types}

| Jeśli masz …                                                 | Użyj                             |
| ------------------------------------------------------------ | -------------------------------- |
| Klasę, na której możesz bezpośrednio wywołać `new`           | `useClass`                       |
| Gotowy obiekt, literał lub stałą                             | `useValue`                       |
| Funkcję tworzącą wartość (synchroniczną lub asynchroniczną)  | `useFactory`                     |
| Jeden token, który powinien odzwierciedlać inny              | `useToken`                       |
| Wiele niezależnych implementacji dla jednego odbiorcy        | `multi: true`                    |
| Rozwiązanie warunkowe zależne od kontekstu / konfiguracji    | `createConditionalProvider`      |

## Antywzorce {#anti-patterns}

- **`useFactory` do trywialnego tworzenia obiektów.** Jeśli fabryka to po prostu
  `() => new MyClass()`, użyj `useClass`.
- **`useValue` dla mutowalnego współdzielonego stanu.** Dostawca `useValue`
  zwraca za każdym razem *tę samą referencję*. Jeśli odbiorcy ją modyfikują,
  stan jest globalny. Opakuj mutowalny stan w klasę.
- **Dostawcy asynchroniczni na gorących ścieżkach.** Rozwiązywanie asynchroniczne
  oczekuje na Promise przy każdym wywołaniu (dla danego zakresu). Preferuj wczesną
  konfigurację asynchroniczną w hookach cyklu życia `onStart`.
