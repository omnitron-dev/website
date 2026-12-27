---
id: "de/omnitron/automation"
slug: "/de/docs/omnitron/automation"
title: "Xec-Automatisierung"
description: "Erstellen, prüfen, ausführen und inspizieren Sie begrenzte Xec-Pipelines über die Console und die CLI."
locale: "de"
canonicalId: "omnitron/automation"
canonicalSha256: "441c5a8af56832b5"
---

# Xec-Automatisierung {#xec-automation}

Verwenden Sie **Pipelines** in der Console, um eine Automatisierung zu erstellen, deren Quelle und Ziele zu prüfen, sie mit Parametern auszuführen und jeden einzelnen Schritt zu inspizieren. Definitionen gehören zum Daemon. Seit Version 0.4.13 zeigt die Auswahl eines Projekts oder Stacks Definitionen an, deren Release- oder Deployment-Schritte darauf abzielen. Ausführungen verwenden die bei der Zulassung erfassten Ziele. Der Omnitron-Workspace enthält reine Shell-Definitionen sowie ältere Ausführungen ohne aufgezeichnete Ziele. Das Backend prüft bei jedem Vorgang die Operator-Autorisierung. Die CLI ruft denselben `OmnitronPipelines`-Service auf. Omnitron ist für Autorisierung, persistenten Ausführungsstatus und Darstellung zuständig; `@xec-sh/ops` übernimmt den Ausführungsgraphen, Wiederholungsversuche und den Abbruch; `@xec-sh/core` übernimmt die lokale und SSH-Prozessausführung.

Dieser Executor ist für vertrauenswürdige Administratoren bestimmt. Ein separater Kindprozess verhindert, dass ein Skript den JavaScript-Event-Loop des Daemons blockiert, führt jedoch **kein** Sandboxing von Dateisystem, Netzwerk oder Betriebssystemrechten durch. Geben Sie einem nicht vertrauenswürdigen Agenten niemals Zugriff auf den lokalen Daemon-Socket oder diesen Executor. Siehe das [Design der Agenten-Integration](./agents.md).

In Omnitron 0.4.15 ermöglicht der Abhängigkeitseditor der Console das Verbinden von Pipeline-Schritten und das Überprüfen ihrer Vorgänger über die Tastatur. Er speichert dieselben `dependsOn`-Kanten, die auch die CLI liest, und der Server prüft den Graphen vor dem Speichern. Akzeptanzkriterien für zusätzliche Workflow-Operationen und dauerhafte Wartezeiten finden Sie im [Workflow-Runtime-Vertrag](./workflow-runtime.md).

Für Speicherplatz-Ereignisse, Schwellenwerte, lokale Benachrichtigungen und das Übergeben einer Aufgabe an ein Studio-Mitglied öffnen Sie **Flows**. Ein Flow kann eine Überprüfung anfordern oder eine bereits genehmigte reine Release-Pipeline starten. [Ereignis-Flows](./flows.md)

## Erste Automatisierung {#first-automation}

