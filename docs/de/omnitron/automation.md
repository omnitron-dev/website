---
id: "de/omnitron/automation"
slug: "/de/docs/omnitron/automation"
title: "Xec-Automatisierung"
description: "Begrenzte Xec-Pipelines über Console und CLI erstellen, prüfen, ausführen und inspizieren."
locale: "de"
canonicalId: "omnitron/automation"
canonicalSha256: "680332c5fa682141"
---

# Xec-Automatisierung {#xec-automation}

Verwenden Sie **Pipelines** in der Console, um eine Automatisierung zu erstellen, ihren Quellcode und ihre Ziele zu prüfen, sie mit Parametern auszuführen und jeden Schritt zu inspizieren. Definitionen gehören zum Daemon. Seit 0.4.13 zeigt die Auswahl eines Projekts oder Stacks Definitionen an, deren Release- oder Deployment-Schritte darauf abzielen. Läufe verwenden die bei der Zulassung erfassten Ziele. Der Omnitron-Workspace enthält reine Shell-Definitionen sowie ältere Läufe ohne aufgezeichnete Ziele. Das Backend prüft bei jeder Operation die Operator-Autorisierung. Die CLI ruft denselben `OmnitronPipelines`-Dienst auf. Omnitron verantwortet Autorität, persistenten Laufzustand und Darstellung; `@xec-sh/ops` verantwortet Ausführungsgraphen, Wiederholungsversuche und Abbruch; `@xec-sh/core` verantwortet die lokale und SSH-Prozessausführung.

Dieser Executor ist für vertrauenswürdige Administratoren gedacht. Ein separater Kindprozess verhindert, dass ein Skript die JavaScript-Event-Loop des Daemons blockiert, kapselt jedoch **nicht** dessen Dateisystem-, Netzwerk- oder Betriebssystemberechtigungen in einer Sandbox ab. Geben Sie keinem nicht vertrauenswürdigen Agenten Zugriff auf den lokalen Daemon-Socket oder diesen Executor. Siehe das [Design der Agenten-Integration](./agents.md).

In Omnitron 0.4.15 ermöglicht Ihnen der Abhängigkeitseditor der Console, Pipeline-Schritte zu verbinden und ihre Vorgänger per Tastatur zu prüfen. Er speichert dieselben `dependsOn`-Kanten, die die CLI liest, und der Server prüft den Graphen vor dem Speichern. Abnahmekriterien für zusätzliche Workflow-Operationen und dauerhafte Wartezeiten befinden sich im [Workflow-Runtime-Vertrag](./workflow-runtime.md).

Für Speicherplatz-Ereignisse, Schwellenwerte, lokale Benachrichtigungen und die Übergabe einer Aufgabe an ein Studio-Mitglied öffnen Sie **Flows**. Ein Flow kann eine Prüfung anfordern oder eine bereits freigegebene reine Release-Pipeline starten. [Event-Flows](./flows.md)

## Erste Automatisierung {#first-automation}

Speichern Sie dies als `inspect.json` und ersetzen Sie dabei das Arbeitsverzeichnis durch ein vorhandenes Projektverzeichnis:

```json
{
  "name": "inspect-runtime",
  "description": "Inspect a runtime before planning a change",
  "steps": [
    {
      "name": "runtime",
      "kind": "xec",
      "cwd": "/srv/projects/example",
      "timeout": 30000,
      "run": "const label: string = String(params.label ?? 'runtime'); console.log(label); await $target`node --version`;"
    }
  ]
}
```

```bash
omnitron pipeline check inspect.json
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline show <pipeline-id>
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json [--shell-receipt [sha256]]
omnitron pipeline cancel <run-id>
```

Weitere spezialisierte Pipeline-Befehle sind `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` und `omnitron pipeline qualify-recovery <verifier> <input>` für die Backup-Verifizierung und die Qualifizierung der Migrationswiederherstellung.

`parameters.json` enthält ein JSON-Objekt, zum Beispiel `{"label":"candidate"}`. Halten Sie private Parameterdateien außerhalb der Versionskontrolle. Parameterwerte werden als Daten übertragen und im Laufverlauf als `[provided]` dargestellt. Dies macht das absichtliche Ausgeben oder Kopieren eines Secrets nicht sicher.

