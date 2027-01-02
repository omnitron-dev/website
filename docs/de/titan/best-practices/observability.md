---
sidebar_position: 3
id: "de/titan/best-practices/observability"
slug: "/de/docs/titan/best-practices/observability"
title: "Beobachtbarkeit"
description: "Logs, Metriken, Traces – die drei Säulen und wie Sie jede davon einsetzen."
locale: "de"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "4383fb4b669e4644"
---

# Beobachtbarkeit {#observability}

Drei Säulen, drei Zwecke:

| Säule    | Beantwortet                                                     | Kosten pro Ereignis |
| -------- | --------------------------------------------------------------- | ------------------- |
| Logs     | „Was ist passiert?“ – exakter Kontext für ein Ereignis          | Am höchsten         |
| Metriken | „Wie viel, wie oft?“ – Aggregate über viele Ereignisse          | Am niedrigsten      |
| Traces   | „Wie lief die Verarbeitung ab?“ – Zusammenhang zwischen Ereignissen | Mittel          |

Jede Säule beantwortet eine Frage, welche die anderen nicht beantworten können. Sie benötigen alle drei.

## Logs {#logs}

Für jedes Ereignis, das Sie eines Tages untersuchen müssen könnten. Strukturiert, kontextbezogen und mit passendem Log-Level.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

Vermeiden Sie:

- Logging in engen Schleifen ohne Sampling.
- Logging von Secrets (verwenden Sie einen `RedactionProcessor`).
- Logging von Objekten ohne Größenbegrenzung – sie werden schnell mehrere Megabyte groß.

→ Siehe [Logging](../logging/overview.md).

## Metriken {#metrics}

Für jede Messgröße, die Sie in Diagrammen darstellen, per Alert überwachen oder aggregiert abfragen möchten.

```typescript
metrics.recordTyped('histogram', 'order_processing_ms', { tier: order.tier }, durationMs);
metrics.recordTyped('counter', 'order_created_total', { source: 'web' }, 1);
metrics.recordTyped('gauge', 'cache_size', {}, this.cache.size);
```

Drei Metriktypen:

- **Counter** – monoton steigend. Gesamtanzahl von Ereignissen.
- **Gauge** – Momentanwert zu einem Zeitpunkt. Aktuelle Größe, aktuelle Verbindungen.
- **Histogram** – Verteilung von Werten. Latenzen, Größen.

Kardinalität ist entscheidend: Jede eindeutige Kombination von Label-Werten erzeugt eine eigene Zeitreihe. `tier=basic|pro|enterprise` ist unproblematisch (3 Zeitreihen); `userId=…` hingegen nicht (Millionen von Zeitreihen).

→ Siehe [titan-metrics](../modules/metrics).

## Traces {#traces}

Um herauszufinden, welcher Aufruf an welchen Service die Verlangsamung oder den Fehler verursacht hat. Ein Trace pro Request, Spans für Teiloperationen.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Erstellen Sie nicht für jeden Funktionsaufruf einen Span. Instrumentieren Sie mit Spans:

- Eingehende RPC-/HTTP-Aufrufe (binden Sie `extractTraceparent(req.headers)` + `withTrace` in Ihrer Ingress-Middleware ein – Netron extrahiert `traceparent` in `v0.4.48` nicht automatisch).
- Ausgehende HTTP-/DB-/RPC-Aufrufe (injizieren Sie `formatTraceparent(currentTrace())` explizit).
- Langlaufende Arbeitseinheiten, die fehlschlagen können.

→ Siehe [Tracing](../tracing.md).

## Was instrumentiert werden sollte {#what-to-instrument}

Ein kanonischer Service stellt Folgendes bereit:

| Signal                                         | Typ       | Zweck                              |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Durchsatz, Fehlerrate              |
| `rpc_request_duration_seconds{method}`         | Histogram | Latenzverteilung                   |
| `db.query.duration_ms{table}`                  | Histogram | Tail-Latenz der Datenbank          |
| `outbound.duration_ms{provider}`               | Histogram | Performance von Drittanbietern     |
| `cache.hit_rate{cache}`                        | Gauge     | Cache-Effektivität                 |
| `app.active_connections{transport}`            | Gauge     | Ressourcenauslastung               |
| `lifecycle.boot_ms`                            | Histogram | Boot-SLA                           |

Das Paar `rpc_requests_total` / `rpc_request_duration_seconds` wird von `titan-metrics` für Methoden ausgegeben, die mit `@TrackMetrics` aus `@omnitron-dev/titan-metrics` dekoriert sind (nicht automatisch für undekorierte RPC-Methoden; beachten Sie, dass Dauern entsprechend der Prometheus-Konvention in **Sekunden** angegeben werden). Die übrigen Einträge sind beispielhafte Signalnamen, die Sie je Service anbinden. Benutzerdefinierte Metriken dienen für domänenspezifische Messgrößen.

## Alerting-Richtlinie {#alerting-policy}

Alarme auslösen bei:

- **Fehlerrate** – `rpc_requests_total{status=error}` geteilt durch `rpc_requests_total` überschreitet den Schwellenwert.
- **Latenz** – `rpc_request_duration_seconds` p99 > SLO.
- **Ressourcenerschöpfung** – Connection-Pool voll, Queue-Tiefe hoch.
- **Health** – Readiness wechselt auf `unhealthy`.

Keine Alarme auslösen bei:

- Einzelnen Log-Zeilen (nutzen Sie Logs zur Ursachenforschung, nicht für das Alerting).
- Änderungen von Counter-Raten, die keine Fehler sind (Änderungen auf Info-Level wecken niemanden).
- Kosmetischen Abweichungen (ein Latenzanstieg von 5 % ist normales Rauschen).

## Korrelation {#correlation}

Die drei Säulen sind über gemeinsame Identifikatoren miteinander korreliert:

- **`traceId`** – identisch über jede Log-Zeile und jeden Span innerhalb eines Traces hinweg.
- **`service` / `method`** – Labels bei Metriken, Felder in Logs.
- **`userId` / `requestId`** – Felder in Logs und Span-Attribute.

In der Praxis: Ein langsamer Request in Ihrem Dashboard (Metrik) besitzt eine `traceId`; rufen Sie den Trace (Spans) ab, um zu sehen, wo Zeit verbraucht wurde; rufen Sie die Logs anhand der `traceId` ab, um zu sehen, was in jedem Span passiert ist.

## Anti-Patterns {#anti-patterns}

- **Nur eine Säule.** Logs allein: keine Aggregation möglich. Metriken allein: keine Ursachenforschung möglich. Traces allein: keine Quantifizierung möglich. Nutzen Sie alle drei.
- **Logs als Metriken.** Das Zählen per `grep error /var/log/app.log` ist langsam, fehleranfällig und verlustbehaftet. Geben Sie einen Counter aus und richten Sie Alarme auf dem Counter ein.
- **Metriken als Logs.** Eine Metrik mit einem `userId`-Label erzeugt eine Zeitreihe mit hoher Kardinalität, die das Metrik-Backend überlastet. Nutzen Sie Logs für benutzerspezifische Daten.
- **Tracing ohne Sampling.** Jeder Span landet im Collector; die Kosten sind real. Nutzen Sie bei größerem Umfang Sampling (das Relay übernimmt dies).
