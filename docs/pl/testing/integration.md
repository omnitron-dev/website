---
sidebar_position: 3
id: "pl/testing/integration"
slug: "/pl/docs/testing/integration"
title: "Wzorce integracji"
description: "Rzeczywiste Application, atrapy na granicach systemu — wzorce, które dobrze się skalują."
locale: "pl"
canonicalId: "testing/integration"
canonicalSha256: "9e09319977dc1322"
---

# Wzorce integracji {#integration-patterns}

Warstwa integracyjna to miejsce, w którym ukrywa się ~70% błędów. Moduły łączą się ze sobą za pomocą rzeczywistego DI, ale usługi zewnętrzne (baza danych, mailer, dostawca płatności, S3) są zastępowane atrapami. To warstwa o najwyższym stosunku sygnału do szumu.

## Wzorzec bazowy {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `TestModuleOptions.modules` expects `IModule` instances (for example
    // `new AppModule()` or an object implementing `IModule`), not bare `@Module`
    // class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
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

- **`createTestModule`** składa kontener DI z Twoich modułów, nadpisań providerów i mocków na potrzeby testów na poziomie kontenera za pomocą `mod.getContainer()`. Gdy test wymaga pełnego cyklu życia `Application` (`start()` / `stop()`, hooków modułów, nasłuchiwaczy Netron), utwórz go bezpośrednio za pomocą `Application.create({ modules, providers, disableGracefulShutdown: true })` (zob. [zastrzeżenie dotyczące `TestModule.createApplication()`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`providers`** przyjmuje pary `[token, definition]` i zastępuje usługi na granicach zewnętrznych atrapami. `mocks` przyjmuje wpisy `{ token, mock, spy? }`, gdy potrzebujesz obiektu mock zamiast klasy.
- **`getContainer().resolve(...)`** wyciąga dowolny zarejestrowany element, w tym atrapy, dzięki czemu test może sprawdzić, co zostało wywołane.
- **`cleanup()`** zwalnia kontener i wszystko, co zostało przez niego uruchomione.

Izolacja transakcji nie jest częścią tego API — skonfiguruj ją we własnych hookach `beforeEach`/`afterEach` wokół połączenia rozwiązywanego przez Twój moduł albo przydziel każdemu workerowi własną bazę danych (zobacz poniżej).

## Wzorce atrap {#fake-patterns}

### Atrapa mailera {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Po prostu rejestruje wywołania. Po wykonaniu akcji wykonaj asercję na `sent`.

### Atrapa zegara {#fake-clock}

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

Używaj atrap timerów do **wszystkiego, co zależy od czasu** — backoffu, TTL, crona, debounce'u. Prawdziwe zegary sprawiają, że testy stają się wolne i niestabilne.

### Stubowanie zewnętrznego HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) przechwytuje ruch na warstwie sieciowej bez zmiany kodu aplikacji.

## Izolacja i czyszczenie bazy danych {#transaction-rollback-in-detail}

Użyj `DatabaseTestingModule.forTest(...)` oraz `DatabaseTestingService` z `@omnitron-dev/testing/titan`, gdy zestaw testów wymaga powtarzalnego czyszczenia schematu, seedowania lub izolowanych schematów per zestaw:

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
    new AppModule(),
  ],
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await mod.getContainer().resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Wywołuj `await dbTesting.beforeEach()` i `await dbTesting.afterEach()` w hookach testowych, aby czyścić i opcjonalnie ponownie seedować tabele między testami, a w teardown wywołuj `await dbTesting.afterAll()`. Gdy test zamyka własne zapytania PostgreSQL wewnątrz transakcji, `dbTesting.createSavepoint('sp1')` i `dbTesting.rollbackToSavepoint('sp1')` wycofują zagnieżdżone zmiany bez czyszczenia całej bazy danych. `assertDatabaseHas`, `assertDatabaseMissing` oraz `assertDatabaseCount` zwracają `Promise<boolean>` i nigdy same nie rzucają wyjątku — zawsze opakowuj je w `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Uwaga**: izolacja na poziomie transakcji obejmuje wyłącznie zapytania wykonywane na tym samym połączeniu; testy obejmujące wiele połączeń nie zobaczą niezatwierdzonych zapisów między transakcjami. Przenieś takie testy do E2E albo poczekaj na `DatabaseTestingModule.createIsolatedModule()`, który zwraca `Promise<{ module, service?, cleanup }>`.

## Test cyklu życia {#lifecycle-test}

```typescript
import { Application } from '@omnitron-dev/titan';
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

  const app = await Application.create({
    modules:                 [AModule, BModule],
    disableGracefulShutdown: true,
    processHandlers:         false,
  });
  await app.start();

  try {
    expect(calls).toEqual(['A', 'B']);
  } finally {
    await app.stop();
  }
});
```

Weryfikuje kolejność etapów cyklu życia, wywoływanie hooków oraz zwalnianie zasobów podczas czyszczenia.

## Integracja z bazą danych {#database-integration}

### SQLite w pamięci {#in-memory-sqlite}

Użyj `createTestDatabase` lub `withTestDatabase` z `@omnitron-dev/testing/titan` z opcją `forceSqlite: true`, gdy potrzebujesz szybkiego SQLite w pamięci bez zewnętrznych zależności:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      new AppModule(),
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

Stosuj, gdy:
- Testy wykonują głównie odczyty i nie korzystają z funkcji specyficznych dla Postgresa.
- Szybkość > realizm.

Bez `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })` automatycznie uruchamia kontener Dockera, gdy Docker jest dostępny, a w przeciwnym razie przełącza się awaryjnie na SQLite w pamięci (przekaż `requireDocker: true`, aby zamiast fallbacku zakończyć błędem).

### Prawdziwy Postgres {#real-postgres}

Używaj prawdziwego Postgresa, gdy istotne są RLS, wyzwalacze, blokady doradcze lub zapytania `jsonb`, albo gdy schemat jest specyficzny dla Postgresa. Współdzielony stos testowy jest dostępny przez helpery zmiennych środowiskowych:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Testowa baza danych zarządzana przez Dockera {#docker-managed-test-db}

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
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` }]],
  });
});
```

`port: 'auto'` prosi system operacyjny o wolny port i to właśnie pozwala uruchamiać kilka zestawów równolegle — stały port powoduje kolizje, a komunikat błędu wskazuje wtedy port, którego test nigdy nie wybrał.

## Testy integracyjne Netron {#netron-integration-tests}

```typescript
import { Application } from '@omnitron-dev/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';

