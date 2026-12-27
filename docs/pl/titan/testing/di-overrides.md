---
sidebar_position: 2
id: "pl/titan/testing/di-overrides"
slug: "/pl/docs/titan/testing/di-overrides"
title: "Nadpisywanie DI"
description: "Zastępowanie providerów na potrzeby testów — fake'i, stuby i implementacje w pamięci."
locale: "pl"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# Nadpisywanie DI {#di-overrides}

Centralna rola kontenera ułatwia testowanie: wystarczy zastąpić dowolnego providera obiektem testowym (test double), a każdy konsument rozwiąże tę zastępczą implementację bez zmian w kodzie. Niniejsza strona stanowi przewodnik opisujący, *jak* podmieniać providery w testach Titan — na poziomie kontenera, na poziomie `Application.create` oraz za pomocą narzędzi pomocniczych z `@omnitron-dev/testing/titan`.

## Jak działa nadpisywanie {#how-overriding-works}

Kontener Nexus indeksuje rejestracje według tokenu i **wygrywa ostatnia rejestracja dla danego tokenu**. Nadpisanie polega więc po prostu na ponownym zarejestrowaniu tokenu z inną definicją providera po umieszczeniu oryginalnej.

Definicja providera ma standardowy kształt Nexus (jedna z opcji `useClass`, `useValue`, `useFactory`, `useToken` lub sam konstruktor — zobacz `Provider` w `Provider` w `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Aby wymusić ponowną rejestrację ponad istniejącą, przekaż `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` udostępnia ten sam interfejs jako `app.register(token, provider, { override: true })`.

## Nadpisywanie przez `Application.create` {#overriding-through-applicationcreate}

Gdy uruchamiasz pełną aplikację na potrzeby testu integracyjnego, przekaż opcję `providers` — tablicę **krotek** `[token, providerDefinition]`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = await Application.create({
  modules:   [AppModule],
  providers: [
    [Database, { useClass: FakeDatabase }],
    [REDIS,    { useValue: fakeRedis     }],
  ],
  disableGracefulShutdown: true,
});
```

Kształt opcji `providers` jest zdefiniowany przez `CreateOptions` w `IModuleOptions.imports` w `packages/titan/src/application/application.ts`:

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` rejestruje je w kontenerze **po** połączeniu modułów (`Application.create`–288 — moduły w liniach 269–274, a `providers` bezpośrednio po nich), dzięki czemu definicja z każdej krotki wygrywa z tym, co moduł zadeklarował dla tego samego tokenu. Nie ma oddzielnej opcji `overrides` — to `providers` jest mechanizmem nadpisywania.

Definicja providera w każdej krotce używa standardowego kształtu Nexus:

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

Po zakończeniu rejestracji modułów i providerów funkcja `create()` wywołuje `container.eagerlyInitialize()` (`Application.create`), dzięki czemu providery typu singleton — w tym Twoje fake'i — zostają utworzone przed zakończeniem działania `create()`.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Trzy style, każdy poprawny:

- **Fake** — działająca implementacja oparta na prostszym magazynie danych (baza w pamięci, cache w pamięci). Najlepsza do testów integracyjnych okablowania.
- **Mock** — programowalny obiekt zastępczy, który rejestruje wywołania i zwraca skonfigurowane odpowiedzi (`vi.fn()`). Najlepszy do testów jednostkowych logiki biznesowej.
- **Stub** — odpowiedź zakodowana na sztywno, bez dodatkowego programowania.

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

Podepnij go przez `providers`, a następnie resetuj w `beforeEach`:

```typescript
const app = await Application.create({
  modules:   [AppModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Ten sam fake działa na każdym poziomie testów — jednostkowym, integracyjnym i e2e.

## Narzędzia pomocnicze `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Pakiet testowy dostarcza narzędzia pomocnicze działające na poziomie kontenera pod podścieżką **`@omnitron-dev/testing/titan`** (wpis `"./titan"` w mapie `exports` pakietu). **Nie** są one eksportowane z katalogu głównego pakietu — zawsze importuj z podścieżki:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Opakowują one `TestContainer` (podklasę `Container`), a nie uruchomioną instancję `Application`. Używaj ich, gdy potrzebujesz precyzyjnego mockowania, szpiegowania (spying) i rejestrowania interakcji bez uruchamiania pełnego cyklu życia.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` zwraca `TestModule` (`createTestModule` w `packages/testing/src/titan/test-module.ts`). Jej opcje (`TestModuleOptions`, ten sam plik, linie 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` pełni tu rolę kanału nadpisywania — każdy wpis rejestruje `{ useValue: mock }` dla swojego tokenu (z opcjonalnym opakowaniem w spy). `TestModule` udostępnia także interfejs fluent API:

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

Przegląd metod (`TestModuleBuilder.mock`–159):

| Metoda | Efekt |
| ------ | ------ |
| `mock(token, mock, spy?)` | Rejestruje `mock` jako wartość tokenu; opcjonalnie opakowuje jego metody w obiekty spy. |
| `stub(token, partial)` | Rejestruje częściową implementację. |
| `override(token)` | Zwraca `{ useValue, useClass, useFactory }` — wybierz jedną z opcji. |
| `spy(token, method)` | Śledzi wywołania metody już zarejestrowanej instancji (spy). |
| `get(token)` | Rozwiązuje zależność z kontenera testowego. |
| `resetMocks()` / `clearMocks()` / `restore()` | Kontrola cyklu życia mocków. |
| `cleanup()` | Zatrzymuje aplikację (jeśli wywołano `createApplication()`) i przywraca stan kontenera. |

> `TestModule.createApplication()` tworzy instancję `Application` i podłącza
> kontener testowy, ale **nie wywołuje `start()`** — służy do testów
> rozwiązywania zależności w kontenerze, a nie testów cyklu życia. Aby
> przetestować rzeczywisty cykl życia (`onStart`, kolejność modułów, hooki),
> uruchom aplikację przez `Application.create({ ..., providers: [...] })` i
> samodzielnie wywołaj `app.start()` (zobacz [Testy integracyjne](./integration.md)).

### `MockProvider` i `createMockProvider` {#mockprovider-and-createmockprovider}

Dwa odrębne narzędzia pomocnicze (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (linie 112–126) — opakowuje zwykły obiekt tak, aby każda funkcja stała się `vi.fn()`. Przekaż instancję bezpośrednio do providera `useValue`:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[MAILER, { useValue: mailer }]],
  disableGracefulShutdown: true,
});

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (linie 95–97) — buduje `MockProviderDI` na podstawie obiektu konfiguracyjnego (`MockProviderConfig`, linie 9–15: `{ token, value?, factory?, spy?, autoMock? }`). Wywołaj `.getProvider()`, aby uzyskać definicję providera Nexus:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[DATABASE, dbMock.getProvider()]],  // → { useValue: ... }
  disableGracefulShutdown: true,
});
```

Z opcją `autoMock: true` (i bez `value`/`factory`) provider jest obiektem proxy, który leniwie zwraca `vi.fn()` dla każdej odczytywanej właściwości — wygodne rozwiązanie dla zależności, którą trzeba dostarczyć, ale której nigdy się nie wywołuje.

## Nadpisywanie na poziomie modułów {#module-level-overrides}

Czasami chcesz nadpisać cały *moduł*, a nie pojedynczego providera. Zdefiniuj wariant testowy i zaimportuj go zamiast prawdziwego:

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
  disableGracefulShutdown: true,
});
```

