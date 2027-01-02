---
sidebar_position: 4
id: "de/titan/application/health"
slug: "/de/docs/titan/application/health"
title: "Systemzustand"
description: "Liveness, Readiness und indikatorbasierte Aggregation."
locale: "de"
canonicalId: "titan/application/health"
canonicalSha256: "9c70ad52ba92683a"
---

# Systemzustand {#health}

Eine Titan-Anwendung meldet drei unabhängige Signale:

| Signal        | Beantwortete Frage                                              | Bedeutung eines Fehlschlags                         |
| ------------- | --------------------------------------------------------------- | --------------------------------------------------- |
| **Liveness**  | Läuft der Prozess und reagiert er?                              | Neu starten                                         |
| **Readiness** | Sollte mir der Load Balancer derzeit Datenverkehr senden?       | Aus der Rotation nehmen, aber weiterlaufen lassen   |
| **Healthy**   | Funktioniert jede von mir benötigte Abhängigkeit derzeit?       | Untersuchen; möglicherweise eingeschränkter Dienst  |

Der Kernel stellt direkt eine aggregierte Gesamtübersicht bereit: `app.health()`
gibt ein `IHealthStatus`-Objekt zurück, das den Zustand jedes registrierten Moduls
zusammenführt, und `app.checkHealth(moduleName)` liefert den Status eines einzelnen
Moduls. Umfangreichere Indikatorregistrierungen und HTTP-Probes stammen aus dem
Ökosystem-Modul [`titan-health`](../modules/health).

## Den Systemzustand innerhalb der Anwendung auslesen {#reading-health-from-inside-the-app}

`titan-health` liefert einen `HealthService` mit und registriert Indikatoren bei
der Anwendung. Injizieren Sie ihn dort, wo Sie den aggregierten Systemzustand
auslesen müssen:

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

Die genaue Struktur des Rückgabewerts und die Token-Namen befinden sich im
Paket `titan-health` — schlagen Sie im dortigen Quellcode nach, um die
maßgebliche API zu prüfen.

## Indikatoren {#indicators}

Ein *Indikator* beantwortet die Frage „Ist diese Abhängigkeit gesund?“. Der
Aggregator sammelt Indikatoren aus registrierten Quellen und kombiniert sie
nach der Regel, dass der schlechteste Status gewinnt (Worst-Status-Wins):

| Zusammensetzung                             | Ergebnis    |
| ------------------------------------------- | ----------- |
| Alle `healthy`                              | `healthy`   |
| Mindestens ein `degraded`, kein `unhealthy` | `degraded`  |
| Mindestens ein `unhealthy`                  | `unhealthy` |

`degraded` meldet eine Warnung; `unhealthy` meldet eine fehlgeschlagene Prüfung.
Die Readiness entscheidet darüber, ob die Anwendung eine bestimmte Arbeitslast
bedienen kann. Ein betrieblicher Fehler darf nicht zu einer bloßen Warnung
herabgestuft werden, nur weil andere Prüfungen erfolgreich sind, und eine Warnung
muss sichtbar bleiben, wenn die Readiness Datenverkehr zulässt.

## Einen Indikator hinzufügen {#adding-an-indicator}

Die Indikator-Schnittstelle und die Registrierungshilfe befinden sich in
`titan-health`. Typischerweise sieht das so aus:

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

Registrieren Sie ihn anschließend. Dafür gibt es zwei Wege, und diese sind
nicht gleichwertig:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

Das Array `indicators` instanziiert Klassen **ohne Argumente**
(`new IndicatorClass()`), sodass ein auf diese Weise registriertes
`StripeHealth` den Wert `stripe === undefined` erhielte und erst bei der ersten
Prüfung statt bereits bei der Registrierung fehlschlagen würde. Verwenden Sie es
für Indikatoren, die keine Abhängigkeiten benötigen; lösen Sie alle anderen über
DI auf und übergeben Sie die fertige Instanz.

## Liveness vs. Readiness {#liveness-vs-readiness}

Der Kernel trennt diese beiden Signale bewusst. Zwei Szenarien verdeutlichen,
warum diese Unterscheidung wichtig ist:

- **Langsamer Start** — Ihre Anwendung lebt (Liveness ✓), wärmt aber noch
  Caches auf und stellt Verbindungen zu Abhängigkeiten her (Readiness ✗). Der
  Orchestrator sollte den Prozess weiterlaufen lassen, ihm aber noch keinen
  Datenverkehr senden.
- **Vorübergehender Ausfall einer Abhängigkeit** — Ihre Anwendung lebt
  (Liveness ✓) und könnte zwischengespeicherte Antworten ausliefern
  (Readiness ✓), aber Stripe ist nicht erreichbar (Healthy ✗). Der Orchestrator
  sollte den Datenverkehr aufrechterhalten; das Monitoring-System sollte einen
  Alarm auslösen.

