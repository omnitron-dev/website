---
sidebar_position: 4
id: "pt-br/titan/logging/child-loggers"
slug: "/pt-br/docs/titan/logging/child-loggers"
title: "Loggers Filhos"
description: "Vincule contexto a uma instância de logger — serviço, requisição, trace."
locale: "pt-br"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# Loggers Filhos {#child-loggers}

Um logger filho é um logger com contexto extra vinculado a ele. Cada linha de log gravada por meio do filho carrega os campos vinculados automaticamente.

Esta é a maneira correta de adicionar campos por chamada ou por requisição sem repeti-los em cada ponto de chamada.

## Criando um filho {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

O filho carrega os campos vinculados para sempre. Passe-o para helpers, outros serviços ou handlers de fila — cada linha de log emitida por ele terá o mesmo contexto.

## Vinculação por serviço (automática) {#per-service-binding-automatic}

Todo `LoggerService` injetado em uma classe `@Service` é automaticamente um filho vinculado a `service: <ClassName>`:

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

Você não precisa configurar isso; o framework faz a conexão automaticamente.

## Vinculação por chamada via contexto {#per-call-binding-via-context}

Para chamadas Netron, um logger com escopo de requisição está disponível no `NetronContext`. Ele já vem vinculado a:

| Campo           | Origem                                         |
| --------------- | ---------------------------------------------- |
| `service`       | O identificador do serviço                     |
| `method`        | O método que está sendo chamado                |
| `traceId`       | O contexto de trace                            |
| `spanId`        | O contexto de trace                            |
| `requestId`     | Gerado por chamada                             |
| `userId`        | O contexto de autenticação (se autenticado)    |

Use-o via `@Context()`:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

Cada linha de log deste método carrega o contexto da requisição — sem necessidade de repasse manual.

## Atravessando fronteiras assíncronas {#across-async-boundaries}

Loggers filhos atravessam fronteiras assíncronas *passando a referência*. Eles não se propagam automaticamente via `AsyncLocalStorage` (diferentemente do contexto de trace). Se você iniciar uma tarefa em segundo plano, passe o logger:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  const logger = ctx.logger;        // capture
  void this.warmCache(id, logger);  // pass into the task
  return this.repo.findById(id);
}

private async warmCache(id: string, logger: ILogger) {
  logger.debug({ id }, 'warming cache');
  // …
}
```

Para propagação em cadeias de chamadas profundas nas quais passar a referência é inconveniente, use a integração de trace — as linhas de log carregam automaticamente `traceId` e `spanId` do contexto de trace ativo.

## Não passe o logger pai {#dont-pass-the-parent-logger}

Um erro comum:

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

Em vez disso, injete `@Context()` e use `ctx.logger`. O `this.logger` pai não possui contexto por chamada.

## Desempenho {#performance}

Criar um filho é barato (trata-se de um clone raso dos campos vinculados do pai). Registrar logs por meio de um filho tem o mesmo custo de registrar pelo pai.

Um padrão comum em loops intensivos:

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

O filho é criado uma única vez; cada log tem custo normal.

## Antipadrões {#anti-patterns}

- **Recriar o mesmo filho a cada chamada.** Se você se pegar escrevendo `this.logger.child({ service: 'X' })` em todo lugar, saiba que é exatamente isso que o `@Context()` já oferece.
- **Mutar campos vinculados após a vinculação.** Os campos de loggers filhos são congelados na criação. Para alterar o contexto, crie um novo filho.
- **Registrar logs via `console.log`.** Ignora o framework — sem contexto, sem nível de log, sem roteamento de transporte. Sempre use o logger injetado.

→ Voltar para [Visão Geral de Logging](./overview.md).
