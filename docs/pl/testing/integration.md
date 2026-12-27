---
sidebar_position: 3
id: "pl/testing/integration"
slug: "/pl/docs/testing/integration"
title: "Wzorce integracyjne"
description: "Prawdziwa instancja Application, atrapy na granicach systemu — receptury, które dobrze się skalują."
locale: "pl"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# Wzorce integracyjne {#integration-patterns}

Warstwa integracyjna to miejsce, w którym ukrywa się około 70% błędów. Moduły łączą się ze sobą za pomocą prawdziwego mechanizmu DI, ale usługi zewnętrzne (baza danych, mailer, dostawca płatności, S3) są zastępowane atrapami. Jest to warstwa o najwyższym stosunku sygnału do szumu.

## Wzorzec bazowy {#the-base-pattern}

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

- **`createTestModule`** składa kontener z Twoich modułów, nadpisań providerów oraz mocków. Wywołaj na nim `createApplication()`, gdy test wymaga pełnego cyklu życia `Application`, a nie samego kontenera.
- **`providers`** przyjmuje pary `[token, definition]` i zastępuje usługi na granicach zewnętrznych atrapami. `mocks` przyjmuje wpisy `{ token, mock, spy? }`, gdy zamiast klasy potrzebujesz obiektu mocka.
- **`getContainer().resolve(...)`** wyciąga dowolną zależność, w tym atrapy, dzięki czemu test może sprawdzić, co zostało wywołane.
- **`cleanup()`** zwalnia kontener oraz wszystko, co ten uruchomił.

Izolacja transakcji nie jest częścią tego API — skonfiguruj ją samodzielnie w `beforeEach`/`afterEach` wokół połączenia rozwiązywanego przez Twój moduł lub przydziel każdemu workerowi własną bazę danych (patrz niżej).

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

Używaj fałszywych timerów do **wszystkiego, co zależy od czasu** — mechanizmów backoff, TTL, zadań cron, debounce. Prawdziwe zegary sprawiają, że testy są wolne i niestabilne.

### Zaślepianie zewnętrznego HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) przechwytuje ruch w warstwie sieciowej bez konieczności zmiany kodu aplikacji.

## Wycofywanie transakcji w szczegółach {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

Pod maską:

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- Każdy test zaczyna z czystym stanem bazy danych.
- Brak operacji `TRUNCATE` między testami — rozwiązanie o rzędy wielkości szybsze.
- Izolacja testów jest prawdziwa (transakcja widzi wyłącznie dane początkowe, a następnie własne zapisy).

**Zastrzeżenie**: testy obejmujące wiele połączeń nie zobaczą nawzajem swoich zapisów (różne transakcje). Przenieś takie przypadki do testów E2E.

## Test cyklu życia {#lifecycle-test}

```typescript
it('runs onStart hooks in dependency order', async () => {
  const calls: string[] = [];

  class AModule implements OnStart {
    async onStart() { calls.push('A'); }
  }
  class BModule implements OnStart {
    async onStart() { calls.push('B'); }
  }

  const app = await createTestApp({
    modules: [
      { provide: 'A', useClass: AModule },
      { provide: 'B', useClass: BModule, dependencies: ['A'] },
    ],
  });
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await app.dispose();
});
```

Weryfikuje kolejność cyklu życia, uruchamianie hooków oraz propagację błędów.

## Integracja z bazą danych {#database-integration}

### SQLite w pamięci {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

Używaj, gdy:
- Testy wykonują głównie odczyty i nie korzystają z funkcji specyficznych dla Postgresa.
- Szybkość > realizm.

### Prawdziwy Postgres {#real-postgres}