Przydatne przy zamianie infrastruktury (baza danych, Redis, system plików) na implementacje przyjazne testom w wielu zestawach testów. Zwróć uwagę, że używa to formatu `{ provide, useClass }` z dekoratora modułu, odmiennego od krotek w `create({ providers: [[token, def]] })`.

## Szpiegowanie bez zastępowania {#spying-without-replacing}

Czasami chcesz obserwować wywołania bez zmiany zachowania:

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

Obiekt spy opakowuje implementację, a nie ją zastępuje. Metoda pomocnicza `TestModule.spy(token, method)` robi to samo w kontekście kontenera testowego.

## Wzorzec „dwa prawdziwe, jeden fake” {#the-two-real-one-fake-pattern}

Typowa konfiguracja integracyjna — prawdziwy logger, prawdziwa konfiguracja, fake bazy danych, prawdziwe serwisy:

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

Wychwytuje błędy połączeń między komponentami bez ponoszenia kosztów prawdziwej bazy danych.

## Antywzorce {#anti-patterns}

- **Zbyt częste nadpisywanie.** Test, w którym każdy provider jest zamockowany, testuje sam test, a nie kod. Nadpisuj tylko to, co musisz kontrolować.
- **Mutowalne fake'i współdzielone między testami.** Dwa testy współdzielące jedną instancję `FakeDatabase` widzą nawzajem swoje dane. Używaj świeżego fake'a w każdym teście lub wywołuj `reset()` w `beforeEach`.
- **Testowanie samego frameworka.** Odpowiedź na pytanie „czy kontener rozwiązuje providery?” należy do zadań frameworka. Testuj swój kod; zaufaj frameworkowi.
