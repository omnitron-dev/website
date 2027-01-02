---
sidebar_position: 1
id: "it/titan/testing/overview"
slug: "/it/docs/titan/testing/overview"
title: "Test"
description: "Test unitari, di integrazione ed end-to-end — pattern che scalano."
locale: "it"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# Test {#testing}

Titan è progettato per essere testato su tre livelli, ciascuno con uno scopo preciso:

| Livello      | Cosa testa                                            | Velocità      |
| ------------ | ----------------------------------------------------- | ------------- |
| Unitari      | Una singola classe con dipendenze simulate (mock)     | <1 ms / test  |
| Integrazione | Più classi tramite il container, con fake reali       | 10 ms / test  |
| End-to-end   | L'intera app su un trasporto reale, con backend reale | 100 ms / test |

La piramide: molti test unitari, meno test di integrazione e ancora meno test e2e.

Questa pagina è il punto di partenza. Approfondimenti in:

- [Override DI](./di-overrides.md) — pattern per il mocking tramite il container.
- [Integrazione](./integration.md) — avvii parziali dell'applicazione, con ConfigModule e LoggerModule reali e tutto il resto simulato con fake.

## Il pattern dei test unitari {#the-unit-test-pattern}

Un `@Service` è una semplice classe. Testalo come tale:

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

Nessun container, nessuna applicazione, nessun Netron. Solo la classe e le sue dipendenze.

Questo è il livello giusto per i test sulla **logica di business**. Vengono eseguiti in microsecondi: puoi averne migliaia.

## Quando usare il container {#when-to-use-the-container}

Usa il container (e una vera `Application`) quando:

- Stai testando il **wiring** — questo modulo esporta effettivamente i provider giusti?
- Stai testando il **ciclo di vita** — il mio `onInit` viene eseguito dopo la connessione al database?
- Stai testando i **decoratori** — `@Cacheable` (da `@omnitron-dev/titan-cache`) effettua davvero il corto circuito su un cache hit?

Per tutti questi casi, consulta [Override DI](./di-overrides.md) e [Integrazione](./integration.md).

## Quando passare all'end-to-end {#when-to-go-end-to-end}

I test end-to-end avviano una vera `Application`, associano un trasporto reale e la pilotano con un secondo `Netron` che funge da client. Usali con parsimonia: intercettano bug del formato wire e del trasporto che sfuggono ai test unitari, ma sono lenti.

(`NetronClient` da `@omnitron-dev/netron-browser` è il client per *browser*. Funziona con lo stesso server, ma un test Node non ne ha bisogno e dovrebbe altrimenti aggiungere una dipendenza extra.)

Pattern:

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

Due dettagli utili da sapere prima di fare debug:

- **`transportServers.get('http')!.port`** è la porta associata — con `port: 0` è quella scelta dal sistema operativo. Il server ha anche una proprietà `address`, ma è una **stringa che contiene l'host**, non un metodo `address()` in stile `net.Server`; invocarla genera un'eccezione.
- **L'ordine di registrazione è vincolante.** `app.start()` avvia Netron, quindi un trasporto registrato successivamente non viene mai associato e `netron.start()` segnala `Netron already started`.

## Il giusto rapporto {#the-right-ratio}

Un tipico servizio Titan finisce per avere:

- **80% di test unitari** — veloci, mirati, focalizzati esclusivamente sulla logica di business.
- **15% di test di integrazione** — wiring, ciclo di vita, composizione dei moduli.
- **5% di test e2e** — percorsi principali (happy path) su rete.

Se ti ritrovi a scrivere molti test di integrazione per un singolo servizio, quel servizio sta facendo troppo. Suddividilo.

I [test di integrazione](./integration.md) avviano una vera `Application` con un'infrastruttura fake ed esercitano i servizi tramite il container.