Używaj prawdziwego Postgresa, gdy istotne są RLS, wyzwalacze, blokady doradcze (advisory locks) lub zapytania jsonb albo gdy schemat jest specyficzny dla Postgresa. Współdzielony stos testowy jest dostępny poprzez helpery środowiskowe:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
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
  mod = createTestModule({
    modules: [AppModule],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` prosi system operacyjny o wolny port i to właśnie dzięki temu kilka zestawów testów może działać równolegle — stały port powoduje kolizje, a komunikat błędu wskazuje wtedy port, którego test nigdy nie wybierał.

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

To test integracyjny o najwyższej wartości — rzeczywisty format przesyłu danych (wire format), rzeczywista serializacja, rzeczywiste uwierzytelnianie i rzeczywiste middleware. Wyłapuje ogromną klasę błędów, które umykają testom z mockowanym RPC.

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

`waitForEvents` rozwiązuje się jednym ładunkiem (payload) na każdą nazwę zdarzenia, w żądanej kolejności. Ustaw oczekiwanie **przed** wywołaniem akcji — bez wyścigów (race-free).
`createEventSpy(bus, 'user.created')` stanowi alternatywę, gdy chcesz zbadać wszystkie wyemitowane zdarzenia zamiast czekać tylko na pierwsze.

## Własne trasy {#custom-routes}

Własne trasy działające obok RPC wymagają oddzielnych testów:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Wywołaj trasę zwykłym `fetch`; wykonaj asercje na statusie, nagłówkach i treści odpowiedzi.

## Budżet czasowy {#speed-budget}

Aby zestaw testów integracyjnych pozostał szybki:

| Poziom | Budżet na test |
| ---- | --------------- |
| Sam moduł | <50 ms |
| Z bazą danych w pamięci | <100 ms |
| Z wycofywaniem transakcji w Postgresie | <200 ms |
| Z rzeczywistym wywołaniem HTTP | <500 ms |
| Z uruchamianiem Dockera | wykluczony ze wspólnego zestawu |

Jeśli przekraczasz te limity, prawdopodobnie testujesz zbyt wiele naraz — podziel test albo przenieś go do E2E.

## Kwestie związane z CI {#ci-considerations}

- **Równoległość**: Vitest uruchamia osobny proces (fork) na plik. Testy w obrębie jednego pliku współdzielą proces; testy między plikami — nie. Ograniczaj stan na poziomie pliku do minimum.
- **Połączenia z bazą danych**: ogranicz rozmiar puli w konfiguracji testowej; duża liczba równoległych workerów + duża pula = wyczerpanie połączeń.
- **Ponowne użycie kontenerów**: w CI preferuj ponowne wykorzystywanie kontenerów Dockera między uruchomieniami (oznacz znaną nazwą + wyłącz automatyczne zatrzymywanie).
- **Aktualizacje snapshotów**: zabezpiecz je wymogiem jawnego użycia `pnpm test --update` — nigdy nie aktualizuj automatycznie w CI.

## Dobre praktyki {#best-practices}

- **Jeden test, jedno zachowanie.** Niepowodzenie testu powinno wskazywać na jedną konkretną zmianę.
- **Prawdziwy DI w testach integracyjnych**, a nie zaślepki (stubs). Zaślepianie DI maskuje błędy w łączeniu zależności.
- **Prawdziwy cykl życia Application**, a nie zamockowane hooki.
- **Nadpisuj na granicach**: mailer, dostawca płatności, zewnętrzne API. Nie nadpisuj wewnętrznych usług.
- **Zastępuj zegar atrapą**, nigdy nie używaj `sleep`.

## Antywzorce {#anti-patterns}

- **Asercje na wyjściu logów.** Logi się zmieniają; wykonuj asercje na obserwowalnym stanie.
- **Asercje na stanie prywatnym.** Do inspekcji używaj publicznych API.
- **Uzależnianie kolejności testów.** Każdy test musi działać samodzielnie.
- **Współdzielenie aplikacji między testami** bez odpowiedniego resetu. Wycieki stanu między testami są podstępne.
- **Testy snapshot dla niedeterministycznych wyników.** Znaczniki czasu, identyfikatory, hashe — wykluczaj je lub oczyszczaj.

## Zobacz także {#see-also}

- [Przegląd testowania](./index.md)
- [Pakiet testowy](./testing-package.md) — API `createTestApp`
- [Testowanie komponentów React](./react.md)
- [Testowanie międzyśrodowiskowe](./cross-runtime.md)
- [Titan / Testowanie / Nadpisania DI](../titan/testing/di-overrides.md)
