---
sidebar_position: 3
id: "fr/titan/resilience/circuit-breaker"
slug: "/fr/docs/titan/resilience/circuit-breaker"
title: "Disjoncteur"
description: "Cessez d'appeler une dépendance défaillante. Laissez-la récupérer. Reprenez progressivement."
locale: "fr"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "5b1a070f508ceb0b"
---

# Disjoncteur {#circuit-breaker}

`CircuitBreaker` est une classe issue de `@omnitron-dev/titan/utils`. Il
n'existe pas de décorateur `@CircuitBreaker` — instanciez la classe et
utilisez `.execute()` autour du traitement que vous souhaitez protéger.

## États {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| État         | Comportement                                                              |
| ------------ | ------------------------------------------------------------------------- |
| **Closed**   | Les appels passent. Les échecs sont comptabilisés dans le seuil.          |
| **Open**     | Les appels échouent immédiatement. Aucun appel au backend n'est effectué. |
| **HalfOpen** | Un appel de sonde est envoyé. Succès → Closed. Échec → Open.              |

Transitions :

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: N consecutive failures
  Open --> HalfOpen: timeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Utilisation de base {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // 5 failures opens the circuit
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open, .execute throws immediately.
}
```

La définition complète de `CircuitBreakerConfig` se trouve dans
`utils/resilience.ts`. Paramètres courants (consultez le code source pour
la liste canonique) :

- `failureThreshold` — nombre d'échecs avant l'ouverture (`5` par défaut).
- `resetTimeout` — durée en ms à l'état `Open` avant de passer à `HalfOpen`
  (`30000` par défaut).
- `successThreshold` — nombre de sondes réussies à l'état `HalfOpen` avant
  de revenir à `Closed` (`1` par défaut).
- `volumeThreshold` — nombre minimal d'appels avant que le seuil d'échecs
  ne s'applique (`10` par défaut ; évite de déclencher le disjoncteur sur un
  seul échantillon défaillant).
- `failureRateThreshold` — ouvre le circuit lorsque le *taux* d'échec
  (0–100) sur la fenêtre glissante dépasse cette valeur, au lieu d'un
  décompte absolu.
- `requestTimeout` — délai d'expiration optionnel par appel (en ms) appliqué
  dans `execute()` (son temporisateur d'échéance est annulé immédiatement lors
  de la résolution ou du rejet).

## État par instance {#per-instance-state}

Chaque instance de `CircuitBreaker` possède son propre état. Utilisez une
instance par dépendance que vous souhaitez protéger :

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
`stateChange`, `success`, `failure`, `rejected` et `reset` — il n'existe pas
d'événements distincts `open` / `close` / `halfOpen`. Écoutez `stateChange`
et réagissez en fonction du nouvel état :

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## Lecture de l'état {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Pour un contrôle impératif sans `execute()`, le disjoncteur expose également
`isOpen()`, `recordSuccess()` et `recordFailure()`.

## Composition avec les tentatives de réessai {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Le disjoncteur à l'extérieur, les réessais à l'intérieur. Lorsque le circuit
est ouvert, les réessais ne s'exécutent pas — le disjoncteur rejette l'appel
avant même que `retry()` ne soit invoqué.

## Anti-patrons {#anti-patterns}

- **Seuil trop bas.** Un disjoncteur qui s'ouvre dès le premier échec
  oscille constamment. Associez `failureThreshold` à `volumeThreshold`
  (ou à des compteurs par fenêtre).
- **`timeout` trop court.** La dépendance n'a pas encore récupéré ; la sonde
  échoue ; le circuit se rouvre. Une véritable reprise prend de quelques
  secondes à plusieurs minutes.
- **Même disjoncteur pour des dépendances sans lien.** Une défaillance dans
  un service ouvre le circuit pour un autre. Utilisez un disjoncteur par
  dépendance.
- **Absence de solution de repli.** Chaque disjoncteur doit prévoir un plan
  pour gérer l'état ouvert. Valeur en cache ? Valeur par défaut ? Erreur
  renvoyée à l'utilisateur ? Décidez-le explicitement.
