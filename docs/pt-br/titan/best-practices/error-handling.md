---
sidebar_position: 2
id: "pt-br/titan/best-practices/error-handling"
slug: "/pt-br/docs/titan/best-practices/error-handling"
title: "Tratamento de erros"
description: "Lançando o erro certo, no lugar certo, para o chamador certo."
locale: "pt-br"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "66ddaf849fd68c89"
---

# Tratamento de erros {#error-handling}

Três regras e diversos padrões.

## Regra 1 — Lance erros tipados na fronteira {#rule-1--throw-typed-errors-at-the-boundary}

Todo método `@Public` deve lançar um `TitanError` (por meio do namespace
`Errors` ou de suas subclasses) para falhas visíveis ao cliente. Um
`Error` nativo se torna um `INTERNAL_ERROR` (status 500) — seu cliente vê
um erro opaco do servidor.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

O framework preserva o código, o status e os detalhes através da
rede. Os clientes podem verificar `instanceof TitanError && e.code === ErrorCode.NOT_FOUND`
e agir com base no erro tipado.

## Regra 2 — Não capture o que você não consegue tratar {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

O chamador agora vê `null` por dois motivos diferentes (ausência de dados ou
uma falha). A falha a montante (upstream) torna-se invisível.

Melhor:

```typescript
return await this.upstream.fetch();   // let the error propagate
```

Ou, se você precisar de um fallback:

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

Capture o que você consegue tratar. Relance o que não consegue.

## Regra 3 — Modos de falha devem ser explícitos {#rule-3--failure-modes-should-be-explicit}

Um método que pode falhar de maneiras diferentes deve sinalizá-las com
valores de `ErrorCode` distintos. Os chamadores ramificam com base no código, não
interpretando a mensagem.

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

O cliente verifica o código de erro (ou usa
`isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`) para
discriminar a falha.

## Padrões {#patterns}

### Encapsule erros de terceiros {#wrap-third-party-errors}

Bibliotecas externas lançam suas próprias classes de erro. Encapsule-as na
fronteira para que o restante do seu código (e seus clientes) vejam erros do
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

### Use o campo cause {#use-the-cause-field}

Erros modernos em JavaScript suportam `cause`. `Errors.internal` aceita o
erro original como seu segundo argumento, permitindo encadear falhas
sem perder a causa subjacente:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Diferencie erros de validação de erros de negócio {#differentiate-validation-from-business-errors}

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

Ambos parecem "erro do usuário", mas significam coisas diferentes.

### Centralize erros de domínio {#centralise-domain-errors}

Definições de erro por módulo reduzem a repetição:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

Lance de qualquer lugar:

```typescript
throw usersErrors.notFound(id);
```

## Registrando erros em log {#logging-errors}

Registre erros em log na fronteira onde você decide o que fazer com eles —
e não em cada nível da pilha de chamadas.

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

Registre uma única vez por erro. Múltiplas linhas de log por erro dificultam a
investigação.

## Antipadrões (consolidados) {#anti-patterns-consolidated}

- **`Error` genérico.** Sem código, sem status, sem estrutura — torna-se
  um 500. Sempre use o namespace `Errors`.
- **Capturar e engolir (catch-and-swallow).** Oculta a falha e produz bugs
  silenciosos de dados incorretos. Relance o que você não consegue tratar.
- **Capturar, registrar em log e relançar.** Duplica a saída de log e não agrega
  nenhum valor. Registre em log no nível mais externo e lance internamente.
- **Retornos polimórficos.** `Promise<User | Error>` obriga os chamadores
  a verificarem o tipo do resultado. Lance o erro; deixe o framework
  sinalizar a falha.