describe('end-to-end users service', () => {
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    app = await Application.create({
      modules:                 [AppModule],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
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
    await app.stop();
  });

  it('returns a user over the wire', async () => {
    const users = client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

To najbardziej wartościowy test integracyjny — rzeczywisty format przesyłowy, rzeczywista serializacja, rzeczywiste uwierzytelnianie i rzeczywiste middleware. Wyłapuje ogromną klasę błędów, które umykają w testach z mockowanym RPC.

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

`waitForEvents` rozwiązuje się z jednym payloadem na każdą nazwę zdarzenia, w żądanej kolejności. Skonfiguruj oczekiwanie **przed** wywołaniem akcji — bez wyścigów. `createEventSpy(bus, 'user.created')` stanowi alternatywę, gdy chcesz inspekcjonować wszystko, co zostało wyemitowane, zamiast czekać wyłącznie na pierwsze zdarzenie.

## Niestandardowe trasy {#custom-routes}

Niestandardowe trasy działające obok RPC wymagają własnych testów:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Wywołaj trasę zwykłym `fetch`; wykonaj asercje na statusie, nagłówkach i treści odpowiedzi.

## Budżet wydajnościowy {#speed-budget}

Aby zestaw testów integracyjnych pozostał szybki:

| Poziom | Budżet na test |
| ---- | --------------- |
| Sam moduł | <50 ms |
| Z bazą w pamięci | <100 ms |
| Z wycofaniem transakcji Postgres | <200 ms |
| Z rzeczywistym żądaniem HTTP | <500 ms |
| Z uruchamianiem Dockera | wykluczony ze wspólnego zestawu |

Jeśli przekraczasz te limity, prawdopodobnie testujesz zbyt wiele naraz — podziel test albo przenieś go do E2E.

## Kwestie CI {#ci-considerations}

- **Równoległość**: Vitest uruchamia osobne procesy dla każdego pliku. Testy w obrębie jednego pliku współdzielą proces; testy w różnych plikach nie. Ograniczaj stan na poziomie pliku do minimum.
- **Połączenia z bazą danych**: ogranicz rozmiar puli w konfiguracji testowej; wielu równoległych workerów + duża pula = wyczerpanie połączeń.
- **Ponowne użycie kontenerów**: w CI preferuj ponowne wykorzystywanie kontenerów Dockera między uruchomieniami (oznacz je znaną nazwą i wyłącz automatyczne zatrzymywanie).
- **Aktualizacje snapshotów**: wymagaj jawnego `pnpm test --update` — nigdy nie aktualizuj snapshotów automatycznie w CI.

## Dobre praktyki {#best-practices}

- **Jeden test, jedno zachowanie.** Niepowodzenie testu powinno wskazywać na jedną konkretną zmianę.
- **Prawdziwe DI w testach integracyjnych**, a nie stuby. Stubowanie DI maskuje błędy okablowania zależności.
- **Prawdziwy cykl życia Application**, a nie zamockowane hooki.
- **Nadpisuj na granicach**: mailer, dostawca płatności, zewnętrzne API. Nie nadpisuj wewnętrznych usług.
- **Zastępuj zegar atrapą**, nigdy nie używaj sleep.

## Antywzorce {#anti-patterns}

- **Asercje na wyjściu logów.** Logi się zmieniają; wykonuj asercje na obserwowalnym stanie.
- **Asercje na stanie prywatnym.** Używaj publicznych API do inspekcji.
- **Uzależnianie kolejności testów.** Każdy test musi działać samodzielnie.
- **Współdzielenie aplikacji między testami** bez prawidłowego resetu. Wycieki stanu między testami są podstępne.
- **Testy snapshotowe dla niedeterministycznych danych wyjściowych.** Znaczniki czasu, identyfikatory, hashe — wykluczaj je albo sanityzuj.

## Zobacz też {#see-also}

- [Przegląd testowania](./index.md)
- [Pakiet testowy](./testing-package.md) — `createTestModule` oraz API do testowania bazy danych
- [Testowanie komponentów React](./react.md)
- [Testowanie międzyśrodowiskowe](./cross-runtime.md)
- [Titan / Testowanie / Nadpisania DI](../titan/testing/di-overrides.md)
