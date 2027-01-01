---
sidebar_position: 2
id: "es/titan/best-practices/error-handling"
slug: "/es/docs/titan/best-practices/error-handling"
title: "Manejo de errores"
description: "Lanzar el error correcto, en el lugar correcto, para el llamador correcto."
locale: "es"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "14bbfe9226cecb5a"
---

# Manejo de errores {#error-handling}

Tres reglas y varios patrones.

## Regla 1 — Lanza errores tipados en el límite {#rule-1--throw-typed-errors-at-the-boundary}

Todo método `@Public` debería lanzar un `TitanError` (mediante el espacio de nombres
`Errors` o sus subclases) para fallos visibles para el cliente. Sobre HTTP, un
`Error` nativo se convierte en un `500 INTERNAL_ERROR` opaco; sobre transportes binarios
(WebSocket, TCP, Unix), su mensaje sin procesar cruza la red mediante msgpack ext `126`.
Lanzar `TitanError` ofrece a los clientes un contrato consistente e intencional en
todos los transportes.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

El framework preserva el código, el estado y los detalles a través de la
red. Los clientes pueden usar `instanceof TitanError && e.code === ErrorCode.NOT_FOUND`
y actuar sobre el error tipado.

## Regla 2 — No captures lo que no puedas manejar {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

El llamador ahora ve `null` por dos razones distintas (no hay datos, o
hubo un fallo). El fallo anterior se vuelve invisible.

Mejor:

```typescript
return await this.upstream.fetch();   // let the error propagate
```

O, si necesitas un respaldo:

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

try {
  return await this.upstream.fetch();
} catch (e) {
  if (isOperationalError(e)) {
    this.logger.warn({ err: e }, 'upstream unavailable, using cache');
    return await this.cache.get();
  }
  throw e;
}
```

Captura lo que puedas manejar. Vuelve a lanzar lo que no puedas.

## Regla 3 — Los modos de fallo deben ser explícitos {#rule-3--failure-modes-should-be-explicit}

Un método que puede fallar de distintas maneras debería señalarlas con
diferentes valores de `ErrorCode`. Los llamadores bifurcan según el código, no
analizando el mensaje.

```typescript
import { Errors, DomainError, defineDomainCodes } from '@omnitron-dev/titan/errors';

const BillingCodes = defineDomainCodes('BILLING', {
  INSUFFICIENT_FUNDS: { status: 409, message: 'Insufficient funds' },
  ACCOUNT_FROZEN:     { status: 403, message: 'Account frozen'    },
});

class BillingAccounts {
  constructor(private readonly repo: AccountRepository) {}

  @Public()
  async transfer(from: string, to: string, amount: number) {
    const fromAcct = await this.repo.find(from);
    if (!fromAcct) throw Errors.notFound('account', from);

    const toAcct = await this.repo.find(to);
    if (!toAcct) throw Errors.notFound('account', to);

    if (fromAcct.balance < amount) {
      throw new DomainError({
        domainCode: BillingCodes.INSUFFICIENT_FUNDS,
        httpStatus: 409,
        message:    'Insufficient funds',
        details:    { available: fromAcct.balance, required: amount },
      });
    }

    if (fromAcct.frozen) {
      throw new DomainError({
        domainCode: BillingCodes.ACCOUNT_FROZEN,
        httpStatus: 403,
        message:    'Account frozen',
        details:    { accountId: from },
      });
    }

    return this.repo.transfer(from, to, amount);
  }
}
```

El cliente comprueba el código de error (o usa
`isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`) para
discriminar.

## Patrones {#patterns}

### Envuelve errores de terceros {#wrap-third-party-errors}

Las bibliotecas externas lanzan sus propias clases de error. Envuélvelos en el
límite para que el resto de tu código (y tus clientes) vea errores de
Titan:

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

async findById(id: string) {
  try {
    return await this.db.users.findOne({ id });
  } catch (e) {
    if (e instanceof MongoNetworkError) {
      throw Errors.unavailable('database', String(e));
    }
    throw e;          // unknown — let the framework wrap as INTERNAL_ERROR
  }
}
```

### Usa el campo cause {#use-the-cause-field}

Los errores modernos de JavaScript admiten `cause`. `Errors.internal` acepta el
error original como su segundo argumento, de modo que puedes encadenar fallos
sin perder la causa subyacente:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Diferencia los errores de validación de los errores de negocio {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed:
// - Automatic Netron RPC `@Contract` (placed above `@Service`) throws `400 INVALID_ARGUMENT`
// - `@Validate({ input: InputSchema })` wrapped with `ValidationMiddleware` throws `422 ValidationError`

// Business validation — input is well-formed but invalid in context (409).
if (input.endDate < input.startDate) {
  throw Errors.conflict('end before start', {
    startDate: input.startDate,
    endDate:   input.endDate,
  });
}
```

Ambos parecen un «error del usuario», pero significan cosas distintas.

### Centraliza los errores de dominio {#centralise-domain-errors}

Las definiciones de errores por módulo reducen la repetición:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

Lánzalos desde cualquier lugar:

```typescript
throw usersErrors.notFound(id);
```

## Registro de errores {#logging-errors}

Registra los errores en el límite donde decides qué hacer con ellos —
no en cada nivel de la pila de llamadas.

```typescript
// Service — does not log; throws.
@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

```typescript
// Netron HTTP middleware — logs the error and lets it propagate
// to the client.
import type { MiddlewareFunction } from '@omnitron-dev/titan/netron/transport/http';

const errorLoggingMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    return await next();
  } catch (e) {
    logger.error({
      service: ctx.serviceName,
      method:  ctx.methodName,
      err:     e,
    }, 'rpc.error');
    throw e;
  }
};
pipeline.use(errorLoggingMiddleware);
```

Registra una sola vez por error. Múltiples líneas de registro por error enturbian la
investigación.

## Antipatrones (consolidado) {#anti-patterns-consolidated}

- **`Error` genérico.** Sin código, sin estado, sin estructura — se convierte
  en un 500. Usa siempre el espacio de nombres `Errors`.
- **Capturar y ocultar.** Oculta el fallo y produce errores silenciosos de
  datos incorrectos. Vuelve a lanzar lo que no puedas manejar.
- **Capturar, registrar y volver a lanzar.** Duplica la salida del registro y no
  aporta valor. Registra en el nivel más externo y lanza en el interior.
- **Retornos polimórficos.** `Promise<User | Error>` obliga a los llamadores a
  comprobar el tipo del resultado. Lanza el error y deja que el framework
  señale el fallo.
