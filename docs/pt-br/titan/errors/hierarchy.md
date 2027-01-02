---
sidebar_position: 2
id: "pt-br/titan/errors/hierarchy"
slug: "/pt-br/docs/titan/errors/hierarchy"
title: "Hierarquia de Erros"
description: "As classes que o framework exporta — e os códigos que classificam o que elas são."
locale: "pt-br"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "98b1b7a4a6c1240f"
---

# Hierarquia de Erros {#error-hierarchy}

O Titan faz distinção entre **classes** (os tipos JavaScript que você
pode verificar com `instanceof`) e **códigos** (os valores do enum `ErrorCode` que
classificam o erro subjacente). A maioria dos erros são instâncias de
`TitanError` com um `ErrorCode` específico; alguns têm subclasses
dedicadas.

## Hierarquia de classes {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- ValidationError
  TitanError <|-- ServiceError
  TitanError <|-- ContractError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError
  TitanError <|-- NetronError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +responseStatus?: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class ValidationError { 422 }
  class ServiceError { service faults }
  class ContractError { schema/contract }
  class AggregateError { +errors }
  class DomainError { +domainCode }
  class NetronError { 8 RPC/transport subclasses }
```

`NetronError` se especializa ainda mais em 8 subclasses: `ServiceNotFoundError`,
`MethodNotFoundError`, `TransportError`, `TransportLostError`, `PeerError`,
`RpcError`, `StreamError` e `SerializationError`.

Erros como "not found" (404) e "conflict" (409) **não** são classes
separadas — eles são instâncias de `TitanError` com `code: ErrorCode.NOT_FOUND`
e `ErrorCode.CONFLICT`. `Errors.validation(...)` retorna o
`ValidationError` de `@omnitron-dev/titan/errors` (`code: ErrorCode.VALIDATION_ERROR`, 422). Use o namespace `Errors`
para lançá-los; use `e.code === ErrorCode.X` para discriminá-los no
cliente.

:::note{title="Duas classes `ValidationError` / `ServiceError`"}
`@omnitron-dev/titan/validation` exporta suas próprias classes `ValidationError` e
`ServiceError` que **não** compartilham `instanceof` com
`ValidationError` / `ServiceError` de `@omnitron-dev/titan/errors`. Chame
`.toCanonical()` nos erros do módulo de validação ou verifique `e.code` ao tratar
erros entre os dois pontos de entrada.
:::

Quando decodificado a partir de uma resposta HTTP, `TitanError.responseStatus` registra o
status real do transporte HTTP independentemente do `httpStatus` mapeado (ele é
excluído dos envelopes de transmissão RPC para que um código no corpo não possa falsificar um status de transporte
e é verificado por `TitanError.isRetryable()`).

## As subclasses específicas — quando a identidade da classe importa {#the-narrow-subclasses--when-class-identity-matters}

Três subclasses são dedicadas porque precisam de campos extras além
do que `TitanError` carrega:

### `AuthError` (401) {#autherror-401}

Falha de autenticação. Carrega contexto específico de autenticação (provedor,
motivo, dicas para o cliente sobre como se autenticar novamente).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Capture com `instanceof AuthError` quando você quiser um tratamento
específico de autenticação (por exemplo, redirecionar para o login). O terceiro argumento `options`
carrega `{ authType, realm }` para o cabeçalho `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Falha de autorização — o chamador é conhecido, mas não possui o escopo ou
a função adequada. Carrega a capacidade ausente para fins de diagnóstico.

```typescript
import { PermissionError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new PermissionError('users:write scope required', undefined, {
  requiredPermission: 'users:write',
  userPermissions:    ['users:read'],
});

// Or use the static factory:
throw PermissionError.insufficientPermissions('users:write', ['users:read']);
```

### `RateLimitError` (429) {#ratelimiterror-429}

Limitação de taxa (throttling). Carrega a dica de tempo para nova tentativa (retry-after):

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` aceita `{ limit, remaining, resetTime, retryAfter }`;
`getRateLimitHeaders()` gera os cabeçalhos de resposta `X-RateLimit-*` /
`Retry-After` correspondentes. Em respostas HTTP `429` e `503`,
`parseHttpError` / `decodeHttpError` preservam o maior valor entre o cabeçalho `Retry-After`
e `details.retryAfter`, e `TitanError.getRetryStrategy()` respeita
esse piso enquanto retorna `shouldRetry: false` se o atraso exigido for
inválido ou exceder `2_147_483_647` ms.

### `AggregateError` {#aggregateerror}

Múltiplos erros agrupados em um só. Útil quando uma operação em lote
falha parcialmente:

```typescript
import { AggregateError, toTitanError, type TitanError } from '@omnitron-dev/titan/errors';

