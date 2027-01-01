---
sidebar_position: 4
id: "fr/titan/errors/classification"
slug: "/fr/docs/titan/errors/classification"
title: "Classification des erreurs"
description: "Catégoriser les erreurs pour les décisions de télémétrie, de nouvelle tentative et d'alerte."
locale: "fr"
canonicalId: "titan/errors/classification"
canonicalSha256: "9a6923c73c35b95c"
---

# Classification des erreurs {#error-classification}

Différents types d'échecs appellent différentes réponses. Une erreur 404 n'est pas
une erreur 500. Un délai d'expiration n'est pas un échec d'authentification. Titan
fournit des fonctions utilitaires de classification à deux endroits.

## Classification pilotée par `ErrorCode` {#errorcode-driven-classification}

La classification la plus rapide s'appuie directement sur le code d'erreur. Pour un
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

Ces fonctions utilitaires opèrent uniquement sur le code — nul besoin de l'instance
d'erreur complète (les exports associés incluent `toHttpStatus` et `ERROR_METADATA`).
Cela s'avère utile dans les middlewares et la télémétrie lorsque vous ne disposez que
du code. Notez que `isRetryableError(code)` renvoie `true` pour `408`, `429`, `500`,
`502`, `503`, `504`, `507` et `511` — y compris `500 INTERNAL_SERVER_ERROR`.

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
l'implémentation (`getErrorCategory(code)`) ; l'énumération fournit
le vocabulaire.

## `isOperationalError(error)` — pour les décisions de nouvelle tentative {#isoperationalerrorerror--for-retry-decisions}

Les erreurs opérationnelles sont celles provoquées par des systèmes externes (réseau,
disque, base de données, API tierce) — par opposition aux bogues de programmation.
Elles sont généralement éligibles à une nouvelle tentative.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Le classificateur inspecte `code` / `errno` (et récursivement `cause`) par rapport à
deux ensembles exportés :

- `OPERATIONAL_PG_SQLSTATES` — codes `SQLSTATE` Postgres pour les défauts de
  connexion et d'arrêt du serveur (exceptions de connexion `08000`–`08007`,
  arrêts d'administration, crash ou connexion impossible `57P01`–`57P03`, et
  trop de connexions `53300`). Notez que `40001` (échec de sérialisation) et
  `57014` (`query_canceled` / expiration d'instruction) ne figurent **pas** dans
  cet ensemble — vérifiez-les explicitement si votre politique de nouvelle tentative
  les couvre.
- `OPERATIONAL_NET_CODES` — codes d'erreur réseau (`ECONNREFUSED`, `ETIMEDOUT`,
  `EHOSTUNREACH`, `ENETUNREACH`, …).

Pour détecter les pics soutenus d'erreurs opérationnelles, utilisez
`createOperationalErrorRecorder({ windowMs?, maxErrors? })` (depuis
`@omnitron-dev/titan/utils`), qui renvoie un compteur à fenêtre glissante
`() => boolean` (par défaut `25` erreurs par `60_000` ms) — il suit l'escalade
des pics plutôt que d'étendre les ensembles de codes opérationnels.

## Mise en pratique {#putting-it-together}

Un modèle typique de nouvelle tentative / télémétrie :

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

Pour une résilience prête à l'emploi, utilisez `retry()` et `CircuitBreaker` depuis
`@omnitron-dev/titan/utils` — consultez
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

Désormais, vos tableaux de bord peuvent afficher les « erreurs client » séparément des
« erreurs serveur » — les premières sont généralement des bogues côté client ; les
secondes indiquent habituellement un problème de votre côté.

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

## Anti-patrons {#anti-patterns}

- **Relancer sur la base de `instanceof Error`.** Cela capture tout, y compris
  les bogues de programmation (qui échoueront de nouveau) et les erreurs de
  validation (qui ne changeront pas). Classifiez avant de réessayer.
- **Rechercher des correspondances dans les messages d'erreur.** C'est fragile. Si
  le message change (i18n, mise à jour de bibliothèque), la classification casse
  silencieusement. Utilisez les codes.
- **Relancer aveuglément `500 INTERNAL_ERROR`.** Comme `isRetryableError(500)`
  renvoie `true` (l'ensemble des codes réessayables est
  `408, 429, 500, 502, 503, 504, 507, 511`), excluez explicitement
  `ErrorCode.INTERNAL_ERROR` dans votre prédicat lorsque vous réessayez des
  appels non idempotents ou lorsque les erreurs 500 signalent des bogues
  applicatifs plutôt que des défaillances transitoires d'infrastructure.

→ Retour à [Vue d'ensemble des erreurs](./overview.md).
