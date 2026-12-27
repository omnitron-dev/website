---
sidebar_position: 4
id: "de/titan/application/health"
slug: "/de/docs/titan/application/health"
title: "Systemzustand (Health)"
description: "Liveness, Readiness und indikatorbasierte Aggregation."
locale: "de"
canonicalId: "titan/application/health"
canonicalSha256: "c5d16fd9d6df0f12"
---

# Systemzustand (Health) {#health}

Eine Titan-Anwendung meldet drei unabhängige Signale:

| Signal        | Beantwortete Frage                                                  | Bedeutung bei Fehlschlag                               |
| ------------- | ------------------------------------------------------------------- | ------------------------------------------------------ |
| **Liveness**  | Läuft der Prozess und reagiert er noch?                             | Mich neu starten                                       |
| **Readiness** | Soll der Load Balancer mir gerade Traffic zuweisen?                 | Mich aus der Rotation nehmen, aber weiterlaufen lassen |
| **Healthy**   | Funktioniert derzeit jede Abhängigkeit, auf die ich angewiesen bin? | Untersuchen; möglicherweise eingeschränkter Betrieb     |

Der Kernel stellt direkt eine aggregierte Zusammenfassung bereit: `app.health()`
gibt ein `IHealthStatus`-Objekt zurück, das den Zustand jedes registrierten Moduls
kombiniert, und `app.checkHealth(moduleName)` liefert den Status eines einzelnen Moduls.
Eine umfangreichere Indikator-Registrierung sowie HTTP-Probes stammen aus dem
Ökosystem-Modul [`titan-health`](../modules/health).

## Zustand innerhalb der Anwendung auslesen {#reading-health-from-inside-the-app}

`titan-health` liefert einen `HealthService` mit und registriert Indikatoren bei
der Anwendung. Injizieren Sie ihn überall dort, wo Sie den aggregierten Zustand auslesen müssen:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HEALTH_SERVICE_TOKEN, type HealthService }
  from '@omnitron-dev/titan-health';

@Service({ name: 'Admin' })
class AdminService {
  constructor(@Inject(HEALTH_SERVICE_TOKEN) private readonly health: HealthService) {}

  @Public()
  async status() {
    return this.health.check();
  }
}
```

Die genaue Struktur des Rückgabewerts und die Token-Namen befinden sich im Paket
`titan-health` – konsultieren Sie dessen Quellcode für die kanonische API.

## Indikatoren {#indicators}

Ein *Indikator* beantwortet die Frage „Ist diese Abhängigkeit intakt?“. Der Aggregator
sammelt Indikatoren aus registrierten Quellen ein und kombiniert sie nach der
Regel „schlechtester Status gewinnt“ (Worst-Status-Wins):

| Zusammensetzung                             | Ergebnis    |
| ------------------------------------------- | ----------- |
| Alle `healthy`                              | `healthy`   |
| Mindestens ein `degraded`, kein `unhealthy` | `degraded`  |
| Mindestens ein `unhealthy`                  | `unhealthy` |

`degraded` meldet eine Warnung; `unhealthy` meldet eine fehlgeschlagene Prüfung.
Readiness entscheidet darüber, ob die Anwendung eine bestimmte Workload bedienen
kann. Ein betrieblicher Ausfall darf nicht allein deshalb zu einer Warnung
herabgestuft werden, weil andere Prüfungen erfolgreich sind, und eine Warnung
muss sichtbar bleiben, solange die Readiness Traffic zulässt.

## Einen Indikator hinzufügen {#adding-an-indicator}

Das Indikator-Interface und der Registrierungs-Helper befinden sich in
`titan-health`. Typischerweise sieht das wie folgt aus:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator } from '@omnitron-dev/titan-health';

@Injectable()
export class StripeHealth implements IHealthIndicator {
  // Required. `registerIndicator` throws BadRequest without it —
  // it is also the key the indicator is reported under.
  readonly name = 'stripe';

  constructor(private readonly stripe: Stripe) {}

  async check() {
    try {
      await this.stripe.balance.retrieve();
      return { status: 'healthy' as const };
    } catch (e) {
      return {
        status:  'degraded' as const,
        details: { error: String(e) },
      };
    }
  }
}
```

Registrieren Sie ihn anschließend. Dafür gibt es zwei Wege, die nicht gleichwertig sind:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

Das Array `indicators` instanziiert **ohne Argumente**
(`new IndicatorClass()`), sodass ein auf diese Weise registriertes `StripeHealth`
`stripe === undefined` erhalten und erst bei seiner ersten Prüfung statt bereits
bei der Registrierung fehlschlagen würde. Nutzen Sie diesen Weg für Indikatoren, die
keine Abhängigkeiten benötigen; lösen Sie alle anderen über DI auf und übergeben Sie
die Instanz.

## Liveness vs. Readiness {#liveness-vs-readiness}

Der Kernel trennt diese Signale bewusst voneinander. Zwei Szenarien verdeutlichen,
warum diese Unterscheidung wichtig ist:

