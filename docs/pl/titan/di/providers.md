---
sidebar_position: 2
id: "pl/titan/di/providers"
slug: "/pl/docs/titan/di/providers"
title: "Dostawcy"
description: "Typy dostawców obsługiwane przez Nexus oraz funkcje pomocnicze służące do ich tworzenia."
locale: "pl"
canonicalId: "titan/di/providers"
canonicalSha256: "8ef7881ccbbc1411"
---

# Dostawcy {#providers}

Dostawca określa kontenerowi, *w jaki sposób* utworzyć wartość dla danego tokenu.
Nexus udostępnia cztery podstawowe postaci wraz z wariantami asynchronicznymi,
warunkowymi i wielokrotnymi — oraz funkcje pomocnicze, które je tworzą.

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

`ClassProvider` przyjmuje również `condition` (predykat kontekstu) oraz
`fallback` (dostawcę używanego, gdy warunek nie zostanie spełniony). `async`
oraz `timeout`/`retry` należą do `FactoryProvider`, a nie do `ClassProvider`.

W Titan dokładnie do tego sprowadza się zapis
`@Module({ providers: [ConsoleLogger] })`. Sama klasa jest formą skróconą:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Kiedy używać: gdy wartością jest klasa, nad którą masz kontrolę i którą
kontener potrafi utworzyć.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Gotowa, wcześniej utworzona wartość. Kontener zwraca za każdym razem tę samą
wartość.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Lub za pomocą funkcji pomocniczej — zwróć uwagę, że funkcje pomocnicze przyjmują
token i zwracają krotkę `[token, provider]` gotową do rozwinięcia w `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Kiedy używać: gdy wartością są dane, zewnętrzny obiekt lub stała.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Funkcja wywoływana raz (w ramach zasięgu) w celu utworzenia wartości. Fabryka
może zadeklarować własne zależności przez `inject`.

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

Fabryka może zwracać obiekt Promise; zadeklaruj to przez `async: true` lub
użyj `resolveAsync` po stronie wywołującego:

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
może również deklarować `timeout` (ms) oraz `retry`:

- Dodatni `timeout` ogranicza czas trwania każdej próby wywołania fabryki — w
  tym zwykłych funkcji zwracających obiekt Promise nawet bez `async: true`
  (ustaw `async: true` na opakowanych fabrykach asynchronicznych, aby zapobiec
  przypadkowemu synchronicznemu wywołaniu `resolve()`).
- Wstrzykiwane zależności są rozwiązywane przed uruchomieniem timera limitu
  czasu: pierwsza próba ponownie wykorzystuje te rozwiązane zależności bez
  podwójnego rozwiązywania instancji typu transient, natomiast kolejne ponowienia
  rozwiązują świeże zależności typu transient. Inicjalizacja jest uruchamiana
  dopiero po pomyślnym zakończeniu fabryki, a timery limitu czasu są czyszczone
  natychmiast po rozstrzygnięciu.
- Przekroczenie limitu czasu **nie** anuluje już działającego ciała fabryki —
  włączaj `retry` wyłącznie dla fabryk, których równoległe nakładanie się jest
  bezpieczne.
- `clearCache()` odgradza nieaktualne asynchroniczne rozwiązania, dzięki czemu
  fabryki w trakcie wykonywania nie mogą ponownie zapełnić wyczyszczonych
  pamięci podręcznych, przy jednoczesnym zachowaniu śledzenia zwalniania
  zasobów; `destroyInstances()` oraz `dispose()` odrzucają spóźnione tworzenia
  w toku błędem `ContainerDisposedError` i zwalniają późno zwrócone,
  nieodebrane zasoby.

Kiedy używać: gdy wartość wymaga asynchronicznej konfiguracji, złożonej logiki
tworzenia lub decyzji w czasie wykonywania.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Tworzy alias jednego tokenu na inny. Rozwiązanie aliasu zwraca to, do czego
rozwiązuje się drugi token.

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
na przykład przy flagach funkcji decydujących o wyborze implementacji,
wrapperach abstrakcji czy stopniowej migracji między dwoma interfejsami.

## 5. MultiProvider — `multi: true` (lub `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Wielu dostawców rejestruje się pod tym samym tokenem wielokrotnym. Użyj
`resolveAll` (lub `@InjectAll` z `@omnitron-dev/titan/decorators` w
konstruktorze), aby rozwiązać ich wszystkich jako tablicę
(`container.resolve(VALIDATORS)` zwraca wyłącznie **pierwszego**
zarejestrowanego dostawcę i rzuca `DependencyNotFoundError`, jeśli żaden nie
jest zarejestrowany):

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
`ResolutionContext`; jeśli zwróci wartość false, używany jest dostawca
`fallback`. (`condition` i `fallback` są pełnoprawnymi polami w każdej
postaci dostawcy — zobacz `types.ts`.)

