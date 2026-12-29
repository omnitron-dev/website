---
id: "de/omnitron/automation"
slug: "/de/docs/omnitron/automation"
title: "Xec-Automatisierung"
description: "Begrenzte Xec-Pipelines über die Console und das CLI erstellen, prüfen, ausführen und inspizieren."
locale: "de"
canonicalId: "omnitron/automation"
canonicalSha256: "78ded28e7c82ea8e"
---

# Xec-Automatisierung {#xec-automation}

Verwenden Sie **Pipelines** in der Console, um eine Automatisierung zu erstellen, deren Quelle und Ziele zu prüfen, sie mit Parametern auszuführen und jeden Schritt zu inspizieren. Definitionen gehören zum Daemon. Seit 0.4.13 zeigt die Auswahl eines Projekts oder Stacks diejenigen Definitionen an, deren Release- oder Deployment-Schritte darauf abzielen. Läufe verwenden die bei der Zulassung erfassten Ziele. Der Omnitron-Workspace enthält reine Shell-Definitionen sowie ältere Läufe ohne aufgezeichnete Ziele. Das Backend prüft bei jeder Operation die Operator-Autorisierung. Das CLI ruft denselben `OmnitronPipelines`-Service auf. Omnitron ist für Autorität, persistenten Laufzustand und Darstellung zuständig; `@xec-sh/ops` für den Ausführungsgraphen, Wiederholungsversuche und Abbrüche; `@xec-sh/core` für die lokale und SSH-basierte Prozessausführung.

Dieser Executor ist für vertrauenswürdige Administratoren gedacht. Ein separater Kindprozess verhindert, dass ein Skript den JavaScript-Event-Loop des Daemons blockiert, stellt aber **keine** Sandbox für Dateisystem-, Netzwerk- oder Betriebssystemberechtigungen dar. Geben Sie einem nicht vertrauenswürdigen Agenten weder den lokalen Daemon-Socket noch Zugriff auf diesen Executor. Siehe das [Design der Agenten-Integration](./agents.md).

Seit Omnitron 0.4.15 ermöglicht Ihnen der Abhängigkeitseditor in der Console, Pipeline-Schritte zu verbinden und deren Vorgänger per Tastatur zu prüfen. Er speichert dieselben `dependsOn`-Kanten, die auch das CLI liest, und der Server prüft den Graphen vor dem Speichern. Akzeptanzkriterien für weitere Workflow-Operationen und dauerhafte Wartezustände finden Sie im [Workflow-Runtime-Vertrag](./workflow-runtime.md).

Für Ereignisse zum Speicherplatz, Schwellenwerte, lokale Benachrichtigungen und die Übergabe einer Aufgabe an ein Studio-Mitglied öffnen Sie **Flows**. Ein Flow kann eine Prüfung anfordern oder eine bereits genehmigte reine Release-Pipeline starten. [Ereignis-Flows](./flows.md)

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

Zu den weiteren spezialisierten Pipeline-Befehlen gehören
`omnitron pipeline physical-restore <verifyRunId> <project> <stack>` und
`omnitron pipeline qualify-recovery <verifier> <input>` für die Backup-Verifizierung
sowie die Qualifizierung der Migrationswiederherstellung.

`parameters.json` enthält ein JSON-Objekt, zum Beispiel `{"label":"candidate"}`. Bewahren Sie private Parameterdateien außerhalb der Versionskontrolle auf. Parameterwerte werden als Daten übertragen und in der Laufhistorie als `[provided]` dargestellt. Dadurch wird das absichtliche Ausgeben oder Kopieren eines Secrets jedoch nicht sicher.

Jeder Pipeline-Befehl unterstützt das globale Flag `--json` oder `OMNITRON_OUTPUT=json`. Erfolgreiche Anfragen geben ein einzelnes `{ok: true, data: ...}`-Objekt auf stdout aus; fehlgeschlagene Anfragen geben `{ok: false, error: ...}` auf stderr aus. Eine Statusabfrage für einen fehlgeschlagenen, abgebrochenen oder unterbrochenen Lauf liefert dennoch dessen Datensatz zurück, mit Exit-Code 1.

