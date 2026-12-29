---
sidebar_position: 3
id: "it/titan/resilience/circuit-breaker"
slug: "/it/docs/titan/resilience/circuit-breaker"
title: "Interruttore di circuito (Circuit Breaker)"
description: "Interrompi le chiamate a una dipendenza in errore. Lasciale tempo di recuperare. Riprendi gradualmente."
locale: "it"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "5b1a070f508ceb0b"
---

# Interruttore di circuito (Circuit Breaker) {#circuit-breaker}

`CircuitBreaker` è una classe di `@omnitron-dev/titan/utils`. Non esiste un decoratore `@CircuitBreaker`: istanzia la classe e usa `.execute()` attorno al lavoro che vuoi proteggere.

## Stati {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Stato        | Comportamento                                                        |
| ------------ | -------------------------------------------------------------------- |
| **Closed**   | Le chiamate passano. I fallimenti vengono conteggiati per la soglia. |
| **Open**     | Le chiamate falliscono immediatamente. Nessuna richiesta al backend. |
| **HalfOpen** | Passa una chiamata di sonda. Successo → Closed. Fallimento → Open.   |

Transizioni:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: N consecutive failures
  Open --> HalfOpen: timeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Utilizzo di base {#basic-usage}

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

La struttura completa di `CircuitBreakerConfig` si trova in `utils/resilience.ts`. Opzioni principali (consulta il sorgente per l'elenco canonico):

- `failureThreshold` — numero di fallimenti prima dell'apertura (predefinito `5`).
- `resetTimeout` — millisecondi in stato `Open` prima di passare a `HalfOpen` (predefinito `30000`).
- `successThreshold` — chiamate di sonda riuscite in stato `HalfOpen` prima di tornare a `Closed` (predefinito `1`).
- `volumeThreshold` — numero minimo di chiamate prima che la soglia di fallimento abbia effetto (predefinito `10`; evita l'attivazione su un singolo campione negativo).
- `failureRateThreshold` — apre il circuito quando la *percentuale* di fallimenti (0–100) nella finestra mobile supera questo valore, anziché usare un conteggio assoluto.
- `requestTimeout` — timeout opzionale per singola chiamata (ms) applicato all'interno di `execute()` (il relativo timer di scadenza viene cancellato immediatamente alla risoluzione o al rigetto).

## Stato per istanza {#per-instance-state}

Ogni istanza di `CircuitBreaker` mantiene il proprio stato. Usa un'istanza per ciascuna dipendenza che vuoi proteggere:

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

Un fallimento in `chargeStripe` apre *solo* il circuito di Stripe; PayPal rimane disponibile.

## Osservabilità {#observability}

`CircuitBreaker` estende `EventEmitter`. Gli eventi emessi sono `stateChange`, `success`, `failure`, `rejected` e `reset` — non esistono eventi separati `open` / `close` / `halfOpen`. Osserva `stateChange` e gestisci il flusso in base al nuovo stato:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## Lettura dello stato {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Per un controllo imperativo senza `execute()`, il breaker espone anche `isOpen()`, `recordSuccess()` e `recordFailure()`.

## Composizione con retry {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Il breaker all'esterno, il retry all'interno. Quando il circuito è aperto, i tentativi di retry non vengono eseguiti: il breaker rifiuta prima che `retry()` venga chiamato.

## Anti-pattern {#anti-patterns}

- **Soglia troppo bassa.** Un breaker che si apre al primo fallimento oscilla continuamente tra gli stati. Abbina `failureThreshold` a `volumeThreshold` (oppure usa conteggi per finestra temporale).
- **`timeout` troppo breve.** La dipendenza non si è ancora ripresa; la sonda fallisce; il circuito si riapre. Un ripristino reale richiede da secondi a minuti.
- **Stesso breaker per dipendenze non correlate.** Un fallimento in un servizio apre il circuito per un altro. Usa un breaker per dipendenza.
- **Nessun fallback.** Ogni breaker dovrebbe avere un piano per gestire lo stato aperto ("cosa facciamo quando il circuito è aperto?"). Valore in cache? Valore predefinito? Errore verso l'utente? Decidilo in modo esplicito.
