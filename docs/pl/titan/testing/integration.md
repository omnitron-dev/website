---
sidebar_position: 3
id: "pl/titan/testing/integration"
slug: "/pl/docs/titan/testing/integration"
title: "Testy integracyjne"
description: "Uruchamianie prawdziwej instancji Application z atrapami infrastruktury."
locale: "pl"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# Testy integracyjne {#integration-tests}

Test integracyjny uruchamia prawdziwą instancję `Application` z Titan z wybiórczo podmienioną na atrapy infrastrukturą. Wykrywa błędy połączeń między komponentami, cyklu życia i kompozycji modułów, których zwykłe testy jednostkowe nie są w stanie wychwycić.

Zastąp dostawców infrastruktury przed wywołaniem `app.start()`, używając `new Application(...)` + `app.registerModule(AppModule)` + `app.register(token, def, { override: true })` (lub podmień moduł infrastruktury w `TestAppModule`). Zauważ, że `Application.create({ providers })` rejestruje dodatkowych dostawców głównych **bez** `{ override: true }` i rzuca `DuplicateRegistrationError`, jeśli dany moduł zarejestrował już ten token. Pełny opis mechanizmu znajdziesz w sekcji [Nadpisywanie DI](./di-overrides.md).

## Wzorzec {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(Database, { useClass: FakeDatabase }, { override: true });
    app.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Co zyskujesz dzięki prawdziwej instancji Application {#what-you-get-from-a-real-application}

- **Cykl życia** działa naprawdę: wywoływane są metody `onInit` / `onDestroy` dostawców oraz `onStart` / `onStop` w `@Module`. Wykrywa to błędy typu „zapomniałem dodać `await` przed `connect()`”.
- **Połączenia** są rzeczywiste. Kontener rozwiązuje dostawców z Twoich modułów, a nie z konfiguracji testu. Wykrywa brakujące lub błędnie otypowane eksporty.
- **Dekoratory** są aktywne: działają interceptory opakowujące (`@Retry`, `@Timeout`, `@Memoize`) oraz metadane DI (pamiętaj, że sprawdzenia `@Auth` i `@Contract` na warstwie RPC wykonują się dla wywołań sieciowych Netron, a `@RateLimit`/`@Cache` z `@omnitron-dev/titan/decorators` służą wyłącznie jako metadane).
- **Zdarzenia** są emitowane. Subskrybenci otrzymują `module:registered`, `module:started`, `module:stopped` oraz zdarzenia cyklu życia. Wykrywa to handlery, które powodują awarię podczas subskrypcji.

Czego nie testujesz:

- Warstwy transportu. Wywołania przechodzą bezpośrednio przez kontener, a nie przez sieć.
- Prawdziwych backendów (bazy danych, Redis, zewnętrznych API). Zastępujesz je atrapami przez `app.register(..., { override: true })` lub moduł testowy.

## Czas życia środowiska testowego {#fixture-lifetime}

Trzy wzorce:

### Na zestaw testów — najszybszy {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Dobre rozwiązanie, gdy większość testów współdzieli tę samą konfigurację. Ryzyko: wycieki stanu między testami, jeśli zapomnisz o resecie w `beforeEach`.

### Na pojedynczy test — najbezpieczniejszy {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Wolniejsze podejście (uruchamianie od nowa dla każdego testu), ale brak wycieku stanu. Stosuj wtedy, gdy testy wymagają odmiennych konfiguracji.

### Hybrydowy {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Optymalny kompromis dla większości zestawów testów.

## Funkcje pomocnicze {#helpers}

Wspólna konfiguracja testowa zasługuje na funkcję pomocniczą, która rejestruje `AppModule` i aplikuje nadpisania z `{ override: true }` przed `start()`:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Zmniejsza to ilość powtarzalnego kodu w każdym pliku testowym:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Aby mockować, szpiegować i rejestrować interakcje na poziomie kontenera bez uruchamiania pełnego cyklu życia, sięgnij po narzędzia pomocnicze z `@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`, `createMockProvider`), opisane w sekcji [Nadpisywanie DI](./di-overrides.md).

## Testowanie hooków cyklu życia {#testing-lifecycle-hooks}

```typescript
it('calls onInit in dependency order', async () => {
  const order: string[] = [];

  @Injectable()
  class A implements OnInit {
    async onInit() { order.push('A'); }
  }
  @Injectable()
  class B implements OnInit {
    constructor(private a: A) {}
    async onInit() { order.push('B'); }
  }

  @Module({ providers: [A, B] })
  class TestModule {}

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Testowanie asynchronicznych błędów uruchamiania {#testing-async-startup-failures}

Ponieważ `Application.create()` wykonuje `container.eagerlyInitialize()`, rzucenie wyjątku przez `onInit()` zachłannego dostawcy odrzuca samo wywołanie `Application.create()`. Rzucenie wyjątku przez `onStart()` w `@Module` odrzuca `app.start()` i pozostawia `app.state === 'failed'`:

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Antywzorce {#anti-patterns}

- **Współdzielenie jednej aplikacji we wszystkich zestawach testów.** Prowadzi to do utraty izolacji testów. Każdy zestaw powinien mieć własną instancję albo korzystać z jednej przy rygorystycznym resetowaniu stanu.
- **Pomijanie `processHandlers: false`.** Bez `processHandlers: false` każda aplikacja testowa podłącza handlery `SIGTERM`/`SIGINT`/`SIGHUP` oraz obsługi błędów krytycznych do `process`, przez co wiele aplikacji testowych wchodzi sobie w drogę. (Połącz z `disableGracefulShutdown: true`, jeśli chcesz również pominąć domyślne zadania zamykania).
- **Korzystanie z prawdziwych backendów.** Testy stają się powolne i niestabilne. Używaj atrap; testy z prawdziwymi backendami zostaw na osobny, rzadziej uruchamiany zestaw.
- **Testowanie połączenia pojedynczej metody.** To zadanie dla testu jednostkowego. Testy integracyjne powinny obejmować interakcje na poziomie modułów.

→ Powrót do [Przegląd testowania](./overview.md).
