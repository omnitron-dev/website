---
sidebar_position: 1
id: "it/titan/resilience/overview"
slug: "/it/docs/titan/resilience/overview"
title: "Resilienza"
description: "Proteggersi dai fallimenti parziali — retry, circuit breaker, timeout e backoff."
locale: "it"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# Resilienza {#resilience}

Titan include un piccolo insieme di primitive di resilienza in
`@omnitron-dev/titan/utils`. Sono **funzioni e classi**, non
decorator — progettate per essere composte all'interno dei metodi dei tuoi servizi
al confine della chiamata.

| Primitiva       | Cosa fa                                               | Pagina                                  |
| --------------- | ----------------------------------------------------- | --------------------------------------- |
| `computeBackoff` | Calcola l'attesa tra un tentativo e l'altro          | condivisa in [Retry](./retry.md)        |
| `retry()`       | Ripete un'operazione fallita                          | [Retry](./retry.md)                     |
| Classe `CircuitBreaker` | Interrompe le chiamate verso un backend dopo una serie di errori | [Circuit Breaker](./circuit-breaker.md) |
| `withTimeout()` | Abbandona una chiamata che impiega troppo tempo       | [Timeout](./timeout.md)                 |
| `FailureTracker` | Macchina a stati per sequenze di errori consecutivi, utile per evitare il log-spam (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | sorgente: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Sonda periodica in background per stato/salute con ciclo di vita limitato | sorgente: `utils/periodic-probe.ts` |
| `ResilientHandle` | Handle in cache auto-riparante verso una risorsa esterna instabile (ricreazione automatica in caso di errore fatale) | sorgente: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` esporta inoltre due decorator per metodi: `@Retry`
per semplici retry a ritardo fisso, e `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
per il backoff esponenziale con un classificatore di errori. Per catene componibili di retry +
circuit breaker + timeout, usa le primitive di `@omnitron-dev/titan/utils`.

> **Altri export di `@omnitron-dev/titan/utils`:** Oltre alle primitive di resilienza,
> lo stesso subpath esporta `LRUCache`, `WheelTimer` / `HierarchicalWheelTimer` /
> `createCacheWheelTimer`, `dependencyBatches` / `DependencyGraphError`,
> `getAvailablePort` / `isPortAvailable` / `waitForPort`, `safeJsonParse*` /
> `tryJsonParse` / `safeJsonStringify*`, `isProcessAlive` e `fallbackLog`.

## Quando usare ciascuna primitiva {#when-you-need-each}

- **Retry** — per errori transitori: errori di rete, 503,
  timeout. Usa `isOperationalError(e)` per classificarli.
- **Circuit breaker** — quando riprovare una dipendenza in errore peggiora
  il problema. Apri il circuito e lascialo raffreddare.
- **Timeout** — per qualsiasi chiamata esterna. Una chiamata senza timeout può
  rimanere bloccata all'infinito, occupando uno slot di richiesta.
- **FailureTracker** — quando un'operazione ricorrente in background può fallire
  ripetutamente e vuoi transizioni di sequenza strutturate (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) per prevenire lo spam nei log.

Queste primitive si compongono tra loro. Un tipico pattern per una "chiamata in uscita":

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

- Timeout più esterno — nemmeno i retry devono estendere la scadenza.
- Circuit breaker subito dopo — se è aperto, fallisce subito (niente retry).
- Retry — riprova in caso di errori transitori.

Componi le primitive direttamente (come nell'esempio seguente). Nota
che `ResilientHandle` **non** è un pacchetto unico di retry+breaker+timeout —
è una cache auto-riparante per una singola risorsa esterna (un client
Redis, il sidecar esbuild, un canale gRPC) che ricrea
l'istanza tramite una `factory` quando una chiamata lancia un errore fatale. Consulta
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

## Approfondimenti {#read-on}

- [Retry](./retry.md) — strategie di backoff, la funzione `retry()`,
  il decorator `@Retry`.
- [Circuit Breaker](./circuit-breaker.md) — semantica della classe
  `CircuitBreaker`.
- [Timeout](./timeout.md) — `withTimeout()`, segnali di abort.
