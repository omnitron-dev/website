---
sidebar_position: 3
id: "pl/testing/integration"
slug: "/pl/docs/testing/integration"
title: "Wzorce testów integracyjnych"
description: "Prawdziwa aplikacja, zaślepione granice — receptury, które dobrze się skalują."
locale: "pl"
canonicalId: "testing/integration"
canonicalSha256: "3f61bffeb4e0d74e"
---

# Wzorce testów integracyjnych {#integration-patterns}

Warstwa integracyjna to miejsce, w którym ukrywa się ok. 70% błędów. Moduły
łączą się za pomocą prawdziwego mechanizmu DI, ale usługi zewnętrzne (baza danych,
serwer poczty, operator płatności, S3) są zaślepiane. To warstwa o najwyższym
stosunku sygnału do szumu.

## Podstawowy wzorzec {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
      providers: [
        [MAILER_TOKEN, { useClass: FakeMailer }],
        [PAYMENT_PROVIDER, { useClass: FakeProvider }],
      ],
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('happy path', async () => {
    const container = mod.getContainer();
    const users = container.resolve(UsersService);
    const mailer = container.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Elementy składowe:

- **`createTestModule`** składa kontener z Twoich modułów,
  nadpisań providerów i mocków. Wywołaj na nim `createApplication()`, gdy
  test potrzebuje pełnego cyklu życia `Application`, a nie tylko samego
  kontenera.
- **`providers`** przyjmuje pary `[token, definition]` i zastępuje
  usługi na granicach zewnętrznych zaślepkami (fakes). `mocks` przyjmuje
  wpisy `{ token, mock, spy? }`, gdy zamiast klasy wolisz użyć obiektu
  mockującego.
- **`getContainer().resolve(...)`** wyciąga dowolny zarejestrowany element,
  w tym zaślepki, dzięki czemu test może sprawdzić, co zostało wywołane.
- **`cleanup()`** zwalnia kontener i wszystko, co zostało przez niego uruchomione.

Izolacja transakcji nie jest częścią tego API — skonfiguruj ją we własnych
hookach `beforeEach`/`afterEach` wokół połączenia rozwiązywanego przez Twój moduł
albo przydziel każdemu workerowi osobną bazę danych (zobacz niżej).

## Wzorce zaślepek {#fake-patterns}

### Zaślepka mailera {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Po prostu rejestruje wywołania. Po wykonaniu akcji wykonaj asercję na `sent`.

### Fałszywy zegar {#fake-clock}

```typescript
import { vi } from 'vitest';

beforeEach(() => vi.useFakeTimers());
afterEach(()  => vi.useRealTimers());

it('respects backoff', async () => {
  const promise = withRetry(() => failOnce());
  await vi.advanceTimersByTimeAsync(500);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(await promise).toBe('success');
});
```

Używaj fałszywych timerów do **wszystkiego, co zależy od czasu** — backoffu,
TTL, zadań cron czy debounce'a. Prawdziwy zegar sprawia, że testy są wolne i niestabilne.

### Zaślepione zewnętrzne HTTP {#stubbed-external-http}

```typescript
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

const server = setupServer(
  http.get('https://api.partner.example/v1/users/:id', () =>
    HttpResponse.json({ id: 'remote-1', email: 'partner@x.com' })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(()  => server.close());
```

[`msw`](https://mswjs.io/) przechwytuje żądania na poziomie warstwy sieciowej
bez konieczności zmieniania kodu aplikacji.

## Izolacja i czyszczenie bazy danych {#transaction-rollback-in-detail}

Użyj `DatabaseTestingModule.forTest(...)` oraz `DatabaseTestingService` z pakietu
`@omnitron-dev/testing/titan`, gdy zestaw testów wymaga powtarzalnego czyszczenia schematu,
seedowania danych lub odizolowanych schematów dla każdego zestawu:

```typescript
import {
  createTestModule,
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

const mod = createTestModule({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
});

const dbTesting = mod.getContainer().resolve(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Wywołuj `await dbTesting.beforeEach()` oraz `await dbTesting.afterEach()` w swoich
hookach testowych, aby czyścić i opcjonalnie ponownie seedować tabele między testami,
a w fazie zamykania wywołaj `await dbTesting.afterAll()`. Gdy test opakowuje własne
zapytania PostgreSQL w transakcję, `dbTesting.createSavepoint('sp1')` i
`dbTesting.rollbackToSavepoint('sp1')` wycofują zagnieżdżone zmiany bez
czyszczenia całej bazy danych, natomiast `assertDatabaseHas`,
`assertDatabaseMissing` oraz `assertDatabaseCount` bezpośrednio weryfikują zapisane wiersze.

**Zastrzeżenie**: izolacja w zakresie transakcji obejmuje wyłącznie zapytania wykonywane
na tym samym połączeniu; testy korzystające z wielu połączeń nie zobaczą niezatwierdzonych
zapisów między transakcjami. Przenieś takie przypadki do testów E2E albo użyj `DatabaseTestingModule.createIsolatedModule()`.

## Test cyklu życia {#lifecycle-test}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { Module } from '@omnitron-dev/titan/decorators';
import type { IModule } from '@omnitron-dev/titan/nexus';

it('runs lifecycle hooks in module order', async () => {
  const calls: string[] = [];

  @Module({ providers: [] })
  class AModule implements IModule {
    readonly name = 'A';
    async onStart() { calls.push('A'); }
  }

  @Module({ imports: [AModule], providers: [] })
  class BModule implements IModule {
    readonly name = 'B';
    async onStart() { calls.push('B'); }
  }

  const mod = createTestModule({ modules: [new AModule(), new BModule()] });
  const app = await mod.createApplication();
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await mod.cleanup();
});
```

Weryfikuje kolejność cyklu życia, wywoływanie hooków oraz zwalnianie zasobów podczas czyszczenia.

## Integracja z bazą danych {#database-integration}

### SQLite w pamięci {#in-memory-sqlite}

Użyj `createTestDatabase` lub `withTestDatabase` z pakietu `@omnitron-dev/testing/titan`
z opcją `forceSqlite: true`, gdy potrzebujesz szybkiej bazy SQLite w pamięci bez zewnętrznych zależności:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

Używaj tego podejścia, gdy:
- Testy wykonują głównie odczyty i nie korzystają z funkcji specyficznych dla Postgresa.
- Szybkość > realizm.

Bez opcji `forceSqlite: true`, wywołanie `createTestDatabase({ dialect: 'postgres' })`
automatycznie uruchamia kontener Docker, jeśli Docker jest dostępny, a w przeciwnym razie
przełącza się na bazę SQLite w pamięci (przekaż `requireDocker: true`, aby zamiast tego zgłosić błąd).

### Prawdziwy Postgres {#real-postgres}

Użyj prawdziwego Postgresa, gdy istotne są RLS, wyzwalacze, blokady doradcze (advisory locks)
lub zapytania jsonb, albo gdy schemat jest specyficzny dla Postgresa. Współdzielony
stos testowy jest dostępny przez pomocniki zmiennych środowiskowych:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Testowa baza danych zarządzana przez Docker {#docker-managed-test-db}

Gdy zestaw testów potrzebuje własnej instancji zamiast współdzielonego stosu:

```typescript
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(() => {
  const port = postgres.ports.get(5432);
  mod = createTestModule({
    modules: [AppModule],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` prosi system operacyjny o wolny port i właśnie to umożliwia
równoległe uruchamianie kilku zestawów testów — stały port powoduje kolizje,
a komunikat błędu wskazuje wtedy port, którego test nigdy nie wybierał.

## Testy integracyjne Netron {#netron-integration-tests}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';
import type { Application } from '@omnitron-dev/titan';

describe('end-to-end users service', () => {
  let mod: TestModule;
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    mod = createTestModule({ modules: [AppModule] });
    app = await mod.createApplication();
    await app.start();

    // Register the transport server with `port: 0` and read back the port
    // the OS assigned — the server reports the port it bound, not the one
    // it was asked for.
    const port = app.netron.transportServers.get('http')!.port!;
    client = new NetronClient({ url: `http://localhost:${port}` });
    await client.connect();
  });

  afterEach(async () => {
    await client.disconnect();
    await mod.cleanup();
  });

  it('returns a user over the wire', async () => {
    const users = await client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

To test integracyjny o najwyższej wartości — sprawdza rzeczywisty format przesyłany po sieci,
rzeczywistą serializację, rzeczywiste uwierzytelnianie oraz rzeczywisty middleware. Wyłapuje
ogromną klasę błędów, które umykają w testach z mockowanym RPC.

## Asercje sterowane zdarzeniami {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const container = mod.getContainer();
  const bus = container.resolve(EVENT_BUS_TOKEN);
  const users = container.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` zwraca po jednym ładunku na każdą nazwę zdarzenia, w żądanej kolejności.
Ustaw oczekiwanie **przed** wywołaniem akcji — bez ryzyka wyścigów.
Alternatywą jest `createEventSpy(bus, 'user.created')`, gdy chcesz
inspekcjonować wszystkie wyemitowane zdarzenia zamiast czekać na pierwsze.

## Własne trasy {#custom-routes}

Własne trasy działające obok RPC wymagają osobnych testów:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Wyślij żądanie na trasę zwykłym `fetch`; zweryfikuj status, nagłówki i treść odpowiedzi.

## Budżet czasowy {#speed-budget}

Aby zestaw testów integracyjnych pozostał szybki:

| Poziom | Budżet na test |
| ---- | --------------- |
| Sam moduł | <50 ms |
| Z bazą danych w pamięci | <100 ms |
| Z wycofaniem transakcji w Postgresie | <200 ms |
| Z prawdziwym zapytaniem HTTP | <500 ms |
| Z uruchamianiem Dockera | wykluczone ze zwykłego zestawu |

Jeśli przekraczasz te limity, prawdopodobnie testujesz za dużo naraz —
podziel test albo przenieś go do E2E.

## Kwestie związane z CI {#ci-considerations}

- **Równoległość**: Vitest uruchamia osobne procesy dla każdego pliku. Testy w ramach
  jednego pliku współdzielą proces; testy między plikami — nie. Ograniczaj stan na
  poziomie pliku do minimum.
- **Połączenia z bazą danych**: ogranicz rozmiar puli w konfiguracji testów; wielu
  równoległych workerów + duża pula = wyczerpanie puli połączeń.
- **Ponowne użycie kontenerów**: w CI preferuj ponowne wykorzystywanie kontenerów Docker
  między uruchomieniami (nadaj znaną nazwę i wyłącz automatyczne zatrzymywanie).
- **Aktualizacje snapshotów**: wymagaj jawnego `pnpm test --update`
  — nigdy nie aktualizuj automatycznie w CI.

## Dobre praktyki {#best-practices}

- **Jeden test, jedno zachowanie.** Test kończący się błędem powinien wskazywać na
  pojedynczą zmianę.
- **Prawdziwy mechanizm DI w testach integracyjnych**, a nie stuby. Stuby DI ukrywają
  błędy konfiguracji powiązań.
- **Prawdziwy cykl życia Application**, nie zamockowane hooki.
- **Nadpisuj na granicach**: mailer, operator płatności, zewnętrzne API.
  Nie nadpisuj usług wewnętrznych.
- **Zastępuj zegar fałszywym**, nigdy nie używaj sleep.

## Antywzorce {#anti-patterns}

- **Asercje na podstawie logów.** Logi się zmieniają; wykonuj asercje na
  obserwowalnym stanie.
- **Asercje na stanie prywatnym.** Używaj publicznych API do inspekcji.
- **Uzależnianie kolejności testów.** Każdy test musi działać samodzielnie.
- **Współdzielenie aplikacji między testami** bez prawidłowego resetu. Wycieki stanu
  między testami są bardzo podstępne.
- **Testy snapshotowe dla niedeterministycznych danych wyjściowych.** Znaczniki czasu,
  identyfikatory, hasze — wykluczaj je albo sanityzuj.

## Zobacz także {#see-also}

- [Przegląd testów](./index.md)
- [Pakiet testowy](./testing-package.md) — `createTestModule` oraz API do testowania bazy danych
- [Testowanie komponentów React](./react.md)
- [Testowanie między środowiskami uruchomieniowymi](./cross-runtime.md)
- [Titan / Testowanie / Nadpisania DI](../titan/testing/di-overrides.md)
