---
id: "de/omnitron/backend-handoff"
slug: "/de/docs/omnitron/backend-handoff"
title: "Backend-Austausch"
description: "Ersetzen einer Control Plane, während ein residenter Owner Anwendungsprozesse beibehält."
locale: "de"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f3384906f76d4bd8"
---

# Backend-Austausch {#backend-replacement}

Die residente Ausführung trennt das Backend von dem Prozess, dem die Anwendungen gehören (Owner). `omnitron backend upgrade` ersetzt das Backend, während der residente Owner Anwendungs-PIDs, Pools, lokale Topologie-Routen, Watcher und die Festplatten-Logerfassung beibehält. CLI- und Console-Anfragen pausieren während des Austauschs und verbinden sich danach erneut; es handelt sich hierbei nicht um eine unterbrechungsfreie Verfügbarkeit der Control Plane.

Die residente Ausführung ist unter POSIX optional (Opt-in). Sie unterstützt den nicht verwalteten Betrieb sowie getrennte Betriebssystemdienste für den Execution Owner und den Backend Guardian. Ein älteres Single-Service-Layout wird abgelehnt: Das Abkoppeln eines Kindprozesses begründet keine unabhängige Dienstinhaberschaft. Der Austausch des Owners oder seiner Node-Runtime erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Für eine visuelle Einführung in die Begriffe Owner, Guardian, Node-Topologie und Console beginnen Sie mit [dem Architektur-Leitfaden](./architecture.md).

## Den passenden Update-Mechanismus wählen {#choose-the-update-mechanism}

