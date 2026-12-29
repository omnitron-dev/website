---
sidebar_position: 1
id: "pt-br/titan/errors/overview"
slug: "/pt-br/docs/titan/errors/overview"
title: "Erros"
description: "Um sistema de erros tipado construído sobre TitanError, códigos de status HTTP e factories orientadas por ErrorCode."
locale: "pt-br"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# Erros {#errors}

Erros no Titan são **valores** — instâncias de `TitanError` (ou de uma de suas subclasses mais específicas) que carregam um código, um status no estilo HTTP, uma mensagem e um objeto estruturado `details`. Eles são serializados pelo Netron preservando sua identidade.

Esta página é o ponto de entrada. Detalhes em:

- [Hierarquia](./hierarchy.md) — todas as classes de erro.
- [Factories](./factories.md) — os namespaces `Errors`, `NetronErrors`, `HttpErrors` e `AuthErrors`.
- [Classificação](./classification.md) — particionamento de erros para telemetria e resiliência.

## A classe base — `TitanError` {#the-base-class--titanerror}

```typescript
class TitanError extends Error {
  readonly code:        ErrorCode | number;
  readonly category:    ErrorCategory;
  readonly httpStatus:  number;
  readonly details:     Record<string, any>;
  readonly context:     ErrorContext;
  readonly timestamp:   number;
  readonly requestId?:     string;
  readonly correlationId?: string;
  readonly spanId?:     string;
  readonly traceId?:    string;
  // …plus isRetryable() / getRetryStrategy() / withContext() /
  //    withDetails() / toJSON() helpers
}
```

Três motivos pelos quais ela herda do `Error` nativo:

- `instanceof Error` mantém a compatibilidade com ferramentas de terceiros.
- A propriedade `stack` é preservada.
- Stack traces assíncronos em versões modernas do Node são anexados naturalmente.

Construída diretamente quando nenhuma factory se encaixa:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — o vocabulário universal {#errorcode--the-universal-vocabulary}

`ErrorCode` é o enum que o framework usa para classificar erros. Cada código mapeia para:

- Um status HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Uma `ErrorCategory` (erro do cliente vs erro do servidor vs transitório).
- Uma mensagem padrão.
- Uma dica de política de retry.

```typescript
import { ErrorCode } from '@omnitron-dev/titan/errors';

ErrorCode.BAD_REQUEST          // 400
ErrorCode.UNAUTHORIZED         // 401
ErrorCode.FORBIDDEN            // 403
ErrorCode.NOT_FOUND            // 404
ErrorCode.CONFLICT             // 409
ErrorCode.VALIDATION_ERROR     // 422
ErrorCode.RATE_LIMITED         // 429
ErrorCode.INTERNAL_ERROR       // 500
ErrorCode.SERVICE_UNAVAILABLE  // 503
// …more
```

## Lançando o erro certo {#throwing-the-right-error}

A forma idiomática de lançar erros é por meio do namespace `Errors` — métodos de factory curtos que produzem um `TitanError` devidamente tipado:

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

@Public()
async findById(id: string) {
  const user = await this.repo.findById(id);
  if (!user) throw Errors.notFound('user', id);
  return user;
}

@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

O namespace `Errors` possui métodos para todos os casos comuns:

| Factory                      | Status | Código                |
| ---------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)`  | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`   | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`      | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND`          |
| `Errors.conflict(msg, …)`    | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT`       |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR`  |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)`  | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`    | 503    | `SERVICE_UNAVAILABLE` |

Outros namespaces:

- **`NetronErrors`** — específicos de transporte (`serviceNotFound`, `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — quando você deseja especificamente uma subclasse `HttpError`.
- **`AuthErrors`** — para as subclasses `AuthError` e `PermissionError` (use `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` para `RateLimitError`).

Veja [Factories](./factories.md) para a superfície completa.

## O código de status HTTP é universal {#the-http-status-code-is-universal}

Códigos de status são a ponte entre todos os transportes e todos os frameworks. Mesmo que você sirva via WebSocket, seu erro carrega um código de status no estilo HTTP para que o cliente (ou qualquer middleware) possa fazer o roteamento com base nele.

## No cliente {#on-the-client}

O Netron preserva o código de erro, o status e os detalhes pela rede. O cliente recebe um `TitanError` (ou subclasse correspondente) com o mesmo payload:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

Para discriminação baseada em classe, verifique contra as classes de erro mais específicas (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) — veja [Hierarquia](./hierarchy.md).

## Erros internos vs erros de domínio {#internal-vs-domain-errors}

Duas categorias que o framework distingue:

- **Erros de domínio** — instâncias de `TitanError` (ou de suas subclasses) lançadas pela sua lógica de negócios. Visíveis ao cliente. O cliente recebe o erro tipado com código, status e detalhes intactos.
- **Erros nativos / de terceiros** — convertidos por meio de `toTitanError(error)`:
  - Erros de validação do Zod tornam-se `400 BAD_REQUEST` com `issues` estruturados.
  - `SQLSTATE` `22xxx` do PostgreSQL torna-se `400` e `23xxx` torna-se `409` (com mensagens mascaradas e seguras para o cliente).
  - Erros que carregam `.status` / `.statusCode` preservam seu status HTTP e sua mensagem.
  - Falhas de programação (`TypeError`, `RangeError`, `ReferenceError`, `SyntaxError`), erros de sistema (`errno` / `syscall` / `ERR_*`) e outras falhas de banco de dados são mascarados como respostas genéricas `500 INTERNAL_ERROR` para que detalhes internos e stack traces nunca vazem.
  - Um `new Error('...')` simples sem esses marcadores torna-se `500 INTERNAL_ERROR` preservando sua mensagem (portanto, nunca interpole segredos ou caminhos internos em mensagens de `Error` simples).

**Sempre lance `TitanError` (via uma factory) para falhas visíveis ao cliente.** Um simples `throw new Error('user not found')` torna-se um 500 para o chamador, sem estrutura alguma sobre a qual ele possa agir.

## Erros em hooks de ciclo de vida {#errors-in-lifecycle-hooks}

Um hook de ciclo de vida que lança um erro aborta a fase correspondente. O erro é registrado no log com o nome do provider ou módulo que falhou e relançado a partir de `Application.start()` (para `onInit` de provider ou `onStart` de módulo / app) ou registrado e isolado (para `onStop` de módulo / app ou `onDestroy` de provider).

Para condições passíveis de retry em `onStart` de módulo (ou `app.onStart`), use o auxiliar `computeBackoff` em `@omnitron-dev/titan/utils` com seu próprio loop de retry. Não deixe que uma falha transitória derrube toda a inicialização.

## Funções auxiliares {#helper-functions}

- `createError(options)` — constrói um `TitanError` a partir de `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — retorna um `boolean` simples verificando se `error` carrega `code` (não faz narrowing de `error` como um type guard do TypeScript).
- `ensureError(value)` — converte qualquer valor lançado em um `TitanError`. Útil para adaptadores que capturam valores desconhecidos.
- `toTitanError(error)` — converte um `Error` nativo (ou outra classe de erro) em um `TitanError`.
- `assert(condition, errorOrMessage)` — lança um `TitanError` se a condição for falsy. Faz type narrowing do valor.

Para relatos operacionais de erros estruturados e com credenciais ocultadas fora de respostas RPC, `@omnitron-dev/titan/diagnostics` exporta `describeError`, `redactDiagnosticText` e `sanitizeDiagnostic` junto com o contrato `DiagnosticEvent` / `DiagnosticSink`. Veja [Diagnósticos operacionais](../../omnitron/diagnostics.md#one-transport-independent-contract).