Speichern Sie dies als `inspect.json` und ersetzen Sie das Arbeitsverzeichnis durch ein vorhandenes Projektverzeichnis:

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
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json
omnitron pipeline cancel <run-id>
```

`parameters.json` enthält ein JSON-Objekt, zum Beispiel `{"label":"candidate"}`. Halten Sie private Parameterdateien außerhalb der Versionskontrolle. Parameterwerte werden als Daten übertragen und in der Ausführungshistorie als `[provided]` dargestellt. Dies macht das absichtliche Ausgeben oder Kopieren eines Secrets jedoch nicht sicher.

Jeder Pipeline-Befehl unterstützt das globale Flag `--json` oder `OMNITRON_OUTPUT=json`. Erfolgreiche Anfragen geben ein einzelnes `{ok: true, data: ...}`-Objekt auf stdout aus; fehlgeschlagene Anfragen geben `{ok: false, error: ...}` auf stderr aus. Eine Statusabfrage für eine fehlgeschlagene, abgebrochene oder unterbrochene Ausführung gibt dennoch deren Datensatz zurück, mit Exit-Code 1.

Um eine vorhandene Automatisierung zu aktualisieren, ohne ihre Identität oder Ausführungshistorie zu ersetzen, prüfen Sie zunächst ihre Definition und `revision` in `omnitron --json pipeline list` und führen Sie dann aus:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Die Aktualisierung vergleicht diese Revision innerhalb einer Datenbanktransaktion. Hat ein anderer Bearbeiter die Definition geändert, schlägt das Speichern fehl, ohne dessen Arbeit zu überschreiben. Die Console sendet die beim Öffnen des Editors geladene Revision und behält bei einem Konflikt Ihren Entwurf bei. Öffnen Sie die aktuelle Definition erneut und führen Sie beide Änderungen zusammen, bevor Sie erneut speichern. Bevorzugen Sie IDs, wenn Namen mehrdeutig sind.

## Dauerhafte Anfragen {#durable-requests}

**Verfügbar ab Omnitron 0.4.13.**
Aktualisieren Sie den Controller und seine Clients gemeinsam, bevor Sie diese Befehle verwenden. Die neuen Clients erfordern `prepareRun` und `startRun`; sie fallen nicht stillschweigend auf den nicht-idempotenten Ausführungsendpunkt eines älteren Daemons zurück.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Verwenden Sie `omnitron pipeline start`, um eine gespeicherte Anfrage zuzulassen. Generieren und bewahren Sie die UUID vor dem Versand auf. Die Vorbereitung speichert eine Anfrage im Status `awaiting-review`, gebunden an die Definitionsrevision und ein privates, mit Schlüssel versehenes Commitment auf ihre Parameter. Sie führt keine Befehle aus und belegt keinen Worker. Lesen Sie `review.digest` aus diesem Datensatz aus, prüfen Sie die Definition und starten Sie anschließend dieselbe ID mit diesem Digest und denselben Parametern. Parameterwerte werden erneut angegeben; sie werden nicht in den Zulassungsdatensatz kopiert. Ein anderer Administrator darf sie genehmigen; die Quittung unterscheidet `triggeredBy` von `startedBy`.

Die Console verwendet dieselbe Abfolge: **Run → Prepare request → Run automation**. Durch Schließen des Dialogs bleibt die ausstehende Anfrage in der Historie erhalten. Öffnen Sie sie erneut über **Review request**, oder brechen Sie sie ab, ohne Arbeit zu starten. MCP stellt dieselben Operationen `pipeline.prepare`, `pipeline.start` und `pipeline.status` bereit. Diese bleiben administrative Werkzeuge und sind keine Sandbox für nicht vertrauenswürdige Agenten.

Eine bedingte Datenbankaktualisierung beansprucht eine Anfrage genau einmal. Geht eine Antwort verloren, fragen Sie die ID ab oder wiederholen Sie `start` mit demselben Digest und denselben Parametern. Eine abgeschlossene Quittung bleibt auch nach einem Neustart des Daemons abrufbar. Das Wiederholen einer Anfrage mit einer anderen Pipeline, Revision oder einem anderen Parametersatz wird abgelehnt. Eine bearbeitete Definition macht eine noch nicht gestartete Prüfung ungültig; bereiten Sie eine neue Anfrage für die neue Definition vor.

Registrierte Release-Projekte haben ein Limit von zwei Ausführungen innerhalb des Acht-Ausführungen-Limits des Daemons. Ungebundene Shell- und TypeScript-Pipelines teilen sich ein separates Budget von zwei Ausführungen. Eine wartende Prüfung belegt keinen Slot, sodass ein anderes Projekt unabhängig fertiggestellt werden kann. Eine Ablehnung wegen Kapazitätsmangels belässt die ursprüngliche Anfrage im Status „awaiting-review“; sie erstellt keinen Ersatzbefehl und reiht nicht stillschweigend eine unbegrenzte Aufgabe ein.

## Unterbrochenen Graphen fortsetzen {#continue-an-interrupted-graph}

Der Entwicklungszweig `main` bewahrt die exakte zugelassene Definition privat auf. Eine Änderung der bearbeitbaren Automatisierung ändert keine bestehende Ausführung. Nach einer Unterbrechung:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` prüft die Nachweise beim Empfänger; `omnitron pipeline resume` setzt einen geprüften Checkpoint fort. `recovery` listet `completed`, `pending` und `blocked` Schritte auf. Lesen Sie vor dem Fortsetzen den aktuellen `digest` aus. Bestätigte Schritte werden niemals erneut ausgeführt. Schritte ohne persistierten Dispatch-Datensatz werden im bestehenden Xec-Graphen fortgesetzt. Gestartete Shell-, TypeScript- und Compiled-Entry-Operationen mit unbekannten Auswirkungen blockieren die Fortsetzung; es gibt keine unsichere Operation zum „Erzwingen eines Erfolgs“. Der Abgleich ist auf Empfängerseite schreibgeschützt und aktualisiert nur die lokalen Nachweise. Geben Sie die ursprünglichen Parameter an; das gespeicherte private Commitment lehnt abweichende Werte ab. Das Wiederholen derselben Fortsetzung gibt die vorhandene Quittung zurück. Ein veralteter Checkpoint wird abgelehnt.

