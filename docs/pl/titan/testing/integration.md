---
sidebar_position: 3
id: "pl/titan/testing/integration"
slug: "/pl/docs/titan/testing/integration"
title: "Testy integracyjne"
description: "Uruchamianie prawdziwej instancji Application z atrapami infrastruktury."
locale: "pl"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# Testy integracyjne {#integration-tests}

Test integracyjny uruchamia prawdziwą instancję Titan `Application` z wybiórczo
zastąpioną infrastrukturą (fakes). Wykrywa błędy połączeń między komponentami (wiring), cyklu życia oraz
kompozycji modułów, których zwykłe testy jednostkowe nie są w stanie wychwycić.

Atrapy (fakes) są wstrzykiwane za pomocą opcji `providers` — tablicy krotek
`[token, providerDefinition]`, które `Application.create`
rejestruje po Twoich modułach, dzięki czemu nadpisują one własnych
dostawców modułów. Pełny opis mechanizmu znajdziesz w [Nadpisywanie DI](./di-overrides.md).

## Wzorzec {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = await Application.create({
      modules:   [AppModule],
      providers: [
        [Database, { useClass: FakeDatabase }],
        [REDIS,    { useValue: fakeRedis     }],
      ],
      disableGracefulShutdown: true,
    });
    await app.start();
    users = await app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (await app.resolve(Database)).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Co daje prawdziwa instancja Application {#what-you-get-from-a-real-application}

- **Cykl życia** działa normalnie. Wykonywane są `onInit` i `onStart` dla każdego dostawcy.
  Wykrywa błędy typu „zapomniałem użyć `await` na `connect()`”.
- **Połączenia (wiring)** są prawdziwe. Kontener rozwiązuje zależności z Twoich
  modułów, a nie z konfiguracji testu. Wykrywa brakujące lub błędnie otypowane
  eksporty.
- **Dekoratory** są aktywne. `@Cache`, `@RateLimit`, `@Auth`, `@Validate`
  działają normalnie. Wykrywa błędy kolejności dekoratorów.
- **Zdarzenia** są emitowane. Subskrybenci otrzymują zdarzenia `module:initialized`
  oraz zdarzenia cyklu życia. Wykrywa handlery, które ulegają awarii przy subskrypcji.

Czego unikasz:

- Warstwy transportu. Wywołania trafiają bezpośrednio do kontenera, a nie przez
  sieć.
- Prawdziwych backendów (baza danych, Redis, zewnętrzne API). Zastąp je atrapami
  przez tablicę krotek `providers`.

## Czas życia środowiska testowego {#fixture-lifetime}

Trzy wzorce:

### Na zestaw testów — najszybszy {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Dobry wybór, gdy większość testów współdzieli tę samą konfigurację. Ryzyko: wycieki stanu
między testami, jeśli zapomnisz o resecie w `beforeEach`.

### Na każdy test — najbezpieczniejszy {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Wolniejszy (uruchamianie przed każdym testem), ale bez wycieków stanu. Stosuj, gdy testy wymagają
odmiennych konfiguracji.

### Hybrydowy {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Właściwy kompromis dla większości zestawów testów.

## Funkcje pomocnicze {#helpers}

Wspólna konfiguracja testowa zasługuje na funkcję pomocniczą. Opcja `providers` ma typ
`Array<[InjectionToken<unknown>, Provider<unknown>]>`
(`CreateOptions`, `IModuleOptions.imports` w `packages/titan/src/application/application.ts`),
więc funkcja uruchamiająca na zestaw testów po prostu rozwija (spread) dowolne dodatkowe krotki:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  extraProviders: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = await Application.create({
    modules:   [AppModule],
    providers: [
      [Database, { useClass: FakeDatabase }],
      ...extraProviders,
    ],
    disableGracefulShutdown: true,
  });
  await app.start();
  return app;
}
```

Zmniejsza ilość powtarzalnego kodu w każdym pliku testowym:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Do mockowania, szpiegowania (spying) i rejestrowania interakcji na poziomie kontenera
bez uruchamiania pełnego cyklu życia sięgnij po narzędzia pomocnicze z
`@omnitron-dev/testing/titan` (`createTestModule`,
`MockProvider`, `createMockProvider`), opisane w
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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Testowanie asynchronicznych błędów uruchamiania {#testing-async-startup-failures}

```typescript
it('aborts start when onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await expect(app.start()).rejects.toThrow('boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Antywzorce {#anti-patterns}

- **Współdzielenie jednej aplikacji między wszystkimi zestawami testów.** Izolacja testów przestaje działać.
  Każdy zestaw powinien mieć własną instancję lub używać jednej z rygorystycznym resetowaniem stanu.
- **Zapominanie o `disableGracefulShutdown`.** Bez tej opcji każda
  aplikacja testowa rejestruje handlery SIGTERM, przez co wiele aplikacji testowych
  wchodzi sobie w drogę.
- **Korzystanie z prawdziwych backendów.** Testy stają się wolne i niestabilne. Używaj atrap;
  testy na prawdziwych backendach wydziel do osobnego, rzadziej uruchamianego zestawu.
- **Testowanie powiązań pojedynczej metody.** To zadanie dla testu jednostkowego.
  Testy integracyjne powinny obejmować interakcje na poziomie modułów.

→ Powrót do [Przegląd testowania](./overview.md).
