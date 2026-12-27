---
sidebar_position: 2
id: "pt-br/titan/errors/hierarchy"
slug: "/pt-br/docs/titan/errors/hierarchy"
title: "Hierarquia de Erros"
description: "As classes que o framework exporta — e os códigos que classificam o que cada erro é."
locale: "pt-br"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "f50ef04bfcdaf503"
---

# Hierarquia de Erros {#error-hierarchy}

O Titan faz distinção entre **classes** (os tipos JavaScript que você
pode verificar com `instanceof`) e **códigos** (os valores do enum `ErrorCode` que
classificam o erro subjacente). A maioria dos erros são instâncias de
`TitanError` com um `ErrorCode` específico; alguns poucos possuem
subclasses dedicadas.

## Hierarquia de classes {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class AggregateError { +errors }
  class DomainError { +domainCode }
```

Essa é a árvore completa de classes.

Erros como "não encontrado" (404), "conflito" (409) e "validação" (422)
**não** são classes separadas — são instâncias de `TitanError`
com `code: ErrorCode.NOT_FOUND`, `ErrorCode.CONFLICT` e
`ErrorCode.VALIDATION_ERROR`. Use o namespace `Errors` para
lançá-los; use `e.code === ErrorCode.X` para diferenciá-los no cliente.

## As subclasses específicas — quando a identidade da classe importa {#the-narrow-subclasses--when-class-identity-matters}

Três subclasses são dedicadas porque precisam de campos extras além
do que `TitanError` transporta:

### `AuthError` (401) {#autherror-401}

Falha de autenticação. Transporta contexto específico de autenticação (provedor,
motivo e dicas para o cliente sobre como se autenticar novamente).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Capture com `instanceof AuthError` quando quiser um tratamento específico
de autenticação (por exemplo, redirecionar para o login). O terceiro argumento `options`
leva `{ authType, realm }` para o cabeçalho `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Falha de autorização — o chamador é conhecido, mas não possui o escopo ou
a função adequada. Transporta a capacidade ausente para fins de diagnóstico.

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

Limitação de taxa (*throttling*). Transporta a indicação de tempo para nova tentativa:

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
`Retry-After` correspondentes.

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

Os erros agrupados ficam expostos em `.errors`, junto com um resumo em uma linha
em `.summary`. `TitanError.aggregate(errors, opts?)` é um atalho estático
equivalente.

### `DomainError` {#domainerror}

Base para classes de erro específicas do projeto. Use o auxiliar `defineDomainCodes`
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

Para tudo o que *não* estiver na árvore de classes acima, use o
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
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed` e
`serializeEncode`/`serializeDecode`. Eles produzem a subclasse
`NetronError` correspondente (`ServiceNotFoundError`, `TransportError`,
`RpcError`, …) com o código adequado.

## Discriminação no cliente {#discrimination-on-the-client}

Duas formas, ambas suportadas:

```typescript
import { TitanError, ErrorCode, AuthError, PermissionError, RateLimitError }
  from '@omnitron-dev/titan/errors';

catch (e) {
  // By class (works for the four subclasses above + DomainError)
  if (e instanceof AuthError)        return redirectToLogin();
  if (e instanceof PermissionError)  return showForbiddenScreen();
  if (e instanceof RateLimitError)   return backoff(e.details.retryAfter);

  // By code (for everything else)
  if (e instanceof TitanError) {
    switch (e.code) {
      case ErrorCode.NOT_FOUND:        return show404();
      case ErrorCode.CONFLICT:         return showConflict(e.details);
      case ErrorCode.VALIDATION_ERROR: return showFormErrors(e.details);
    }
  }

  // Unknown — re-throw
  throw e;
}
```

Adote o despacho por classe ao lidar com uma subclasse e o despacho
por código para a longa cauda de variantes de `TitanError`.
