---
sidebar_position: 2
id: "pl/titan/di/providers"
slug: "/pl/docs/titan/di/providers"
title: "Providery"
description: "Typy providerów rozpoznawane przez Nexus oraz funkcje pomocnicze służące do ich tworzenia."
locale: "pl"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# Providery {#providers}

Provider informuje kontener, *w jaki sposób* utworzyć wartość dla danego tokena.
Nexus udostępnia cztery podstawowe formy oraz warianty asynchroniczne, warunkowe i multi
— a także funkcje pomocnicze, które je tworzą.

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

Wariant domyślny. Kontener wywołuje `new` na klasie, rozwiązując najpierw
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
`fallback` (provider używany, gdy warunek nie zostanie spełniony). Opcje `async`
oraz `timeout`/`retry` należą do `FactoryProvider`, a nie do `ClassProvider`.

W Titan właśnie w taką postać przekształca się `@Module({ providers: [ConsoleLogger] })`.
Sama klasa jest skróconym zapisem:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Kiedy używać: gdy wartością jest klasa, którą kontrolujesz i którą kontener
może utworzyć.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Gotowa, wcześniej utworzona wartość. Kontener zwraca za każdym razem tę samą wartość.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Lub za pomocą funkcji pomocniczej — zwróć uwagę, że helpery przyjmują token i zwracają
krotkę `[token, provider]` gotową do rozpakowania w `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Kiedy używać: gdy wartością są dane, zewnętrzny obiekt lub stała.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Funkcja wywoływana jednokrotnie (w ramach danego zakresu) w celu utworzenia wartości.
Fabryka może deklarować własne zależności za pomocą pola `inject`.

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

Fabryka może zwracać obiekt Promise; zadeklaruj to przez `async: true` lub użyj
`resolveAsync` po stronie wywołującego:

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

Podczas korzystania z `resolveAsync` (lub `resolveManyAsync`) provider `FactoryProvider`
może dodatkowo deklarować opcje `timeout` (w ms) oraz `retry`:

- Dodatnia wartość `timeout` ogranicza czas każdej próby wykonania fabryki — włącznie ze
  zwykłymi funkcjami zwracającymi Promise nawet bez `async: true` (ustaw `async: true` na
  opakowanych fabrykach asynchronicznych, aby zapobiec przypadkowemu synchronicznemu
  wywołaniu `resolve()`).
- Wstrzykiwane zależności są rozwiązywane przed uruchomieniem licznika limitu czasu:
  pierwsza próba ponownie wykorzystuje te rozwiązane zależności bez podwójnego rozwiązywania
  zależności nietrwałych, natomiast kolejne ponowienia rozwiązują świeże zależności nietrwałe.
  Inicjalizacja uruchamia się dopiero po pomyślnym zakończeniu fabryki, a liczniki czasu są
  czyszczone natychmiast po rozstrzygnięciu.
- Przekroczenie limitu czasu **nie** anuluje już uruchomionego ciała fabryki — włączaj
  `retry` wyłącznie dla fabryk, których równoległe nakładanie się jest bezpieczne.
- `clearCache()` odgradza nieaktualne asynchroniczne rozwiązania, dzięki czemu fabryki
  będące w trakcie wykonywania nie mogą ponownie wypełnić wyczyszczonej pamięci podręcznej
  przy jednoczesnym zachowaniu śledzenia zwalniania zasobów; `destroyInstances()` oraz
  `dispose()` odrzucają spóźnione tworzenia w toku błędem `ContainerDisposedError` i
  zwalniają spóźnione, nieodebrane zasoby.

Kiedy używać: gdy wartość wymaga asynchronicznej konfiguracji, złożonej logiki
tworzenia lub decyzji podejmowanej w czasie wykonania.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Tworzy alias jednego tokena na drugi. Rozwiązanie aliasu zwraca to samo,
na co rozwiązuje się docelowy token.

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
flagi funkcji decydujące o wyborze implementacji, wrappery abstrakcji,
stopniowa migracja między dwoma interfejsami.

## 5. MultiProvider — `multi: true` (lub `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Wiele providerów jest rejestrowanych pod tym samym multi-tokenem. Użyj `resolveAll`
(lub `@InjectAll` z `@omnitron-dev/titan/decorators` w konstruktorze), aby
rozwiązać je wszystkie jako tablicę (`container.resolve(VALIDATORS)` zwraca tylko
**pierwszy** zarejestrowany provider i rzuca `DependencyNotFoundError`, jeśli żaden
nie został zarejestrowany):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Zobacz [Wielokrotne wstrzykiwanie](./multi-injection.md), aby poznać pełny wzorzec.

