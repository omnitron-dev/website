---
sidebar_position: 3
id: "it/titan/resilience/circuit-breaker"
slug: "/it/docs/titan/resilience/circuit-breaker"
title: "Interruttore di circuito"
description: "Smetti di chiamare una dipendenza in errore. Lasciala raffreddare. Riprendi gradualmente."
locale: "it"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "9084f4a78415b111"
---

# Interruttore di circuito {#circuit-breaker}

`CircuitBreaker` è una classe di `@omnitron-dev/titan/utils`. Non
esiste un decoratore `@CircuitBreaker`: istanzia la classe e usa
`.execute()` attorno all'operazione che vuoi proteggere.

## Stati {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Stato        | Comportamento                                                                 |
| ------------ | ----------------------------------------------------------------------------- |
| **Closed**   | Le chiamate passano. I fallimenti contano per il raggiungimento della soglia. |
| **Open**     | Le chiamate falliscono immediatamente. Nessuna richiesta al backend.          |
| **HalfOpen** | Passa una chiamata di sonda. Successo → Closed. Fallimento → Open.            |

Transizioni:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: volumeThreshold met & failures >= threshold
  Open --> HalfOpen: resetTimeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Utilizzo di base {#basic-usage}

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

La struttura completa di `CircuitBreakerConfig` si trova in
`utils/resilience.ts`. Parametri principali (consulta il sorgente per
l'elenco canonico):

- `name` — identificatore opzionale incluso nei messaggi di errore.
- `failureThreshold` — fallimenti consecutivi prima dell'apertura (predefinito `5`;
  qualsiasi singolo successo reimposta `failureCount` a `0`).
- `resetTimeout` — ms in `Open` prima di passare a `HalfOpen`
  (predefinito `30000`).
- `successThreshold` — sonde riuscite in `HalfOpen` prima di
  tornare a `Closed` (predefinito `1`). In `HalfOpen`, viene eseguita una sola
  sonda alla volta; i chiamanti concorrenti falliscono rapidamente (`'... is testing recovery'`).
- `volumeThreshold` — numero minimo di chiamate totali nella finestra scorrevole (predefinito `10`),
  verificato prima di valutare i conteggi dei fallimenti — se non impostato, richiede almeno
  10 chiamate prima che 5 fallimenti possano aprire il circuito.
- `slidingWindowSize` — dimensione della finestra mobile delle chiamate (predefinito `100`).
- `failureRateThreshold` — apre il circuito quando il *tasso* di fallimento (0–100)
  nella finestra scorrevole supera questa soglia, invece di usare un conteggio assoluto.
- `requestTimeout` — timeout opzionale per singola chiamata (ms) applicato all'interno di
  `execute()` (il relativo timer di scadenza viene cancellato immediatamente alla risoluzione o al rigetto).

## Stato per singola istanza {#per-instance-state}

Ogni istanza di `CircuitBreaker` ha il proprio stato. Usa un'istanza
per ciascuna dipendenza che vuoi proteggere:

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

Un fallimento in `chargeStripe` apre *solo* il circuito di Stripe;
PayPal rimane disponibile.

## Osservabilità {#observability}

`CircuitBreaker` estende `EventEmitter`. Gli eventi emessi sono
`stateChange`, `success`, `failure`, `rejected` e `reset` — non ci
sono eventi separati `open` / `close` / `halfOpen`. Osserva
`stateChange` e gestisci i rami in base al nuovo stato:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## Lettura dello stato {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Per il gating imperativo e le forzature manuali da parte dell'operatore, il breaker espone anche
`isOpen()`, `recordSuccess()`, `recordFailure()`, `forceOpen()`,
`forceClosed()` e `reset()`.

## Composizione con retry {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Breaker all'esterno, retry all'interno. Quando il circuito è aperto, i retry
non vengono eseguiti — il breaker rigetta la chiamata prima che `retry()` venga invocato.

## Anti-pattern {#anti-patterns}

- **Soglia troppo bassa.** Un breaker che si apre al primo fallimento
  oscilla continuamente. Abbina `failureThreshold` a `volumeThreshold`
  (o ai conteggi per finestra).
- **`timeout` troppo breve.** La dipendenza non ha ancora recuperato; la
  sonda fallisce; il circuito si riapre. Un recupero reale richiede da secondi
  a minuti.
- **Stesso breaker per dipendenze non correlate.** Un fallimento in un
  servizio apre il circuito per un altro. Usa un breaker per
  dipendenza.
- **Nessun fallback.** Ogni breaker dovrebbe avere un piano per sapere
  "cosa facciamo quando il circuito è aperto". Valore in cache? Valore predefinito? Errore
  all'utente? Decidilo esplicitamente.