Um eine bestehende Automatisierung zu aktualisieren, ohne ihre Identität oder Laufhistorie zu ersetzen, prüfen Sie zunächst deren Definition und `revision` in `omnitron --json pipeline list` und führen Sie dann aus:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Die Aktualisierung vergleicht diese Revision innerhalb einer Datenbanktransaktion. Wenn ein anderer Bearbeiter die Definition geändert hat, schlägt das Speichern fehl, ohne dessen Änderungen zu überschreiben. Die Console sendet die beim Öffnen des Editors geladene Revision und behält bei einem Konflikt Ihren Entwurf bei. Öffnen Sie die aktuelle Definition erneut und führen Sie beide Änderungen zusammen, bevor Sie wieder speichern. Bevorzugen Sie IDs, wenn Namen mehrdeutig sind.

## Dauerhafte Anfragen {#durable-requests}

**Verfügbar ab Omnitron 0.4.13.**
Aktualisieren Sie den Controller und seine Clients gemeinsam, bevor Sie diese Befehle verwenden.
Die neuen Clients erfordern `prepareRun` und `startRun`; sie fallen nicht stillschweigend
auf den nicht-idempotenten Ausführungsendpunkt eines älteren Daemons zurück.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Verwenden Sie `omnitron pipeline start`, um eine gespeicherte Anfrage zuzulassen. Erzeugen und bewahren Sie die
UUID vor dem Versand auf. Die Vorbereitung speichert eine Anfrage im Status
`awaiting-review`, gebunden an die Definitionsrevision und ein privates, schlüsselgebundenes Commitment
zu ihren Parametern. Dabei werden keine Befehle ausgeführt und kein Worker belegt. Lesen Sie
`review.digest` aus diesem Datensatz, prüfen Sie die Definition und starten Sie anschließend dieselbe ID
mit diesem Digest und denselben Parametern. Parameterwerte werden erneut übergeben;
sie werden nicht in den Zulassungsdatensatz kopiert. Ein anderer Administrator kann sie
freigeben; die Quittung unterscheidet `triggeredBy` von `startedBy`.

Die Console verwendet dieselbe Abfolge: **Run → Prepare request → Run automation**.
Beim Schließen des Dialogs bleibt die ausstehende Anfrage in der Historie erhalten. Öffnen Sie sie erneut über
**Review request**, oder brechen Sie sie ab, ohne Arbeit zu starten. MCP stellt dieselben
Operationen `pipeline.prepare`, `pipeline.start` und `pipeline.status` bereit. Diese
bleiben administrative Werkzeuge und sind keine Sandbox für nicht vertrauenswürdige Agenten.

Eine bedingte Datenbankaktualisierung beansprucht eine Anfrage genau einmal. Wenn eine Antwort verloren geht, fragen Sie
ihre ID ab oder wiederholen Sie `start` mit demselben Digest und denselben Parametern. Eine abgeschlossene
Quittung bleibt auch nach einem Daemon-Neustart wiederherstellbar. Die Wiederholung einer Anfrage mit
einer anderen Pipeline, Revision oder einem anderen Parametersatz wird abgelehnt. Eine bearbeitete Definition
macht eine noch nicht gestartete Prüfung ungültig; bereiten Sie für die neue Definition eine neue Anfrage vor.

Registrierte Release-Projekte unterliegen einem Limit von zwei Läufen innerhalb des Acht-Läufe-Limits des Daemons.
Nicht bereichsgebundene Shell- und TypeScript-Pipelines teilen sich ein separates Budget von zwei Läufen.
Eine wartende Prüfung belegt keinen Slot, sodass ein anderes Projekt unabhängig abschließen kann.
Eine Kapazitätsablehnung belässt die ursprüngliche Anfrage im Prüfungsstatus; sie erzeugt
weder einen Ersatzbefehl noch reiht sie stillschweigend eine unbegrenzte Aufgabe in die Warteschlange ein.

## Unterbrochenen Graphen fortsetzen {#continue-an-interrupted-graph}

