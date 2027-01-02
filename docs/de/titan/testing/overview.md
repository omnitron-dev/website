---
sidebar_position: 1
id: "de/titan/testing/overview"
slug: "/de/docs/titan/testing/overview"
title: "Testen"
description: "Unit-, Integrations- und End-to-End-Tests — Muster, die skalieren."
locale: "de"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# Testen {#testing}

Titan ist darauf ausgelegt, auf drei Ebenen getestet zu werden, von denen jede einen eigenen Zweck erfüllt:

| Ebene       | Was getestet wird                                           | Geschwindigkeit |
| ----------- | ----------------------------------------------------------- | --------------- |
| Unit        | Eine Klasse mit gemockten Abhängigkeiten                    | <1 ms / Test    |
| Integration | Mehrere Klassen über den Container, echte Fakes             | 10 ms / Test    |
| End-to-End  | Die gesamte App über einen echten Transport, echtes Backend | 100 ms / Test   |

Die Pyramide: viele Unit-Tests, weniger Integrationstests, noch weniger E2E-Tests.

Diese Seite dient als Einstiegspunkt. Details finden Sie unter:

- [DI-Überschreibungen](./di-overrides.md) — Muster für das Mocking über
  den Container.
- [Integration](./integration.md) — partielle App-Starts, echtes
  ConfigModule und LoggerModule, alles andere gefaked.

## Das Unit-Test-Muster {#the-unit-test-pattern}

Ein `@Service` ist einfach eine Klasse. Testen Sie ihn auch genau so:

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

Kein Container, keine Application, kein Netron. Nur die Klasse und ihre
Abhängigkeiten.

Dies ist die richtige Ebene für Tests der **Geschäftslogik**. Sie laufen in
Mikrosekunden. Sie können Tausende davon haben.

## Wann Sie den Container verwenden sollten {#when-to-use-the-container}

Verwenden Sie den Container (und eine echte `Application`), wenn:

- Sie **Wiring** testen — exportiert dieses Modul tatsächlich die
  richtigen Provider?
- Sie den **Lifecycle** testen — läuft Ihr `onInit` erst, nachdem die
  Datenbankverbindung hergestellt wurde?
- Sie **Dekoratoren** testen — bricht `@Cacheable` (aus
  `@omnitron-dev/titan-cache`) bei einem Cache-Treffer tatsächlich vorzeitig ab?

Für all diese Fälle siehe [DI-Überschreibungen](./di-overrides.md) und
[Integration](./integration.md).

## Wann End-to-End-Tests sinnvoll sind {#when-to-go-end-to-end}

End-to-End-Tests starten eine echte `Application`, binden einen echten Transport und
steuern sie über eine zweite `Netron`-Instanz als Client. Setzen Sie sie
sparsam ein — sie decken Wire-Format- und Transport-Fehler auf, die Unit-Tests
übersehen, sind aber langsam.

(`NetronClient` aus `@omnitron-dev/netron-browser` ist der *Browser*-Client.
Er funktioniert gegen denselben Server, aber ein Node-Test benötigt
ihn nicht und müsste dafür eine zusätzliche Abhängigkeit aufnehmen.)

Muster:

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

Zwei Details, die Sie kennen sollten, bevor Sie danach debuggen:

- **`transportServers.get('http')!.port`** ist der gebundene Port — bei
  `port: 0` ist es der vom Betriebssystem gewählte Port. Der Server besitzt auch eine
  `address`-Eigenschaft, aber diese ist ein **String mit dem Host**, keine
  `net.Server`-ähnliche `address()`-Methode; ein Aufruf wirft einen Fehler.
- **Die Registrierungsreihenfolge ist entscheidend.** `app.start()` startet
  Netron, sodass ein danach registrierter Transport nie gebunden wird und
  `netron.start()` `Netron already started` meldet.

## Das richtige Verhältnis {#the-right-ratio}

Ein typischer Titan-Service besteht am Ende aus:

- **80 % Unit-Tests** — schnell, fokussiert, reine Geschäftslogik.
- **15 % Integrationstests** — Wiring, Lifecycle, Modulkomposition.
- **5 % E2E-Tests** — Happy Paths über das Netzwerk.

Wenn Sie feststellen, dass Sie für einen einzelnen Service viele Integrationstests schreiben,
übernimmt der Service zu viele Aufgaben. Teilen Sie ihn auf.

[Integrationstests](./integration.md) starten eine echte `Application` mit Fake-Infrastruktur und testen Services über den Container.
