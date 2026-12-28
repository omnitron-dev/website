---
sidebar_position: 4
id: "pt-br/titan/logging/child-loggers"
slug: "/pt-br/docs/titan/logging/child-loggers"
title: "Loggers filhos"
description: "Vincule contexto a uma instância de logger — serviço, requisição, trace."
locale: "pt-br"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# Loggers filhos {#child-loggers}

Um logger filho é um logger com contexto extra vinculado a ele. Cada linha
de log gravada por meio do filho carrega os campos vinculados automaticamente.

Essa é a maneira correta de adicionar campos por chamada ou por requisição
sem repeti-los em cada ponto de chamada.

## Criando um filho {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

O filho carrega os campos vinculados para sempre. Passe-o para funções
auxiliares, outros serviços e handlers de fila — cada linha de log emitida
por ele terá o mesmo contexto.

## Vinculação por serviço {#per-service-binding-automatic}

Injete `ILogger` via `LOGGER_TOKEN` (não `LoggerService`, que é a factory de
`ILoggerModule` expondo `create`, `child`, `setLevel` e `logger`) e vincule
um filho de serviço uma única vez no seu construtor — não há vinculação
automática pelo nome da classe:

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## Vinculação por chamada via contexto de invocação e trace {#per-call-binding-via-context}

Dentro de qualquer handler `@Public()` do Netron, leia o contexto da chamada
ativa em `getCurrentInvocationContext()` (`@omnitron-dev/titan/netron`) e o
span ativo em `currentTrace()` (`@omnitron-dev/titan/tracing`) para criar um
logger filho por requisição:

| Campo           | Origem                                  |
| --------------- | --------------------------------------- |
| `serviceName`   | `invocation?.serviceName`               |
| `methodName`    | `invocation?.methodName`                |
| `requestId`     | `invocation?.requestId`                 |
| `peerId`        | `invocation?.peerId`                    |
| `userId`        | `invocation?.auth?.userId`              |
| `traceId`       | `currentTrace()?.traceId`               |
| `spanId`        | `currentTrace()?.spanId`                |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## Através de fronteiras assíncronas {#across-async-boundaries}

Loggers filhos atravessam fronteiras assíncronas em segundo plano *passando
a referência*. Se você disparar uma tarefa em segundo plano fora do ciclo de
vida da requisição, capture o filho vinculado e passe-o para dentro dela:

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

Para cadeias de chamadas de aparência síncrona dentro de uma mesma
requisição, `currentTrace()` e `getCurrentInvocationContext()` propagam-se
automaticamente via `AsyncLocalStorage`.

## Não registre logs com o logger raiz não vinculado {#dont-pass-the-parent-logger}

Um erro comum é registrar logs diretamente no `ILogger` raiz sem vincular
campos de serviço ou requisição — as entradas resultantes não carregam
`service`, `requestId` ou `userId`, tornando a triagem de incidentes lenta.
Vincule um filho de serviço no construtor e derive um filho de requisição
via `getCurrentInvocationContext()` e `currentTrace()` no ponto de entrada.

## Desempenho {#performance}

Criar um filho é barato (é um clone raso dos campos vinculados do pai).
Registrar logs por meio de um filho tem o mesmo custo que registrar por meio
do pai.

Um padrão comum em loops intensos:

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

O filho é criado uma única vez; cada log tem o custo normal.

## Antipadrões {#anti-patterns}

- **Recriar o mesmo filho estático a cada chamada.** Vincule
  `this.log = logger.child({ service: 'X' })` uma vez no construtor em vez
  de reconstruí-lo a cada chamada de método.
- **Mutar campos vinculados após a vinculação.** Os campos dos loggers filhos
  são congelados na criação. Para alterar o contexto, crie um novo filho.
- **Registrar logs via `console.log`.** Ignora o framework — sem contexto,
  sem nível e sem roteamento de transporte. Sempre use o logger injetado.

→ Voltar para a [Visão geral de Logging](./overview.md).
