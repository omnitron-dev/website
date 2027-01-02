---
sidebar_position: 2
id: "pl/titan/testing/di-overrides"
slug: "/pl/docs/titan/testing/di-overrides"
title: "Nadpisywanie zależności DI"
description: "Zastępowanie dostawców na potrzeby testów — implementacje fake, stub oraz warianty w pamięci (in-memory)."
locale: "pl"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "5f35420691cd7f9b"
---

# Nadpisywanie zależności DI {#di-overrides}

Centralna rola kontenera ułatwia testowanie: wystarczy zastąpić dowolnego
dostawcę obiektem testowym (test double), a każdy konsument otrzyma ten obiekt
bez żadnych zmian w kodzie. Niniejsza strona stanowi zestawienie sposobów
podmiany dostawcy w testach Titan — na poziomie kontenera, na poziomie
`Application.create` oraz za pomocą narzędzi pomocniczych z
`@omnitron-dev/testing/titan`.

## Jak działa nadpisywanie {#how-overriding-works}

Kontener Nexus indeksuje rejestracje według tokenu i **domyślnie odrzuca
zduplikowane rejestracje** (`DuplicateRegistrationError`), chyba że przekażesz
`{ override: true }`. Nadpisanie wymaga więc albo rejestracji z opcją
`{ override: true }` przed rozwiązaniem zależnego singletona, albo podmiany
modułu, który rejestruje dany token.

