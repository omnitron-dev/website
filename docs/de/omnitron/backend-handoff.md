---
id: "de/omnitron/backend-handoff"
slug: "/de/docs/omnitron/backend-handoff"
title: "Backend-Austausch"
description: "Tauschen Sie eine Control Plane aus, während ein residenter Owner die Anwendungsprozesse beibehält."
locale: "de"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "9c5fa5ebfbad2af8"
---

# Backend-Austausch {#backend-replacement}

Die residente Ausführung trennt das Backend von dem Prozess, dem die Anwendungen gehören. `omnitron backend upgrade` tauscht das Backend aus, während der residente Owner die Anwendungs-PIDs, Pools, lokalen Topologierouten, Watcher und die Protokollierung auf Festplatte beibehält. CLI- und Console-Anfragen pausieren während des Austauschs und verbinden sich danach erneut; dies ist keine unterbrechungsfreie Verfügbarkeit der Control Plane.

Die residente Ausführung ist unter POSIX optional aktivierbar (Opt-in). Sie unterstützt den nicht verwalteten Betrieb sowie getrennte Betriebssystemdienste für den Execution Owner und den Backend Guardian. Ein veraltetes Einzel-Dienst-Layout wird abgelehnt: Das Abkoppeln eines Kindprozesses begründet keine unabhängige Dienst-Zuständigkeit. Der Austausch des Owners oder seiner Node-Runtime erfordert weiterhin ein Wartungsfenster für Anwendungen.

Eine visuelle Einführung in die Begriffe Owner, Guardian, Node-Topologie und Console finden Sie im [Architektur-Leitfaden](./architecture.md).

## Aktualisierungsmechanismus wählen {#choose-the-update-mechanism}

