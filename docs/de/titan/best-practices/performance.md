---
sidebar_position: 4
id: "de/titan/best-practices/performance"
slug: "/de/docs/titan/best-practices/performance"
title: "Leistung"
description: "Wo Titan-Anwendungen Latenz und Durchsatz gewinnen oder verlieren."
locale: "de"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "aa17cdc578ce6dee"
---

# Leistung {#performance}

Der Framework-Overhead von Titan ist gering. Die meisten Performance-Probleme entstehen in Ihrem eigenen Code oder in Ihren Abhängigkeiten. Diese Seite beschreibt, was das Framework beiträgt – und was in Ihrer Verantwortung liegt.

## Wo das Framework Zeit verbraucht {#where-the-framework-spends-time}

Pro Netron-Aufruf fügt das Framework Folgendes hinzu:

| Schritt                                  | Typische Kosten |
| ---------------------------------------- | --------------- |
| Transport-Empfang + Dekodierung          | 5–15 µs         |
| Service-Descriptor-Lookup                | <1 µs           |
| Validierung (typisches Schema)           | 1–5 µs          |
| Methoden-Dispatch                        | <1 µs           |
| Ergebnis-Enkodierung + Transport-Versand | 5–15 µs         |

Gesamter Framework-Overhead pro Aufruf: etwa 15–40 µs.

Bei einer Methode, die eine einzelne Datenbankabfrage ausführt, ist die Datenbank der Engpass – der Framework-Overhead fällt nicht ins Gewicht. Bei einer Methode, die nichts tut (ein Health-Check), dominiert der Framework-Overhead. Optimieren Sie nicht die falsche Schicht.

## Was in Ihrer Verantwortung liegt {#whats-on-you}

### Datenbankabfragen {#database-queries}

Das mit Abstand häufigste Performance-Problem. Typische Muster:

- **N+1.** Laden einer Liste und anschließendes Ausführen einer Abfrage pro Element. Verwenden Sie Joins oder Batch-Loads.
- **Fehlende Indizes.** Langsame Abfragen auf großen Tabellen. Erstellen Sie Profile und fügen Sie Indizes für Hot Paths hinzu.
- **Over-Fetching.** SELECT * auf einer breiten Tabelle, wenn Sie nur drei Spalten benötigen. Projizieren Sie explizit.

Das Framework nimmt Ihnen dies nicht ab. `titan-database` stellt Kysely bereit; schreiben Sie effiziente Abfragen.

### Validierungs-Overhead {#validation-overhead}

Vorkompilierte Validatoren sind schnell (1–5 µs), aber nicht kostenlos. Für sehr häufig durchlaufene Hot Paths gilt:

- Halten Sie Schemas klein.
- Vermeiden Sie aufwendige Refinements (`z.string().refine(asyncCheck)`).
- Überspringen Sie bei vertrauenswürdigen internen Aufrufen `@Validate` (TypeScript erzwingt den Typ bereits).

### Logging {#logging}

Jede Log-Zeile kostet:

- ~1 µs für die Formatierung (mit pino).
- ~5–10 µs für das Schreiben in einen Transport.
- Mehr, wenn ein Processor ausgeführt wird.

In einer engen Schleife sind 1000 Log-Zeilen pro Sekunde unproblematisch; 1 Million hingegen nicht. Verschieben Sie Schleifen-Logging auf `trace` (in der Produktion deaktiviert) oder nutzen Sie Sampling.

### Cache {#cache}

Der größte Einzelgewinn für leselastige Services. `titan-cache` mit der LRU-Stufe:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` erwartet `ttl` in **Sekunden** (nicht Millisekunden) und einen `keyGenerator` für den Cache-Schlüssel. Eine Cache-Trefferquote von 95 % reduziert Ihre Datenbanklast um das 20-Fache. Der Aufwand lohnt sich.

## Messen {#measuring}

Sie können nichts optimieren, was Sie nicht messen.

### Latenz pro Methode {#per-method-latency}

Wenn eine Service-Methode mit `@TrackMetrics` aus `@omnitron-dev/titan-metrics` annotiert ist, gibt `titan-metrics` ein `rpc_request_duration_seconds`-Histogramm (mit dem Label `method`) zusammen mit `rpc_requests_total` aus. Achten Sie auf p99 / p99.9 – Durchschnittswerte verbergen das Tail-Verhalten.

### Profiling pro Aufruf {#per-call-profiling}

Für eine bestimmte langsame Methode umschließen Sie Unteroperationen mit Child-Spans, sodass der Trace-Kontext an jede einzelne weitergegeben wird:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` gibt einen Child-`TraceContext` zurück; `withTrace` richtet ihn für die umschlossene Arbeit ein. Die Tracing-Schicht von Titan dient ausschließlich der Propagation – Span-Timing und -Export stammen von einer darüberliegenden Telemetrie-Schicht (dem Relay-Modul oder einem OTel-Sink), die zeigt, wo die Zeit verbraucht wird.

### Profiling auf Prozessebene {#process-level-profiling}

Node.js verfügt über ein integriertes CPU-Profiling:

```bash
node --prof src/main.js
```

Verwenden Sie dies, um Hot Functions in der gesamten Anwendung zu finden. Kombinieren Sie es mit `--prof-process` für eine menschenlesbare Ausgabe.

Für produktionssicheres Profiling verwenden Sie `clinic.js` oder `0x`.

## Vertikale vs. horizontale Skalierung {#scaling-vertically-vs-horizontally}

Eine einzelne Titan-App kann problemlos mehrere tausend Aufrufe pro Sekunde auf einer moderaten Maschine bewältigen. Wenn Sie mehr benötigen:

- **Vertikal.** Leistungsstärkere Maschine, mehr Worker über `titan-pm`.
- **Horizontal.** Mehr Instanzen hinter einem Load Balancer.

Beides funktioniert gut. Das Framework ist standardmäßig zustandslos (Singletons halten Infrastruktur, keinen Request-Zustand); horizontale Skalierung ist der einfache Weg.

## Anti-Patterns {#anti-patterns}

- **Vorzeitige Optimierung.** Optimieren Sie nichts, was Sie nicht gemessen haben.
- **Alles cachen.** Erhöht die Komplexität und führt zu Cache-Invalidierungs-Bugs. Cachen Sie nur Hot Paths.
- **Threading innerhalb von Node.** Nutzen Sie Worker-Threads über `titan-pm` für echte CPU-gebundene Arbeit. Verwenden Sie im Service-Code kein direktes `Worker`.
- **Ein riesiger Singleton-Zustand.** Ein 1-GB-Cache in einem Singleton bedeutet einen 1-GB-Heap. Verwenden Sie einen externen Cache (Redis-Stufe) oder einen begrenzten LRU-Cache.

## Siehe auch {#read-also}

- [titan-cache](../modules/cache) – Caching-Strategien.
- [titan-pm](../modules/pm) – Worker-Pools für CPU-Arbeit.
- [Resilienz / Timeout](../resilience/timeout.md) – begrenzte externe Aufrufe.

[Best Practices](/de/docs/titan/best-practices) bündelt die Leitfäden zu Service-Struktur, Fehlern, Observability und Leistung.
