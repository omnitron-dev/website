---
sidebar_position: 2
id: "pl/titan/testing/di-overrides"
slug: "/pl/docs/titan/testing/di-overrides"
title: "Nadpisywanie zależności DI"
description: "Zastępowanie dostawców na potrzeby testów — atrapy (fakes), zaślepki (stubs) oraz implementacje w pamięci."
locale: "pl"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# Nadpisywanie zależności DI {#di-overrides}

Centralna rola kontenera ułatwia testowanie: wystarczy zastąpić dowolnego dostawcę obiektem testowym (test double), a każdy konsument rozwiąże ten obiekt bez żadnych zmian w kodzie. Ta strona stanowi dokumentację referencyjną opisującą, *jak* podmieniać dostawców w testach aplikacji Titan — na poziomie kontenera, na poziomie `Application.create` oraz przy użyciu narzędzi pomocniczych z `@omnitron-dev/testing/titan`.

## Jak działa nadpisywanie {#how-overriding-works}

Kontener Nexus indeksuje rejestracje według tokenów i **domyślnie odrzuca zduplikowane rejestracje** (`DuplicateRegistrationError`), chyba że przekażesz opcję `{ override: true }`. Nadpisanie wymaga zatem albo rejestracji z opcją `{ override: true }` przed rozwiązaniem zależnego singletona, albo podmiany modułu rejestrującego dany token.