| Zweck | Einstiegspunkt | Abgrenzung |
| --- | --- | --- |
| Lokale Supervision, Console und erfasste Stacks aktualisieren | `runtime update prepare` / `apply` | Prüft den vollständigen lokalen Plan und kann die darin aufgeführten Anwendungen neu starten; siehe [lokale Runtime-Updates](./cli.md#local-runtime-updates). |
| Lokales residentes Backend austauschen | `backend upgrade <sealed-dist>` über den lokalen Supervisor | Behält den Owner und die Anwendungsprozesse bei. Die Flotte kann ihren initiierenden Controller nicht selbst aktualisieren. |
| Entfernte verwaltete Backends austauschen | `fleet rollout` oder Console **Nodes → Managed backend updates** | Verwendet versiegelte Builds und eine gemeinsame, dauerhafte Quittung (Receipt) über CLI und Console hinweg. |
| Älteren unabhängigen Guardian bootstrappen | Natives `backend guardian prepare` und geprüftes `apply` | Ein separates, qualifiziertes Wartungsfenster vor der Nutzung von `kernelHandoff@1`. Behält das ausgewählte Backend und den Owner bei. |
| Workspace-Bundle eines gekoppelten Hosts austauschen | `fleet upgrade` oder Console **Advanced · workspace source bundle upgrades** | Verwendet den veralteten Host-/App-Vertrag und kann Anwendungen neu starten. Unabhängig überwachte Hosts erfordern den Pfad für verwaltete Backends. |

Der erste Übergang von einem gekoppelten Daemon zu einem unabhängigen Owner erfordert weiterhin ein Wartungsfenster für Anwendungen. Weder ein Flottenplan noch ein Guardian-Update überträgt die Anwendungszuständigkeit auf einen neuen Owner-Prozess.

Bei einem lokalen Runtime-Update bleibt der von `prepare` erfasste Gesundheitszustand jeder Anwendung die Mindestanforderung für die Abnahme über `apply` bis zur endgültigen Abnahme. Wird bei der erneuten Prüfung ein schlechterer Zustand festgestellt, wird das Update vor der Zulassung oder Prozessänderungen abgelehnt und der geprüfte Plan bleibt unverändert erhalten. Ein besserer Gesundheitszustand allein ändert den Prüf-Digest nicht. Prüfungen zu Generation, Konfiguration, Runtime-Rolle und Infrastruktur gelten weiterhin; eine Worker-Rotation kann dennoch die geprüfte Generation oder das Inventar ungültig machen.

Die endgültige Abnahme umfasst alle Rollen, die Anwendungsbereitschaft, Source-Watches, beibehaltene Starts, die Console und die native Infrastruktur innerhalb einer einzigen Beobachtungsfrist. Eine vorübergehende Startbereitschaft unterscheidet sich von widersprüchlicher Eigentümerschaft und einem unbekannten Ergebnis. Eine abgelaufene oder verlorene Beobachtung bewahrt die unbestätigte Quittung; verwenden Sie `runtime update reconcile <digest>`, um einen vollständig beobachteten aktiven Kandidaten ohne erneuten Neustart abzunehmen. Informationen zur Wiederherstellungsentscheidung und zu den Befehlen finden Sie unter [lokale Runtime-Updates](./cli.md#local-runtime-updates).

Die Installation des nativen Dienstes kehrt zurück, bevor der Backend-RPC bereit ist. Während der geprüften Startbeobachtung meldet der JSON-`status` `DAEMON_UNAVAILABLE` sowie eine strukturierte Abwesenheit (`stopped`, `stale`, `silent` oder `unknown`). Die ersten drei bleiben innerhalb der gemeinsamen Frist anhängig; unbekannte Transportfehler und widersprüchliche Identitäten beenden die Abnahme. Ein fehlendes RPC wird niemals als Erfolg oder als Erlaubnis zum Starten eines weiteren Owners gewertet.

Auf dem aktuellen `main`-Stand übernimmt der Kaltstart die Erstellung der Console über denselben Lifecycle-Service wie explizite CLI-Befehle. Der geprüfte Plan wählt die Ziel-Console für ein Update und exakt die vorherige Console für eine Wiederherstellung aus, auch wenn das temporäre Wiederherstellungs-Backend eine andere Version hat. Eine zuvor deaktivierte Console bleibt deaktiviert. Das Runtime-Update beobachtet dieses Ergebnis, anstatt ein konkurrierendes `webapp start` zu starten. Warme Backend-Übergaben behalten die aktive Console bei. Wenn die Wiederherstellung Console-Assets aus einem anderen Release benötigt, muss der Kaltstarter `coldConsoleProtocol: 1` ankündigen. Die Wiederherstellung prüft diese Fähigkeit und das beibehaltene Console-Artefakt, bevor der Kandidat gestoppt wird; ein älterer, nicht unterstützter Starter belässt Quittung und Prozesse zur Inspektion verfügbar.

Die Wiederherstellung muss auch dann funktionieren, wenn das Backend nie bereit geworden ist. `xec update local-stage` erstellt und installiert eine versiegelte Reparatur-CLI, ohne sie auszuwählen oder ein aktives Backend vorauszusetzen. Diese CLI kann eine ältere exakte Quittung wiederherstellen, ohne ihre eigene Runtime zu aktivieren. Unter macOS verifiziert ein eng begrenzter Wiederherstellungspfad unabhängig einen leeren, untätigen, nicht beanspruchten Kandidaten-Owner, dessen Guardian, das ausgewählte Artefakt sowie native Prozessnachweise. Er erfasst diesen ausscheidenden Owner vor dem Stoppen seiner Dienste und nutzt anschließend die Wiederherstellung des ursprünglichen Plans. Ein lebendes Backend, eine Anwendung, ein Worker, eine ausstehende Operation oder eine unbekannte Prozessidentität schließt diesen Pfad aus. Die Quittung wird niemals manuell bearbeitet, und die normalen Wiederherstellungsprüfungen für ein aktives Backend bleiben bestehen.

Die Backup-Zulassung bei lokalen Updates folgt der dauerhaften nativen Quittung über Backend-Austausch und Wiederherstellung hinweg. Zeitpläne werden wieder aufgenommen, nachdem eine abschließende Quittung persistiert wurde, ohne dass eine separate Freigabebenachrichtigung erforderlich ist. Unbekannte Backup-Operationen behalten ihre Ressourcenansprüche bei; ein abgeschlossenes Runtime-Update löst sie nicht auf.

Stellen Sie sicher, dass das ausführende Update-Tool diesen Vertrag implementiert, und prüfen Sie die unabhängig beobachteten Runtime-Rollen; das Vorbereiten oder Installieren eines Artefakts allein aktiviert es nicht.

## Owner-Kompatibilität {#owner-compatibility}

Ein kompatibler RPC-Umschlag (Envelope) bedeutet nicht automatisch kompatibles Lifecycle-Verhalten. Ein versiegeltes Backend deklariert die benötigten Owner-Verträge; der Owner kündigt die Verträge an, die er implementiert. Der aktuelle Vertrag `stackControl@1` umfasst eine dauerhafte Stack-Absicht (Intent), Zulassungssperren (Admission Fences) und eine bestätigte Prozessbeendigung. Stack-Stopp und Start-Zulassung decken dasselbe vollständige Stack-Präfix ab, einschließlich beibehaltener Anwendungen mit veralteten verschachtelten Namen. Watch und Wiederherstellung können eine solche Anwendung nicht neu starten, solange ihr übergeordneter Stack gesperrt ist.

Der optionale Owner-Vertrag `executionScopes@1` nutzt diesen dauerhaften Mechanismus erneut für `{ project, stack, application? }`. Die privaten Netron-Operationen `inspectExecution`, `stopExecution` und `enableExecution` binden einen Anwendungsstopp an seine Start-Generation und die Revision des übergeordneten Stacks. Eine Kind-Sperre überdauert einen Owner-Neustart; das Aktivieren des übergeordneten Elements kann sie nicht aufheben. Das Fortsetzen des Kindelements erfordert seine beobachtete Intent-Revision. Die Wiederherstellung installierter Stacks lehnt ein separat gesperrtes Kindelement ab, bevor irgendein Prozess gestartet wird. Ältere Owner werden bereits vor RPC- oder Recovery-Statusänderungen abgelehnt.

Dieser Vertrag ist ein Owner-Primitiv. Die öffentliche benannte `stop`-Operation steuert weiterhin die aktuelle Ausführung, ohne diese dauerhafte Kind-Sperre festzuschreiben; sie darf nicht verwendet werden, um einen Ausschluss nach der Boot-Wiederherstellung zuzusichern. Es gibt außerdem keinen Console- oder CLI-Selektor, um eine einzelne Anwendung zwischen ihrem Arbeitsverzeichnis und einem Release umzuschalten. Die Aktivierung erfordert einen Owner-Übergang unabhängig von einem Backend-Update. Bereinigen Sie Kind-Sperren vor einem Downgrade des Owners explizit: Ein älterer Owner versteht sie nicht.

Der optionale Vertrag `stoppedStackReconciliation@1` ermöglicht es einem expliziten lokalen Stack-Start, den vollständigen Anwendungsgraphen eines gestoppten Stacks abzugleichen, unabhängig davon, ob seine Quelle ein ausgewähltes Release oder die registrierte Entwicklungskonfiguration ist. Der Owner validiert die aktuelle übergeordnete Revision, jede beibehaltene Generation sowie das Fehlen aktiver Prozess-Handles. Er widerruft veraltete Source-Watches und zieht nur Registrierungen zurück, die im ausgewählten Graphen nicht vorkommen. Logs, Release-Archive, Infrastruktur und andere Stacks bleiben unberührt. Stopp und Abgleich teilen sich eine gemeinsame laufende Ausführungsgrenze; ein paralleler Start kann den Stack nicht wieder öffnen.

Der Controller schreibt seine bestehende SQLite-Release-Auswahl hinter der dauerhaften Stopp-Sperre fest. Ein fehlgeschlagener Schreibvorgang, eine verlorene Antwort oder ein Watcher-Fehler belässt den Stack zur Inspektion sowie für einen expliziten erneuten Versuch oder ein Rollback gesperrt. Ein automatischer Boot-/Resume-Vorgang zieht beibehaltene Registrierungen niemals zurück. Dieser Vertrag ist für das Backend-Handoff optional; ältere Owner unterstützen weiterhin eine unveränderte Stack-Mitgliedschaft und lehnen eine Änderung des Graphen ab, bevor der Controller die Auswahl ändert. Die Aktualisierung des Owners selbst erfordert weiterhin ein Wartungsfenster für Anwendungen. Siehe [Anwendungen eines lokalen Stacks ändern](./releases.md#changing-a-local-stacks-applications).

Führen Sie die **CLI des Kandidaten** mit `backend upgrade <sealed-dist> --check` aus, bevor Sie die Aktivierung planen. Dies validiert die Owner-Identität und die Verträge der ausgewählten Instanz, bevor an einen Guardian delegiert oder das Backend geleert (Drain) wird. Die Prüfung läuft vor der Vorbereitung einer Übergabe erneut, und der Kandidat verifiziert seinen Owner unabhängig, bevor er die Kontrolle übernimmt. Ein älterer Owner ohne Fähigkeitsdeklaration kann eine neue Anforderung nicht erfüllen. Eine Versionsabweichung wird ebenfalls abgelehnt; bei einer höheren Versionsnummer wird keine Abwärtskompatibilität vorausgesetzt.

`backend status --json` legt `execution.ownerCapabilities` offen. Ein fehlendes Feld bedeutet, dass das Backend diese Verträge nicht meldet; ein leeres Objekt bedeutet, dass sein Owner keine angekündigt hat. `handoffSupported: true` beschreibt den Übertragungsmechanismus, nicht die Kompatibilität mit jedem zukünftigen Backend. Wenn ein erforderlicher Vertrag fehlt, lassen Sie das aktuelle Backend weiterlaufen und bereiten Sie einen kontrollierten Owner-Übergang mit Anwendungsinventar, Bereitschaftsbudgets und Rollback vor. Umgehen Sie die Ablehnung niemals durch das Ersetzen der aktiven Dateien oder das Ändern einer angekündigten Fähigkeit.

Der Kandidaten-Preflight hat ein Zeitlimit von 30 Sekunden. Fehlschläge bewahren einen strukturierten `BACKEND_PREFLIGHT_*`-Code zusammen mit dem Runtime-Hash, der Kind-PID, der verstrichenen Zeit, der zuletzt gemeldeten Ladephase, dem Exit-Status und begrenztem stderr. Das CLI-JSON behält dieselben über Netron übertragenen Fehlerdetails bei. Eine Ladefortschrittsmeldung dient nur der Diagnose: Die Zulassung erfordert weiterhin eine erfolgreiche Protokollantwort. Eine Zeitüberschreitung mit der Phase `not-reported` bedeutet, dass kein gültiger Fortschritt empfangen wurde; sie belegt keine bestimmte Ursache und rechtfertigt nicht die Aktivierung des Kandidaten.

Ein warmes Update erfordert `backendHandoffReviewProtocol: 1` auf dem aktiven Backend und seinem Guardian. `--check --json` gibt eine schreibgeschützte Zulassung zurück, die die Controller-Identität, den Digest der effektiven Konfiguration und die exakten Backup-Versuche enthält. Es kann ein bekanntes eigenes Backup inspizieren, während die Wiederherstellung `pending` ist; es veröffentlicht kein Bereit-Zertifikat, bricht keine Arbeit ab und autorisiert keine Außerdienststellung. Unbekannte Ergebnisse, Wiederherstellungen (Restores) und fremde Operationen blockieren die Prüfung weiterhin.

Ein eigenständiges `backend upgrade` ist eine unmittelbare Operation: Es holt in diesem Aufruf eine neue Zulassung ein. Ein separates `--check` ist eine Inspektion, keine gespeicherte Genehmigung. Fleet- und local-sync-Pläne behalten ihre geprüfte Zulassung über mehrere Aufrufe hinweg bei.

Die Anwendung der Zulassung nutzt die Compare-and-Set-Revisionsprüfungen des Backup-Operationsjournals. Ein abgeschlossener geprüfter Versuch wird ohne erneute Ausführung beobachtet. Ein neuer Versuch oder eine geänderte aktive Revision erfordert einen neuen Plan. Nach dem Drain friert der Controller seinen Checkpoint ein und vergleicht die Registry, die effektiven Definitionen, die aufgelösten Infrastrukturdeklarationen und nativen IDs, die Ausführungsumgebung, den Owner-Grant und das Anwendungsinventar mit der Prüfung. Der Kandidat prüft die native Infrastruktur vor der Außerdienststellung gegen genau diesen eingefrorenen Checkpoint. Eine verlorene Prepare-Bestätigung wird nicht erneut versucht: Inspizieren Sie vor dem Fortfahren das ursprüngliche Ticket und den Checkpoint.

## Erster Übergang {#first-transition}

Führen Sie `omnitron backend status --json` aus, bevor Sie ein Update planen. `mode: coupled` bedeutet, dass das Backend seine Worker direkt besitzt. Diese aktiven Forks und Threads können nicht auf einen anderen Elternprozess übertragen werden, ohne ihren Lebenszyklus zu verändern. **Der erste Übergang erfordert einen kontrollierten Anwendungsneustart.** Der Upgrade-Befehl weist einen Legacy-Daemon zurück, bevor irgendetwas gedraint oder gestoppt wird.

Bewahren Sie während eines genehmigten Wartungsfensters die aktuelle Konfiguration, die Projektregistrierungen, das laufende Inventar und den vorherigen Build auf. Fügen Sie Folgendes in die bestehende Daemon-Konfiguration ein; ersetzen Sie dabei nicht deren Authentifizierungs- oder Zugriffseinstellungen:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Das Verzeichnis muss dem Daemon-Benutzer gehören, den Modus `0700` aufweisen und kurz genug für Unix-Socket-Pfade sein (der längste generierte Socket-Pfad muss innerhalb von 100 Bytes liegen). Checkpoints und Sockets verwenden `0600`. Die Konfiguration muss serialisierbar sein; ausführbare Hooks gehören in die Anwendungs-Bootstrap-Module.

Starten Sie mit einem versiegelten Backend-Artefakt und überprüfen Sie den Zustand (Health) und die Einsatzbereitschaft (Readiness) der Anwendung, die Kind-PIDs, die Pool-Mitgliedschaft sowie die Integrität der registrierten Runtime. Anwendungs-Bootstrap-Worker verwenden den in ihrer Anwendung installierten Omnitron-Adapter und die eigene Titan-Instanz, wodurch die DI-Identität unabhängig vom Abhängigkeitsbaum des Backends gewahrt bleibt (Klassenmodul-Einträge erhalten zudem den exakt geladenen `RootModule`-Konstruktor in `afterCreate(app, RootModule)`, und vertrauenswürdige Owner binden dedizierte Single-Claim-Storage-Executors über `@omnitron-dev/omnitron/storage-bootstrap` ein). Ein inkompatibler oder fehlender Adapter wird mit einer expliziten Fehlermeldung zurückgewiesen.

## Build und Versiegelung {#build-and-seal}

Führen Sie Build und Tests in einem separaten Checkout- oder Staging-Verzeichnis durch. Erstellen Sie Abhängigkeiten niemals unterhalb einer laufenden Anwendung neu. Der Quellbaum muss sauber sein und das Backend muss eine gültige `BUILD.json` enthalten.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Der Freezer kopiert die installierte Runtime-Abhängigkeitsmenge (Dependency Closure) sowie die aktuelle Node-Programmdatei in einen neuen Verzeichnisbaum im Besitz des Instanzkontos (dabei werden nummerierte Pakete mit 4-facher Parallelität kopiert, die Node-22-Binärdatei bleibt erhalten und das Zusammenführen in ein bereits bestehendes Stammverzeichnis wird verweigert), schreibt Paket-Links innerhalb des Artefakts um und protokolliert Datei-Hashes in `RUNTIME.json`. Er führt keine Install-Skripte, Paket-Upgrades oder Netzwerkoperationen aus. Optionale Argumente im Format `package=compiled-package-directory` wählen explizit gebaute Workspace-Pakete aus; deren Versionen müssen mit dem installierten Abhängigkeitsgraphen übereinstimmen. Bewahren Sie das aktuelle versiegelte Artefakt für ein Rollback auf. Wenn das Paket die Console enthält, muss deren vollständige Ausgabe unter `webapp/dist/index.html` vorliegen; ein unvollständiges `webapp`-Verzeichnis wird abgelehnt. Headless-Pakete lassen dieses Verzeichnis weg. Binden Sie das Frontend vor der Versiegelung ein, anstatt ein installiertes Artefakt nachträglich zu modifizieren.

Verwenden Sie beim Starten dieses Releases die Node-Programmdatei und das CLI des Artefakts:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Permanente Installation und Kaltstart {#permanent-installation-and-cold-start}

`backend upgrade` installiert sowohl den Kandidaten als auch das Rollback in den permanenten Speicher der Instanz, bevor das Backend gedraint wird. Jedes Verzeichnis wird über seinen vollständigen SHA-256-Hash unter `$OMNITRON_HOME/runtime/releases/` adressiert. Beim Kopieren wird niemals ein laufendes Release verschoben oder überschrieben. Die kopierte Node-Programmdatei, das Backend und der Abhängigkeitsabschluss werden vor der Veröffentlichung und Ausführung erneut validiert; ein bestehendes Verzeichnis mit abweichendem Inhalt wird abgelehnt.

Der Start-Selektor wird transaktional in `runtime/state.db` gespeichert, wobei der bestehende Daemon-Statusspeicher mit voller SQLite-Persistenz (Durability) genutzt wird. Er protokolliert das aktuelle Release, das vorherige Release, die Selektor-Revision und ein separat angepinntes Launcher-Release. Ein exklusives Installations-Lease verhindert gleichzeitige Upgrader oder Selektoren; das Lease eines abgestürzten Installers kann wiederhergestellt werden. Der Kaltstart teilt sich dieses Lease, bis der Daemon initialisiert ist, und schließt so die Race-Condition zwischen Versionsauswahl und PID-Datei.

Verwenden Sie nach dem ersten erfolgreichen Upgrade den stabilen Einstiegspunkt:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Bei einem abweichenden `OMNITRON_HOME` befindet sich der Launcher im Verzeichnis `runtime/bin` der jeweiligen Instanz und behält den Instanzpfad bei. Er folgt dem ausgewählten Release und verwendet dessen eigene Node-Version. Auch die regulären Startpfade im Hintergrund (Detached) und im Vordergrund (Foreground) berücksichtigen den Selektor. Ein fehlendes, modifiziertes oder inkompatibles ausgewähltes Artefakt führt zu einem Fehler und niemals zu einem impliziten Fallback auf einen Quellcode-Checkout.

Der Vordergrund-Start gibt das Installations-Lease nach der Initialisierung frei, während der Daemon-Prozess weiterläuft. Ein Launcher, der an die ausgewählte Runtime weiterleitet, wartet auf diesen Prozess und übernimmt dessen Exit-Status. Die native CLI-Qualifizierung deckt den Detached-Start, den installierten Vordergrund-Start und die Weiterleitung aus einer anderen Runtime ab, einschließlich RPC-Shutdown und eines wiederholten Aufrufs gegen einen bereits laufenden Daemon.

So bereiten Sie eine Installation vor, während das Backend und der Execution Owner gestoppt sind:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` kopiert und verifiziert lediglich. `select` verweigert den Dienst bei einem laufenden Backend oder Owner, einer unvollständigen Aktivierung sowie einem inkompatiblen Migrationsübergang. Verwenden Sie `upgrade` für eine laufende residente Installation. Die Auswahl eines Releases spielt keinen alten Handoff-Checkpoint erneut ein: Ein normaler Kaltstart liest die aktuelle Projekt-Registry und Konfiguration. Ein aktiver Owner mit bestehenden Anwendungen erfordert weiterhin eine validierte Wiederherstellung anstelle eines Start-Abgleichs (Startup Reconciliation).

Die Aktivierungsabsicht wird vor der Außerbetriebnahme dauerhaft gespeichert; der Selektor wird erst nach Prüfungen der öffentlichen Einsatzbereitschaft (Readiness) und der Anwendungsidentität festgeschrieben. Wenn der Koordinator abstürzt oder die Veröffentlichung fehlschlägt, blockiert die unvollständige Aktivierung den Kaltstart. `backend recover` kann einen bereits einsatzbereiten Nachfolger verifizieren und bestätigen, ohne einen zweiten Controller zu starten; andernfalls stellt es das verifizierte Rollback wieder her, nachdem nachgewiesen wurde, dass das Backend nicht mehr läuft und das Owner-Inventar unverändert ist. Administrative Diagnosen und Wiederherstellungsfunktionen bleiben in diesem Zustand über den stabilen Launcher zugänglich. Nach einer erfolgreichen Aktivierung wird das bewährte Management-Release zum Recovery-Bootstrap; ein fehlgeschlagener Kandidat kann es nicht ersetzen. Ein späteres Legacy-Rollback behält dieses funktionsfähige Management-Release bei.

`execution/active-backend.json` bleibt ein Diagnosebeleg. Die Installationsdatenbank fungiert als Start-Selektor. Es findet keine automatische Löschung von Releases statt: Bewahren Sie das ausgewählte Release, das Rollback- und das Launcher-Release sowie jedes Artefakt auf, das noch von einem Owner oder einer Anwendung verwendet wird. Insbesondere verlagert die Installation eines permanenten Backends einen bereits laufenden Owner nicht von seinem ursprünglichen Artefakt weg.

## Das Backend ersetzen {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` validiert sowohl Kandidaten- als auch Rollback-Artefakte, ohne laufende Anfragen zu entleeren (Draining).
Immer wenn erhaltene Infrastruktur vorhanden ist (einschließlich beibehaltener Project-Checkout-Gateway-Generationen), überprüft die Ersetzung **sowohl** die Kandidaten- als auch die Rollback-Übernahme vor der Delegierung an einen vorhandenen Guardian sowie erneut gegen den eingefrorenen Checkpoint vor der Stilllegung und unterscheidet dabei zwischen Container- und Peer-Ablehnungen anhand typisierter Issue-Codes (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Während der Abnahme nach dem Start bei einer unveränderten, vollständig übereinstimmenden laufenden Allokation schiebt `probe-pending` (veraltete oder fehlgeschlagene native Probe bei einer weiterhin gesunden Generation) die Abnahme innerhalb der Beobachtungsfrist auf, anstatt sofort fehlzuschlagen. `omnitron backend select <sha256> --check` unterstützt zusätzlich `--check-return <selected-sha256>` (inkompatibel mit `--schema-plan`), um Deployment- und Rückkehr-Runtimes, bidirektionale Migrationen sowie Live-Kaltstart-Infrastrukturvorschauen in einer einzigen schreibgeschützten Prüfung (`returnCheck`) zu verifizieren, und meldet `directPairRestartProtocol: 1`, wenn eine direkte kalte A→C-Ersetzung unterstützt wird, sowie `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) für über User-Service-Controller verwaltete Apps, die vor einem Owner-Wechsel eine erneute Auslieferung oder eine Receipt-Prüfung benötigen.
`omnitron --json backend install` meldet `receiverRetentionProtocol: 1` bei administrativen Receiver-Installationen und gibt `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) aus, wenn Vorab-Reserveprüfungen vor dem Kopieren ablehnen. Die Aktivierung wiederholt die Validierung vor der Stilllegung. Geänderte Datenbankmigrationsdateien werden standardmäßig abgelehnt. Eine kompatible Master-Schema-Erweiterung erfordert den unten beschriebenen separaten, exakten Plan. Eine Ersetzung prüft zudem das bestehende Migrationsjournal über den gemeinsamen Kysera-Runner von Omnitron, bevor der öffentliche Ingress geöffnet wird. Ausstehende, geänderte oder nicht genehmigte unbekannte Migrationen verweigern die Bereitschaft; diese Prüfung legt niemals einen Verlauf an und wendet keine Migrationen an. Legacy-Einträge ohne Prüfsummen bleiben durch `omnitron migrate verify --daemon` ausdrücklich unverifiziert. Das separate Anwenden einer Migration umgeht die Artefaktkompatibilitätsprüfung nicht.

Die Ersetzung durchläuft folgende Abgrenzungsphasen:

1. Aktive SSH-Sitzungen, Dateiübertragungen, Pipelines und Release-Builds abweisen. Zugelassene RPC-Aufrufe, Property-Operationen, Netron-Tasks und die Infrastruktur-Abgleichung bis zu ihren Antworten entleeren.
2. Kandidaten-/Rollback-Artefakte verifizieren und installieren; native Container-Identität und -Spezifikationen validieren. Projekteigentümerschaft, Retry-Backoff, Monitoring-Konfiguration und Anwendungsidentitäten in einem privaten Checkpoint erfassen.
3. Metrik-Polling und Alert-Auswertung pausieren. Das Einsammeln aller angeforderten Child-Samples abschließen und den akzeptierten Batch persistieren. Abwarten, bis bereits laufende Alert-Arbeiten abgeschlossen sind. Sobald diese Schritte erfolgreich sind, den neuen Controller-Grant aufzeichnen, bevor seine erste Mutation zugelassen wird. Der Owner prüft die Epoche bei Schreibvorgängen und Bestätigungen.
4. Nur Backend-Dienste stilllegen. Der Owner führt die Anwendungen weiter aus und erfasst weiterhin Logs.
5. Den Kandidaten starten und bestehende Infrastruktur übernehmen. Öffentliches RPC öffnen und Metrik-Polling fortsetzen, sobald der Kandidat bereit ist.
6. Öffentliche Bereitschaft, Owner-Identität, Epoche, Anwendungs-PIDs, Startzeiten und Neustartzähler verifizieren. Erst danach die Stilllegung abschließen.

**Wenn der Handoff vor der Stilllegung in ein Timeout läuft.** Das bedienende Backend nimmt das Polling wieder auf.
Prüfen Sie `omnitron --json backend installation` auf eine unvollendete Aktivierung und `omnitron --json status` für die Owner- und Anwendungsgenerationen.
`omnitron --json metrics` zeigt den letzten festgeschriebenen Schreibvorgang, eingereihte Samples und die in diesem Prozess verworfene Anzahl.

Ein bedienendes Backend, das ab `0f4b697b` oder einem Nachfolger gebaut wurde, meldet, worauf es bei Ablauf der 30-Sekunden-Frist gewartet hat. Beispielsweise kennzeichnet `child metric sampling` einen ausstehenden Pull, `metric storage flush` die Persistierung und `writing the firing delivery receipt` einen Datenbank-Schreibvorgang nach dem Versand eines Alerts. `pendingSamples` und `writing` zeigen die Metrik-Warteschlange zu diesem Zeitpunkt. Die Metrik-Persistierung kann abgeschlossen werden, während eine Benachrichtigung noch zugestellt wird. Ältere Builds meldeten für all diese Wartezeiten ein einziges Metrik-Timeout.

Ein Pool kann einen Worker nach dem Handoff gemäß seiner normalen Recycling-Richtlinie ersetzen. Vergleichen Sie zuerst das zum Zeitpunkt der Übergabe erfasste Inventar. Ordnen Sie bei einem späteren PID-Wechsel die Worker-ID im Owner-Log ihrem Recycling-Grund (zum Beispiel `max_lifetime`) und ihrem Exit-Code zu.

Ein fehlgeschlagener Kandidat wird gestoppt und das vorherige Artefakt unter einer neuen Epoche gestartet. Ein Rollback verwendet keinen alten Grant erneut. Schlägt der Nachweis von Identität oder Inventarerhalt fehl, wird die automatische Wiederherstellung gestoppt, anstatt zu raten, welche Prozesse beendet oder neu gestartet werden sollen.

Ein Dienst, der vor der Erstellung eines Containers fehlgeschlagen ist, kann seinen Fehlerzustand übertragen, wenn eine native Docker-Inspektion bestätigt, dass der Container nicht vorhanden ist. Der Checkpoint bindet dieses Fehlen getrennt vom gewünschten Dienst und seinem Fehler; der Kandidat verifiziert es erneut und bewahrt den Fehlerzustand. Ein nicht verfügbarer Docker-Daemon ist kein Nachweis für das Fehlen. Ein fehlender zuvor beobachteter Container, eine geänderte Container-Identität/-Spezifikation oder ein Legacy-Checkpoint ohne diesen Nachweis verweigert weiterhin die Übergabe. Der Handoff repariert keine Infrastruktur und macht keinen fehlgeschlagenen Dienst wieder gesund.

### Ein früheres Mount-Receipt verifizieren {#historical-mounts}

Einige ältere Backends zeichneten Mounts in der von Docker zurückgegebenen Reihenfolge auf.
Während des Handoffs prüft der Kandidat jeden beibehaltenen Container einmal. Wenn der kanonische Vergleich abweicht, kann der Kandidat das vollständige frühere Receipt mit denselben Beobachtungen in ihrer ursprünglichen Reihenfolge vergleichen.
Es dürfen keine Vergleichsformate über Dienste hinweg gemischt oder alternative Reihenfolgen ausprobiert werden.

Nach einer Übereinstimmung verwendet der Monitor kanonische Vergleiche. Er behält die ursprüngliche Genehmigung für die Wiederherstellung bei und prüft die Ressourcen bei der Rückkehr erneut. Wenn erforderliche Nachweise fehlen, stoppt der Handoff. Eine geänderte Gateway-Datei erfordert ein separates [geprüftes Konfigurationsupdate](./releases.md#prepare-gateway). Ein laufender Container allein kann nicht beweisen, welche Konfiguration seine Worker geladen haben.

## Wiederherstellung nach einem Backend-Absturz {#recovery-after-a-backend-crash}

Ein versiegeltes residentes Backend führt neben dem Owner-Socket ein privates Wiederherstellungsjournal in `execution/recovery.db`. Es nutzt den Daemon-SQLite-Store mit `synchronous=FULL` weiter. Bevor es die Eigentümer-Buchführung ändert, macht es das vorherige Zertifikat dauerhaft ungültig; ein fehlgeschlagener Schreibvorgang verweigert die Mutation. Der letzte Snapshot bleibt privat für die Diagnose verfügbar, wird aber niemals als aktuelles Wiederherstellungszertifikat akzeptiert.

Alle fünf Sekunden liest ein ruhiges Backend seinen Owner, das Projekt-Registry und die Infrastruktur-Buchführung, ohne den Ingress zu entleeren, Container bereitzustellen oder Anwendungen zu pausieren. Es veröffentlicht nur eine stabile Generation ohne unvollendete Ausführungs-Mutation oder Lebenszyklus-Operation. Aktive SSH-Sitzungen, Übertragungen, Pipelines und Builds verhindern eine Zertifizierung. Unveränderte Snapshots werden nicht neu geschrieben. `execution.recovery` meldet `pending`, `ready` oder `unavailable` samt Begründung; eine ausstehende Operation ist kein Fehler der Anwendungsgesundheit.

Führen Sie `omnitron backend recover` ohne Checkpoint aus, um ein abgestürztes Backend aus seinem aktuellen Zertifikat wiederherzustellen. Es lehnt einen aktiven Controller, eine unvollendete Aktivierung, ein unverifiziertes oder abweichendes ausgewähltes Artefakt, ein extern geändertes Projekt-Registry, einen geänderten Owner-/Controller-Grant oder jegliche Abweichung im aufgezeichneten Anwendungsinventar ab. Die Infrastrukturübernahme prüft die tatsächlichen Container-Spezifikationen vor der öffentlichen Bereitschaft. Die Wiederherstellung bezieht einen neuen abgeschotteten (fenced) Grant und nutzt denselben validierten Ersetzungspfad wie ein geplantes Update; sie wiederholt niemals den Anwendungsstart oder Migrationen.

Ein Absturz während einer Mutation kann die Wiederherstellung unzertifiziert zurücklassen. Ein geändertes Prozessinventar, einschließlich eines Anwendungsneustarts nach dem Zertifikat, erfordert ebenfalls einen Abgleich statt einer automatischen Übernahme. Nutzen Sie den gemeldeten Grund und das private Journal zur Untersuchung; stoppen Sie keinen laufenden Owner, damit die Prüfung besteht. Wird die Wiederherstellung selbst nach der Vorbereitung ihres Grants unterbrochen, zeichnet die Runtime-Installation den expliziten Handoff-Checkpoint für `omnitron backend recover /absolute/private/handoff-ID.json` auf.

Zusätzliche gezielte Wiederherstellungs- und Upgrade-Steuerungen:

- **Rollback zertifizierter Kandidaten:** Wenn ein Kandidaten-Backend bereits sein eigenes Wiederherstellungszertifikat veröffentlicht hat, bevor eine abschließende Inventarprüfung fehlgeschlagen ist, können Sie den Rollback mit `omnitron backend recover <checkpoint> --certified-candidate --check` und `--review <sha256>` in der Vorschau prüfen und anwenden.
- **Kalte Wiederherstellung des aktuellen Zustands:** Nachdem ein geprüfter Writer unter einem `unconfirmed`-Hold beendet wurde, inspizieren Sie `omnitron backend installation --recovery` (`userServiceBinding`) und prüfen Sie die Wiederherstellung mit `omnitron backend recover --current-state --check`, gefolgt von `--review <digest>`.
- **Guardian-Checkpoint & vorgeprüftes Upgrade:** Bereiten Sie eine Guardian-Ersetzung aus einem bestehenden Wiederherstellungs-Checkpoint mit `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` vor oder führen Sie ein an eine gespeicherte Prüfdatei gebundenes Upgrade mit `omnitron backend upgrade <dist> --from-check <file>` aus.
- **Fortschrittsmeldungen, Revalidierung & automatisierte lokale Synchronisation:** Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` durch Zeilenumbrüche getrennte Fortschrittsereignisse auf stderr zu streamen. Verwenden Sie für einen unveränderten lokalen Entwicklungsumfang `pnpm exec xec update local-auto --status` und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (wartet auf jeder Seite bis zu 60 s auf vorübergehende `pending`-Wiederherstellungszertifikate mit `code: 'execution-busy'` während des Herunterfahrens/Startens; verwendet eine verifizierte installierte Runtime und einen passenden vorbereiteten Plan aus einem vorangehenden `--dry-run` weiter, baut den Controller inkrementell über Turbo, während der Controller-Verifier aus seinem eigenen Paket aufgelöst wird, berücksichtigt `OMNITRON_DEV_BUILD_ENV` für explizit auf der Allowlist stehende Compiler-Umgebungsvariablen und übergibt die Bereinigung nach der Abnahme an einen abgekoppelten Hintergrund-Worker, der in `runtime/accepted-cleanup.json` verzeichnet ist, während veraltete Rollenreferenzen in `runtime/local-updates/` nur über eine ununterbrochene Kette akzeptierter Owner-Handoffs freigegeben werden), `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>` (`stack revalidate --checkout-restart`) bei der Überbrückung eines früheren lokalen Backends, das vor der Wiederherstellung von Checkout-Gateway-Neustarts entstand, oder `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` für Host-Upgrades (einschließlich residenter Linux-User-Manager-Handoffs vom Typ `kind: 'user'`, die mit `xec host-operator --user-pair` gestaged wurden, wobei `verifyManagedBoot` installierte Receipts, ausführbare Dateien, Infrastruktur und Release-Bäume über residente Neustarts hinweg erneut nachweist).
- **Rollback-Kompatibilität für Studio und Flows:** Bevor Sie einen Controller auf ein älteres versiegeltes Release zurücksetzen, prüfen Sie `shared/controller-journal-formats.json` (`studioProviders: 1`) und entleeren (drainen) oder sperren (fencen) Sie aktive Studio-Team-Turns, gleichzeitige Adapter-Sitzungen und Peer-Flow-Transfers; ein älterer Controller aus der Zeit vor einem Journalformat kann neuere Room- oder Flow-Transfer-Datensätze nicht sicher erneut öffnen.

Das Journal installiert selbst keinen OS-Supervisor und verspricht keine Wiederherstellung nach einem Owner- oder Host-Ausfall. Der unverwaltete Modus erfordert weiterhin einen Operator oder externen Controller, der die Wiederherstellung aufruft, nachdem nachgewiesen wurde, dass das Backend tot ist.

## Unabhängige OS-Überwachung {#independent-os-supervision}

Ist `executionHost.enabled` aktiviert, schreibt `omnitron service install --prepare` einen prüfbaren Plan unter `runtime/supervision-plan`, ohne Prozesse zu stoppen oder OS-Dienste zu laden. Der Plan enthält die private Runtime-Konfiguration und beide Dienstdefinitionen. Bei einem laufenden Backend erfordert die Vorbereitung dessen aktuelles Recovery-Zertifikat und übernimmt die Umgebung aus diesem Prozess. Sie wartet bis zu 15 Sekunden auf ein ausstehendes Zertifikat und gibt zwischen den Versuchen das Installations-Lease frei, damit der Publisher Fortschritte machen kann. Jeder Versuch wiederholt die Zulassungsprüfungen; das Zertifikat muss sowohl zur aktuellen Backend-PID als auch zur ausgewählten Runtime passen. Eine abgelaufene Wartezeit meldet die konkrete Ablehnung und veröffentlicht keinen Teilplan. Diese Wartezeit stoppt niemals Prozesse und umgeht auch nicht die Recovery-Validierung. Die Installation behält die vorbereitete Umgebung über die Pause hinweg bei, anstatt sie durch die Werte der installierenden Shell zu ersetzen. Ein aktiver, nicht verwalteter Owner kann die OS-Dienst-Eigentümerschaft nicht im laufenden Betrieb wechseln: Führen Sie vor `omnitron service install` einen kontrollierten initialen Shutdown durch. Die Installation lehnt ein laufendes Backend oder einen laufenden Owner ab, anstatt sie implizit zu stoppen.

Der Standardplan bindet beide Rollen an die ausgewählte Runtime. Um einen anderen
installierten Owner vorzubereiten, verwenden Sie `omnitron service install --prepare --owner-runtime <sha256>`.
Der reguläre Artefakt-Verifier prüft dessen versiegelte Bytes, native Kompatibilität und
Ausführungsfähigkeiten gegen das ausgewählte Backend. Der Plan erfasst beide Hashes
und rendert jede Rolle aus ihrer eigenen ausführbaren Datei; die Installation erfordert denselben Owner-
und ausgewählten Backend-Hash sowie denselben Dienst-Scope. Dies ermöglicht eine explizit qualifizierte
Recovery-Kombination, ohne generierte Dienstdateien bearbeiten zu müssen. Es begründet jedoch keine Anwendungs- oder Datenschema-Kompatibilität:
Qualifizieren Sie diese separat, einschließlich etwaiger Einschränkungen beim Source-Watch.

Nachdem Sie die Instanz gestoppt haben, wiederholen Sie `omnitron service install --prepare`, um
einen anderen installierten Owner oder ein neu ausgewähltes Backend zu prüfen. Die Vorbereitung validiert
Struktur, Instanz, Ausführungsverzeichnis, Dienst-Scope und native Rollenidentitäten des
gespeicherten Plans. Sie kopiert die gespeicherte private Umgebung exakt, einschließlich ihrer
Secrets, selbst wenn die vorbereitende Shell keine entsprechenden Variablen besitzt. Ein ungültiger
gespeicherter Datensatz wird abgelehnt; die Vorbereitung ersetzt ihn nicht durch Shell-Standardwerte.
Prüfen Sie den neuen Plan vor der Installation. Die Installation lehnt geänderte Owner-
oder Backend-Auswahlen weiterhin ab, bis eine explizite Vorbereitung diese Bindungen aufgezeichnet hat.

Vorbereitung und Installation teilen sich die Runtime-Operationssperre. Die Installation erfordert zudem,
dass launchd-Jobs entladen sind oder systemd-Units inaktiv sind und kein Job in der Warteschlange steht,
und prüft Prozessnachweise erneut, bevor aktive Dateien geschrieben werden. Unbekannte OS-Abfrageergebnisse
führen zur Ablehnung der Installation. Stellen Sie für ein geplantes Owner-Wartungsfenster zunächst sicher,
dass ein bereites Recovery-Zertifikat, ein bereiter Guardian ohne ausstehende Operation und eine gefestigte
Runtime-Auswahl vorliegen; ein Zertifikat kann bereits bereit sein, bevor ein Handoff abgeschlossen ist.

Prüfen und stoppen Sie für ein Owner-Wartungsfenster jeden Anwendungs-Stack mit
`stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie anschließend
denselben Modus mit dessen Review-Digest aus. Dadurch bleiben Datenbanken, Caches, andere Stack-Container,
Eigentümerschaft und ausgewählte Releases erhalten, während die Anwendungsfortsetzung dauerhaft
deaktiviert und Watcher-/Recovery-Starts abgeschirmt werden. Bestätigen Sie das Beenden der Prozesse und jede
Knoten-Quittung (Receipt), bevor Sie native Owner-Dienste herunterfahren. Ersetzen Sie dies nicht durch einen
vollständigen Stack-Stopp, wenn der Plan vorsieht, dass die Infrastruktur verfügbar bleibt.
Beibehaltene Container allein belegen nicht die Sicherheit der Anwendungs- oder Datenschema-Wiederherstellung;
qualifizieren Sie die genauen Releases und die fachliche Wiederherstellung separat. Nachdem der neue Owner
verifiziert wurde, starten Sie die geprüften Releases explizit und prüfen Sie deren Health-Status. Ein Backend-
oder Owner-Neustart darf den Wartungsstopp nicht stillschweigend rückgängig machen.

Der Owner läuft unter macOS in `dev.omnitron.owner` bzw. unter Linux in `omnitron-owner.service`. Der bestehende Daemon-Dienst führt einen Guardian aus, der Eigentümer aller Backend-Generationen ist. Er nutzt dieselben Ersetzungs- und zertifizierten Recovery-Funktionen wie die CLI. CLI-Upgrades und Recovery delegieren über dessen privaten Unix-Socket, sodass ein über die Shell gestarteter Nachfolger der OS-Überwachung nicht entkommen kann. Die private Steuerungsidentität des ausgewählten Backends bestimmt dessen Instanz-Home vor der Supervisor-Suche; ein benutzerdefinierter öffentlicher Socket wird niemals auf die Standardinstanz der aufrufenden Shell umgeleitet. Die Recovery ermittelt die Instanz aus dem validierten Checkpoint oder dem zertifizierten Journal und prüft deren Ausführungsverzeichnis. Ein Guardian lehnt das Upgrade oder die Recovery einer anderen Instanz ab. Kein öffentlicher HTTP-Endpunkt legt diesen Socket frei.

Eine periodische Guardian-Health-Prüfung stellt keine Operator-Operation dar. Ein Befehl kann die Zulassung reservieren, während diese schreibgeschützte Prüfung abgeschlossen wird, für höchstens zehn Sekunden. Ein zweiter Befehl, eine aktive Recovery oder ein Shutdown wird abgelehnt. Die Zulassung wiederholt die Isolationsprüfungen vor Arbeitsbeginn. Ein per Timeout abgelaufener Befehl wird später niemals ausgeführt, und `operationPending` schließt den reservierten Befehl ein. Die Korrektur liegt im Guardian: Allein das Ersetzen des Backends kann das Zulassungsverhalten eines älteren Guardians nicht aktualisieren.

Bevor das Backend den verwalteten Owner akzeptiert, verifiziert es native launchd-/systemd-Haupt-PIDs, seinen Guardian-Elternprozess sowie unter Linux getrennte Owner-/Backend-cgroups. Konfigurations- oder Umgebungs-Flags allein können keine Isolation herstellen. Diensteinstiegspunkte verifizieren ihr gepinntes Artefakt vor dem Importieren der Runtime. Backend-Kandidaten verbleiben in der Prozessgruppe des Guardians; der Owner und die Anwendungsprozesse verbleiben in ihrem separaten Dienst.

Wenn ein Backend stirbt, stellt der Guardian es nur aus einem zertifizierten Checkpoint oder einer protokollierten unterbrochenen Aktivierung wieder her. Wenn der Guardian stirbt, startet das OS ihn neu und es gelten dieselben Eigentümerschaftsprüfungen. Recovery-Wiederholungsversuche verwenden ein begrenztes Backoff und bewahren den Grund auf, wenn der Zustand nicht nachgewiesen werden kann. `omnitron service status` liest die Guardian-Diagnose selbst dann, wenn das Backend nicht verfügbar ist; die privaten Dateien `execution/supervisor.log`, `supervisor-state.json` und `backend-startup.log` liefern die zugrunde liegenden Nachweise. Ein laufendes, nicht verifiziertes Backend wird niemals automatisch dupliziert oder beendet.

Der Owner-Dienst startet nach einem Absturz während desselben Host-Starts absichtlich nicht neu. Einige klassische Anwendungen verwenden separate Prozessgruppen, sodass ein neuer Owner nicht davon ausgehen kann, dass alle Prozesse seines Vorgängers verschwunden sind. Eine dauerhafte Quittung (Receipt) unterscheidet zwischen sauberem Shutdown, einem neuen Host-Boot und unklarer Eigentümerschaft. Bereinigen Sie die überlebenden Prozesse vor der Owner-Recovery; das bloße Ändern des Receipts ist keine Bereinigung. Ein reguläres `omnitron down` stoppt sowohl Dienste als auch Anwendungen, und `omnitron up` startet sie wieder. Reine Backend-OS-Neustarts behalten Anwendungen bei, sofern ein zertifizierter Checkpoint verfügbar ist.

Für den System-Scope führen Sie die Vorbereitung als Nicht-Root-Instanzeigentümer mit `omnitron service install --scope system --prepare` durch und lassen Sie anschließend einen Administrator die geprüften Unit-Dateien unter den gemeldeten Pfaden installieren. System-Units benennen dieses Konto explizit. Bereiten Sie die Anwendungs-Runtime nicht als root vor und kopieren Sie keine Secrets in Environment-Direktiven der Unit. Der private Überwachungsdatensatz behält die erforderlichen Runtime-Umgebungswerte bei; Unit-Definitionen enthalten lediglich den Instanzpfad.

### Migration eines bestehenden Linux-Knotens {#migrating-an-existing-linux-node}

Ein gekoppelter Daemon ist Eigentümer seiner Anwendungsprozesse. Sein erster Übergang zu unabhängigen Systemdiensten erfordert einen kontrollierten Anwendungsneustart. Nachfolgende **Backend**-Ersetzungen behalten den Owner, die Anwendungs-PIDs und die Runtime-Abhängigkeitsbindungen bei. Das Ersetzen des Owners selbst erfordert weiterhin ein Wartungsfenster.

Bereiten Sie eine versiegelte Kopie unter Verwendung der ausführbaren Node-Datei und der installierten Abhängigkeiten dieses Knotens vor. Validieren Sie vor dem Stoppen jeglicher Komponenten die Anwendungs-Bootstrap-Reader, den betrieblichen Health-Zustand, die Berechtigungen privater Sockets, die native Supervisor-Identität und die gespeicherte Umgebung. Sichern Sie die alte Konfiguration, Unit-Definitionen, Projektregistrierungen und Online-SQLite-Backups; bereiten Sie die neuen Owner-/Backend-Units sowie ein konkretes Rollback-Verfahren parallel zur laufenden Installation vor.

Ein Owner-Austausch erfordert zudem kalte Anwendungs-Recovery-Prüfungen in beide
Richtungen. Führen Sie die reguläre Release-Zulassung gegen die tatsächlichen Projektregistrierungen,
Konfigurationseingaben und ausgewählten Archive für den Kandidaten und das
Rollback aus. Das beibehaltene Start-Handle einer laufenden Anwendung beweist nicht, dass ein
frischer Owner deren Release nach einer Änderung dieser Eingaben laden kann. Erfolgreiche Backend-Handoff-Prüfungen
allein qualifizieren diese Recovery nicht. Beheben Sie Deklarationsabweichungen
vor dem Wartungsfenster; umgehen Sie während der Recovery niemals die Digest-Verifizierung.

Bootstrap-Kindprozesse und -Pools verwenden das deklarierte `cwd` der Anwendung und greifen
andernfalls auf deren Projektverzeichnis zurück. Persistente Dateien gehören dorthin oder in ein explizit
konfiguriertes Datenverzeichnis, niemals in die versiegelte Owner-Runtime. Validieren Sie diese
Grenze mit echten Kindprozessen; ein unveränderter Paket-Hash rechtfertigt keine
unerwarteten Schreibvorgänge in einen installierten Runtime-Verzeichnisbaum.

Bewahren Sie das bestehende Instanzkonto, das Home-Verzeichnis und die Anwendungs-Abhängigkeitsbindungen. Die Umstellung einer root-eigenen Legacy-Installation auf ein anderes Konto ist eine separate Migration: Sie kann Anwendungsdateien, Zugangsdaten und den Container-Zugriff beeinflussen. Der automatische Ablauf `service install --prepare` erfordert für neue Systeminstallationen weiterhin ein Nicht-Root-Konto. Eine vom Administrator geprüfte Migration einer bestehenden root-eigenen Instanz muss diese Identität und die privaten Steuerungspfade explizit beibehalten; sie autorisiert keinen zweiten Daemon und keine gemeinsam genutzten Sockets.

Deaktivieren Sie während des genehmigten Wartungsfensters das File-Watching, stoppen Sie die Anwendungen geordnet, überprüfen Sie, ob ihre Prozesse beendet wurden, und legen Sie anschließend den alten Daemon still. Aktivieren Sie die residente Ausführung, wählen Sie die versiegelte Runtime aus und installieren Sie die beiden unabhängig überwachten Dienste. Starten Sie den Owner vor dem Backend. Bestätigen Sie das ursprüngliche Anwendungsinventar, den betrieblichen Health-Zustand, das bereite Recovery-Zertifikat, getrennte native cgroups und die dauerhafte Protokollzustellung, bevor Sie zum nächsten Knoten übergehen.

Planen Sie Prozessstart und fachliche Einsatzbereitschaft (Domain Readiness) getrennt. Ein Stream-Prozessor kann
online sein, während er ein vollständiges Beobachtungsfenster rekonstruiert; eine gesunde Verbindung
oder eine laufende PID ist kein Beleg dafür, dass seine Ausgaben verwendbar sind. Legen Sie das Akzeptanzbudget
anhand der tatsächlichen Datenanforderungen, der Startlatenz und der Abtastkadenz des Workloads fest.
Beispielsweise kann ein fünfminütiges Eingabefenster eine weitere volle Minute
an der Grenze erfordern. Ein pauschales vierminütiges Health-Timeout würde ein unnötiges
Rollback erzwingen und eine zweite Lücke in dieser Eingabe verursachen.

Erfassen Sie die letzte ausstehende Prüfung, deren Grund und die verstrichene Wartezeit. Eine spätere
erfolgreiche Verbindung ersetzt einen früheren Socket-Fehler in der Diagnose; melden Sie
diesen veralteten Fehler nicht, wenn die fachliche Gesundheit (Domain Health) der eigentliche Blocker ist. Bewahren Sie das
ursprüngliche Health-Ergebnis auf und halten Sie abhängige Ausgaben zurück, bis sie besteht. Täuschen Sie niemals
Vollständigkeit vor, spielen Sie keine verpasste Prognose erneut ein und starten Sie einen gesunden
Collector nicht wiederholt neu, um eine Datenfenster-Warnung zu löschen. Nehmen Sie dieselben Readiness-Anforderungen
in die Rollback-Verifizierung auf. Wenn die Wiederherstellung der Runtime erfolgreich war, die Datenbereitschaft
jedoch noch aussteht, melden Sie diese Zustände getrennt und verifizieren Sie die Recovery, bevor Sie das
Wartungsprotokoll schließen.

Ein Rollback stellt Dienst-Eigentümerschaft, Konfiguration und die beibehaltene Runtime wieder her. Es muss zunächst nachweisen, dass der neue Owner und seine Anwendungsprozesse gestoppt wurden. Behalten Sie neu geschriebene Protokolle, Replikationsbestätigungen und Anwendungsdaten bei: Stellen Sie keinen SQLite-Snapshot aus der Zeit vor dem Übergang darüber wieder her. Bewahren Sie die Runtime- und Ausführungsjournale des fehlgeschlagenen Übergangs zur Diagnose auf.

Das Remote-Anwendungs-Deployment erkennt ein gefestigtes, versiegeltes, verwaltetes Backend anhand seiner ausgewählten Runtime, des nativen Guardian-Elternprozesses und getrennter Owner-/Backend-cgroups. Eine veraltete Auswahl oder ein nicht passender Prozess wird abgelehnt. Der gekoppelte `fleet upgrade`-Workflow lehnt einen unabhängig überwachten Knoten ab, bevor er eine Anwendung stoppt oder neu bindet. Verwenden Sie `fleet rollout` für registrierte, entfernt verwaltete Backends und `backend upgrade <sealed-runtime>/packages/0/dist` für den lokalen Supervisor. Behalten Sie Framework-Bundles bei, die weiterhin von Anwendungen referenziert werden.

## Prüfsummen-Metadaten für bestehende Migrationen {#checksum-metadata-on-existing-migrations}

Das Hinzufügen einer deklarierten Prüfsumme zu einer bestehenden prozeduralen Migration ändert deren Schemaoperation nicht. Die gemeinsame Kompatibilitätsprüfung, die bei der kalten Auswahl und beim Backend-Austausch verwendet wird, lässt diese Änderung nur zu, wenn alle Migrationsdateien und -ordner unverändert sind und die ausführbare Syntax der Registry nach dem Entfernen dieser literalen Prüfsummeneigenschaften identisch ist. Namen, Reihenfolge, importierte `up`/`down`-Bindings und SQL-Migrationsreferenzen müssen unverändert bleiben. Dynamische Einträge, geänderte Bodies, Hooks, zusätzliche Anweisungen und das Ersetzen einer bereits deklarierten Prüfsumme werden abgelehnt. Die Prüfung parst die Registries, ohne sie zu importieren oder Migrationscode auszuführen.

Ein älterer Guardian vergleicht weiterhin die vollständige Registry Byte für Byte. Die Kandidaten-CLI erläutert diese Einschränkung, bevor ein Drain-Vorgang begonnen wird. Nutzen Sie den [bestehenden Guardian-Übergang](#updating-the-guardian), um einen Guardian mit `migrationChecksumMetadata: 1` zu installieren, wobei das ausgewählte Backend, der Execution Owner und die Anwendungsprozesse beibehalten werden. Wiederholen Sie anschließend `backend upgrade --check` sowie den geprüften Backend-Übergang. Dies erfordert keinen Owner-Austausch; andere Änderungen an den Owner-Fähigkeiten bleiben ein separater Wartungsvorgang.

Durch diese Kompatibilitätsprüfung werden keine Zeilen der Migrationshistorie umgeschrieben oder übernommen. Historische Null-Prüfsummen bleiben unbekannt, einschließlich ihrer ursprünglichen Ausführungszeiten. Ein Rollback auf eine ältere Registry kann Prüfsummendeklarationen entfernen, löscht jedoch niemals aufgezeichnete Prüfsummen aus der Datenbank. Diese ältere Runtime kann jene Deklarationen möglicherweise nicht verifizieren; sie darf nicht als neuer Integritätsnachweis ausgewiesen werden. Geändertes SQL/Schema erfordert weiterhin den unten beschriebenen separaten Schema-Plan.

## Kompatible Schema-Erweiterung {#compatible-schema-expansion}

Schemaänderungen und der Austausch des Backends sind getrennte Vorgänge. `omnitron backend schema prepare` liest die Datenbank des laufenden Masters und speichert einen privaten Plan; `omnitron backend schema apply` wendet diesen Plan unter demselben Kysera-Advisory-Lock wie normale Omnitron-Migrationen an oder setzt ihn fort.

Wenn der aktive Launcher älter ist als diese Befehle, rufen Sie den verifizierten Kandidaten direkt auf: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Die bloße Installation eines Artefakts wählt dieses weder aus noch aktualisiert sie den laufenden Launcher. Nach erfolgreicher Backend-Aktivierung verwendet der stabile Launcher das ausgewählte Release.

Aktivieren Sie vor der Vorbereitung eine Kompatibilitätsbrücke, die das Schema-Erweiterungsprotokoll 1 unterstützt, während die bestehende Migrations-Registry beibehalten wird. Bei eigenständigen Diensten aktualisieren Sie den Guardian auf ein Release, das Schema-Pläne versteht. Beide Schritte erhalten den Execution Owner und die Anwendungsprozesse. Ein Legacy-Backend ohne das Kompatibilitätsprotokoll wird abgelehnt.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Die Vorbereitung installiert den versiegelten Kandidaten, ohne ihn als Backend auszuwählen oder auszuführen. Ab Omnitron 0.4.13 verwendet sie dieselbe aktuelle Ownership-Prüfung wie das Backend-Handoff: Ein bekanntes, lokal im Besitz befindliches Backup darf weiterlaufen, während die Datenbank inspiziert wird. Diese Prüfung bricht weder das Backup ab noch zertifiziert sie eine Wiederherstellung. Das Anwenden des Schemas erfordert weiterhin ein aktuelles Idle-Recovery-Zertifikat; durch die Vorbereitung allein wird kein DDL autorisiert. Der Plan identifiziert beide vollständigen Runtime-Hashes, die Instanz, die tatsächliche PostgreSQL-Datenbank- und Schema-Identität, unveränderte Migrations-Bodies, die geordnete Registry, exakte neue Prüfsummen, die aktuelle Historie sowie den beibehaltenen Owner. Er enthält kein Datenbankpasswort. Es kommen nur Migrationen infrage, die in der geprüften Richtlinie des Kandidaten ausdrücklich als abwärtskompatible Erweiterungen deklariert sind. Ein neuer Dateiname allein reicht nicht aus. Die veröffentlichte Richtlinie von 0.4.13 deckt Replikationsquittungsergebnisse, Metrikhistorien, Cluster-Leases und nullable Pipeline-Admission-Datensätze ab. Jeder Kandidat deklariert seine unterstützten Erweiterungen in `schema-expansion-policy.ts`. Ein Runtime-Rollback behält additive Spalten und deren Daten bei. Es darf keine destruktive Down-Migration ausführen, um geprüfte Anfragen oder die Recovery-Historie zu löschen. Qualifizieren Sie die beibehaltene Rollback-Runtime gegen das erweiterte Schema und dessen öffentliche DTO-Projektion.

Die Anwendung verifiziert die laufende Instanz und die Auswahl erneut. Es wird die exakte Kompatibilitätsquittung dauerhaft veröffentlicht, **bevor** DDL ausgeführt wird, und die Historie anschließend erneut über die gesperrte Kysera-Verbindung geprüft. Die Erfassung von Datenbank-Locks ist auf fünf Sekunden pro Lock und einzelne Anweisungen auf sechzig Sekunden begrenzt; eine blockierte Datenbank führt zu einem Fehler und nicht zu einer unbegrenzten Wartezeit auf das Schema. Eine Unterbrechung des Koordinators kann einen genehmigten Plan zurücklassen: Führen Sie denselben `apply`-Befehl erneut aus. Bereits festgeschriebene Erweiterungen werden anhand ihrer aufgezeichneten Prüfsummen erkannt und nicht erneut abgespielt. Unabhängige Änderungen an der Historie, Drift, fehlende Definitionen oder eine andere Datenbank brechen den Vorgang ab.

Das Daemon-Journal speichert nun neue Inhaltsprüfsummen über die nullable Prüfsummenspalte von Kysera. Bestehende Namen, Zeitstempel und unbekannte Legacy-Prüfsummen bleiben unverändert; dies beglaubigt alten Quellcode nicht rückwirkend. Eine schreibgeschützte Inspektion legt die Spalte niemals an. Während des Migrations-Setups fügt Kysera sie hinzu, während es seinen bestehenden Lock hält. Die bereitgestellte Journal- und Lock-Identität bleibt erhalten.

Eine Kompatibilitäts-Runtime akzeptiert eine zukünftige Migrationshistorie nur dann, wenn eine private Quittung zu ihrem eigenen unveränderlichen Artefakt, den ursprünglichen Migrations-Bodies, der Datenbankidentität und jeder beobachteten zukünftigen Prüfsumme passt. Dies unterstützt auch einen Kaltneustart, nachdem eine Migration festgeschrieben wurde, der Koordinator jedoch beendet wird, bevor der Plan als abgeschlossen markiert ist. Unbekannte zukünftige Zeilen oder solche ohne Prüfsumme werden abgelehnt. Eine Kompatibilitäts-Runtime kann keine Migrationen zurückrollen, die sie nicht besitzt.

In Builds, die `d52ccdde` enthalten, fügt die Warnmeldung **Linux storage degraded** die PostgreSQL-Migration `018_host_storage_alert` auf dem Master und die Migration `002_host_storage_alert` auf SQLite-Nodes hinzu. Betreiben Sie vor der Erweiterung ein kompatibles Backend, das lokal erzeugte Warnmeldungen von Ereignissen unterscheiden kann, die von einem authentifizierten Node empfangen wurden. Omnitron verifiziert den beibehaltenen Writer und den exakten Migrations-Body. Ein früheres Ereignis, dessen Herkunft nicht festgestellt werden kann, bleibt als unverifiziert in der Historie. Der Master bindet das neue Schema in seiner lokalen Quittung an beide versiegelten Runtimes. Ein SQLite-Node wendet seine Migration beim Start an und kann mit intakter lokaler Historie zu diesem kompatiblen Backend zurückkehren.
[Host-Speicherdiagnose](./diagnostics.md#host-storage-health)

Um zur beibehaltenen Brücke zurückzukehren, verwenden Sie `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Das Schema bleibt erweitert. Sowohl Upgrade als auch Rollback validieren den angewendeten Plan und die Datenbank erneut; `--schema-plan` ist keine allgemeine Kompatibilitäts-Außerkraftsetzung. Bewahren Sie den Plan, die Quittung, den Quittungsindex und beide versiegelten Releases so lange auf, wie ein Rollback erforderlich bleibt.

Ab Omnitron 0.4.13 kann eine gestoppte verwaltete Instanz anhand derselben angewendeten Nachweise eine installierte Runtime auswählen:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Die Datenbank wird über die private verwaltete Umgebung inspiziert. Das ursprüngliche Rollback-Binary bleibt fixiert; ein korrigierter Kandidat muss den vollständigen Master- und Node-Migrationsbaum des Ziels beibehalten. Veröffentlichte Genehmigung, Datenbankidentität, Registry-Reihenfolge, Prüfsummen und Historie werden erneut validiert. Die Inspektion nutzt schreibgeschützte PostgreSQL-Sitzungen. Dabei werden weder DDL ausgeführt noch neue Genehmigungen erteilt. Die normale Anforderung eines gestoppten Dienstes sowie die Infrastrukturprüfung gelten weiterhin. Andere persistierte Formate, wie ein geprüftes unbekanntes Backup, können unabhängig davon ein älteres Backend verbieten, selbst wenn dessen SQL-Schema kompatibel ist.

Nach einem Rollback auf Anwendungsebene ist das additive Schema möglicherweise bereits festgeschrieben. Bereiten Sie für einen korrigierten Kandidaten mit **identischen Migrationsdefinitionen** eine neue Bindung aus dem beibehaltenen, angewendeten Plan vor:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Die Vorbereitung verifiziert die ursprünglichen versiegelten Runtimes, die Datenbankidentität, die Registry-Reihenfolge, Migrations-Bodies, Prüfsummen und die vollständige Ausführungshistorie. Sie behält die ursprüngliche Baseline bei; unbekannte Legacy-Prüfsummen bleiben unbekannt. Das Anwenden der neuen Bindung belegt denselben Migrations-Lock und führt kein DDL aus, wenn die geprüfte Erweiterung bereits abgeschlossen ist. Ein unvollständiger Plan muss zuerst fortgesetzt werden; eine neue Migration, eine geänderte Historie oder eine fremde Rollback-Runtime werden abgelehnt. Der ursprüngliche Plan und die Quittung bleiben für Audits und Rollbacks verfügbar.

Dieser Workflow deckt derzeit PostgreSQL-Erweiterungen auf dem Master ab. Lokale SQLite-Übergänge auf Nodes, destruktive Schemaänderungen, Reihenfolgeänderungen und Bearbeitungen bereits ausgerollter Migrations-Bodies erfordern einen separaten Rollout. Kein öffentlicher Console-Endpunkt kann Schema-Pläne oder lokale Artefakte ausführen.

## Den Guardian aktualisieren {#updating-the-guardian}

`omnitron backend guardian` verwaltet den Guardian unabhängig von der Backend-Auswahl und dem Execution Owner. Für unterstützte Benutzerdienste und qualifizierte Linux-Systemdienste mit root-Eigentümerschaft speichert `omnitron backend guardian prepare` einen Plan, und `omnitron backend guardian apply` wendet ihn an oder setzt ihn fort:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Übergeben Sie das versiegelte Runtime-Stammverzeichnis an `guardian prepare`, nicht dessen Unterverzeichnis `packages/0/dist`. Dieses kompilierte Verzeichnis dient als Eingabe für `backend upgrade`; der Guardian-Installer löst seine eigenen Dateien über das Runtime-Manifest auf. Ein überprüfter Rollback verwendet das jeweils für jede Rolle protokollierte Artefakt, wenn sich diese Releases unterscheiden.

Verwenden Sie eine Management-Runtime, die `--check` bereitstellt. Sie liest den vorbereiteten Plan ein und überprüft erneut das ausgewählte Backend, den Owner, das Inventar, ausstehende Operationen, die native Unit sowie die Linux-Stopp-Grenze, ohne den Übergang zu starten. Prüfen Sie vor der Freigabe `phase: prepared` und `checked: true`. Ein abgeschlossener Plan gibt seinen früheren Beleg (Receipt) mit `checked: false` zurück, was keine erneute Bereitschaftsprüfung darstellt. Apply führt die Prüfungen unter dem Installations-Lease erneut durch.

Nachdem Sie die aktuellen Nachweise geprüft haben, wenden Sie denselben Plan separat an.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Falls der installierte Launcher älter ist als diese Befehle, rufen Sie die `node`-Programmdatei des Kandidaten und `packages/0/dist/cli/omnitron.js` direkt auf. Die Vorbereitung verifiziert und installiert die versiegelte Management-Runtime, protokolliert die geladene Unit-Datei sowie die aktuellen Owner- und Anwendungsidentitäten und speichert einen privaten Plan. Dienste werden dabei nicht gestoppt. Die Aufzeichnung enthält die ursprüngliche Supervisionskonfiguration und die Unit für eine Wiederherstellung; veröffentlichen Sie deren Inhalt nicht.

Das aktive Backend liefert seinen öffentlichen Socket-Pfad über seinen authentifizierten privaten Steuerungsdienst. Das Auslesen dieser Konfiguration erfordert kein Wiederherstellungszertifikat. Mit `backupHandoffProtocol: 1` protokolliert der Plan zudem genau die lokal gehaltenen Backup-Versuche, die der Übergang abbrechen darf. Vorbereitung und `--check` inspizieren diese Operationen lediglich. Wiederherstellungen (Restores), unbekannte Ergebnisse sowie Operationen ohne bestätigte lokale Eigentümerschaft bleiben Blocker.

Apply übergibt die überprüften Referenzen an den regulären Backend-Handoff. Vor der Vorbereitung sowie erneut gegen den eingefrorenen Checkpoint vor der Außerbetriebnahme des alten Guardians validiert der Übergang das ausgewählte Backend-Artefakt und den Übernahmevertrag (Adoption Contract) erneut. Ein Versuch, der bereits abgeschlossen ist, wird ohne Replay übernommen; ein neuer oder geänderter aktiver Versuch erfordert einen neuen Plan. Nach dem Leerlaufenlassen (Draining) der genehmigten Backups bezieht das Backend seinen strikten Checkpoint und protokolliert eine Aktivierungsabsicht (Activation Intent). Erst dann stoppt Omnitron den nativen OS-Job des Guardians, ersetzt dessen Unit und private Konfiguration und startet den neuen Guardian. Das bestehende Backend-Release wird mit einer neuen Controller-Epoche wiederhergestellt. Die Owner- und Anwendungsprozesse verbleiben in ihrem separaten Job. CLI- und Console-Anfragen pausieren, während die Backend-Steuerung wiederhergestellt wird.

Geht die Antwort der Vorbereitung verloren, verbleibt der Plan im Status `preparing` mit einem persistierten SHA-256-Wert `prepareBinding`, der Plan-ID, Runtime-Hash, PID, Auswahlrevision, Controller-Grant und Konfigurations-Digests festpinnt (bei Abbruch gelöscht). Die Fortsetzung desselben Plans muss sein ursprüngliches Controller-Ticket und ein übereinstimmendes Binding vorfinden; eine unbestätigte Vorbereitung wird niemals wiederholt, und aus einer fehlenden Antwort wird niemals auf Erfolg geschlossen.

Ein Pool kann einen Worker recyceln, während ein Plan auf Prüfung wartet. Wenn die schreibgeschützte Prüfung ein geändertes Inventar vor der Außerbetriebnahme ablehnt, erstellen Sie einen neuen Plan und prüfen Sie dessen neue PID- und Inventarnachweise. Bewahren Sie den alten Beleg auf. Eine Änderung nach Beginn des Übergangs erfordert eine Inspektion der ursprünglichen Phase und des Checkpoints.

Der Plan ist fortsetzbar: Führen Sie nach einer Unterbrechung des Koordinators denselben `apply`-Befehl aus. Er lehnt geänderte Units, einen anderen Owner, ein geändertes Anwendungsinventar oder eine widersprüchliche Aktivierung ab. Ein abgeschlossener Plan gibt seinen ursprünglichen Beleg zurück, ohne einen weiteren Prozess zu starten; verwenden Sie `omnitron backend status` für den aktuellen Zustand. Um zu einem früheren Guardian zurückzukehren, erstellen Sie einen neuen Plan für dessen aufbewahrte versiegelte Runtime. Es wird keine Datenbankmigration durchgeführt, und die Kompatibilitätsprüfungen für Backend-Kandidaten bleiben wirksam.

Der Austausch des Guardians unterstützt Benutzerdienste unter launchd/systemd sowie unter root laufende Linux-Systemdienste mit einer geladenen, unabhängig stoppbaren Unit. Im System-Scope prüft die Vorbereitung die installierte Unit, ihre Programmdatei, die Stopp-Propagierung, Hooks und Drop-ins. Apply prüft diese Eigenschaften erneut und bewahrt Konto, Umgebung und Arbeitsverzeichnis der Unit. Erstellen und prüfen Sie für Installationen, die älter sind als der abgegrenzte (fenced) Fleet-Handoff, einen separaten Guardian-Plan. Die Aktualisierung der Runtime des Execution Owners erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Unter Linux darf die gesamte Guardian-cgroup ausschließlich den protokollierten Guardian und das Backend enthalten, ohne belegte untergeordnete Gruppen (Descendants). Eine Ablehnung meldet die relative Gruppe sowie erwartete/beobachtete PIDs getrennt von einem eingefrorenen oder mehrdeutigen Gruppenzustand. Eine Zustandsprüfung (Health Inspection) kann kurzzeitig einen weiteren Prozess in der Root-Gruppe starten. Während der Vorbereitung sowie bei der Stopp-Grenzprüfung nach dem Draining in `applySupervisorTransition` kann Omnitron bis zu 1,5 Sekunden zwischen vollständigen Inspektionen warten, wenn beide ursprünglichen Prozesse vorhanden sind (`observeServiceFence` mit einem `revalidate`-Callback). Dabei werden dieselben Prozesslebensdauern verifiziert und Owner-Inventar, Boot-Datensatz, Übergangsplan, Auswahl und Aktivierung nach Beendigung des transienten Kindprozesses erneut validiert, bevor die Guardian-Unit gestoppt wird (wobei Vorbereitung, Aktivierung oder Außerbetriebnahme niemals wiederholt werden). Bleibt die Ablehnung bestehen, inspizieren Sie die gemeldeten PIDs. Ein fehlender Prozess, ein belegter Descendant oder ein mehrdeutiger Gruppenzustand lässt die Inspektion fehlschlagen. Prüfung und Anwendung überprüfen den aktuellen Scope unmittelbar, einschließlich der Prüfung vor dem Stoppen der Unit.

Der Kernel definiert `cgroup.procs` als ungeordnete Prozessmenge und kann während eines Lesevorgangs eine PID doppelt ausgeben. Der Reader normalisiert die Reihenfolge und wiederholte Einträge, lehnt aber zusätzliche oder fehlende Prozesse weiterhin strikt ab. Prozesslebensdauern, Programmdatei-Identitäten und cgroup-Zugehörigkeit werden unabhängig voneinander zweimal geprüft; die Normalisierung setzt diese Prüfungen nicht außer Kraft. Siehe die [Linux-cgroup-v2-Schnittstelle](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Der Wiederherstellungs-Checkpoint-Monitor wiederholt einen als beschäftigt gemeldeten (busy) Snapshot einmalig nach 250 ms. Dadurch wird vermieden, dass ein kurzes Leerlaufen von Metriken wiederholt zur selben Phase einer gemeinsamen Fünf-Sekunden-Periode abgetastet wird. Ein beschäftigter Owner wird niemals zertifiziert: Controller-Generation, laufende (in-flight) Operationen und Eigentümerschaftsrevision müssen weiterhin übereinstimmen. Ein dauerhaft beschäftigter Zustand bleibt `pending`, und das Stoppen des Monitors bricht den geplanten Wiederholungsversuch ab.

## Grenzen beim Herunterfahren des Owners {#owner-shutdown-boundaries}

Ein Owner-Update ist ein vom Backend-Handoff getrennter Wartungsvorgang. Fahren Sie Anwendungen über den privaten Owner-Steuerungsdienst kontrolliert herunter (Drain), verifizieren Sie, dass deren PIDs beendet wurden, fordern Sie ein geordnetes Herunterfahren des Owners an und warten Sie auf dessen dauerhaften sauberen Beleg (Clean Receipt), bevor Sie den nativen Dienst entladen oder ersetzen. Eine Zeitüberschreitung gilt als fehlgeschlagener Übergang; starten Sie keinen zweiten Owner und fahren Sie nicht mit dem nächsten Host fort.

Neue systemd-Owner-Units verwenden `SendSIGKILL=no` unter Beibehaltung ihrer cgroup und `Restart=no`. Eine Stopp-Zeitüberschreitung überlässt unaufgelöste Prozesse einer expliziten Wiederherstellung; sie autorisiert kein erzwungenes Beenden (Kill). Bereits installierte Units behalten ihre alten Einstellungen bis zu einer überprüften Unit-Aktualisierung. launchd behält sein endliches OS-Timeout bei: Schließen Sie das private geordnete Herunterfahren ab, bevor Sie dessen Job entladen, anstatt ein unendliches System-Shutdown-Timeout zu konfigurieren.

Der Owner protokolliert die Phasen des Herunterfahrens (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Fehler beim Stoppen von Anwendungen überspringen nicht den abschließenden Beendigungsversuch des Prozessmanagers. Jeder fehlgeschlagene Anwendungsstopp, Manager-Drain, Beendigungs- oder Persistierungsschritt verhindert einen sauberen Beleg; wiederholte Aufrufe zum Herunterfahren behalten dieses fehlgeschlagene Ergebnis bei. Native PID-Lebensdauern und leere Prozessgruppen müssen weiterhin unabhängig verifiziert werden. Der öffentliche Anwendungsaufruf `stopAll` belässt den Manager nutzbar; nur der Owner/Lifecycle führt dessen endgültiges Herunterfahren aus. Bewahren Sie einen unsauberen Beleg und das native Journal auf. Die Wiederherstellung erfordert einen Nachweis über die protokollierte Lebensdauer des Owners, das gestoppte Anwendungsinventar und leere OS-Prozessgruppen; das bloße Ändern eines Belegs ist niemals ein Nachweis. Bewahren Sie diese Nachweise sowie den ursprünglichen Beleg auf, wenn Sie einen expliziten Abgleich (Reconciliation) protokollieren.

Der explizite Absturzabgleich (Crash Reconciliation) unterstützt launchd unter macOS sowie systemd-Systemdienste unter Linux. Die CLI versiegelt die native Beobachtung vor einem separat genehmigten Drain und verifiziert sie anschließend erneut, bevor eine einmalig verwendbare Bestätigung (Acknowledgment) ausgestellt wird. Die Vorbereitung setzt voraus, dass alle protokollierten früheren Owner-Identitäten nachweislich nicht mehr existieren und kein aktiver Owner-Socket vorhanden ist. Ein verbleibender Backend-/Guardian-Prozess und dessen Socket bleiben im versiegelten Inventar; sie verhindern nicht das Erstellen eines prüfbaren Plans. Sie müssen jedoch gemeinsam mit allen protokollierten Anwendungsprozessen und Sockets gestoppt werden, bevor die Bestätigung erfolgt. Die Vorbereitung autorisiert niemals einen Drain und startet keinen neuen Owner. Der Ersatz-Owner prüft dieselben Nachweise unter einer über einen vererbten Deskriptor gehaltenen Kernel-Sperre (`lockf` unter macOS, `flock` unter Linux). Nach Beendigung des Hilfsprozesses (Helper) bleibt die Sperre durch Node gehalten; beim Tod des Prozesses wird sie freigegeben, ohne dass veraltete Lock-Dateien gelöscht werden müssen. Der ursprüngliche unsaubere Beleg bleibt unverändert erhalten, und ein dauerhafter Verbrauchsdatensatz verhindert ein Replay bei einer unterbrochenen Veröffentlichung der Bestätigung.

macOS-Nachweise binden die launchd-Domäne und die Boot-Session-UUID, PID-Startidentitäten (Birth Identities), beobachtete Nachfolgeprozesse (Descendants), beibehaltene Prozessgruppen sowie Unix-Sockets im Ausführungsverzeichnis. Dies schließt Nicht-Node-Worker ein. Die Host- und Prozesslebensdauer-Fences teilen sich die stabile `kern.bootsessionuuid`; ein sich ändernder Legacy-Text von `kern.boottime` ist niemals ein Nachweis für einen Neustart. Ein unsauberer Legacy-Beleg wird aufbewahrt und kann nur durch einen expliziten versiegelten Abgleich an die aktuelle UUID gebunden werden. Saubere Legacy-Shutdown-Belege bleiben für den regulären Start gültig; die Log-Zusammenführung behält nicht vergleichbare aktive Legacy-Writer bei. Prozessstarts werden über einen gemeinsamen Identitätsvertrag für Log-Wiederherstellung, native Owner-Nachweise und Rollout-Koordination in UTC erfasst. Eine Legacy-Identität in Ortszeit bleibt mehrdeutig, solange ihre PID lebt; eine Änderung der Zeitzone des Beobachters kann weder den Prozesstod belegen noch einen Update-Fence freigeben. Neue macOS-Wiederherstellungspläne verwenden Protokoll 2, sodass ältere Wiederherstellungswerkzeuge sie ablehnen, statt die UTC-Identität fehlzuinterpretieren. Verwenden Sie für einen solchen Plan das aktuelle Wiederherstellungswerkzeug und den aktuellen Owner; ein Legacy-Owner erfordert ein separat geprüftes kompatibles Wiederherstellungsverfahren. Rollout-Journale behalten ein Null-Feld für die Legacy-Startzeit neben der kanonischen Lebensdauer bei, sodass ältere Backends während eines Rollbacks konservativ einen aktiven Writer beibehalten. Anders als Linux-cgroups können Prozessgruppen keinen nicht protokollierten Prozess aufdecken, der sich vor der Beobachtung abgekoppelt und neu untergeordnet (reparented) hat. Stellen Sie die vollständige protokollierte Kohorte bereit und prüfen Sie den Drain unabhängig; unvollständige native Beobachtungen lehnen die Wiederherstellung ab. Die Wiederherstellung sendet niemals Signale an Prozesse und übernimmt niemals deren Handles. Siehe das [CLI-Wiederherstellungsverfahren](./cli.md#recover-after-an-execution-owner-crash).

## Log-Routing des Owners ändern {#changing-owner-log-routing}

Eine von aktuellem Omnitron erzeugte launchd-Unit bewahrt strukturiertes stdout zusammen mit stderr auf; systemd verwendet das native Journal. Siehe [Owner- und Supervisor-Journale](./observability.md#owner-and-supervisor-journals) für Pfade und Aufbewahrungsgrenzen. Zuvor erzeugte launchd-Units können noch `StandardOutPath=/dev/null` enthalten.

Behalten Sie für eine reine Protokollierungskorrektur exakt dieselbe Owner-Runtime, Node-Programmdatei, Argumente, Umgebung und Neustartrichtlinie bei. Sichern Sie die installierte Unit und ändern Sie ausschließlich das stdout-Ziel. Bereiten Sie den Rollback vor dem Entladen des Jobs vor: Das bloße Ändern einer plist-Datei auf dem Datenträger repariert nicht das stdout des laufenden Owners. Stoppen Sie das Backend und den Owner geordnet, verifizieren Sie den sauberen Shutdown-Beleg des Owners, laden Sie den korrigierten Job neu und stellen Sie anschließend das Backend und exakt dasselbe Anwendungsinventar wieder her. Bestätigen Sie, dass neue JSON-Datensätze und stderr das Ziel erreichen. Falls der Start oder die Anwendungsgesundheit fehlschlägt, stoppen Sie die Kandidaten-Jobs geordnet und laden Sie die gespeicherte Unit mit derselben festgepinnten Runtime neu. Bewahren Sie Datenbanken und Experimentdaten auf; stellen Sie keinen veralteten Datenbank-Snapshot über neue Schreibvorgänge wieder her. Ein ungewisses Herunterfahren des Owners erfordert einen Abgleich (Reconciliation), keinen automatischen zweiten Owner.

## Langlebige RPC-Clients {#long-lived-rpc-clients}

Das Backend verbindet sich nach einer Unterbrechung des privaten Sockets ebenfalls wieder mit dem residenten Execution Owner. Jede Verbindung prüft erneut die Eigentümerschaft und Berechtigungen des Sockets und verifiziert anschließend die Identität des Owners, bevor zurückgehaltene Event-Cursor, Bestätigungen oder Mutationen gesendet werden. Ein anderer Owner wird niemals automatisch übernommen. Das Beobachtungs-Polling nutzt einen eigenen Transport mit einer Anfragefrist von vier Sekunden; eine langsame Überwachungsanfrage kann weder verwaiste Polls ansammeln noch eine langlaufende Anwendungsoperation unterbrechen. Ein Fehler bei der Bestätigung löst eine separate Diagnosemeldung aus, unabhängig von einem Beobachtungsfehler. Beide werden aufgelöst, sobald die jeweilige Operation erfolgreich ist.

Gleichzeitige Beobachtungsanfragen teilen sich dieselbe ausstehende Operation. Die Aktivierung des Replay wartet auf diese Operation – einschließlich Persistierung und Bestätigung –, anstatt vorzeitig zurückzukehren, nur weil bereits ein periodischer Poll läuft. Ein fehlgeschlagener Schreibvorgang oder eine fehlgeschlagene Bestätigung hinterlässt dennoch Einträge im Owner-Journal und löst die Zustellungsdiagnose aus; der bloße Abschluss einer Beobachtung ist kein Nachweis für eine dauerhafte Zustellung.

Die von `createDaemonClient()` zurückgegebenen Clients und der Fleet-TCP-Client verbinden sich beim nächsten Aufruf nach einer Trennung des Backends automatisch neu. Service-Handles, die über `client.service(name)` bezogen wurden, bleiben nutzbar: Jeder Aufruf löst den Service über die aktuelle Verbindung auf. Netron ist weiterhin für Discovery, Serialisierung, Remote-Properties und Stream-Transport zuständig.

Wiederholte oder gleichzeitige `Netron.connect(address)`-Aufrufe teilen sich einen persistenten Peer auf derselben Instanz. Eine explizite Ersetzung bricht einen veralteten geplanten Reconnect ab. Separate Principals oder unabhängig verwaltete Verbindungen erfordern separate Netron-Instanzen mit eindeutigen IDs.

Binäre Transport-Handshakes haben eine begrenzte Lebensdauer. Ein Disconnect weist eine unvollständige Verbindung sofort zurück; das Stoppen von Netron bricht ausstehende Handshakes und Reconnect-Timer ab. Ein verspäteter Disconnect einer früheren Verbindung kann keinen Ersatz-Peer mit derselben Identität entfernen.

Ein Aufruf, der bei Verbindungsabbruch bereits gesendet wurde, wird sofort mit `TransportLostError` einschließlich seiner `pendingPacketId` zurückgewiesen. Dies bedeutet ein unbekanntes Ergebnis, keinen Anfrage-Timeout. **Er wird niemals automatisch wiederholt:** Eine fehlende Antwort beweist nicht, dass eine Mutation nicht ausgeführt wurde. Prüfen Sie die Operations-ID oder den aktuellen Zustand, bevor Sie entscheiden, ob Sie erneut senden. Live-Streams und Referenzen, die der alten Verbindung gehörten, müssen von ihrem Consumer neu geöffnet werden.

Während einer geordneten Übergabe erhalten neue Anfragen und Tasks eine explizite `SHUTTING_DOWN`-Zurückweisung, während bereits angenommene Arbeit abgearbeitet wird. Ein erzwungener Disconnect kann dennoch dazu führen, dass eine Antwort nicht mehr verfügbar ist. Die persistierte Zustellung von Logs und Metriken ist ein separates Protokoll: Journale/Outboxen behalten die ursprünglichen IDs bei, bis ein Datenbank-Commit bestätigt ist, sodass verlorene Bestätigungen sicher per Replay nachgeliefert werden können. Siehe [Erfassung, Persistenz und Replay](./observability.md#capture-persistence-and-replay). Generische RPC-Aufrufe, Live-Streams und beliebige Event-Handler erhalten durch einen Transport-Reconnect keine dauerhafte Zustellung.

Aktualisieren Sie langlebige Consumer auf diesen Client, bevor Sie sich auf die Backend-Ersetzung verlassen. Eine Aktualisierung des Backends kann keinen Client-Code ersetzen, der bereits in einem anderen Prozess geladen ist; ältere Consumer, die einen rohen Service-Proxy vorhalten, benötigen einen separaten kontrollierten Neustart mit der aktualisierten Abhängigkeit. Pinnen Sie diese Abhängigkeit unabhängig vom Backend, insbesondere bei Anwendungen mit registrierten Runtime-Integritätsprüfungen.

## Kurzlebige Socket-Probes {#short-lived-socket-probes}

Titan PM prüft alte Unix-Socket-Dateien, bevor eine Entfernung in Betracht gezogen wird. Eine aktive Verbindung bleibt bis zum ersten Server-Greeting, einem EOF oder einer begrenzten Frist von 250 ms geöffnet; nur ein explizites `ECONNREFUSED` auf einem alten, nicht zugeordneten Pfad erlaubt die Entfernung. Dadurch wird verhindert, dass die Verbindung unmittelbar geschlossen wird, bevor eine übernommene Anwendung während des Backend-Starts ihr Greeting sendet.

Netron bricht außerdem ein ungesendetes Greeting ab, wenn die Verbindung geschlossen wird, und beobachtet das Schreib-Ergebnis. Ein erwartetes Schließen vor dem Handshake ist ein Debug-Ereignis; ein Schreibfehler auf einer offenen Verbindung ist ein Fehler mit `connectionId`, Transport und `phase: handshake`. Unterdrücken Sie nicht pauschal alle Transport-Schreibfehler: Ein fehlgeschlagener Anwendungs-RPC erfordert eine eigene Zustellungsbewertung.

## Unterbrochene Operation {#interrupted-operation}

Prüfen Sie den Fehler des ursprünglichen Befehls und das private Ausführungs-Verzeichnis, bevor Sie Maßnahmen ergreifen. Geben Sie Checkpoint-Inhalte niemals aus und veröffentlichen Sie sie nicht: Sie enthalten aufgelöste Konfigurationen und Umgebungsvariablen.

| Zustand | Maßnahme |
| --- | --- |
| Schreibgeschützter Status benötigt, während öffentlicher RPC nicht erreichbar ist | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` meldet Phase, `previousAdoptionChecked` und `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` oder `unconfirmed`), ohne den Zustand zu verändern |
| Vorbereitet, ursprüngliches Backend ist noch nicht zurückgetreten | `omnitron backend abort /absolute/private/handoff-ID.json` setzt es fort |
| Backend zurückgetreten oder Kandidat fehlgeschlagen; kein Backend aktiv | `omnitron backend recover /absolute/private/handoff-ID.json` stellt das vorherige Artefakt mit einer neuen Epoche wieder her |
| Nachfolger ist bereit, aber die Veröffentlichung der Auswahl wurde unterbrochen | `backend recover` validiert sein Artefakt, den Owner, die Epoche und das Inventar und bestätigt dann diesen bestehenden Prozess |
| Verwalteter macOS-Benutzer-Hold im Zustand `prepared`, nachdem die wiederhergestellte Quelle `ready` veröffentlicht hat und beendet wurde | `omnitron --json backend recover --certified-source --check`, danach `--review <sha256>`, um den unbestätigten Hold zu archivieren und die Fortsetzung mit demselben Release zu autorisieren |
| Backend-Marker gehört zu einem unbeteiligten aktiven Prozess oder zum ursprünglichen aktiven Backend | Recovery verweigert die Übernahme; prüfen Sie ihn oder brechen Sie eine noch nicht zurückgetretene Vorbereitung ab |
| Owner beendet, Inventar geändert oder Checkpoint veraltet | Automatische Recovery wird verweigert; gleichen Sie den tatsächlichen Anwendungszustand ab, bevor Sie Wartungsarbeiten planen |
| Journal-Commit ist unsicher | Recovery liest den dauerhaften Grant, bevor eine weitere Epoche vorbereitet wird |

Recovery-Checkpoints beschreiben eine konkrete Ersetzung und kein fortlaufend aktualisiertes Backup des Projektzustands. Sie dürfen nicht nach unbeteiligten Konfigurations- oder Anwendungsänderungen erneut abgespielt werden.

Bei verwalteten macOS-Benutzerinstallationen, bei denen das vorherige Backend beendet wurde, während der Owner in `prepared` verblieb, erfordert die Prepared-Source-Recovery einen Ersatz-Guardian, der `preparedSourceRecoveryProtocol: 1` ankündigt. Die Guardian-Ersetzung verifiziert zwischen `bootout` und `bootstrap` sowohl die beendete PID als auch die entladene launchd-Supervision und zeichnet `started` vor `bootstrap` auf, sodass das Fortsetzen eines unterbrochenen Schritts niemals doppelte `bootout`- oder `bootstrap`-Aufrufe ausführt. Bei einem dauerhaften Hold storniert der Guardian ausschließlich das exakte ursprüngliche, noch nicht festgeschriebene Ticket und fordert ein Ersatz-Ticket mit seiner persistierten `controllerId` an, statt eine verlorene Bestätigung erneut zu versuchen.

Bei der Verifizierung wiederhergestellter Infrastruktur im Rahmen einer `preparedSource`-Übergabe darf eine eingefrorene, in ein Timeout gelaufene Docker-Health-Probe (`exitCode: -1`) nur dann durch eine spätere erfolgreiche Probe (`exitCode: 0`) abgelöst werden, wenn Container-ID, `startedAt`, Running-/Healthy-Zustand identisch sind und die Zeitstempel strikt fortschreiten. `omnitron backend installation --recovery` trennt Umgebungsprüfungen von Writer-Prüfungen und meldet exakte `stateMismatch`-Kategorien (`readiness`, `probe-identity`, `probe-time`, `state` oder `missing`). Während einer `--certified-source`-Fortsetzung ist die Rotation des Worker-Pools nur zulässig, wenn Anwendungszugehörigkeit, Generationen, Watches und Worker-Anzahlen übereinstimmen und die Übernahme nativer Infrastruktur erneut verifiziert wird.

## Diagnose und Zugriff {#diagnostics-and-access}

`omnitron status --json` enthält `execution`; `omnitron backend status --json` meldet die Owner-PID/-Identität, Controller-Epoche, Phase, das Beobachtungsalter und Blocker. Eine fehlende Owner-Verbindung macht den Anwendungszustand unbekannt. Das Backend schließt aus einem Ausfall des Steuerkanals nicht darauf, dass Anwendungen gestoppt wurden. `execution.connection` meldet `connected`, `unavailable` oder `owner-changed`, den Zeitstempel der letzten erfolgreichen Beobachtung sowie einen konkreten Fehler. Eine Beobachtung, die älter als fünf Sekunden ist, gilt als nicht verfügbar, noch bevor eine fehlgeschlagene Anfrage zurückkehrt. `omnitron backend status` verwendet den unabhängigen Control-Status-Endpunkt, falls das Anwendungsinventar nicht gelesen werden kann. Console Settings → General zeigt dieselben Verbindungsinformationen und die Guardian-PID der unabhängigen Supervision an; die Statusleiste kennzeichnet zurückgehaltene Anwendungszähler als veraltet und prüft die Erreichbarkeit des Backends unabhängig.

Wenn sowohl der Owner als auch das Backend `df0cf685` enthalten, tauschen routinemäßige Status-Polls und Übergabeprüfungen Prozessidentitäten, Health-Daten und Event-Cursor aus. Eine Anfrage nach der jüngsten Ausgabe einer Anwendung liest deren Tail bei Bedarf. Während eines Rolling Upgrades verwendet ein älterer Peer weiterhin das vollständige Inventar. Der reguläre Befehl `omnitron logs` liest nach wie vor erfasste Einträge einschließlich des aufbewahrten Verlaufs.

Der begrenzte Live-Beobachtungspuffer des Owners hält 10.000 Ereignisse vor. Er ist nicht das dauerhafte Log-Archiv. Aktualisierte Owner-/Backend-Paare erfassen vollständige Anwendungseinträge in einem privaten SQLite-Journal und bestätigen exakte IDs und Inhalte erst nach dem Datenbank-Commit und der Dateiprojektion. `capture: legacy-owner` kennzeichnet den älteren flüchtigen Pfad, dessen Live-Logmeldungen auf 4.096 Zeichen gekürzt werden können; ein reines Backend-Update kann dies nicht beheben. Unbestätigte Live-Beobachtungen können nach einer Ersetzung erneut abgespielt werden, und ein Pufferüberlauf bleibt eine sichtbare Diagnosemeldung. Nutzen Sie den [Ingestion-Status](./observability.md#interpreting-diagnostics) und Replikationsbelege, um die dauerhafte Zustellung unabhängig vom Live-Puffer zu bewerten.

Menschliche Viewer-, Operator- und Administrator-Rollen sowie die explizite Mesh-Observer-Identität können den Backend-Status lesen. Die Aktivierung von Artefakten erfordert den lokalen Administrator-Unix-Socket. HTTP-Administratoren können diese private Steueradresse nicht abrufen. Netron setzt die Methoden-Policy für die Identität des Aufrufers durch. Die lokale CLI verwendet die vom Betriebssystem autorisierte Administrator-Identität auf dem Unix-Socket. Console nutzt das angemeldete Konto über HTTP und WebSocket. Ausführbare Artefaktpfade werden ausschließlich über die lokale administrative Schnittstelle akzeptiert.

Die lokale Anwendungstopologie verbleibt im Owner. Öffentliche Backend-Transporte verbinden sich über ein Update hinweg neu. Direkte externe Consumer von Anwendungsservices, die über den früheren Netron-Transport des Daemons bereitgestellt wurden, werden nicht automatisch an den Owner weitergeleitet; validieren Sie diese Integrationen, bevor Sie die residente Ausführung aktivieren.

`OMNITRON_HOME=/absolute/instance` wählt ein isoliertes Daemon-Zustandsverzeichnis für Tests oder eine separat konfigurierte Instanz aus. Console-Container erhalten einen instanzspezifischen Namen und ein Ownership-Label; die Standardinstanz behält `omnitron-nginx` bei. Ein Legacy-Container muss seine Eigentümerschaft über seinen Konfigurations-Mount nachweisen, bevor er ersetzt oder gestoppt werden kann. Das Herunterfahren einer Instanz ohne aktivierte Console entfernt niemals einen Console-Container. Anwendungspfade und Stack-Infrastruktur werden nicht neu zugeordnet; eindeutige Listener und eine eigene Infrastrukturkonfiguration sind weiterhin erforderlich. Ändern Sie nicht `HOME` der Shell, um einen Daemon zu isolieren.

## Eine Flotte verwalteter Backends aktualisieren {#upgrade-a-fleet-of-managed-backends}

Ein eigenständiger Controller kann ein Omnitron-Backend auf bis zu 128 registrierten Remote-Linux-Servern mit unabhängiger systemd-Überwachung verteilen und aktivieren. Alle Zielsysteme müssen über einen gepinnten SSH-Host-Schlüssel, einen fehlerfreien Execution Owner und einen Guardian verfügen, der `kernelHandoff@1` ankündigt. Der Controller aktualisiert die Server in der angeforderten Reihenfolge und verifiziert jede Übergabe, bevor er den nächsten Server zur Aktivierung kontaktiert. Anwendungsprozesse verbleiben bei ihrem bestehenden Owner.

Die Flottenplanung führt auf jedem Node das reguläre `backend upgrade --check` des Kandidaten aus. CLI, Console und ein lokales Upgrade verwenden daher dieselben Owner-Verträge, denselben attestierten Datenbankumfang und dieselben Migrationskompatibilitätsregeln. Ein eigenständiger Worker prüft seine SQLite-Registry; ein Controller oder ein eingebundener Worker prüft zusätzlich die PostgreSQL-Registry. Kompatible Prüfsummen-Metadaten setzen einen Guardian voraus, der diese verifizieren kann. Tatsächliche Schemaänderungen erfordern weiterhin den separaten Datenbankübergang; die Flotte wendet keine Migrationen an und umgeht auch keine Ablehnung durch den Guardian. Der Supervisor validiert beim Anwenden des geprüften Plans sowohl die Kandidaten- als auch die Live-Identitäten erneut.

Für einen älteren Guardian sollten Sie dessen Übergang vor dem Wartungsfenster auf nativem Linux qualifizieren. Führen Sie das Repository-Fixture auf einem isolierten nativen Host aus oder nutzen Sie den Workflow **Qualify a managed backend handoff** mit den vollständigen Commits der aktiven und der Kandidatenversion sowie der exakten Ziel-Node-Version. Für eine Qualifizierung aus verifizierten lokalen Quellen sind weder GitHub noch eine npm-Veröffentlichung erforderlich. Das Ergebnis muss die exakt getesteten Artefakte und Runtime-Rollen ausweisen; ein reiner Container-Test qualifiziert keine native Service-Überwachung. Der Test startet eine Anwendung, ersetzt den Guardian, verifiziert die Owner-Identität und durchläuft ein Backend-Update sowie ein Rollback, während Anwendungsanfragen und Logs geprüft werden.
Das vollständige native Szenario aktualisiert zuerst den Guardian und verifiziert anschließend den Backend-Austausch und das Rollback unter diesem Guardian, die Absturzwiederherstellung sowie das Guardian-Rollback bei einem unterbrochenen Koordinator. Das separate Szenario `--backend-only` behält gezielt den ursprünglichen Guardian bei und qualifiziert nur diesen enger gefassten Vorgang.

Dasselbe native Fixture qualifiziert mit `--owner-roundtrip` auch den Austausch eines Execution Owners. Es prüft, ob der geprüfte Footprint exakt die zugehörige private Counter-Anwendung und keine eigenen Container enthält, und verwendet dann den regulären digest-gebundenen Stack-Stopp. Derselbe Vorgang funktioniert mit dem beibehaltenen alten Backend und dem Kandidaten; dieses Fixture qualifiziert nicht die separate Erweiterung zur Infrastruktur-Beibehaltung. Es bestätigt das saubere Herunterfahren des alten Owners, wählt den Kandidaten über die öffentliche CLI aus und startet eindeutige Test-Betriebssystemdienste neu. Der Stack muss gestoppt bleiben, bis ein expliziter Start erfolgt. Das Fixture wiederholt die Sequenz für das Rollback, vergleicht das bestehende Migrationsjournal exakt und prüft, ob jeder erfasste Testprozess beendet wurde. Das Producer-Journal wird über beide Owner-Wechsel hinweg mit dauerhaften SQLite-Log-Zeilen verglichen: Zeitstempel und mehrzeiliger Text müssen ohne Verluste oder Duplikate übereinstimmen. Jeder private Linux-Owner-/Guardian-Dienst ist einschließlich seiner Kindprozesse auf 2 GiB Arbeitsspeicher, eine CPU und 128 Tasks begrenzt. Dieses Szenario erfordert in einer realen Installation eine Anwendungspause; eine erfolgreiche Backend-Übergabe qualifiziert keinen Owner-Austausch.

Execution Owner, Guardian und aktives Backend können drei verschiedene Runtimes verwenden. Beobachten Sie jede Rolle unabhängig voneinander und qualifizieren Sie die exakte Kombination mit `--initial-guardian` und `--initial-backend`; beide verwenden standardmäßig das Owner-Artefakt, wenn sie weggelassen werden. Ein Rollback stellt jede ursprüngliche Rolle wieder her. Zum Beispiel vom Repository-Stammverzeichnis aus:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Um einen Entwicklungs-Stack und ein gepinntes Anwendungs-Release durch denselben Owner-Austausch zu testen, fügen Sie dem Befehl `--application-sdk <installed-package>` und `--application-sdk-commit <full-sha>` hinzu. Übernehmen Sie den SHA aus dem geprüften Anwendungs-Release. Vor dem Erstellen von Diensten verifiziert das Fixture den installierten Paketnamen, den sauberen Build-Stempel und den Commit. Das Ergebnis erfasst den Commit des Anwendungs-Frameworks zusammen mit dem Commit und dem Artefakt-Hash des Execution Owners. Dies unterstützt ein unabhängig vom Controller veröffentlichtes Anwendungs-SDK.

Verwenden Sie versiegelte Einweg-Artefakte, die für den Host und dessen exakte Node-Version erstellt wurden. Das Fixture nutzt private Anwendungsdaten und eindeutige launchd-/systemd-Jobs. Unter Linux ist die Berechtigung zum Erstellen der isolierten Systemdienste erforderlich. Die native GitHub-Qualifizierung umfasst Owner-Austausch und Rollback mit den ausgewählten vorherigen und Kandidatenversionen; ein separat versionierter aktiver Owner muss vor der Aktivierung weiterhin in seiner exakten Rollenkombination geprüft werden.

Für ein Projekt, das einen MASTER-Controller benötigt, verwenden Sie dasselbe Fixture mit `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Dies ist ein separater Modus zu `--owner-roundtrip` und `--backend-only`. Die JSON-Datei muss sich im Besitz des Aufrufers befinden, eine reguläre Datei mit den Berechtigungen 0600 sein und explizite Werte für `port` und `httpPort` enthalten. Bereiten Sie eine separate Loopback-PostgreSQL-Datenbank vor und übergeben Sie deren URL als `OMNITRON_DATABASE_URL`. Das Szenario exportiert `managedMasterScenario(context)`, verwendet `context.createClient()` für öffentliche Dienste, registriert seine Kind-PIDs mit `context.track(...)` und gibt `{ success: true }` erst zurück, nachdem seine Zusicherungen bestanden wurden. Das gemeinsame Fixture verwaltet den nativen Owner-/Guardian-Lebenszyklus und die Bereinigung; das Szenario darf keinen weiteren anonymen Daemon starten oder Migrationen duplizieren. Externe Datenbank-/Store-Fixtures bleiben in der Verantwortung des Aufrufers. Ein expliziter Unix-`DOCKER_HOST` wird an die native Runtime weitergeleitet, wobei konkurrierende Docker-Kontext-/TLS-Selektoren gelöscht werden.

Fixture-Betriebssystem-Unit-Dateien werden exklusiv erstellt und anhand von Identität, Inhalt und Berechtigungen nachverfolgt. Ein geprüfter Guardian-Plan autorisiert nur seinen exakten Austausch; die Bereinigung lehnt eine ausgetauschte Datei ab. Dies schützt unbeteiligte Dienste selbst dann, wenn die Einrichtung oder der Übergang unterbrochen wird. Hierbei handelt es sich um isolierte Qualifizierungswerkzeuge, nicht um einen alternativen Produktionsaktivierungspfad.

Eine fehlgeschlagene Verfügbarkeitsprüfung erfasst ihre Übergangsphase, separate HTTP- und Owner-RPC-Ergebnisse sowie deren Dauern, zurückgegebene Prozessidentitäten und die Event-Loop-Verzögerung des Beobachters. Prüfen Sie `availability-probe-failed` in der Ausführungsausgabe und `probe-failures.jsonl` im beibehaltenen Fixture-Verzeichnis. Die Anwendung meldet außerdem langsame Schreibvorgänge des vom Fixture erwarteten Log-Nachweises. `availability-final` und die beibehaltene Datei `availability-summary.json` bewahren die Prüfungsanzahlen auf, selbst wenn eine spätere Phase fehlschlägt. Der unterbrochene Koordinator speichert stdout, stderr und seinen abschließenden Fehler in `coordinator-result.json`; sein 180-Sekunden-Checkpoint-Budget schließt die vollständige Artefaktverifizierung ein. Ein Fehler eines Kindprozesses wird sofort gemeldet, statt im Rahmen der Bereitschaftsprüfung erneut versucht zu werden. Die Fristen für HTTP- und RPC-Prüfungen bleiben unverändert. Ein Verfügbarkeitsfehler lehnt die Qualifizierung selbst dann ab, wenn die Lebenszyklusübergänge erfolgreich sind; die vollständige Log-Aufbewahrung ist eine separate Prüfung.
Verwenden Sie für die einmalige Installation das [Verfahren für den Guardian-Übergang](#updating-the-guardian). Die Flottenübergabe beginnt erst, nachdem der Guardian das Protokoll unterstützt. Die erste Verwaltungs-Runtime muss über einen separat qualifizierten nativen Pfad installiert werden, anstatt einen älteren Guardian zu einer nicht unterstützten Flottenübergabe aufzufordern.

### Batch auf dem Controller veröffentlichen {#publish-the-batch-to-the-controller}

Erstellen und qualifizieren Sie denselben sauberen Git-Commit für jede unterschiedliche Linux-Architektur und exakte Node-Version in der Flotte. Importieren Sie die versiegelten Verzeichnisse unter dem Daemon-Konto des Controllers. Eine Release-Pipeline kann diesen Schritt einmal pro Variante ausführen. Mehrere Server können denselben Build wiederverwenden.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Der private Katalog erfasst den Quell-Commit, die Zielplattform und Node-Version, den SHA-256-Hash der Runtime, den SHA-256-Hash des komprimierten Archivs sowie die Byte-Anzahl. Ein wiederholter Import desselben Builds ist unbedenklich. Eine abweichende Runtime für denselben Commit und dasselbe Ziel erfordert die Behebung der Build-Diskrepanz. Der Publisher kann fremde Architekturen zulassen, ohne die enthaltene Node-Binärdatei auszuführen. Nur der lokale Publisher kann Dateisystempfade übergeben.

Der empfangende Node validiert Archiveinträge vor dem Entpacken und stellt die Berechtigungen jeder validierten regulären Datei wieder her, bevor der versiegelte Runtime-Hash überprüft wird. Ausführbarkeits-Bits bleiben identisch, selbst wenn der Dienst `umask 077` verwendet; der Empfänger ändert die prozessweite Maske nicht. Spezielle Modus-Bits, für Gruppen oder andere beschreibbare Einträge, Links außerhalb der validierten Archivstruktur sowie Eigentümerwechsel werden abgelehnt. Die Verteilung ändert weder die ausgewählte Runtime noch startet sie ein Backend.

### Verteilen, prüfen und aktivieren {#distribute-review-and-activate}

Für ein Canary-Deployment gefolgt von der Produktion ersetzen Sie den Platzhalter durch den tatsächlichen 40-stelligen Commit und die registrierten Node-Namen. Ohne Node-Argumente wählt der Controller alle registrierten Remote-Nodes in alphabetischer Namensreihenfolge aus. Der lokale Controller verfügt über ein eigenes Handoff-Verfahren.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Für einen qualifizierten Batch in einem geplanten Wartungsfenster können Verteilung, Qualifizierung und Aktivierung über einen einzigen Befehl angefordert werden.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Mit `--stage` ordnet der Controller jede aktive Runtime exakt einer Katalogvariante zu, überträgt sie über die registrierte SSH-Verbindung und weist die empfangende Installation an, sie zu verifizieren und zu speichern. Beim Staging bleibt die aktive Auswahl unverändert. Lassen Sie `--stage` weg, um Builds zu prüfen, die bereits über `omnitron backend install <runtime>` installiert wurden. Ein einzelnes blockiertes Ziel verhindert die Aktivierung des gesamten Plans. Ein erfolgreicher Plan erfasst exakt das Rollback-Artefakt, den Kandidaten, die aktuelle Auswahlrevision (`preflightSelectionRevision`, ausgegeben von `fleet rollout status` und angezeigt in Console unter **Owner- und Rollback-Details**), die Backend-PID, den Owner und das Anwendungs-Inventar.
Zudem bindet er den effektiven Konfigurations-Digest sowie die exakten Backup-Operations-IDs und -Revisionen. CLI und Console zeigen diese Abbruchberechtigungen vor dem Anwenden an; abgeschlossene Backup-Archive bleiben erhalten. Wurde ein nicht versuchter Linux-Systemübergang nach Schema 5 unabhängig durch eine direkte Installation abgeschlossen, gleichen Sie ihn mit `fleet rollout system-transition observe-external <inboxId> --review <sha256>` ab und schließen Sie einen veralteten `pending: 'prepare'`-Journaleintrag mit `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>` ab.

Öffnen Sie in Console **Nodes → Verwaltete Backend-Updates → Update planen**. Wählen Sie einen Katalog-Commit und selektieren Sie die Server in Canary-Reihenfolge, oder wählen Sie ausdrücklich **Alle registrierten Remote-Nodes**. Eine leere Auswahl autorisiert nicht die gesamte Flotte. Aktivieren Sie **Aus Controller-Katalog bereitstellen**, falls eine Verteilung erforderlich ist. Prüfen Sie die Ergebnisse pro Server und wählen Sie **Geprüften Plan anwenden**. Der Parameter `?rollout=<plan-id>` in der Nodes-URL und `fleet rollout status <plan-id>` verweisen auf dieselbe persistierte Operation. CLI und Console zeigen den Gesamtstatus des Batches sowie das Ergebnis jedes Ziels an. Ist die Vorbereitung blockiert, prüfen Sie das betroffene Ziel in Console oder dessen Feld `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Der Grund beschreibt die fehlgeschlagene Prüfung. Meldet der Guardian beispielsweise eine laufende Operation, prüfen Sie diese Operation, bevor Sie einen neuen Plan erstellen. Der ursprüngliche Beleg bleibt unter seiner ID abrufbar.

Das erweiterte Workspace-Panel für Source-Bundles meldet eine separate Legacy-Operation.
Nach jedem erfolgreichen Handoff prüft der Controller die Anwendungsbereitschaft und die Owner-Identität und fährt mit dem nächsten Server fort. Erfordert Ihr Abnahmeverfahren zusätzlich das Voranschreiten eines Replikations-Watermarks, eine erfolgreiche öffentliche Transaktion oder eine Prüfung des Ergebnisses durch einen Operator, verwenden Sie einen eigenen Plan für den Canary. Schließen Sie diese Prüfung ab, bevor Sie einen zweiten Plan für die verbleibenden Server einreichen. Administrative Sitzungen können ein Rollout vorbereiten, starten und abgleichen. Lesezugriff ermöglicht es Operatoren und Betrachtern, den Fortschritt zu verfolgen. Bei jeder Serveroperation wird die Berechtigung des auslösenden Administrators erneut geprüft.

Eine reguläre Pool-Rotation kann nach der Qualifizierung eine PID oder einen Inventar-Digest verändern. Hat der Versand (Dispatch) noch nicht begonnen, erstellen Sie einen neuen Plan und prüfen Sie dessen aktuelle Identitäten. Bewahren Sie den ursprünglichen Beleg für Audit-Zwecke auf. Eine Ablehnung wegen veralteter Daten ist kein Nachweis dafür, dass eine Aktivierung stattgefunden hat oder ein Rollback ausgeführt wurde. Nach dem Versand prüfen Sie die ursprüngliche ID. Verfolgen Sie eine noch laufende Operation weiter und gleichen Sie ein unbestätigtes Ergebnis ab, bevor Sie einen weiteren Plan erstellen.

Die automatische Wiederherstellung folgt der nachgewiesenen Controller-Freigabe des Nachfolgers und behält die geprüfte Konfiguration bei. Ihre Abbruchliste ist leer: Ein Rollback kann keine Backups abbrechen, die nach der ursprünglichen Prüfung gestartet wurden. Ein neuer aktiver Versuch muss abgeschlossen sein, bevor das Rollback ablaufen kann. Historische Pläne ohne geprüfte Backup-Zulassung bleiben lesbar, können jedoch nicht aktiviert werden; erstellen Sie einen neuen Plan für das aktuelle Protokoll.

### Einen akzeptierten Node zurücksetzen {#reverse-an-accepted-node}

Setzen Sie ein erfolgreich akzeptiertes, gesundes Ziel mit einer neuen Plan-ID zurück. Geben Sie genau einen Node an und verwenden Sie dessen vorherigen vollständigen Quell-Commit. Die beibehaltene Runtime ist bereits installiert; lassen Sie `--stage` daher weg.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Prüfen Sie das JSON vor dem Anwenden. Bestätigen Sie, dass genau ein Ziel bereit ist und Owner-Identität sowie PID unverändert sind. Der Wert `previous` muss der akzeptierten Runtime entsprechen. Der Wert `candidate` muss dem vollständigen SHA-256-Hash entsprechen, der für diesen Node im Vorwärts-Beleg gespeichert wurde. Das JSON gibt vollständige Hashes aus.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Falls sich die Bereitschaft verschlechtert hat, stoppen Sie weitere Updates und prüfen Sie Auswahl, Owner und Inventar. Gleichen Sie zuerst einen unbestätigten Beleg ab. Der Abgleich beobachtet das Ergebnis, ohne es umzukehren. Ein abgelehnter Rücksetzplan erfordert ein separat geprüftes, isoliertes Wiederherstellungsverfahren (Fenced Recovery).

### Einen Batch verfolgen oder einen unterbrochenen Handoff wiederherstellen {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Die Planung gibt eine ID zurück, während die Qualifizierung weiterläuft. Mit `--apply` wartet die CLI auf die Qualifizierung, bevor sie die geprüfte Identität übermittelt. Verwenden Sie `--json` für die Automatisierung und `--request-id <uuid>`, wenn ein Aufrufer eine idempotente Planung benötigt. Dieselbe ID bindet den angeforderten Commit, die Node-Auswahl und die Staging-Option. Das Schließen eines Clients nach der Übermittlung belässt akzeptierte Aufträge auf dem Controller.

Bei einem Aktivierungsfehler stoppt der Controller den Versand an nachfolgende Nodes und protokolliert das beobachtete Ergebnis. Vor dem Versand belässt eine Ablehnung die bestehende Version im Betrieb. Ein Ziel mit dem Status `failed` kann auf eine unveränderte ursprüngliche Runtime, PID und Auswahlrevision hinweisen. Ein Ziel mit dem Status `rolled-back` erfordert den Nachweis einer Aktivierung mit anschließender Rückkehr zur gepinnten vorherigen Runtime. Allein das Vorhandensein des vorherigen Artefakts beweist kein Rollback.

Ein bestätigter Kandidat mit fehlgeschlagener Bereitschaftsprüfung kann zurückgegeben werden, solange der Guardian die Eigentümerschaft weiterhin verifiziert. Zuvor erfolgreiche Nodes behalten ihre akzeptierten Versionen. Ein Batch kann daher den Status `failed` haben, während ein früheres Ziel `succeeded` ist und spätere Ziele nie angestoßen wurden. CLI und Console bewahren diese Ergebnisse pro Ziel auf, einschließlich des maßgeblichen Abgleichsergebnisses, solange ein anschließender Lesezugriff nicht verfügbar ist.

Ein `uncertain`-Beleg nach dem Versand blockiert ein neues Rollout, bis ein Abgleich die Live-Nachweise geprüft hat. Der Abgleich beobachtet den Node, ohne den Handoff erneut abzuspielen oder eine fehlerhafte Anwendung zu reparieren. Kann die Identität nicht nachgewiesen werden, bleibt die Operation unbestätigt. Nach Prüfung eines abschließenden Ergebnisses erstellen Sie einen neuen Plan für die verbleibenden Nodes.

Gewählte Multi-Controller-Cluster erfordern empfängerseitiges Fencing über Leader hinweg; dieser Workflow lehnt den Versand in einer solchen Konfiguration ab. Ein Upgrade des Execution Owners, ein Wechsel der Node-Version oder die Anwendung von Schemaänderungen erfordert jeweils einen separat qualifizierten Übergang. Der lokale Console-Container folgt dem Veröffentlichungsverfahren seines Controllers.

### Erhalt der Service-Unit-Datei {#service-unit-file-preservation}

Die Systemd-Wiederherstellung bewahrt Eigentümer und Berechtigungs-Bits der geprüften Service-Datei, auch unter einer restriktiven Prozess-Umask. Sie schreibt eine exklusive temporäre reguläre Datei, leert den Schreibpuffer (Flush), prüft die ursprüngliche Identität und den Inhalt erneut, ersetzt anschließend die Datei atomisch und synchronisiert ihr Verzeichnis. Ein Symlink an einem der beiden Pfade oder eine gleichzeitige Änderung führt zur Ablehnung der Ersetzung, anstatt dem Link zu folgen.