const errors: TitanError[] = [];
for (const item of batch) {
  try {
    await this.processItem(item);
  } catch (e) {
    errors.push(toTitanError(e));
  }
}
if (errors.length > 0) {
  // Constructor is positional: (errors[], options?). Code is MULTIPLE_ERRORS (600),
  // message is auto-generated ("N errors occurred"); pass { deduplicate: true } to
  // collapse identical code+message pairs.
  throw new AggregateError(errors, { deduplicate: true });
}
```

Os erros agrupados são expostos em `.errors`, junto com um resumo em uma linha em
`.summary`. `TitanError.aggregate(errors, opts?)` é um atalho estático
equivalente.

### `DomainError` {#domainerror}

Base para classes de erro específicas de projeto. Use o auxiliar `defineDomainCodes`
para declarar um namespace de códigos tipado e, em seguida, crie erros a partir dele:

```typescript
import { defineDomainCodes, DomainError } from '@omnitron-dev/titan/errors';

// Code config keys are `status` (HTTP) + `message` (+ optional `retryable`).
const BillingCodes = defineDomainCodes('BILLING', {
  CARD_DECLINED:        { status: 402, message: 'Payment declined' },
  INSUFFICIENT_BALANCE: { status: 409, message: 'Insufficient balance' },
  FRAUD_DETECTED:       { status: 403, message: 'Fraudulent activity detected' },
});

// BillingCodes.CARD_DECLINED is the string 'BILLING_CARD_DECLINED'.
// DomainError takes { domainCode, httpStatus?, message, details? }.
throw new DomainError({
  domainCode: BillingCodes.CARD_DECLINED,
  httpStatus: 402,
  message:    'Card 4242 declined',
  details:    { last4: '4242', reason: 'do_not_honor' },
});
```

O framework fornece os auxiliares `createDomainErrorFactory`,
`createSimpleDomainFactory`, `isDomainCode`, `isDomainError` e
`getDomainCode` para uma tipagem mais rica — consulte o código-fonte para ver as
assinaturas atuais.

## O amplo uso de `ErrorCode` {#the-wide-use-of-errorcode}

Para tudo o que *não* está na árvore de classes acima, use o
`ErrorCode` apropriado:

| Status | Código                     | Lançar via                         |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` ou `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` ou `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` ou `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (raro; o framework geralmente encapsula) |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

O namespace `NetronErrors` cobre falhas específicas de transporte:
`serviceNotFound`, `methodNotFound`, `connectionFailed`,
`connectionTimeout`, `connectionClosed`, `transportLost`,
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. Eles produzem a subclasse de
`NetronError` correspondente (`ServiceNotFoundError`, `TransportError`,
`RpcError`, …) com o código apropriado.

## Discriminação no cliente {#discrimination-on-the-client}

Nos transportes binários do Netron e em `@omnitron-dev/netron-browser`, erros
remotos são desserializados como `TitanError` com `code`, `httpStatus` e `details`
intactos (apenas o `parseHttpError` do HTTP do Node reconstrói adicionalmente `AuthError`
para `401` e `RateLimitError` para `429`; `PermissionError`, `DomainError` e
`AggregateError` nunca são reconstruídos em clientes remotos). Discrimine usando
`e instanceof TitanError` + `e.code` (e `getDomainCode(e)` para códigos de domínio)
em clientes remotos, e reserve verificações `instanceof` de subclasses para capturas
no mesmo processo:

```typescript
import { TitanError, ErrorCode, getDomainCode }
  from '@omnitron-dev/titan/errors';

catch (e) {
  if (e instanceof TitanError) {
    switch (e.code) {
      case ErrorCode.UNAUTHORIZED:     return redirectToLogin();
      case ErrorCode.FORBIDDEN:        return showForbiddenScreen();
      case ErrorCode.TOO_MANY_REQUESTS: return backoff(e.details?.retryAfter);
      case ErrorCode.NOT_FOUND:        return show404();
      case ErrorCode.CONFLICT:         return showConflict(e.details);
      case ErrorCode.VALIDATION_ERROR: return showFormErrors(e.details);
      default: {
        const domainCode = getDomainCode(e);
        if (domainCode) return handleDomainError(domainCode, e.details);
      }
    }
  }

  // Unknown — re-throw
  throw e;
}
```

Verificar `e instanceof TitanError` + `e.code` / `getDomainCode(e)` funciona
de maneira uniforme tanto no mesmo processo quanto em qualquer transporte do Netron.