Definicja dostawcy ma standardową strukturę Nexus (jedna z opcji: `useClass`, `useValue`, `useFactory`, `useToken` lub sam konstruktor — zobacz `Provider` w `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Aby zastąpić istniejącą rejestrację w kontenerze lub w `Application`, przekaż `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` udostępnia ten sam interfejs poprzez `app.register(token, provider, { override: true })`.

## Nadpisywanie w `Application` a `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` dodaje dostawców — NIE nadpisuje tokenów modułów"}
`Application.create({ modules: [AppModule], providers: [...] })` rejestruje każdą krotkę `[token, providerDefinition]` **bez `{ override: true }`** (`packages/titan/src/application/application.ts`). Jeśli `AppModule` (lub dowolny zaimportowany moduł) zarejestrował już `Database`, przekazanie `providers: [[Database, { useClass: FakeDatabase }]]` spowoduje rzucenie błędu `DuplicateRegistrationError`.
:::

Aby w teście integracyjnym nadpisać dostawcę, którego moduł już rejestruje, użyj jednego z poniższych trzech wzorców:

1. **Wywołanie `app.register(..., { override: true })` przed uruchomieniem** na instancji `new Application(...)`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
app.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Testowa podmiana na poziomie modułu** (`FakeDatabaseModule` zaimportowany przez `TestAppModule` zamiast `DatabaseModule`, przekazany do `Application.create(TestAppModule, ...)` — zobacz sekcję [Nadpisywanie na poziomie modułów](#module-level-overrides) poniżej).
3. **`createTestModule(...)`** z pakietu `@omnitron-dev/testing/titan` (do testów na poziomie kontenera z użyciem `.override(token).useClass(...)` / `.mock(...)` — zobacz poniżej).

Używaj `Application.create({ modules: [UsersModule], providers: [[token, def]] })`, gdy dostarczasz **niezarejestrowane** zależności na poziomie głównym (tokeny, których oczekuje `UsersModule`, ale sam ich nie rejestruje):

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Gdy rejestracja modułów oraz dostawców dobiegnie końca, `Application.create()` wywołuje `container.eagerlyInitialize()`, więc dostawcy typu singleton — w tym także Twoje atrapy — są konstruowani jeszcze przed rozwiązaniem obietnicy z `create()`.

## Fake, mock oraz stub {#fake-vs-mock-vs-stub}

Trzy podejścia, wszystkie poprawne:

- **Fake (atrapa)** — działająca implementacja oparta na prostszym magazynie danych (baza danych w pamięci, pamięć podręczna w pamięci). Najlepsza do testów integracyjnych okablowania zależności.
- **Mock** — programowalny zamiennik, który rejestruje wywołania i zwraca skonfigurowane odpowiedzi (`vi.fn()`). Najlepszy do testów jednostkowych logiki biznesowej.
- **Stub (zaślepka)** — zakodowana na stałe odpowiedź, bez możliwości programowania.

## Kanoniczny przykład atrapy (fake) {#a-canonical-fake}

```typescript
import type { Database, User, NewUser } from './types.js';

export class FakeDatabase implements Database {
  private readonly users = new Map<string, User>();

  async findUser(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: NewUser): Promise<User> {
    const user = { id: crypto.randomUUID(), ...input };
    this.users.set(user.id, user);
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  /** Test affordance: wipe between tests. */
  reset(): void {
    this.users.clear();
  }
}
```

Podłącz ją za pomocą `{ override: true }` przed wywołaniem `start()`, a następnie resetuj w `beforeEach`:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Ta sama atrapa sprawdza się na każdym poziomie testów — jednostkowym, integracyjnym oraz e2e.

## Narzędzia pomocnicze `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Pakiet testowy dostarcza narzędzia pomocnicze na poziomie kontenera pod ścieżką podrzędną **`@omnitron-dev/testing/titan`** (wpis `"./titan"` w mapie `exports` pakietu). **Nie** są one eksportowane z głównego punktu wejścia pakietu — zawsze importuj je ze ścieżki podrzędnej:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Opakowują one `TestContainer` (podklasę `Container`), a nie uruchomioną instancję `Application`. Używaj ich, gdy potrzebujesz precyzyjnego mockowania, szpiegowania (spying) i rejestrowania interakcji bez uruchamiania pełnego cyklu życia aplikacji.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` zwraca obiekt `TestModule` (`createTestModule` w `packages/testing/src/titan/test-module.ts`). Jego opcje (`TestModuleOptions`, ten sam plik, wiersze 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` pełni tu rolę kanału nadpisywania — każdy wpis rejestruje `{ useValue: mock }` dla swojego tokena (z opcjonalnym opakowaniem w szpiegi). `TestModule` udostępnia także płynne API (fluent API):

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Spis metod (`TestModuleBuilder.mock`–159):

| Metoda | Działanie |
| ------ | --------- |
| `mock(token, mock, spy?)` | Rejestruje `mock` jako wartość tokena; opcjonalnie opakowuje jego metody w szpiegi. |
| `stub(token, partial)` | Rejestruje częściową implementację. |
| `override(token)` | Zwraca `{ useValue, useClass, useFactory }` — wybierz jedną opcję. |
| `spy(token, method)` | Szpieguje metodę już zarejestrowanej instancji. |
| `get(token)` | Rozwiązuje zależność z kontenera testowego. |
| `resetMocks()` / `clearMocks()` / `restore()` | Kontrola cyklu życia mocków. |
| `cleanup()` | Zatrzymuje aplikację (jeśli wywołano `createApplication()`) i przywraca stan kontenera. |

> `TestModule.createApplication()` tworzy instancję `Application` i podłącza do niej kontener testowy, ale **nie wywołuje `start()`** — służy do testów rozwiązywania zależności w kontenerze, a nie do testów cyklu życia. Aby przetestować rzeczywisty cykl życia (`onStart`, kolejność modułów, hooki), uruchom aplikację poprzez `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.register(..., { override: true })` (lub za pomocą modułu testowego w `Application.create`) i wywołaj `app.start()` samodzielnie (zobacz [Testy integracyjne](./integration.md)).

### `MockProvider` oraz `createMockProvider` {#mockprovider-and-createmockprovider}

Dwa odrębne narzędzia pomocnicze (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (wiersze 112–126) — opakowuje zwykły obiekt tak, aby każda funkcja stała się `vi.fn()`. Przekaż instancję bezpośrednio do dostawcy `useValue`:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (wiersze 95–97) — buduje `MockProviderDI` na podstawie obiektu konfiguracyjnego (`MockProviderConfig`, wiersze 9–15: `{ token, value?, factory?, spy?, autoMock? }`). Wywołaj `.getProvider()`, aby uzyskać definicję dostawcy Nexus:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

Z opcją `autoMock: true` (oraz bez `value`/`factory`) dostawca jest obiektem proxy, który leniwie zwraca `vi.fn()` dla każdej odczytywanej właściwości — przydatne w przypadku zależności, którą musisz dostarczyć, ale której nigdy nie wywołujesz.

## Nadpisywanie na poziomie modułów {#module-level-overrides}

Czasami chcesz nadpisać cały *moduł*, a nie pojedynczego dostawcę. Zdefiniuj wariant testowy i zaimportuj go zamiast prawdziwego:

```typescript
@Module({
  providers: [{ provide: Database, useClass: FakeDatabase }],
  exports:   [Database],
})
class FakeDatabaseModule {}

@Module({
  imports: [
    FakeDatabaseModule,   // instead of DatabaseModule
    UsersModule,
    OrdersModule,
  ],
})
class TestAppModule {}

const app = await Application.create(TestAppModule, {
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Przydatne przy podmienianiu infrastruktury (bazy danych, Redis, magazyn plików) na implementacje przyjazne testom w wielu plikach testowych. Zauważ, że wykorzystuje to kształt dekoratora modułu `{ provide, useClass }`, różny od krotki `create({ providers: [[token, def]] })`.

## Szpiegowanie bez zastępowania {#spying-without-replacing}

Czasami chcesz obserwować wywołania bez zmiany zachowania:

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

Szpieg opakowuje implementację, ale jej nie zastępuje. Narzędzie pomocnicze `TestModule.spy(token, method)` robi to samo w odniesieniu do kontenera testowego.

## Wzorzec „dwa prawdziwe, jeden fake” {#the-two-real-one-fake-pattern}

Typowa konfiguracja integracyjna — prawdziwy logger, prawdziwa konfiguracja, atrapa bazy danych, prawdziwe usługi (gdy `UsersModule` sam nie rejestruje `Database`, `providers` dostarcza go bezpośrednio):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Pozwala wyłapać błędy w połączeniach zależności bez ponoszenia kosztów prawdziwej bazy danych.

## Antywzorce {#anti-patterns}

- **Nadmierne nadpisywanie.** Test, w którym każdy dostawca jest zamockowany, testuje sam test, a nie kod. Nadpisuj wyłącznie to, co musisz kontrolować.
- **Współdzielone, mutowalne atrapy między testami.** Dwa testy współdzielące jedną instancję `FakeDatabase` widzą nawzajem swoje dane. Użyj świeżej atrapy w każdym teście albo wywołuj `reset()` w `beforeEach`.
- **Testowanie frameworka.** Weryfikacja tego, „czy kontener rozwiązuje dostawców?”, należy do zadań frameworka. Testuj swój kod; ufaj frameworkowi.
