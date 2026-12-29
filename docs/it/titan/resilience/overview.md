---
sidebar_position: 1
id: "it/titan/resilience/overview"
slug: "/it/docs/titan/resilience/overview"
title: "Resilienza"
description: "Difendersi dai guasti parziali — retry, circuit breaker, timeout, backoff."
locale: "it"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# Resilienza {#resilience}

Titan include un piccolo insieme di primitive di resilienza in
`@omnitron-dev/titan/utils`. Sono **funzioni e classi**, non
decoratori — progettate per essere composte all'interno dei metodi di servizio
al confine della chiamata.

| Primitiva       | Cosa fa                                               | Pagina                            |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Calcola il ritardo tra un tentativo e l'altro        | condivisa in [Retry](./retry.md)  |
| `retry()`       | Ritenta un'operazione fallita                         | [Retry](./retry.md)               |
| classe `CircuitBreaker` | Interrompe le chiamate a un backend dopo una serie di errori | [Circuit Breaker](./circuit-breaker.md) |
| `withTimeout()` | Abbandona una chiamata che impiega troppo tempo (`raceWithDeadline` per race con scadenza) | [Timeout](./timeout.md) |
| `FailureTracker` | Macchina a stati per sequenze di errori consecutivi per sopprimere lo spam nei log (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | sorgente: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Probe pianificata in background per stato / salute con ciclo di vita limitato | sorgente: `utils/periodic-probe.ts` |
| `ResilientHandle` | Handle in cache auto-riparante verso una risorsa esterna instabile (si ricrea automaticamente in caso di errore fatale) | sorgente: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` esporta inoltre due decoratori di metodo: `@Retry`
per semplici retry a ritardo fisso e `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
per backoff esponenziale con classificatore di errori. Per catene componibili di
retry + circuit breaker + timeout, usa le primitive da `@omnitron-dev/titan/utils`.

## Quando serve ciascuna {#when-you-need-each}

- **Retry** — per errori transitori: errori di rete, 503,
  timeout. Usa `isOperationalError(e)` per la classificazione.
- **Circuit breaker** — quando ritentare una dipendenza in errore aggrava
  il problema. Apri il circuito; lascialo raffreddare.
- **Timeout** — per qualsiasi chiamata esterna. Una chiamata senza timeout può
  rimanere appesa all'infinito, bloccando uno slot di richiesta.
- **FailureTracker** — quando un'operazione ricorrente in background può fallire
  ripetutamente e desideri transizioni di sequenza strutturate (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) per evitare lo spam nei log.

Queste primitive si compongono tra loro. Un pattern tipico di "chiamata in uscita":

```mermaid
flowchart LR
  Call[Outbound call]
  Call --> T{withTimeout}
  T --> CB{CircuitBreaker}
  CB -- closed --> R{retry}
  R --> Op[the actual operation]
  CB -- open --> Fail1[fail fast]
  T -. deadline elapsed .-> Fail2[TimeoutError]
  Op -- success --> Result[result]
  Op -- transient err --> R
  R -- exhausted --> Fail3[last error]
```

- Timeout all'esterno — nemmeno i retry devono estendere la scadenza.
- Circuit breaker subito dopo — se aperto, fallisce rapidamente (nessun retry).
- Retry — ritenta in caso di errori transitori.

Componi le primitive direttamente (come nell'esempio seguente). Nota
che `ResilientHandle` **non** è un bundle retry+breaker+timeout —
è una cache auto-riparante per una singola risorsa esterna (un client
Redis, il sidecar esbuild, un canale gRPC) che ricrea l'istanza
tramite una `factory` quando una chiamata solleva un errore fatale. Consulta
`utils/resilience.ts` per la sua API.

## L'esempio minimo {#the-minimal-example}

```typescript
import { retry, withTimeout, CircuitBreaker } from '@omnitron-dev/titan/utils';

@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker = new CircuitBreaker({
    failureThreshold: 5,
    resetTimeout:     60_000,   // ms in Open before a probe
  });

  @Public()
  async charge(req: ChargeRequest) {
    // withTimeout takes a Promise (not a thunk) and a number of ms
    // (or { timeout, errorMessage }).
    return withTimeout(
      this.stripeBreaker.execute(() =>
        retry(() => this.stripe.charge(req), { maxRetries: 3 })
      ),
      5_000,
    );
  }
}
```

## Per approfondire {#read-on}

- [Retry](./retry.md) — strategie di backoff, la funzione `retry()`,
  il decoratore `@Retry`.
- [Circuit Breaker](./circuit-breaker.md) — semantica della classe
  `CircuitBreaker`.
- [Timeout](./timeout.md) — `withTimeout()`, segnali di interruzione (abort signal).
