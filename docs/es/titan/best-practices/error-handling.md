---
sidebar_position: 2
id: "es/titan/best-practices/error-handling"
slug: "/es/docs/titan/best-practices/error-handling"
title: "Manejo de errores"
description: "Lanzar el error correcto, en el lugar correcto, para el llamador correcto."
locale: "es"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "66ddaf849fd68c89"
---

# Manejo de errores {#error-handling}

Tres reglas y varios patrones.

## Regla 1 — Lance errores tipados en el límite {#rule-1--throw-typed-errors-at-the-boundary}

Cada método `@Public` debe lanzar un `TitanError` (a través del espacio de nombres
`Errors` o sus subclases) para fallos visibles para el cliente. Un `Error`
nativo se convierte en un `INTERNAL_ERROR` (estado 500): su cliente ve
un error de servidor opaco.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

El marco de trabajo conserva el código, el estado y los detalles a través de la
red. Los clientes pueden usar `instanceof TitanError && e.code === ErrorCode.NOT_FOUND`
y actuar sobre el error tipado.

## Regla 2 — No capture lo que no pueda manejar {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

El llamador ahora ve `null` por dos razones diferentes (no hay datos o
hubo un fallo). El fallo anterior se vuelve invisible.

Mejor:

```typescript
return await this.upstream.fetch();   // let the error propagate
```

O, si necesita un respaldo:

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

Capture lo que pueda manejar. Vuelva a lanzar lo que no pueda.

## Regla 3 — Los modos de fallo deben ser explícitos {#rule-3--failure-modes-should-be-explicit}

Un método que puede fallar de diferentes maneras debe señalarlas con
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

### Envuelva errores de terceros {#wrap-third-party-errors}

Las bibliotecas externas lanzan sus propias clases de error. Envuélvalas en el
límite para que el resto de su código (y sus clientes) vea errores
de Titan:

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

### Use el campo cause {#use-the-cause-field}

Los errores modernos de JavaScript admiten `cause`. `Errors.internal` toma el
error original como segundo argumento, para que pueda encadenar fallos
sin perder la causa subyacente:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Diferencie errores de validación de errores de negocio {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed (422).
@Validate({ input: InputSchema })    // throws via the framework

// Business validation — input is well-formed but invalid in context (409).
if (input.endDate < input.startDate) {
  throw Errors.conflict('end before start', {
    startDate: input.startDate,
    endDate:   input.endDate,
  });
}
```

Ambos parecen un «error del usuario», pero significan cosas diferentes.

### Centralice los errores de dominio {#centralise-domain-errors}

Las definiciones de error por módulo reducen la repetición:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

Láncelos desde cualquier lugar:

```typescript
throw usersErrors.notFound(id);
```

## Registro de errores {#logging-errors}

Registre los errores en el límite donde decide qué hacer con ellos,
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

// Middleware / interceptor — logs the error and lets it propagate
// to the client.
class ErrorLoggingInterceptor {
  async handle(ctx, next) {
    try {
      return await next();
    } catch (e) {
      this.logger.error({
        service: ctx.service,
        method:  ctx.method,
        err:     e,
      }, 'rpc.error');
      throw e;
    }
  }
}
```

Registre una sola vez por error. Múltiples líneas de registro por error enturbian la
investigación.

## Antipatrones (consolidados) {#anti-patterns-consolidated}

- **`Error` genérico.** Sin código, sin estado, sin estructura: se convierte
  en un 500. Use siempre el espacio de nombres `Errors`.
- **Capturar y silenciar.** Oculta el fallo y produce errores silenciosos
  de datos incorrectos. Vuelva a lanzar lo que no pueda manejar.
- **Capturar, registrar y volver a lanzar.** Duplica la salida de registro y no añade
  ningún valor. Registre en el nivel más externo y lance en el interior.
- **Retornos polimórficos.** `Promise<User | Error>` obliga a los llamadores
  a comprobar el tipo del resultado. Lance el error; deje que el marco de trabajo
  señale el fallo.
