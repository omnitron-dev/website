---
sidebar_position: 2
id: "fr/titan/resilience/retry"
slug: "/fr/docs/titan/resilience/retry"
title: "Nouvelles tentatives"
description: "La fonction retry(), le décorateur @Retry et les utilitaires de temporisation."
locale: "fr"
canonicalId: "titan/resilience/retry"
canonicalSha256: "29ac66d39ac77f95"
---

# Nouvelles tentatives {#retry}

Trois approches pour les nouvelles tentatives, de la plus simple à la plus flexible.

## Le décorateur `@Retry` (le plus simple) {#the-retry-decorator-simplest}

Nouvelles tentatives à délai fixe sur une méthode. Trois tentatives par défaut,
avec 1000 ms entre chacune.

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

`@Retry` relance l'exécution sur **n'importe quelle** erreur levée — le
décorateur ne comporte aucun classificateur. Si vous devez réessayer uniquement
sur certaines erreurs (transitoires), enveloppez vous-même le traitement avec
la fonction `retry()` décrite ci-dessous.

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
    onRetry:          (error, attempt, delay) => log.warn('retry', { attempt, delay }),
  },
);
```

La structure réelle de `RetryOptions` se trouve dans `utils/resilience.ts`.
Options courantes (notez les noms exacts des champs) :

- `maxRetries` — nombre maximal de nouvelles tentatives (en plus du premier essai). `3` par défaut.
- `initialDelay` / `maxDelay` — bornes (en ms). `100` / `30_000` par défaut.
- `backoffMultiplier` — multiplicateur pour la temporisation exponentielle. `2` par défaut.
- `jitterFactor` — variance aléatoire `0..1` appliquée au délai. `0.1` par défaut.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. `.Exponential` par défaut.
- `shouldRetry(error, attempt)` — prédicat classificateur ; par défaut, réessaie pour toute erreur.
- `onRetry(error, attempt, delay)` — fonction de rappel exécutée à chaque tentative.

## L'utilitaire `computeBackoff` {#the-computebackoff-helper}

Pour les boucles de nouvelles tentatives personnalisées où `retry()` ne convient pas :

```typescript
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    if (++attempt >= 3) throw e;
    const delayMs = computeBackoff({
      attempt,            // 0-indexed
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction, additive by default
    });
    await sleep(delayMs);
  }
}
```

`IBackoffOptions` couvre la temporisation exponentielle avec gigue (*jitter*) —
le même calcul que celui utilisé en interne par `retry()`.

## Registre des stratégies de nouvelles tentatives {#retry-strategies-registry}

`utils/retry.ts` expose une famille plus riche de stratégies nommées :

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` est un registre de fonctions de délai nommées (exponentielle,
linéaire, fixe, Fibonacci, personnalisée). Utilisez-le lorsque vous souhaitez
brancher une stratégie par son nom depuis une configuration.

## Quand NE PAS réessayer {#when-not-to-retry}

- **Échecs de validation.** Ils échoueront à nouveau lors d'une nouvelle tentative.
- **Échecs d'authentification (401, 403).** Une nouvelle tentative n'y changera rien.
- **Opérations non idempotentes.** Un POST qui crée une ressource ne doit pas
  être relancé sans clé d'idempotence.

Le prédicat par défaut `shouldRetry: (e) => isOperationalError(e)` gère les
deux premiers cas. Le troisième relève de votre responsabilité — protégez les
appels sensibles à l'idempotence avec une clé d'idempotence honorée par votre
backend.

## Composition avec un disjoncteur {#compose-with-a-circuit-breaker}

Une boucle de nouvelles tentatives sans disjoncteur peut saturer un backend défaillant :

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Lorsque le circuit est ouvert, les nouvelles tentatives échouent immédiatement —
elles n'appellent jamais le backend, évitant ainsi toute accumulation exponentielle.

## Anti-patrons {#anti-patterns}

- **Nouvelles tentatives illimitées.** Bornez toujours avec `maxRetries`.
- **Réessayer sur chaque erreur.** Utilisez un prédicat `shouldRetry`
  (`isOperationalError` est la valeur par défaut sûre).
- **Aucune temporisation.** Un réessai immédiat provoque un effet de troupeau
  (*thundering herd*). Utilisez l'une des stratégies nommées.
- **Aucune gigue (*jitter*).** Des nouvelles tentatives synchronisées depuis
  de nombreux clients créent des pics de charge. Définissez un `jitterFactor`
  non nul (par ex. `0.3`), ou utilisez `BackoffStrategy.ExponentialWithJitter`.
