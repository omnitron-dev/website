---
sidebar_position: 4
id: "fr/titan/errors/classification"
slug: "/fr/docs/titan/errors/classification"
title: "Classification des erreurs"
description: "Catégorisez les erreurs pour la télémétrie, les nouvelles tentatives et les décisions d'alerte."
locale: "fr"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# Classification des erreurs {#error-classification}

Différents types d'échecs appellent des réponses différentes. Une erreur 404 n'est pas une 500. Un délai d'attente dépassé n'est pas un échec d'authentification. Titan fournit des fonctions de classification à deux endroits.

## Classification basée sur `ErrorCode` {#errorcode-driven-classification}

La classification la plus rapide s'appuie sur le code d'erreur lui-même. Pour un `ErrorCode` connu :

```typescript
import {
  ErrorCode,
  ErrorCategory,
  getErrorCategory,
  isClientError,
  isServerError,
  isRetryableError,
  getErrorName,
  getDefaultMessage,
} from '@omnitron-dev/titan/errors';

const code = ErrorCode.SERVICE_UNAVAILABLE;

getErrorCategory(code);   // ErrorCategory.SERVER
isClientError(code);      // false  — 5xx
isServerError(code);      // true
isRetryableError(code);   // true   — 503 is retryable
getErrorName(code);       // 'SERVICE_UNAVAILABLE'
getDefaultMessage(code);  // 'The service is temporarily unavailable'
```

Ces fonctions opèrent uniquement sur le code — inutile de disposer de l'instance complète de l'erreur. C'est particulièrement utile dans les middlewares et la télémétrie où vous ne possédez que le code.

## L'énumération `ErrorCategory` {#errorcategory-enum}

```typescript
import { ErrorCategory } from '@omnitron-dev/titan/errors';

ErrorCategory.CLIENT       // 4xx
ErrorCategory.SERVER       // 5xx
ErrorCategory.AUTH         // 401, 403, 407
ErrorCategory.VALIDATION   // 422
ErrorCategory.RATE_LIMIT   // 429
ErrorCategory.SUCCESS      // 2xx
ErrorCategory.CUSTOM       // 600+
```

La correspondance entre `ErrorCode` et `ErrorCategory` relève de l'implémentation (`getErrorCategory(code)`) ; l'énumération constitue le vocabulaire.

## `isOperationalError(error)` — pour les décisions de nouvelle tentative {#isoperationalerrorerror--for-retry-decisions}

Les erreurs opérationnelles sont celles provoquées par des systèmes externes (réseau, disque, base de données, API tierce) — par opposition aux bogues de programmation. Elles sont généralement susceptibles d'être réessayées.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Le classificateur reconnaît :

- Les codes Postgres `SQLSTATE` appartenant à l'ensemble opérationnel (échec de connexion, dépassement de délai, erreur de sérialisation, etc.).
- Les codes d'erreur réseau (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).
- Des erreurs spécifiques du framework accompagnées d'indications de nouvelle tentative.

Vous pouvez étendre l'ensemble opérationnel avec `createOperationalErrorRecorder` — consultez le code source dans `utils/error-classification.ts`.

## Mise en pratique {#putting-it-together}

Un modèle typique de nouvelle tentative / télémétrie :

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';
import { TitanError, isRetryableError } from '@omnitron-dev/titan/errors';

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const retryable =
        isOperationalError(e) ||
        (e instanceof TitanError && isRetryableError(e.code));
      if (!retryable) throw e;
      await sleep(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

Pour une résilience prête à l'emploi, utilisez `retry()` et `CircuitBreaker` depuis `@omnitron-dev/titan/utils/resilience.ts` — consultez [Résilience](../resilience/overview.md).

## Partitionnement de la télémétrie {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.counter('rpc.errors', {
    code:    String(code),
    category: getErrorCategory(code),
  }).inc();
  throw e;
}
```

Vos tableaux de bord peuvent désormais afficher les « erreurs client » séparément des « erreurs serveur » — les premières proviennent généralement de bogues côté client ; les secondes indiquent le plus souvent un problème de votre côté.

## Politique d'alerte {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, ({ error }) => {
  const code = error instanceof TitanError ? error.code : ErrorCode.INTERNAL_ERROR;

  if (isServerError(code) || isRetryableError(code)) {
    oncall.page({ error });
  }
  if (code === ErrorCode.UNAUTHORIZED || code === ErrorCode.FORBIDDEN) {
    securityFeed.report(error);
  }
});
```

## Anti-modèles {#anti-patterns}

- **Réessayer sur la base de `instanceof Error`.** Cela intercepte tout, y compris les bogues de programmation (qui échoueront à nouveau) et les erreurs de validation (qui ne changeront pas). Classifiez avant de réessayer.
- **Rechercher des correspondances de chaînes dans les messages d'erreur.** Fragile. Si le message change (internationalisation, mise à jour de bibliothèque), la classification échoue silencieusement. Utilisez les codes.
- **Traiter toutes les erreurs 5xx comme transitoires.** Une erreur 500 est généralement un bogue, pas une défaillance temporaire. Soyez précis quant aux codes qui justifient une nouvelle tentative (`isRetryableError(code)` est la valeur par défaut sûre).

→ Retour à [Présentation des erreurs](./overview.md).