## Podsumowanie opcji dostawcy {#provider-options-summary}

| Opcja       | Domyślnie         | Działanie                                                                                                                                                  |
| ----------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scope`     | `Scope.Singleton` | Czas życia — zobacz [Zasięgi](./scopes.md)                                                                                                                 |
| `inject`    | `[]`              | Tokeny dla argumentów `useFactory` lub parametrów konstruktora                                                                                           |
| `multi`     | `false`           | Wstrzykiwanie wielokrotne — wielu dostawców dla jednego tokenu                                                                                             |
| `async`     | `false`           | Tylko `FactoryProvider` — dostawca zwraca Promise (blokuje synchroniczne `resolve()`)                                                                      |
| `timeout`   | —                 | Tylko `FactoryProvider` — limit czasu na próbę w ms w ramach `resolveAsync` (ogranicza też fabryki zwracające Promise bez `async`)                         |
| `retry`     | —                 | Tylko `FactoryProvider` — polityka ponowień dla bezpiecznych pod kątem nakładania się fabryk asynchronicznych w `resolveAsync`                             |
| `condition` | —                 | Predykat kontekstu; przełącza na `fallback`, gdy zwróci false                                                                                              |
| `fallback`  | —                 | Dostawca używany, gdy `condition` zwróci false                                                                                                             |

## Predykaty dostawców {#provider-predicates}

Predykaty pomocnicze do introspekcji:

| Funkcja                     | Co sprawdza                                                                 |
| --------------------------- | --------------------------------------------------------------------------- |
| `isConstructor(value)`      | Czy wartość jest konstruktorem klasy?                                       |
| `isAsyncProvider(provider)` | Czy dostawca zwraca obiekt Promise?                                         |
| `isMultiProvider(provider)` | Czy jest zarejestrowany z `multi: true`?                                    |
| `hasScope(provider, scope)` | Czy `provider` deklaruje określony `Scope` (`provider.scope === scope`)?    |

## Wybór między typami dostawców {#choosing-between-provider-types}

| Jeśli masz …                                                            | Użyj                        |
| ----------------------------------------------------------------------- | --------------------------- |
| Klasę, którą możesz bezpośrednio wywołać przez `new`                    | `useClass`                  |
| Gotowy obiekt, literał lub stałą                                        | `useValue`                  |
| Funkcję tworzącą wartość (synchroniczną lub asynchroniczną)             | `useFactory`                |
| Jeden token, który powinien odzwierciedlać inny                         | `useToken`                  |
| Wiele niezależnych implementacji dostarczanych do jednego konsumenta    | `multi: true`               |
| Zależność warunkową opartą na kontekście lub konfiguracji               | `createConditionalProvider` |

## Antywzorce {#anti-patterns}

- **`useFactory` do trywialnego konstruowania.** Jeśli fabryka to tylko
  `() => new MyClass()`, użyj `useClass`.
- **`useValue` dla mutowalnego stanu współdzielonego.** Dostawca `useValue` za
  każdym razem przekazuje *tę samą referencję*. Jeśli konsumenci ją mutują,
  stan staje się globalny. Opakuj mutowalny stan w klasę.
- **Asynchroniczni dostawcy w gorących ścieżkach.** Asynchroniczne rozwiązywanie
  oczekuje na Promise przy każdym wywołaniu (w ramach zasięgu). Preferuj
  zachłanną inicjalizację asynchroniczną w hookach cyklu życia `onStart`.

## Zwalnianie zasobów i czyszczenie pamięci podręcznej {#disposal-and-cache-clearing}

`container.clearCache()` czyści zarówno zapisane w pamięci podręcznej instancje
kontenera, jak i bieżące wpisy `resolutionState.resolved` w trakcie wykonywania,
bez modyfikowania nadrzędnych `scopedInstances`. Współbieżne wywołania
`container.dispose()` śledzą aktywny graf zwalniania przez `AsyncLocalStorage`:
niezależni wywołujący oczekują na pełne zakończenie zwalniania zasobów przed
wyemitowaniem `LifecycleEvent.ContainerDisposed` (co można sprawdzić przez
`LifecycleManager.hasListeners(event)`), natomiast cykliczne zagnieżdżone
wywołania `dispose()` wracają natychmiast zamiast powodować zakleszczenie.
