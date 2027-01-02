---
sidebar_position: 3
id: "pl/titan/testing/integration"
slug: "/pl/docs/titan/testing/integration"
title: "Testy integracyjne"
description: "Uruchamianie prawdziwej instancji Application z atrapami infrastruktury."
locale: "pl"
canonicalId: "titan/testing/integration"
canonicalSha256: "313574dcbdff8939"
---

# Testy integracyjne {#integration-tests}

Test integracyjny uruchamia prawdziwą instancję Titan `Application` z selektywnie
podstawionymi atrapami infrastruktury. Wyłapuje błędy wiązania zależności,
cyklu życia oraz kompozycji modułów, których nie są w stanie wykryć czyste
testy jednostkowe.

Zastępuj dostawców infrastruktury przed wywołaniem `app.start()`, używając
`new Application(...)` + `app.registerModule(AppModule)` +
`app.container.register(token, def, { override: true })` (użyj `app.container`,
gdy przekazujesz konstruktory klas, ponieważ `Application.register` / `resolve`
wymagają `Token<T>`; możesz też podmienić moduł infrastruktury w `TestAppModule`).
Zauważ, że `Application.create({ providers })` rejestruje dodatkowych
dostawców głównych **bez** `{ override: true }` i rzuca
`DuplicateRegistrationError`, jeśli któryś moduł już zarejestrował dany token.
Zobacz [Nadpisywanie DI](./di-overrides.md), aby poznać pełny mechanizm.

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
    app.container.register(Database, { useClass: FakeDatabase }, { override: true });
    app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.container.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.container.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Co zyskujesz dzięki prawdziwej instancji Application {#what-you-get-from-a-real-application}

- **Cykl życia** działa naprawdę: wywoływane są hooki `onInit` / `onDestroy`
  dostawców oraz `onStart` / `onStop` w `@Module`. Wyłapuje błędy typu
  „zapomniałem użyć `await` przed `connect()`”.
- **Wiązanie zależności** jest prawdziwe. Kontener rozwiązuje dostawców z
  Twoich modułów, a nie z konfiguracji testowej. Wyłapuje brakujące lub
  błędnie typowane eksporty.
- **Dekoratory** działają: aktywne są przechwytywacze opakowujące (`@Retry`,
  `@Timeout`, `@Memoize`) oraz metadane DI (pamiętaj, że sprawdzenia `@Auth` i
  `@Contract` warstwy RPC działają przy wywołaniach sieciowych Netron, a
  `@RateLimit`/`@Cache` z `@omnitron-dev/titan/decorators` są wyłącznie
  metadanymi).
- **Zdarzenia** są emitowane. Subskrybenci otrzymują `module:registered`,
  `module:started`, `module:stopped` oraz zdarzenia cyklu życia. Wyłapuje
  handlery, które ulegają awarii przy subskrypcji.

Czego nie obejmuje:

- Warstwy transportu. Wywołania przechodzą bezpośrednio przez kontener, a nie
  przez sieć.
- Prawdziwych backendów (bazy danych, Redis, zewnętrzne API). Zastąp je
  atrapami za pomocą `app.register(..., { override: true })` lub modułu
  testowego.

## Czas życia fixture'ów {#fixture-lifetime}

Trzy podejścia:

### Na zestaw testów (per-suite) — najszybsze {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Sprawdza się dobrze, gdy większość testów współdzieli tę samą konfigurację.
Ryzyko: wyciek stanu między testami, jeśli zapomnisz o resecie w `beforeEach`.

### Na test (per-test) — najbezpieczniejsze {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Wolniejsze (uruchamianie od nowa dla każdego testu), ale brak wycieku stanu.
Stosuj, gdy testy wymagają odrębnych konfiguracji.

### Hybrydowe {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Właściwa równowaga dla większości zestawów testów.

## Funkcje pomocnicze {#helpers}

Wspólna konfiguracja testów zasługuje na funkcję pomocniczą, która rejestruje
`AppModule` i aplikuje nadpisania z `{ override: true }` przed `start()`:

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
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Ogranicza powtarzalny kod w każdym pliku testowym:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Aby mockować, szpiegować i rejestrować interakcje na poziomie kontenera bez
uruchamiania pełnego cyklu życia, sięgnij po narzędzia pomocnicze z
`@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`,
`createMockProvider`) opisane w dokumencie
[Nadpisywanie DI](./di-overrides.md).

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

Ponieważ `Application.create()` wykonuje `container.eagerlyInitialize()`,
rzucenie błędu w `onInit()` zachłannego dostawcy powoduje odrzucenie samego
wywołania `Application.create()`. Rzucenie błędu w `onStart()` w `@Module`
odrzuca `app.start()` i pozostawia `app.state === 'failed'`:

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

- **Współdzielenie jednej aplikacji we wszystkich zestawach testów.** Psuje to
  izolację testów. Każdy zestaw powinien mieć własną instancję; albo używaj
  jednej i resetuj ją rygorystycznie.
- **Pomijanie `processHandlers: false`.** Bez `processHandlers: false` każda
  testowa aplikacja rejestruje na `process` obsługę `SIGTERM`/`SIGINT`/`SIGHUP`
  oraz błędów krytycznych, przez co wiele testowych aplikacji wzajemnie sobie
  przeszkadza. (Połącz to z `disableGracefulShutdown: true`, gdy chcesz
  również pominąć domyślne zadania zamykania).
- **Używanie prawdziwych backendów.** Testy stają się wolne i niestabilne.
  Używaj atrap; testy na prawdziwych backendach zachowaj do osobnego, rzadziej
  uruchamianego zestawu.
- **Testowanie wiązania pojedynczej metody.** To zadanie dla testów
  jednostkowych. Testy integracyjne powinny obejmować interakcje na poziomie
  modułów.

→ Powrót do [Przeglądu testowania](./overview.md).