Die Console bietet in den Ausführungsdetails **Inspect remote receipts** und **Continue remaining steps** an. MCP verwendet `pipeline.reconcile` und `pipeline.resume` mit denselben Prüf- und Berechtigungskontrollen. Dies ist eine Wiederherstellung an Schrittgrenzen, keine Fortsetzung von JavaScript-Stacks oder beliebigen Skripten mitten in der Ausführung. Die Definitionshistorie friert kein beliebiges Arbeitsverzeichnis ein. Versiegelte Release-Schritte behalten ihre separate Payload-Verifizierung bei. Die Deduplizierung endet, wenn die terminale Historie gelöscht wird.

## Remote-Deployment abgleichen {#reconcile-a-remote-deployment}

Ein Deployment-Schritt ruft den regulären ProjectService-Stack-Lifecycle auf, einschließlich dessen Release-Prüfungen, Sperren und Node-Transport. Beschaffen Sie vor dem Speichern dieses Schritts den Release-Manifest-Digest und eine Preservation-Prüfung aus dem normalen Stack-Workflow:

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

Ersetzen Sie beide Digest-Platzhalter durch geprüfte Werte. Das Ziel muss ein Remote- oder Cluster-Stack sein. Überschreibungen von Shell, Umgebung, Arbeitsverzeichnis und Wiederholungsversuchen sind untersagt: Das native Deployment besitzt diese Mechanismen. Verwenden Sie den Advanced-JSON-Editor oder `pipeline save`; der visuelle Editor behält das Ziel bei.

Vor dem Versand persistiert die Ausführung ihre erwartete Node-/Anwendungs-/Artefakt-Menge. Nach einer verlorenen Antwort liest der Abgleich frische **verified-launch**-Quittungen von jeder erwarteten Replica. Er prüft Producer- und Consumer-Releases, Manifest, Artefakt, Nachweise des installierten Verzeichnisbaums sowie den Live-Anwendungszustand. Fehlende Replicas, geänderte Platzierungen, modifizierte Payloads und unerreichbare Nodes bleiben unbestätigt. Das ausgewählte Release und Dateien auf der Festplatte allein können ein laufendes Deployment nicht bestätigen.

Eine übereinstimmende Beobachtung hat die Basis `observed-target`: Das gewünschte Release läuft nun, dies beweist jedoch nicht, welche Anfrage dessen Start ausgelöst hat oder dass beliebige fachliche Auswirkungen erfolgreich waren. Der Abgleich führt niemals ein erneutes Deployment durch. Sobald jede Quittung übereinstimmt, prüfen Sie den neuen Recovery-Digest und setzen abhängige Schritte fort. Ein Abbruch stoppt nachfolgende Schritte und wartet darauf, dass eine bereits versandte native Operation abgeschlossen wird; er macht das Deployment nicht rückgängig. Controller-übergreifender Outbox-Versand, beliebiger Connector-Abgleich und Exactly-Once-Geschäftseffekte bleiben außerhalb des Geltungsbereichs.