| Zweck | Einstiegspunkt | Abgrenzung |
| --- | --- | --- |
| Lokale Supervision, Console und erfasste Stacks aktualisieren | `runtime update prepare` / `apply` | Prüft den vollständigen lokalen Plan und kann die darin aufgeführten Anwendungen neu starten; siehe [lokale Runtime-Updates](./cli.md#local-runtime-updates). |
| Das lokale residente Backend ersetzen | `backend upgrade <sealed-dist>` über seinen lokalen Supervisor | Behält den Owner und die Anwendungsprozesse bei. Die Flotte kann ihren initiierenden Controller nicht selbst aktualisieren. |
| Entfernte verwaltete Backends ersetzen | `fleet rollout` oder in der Console **Nodes → Managed backend updates** | Verwendet versiegelte Builds und eine gemeinsame, persistente Quittung (Receipt) über CLI und Console hinweg. |
| Einen älteren unabhängigen Guardian bootstrappen | Natives `backend guardian prepare` und geprüftes `apply` | Ein separates, qualifiziertes Wartungsfenster vor der Verwendung von `kernelHandoff@1`. Behält das ausgewählte Backend und den Owner bei. |
| Das Workspace-Bundle eines gekoppelten Hosts ersetzen | `fleet upgrade` oder in der Console **Advanced · workspace source bundle upgrades** | Verwendet den älteren Host/App-Vertrag und kann Anwendungen neu starten. Unabhängig überwachte Hosts erfordern den Pfad für verwaltete Backends. |

Der erste Übergang von einem gekoppelten Daemon zu einem unabhängigen Owner erfordert weiterhin ein Wartungsfenster für die Anwendungen. Weder ein Flottenplan noch ein Guardian-Update überträgt die Anwendungs-Inhaberschaft auf einen neuen Owner-Prozess.

Bei einem lokalen Runtime-Update bleibt der von `prepare` erfasste Gesundheitszustand jeder Anwendung die Mindestvoraussetzung (Acceptance Floor) über `apply` bis hin zur endgültigen Abnahme; die Verifizierung von Rollback-Runtime-Artefakten überlappt sich mit den Prüfungen des Consumer-SDKs und der Source-Watches, sodass beibehaltene Artefakte verifiziert bleiben, ohne die Prüfung zu serialisieren. Wird bei der erneuten Prüfung ein schlechterer Gesundheitszustand festgestellt, wird das Update vor der Zulassung oder vor Prozessänderungen abgelehnt, und der geprüfte Plan bleibt unverändert erhalten. Ein verbesserter Gesundheitszustand allein ändert den Prüf-Digest nicht. Prüfungen auf Generation, Konfiguration, Runtime-Rolle und Infrastruktur gelten weiterhin; eine Worker-Rotation kann die geprüfte Generation oder das Inventar weiterhin ungültig machen.

Die endgültige Abnahme umfasst alle Rollen, die Anwendungsbereitschaft, Source-Watches, beibehaltene Starts, die Console sowie die native Infrastruktur innerhalb einer einzigen Beobachtungsfrist. Eine vorübergehende Startbereitschaft unterscheidet sich von widersprüchlicher Inhaberschaft und einem unbekannten Ergebnis. Eine abgelaufene oder verlorene Beobachtung bewahrt die unbestätigte Quittung; verwenden Sie `runtime update reconcile <digest>`, um einen vollständig beobachteten, dienstbereiten Kandidaten ohne einen erneuten Neustart zu akzeptieren. Siehe [lokale Runtime-Updates](./cli.md#local-runtime-updates) für die Wiederherstellungsentscheidung und die zugehörigen Befehle.

Die Installation des nativen Dienstes kehrt zurück, bevor der Backend-RPC bereit ist. Während der geprüften Startbeobachtung meldet `status` im JSON-Format `DAEMON_UNAVAILABLE` sowie eine strukturierte Abwesenheit (`stopped`, `stale`, `silent` oder `unknown`). Die ersten drei bleiben innerhalb der gemeinsamen Frist ausstehend; unbekannte Transportfehler und widersprüchliche Identitäten beenden die Abnahme. Ein fehlender RPC wird niemals als Erfolg oder als Erlaubnis gewertet, einen weiteren Owner zu starten.

Auf dem aktuellen `main`-Stand übernimmt der Kaltstart die Erstellung der Console über denselben Lifecycle-Service wie explizite CLI-Befehle. Der geprüfte Plan wählt die Ziel-Console für ein Update sowie exakt die vorherige Console für eine Wiederherstellung aus – auch dann, wenn das temporäre Wiederherstellungs-Backend eine andere Version hat. Eine zuvor deaktivierte Console bleibt deaktiviert. Das Runtime-Update beobachtet dieses Ergebnis, anstatt ein konkurrierendes `webapp start` auszuführen. Bei einem Warm-Handoff des Backends bleibt die aktive Console erhalten. Wenn eine Wiederherstellung Console-Assets aus einem anderen Release benötigt, muss der Kaltstarter `coldConsoleProtocol: 1` ankündigen. Die Wiederherstellung prüft diese Fähigkeit sowie das beibehaltene Console-Artefakt, bevor der Kandidat gestoppt wird; ein älterer, nicht unterstützter Starter belässt die Quittung und die Prozesse für die Inspektion verfügbar.

Die Wiederherstellung muss auch dann funktionieren, wenn das Backend nie bereit geworden ist. `xec update local-stage` erstellt und installiert eine versiegelte Reparatur-CLI, ohne sie auszuwählen oder ein aktives Backend vorauszusetzen. Diese CLI kann eine ältere, exakte Quittung wiederherstellen, ohne ihre eigene Runtime zu aktivieren. Unter macOS verifiziert ein eng gefasster Wiederherstellungspfad unabhängig einen leeren, untätigen, nicht beanspruchten Kandidaten-Owner, dessen Guardian, das ausgewählte Artefakt sowie native Prozessnachweise. Er protokolliert diesen ausscheidenden Owner, bevor er dessen Dienste stoppt, und nutzt anschließend die Wiederherstellung des ursprünglichen Plans. Ein laufendes Backend, eine Anwendung, ein Worker, ein ausstehender Vorgang oder eine unbekannte Prozessidentität führt zur Ablehnung dieses Pfads. Die Quittung wird niemals manuell bearbeitet, und die regulären Wiederherstellungsprüfungen für aktive Backends bleiben weiterhin wirksam.

Die Backup-Zulassung bei lokalen Updates folgt der persistenten nativen Quittung über Backend-Austausch und Wiederherstellung hinweg. Zeitpläne werden fortgesetzt, nachdem eine abschließende Quittung persistiert wurde, ohne dass eine separate Freigabebenachrichtigung erforderlich ist. Unbekannte Backup-Vorgänge behalten ihre Ressourcenansprüche bei; ein abgeschlossenes Runtime-Update löst diese nicht auf.

Vergewissern Sie sich, dass das ausführende Update-Tool diesen Vertrag implementiert, und prüfen Sie die unabhängig beobachteten Runtime-Rollen; das bloße Vorbereiten oder Installieren eines Artefakts aktiviert dieses noch nicht.

## Owner-Kompatibilität {#owner-compatibility}

Ein kompatibler RPC-Umschlag (Envelope) bedeutet nicht automatisch ein kompatibles Lifecycle-Verhalten. Ein versiegeltes Backend deklariert die von ihm benötigten Owner-Verträge; der Owner kündigt die Verträge an, die er implementiert. Der aktuelle Vertrag `stackControl@1` umfasst einen persistenten Stack-Intent, Zulassungs-Fences (Admission Fences) und eine bestätigte Prozessbeendigung. Das Stoppen von Stacks und die Startzulassung decken dasselbe vollständige Stack-Präfix ab, einschließlich beibehaltener Anwendungen mit älteren verschachtelten Namen. Watch und Wiederherstellung können eine solche Anwendung nicht neu starten, solange ihr übergeordneter Stack durch einen Fence gesperrt ist.

Der optionale Owner-Vertrag `executionScopes@1` nutzt denselben persistenten Mechanismus für `{ project, stack, application? }`. Die privaten Netron-Operationen `inspectExecution`, `stopExecution` und `enableExecution` binden einen Anwendungsstopp an dessen Startgeneration und die Revision des übergeordneten Stacks. Ein Kind-Fence überdauert einen Neustart des Owners; das Aktivieren des übergeordneten Elements kann ihn nicht aufheben. Für das Fortsetzen des Kindprozesses ist dessen beobachtete Intent-Revision erforderlich. Die Wiederherstellung installierter Stacks lehnt ein separat gesperrtes Kindelement ab, bevor ein Prozess gestartet wird. Ältere Owner werden abgelehnt, bevor RPC- oder Wiederherstellungszustände geändert werden.

Dieser Vertrag ist ein Owner-Primitiv. Die öffentliche benannte `stop`-Operation steuert weiterhin die laufende Ausführung, ohne diesen persistenten Kind-Fence festzuschreiben; sie darf nicht verwendet werden, um einen Ausschluss nach einer Boot-Wiederherstellung zuzusichern. Außerdem gibt es keinen Console- oder CLI-Selektor, um eine einzelne Anwendung zwischen ihrem Arbeitsbaum und einem Release umzuschalten. Die Aktivierung erfordert einen Owner-Übergang, unabhängig von einem Backend-Update. Bevor Sie ein Downgrade des Owners durchführen, gleichen Sie Kind-Fences explizit ab: Ein älterer Owner versteht sie nicht.

Der optionale Vertrag `stoppedStackReconciliation@1` ermöglicht es einem expliziten lokalen Stack-Start, den vollständigen Anwendungsgraphen eines gestoppten Stacks abzugleichen, unabhängig davon, ob dessen Quelle ein ausgewähltes Release oder die registrierte Entwicklungskonfiguration ist. Der Owner validiert die aktuelle übergeordnete Revision, jede beibehaltene Generation sowie das Fehlen aktiver Prozess-Handles. Er widerruft veraltete Source-Watches und zieht nur Registrierungen zurück, die im ausgewählten Graphen nicht vorkommen. Logs, Release-Archive, Infrastruktur und andere Stacks bleiben intakt. Stopp und Abgleich teilen sich eine gemeinsame Ausführungs-Schranke für laufende Vorgänge; ein paralleler Start kann den Stack nicht wieder öffnen.

Der Controller schreibt seine bestehende SQLite-Release-Auswahl hinter dem persistenten Stop-Fence fest. Ein fehlgeschlagener Schreibvorgang, eine verlorene Antwort oder ein Watcher-Fehler belässt den Stack für die Inspektion sowie einen expliziten erneuten Versuch oder ein Rollback gesperrt. Automatisches Booten/Fortsetzen zieht beibehaltene Registrierungen niemals zurück. Dieser Vertrag ist für den Backend-Handoff optional; ältere Owner unterstützen weiterhin unveränderte Stack-Mitgliedschaften und lehnen eine Änderung des Graphen ab, bevor der Controller die Auswahl ändert. Die Aktualisierung des Owners selbst erfordert weiterhin ein Wartungsfenster für die Anwendungen. Siehe [Anwendungen eines lokalen Stacks ändern](./releases.md#changing-a-local-stacks-applications).

Führen Sie die **CLI des Kandidaten** mit `backend upgrade <sealed-dist> --check` aus, bevor Sie die Aktivierung planen. Sie validiert die Owner-Identität und die Verträge der ausgewählten Instanz, bevor an einen Guardian delegiert oder das Backend geleert (Drain) wird. Die Prüfung wird vor der Vorbereitung eines Handoffs erneut ausgeführt, und der Kandidat verifiziert seinen Owner unabhängig, bevor er die Kontrolle übernimmt. Ein älterer Owner ohne Fähigkeitsdeklaration kann eine neue Anforderung nicht erfüllen. Eine Versionsabweichung wird ebenfalls abgelehnt; bei einer höheren Versionsnummer wird nicht von Abwärtskompatibilität ausgegangen.

`backend status --json` gibt `execution.ownerCapabilities` aus. Ein fehlendes Feld bedeutet, dass das Backend diese Verträge nicht meldet; ein leeres Objekt bedeutet, dass sein Owner keine Verträge angekündigt hat. `handoffSupported: true` beschreibt den Übertragungsmechanismus, nicht die Kompatibilität mit jedem zukünftigen Backend. Wenn ein erforderlicher Vertrag fehlt, lassen Sie das aktuelle Backend weiterlaufen und bereiten Sie einen kontrollierten Owner-Übergang mit Anwendungsinventar, Bereitschaftsbudgets und Rollback vor. Umgehen Sie die Ablehnung niemals, indem Sie aktive Dateien ersetzen oder eine angekündigte Fähigkeit ändern.

Der Preflight des Kandidaten hat eine Frist von 30 Sekunden. Bei Fehlern bleibt ein strukturierter `BACKEND_PREFLIGHT_*`-Code mit dem Runtime-Hash, der Kind-PID, der verstrichenen Zeit, der zuletzt gemeldeten Ladephase, dem Exit-Status und begrenztem stderr erhalten. Das CLI-JSON behält dieselben über Netron übertragenen Fehlerdetails bei. Eine Ladefortschrittsmeldung dient nur der Diagnose: Für die Zulassung ist weiterhin eine erfolgreiche Protokollantwort erforderlich. Eine Zeitüberschreitung mit der Phase `not-reported` bedeutet, dass kein gültiger Fortschritt empfangen wurde; sie stellt keine bestimmte Ursache fest und rechtfertigt nicht die Aktivierung des Kandidaten.

Ein Warm-Update erfordert `backendHandoffReviewProtocol: 1` auf dem aktiven Backend und seinem Guardian. `--check --json` liefert eine schreibgeschützte Zulassung mit der Controller-Identität, dem effektiven Konfigurations-Digest und den exakten Backup-Versuchen. Es kann ein bekanntes eigenes Backup inspizieren, während sich die Wiederherstellung im Zustand `pending` befindet; es veröffentlicht kein Bereitschaftszertifikat, bricht keine Arbeit ab und autorisiert keine Außerbetriebnahme. Unbekannte Ergebnisse, Wiederherstellungen (Restores) und fremde Vorgänge blockieren weiterhin die Prüfung.

Ein eigenständiges `backend upgrade` ist eine unmittelbare Operation: Es holt bei diesem Aufruf eine frische Zulassung ein. Ein separates `--check` dient der Inspektion und ist keine gespeicherte Genehmigung. Flotten- und Local-Sync-Pläne behalten ihre geprüfte Zulassung über mehrere Aufrufe hinweg bei.

Die Anwendung der Zulassung nutzt die Compare-and-Set-Revisionsprüfungen des Backup-Operationsjournals. Ein abgeschlossener geprüfter Versuch wird ohne erneute Wiedergabe (Replay) beobachtet. Ein neuer Versuch oder eine geänderte aktive Revision erfordert einen neuen Plan. Nach dem Drain friert der Controller seinen Checkpoint ein und gleicht das Register, die effektiven Definitionen, die aufgelösten Infrastrukturdeklarationen und nativen IDs, die Ausführungsumgebung, die Owner-Berechtigung und das Anwendungsinventar mit der Prüfung ab. Der Kandidat prüft die native Infrastruktur gegen genau diesen eingefrorenen Checkpoint, bevor er die Außerbetriebnahme vornimmt. Eine verloren gegangene Prepare-Bestätigung wird nicht erneut versucht: Prüfen Sie das ursprüngliche Ticket und den Checkpoint, bevor Sie fortfahren.

## Erster Übergang {#first-transition}

Führen Sie `omnitron backend status --json` aus, bevor Sie ein Update planen. `mode: coupled` bedeutet, dass das Backend seine Worker direkt besitzt. Diese aktiven Forks und Threads lassen sich nicht ohne Änderung ihres Lebenszyklus auf einen anderen Elternprozess übertragen. **Der erste Übergang erfordert einen kontrollierten Anwendungsneustart.** Der Upgrade-Befehl weist einen Legacy-Daemon zurück, bevor irgendetwas geleert oder gestoppt wird.

Bewahren Sie während eines genehmigten Wartungsfensters die aktuelle Konfiguration, die Projektregistrierungen, den laufenden Bestand und den vorherigen Build auf. Führen Sie Folgendes in die bestehende Daemon-Konfiguration ein; ersetzen Sie dabei nicht deren Authentifizierungs- oder Zugriffseinstellungen:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Das Verzeichnis muss dem Daemon-Benutzer gehören, den Modus `0700` besitzen und kurz genug für Unix-Socket-Pfade sein (der längste generierte Socket-Pfad muss innerhalb von 100 Bytes liegen). Checkpoints und Sockets verwenden `0600`. Die Konfiguration muss serialisierbar sein; ausführbare Hooks gehören in die Anwendungs-Bootstrap-Module.

Starten Sie von einem versiegelten Backend-Artefakt aus und überprüfen Sie Application Health, Readiness, Kind-PIDs, Pool-Mitgliedschaft sowie die Integrität der registrierten Runtime. Anwendungs-Bootstrap-Worker verwenden den in ihrer Anwendung installierten Omnitron-Adapter und die Titan-Instanz und bewahren so die DI-Identität unabhängig vom Abhängigkeitsbaum des Backends (Klassenmodul-Einstiegspunkte erhalten außerdem genau den geladenen `RootModule`-Konstruktor in `afterCreate(app, RootModule)`, und vertrauenswürdige Owner binden dedizierte Single-Claim-Storage-Executoren über `@omnitron-dev/omnitron/storage-bootstrap` an). Ein inkompatibler oder fehlender Adapter wird mit einer expliziten Fehlermeldung abgewiesen.

## Bauen und Versiegeln {#build-and-seal}

Bauen und testen Sie in einem separaten Checkout- oder Staging-Verzeichnis. Bauen Sie Abhängigkeiten niemals unter einer laufenden Anwendung neu. Der Quellbaum muss sauber sein und das Backend muss eine gültige `BUILD.json` enthalten.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Der Freezer kopiert die installierte Runtime-Abhängigkeitshülle (Dependency Closure) sowie die aktuelle Node-Programmdatei in einen neuen Verzeichnisbaum im Besitz des Instanz-Kontos (dabei werden nummerierte Pakete mit 4-facher Parallelität kopiert, die Node-22-Binärdatei beibehalten und ein Zusammenführen in ein bestehendes Wurzelverzeichnis verweigert), schreibt Paket-Links innerhalb des Artefakts um und zeichnet Datei-Hashes in `RUNTIME.json` auf. Er führt keine Install-Skripte, Paket-Upgrades oder Netzwerkoperationen aus. Optionale `package=compiled-package-directory`-Argumente wählen explizit gebaute Workspace-Pakete aus; deren Versionen müssen mit dem installierten Graphen übereinstimmen. Bewahren Sie das aktuelle versiegelte Artefakt für einen Rollback auf. Wenn das Paket die Console enthält, muss deren vollständige Ausgabe unter `webapp/dist/index.html` vorliegen; ein unvollständiges `webapp`-Verzeichnis wird abgewiesen. Headless-Pakete lassen das Verzeichnis weg. Binden Sie das Frontend vor dem Versiegeln ein, anstatt ein installiertes Artefakt nachträglich zu ändern.

Verwenden Sie die Node-Programmdatei und die CLI des Artefakts, wenn Sie dieses Release starten:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Dauerhafte Installation und Kaltstart {#permanent-installation-and-cold-start}

`backend upgrade` installiert sowohl den Kandidaten als auch den Rollback in den dauerhaften Speicher der Instanz, bevor das Backend geleert wird. Jedes Verzeichnis wird über seinen vollständigen SHA-256-Hash unter `$OMNITRON_HOME/runtime/releases/` adressiert. Beim Kopieren wird ein laufendes Release niemals verschoben oder überschrieben. Die kopierte Node-Programmdatei, das Backend und die Abhängigkeitshülle werden vor der Veröffentlichung und Ausführung erneut validiert; ein bestehendes Verzeichnis mit abweichendem Inhalt wird abgewiesen.

Der Start-Selektor wird transaktional in `runtime/state.db` gespeichert und nutzt dabei den bestehenden Daemon-Zustandsspeicher mit voller SQLite-Dauerhaftigkeit. Er erfasst das aktuelle Release, das vorherige Release, die Selektor-Revision sowie ein separat gepinntes Launcher-Release. Ein exklusives Installations-Lease verhindert gleichzeitige Upgrader oder Selektoren; das Lease eines abgestürzten Installers lässt sich wiederherstellen. Der Kaltstart teilt sich dieses Lease, bis der Daemon initialisiert ist, und schließt damit die Race Condition zwischen Versionsauswahl und PID-Datei.

Verwenden Sie nach dem ersten erfolgreichen Upgrade den stabilen Einstiegspunkt:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Bei einem anderen `OMNITRON_HOME` liegt der Launcher im `runtime/bin`-Verzeichnis dieser Instanz und behält den Instanzpfad bei. Er folgt dem ausgewählten Release und verwendet dessen eigene Node-Version. Die normalen Startpfade im Hintergrund (Detached) und im Vordergrund berücksichtigen den Selektor ebenfalls. Ein fehlendes, verändertes oder inkompatibles ausgewähltes Artefakt führt zu einem Fehler, niemals zu einem impliziten Fallback auf einen Quell-Checkout.

Der Vordergrundstart gibt das Installations-Lease nach der Initialisierung frei, während der Daemon-Prozess weiterläuft. Ein Launcher, der an die ausgewählte Runtime weiterleitet, wartet auf diesen Prozess und bewahrt dessen Exit-Status. Die native CLI-Qualifizierung umfasst den Detached-Start, den installierten Vordergrundstart sowie die Weiterleitung aus einer anderen Runtime, einschließlich RPC-Shutdown und eines wiederholten Aufrufs gegen einen bereits laufenden Daemon.

So bereiten Sie eine Installation vor, während Backend und Execution Owner gestoppt sind:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` kopiert und verifiziert lediglich. `select` verweigert den Dienst bei einem laufenden Backend oder Owner, einer unvollständigen Aktivierung sowie einem inkompatiblen Migrationsübergang. Verwenden Sie `upgrade` für eine laufende residente Installation. Das Auswählen eines Releases spielt keinen alten Handoff-Checkpoint erneut ab: Ein normaler Kaltstart liest die aktuelle Projektregistrierung und Konfiguration. Ein aktiver Owner mit bestehenden Anwendungen erfordert weiterhin eine validierte Wiederherstellung statt eines Startabgleichs.

Die Aktivierungsabsicht wird vor dem Ausmustern dauerhaft gespeichert; der Selektor übernimmt die Änderung erst nach den Prüfungen auf öffentliche Readiness und Anwendungsidentität. Falls der Koordinator abstürzt oder die Veröffentlichung fehlschlägt, blockiert die unvollständige Aktivierung den Kaltstart. `backend recover` kann einen bereits bereiten Nachfolger verifizieren und bestätigen, ohne einen zweiten Controller zu starten; andernfalls stellt es den verifizierten Rollback wieder her, nachdem nachgewiesen wurde, dass das Backend nicht mehr läuft und der Owner-Bestand unverändert ist. Administrative Diagnose- und Wiederherstellungsfunktionen bleiben während dieses Zustands über den stabilen Launcher zugänglich. Nach einer erfolgreichen Aktivierung wird das bewährte Management-Release zum Recovery-Bootstrap; ein fehlgeschlagener Kandidat kann es nicht ersetzen. Ein späterer Legacy-Rollback behält dieses fähige Management-Release bei.

`execution/active-backend.json` bleibt eine Diagnosequittung. Die Installationsdatenbank dient als Start-Selektor. Es findet keine automatische Löschung von Releases statt: Bewahren Sie das ausgewählte Release, das Rollback- und das Launcher-Release sowie jedes Artefakt auf, das noch von einem Owner oder einer Anwendung verwendet wird. Insbesondere verlagert die Installation eines dauerhaften Backends keinen bereits laufenden Owner aus seinem ursprünglichen Artefakt.

## Backend ersetzen {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` validiert sowohl das Kandidaten- als auch das Rollback-Artefakt, ohne laufende Anfragen auslaufen zu lassen.
Wann immer beibehaltene Infrastruktur vorhanden ist (einschließlich beibehaltener
Project-Checkout-Gateway-Generationen), prüft die Ersetzung **sowohl** die
Kandidaten- als auch die Rollback-Übernahme, bevor sie an einen bestehenden
Guardian delegiert, sowie erneut gegen den eingefrorenen Checkpoint vor der
Stilllegung, und unterscheidet dabei Container- von Peer-Ablehnungen über
typisierte Problemcodes (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Während der
Abnahme nach dem Start bei einer unveränderten, vollständig übereinstimmenden
laufenden Allokation verschiebt `probe-pending` (veraltete oder fehlgeschlagene
native Probe bei einer weiterhin gesunden Generation) die Abnahme innerhalb der
Beobachtungsfrist, anstatt sofort fehlzuschlagen. `omnitron backend select <sha256> --check`
unterstützt zusätzlich `--check-return <selected-sha256>` (inkompatibel mit
`--schema-plan`), um Deployment- und Rückkehr-Runtimes, bidirektionale
Migrationen und Live-Vorschauen der Kaltstart-Infrastruktur in einer einzigen
schreibgeschützten Prüfung (`returnCheck`) zu verifizieren, und meldet
`directPairRestartProtocol: 1`, wenn eine direkte kalte A→C-Ersetzung
unterstützt wird, sowie `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) für Controller-verwaltete User-Service-Apps,
die vor einem Owner-Wechsel eine erneute Auslieferung oder eine Belegprüfung
benötigen. `omnitron --json backend install` meldet `receiverRetentionProtocol: 1`
bei administrativen Receiver-Installationen und gibt `RuntimeCopyRefused`
(`kind: 'runtime-copy-refused'`) aus, wenn die Reserveprüfungen vor dem Kopieren
die Ausführung verweigern. Die Aktivierung wiederholt die Validierung vor der Stilllegung. Geänderte Datenbank-Migrationsdateien werden standardmäßig abgelehnt. Eine kompatible Erweiterung des Master-Schemas erfordert den separaten, exakten Plan, der weiter unten beschrieben wird. Eine Ersetzung prüft außerdem das bestehende Migrationsjournal über den gemeinsamen Kysera-Runner von Omnitron, bevor der öffentliche Ingress geöffnet wird. Ausstehende, geänderte oder nicht genehmigte unbekannte Migrationen verweigern die Bereitschaft; diese Prüfung legt niemals einen Verlauf an und wendet keine Migrationen an. Altdatensätze ohne Prüfsummen bleiben durch `omnitron migrate verify --daemon` ausdrücklich unverifiziert. Das separate Anwenden einer Migration umgeht die Artefakt-Kompatibilitätsprüfung nicht.

Die Ersetzung durchläuft diese Phasen:

1. Aktive SSH-Sitzungen, Dateiübertragungen, Pipelines und Release-Builds ablehnen. Zugelassene RPC-Aufrufe, Property-Operationen, Netron-Tasks und den Infrastrukturabgleich bis zu ihren Antworten sauber abschließen.
2. Kandidaten- und Rollback-Artefakte verifizieren und installieren; native Container-Identität und -Spezifikationen validieren. Projekt-Ownership, Retry-Backoff, Monitoring-Konfiguration und Anwendungsidentitäten in einem privaten Checkpoint festhalten.
3. Metrik-Polling und Alert-Auswertung pausieren. Alle angeforderten Child-Samples fertig einsammeln und den akzeptierten Batch persistieren. Abwarten, bis bereits laufende Alert-Verarbeitungen abgeschlossen sind. Sobald diese Schritte erfolgreich sind, das neue Controller-Grant aufzeichnen, bevor dessen erste Mutation zugelassen wird. Der Owner prüft die Epoche bei Schreibvorgängen und Bestätigungen.
4. Nur die Backend-Dienste stilllegen. Der Owner führt die Anwendungen weiterhin aus und erfasst Logs.
5. Den Kandidaten starten und die bestehende Infrastruktur übernehmen. Öffentliches RPC öffnen und das Metrik-Polling wieder aufnehmen, sobald der Kandidat bereit ist.
6. Öffentliche Bereitschaft, Owner-Identität, Epoche, Anwendungs-PIDs, Startzeiten und Neustartzähler verifizieren. Erst danach die Stilllegung vollständig abschließen.

**Wenn der Handoff vor der Stilllegung in ein Timeout läuft.** Das aktive Backend nimmt das Polling wieder auf.
Prüfen Sie `omnitron --json backend installation` auf eine unvollständige Aktivierung sowie
`omnitron --json status` für die Owner- und Anwendungsgenerationen.
`omnitron --json metrics` zeigt den letzten festgeschriebenen Schreibvorgang, eingereihte Samples und
die in diesem Prozess verworfene Anzahl.

Ein aktives Backend, das ab `0f4b697b` oder einem Nachfolger gebaut wurde, meldet,
worauf es bei Ablauf der 30-Sekunden-Frist gewartet hat. Beispielsweise bezeichnet
`child metric sampling` einen ausstehenden Abruf, `metric storage flush` die
Persistierung und `writing the firing delivery receipt` einen Datenbankschrieb
nach dem Versand eines Alerts. `pendingSamples` und `writing` zeigen die
Metrik-Warteschlange zu diesem Zeitpunkt. Die Metrik-Persistierung kann
abgeschlossen werden, während eine Benachrichtigung noch zugestellt wird.
Ältere Builds meldeten für alle diese Wartezeiten ein einziges Metrik-Timeout.

Ein Pool kann einen Worker nach dem Handoff gemäß seiner normalen Recycling-Richtlinie ersetzen. Vergleichen Sie zuerst das zum Zeitpunkt der Übergabe erfasste Inventar. Bei einer späteren PID-Änderung ordnen Sie die Worker-ID im Owner-Log dem Recycling-Grund (zum Beispiel `max_lifetime`) und seinem Exit-Code zu.

Ein fehlgeschlagener Kandidat wird gestoppt und das vorherige Artefakt unter einer neuen Epoche gestartet. Ein Rollback verwendet kein altes Grant erneut. Scheitert der Nachweis der Identität oder der Erhaltung des Inventars, stoppt die automatische Wiederherstellung, anstatt zu raten, welche Prozesse beendet oder neu gestartet werden sollen.

Ein Dienst, der bereits vor dem Erstellen eines Containers fehlgeschlagen ist, kann seinen Fehlerzustand übertragen, wenn eine native Docker-Inspektion bestätigt, dass der Container nicht vorhanden ist. Der Checkpoint bindet dieses Fehlen getrennt vom gewünschten Dienst und dessen Fehler; der Kandidat verifiziert es erneut und behält den Fehlerzustand bei. Ein nicht verfügbarer Docker-Daemon gilt nicht als Nachweis für das Fehlen. Ein fehlender, zuvor beobachteter Container, eine geänderte Container-Identität oder -Spezifikation sowie ein Legacy-Checkpoint ohne diesen Nachweis verweigern die Übertragung weiterhin. Der Handoff repariert keine Infrastruktur und macht einen fehlgeschlagenen Dienst nicht gesund.

### Einen früheren Mount-Beleg überprüfen {#historical-mounts}

Einige ältere Backends haben Mounts in der von Docker zurückgegebenen Reihenfolge
aufgezeichnet. Während des Handoffs prüft der Kandidat jeden beibehaltenen
Container einmalig. Weicht der kanonische Vergleich ab, kann der Kandidat den
vollständigen früheren Beleg gegen dieselben Beobachtungen in ihrer ursprünglichen
Reihenfolge vergleichen. Er darf keine Vergleichsformate über Dienste hinweg
mischen oder alternative Reihenfolgen ausprobieren.

Nach einer Übereinstimmung verwendet der Monitor kanonische Vergleiche. Er behält
die ursprüngliche Freigabe für die Wiederherstellung bei und prüft die Ressourcen
bei der Rückkehr erneut. Fehlt ein erforderlicher Nachweis, bricht der Handoff ab.
Eine geänderte Gateway-Datei erfordert eine separate
[geprüfte Konfigurationsaktualisierung](./releases.md#prepare-gateway). Ein laufender
Container allein kann nicht belegen, welche Konfiguration seine Worker geladen haben.

## Wiederherstellung nach einem Backend-Absturz {#recovery-after-a-backend-crash}

Ein versiegeltes residentes Backend führt ein privates Wiederherstellungsjournal neben dem Owner-Socket in `execution/recovery.db`. Es nutzt den SQLite-Store des Daemons mit `synchronous=FULL` weiter. Bevor es die Ownership-Buchführung ändert, macht es das vorherige Zertifikat dauerhaft ungültig; ein fehlgeschlagener Schreibvorgang weist die Mutation ab. Der letzte Snapshot bleibt privat zur Diagnose verfügbar, wird aber niemals als aktuelles Wiederherstellungszertifikat akzeptiert.

Alle fünf Sekunden liest ein ruhiges Backend seine Owner-, Projektregister- und Infrastrukturbuchführung aus, ohne den Ingress zu entleeren, Container bereitzustellen oder Anwendungen zu pausieren. Es veröffentlicht ausschließlich eine stabile Generation ohne unvollständige Ausführungs-Mutation oder Lebenszyklus-Operation. Aktive SSH-Sitzungen, Übertragungen, Pipelines und Builds verhindern eine Zertifizierung. Unveränderte Snapshots werden nicht neu geschrieben. `execution.recovery` meldet `pending`, `ready` oder `unavailable` samt Begründung; eine ausstehende Operation ist kein Gesundheitsfehler der Anwendung.

Führen Sie `omnitron backend recover` ohne Checkpoint aus, um ein abgestürztes Backend anhand seines aktuellen Zertifikats wiederherzustellen. Der Befehl verweigert die Ausführung bei einem aktiven Controller, einer unvollständigen Aktivierung, einem unverifizierten oder abweichenden ausgewählten Artefakt, einem extern geänderten Projektregister, einem geänderten Owner-/Controller-Grant oder jeglicher Abweichung im aufgezeichneten Anwendungsinventar. Die Infrastrukturübernahme prüft die tatsächlichen Container-Spezifikationen vor der öffentlichen Bereitschaft. Die Wiederherstellung erhält ein neues eingezäuntes Grant und nutzt denselben validierten Ersetzungspfad wie ein geplantes Update; sie wiederholt niemals den Anwendungsstart oder Migrationen.

Ein Absturz während einer Mutation kann die Wiederherstellung unzertifiziert zurücklassen. Ein geändertes Prozessinventar, einschließlich eines Anwendungsneustarts nach Erstellung des Zertifikats, erfordert ebenfalls einen Abgleich statt einer automatischen Übernahme. Nutzen Sie den gemeldeten Grund und das private Journal zur Untersuchung; stoppen Sie keinen laufenden Owner, um die Prüfung zu erzwingen. Wird die Wiederherstellung selbst nach Vorbereitung ihres Grants unterbrochen, zeichnet die Runtime-Installation den expliziten Handoff-Checkpoint für `omnitron backend recover /absolute/private/handoff-ID.json` auf.

Zusätzliche gezielte Steuerungen für Wiederherstellung und Upgrade:

- **Rollback zertifizierter Kandidaten:** Wenn ein Kandidaten-Backend bereits sein
  eigenes Wiederherstellungszertifikat veröffentlicht hat, bevor eine abschließende
  Inventarprüfung fehlgeschlagen ist, zeigen Sie das Rollback mit
  `omnitron backend recover <checkpoint> --certified-candidate --check` in der
  Vorschau an und wenden es mit `--review <sha256>` an.
- **Kalte Wiederherstellung des aktuellen Zustands:** Nachdem ein geprüfter Writer
  unter einem `unconfirmed`-Hold beendet wurde, prüfen Sie
  `omnitron backend installation --recovery` (`userServiceBinding`) und
  überprüfen Sie die Wiederherstellung mit
  `omnitron backend recover --current-state --check`, gefolgt von
  `--review <digest>`.
- **Guardian-Checkpoint & vorgeprüftes Upgrade:** Bereiten Sie eine
  Guardian-Ersetzung aus einem bestehenden Wiederherstellungs-Checkpoint mit
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` vor
  oder führen Sie ein Upgrade aus, das mit
  `omnitron backend upgrade <dist> --from-check <file>` an eine gespeicherte
  Prüfdatei gebunden ist.
- **Fortschrittsmeldungen, Revalidierung & automatisierte lokale Synchronisierung:** Setzen Sie
  `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update`
  zeilenweise getrennte Fortschrittsereignisse über stderr zu streamen. Verwenden
  Sie für einen unveränderten lokalen Entwicklungsbereich
  `pnpm exec xec update local-auto --status` und
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (wartet beim
  Herunterfahren und Starten auf jeder Seite bis zu 60 s auf vorübergehende
  `pending`-Wiederherstellungszertifikate mit `code: 'execution-busy'`; verwendet
  eine verifizierte installierte Runtime und einen passenden vorbereiteten Plan aus
  einem vorangegangenen `--dry-run` weiter, baut den Controller inkrementell über
  Turbo und löst dabei den Controller-Verifier aus seinem eigenen Paket auf,
  berücksichtigt `OMNITRON_DEV_BUILD_ENV` für explizit freigegebene
  Compiler-Umgebungsvariablen und übergibt nach der Abnahme die Bereinigung an
  einen abgekoppelten Hintergrund-Worker, der in `runtime/accepted-cleanup.json`
  verzeichnet ist, während veraltete Rollenreferenzen in `runtime/local-updates/`
  nur über eine ununterbrochene Kette akzeptierter Owner-Handoffs freigegeben
  werden, wobei strukturierte Aufbewahrungsgründe unter `policy` / `reasons`
  gemeldet und abgelöste Console-Referenzen nach der Verifizierung stillgelegt werden),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`), wenn ein früheres lokales Backend
  überbrückt wird, das vor der Wiederherstellung von Checkout-Gateway-Neustarts
  entstand, oder `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct`
  für Host-Upgrades (einschließlich residenter Handoffs des Linux-User-Managers
  `kind: 'user'`, die mit `xec host-operator --user-pair` bereitgestellt wurden,
  wobei `verifyManagedBoot` installierte Belege, ausführbare Dateien, Infrastruktur
  und Release-Bäume über residente Neustarts hinweg erneut nachweist; nach
  bestätigten kalten Updates im Linux-System- oder User-Scope vergibt der
  Controller automatisch einen separaten Retention-Lease zur Stilllegung abgelöster
  Runtimes, nachdem alle vier lokalen SQLite-Stores verifiziert und
  `node.runtime.retention` auditiert wurden).
- **Rollback-Kompatibilität für Studio und Flows:** Bevor Sie einen Controller auf
  ein älteres versiegeltes Release zurücksetzen, prüfen Sie
  `shared/controller-journal-formats.json` (`studioProviders: 1`) und lassen Sie
  aktive Studio-Team-Turns, gleichzeitige Adapter-Sitzungen und Peer-Flow-Übertragungen
  auslaufen oder grenzen Sie diese ein; ein älterer Controller, der vor einem
  Journal-Format entstanden ist, kann neuere Raum- oder Flow-Übertragungsdatensätze
  nicht sicher wieder öffnen.

Das Journal installiert selbst keinen OS-Supervisor und garantiert keine Wiederherstellung nach einem Owner- oder Host-Ausfall. Der unverwaltete Modus erfordert weiterhin einen Operator oder externen Controller, der die Wiederherstellung aufruft, nachdem der Ausfall des Backends nachgewiesen wurde.

## Unabhängige OS-Überwachung {#independent-os-supervision}

Bei aktiviertem `executionHost.enabled` schreibt `omnitron service install --prepare` einen prüfbaren Plan unter `runtime/supervision-plan`, ohne Prozesse anzuhalten oder OS-Dienste zu laden. Der Plan enthält die private Runtime-Konfiguration sowie beide Dienstdefinitionen. Bei einem aktiven Backend erfordert die Vorbereitung dessen aktuelles Recovery-Zertifikat und übernimmt die Umgebungsvariablen dieses Prozesses. Sie wartet bis zu 15 Sekunden auf ein ausstehendes Zertifikat und gibt zwischen den Versuchen das Installations-Lease frei, damit der Publisher Fortschritte machen kann. Jeder Versuch wiederholt die Zulassungsprüfungen; das Zertifikat muss sowohl mit der aktuellen Backend-PID als auch mit der ausgewählten Runtime übereinstimmen. Nach Ablauf der Wartezeit wird die konkrete Ablehnung gemeldet und kein unvollständiger Plan veröffentlicht. Dieses Warten stoppt niemals Prozesse und umgeht auch nicht die Recovery-Validierung. Die Installation behält die vorbereitete Umgebung über die Pause hinweg bei, anstatt sie durch die Werte der installierenden Shell zu ersetzen. Ein aktiver, nicht verwalteter Owner kann die OS-Dienst-Eigentümerschaft nicht im laufenden Betrieb wechseln: Führen Sie vor `omnitron service install` einen kontrollierten initialen Shutdown durch. Die Installation lehnt ein laufendes Backend oder einen laufenden Owner ab, anstatt diese implizit zu beenden.

Der Standardplan bindet beide Rollen an die ausgewählte Runtime. Um einen anderen
installierten Owner vorzubereiten, verwenden Sie `omnitron service install --prepare --owner-runtime <sha256>`.
Der reguläre Artefakt-Verifier prüft dessen versiegelte Bytes, native Kompatibilität und
Ausführungsfähigkeiten gegen das ausgewählte Backend. Der Plan zeichnet beide Hashes auf
und rendert jede Rolle aus ihrer eigenen ausführbaren Datei; die Installation erfordert denselben Owner-Hash,
denselben ausgewählten Backend-Hash sowie denselben Dienst-Scope. Dies ermöglicht eine explizit qualifizierte
Recovery-Kombination, ohne generierte Dienstdateien bearbeiten zu müssen. Eine Anwendungs- oder Datenschema-Kompatibilität
wird dadurch nicht nachgewiesen: Qualifizieren Sie diese separat, einschließlich etwaiger Einschränkungen bei der Dateiüberwachung (Source-Watch).

Wiederholen Sie nach dem Stoppen der Instanz `omnitron service install --prepare`, um
einen anderen installierten Owner oder ein neu ausgewähltes Backend zu prüfen. Die Vorbereitung validiert
die Struktur des gespeicherten Plans, die Instanz, das Ausführungsverzeichnis, den Dienst-Scope und die nativen
Rollenidentitäten. Sie kopiert die gespeicherte private Umgebung exakt – einschließlich ihrer
Secrets –, selbst wenn in der vorbereitenden Shell keine entsprechenden Variablen gesetzt sind. Ein ungültiger
gespeicherter Datensatz wird abgelehnt; die Vorbereitung ersetzt ihn nicht durch Shell-Standardwerte.
Prüfen Sie den neuen Plan vor der Installation. Die Installation lehnt geänderte Owner-
oder Backend-Auswahlen weiterhin ab, bis eine explizite Vorbereitung diese Bindungen aufgezeichnet hat.

Vorbereitung und Installation teilen sich den Operations-Lock der Runtime. Die Installation setzt zudem
voraus, dass launchd-Jobs entladen bzw. systemd-Units inaktiv sind und kein Job in der Warteschlange steht,
und prüft Prozessnachweise erneut, bevor aktive Dateien geschrieben werden. Unbekannte Ergebnisse von OS-Abfragen
führen zur Ablehnung der Installation. Stellen Sie für ein geplantes Owner-Wartungsfenster zunächst sicher, dass ein bereites
Recovery-Zertifikat, ein bereiter Guardian ohne ausstehende Operation und eine abgeschlossene
Runtime-Auswahl vorliegen; ein Zertifikat kann bereits bereit sein, bevor ein Handoff vollständig abgeschlossen ist.

Prüfen und stoppen Sie für ein Owner-Wartungsfenster jeden Anwendungs-Stack mit
`stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie denselben
Modus anschließend mit seinem Review-Digest aus. Dadurch bleiben Datenbanken, Caches, andere Stack-Container,
Eigentümerschaft und ausgewählte Releases erhalten, während die Anwendungsfortsetzung (Resume) dauerhaft deaktiviert
und Watcher- sowie Recovery-Starts blockiert werden. Bestätigen Sie das Beenden der Prozesse und jede
Knoten-Quittung, bevor Sie native Owner-Dienste herunterfahren. Ersetzen Sie dies nicht durch einen
vollständigen Stack-Stopp, wenn der Plan erfordert, dass die Infrastruktur verfügbar bleibt.
Beibehaltene Container allein beweisen keine Recovery-Sicherheit für Anwendung oder Datenschema;
qualifizieren Sie die exakten Releases und die fachliche (Domain-)Recovery separat. Starten Sie nach der Verifizierung des neuen Owners
explizit die geprüften Releases und überprüfen Sie deren Zustand. Ein Backend-
oder Owner-Neustart darf den Wartungsstopp nicht stillschweigend rückgängig machen.

Der Owner läuft unter macOS in `dev.omnitron.owner` und unter Linux in `omnitron-owner.service`. Der bestehende Daemon-Dienst betreibt einen Guardian, dem sämtliche Backend-Generationen gehören. Er verwendet dieselben Austausch- und zertifizierten Recovery-Funktionen wie die CLI. CLI-Upgrades und Recovery delegieren über dessen privaten Unix-Socket, sodass ein über die Shell gestarteter Nachfolger der OS-Überwachung nicht entgehen kann. Die private Steuerungsidentität des ausgewählten Backends bestimmt dessen Instanz-Home vor der Supervisor-Suche; ein benutzerdefinierter öffentlicher Socket wird niemals auf die Standardinstanz der aufrufenden Shell umgeleitet. Die Recovery bezieht die Instanz aus dem validierten Checkpoint oder zertifizierten Journal und prüft deren Ausführungsverzeichnis. Ein Guardian lehnt das Upgrade oder die Recovery einer anderen Instanz ab. Kein öffentlicher HTTP-Endpunkt legt diesen Socket frei.

Eine periodische Zustandsprüfung durch den Guardian stellt keine Operator-Operation dar. Ein einzelner Befehl kann die Zulassung reservieren, während diese schreibgeschützte Prüfung abgeschlossen wird – für höchstens zehn Sekunden. Ein zweiter Befehl, eine aktive Recovery oder ein Shutdown wird abgelehnt. Die Zulassung wiederholt die Isolationsprüfungen vor Arbeitsbeginn. Ein Befehl mit Zeitüberschreitung wird später niemals ausgeführt, und `operationPending` schließt den reservierten Befehl ein. Diese Korrektur liegt im Guardian: Der alleinige Austausch des Backends kann das Zulassungsverhalten eines älteren Guardians nicht aktualisieren.

Bevor das Backend den verwalteten Owner akzeptiert, verifiziert es die nativen launchd-/systemd-Haupt-PIDs, seinen Guardian-Elternprozess sowie unter Linux getrennte Owner-/Backend-cgroups. Konfigurations- oder Umgebungs-Flags allein können keine Isolation herstellen. Einstiegspunkte von Diensten verifizieren ihr festgeschriebenes Artefakt, bevor sie die Runtime importieren. Backend-Kandidaten verbleiben in der Prozessgruppe des Guardians; der Owner und die Anwendungsprozesse bleiben in ihrem separaten Dienst.

Falls ein Backend abstürzt, stellt der Guardian es ausschließlich aus einem zertifizierten Checkpoint oder einer aufgezeichneten unterbrochenen Aktivierung wieder her. Falls der Guardian abstürzt, startet das OS ihn neu und es gelten dieselben Eigentümerschaftsprüfungen. Recovery-Wiederholungen nutzen ein begrenztes Backoff und bewahren den Grund auf, wenn der Zustand nicht nachgewiesen werden kann. `omnitron service status` liest Guardian-Diagnosedaten auch dann aus, wenn das Backend nicht verfügbar ist; die privaten Dateien `execution/supervisor.log`, `supervisor-state.json` und `backend-startup.log` liefern die zugrunde liegenden Nachweise. Ein laufendes, nicht verifiziertes Backend wird niemals automatisch dupliziert oder beendet.

Der Owner-Dienst startet nach einem Absturz innerhalb desselben Host-Starts (Boot) bewusst nicht neu. Einige klassische Anwendungen verwenden separate Prozessgruppen, sodass ein neuer Owner nicht davon ausgehen kann, dass alle Prozesse seines Vorgängers verschwunden sind. Eine dauerhafte Quittung unterscheidet zwischen sauberem Shutdown, einem neuen Host-Start und ungewisser Eigentümerschaft. Bereinigen Sie verbleibende Prozesse vor der Owner-Recovery; das bloße Ändern der Quittung stellt keinen Abgleich dar. Ein reguläres `omnitron down` stoppt sowohl Dienste als auch Anwendungen, und `omnitron up` startet sie wieder. Reine Backend-OS-Neustarts behalten Anwendungen bei, sofern ein zertifizierter Checkpoint vorliegt.

Bereiten Sie für den System-Scope als nicht-root-Instanzeigentümer mit `omnitron service install --scope system --prepare` vor und lassen Sie anschließend eine Administratorin oder einen Administrator die geprüften Unit-Dateien unter den gemeldeten Pfaden installieren. System-Units benennen dieses Konto explizit. Bereiten Sie die Anwendungs-Runtime nicht als root vor und kopieren Sie keine Secrets in die Environment-Direktiven der Unit-Dateien. Der private Überwachungsdatensatz behält erforderliche Runtime-Umgebungswerte bei; Unit-Definitionen enthalten lediglich den Instanzpfad.

### Migration eines bestehenden Linux-Knotens {#migrating-an-existing-linux-node}

Ein gekoppelter Daemon besitzt seine Anwendungsprozesse selbst. Sein erster Übergang zu unabhängigen Systemdiensten erfordert einen kontrollierten Neustart der Anwendungen. Nachfolgende **Backend**-Austausche behalten den Owner, die Anwendungs-PIDs sowie die Bindungen der Runtime-Abhängigkeiten bei. Der Austausch des Owners selbst erfordert weiterhin ein Wartungsfenster.

Bereiten Sie eine versiegelte Kopie unter Verwendung der Node-Executable und der installierten Abhängigkeiten dieses Knotens vor. Validieren Sie vor dem Stoppen jeglicher Prozesse die Application-Bootstrap-Reader, den Betriebszustand, die Berechtigungen der privaten Sockets, die native Supervisor-Identität und die gespeicherte Umgebung. Sichern Sie die alte Konfiguration, Unit-Definitionen, Projektregistrierungen sowie Online-SQLite-Backups; bereiten Sie die neuen Owner-/Backend-Units und ein konkretes Rollback-Verfahren parallel zur laufenden Installation vor.

Ein Owner-Austausch erfordert zudem kalte Anwendungs-Recovery-Prüfungen in beiden
Richtungen. Führen Sie eine reguläre Release-Zulassung gegen die tatsächlichen Projektregistrierungen,
Konfigurationseingaben und ausgewählten Archive für den Kandidaten sowie für das
Rollback aus. Das beibehaltene Start-Handle einer laufenden Anwendung beweist nicht, dass ein
frischer Owner deren Release laden kann, nachdem sich diese Eingaben geändert haben. Erfolgreiche Backend-Handoff-Prüfungen
allein qualifizieren diese Recovery nicht. Beheben Sie Deklarationsabweichungen (Drift)
vor dem Wartungsfenster; umgehen Sie während der Recovery niemals die Digest-Verifizierung.

Bootstrap-Kindprozesse und -Pools verwenden das deklarierte `cwd` der Anwendung und fallen
andernfalls auf deren Projektverzeichnis zurück. Persistente Dateien gehören dorthin oder in ein explizit
konfiguriertes Datenverzeichnis, niemals in die versiegelte Owner-Runtime. Validieren Sie diese
Grenze mit realen Kindprozessen; ein unveränderter Paket-Hash rechtfertigt keine
unerwarteten Schreibvorgänge in einen installierten Runtime-Verzeichnisbaum.

Bewahren Sie das bestehende Instanzkonto, das Home-Verzeichnis sowie die Bindungen der Anwendungsabhängigkeiten. Die Umstellung einer root-eigenen Bestandsinstallation auf ein anderes Konto ist eine separate Migration: Sie kann Anwendungsdateien, Zugangsdaten und den Container-Zugriff beeinflussen. Der automatische Ablauf `service install --prepare` erfordert für neue Systeminstallationen weiterhin ein Nicht-Root-Konto. Eine durch Administratorinnen und Administratoren geprüfte Migration einer bestehenden root-eigenen Instanz muss diese Identität und die privaten Steuerungspfade explizit beibehalten; sie autorisiert weder einen zweiten Daemon noch gemeinsam genutzte Sockets.

Deaktivieren Sie während des genehmigten Wartungsfensters die Dateiüberwachung (File-Watching), stoppen Sie Anwendungen kontrolliert, verifizieren Sie das Beenden ihrer Prozesse und nehmen Sie anschließend den alten Daemon außer Betrieb. Aktivieren Sie die residente Ausführung, wählen Sie die versiegelte Runtime aus und installieren Sie die beiden unabhängig überwachten Dienste. Starten Sie den Owner vor dem Backend. Bestätigen Sie den ursprünglichen Anwendungsbestand, den Betriebszustand, das bereite Recovery-Zertifikat, getrennte native cgroups sowie eine dauerhafte Log-Zustellung, bevor Sie zum nächsten Knoten übergehen.

Planen Sie Prozessstart und fachliche Bereitschaft (Domain Readiness) getrennt. Ein Stream-Prozessor kann
online sein, während er noch ein vollständiges Beobachtungsfenster rekonstruiert; eine gesunde Verbindung
oder eine laufende PID ist kein Nachweis dafür, dass seine Ausgaben nutzbar sind. Bemessen Sie das Akzeptanzbudget
anhand der tatsächlichen Datenanforderungen, Startlatenz und Abtastrate der Arbeitslast.
Beispielsweise kann ein fünfminütiges Eingabefenster an der Grenze eine weitere volle Minute
erfordern. Ein generisches Vier-Minuten-Health-Timeout würde ein unnötiges
Rollback erzwingen und eine zweite Lücke in dieser Eingabe verursachen.

Protokollieren Sie die letzte ausstehende Prüfung, deren Grund und die verstrichene Wartezeit. Eine spätere
erfolgreiche Verbindung ersetzt in der Diagnose einen früheren Socket-Fehler; melden Sie
diesen veralteten Fehler nicht, wenn eigentlich der fachliche Zustand (Domain Health) blockiert. Bewahren Sie das
ursprüngliche Health-Ergebnis und halten Sie abhängige Ausgaben zurück, bis es bestanden ist. Fingieren Sie niemals
Vollständigkeit, spielen Sie keine verpasste Prognose erneut ein und starten Sie einen gesunden
Collector nicht wiederholt neu, um eine Datenfenster-Warnung zu beseitigen. Beziehen Sie dieselben Bereitschaftsanforderungen
in die Rollback-Verifizierung ein. Wenn die Wiederherstellung der Runtime erfolgreich war, die Datenbereitschaft
jedoch noch aussteht, melden Sie diese Zustände getrennt und verifizieren Sie die Recovery, bevor Sie das
Wartungsprotokoll schließen.

Ein Rollback stellt die Dienst-Eigentümerschaft, die Konfiguration und die beibehaltene Runtime wieder her. Es muss zunächst nachweisen, dass der neue Owner und seine Anwendungsprozesse gestoppt wurden. Behalten Sie neu geschriebene Logs, Replikationsbestätigungen und Anwendungsdaten bei: Spielen Sie keinen SQLite-Snapshot aus der Zeit vor dem Übergang darüber ein. Bewahren Sie die Runtime und die Ausführungsjournale des fehlgeschlagenen Übergangs zur Diagnose auf.

Remote-Anwendungsdeployments erkennen ein konsolidiertes, versiegeltes verwaltetes Backend anhand seiner ausgewählten Runtime, seines nativen Guardian-Elternprozesses sowie getrennter Owner-/Backend-cgroups. Eine veraltete Auswahl oder ein nicht übereinstimmender Prozess wird abgelehnt. Der gekoppelte `fleet upgrade`-Workflow lehnt einen unabhängig überwachten Knoten ab, bevor Anwendungen gestoppt oder neu gebunden werden. Verwenden Sie `fleet rollout` für registrierte remote verwaltete Backends und `backend upgrade <sealed-runtime>/packages/0/dist` für den lokalen Supervisor. Behalten Sie Framework-Bundles bei, auf die Anwendungen weiterhin verweisen.

## Checksum-Metadaten für bestehende Migrationen {#checksum-metadata-on-existing-migrations}

Das Hinzufügen einer deklarierten Prüfsumme zu einer bestehenden prozeduralen Migration ändert deren Schema-Operation nicht. Die gemeinsame Kompatibilitätsprüfung, die bei der Cold Selection und beim Backend-Austausch verwendet wird, lässt diese Änderung nur zu, wenn alle Migrationsdateien und -ordner unverändert sind und die ausführbare Syntax der Registry nach dem Entfernen dieser literalen Checksum-Eigenschaften identisch ist. Namen, Reihenfolge, importierte `up`/`down`-Bindings und SQL-Migrationsreferenzen müssen unverändert bleiben. Dynamische Einträge, geänderte Rümpfe, Hooks, zusätzliche Anweisungen sowie das Ersetzen einer bereits deklarierten Prüfsumme werden abgelehnt. Die Prüfung parst die Registries, ohne sie zu importieren oder Migrationscode auszuführen.

Ein älterer Guardian vergleicht die vollständige Registry noch Byte für Byte. Die Kandidaten-CLI erläutert diese Einschränkung, bevor ein Drain gestartet wird. Verwenden Sie den [bestehenden Guardian-Übergang](#updating-the-guardian), um einen Guardian mit `migrationChecksumMetadata: 1` zu installieren, wobei das ausgewählte Backend, der Execution Owner und die Anwendungsprozesse erhalten bleiben. Wiederholen Sie anschließend `backend upgrade --check` sowie den geprüften Backend-Übergang. Dies erfordert keinen Austausch des Owners; andere Änderungen an den Owner-Fähigkeiten bleiben ein separater Wartungsvorgang.

Durch diese Kompatibilitätsprüfung werden keine Zeilen der Migrationshistorie umgeschrieben oder übernommen. Historische Null-Prüfsummen bleiben unbekannt, einschließlich ihrer ursprünglichen Ausführungszeiten. Ein Rollback auf eine ältere Registry entfernt möglicherweise Checksum-Deklarationen, entfernt jedoch niemals aufgezeichnete Prüfsummen aus der Datenbank. Diese ältere Runtime ist unter Umständen nicht in der Lage, diese Deklarationen zu verifizieren; sie darf nicht als neuer Integritätsnachweis ausgewiesen werden. Geändertes SQL oder Schema erfordert weiterhin den separaten Schema-Plan weiter unten.

## Kompatible Schema-Erweiterung {#compatible-schema-expansion}

Schema-Änderungen und der Backend-Austausch sind getrennte Vorgänge. `omnitron backend schema prepare` liest die Datenbank des laufenden Masters und speichert einen privaten Plan; `omnitron backend schema apply` wendet diesen Plan unter demselben Kysera-Advisory-Lock wie reguläre Omnitron-Migrationen an oder setzt ihn fort.

Falls der aktive Launcher älter als diese Befehle ist, rufen Sie den verifizierten Kandidaten direkt auf: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Die bloße Installation eines Artefakts wählt dieses weder aus noch aktualisiert sie den laufenden Launcher. Nach erfolgreicher Backend-Aktivierung verwendet der stabile Launcher das ausgewählte Release.

Aktivieren Sie vor der Vorbereitung eine Kompatibilitätsbrücke, die das Schema-Erweiterungsprotokoll 1 unterstützt und dabei die bestehende Migrations-Registry beibehält. Aktualisieren Sie bei unabhängigen Diensten den Guardian auf ein Release, das Schema-Pläne versteht. Beide Schritte erhalten den Execution Owner und die Anwendungsprozesse. Ein Legacy-Backend ohne das Kompatibilitätsprotokoll wird abgelehnt.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Die Vorbereitung installiert den versiegelten Kandidaten, ohne ihn als Backend auszuwählen oder auszuführen. Ab Omnitron 0.4.13 verwendet sie dieselbe aktuelle Ownership-Prüfung wie der Backend-Handoff: Ein bekanntes, lokal im Besitz befindliches Backup darf weiterlaufen, während die Datenbank inspiziert wird. Diese Prüfung bricht weder das Backup ab noch zertifiziert sie die Wiederherstellung. Das Anwenden des Schemas erfordert weiterhin ein aktuelles Idle-Recovery-Zertifikat; durch die Vorbereitung allein wird kein DDL autorisiert. Der Plan identifiziert beide vollständigen Runtime-Hashes, die Instanz, die tatsächliche PostgreSQL-Datenbank- und Schema-Identität, unveränderte Migrationsrümpfe, die geordnete Registry, exakte neue Prüfsummen, die aktuelle Historie sowie den beibehaltenen Owner. Er enthält kein Datenbankpasswort. Es qualifizieren sich ausschließlich Migrationen, die in der geprüften Richtlinie des Kandidaten explizit als abwärtskompatible Erweiterungen deklariert sind. Ein neuer Dateiname allein reicht nicht aus. Die veröffentlichte Richtlinie für 0.4.13 deckt Replication-Receipt-Ergebnisse, Metrik-Historien, Cluster-Leases und nullable Pipeline-Admission-Datensätze ab. Jeder Kandidat deklariert seine unterstützten Erweiterungen in `schema-expansion-policy.ts`. Ein Runtime-Rollback behält additive Spalten und deren Daten bei. Es darf keine destruktive Down-Migration ausführen, um geprüfte Anfragen oder die Recovery-Historie zu löschen. Qualifizieren Sie die beibehaltene Rollback-Runtime gegen das erweiterte Schema und dessen öffentliche DTO-Projektion.

Das Anwenden (`apply`) verifiziert die laufende Instanz und die Auswahl erneut. Es veröffentlicht das exakte Kompatibilitäts-Receipt dauerhaft, **bevor** DDL ausgeführt wird, und prüft dann die Historie erneut über die gesperrte Kysera-Verbindung. Die Anforderung von Datenbank-Locks ist auf fünf Sekunden pro Lock und einzelne Anweisungen auf sechzig Sekunden begrenzt; eine blockierte Datenbank führt zu einem Fehler und nicht zu einer unbegrenzten Schema-Wartezeit. Eine Unterbrechung des Koordinators kann einen genehmigten Plan hinterlassen: Führen Sie in diesem Fall denselben `apply`-Befehl erneut aus. Bereits festgeschriebene Erweiterungen werden anhand ihrer aufgezeichneten Prüfsummen erkannt und nicht erneut abgespielt. Unabhängige Änderungen an der Historie, Drift, fehlende Definitionen oder eine andere Datenbank brechen den Vorgang ab.

Das Daemon-Journal speichert nun neue Inhaltsprüfsummen über die nullable Checksum-Spalte von Kysera. Bestehende Namen, Zeitstempel und unbekannte Legacy-Prüfsummen bleiben unverändert; dies beglaubigt alten Quellcode nicht rückwirkend. Eine schreibgeschützte Inspektion legt die Spalte niemals an. Während des Migrations-Setups fügt Kysera sie hinzu, während es seinen bestehenden Lock hält. Die bereitgestellte Journal- und Lock-Identität bleibt erhalten.

Eine Kompatibilitäts-Runtime akzeptiert zukünftige Migrationshistorie nur dann, wenn ein privates Receipt mit ihrem eigenen unveränderlichen Artefakt, den ursprünglichen Migrationsrümpfen, der Datenbankidentität und jeder beobachteten zukünftigen Prüfsumme übereinstimmt. Dies unterstützt auch einen Kaltstart, nachdem eine Migration festgeschrieben wurde, der Koordinator jedoch abstürzt, bevor er den Plan als abgeschlossen markieren kann. Unbekannte zukünftige Zeilen oder solche ohne Prüfsumme werden abgelehnt. Eine Kompatibilitäts-Runtime kann keine Migrationen zurückrollen, die sie nicht selbst besitzt.

In Builds, die `d52ccdde` enthalten, fügt die Warnung **Linux storage degraded** auf dem Master die PostgreSQL-Migration `018_host_storage_alert` und auf SQLite-Nodes die Migration `002_host_storage_alert` hinzu. Betreiben Sie vor der Erweiterung ein kompatibles Backend, das lokal erzeugte Warnungen von Ereignissen unterscheiden kann, die von einem authentifizierten Node empfangen wurden. Omnitron verifiziert den beibehaltenen Writer und den exakten Migrationsrumpf. Ein früheres Ereignis, dessen Herkunft nicht festgestellt werden kann, bleibt als unverifiziert in der Historie. Der Master bindet das neue Schema in seinem lokalen Receipt an beide versiegelten Runtimes. Ein SQLite-Node wendet seine Migration beim Start an und kann mit intakter lokaler Historie zu diesem kompatiblen Backend zurückkehren.
[Host-Speicher-Diagnose](./diagnostics.md#host-storage-health)

Um zur beibehaltenen Brücke zurückzukehren, verwenden Sie `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Das Schema bleibt erweitert. Sowohl Upgrade als auch Rollback validieren den angewendeten Plan und die Datenbank erneut; `--schema-plan` ist keine allgemeine Kompatibilitäts-Außerkraftsetzung. Bewahren Sie den Plan, das Receipt, den Receipt-Index und beide versiegelten Releases so lange auf, wie ein Rollback erforderlich bleibt.

Ab Omnitron 0.4.13 kann eine gestoppte verwaltete Instanz eine installierte Runtime anhand derselben angewendeten Nachweise auswählen:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Die Datenbank wird über die private verwaltete Umgebung inspiziert. Das ursprüngliche Rollback-Binary bleibt gepinnt; ein korrigierter Kandidat muss den vollständigen Master- und Node-Migrationsbaum des Ziels beibehalten. Veröffentlichte Freigabe, Datenbankidentität, Registry-Reihenfolge, Prüfsummen und Historie werden erneut validiert. Die Inspektion nutzt schreibgeschützte PostgreSQL-Sitzungen. Damit sind weder DDL noch eine neue Freigabe impliziert. Die normale Anforderung an gestoppte Dienste sowie die Infrastrukturprüfung gelten weiterhin. Andere persistierte Formate, wie etwa ein geprüftes unbekanntes Backup, können ein älteres Backend unabhängig davon untersagen, selbst wenn dessen SQL-Schema kompatibel ist.

Nach einem Rollback auf Anwendungsebene ist das additive Schema möglicherweise bereits festgeschrieben. Für einen korrigierten Kandidaten mit **identischen Migrationsdefinitionen** bereiten Sie eine neue Bindung aus dem beibehaltenen, angewendeten Plan vor:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Die Vorbereitung verifiziert die ursprünglichen versiegelten Runtimes, die Datenbankidentität, die Registry-Reihenfolge, die Migrationsrümpfe, die Prüfsummen und die vollständige Ausführungshistorie. Sie behält die ursprüngliche Baseline bei; unbekannte Legacy-Prüfsummen bleiben unbekannt. Das Anwenden der neuen Bindung belegt denselben Migrations-Lock und führt kein DDL aus, wenn die geprüfte Erweiterung bereits abgeschlossen ist. Ein unvollständiger Plan muss zuerst fortgesetzt werden; eine neue Migration, eine geänderte Historie oder eine fremde Rollback-Runtime wird abgelehnt. Der ursprüngliche Plan und das Receipt bleiben für Audit und Rollback verfügbar.

Dieser Workflow deckt derzeit Master-PostgreSQL-Erweiterungen ab. Lokale Node-SQLite-Übergänge, destruktive Schema-Änderungen, Änderungen der Reihenfolge und Bearbeitungen bereitgestellter Migrationsrümpfe erfordern ein separates Rollout. Kein öffentlicher Console-Endpunkt kann Schema-Pläne oder lokale Artefakte ausführen.

## Guardian aktualisieren {#updating-the-guardian}

`omnitron backend guardian` verwaltet den Guardian unabhängig von der Backend-Auswahl und dem Execution Owner. Für unterstützte Benutzerdienste und qualifizierte Linux-Systemdienste im Besitz von root speichert `omnitron backend guardian prepare` einen Plan, und `omnitron backend guardian apply` wendet ihn an oder setzt ihn fort:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Übergeben Sie das versiegelte Runtime-Stammverzeichnis an `guardian prepare`, nicht dessen Unterverzeichnis `packages/0/dist`. Dieses kompilierte Verzeichnis dient als Eingabe für `backend upgrade`; der Guardian-Installer löst seine eigenen Dateien über das Runtime-Manifest auf. Ein geprüfter Rollback verwendet das jeweils für jede Rolle erfasste Artefakt, wenn sich diese Releases unterscheiden.

Verwenden Sie eine Management-Runtime, die `--check` bereitstellt. Sie liest den vorbereiteten Plan und prüft das ausgewählte Backend, den Owner, das Inventar, ausstehende Operationen, die native Unit sowie die Linux-Stoppgrenze erneut, ohne den Übergang zu starten. Prüfen Sie vor der Freigabe `phase: prepared` und `checked: true`. Ein abgeschlossener Plan gibt seine frühere Quittung mit `checked: false` zurück, was keine erneute Bereitschaftsprüfung darstellt. Apply führt die Prüfungen unter dem Installations-Lease erneut durch.

Wenden Sie denselben Plan nach der Prüfung der aktuellen Nachweise separat an.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Falls der installierte Launcher älter ist als diese Befehle, rufen Sie die `node`-Programmdatei des Kandidaten und `packages/0/dist/cli/omnitron.js` direkt auf. Die Vorbereitung verifiziert und installiert die versiegelte Management-Runtime, erfasst die geladene Unit-Datei sowie die aktuellen Owner- und Anwendungsidentitäten und speichert einen privaten Plan. Sie stoppt keine Dienste. Der Datensatz enthält die ursprüngliche Überwachungskonfiguration und Unit für die Wiederherstellung; veröffentlichen Sie seinen Inhalt nicht.

Das aktive Backend stellt seinen öffentlichen Socket-Pfad über seinen authentifizierten privaten Steuerungsdienst bereit. Das Lesen dieser Konfiguration erfordert kein Wiederherstellungszertifikat. Mit `backupHandoffProtocol: 1` erfasst der Plan außerdem genau die lokal gehaltenen Backup-Versuche, die der Übergang abbrechen darf. Die Vorbereitung und `--check` inspizieren diese Operationen lediglich. Wiederherstellungen (Restores), unbekannte Ergebnisse und Operationen ohne bestätigte lokale Eigentümerschaft bleiben Blocker.

Apply übergibt die geprüften Referenzen an den regulären Backend-Handoff. Vor der Vorbereitung – und erneut gegen den eingefrorenen Checkpoint, bevor der alte Guardian außer Dienst gestellt wird – validiert der Übergang das ausgewählte Backend-Artefakt und den Übernahmevertrag erneut. Ein bereits abgeschlossener Versuch wird ohne erneute Ausführung beobachtet; ein neuer oder geänderter aktiver Versuch erfordert einen neuen Plan. Nach dem Leeren (Drain) der genehmigten Backups erhält das Backend seinen strikten Checkpoint und zeichnet eine Aktivierungsabsicht auf. Erst dann stoppt Omnitron den nativen Betriebssystem-Job des Guardians, ersetzt dessen Unit und private Konfiguration und startet den neuen Guardian. Das bestehende Backend-Release wird mit einer neuen Controller-Epoche wiederhergestellt. Der Owner und die Anwendungsprozesse verbleiben in ihrem separaten Job. CLI- und Console-Anfragen pausieren, während die Backend-Steuerung wiederhergestellt wird.

Geht die Vorbereitungsantwort verloren, verbleibt der Plan im Zustand `preparing` mit einem persistierten SHA-256-`prepareBinding`, das Plan-ID, Runtime-Hash, PID, Auswahlrevision, Controller-Grant und Konfigurations-Digests festpinnt (und bei Abbruch gelöscht wird). Die Fortsetzung desselben Plans muss dessen ursprüngliches Controller-Ticket und das passende Binding beobachten; sie wiederholt niemals eine unbestätigte Vorbereitung und schließt auch nicht aus einer fehlenden Antwort auf Erfolg.

Ein Pool kann einen Worker recyceln, während ein Plan auf die Prüfung wartet. Lehnt die schreibgeschützte Prüfung ein geändertes Inventar vor der Außerdienststellung ab, erstellen Sie einen neuen Plan und prüfen Sie dessen neue PID- und Inventarnachweise. Bewahren Sie die alte Quittung auf. Eine Änderung nach Beginn des Übergangs erfordert eine Inspektion der ursprünglichen Phase und des Checkpoints.

Der Plan ist fortsetzbar: Führen Sie nach einer Unterbrechung des Koordinators denselben `apply`-Befehl erneut aus. Er lehnt geänderte Units, einen anderen Owner, ein geändertes Anwendungsinventar oder eine widersprüchliche Aktivierung ab. Ein abgeschlossener Plan gibt seine ursprüngliche Quittung zurück, ohne einen weiteren Prozess zu starten; verwenden Sie `omnitron backend status` für den aktuellen Zustand. Um zu einem früheren Guardian zurückzukehren, erstellen Sie einen neuen Plan für dessen aufbewahrte versiegelte Runtime. Es wird keine Datenbankmigration durchgeführt, und die Kompatibilitätsprüfungen für Backend-Kandidaten bleiben wirksam.

Der Austausch des Guardians unterstützt Benutzerdienste unter launchd/systemd sowie Linux-Systemdienste im Besitz von root mit einer geladenen, unabhängig stoppbaren Unit. Im System-Scope prüft die Vorbereitung die installierte Unit, deren ausführbare Datei, die Stopp-Propagation, Hooks und Drop-ins. Apply prüft diese Eigenschaften erneut und bewahrt das Konto, die Umgebung sowie das Arbeitsverzeichnis der Unit. Erstellen und prüfen Sie einen separaten Guardian-Plan für Installationen, die älter sind als der abgegrenzte Fleet-Handoff. Die Aktualisierung der Runtime des Execution Owners erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Unter Linux darf die vollständige Guardian-cgroup ausschließlich den erfassten Guardian und das erfasste Backend enthalten, ohne belegte untergeordnete Gruppen. Eine Ablehnung meldet die relative Gruppe sowie erwartete/beobachtete PIDs getrennt von einem eingefrorenen oder mehrdeutigen Gruppenzustand. Eine Zustandsprüfung kann kurzzeitig einen weiteren Prozess in der Stammgruppe starten. Während der Vorbereitung und bei der Stoppgrenzen-Prüfung nach dem Drain in `applySupervisorTransition` kann Omnitron bis zu 1,5 Sekunden zwischen vollständigen Inspektionen warten, wenn beide ursprünglichen Prozesse vorhanden sind (`observeServiceFence` mit einem `revalidate`-Callback). Es verifiziert dieselben Prozesslebensdauern und validiert Owner-Inventar, Boot-Datensatz, Übergangsplan, Auswahl und Aktivierung nach dem Beenden des transienten Kindprozesses erneut, bevor die Guardian-Unit gestoppt wird (wobei Vorbereitung, Aktivierung oder Außerdienststellung niemals wiederholt werden). Bleibt die Ablehnung bestehen, inspizieren Sie die gemeldeten PIDs. Ein fehlender Prozess, ein belegter Nachkomme oder ein mehrdeutiger Gruppenzustand führt zum Fehlschlagen der Inspektion. Prüfung und Apply überprüfen den aktuellen Scope unverzüglich, einschließlich der Prüfung vor dem Stoppen der Unit.

Der Kernel definiert `cgroup.procs` als ungeordnete Prozessmenge und kann eine PID während eines Lesevorgangs wiederholen. Der Leser normalisiert Reihenfolge und wiederholte Einträge, behält jedoch die strikte Ablehnung zusätzlicher oder fehlender Prozesse bei. Prozesslebensdauern, ausführbare Identitäten und cgroup-Zugehörigkeit werden unabhängig zweimal geprüft; die Normalisierung setzt diese Prüfungen nicht außer Kraft. Siehe die [Linux-cgroup-v2-Schnittstelle](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Der Wiederherstellungs-Checkpoint-Monitor wiederholt einen belegten Snapshot einmalig nach 250 ms. Dadurch wird vermieden, dass ein kurzes Metrik-Drain wiederholt zur selben Phase einer gemeinsamen Fünf-Sekunden-Periode abgetastet wird. Ein beschäftigter Owner wird niemals zertifiziert: Controller-Generation, laufende Operationen und Eigentümerrevision müssen weiterhin übereinstimmen. Ein dauerhaft beschäftigter Zustand bleibt `pending`, und das Stoppen des Monitors bricht den geplanten Wiederholungsversuch ab.

## Shutdown-Grenzen des Owners {#owner-shutdown-boundaries}

Ein Owner-Update ist ein vom Backend-Handoff getrennter Wartungsvorgang. Fahren Sie Anwendungen über den privaten Owner-Steuerungsdienst herunter (Drain), verifizieren Sie, dass deren PIDs beendet sind, fordern Sie ein geordnetes Herunterfahren des Owners an und warten Sie auf dessen dauerhafte saubere Quittung, bevor Sie den nativen Dienst entladen oder ersetzen. Eine Zeitüberschreitung ist ein fehlgeschlagener Übergang; starten Sie keinen zweiten Owner und fahren Sie nicht mit dem nächsten Host fort.

Neue systemd-Owner-Units verwenden `SendSIGKILL=no`, während ihre cgroup und `Restart=no` beibehalten werden. Eine Stopp-Zeitüberschreitung belässt unaufgelöste Prozesse für eine explizite Wiederherstellung; sie autorisiert kein erzwungenes Beenden (Kill). Bereits installierte Units behalten ihre alten Einstellungen bis zu einer geprüften Unit-Aktualisierung bei. launchd behält seine endliche Betriebssystem-Zeitüberschreitung bei: Schließen Sie das private geordnete Herunterfahren ab, bevor Sie dessen Job entladen, anstatt eine unendliche System-Shutdown-Zeitüberschreitung festzulegen.

Der Owner protokolliert Phasen des Herunterfahrens (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Fehler beim Stoppen von Anwendungen überspringen nicht den abschließenden Beendigungsversuch des Prozessmanagers. Jeder fehlgeschlagene Anwendungsstopp-, Manager-Drain-, Beendigungs- oder Persistenzschritt verhindert eine saubere Quittung; wiederholte Shutdown-Aufrufe behalten dieses fehlgeschlagene Ergebnis bei. Native PID-Lebensdauern und leere Prozessgruppen müssen weiterhin unabhängig verifiziert werden. Das öffentliche `stopAll` für Anwendungen lässt den Manager nutzbar; nur der Owner/Lebenszyklus führt dessen endgültiges Herunterfahren durch. Bewahren Sie eine unsaubere Quittung und das native Journal auf. Die Wiederherstellung erfordert Nachweise über die erfasste Lebensdauer des Owners, das gestoppte Anwendungsinventar und leere Betriebssystem-Prozessgruppen; das alleinige Ändern einer Quittung ist niemals ein Nachweis. Bewahren Sie diese Nachweise und die ursprüngliche Quittung auf, wenn Sie eine explizite Bereinigung (Reconciliation) protokollieren.

Die explizite Absturzbereinigung (Crash Reconciliation) unterstützt launchd unter macOS und systemd-Systemdienste unter Linux. Die CLI versiegelt die native Beobachtung vor einem separat genehmigten Drain und verifiziert sie anschließend erneut, bevor eine einmalig verwendbare Bestätigung ausgestellt wird. Die Vorbereitung erfordert den Nachweis, dass alle erfassten früheren Owner-Identitäten beendet sind und kein aktiver Owner-Socket existiert. Ein noch laufendes Backend/Guardian samt zugehörigem Socket verbleibt im versiegelten Inventar; dies verhindert nicht die Vorbereitung eines prüfbaren Plans. Sie müssen vor der Bestätigung zusammen mit allen erfassten Anwendungsprozessen und Sockets gestoppt werden. Die Vorbereitung autorisiert niemals ein Drain und startet keinen neuen Owner. Der Ersatz-Owner prüft dieselben Nachweise unter einer über einen vererbten Deskriptor gehaltenen Kernel-Sperre (`lockf` unter macOS, `flock` unter Linux). Nach Beendigung des Hilfsprozesses bleibt die Sperre durch Node gehalten; das Beenden des Prozesses gibt sie ohne Entfernen einer verwaisten Lock-Datei frei. Die ursprüngliche unsaubere Quittung bleibt erhalten, und ein dauerhafter Verbrauchsdatensatz verhindert eine Wiederholung (Replay) bei unterbrochener Veröffentlichung der Bestätigung.

macOS-Nachweise binden die launchd-Domain und die Boot-Session-UUID, PID-Erzeugungsidentitäten, beobachtete Nachkommen, beibehaltene Prozessgruppen sowie Unix-Sockets im Ausführungsverzeichnis. Dies schließt Nicht-Node-Worker ein. Die Host- und Prozesslebensdauer-Fences teilen sich die stabile `kern.bootsessionuuid`; ein sich ändernder Legacy-Text von `kern.boottime` ist niemals ein Nachweis für einen Neustart. Eine unsaubere Legacy-Quittung wird bewahrt und kann nur durch eine explizite versiegelte Bereinigung an die aktuelle UUID gebunden werden. Saubere Legacy-Shutdown-Quittungen bleiben für den regulären Start gültig; die Log-Zusammenführung behält nicht vergleichbare aktive Legacy-Writer bei. Prozesserzeugungszeiten werden in UTC über einen gemeinsamen Identitätsvertrag für Log-Wiederherstellung, native Owner-Nachweise und Rollout-Koordination erfasst. Eine Legacy-Identität in Ortszeit bleibt mehrdeutig, solange ihre PID lebt; eine Änderung der Zeitzone des Beobachters kann keinen Prozess-Exit beweisen und kein Update-Fence freigeben. Neue macOS-Wiederherstellungspläne verwenden Protokoll 2, sodass ältere Wiederherstellungswerkzeuge sie ablehnen, anstatt die UTC-Identität fehlzuinterpretieren. Verwenden Sie für einen solchen Plan das aktuelle Wiederherstellungswerkzeug und den aktuellen Owner; ein Legacy-Owner erfordert ein separat geprüftes kompatibles Wiederherstellungsverfahren. Rollout-Journale behalten ein Null-Legacy-Erzeugungsfeld neben der kanonischen Lebensdauer bei, sodass ältere Backends bei einem Rollback konservativ einen aktiven Writer beibehalten. Anders als Linux-cgroups können Prozessgruppen keinen nicht erfassten Prozess aufdecken, der sich vor der Beobachtung abgekoppelt und umgehängt (reparented) hat. Stellen Sie die vollständige erfasste Kohorte bereit und prüfen Sie das Drain unabhängig; unvollständige native Beobachtungen lehnen die Wiederherstellung ab. Die Wiederherstellung sendet niemals Signale an Prozesse und übernimmt niemals deren Handles. Siehe das [CLI-Wiederherstellungsverfahren](./cli.md#recover-after-an-execution-owner-crash).

## Log-Routing des Owners ändern {#changing-owner-log-routing}

Eine von aktuellem Omnitron erzeugte launchd-Unit bewahrt strukturiertes stdout zusammen mit stderr auf; systemd verwendet das native Journal. Siehe [Owner- und Supervisor-Journale](./observability.md#owner-and-supervisor-journals) für Pfade und Aufbewahrungsgrenzen. Zuvor erzeugte launchd-Units können noch `StandardOutPath=/dev/null` enthalten.

Behalten Sie bei einer reinen Logging-Korrektur exakt die Owner-Runtime, die Node-Programmdatei, die Argumente, die Umgebung und die Neustartrichtlinie bei. Sichern Sie die installierte Unit und ändern Sie ausschließlich deren stdout-Ziel. Bereiten Sie den Rollback vor dem Entladen des Jobs vor: Das bloße Ändern einer plist auf der Festplatte repariert nicht das stdout des laufenden Owners. Stoppen Sie Backend und Owner geordnet, verifizieren Sie die saubere Shutdown-Quittung des Owners, laden Sie den korrigierten Job neu und stellen Sie anschließend das Backend sowie exakt das Anwendungsinventar wieder her. Bestätigen Sie, dass neue JSON-Datensätze und stderr das Ziel erreichen. Schlägt der Start oder die Anwendungsintegrität fehl, stoppen Sie die Kandidaten-Jobs geordnet und laden Sie die gespeicherte Unit mit derselben festgepinnten Runtime erneut. Bewahren Sie Datenbanken und Experimentdaten auf; stellen Sie keinen veralteten Datenbank-Snapshot über neue Schreibvorgänge wieder her. Ein unsicheres Herunterfahren des Owners erfordert eine Bereinigung, keinen automatischen zweiten Owner.

## Langlebige RPC-Clients {#long-lived-rpc-clients}

Das Backend verbindet sich nach einer Unterbrechung des privaten Sockets ebenfalls erneut mit dem residenten Execution-Owner. Jede Verbindung prüft Eigentümerschaft und Berechtigungen des Sockets neu und verifiziert anschließend die Owner-Identität, bevor beibehaltene Event-Cursor, Bestätigungen oder Mutationen gesendet werden. Ein anderer Owner wird niemals automatisch übernommen. Das Beobachtungs-Polling nutzt einen eigenen Transport mit einer Anfragefrist von vier Sekunden; eine langsame Monitoring-Anfrage kann weder verwaiste Polls ansammeln noch eine lang laufende Anwendungsoperation unterbrechen. Ein Fehler bei der Bestätigung löst eine separate Diagnosemeldung aus als ein Beobachtungsfehler. Beide werden aufgelöst, nachdem der entsprechende Vorgang erfolgreich abgeschlossen wurde.

Gleichzeitige Beobachtungsanfragen teilen sich denselben ausstehenden Vorgang. Die Aktivierung von Replay wartet auf diesen Vorgang – einschließlich Persistierung und Bestätigung –, anstatt vorzeitig zurückzukehren, nur weil bereits ein periodischer Poll läuft. Ein fehlgeschlagener Schreib- oder Bestätigungsvorgang hinterlässt weiterhin Einträge im Owner-Journal und löst die Zustellungsdiagnose aus; der Abschluss einer Beobachtung allein ist kein Nachweis für eine dauerhafte Zustellung.

Die von `createDaemonClient()` zurückgegebenen Clients sowie der Flotten-TCP-Client stellen nach einer Trennung vom Backend beim nächsten Aufruf wieder eine Verbindung her. Mit `client.service(name)` abgerufene Service-Handles bleiben verwendbar: Jeder Aufruf löst den Service über die aktuelle Verbindung auf. Netron bleibt weiterhin für Discovery, Serialisierung, Remote-Properties und den Stream-Transport zuständig.

Wiederholte oder gleichzeitige `Netron.connect(address)`-Aufrufe teilen sich einen persistenten Peer auf dieser Instanz. Eine explizite Ersetzung bricht eine veraltete geplante Wiederverbindung ab. Separate Principals oder unabhängig gehaltene Verbindungen erfordern separate Netron-Instanzen mit eindeutigen IDs.

Binäre Transport-Handshakes haben eine begrenzte Lebensdauer. Eine Trennung lehnt eine unvollendete Verbindung sofort ab; das Stoppen von Netron bricht ausstehende Handshakes und Wiederverbindungs-Timer ab. Eine verspätete Trennung einer vorherigen Verbindung kann keinen Ersatz-Peer mit derselben Identität entfernen.

Ein Aufruf, der beim Ausfall der Verbindung bereits gesendet wurde, wird sofort mit `TransportLostError` einschließlich seiner `pendingPacketId` abgelehnt. Dies ist ein unbekanntes Ergebnis und kein Anfrage-Timeout. **Er wird niemals automatisch erneut abgespielt:** Eine fehlende Antwort beweist nicht, dass eine Mutation nicht festgeschrieben wurde. Prüfen Sie die Operations-ID oder den aktuellen Zustand, bevor Sie entscheiden, ob Sie erneut senden. Live-Streams und Referenzen, die der alten Verbindung gehörten, müssen von ihrem Consumer neu geöffnet werden.

Während einer geordneten Übergabe erhalten neue Anfragen und Aufgaben eine explizite `SHUTTING_DOWN`-Ablehnung, während bereits angenommene Arbeit abgearbeitet wird. Eine erzwungene Trennung kann dennoch dazu führen, dass eine Antwort nicht verfügbar ist. Die Zustellung persistierter Logs und Metriken ist ein separates Protokoll: Journale/Outboxen behalten die ursprünglichen IDs bei, bis ein Datenbank-Commit bestätigt ist, sodass verlorene Bestätigungen sicher erneut abgespielt werden können. Siehe [Erfassung, Persistenz und Replay](./observability.md#capture-persistence-and-replay). Generische RPC-Aufrufe, Live-Streams und beliebige Event-Handler erhalten durch eine Transport-Wiederverbindung keine dauerhafte Zustellung.

Aktualisieren Sie langlebige Consumer auf diesen Client, bevor Sie sich auf die Backend-Ersetzung verlassen. Eine Aktualisierung des Backends kann keinen Client-Code ersetzen, der bereits in einem anderen Prozess geladen ist; ältere Consumer, die einen rohen Service-Proxy behalten, benötigen einen separaten kontrollierten Neustart mit der aktualisierten Abhängigkeit. Fixieren Sie diese Abhängigkeit unabhängig vom Backend, insbesondere bei Anwendungen mit registrierten Runtime-Integritätsprüfungen.

## Kurzlebige Socket-Probes {#short-lived-socket-probes}

Titan PM prüft alte Unix-Socket-Dateien, bevor eine Entfernung in Betracht gezogen wird. Eine aktive Verbindung bleibt bis zur ersten Server-Begrüßung, bis EOF oder bis zu einer begrenzten Frist von 250 ms geöffnet; nur ein explizites `ECONNREFUSED` auf einem alten, nicht zugewiesenen Pfad erlaubt die Entfernung. Dies verhindert ein sofortiges Schließen, bevor eine beibehaltene Anwendung während des Backend-Starts ihre Begrüßung sendet.

Netron bricht außerdem eine noch nicht gesendete Begrüßung ab, wenn die Verbindung geschlossen wird, und beobachtet das Schreibergebnis. Ein erwartetes Schließen vor dem Handshake ist ein Debug-Ereignis; ein Schreibfehler auf einer offenen Verbindung ist ein Fehler mit `connectionId`, Transport und `phase: handshake`. Unterdrücken Sie nicht pauschal alle Transport-Schreibfehler: Ein fehlgeschlagener Anwendungs-RPC erfordert eine eigene Zustellungsbewertung.

## Unterbrochener Vorgang {#interrupted-operation}

Prüfen Sie den Fehler des ursprünglichen Befehls sowie das private Ausführungsverzeichnis, bevor Sie Maßnahmen ergreifen. Geben Sie Checkpoint-Inhalte niemals aus und veröffentlichen Sie sie nicht: Sie enthalten aufgelöste Konfigurationen und Umgebungsvariablen.

| Zustand | Maßnahme |
| --- | --- |
| Status nur lesend erforderlich, während öffentliches RPC ausgefallen ist | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` meldet Phase, `previousAdoptionChecked` und `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` oder `unconfirmed`), ohne den Zustand zu verändern |
| Vorbereitet, ursprüngliches Backend ist noch nicht abgetreten | `omnitron backend abort /absolute/private/handoff-ID.json` nimmt es wieder auf |
| Backend abgetreten oder Kandidat fehlgeschlagen; kein Backend aktiv | `omnitron backend recover /absolute/private/handoff-ID.json` stellt das vorherige Artefakt mit einer neuen Epoche wieder her |
| Nachfolger ist bereit, aber die Veröffentlichung der Auswahl wurde unterbrochen | `backend recover` validiert dessen Artefakt, Owner, Epoche und Inventar und bestätigt anschließend diesen bestehenden Prozess |
| Verwalteter macOS-Benutzer-`prepared`-Halt, nachdem die wiederhergestellte Quelle `ready` veröffentlicht hat und beendet wurde | `omnitron --json backend recover --certified-source --check`, danach `--review <sha256>`, um den unbestätigten Halt zu archivieren und die Fortsetzung mit demselben Release zu autorisieren |
| Backend-Marker gehört zu einem nicht zugehörigen aktiven Prozess oder zum ursprünglichen aktiven Backend | Die Wiederherstellung lehnt die Übernahme ab; prüfen Sie ihn oder brechen Sie eine noch nicht abgetretene Vorbereitung ab |
| Owner beendet, Inventar geändert oder Checkpoint veraltet | Die automatische Wiederherstellung wird abgelehnt; gleichen Sie den tatsächlichen Anwendungszustand ab, bevor Sie Wartungsarbeiten planen |
| Journal-Commit ist ungewiss | Die Wiederherstellung liest den dauerhaften Grant, bevor eine weitere Epoche vorbereitet wird |

Wiederherstellungs-Checkpoints beschreiben eine bestimmte Ersetzung und sind kein fortlaufend aktualisiertes Backup des Projektzustands. Sie dürfen nach nicht zugehörigen Konfigurations- oder Anwendungsänderungen nicht erneut abgespielt werden.

Bei verwalteten macOS-Benutzerinstallationen, bei denen das vorherige Backend beendet wurde, während der Owner im Zustand `prepared` verblieb, erfordert die Wiederherstellung der vorbereiteten Quelle einen Ersatz-Guardian, der `preparedSourceRecoveryProtocol: 1` ankündigt. Die Guardian-Ersetzung verifiziert zwischen `bootout` und `bootstrap` sowohl die beendete PID als auch die entladene launchd-Überwachung und zeichnet `started` vor `bootstrap` auf, sodass das Fortsetzen eines unterbrochenen Schritts niemals doppelte `bootout`- oder `bootstrap`-Aufrufe ausführt. Bei einem dauerhaften Halt storniert der Guardian ausschließlich das exakt ursprüngliche, nicht festgeschriebene Ticket und fordert mit seiner persistierten `controllerId` ein einzelnes Ersatz-Ticket an, anstatt eine verlorene Bestätigung erneut zu versuchen.

Bei der Überprüfung wiederhergestellter Infrastruktur während einer `preparedSource`-Übergabe darf eine eingefrorene, wegen Timeout fehlgeschlagene Docker-Health-Probe (`exitCode: -1`) nur dann durch eine spätere erfolgreiche Probe (`exitCode: 0`) abgelöst werden, wenn Container-ID, `startedAt` und der Running-/Healthy-Zustand identisch sind und die Zeitstempel streng fortschreiten. `omnitron backend installation --recovery` trennt Umgebungsprüfungen von Writer-Prüfungen und meldet exakte `stateMismatch`-Kategorien (`readiness`, `probe-identity`, `probe-time`, `state` oder `missing`). Während der `--certified-source`-Fortsetzung ist eine Rotation des Worker-Pools nur zulässig, wenn Anwendungsmitgliedschaft, Generationen, Watches und Worker-Anzahlen übereinstimmen und die Übernahme der nativen Infrastruktur erneut verifiziert wird.

## Diagnose und Zugriff {#diagnostics-and-access}

`omnitron status --json` enthält `execution`; `omnitron backend status --json` meldet die Owner-PID/-Identität, die Controller-Epoche, die Phase, das Beobachtungsalter sowie Blocker. Bei fehlender Owner-Verbindung ist der Anwendungszustand unbekannt. Das Backend schließt aus einem Ausfall des Steuerungskanals nicht darauf, dass Anwendungen gestoppt wurden. `execution.connection` meldet `connected`, `unavailable` oder `owner-changed`, den Zeitstempel der letzten erfolgreichen Beobachtung sowie einen konkreten Fehler. Eine Beobachtung, die älter als fünf Sekunden ist, gilt als nicht verfügbar, noch bevor eine fehlgeschlagene Anfrage zurückkehrt. `omnitron backend status` verwendet den unabhängigen Control-Status-Endpunkt, falls das Anwendungsinventar nicht gelesen werden kann. Console Settings → General zeigt dieselben Verbindungsinformationen und die Guardian-PID der unabhängigen Überwachung an; die Statusleiste kennzeichnet beibehaltene Anwendungszahlen als veraltet und prüft die Erreichbarkeit des Backends unabhängig.

Wenn sowohl der Owner als auch das Backend `df0cf685` enthalten, tauschen routinemäßige Status-Polls und Übergabeprüfungen Prozessidentitäten, Health-Status und Event-Cursor aus. Eine Anfrage nach der jüngsten Ausgabe einer Anwendung liest deren Tail bei Bedarf. Während eines Rolling Upgrades verwendet ein älterer Peer weiterhin das vollständige Inventar. Der reguläre Befehl `omnitron logs` liest weiterhin erfasste Einträge einschließlich der aufbewahrten Historie.

Der begrenzte Live-Beobachtungspuffer des Owners behält 10.000 Ereignisse. Er ist kein dauerhaftes Log-Archiv. Aktualisierte Owner-/Backend-Paare erfassen vollständige Anwendungseinträge in einem privaten SQLite-Journal und bestätigen exakte IDs sowie Inhalte erst nach Datenbank-Commit und Dateiprojektion. `capture: legacy-owner` kennzeichnet den älteren flüchtigen Pfad, dessen Live-Lognachrichten auf 4.096 Zeichen gekürzt sein können; ein reines Backend-Update kann dies nicht beheben. Unbestätigte Live-Beobachtungen können nach einer Ersetzung erneut abgespielt werden, und ein Pufferüberlauf bleibt eine sichtbare Diagnosemeldung. Verwenden Sie [Aufnahmestatus](./observability.md#interpreting-diagnostics) und Replikationsbelege, um die dauerhafte Zustellung unabhängig vom Live-Puffer zu bewerten.

Menschliche Viewer-, Operator- und Administrator-Rollen sowie die explizite Mesh-Observer-Identität können den Backend-Status lesen. Die Artefakt-Aktivierung erfordert den lokalen Administrator-Unix-Socket. HTTP-Administratoren können diese private Steuerungsadresse nicht abrufen. Netron erzwingt die Methodenrichtlinie für die Identität des Aufrufers. Die lokale CLI verwendet die vom Betriebssystem autorisierte Administrator-Identität auf dem Unix-Socket. Die Console verwendet das angemeldete Konto über HTTP und WebSocket. Pfade zu ausführbaren Artefakten werden ausschließlich über die lokale administrative Schnittstelle akzeptiert.

Die lokale Anwendungstopologie verbleibt im Owner. Öffentliche Backend-Transporte verbinden sich über ein Update hinweg neu. Direkte externe Consumer von Anwendungsdiensten, die über den früheren Netron-Transport des Daemons bereitgestellt wurden, werden nicht automatisch an den Owner weitergeleitet; validieren Sie diese Integrationen, bevor Sie die residente Ausführung aktivieren.

`OMNITRON_HOME=/absolute/instance` wählt ein isoliertes Daemon-Zustandsverzeichnis für Tests oder eine separat konfigurierte Instanz aus. Console-Container besitzen einen instanzspezifischen Namen und ein Eigentums-Label; die Standardinstanz behält `omnitron-nginx` bei. Ein Legacy-Container muss seine Eigentümerschaft über seinen Konfigurations-Mount nachweisen, bevor er ersetzt oder gestoppt werden kann. Das Herunterfahren einer Instanz ohne aktivierte Console entfernt niemals einen Console-Container. Anwendungspfade und Stack-Infrastruktur werden nicht neu zugeordnet; eindeutige Listener und Infrastrukturkonfigurationen sind weiterhin erforderlich. Ändern Sie nicht `HOME` der Shell, um einen Daemon zu isolieren.

## Flotte verwalteter Backends aktualisieren {#upgrade-a-fleet-of-managed-backends}

Ein eigenständiger Controller kann ein Omnitron-Backend auf bis zu 128 registrierte entfernte Linux-Server mit unabhängiger systemd-Überwachung verteilen und aktivieren. Alle Zielsysteme müssen über einen gepinnten SSH-Hostschlüssel, einen intakten Execution Owner und einen Guardian verfügen, der `kernelHandoff@1` ankündigt. Der Controller aktualisiert die Server in der angeforderten Reihenfolge und verifiziert jede Übergabe, bevor er den nächsten Server zur Aktivierung kontaktiert. Anwendungsprozesse verbleiben bei ihrem bestehenden Owner.

Die Flottenplanung führt auf jedem Node das reguläre `backend upgrade --check` des Kandidaten aus. CLI, Console und ein lokales Upgrade verwenden daher dieselben Owner-Verträge, attestierten Datenbank-Scopes und Regeln für die Migrationskompatibilität. Ein eigenständiger Worker prüft seine SQLite-Registry; ein Controller oder ein eingebundener Worker prüft zusätzlich die PostgreSQL-Registry. Kompatible Prüfsummen-Metadaten setzen einen Guardian voraus, der sie verifizieren kann. Tatsächliche Schemaänderungen erfordern weiterhin den separaten Datenbankübergang; die Flotte wendet keine Migrationen an und umgeht keine Ablehnung durch den Guardian. Der Supervisor validiert beim Anwenden des geprüften Plans die Identitäten des Kandidaten und des laufenden Systems erneut.

Qualifizieren Sie bei einem älteren Guardian dessen Übergang vor dem Wartungsfenster auf nativem Linux. Führen Sie die Repository-Fixture auf einem isolierten nativen Host aus oder nutzen Sie den Workflow **Qualify a managed backend handoff** mit den vollständigen Serving- und Kandidaten-Commits sowie der exakten Ziel-Node-Version. Für die Qualifizierung aus verifizierten lokalen Quellen sind weder GitHub noch eine npm-Veröffentlichung erforderlich. Das Ergebnis muss die exakt getesteten Artefakte und Runtime-Rollen benennen; ein reiner Container-Test qualifiziert keine native Service-Überwachung. Der Test startet eine Anwendung, ersetzt den Guardian, verifiziert die Owner-Identität und führt ein Backend-Update sowie ein Rollback durch, während Anwendungsanfragen und Logs überprüft werden.
Das vollständige native Szenario aktualisiert zuerst den Guardian und verifiziert anschließend unter diesem Guardian den Backend-Austausch und das Rollback, die Crash-Recovery sowie das Guardian-Rollback bei einem unterbrochenen Coordinator. Das separate Szenario `--backend-only` behält den ursprünglichen Guardian bewusst bei und qualifiziert nur diesen enger gefassten Vorgang.

Dieselbe native Fixture qualifiziert mit `--owner-roundtrip` auch den Austausch eines Execution Owners. Sie verifiziert, dass der geprüfte Footprint exakt seine private Counter-Anwendung und keine eigenen Container enthält, und nutzt dann den regulären digest-gebundenen Stack-Stopp. Derselbe Vorgang funktioniert mit dem beibehaltenen alten Backend und dem Kandidaten; diese Fixture qualifiziert nicht die separate Erweiterung zur Infrastruktur-Beibehaltung. Sie bestätigt das saubere Herunterfahren des alten Owners, wählt den Kandidaten über die öffentliche CLI aus und startet eindeutige Test-OS-Services neu. Der Stack muss bis zu einem expliziten Start gestoppt bleiben. Die Fixture wiederholt die Sequenz für das Rollback, vergleicht das bestehende Migrationsjournal exakt und prüft, dass jeder protokollierte Testprozess beendet wurde. Das Producer-Journal wird über beide Owner-Wechsel hinweg mit dauerhaften SQLite-Logzeilen verglichen: Zeitstempel und mehrzeiliger Text müssen ohne Verluste oder Duplikate übereinstimmen. Jeder private Linux-Owner-/Guardian-Service ist einschließlich seiner Kindprozesse auf 2 GiB Arbeitsspeicher, eine CPU und 128 Tasks begrenzt.
Dieses Szenario erfordert in einer realen Installation eine Anwendungspause; ein erfolgreiches Backend-Handoff qualifiziert keinen Owner-Austausch.

Execution Owner, Guardian und Serving-Backend können drei verschiedene Runtimes verwenden. Beobachten Sie jede Rolle unabhängig und qualifizieren Sie die exakte Kombination mit `--initial-guardian` und `--initial-backend`; beide verwenden standardmäßig das Owner-Artefakt, wenn sie weggelassen werden. Ein Rollback stellt jede ursprüngliche Rolle wieder her. Beispielsweise vom Repository-Root aus:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Um einen Entwicklungs-Stack und ein gepinntes Anwendungs-Release durch denselben Owner-Austausch zu testen, fügen Sie dem Befehl `--application-sdk <installed-package>` und `--application-sdk-commit <full-sha>` hinzu. Entnehmen Sie den SHA-Wert dem geprüften Anwendungs-Release. Vor dem Erstellen der Services verifiziert die Fixture den installierten Paketnamen, den sauberen Build-Stempel und den Commit. Das Ergebnis protokolliert den Commit des Anwendungs-Frameworks zusammen mit dem Commit und dem Artefakt-Hash des Execution Owners. Dies unterstützt ein unabhängig vom Controller veröffentlichtes Anwendungs-SDK.

Verwenden Sie versiegelte Einweg-Artefakte, die für den Host und seine exakte Node-Version gebaut wurden. Die Fixture nutzt private Anwendungsdaten und eindeutige launchd-/systemd-Jobs. Linux erfordert die Berechtigung zum Erstellen seiner isolierten System-Services. Die native GitHub-Qualifizierung umfasst den Owner-Austausch und das Rollback mit der ausgewählten vorherigen Version und der Kandidaten-Version; für einen separat versionierten Serving-Owner muss vor der Aktivierung dennoch die exakte Rollenkombination geprüft werden.

Für ein Projekt, das einen MASTER-Controller benötigt, verwenden Sie dieselbe Fixture mit `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Dies ist ein separater Modus, getrennt von `--owner-roundtrip` und `--backend-only`. Die JSON-Datei muss im eigenen Besitz sein, eine reguläre Datei mit den Rechten 0600 sein und explizite Werte für `port` und `httpPort` enthalten. Bereiten Sie eine separate Loopback-PostgreSQL-Datenbank vor und übergeben Sie deren URL als `OMNITRON_DATABASE_URL`. Das Szenario exportiert `managedMasterScenario(context)`, nutzt `context.createClient()` für öffentliche Services, registriert seine Kind-PIDs mit `context.track(...)` und gibt `{ success: true }` erst zurück, nachdem seine Assertions bestanden wurden. Die gemeinsame Fixture übernimmt den nativen Owner-/Guardian-Lebenszyklus und die Bereinigung; das Szenario darf keinen weiteren anonymen Daemon starten oder Migrationen duplizieren. Externe Datenbank-/Store-Fixtures liegen weiterhin in der Verantwortung des Aufrufers. Ein expliziter Unix-`DOCKER_HOST` wird an die native Runtime weitergeleitet, wobei konkurrierende Docker-Context-/TLS-Selektoren bereinigt werden.

OS-Unit-Dateien der Fixture werden exklusiv erstellt und anhand von Identität, Inhalt und Berechtigungen nachverfolgt. Ein geprüfter Guardian-Plan autorisiert ausschließlich seinen exakten Ersatz; die Bereinigung lehnt eine ausgetauschte Datei ab. Dies schützt unbeteiligte Services selbst dann, wenn die Einrichtung oder der Übergang unterbrochen wird. Hierbei handelt es sich um isolierte Qualifizierungswerkzeuge, nicht um einen alternativen Aktivierungspfad für die Produktion.

Eine fehlgeschlagene Verfügbarkeitsprüfung protokolliert ihre Übergangsphase, separate HTTP- und Owner-RPC-Ergebnisse sowie -Dauern, zurückgegebene Prozessidentitäten und die Event-Loop-Verzögerung des Observers. Untersuchen Sie `availability-probe-failed` in der Ausführungsausgabe und `probe-failures.jsonl` im beibehaltenen Fixture-Verzeichnis. Die Anwendung meldet außerdem langsame Schreibvorgänge der erwarteten Log-Nachweise der Fixture. `availability-final` und die beibehaltene Datei `availability-summary.json` bewahren die Probe-Zähler selbst dann, wenn eine spätere Phase fehlschlägt. Der unterbrochene Coordinator behält seinen stdout, stderr und Terminal-Fehler in `coordinator-result.json`; sein 180-Sekunden-Checkpoint-Budget schließt die vollständige Artefaktverifizierung ein. Ein Kindprozessfehler wird sofort gemeldet, anstatt als Readiness-Check wiederholt zu werden. Die Zeitlimits für HTTP- und RPC-Probes bleiben unverändert. Ein Verfügbarkeitsfehler lehnt die Qualifizierung selbst dann ab, wenn die Lebenszyklusübergänge erfolgreich sind; die vollständige Log-Aufbewahrung ist eine separate Prüfung.
Verwenden Sie das [Guardian-Übergangsverfahren](#updating-the-guardian) für die einmalige Installation. Das Fleet-Handoff startet erst, nachdem der Guardian das Protokoll unterstützt. Die erste Management-Runtime muss über einen separat qualifizierten nativen Pfad installiert werden, anstatt einen älteren Guardian aufzufordern, ein nicht unterstütztes Fleet-Handoff durchzuführen.

### Batch auf dem Controller veröffentlichen {#publish-the-batch-to-the-controller}

Erstellen und qualifizieren Sie denselben sauberen Git-Commit für jede unterschiedliche Linux-Architektur und exakte Node-Version in der Flotte. Importieren Sie die versiegelten Verzeichnisse unter dem Daemon-Konto des Controllers. Eine Release-Pipeline kann diesen Schritt einmal pro Variante ausführen. Mehrere Server können denselben Build wiederverwenden.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Der private Katalog erfasst den Quell-Commit, die Zielplattform und Node-Version, den Runtime-SHA-256-Hash, den SHA-256-Hash des komprimierten Archivs sowie die Byte-Anzahl. Ein wiederholter Import desselben Builds ist unbedenklich. Eine abweichende Runtime für denselben Commit und dasselbe Ziel erfordert das Beheben der Build-Abweichung. Der Publisher kann fremde Architekturen zulassen, ohne das enthaltene Node-Binary auszuführen. Nur der lokale Publisher kann Dateisystempfade angeben.

Der empfangende Node validiert die Archiveinträge vor dem Entpacken und stellt die Berechtigungen jeder validierten regulären Datei wieder her, bevor der Hash der versiegelten Runtime überprüft wird. Ausführbarkeits-Bits bleiben auch dann identisch, wenn der Dienst `umask 077` verwendet; der Empfänger ändert die prozessweite Maske nicht. Spezielle Modus-Bits, für Gruppen oder andere schreibbare Einträge, Links außerhalb der validierten Archivstruktur sowie Änderungen an den Besitzrechten werden abgelehnt. Die Verteilung ändert weder die ausgewählte Runtime noch startet sie ein Backend.

### Verteilen, prüfen und aktivieren {#distribute-review-and-activate}

Ersetzen Sie für ein Canary-Deployment mit anschließender Produktion den Platzhalter durch den tatsächlichen 40-stelligen Commit und die registrierten Node-Namen. Ohne Node-Argumente wählt der Controller alle registrierten Remote-Nodes in alphabetischer Reihenfolge ihrer Namen aus. Der lokale Controller verfügt über ein eigenes Übergabeverfahren.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Für einen qualifizierten Batch in einem geplanten Wartungsfenster können Verteilung, Qualifizierung und Aktivierung über einen einzigen Befehl angefordert werden.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Mit `--stage` ordnet der Controller jeder aktiven Runtime eine exakte Katalogvariante zu, überträgt sie über die registrierte SSH-Verbindung und weist die empfangende Installation an, sie zu verifizieren und zu speichern. Beim Staging bleibt die aktive Auswahl unverändert. Lassen Sie `--stage` weg, um Builds zu prüfen, die bereits über `omnitron backend install <runtime>` installiert wurden. Bereits ein einzelnes blockiertes Ziel verhindert die Aktivierung des gesamten Plans. Ein erfolgreicher Plan erfasst das exakte Rollback-Artefakt, den Kandidaten, die aktuelle Auswahlrevision (`preflightSelectionRevision`, ausgegeben von `fleet rollout status` und angezeigt in Console unter **Owner- und Rollback-Details**), die Backend-PID, den Owner und das Anwendungsinventar.
Außerdem bindet er den effektiven Konfigurations-Digest sowie die exakten Backup-Operations-IDs und -Revisionen. CLI und Console zeigen diese Abbruchberechtigungen vor der Anwendung an; abgeschlossene Backup-Archive bleiben erhalten. Wurde ein nicht versuchter Linux-Systemübergang nach Schema 5 unabhängig durch eine direkte Installation abgeschlossen, gleichen Sie ihn mit `fleet rollout system-transition observe-external <inboxId> --review <sha256>` ab und schließen Sie einen veralteten Journaleintrag `pending: 'prepare'` mit `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>` ab.

Öffnen Sie in Console **Nodes → Verwaltete Backend-Updates → Update planen**. Wählen Sie einen Katalog-Commit und selektieren Sie die Server in Canary-Reihenfolge, oder wählen Sie ausdrücklich **Alle registrierten Remote-Nodes**. Eine leere Auswahl autorisiert nicht die gesamte Flotte. Aktivieren Sie **Aus Controller-Katalog stagen**, falls eine Verteilung erforderlich ist. Prüfen Sie die Ergebnisse pro Server und wählen Sie **Geprüften Plan anwenden**. Der Parameter `?rollout=<plan-id>` in der Nodes-URL und `fleet rollout status <plan-id>` verweisen auf dieselbe persistierte Operation. CLI und Console zeigen den Gesamtstatus des Batches sowie das Ergebnis jedes Ziels an. Wenn die Vorbereitung blockiert ist, prüfen Sie das betroffene Ziel in Console oder dessen `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Der Grund beschreibt die fehlgeschlagene Prüfung. Meldet der Guardian beispielsweise eine laufende Operation, prüfen Sie diese Operation, bevor Sie einen neuen Plan vorbereiten. Der ursprüngliche Beleg bleibt unter seiner ID weiterhin verfügbar.

Das erweiterte Panel für Workspace-Quellpakete meldet eine separate Legacy-Operation.
Nach jeder erfolgreichen Übergabe prüft der Controller die Anwendungsbereitschaft und die Owner-Identität und fährt mit dem nächsten Server fort. Wenn Ihr Abnahmeverfahren zusätzlich erfordert, dass ein Replikations-Watermark voranschreitet, eine öffentliche Transaktion erfolgreich ist oder ein Operator das Ergebnis prüft, verwenden Sie einen eigenen Plan für das Canary-Deployment. Schließen Sie diese Prüfung ab, bevor Sie einen zweiten Plan für die verbleibenden Server einreichen. Administrative Sitzungen können einen Rollout vorbereiten, starten und abgleichen. Lesezugriff ermöglicht es Operatoren und Betrachtern, den Fortschritt zu verfolgen. Jede Serveroperation prüft erneut die Berechtigung des auslösenden Administrators.

Eine reguläre Pool-Rotation kann nach der Qualifizierung eine PID oder einen Inventar-Digest ändern. Wenn die Verteilung noch nicht begonnen hat, erstellen Sie einen neuen Plan und prüfen Sie dessen aktuelle Identitäten. Bewahren Sie den ursprünglichen Beleg für das Audit auf. Eine Ablehnung wegen veralteter Daten ist kein Beleg dafür, dass eine Aktivierung stattgefunden hat oder ein Rollback gelaufen ist. Nach Beginn der Verteilung prüfen Sie die ursprüngliche ID. Verfolgen Sie eine noch laufende Operation weiter und gleichen Sie ein unklares Ergebnis ab, bevor Sie einen weiteren Plan erstellen.

Die automatische Wiederherstellung folgt dem nachgewiesenen Controller-Grant des Nachfolgers und behält die geprüfte Konfiguration bei. Ihre Abbruchliste ist leer: Ein Rollback kann keine Backups abbrechen, die nach der ursprünglichen Prüfung gestartet wurden. Ein neuer aktiver Versuch muss abgeschlossen sein, bevor das Rollback abgearbeitet werden kann. Historische Pläne ohne geprüfte Backup-Zulassung bleiben lesbar, können aber nicht aktiviert werden; bereiten Sie einen neuen Plan für das aktuelle Protokoll vor.

### Einen akzeptierten Node zurücksetzen {#reverse-an-accepted-node}

Setzen Sie ein erfolgreich akzeptiertes, gesundes Ziel mit einer neuen Plan-ID zurück. Nennen Sie genau einen Node und verwenden Sie dessen vorherigen vollständigen Quell-Commit. Seine aufbewahrte Runtime ist bereits installiert, lassen Sie `--stage` daher weg.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Prüfen Sie das JSON vor der Anwendung. Bestätigen Sie genau ein bereites Ziel sowie unveränderte Owner-Identität und PID. Sein `previous` muss der akzeptierten Runtime entsprechen. Sein `candidate` muss dem vollständigen SHA-256-Hash entsprechen, der für diesen Node im Vorwärts-Beleg gespeichert wurde. JSON gibt vollständige Hashes aus.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Hat sich die Bereitschaft verschlechtert, stoppen Sie weitere Updates und prüfen Sie Auswahl, Owner und Inventar. Gleichen Sie zuerst einen unklaren Beleg ab. Der Abgleich beobachtet das Ergebnis, ohne es rückgängig zu machen. Ein abgelehnter Rücksetzplan erfordert ein separat geprüftes, abgesichertes Wiederherstellungsverfahren (Fenced Recovery).

### Einen Batch verfolgen oder eine unterbrochene Übergabe wiederherstellen {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Die Planung gibt eine ID zurück, während die Qualifizierung weiterläuft. Mit `--apply` wartet die CLI auf die Qualifizierung, bevor sie die geprüfte Identität übermittelt. Verwenden Sie `--json` für Automatisierung und `--request-id <uuid>`, wenn ein Aufrufer eine idempotente Planung benötigt. Dieselbe ID bindet den angeforderten Commit, die Node-Auswahl und die Staging-Auswahl. Wird ein Client nach der Übermittlung geschlossen, verbleibt die angenommene Arbeit auf dem Controller.

Bei einem Aktivierungsfehler stoppt der Controller die Verteilung an nachfolgende Nodes und protokolliert das beobachtete Ergebnis. Vor der Verteilung belässt eine Ablehnung die bestehende Instanz im Betrieb. Ein Ziel mit dem Status `failed` kann eine unveränderte ursprüngliche Runtime, PID und Auswahlrevision beschreiben. Ein Ziel mit dem Status `rolled-back` erfordert den Nachweis einer Aktivierung mit anschließender Rückkehr zur fixierten vorherigen Runtime. Das bloße Vorhandensein des vorherigen Artefakts beweist noch kein Rollback.

Ein bestätigter Kandidat mit fehlgeschlagener Bereitschaft kann zurückgegeben werden, solange der Guardian die Eigentümerschaft noch verifiziert. Zuvor erfolgreiche Nodes behalten ihre akzeptierten Versionen. Ein Batch kann daher den Status `failed` haben, während ein früheres Ziel `succeeded` ist und spätere Ziele nie angestoßen wurden. CLI und Console bewahren diese Ergebnisse pro Ziel auf, einschließlich des maßgeblichen Abgleichsergebnisses, solange ein anschließendes Auslesen nicht verfügbar ist.

Ein Beleg mit dem Status `uncertain` nach Beginn der Verteilung blockiert einen neuen Rollout, bis der Abgleich Live-Nachweise geprüft hat. Der Abgleich beobachtet den Node, ohne die Übergabe erneut abzuspielen oder eine fehlerhafte Anwendung zu reparieren. Lässt sich die Identität nicht nachweisen, bleibt die Operation unklar. Erstellen Sie nach Prüfung eines endgültigen Ergebnisses einen neuen Plan für alle verbleibenden Nodes.

Cluster mit mehreren Controllern und Leader-Wahl erfordern empfängerseitiges Fencing über Leader hinweg; dieser Workflow lehnt die Verteilung in einer solchen Konfiguration ab. Ein Upgrade des Execution Owners, ein Wechsel der Node-Version oder das Anwenden von Schema-Änderungen erfordert jeweils einen separat qualifizierten Übergang. Der lokale Console-Container folgt dem Veröffentlichungsverfahren seines Controllers.

### Erhalt der Service-Unit-Datei {#service-unit-file-preservation}

Die Systemd-Wiederherstellung bewahrt den Eigentümer und die Berechtigungs-Bits der geprüften Service-Datei, auch unter einer restriktiven Prozess-Umask. Sie schreibt eine exklusive temporäre reguläre Datei, leert die Puffer (Flush), prüft die ursprüngliche Identität und den Inhalt erneut und ersetzt dann die Datei atomar sowie leert die Verzeichnispuffer. Ein Symlink an einem der beiden Pfade oder eine gleichzeitige Änderung verhindert die Ersetzung, anstatt dem Link zu folgen.