## Providery warunkowe — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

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

Predykat `condition` jest uruchamiany w momencie rozwiązywania zależności względem
`ResolutionContext`; jeśli zwróci false, używany jest provider `fallback`.
(`condition` i `fallback` są polami pierwszego rzędu w każdej formie providera — zobacz `types.ts`.)

## Podsumowanie opcji providerów {#provider-options-summary}

| Opcja        | Wartość domyślna     | Efekt                                                       |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Czas życia — zobacz [Zakresy](./scopes.md)                  |
| `inject`     | `[]`                 | Tokeny dla argumentów `useFactory` lub parametrów konstruktora |
| `multi`      | `false`              | Wielokrotne wstrzykiwanie — wiele providerów dla jednego tokena |
| `async`      | `false`              | Tylko `FactoryProvider` — provider zwraca Promise (blokuje synchroniczne `resolve()`) |
| `timeout`    | —                    | Tylko `FactoryProvider` — limit czasu pojedynczej próby w ms dla `resolveAsync` (ogranicza też fabryki Promise bez `async`) |
| `retry`      | —                    | Tylko `FactoryProvider` — polityka ponowień dla bezpiecznych pod kątem nakładania się fabryk asynchronicznych w `resolveAsync` |
| `condition`  | —                    | Predykat kontekstu; przełącza na `fallback`, gdy zwróci false |
| `fallback`   | —                    | Provider używany, gdy `condition` zwróci false              |

## Predykaty providerów {#provider-predicates}

Pomocnicze predykaty do introspekcji:

| Funkcja                        | Co sprawdza                                 |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Czy wartość jest konstruktorem klasy?       |
| `isAsyncProvider(provider)`    | Czy provider zwraca Promise?                |
| `isMultiProvider(provider)`    | Czy jest zarejestrowany z `multi: true`?    |
| `hasScope(provider, scope)`    | Czy `provider` deklaruje podany `Scope` (`provider.scope === scope`)? |

## Wybór między typami providerów {#choosing-between-provider-types}

| Jeśli masz …                                                 | Użyj                             |
| ------------------------------------------------------------ | -------------------------------- |
| Klasę, na której możesz bezpośrednio wywołać `new`           | `useClass`                       |
| Gotowy obiekt, literał lub stałą                             | `useValue`                       |
| Funkcję tworzącą wartość (synchroniczną lub asynchroniczną)  | `useFactory`                     |
| Jeden token, który powinien odzwierciedlać inny              | `useToken`                       |
| Wiele niezależnych elementów dla jednego konsumenta          | `multi: true`                    |
| Wybór warunkowy zależny od kontekstu / konfiguracji          | `createConditionalProvider`      |

## Antywzorce {#anti-patterns}

- **`useFactory` do trywialnego tworzenia obiektów.** Jeśli fabryka to jedynie
  `() => new MyClass()`, użyj `useClass`.
- **`useValue` dla współdzielonego mutowalnego stanu.** Provider `useValue`
  zwraca za każdym razem *tę samą referencję*. Jeśli konsumenci ją modyfikują,
  stan staje się globalny. Opakuj mutowalny stan w klasę.
- **Providery asynchroniczne na gorących ścieżkach.** Asynchroniczne rozwiązywanie
  za każdym wywołaniem oczekuje na Promise (w ramach danego zakresu). Preferuj
  wczesną konfigurację asynchroniczną w hookach cyklu życia `onStart`.

## Zwalnianie zasobów i czyszczenie pamięci podręcznej {#disposal-and-cache-clearing}

`container.clearCache()` czyści zarówno instancje w pamięci podręcznej kontenera, jak i
bieżące wpisy `resolutionState.resolved` w trakcie wykonywania, bez modyfikowania nadrzędnego
`scopedInstances`. Współbieżne wywołania `container.dispose()` śledzą aktywny graf
zwalniania zasobów poprzez `AsyncLocalStorage`: niezależni wywołujący oczekują na pełne
zakończenie zamykania przed wywołaniem zdarzenia `LifecycleEvent.ContainerDisposed`
(co można sprawdzić przez `LifecycleManager.hasListeners(event)`), natomiast cykliczne
zagnieżdżone wywołania `dispose()` wracają natychmiast zamiast powodować zakleszczenie.
