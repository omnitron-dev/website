---
sidebar_position: 2
id: "fr/titan/best-practices/error-handling"
slug: "/fr/docs/titan/best-practices/error-handling"
title: "Gestion des erreurs"
description: "Lever la bonne erreur, au bon endroit, pour le bon appelant."
locale: "fr"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "14bbfe9226cecb5a"
---

# Gestion des erreurs {#error-handling}

Trois règles et plusieurs modèles.

## Règle 1 — Lever des erreurs typées à la frontière {#rule-1--throw-typed-errors-at-the-boundary}

Chaque méthode `@Public` doit lever une `TitanError` (via l'espace de noms
`Errors` ou ses sous-classes) pour les défaillances visibles par le client. Sur HTTP, une
`Error` native devient une erreur opaque `500 INTERNAL_ERROR` ; sur les transports binaires
(WebSocket, TCP, Unix), son message brut transite sur le réseau via l'extension msgpack `126`.
Lever une `TitanError` offre aux clients un contrat cohérent et explicite sur
chaque transport.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

Le framework préserve le code, le statut et les détails à travers le
réseau. Les clients peuvent effectuer `instanceof TitanError && e.code === ErrorCode.NOT_FOUND`
et réagir en fonction de l'erreur typée.

## Règle 2 — N'interceptez pas ce que vous ne pouvez pas traiter {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

L'appelant reçoit désormais `null` pour deux raisons différentes (absence de données ou
échec). L'échec en amont devient invisible.

Mieux :

```typescript
return await this.upstream.fetch();   // let the error propagate
```

Ou, si vous avez besoin d'une solution de repli :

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

Interceptez ce que vous pouvez traiter. Relancez ce que vous ne pouvez pas gérer.

## Règle 3 — Les modes d'échec doivent être explicites {#rule-3--failure-modes-should-be-explicit}

Une méthode pouvant échouer de différentes manières doit les signaler avec
des valeurs `ErrorCode` distinctes. Les appelants branchent leur logique sur le code, et non sur
l'analyse du message.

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

Le client vérifie le code d'erreur (ou utilise
`isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`) pour
les distinguer.

## Modèles {#patterns}

### Encapsuler les erreurs tierces {#wrap-third-party-errors}

Les bibliothèques externes lèvent leurs propres classes d'erreurs. Encapsulez-les à la
frontière afin que le reste de votre code (et vos clients) voie des erreurs
Titan :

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

### Utiliser le champ cause {#use-the-cause-field}

Les erreurs JavaScript modernes prennent en charge `cause`. `Errors.internal` accepte
l'erreur d'origine comme second argument, ce qui vous permet de chaîner les défaillances
sans perdre la cause sous-jacente :

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Différencier les erreurs de validation des erreurs métier {#differentiate-validation-from-business-errors}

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

Les deux ressemblent à une « erreur utilisateur », mais elles n'ont pas la même signification.

### Centraliser les erreurs de domaine {#centralise-domain-errors}

Les définitions d'erreurs par module réduisent les répétitions :

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

Levez-les depuis n'importe où :

```typescript
throw usersErrors.notFound(id);
```

## Journalisation des erreurs {#logging-errors}

Journalisez les erreurs à la frontière où vous décidez comment les traiter —
et non à chaque niveau de la pile d'appels.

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

Journalisez une seule fois par erreur. Multiplier les lignes de journal pour une même erreur
brouille l'analyse.

## Anti-modèles (récapitulatif) {#anti-patterns-consolidated}

- **`Error` générique.** Ni code, ni statut, ni structure — devient
  une erreur 500. Utilisez toujours l'espace de noms `Errors`.
- **Intercepter et avaler l'erreur.** Masque la défaillance et provoque des
  bogues silencieux liés à des données erronées. Relancez ce que vous ne pouvez pas traiter.
- **Intercepter, journaliser et relancer.** Double le volume de journaux sans
  valeur ajoutée. Journalisez au niveau le plus externe, levez à l'intérieur.
- **Retours polymorphiques.** `Promise<User | Error>` oblige les appelants à
  vérifier le type du résultat. Levez l'erreur ; laissez le framework
  signaler l'échec.
