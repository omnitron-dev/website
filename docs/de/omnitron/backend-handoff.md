---
id: "de/omnitron/backend-handoff"
slug: "/de/docs/omnitron/backend-handoff"
title: "Backend-Austausch"
description: "Ersetzen Sie eine Control Plane, während ein residenter Owner die Anwendungsprozesse beibehält."
locale: "de"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "5c76075783cc6398"
---

# Backend-Austausch {#backend-replacement}

Die residente Ausführung trennt das Backend von dem Prozess, der die Anwendungen besitzt (Owner). `omnitron backend upgrade` ersetzt das Backend, während der residente Owner Anwendungs-PIDs, Pools, lokale Topologie-Routen, Watcher und die Erfassung von Festplatten-Logs beibehält. CLI- und Console-Anfragen pausieren während des Austauschs und stellen die Verbindung danach wieder her; dies ist keine unterbrechungsfreie Verfügbarkeit der Control Plane.

Die residente Ausführung ist unter POSIX optional (Opt-in). Sie unterstützt den nicht verwalteten Betrieb sowie separate Betriebssystemdienste für den Execution Owner und den Backend Guardian. Ein älteres Single-Service-Layout wird abgelehnt: Das Abkoppeln eines Kindprozesses begründet keine eigenständige Dienst-Eigentümerschaft. Das Ersetzen des Owners oder seiner Node-Runtime erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Beginnen Sie für eine visuelle Einführung in die Terminologie rund um Owner, Guardian, Node-Topologie und Console mit [dem Architekturleitfaden](./architecture.md).

## Update-Mechanismus auswählen {#choose-the-update-mechanism}