Omnitron bewahrt die exakt zugelassene Definition privat auf. Eine Änderung an der
bearbeitbaren Automatisierung verändert einen bestehenden Lauf nicht. Nach einer Unterbrechung:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` prüft Empfänger-Nachweise; `omnitron pipeline resume` setzt einen geprüften Checkpoint fort.
`recovery` listet `completed`-, `pending`- und `blocked`-Schritte auf. Lesen Sie vor dem Fortsetzen den aktuellen
`digest`. Bestätigte Schritte werden niemals erneut ausgeführt. Schritte ohne
persistierten Versanddatensatz laufen im bestehenden Xec-Graphen weiter. Begonnene Shell-,
TypeScript- und kompilierte Entry-Operationen mit unbekannten Auswirkungen blockieren die Fortsetzung;
es gibt keine unsichere Operation zum „Erfolg erzwingen“. Der Abgleich erfolgt am Empfänger nur lesend
und aktualisiert ausschließlich die lokalen Nachweise. Übergeben Sie die ursprünglichen Parameter;
das gespeicherte private Commitment lehnt abweichende Werte ab. Das Wiederholen desselben Resume-Vorgangs
gibt die bestehende Quittung zurück. Ein veralteter Checkpoint wird abgelehnt.

Die Console stellt **Inspect remote receipts** und **Continue remaining steps** in den
Laufdetails bereit. MCP verwendet `pipeline.reconcile` und `pipeline.resume` mit denselben
Prüf- und Autoritätskontrollen. Dies ist eine Wiederherstellung an Schrittgrenzen, keine Fortsetzung von
JavaScript-Stacks oder beliebigen Skripten mitten in der Ausführung. Die Definitionshistorie friert
kein beliebiges Arbeitsverzeichnis ein. Versiegelte Release-Schritte behalten ihre separate Payload-Verifizierung.
Die Deduplizierung endet, sobald die terminale Historie gelöscht wird.

## Remote-Deployment abgleichen {#reconcile-a-remote-deployment}

Ein Deployment-Schritt ruft den regulären Stack-Lebenszyklus des ProjectService auf, einschließlich
seiner Release-Prüfungen, Sperren und des Node-Transports. Beschaffen Sie sich den Release-Manifest-Digest
sowie eine Erhaltungsprüfung aus dem normalen Stack-Workflow, bevor Sie diesen Schritt speichern:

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

Ersetzen Sie beide Digest-Platzhalter durch geprüfte Werte. Das Ziel muss ein Remote-
oder Cluster-Stack sein. Überschreibungen von Shell, Umgebung, Arbeitsverzeichnis und Wiederholungsversuchen sind
unzulässig: Das native Deployment steuert diese Mechanismen selbst. Verwenden Sie den erweiterten JSON-Editor
oder `pipeline save`; der visuelle Editor behält das Ziel bei.

Vor dem Versand persistiert der Lauf seine erwartete Menge aus Node, Anwendung und Artefakt.
Nach einer verlorenen Antwort liest der Abgleich frische **verified-launch**-Quittungen
von jeder erwarteten Replik. Er prüft Producer- und Consumer-Releases, Manifest,
Artefakt, Nachweise des installierten Verzeichnisbaums sowie den Live-Anwendungszustand. Fehlende Repliken,
geänderte Platzierungen, modifizierte Payloads und unerreichbare Nodes bleiben unbestätigt.
Das ausgewählte Release und Dateien auf dem Datenträger allein können kein laufendes Deployment bestätigen.

Eine übereinstimmende Beobachtung hat die Basis `observed-target`: Das gewünschte Release läuft nun,
jedoch beweist dies nicht, welche Anfrage dessen Start ausgelöst hat oder ob beliebige
geschäftliche Auswirkungen erfolgreich waren. Der Abgleich führt niemals ein erneutes Deployment durch. Sobald jede Quittung
übereinstimmt, prüfen Sie den neuen Recovery-Digest und setzen abhängige Schritte fort. Ein Abbruch
stoppt spätere Schritte und wartet darauf, dass eine bereits versandte native Operation abgeschlossen wird;
er macht das Deployment nicht rückgängig. Controller-übergreifender Outbox-Versand, beliebiger
Connector-Abgleich und Exactly-Once-Geschäftseffekte bleiben außerhalb des Geltungsbereichs.

## Schritte und Ziele {#steps-and-targets}

| Feld | Bedeutung |
| --- | --- |
| `name` | Eindeutiger Graph-Schlüssel, 1–80 Buchstaben, Ziffern, `_`, `.` oder `-` |
| `kind` | Standardmäßig `shell`; `xec` für TypeScript; `release` für einen fixierten kompilierten Einstiegspunkt; `deploy` für einen geprüften Remote-Stack; `build-issuer` als Schritt 0 eines fixierten Build-Workflows (gefolgt von abhängigen lokalen `xec`-Schritten ohne Wiederholungsversuche) |
| `run` | Shell-Quellcode oder TypeScript-Skript; bei Release-/Deploy-Schritten nicht vorhanden |
| `target` | Release: Projekt, Stack, App, Artefakt und Einstiegspunkt; Deploy: Projekt, Stack, Release-ID, Manifest und Erhaltungsprüfung |
| `args` | Nur bei Release-Schritten: wörtliche Argumentzeichenketten |
| `cwd` | Vorhandenes Arbeitsverzeichnis; Modulimporte werden relativ dazu aufgelöst |
| `nodeId` | Registrierte Node-ID; Weglassen oder `local` wählt die lokale Maschine aus |
| `dependsOn` | Namen der Schritte, die zuerst abgeschlossen sein müssen |
| `timeout` | Zeitlimit des Schritts in Millisekunden; Standard fünf Minuten, maximal 24 Stunden |
| `retries` | Zusätzliche Versuche, 0–5; nur bei wiederholbaren Operationen verwenden |
| `env` | Explizite Umgebungseinträge |
| `condition` | Ein kleiner Parameterausdruck, z. B. `params.enabled` oder `params.stage == 'test'` |

Ein Xec-Skript erhält `params`, `$` für lokale Befehle und `$target` für das ausgewählte Ziel. TypeScript läuft in einem lokalen Kindprozess; die Auswahl eines Remote-Nodes verschiebt diesen Interpreter nicht auf den Node. Verwenden Sie `$target` für Remote-Befehle. Der Server löst SSH-Zugangsdaten aus der Node-Registry sowie dem Vault auf und erfordert einen vertrauenswürdigen Host-Schlüssel. Der Browser erhält niemals Zugangsdaten.

Shell-Schritte erhalten Parameter als `OMNITRON_PARAMS`-JSON. Eine Quelltextersetzung über `{{parameter}}` wird abgelehnt. Nicht unterstützte Bedingungen sowie Cron-/Webhook-Trigger werden abgelehnt statt stillschweigend ignoriert; dieses Release unterstützt manuelle Trigger. Xec validiert den vollständigen Abhängigkeitsgraphen, bevor ein Schritt ausgeführt wird.

Ab Omnitron 0.3.5 mit Xec Ops 0.11.4 erhalten SSH-Shell-Schritte ihre deklarierte Umgebung sowie `OMNITRON_PARAMS`. Lokale Callbacks können weiterhin die Controller-Umgebung lesen. Konfigurieren Sie Zugangsdaten und Pfade auf dem Node, dem sie gehören.

## Ein gepinntes Release ausführen {#execute-a-pinned-release}

Verwenden Sie `kind: 'release'`, wenn eine Operation einen kompilierten Bestandteil eines installierten Anwendungs-Releases ausführen muss. Die Definition pinnt ein Producer-Artefakt und einen paketrelativen Einstiegspunkt. Omnitron verifiziert die ausgewählte Installation und nutzt das Node des residenten Execution Owners über den bestehenden Xec-Executor. Die Definition enthält weder einen physischen Installationspfad noch einen Interpreterpfad.

Ein Aufrufer, der an seinem registrierten kompilierten Start-Einstiegspunkt läuft, kann die Producer-Identität über die öffentliche Runtime-API abrufen:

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

`artifact` erfasst `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` und `frameworkCommit`. Ein importiertes Artefakt behält seinen Producer bei; der Lauf zeichnet das ausgewählte Consumer-Release separat auf. Der Einstiegspunkt muss ein physischer kompilierter JavaScript-Bestandteil derselben verifizierten Closure sein. Argumente sind literale Array-Elemente; Parameter verbleiben als JSON in `OMNITRON_PARAMS`.

Bereiten Sie das Release über den regulären Stack-Lifecycle vor und wählen Sie es aus, bevor Sie die Pipeline zulassen. Die Zulassung prüft die Installation, Quellidentität, das ausgewählte Release, die Deklaration, die Umgebung sowie die native Owner-Bindung vor jedem Versuch erneut. Sie installiert oder bereitet kein fehlendes Artefakt vor, provisioniert keine Infrastruktur, ändert nicht die Release-Auswahl und startet die Anwendung nicht. Dieser Vertrag unterstützt lokale Stacks mit unabhängigem Ownership; Remote-Release-Targets werden abgelehnt. Während des Laufs bleibt der zugelassene Owner erhalten. Eine wiederholte vollständige Verifizierung kann bei großen Closures kostspielig sein.

Verwenden Sie die regulären Save-/Run-Befehle für Pipelines oder den erweiterten JSON-Editor der Console. Beim Speichern bleiben Target und Argumente erhalten. Ein Wechsel des Owners kann die verifizierte physische Installation ändern, ohne die logische Definition, ID oder Historie zu verändern; die Auswahl eines anderen Producers erfordert eine explizite, geprüfte Aktualisierung. Die Laufdetails zeigen pro Versuch Artefakt, Installationsbaum, ausführbare Datei, Target, Lebensdauer des nativen Owners, Prozess-ID und Umgebungs-Fingerprint an. Umgebungswerte werden nicht in diesen Nachweis kopiert.

Der Release-Schritt darf weder `PATH`, `NODE_OPTIONS` noch `NODE_PATH` setzen. Die verifizierte Anwendung stellt ihre reinen Ressourcen-Node-Optionen bereit. Geerbte oder deklarierte `LD_*`- und `DYLD_*`-Loader-Steuerungen werden abgelehnt; Linux-Bibliothekspfade werden ausschließlich aus der verifizierten Closure abgeleitet. `cwd` muss ein absolutes physisches Verzeichnis sein, und Anwendungsausgaben gehören außerhalb der unveränderlichen Installation.

## Prüfung und Autorisierung {#review-and-authority}

Jede öffentliche Pipeline-Methode erfordert `admin`. Der Aufruf revalidiert die menschliche Sitzung einschließlich ihrer aktuellen Konto-Rolle. Sensitive Mutationen müssen vor dem Wirksamwerden einen Audit-Intent schreiben; ein fehlgeschlagener Audit-Schreibvorgang lehnt die Operation ab. Der Owner-only-Unix-Socket bleibt eine vom Betriebssystem autorisierte administrative Schnittstelle.

Die Laufprüfung zeigt Quelle, Target-Name und -ID, Arbeitsverzeichnis, Abhängigkeiten, Wiederholungen, Bedingung und Umgebung an. Klappen Sie jeden Schritt vor der Zulassung auf.

Die Definition trägt eine SHA-256-`revision`. Die Console übermittelt die zur Prüfung angezeigte Revision; die CLI ruft die ausgewählte Definition unmittelbar vor der Zulassung ab. Direkte RPC- und MCP-Aufrufer müssen sowohl für die Ausführung als auch für Aktualisierungen `expectedRevision` angeben. Wenn sich Quelle, Targets, Umgebung oder andere gespeicherte Definitionsfelder geändert haben, schlägt die Zulassung fehl, bevor ein Lauf eingefügt wird. Dies ist eine optimistische Nebenläufigkeitskontrolle und kein separater Mehr-Augen-Freigabeworkflow.

Die schrittweise Historie erfasst einen Digest der zugelassenen Definition, die Target-ID, den Akteur, die Versuche, Zeitmessungen, das Ergebnis sowie begrenztes stdout/stderr. Neue Zulassungen bewahren die serialisierte Definition privat für die Wiederherstellung an Schrittgrenzen auf. Sie archivieren keine beliebigen Arbeitsverzeichnisse und lösen keine unbekannten externen Effekte auf.

## Bestehende Integrationen aktualisieren {#upgrading-existing-integrations}

Überprüfen Sie gespeicherte Definitionen und deren Aufrufer, wenn Sie den Pipeline-Vertrag aktualisieren:

- Schrittnamen sind stabile Bezeichner aus 1–80 Buchstaben, Ziffern, Unterstrichen, Punkten oder Bindestrichen. Aktualisieren Sie Abhängigkeitsreferenzen, wenn Sie einen Schritt umbenennen.
- Direkte RPC-Aufrufer rufen die Definition ab und übermitteln deren `revision` als `expectedRevision`. Verlangen Sie vor der Aktualisierung `conditionalUpdates: true` in dieser Antwort; ältere Daemons ignorieren zusätzliche Anfragefelder und können keine Aktualisierungsvorbedingung durchsetzen. Ein wiederkehrender Operator sollte die geprüfte Revision pinnen und nach einem Konflikt das Dispatching stoppen, bis der Operator die Änderung geprüft hat; eine neuere Definition darf nicht automatisch akzeptiert werden.
- Ersetzen Sie Quellcode-Interpolation durch Datenparameter und entfernen Sie nicht unterstützte Trigger-Deskriptoren. Bestehende externe Scheduler können weiterhin manuelle Läufe anstoßen.
- Neue release-gebundene Integrationen verwenden `kind: 'release'` und eine Producer-Artefaktidentität. Der Owner löst die physische ausführbare Datei auf. Bestehende Shell-Definitionen, die absolute Pfade oder generierte `PATH`-Werte vergleichen, benötigen einen separat geprüften Aufrufer und eine explizite bedingte Definitionsaktualisierung; dieser Framework-Vertrag schreibt sie nicht automatisch um.

Validieren Sie die aktualisierten Definitionen, bevor Sie das wiederkehrende Dispatching aktivieren. Die erneute Registrierung einer Definition ist von der Ausführung ihrer Deployment- oder Veröffentlichungsschritte getrennt.

Eine gepinnte wiederkehrende Anwendung pinnt nicht automatisch die von Shell-Schritten gestarteten Programme. Paketieren Sie Einmal-Einstiegspunkte zusammen mit der Anwendung und verwenden Sie für diese kompilierten Bestandteile ein Release-Target. Halten Sie veränderliche Datenverzeichnisse getrennt. Der Dispatcher muss das geprüfte Target, die Argumente, die Umgebung und die Revision verlangen. Der Wechsel zu einem anderen Producer erfordert eine explizite bedingte Definitionsaktualisierung; er darf weder stillschweigend eine geänderte Pipeline akzeptieren noch während eines Produktionslaufs ein Hilfsprogramm aus einem Entwicklungs-Checkout kompilieren.

## Fortschritt und Fehlerbehandlung {#progress-and-failure}

Die Console zeigt den Status einzelner Schritte, die verstrichene Zeit, die Anzahl der Versuche, Exit-Codes und Ausgaben an. Öffnen Sie einen Lauf für Details; die Historientabelle ruft Zusammenfassungen ab, ohne die Ausgaben jedes Laufs herunterzuladen. Eine fehlgeschlagene Aktualisierung wird als veralteter Datenstand angezeigt. Bei schmalen Fenstern nutzen die Details den gesamten Viewport, und langer Code bzw. lange Ausgaben bleiben innerhalb ihres Scrollbereichs.

`omnitron pipeline cancel <run-id>` zeichnet zunächst `cancelling` auf, signalisiert laufende Arbeiten und wartet die Beendigung des Executors ab, bevor ein Endzustand zurückgegeben wird. Abhängige Schritte starten nach einem Abbruch nicht mehr. Ein Daemon-Neustart markiert unvollständige Läufe als `interrupted`; Operationen werden niemals automatisch erneut ausgeführt. Prüfen Sie externe Effekte, bevor Sie einen unterbrochenen Lauf wiederholen.

Release-Versuche bewahren Ausführungsnachweise mit dem Status `prepared`, `started`, `completed` oder `unconfirmed` auf. Hat die Ausführung begonnen, lassen sich jedoch ihre Bindung oder ihr dauerhafter Abschluss nicht bestätigen, erhält der Versuch den Status `unconfirmed` und automatische Wiederholungen werden abgelehnt. Die Wiederherstellung markiert unvollständige prepared-/started-Versuche als unconfirmed, während abgeschlossene Versuche erhalten bleiben. Eine fehlende Startbestätigung beweist nicht, dass kein Effekt eingetreten ist. Prüfen Sie die Auswirkungen, bevor Sie die Ausführung explizit erneut starten. Der Owner-Nachweis ist eine Beobachtung, kein Betriebssystem-Prozess-Lease und kein Versprechen einer Exactly-Once-Ausführung.

Lokale Prozessgruppen und Xec-SSH-Kanäle nehmen am Abbruch teil. Ein Befehl, der einen Remote-Prozess absichtlich abkoppelt, kann seinen SSH-Kanal überdauern; das Schließen des Kanals ist kein Beweis dafür, dass jeder Remote-Seiteneffekt gestoppt wurde. Verwenden Sie für langlebige Dienste verwaltete Omnitron-Jobs oder ein explizit reversibles Playbook.

## SSH-Ownership und ungewisse Effekte {#ssh-ownership-and-uncertain-effects}

Omnitron ist zuständig für Autorisierung, vertrauenswürdige Node-Identitäten, dauerhaften Operationsstatus, Audit und Darstellung. Xec ist zuständig für SSH-Authentifizierung, Host-Verifizierung, Wiederverwendung von Verbindungen, Kanäle, SFTP, Weiterleitung und Abbruch. Anwendungen müssen die Xec-API und öffentliche Typen verwenden, anstatt deren Transportbibliothek zu importieren oder einen parallelen Connection-Pool hinzuzufügen.

Xec 0.12 unterscheidet `outcome-unknown` von einem bekannten Befehlsfehler: Der Verlust einer Antwort nach dem Versand beweist nicht, ob eine Operation ausgeführt wurde. Die Ausführungsgrenze verweigert eine automatische Wiederholung und stellt `recoverable: false` bereit. Prüfen Sie den Remote-Effekt oder gleichen Sie einen Operationsbeleg ab, bevor Sie einen expliziten Neuversuch starten. Eine SFTP-Unterbrechung kann ein unvollständiges Ziel hinterlassen; Upload-/Download-Hilfsfunktionen sind keine atomaren Deployment-Transaktionen. Das dauerhafte Operationsmodell von Omnitron muss diese Unterscheidung sowohl über die CLI als auch über die Console beibehalten.

Die [Release-Checkliste](./release-readiness.md) unterscheidet diesen verifizierten Quellkandidaten vom Verhalten der installierten Flotte. Die Veröffentlichung von Abhängigkeiten und die koordinierte Aktivierung bleiben getrennte Schritte. Bestehende Anwendungen benötigen keine direkte Abhängigkeit vom SSH-Transport.

## Ressourcengrenzen {#resource-bounds}

| Ressource | Grenze |
| --- | --- |
| Schritte pro Definition | 32 |
| Aktive Läufe pro Daemon | 8 |
| Gleichzeitige Schritte pro Lauf | 4 |
| Quellcode pro Schritt | 128 KiB |
| Parameter | 64 skalare JSON-Werte, insgesamt 16 KiB |
| Aufbewahrtes stdout/stderr | 32 KiB pro Stream und Schritt |
| Historienanfrage | Höchstens 200 Zusammenfassungen |

Die Persistierung der Ausgaben wird gedrosselt und abgewartet, wodurch Backpressure ausgeübt wird, anstatt unbegrenzte Datenbank-Schreibvorgänge zu starten. Der SSH-Stream von Xec berücksichtigt beschreibbaren Backpressure und vermeidet eine zweite unbegrenzte Erfassung. Die Historie meldet Kürzungen explizit. Bekannte Parameter-/Zugangsdatenwerte und Private-Key-Blöcke werden geschwärzt; die Schwärzung erfolgt nach bestem Wissen und ersetzt keine Secret-Isolation.

Der Daemon stellt Laufzähler und Dauer-Histogramme mit begrenzten Labels über den bestehenden Titan-Metrikpfad bereit. Code, Benutzerparameter und Lauf-IDs sind keine Metrik-Labels. Informationen zum Abfragen von Signalen finden Sie unter [Observability](./observability.md) und zu effektiven Berechtigungen unter [Console-Zugriff](./access.md).