Wenn Sie diese Signale zu einem einzigen zusammenfassen, startet der
Orchestrator Ihre Anwendung neu (eine gute Sache wird zu einer schlechten),
sobald eine Abhängigkeit kurzzeitig aussetzt.

## Datenherkunft während der Entwicklung {#data-origin-during-development}

Die Ausführung aus einem Arbeitsverzeichnis (Working Tree) und ein installiertes,
unveränderliches Release liefern unterschiedliche Herkunftsnachweise. Ein laufender
Prozess oder eine erfolgreiche Health-Probe belegt nicht, dass Daten aus einem
verifizierten Artefakt stammen. Melden Sie die Herkunft getrennt von der
Verfügbarkeit von Datenbank, Transport und Workern.

Formulieren Sie die Readiness-Richtlinie der Anwendung explizit. Eine Arbeitslast,
die verifizierte Erzeuger voraussetzt, sollte fehlende Herkunftsnachweise
standardmäßig ablehnen. Ein lokaler Entwicklungs-Stack kann die betriebliche
Bereitschaft ausdrücklich zulassen und dabei eine Herkunftswarnung beibehalten.
Diese Entscheidung darf weder persistierte Herkunftsdaten (Provenance) verändern
noch alte Datensätze neu kennzeichnen oder unverifizierte Beobachtungen an
Konsumenten weiterleiten, die verifizierte Daten benötigen. Leiten Sie diese
Ausnahme nicht allein aus einem Projektnamen oder einer fehlenden
Umgebungsvariablen ab.

Erhalten Sie den Schweregrad jeder Prüfung über alle Adapter hinweg: Eine
Warnung bleibt im Prozesszustand, in der CLI und in der Console eine Warnung;
jede tatsächlich fehlgeschlagene Abhängigkeit bleibt ein Fehler. Dokumentieren
Sie, was ein Operator aktuell nutzen kann, welche Nachweise fehlen und wodurch
die Warnung behoben wird. Testen Sie beide Richtlinien über den tatsächlichen
Konfigurations-Loader und den gemeinsamen Adapter für den Prozesszustand.

## Probe-Routen {#probe-routes}

`@omnitron-dev/titan-health` bindet HTTP-Routen wie `/healthz` oder `/readyz`
**nicht** selbst ein — es stellt den Netron-RPC-Dienst `Health@1.0.0` bereit
(`live()`, `ready()`, `check()` usw.). Der HTTP-Transport von Netron stellt
separat einen integrierten Endpunkt `GET /health` zur Verfügung. Um
Kubernetes-HTTP-Probes unter `/healthz` und `/readyz` bereitzustellen, binden Sie
Host-eigene HTTP-Routen ein, die an `HealthService` delegieren
(`healthService.live()` und `healthService.ready()`) und den Status auf HTTP
`200` bzw. `503` abbilden.

Für Kubernetes (Beispiel, sobald Ihr Host diese Routen bereitstellt):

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

## Programmatisches Herunterfahren bei Zustand „unhealthy“ {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` gibt den aggregierten `IHealthStatus` zurück
(`{ status, message?, modules?, details? }`); `app.checkHealth(name)` liefert den
Status für ein einzelnes Modul. Beachten Sie, dass `HealthCheck`
(`'health:check'`) ein reserviertes Ereignis ist, das der Kernel nicht von sich
aus auslöst — stoßen Sie Zustandsprüfungen durch den Aufruf von `app.health()` an
(z. B. über eine Readiness-Probe oder ein Intervall), anstatt dieses Ereignis zu
abonnieren. Dieses Muster ist selten — üblicherweise übernimmt die
Readiness-Probe diese Aufgabe transparent —, steht Ihnen bei Bedarf jedoch zur
Verfügung.

## Anti-Patterns {#anti-patterns}

- **Aufwendige Operationen in Indikatoren.** Indikatoren werden häufig
  aufgerufen (bei Readiness-Probes alle paar Sekunden). Sie sollten
  leichtgewichtige Pings sein, keine vollständigen Integrationstests.
- **Jede Abhängigkeit als kritisch behandeln.** Die meisten Abhängigkeiten
  sollten zu einer Herabstufung (`degraded`) führen, nicht zu einem Ausfall.
  Wenn ein Cache nicht erreichbar ist, bedeutet das nicht, dass Sie keine
  Anfragen mehr bedienen können; es bedeutet nur, dass Sie sie langsamer
  bedienen.
- **Liveness ignorieren.** Ein Prozess, der in einem Deadlock feststeckt, aber
  weiterhin auf Liveness-Abfragen antwortet, wird nicht neu gestartet. Die
  Liveness-Prüfung sollte einen ausreichend großen Teil des Anfragepfads
  durchlaufen, um einen blockierten Event Loop zu erkennen.