- **Langsamer Start** – Ihre Anwendung lebt (Liveness ✓), wärmt aber noch
  Caches auf und baut Verbindungen zu Abhängigkeiten auf (Readiness ✗). Der
  Orchestrator sollte den Prozess weiterlaufen lassen, ihm aber noch keinen
  Traffic senden.
- **Vorübergehender Ausfall einer Abhängigkeit** – Ihre Anwendung lebt (Liveness ✓)
  und könnte zwischengespeicherte Antworten ausliefern (Readiness ✓), aber Stripe ist
  nicht erreichbar (Healthy ✗). Der Orchestrator sollte den Traffic weiterleiten;
  das Monitoring-System sollte einen Alarm auslösen.

Wenn Sie diese Signale zu einem einzigen Signal zusammenlegen, startet der Orchestrator
Ihre Anwendung bei einer kurzen Störung einer Abhängigkeit neu (was aus einer
harmlosen Situation eine gravierende macht).

## Datenherkunft während der Entwicklung {#data-origin-during-development}

Die Ausführung aus dem Working Tree und ein installiertes, unveränderliches Release
liefern unterschiedliche Herkunftsnachweise (Origin Evidence). Ein laufender Prozess
oder eine erfolgreiche Health-Probe belegt nicht, dass Daten aus einem verifizierten
Artefakt stammen. Melden Sie die Herkunft getrennt von der Verfügbarkeit von
Datenbank, Transport und Workern.

Definieren Sie die Readiness-Policy der Anwendung explizit. Eine Workload, die
verifizierte Produzenten voraussetzt, sollte fehlende Herkunftsnachweise standardmäßig
ablehnen. Ein lokaler Entwicklungs-Stack kann betriebliche Readiness ausdrücklich
zulassen und gleichzeitig eine Herkunftswarnung beibehalten. Diese Entscheidung darf
weder persistierte Provenienzdaten verändern noch alte Datensätze neu kennzeichnen
oder unverifizierte Beobachtungen an Konsumenten weiterleiten, die verifizierte
Daten benötigen. Leiten Sie diese Ausnahme niemals bloß aus einem Projektnamen oder
einer fehlenden Umgebungsvariable ab.

Bewahren Sie den Schweregrad einer Prüfung über jeden Adapter hinweg: Eine Warnung
bleibt im Prozesszustand, in der CLI und in der Console eine Warnung; jede tatsächlich
ausgefallene Abhängigkeit bleibt ein Fehler. Dokumentieren Sie, was eine Betreiberin
oder ein Betreiber aktuell nutzen kann, welcher Nachweis fehlt und wodurch die
Warnung behoben wird. Testen Sie beide Policies über den tatsächlichen
Konfigurations-Loader und den gemeinsamen Prozesszustands-Adapter.

## Probe-Routen {#probe-routes}

Wenn `titan-health` mit seiner Unterstützung für HTTP-Probes geladen wird, stellt
es Routen bereit, die den drei Signalen entsprechen (typischerweise `/healthz`,
`/readyz` sowie eine detaillierte JSON-Variante). Die genauen Pfadnamen und
Statuscodes werden pro Projekt konfiguriert – konsultieren Sie hierzu `titan-health`.

Für Kubernetes (Beispiel):

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 5
  periodSeconds: 10

readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  initialDelaySeconds: 0
  periodSeconds: 3
```

## Programmgesteuertes Herunterfahren bei Unhealthy {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` gibt den aggregierten `IHealthStatus` zurück
(`{ status, message?, modules?, details? }`); `app.checkHealth(name)`
liefert den Status eines einzelnen Moduls. Beachten Sie, dass `HealthCheck`
(`'health:check'`) ein reserviertes Event ist, das der Kernel nicht von sich aus
emittiert – lösen Sie Health-Checks aus, indem Sie `app.health()` aufrufen (z. B.
aus einer Readiness-Probe oder einem Intervall), statt das Event zu abonnieren.
Dieses Muster ist selten – üblicherweise übernimmt die Readiness-Probe dies
transparent –, steht Ihnen bei Bedarf aber zur Verfügung.

## Anti-Patterns {#anti-patterns}

- **Aufwendige Aufgaben in Indikatoren.** Indikatoren werden häufig aufgerufen
  (alle paar Sekunden bei Readiness-Probes). Sie sollten schlanke Pings sein,
  keine vollständigen Integrationstests.
- **Jede Abhängigkeit als kritisch behandeln.** Die meisten Abhängigkeiten
  sollten lediglich degradieren, nicht vollständig fehlschlagen. Wenn ein Cache
  ausfällt, bedeutet das nicht, dass Sie keine Anfragen mehr bedienen können –
  sondern nur, dass Sie sie langsamer bedienen.
- **Liveness ignorieren.** Ein Prozess, der in einen Deadlock geraten ist, aber
  weiter auf Liveness-Probes antwortet, wird nicht neu gestartet. Liveness sollte
  einen ausreichenden Teil des Request-Pfads durchlaufen, um einen blockierten
  Event-Loop zu erkennen.