Jeder Pipeline-Befehl unterstützt das globale Flag `--json` oder `OMNITRON_OUTPUT=json`. Erfolgreiche Anfragen geben ein `{ok: true, data: ...}`-Objekt auf stdout aus; fehlgeschlagene Anfragen geben `{ok: false, error: ...}` auf stderr aus. Eine Statusabfrage für einen fehlgeschlagenen, abgebrochenen oder unterbrochenen Lauf gibt dennoch dessen Datensatz zurück, mit Exit-Code 1.

Um eine bestehende Automatisierung zu aktualisieren, ohne ihre Identität oder ihren Laufverlauf zu ersetzen, prüfen Sie zunächst ihre Definition und `revision` in `omnitron --json pipeline list` und führen Sie anschließend aus:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Die Aktualisierung vergleicht diese Revision innerhalb einer Datenbanktransaktion. Hat ein anderer Bearbeiter die Definition geändert, schlägt das Speichern fehl, ohne dessen Arbeit zu überschreiben. Die Console sendet die beim Öffnen des Editors geladene Revision und behält bei einem Konflikt Ihren Entwurf bei. Öffnen Sie die aktuelle Definition erneut und gleichen Sie beide Bearbeitungen ab, bevor Sie wieder speichern. Bevorzugen Sie IDs, wenn Namen mehrdeutig sind.

## Dauerhafte Anfragen {#durable-requests}

**Verfügbar ab Omnitron 0.4.13.**
Aktualisieren Sie den Controller und seine Clients gemeinsam, bevor Sie diese Befehle verwenden. Die neuen Clients erfordern `prepareRun` und `startRun`; sie fallen nicht stillschweigend auf den nicht-idempotenten Ausführungsendpunkt eines älteren Daemons zurück.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Verwenden Sie `omnitron pipeline start`, um eine gespeicherte Anfrage zuzulassen. Generieren und bewahren Sie die UUID vor dem Versand auf. Die Vorbereitung speichert eine Anfrage im Zustand `awaiting-review`, gebunden an die Definitionsrevision sowie ein privates, schlüsselgebundenes Commitment auf ihre Parameter. Sie führt keine Befehle aus und belegt keinen Worker. Lesen Sie `review.digest` aus diesem Datensatz aus, prüfen Sie die Definition und starten Sie dann dieselbe ID mit diesem Digest und denselben Parametern. Parameterwerte werden erneut übergeben; sie werden nicht in den Zulassungsdatensatz kopiert. Ein anderer Administrator kann sie freigeben; die Quittung unterscheidet `triggeredBy` von `startedBy`.

Die Console verwendet dieselbe Abfolge: **Run → Prepare request → Run automation**. Durch Schließen des Dialogs bleibt die ausstehende Anfrage im Verlauf erhalten. Öffnen Sie sie erneut mit **Review request** oder brechen Sie sie ab, ohne Arbeit zu starten. MCP stellt dieselben Operationen `pipeline.prepare`, `pipeline.start` und `pipeline.status` bereit. Diese bleiben administrative Werkzeuge und keine Sandbox für nicht vertrauenswürdige Agenten.

Eine bedingte Datenbankaktualisierung beansprucht eine Anfrage genau einmal. Geht eine Antwort verloren, fragen Sie ihre ID ab oder wiederholen Sie `start` mit demselben Digest und denselben Parametern. Eine abgeschlossene Quittung bleibt auch nach einem Neustart des Daemons abrufbar. Das Wiederholen einer Anfrage mit einer anderen Pipeline, Revision oder einem anderen Parametersatz wird abgelehnt. Eine bearbeitete Definition macht eine noch nicht gestartete Prüfung ungültig; bereiten Sie eine neue Anfrage für die neue Definition vor.

