---
sidebar_position: 3
id: "it/titan/best-practices/observability"
slug: "/it/docs/titan/best-practices/observability"
title: "Osservabilità"
description: "Log, metriche, trace — i tre pilastri e come utilizzare ciascuno."
locale: "it"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "3aaf409da85e542b"
---

# Osservabilità {#observability}

Tre pilastri, tre scopi:

| Pilastro | Risponde a                                                  | Costo per evento |
| -------- | ----------------------------------------------------------- | ---------------- |
| Log      | "Cos'è successo?" — contesto esatto di un singolo evento    | Massimo          |
| Metriche | "Quanto, con che frequenza?" — aggregazioni su molti eventi | Minimo           |
| Trace    | "Com'è fluito il lavoro?" — relazione tra gli eventi        | Medio            |

Ogni pilastro risponde a una domanda a cui gli altri non possono rispondere. Servono tutti e tre.

## Log {#logs}

Per ogni evento su cui un giorno potresti dover indagare. Strutturati,
contestuali, con il livello appropriato.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Cosa non fare:

- Registrare log in cicli stretti senza campionamento.
- Registrare segreti nei log (usa un `RedactionProcessor`).
- Registrare oggetti senza limiti di dimensione — finiscono per essere lunghi megabyte.

→ Vedi [Log](../logging/overview.md).

## Metriche {#metrics}

Per ogni quantità che vuoi visualizzare su un grafico, su cui impostare
alert o che vuoi interrogare in forma aggregata.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Tre tipi di metriche:

- **Counter** — monotonicamente crescente. Conteggio totale degli eventi.
- **Gauge** — valore puntuale nel tempo. Dimensione attuale, connessioni attive.
- **Histogram** — distribuzione di valori. Latenze, dimensioni.

La cardinalità conta: ogni combinazione univoca di valori delle label
crea una serie temporale separata. `tier=basic|pro|enterprise` va bene
(3 serie); `userId=…` no (milioni di serie).

→ Vedi [titan-metrics](../modules/metrics).

## Trace {#traces}

Per individuare quale chiamata verso quale servizio ha causato il
rallentamento o il fallimento. Una trace per richiesta, span per le sotto-operazioni.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Non creare uno span per ogni chiamata a funzione. Crea uno span per:

- Chiamate RPC in ingresso (Netron lo fa automaticamente).
- Chiamate HTTP / DB in uscita (è tua responsabilità).
- Unità di lavoro lunghe che possono fallire.

→ Vedi [Tracing](../tracing.md).

## Cosa instrumentare {#what-to-instrument}

Un servizio canonico espone:

| Segnale                                        | Tipo      | Perché                       |
| ---------------------------------------------- | --------- | ---------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Throughput, tasso di errore  |
| `rpc_request_duration_seconds{method}`         | Histogram | Distribuzione della latenza  |
| `db.query.duration_ms{table}`                  | Histogram | Latenza di coda del database |
| `outbound.duration_ms{provider}`               | Histogram | Prestazioni di terze parti   |
| `cache.hit_rate{cache}`                        | Gauge     | Efficacia della cache        |
| `app.active_connections{transport}`            | Gauge     | Utilizzo delle risorse       |
| `lifecycle.boot_ms`                            | Histogram | SLA di avvio                 |

La coppia `rpc_requests_total` / `rpc_request_duration_seconds` viene
emessa automaticamente da `titan-metrics` (nota: le durate sono in **secondi**,
secondo la convenzione di Prometheus). Gli altri sono nomi esemplificativi di
segnali da collegare per ciascun servizio. Le metriche personalizzate servono per
quantità specifiche del dominio.

## Policy di alerting {#alerting-policy}

Imposta alert su:

- **Tasso di errore** — `rpc_requests_total{status=error}` diviso per
  `rpc_requests_total` supera la soglia.
- **Latenza** — `rpc_request_duration_seconds` p99 > SLO.
- **Esaurimento delle risorse** — pool di connessioni saturo, lunghezza della coda elevata.
- **Salute** — readiness che passa a `unhealthy`.

Non impostare alert su:

- Singole righe di log (usa i log per indagare, non per generare alert).
- Variazioni del rate di un counter che non rappresentano errori (variazioni
  di livello informativo non devono svegliare nessuno).
- Deviazioni trascurabili (un aumento del 5% della latenza è normale rumore di fondo).

## Correlazione {#correlation}

I tre pilastri sono correlati tramite identificatori condivisi:

- **`traceId`** — identico in ogni riga di log e in ogni span di una stessa
  trace.
- **`service` / `method`** — label sulle metriche, campi sui log.
- **`userId` / `requestId`** — campi sui log e attributi sugli span.

In pratica: una richiesta lenta nella tua dashboard (metrica) ha un
`traceId`; recupera la trace (gli span) per vedere dove è stato speso il tempo; recupera
i log tramite `traceId` per vedere cosa è successo in ogni span.

## Anti-pattern {#anti-patterns}

- **Un solo pilastro.** Solo log: impossibile aggregare. Solo metriche:
  impossibile indagare. Solo trace: impossibile quantificare. Usali tutti e tre.
- **Log usati come metriche.** Contare con `grep error /var/log/app.log` è
  lento, fragile e soggetto a perdite. Emetti un counter e imposta l'alert sul counter.
- **Metriche usate come log.** Una metrica con una label `userId` è una
  serie temporale ad alta cardinalità che fa esplodere il backend delle metriche.
  Usa i log per i dati per singolo utente.
- **Tracing senza campionamento.** Ogni span finisce nel
  collector; il costo è reale. Campiona su larga scala (il relay se ne
  occupa).
