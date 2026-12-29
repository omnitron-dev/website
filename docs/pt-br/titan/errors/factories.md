---
sidebar_position: 3
id: "pt-br/titan/errors/factories"
slug: "/pt-br/docs/titan/errors/factories"
title: "Fábricas de Erros"
description: "Os namespaces Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "pt-br"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# Fábricas de Erros {#error-factories}

Uma fábrica é uma função que produz um `TitanError` devidamente tipado
para um padrão comum. O Titan agrupa as fábricas em quatro namespaces.

## `Errors` — o namespace geral {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Fábrica                                          | Status | Código                |
| ------------------------------------------------ | ------ | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404    | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409    | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422    | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429    | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408    | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500    | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501    | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503    | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401    | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403    | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | varia  | qualquer              |

`Errors.validation(fields, options?)` recebe um array de
`{ field, message, code? }` (delegando para
`ValidationError.fromFieldErrors`) — e não uma string de mensagem.
`Errors.tooManyRequests` retorna uma subclasse `RateLimitError`.

O catálogo é exaustivo — consulte o código-fonte para ver os métodos
mais recentes. Use `Errors.create(code, message, details)` para códigos
que não possuem uma fábrica dedicada.

## `NetronErrors` — específico de RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Encapsula falhas da camada de transporte. Usado internamente pelo Netron;
normalmente você captura esses erros no cliente em vez de lançá-los no
servidor.

| Fábrica                                                       | O que representa                          |
| ------------------------------------------------------------- | ------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                     | Serviço inexistente                         |
| `NetronErrors.methodNotFound(serviceId, method)`              | Método inexistente no serviço               |
| `NetronErrors.connectionFailed(transport, address, cause?)`   | Não foi possível estabelecer a conexão      |
| `NetronErrors.connectionTimeout(transport, address)`          | Tempo limite da tentativa de conexão esgotado |
| `NetronErrors.connectionClosed(transport, reason?)`           | Conexão encerrada (desligamento limpo)      |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | Conexão perdida no meio da RPC (resultado desconhecido) |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`       | Chamada RPC excedeu seu prazo               |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)` | Requisição ou resposta RPC malformada |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)` | Falhas em nível de peer |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | Falhas em nível de stream |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | Falhas de (des)serialização        |

Cada uma retorna a subclasse `NetronError` correspondente
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — quando você precisa de uma subclasse `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Assim como `Errors`, mas produz instâncias de `HttpError` (ou suas
subclasses) para que `instanceof HttpError` funcione:

```typescript
import { HttpErrors, HttpError } from '@omnitron-dev/titan/errors';

try {
  const user = await users.findById(userId);
  if (!user) throw HttpErrors.notFound('User not found', { userId });
} catch (e) {
  if (e instanceof HttpError) {
    console.log(e.httpStatus);
  }
  throw e;
}
```

`HttpErrors` também fornece `HttpErrors.fromStatus(status, message?, details?)`
e `HttpErrors.tooManyRequests(retryAfter?)` (retornando `RateLimitError`).

## `AuthErrors` — subclasses específicas de autenticação {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Expõe `bearerTokenRequired`, `invalidToken`, `tokenExpired` (produzindo
`AuthError`) e `insufficientPermissions` (produzindo `PermissionError`). Para
`RateLimitError`, use `Errors.tooManyRequests` ou `HttpErrors.tooManyRequests`.

## Auxiliares de conversão {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Converte qualquer valor lançado (um `Error` nativo, uma string, um objeto) em
um `TitanError`, classificando erros do Zod (`400`), `SQLSTATE` do PostgreSQL `22xxx`
(`400`) / `23xxx` (`409`), erros com status HTTP (`.status` / `.statusCode`)
e mascarando falhas de programação, de sistema e outras falhas de banco de dados como `500` genéricos:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Útil em fronteiras onde você não controla o que é lançado.

### `ensureError(value)` {#ensureerrorvalue}

Converte um valor em um `TitanError`. Diferentemente de `toTitanError`, `ensureError`
sempre encapsula um `Error` simples como `500 INTERNAL_ERROR` com sua mensagem original
(sem mapeamento de Zod / SQLSTATE ou mascaramento de falhas).

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Lança um `TitanError` se a condição for falsy (passar uma string simples de mensagem
lança `500 INTERNAL_ERROR`; passe uma instância de `TitanError` para um código de status
específico). Faz o estreitamento de tipo no ramo truthy:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

`assert` especializado para null/undefined — observe que ele lança
`500 INTERNAL_ERROR` (não `404`), portanto use `if (!user) throw Errors.notFound(...)`
ou `assert(user != null, Errors.notFound('user', id))` para 404s voltados ao cliente:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

`assert` especializado com um predicado de tipo (lança `400 BAD_REQUEST` em caso de
incompatibilidade).

Utilitários adicionais de tratamento de erros exportados de `@omnitron-dev/titan/errors`
incluem `tryAsync`, `trySync`, `handleError`, `ErrorHandlerChain`,
`createErrorBoundary`, `retryWithBackoff`, `ErrorLogger`, `ErrorMatcher` e
`documentContractErrors`. (Observe que `@omnitron-dev/titan/errors` também exporta
uma classe leve `CircuitBreaker<T>` que é distinta da classe completa
`CircuitBreaker` emissora de eventos em `@omnitron-dev/titan/utils`.)

## Fábricas personalizadas do projeto {#custom-project-factories}

Para erros específicos de domínio que se repetem entre módulos, encapsule as
fábricas genéricas em um auxiliar por domínio:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)    => Errors.notFound('user', id),
  emailTaken: (email: string) => Errors.alreadyExists('user', email),
  inactive:   (id: string)    => Errors.conflict('user inactive', { userId: id }),
};
```

```typescript
// users/users.service.ts
import { usersErrors } from './errors.js';

throw usersErrors.notFound(id);
```

Vale a pena fazer isso quando o mesmo erro aparece em vários métodos.