## Schritte und Ziele {#steps-and-targets}

| Feld | Bedeutung |
| --- | --- |
| `name` | Eindeutiger Graph-Schlüssel, 1–80 Buchstaben, Ziffern, `_`, `.` oder `-` |
| `kind` | Standardmäßig `shell`; `xec` für TypeScript; `release` für einen fixierten kompilierten Einstiegspunkt; `deploy` für einen geprüften Remote-Stack |
| `run` | Shell-Quellcode oder TypeScript-Skript; entfällt bei Release-/Deploy-Schritten |
| `target` | Release: Projekt, Stack, App, Artefakt und Einstiegspunkt; Deploy: Projekt, Stack, Release-ID, Manifest und Preservation-Prüfung |
| `args` | Nur bei Release-Schritten: literale Argument-Strings |
| `cwd` | Vorhandenes Arbeitsverzeichnis; Modulimporte werden relativ dazu aufgelöst |
| `nodeId` | Registrierte Node-ID; Weglassen oder `local` wählt den lokalen Rechner |
| `dependsOn` | Namen der Schritte, die zuerst abgeschlossen sein müssen |
| `timeout` | Schritt-Frist in Millisekunden; Standard fünf Minuten, maximal 24 Stunden |
| `retries` | Zusätzliche Versuche, 0–5; nur bei wiederholbaren Operationen verwenden |
| `env` | Explizite Umgebungsvariablen |
| `condition` | Ein kleiner Parameterausdruck, wie `params.enabled` oder `params.stage == 'test'` |

Ein Xec-Skript erhält `params`, `$` für lokale Befehle und `$target` für das ausgewählte Ziel. TypeScript läuft in einem lokalen Kindprozess; die Auswahl eines Remote-Nodes verschiebt diesen Interpreter nicht auf den Node. Verwenden Sie `$target` für Remote-Befehle. Der Server löst SSH-Zugangsdaten aus der Node-Registry und dem Vault auf und erfordert einen vertrauenswürdigen Host-Schlüssel. Der Browser erhält niemals Zugangsdaten.

Shell-Schritte erhalten Parameter als `OMNITRON_PARAMS`-JSON. Die Quellcode-Substitution `{{parameter}}` wird abgelehnt. Nicht unterstützte Bedingungen sowie Cron-/Webhook-Trigger werden abgelehnt statt stillschweigend ignoriert; dieses Release unterstützt manuelle Trigger. Xec validiert den vollständigen Abhängigkeitsgraphen, bevor ein Schritt ausgeführt wird.

Ab Omnitron 0.3.5 mit Xec Ops 0.11.4 erhalten SSH-Shell-Schritte ihre deklarierte Umgebung sowie `OMNITRON_PARAMS`. Lokale Callbacks können weiterhin die Controller-Umgebung lesen. Konfigurieren Sie Zugangsdaten und Pfade auf dem Node, dem sie gehören.

## Ein gepinntes Release ausführen {#execute-a-pinned-release}

Verwenden Sie `kind: 'release'`, wenn eine Operation einen kompilierten Bestandteil eines installierten Anwendungs-Releases ausführen muss. Die Definition pinnt ein Producer-Artifact und einen paketrelativen Einstiegspunkt. Omnitron verifiziert die ausgewählte Installation und nutzt die Node-Runtime des residenten Execution-Owners über den bestehenden Xec-Executor. Die Definition enthält weder einen physischen Installationspfad noch einen Interpreter-Pfad.

Ein Aufrufer, der an seinem registrierten kompilierten Starteinstiegspunkt ausgeführt wird, kann die Producer-Identität über die öffentliche Runtime-API abrufen:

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

`artifact` erfasst `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` und `frameworkCommit`. Ein importiertes Artifact behält seinen Producer bei; der Lauf erfasst das ausgewählte Consumer-Release separat. Der Einstiegspunkt muss ein physischer kompilierter JavaScript-Bestandteil derselben verifizierten Closure sein. Argumente sind literale Array-Elemente; Parameter verbleiben als JSON in `OMNITRON_PARAMS`.

