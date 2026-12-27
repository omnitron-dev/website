---
sidebar_position: 1
id: "it/titan/resilience/overview"
slug: "/it/docs/titan/resilience/overview"
title: "Resilienza"
description: "Protezione dai guasti parziali — nuovi tentativi, circuit breaker, timeout e backoff."
locale: "it"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# Resilienza {#resilience}

Titan include un piccolo insieme di primitive di resilienza in
`@omnitron-dev/titan/utils`. Sono **funzioni e classi**, non
decoratori — progettate per essere composte nei metodi dei tuoi servizi al
confine delle chiamate.

| Primitiva       | Cosa fa                                               | Pagina                            |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Calcola l'attesa tra i tentativi                      | condivisa in [Nuovi tentativi](./retry.md) |
| `retry()`       | Ripete un'operazione fallita                          | [Nuovi tentativi](./retry.md)     |
| Classe `CircuitBreaker` | Interrompe le chiamate a un backend dopo i fallimenti | [Interruttore di circuito](./circuit-breaker.md) |
| `withTimeout()` | Abbandona una chiamata che impiega troppo tempo       | [Timeout](./timeout.md)           |
| `FailureTracker` | Conteggio degli errori su finestra mobile            | sorgente: `utils/failure-tracker.ts` |
| `ResilientHandle` | Handle in cache con auto-ripristino verso una risorsa esterna instabile (ricreazione automatica in caso di errore fatale) | sorgente: `utils/resilience.ts` |

Esiste anche un decoratore `@Retry` in
`@omnitron-dev/titan/decorators` per semplici tentativi con ritardo fisso su
un metodo — ma è volutamente minimale (niente backoff esponenziale, nessun
classificatore). Per una resilienza avanzata, usa le primitive di
`utils/`.

## Quando usare ciascuna {#when-you-need-each}

- **Nuovi tentativi (Retry)** — per errori transitori: errori di rete, 503,
  timeout. Usa `isOperationalError(e)` per classificarli.
- **Circuit breaker** — quando ripetere le chiamate a una dipendenza in
  errore peggiora il problema. Apri il circuito e lasciala raffreddare.
- **Timeout** — per qualsiasi chiamata esterna. Una chiamata senza timeout
  può restare appesa all'infinito, occupando uno slot di richiesta.
- **FailureTracker** — quando ti serve un conteggio degli errori su finestra
  mobile per logica personalizzata (es. throttling dinamico basato sul tasso
  di errore recente).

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

- Timeout più esterno — nemmeno i nuovi tentativi dovrebbero estendere la scadenza.
- Circuit breaker subito dopo — se è aperto, fallisce subito (nessun nuovo tentativo).
- Retry — ripete l'operazione in caso di errori transitori.

Componi direttamente le primitive (come nell'esempio seguente). Nota che
`ResilientHandle` **non** è un pacchetto che unisce retry+breaker+timeout —
è una cache con auto-ripristino per una singola risorsa esterna (un client
Redis, il sidecar esbuild, un canale gRPC) che ricrea l'istanza tramite una
`factory` quando una chiamata solleva un errore fatale. Consulta
`utils/resilience.ts` per la relativa API.

## L'esempio minimale {#the-minimal-example}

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

- [Nuovi tentativi](./retry.md) — strategie di backoff, la funzione `retry()`,
  il decoratore `@Retry`.
- [Interruttore di circuito](./circuit-breaker.md) — semantica della classe
  `CircuitBreaker`.
- [Timeout](./timeout.md) — `withTimeout()`, segnali di interruzione.
