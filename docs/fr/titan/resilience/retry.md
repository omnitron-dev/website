---
sidebar_position: 2
id: "fr/titan/resilience/retry"
slug: "/fr/docs/titan/resilience/retry"
title: "Nouvelles tentatives"
description: "La fonction retry(), le décorateur @Retry et les utilitaires de temporisation."
locale: "fr"
canonicalId: "titan/resilience/retry"
canonicalSha256: "4e9cbae4dc2097b5"
---

# Nouvelles tentatives {#retry}

Trois interfaces pour les nouvelles tentatives, de la plus simple à la plus flexible.

## Le décorateur `@Retry` (le plus simple) {#the-retry-decorator-simplest}

Nouvelle tentative à délai fixe sur une méthode. Trois tentatives par défaut, espacées de 1 000 ms.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Option     | Défaut | Effet                                             |
| ---------- | ------ | ------------------------------------------------- |
| `attempts` | `3`    | Nombre total de tentatives (premier essai inclus) |
| `delay`    | `1000` | Délai en ms entre les tentatives                  |

`@Retry` réessaie sur **n'importe quelle** erreur levée avec un délai fixe. Pour utiliser un délai exponentiel et le filtrage des erreurs via un décorateur, utilisez `@Retryable` depuis le même sous-chemin `@omnitron-dev/titan/decorators` :

```typescript
import { Retryable } from '@omnitron-dev/titan/decorators';
import { isOperationalError } from '@omnitron-dev/titan/utils';

@Retryable({
  attempts: 4,
  delay:    100,
  maxDelay: 5_000,
  backoff:  2,
  retryOn:  (err) => isOperationalError(err),
})
async fetchUpstream() {
  return await fetch(this.url);
}
```

Lorsque vous avez besoin d'un contrôle par appel, d'une composition avec un disjoncteur ou de callbacks de nouvelle tentative, encapsulez le traitement avec la fonction `retry()` décrite ci-dessous.

## La fonction `retry()` (flexible) {#the-retry-function-flexible}

Depuis `@omnitron-dev/titan/utils` :

```typescript
import { retry, BackoffStrategy } from '@omnitron-dev/titan/utils';
import { isOperationalError } from '@omnitron-dev/titan/utils';

await retry(
  () => fetch(url),
  {
    maxRetries:       3,
    initialDelay:     100,
    maxDelay:         5_000,
    backoffMultiplier: 2,
    jitterFactor:     0.1,
    backoffStrategy:  BackoffStrategy.Exponential,
    shouldRetry:      (error) => isOperationalError(error),
    onRetry:          (error, attempt, delay) => log.warn({ attempt, delay }, 'retry'),
  },
);
```

La structure réelle de `RetryOptions` se trouve dans `utils/resilience.ts`. Paramètres courants (notez les noms exacts des champs) :

- `maxRetries` — nombre maximal de nouvelles tentatives (en plus du premier essai). Par défaut `3`.
- `initialDelay` / `maxDelay` — bornes (en ms). Par défaut `100` / `30_000`.
- `backoffMultiplier` — multiplicateur pour la temporisation exponentielle. Par défaut `2`.
- `jitterFactor` — variance aléatoire `0..1` appliquée au délai. Par défaut `0.1`
  (ainsi, `BackoffStrategy.Exponential` applique déjà une gigue de ±10 %, sauf si vous définissez
  `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`. Par défaut `.Exponential`.
- `shouldRetry(error, attempt)` — prédicat de classification ; par défaut, réessaie pour toutes les erreurs.
- `onRetry(error, attempt, delay)` — callback exécuté à chaque tentative.

## L'utilitaire `computeBackoff` {#the-computebackoff-helper}

Pour les boucles de nouvelle tentative personnalisées où `retry()` ne convient pas :

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    const delayMs = computeBackoff({
      attempt,            // 0-indexed (0 on first retry, 1 on second, …)
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction (optional `jitterMode`: 'additive' | 'centered')
    });
    if (++attempt >= 3) throw e;
    await delay(delayMs);
  }
}
```

`IBackoffOptions` accepte également `jitterMode` (`'additive' | 'centered'`), `minMs` et `random` (pour des tests déterministes).

`computeBackoff` fournit aussi une seconde surcharge unifiée partagée avec `@omnitron-dev/titan-pm` : `computeBackoff(attempt: number, config?: BackoffConfig): number` (`attempt` indexé à partir de 1, retournant un nombre entier de millisecondes ; `BackoffConfig` accepte `type: 'fixed' | 'linear' | 'exponential'` [par défaut `'exponential'`], `initial` [par défaut `300` ms], `max` [par défaut `30_000` ms], `factor` [par défaut `2` pour exponentiel, `1` pour linéaire] et une gigue symétrique `jitter` [par défaut `0`]).

## Registre des stratégies de nouvelle tentative {#retry-strategies-registry}

`utils/retry.ts` expose une famille de fabriques de stratégies nommées :

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';

const nextDelay = createRetryDelayFn(RetryStrategies.aggressive());
```

`RetryStrategies` fournit des méthodes de fabrique nommées (`aggressive`, `conservative`, `immediate`, `linear`, `fibonacci`, `none`, `exponential`) qui retournent des objets `RetryStrategyConfig` — passez la configuration retournée à `createRetryDelayFn()` ou `calculateStrategyDelay()`.

## Quand NE PAS réessayer {#when-not-to-retry}

- **Erreurs de validation.** Elles échoueront à nouveau lors d'une nouvelle tentative.
- **Erreurs d'authentification ou d'autorisation (401, 403).** Elles ne changeront pas en réessayant.
- **Opérations non sûres vis-à-vis de l'idempotence.** Une requête POST qui crée une ressource ne doit pas être relancée à moins que vous ne disposiez d'une clé d'idempotence.

Par défaut, `retry()` définit `shouldRetry = () => true`, ce qui signifie qu'elle réessaie sur **chaque** erreur levée, sauf si vous fournissez un prédicat. Passez toujours `shouldRetry: isOperationalError` (depuis `@omnitron-dev/titan/utils`) pour arrêter immédiatement sur les erreurs de validation et d'authentification, et protégez les écritures sensibles à l'idempotence avec une clé d'idempotence prise en charge par votre backend.

## Composer avec un disjoncteur {#compose-with-a-circuit-breaker}

Une nouvelle tentative sans disjoncteur peut surcharger un backend défaillant :

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Lorsque le circuit est ouvert, les nouvelles tentatives échouent rapidement — elles n'appellent jamais le backend, évitant ainsi tout engorgement exponentiel.

## Anti-patrons {#anti-patterns}

- **Nouvelles tentatives illimitées.** Limitez-les toujours avec `maxRetries`.
- **Réessayer sur chaque erreur.** Fournissez toujours un prédicat `shouldRetry` (`isOperationalError` est le choix recommandé, car le comportement par défaut réessaie sur toutes les erreurs).
- **Aucune temporisation.** Réessayer immédiatement provoque un effet de troupeau. Utilisez l'une des stratégies nommées.
- **Aucune gigue.** Des nouvelles tentatives synchronisées provenant de nombreux clients créent des pics de charge. Définissez un `jitterFactor` non nul (par exemple `0.3`), ou utilisez `BackoffStrategy.ExponentialWithJitter`.
