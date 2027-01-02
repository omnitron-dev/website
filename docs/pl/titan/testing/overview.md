---
sidebar_position: 1
id: "pl/titan/testing/overview"
slug: "/pl/docs/titan/testing/overview"
title: "Testowanie"
description: "Testy jednostkowe, integracyjne i end-to-end — skalowalne wzorce."
locale: "pl"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# Testowanie {#testing}

Titan został zaprojektowany z myślą o testowaniu na trzech warstwach, z których każda ma wyraźnie określony cel:

| Warstwa      | Co testuje                                                  | Szybkość      |
| ------------ | ----------------------------------------------------------- | ------------- |
| Jednostkowe  | Jedną klasę z zamockowanymi zależnościami                   | <1 ms / test  |
| Integracyjne | Kilka klas przez kontener, prawdziwe atrapy                 | 10 ms / test  |
| End-to-end   | Całą aplikację przez prawdziwy transport, prawdziwy backend | 100 ms / test |

Piramida testów: dużo testów jednostkowych, mniej integracyjnych, jeszcze mniej e2e.

Ta strona jest punktem wyjścia. Szczegóły znajdziesz w:

- [Nadpisywanie DI](./di-overrides.md) — wzorce mockowania przez kontener.
- [Testy integracyjne](./integration.md) — częściowe uruchamianie aplikacji, prawdziwe ConfigModule i LoggerModule, reszta zastąpiona atrapami.

## Wzorzec testu jednostkowego {#the-unit-test-pattern}

Klasa oznaczona `@Service` to po prostu zwykła klasa. Testuj ją jak każdą inną:

```typescript
import { describe, it, expect, vi } from 'vitest';

describe('UsersService', () => {
  it('returns the user when found', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue({ id: 'u_1', email: 'x' }) };
    const logger = { info: vi.fn() };

    const svc = new UsersService(repo as any, logger as any);

    const user = await svc.findById('u_1');
    expect(user).toEqual({ id: 'u_1', email: 'x' });
    expect(repo.findById).toHaveBeenCalledWith('u_1');
  });

  it('throws NOT_FOUND when missing', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue(null) };
    const svc    = new UsersService(repo as any, { info: vi.fn() } as any);

    await expect(svc.findById('missing')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
```

Bez kontenera, bez aplikacji, bez Netron. Tylko sama klasa i jej zależności.

To właściwy poziom dla testów **logiki biznesowej**. Wykonują się w mikrosekundach. Możesz mieć ich tysiące.

## Kiedy używać kontenera {#when-to-use-the-container}

Użyj kontenera (oraz prawdziwej instancji `Application`), gdy:

- Testujesz **okablowanie (wiring)** — czy dany moduł rzeczywiście eksportuje właściwych dostawców?
- Testujesz **cykl życia** — czy metoda `onInit` uruchamia się po nawiązaniu połączenia z bazą danych?
- Testujesz **dekoratory** — czy `@Cacheable` (z `@omnitron-dev/titan-cache`) rzeczywiście przerywa wykonanie przy trafieniu w pamięć podręczną?

Więcej na temat tych przypadków znajdziesz w [Nadpisywanie DI](./di-overrides.md) oraz [Testy integracyjne](./integration.md).

## Kiedy pisać testy end-to-end {#when-to-go-end-to-end}

Testy end-to-end uruchamiają prawdziwą instancję `Application`, podpinają rzeczywisty transport i sterują nim za pomocą drugiej instancji `Netron` działającej jako klient. Używaj ich oszczędnie — wyłapują błędy formatu przesyłanych danych i warstwy transportu, których testy jednostkowe nie wychwytują, ale są wolne.

(`NetronClient` z `@omnitron-dev/netron-browser` to klient *przeglądarkowy*. Działa z tym samym serwerem, ale test w Node go nie potrzebuje i musiałby dociągać dodatkową zależność.)

Wzorzec:

```typescript
import { Application } from '@omnitron-dev/titan';
import { Netron } from '@omnitron-dev/titan/netron';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

let app: Application;
let client: Netron;

beforeAll(async () => {
  app = await Application.create(AppModule, { disableGracefulShutdown: true });

  // Register the transport BEFORE app.start(): starting the application
  // starts Netron, and a second netron.start() throws "Netron already
  // started". There is no `netron` option on Application.create that binds
  // a server for you — the options bag has an index signature, so anything
  // you invent there is accepted and ignored.
  const netron = app.netron!;
  netron.registerTransport('http', () => new HttpTransport());
  netron.registerTransportServer('http', {
    name: 'http',
    options: { host: '127.0.0.1', port: 0 },   // 0 = pick a free port
  });
  await app.start();

  const port = netron.transportServers.get('http')!.port;

  client = new Netron(logger, {});
  client.registerTransport('http', () => new HttpTransport());
  await client.start();
});

afterAll(async () => {
  await client.stop();
  await app.stop();
});

it('end-to-end: create + find', async () => {
  const port  = app.netron!.transportServers.get('http')!.port;
  const peer  = await client.connect(`http://127.0.0.1:${port}`);
  const users = await peer.queryInterface<UsersService>('users@1.0.0');

  const user  = await users.create({ email: 'ada@x.com' });
  const found = await users.findById(user.id);
  expect(found).toEqual(user);
});
```

Dwa szczegóły, o których warto wiedzieć przed debugowaniem:

- **`transportServers.get('http')!.port`** to przypisany port — przy `port: 0` jest to port wybrany przez system operacyjny. Serwer ma również właściwość `address`, ale jest to **łańcuch znaków przechowujący host**, a nie metoda `address()` w stylu `net.Server`; jej wywołanie rzuci wyjątek.
- **Kolejność rejestracji ma kluczowe znaczenie.** `app.start()` uruchamia Netron, więc transport zarejestrowany później nigdy nie zostanie powiązany, a `netron.start()` zgłosi `Netron already started`.

## Właściwe proporcje {#the-right-ratio}

Typowy serwis w Titan docelowo ma:

- **80% testów jednostkowych** — szybkich, skupionych wyłącznie na logice biznesowej.
- **15% testów integracyjnych** — okablowanie, cykl życia, kompozycja modułów.
- **5% testów e2e** — główne ścieżki (happy paths) przez sieć.

Jeśli zauważysz, że piszesz dużo testów integracyjnych dla jednego serwisu, oznacza to, że serwis robi za dużo. Podziel go.

[Testy integracyjne](./integration.md) uruchamiają prawdziwą instancję `Application` z atrapami infrastruktury i testują serwisy przez kontener.
