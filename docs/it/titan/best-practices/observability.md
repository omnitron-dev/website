---
sidebar_position: 3
id: "it/titan/best-practices/observability"
slug: "/it/docs/titan/best-practices/observability"
title: "Osservabilità"
description: "Log, metriche, tracce: i tre pilastri e come utilizzare ciascuno."
locale: "it"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "140733a4a7b4eb24"
---

# Osservabilità {#observability}

Tre pilastri, tre scopi:

| Pilastro | Risponde a                                                 | Costo per evento |
| -------- | ---------------------------------------------------------- | ---------------- |
| Log      | "Cosa è successo?" — contesto esatto per un singolo evento | Più alto         |
| Metriche | "Quanto, quanto spesso?" — aggregazioni su molti eventi    | Più basso        |
| Tracce   | "Come è fluito il lavoro?" — relazione tra gli eventi      | Medio            |

Ogni pilastro risponde a una domanda a cui gli altri non possono rispondere. Servono tutti e tre.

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

Cosa non fare:

- Registrare log in cicli stretti senza campionamento.
- Registrare segreti (usa un `RedactionProcessor`).
- Registrare oggetti senza limiti di dimensione — finiscono per essere lunghi megabyte.

→ Vedi [Logging](../logging/overview.md).

## Metriche {#metrics}

Per ogni quantità di cui vuoi creare grafici, configurare avvisi o eseguire
query aggregate.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Tre tipi di metriche:

- **Counter** — monotonicamente crescente. Conteggio totale degli eventi.
- **Gauge** — valore istantaneo nel tempo. Dimensione attuale, connessioni attive.
- **Histogram** — distribuzione dei valori. Latenze, dimensioni.

La cardinalità conta: ogni combinazione univoca dei valori delle etichette
crea una serie temporale separata. `tier=basic|pro|enterprise` va bene
(3 serie); `userId=…` no (milioni di serie).

→ Vedi [titan-metrics](../modules/metrics).

## Tracce {#traces}

Per individuare quale chiamata verso quale servizio ha causato il rallentamento o il
fallimento. Una traccia per richiesta, span per le sotto-operazioni.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Non creare uno span per ogni chiamata a funzione. Crea span per:

- Chiamate RPC / HTTP in ingresso (collega `extractTraceparent(req.headers)` +
  `withTrace` nel tuo middleware di ingresso — Netron non estrae automaticamente
  `traceparent` nella versione `v0.4.47`).
- Chiamate HTTP / DB / RPC in uscita (inietta esplicitamente `formatTraceparent(currentTrace())`).
- Unità di lavoro lunghe che possono fallire.

→ Vedi [Tracing](../tracing.md).

## Cosa instrumentare {#what-to-instrument}

Un servizio canonico espone:

| Segnale                                | Tipo      | Motivo                       |
| -------------------------------------- | --------- | ---------------------------- |
| `rpc_requests_total{method,status}`    | Counter   | Throughput, tasso di errore  |
| `rpc_request_duration_seconds{method}` | Histogram | Distribuzione della latenza  |
| `db.query.duration_ms{table}`          | Histogram | Latenza di coda del database |
| `outbound.duration_ms{provider}`       | Histogram | Prestazioni di terze parti   |
| `cache.hit_rate{cache}`                | Gauge     | Efficacia della cache        |
| `app.active_connections{transport}`    | Gauge     | Utilizzo delle risorse       |
| `lifecycle.boot_ms`                    | Histogram | SLA di avvio                 |

La coppia `rpc_requests_total` / `rpc_request_duration_seconds` viene
emessa automaticamente da `titan-metrics` (nota: le durate sono in **secondi**,
seguendo la convenzione di Prometheus). Gli altri sono nomi esemplificativi per
i segnali che configuri per ciascun servizio. Le metriche personalizzate servono per
quantità specifiche del dominio.

## Politica di alerting {#alerting-policy}

Configura avvisi su:

- **Tasso di errore** — `rpc_requests_total{status=error}` diviso per
  `rpc_requests_total` supera la soglia.
- **Latenza** — `rpc_request_duration_seconds` p99 > SLO.
- **Esaurimento delle risorse** — pool di connessioni pieno, profondità della coda elevata.
- **Salute** — readiness che passa a `unhealthy`.

Non configurare avvisi su:

- Singole righe di log (usa i log per le indagini, non per l'alerting).
- Variazioni del tasso dei counter che non rappresentano errori (cambiamenti di livello info non
  devono attivare reperibilità).
- Deviazioni trascurabili (un aumento del 5% della latenza è normale rumore di fondo).

## Correlazione {#correlation}

I tre pilastri si correlano tramite identificatori condivisi:

- **`traceId`** — identico in ogni riga di log e in ogni span di una
  traccia.
- **`service` / `method`** — etichette sulle metriche, campi nei log.
- **`userId` / `requestId`** — campi nei log e attributi degli span.

In pratica: una richiesta lenta nella tua dashboard (metrica) ha un
`traceId`; recupera la traccia (span) per vedere dove è stato speso il tempo; recupera
i log tramite `traceId` per vedere cosa è successo in ciascuno span.

## Anti-pattern {#anti-patterns}

- **Un solo pilastro.** Solo log: impossibile aggregare. Solo metriche:
  impossibile indagare. Solo tracce: impossibile quantificare. Usali tutti e tre.
- **Log come metriche.** Contare con `grep error /var/log/app.log` è
  lento, fragile e soggetto a perdite. Emetti un counter; configura l'avviso sul counter.
- **Metriche come log.** Una metrica con un'etichetta `userId` è una
  serie temporale ad alta cardinalità che fa esplodere il backend delle metriche.
  Usa i log per i dati per singolo utente.
- **Tracing senza campionamento.** Ogni span finisce nel
  collector; il costo è reale. Campiona su scala (il relay si occupa
  di questo).
