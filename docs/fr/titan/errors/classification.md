---
sidebar_position: 4
id: "fr/titan/errors/classification"
slug: "/fr/docs/titan/errors/classification"
title: "Classification des erreurs"
description: "Catégorisez les erreurs pour les décisions de télémétrie, de nouvelle tentative et d'alerte."
locale: "fr"
canonicalId: "titan/errors/classification"
canonicalSha256: "4627a2900d88ee32"
---

# Classification des erreurs {#error-classification}

Différents types d'échecs appellent différentes réponses. Une erreur 404 n'est pas
une 500. Un délai d'expiration n'est pas un échec d'authentification. Titan fournit
des utilitaires de classification à deux endroits.

## Classification basée sur `ErrorCode` {#errorcode-driven-classification}

La classification la plus rapide repose sur le code d'erreur lui-même. Pour un
`ErrorCode` connu :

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

Ces utilitaires opèrent sur le code seul — nul besoin de l'instance d'erreur
complète (les exports associés incluent `toHttpStatus` et `ERROR_METADATA`).
C'est particulièrement utile dans les middlewares et la télémétrie lorsque vous
ne disposez que du code. Notez que `isRetryableError(code)` renvoie `true` pour
`408`, `429`, `500`, `502`, `503`, `504`, `507` et `511` — y compris pour
`500 INTERNAL_SERVER_ERROR`.

## Énumération `ErrorCategory` {#errorcategory-enum}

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

La correspondance entre `ErrorCode` et `ErrorCategory` relève de
l'implémentation (`getErrorCategory(code)`) ; l'énumération fournit le
vocabulaire.

## `isOperationalError(error)` — pour les décisions de nouvelle tentative {#isoperationalerrorerror--for-retry-decisions}

Les erreurs opérationnelles sont celles causées par des systèmes externes (réseau,
disque, base de données, API tierce) — par opposition aux bogues de programmation.
Elles sont généralement susceptibles d'être retentées.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Le classificateur inspecte `code` / `errno` (et récursivement `cause`) par
rapport à deux ensembles exportés :

- `OPERATIONAL_PG_SQLSTATES` — codes `SQLSTATE` Postgres appartenant à l'ensemble
  opérationnel (échec de connexion, délai d'expiration, sérialisation, etc.).
- `OPERATIONAL_NET_CODES` — codes d'erreur réseau (`ECONNREFUSED`, `ETIMEDOUT`,
  `EHOSTUNREACH`, `ENETUNREACH`, …).

Pour détecter les tempêtes soutenues d'erreurs opérationnelles, utilisez
`createOperationalErrorRecorder({ windowMs?, maxErrors? })` (depuis
`@omnitron-dev/titan/utils`), qui renvoie un compteur à fenêtre glissante
`() => boolean` (par défaut `25` erreurs par `60_000` ms) — il suit l'escalade
des tempêtes plutôt que d'étendre les ensembles de codes opérationnels.

## Mise en pratique {#putting-it-together}

Un modèle classique de nouvelle tentative / télémétrie :

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff, isOperationalError } from '@omnitron-dev/titan/utils';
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
      await delay(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

Pour une résilience prête à l'emploi, utilisez `retry()` et `CircuitBreaker`
depuis `@omnitron-dev/titan/utils` — voir
[Résilience](../resilience/overview.md).

## Partitionnement de la télémétrie {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.recordTyped('counter', 'rpc_errors_total', {
    app:      'my-api',
    code:     String(code),
    category: getErrorCategory(code),
  }, 1);
  throw e;
}
```

Vos tableaux de bord peuvent désormais afficher les « erreurs client » séparément
des « erreurs serveur » — les premières proviennent généralement de bogues côté
client ; les secondes indiquent généralement un problème de votre côté.

## Politique d'alerte {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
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

- **Retenter sur la base de `instanceof Error`.** Cela intercepte tout, y compris
  les bogues de programmation (qui échoueront à nouveau) et les erreurs de
  validation (qui ne changeront pas). Classifiez avant de retenter.
- **Comparer les messages d'erreur par chaîne de caractères.** Fragile. Si le
  message change (i18n, mise à jour de bibliothèque), la classification échoue
  silencieusement. Utilisez les codes.
- **Retenter aveuglément `500 INTERNAL_ERROR`.** Comme `isRetryableError(500)`
  renvoie `true` (l'ensemble des codes retentables est `408, 429, 500, 502, 503, 504, 507, 511`),
  excluez explicitement `ErrorCode.INTERNAL_ERROR` dans votre prédicat lorsque
  vous retentez des appels non idempotents ou lorsque les erreurs 500 indiquent
  des bogues applicatifs plutôt que des défaillances transitoires d'infrastructure.

→ Retour à [Présentation des erreurs](./overview.md).