Bereiten Sie das Release über den regulären Stack-Lifecycle vor und wählen Sie es aus, bevor Sie die Pipeline zulassen. Die Zulassungsprüfung überprüft Installation, Quellidentität, ausgewähltes Release, Deklaration, Umgebung und das native Owner-Binding vor jedem Versuch erneut. Sie installiert oder bereitet kein fehlendes Artifact vor, stellt keine Infrastruktur bereit, ändert keine Release-Auswahl und startet nicht die Anwendung. Dieser Vertrag unterstützt lokale Stacks mit unabhängiger Eigentümerschaft; Remote-Release-Targets werden abgelehnt. Der zugelassene Owner bleibt während des gesamten Laufs erhalten. Eine wiederholte vollständige Verifizierung kann bei großen Closures rechenintensiv sein.

Verwenden Sie die regulären Befehle zum Speichern und Ausführen von Pipelines oder den erweiterten JSON-Editor der Console. Beim Speichern bleiben Target und Argumente erhalten. Ein Wechsel des Owners kann die verifizierte physische Installation ändern, ohne die logische Definition, ID oder Historie zu verändern; die Auswahl eines anderen Producers erfordert hingegen ein explizit überprüftes Update. Die Laufdetails zeigen pro Versuch Artifact, installierten Dateibaum, ausführbare Datei, Target, Lebensdauer des nativen Owners, Prozess-ID und den Umgebungs-Fingerprint an. Umgebungswerte werden nicht in diesen Nachweis kopiert.

Der Release-Schritt darf `PATH`, `NODE_OPTIONS` oder `NODE_PATH` nicht setzen. Die verifizierte Anwendung stellt ihre rein ressourcenbezogenen Node-Optionen selbst bereit. Vererbte oder deklarierte `LD_*`- und `DYLD_*`-Loader-Steuerungen werden abgelehnt; Linux-Bibliothekspfade werden ausschließlich aus der verifizierten Closure abgeleitet. `cwd` muss ein absolutes physisches Verzeichnis sein, und Anwendungsausgaben gehören außerhalb der unveränderlichen Installation abgelegt.

## Überprüfung und Berechtigung {#review-and-authority}

Jede öffentliche Pipeline-Methode erfordert `admin`. Beim Aufruf wird die menschliche Sitzung einschließlich ihrer aktuellen Konto-Rolle erneut validiert. Sensitive Mutationen müssen vor dem Wirksamwerden einen Audit-Intent schreiben; ein fehlgeschlagener Audit-Schreibvorgang lehnt die Operation ab. Der nur für den Owner zugängliche Unix-Socket bleibt eine vom Betriebssystem autorisierte administrative Schnittstelle.

Die Lauf-Überprüfung zeigt Quelle, Target-Name und -ID, Arbeitsverzeichnis, Abhängigkeiten, Wiederholungsversuche, Bedingung und Umgebung an. Klappen Sie jeden Schritt vor der Zulassung auf.

Die Definition trägt eine SHA-256-`revision`. Die Console übermittelt die zur Überprüfung angezeigte Revision; die CLI ruft die ausgewählte Definition unmittelbar vor der Zulassung ab. Direkte RPC- und MCP-Aufrufer müssen sowohl bei der Ausführung als auch bei Aktualisierungen `expectedRevision` angeben. Wenn sich Quelle, Targets, Umgebung oder andere gespeicherte Definitionsfelder geändert haben, schlägt die Zulassung fehl, bevor ein Lauf eingefügt wird. Hierbei handelt es sich um optimistische Nebenläufigkeitskontrolle, nicht um einen separaten Mehr-Augen-Freigabeworkflow.

Die schrittweise Historie protokolliert einen Digest der zugelassenen Definition, die Target-ID, den Akteur, die Versuche, Zeitstempel, das Ergebnis sowie begrenztes stdout/stderr. Neue Zulassungen bewahren die serialisierte Definition intern für eine Wiederherstellung an Schrittgrenzen auf. Sie archivieren weder beliebige Arbeitsverzeichnisse noch klären sie unbekannte externe Auswirkungen.

