---
sidebar_position: 4
id: "de/titan/best-practices/performance"
slug: "/de/docs/titan/best-practices/performance"
title: "Leistung"
description: "Wo Titan-Apps Latenz und Durchsatz gewinnen oder verlieren."
locale: "de"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "9e8bf9f14f02c829"
---

# Leistung {#performance}

Der Framework-Overhead von Titan ist gering. Die meisten Performance-Probleme entstehen in Ihrem Code oder Ihren Abhängigkeiten. Diese Seite behandelt, welchen Anteil das Framework beiträgt — und was in Ihrer Verantwortung liegt.

## Wo das Framework Zeit verbraucht {#where-the-framework-spends-time}

Pro Netron-Aufruf fügt das Framework Folgendes hinzu:

| Schritt                         | Typische Kosten   |
| ------------------------------- | ----------------- |
| Transport-Empfang + Dekodierung | 5–15 µs           |
| Service-Descriptor-Lookup       | <1 µs             |
| Validierung (typisches Schema)  | 1–5 µs            |
| Methoden-Dispatch               | <1 µs             |
| Ergebnis-Kodierung + Versand    | 5–15 µs           |

Gesamter Framework-Overhead pro Aufruf: etwa 15–40 µs.

Bei einer Methode, die eine einzelne Datenbankabfrage ausführt, ist die Datenbank der Engpass — der Framework-Overhead fällt nicht ins Gewicht. Bei einer Methode, die nichts tut (ein Health-Check), dominiert der Framework-Overhead. Optimieren Sie nicht an der falschen Stelle.

## Was in Ihrer Verantwortung liegt {#whats-on-you}

### Datenbankabfragen {#database-queries}

Das mit Abstand häufigste Performance-Problem. Typische Muster:

- **N+1.** Laden einer Liste und anschließendes Ausführen einer Abfrage pro Element. Verwenden Sie Joins oder Batch-Loads.
- **Fehlende Indizes.** Langsame Abfragen auf großen Tabellen. Erstellen Sie Profile und fügen Sie Indizes für Hot Paths hinzu.
- **Over-Fetching.** SELECT * auf einer breiten Tabelle, wenn Sie nur drei Spalten benötigen. Projizieren Sie Spalten explizit.

Hier hilft Ihnen das Framework nicht. `titan-database` stellt Kysely bereit; schreiben Sie effiziente Abfragen.

### Validierungs-Overhead {#validation-overhead}

Vorkompilierte Validatoren sind schnell (1–5 µs), aber nicht kostenlos. Für stark frequentierte Hot Paths:

- Halten Sie Schemas klein.
- Vermeiden Sie teure Refinements (`z.string().refine(asyncCheck)`).
- Verzichten Sie bei vertrauenswürdigen internen Aufrufen auf `@Validate` (TypeScript erzwingt den Typ bereits).

### Logging {#logging}

Jede Log-Zeile kostet:

- ~1 µs für die Formatierung (mit pino).
- ~5–10 µs für das Schreiben in einen Transport.
- Mehr, wenn ein Prozessor ausgeführt wird.

In einer engen Schleife sind 1.000 Log-Zeilen pro Sekunde unproblematisch; 1 Million hingegen nicht. Stufen Sie das Logging in Schleifen auf `trace` herauf (in der Produktion deaktiviert) oder verwenden Sie Sampling.

### Cache {#cache}

Der größte Einzelgewinn für leseintensive Services. `titan-cache` mit dem LRU-Tier:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` erwartet `ttl` in **Sekunden** (nicht in Millisekunden) sowie einen `keyGenerator` für den Cache-Schlüssel. Eine Cache-Trefferquote von 95 % senkt Ihre Datenbanklast um das 20-Fache. Der Aufwand lohnt sich.

## Messung {#measuring}

Sie können nicht optimieren, was Sie nicht messen.

### Latenz pro Methode {#per-method-latency}

`titan-metrics` gibt standardmäßig pro Methode ein Histogramm `rpc_request_duration_seconds` aus (gelabelt mit `method`). Achten Sie auf p99 / p99.9 — Durchschnittswerte verbergen Ausreißer am oberen Ende.

### Profiling pro Aufruf {#per-call-profiling}

Umschließen Sie bei einer gezielt langsamen Methode die Unteroperationen mit Child-Spans, sodass der Trace-Kontext an jede einzelne propagiert wird:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` gibt einen untergeordneten `TraceContext` zurück; `withTrace` aktiviert ihn für die umschlossene Arbeit. Titans Tracing-Schicht dient ausschließlich der Propagierung — Zeitmessung und Export der Spans stammen von einer darüberliegenden Telemetrie-Schicht (dem Relay-Modul oder einem OTel-Sink), die sichtbar macht, wo die Zeit verloren geht.

### Profiling auf Prozessebene {#process-level-profiling}

Node.js verfügt über integriertes CPU-Profiling:

```bash
node --prof src/main.js
```

Verwenden Sie dies, um Hot Functions in der gesamten App zu finden. Kombinieren Sie es mit `--prof-process` für eine menschenlesbare Ausgabe.

Für ein produktionssicheres Profiling verwenden Sie `clinic.js` oder `0x`.

## Vertikale vs. horizontale Skalierung {#scaling-vertically-vs-horizontally}

Eine einzelne Titan-App bewältigt auf einer bescheidenen Maschine problemlos mehrere tausend Aufrufe pro Sekunde. Wenn Sie mehr benötigen:

- **Vertikal.** Größere Maschine, mehr Worker über `titan-pm`.
- **Horizontal.** Mehr Instanzen hinter einem Load-Balancer.

Beides funktioniert gut. Das Framework ist standardmäßig zustandslos (Singletons halten Infrastruktur, keinen Request-Zustand); horizontale Skalierung ist der einfache Weg.

## Anti-Patterns {#anti-patterns}

- **Vorzeitige Optimierung.** Optimieren Sie nichts, was Sie nicht gemessen haben.
- **Alles cachen.** Erhöht die Komplexität und führt zu Cache-Invalidierungsfehlern. Cachen Sie nur Hot Paths.
- **Threading innerhalb von Node.** Nutzen Sie Worker-Threads über `titan-pm` für echte CPU-gebundene Aufgaben. Verwenden Sie im Service-Code keine rohen `Worker`.
- **Ein riesiger Singleton-Zustand.** Ein 1-GB-Cache in einem Singleton bedeutet einen 1-GB-Heap. Nutzen Sie einen externen Cache (Redis-Tier) oder einen begrenzten LRU-Cache.

## Siehe auch {#read-also}

- [titan-cache](../modules/cache) — Caching-Strategien.
- [titan-pm](../modules/pm) — Worker-Pools für CPU-intensive Aufgaben.
- [Resilienz / Timeout](../resilience/timeout.md) — begrenzte externe Aufrufe.

[Best Practices](/de/docs/titan/best-practices) fasst die Leitfäden zu Service-Struktur, Fehlern, Observability und Leistung zusammen.
