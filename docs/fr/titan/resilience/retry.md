---
sidebar_position: 2
id: "fr/titan/resilience/retry"
slug: "/fr/docs/titan/resilience/retry"
title: "Nouvelles tentatives"
description: "La fonction retry(), le décorateur @Retry et les utilitaires de temporisation."
locale: "fr"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# Nouvelles tentatives {#retry}

Trois interfaces pour les nouvelles tentatives, de la plus simple à la plus flexible.

## Le décorateur `@Retry` (le plus simple) {#the-retry-decorator-simplest}

Nouvelle tentative à délai fixe sur une méthode. Trois tentatives par défaut, espacées de 1000 ms.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Option     | Valeur par défaut | Effet                                             |
| ---------- | ----------------- | ------------------------------------------------- |
| `attempts` | `3`               | Nombre total de tentatives (premier essai inclus) |
| `delay`    | `1000`            | Délai en ms entre les tentatives                  |

`@Retry` réessaie sur **n'importe quelle** erreur levée — il n'y a pas de classificateur dans le décorateur. Si vous devez réessayer uniquement sur des erreurs spécifiques (transitoires), encapsulez le traitement vous-même avec la fonction `retry()` décrite ci-dessous.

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

La structure réelle de `RetryOptions` se trouve dans `utils/resilience.ts`. Paramètres courants (notez les noms exacts des champs) :

- `maxRetries` — nombre maximal de nouvelles tentatives (en plus du premier essai). Valeur par défaut : `3`.
- `initialDelay` / `maxDelay` — bornes (ms). Valeurs par défaut : `100` / `30_000`.
- `backoffMultiplier` — multiplicateur pour la temporisation exponentielle. Valeur par défaut : `2`.
- `jitterFactor` — variance aléatoire `0..1` appliquée au délai. Valeur par défaut : `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Valeur par défaut : `.Exponential`.
- `shouldRetry(error, attempt)` — prédicat classificateur ; réessaie tout par défaut.
- `onRetry(error, attempt, delay)` — fonction de rappel exécutée à chaque tentative.

## L'utilitaire `computeBackoff` {#the-computebackoff-helper}

Pour les boucles de nouvelle tentative personnalisées où `retry()` ne convient pas :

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

`IBackoffOptions` couvre la temporisation exponentielle avec gigue (jitter) — le même calcul que celui utilisé en interne par `retry()`.

## Registre des stratégies de nouvelle tentative {#retry-strategies-registry}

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

`RetryStrategies` est un registre de fonctions de délai nommées (exponentielle, linéaire, fixe, Fibonacci, personnalisée). Utilisez-le lorsque vous souhaitez brancher une stratégie par son nom depuis la configuration.

## Quand ne PAS réessayer {#when-not-to-retry}

- **Échecs de validation.** Ils échoueront de nouveau lors d'une nouvelle tentative.
- **Échecs d'authentification (401, 403).** Ils ne changeront pas en réessayant.
- **Opérations non idempotentes.** Une requête POST qui crée une ressource ne doit pas être relancée à moins que vous ne disposiez d'une clé d'idempotence.

Par défaut, `retry()` définit `shouldRetry = () => true`, et réessaie donc **chaque** erreur levée, sauf si vous passez un prédicat. Passez toujours `shouldRetry: isOperationalError` (depuis `@omnitron-dev/titan/utils`) pour arrêter immédiatement en cas d'échecs de validation et d'authentification, et protégez les écritures sensibles à l'idempotence avec une clé d'idempotence prise en charge par votre backend.

## Composer avec un disjoncteur {#compose-with-a-circuit-breaker}

Une nouvelle tentative sans disjoncteur peut surcharger un backend défaillant :

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Lorsque le circuit est ouvert, les nouvelles tentatives échouent rapidement — elles n'appellent jamais le backend, évitant ainsi toute accumulation exponentielle.

## Anti-modèles {#anti-patterns}

- **Nouvelles tentatives illimitées.** Limitez-les toujours avec `maxRetries`.
- **Réessayer sur chaque erreur.** Fournissez toujours un prédicat `shouldRetry` (`isOperationalError` est le choix recommandé, car le comportement par défaut intégré réessaie toutes les erreurs).
- **Aucune temporisation.** Réessayer immédiatement provoque un effet de troupeau (thundering herd). Utilisez l'une des stratégies nommées.
- **Aucune gigue (jitter).** Les nouvelles tentatives synchronisées provenant de nombreux clients créent des pics de charge. Définissez un `jitterFactor` non nul (par ex. `0.3`), ou utilisez `BackoffStrategy.ExponentialWithJitter`.