Registrierte Release-Projekte haben ein Limit von zwei Läufen innerhalb des Acht-Läufe-Limits des Daemons. Nicht-bereichsgebundene Shell- und TypeScript-Pipelines teilen sich ein separates Budget von zwei Läufen. Eine wartende Prüfung belegt keinen Slot, sodass ein anderes Projekt unabhängig fertiggestellt werden kann. Eine Ablehnung wegen Kapazitätsgrenzen belässt die ursprüngliche Anfrage im Zustand der ausstehenden Prüfung; es wird weder ein Ersatzbefehl erstellt noch stillschweigend eine unbegrenzte Aufgabe eingereiht.

## Einen unterbrochenen Graphen fortsetzen {#continue-an-interrupted-graph}

Omnitron bewahrt die exakt zugelassene Definition intern auf. Das Ändern der bearbeitbaren Automatisierung verändert keinen bestehenden Lauf. Nach einer Unterbrechung:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` inspiziert Empfänger-Nachweise; `omnitron pipeline resume` setzt einen geprüften Checkpoint fort. `recovery` listet Schritte mit den Status `completed`, `pending` und `blocked` auf. Lesen Sie vor dem Fortsetzen den aktuellen `digest` aus. Bestätigte Schritte werden niemals erneut ausgeführt. Schritte ohne persistierten Versanddatensatz laufen im bestehenden Xec-Graphen weiter. Begonnene Shell-, TypeScript- und kompilierte Entry-Operationen mit unbekannten Auswirkungen blockieren die Fortsetzung; es gibt keine unsichere Operation zum „Erfolg erzwingen“. Der Abgleich erfolgt beim Empfänger rein lesend und aktualisiert nur die lokalen Nachweise. Übergeben Sie die ursprünglichen Parameter; das gespeicherte private Commitment lehnt abweichende Werte ab. Das Wiederholen desselben Resume-Aufrufs gibt die bestehende Quittung zurück. Ein veralteter Checkpoint wird abgelehnt.

Die Console bietet in den Laufdetails **Inspect remote receipts** und **Continue remaining steps** an. MCP verwendet `pipeline.reconcile` und `pipeline.resume` mit denselben Prüf- und Autoritätskontrollen. Dies ist eine Wiederherstellung an Schrittgrenzen, keine Fortsetzung von JavaScript-Stacks oder beliebigen Skripten mitten in der Ausführung. Der Definitionsverlauf friert kein beliebiges Arbeitsverzeichnis ein. Versiegelte Release-Schritte behalten ihre separate Payload-Verifizierung. Die Deduplizierung endet, wenn der terminale Verlauf gelöscht wird.

## Ein Remote-Deployment abgleichen {#reconcile-a-remote-deployment}

Ein Deployment-Schritt ruft den regulären Stack-Lebenszyklus von ProjectService auf, einschließlich dessen Release-Prüfungen, Sperren und Node-Transport. Beschaffen Sie den Release-Manifest-Digest und eine Erhaltungsprüfung aus dem normalen Stack-Workflow, bevor Sie diesen Schritt speichern:

```json
{
  "name": "deploy-test",
  "kind": "deploy",
  "target": {
    "project": "sample",
    "stack": "test",
    "releaseId": "candidate",
    "manifestSha256": "<64-character-manifest-sha256>",
    "review": "<64-character-stack-preservation-review>"
  }
}
```

Ersetzen Sie beide Digest-Platzhalter durch geprüfte Werte. Das Ziel muss ein Remote- oder Cluster-Stack sein. Überschreibungen für Shell, Umgebung, Arbeitsverzeichnis und Wiederholungsversuche sind verboten: Das native Deployment verantwortet diese Mechanismen. Verwenden Sie den erweiterten JSON-Editor oder `pipeline save`; der visuelle Editor behält das Ziel bei.

Vor dem Versand persistiert der Lauf seine erwartete Node-/Anwendungs-/Artefakt-Menge. Nach einer verlorenen Antwort liest der Abgleich frische **verified-launch**-Quittungen von jeder erwarteten Replik. Er prüft Producer- und Consumer-Releases, Manifest, Artefakt, Nachweise des installierten Dateibaums sowie den Live-Zustand der Anwendung. Fehlende Repliken, geänderte Platzierungen, veränderte Payloads und nicht erreichbare Nodes bleiben unbestätigt. Das ausgewählte Release und Dateien auf der Festplatte allein können kein laufendes Deployment bestätigen.

Eine übereinstimmende Beobachtung hat die Basis `observed-target`: Das gewünschte Release läuft jetzt, dies beweist jedoch nicht, welche Anfrage seinen Start ausgelöst hat oder ob beliebige Geschäftsauswirkungen erfolgreich waren. Der Abgleich führt niemals ein erneutes Deployment durch. Sobald alle Quittungen übereinstimmen, prüfen Sie den neuen Recovery-Digest und setzen abhängige Schritte fort. Ein Abbruch stoppt spätere Schritte und wartet darauf, dass eine bereits versandte native Operation abgeschlossen wird; er macht das Deployment nicht rückgängig. Controller-übergreifender Outbox-Versand, beliebiger Connector-Abgleich und Exactly-once-Geschäftsauswirkungen liegen weiterhin außerhalb des Funktionsumfangs.

## Schritte und Ziele {#steps-and-targets}

| Feld | Bedeutung |
| --- | --- |
| `name` | Eindeutiger Graph-Schlüssel, 1–80 Buchstaben, Ziffern, `_`, `.` oder `-` |
| `kind` | Standardmäßig `shell`; `xec` für TypeScript; `release` für einen gepinnten kompilierten Entry; `deploy` für einen geprüften Remote-Stack; `build-issuer` als Schritt 0 eines gepinnten Build-Workflows (gefolgt von abhängigen lokalen `xec`-Schritten ohne Wiederholungsversuche) |
| `run` | Shell-Quellcode oder TypeScript-Skript; entfällt bei Release-/Deploy-Schritten |
| `target` | Release: Projekt, Stack, App, Artefakt und Entry; Deploy: Projekt, Stack, Release-ID, Manifest und Erhaltungsprüfung |
| `args` | Nur für Release-Schritte: literale Argumentzeichenketten |
| `cwd` | Bestehendes Arbeitsverzeichnis; Modul-Importe werden relativ dazu aufgelöst |
| `nodeId` | Registrierte Node-ID; Weglassen oder `local` wählt die lokale Maschine aus |
| `dependsOn` | Namen von Schritten, die zuerst abgeschlossen sein müssen |
| `timeout` | Schritt-Frist in Millisekunden; Standard fünf Minuten, maximal 24 Stunden |
| `retries` | Zusätzliche Versuche, 0–5; nur bei wiederholbaren Operationen verwenden |
| `env` | Explizite Umgebungsvariablen-Einträge |
| `condition` | Ein kleiner Parameterausdruck, wie z. B. `params.enabled` oder `params.stage == 'test'` |

Ein Xec-Skript erhält `params`, `$` für lokale Befehle und `$target` für das ausgewählte Ziel. TypeScript läuft in einem lokalen Kindprozess; die Auswahl eines Remote-Nodes verschiebt diesen Interpreter nicht auf den Node. Verwenden Sie `$target` für Remote-Befehle. Der Server löst SSH-Zugangsdaten aus der Node-Registry und dem Vault auf und erfordert einen vertrauenswürdigen Host-Key. Der Browser erhält niemals Zugangsdaten.

Shell-Schritte erhalten Parameter als `OMNITRON_PARAMS`-JSON. Die Quellcode-Ersetzung `{{parameter}}` wird abgelehnt. Nicht unterstützte Bedingungen sowie Cron-/Webhook-Trigger werden abgelehnt statt stillschweigend ignoriert; dieses Release unterstützt manuelle Trigger. Xec validiert den vollständigen Abhängigkeitsgraphen, bevor ein Schritt ausgeführt wird.

Ab Omnitron 0.3.5 mit Xec Ops 0.11.4 erhalten SSH-Shell-Schritte ihre deklarierte Umgebung sowie `OMNITRON_PARAMS`. Lokale Callbacks können weiterhin die Controller-Umgebung lesen. Konfigurieren Sie Zugangsdaten und Pfade auf dem Node, zu dem sie gehören.

## Ein gepinntes Release ausführen {#execute-a-pinned-release}

Verwenden Sie `kind: 'release'`, wenn eine Operation ein kompiliertes Mitglied eines installierten Anwendungs-Releases ausführen muss. Die Definition pinnt ein Producer-Artefakt und einen paketrelativen Einstiegspunkt. Omnitron verifiziert die ausgewählte Installation und verwendet die Node-Instanz des residenten Execution-Owners über den bestehenden Xec-Executor. Die Definition enthält weder einen physischen Installationspfad noch einen Interpreter-Pfad.

Ein Aufrufer, der an seinem registrierten kompilierten Start-Einstiegspunkt ausgeführt wird, kann die Producer-Identität über die öffentliche Runtime-API abrufen:

```ts
import { verifyInstalledRuntime } from '@omnitron-dev/omnitron/runtime';
import type { PipelineDef } from '@omnitron-dev/omnitron/dto/services';