Definicja dostawcy ma standardowy format Nexus (jeden z `useClass`,
`useValue`, `useFactory`, `useToken` lub sam konstruktor — zobacz
`Provider` w `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Aby zastąpić istniejącą rejestrację w kontenerze lub w `Application`, przekaż
`{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` udostępnia ten sam interfejs jako `app.register(token,
provider, { override: true })`.

## Nadpisywanie w `Application` a `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` dodaje dostawców — NIE nadpisuje tokenów modułów"}
`Application.create({ modules: [AppModule], providers: [...] })` rejestruje każdą
krotkę `[token, providerDefinition]` **bez `{ override: true }`**
(`packages/titan/src/application/application.ts`). Jeśli `AppModule` (lub dowolny
zaimportowany moduł) zdążył już zarejestrować `Database`, przekazanie
`providers: [[Database, { useClass: FakeDatabase }]]` rzuci wyjątek
`DuplicateRegistrationError`.
:::

Aby w teście integracyjnym nadpisać dostawcę rejestrowanego już przez moduł,
użyj jednego z poniższych trzech wzorców:

1. **Wywołanie `app.container.register(..., { override: true })` przed startem** na `new Application(...)` (użyj `app.container` przy bezpośredniej rejestracji tokenów klasowych, ponieważ `Application.register` / `Application.resolve` wymagają `Token<T>`):

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Podmiana testowa na poziomie modułu** (`FakeDatabaseModule` importowany przez `TestAppModule`
   zamiast `DatabaseModule` i przekazywany do `Application.create(TestAppModule, ...)`
   — zobacz [Nadpisywanie na poziomie modułu](#module-level-overrides) poniżej).
3. **`createTestModule(...)`** z `@omnitron-dev/testing/titan` (do testów na poziomie
   kontenera z użyciem `.override(token).useClass(...)` / `.mock(...)` — zobacz poniżej).

Użyj `Application.create({ modules: [UsersModule], providers: [[token, def]] })`,
gdy dostarczasz **niezarejestrowane** zależności najwyższego poziomu (tokeny, których `UsersModule`
oczekuje, lecz sam ich nie rejestruje):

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

Po zakończeniu rejestracji modułów i dostawców `Application.create()` wywołuje
`container.eagerlyInitialize()`, dzięki czemu dostawcy singletonów — w tym Twoje implementacje fake
— są tworzeni przed zakończeniem `create()`.

## Fake a mock a stub {#fake-vs-mock-vs-stub}

Trzy podejścia, wszystkie poprawne:

- **Fake** — działająca implementacja oparta na prostszym magazynie danych
  (baza w pamięci, pamięć podręczna in-memory). Najlepsza do testów integracyjnych
  okablowania zależności.
- **Mock** — programowalny obiekt testowy rejestrujący wywołania i zwracający
  skonfigurowane odpowiedzi (`vi.fn()`). Najlepszy do testów jednostkowych logiki
  biznesowej.
- **Stub** — odpowiedź zakodowana na stałe, bez dodatkowego programowania.

## Kanoniczny fake {#a-canonical-fake}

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

Podepnij go za pomocą `{ override: true }` przed wywołaniem `start()`, a następnie resetuj go w `beforeEach`:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

Ten sam fake sprawdza się na każdym poziomie testów — jednostkowym, integracyjnym oraz e2e.

## Narzędzia pomocnicze `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Pakiet testowy udostępnia narzędzia pomocnicze dla poziomu kontenera w
podścieżce **`@omnitron-dev/testing/titan`** (wpis `"./titan"` w
mapie `exports` pakietu). **Nie** są one eksportowane z
głównego punktu wejścia pakietu — zawsze importuj je z tej podścieżki:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Opakowują one `TestContainer` (podklasę `Container`), a nie uruchomioną
`Application`. Używaj ich, gdy potrzebujesz precyzyjnego mockowania, szpiegowania
i rejestrowania interakcji bez uruchamiania pełnego cyklu życia aplikacji.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` zwraca `TestModule`
(`createTestModule` w `packages/testing/src/titan/test-module.ts`). Dostępne opcje
(`TestModuleOptions`, ten sam plik, linie 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

Tylko `.override(token).useValue/useClass/useFactory` przekazuje `{ override: true }`
pod spodem. `options.mocks`, `.mock()` oraz `.stub()` dokonują rejestracji **bez**
`{ override: true }` — używaj ich dla niezarejestrowanych tokenów (przekazanie
już zarejestrowanego tokenu rzuca `DuplicateRegistrationError`; użyj `.override()`,
aby zastąpić istniejącą rejestrację). Zauważ również, że `.stub()` opakowuje
właściwości niebędące funkcjami w `vi.fn(() => value)`:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Spis metod (`TestModule`):

| Metoda | Działanie |
| ------ | ------ |
| `mock(token, mock, spy?)` | Rejestruje `mock` jako wartość niezarejestrowanego tokenu (bez `{ override: true }`); opcjonalnie opakowuje jego metody w szpiegów (spies). |
| `stub(token, partial)` | Rejestruje częściową implementację dla niezarejestrowanego tokenu (opakowuje właściwości niebędące funkcjami w `vi.fn(() => value)`). |
| `override(token)` | Zwraca `{ useValue, useClass, useFactory }` z `{ override: true }` — zastępuje istniejące rejestracje. |
| `spy(token, method)` | Śledzi wywołania metody na już zarejestrowanej instancji. |
| `get(token)` | Rozwiązuje zależność z kontenera testowego. |
| `resetMocks()` / `clearMocks()` / `restore()` | Zarządzanie cyklem życia mocków. |
| `cleanup()` | Czyści i przywraca stan kontenera testowego. |

> **Ostrzeżenie (`v0.4.51`):** `TestModule.createApplication()` rzuca `TypeError`,
> ponieważ próbuje przypisać wartość do właściwości tylko do odczytu `Application.container`.
> Do testów na poziomie kontenera używaj `harness.get(token)`, a do testów pełnego
> cyklu życia utwórz `new Application({ processHandlers: false, disableGracefulShutdown: true })`
> + `app.registerModule(...)` + `app.container.register(..., { override: true })`
> + `await app.start()` (lub użyj modułu testowego w `Application.create` — zobacz [Testy integracyjne](./integration.md)).

### `MockProvider` i `createMockProvider` {#mockprovider-and-createmockprovider}

Dwa odrębne narzędzia pomocnicze (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (linie 112–126) — opakowuje zwykły obiekt tak, aby każda
funkcja stała się `vi.fn()`. Przekaż utworzoną instancję bezpośrednio do
dostawcy `useValue`:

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

**`createMockProvider(config)`** (linie 95–97) — buduje
`MockProviderDI` na podstawie obiektu konfiguracyjnego
(`MockProviderConfig`, linie 9–15: `{ token, value?, factory?,
spy?, autoMock? }`). Wywołaj `.getProvider()`, aby uzyskać definicję
dostawcy Nexus:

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

Gdy ustawisz `autoMock: true` (bez `value`/`factory`), dostawca jest
obiektem proxy, który leniwie zwraca `vi.fn()` przy odczycie każdej właściwości —
przydatne dla zależności, którą trzeba dostarczyć, ale nigdy nie jest wywoływana.

## Nadpisywanie na poziomie modułu {#module-level-overrides}

Czasami chcesz nadpisać cały *moduł*, a nie pojedynczego
dostawcę. Zdefiniuj wariant testowy i zaimportuj go zamiast produkcyjnego:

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

Jest to przydatne do podmieniania warstwy infrastruktury (bazy danych, Redis, magazynu plików)
na implementacje przyjazne testom w wielu testach jednocześnie. Zwróć uwagę, że wykorzystuje to
składnię dekoratora modułu `{ provide, useClass }`, odmienną od
krotek w `create({ providers: [[token, def]] })`.

## Szpiegowanie bez zastępowania {#spying-without-replacing}

Czasami chcesz jedynie obserwować wywołania bez zmiany zachowania:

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

Szpieg (spy) opakowuje implementację, a nie ją zastępuje. Metoda
pomocnicza `TestModule.spy(token, method)` działa analogicznie na kontenerze
testowym.

## Wzorzec „dwa prawdziwe, jeden fake” {#the-two-real-one-fake-pattern}

Popularna konfiguracja integracyjna — prawdziwy logger, prawdziwa konfiguracja, baza danych fake,
prawdziwe serwisy (gdy `UsersModule` sam nie rejestruje `Database`,
tablica `providers` dostarcza go bezpośrednio):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Pozwala wychwycić błędy w powiązaniach zależności bez ponoszenia kosztów prawdziwej bazy danych.

## Antywzorce {#anti-patterns}

- **Zbyt częste nadpisywanie.** Test, w którym każdy dostawca jest zamockowany,
  testuje sam test, a nie kod. Nadpisuj wyłącznie to, co rzeczywiście musisz
  kontrolować.
- **Współdzielone, mutowalne obiekty fake między testami.** Dwa testy współdzielące jedną
  instancję `FakeDatabase` widzą nawzajem swoje dane. Twórz świeży obiekt fake dla każdego testu lub wywołuj
  `reset()` w `beforeEach`.
- **Testowanie frameworka.** Weryfikacja tego, czy kontener poprawnie rozwiązuje dostawców,
  należy do zadań frameworka. Testuj swój kod i zaufaj frameworkowi.