| Zweck | Einstiegspunkt | Grenze |
| --- | --- | --- |
| Lokale Supervision, Console und erfasste Stacks aktualisieren | `runtime update prepare` / `apply` | Prüft den vollständigen lokalen Plan und kann die darin aufgeführten Anwendungen neu starten; siehe [lokale Runtime-Updates](./cli.md#local-runtime-updates). |
| Das lokale residente Backend ersetzen | `backend upgrade <sealed-dist>` über dessen lokalen Supervisor | Behält den Owner und die Anwendungsprozesse bei. Die Fleet kann ihren initiierenden Controller nicht aktualisieren. |
| Entfernte verwaltete Backends ersetzen | `fleet rollout` oder Console **Nodes → Managed backend updates** | Verwendet versiegelte Builds und einen gemeinsamen, dauerhaften Beleg (Receipt) über CLI und Console hinweg. |
| Einen älteren unabhängigen Guardian bootstrappen | Natives `backend guardian prepare` und geprüftes `apply` | Ein separates, qualifiziertes Zeitfenster vor der Verwendung von `kernelHandoff@1`. Behält das ausgewählte Backend und den Owner bei. |
| Das Workspace-Bundle eines gekoppelten Hosts ersetzen | `fleet upgrade` oder Console **Advanced · workspace source bundle upgrades** | Verwendet den älteren Host-/App-Vertrag und kann Anwendungen neu starten. Unabhängig überwachte Hosts erfordern den Pfad für verwaltete Backends. |

Der erste Übergang von einem gekoppelten Daemon zu einem unabhängigen Owner erfordert weiterhin ein Wartungsfenster für die Anwendungen. Weder ein Fleet-Plan noch ein Guardian-Update überträgt die Anwendungseigentümerschaft auf einen neuen Owner-Prozess.

Bei einem lokalen Runtime-Update bleibt der von `prepare` erfasste Gesundheitszustand jeder Anwendung die Akzeptanzuntergrenze bis hin zu `apply` und der endgültigen Abnahme. Wird bei einer erneuten Prüfung ein schlechterer Zustand festgestellt, wird das Update vor der Zulassung oder vor Prozessänderungen abgelehnt und der geprüfte Plan bleibt unverändert erhalten. Ein besserer Gesundheitszustand allein ändert den Prüf-Digest nicht. Prüfungen auf Generation, Konfiguration, Runtime-Rolle und Infrastruktur gelten weiterhin; eine Worker-Rotation kann die geprüfte Generation oder das Inventar dennoch ungültig machen.

Die endgültige Abnahme deckt alle Rollen, die Anwendungsbereitschaft, Source-Watches, beibehaltene Starts, die Console sowie die native Infrastruktur innerhalb einer einzigen Beobachtungsfrist ab. Eine vorübergehende Startbereitschaft unterscheidet sich von widersprüchlicher Eigentümerschaft und einem unbekannten Ergebnis. Eine abgelaufene oder verlorene Beobachtung bewahrt den unbestätigten Beleg (Receipt); verwenden Sie `runtime update reconcile <digest>`, um einen vollständig beobachteten, aktiven Kandidaten ohne einen weiteren Neustart abzunehmen. Siehe [lokale Runtime-Updates](./cli.md#local-runtime-updates) für die Wiederherstellungsentscheidung und die Befehle.

Die Installation nativer Dienste kehrt zurück, bevor das Backend-RPC bereit ist. Während der geprüften Startbeobachtung meldet der JSON-`status` den Fehler `DAEMON_UNAVAILABLE` sowie eine strukturierte Abwesenheit (`stopped`, `stale`, `silent` oder `unknown`). Die ersten drei bleiben innerhalb der gemeinsamen Frist ausstehend; unbekannte Transportfehler und widersprüchliche Identitäten beenden die Abnahme. Ein fehlendes RPC wird niemals als Erfolg oder als Erlaubnis zum Starten eines weiteren Owners gewertet.

Auf dem aktuellen `main`-Stand übernimmt der Kaltstart die Erstellung der Console über denselben Lifecycle-Service wie explizite CLI-Befehle. Der geprüfte Plan wählt die Ziel-Console für ein Update und exakt die vorherige Console für die Wiederherstellung aus, auch wenn das temporäre Wiederherstellungs-Backend eine andere Version hat. Eine zuvor deaktivierte Console bleibt deaktiviert. Das Runtime-Update beobachtet dieses Ergebnis, anstatt ein konkurrierendes `webapp start` auszuführen. Warme Backend-Übergaben behalten die laufende Console bei. Wenn die Wiederherstellung Console-Assets aus einem anderen Release benötigt, muss der Kaltstarter `coldConsoleProtocol: 1` ankündigen. Die Wiederherstellung prüft diese Fähigkeit und das beibehaltene Console-Artefakt, bevor der Kandidat gestoppt wird; ein älterer, nicht unterstützter Starter belässt den Beleg und die Prozesse zur Inspektion verfügbar.

Die Wiederherstellung muss auch dann funktionieren, wenn das Backend nie bereit wurde. `xec update local-stage` baut und installiert eine versiegelte Reparatur-CLI, ohne sie auszuwählen oder ein laufendes Backend vorauszusetzen. Diese CLI kann einen älteren exakten Beleg wiederherstellen, ohne eine eigene Runtime zu aktivieren. Unter macOS verifiziert ein eng begrenzter Wiederherstellungspfad unabhängig einen leeren, untätigen, nicht beanspruchten Kandidaten-Owner, dessen Guardian, das ausgewählte Artefakt sowie native Prozessnachweise. Er zeichnet diesen ausscheidenden Owner auf, bevor dessen Dienste gestoppt werden, und nutzt anschließend die Wiederherstellung des ursprünglichen Plans. Ein aktives Backend, eine laufende Anwendung, ein Worker, eine ausstehende Operation oder eine unbekannte Prozessidentität lehnen diesen Pfad ab. Der Beleg wird niemals manuell bearbeitet, und die normalen Wiederherstellungsprüfungen für ein aktives Backend bleiben bestehen.

Die Backup-Zulassung für lokale Updates folgt dem dauerhaften nativen Beleg über Backend-Austausch und Wiederherstellung hinweg. Zeitpläne werden fortgesetzt, nachdem ein abschließender Beleg persistiert wurde, ohne dass eine separate Freigabebenachrichtigung erforderlich ist. Unbekannte Backup-Operationen behalten ihre Ressourcenansprüche bei; ein abgeschlossenes Runtime-Update löst diese nicht auf.

Stellen Sie sicher, dass das ausführende Update-Werkzeug diesen Vertrag implementiert, und prüfen Sie die unabhängig beobachteten Runtime-Rollen; das bloße Vorbereiten oder Installieren eines Artefakts aktiviert es noch nicht.

## Owner-Kompatibilität {#owner-compatibility}

Ein kompatibler RPC-Envelope impliziert kein kompatibles Lifecycle-Verhalten. Ein versiegeltes Backend deklariert die benötigten Owner-Verträge; der Owner kündigt die von ihm implementierten Verträge an. Der aktuelle Vertrag `stackControl@1` umfasst eine dauerhafte Stack-Absicht (Intent), Zulassungssperren (Admission Fences) und eine bestätigte Prozessbeendigung. Stack-Stopp und Startzulassung decken dasselbe vollständige Stack-Präfix ab, einschließlich beibehaltener Anwendungen mit älteren verschachtelten Namen. Watch und Wiederherstellung können eine solche Anwendung nicht neu starten, solange ihr übergeordneter Stack gesperrt (fenced) ist.

Der optionale Owner-Vertrag `executionScopes@1` nutzt diesen dauerhaften Mechanismus für `{ project, stack, application? }` weiter. Die privaten Netron-Operationen `inspectExecution`, `stopExecution` und `enableExecution` binden einen Anwendungsstopp an dessen Startgeneration und die Revision des übergeordneten Stacks. Eine Kind-Sperre (Child Fence) überlebt einen Owner-Neustart; das Aktivieren des übergeordneten Stacks kann sie nicht aufheben. Das Fortsetzen des Kindes erfordert dessen beobachtete Intent-Revision. Die Wiederherstellung installierter Stacks lehnt ein separat gesperrtes Kind ab, bevor ein Prozess gestartet wird. Ältere Owner werden bereits vor RPC- oder Wiederherstellungsstatus-Änderungen abgelehnt.

Dieser Vertrag ist ein Owner-Primitiv. Die öffentliche benannte `stop`-Operation steuert weiterhin die aktuelle Ausführung, ohne diese dauerhafte Kind-Sperre festzuschreiben; sie darf nicht verwendet werden, um einen Ausschluss nach der Boot-Wiederherstellung zuzusichern. Es gibt außerdem keinen Console- oder CLI-Selektor, um eine einzelne Anwendung zwischen ihrem Arbeitsbaum und einem Release umzuschalten. Die Aktivierung erfordert einen Owner-Übergang, unabhängig von einem Backend-Update. Gleichen Sie Kind-Sperren vor einem Downgrade des Owners explizit ab: Ein älterer Owner versteht sie nicht.

Der optionale Vertrag `stoppedStackReconciliation@1` ermöglicht es einem expliziten lokalen Stack-Start, den vollständigen Anwendungsgraphen eines gestoppten Stacks abzugleichen, unabhängig davon, ob dessen Quelle ein ausgewähltes Release oder die registrierte Entwicklungskonfiguration ist. Der Owner validiert die aktuelle übergeordnete Revision, jede beibehaltene Generation sowie das Fehlen aktiver Prozess-Handles. Er widerruft veraltete Source-Watches und zieht nur Registrierungen zurück, die im ausgewählten Graphen nicht vorhanden sind. Logs, Release-Archive, Infrastruktur und andere Stacks bleiben intakt. Stopp und Abgleich teilen sich eine gemeinsame Ausführungsgrenze für laufende Vorgänge; ein paralleler Start kann den Stack nicht wieder öffnen.

Der Controller schreibt seine bestehende SQLite-Release-Auswahl hinter der dauerhaften Stopp-Sperre fest. Ein fehlgeschlagener Schreibvorgang, eine verlorene Antwort oder ein Watcher-Fehler belässt den Stack gesperrt für die Inspektion sowie für einen expliziten erneuten Versuch oder ein Rollback. Ein automatischer Boot-/Fortsetzungsvorgang zieht niemals beibehaltene Registrierungen zurück. Dieser Vertrag ist für die Backend-Übergabe optional; ältere Owner unterstützen weiterhin unveränderte Stack-Mitgliedschaften und lehnen eine Änderung des Graphen ab, bevor der Controller die Auswahl ändert. Das Aktualisieren des Owners selbst erfordert weiterhin ein Wartungsfenster für die Anwendungen. Siehe [Anwendungen eines lokalen Stacks ändern](./releases.md#changing-a-local-stacks-applications).

Führen Sie die **CLI des Kandidaten** mit `backend upgrade <sealed-dist> --check` aus, bevor Sie die Aktivierung planen. Sie validiert die Owner-Identität und die Verträge der ausgewählten Instanz, bevor sie an einen Guardian delegiert oder das Backend entleert (drains). Die Prüfung läuft vor der Vorbereitung einer Übergabe erneut, und der Kandidat verifiziert seinen Owner unabhängig, bevor er die Kontrolle übernimmt. Ein älterer Owner ohne Fähigkeitsdeklaration kann eine neue Anforderung nicht erfüllen. Eine Versionsabweichung wird ebenfalls abgelehnt; eine höhere Versionsnummer wird nicht automatisch als abwärtskompatibel angenommen.

`backend status --json` stellt `execution.ownerCapabilities` bereit. Ein fehlendes Feld bedeutet, dass das Backend diese Verträge nicht meldet; ein leeres Objekt bedeutet, dass sein Owner keine angekündigt hat. `handoffSupported: true` beschreibt den Übertragungsmechanismus, nicht jedoch die Kompatibilität mit jedem zukünftigen Backend. Wenn ein erforderlicher Vertrag fehlt, lassen Sie das aktuelle Backend weiterlaufen und bereiten Sie einen kontrollierten Owner-Übergang mit Anwendungsinventar, Bereitschaftsbudgets und Rollback vor. Umgehen Sie die Ablehnung niemals durch das Ersetzen der aktiven Dateien oder das Ändern einer angekündigten Fähigkeit.

Der Preflight des Kandidaten hat eine Frist von 30 Sekunden. Fehler bewahren einen strukturierten `BACKEND_PREFLIGHT_*`-Code mit dem Runtime-Hash, der Kind-PID, der verstrichenen Zeit, der zuletzt gemeldeten Ladephase, dem Exit-Status und begrenztem stderr. Das CLI-JSON behält dieselben über Netron übertragenen Fehlerdetails bei. Eine Ladefortschrittsmeldung dient nur der Diagnose: Die Zulassung erfordert weiterhin eine erfolgreiche Protokollantwort. Ein Timeout mit der Phase `not-reported` bedeutet, dass kein gültiger Fortschritt empfangen wurde; dies weist weder eine bestimmte Ursache nach noch rechtfertigt es die Aktivierung des Kandidaten.

Ein warmes Update erfordert `backendHandoffReviewProtocol: 1` auf dem aktiven Backend und seinem Guardian. `--check --json` gibt eine schreibgeschützte Zulassung zurück, die die Controller-Identität, den effektiven Konfigurations-Digest und exakte Backup-Versuche enthält. Sie kann ein bekanntes eigenes Backup inspizieren, während die Wiederherstellung auf `pending` steht; sie veröffentlicht kein Ready-Zertifikat, bricht keine Arbeit ab und autorisiert keine Außerbetriebnahme. Unbekannte Ergebnisse, Wiederherstellungen und fremde Operationen blockieren die Prüfung weiterhin.

Ein eigenständiges `backend upgrade` ist eine unmittelbare Operation: Es holt bei diesem Aufruf eine frische Zulassung ein. Ein separates `--check` ist eine Inspektion, keine gespeicherte Genehmigung. Fleet- und local-sync-Pläne behalten ihre geprüfte Zulassung über Aufrufe hinweg bei.

Die Anwendung der Zulassung nutzt die Compare-and-Set-Revisionsprüfungen des Backup-Operationsjournals. Ein abgeschlossener geprüfter Versuch wird ohne erneute Ausführung (Replay) beobachtet. Ein neuer Versuch oder eine geänderte aktive Revision erfordert einen neuen Plan. Nach dem Entleeren (Drain) friert der Controller seinen Checkpoint ein und vergleicht die Registry, effektive Definitionen, aufgelöste Infrastrukturdeklarationen und native IDs, die Ausführungsumgebung, das Owner-Grant und das Anwendungsinventar mit der Prüfung.
Der Kandidat prüft die native Infrastruktur vor der Außerbetriebnahme gegen genau diesen eingefrorenen Checkpoint. Eine verlorene Prepare-Bestätigung wird nicht erneut versucht: Prüfen Sie das ursprüngliche Ticket und den Checkpoint, bevor Sie fortfahren.

## Erster Übergang {#first-transition}

Führen Sie `omnitron backend status --json` aus, bevor Sie ein Update planen. `mode: coupled` bedeutet, dass das Backend seine Worker direkt besitzt. Diese laufenden Forks und Threads können nicht an einen anderen Elternprozess übertragen werden, ohne ihren Lebenszyklus zu ändern. **Der erste Übergang erfordert einen kontrollierten Anwendungsneustart.** Der Upgrade-Befehl lehnt einen Legacy-Daemon ab, bevor irgendetwas gedraint oder gestoppt wird.

Bewahren Sie während eines genehmigten Wartungsfensters die aktuelle Konfiguration, die Projektregistrierungen, das laufende Inventar und den vorherigen Build auf. Fügen Sie Folgendes in die bestehende Daemon-Konfiguration ein; ersetzen Sie dabei nicht deren Authentifizierungs- oder Zugriffseinstellungen:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Das Verzeichnis muss dem Daemon-Benutzer gehören, den Modus `0700` besitzen und kurz genug für Unix-Socket-Pfade sein (der längste generierte Socket muss innerhalb von 100 Bytes Platz finden). Checkpoints und Sockets verwenden `0600`. Die Konfiguration muss serialisierbar sein; ausführbare Hooks gehören in die Bootstrap-Module der Anwendung.

Starten Sie von einem versiegelten Backend-Artefakt aus und überprüfen Sie den Zustand (Health) der Anwendungen, die Bereitschaft (Readiness), die Kind-PIDs, die Pool-Zugehörigkeit sowie die Integrität der registrierten Runtimes. Bootstrap-Worker der Anwendung verwenden den in ihrer Anwendung installierten Omnitron-Adapter und die eigene Titan-Instanz, wodurch die DI-Identität unabhängig vom Abhängigkeitsbaum des Backends erhalten bleibt. Ein inkompatibler oder fehlender Adapter wird mit einer expliziten Fehlermeldung abgewiesen.

## Build und Versiegelung {#build-and-seal}

Erstellen und testen Sie in einem separaten Checkout- oder Staging-Verzeichnis. Bauen Sie Abhängigkeiten niemals unter einer laufenden Anwendung neu. Der Quellbaum muss sauber sein und das Backend muss eine gültige `BUILD.json` enthalten.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Der Freezer kopiert die installierte Runtime-Abhängigkeitshülle (Dependency Closure) und die aktuelle Node-Programmdatei in einen neuen Verzeichnisbaum, der dem Instanzkonto gehört, schreibt Paketverknüpfungen innerhalb des Artefakts um und zeichnet Datei-Hashes in `RUNTIME.json` auf. Er führt keine Installationsskripte, Paket-Upgrades oder Netzwerkoperationen aus. Optionale `package=compiled-package-directory`-Argumente wählen explizit gebaute Workspace-Pakete aus; deren Versionen müssen mit dem installierten Abhängigkeitsgraphen übereinstimmen. Bewahren Sie das aktuell versiegelte Artefakt für ein Rollback auf. Wenn das Paket die Console enthält, muss deren vollständige Ausgabe unter `webapp/dist/index.html` vorliegen; ein unvollständiges `webapp`-Verzeichnis wird abgewiesen. Headless-Pakete lassen dieses Verzeichnis weg. Binden Sie das Frontend vor dem Versiegeln ein, anstatt ein installiertes Artefakt nachträglich zu verändern.

Verwenden Sie beim Starten dieses Releases die Node-Programmdatei und das CLI des Artefakts:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Dauerhafte Installation und Kaltstart {#permanent-installation-and-cold-start}

`backend upgrade` installiert sowohl das Kandidaten- als auch das Rollback-Release in den dauerhaften Speicher der Instanz, bevor das Backend gedraint wird. Jedes Verzeichnis wird über seine vollständige SHA-256-Prüfsumme unter `$OMNITRON_HOME/runtime/releases/` adressiert. Beim Kopieren wird niemals ein laufendes Release verschoben oder überschrieben. Die kopierte Node-Programmdatei, das Backend und die Abhängigkeitshülle werden vor der Veröffentlichung und Ausführung erneut validiert; ein bereits existierendes Verzeichnis mit abweichendem Inhalt wird abgewiesen.

Der Start-Selektor wird transaktional in `runtime/state.db` unter Verwendung des bestehenden Daemon-Zustandsspeichers mit vollständiger SQLite-Persistenz (Durability) gespeichert. Er erfasst das aktuelle Release, das vorherige Release, die Selektor-Revision und ein separat fixiertes Launcher-Release. Ein exklusives Installations-Lease verhindert gleichzeitige Upgrader oder Selektor-Änderungen; das Lease eines abgestürzten Installers kann wiederhergestellt werden. Der Kaltstart teilt sich dieses Lease, bis der Daemon initialisiert ist, und schließt damit die Race Condition zwischen Versionsauswahl und PID-Datei.

Verwenden Sie nach dem ersten erfolgreichen Upgrade den stabilen Einstiegspunkt:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Bei einem anderen `OMNITRON_HOME` befindet sich der Launcher im `runtime/bin`-Verzeichnis dieser Instanz und behält den Instanzpfad bei. Er folgt dem ausgewählten Release und verwendet dessen eigene Node-Version. Auch die regulären Startpfade im Hintergrund (Detached) und im Vordergrund berücksichtigen den Selektor. Ein fehlendes, verändertes oder inkompatibles ausgewähltes Artefakt führt stets zu einem Fehler und niemals zu einem impliziten Fallback auf einen Quellcode-Checkout.

Der Vordergrundstart gibt das Installations-Lease nach der Initialisierung frei, während der Daemon-Prozess weiterläuft. Ein Launcher, der an die ausgewählte Runtime weiterleitet, wartet auf diesen Prozess und reicht dessen Exit-Status weiter. Die native CLI-Qualifizierung deckt den Hintergrundstart (Detached), den installierten Vordergrundstart und die Weiterleitung aus einer anderen Runtime ab, einschließlich RPC-Shutdown und eines wiederholten Aufrufs gegen einen bereits laufenden Daemon.

Um eine Installation vorzubereiten, während das Backend und der Execution Owner gestoppt sind:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` kopiert und verifiziert lediglich. `select` verweigert die Ausführung bei einem laufenden Backend oder Owner, einer unvollständigen Aktivierung sowie einem inkompatiblen Migrationsübergang. Verwenden Sie `upgrade` für eine laufende residente Installation. Das Auswählen eines Releases spielt keinen alten Handoff-Checkpoint erneut ab: Ein normaler Kaltstart liest die aktuelle Projektregistrierung und Konfiguration ein. Ein aktiver Owner mit bestehenden Anwendungen erfordert weiterhin eine validierte Wiederherstellung statt eines Abgleichs beim Start.

Die Aktivierungsabsicht wird vor der Außerdienststellung (Retirement) dauerhaft gespeichert; der Selektor übernimmt die Änderung erst nach den Prüfungen auf öffentliche Bereitschaft und Anwendungsidentität. Falls der Koordinator abstürzt oder die Veröffentlichung fehlschlägt, blockiert die unvollständige Aktivierung den Kaltstart. `backend recover` kann einen bereits bereiten Nachfolger verifizieren und bestätigen, ohne einen zweiten Controller zu starten; andernfalls stellt es das verifizierte Rollback wieder her, nachdem nachgewiesen wurde, dass das Backend nicht mehr läuft und das Inventar des Owners unverändert ist. Administrative Diagnosen und Wiederherstellungsbefehle bleiben in diesem Zustand über den stabilen Launcher zugänglich. Nach einer erfolgreichen Aktivierung wird das bewährte Management-Release zum Recovery-Bootstrap; ein fehlgeschlagener Kandidat kann es nicht ersetzen. Ein späteres Legacy-Rollback behält dieses fähige Management-Release bei.

`execution/active-backend.json` bleibt ein Diagnosebeleg. Die Installationsdatenbank dient als Start-Selektor. Es findet keine automatische Löschung von Releases statt: Behalten Sie das ausgewählte Release, das Rollback-Release, das Launcher-Release sowie jedes Artefakt bei, das noch von einem Owner oder einer Anwendung verwendet wird. Insbesondere verlagert die Installation eines dauerhaften Backends keinen bereits laufenden Owner aus seinem ursprünglichen Artefakt heraus.

## Backend ersetzen {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` validiert sowohl das Kandidaten- als auch das Rollback-Artefakt, ohne Anfragen zu drainen.
Wann immer erhaltene Infrastruktur vorhanden ist (einschließlich beibehaltener Gateway-Generationen aus Projekt-Checkouts),
prüft die Ersetzung **sowohl** die Übernahme durch den Kandidaten als auch durch das Rollback vor der Delegierung an einen bestehenden Guardian und erneut gegen den eingefrorenen Checkpoint vor der Außerdienststellung, wobei Ablehnungen auf Container- und Peer-Ebene über typisierte Fehlercodes (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `peer-unverified`, `peer-unhealthy`) unterschieden werden. Die Aktivierung wiederholt die Validierung vor der Außerdienststellung. Geänderte Datenbank-Migrationsdateien werden standardmäßig abgewiesen. Eine kompatible Erweiterung des Master-Schemas erfordert den separaten, exakt beschriebenen Plan weiter unten. Eine Ersetzung überprüft außerdem das bestehende Migrationsjournal über den gemeinsamen Kysera-Runner von Omnitron, bevor der öffentliche Ingress geöffnet wird. Ausstehende, geänderte oder nicht genehmigte unbekannte Migrationen verweigern die Bereitschaft; diese Prüfung legt niemals eine Historie an und wendet keine Migrationen an. Legacy-Einträge ohne Prüfsummen bleiben durch `omnitron migrate verify --daemon` explizit unverifiziert. Das separate Anwenden einer Migration umgeht die Artefakt-Kompatibilitätsprüfung nicht.

Die Ersetzung durchläuft die folgenden Phasen:

1. Aktive SSH-Sitzungen, Dateiübertragungen, Pipelines und Release-Builds ablehnen. Bereits angenommene RPC-Aufrufe, Property-Operationen, Netron-Tasks und Infrastruktur-Abgleiche (Reconciliation) bis zu ihren Antworten abarbeiten (Drain).
2. Kandidaten- und Rollback-Artefakte verifizieren und installieren; native Container-Identität und -Spezifikationen validieren. Projekt-Zugehörigkeit (Ownership), Retry-Backoff, Monitoring-Konfiguration und Anwendungsidentitäten in einem privaten Checkpoint erfassen.
3. Metrik-Polling und Alert-Auswertung pausieren. Die Erfassung bereits angeforderter Kind-Messwerte (Samples) abschließen und den akzeptierten Batch persistieren. Warten, bis bereits laufende Alert-Vorgänge abgeschlossen sind. Sobald diese Schritte erfolgreich sind, die neue Controller-Berechtigung (Grant) aufzeichnen, bevor dessen erste Mutation zugelassen wird. Der Owner prüft die Epoche bei Schreibvorgängen und Bestätigungen.
4. Nur die Backend-Dienste außer Dienst stellen. Der Owner betreibt die Anwendungen weiter und erfasst weiterhin Logs.
5. Den Kandidaten starten und die bestehende Infrastruktur übernehmen. Den öffentlichen RPC-Zugang öffnen und das Metrik-Polling wieder aufnehmen, sobald der Kandidat bereit ist.
6. Öffentliche Bereitschaft, Owner-Identität, Epoche, Anwendungs-PIDs, Startzeiten und Neustartzähler verifizieren. Erst danach die Außerdienststellung vollständig abschließen.

**Wenn beim Handoff vor der Außerdienststellung eine Zeitüberschreitung auftritt.** Das aktuell bedienende Backend nimmt das Polling wieder auf.
Prüfen Sie `omnitron --json backend installation` auf eine unvollständige Aktivierung und
`omnitron --json status` für die Owner- und Anwendungsgenerationen.
`omnitron --json metrics` zeigt den letzten festgeschriebenen Schreibvorgang, eingereihte Samples sowie
die Anzahl der in diesem Prozess verworfenen Samples.

Ein bedienendes Backend, das auf `0f4b697b` oder einem Nachfolger basiert, meldet, worauf es beim 30-Sekunden-Limit gewartet hat. Beispielsweise bezeichnet `child metric sampling` eine noch ausstehende Abfrage, `metric storage flush` die Persistierung und `writing the firing delivery receipt` einen Datenbank-Schreibvorgang nach dem Versand eines Alerts. `pendingSamples` und `writing` zeigen den Zustand der Metrik-Warteschlange zu diesem Zeitpunkt. Die Metrik-Persistierung kann abgeschlossen sein, während eine Benachrichtigung noch zugestellt wird. Ältere Builds meldeten für alle diese Wartezeiten ein einziges allgemeines Metrik-Timeout.

Ein Pool kann nach dem Handoff gemäß seiner normalen Recycling-Richtlinie einen Worker ersetzen. Vergleichen Sie zuerst das zum Übergabezeitpunkt erfasste Inventar. Ordnen Sie bei einer späteren PID-Änderung die Worker-ID im Owner-Log dem jeweiligen Recycling-Grund (zum Beispiel `max_lifetime`) und dessen Exit-Code zu.

Ein fehlgeschlagener Kandidat wird gestoppt und das vorherige Artefakt unter einer neuen Epoche gestartet. Das Rollback verwendet keine alte Berechtigung (Grant) wieder. Gelingt der Nachweis der Identität oder der Erhaltung des Inventars nicht, stoppt die automatische Wiederherstellung, anstatt zu erraten, welche Prozesse beendet oder neu gestartet werden sollen.

Ein Dienst, der vor dem Erstellen eines Containers fehlgeschlagen ist, kann seinen Fehlerzustand übertragen, wenn die native Docker-Inspektion bestätigt, dass der Container nicht vorhanden ist. Der Checkpoint bindet dieses Nichtvorhandensein getrennt vom gewünschten Dienst und dessen Fehler; der Kandidat verifiziert dies erneut und übernimmt den Fehlerzustand. Ein nicht erreichbarer Docker-Daemon gilt nicht als Nachweis für das Nichtvorhandensein. Ein fehlender zuvor beobachteter Container, eine geänderte Container-Identität oder -Spezifikation oder ein Legacy-Checkpoint ohne diesen Nachweis verweigern weiterhin die Übergabe. Der Handoff repariert keine Infrastruktur und macht einen fehlgeschlagenen Dienst nicht wieder gesund.

### Früheren Mount-Beleg verifizieren {#historical-mounts}

Einige ältere Backends haben Mounts in der von Docker zurückgegebenen Reihenfolge aufgezeichnet.
Während des Handoffs prüft der Kandidat jeden beibehaltenen Container einmalig. Weicht der
kanonische Vergleich ab, kann der Kandidat den vollständigen früheren Beleg
mit denselben Beobachtungen in ihrer ursprünglichen Reihenfolge vergleichen.
Er darf dabei keine Vergleichsformate über Dienste hinweg mischen oder alternative Reihenfolgen ausprobieren.

Nach einer Übereinstimmung verwendet der Monitor kanonische Vergleiche. Er behält die ursprüngliche
Genehmigung für die Wiederherstellung bei und prüft die Ressourcen bei der Rückkehr erneut. Fehlt ein erforderlicher
Nachweis, bricht der Handoff ab. Eine geänderte Gateway-Datei erfordert ein separates
[geprüftes Konfigurationsupdate](./releases.md#prepare-gateway). Ein laufender
Container allein kann nicht belegen, welche Konfiguration seine Worker geladen haben.

## Wiederherstellung nach einem Backend-Absturz {#recovery-after-a-backend-crash}

Ein versiegeltes residentes Backend führt ein privates Recovery-Journal neben dem Owner-Socket in `execution/recovery.db`. Es nutzt den SQLite-Speicher des Daemons mit `synchronous=FULL` wieder. Bevor es die Eigentümer-Buchführung ändert, macht es das vorherige Zertifikat dauerhaft ungültig; ein fehlgeschlagener Schreibvorgang lehnt die Mutation ab. Der letzte Snapshot bleibt privat zur Diagnose verfügbar, wird jedoch niemals als aktuelles Recovery-Zertifikat akzeptiert.

Alle fünf Sekunden liest ein ruhiges Backend seine Owner-, Projektregister- und Infrastruktur-Buchführung aus, ohne den Ingress zu entleeren, Container bereitzustellen oder Anwendungen zu pausieren. Es veröffentlicht ausschließlich eine stabile Generation ohne unvollendete Execution-Mutation oder Lebenszyklusoperation. Aktive SSH-Sitzungen, Übertragungen, Pipelines und Builds verhindern eine Zertifizierung. Unveränderte Snapshots werden nicht neu geschrieben. `execution.recovery` meldet `pending`, `ready` oder `unavailable` samt Begründung; eine ausstehende Operation ist kein Fehler des Gesundheitszustands der Anwendung.

Führen Sie `omnitron backend recover` ohne Checkpoint aus, um ein abgestürztes Backend anhand seines aktuellen Zertifikats wiederherzustellen. Der Befehl lehnt einen laufenden Controller, eine unvollendete Aktivierung, ein nicht verifiziertes oder abweichendes ausgewähltes Artefakt, ein extern geändertes Projektregister, einen geänderten Owner-/Controller-Grant sowie jede Abweichung im aufgezeichneten Anwendungsinventar ab. Die Infrastruktur-Übernahme prüft vor der öffentlichen Betriebsbereitschaft die tatsächlichen Container-Spezifikationen. Die Wiederherstellung holt einen frischen Fenced Grant ein und nutzt denselben validierten Ersetzungspfad wie ein geplantes Update; sie wiederholt niemals den Anwendungsstart oder Migrationen.

Ein Absturz während einer Mutation kann die Wiederherstellung unzertifiziert zurücklassen. Ein geändertes Prozessinventar, einschließlich eines Anwendungsneustarts nach Erstellung des Zertifikats, erfordert ebenfalls eine Bereinigung (Reconciliation) statt einer automatischen Übernahme. Nutzen Sie den gemeldeten Grund und das private Journal für die Untersuchung; stoppen Sie keinen laufenden Owner, damit die Prüfung besteht. Falls die Wiederherstellung selbst nach Vorbereitung ihres Grants unterbrochen wird, zeichnet die Runtime-Installation den expliziten Handoff-Checkpoint für `omnitron backend recover /absolute/private/handoff-ID.json` auf.

Zusätzliche gezielte Steuerungsmöglichkeiten für Wiederherstellung und Upgrade:

- **Rollback eines zertifizierten Kandidaten:** Wenn ein Kandidaten-Backend bereits sein
  eigenes Recovery-Zertifikat veröffentlicht hat, bevor eine abschließende Inventarprüfung
  fehlgeschlagen ist, zeigen Sie eine Vorschau des Rollbacks an und wenden ihn an mit
  `omnitron backend recover <checkpoint> --certified-candidate --check` und
  `--review <sha256>`.
- **Kalte Wiederherstellung des aktuellen Zustands:** Nachdem ein geprüfter Writer unter einem
  `unconfirmed`-Hold beendet wurde, inspizieren Sie `omnitron backend installation --recovery`
  (`userServiceBinding`) und prüfen Sie die Wiederherstellung mit
  `omnitron backend recover --current-state --check`, gefolgt von
  `--review <digest>`.
- **Guardian-Checkpoint und vorgeprüftes Upgrade:** Bereiten Sie einen Guardian-Austausch
  aus einem vorhandenen Recovery-Checkpoint vor mit
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  oder führen Sie ein an eine gespeicherte Prüfdatei gebundenes Upgrade aus mit
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Fortschrittsberichterstattung und automatisierte lokale Synchronisierung:** Setzen Sie
  `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` zeilenweise getrennte Fortschrittsereignisse auf
  stderr zu streamen. Für einen unveränderten lokalen
  Entwicklungsumfang verwenden Sie `pnpm exec xec update local-auto --status` und
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (oder
  `pnpm exec xec host-update` für Host-Upgrades).
- **Rollback-Kompatibilität für Studio und Flows:** Bevor Sie einen Controller auf
  ein älteres versiegeltes Release zurücksetzen, prüfen Sie `shared/controller-journal-formats.json`
  (`studioProviders: 1`) und entleeren oder sperren (fence) Sie aktive Studio-Team-Züge, gleichzeitige
  Adapter-Sitzungen und Peer-Flow-Übertragungen; ein älterer Controller, der vor einem
  Journal-Format erschienen ist, kann neuere Raum- oder Flow-Übertragungsdatensätze nicht sicher wieder öffnen.

Das Journal selbst installiert keinen OS-Supervisor und verspricht keine Wiederherstellung nach einem Owner- oder Host-Ausfall. Der unverwaltete Modus erfordert weiterhin einen Operator oder externen Controller, der die Wiederherstellung aufruft, nachdem nachgewiesen wurde, dass das Backend nicht mehr läuft.

## Unabhängige OS-Überwachung {#independent-os-supervision}

Bei aktiviertem `executionHost.enabled` schreibt `omnitron service install --prepare` einen prüfbaren Plan unter `runtime/supervision-plan`, ohne Prozesse zu stoppen oder OS-Dienste zu laden. Der Plan enthält die private Runtime-Konfiguration sowie beide Dienstdefinitionen. Für ein laufendes Backend erfordert die Vorbereitung dessen aktuelles Recovery-Zertifikat und übernimmt die Umgebung dieses Prozesses. Sie wartet bis zu 15 Sekunden auf ein ausstehendes Zertifikat und gibt zwischen den Versuchen das Installations-Lease frei, damit der Publisher Fortschritte machen kann. Jeder Versuch wiederholt die Zulassungsprüfungen; das Zertifikat muss sowohl zur aktuellen Backend-PID als auch zur ausgewählten Runtime passen. Eine abgelaufene Wartezeit meldet den konkreten Ablehnungsgrund und veröffentlicht keinen unvollständigen Plan. Diese Wartezeit stoppt niemals Prozesse und umgeht auch nicht die Recovery-Validierung. Die Installation behält die vorbereitete Umgebung über die Pause hinweg bei, statt sie durch die Werte der installierenden Shell zu ersetzen. Ein aktiver, nicht verwalteter Owner kann die OS-Dienst-Eigentümerschaft nicht im laufenden Betrieb ändern: Führen Sie vor `omnitron service install` ein kontrolliertes initiales Herunterfahren durch. Die Installation lehnt ein laufendes Backend oder einen laufenden Owner ab, anstatt diese implizit zu stoppen.

Der Standardplan fixiert beide Rollen auf die ausgewählte Runtime. Um einen anderen installierten Owner vorzubereiten, verwenden Sie `omnitron service install --prepare --owner-runtime <sha256>`. Der reguläre Artefakt-Verifier prüft dessen versiegelte Bytes, die native Kompatibilität sowie die Ausführungsfähigkeiten gegen das ausgewählte Backend. Der Plan erfasst beide Hashes und erzeugt jede Rolle aus ihrer eigenen ausführbaren Datei; die Installation erfordert denselben Owner-Hash, denselben ausgewählten Backend-Hash sowie denselben Dienst-Scope. Dies ermöglicht eine explizit qualifizierte Recovery-Kombination, ohne generierte Dienstdateien bearbeiten zu müssen. Eine Anwendungs- oder Datenschema-Kompatibilität wird dadurch nicht nachgewiesen: Qualifizieren Sie diese separat, einschließlich etwaiger Einschränkungen beim Source-Watching.

Wiederholen Sie nach dem Stoppen der Instanz `omnitron service install --prepare`, um einen anderen installierten Owner oder ein neu ausgewähltes Backend zu prüfen. Die Vorbereitung validiert Struktur, Instanz, Ausführungsverzeichnis, Dienst-Scope und native Rollenidentitäten des gespeicherten Plans. Sie kopiert die gespeicherte private Umgebung exakt einschließlich ihrer Secrets, selbst wenn die vorbereitende Shell keine entsprechenden Variablen besitzt. Ein ungültiger gespeicherter Datensatz wird abgelehnt; die Vorbereitung ersetzt ihn nicht durch Shell-Standardwerte. Prüfen Sie den neuen Plan vor der Installation. Die Installation lehnt geänderte Owner- oder Backend-Auswahlen weiterhin ab, bis eine explizite Vorbereitung diese Bindungen aufgezeichnet hat.

Vorbereitung und Installation teilen sich die Runtime-Operationssperre. Die Installation erfordert zudem, dass launchd-Jobs entladen sind beziehungsweise systemd-Units inaktiv sind und kein Job in der Warteschlange steht, und prüft Prozessnachweise erneut, bevor aktive Dateien geschrieben werden. Unbekannte Ergebnisse von OS-Abfragen führen zur Ablehnung der Installation. Fordern Sie für ein geplantes Owner-Wartungsfenster zunächst ein bereites Recovery-Zertifikat, einen bereiten Guardian ohne ausstehende Operation und eine abgeschlossene Runtime-Auswahl ein; ein Zertifikat kann bereit werden, bevor ein Handoff abgeschlossen ist.

Prüfen und stoppen Sie für ein Owner-Wartungsfenster jeden Anwendungs-Stack mit `stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie anschließend denselben Modus mit seinem Prüf-Digest aus. Dadurch bleiben Datenbanken, Caches, weitere Stack-Container, Eigentümerschaft und ausgewählte Releases erhalten, während die Wiederaufnahme von Anwendungen dauerhaft deaktiviert und Watcher- sowie Recovery-Starts abgegrenzt (Fencing) werden. Bestätigen Sie die Beendigung der Prozesse sowie jede knotenbezogene Quittung, bevor Sie native Owner-Dienste herunterfahren. Ersetzen Sie dies nicht durch einen vollständigen Stack-Stopp, wenn der Plan vorsieht, dass die Infrastruktur verfügbar bleiben muss. Beibehaltene Container allein belegen noch keine Recovery-Sicherheit für Anwendungen oder Datenschemata; qualifizieren Sie die exakten Releases und die Domänen-Recovery separat. Nachdem der neue Owner verifiziert wurde, starten Sie die geprüften Releases explizit und überprüfen deren Zustand (Health). Ein Neustart des Backends oder des Owners darf den Wartungsstopp nicht stillschweigend rückgängig machen.

Der Owner läuft unter macOS in `dev.omnitron.owner` oder unter Linux in `omnitron-owner.service`. Der bestehende Daemon-Dienst führt einen Guardian aus, der Eigentümer aller Backend-Generationen ist. Er verwendet dieselben Ersetzungs- und zertifizierten Recovery-Funktionen wie die CLI. CLI-Upgrades und Recovery delegieren über seinen privaten Unix-Socket, sodass ein aus einer Shell gestarteter Nachfolger der OS-Überwachung nicht entkommen kann. Die private Kontrollidentität des ausgewählten Backends bestimmt dessen Instanz-Home vor der Supervisor-Suche; ein benutzerdefinierter öffentlicher Socket wird niemals auf die Standardinstanz der aufrufenden Shell umgeleitet. Die Recovery bezieht die Instanz aus dem validierten Checkpoint oder dem zertifizierten Journal und prüft deren Ausführungsverzeichnis. Ein Guardian lehnt das Upgrade oder die Recovery einer anderen Instanz ab. Kein öffentlicher HTTP-Endpunkt legt diesen Socket offen.

Eine periodische Zustandsprüfung (Health Inspection) des Guardians stellt keine Operator-Operation dar. Ein Befehl kann die Zulassung reservieren, während diese schreibgeschützte Prüfung abgeschlossen wird, jedoch höchstens für zehn Sekunden. Ein zweiter Befehl, eine aktive Recovery oder ein Herunterfahren wird abgelehnt. Die Zulassung wiederholt die Isolationsprüfungen, bevor die Arbeit beginnt. Ein abgelaufener Befehl wird später niemals ausgeführt, und `operationPending` schließt den reservierten Befehl ein. Die Korrektur liegt im Guardian: Der alleinige Austausch des Backends kann das Zulassungsverhalten eines älteren Guardians nicht aktualisieren.

Bevor das Backend den verwalteten Owner akzeptiert, verifiziert es die nativen launchd-/systemd-Haupt-PIDs, seinen Guardian-Elternprozess sowie unter Linux getrennte Owner-/Backend-cgroups. Konfigurations- oder Umgebungs-Flags allein können keine Isolation herstellen. Dienst-Einstiegspunkte verifizieren ihr fixiertes Artefakt, bevor sie die Runtime importieren. Backend-Kandidaten verbleiben in der Prozessgruppe des Guardians; der Owner und die Anwendungsprozesse verbleiben in ihrem separaten Dienst.

Wenn ein Backend abstürzt, stellt der Guardian es nur aus einem zertifizierten Checkpoint oder einer aufgezeichneten unterbrochenen Aktivierung wieder her. Wenn der Guardian abstürzt, startet das Betriebssystem ihn neu und dieselben Eigentümerschaftsprüfungen greifen. Recovery-Wiederholungsversuche verwenden einen begrenzten Backoff und bewahren den Grund auf, wenn der Zustand nicht nachgewiesen werden kann. `omnitron service status` liest Guardian-Diagnosen auch dann aus, wenn das Backend nicht verfügbar ist; private Dateien wie `execution/supervisor.log`, `supervisor-state.json` und `backend-startup.log` liefern die zugrunde liegenden Nachweise. Ein laufendes, nicht verifiziertes Backend wird niemals dupliziert oder automatisch beendet.

Der Owner-Dienst startet nach einem Absturz während desselben Host-Boots bewusst nicht neu. Einige klassische Anwendungen verwenden separate Prozessgruppen, sodass ein neuer Owner nicht davon ausgehen kann, dass alle Prozesse seines Vorgängers verschwunden sind. Eine dauerhafte Quittung unterscheidet zwischen einem sauberen Herunterfahren, einem neuen Host-Boot und einer unsicheren Eigentümerschaft. Bereinigen Sie die verbleibenden Prozesse vor der Owner-Recovery; das bloße Ändern der Quittung ist kein Abgleich. Ein reguläres `omnitron down` stoppt sowohl die Dienste als auch die Anwendungen, und `omnitron up` startet sie erneut. Reine Backend-OS-Neustarts behalten Anwendungen bei, wenn ein zertifizierter Checkpoint verfügbar ist.

Führen Sie für den System-Scope die Vorbereitung als Nicht-Root-Instanzeigentümer mit `omnitron service install --scope system --prepare` aus und lassen Sie anschließend einen Administrator die geprüften Unit-Dateien unter den angegebenen Pfaden installieren. System-Units benennen dieses Konto explizit. Bereiten Sie die Anwendungs-Runtime nicht als Root vor und kopieren Sie keine Secrets in die Umgebungsdirektiven der Unit. Der private Überwachungsdatensatz behält die erforderlichen Runtime-Umgebungswerte bei; Unit-Definitionen enthalten nur den Instanzpfad.

### Migration eines bestehenden Linux-Knotens {#migrating-an-existing-linux-node}

Ein gekoppelter Daemon besitzt seine Anwendungsprozesse selbst. Sein erster Übergang zu unabhängigen Systemdiensten erfordert einen kontrollierten Anwendungsneustart. Nachfolgende **Backend**-Ersetzungen behalten den Owner, die Anwendungs-PIDs und die Runtime-Abhängigkeitsbindungen bei. Der Austausch des Owners selbst erfordert weiterhin ein Wartungsfenster.

Bereiten Sie eine versiegelte Kopie unter Verwendung der Node-Ausführungsdatei und der installierten Abhängigkeiten dieses Knotens vor. Validieren Sie vor dem Stoppen jeglicher Komponenten die Bootstrap-Reader der Anwendungen, den Betriebszustand, die Berechtigungen des privaten Sockets, die native Supervisor-Identität und die gespeicherte Umgebung. Sichern Sie die alte Konfiguration, Unit-Definitionen, Projektregistrierungen und Online-SQLite-Backups; bereiten Sie die neuen Owner-/Backend-Units sowie ein konkretes Rollback-Verfahren parallel zur laufenden Installation vor.

Ein Owner-Austausch erfordert zudem kalte Anwendungs-Recovery-Prüfungen in beiden Richtungen. Führen Sie die reguläre Release-Zulassung gegen die tatsächlichen Projektregistrierungen, Konfigurationseingaben und ausgewählten Archive für den Kandidaten und das Rollback aus. Das beibehaltene Start-Handle einer laufenden Anwendung beweist nicht, dass ein neuer Owner deren Release laden kann, nachdem sich diese Eingaben geändert haben. Erfolgreiche Backend-Handoff-Prüfungen allein qualifizieren diese Recovery nicht. Beheben Sie Deklarationsabweichungen (Declaration Drift) vor dem Wartungsfenster; umgehen Sie während der Recovery niemals die Digest-Verifizierung.

Bootstrap-Kindprozesse und -Pools verwenden das deklarierte `cwd` der Anwendung und fallen andernfalls auf deren Projektverzeichnis zurück. Persistente Dateien gehören dorthin oder in ein explizit konfiguriertes Datenverzeichnis, niemals in die versiegelte Owner-Runtime. Validieren Sie diese Grenze mit echten Kindprozessen; ein unveränderter Paket-Hash rechtfertigt keine unerwarteten Schreibvorgänge in einen installierten Runtime-Baum.

Behalten Sie das bestehende Instanzkonto, das Home-Verzeichnis und die Anwendungs-Abhängigkeitsbindungen bei. Die Umstellung einer unter Root betriebenen Bestandsinstallation auf ein anderes Konto ist eine separate Migration: Sie kann Anwendungsdateien, Zugangsdaten und den Containerzugriff beeinträchtigen. Der automatische Ablauf von `service install --prepare` erfordert bei neuen Systeminstallationen weiterhin ein Nicht-Root-Konto. Eine vom Administrator geprüfte Migration einer bestehenden, Root-eigenen Instanz muss diese Identität sowie private Kontrollpfade explizit beibehalten; sie autorisiert weder einen zweiten Daemon noch gemeinsam genutzte Sockets.

Deaktivieren Sie während des genehmigten Wartungsfensters das File-Watching, stoppen Sie die Anwendungen kontrolliert, verifizieren Sie, dass deren Prozesse beendet wurden, und legen Sie dann den alten Daemon still. Aktivieren Sie die residente Ausführung, wählen Sie die versiegelte Runtime aus und installieren Sie die beiden unabhängig überwachten Dienste. Starten Sie den Owner vor dem Backend. Bestätigen Sie das ursprüngliche Anwendungsinventar, den Betriebszustand, das bereite Recovery-Zertifikat, die getrennten nativen cgroups und die dauerhafte Log-Zustellung, bevor Sie zum nächsten Knoten übergehen.

Planen Sie Prozessstart und Domänenbereitschaft getrennt. Ein Stream-Prozessor kann bereits online sein, während er ein vollständiges Beobachtungsfenster rekonstruiert; eine gesunde Verbindung oder eine laufende PID ist kein Beleg dafür, dass seine Ausgaben verwendbar sind. Bemessen Sie das Akzeptanzbudget anhand der tatsächlichen Datenanforderungen, der Startlatenz und der Abtastkadenz der Workload. Beispielsweise kann ein fünfminütiges Eingabefenster an der Grenze eine weitere volle Minute erfordern. Ein pauschaler vierminütiger Health-Timeout würde ein unnötiges Rollback erzwingen und eine zweite Lücke in dieser Eingabe verursachen.

Protokollieren Sie die letzte ausstehende Prüfung, deren Grund und die verstrichene Wartezeit. Eine spätere erfolgreiche Verbindung ersetzt in der Diagnose einen früheren Socket-Fehler; melden Sie diesen veralteten Fehler nicht, wenn die Domänen-Gesundheit (Domain Health) der eigentliche Blocker ist. Bewahren Sie das ursprüngliche Health-Ergebnis auf und halten Sie abhängige Ausgaben zurück, bis die Prüfung bestanden ist. Fingieren Sie niemals Vollständigkeit, spielen Sie keine verpasste Prognose erneut ab und starten Sie keinen gesunden Collector wiederholt neu, um eine Datenfenster-Warnung zu beseitigen. Nehmen Sie dieselben Bereitschaftsanforderungen in die Rollback-Verifizierung auf. Wenn die Runtime-Wiederherstellung erfolgreich war, die Datenbereitschaft jedoch noch aussteht, melden Sie diese Zustände getrennt und verifizieren Sie die Recovery, bevor Sie das Wartungsprotokoll abschließen.

Das Rollback stellt Dienst-Eigentümerschaft, Konfiguration und die beibehaltene Runtime wieder her. Es muss zunächst nachweisen, dass der neue Owner und seine Anwendungsprozesse gestoppt wurden. Behalten Sie neu geschriebene Logs, Replikationsbestätigungen und Anwendungsdaten bei: Spielen Sie keinen SQLite-Snapshot aus der Zeit vor dem Übergang darüber zurück. Bewahren Sie die Runtime- und Ausführungsjournale des fehlgeschlagenen Übergangs für die Diagnose auf.

Das Remote-Anwendungs-Deployment erkennt ein etabliertes, versiegeltes verwaltetes Backend anhand seiner ausgewählten Runtime, seines nativen Guardian-Elternprozesses sowie der getrennten Owner-/Backend-cgroups. Eine veraltete Auswahl oder ein nicht passender Prozess wird abgelehnt. Der gekoppelte `fleet upgrade`-Workflow lehnt einen unabhängig überwachten Knoten ab, bevor eine Anwendung gestoppt oder neu gebunden wird. Verwenden Sie `fleet rollout` für registrierte verwaltete Remote-Backends und `backend upgrade <sealed-runtime>/packages/0/dist` für den lokalen Supervisor. Behalten Sie Framework-Bundles bei, auf die Anwendungen noch verweisen.

## Prüfsummen-Metadaten für bestehende Migrationen {#checksum-metadata-on-existing-migrations}

Das Hinzufügen einer deklarierten Prüfsumme zu einer bestehenden prozeduralen Migration ändert deren Schema-Operation nicht. Die gemeinsame Kompatibilitätsprüfung, die bei der Kaltauswahl (Cold Selection) und beim Backend-Austausch verwendet wird, lässt diese Änderung nur zu, wenn alle Migrationsdateien und -ordner unverändert sind und die ausführbare Syntax der Registry nach dem Entfernen dieser literalen Prüfsummen-Eigenschaften identisch ist. Namen, Reihenfolge, importierte `up`/`down`-Bindings und Verweise auf SQL-Migrationen müssen unverändert bleiben. Dynamische Einträge, geänderte Rümpfe, Hooks, zusätzliche Anweisungen sowie das Ersetzen einer bereits deklarierten Prüfsumme werden abgelehnt. Die Inspektion parst die Registries, ohne sie zu importieren oder Migrationscode auszuführen.

Ein älterer Guardian vergleicht die vollständige Registry weiterhin Byte für Byte. Die Kandidaten-CLI erläutert diese Einschränkung, bevor irgendwelche Prozesse geleert (gedraint) werden. Nutzen Sie den [bestehenden Guardian-Übergang](#updating-the-guardian), um einen Guardian mit `migrationChecksumMetadata: 1` zu installieren, während das ausgewählte Backend, der Execution Owner und die Anwendungsprozesse beibehalten werden. Wiederholen Sie anschließend `backend upgrade --check` sowie den geprüften Backend-Übergang. Dies erfordert keinen Austausch des Owners; andere Änderungen der Owner-Capabilities bleiben ein separater Wartungsvorgang.

Durch diese Kompatibilitätsprüfung werden keine Zeilen in der Migrationshistorie umgeschrieben oder übernommen. Historische Null-Prüfsummen bleiben unbekannt, einschließlich ihrer ursprünglichen Ausführungszeiten. Ein Rollback auf eine ältere Registry entfernt möglicherweise Prüfsummen-Deklarationen, entfernt jedoch niemals aufgezeichnete Prüfsummen aus der Datenbank. Diese ältere Runtime ist unter Umständen nicht in der Lage, diese Deklarationen zu verifizieren; dies darf nicht als neuer Integritätsnachweis gemeldet werden. Geändertes SQL oder ein geändertes Schema erfordert weiterhin den separaten Schema-Plan weiter unten.

## Kompatible Schema-Erweiterung {#compatible-schema-expansion}

Schema-Änderungen und der Backend-Austausch sind getrennte Vorgänge. `omnitron backend schema prepare` liest die Datenbank des laufenden Masters und speichert einen privaten Plan; `omnitron backend schema apply` wendet diesen Plan unter demselben Kysera-Advisory-Lock wie reguläre Omnitron-Migrationen an oder setzt ihn fort.

Falls der aktive Launcher älter ist als diese Befehle, rufen Sie den verifizierten Kandidaten direkt auf: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Die bloße Installation eines Artefakts wählt dieses weder aus noch aktualisiert sie den laufenden Launcher. Nach erfolgreicher Backend-Aktivierung verwendet der stabile Launcher das ausgewählte Release.

Aktivieren Sie vor der Vorbereitung eine Kompatibilitätsbrücke, die das Schema-Erweiterungsprotokoll 1 unterstützt, während die bestehende Migrations-Registry beibehalten wird. Aktualisieren Sie bei eigenständigen Diensten den Guardian auf ein Release, das Schema-Pläne versteht. Beide Schritte erhalten den Execution Owner und die Anwendungsprozesse. Ein Legacy-Backend ohne das Kompatibilitätsprotokoll wird abgelehnt.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Die Vorbereitung installiert den versiegelten Kandidaten, ohne ihn als Backend auszuwählen oder auszuführen. Ab Omnitron 0.4.13 verwendet sie dieselbe aktuelle Ownership-Prüfung wie der Backend-Handoff: Ein bekanntes, lokal verwaltetes Backup kann weiterlaufen, während die Datenbank inspiziert wird. Diese Prüfung bricht weder das Backup ab noch zertifiziert sie eine Wiederherstellung. Das Anwenden des Schemas erfordert weiterhin ein aktuelles Idle-Recovery-Zertifikat; durch die Vorbereitung allein wird keine DDL autorisiert. Der Plan identifiziert beide vollständigen Runtime-Hashes, die Instanz, die tatsächliche PostgreSQL-Datenbank und Schema-Identität, unveränderte Migrationsrümpfe, die geordnete Registry, exakte neue Prüfsummen, die aktuelle Historie sowie den beibehaltenen Owner. Er enthält kein Datenbankpasswort. Es qualifizieren sich ausschließlich Migrationen, die in der geprüften Policy des Kandidaten explizit als abwärtskompatible Erweiterungen deklariert sind. Ein neuer Dateiname allein reicht nicht aus. Die veröffentlichte 0.4.13-Policy deckt Replication-Receipt-Ergebnisse, Metrik-Historie, Cluster-Leases und nullable Pipeline-Admission-Datensätze ab. Jeder Kandidat deklariert seine unterstützten Erweiterungen in `schema-expansion-policy.ts`. Ein Runtime-Rollback behält additive Spalten und deren Daten bei. Er darf keine destruktive Down-Migration ausführen, um geprüfte Anfragen oder die Recovery-Historie zu löschen. Qualifizieren Sie die beibehaltene Rollback-Runtime gegen das erweiterte Schema und dessen öffentliche DTO-Projektion.

Der Apply-Vorgang verifiziert die Live-Instanz und die Auswahl erneut. Er veröffentlicht den exakten Kompatibilitätsbeleg (Receipt) dauerhaft, **bevor** DDL ausgeführt wird, und prüft dann die Historie erneut über die gesperrte Verbindung von Kysera. Die Anforderung von Datenbank-Locks ist auf fünf Sekunden pro Lock und einzelne Anweisungen auf sechzig Sekunden begrenzt; eine blockierte Datenbank führt zu einem Fehler statt zu einer unbegrenzten Wartezeit auf das Schema. Eine Unterbrechung des Koordinators kann einen genehmigten Plan zurücklassen: Führen Sie denselben `apply`-Befehl erneut aus. Bereits committete Ergänzungen werden anhand ihrer aufgezeichneten Prüfsummen erkannt und nicht erneut ausgeführt. Unzusammenhängende Änderungen der Historie, Drift, fehlende Definitionen oder eine andere Datenbank stoppen den Vorgang.

Das Daemon-Journal speichert nun neue Inhaltsprüfsummen über die nullable Prüfsummen-Spalte von Kysera. Bestehende Namen, Zeitstempel und unbekannte Legacy-Prüfsummen bleiben unverändert; dies beglaubigt alten Quellcode nicht rückwirkend. Eine schreibgeschützte Inspektion legt die Spalte niemals an. Während des Migrations-Setups fügt Kysera sie hinzu, während der bestehende Lock gehalten wird. Das bereitgestellte Journal und die Lock-Identität bleiben erhalten.

Eine Kompatibilitäts-Runtime akzeptiert zukünftige Migrationshistorie nur dann, wenn ein privater Beleg mit ihrem eigenen unveränderlichen Artefakt, den ursprünglichen Migrationsrümpfen, der Datenbankidentität und jeder beobachteten zukünftigen Prüfsumme übereinstimmt. Dies unterstützt auch einen Kaltstart, nachdem eine Migration committet wurde, der Koordinator jedoch abstürzt, bevor er den Plan als abgeschlossen markieren kann. Unbekannte zukünftige Zeilen oder solche ohne Prüfsumme werden abgelehnt. Eine Kompatibilitäts-Runtime kann keine Migrationen zurückrollen, die ihr nicht gehören.

In Builds, die `d52ccdde` enthalten, fügt die Warnung **Linux storage degraded** die
PostgreSQL-Migration `018_host_storage_alert` auf dem Master und die Migration
`002_host_storage_alert` auf SQLite-Nodes hinzu. Betreiben Sie vor der Erweiterung
ein kompatibles Backend, das lokal erzeugte Warnungen von Ereignissen unterscheiden
kann, die von einem authentifizierten Node empfangen wurden. Omnitron verifiziert
den beibehaltenen Writer und den exakten Migrationsrumpf. Ein früheres Ereignis,
dessen Herkunft nicht festgestellt werden kann, bleibt als unverifiziert in der
Historie. Der Master bindet das neue Schema in seinem lokalen Beleg an beide
versiegelten Runtimes. Ein SQLite-Node wendet seine Migration beim Start an und kann
mit intakter lokaler Historie zu diesem kompatiblen Backend zurückkehren.
[Diagnose des Host-Speichers](./diagnostics.md#host-storage-health)

Um zur beibehaltenen Brücke zurückzukehren, verwenden Sie `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Das Schema bleibt erweitert. Sowohl Upgrade als auch Rollback validieren den angewendeten Plan und die Datenbank erneut; `--schema-plan` ist kein allgemeines Kompatibilitäts-Override. Bewahren Sie den Plan, den Beleg, den Beleg-Index sowie beide versiegelten Releases auf, solange ein Rollback erforderlich bleibt.

Ab Omnitron 0.4.13 kann eine gestoppte verwaltete Instanz anhand derselben angewendeten Nachweise eine installierte Runtime auswählen:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Die Datenbank wird über die private verwaltete Umgebung inspiziert. Das ursprüngliche Rollback-Binary bleibt angeheftet; ein korrigierter Kandidat muss den vollständigen Master- und Node-Migrationsbaum des Ziels beibehalten. Veröffentlichte Freigabe, Datenbankidentität, Registry-Reihenfolge, Prüfsummen und Historie werden erneut validiert. Die Inspektion nutzt schreibgeschützte PostgreSQL-Sitzungen. Damit ist weder DDL noch eine neue Freigabe impliziert. Die übliche Anforderung gestoppter Dienste und die Infrastrukturprüfung gelten weiterhin. Andere persistierte Formate, wie etwa ein geprüftes unbekanntes Backup, können unabhängig davon ein älteres Backend untersagen, selbst wenn dessen SQL-Schema kompatibel ist.

Nach einem Rollback auf Anwendungsebene ist das additive Schema möglicherweise bereits
committet. Bereiten Sie für einen korrigierten Kandidaten mit **identischen
Migrationsdefinitionen** eine neue Bindung aus dem beibehaltenen, angewendeten Plan vor:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Die Vorbereitung verifiziert die ursprünglichen versiegelten Runtimes, die
Datenbankidentität, die Registry-Reihenfolge, die Migrationsrümpfe, die Prüfsummen
und die vollständige Ausführungshistorie. Sie behält die ursprüngliche Baseline bei;
unbekannte Legacy-Prüfsummen bleiben unbekannt. Das Anwenden der neuen Bindung belegt
denselben Migrations-Lock und führt keine DDL aus, wenn die geprüfte Erweiterung
bereits vollständig ist. Ein unvollendeter Plan muss zuerst fortgesetzt werden; eine
neue Migration, eine geänderte Historie oder eine fremde Rollback-Runtime werden
abgelehnt. Der ursprüngliche Plan und der Beleg bleiben für Audits und Rollbacks verfügbar.

Dieser Workflow deckt derzeit PostgreSQL-Erweiterungen des Masters ab. Lokale SQLite-Übergänge auf Nodes, destruktive Schema-Änderungen, Reihenfolgeänderungen und Bearbeitungen an bereits ausgerollten Migrationsrümpfen erfordern ein separates Rollout. Kein öffentlicher Console-Endpunkt kann Schema-Pläne oder lokale Artefakte ausführen.

## Guardian aktualisieren {#updating-the-guardian}

`omnitron backend guardian` verwaltet den Guardian unabhängig von der Backend-Auswahl und dem Execution Owner. Für unterstützte Benutzerdienste und qualifizierte Linux-Systemdienste im Besitz von Root speichert `omnitron backend guardian prepare` einen Plan, und `omnitron backend guardian apply` wendet ihn an oder setzt ihn fort:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Übergeben Sie an `guardian prepare` das versiegelte Runtime-Stammverzeichnis, nicht dessen Unterverzeichnis `packages/0/dist`. Dieses kompilierte Verzeichnis dient als Eingabe für `backend upgrade`; der Guardian-Installer löst seine eigenen Dateien über das Runtime-Manifest auf. Ein überprüfter Rollback verwendet das jeweils protokollierte Artefakt jeder Rolle, wenn diese Releases voneinander abweichen.

Verwenden Sie eine Management-Runtime, die `--check` bereitstellt. Sie liest den vorbereiteten Plan und prüft das ausgewählte Backend, den Owner, das Inventar, ausstehende Operationen, die native Unit und die Linux-Stopp-Grenze erneut, ohne den Übergang zu starten. Prüfen Sie vor der Freigabe `phase: prepared` und `checked: true`. Ein abgeschlossener Plan gibt seine frühere Quittung mit `checked: false` zurück, was keine erneute Bereitschaftsprüfung darstellt. Der Apply-Schritt führt die Prüfungen unter dem Installations-Lease erneut durch.

Nachdem Sie die aktuellen Nachweise geprüft haben, wenden Sie denselben Plan separat an.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Falls der installierte Launcher älter ist als diese Befehle, rufen Sie die `node`-Programmdatei des Kandidaten und `packages/0/dist/cli/omnitron.js` direkt auf. Die Vorbereitung verifiziert und installiert die versiegelte Management-Runtime, protokolliert die geladene Unit-Datei sowie die aktuellen Owner- und Anwendungsidentitäten und speichert einen privaten Plan. Sie stoppt keine Dienste. Der Datensatz enthält die ursprüngliche Supervision-Konfiguration und Unit für die Wiederherstellung; veröffentlichen Sie seinen Inhalt nicht.

Das aktive Backend stellt seinen öffentlichen Socket-Pfad über seinen authentifizierten privaten Steuerungsdienst bereit. Das Lesen dieser Konfiguration erfordert kein Wiederherstellungszertifikat. Mit `backupHandoffProtocol: 1` protokolliert der Plan außerdem genau die lokal besessenen Backup-Versuche, die der Übergang abbrechen darf. Die Vorbereitung und `--check` inspizieren diese Operationen lediglich. Wiederherstellungen, unbekannte Ergebnisse und Operationen ohne bestätigte lokale Eigentümerschaft bleiben Blocker.

Der Apply-Schritt übergibt die geprüften Referenzen an das reguläre Backend-Handoff. Vor der Vorbereitung sowie erneut gegen den eingefrorenen Checkpoint vor der Außerdienststellung des alten Guardians validiert der Übergang das ausgewählte Backend-Artefakt und den Übernahmevertrag erneut. Ein bereits abgeschlossener Versuch wird ohne erneute Ausführung übernommen; ein neuer oder geänderter aktiver Versuch erfordert einen neuen Plan. Nach dem Leerlaufen der genehmigten Backups erhält das Backend seinen strikten Checkpoint und protokolliert eine Aktivierungsabsicht. Erst dann stoppt Omnitron den nativen OS-Job des Guardians, ersetzt dessen Unit und private Konfiguration und startet den neuen Guardian. Das bestehende Backend-Release wird mit einer neuen Controller-Epoche wiederhergestellt. Die Owner- und Anwendungsprozesse verbleiben in ihrem separaten Job. CLI- und Console-Anfragen pausieren, während die Backend-Steuerung wiederhergestellt wird.

Geht die Antwort der Vorbereitung verloren, verbleibt der Plan im Zustand `preparing` mit einem persistierten SHA-256-`prepareBinding`, das Plan-ID, Runtime-Hash, PID, Auswahlrevision, Controller-Grant und Konfigurations-Digests festschreibt (wird bei Abbruch gelöscht). Die Fortsetzung desselben Plans muss sein ursprüngliches Controller-Ticket und das passende Binding beachten; sie wiederholt niemals eine nicht bestätigte Vorbereitung und schließt auch nicht aus einer fehlenden Antwort auf einen Erfolg.

Ein Pool kann einen Worker recyceln, während ein Plan auf die Überprüfung wartet. Lehnt die schreibgeschützte Prüfung ein geändertes Inventar vor der Außerdienststellung ab, erstellen Sie einen neuen Plan und prüfen Sie dessen neue PID- und Inventarnachweise. Bewahren Sie die alte Quittung auf. Eine Änderung nach Beginn des Übergangs erfordert eine Inspektion der ursprünglichen Phase und des Checkpoints.

Der Plan ist fortsetzbar: Führen Sie nach einer Unterbrechung des Koordinators denselben `apply`-Befehl aus. Er lehnt geänderte Units, einen anderen Owner, ein geändertes Anwendungsinventar oder eine widersprüchliche Aktivierung ab. Ein abgeschlossener Plan gibt seine ursprüngliche Quittung zurück, ohne einen weiteren Prozess zu starten; verwenden Sie `omnitron backend status` für den aktuellen Zustand. Um zu einem früheren Guardian zurückzukehren, bereiten Sie einen neuen Plan für dessen aufbewahrte versiegelte Runtime vor. Es wird keine Datenbankmigration durchgeführt, und die Kompatibilitätsprüfungen für Backend-Kandidaten bleiben wirksam.

Der Austausch des Guardians unterstützt launchd-/systemd-Benutzerdienste sowie Linux-Systemdienste im Besitz von Root mit einer geladenen, unabhängig stoppbaren Unit. Im Systembereich prüft die Vorbereitung die installierte Unit, deren ausführbare Datei, die Stopp-Propagierung, Hooks und Drop-ins. Der Apply-Schritt prüft diese Eigenschaften erneut und bewahrt das Konto, die Umgebung und das Arbeitsverzeichnis der Unit. Bereiten Sie für Installationen, die älter sind als das abgegrenzte Fleet-Handoff, einen separaten Guardian-Plan vor und prüfen Sie ihn. Die Aktualisierung der Runtime des Execution Owners erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Unter Linux darf die gesamte Guardian-cgroup ausschließlich den protokollierten Guardian und das Backend enthalten, ohne belegte untergeordnete Gruppen. Eine Ablehnung meldet die relative Gruppe sowie die erwarteten/beobachteten PIDs getrennt von einem eingefrorenen oder mehrdeutigen Gruppenzustand. Eine Zustandsprüfung kann kurzzeitig einen weiteren Prozess in der Stammgruppe starten. Während der Vorbereitung kann Omnitron zwischen vollständigen Inspektionen bis zu 1,5 Sekunden warten, wenn beide ursprünglichen Prozesse vorhanden sind. Es verifiziert dieselben Prozesslebensdauern und akzeptiert den Plan erst, nachdem der zusätzliche Prozess beendet wurde. Besteht die Ablehnung weiterhin, untersuchen Sie die gemeldeten PIDs. Ein fehlender Prozess, eine belegte untergeordnete Gruppe oder ein mehrdeutiger Gruppenzustand lässt die Inspektion fehlschlagen. Überprüfung und Apply kontrollieren den aktuellen Umfang sofort, einschließlich der Prüfung vor dem Stoppen der Unit.

Der Kernel definiert `cgroup.procs` als eine ungeordnete Prozessmenge und kann eine PID während eines Lesevorgangs wiederholen. Der Leser normalisiert die Reihenfolge sowie wiederholte Einträge und behält gleichzeitig die strikte Ablehnung zusätzlicher oder fehlender Prozesse bei. Prozesslebensdauern, Programmdatei-Identitäten und cgroup-Zugehörigkeit werden unabhängig voneinander zweimal geprüft; die Normalisierung setzt diese Prüfungen nicht außer Kraft. Siehe die [Linux-cgroup-v2-Schnittstelle](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Der Recovery-Checkpoint-Monitor wiederholt einen belegten Snapshot einmalig nach 250 ms. Dadurch wird vermieden, dass ein kurzes Leerlaufen von Metriken wiederholt in derselben Phase einer gemeinsamen Fünf-Sekunden-Periode abgefragt wird. Ein beschäftigter Owner wird niemals zertifiziert: Controller-Generation, laufende Operationen und Eigentumsrevision müssen weiterhin übereinstimmen. Ein dauerhaft beschäftigter Zustand bleibt `pending`, und das Stoppen des Monitors bricht den geplanten Wiederholungsversuch ab.

## Grenzen beim Herunterfahren des Owners {#owner-shutdown-boundaries}

Ein Owner-Update ist ein von einem Backend-Handoff getrennter Wartungsvorgang. Lassen Sie Anwendungen über den privaten Owner-Steuerungsdienst leerlaufen, verifizieren Sie, dass deren PIDs beendet wurden, fordern Sie ein geordnetes Herunterfahren des Owners an und warten Sie auf dessen dauerhafte saubere Quittung, bevor Sie den nativen Dienst entladen oder ersetzen. Eine Zeitüberschreitung ist ein fehlgeschlagener Übergang; starten Sie keinen zweiten Owner und fahren Sie nicht mit dem nächsten Host fort.

Neue systemd-Owner-Units verwenden `SendSIGKILL=no` und behalten dabei ihre cgroup sowie `Restart=no` bei. Eine Stopp-Zeitüberschreitung belässt ungelöste Prozesse für eine explizite Wiederherstellung; sie berechtigt nicht zu einem erzwungenen Beenden. Bestehende installierte Units behalten ihre alten Einstellungen bis zu einem überprüften Unit-Update. launchd behält sein endliches OS-Timeout bei: Schließen Sie das private geordnete Herunterfahren ab, bevor Sie den Job entladen, anstatt ein unendliches System-Shutdown-Timeout festzulegen.

Der Owner protokolliert die Phasen des Herunterfahrens (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Fehler beim Stoppen von Anwendungen überspringen nicht den abschließenden Beendigungsversuch des Prozessmanagers. Jeder fehlgeschlagene Schritt beim Stoppen einer Anwendung, beim Leerlaufen des Managers, bei der Beendigung oder bei der Persistierung verhindert eine saubere Quittung; wiederholte Shutdown-Aufrufe behalten dieses fehlgeschlagene Ergebnis bei. Native PID-Lebensdauern und leere Prozessgruppen müssen weiterhin unabhängig verifiziert werden. Der öffentliche Anwendungsaufruf `stopAll` belässt den Manager nutzbar; nur der Owner/Lifecycle führt dessen endgültiges Herunterfahren durch. Bewahren Sie eine unsaubere Quittung und das native Journal auf. Die Wiederherstellung erfordert Nachweise über die protokollierte Lebensdauer des Owners, das gestoppte Anwendungsinventar und leere OS-Prozessgruppen; das bloße Ändern einer Quittung ist niemals ein Nachweis. Bewahren Sie diese Nachweise und die ursprüngliche Quittung auf, wenn Sie eine explizite Bereinigung protokollieren.

Die explizite Absturzbereinigung unterstützt launchd unter macOS sowie systemd-Systemdienste unter Linux. Die CLI versiegelt die native Beobachtung vor einem separat genehmigten Leerlaufen und verifiziert sie erneut, bevor sie eine einmalige Bestätigung ausstellt. Die Vorbereitung setzt voraus, dass alle protokollierten früheren Owner-Identitäten nachweislich beendet sind und kein aktiver Owner-Socket mehr existiert. Ein verbleibendes Backend/Guardian und dessen Socket bleiben im versiegelten Inventar erhalten; sie verhindern nicht die Vorbereitung eines prüfbaren Plans. Sie müssen zusammen mit allen protokollierten Anwendungsprozessen und Sockets vor der Bestätigung gestoppt werden. Die Vorbereitung autorisiert niemals ein Leerlaufen und startet keinen neuen Owner. Der Ersatz-Owner prüft dieselben Nachweise unter einer Kernel-Sperre über vererbte Deskriptoren (`lockf` unter macOS, `flock` unter Linux). Beim Beenden des Hilfsprozesses bleibt die Sperre durch Node gehalten; beim Tod des Prozesses wird sie ohne Löschen veralteter Lock-Dateien freigegeben. Die ursprüngliche unsaubere Quittung bleibt intakt, und ein dauerhafter Verbrauchsnachweis verhindert eine erneute Ausführung über eine unterbrochene Veröffentlichung der Bestätigung hinweg.

macOS-Nachweise verknüpfen die launchd-Domain und die Boot-Session-UUID, PID-Startidentitäten, beobachtete Nachfolgeprozesse, beibehaltene Prozessgruppen und Unix-Sockets im Ausführungsverzeichnis. Dies schließt auch Nicht-Node-Worker ein. Die Host- und Prozesslebensdauer-Grenzen teilen sich die stabile `kern.bootsessionuuid`; ein sich ändernder Legacy-Text von `kern.boottime` ist niemals ein Nachweis für einen Neustart. Eine unsaubere Legacy-Quittung wird aufbewahrt und kann nur durch eine explizite versiegelte Bereinigung an die aktuelle UUID gebunden werden. Saubere Legacy-Shutdown-Quittungen bleiben für den regulären Start gültig; die Log-Zusammenführung behält unvergleichbare aktive Legacy-Schreiber bei. Prozessstarts werden in UTC über einen einzigen gemeinsamen Identitätsvertrag für Log-Wiederherstellung, native Owner-Nachweise und Rollout-Koordination erfasst. Eine Legacy-Identität in Ortszeit bleibt mehrdeutig, solange ihre PID lebt; eine Änderung der Zeitzone des Beobachters kann weder den Prozesstod beweisen noch eine Update-Grenze freigeben. Neue macOS-Wiederherstellungspläne verwenden Protokoll 2, sodass frühere Wiederherstellungswerkzeuge sie ablehnen, anstatt die UTC-Identität fehlzuinterpretieren. Verwenden Sie für einen solchen Plan das aktuelle Wiederherstellungswerkzeug und den aktuellen Owner; ein Legacy-Owner erfordert ein separat geprüftes kompatibles Wiederherstellungsverfahren. Rollout-Journale behalten ein Null-Feld für die Legacy-Startzeit neben der kanonischen Lebensdauer bei, sodass ältere Backends während eines Rollbacks konservativ einen aktiven Schreiber beibehalten. Anders als Linux-cgroups können Prozessgruppen keinen unprotokollierten Prozess aufdecken, der sich vor der Beobachtung abgekoppelt und neu zugeordnet hat. Übergeben Sie die vollständige protokollierte Kohorte und prüfen Sie das Leerlaufen unabhängig; unvollständige native Beobachtungen lehnen die Wiederherstellung ab. Die Wiederherstellung sendet niemals Signale an Prozesse und übernimmt auch keine ihrer Handles. Siehe das [CLI-Wiederherstellungsverfahren](./cli.md#recover-after-an-execution-owner-crash).

## Log-Routing des Owners ändern {#changing-owner-log-routing}

Eine von aktuellem Omnitron erzeugte launchd-Unit bewahrt strukturiertes stdout zusammen mit stderr auf; systemd verwendet das native Journal. Siehe [Owner- und Supervisor-Journals](./observability.md#owner-and-supervisor-journals) für Pfade und Aufbewahrungsgrenzen. Zuvor erzeugte launchd-Units können noch `StandardOutPath=/dev/null` enthalten.

Behalten Sie bei einer reinen Protokollierungskorrektur exakt die Owner-Runtime, die Node-Programmdatei, die Argumente, die Umgebung und die Neustart-Richtlinie bei. Sichern Sie die installierte Unit und ändern Sie ausschließlich ihr stdout-Ziel. Bereiten Sie den Rollback vor dem Entladen des Jobs vor: Das bloße Ändern einer plist auf der Festplatte repariert das stdout des laufenden Owners nicht. Stoppen Sie Backend und Owner geordnet, verifizieren Sie die saubere Shutdown-Quittung des Owners, laden Sie den korrigierten Job neu und stellen Sie anschließend das Backend sowie das exakte Anwendungsinventar wieder her. Bestätigen Sie, dass neue JSON-Datensätze und stderr das Ziel erreichen. Schlägt der Start oder die Anwendungsintegrität fehl, stoppen Sie die Kandidaten-Jobs geordnet und laden Sie die gespeicherte Unit mit derselben festgeschriebenen Runtime neu. Bewahren Sie Datenbanken und Experimentdaten auf; stellen Sie keinen veralteten Datenbank-Snapshot über neue Schreibvorgänge wieder her. Ein unsicheres Herunterfahren des Owners erfordert eine Bereinigung, keinen automatischen zweiten Owner.

## Langlebige RPC-Clients {#long-lived-rpc-clients}

Das Backend stellt nach einem abgebrochenen privaten Socket auch die Verbindung zum residenten Execution Owner wieder her. Jede Verbindung prüft erneut die Eigentümerschaft und Berechtigungen des Sockets und verifiziert anschließend die Identität des Owners, bevor zurückgehaltene Event-Cursor, Bestätigungen oder Mutationen gesendet werden. Ein anderer Owner wird niemals automatisch übernommen. Das Observation-Polling verwendet einen eigenen Transport mit einer Request-Deadline von vier Sekunden; eine langsame Monitoring-Anfrage kann weder verwaiste Polls ansammeln noch einen langlaufenden Anwendungsvorgang unterbrechen. Ein Fehler bei der Bestätigung löst eine von einem Observation-Fehler getrennte Diagnosemeldung aus. Beide werden aufgelöst, sobald der jeweilige Vorgang erfolgreich abgeschlossen ist.

Gleichzeitige Observation-Anfragen teilen sich denselben ausstehenden Vorgang. Die Aktivierung von Replay wartet auf diesen Vorgang, einschließlich Persistierung und Bestätigung, anstatt vorzeitig zurückzukehren, weil bereits ein periodischer Poll läuft. Ein fehlgeschlagener Schreib- oder Bestätigungsvorgang hinterlässt weiterhin Einträge im Journal des Owners und löst die Zustellungsdiagnose aus; der Abschluss einer Observation allein ist kein Nachweis für eine dauerhafte Zustellung.

Die von `createDaemonClient()` zurückgegebenen Clients sowie der Fleet-TCP-Client verbinden sich nach einer Trennung vom Backend beim nächsten Aufruf erneut. Mit `client.service(name)` bezogene Service-Handles bleiben nutzbar: Jeder Aufruf löst den Service über die aktuelle Verbindung auf. Netron ist weiterhin für Discovery, Serialisierung, Remote-Properties und Stream-Transport zuständig.

Wiederholte oder gleichzeitige `Netron.connect(address)`-Aufrufe teilen sich einen persistenten Peer auf dieser Instanz. Eine explizite Ersetzung bricht eine veraltete geplante Wiederverbindung ab. Getrennte Principals oder unabhängig verwaltete Verbindungen erfordern separate Netron-Instanzen mit eindeutigen IDs.

Binäre Transport-Handshakes haben eine begrenzte Lebensdauer. Ein Disconnect weist eine unvollständige Verbindung sofort ab; das Stoppen von Netron bricht ausstehende Handshakes und Reconnect-Timer ab. Ein verspäteter Disconnect einer früheren Verbindung kann keinen Ersatz-Peer mit derselben Identität entfernen.

Ein Aufruf, der bereits gesendet wurde, als die Verbindung abbricht, wird sofort mit `TransportLostError` einschließlich seiner `pendingPacketId` abgewiesen. Dies bedeutet ein unbekanntes Ergebnis, kein Request-Timeout. **Er wird niemals automatisch wiederholt (Replay):** Eine fehlende Antwort beweist nicht, dass eine Mutation nicht festgeschrieben wurde. Prüfen Sie die Operations-ID oder den aktuellen Zustand, bevor Sie entscheiden, ob Sie erneut senden. Live-Streams und Referenzen, die der alten Verbindung gehörten, müssen von ihrem Consumer neu geöffnet werden.

Während einer geordneten Übergabe erhalten neue Anfragen und Tasks eine explizite `SHUTTING_DOWN`-Abweisung, während bereits angenommene Aufgaben abgearbeitet werden. Eine erzwungene Trennung kann dennoch dazu führen, dass eine Antwort nicht mehr verfügbar ist. Die Zustellung persistierter Logs und Metriken ist ein separates Protokoll: Journale bzw. Outboxes behalten die ursprünglichen IDs bei, bis ein Datenbank-Commit bestätigt ist, sodass verlorene Bestätigungen sicher erneut zugestellt werden können. Siehe [Erfassung, Persistenz und Replay](./observability.md#capture-persistence-and-replay). Generische RPC-Aufrufe, Live-Streams und beliebige Event-Handler erhalten durch eine Transport-Wiederverbindung keine dauerhafte Zustellung.

Aktualisieren Sie langlebige Consumer auf diesen Client, bevor Sie sich auf den Backend-Austausch verlassen. Eine Aktualisierung des Backends kann keinen Client-Code ersetzen, der bereits in einem anderen Prozess geladen ist; ältere Consumer, die einen rohen Service-Proxy vorhalten, benötigen einen separaten kontrollierten Neustart mit der aktualisierten Abhängigkeit. Fixieren Sie diese Abhängigkeit unabhängig vom Backend, insbesondere bei Anwendungen mit registrierten Runtime-Integritätsprüfungen.

## Kurzlebige Socket-Probes {#short-lived-socket-probes}

Titan PM prüft alte Unix-Socket-Dateien, bevor eine Entfernung in Betracht gezogen wird. Eine aktive Verbindung bleibt bis zum ersten Server-Greeting, bis EOF oder bis zu einer begrenzten Frist von 250 ms geöffnet; nur ein explizites `ECONNREFUSED` auf einem alten, nicht mehr besessenen Pfad erlaubt die Entfernung. Dadurch wird vermieden, dass die Verbindung unmittelbar geschlossen wird, bevor eine beibehaltene Anwendung während des Backend-Starts ihr Greeting sendet.

Netron bricht zudem ein noch nicht gesendetes Greeting ab, wenn die Verbindung geschlossen wird, und überwacht das Ergebnis des Schreibvorgangs. Ein erwartetes Schließen vor dem Handshake ist ein Debug-Ereignis; ein Schreibfehler auf einer offenen Verbindung ist ein Fehler mit `connectionId`, Transport und `phase: handshake`. Unterdrücken Sie nicht pauschal alle Transport-Schreibfehler: Ein fehlgeschlagener Anwendungs-RPC erfordert eine eigene Zustellungsbewertung.

## Unterbrochener Vorgang {#interrupted-operation}

Prüfen Sie die Fehlermeldung des ursprünglichen Befehls sowie das private Execution-Verzeichnis, bevor Sie Maßnahmen ergreifen. Geben Sie Checkpoint-Inhalte niemals aus und veröffentlichen Sie sie nicht: Sie enthalten aufgelöste Konfigurationsdaten und Umgebungsvariablen.

| Zustand | Maßnahme |
| --- | --- |
| Schreibgeschützter Status benötigt, während der öffentliche RPC nicht erreichbar ist | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` meldet die Phase, `previousAdoptionChecked` und `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` oder `unconfirmed`), ohne den Zustand zu verändern |
| Vorbereitet, ursprüngliches Backend wurde noch nicht abgelöst | `omnitron backend abort /absolute/private/handoff-ID.json` nimmt es wieder auf |
| Backend abgelöst oder Kandidat fehlgeschlagen; kein Backend ist aktiv | `omnitron backend recover /absolute/private/handoff-ID.json` stellt das vorherige Artefakt mit einer neuen Epoche wieder her |
| Nachfolger ist bereit, aber die Veröffentlichung der Auswahl wurde unterbrochen | `backend recover` validiert dessen Artefakt, Owner, Epoche und Inventar und bestätigt anschließend diesen bestehenden Prozess |
| Verwalteter macOS-Benutzer-Hold im Zustand `prepared`, nachdem die wiederhergestellte Quelle `ready` gemeldet und sich beendet hat | `omnitron --json backend recover --certified-source --check`, anschließend `--review <sha256>`, um den unbestätigten Hold zu archivieren und die Fortsetzung mit demselben Release zu autorisieren |
| Backend-Marker gehört zu einem unbeteiligten aktiven Prozess oder zum ursprünglichen aktiven Backend | Die Wiederherstellung verweigert die Übernahme; prüfen Sie den Prozess oder brechen Sie eine noch nicht abgeschlossene Vorbereitung ab |
| Owner beendet, Inventar geändert oder Checkpoint veraltet | Eine automatische Wiederherstellung wird verweigert; gleichen Sie zunächst den tatsächlichen Anwendungszustand ab, bevor Sie Wartungsarbeiten planen |
| Journal-Commit ist ungewiss | Die Wiederherstellung liest das dauerhafte Grant, bevor eine weitere Epoche vorbereitet wird |

Wiederherstellungs-Checkpoints beschreiben einen bestimmten Austauschvorgang und sind kein fortlaufend aktualisiertes Backup des Projektzustands. Sie dürfen nach unzusammenhängenden Konfigurations- oder Anwendungsänderungen nicht erneut eingespielt werden.

Bei verwalteten macOS-Benutzerinstallationen, bei denen sich das vorherige Backend beendet hat, während der Owner im Zustand `prepared` verblieb, erfordert die Prepared-Source-Wiederherstellung einen Ersatz-Guardian, der `preparedSourceRecoveryProtocol: 1` ankündigt. Die Guardian-Ersetzung prüft zwischen `bootout` und `bootstrap` sowohl die beendete PID als auch die entladene launchd-Supervision und zeichnet `started` vor `bootstrap` auf, sodass das Fortsetzen eines unterbrochenen Schritts niemals doppelte `bootout`- oder `bootstrap`-Aufrufe ausführt. Bei einem dauerhaften Hold storniert der Guardian ausschließlich das exakt ursprüngliche, nicht festgeschriebene Ticket und fordert mit seiner persistierten `controllerId` ein Ersatz-Ticket an, anstatt eine verlorene Bestätigung erneut zu senden.

Bei der Überprüfung wiederhergestellter Infrastruktur im Rahmen einer `preparedSource`-Übergabe darf eine eingefrorene, in einen Timeout gelaufene Docker-Health-Probe (`exitCode: -1`) nur dann durch eine spätere erfolgreiche Probe (`exitCode: 0`) abgelöst werden, wenn Container-ID, `startedAt`, der Zustand „running/healthy“ sowie streng fortschreitende Zeitstempel übereinstimmen. `omnitron backend installation --recovery` trennt Umgebungsprüfungen von Writer-Prüfungen und meldet exakte `stateMismatch`-Kategorien (`readiness`, `probe-identity`, `probe-time`, `state` oder `missing`). Während einer Fortsetzung mit `--certified-source` ist eine Rotation des Worker-Pools nur zulässig, wenn Anwendungszugehörigkeit, Generationen, Watches und Worker-Anzahlen übereinstimmen und die Übernahme nativer Infrastruktur erneut verifiziert wird.

## Diagnose und Zugriff {#diagnostics-and-access}

`omnitron status --json` enthält `execution`; `omnitron backend status --json` meldet Owner-PID/-Identität, Controller-Epoche, Phase, Alter der Observation sowie Blocker. Bei fehlender Verbindung zum Owner gilt der Anwendungszustand als unbekannt. Das Backend schließt aus einem Ausfall des Kontrollkanals nicht darauf, dass Anwendungen gestoppt wurden. `execution.connection` meldet `connected`, `unavailable` oder `owner-changed`, den Zeitstempel der letzten erfolgreichen Observation sowie einen konkreten Fehler. Eine Observation, die älter als fünf Sekunden ist, gilt bereits als nicht verfügbar, noch bevor eine fehlgeschlagene Anfrage zurückkehrt. `omnitron backend status` verwendet den unabhängigen Control-Status-Endpunkt, falls das Anwendungsinventar nicht gelesen werden kann. Console Settings → General zeigt dieselben Verbindungsinformationen und die PID des Guardians für die unabhängige Supervision an; seine Statusleiste kennzeichnet beibehaltene Anwendungszahlen als veraltet und prüft die Erreichbarkeit des Backends unabhängig.

Wenn sowohl der Owner als auch das Backend `df0cf685` enthalten, tauschen reguläre Status-Polls und Übergabeprüfungen Prozessidentitäten, Health-Status und Event-Cursor aus. Eine Anfrage nach der jüngsten Ausgabe einer Anwendung liest deren Tail bei Bedarf. Während eines Rolling Upgrades verwendet ein älterer Peer weiterhin das vollständige Inventar. Der reguläre Befehl `omnitron logs` liest weiterhin erfasste Einträge einschließlich der vorgehaltenen Historie.

Der begrenzte Live-Observation-Puffer des Owners speichert 10.000 Events. Er ist nicht das dauerhafte Log-Archiv. Aktualisierte Owner-/Backend-Paare erfassen vollständige Anwendungseinträge in einem privaten SQLite-Journal und bestätigen exakte IDs sowie Inhalte erst nach Datenbank-Commit und Dateiprojektion. `capture: legacy-owner` kennzeichnet den älteren flüchtigen Pfad, bei dem Live-Log-Nachrichten auf 4.096 Zeichen gekürzt werden können; ein reines Backend-Update kann dies nicht beheben. Unbestätigte Live-Observations können nach einem Austausch erneut zugestellt werden, und ein Pufferüberlauf bleibt eine sichtbare Diagnosemeldung. Nutzen Sie den [Ingestion-Status](./observability.md#interpreting-diagnostics) und Replikationsbelege, um die dauerhafte Zustellung unabhängig vom Live-Puffer zu bewerten.

Menschliche Viewer-, Operator- und Administrator-Rollen sowie die explizite Mesh-Observer-Identität können den Backend-Status lesen. Die Aktivierung von Artefakten erfordert den lokalen Administrator-Unix-Socket. HTTP-Administratoren können diese private Kontrolladresse nicht abrufen. Netron erzwingt die Methodenrichtlinie für die Identität des Aufrufers. Die lokale CLI verwendet die vom Betriebssystem autorisierte Administrator-Identität auf dem Unix-Socket. Die Console nutzt das angemeldete Konto über HTTP und WebSocket. Pfade zu ausführbaren Artefakten werden ausschließlich über die lokale administrative Schnittstelle akzeptiert.

Die lokale Anwendungstopologie verbleibt im Owner. Öffentliche Backend-Transporte verbinden sich über ein Update hinweg neu. Direkte externe Consumer von Anwendungsdiensten, die über den früheren Netron-Transport des Daemons bereitgestellt wurden, werden nicht automatisch an den Owner weitergeleitet; validieren Sie solche Integrationen, bevor Sie die residente Ausführung aktivieren.

`OMNITRON_HOME=/absolute/instance` wählt ein isoliertes Daemon-Zustandsverzeichnis für Tests oder eine separat konfigurierte Instanz aus. Console-Container tragen einen instanzspezifischen Namen und ein Ownership-Label; die Standardinstanz behält `omnitron-nginx` bei. Ein Legacy-Container muss seine Eigentümerschaft über seinen Konfigurations-Mount nachweisen, bevor er ersetzt oder gestoppt werden darf. Das Herunterfahren einer Instanz ohne aktivierte Console entfernt niemals einen Console-Container. Anwendungspfade und Stack-Infrastruktur werden nicht neu zugeordnet; getrennte Listener und eine eigene Infrastrukturkonfiguration bleiben erforderlich. Ändern Sie nicht die Variable `HOME` der Shell, um einen Daemon zu isolieren.

## Eine Flotte verwalteter Backends aktualisieren {#upgrade-a-fleet-of-managed-backends}

Ein eigenständiger Controller kann ein Omnitron-Backend auf bis zu 128 registrierten Remote-Linux-Servern mit unabhängiger systemd-Überwachung verteilen und aktivieren. Alle Ziele müssen über einen gepinnten SSH-Host-Schlüssel, einen fehlerfreien Execution Owner und einen Guardian verfügen, der `kernelHandoff@1` ankündigt. Der Controller aktualisiert die Server in der angeforderten Reihenfolge und überprüft jeden Handoff, bevor er den nächsten Server für die Aktivierung kontaktiert. Anwendungsprozesse bleiben bei ihrem bestehenden Owner.

Die Flottenplanung führt auf jedem Node das reguläre `backend upgrade --check` des Kandidaten aus. CLI, Console und ein lokales Upgrade verwenden daher dieselben Owner-Verträge, denselben attestierten Datenbankbereich und dieselben Regeln zur Migrationskompatibilität. Ein eigenständiger Worker prüft seine SQLite-Registry; ein Controller oder ein eingebundener Worker prüft zusätzlich die PostgreSQL-Registry. Kompatible Prüfsummen-Metadaten setzen einen Guardian voraus, der sie verifizieren kann. Tatsächliche Schemaänderungen erfordern weiterhin die separate Datenbank-Transition; die Flotte wendet keine Migrationen an und umgeht keine Ablehnung durch den Guardian. Der Supervisor validiert bei der Anwendung des geprüften Plans die Identitäten des Kandidaten und der laufenden Instanz erneut.

Bei einem älteren Guardian sollten Sie dessen Übergang vor dem Wartungsfenster auf nativem Linux qualifizieren. Führen Sie dazu das Repository-Fixture auf einem isolierten nativen Host aus oder nutzen Sie den Workflow **Qualify a managed backend handoff** mit den vollständigen Commits der aktiven Version und des Kandidaten sowie der exakten Ziel-Node-Version. Für die Qualifizierung aus verifizierten lokalen Quellen sind weder eine Veröffentlichung auf GitHub noch auf npm erforderlich. Das Ergebnis muss die exakt getesteten Artefakte und Runtime-Rollen ausweisen; ein reiner Container-Test qualifiziert die native Service-Überwachung nicht. Der Test startet eine Anwendung, ersetzt den Guardian, überprüft die Owner-Identität und durchläuft ein Backend-Update sowie ein Rollback, während Anwendungsanfragen und Logs geprüft werden.
Das vollständige native Szenario aktualisiert zuerst den Guardian und verifiziert anschließend unter diesem Guardian den Backend-Austausch und das Rollback, die Absturzwiederherstellung sowie das Guardian-Rollback bei einem unterbrochenen Koordinator. Das separate `--backend-only`-Szenario behält den ursprünglichen Guardian bewusst bei und qualifiziert nur diesen enger gefassten Vorgang.

Dasselbe native Fixture qualifiziert mit `--owner-roundtrip` auch den Austausch eines Execution Owners. Es überprüft, dass der geprüfte Bestand genau seine private Zähler-Anwendung und keine eigenen Container enthält, und nutzt anschließend den regulären Digest-gebundenen Stack-Stopp. Derselbe Vorgang funktioniert mit dem beibehaltenen alten Backend und dem Kandidaten; dieses Fixture qualifiziert nicht die separate Erweiterung zur Infrastruktur-Beibehaltung. Es bestätigt das saubere Herunterfahren des alten Owners, wählt den Kandidaten über die öffentliche CLI aus und startet eindeutige Test-Betriebssystemdienste neu. Der Stack muss bis zu einem expliziten Start gestoppt bleiben. Das Fixture wiederholt die Sequenz für das Rollback, vergleicht das bestehende Migrationsjournal exakt und prüft, ob jeder aufgezeichnete Testprozess beendet wurde. Das Producer-Journal wird über beide Owner-Wechsel hinweg mit dauerhaften SQLite-Log-Zeilen verglichen: Zeitstempel und mehrzeiliger Text müssen ohne Verluste oder Duplikate übereinstimmen. Jeder private Linux-Owner-/Guardian-Dienst ist einschließlich seiner Kindprozesse auf 2 GiB Arbeitsspeicher, eine CPU und 128 Tasks begrenzt.
Dieses Szenario erfordert in einer realen Installation eine Anwendungspause; ein erfolgreicher Backend-Handoff qualifiziert keinen Owner-Austausch.

Execution Owner, Guardian und aktives Backend können drei verschiedene Runtimes verwenden. Beobachten Sie jede Rolle unabhängig und qualifizieren Sie die exakte Kombination mit `--initial-guardian` und `--initial-backend`; bei Auslassung verwenden beide standardmäßig das Owner-Artefakt. Das Rollback stellt jede ursprüngliche Rolle wieder her. Zum Beispiel vom Repository-Stammverzeichnis aus:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Um einen Entwicklungs-Stack und ein gepinntes Anwendungs-Release durch denselben Owner-Austausch zu testen, fügen Sie dem Befehl `--application-sdk <installed-package>` und `--application-sdk-commit <full-sha>` hinzu. Entnehmen Sie den SHA-Hash dem geprüften Anwendungs-Release. Vor dem Erstellen der Dienste verifiziert das Fixture den installierten Paketnamen, den sauberen Build-Stempel und den Commit. Das Ergebnis protokolliert den Commit des Anwendungs-Frameworks zusammen mit dem Commit und dem Artefakt-Hash des Execution Owners. Dies unterstützt ein Anwendungs-SDK, das unabhängig vom Controller veröffentlicht wird.

Verwenden Sie versiegelte Einweg-Artefakte, die für den Host und dessen exakte Node-Version erstellt wurden. Das Fixture verwendet private Anwendungsdaten und eindeutige launchd-/systemd-Jobs. Linux erfordert die Berechtigung zum Erstellen seiner isolierten Systemdienste. Die native GitHub-Qualifizierung umfasst den Owner-Austausch und das Rollback mit den ausgewählten vorherigen und Kandidaten-Versionen; ein separat versionierter aktiver Owner muss vor der Aktivierung weiterhin in seiner exakten Rollenkombination geprüft werden.

Verwenden Sie für ein Projekt, das einen MASTER-Controller benötigt, dasselbe Fixture mit `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Dies ist ein separater Modus gegenüber `--owner-roundtrip` und `--backend-only`. Die JSON-Datei muss Ihnen gehören, eine reguläre Datei mit den Berechtigungen 0600 sein und explizite Werte für `port` und `httpPort` enthalten. Bereiten Sie eine separate Loopback-PostgreSQL-Datenbank vor und übergeben Sie deren URL als `OMNITRON_DATABASE_URL`. Das Szenario exportiert `managedMasterScenario(context)`, verwendet `context.createClient()` für öffentliche Dienste, registriert seine Kind-PIDs mit `context.track(...)` und gibt erst nach bestandenen Assertions `{ success: true }` zurück. Das gemeinsame Fixture verwaltet den nativen Owner-/Guardian-Lebenszyklus sowie die Bereinigung; das Szenario darf keinen weiteren anonymen Daemon starten oder Migrationen duplizieren. Externe Datenbank-/Store-Fixtures bleiben in der Verantwortung des Aufrufers. Ein expliziter Unix-`DOCKER_HOST` wird an die native Runtime weitergeleitet, wobei konkurrierende Docker-Kontext-/TLS-Selektoren bereinigt werden.

OS-Unit-Dateien des Fixtures werden exklusiv erstellt und anhand von Identität, Inhalt und Berechtigungen nachverfolgt. Ein geprüfter Guardian-Plan autorisiert nur seinen exakten Ersatz; die Bereinigung lehnt eine ausgetauschte Datei ab. Dies schützt unbeteiligte Dienste selbst dann, wenn die Einrichtung oder der Übergang unterbrochen wird. Es handelt sich hierbei um isolierte Qualifizierungswerkzeuge und nicht um einen alternativen Aktivierungspfad für die Produktion.

Eine fehlgeschlagene Verfügbarkeitsprüfung zeichnet ihre Übergangsphase, separate HTTP- und Owner-RPC-Ergebnisse und -Dauern, zurückgegebene Prozessidentitäten sowie die Event-Loop-Verzögerung des Beobachters auf. Prüfen Sie `availability-probe-failed` in der Ausführungsausgabe und `probe-failures.jsonl` im beibehaltenen Fixture-Verzeichnis. Die Anwendung meldet außerdem langsame Schreibvorgänge der vom Fixture erwarteten Log-Nachweise. `availability-final` und die beibehaltene Datei `availability-summary.json` behalten die Zählerstände der Prüfungen auch dann bei, wenn eine spätere Phase fehlschlägt. Der unterbrochene Koordinator speichert seine Standardausgabe (stdout), Standardfehlerausgabe (stderr) und den abschließenden Fehler in `coordinator-result.json`; sein 180-Sekunden-Checkpoint-Budget schließt die vollständige Artefaktverifizierung ein. Ein Fehler in einem Kindprozess wird sofort gemeldet und nicht erneut als Bereitschaftsprüfung wiederholt. Die Fristen für HTTP- und RPC-Prüfungen bleiben unverändert. Ein Verfügbarkeitsfehler führt auch dann zur Ablehnung der Qualifizierung, wenn die Lebenszyklusübergänge erfolgreich sind; die vollständige Log-Aufbewahrung ist eine separate Prüfung.
Verwenden Sie für die einmalige Installation das [Verfahren für den Guardian-Übergang](#updating-the-guardian). Der Flotten-Handoff startet erst, nachdem der Guardian das Protokoll unterstützt. Die erste Management-Runtime muss über einen separat qualifizierten nativen Pfad installiert werden, anstatt einen älteren Guardian zu einem nicht unterstützten Flotten-Handoff aufzufordern.

### Den Batch auf dem Controller veröffentlichen {#publish-the-batch-to-the-controller}

Erstellen und qualifizieren Sie denselben sauberen Git-Commit für jede unterschiedliche Linux-Architektur und exakte Node-Version in der Flotte. Importieren Sie die versiegelten Verzeichnisse unter dem Daemon-Konto des Controllers. Eine Release-Pipeline kann diesen Schritt einmal pro Variante ausführen. Mehrere Server können denselben Build wiederverwenden.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Der private Katalog erfasst den Quell-Commit, die Zielplattform und Node-Version, den SHA-256-Hash der Runtime, den SHA-256-Hash des komprimierten Archivs sowie die Byte-Anzahl. Ein wiederholter Import desselben Builds ist unbedenklich. Eine abweichende Runtime für denselben Commit und dasselbe Ziel erfordert die Behebung der Build-Diskrepanz. Der Publisher kann fremde Architekturen aufnehmen, ohne die enthaltene Node-Binärdatei auszuführen. Nur der lokale Publisher kann Dateisystempfade angeben.

Der empfangende Node validiert Archiveinträge vor dem Entpacken und stellt die Berechtigungen jeder validierten regulären Datei wieder her, bevor der versiegelte Runtime-Hash verifiziert wird. Ausführungs-Bits bleiben selbst dann identisch, wenn der Dienst `umask 077` verwendet; der Empfänger ändert die prozessweite Maske nicht. Spezielle Modus-Bits, für Gruppen oder andere beschreibbare Einträge, Links außerhalb der validierten Archivstruktur sowie Eigentümerwechsel werden abgelehnt. Die Verteilung ändert weder die ausgewählte Runtime noch startet sie ein Backend.

### Verteilen, prüfen und aktivieren {#distribute-review-and-activate}

Ersetzen Sie für einen Canary-Lauf gefolgt von der Produktion den Platzhalter durch den tatsächlichen 40-stelligen Commit und die registrierten Node-Namen. Ohne Node-Argumente wählt der Controller alle registrierten Remote-Nodes in alphabetischer Reihenfolge ihrer Namen aus. Der lokale Controller hat ein eigenes Handoff-Verfahren.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Für einen qualifizierten Batch in einem geplanten Wartungsfenster können Verteilung, Qualifizierung und Aktivierung mit einem einzigen Befehl angefordert werden.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Mit `--stage` ordnet der Controller jede aktive Runtime einer exakten Katalogvariante zu, überträgt sie über die eingebundene SSH-Verbindung und weist die empfangende Installation an, sie zu verifizieren und zu speichern. Beim Staging bleibt die aktive Auswahl erhalten. Lassen Sie `--stage` weg, um Builds zu prüfen, die bereits über `omnitron backend install <runtime>` installiert wurden. Ein einzelnes blockiertes Ziel verhindert die Aktivierung des gesamten Plans. Ein erfolgreicher Plan erfasst das exakte Rollback-Artefakt, den Kandidaten, die aktuelle Auswahlrevision, die Backend-PID, den Owner sowie das Anwendungsinventar. Zudem bindet er den effektiven Konfigurations-Digest sowie die exakten Backup-Operations-IDs und -Revisionen. CLI und Console zeigen diese Abbruchberechtigungen vor der Anwendung an; abgeschlossene Backup-Archive bleiben erhalten.

Öffnen Sie in der Console **Nodes → Managed backend updates → Plan update**. Wählen Sie einen Katalog-Commit und selektieren Sie die Server in Canary-Reihenfolge oder wählen Sie explizit **All registered remote nodes**. Eine leere Auswahl autorisiert nicht die gesamte Flotte. Aktivieren Sie **Stage from controller catalog**, falls eine Verteilung erforderlich ist. Prüfen Sie die Ergebnisse pro Server und wählen Sie **Apply reviewed plan**. `?rollout=<plan-id>` in der Nodes-URL und `fleet rollout status <plan-id>` verweisen auf denselben persistierten Vorgang. CLI und Console zeigen den Gesamtstatus des Batches sowie das Ergebnis jedes einzelnen Ziels an. Wenn die Vorbereitung blockiert ist, prüfen Sie das betroffene Ziel in der Console oder dessen `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Der Grund beschreibt die fehlgeschlagene Prüfung. Meldet der Guardian beispielsweise einen laufenden Vorgang, prüfen Sie diesen Vorgang, bevor Sie einen neuen Plan vorbereiten. Der ursprüngliche Beleg bleibt unter seiner ID verfügbar.

Das erweiterte Workspace-Quell-Bundle-Panel meldet einen separaten Legacy-Vorgang.
Nach jedem erfolgreichen Handoff prüft der Controller die Anwendungsbereitschaft sowie die Owner-Identität und fährt mit dem nächsten Server fort. Wenn Ihr Abnahmeverfahren außerdem erfordert, dass ein Replikations-Watermark voranschreitet, eine öffentliche Transaktion erfolgreich ist oder ein Operator das Ergebnis prüft, verwenden Sie einen eigenen Plan für den Canary. Schließen Sie diese Prüfung ab, bevor Sie einen zweiten Plan für die verbleibenden Server einreichen. Administrative Sitzungen können einen Rollout vorbereiten, starten und abgleichen. Lesezugriff ermöglicht es Operatoren und Betrachtern, den Fortschritt zu verfolgen. Jeder Servervorgang prüft die Berechtigung des auslösenden Administrators erneut.

Eine reguläre Pool-Rotation kann nach der Qualifizierung eine PID oder einen Inventar-Digest verändern. Wenn die Auslieferung noch nicht begonnen hat, erstellen Sie einen neuen Plan und prüfen Sie dessen aktuelle Identitäten. Bewahren Sie den ursprünglichen Beleg für das Audit auf. Eine Ablehnung wegen veralteter Daten ist kein Beleg dafür, dass eine Aktivierung stattgefunden hat oder ein Rollback gelaufen ist. Prüfen Sie nach Beginn der Auslieferung die ursprüngliche ID. Verfolgen Sie einen noch laufenden Vorgang weiter und bereinigen Sie ein unklares Ergebnis, bevor Sie einen weiteren Plan erstellen.

Die automatische Wiederherstellung folgt der nachgewiesenen Controller-Freigabe des Nachfolgers und behält die geprüfte Konfiguration bei. Ihre Abbruchliste ist leer: Ein Rollback kann Backups nicht abbrechen, die nach der ursprünglichen Prüfung gestartet wurden. Ein neuer aktiver Versuch muss abgeschlossen sein, bevor das Rollback auslaufen kann. Historische Pläne ohne geprüfte Backup-Zulassung bleiben lesbar, können aber nicht aktiviert werden; bereiten Sie für das aktuelle Protokoll einen neuen Plan vor.

### Einen akzeptierten Knoten zurücksetzen {#reverse-an-accepted-node}

Setzen Sie ein erfolgreich akzeptiertes, fehlerfreies Ziel mit einer neuen Plan-ID zurück. Nennen Sie genau einen Knoten und verwenden Sie dessen vorherigen vollständigen Source-Commit. Die vorgehaltene Runtime ist bereits installiert; lassen Sie `--stage` daher weg.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Prüfen Sie das JSON vor dem Anwenden. Bestätigen Sie genau ein bereites Ziel sowie eine unveränderte Owner-Identität und PID. Sein `previous` muss der akzeptierten Runtime entsprechen. Sein `candidate` muss mit dem vollständigen SHA-256 übereinstimmen, der für diesen Knoten im Vorwärtsbeleg gespeichert wurde. JSON gibt vollständige Hashes aus.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Falls sich die Bereitschaft verschlechtert hat, stoppen Sie weitere Updates und prüfen Sie Auswahl, Owner und Inventar. Gleichen Sie einen unsicheren Beleg zuerst ab. Der Abgleich beobachtet das Ergebnis, ohne es rückgängig zu machen. Ein abgelehnter Rücksetzplan erfordert ein separat geprüftes Fenced-Wiederherstellungsverfahren.

### Einen Batch verfolgen oder einen unterbrochenen Handoff wiederherstellen {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Die Planung gibt eine ID zurück, während die Qualifizierung weiterläuft. Mit `--apply` wartet die CLI auf die Qualifizierung, bevor sie die geprüfte Identität übermittelt. Verwenden Sie `--json` für die Automatisierung und `--request-id <uuid>`, wenn ein Aufrufer eine idempotente Planung benötigt. Dieselbe ID bindet den angeforderten Commit, die Knotenauswahl und die Staging-Auswahl. Das Schließen eines Clients nach der Übermittlung belässt akzeptierte Arbeit auf dem Controller.

Bei einem Aktivierungsfehler stoppt der Controller das Dispatching weiterer Knoten und zeichnet das beobachtete Ergebnis auf. Vor dem Dispatching belässt eine Ablehnung die bestehende Instanz an Ort und Stelle. Ein `failed`-Ziel kann eine unveränderte ursprüngliche Runtime, PID und Auswahlrevision beschreiben. Ein `rolled-back`-Ziel erfordert einen Nachweis über die Aktivierung mit anschließender Rückkehr zur gepinnten vorherigen Runtime. Allein das Vorhandensein des vorherigen Artefakts beweist noch keinen Rollback.

Ein bestätigter Kandidat mit fehlgeschlagener Bereitschaft kann zurückgegeben werden, wenn der Guardian die Eigentümerschaft weiterhin verifiziert. Zuvor erfolgreiche Knoten behalten ihre akzeptierten Versionen. Ein Batch kann daher `failed` sein, während ein früheres Ziel `succeeded` ist und spätere Ziele nie ausgeliefert wurden. CLI und Console behalten diese zielbezogenen Ergebnisse bei, einschließlich des maßgeblichen Abgleichsergebnisses, solange ein anschließender Lesevorgang nicht verfügbar ist.

Ein `uncertain`-Beleg nach dem Dispatching blockiert ein neues Rollout, bis der Abgleich Live-Nachweise geprüft hat. Der Abgleich beobachtet den Knoten, ohne den Handoff erneut abzuspielen oder eine fehlerhafte Anwendung zu reparieren. Kann die Identität nicht nachgewiesen werden, bleibt der Vorgang unsicher. Erstellen Sie nach der Prüfung eines endgültigen Ergebnisses einen neuen Plan für alle verbleibenden Knoten.

Gewählte Multi-Controller-Cluster erfordern ein empfängerseitiges Fencing über Leader hinweg; dieser Workflow verweigert in einer solchen Konfiguration das Dispatching. Das Aktualisieren des Execution Owners, das Ändern von Node-Versionen oder das Anwenden von Schemaänderungen erfordert jeweils einen separat qualifizierten Übergang. Der lokale Console-Container folgt dem Veröffentlichungsverfahren seines Controllers.

### Erhalt der Service-Unit-Datei {#service-unit-file-preservation}

Die Systemd-Wiederherstellung bewahrt den Eigentümer und die Berechtigungsbits der geprüften Service-Datei, auch unter einer restriktiven Prozess-umask. Sie schreibt eine exklusive temporäre reguläre Datei, leert die Schreibpuffer, prüft die ursprüngliche Identität und den Inhalt erneut, ersetzt die Datei anschließend atomar und synchronisiert ihr Verzeichnis. Ein Symlink an einem der beiden Pfade oder eine gleichzeitige Änderung lehnt die Ersetzung ab, anstatt dem Link zu folgen.