## Bestehende Integrationen aktualisieren {#upgrading-existing-integrations}

Überprüfen Sie gespeicherte Definitionen und deren Aufrufer, wenn Sie den Pipeline-Vertrag aktualisieren:

- Schrittnamen sind stabile Bezeichner aus 1–80 Buchstaben, Ziffern, Unterstrichen, Punkten oder Bindestrichen. Aktualisieren Sie Abhängigkeitsreferenzen, wenn Sie einen Schritt umbenennen.
- Direkte RPC-Aufrufer rufen die Definition ab und übermitteln deren `revision` als `expectedRevision`. Verlangen Sie vor der Aktualisierung `conditionalUpdates: true` in dieser Antwort; ältere Daemons ignorieren zusätzliche Anfragefelder und können keine Aktualisierungsvorbedingung erzwingen. Ein wiederkehrender Operator sollte die überprüfte Revision pinnen und das Dispatching nach einem Konflikt stoppen, bis der Operator die Änderung überprüft hat; er darf eine neuere Definition nicht automatisch akzeptieren.
- Ersetzen Sie Quellcode-Interpolation durch Datenparameter und entfernen Sie nicht unterstützte Trigger-Deskriptoren. Bestehende externe Scheduler können weiterhin manuelle Läufe auslösen.
- Neue Release-gebundene Integrationen verwenden `kind: 'release'` und eine Producer-Artifact-Identität. Der Owner löst die physische ausführbare Datei auf. Bestehende Shell-Definitionen, die absolute Pfade oder generierte `PATH`-Werte vergleichen, erfordern einen separat überprüften Aufrufer und eine explizite bedingte Aktualisierung der Definition; dieser Framework-Vertrag schreibt sie nicht automatisch um.

Validieren Sie die aktualisierten Definitionen, bevor Sie wiederkehrendes Dispatching aktivieren. Die erneute Registrierung einer Definition ist von der Ausführung ihrer Deployment- oder Veröffentlichungsschritte getrennt.

Eine gepinnte wiederkehrende Anwendung pinnt nicht automatisch die Programme, die von Shell-Schritten gestartet werden. Paketieren Sie Einmal-Einstiegspunkte zusammen mit der Anwendung und verwenden Sie für diese kompilierten Bestandteile ein Release-Target. Halten Sie veränderliche Datenverzeichnisse getrennt. Der Dispatcher muss das überprüfte Target, die Argumente, die Umgebung und die Revision zwingend voraussetzen. Der Wechsel zu einem anderen Producer erfordert eine explizite bedingte Aktualisierung der Definition; es darf weder eine geänderte Pipeline stillschweigend akzeptiert noch ein Hilfsprogramm während eines Produktionslaufs aus einem Entwicklungs-Checkout kompiliert werden.

## Fortschritt und Fehlerbehandlung {#progress-and-failure}

Die Console zeigt einzelne Schrittstatus, verstrichene Zeit, Anzahl der Versuche, Exit-Codes und Ausgaben an. Öffnen Sie einen Lauf für Details; die Historientabelle lädt Zusammenfassungen, ohne die Ausgabe jedes Laufs herunterzuladen. Eine fehlgeschlagene Aktualisierung wird als veraltete Daten gekennzeichnet angezeigt. In schmalen Fenstern nutzen Details den gesamten Viewport, und langer Code beziehungsweise lange Ausgaben bleiben innerhalb ihres Scrollbereichs.

`omnitron pipeline cancel <run-id>` zeichnet zunächst `cancelling` auf, signalisiert laufende Aufgaben und wartet auf die Beendigung des Executors, bevor ein Endzustand zurückgegeben wird. Abhängige Schritte starten nach dem Abbruch nicht mehr. Ein Daemon-Neustart markiert unvollendete Läufe als `interrupted`; er wiederholt Operationen niemals automatisch. Überprüfen Sie externe Auswirkungen, bevor Sie einen unterbrochenen Lauf erneut versuchen.

