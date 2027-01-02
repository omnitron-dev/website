---
sidebar_position: 3
id: "pl/testing/integration"
slug: "/pl/docs/testing/integration"
title: "Wzorce integracyjne"
description: "Prawdziwe Application, atrapy na granicach systemu — sprawdzone receptury, które dobrze się skalują."
locale: "pl"
canonicalId: "testing/integration"
canonicalSha256: "b2a564f1cbd886b0"
---

# Wzorce integracyjne {#integration-patterns}

Warstwa integracyjna to miejsce, w którym ukrywa się ~70% błędów. Moduły łączą się ze sobą za pomocą prawdziwego mechanizmu DI, ale zewnętrzne usługi (baza danych, mailer, dostawca płatności, S3) są zastępowane atrapami. To warstwa o najwyższym stosunku sygnału do szumu.

## Wzorzec bazowy {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let app: Application;

  beforeEach(async () => {
    app = new Application({
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    app.register(PAYMENT_PROVIDER, { useClass: FakeProvider }, { override: true });
    await app.start();
  });

  afterEach(async () => {
    await app.stop();
  });

  it('happy path', async () => {
    const users = app.resolve(UsersService);
    const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Elementy składowe:

- **`Application` z `registerModule` + `app.register(..., { override: true })`**
  spina klasy udekorowane `@Module` oraz fabryki `DynamicModule` (`forRoot`,
  `forTest`) z pełnym DI i hookami cyklu życia. Używaj `createTestModule` z
  `@omnitron-dev/testing/titan` wyłącznie do zwykłych obiektów `IModule` z Nexus (na
  przykład `createModule({ name, providers, imports })`) oraz nadpisywania
  providerów wyłącznie w kontenerze — `createTestModule` wywołuje bezpośrednio
  `Container.loadModule` i nie odczytuje metadanych dekoratora `@Module` ani
  deskryptorów `DynamicModule` bez właściwości `.name` (zobacz
  [zastrzeżenie dotyczące `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** podmienia
  usługi na zewnętrznych granicach przed wywołaniem `app.start()`. (Przekazanie
  `providers` do `Application.create({ modules, providers })` rejestruje dodatkowe
  root providery bez `{ override: true }` i rzuca `DuplicateRegistrationError`,
  jeśli któryś z modułów zarejestrował już ten token.)
- **`app.resolve(...)`** wyciąga dowolnego providera, w tym atrapy, dzięki czemu test może
  sprawdzić, co zostało wywołane.
- **`app.stop()`** czyści kontener i w uporządkowany sposób uruchamia hooki zamykające.

Izolacja transakcji nie jest częścią tego API — skonfiguruj ją we własnym
`beforeEach`/`afterEach` wokół połączenia, które rozwiązuje Twój moduł, albo
przydziel każdemu workerowi osobną bazę danych (zobacz poniżej).

## Wzorce atrap (fakes) {#fake-patterns}

### Atrapa mailera {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Po prostu rejestruje wywołania. Po wykonaniu akcji sprawdzaj asercje na `sent`.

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

Używaj fałszywych timerów dla **wszystkiego, co zależy od czasu** — backoffu,
TTL, crona, debounce. Prawdziwe zegary sprawiają, że testy są wolne i niestabilne.

### Stubowanie zewnętrznych żądań HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) przechwytuje ruch w warstwie sieciowej
bez konieczności zmiany kodu aplikacji.

## Izolacja i czyszczenie bazy danych {#transaction-rollback-in-detail}

Użyj `DatabaseTestingModule.forTest(...)` oraz `DatabaseTestingService` z
`@omnitron-dev/testing/titan`, gdy zestaw testów wymaga powtarzalnego czyszczenia schematu,
seedowania lub izolowanych schematów per zestaw:

```typescript
import { Application } from '@omnitron-dev/titan';
import {
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

// Load DynamicModules (`forTest` / `forRoot`) and `@Module` classes through
// `Application.create(...)`, not `createTestModule(...)`.
const app = await Application.create({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
  processHandlers: false,
  disableGracefulShutdown: true,
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await app.container.resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Wywołuj `await dbTesting.beforeEach()` i `await dbTesting.afterEach()` w swoich
hookach testowych, aby czyścić i opcjonalnie ponownie seedować tabele między testami, oraz
wywołuj `await dbTesting.afterAll()` podczas sprzątania po testach. Aby uzyskać izolację
transakcyjną bez czyszczenia całej bazy danych, opakuj ciało testu w
`dbTesting.runInTransaction(async (trx) => ...)` lub
`dbTesting.runWithSavepoints(async (trx) => ...)` (pamiętaj, że `createSavepoint`
i `rollbackToSavepoint` zawsze rzucają wyjątek w `v0.4.48`, ponieważ `currentTransaction`
jest nieustawione). `assertDatabaseHas`, `assertDatabaseMissing`
i `assertDatabaseCount` zwracają `Promise<boolean>` i same nigdy nie rzucają wyjątków —
zawsze opakowuj je w `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Zastrzeżenie**: izolacja na poziomie transakcji obejmuje wyłącznie zapytania w ramach tego samego
połączenia; testy korzystające z wielu połączeń nie zobaczą niezatwierdzonych zapisów
między transakcjami. Przenieś takie przypadki do E2E albo poczekaj na wynik
`DatabaseTestingModule.createIsolatedModule()`, które zwraca
`Promise<{ module, service?, cleanup }>`.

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

Weryfikuje kolejność cyklu życia, wywoływanie hooków oraz zwalnianie zasobów podczas czyszczenia.

## Integracja z bazą danych {#database-integration}

### SQLite w pamięci {#in-memory-sqlite}

Użyj `createTestDatabase` lub `withTestDatabase` z `@omnitron-dev/testing/titan`
z opcją `forceSqlite: true`, gdy potrzebujesz szybkiego SQLite w pamięci bez zewnętrznych zależności:

```typescript
import { Application } from '@omnitron-dev/titan';
import { withTestDatabase, DatabaseTestingModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const app = await Application.create({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.start();
  try {
    // Run assertions against ctx.connection
  } finally {
    await app.stop();
  }
});
```

Używaj, gdy:
- Testy wykonują głównie odczyty i nie korzystają z funkcji specyficznych dla Postgresa.
- Szybkość > realizm.

Bez `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
automatycznie uruchamia kontener Dockera, jeśli Docker jest dostępny, a w przeciwnym razie
przełącza się na SQLite w pamięci (przekaż `requireDocker: true`, aby zakończyć test błędem
zamiast przełączenia na SQLite).

### Prawdziwy Postgres {#real-postgres}

Użyj prawdziwego Postgresa, gdy istotne są RLS, wyzwalacze, blokady doradcze (advisory locks) lub
zapytania jsonb, albo gdy schemat jest specyficzny dla Postgresa. Współdzielony
stos testowy jest dostępny przez pomocniki zmiennych środowiskowych:

```typescript
import { Application } from '@omnitron-dev/titan';
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

const app = new Application({
  processHandlers: false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }, { override: true });
await app.start();
```

### Testowa baza danych zarządzana przez Dockera {#docker-managed-test-db}

Gdy zestaw testów potrzebuje własnej instancji zamiast współdzielonego stosu:

```typescript
import { Application } from '@omnitron-dev/titan';
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;
let app: Application;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(async () => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  app = new Application({
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(
    DATABASE_URL_TOKEN,
    { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` },
    { override: true },
  );
  await app.start();
});
```

`port: 'auto'` prosi system operacyjny o wolny port i to właśnie pozwala na
równoległe uruchamianie wielu zestawów testów — stały port powoduje kolizje, a błąd
wskazuje port, którego test nigdy świadomie nie wybrał.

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
    const port = app.netron!.transportServers.get('http')!.port!;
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

To test integracyjny o najwyższej wartości — sprawdza rzeczywisty format przesyłanych danych,
prawdziwą serializację, prawdziwe uwierzytelnianie oraz prawdziwe middleware. Wyłapuje
ogromną klasę błędów, które umykają w testach z mockowanym RPC.

## Asercje oparte na zdarzeniach {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const bus = app.resolve(EVENT_BUS_TOKEN);
  const users = app.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` rozwiązuje się z jednym payloadem na każdą nazwę zdarzenia, w kolejności
zgodnej z żądaniem. Ustaw oczekiwanie **przed** wywołaniem akcji — bez wyścigów (race conditions).
Alternatywą jest `createEventSpy(bus, 'user.created')`, gdy chcesz
inspekcjonować wszystko, co zostało wyemitowane, zamiast czekać tylko na pierwsze zdarzenie.

## Niestandardowe trasy {#custom-routes}

Niestandardowe trasy działające obok RPC wymagają własnych testów:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Odpytuj trasę zwykłym `fetch`; sprawdzaj status, nagłówki i
treść odpowiedzi.

## Budżet wydajnościowy {#speed-budget}

Aby zestaw testów integracyjnych pozostał szybki:

| Poziom | Budżet na test |
| ------ | -------------- |
| Sam moduł | <50 ms |
| Z bazą w pamięci | <100 ms |
| Z rollbackiem Postgresa | <200 ms |
| Z pełnym żądaniem HTTP | <500 ms |
| Ze startem kontenera Dockera | wykluczone ze standardowego zestawu |

Jeśli przekraczasz te limity, prawdopodobnie testujesz zbyt wiele w jednym
teście — podziel go albo przenieś do E2E.

## Kwestie związane z CI {#ci-considerations}

- **Równoległość**: Vitest uruchamia osobne procesy (fork) per plik. Testy w jednym pliku
  współdzielą proces; testy między plikami nie. Utrzymuj stan na poziomie pliku
  na minimalnym poziomie.
- **Połączenia z bazą danych**: ogranicz rozmiar puli w konfiguracji testowej; wiele
  równoległych workerów + duża pula = wyczerpanie połączeń.
- **Ponowne użycie kontenerów**: w CI preferuj ponowne wykorzystywanie kontenerów Dockera
  między uruchomieniami (oznacz znaną nazwą + wyłącz automatyczne zatrzymywanie).
- **Aktualizacje snapshotów**: wymagaj jawnego `pnpm test --update`
  — nigdy nie aktualizuj snapshotów automatycznie w CI.

## Dobre praktyki {#best-practices}

- **Jeden test, jedno zachowanie.** Test kończący się porażką powinien wskazywać na
  pojedynczą zmianę.
- **Prawdziwe DI w testach integracyjnych**, a nie stuby. Stubowanie DI ukrywa błędy
  okablowania (wiring).
- **Prawdziwy cykl życia `Application`**, a nie zamockowane hooki.
- **Nadpisuj na granicach systemu**: mailer, dostawca płatności, zewnętrzne
  API. Nie nadpisuj wewnętrznych usług.
- **Zastępuj zegar atrapą**, nigdy nie używaj `sleep`.

## Antywzorce {#anti-patterns}

- **Asercje na podstawie logów.** Logi się zmieniają; sprawdzaj obserwowalny
  stan.
- **Asercje na prywatnym stanie.** Używaj publicznego API do inspekcji.
- **Uzależnianie kolejności testów.** Każdy test musi działać niezależnie.
- **Współdzielenie instancji `app` między testami** bez odpowiedniego resetu. Wycieki
  stanu między testami są podstępne.
- **Testy snapshotowe dla niedeterministycznych danych wyjściowych.** Znaczniki czasu,
  identyfikatory, hashe — wykluczaj je albo sanityzuj.

## Zobacz też {#see-also}

- [Przegląd testowania](./index.md)
- [Pakiet testowy](./testing-package.md) — `createTestModule` oraz API do testowania bazy danych
- [Testowanie komponentów React](./react.md)
- [Testowanie między środowiskami uruchomieniowymi](./cross-runtime.md)
- [Titan / Testowanie / Nadpisywanie DI](../titan/testing/di-overrides.md)
