---
sidebar_position: 1
id: "pt-br/titan/testing/overview"
slug: "/pt-br/docs/titan/testing/overview"
title: "Testes"
description: "Testes unitários, de integração e ponta a ponta — padrões que escalam."
locale: "pt-br"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# Testes {#testing}

O Titan foi projetado para ser testado em três camadas, cada uma com um propósito distinto:

| Camada        | O que testa                                            | Velocidade     |
| ------------- | ------------------------------------------------------ | -------------- |
| Unitário      | Uma classe com dependências simuladas                  | <1 ms / teste  |
| Integração    | Várias classes através do contêiner, fakes reais       | 10 ms / teste  |
| Ponta a ponta | Toda a aplicação sobre um transporte e backend reais   | 100 ms / teste |

A pirâmide: muitos testes unitários, menos testes de integração e ainda menos testes e2e.

Esta página é o ponto de entrada. Detalhes em:

- [Sobrescritas de DI](./di-overrides.md) — padrões para criar mocks através
  do contêiner.
- [Integração](./integration.md) — inicializações parciais da aplicação,
  ConfigModule e LoggerModule reais, e todo o resto simulado.

## O padrão de teste unitário {#the-unit-test-pattern}

Um `@Service` é apenas uma classe. Teste-o como tal:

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

Sem contêiner, sem aplicação, sem Netron. Apenas a classe e suas
dependências.

Este é o nível ideal para testes de **lógica de negócios**. Eles executam em
microssegundos. Você pode ter milhares deles.

## Quando usar o contêiner {#when-to-use-the-container}

Use o contêiner (e uma `Application` real) quando:

- Você estiver testando a **conexão (wiring)** — este módulo realmente exporta
  os provedores corretos?
- Você estiver testando o **ciclo de vida** — o meu `onInit` executa depois que o
  banco de dados conecta?
- Você estiver testando **decoradores** — o `@Cacheable` (de
  `@omnitron-dev/titan-cache`) realmente faz curto-circuito em um acerto de cache?

Para todos esses casos, veja [Sobrescritas de DI](./di-overrides.md) e
[Integração](./integration.md).

## Quando fazer testes ponta a ponta {#when-to-go-end-to-end}

Testes ponta a ponta inicializam uma `Application` real, vinculam um transporte real e
a acionam com um segundo `Netron` atuando como cliente. Use-os com
moderação — eles capturam bugs de formato de rede e de transporte que testes unitários
deixam passar, mas são lentos.

(O `NetronClient` de `@omnitron-dev/netron-browser` é o cliente de *navegador*.
Ele funciona com o mesmo servidor, mas um teste em Node não
precisa dele e teria que adicionar essa dependência extra.)

Padrão:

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

Dois detalhes que vale a pena saber antes de depurá-los:

- **`transportServers.get('http')!.port`** é a porta vinculada — com
  `port: 0`, é a porta escolhida pelo sistema operacional. O servidor também possui uma
  propriedade `address`, mas ela é uma **string contendo o host**, e não um
  método `address()` no estilo de `net.Server`; chamá-la lança um erro.
- **A ordem de registro é crítica.** `app.start()` inicia o
  Netron, portanto um transporte registrado depois nunca é vinculado e
  `netron.start()` reporta `Netron already started`.

## A proporção certa {#the-right-ratio}

Um serviço Titan típico acaba tendo:

- **80% de testes unitários** — rápidos, focados, apenas de lógica de negócios.
- **15% de testes de integração** — conexão, ciclo de vida, composição de
  módulos.
- **5% de testes e2e** — caminhos felizes pela rede.

Se você perceber que está escrevendo muitos testes de integração para um único serviço,
o serviço está fazendo coisas demais. Divida-o.

[Testes de integração](./integration.md) inicializam uma `Application` real com infraestrutura simulada e exercitam os serviços através do contêiner.