Release-Versuche speichern Ausführungsnachweise als `prepared`, `started`, `completed` oder `unconfirmed`. Wenn die Ausführung begonnen hat, ihr Binding oder ihr dauerhafter Abschluss jedoch nicht bestätigt werden kann, erhält der Versuch den Status `unconfirmed` und automatische Wiederholungen werden abgelehnt. Bei der Wiederherstellung werden unvollendete Versuche mit Status `prepared`/`started` als `unconfirmed` markiert, während abgeschlossene Versuche erhalten bleiben. Eine fehlende Startbestätigung beweist nicht, dass keine Auswirkung eingetreten ist. Prüfen Sie mögliche Auswirkungen, bevor Sie den Lauf explizit erneut starten. Der Owner-Nachweis ist eine Beobachtung, kein Betriebssystem-Prozess-Lease und kein Versprechen einer Exactly-once-Ausführung.

Lokale Prozessgruppen und Xec-SSH-Kanäle nehmen am Abbruch teil. Ein Befehl, der bewusst einen Remote-Prozess ablöst, kann seinen SSH-Kanal überleben; das Schließen des Kanals ist kein Beweis dafür, dass jeder Remote-Seiteneffekt gestoppt wurde. Verwenden Sie verwaltete Omnitron-Jobs oder ein explizit umkehrbares Playbook für langlebige Dienste.

## SSH-Zuständigkeit und ungewisse Auswirkungen {#ssh-ownership-and-uncertain-effects}

Omnitron ist zuständig für Autorisierung, vertrauenswürdige Node-Identitäten, dauerhaften Operationsstatus, Audit und Darstellung. Xec ist zuständig für SSH-Authentifizierung, Host-Verifizierung, Wiederverwendung von Verbindungen, Kanäle, SFTP, Forwarding und Abbruch. Anwendungen müssen die Xec-API und die öffentlichen Typen verwenden, anstatt die Transportbibliothek zu importieren oder einen parallelen Verbindungspool hinzuzufügen.

Xec 0.12 unterscheidet `outcome-unknown` von einem bekannten Befehlsfehler: Der Verlust einer Antwort nach dem Versand beweist nicht, ob eine Operation ausgeführt wurde. Die Ausführungsgrenze verweigert eine automatische Wiederholung und gibt `recoverable: false` zurück. Überprüfen Sie die Remote-Auswirkung oder gleichen Sie eine Operationsquittung ab, bevor Sie einen expliziten Neuversuch starten. Eine SFTP-Unterbrechung kann ein unvollständiges Ziel hinterlassen; Upload-/Download-Helfer sind keine atomaren Deployment-Transaktionen. Das dauerhafte Operationsmodell von Omnitron muss diese Unterscheidung sowohl in der CLI als auch in der Console beibehalten.

Die [Release-Checkliste](./release-readiness.md) unterscheidet diesen verifizierten Quellkandidaten vom Verhalten der installierten Flotte. Die Veröffentlichung von Abhängigkeiten und die koordinierte Aktivierung bleiben getrennte Schritte. Bestehende Anwendungen benötigen keine direkte Abhängigkeit auf den SSH-Transport.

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

Die Persistierung von Ausgaben wird gedrosselt und abgewartet, sodass Gegendruck (Backpressure) entsteht, anstatt unbegrenzte Datenbank-Schreibvorgänge zu starten. Der SSH-Stream von Xec berücksichtigt beschreibbaren Backpressure und vermeidet eine zweite unbegrenzte Erfassung. Die Historie meldet Kürzungen explizit. Bekannte Parameter-/Zugangsdatenwerte sowie Private-Key-Blöcke werden geschwärzt; diese Schwärzung erfolgt nach bestem Bemühen und ersetzt keine Secret-Isolation.

Der Daemon stellt Laufzähler und Dauer-Histogramme mit begrenzten Labels über den bestehenden Titan-Metrikpfad bereit. Code, Benutzerparameter und Lauf-IDs sind keine Metrik-Labels. Informationen zum Abfragen von Signalen finden Sie unter [Observability](./observability.md) und zu effektiven Berechtigungen unter [Console-Zugriff](./access.md).
