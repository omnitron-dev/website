---
sidebar_position: 3
id: "fr/titan/resilience/circuit-breaker"
slug: "/fr/docs/titan/resilience/circuit-breaker"
title: "Disjoncteur"
description: "Cessez d'appeler une dépendance défaillante. Laissez-la récupérer. Reprenez progressivement."
locale: "fr"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "9084f4a78415b111"
---

# Disjoncteur {#circuit-breaker}

`CircuitBreaker` est une classe issue de `@omnitron-dev/titan/utils`. Il n'existe
pas de décorateur `@CircuitBreaker` — instanciez la classe et utilisez
`.execute()` autour du traitement que vous souhaitez protéger.

## États {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| État         | Comportement                                                               |
| ------------ | -------------------------------------------------------------------------- |
| **Closed**   | Les appels passent. Les échecs sont comptabilisés en vue du seuil.         |
| **Open**     | Les appels échouent immédiatement. Aucun appel n'atteint le service cible. |
| **HalfOpen** | Un appel de sonde est envoyé. Succès → Closed. Échec → Open.               |

Transitions :

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: volumeThreshold met & failures >= threshold
  Open --> HalfOpen: resetTimeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Utilisation de base {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // consecutive failures needed to open
  volumeThreshold:  5,             // min calls in window (default is 10 — set <= failureThreshold if opening on 5 calls)
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open (or a HalfOpen probe is already in flight),
  // .execute throws a plain Error immediately (not a TitanError).
}
```

La structure complète `CircuitBreakerConfig` se trouve dans
`utils/resilience.ts`. Options courantes (consultez le code source pour la
liste canonique) :

- `name` — identifiant optionnel inclus dans les messages d'erreur.
- `failureThreshold` — nombre d'échecs consécutifs avant l'ouverture (par défaut `5` ; tout
  succès unique réinitialise `failureCount` à `0`).
- `resetTimeout` — durée en ms dans l'état `Open` avant de passer à `HalfOpen`
  (par défaut `30000`).
- `successThreshold` — nombre de sondes réussies dans l'état `HalfOpen` avant
  de revenir à `Closed` (par défaut `1`). En `HalfOpen`, une seule sonde s'exécute
  à la fois ; les appelants concurrents échouent immédiatement (`'... is testing recovery'`).
- `volumeThreshold` — nombre total minimal d'appels dans la fenêtre glissante (par défaut `10`),
  vérifié avant d'évaluer le nombre d'échecs — si vous ne le définissez pas, au moins
  10 appels sont requis avant que 5 échecs puissent ouvrir le circuit.
- `slidingWindowSize` — taille de la fenêtre glissante d'appels (par défaut `100`).
- `failureRateThreshold` — ouvre le circuit lorsque le *taux* d'échec (0–100)
  sur la fenêtre glissante dépasse ce seuil, plutôt qu'un nombre absolu.
- `requestTimeout` — délai d'expiration optionnel par appel (en ms) appliqué dans
  `execute()` (son minuteur d'échéance est annulé immédiatement lors de la résolution ou du rejet).

## État par instance {#per-instance-state}

Chaque instance de `CircuitBreaker` possède son propre état. Utilisez une instance
par dépendance que vous souhaitez protéger :

```typescript
@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker  = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });
  private readonly paypalBreaker  = new CircuitBreaker({ failureThreshold: 3, resetTimeout: 30_000 });

  @Public()
  async chargeStripe(req: ChargeRequest) {
    return this.stripeBreaker.execute(() => this.stripe.charge(req));
  }

  @Public()
  async chargePaypal(req: ChargeRequest) {
    return this.paypalBreaker.execute(() => this.paypal.charge(req));
  }
}
```

Un échec dans `chargeStripe` ouvre *uniquement* le circuit Stripe ;
PayPal reste disponible.

## Observabilité {#observability}

`CircuitBreaker` étend `EventEmitter`. Les événements émis sont
`stateChange`, `success`, `failure`, `rejected` et `reset` — il n'y a
pas d'événements distincts `open` / `close` / `halfOpen`. Écoutez
`stateChange` et réagissez selon le nouvel état :

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## Lecture de l'état {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Pour le filtrage impératif et les contournements manuels par l'opérateur, le disjoncteur expose également
`isOpen()`, `recordSuccess()`, `recordFailure()`, `forceOpen()`,
`forceClosed()` et `reset()`.

## Composition avec le mécanisme de réessai {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Disjoncteur à l'extérieur, réessai à l'intérieur. Lorsque le circuit est ouvert, les nouvelles tentatives
ne s'exécutent pas — le disjoncteur rejette l'appel avant que `retry()` ne soit appelé.

## Anti-modèles {#anti-patterns}

- **Seuil trop bas.** Un disjoncteur qui s'ouvre dès le premier échec
  oscille constamment. Associez `failureThreshold` à `volumeThreshold`
  (ou à des comptages par fenêtre).
- **`timeout` trop court.** La dépendance n'a pas encore récupéré ; la
  sonde échoue ; le circuit se rouvre. Une véritable récupération prend de quelques secondes
  à quelques minutes.
- **Même disjoncteur pour des dépendances sans lien.** Un échec dans un
  service ouvre le circuit pour un autre. Utilisez un disjoncteur par
  dépendance.
- **Aucune solution de repli.** Chaque disjoncteur doit prévoir un plan « que faire lorsque
  le circuit est ouvert ». Valeur en cache ? Valeur par défaut ? Erreur renvoyée à
  l'utilisateur ? Décidez-le explicitement.