const runtime = await verifyInstalledRuntime(new URL(import.meta.url));
if (runtime.state !== 'verified') throw Error(runtime.reason);
const definition: PipelineDef = {
  name: 'publish-results',
  steps: [{
    name: 'publish',
    kind: 'release',
    target: {
      project: 'sample', stack: 'tools', app: 'publisher',
      artifact: runtime.producer,
      entry: 'dist/publish.js',
    },
    cwd: '/srv/sample-output',
    args: ['--checked'],
    timeout: 180000,
    retries: 0,
  }],
};
```

`artifact` zeichnet `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` und `frameworkCommit` auf. Ein importiertes Artefakt behält seinen Producer bei; der Lauf erfasst das ausgewählte Consumer-Release separat. Der Einstiegspunkt muss ein physisches kompiliertes JavaScript-Mitglied derselben verifizierten Closure sein. Argumente sind literale Array-Elemente; Parameter verbleiben als JSON in `OMNITRON_PARAMS`.

Bereiten Sie das Release über den regulären Stack-Lebenszyklus vor und wählen Sie es aus, bevor die Pipeline zugelassen wird. Die Zulassung prüft vor jedem Versuch erneut die Installation, die Quellidentität, das ausgewählte Release, die Deklaration, die Umgebung und das native Owner-Binding. Sie installiert oder bereitet kein fehlendes Artefakt vor, stellt keine Infrastruktur bereit, ändert keine Release-Auswahl und startet die Anwendung nicht. Dieser Vertrag unterstützt lokale Stacks mit eigenständigem Owner; Remote-Release-Targets werden abgelehnt. Während des Laufs wird der zugelassene Owner beibehalten. Eine wiederholte vollständige Verifizierung kann bei großen Closures kostspielig sein.

Verwenden Sie die regulären Pipeline-Befehle zum Speichern und Ausführen oder den erweiterten JSON-Editor der Console. Beim Speichern bleiben Target und Argumente erhalten. Eine Änderung des Owners kann die verifizierte physische Installation ändern, ohne dass sich die logische Definition, die ID oder der Verlauf ändert; die Auswahl eines anderen Producers erfordert eine explizite, geprüfte Aktualisierung. Die Laufdetails zeigen pro Versuch Artefakt, installierten Verzeichnisbaum, ausführbare Datei, Target, Lebensdauer des nativen Owners, Prozess-ID und Umgebungs-Fingerprint an. Umgebungswerte werden nicht in diesen Nachweis kopiert.

Der Release-Schritt darf weder `PATH`, `NODE_OPTIONS` noch `NODE_PATH` setzen. Die verifizierte Anwendung stellt ihre reinen Ressourcen-Node-Optionen bereit. Vererbte oder deklarierte `LD_*`- und `DYLD_*`-Loader-Steuerungen werden abgelehnt; Linux-Bibliothekspfade werden ausschließlich aus der verifizierten Closure abgeleitet. `cwd` muss ein absolutes physisches Verzeichnis sein, und Anwendungsausgaben gehören außerhalb der unveränderlichen Installation.

## Prüfung und Berechtigung {#review-and-authority}

Jede öffentliche Pipeline-Methode erfordert `admin`. Beim Aufruf wird die menschliche Sitzung einschließlich ihrer aktuellen Kontorolle erneut validiert. Sensitive Mutationen müssen vor dem Wirksamwerden einen Audit-Intent schreiben; ein fehlgeschlagener Audit-Schreibvorgang lehnt die Operation ab. Der nur für den Owner zugängliche Unix-Socket bleibt eine vom Betriebssystem autorisierte administrative Schnittstelle.

Die Laufprüfung zeigt Quelle, Target-Name und -ID, Arbeitsverzeichnis, Abhängigkeiten, Wiederholungen, Bedingung und Umgebung an. Klappen Sie jeden Schritt vor der Zulassung auf.

Die Definition trägt eine SHA-256-`revision`. Die Console übermittelt die zur Prüfung angezeigte Revision; die CLI ruft die ausgewählte Definition unmittelbar vor der Zulassung ab. Direkte RPC- und MCP-Aufrufer müssen sowohl für die Ausführung als auch für Aktualisierungen `expectedRevision` angeben. Wenn sich Quelle, Targets, Umgebung oder andere gespeicherte Definitionsfelder geändert haben, schlägt die Zulassung fehl, bevor ein Lauf eingefügt wird. Dies ist eine optimistische Nebenläufigkeitskontrolle, kein separater Mehr-Augen-Freigabeworkflow.

Der schrittweise Verlauf zeichnet einen Digest der zugelassenen Definition, die Target-ID, den Akteur, die Versuche, das Timing, das Ergebnis sowie begrenztes stdout/stderr auf. Neue Zulassungen bewahren die serialisierte Definition intern für die Wiederherstellung an Schrittgrenzen auf. Sie archivieren keine beliebigen Arbeitsverzeichnisse und lösen keine unbekannten externen Effekte auf.

## Bestehende Integrationen aktualisieren {#upgrading-existing-integrations}

Überprüfen Sie gespeicherte Definitionen und deren Aufrufer, wenn Sie den Pipeline-Vertrag aktualisieren:

- Schrittnamen sind stabile Bezeichner aus 1–80 Buchstaben, Ziffern, Unterstrichen, Punkten oder Bindestrichen. Aktualisieren Sie Abhängigkeitsreferenzen, wenn Sie einen Schritt umbenennen.
- Direkte RPC-Aufrufer rufen die Definition ab und übermitteln deren `revision` als `expectedRevision`. Verlangen Sie vor einer Aktualisierung `conditionalUpdates: true` in dieser Antwort; ältere Daemons ignorieren zusätzliche Anfragefelder und können keine Aktualisierungsvorbedingung erzwingen. Ein wiederkehrender Operator sollte die geprüfte Revision pinnen und nach einem Konflikt das Dispatching stoppen, bis der Operator die Änderung geprüft hat; er darf nicht automatisch eine neuere Definition akzeptieren.
- Ersetzen Sie Quellcode-Interpolation durch Datenparameter und entfernen Sie nicht unterstützte Trigger-Deskriptoren. Bestehende externe Scheduler können weiterhin manuelle Läufe anstoßen.
- Neue Release-gebundene Integrationen verwenden `kind: 'release'` und eine Producer-Artefakt-Identität. Der Owner löst die physische ausführbare Datei auf. Bestehende Shell-Definitionen, die absolute Pfade oder generierte `PATH`-Werte vergleichen, benötigen einen separat geprüften Aufrufer und eine explizite bedingte Definitionsaktualisierung; dieser Framework-Vertrag schreibt sie nicht automatisch um.

Validieren Sie die aktualisierten Definitionen, bevor Sie wiederkehrendes Dispatching aktivieren. Die erneute Registrierung einer Definition ist von der Ausführung ihrer Deployment- oder Veröffentlichungsschritte getrennt.

Eine gepinnte wiederkehrende Anwendung pinnt nicht automatisch die Programme, die von Shell-Schritten gestartet werden. Paketieren Sie Einmal-Einstiegspunkte zusammen mit der Anwendung und verwenden Sie für diese kompilierten Mitglieder ein Release-Target. Halten Sie veränderliche Datenverzeichnisse getrennt. Der Dispatcher muss das geprüfte Target, die Argumente, die Umgebung und die Revision voraussetzen. Der Wechsel zu einem anderen Producer erfordert eine explizite bedingte Definitionsaktualisierung; er darf weder stillschweigend eine geänderte Pipeline akzeptieren noch während eines Produktionslaufs ein Hilfsprogramm aus einem Entwicklungs-Checkout kompilieren.

## Fortschritt und Fehlerbehandlung {#progress-and-failure}

Die Console zeigt einzelne Schrittzustände, die verstrichene Zeit, die Anzahl der Versuche, Exit-Codes und die Ausgabe an. Öffnen Sie einen Lauf für Details; die Verlaufstabelle ruft Zusammenfassungen ab, ohne die Ausgabe jedes Laufs herunterzuladen. Eine fehlgeschlagene Aktualisierung wird als veraltete Daten angezeigt. Bei schmalen Fenstern nutzen die Details den gesamten Viewport, und langer Code bzw. lange Ausgaben bleiben in ihrem Scrollbereich.

`omnitron pipeline cancel <run-id>` erfasst zunächst `cancelling`, signalisiert aktive Vorgänge und wartet auf die Beendigung des Executors, bevor `{ success, status?, unconfirmed? }` zurückgegeben wird. Ein Abbruch macht entfernte Schreibvorgänge nicht rückgängig und beweist nicht, dass ein abgekoppelter Remote-Prozess gestoppt wurde; abhängige Schritte starten nach einem Abbruch nicht. Wenn die RPC-Antwort des Abbruchs verloren geht oder fehlschlägt, gleichen CLI und Console den Zustand durch Lesen des ursprünglichen Laufs über `getRunStatus` ab, ohne automatisch einen erneuten Versuch zu starten (`pipeline cancel` gibt `{ runId, outcome: 'unconfirmed', observedStatus }` aus und beendet sich mit `1`). `pipeline status` sowie der Laufverlauf und die Laufdetails in der Console weisen Operatoren darauf hin, Remote-Arbeiten bei Läufen im Zustand `cancelling`, `cancelled` und `interrupted` zu überprüfen. Ein Daemon-Neustart markiert unvollendete Läufe als `interrupted`; er wiederholt Operationen niemals automatisch. Prüfen Sie externe Effekte, bevor Sie einen unterbrochenen Lauf erneut versuchen.

Jeder Remote-Schritt speichert vor dem Dispatching dauerhaft `remoteOutcome: 'unconfirmed'`, bricht Wiederholungen bei Ungewissheit oder Fehler ab und geht nur bei einem bestätigten Beenden (`exitCode >= 0`, `exitCode === 0` für `xec`, nicht abgebrochen und nicht durch ein Signal beendet) zu `remoteOutcome: 'completed'` über. `pipeline status` gibt pro Schritt `· remote command <unconfirmed|completed>` aus. Läufe, die einen Schritt mit `remoteOutcome === 'unconfirmed'` enthalten, erzwingen den Status `interrupted` bei Issuer-Builds, blockieren die Fortsetzung und Wiederherstellung von Schritten (`completedStep`/`recoverableStep`) und halten `releaseBuild` sowie Deployment-Bestätigungsbelege über CLI, Console (`Unconfirmed` in der Deployment-Aktivität), `preparationFromRun` und `deploymentConfirmed` zurück.

Release-Versuche bewahren Ausführungsnachweise für `prepared`, `started`, `completed` oder `unconfirmed` auf. Wenn die Ausführung begonnen hat, ihr Binding oder ihr dauerhafter Abschluss jedoch nicht bestätigt werden kann, erhält der Versuch den Status `unconfirmed` und automatische Wiederholungen werden abgelehnt. Bei der Wiederherstellung werden unvollendete Versuche mit dem Status `prepared`/`started` als `unconfirmed` markiert, während abgeschlossene Versuche erhalten bleiben. Eine fehlende Spawn-Bestätigung beweist nicht, dass kein Effekt eingetreten ist. Prüfen Sie die Effekte, bevor Sie eine erneute Ausführung explizit starten. Der Owner-Nachweis ist eine Beobachtung, kein Betriebssystem-Prozess-Lease und kein Versprechen einer Exactly-once-Ausführung.

Lokale Prozessgruppen und Xec-SSH-Kanäle nehmen am Abbruch teil. Ein Befehl, der einen Remote-Prozess absichtlich abkoppelt, kann seinen SSH-Kanal überdauern; das Schließen des Kanals ist kein Beweis dafür, dass alle Remote-Seiteneffekte gestoppt wurden. Verwenden Sie für langlebige Dienste verwaltete Omnitron-Jobs oder ein explizit umkehrbares Playbook.

## SSH-Zuständigkeit und ungewisse Effekte {#ssh-ownership-and-uncertain-effects}

Omnitron ist zuständig für Autorisierung, vertrauenswürdige Node-Identitäten, dauerhaften Operationszustand, Audit und Darstellung. Xec ist zuständig für SSH-Authentifizierung, Host-Verifizierung, Wiederverwendung von Verbindungen, Kanäle, SFTP, Forwarding und Abbruch. Anwendungen müssen die Xec-API und die öffentlichen Typen verwenden, anstatt deren Transport-Bibliothek zu importieren oder einen parallelen Verbindungspool hinzuzufügen.

Xec 0.12 unterscheidet `outcome-unknown` von einem bekannten Befehlsfehler: Der Verlust einer Antwort nach dem Dispatching beweist nicht, ob eine Operation ausgeführt wurde. Die Ausführungsgrenze verweigert eine automatische Wiederholung und stellt `recoverable: false` bereit. Prüfen Sie den Remote-Effekt oder gleichen Sie einen Operationsbeleg ab, bevor Sie einen expliziten Neuversuch starten. Eine SFTP-Unterbrechung kann ein unvollständiges Ziel hinterlassen; Upload-/Download-Helfer sind keine atomaren Deployment-Transaktionen. Das dauerhafte Operationsmodell von Omnitron muss diese Unterscheidung sowohl über die CLI als auch über die Console beibehalten.

Die [Release-Checkliste](./release-readiness.md) unterscheidet diesen verifizierten Quellkandidaten vom Verhalten der installierten Flotte. Die Veröffentlichung von Abhängigkeiten und die koordinierte Aktivierung bleiben getrennte Schritte. Bestehende Anwendungen benötigen keine direkte SSH-Transport-Abhängigkeit.

## Ressourcengrenzen {#resource-bounds}

| Ressource | Grenze |
| --- | --- |
| Schritte pro Definition | 32 |
| Aktive Läufe pro Daemon | 8 |
| Gleichzeitige Schritte pro Lauf | 4 |
| Quellcode pro Schritt | 128 KiB |
| Parameter | 64 skalare JSON-Werte, 16 KiB insgesamt |
| Aufbewahrtes stdout/stderr | 32 KiB pro Stream und Schritt |
| Verlaufsabfrage | Höchstens 200 Zusammenfassungen |

Die Persistierung der Ausgabe wird gedrosselt und abgewartet, wodurch Backpressure angewendet wird, anstatt unbegrenzte Datenbank-Schreibvorgänge zu starten. Der SSH-Stream von Xec berücksichtigt beschreibbare Backpressure und vermeidet eine zweite unbegrenzte Erfassung. Der Verlauf meldet Kürzungen explizit. Bekannte Parameter- und Zugangsdatenwerte sowie Private-Key-Blöcke werden geschwärzt; die Schwärzung erfolgt nach bestem Bemühen und ersetzt keine Secret-Isolierung.

Der Daemon stellt Laufzähler mit begrenzten Labels und Dauer-Histogramme über den bestehenden Titan-Metrikpfad bereit. Code, Benutzerparameter und Lauf-IDs sind keine Metrik-Labels. Siehe [Observability](./observability.md) zum Abfragen von Signalen und [Console-Zugriff](./access.md) für effektive Berechtigungen.
