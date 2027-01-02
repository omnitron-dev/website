---
sidebar_position: 3
id: "it/titan/best-practices/observability"
slug: "/it/docs/titan/best-practices/observability"
title: "Osservabilità"
description: "Log, metriche, trace — i tre pilastri e come utilizzare ciascuno di essi."
locale: "it"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "fec1df0a1866c473"
---

# Osservabilità {#observability}

Tre pilastri, tre scopi:

| Pilastro | Risponde a                                                      | Costo per evento |
| -------- | --------------------------------------------------------------- | ---------------- |
| Log      | "Cos'è successo?" — contesto esatto per un singolo evento       | Più alto         |
| Metriche | "Quanto, quanto spesso?" — aggregati su molti eventi            | Più basso        |
| Trace    | "Come è fluito il lavoro?" — relazione tra gli eventi           | Medio            |

Ogni pilastro risponde a una domanda a cui gli altri non sanno rispondere. Servono tutti e tre.

## Log {#logs}

Per ogni evento su cui potresti dover indagare un giorno. Strutturati,
contestuali e con il livello appropriato.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Evita di:

- Eseguire il logging in cicli stretti senza campionamento.
- Registrare segreti nei log (usa un `RedactionProcessor`).
- Registrare oggetti senza limiti di dimensione — finiscono per occupare megabyte.

→ Vedi [Logging](../logging/overview.md).

## Metriche {#metrics}

Per ogni grandezza su cui vuoi creare grafici, impostare avvisi o eseguire query
aggregate.

```typescript
metrics.recordTyped('histogram', 'order_processing_ms', { tier: order.tier }, durationMs);
metrics.recordTyped('counter', 'order_created_total', { source: 'web' }, 1);
metrics.recordTyped('gauge', 'cache_size', {}, this.cache.size);
```

Tre tipi di metriche:

- **Counter** — monotonicamente crescente. Conteggio totale degli eventi.
- **Gauge** — valore puntuale nel tempo. Dimensione attuale, connessioni attive.
- **Histogram** — distribuzione di valori. Latenze, dimensioni.

La cardinalità è fondamentale: ogni combinazione univoca di valori delle label
crea una serie temporale distinta. `tier=basic|pro|enterprise` va bene
(3 serie); `userId=…` no (milioni di serie).

→ Vedi [titan-metrics](../modules/metrics).

## Trace {#traces}

Per individuare quale chiamata a quale servizio ha causato il rallentamento o il
guasto. Una trace per richiesta, span per le sotto-operazioni.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Non creare uno span per ogni chiamata di funzione. Crea span per:

- Chiamate RPC / HTTP in ingresso (collega `extractTraceparent(req.headers)` +
  `withTrace` nel tuo middleware di ingresso — Netron non estrae automaticamente
  `traceparent` nella `v0.4.49`).
- Chiamate HTTP / DB / RPC in uscita (inietta esplicitamente
  `formatTraceparent(currentTrace())`).
- Unità di lavoro lunghe che possono fallire.

→ Vedi [Tracing](../tracing.md).

## Cosa strumentare {#what-to-instrument}

Un servizio canonico espone:

| Segnale                                        | Tipo      | Motivo                             |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Throughput, tasso di errori        |
| `rpc_request_duration_seconds{method}`         | Histogram | Distribuzione della latenza        |
| `db.query.duration_ms{table}`                  | Histogram | Latenza di coda del database       |
| `outbound.duration_ms{provider}`               | Histogram | Prestazioni di terze parti         |
| `cache.hit_rate{cache}`                        | Gauge     | Efficacia della cache              |
| `app.active_connections{transport}`            | Gauge     | Utilizzo delle risorse             |
| `lifecycle.boot_ms`                            | Histogram | SLA di avvio                       |

La coppia `rpc_requests_total` / `rpc_request_duration_seconds` viene
emessa da `titan-metrics` per i metodi decorati con `@TrackMetrics`
da `@omnitron-dev/titan-metrics` (non automaticamente per i metodi RPC
non decorati; nota che le durate sono espresse in **secondi**, secondo la
convenzione di Prometheus). Gli altri sono nomi esemplificativi per segnali da
collegare per singolo servizio. Le metriche personalizzate servono per grandezze specifiche del dominio.

## Politica di alerting {#alerting-policy}

Attiva gli alert per:

- **Tasso di errori** — `rpc_requests_total{status=error}` diviso per
  `rpc_requests_total` supera la soglia.
- **Latenza** — `rpc_request_duration_seconds` p99 > SLO.
- **Esaurimento delle risorse** — pool di connessioni saturo, lunghezza della coda elevata.
- **Salute** — stato di readiness che passa a `unhealthy`.

Non attivare alert su:

- Singole righe di log (usa i log per le indagini, non per l'alerting).
- Variazioni del tasso dei counter che non sono errori (le variazioni di livello info
  non devono svegliare nessuno).
- Deviazioni trascurabili (un aumento della latenza del 5% è normale rumore di fondo).

## Correlazione {#correlation}

I tre pilastri sono correlati tramite identificatori condivisi:

- **`traceId`** — identico in ogni riga di log e in ogni span di una singola
  trace.
- **`service` / `method`** — label sulle metriche, campi nei log.
- **`userId` / `requestId`** — campi nei log e attributi degli span.

In pratica: una richiesta lenta nella tua dashboard (metrica) ha un
`traceId`; recupera la trace (span) per vedere dove è stato speso il tempo; recupera
i log tramite `traceId` per vedere cosa è successo in ciascuno span.

## Anti-pattern {#anti-patterns}

- **Un solo pilastro.** Solo log: impossibile aggregare. Solo metriche:
  impossibile indagare. Solo trace: impossibile quantificare. Usali tutti e tre.
- **Log usati come metriche.** Contare con `grep error /var/log/app.log` è
  lento, fragile e soggetto a perdita di dati. Emetti un counter; imposta l'alert sul counter.
- **Metriche usate come log.** Una metrica con una label `userId` genera una
  serie temporale ad alta cardinalità che fa esplodere il backend delle metriche.
  Usa i log per i dati per utente.
- **Tracing senza campionamento.** Ogni span finisce nel
  collector; il costo è reale. Campiona su larga scala (il relay gestisce
  questo aspetto).
