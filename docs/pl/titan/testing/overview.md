---
sidebar_position: 1
id: "pl/titan/testing/overview"
slug: "/pl/docs/titan/testing/overview"
title: "Testowanie"
description: "Testy jednostkowe, integracyjne i end-to-end — skalowalne wzorce."
locale: "pl"
canonicalId: "titan/testing/overview"
canonicalSha256: "f0078e4972846d42"
---

# Testowanie {#testing}

Titan został zaprojektowany z myślą o testowaniu w trzech warstwach, z których każda ma ściśle określony
cel:

| Warstwa            | Co testuje                                                      | Szybkość      |
| ------------------ | --------------------------------------------------------------- | ------------- |
| Jednostkowa (Unit) | Jedna klasa z zamockowanymi zależnościami                       | <1 ms / test  |
| Integracyjna       | Kilka klas przez kontener, z prawdziwymi atrapami               | 10 ms / test  |
| End-to-end         | Cała aplikacja przez prawdziwy transport i prawdziwy backend    | 100 ms / test |

Piramida testów: dużo testów jednostkowych, mniej integracyjnych i jeszcze mniej e2e.

Ta strona jest punktem wyjścia. Szczegóły znajdziesz w:

- [Nadpisywanie DI](./di-overrides.md) — wzorce mockowania za pośrednictwem
  kontenera.
- [Testy integracyjne](./integration.md) — częściowe uruchamianie aplikacji, prawdziwe moduły
  ConfigModule i LoggerModule, reszta w formie atrap.

## Wzorzec testu jednostkowego {#the-unit-test-pattern}

`@Service` to po prostu zwykła klasa. Testuj ją jak klasę:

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

Bez kontenera, bez aplikacji, bez Netron. Tylko klasa i jej
zależności.

To właściwy poziom dla testów **logiki biznesowej**. Wykonują się w
mikrosekundach — możesz mieć ich tysiące.

## Kiedy używać kontenera {#when-to-use-the-container}

Użyj kontenera (oraz prawdziwej instancji `Application`), gdy:

- Testujesz **powiązania (wiring)** — czy ten moduł rzeczywiście eksportuje
  właściwych dostawców?
- Testujesz **cykl życia** — czy `onInit` uruchamia się po
  nawiązaniu połączenia z bazą danych?
- Testujesz **dekoratory** — czy `@Cache` rzeczywiście zwraca wynik od razu
  przy trafieniu w pamięć podręczną?

Dla wszystkich tych przypadków zobacz [Nadpisywanie DI](./di-overrides.md) oraz
[Testy integracyjne](./integration.md).

## Kiedy wybrać testy end-to-end {#when-to-go-end-to-end}

Testy end-to-end uruchamiają prawdziwą instancję `Application`, podpinają prawdziwy transport i
sterują nią za pomocą drugiej instancji `Netron` działającej jako klient. Stosuj je
oszczędnie — wychwytują błędy formatu przesyłanych danych i warstwy transportu, których testy jednostkowe
nie widzą, ale są wolne.

(`NetronClient` z pakietu `@omnitron-dev/netron-browser` to klient *przeglądarkowy*.
Współpracuje z tym samym serwerem, ale test w Node go nie
potrzebuje i wymagałby dodania zbędnej zależności.)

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

Dwa szczegóły, które warto znać, zanim zaczniesz je debugować:

- **`transportServers.get('http')!.port`** to przypisany port — przy
  `port: 0` jest to port wybrany przez system operacyjny. Serwer ma również
  właściwość `address`, ale jest to **ciąg znaków przechowujący hosta**, a nie
  metoda `address()` w stylu `net.Server`; jej wywołanie rzuci wyjątek.
- **Kolejność rejestracji ma kluczowe znaczenie.** `app.start()` uruchamia
  Netron, więc transport zarejestrowany później nigdy nie zostanie powiązany, a
  `netron.start()` zgłosi błąd `Netron already started`.

## Właściwe proporcje {#the-right-ratio}

Typowa usługa w Titan docelowo ma:

- **80% testów jednostkowych** — szybkie, skupione wyłącznie na logice biznesowej.
- **15% testów integracyjnych** — powiązania, cykl życia, kompozycja
  modułów.
- **5% testów e2e** — główne ścieżki działania przez sieć.

Jeśli zauważysz, że piszesz wiele testów integracyjnych dla jednej usługi,
oznacza to, że usługa robi zbyt wiele. Podziel ją.

[Testy integracyjne](./integration.md) sprawdzają działającą aplikację przez prawdziwy transport.
