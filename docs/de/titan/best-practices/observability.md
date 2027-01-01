---
sidebar_position: 3
id: "de/titan/best-practices/observability"
slug: "/de/docs/titan/best-practices/observability"
title: "Beobachtbarkeit"
description: "Logs, Metriken, Traces — die drei Säulen und wie Sie sie einsetzen."
locale: "de"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "95dce026dfa349d4"
---

# Beobachtbarkeit {#observability}

Drei Säulen, drei Zwecke:

| Säule    | Beantwortet                                                     | Kosten pro Ereignis |
| -------- | --------------------------------------------------------------- | ------------------- |
| Logs     | „Was ist passiert?“ — exakter Kontext für ein Ereignis          | Am höchsten         |
| Metriken | „Wie viel, wie oft?“ — Aggregate über viele Ereignisse          | Am niedrigsten      |
| Traces   | „Wie ist der Ablauf gewesen?“ — Beziehung zwischen Ereignissen  | Mittel              |

Jede Säule beantwortet eine Frage, die die anderen nicht beantworten können. Sie benötigen alle drei.

## Logs {#logs}

Für jedes Ereignis, das Sie eines Tages möglicherweise untersuchen müssen. Strukturiert,
kontextbezogen und mit angemessenem Log-Level.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Vermeiden Sie:

- Das Loggen in engen Schleifen ohne Sampling.
- Das Loggen von Secrets (verwenden Sie einen `RedactionProcessor`).
- Das Loggen von Objekten ohne begrenzte Größe — sie werden sonst mehrere Megabyte groß.

→ Siehe [Logging](../logging/overview.md).

## Metriken {#metrics}

Für jede Größe, die Sie in Diagrammen darstellen, für Alarme nutzen oder aggregiert
abfragen möchten.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Drei Metriktypen:

- **Counter** — monoton steigend. Gesamtanzahl der Ereignisse.
- **Gauge** — Zeitpunktbezogener Wert. Aktuelle Größe, aktuelle Verbindungen.
- **Histogram** — Verteilung von Werten. Latenzen, Größen.

Die Kardinalität ist entscheidend: Jede eindeutige Kombination von Label-Werten
erzeugt eine eigene Zeitreihe. `tier=basic|pro|enterprise` ist in Ordnung
(3 Zeitreihen); `userId=…` hingegen nicht (Millionen von Zeitreihen).

→ Siehe [titan-metrics](../modules/metrics).

## Traces {#traces}

Um herauszufinden, welcher Aufruf an welchen Service die Verlangsamung oder den
Fehler verursacht hat. Ein Trace pro Request, Spans für Teiloperationen.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Versehen Sie nicht jeden Funktionsaufruf mit einem Span. Erstellen Sie Spans für:

- Eingehende RPC-/HTTP-Aufrufe (binden Sie `extractTraceparent(req.headers)` +
  `withTrace` in Ihre Ingress-Middleware ein — Netron extrahiert
  `traceparent` in `v0.4.46` nicht automatisch).
- Ausgehende HTTP-/DB-/RPC-Aufrufe (injizieren Sie `formatTraceparent(currentTrace())`
  explizit).
- Lange Arbeitseinheiten, die fehlschlagen können.

→ Siehe [Tracing](../tracing.md).

## Was instrumentiert werden sollte {#what-to-instrument}

Ein kanonischer Service stellt folgende Signale bereit:

| Signal                                         | Typ       | Warum                              |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Durchsatz, Fehlerrate              |
| `rpc_request_duration_seconds{method}`         | Histogram | Latenzverteilung                   |
| `db.query.duration_ms{table}`                  | Histogram | Tail-Latenz der Datenbank          |
| `outbound.duration_ms{provider}`               | Histogram | Performance von Drittanbietern     |
| `cache.hit_rate{cache}`                        | Gauge     | Cache-Effektivität                 |
| `app.active_connections{transport}`            | Gauge     | Ressourcenauslastung               |
| `lifecycle.boot_ms`                            | Histogram | Boot-SLA                           |

Das Paar `rpc_requests_total` / `rpc_request_duration_seconds` wird
automatisch von `titan-metrics` emittiert (Hinweis: Dauern werden gemäß
Prometheus-Konvention in **Sekunden** angegeben). Die übrigen sind Beispielnamen für
Signale, die Sie pro Service verdrahten. Benutzerdefinierte Metriken dienen für
domänenspezifische Größen.

## Alerting-Richtlinie {#alerting-policy}

Alarme auslösen bei:

- **Fehlerrate** — `rpc_requests_total{status=error}` geteilt durch
  `rpc_requests_total` überschreitet den Schwellenwert.
- **Latenz** — `rpc_request_duration_seconds` p99 > SLO.
- **Ressourcenerschöpfung** — Connection-Pool voll, hohe Queue-Tiefe.
- **Health** — Readiness wechselt auf `unhealthy`.

Keine Alarme auslösen bei:

- Einzelnen Log-Zeilen (verwenden Sie Logs zur Untersuchung, nicht für Alarme).
- Änderungen der Counter-Rate, die keine Fehler sind (Änderungen auf Info-Level
  benachrichtigen niemanden im Bereitschaftsdienst).
- Kosmetischen Abweichungen (ein Latenzanstieg von 5 % ist normales Rauschen).

## Korrelation {#correlation}

Die drei Säulen werden über gemeinsame Bezeichner korreliert:

- **`traceId`** — identisch über jede Log-Zeile und jeden Span innerhalb eines
  Traces.
- **`service` / `method`** — Labels auf Metriken, Felder in Logs.
- **`userId` / `requestId`** — Felder in Logs und Span-Attribute.

In der Praxis: Ein langsamer Request in Ihrem Dashboard (Metrik) besitzt eine
`traceId`; rufen Sie den Trace (Spans) ab, um zu sehen, wo die Zeit verbraucht wurde; rufen Sie
die Logs anhand der `traceId` ab, um zu sehen, was in jedem Span passiert ist.

## Anti-Patterns {#anti-patterns}

- **Nur eine Säule.** Nur Logs: keine Aggregation möglich. Nur Metriken:
  keine Ursachenforschung möglich. Nur Traces: keine Quantifizierung möglich. Verwenden Sie alle drei.
- **Logs als Metriken.** Das Zählen per `grep error /var/log/app.log` ist
  langsam, fehleranfällig und verlustbehaftet. Emittieren Sie einen Counter; lösen Sie Alarme auf Basis des Counters aus.
- **Metriken als Logs.** Eine Metrik mit einem `userId`-Label ist eine
  Zeitreihe mit hoher Kardinalität, die das Metrik-Backend sprengt.
  Verwenden Sie Logs für benutzerbezogene Daten.
- **Tracing ohne Sampling.** Jeder Span landet im
  Collector; die Kosten sind real. Nutzen Sie Sampling bei hoher Skalierung (das Relay übernimmt
  dies).
