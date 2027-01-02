---
id: "de/omnitron/backend-handoff"
slug: "/de/docs/omnitron/backend-handoff"
title: "Backend-Austausch"
description: "Control Plane austauschen, während ein residenter Owner Anwendungsprozesse beibehält."
locale: "de"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f0c68dd51b8c6066"
---

# Backend-Austausch {#backend-replacement}

Die residente Ausführung trennt das Backend von dem Prozess, dem die Anwendungen gehören. `omnitron backend upgrade` tauscht das Backend aus, während der residente Owner Anwendungs-PIDs, Pools, lokale Topologie-Routen, Watcher und die Datenträger-Log-Erfassung beibehält. CLI- und Console-Anfragen pausieren während des Austauschs und verbinden sich danach neu; dies ist keine unterbrechungsfreie Verfügbarkeit der Control Plane.

Die residente Ausführung ist unter POSIX ein Opt-in-Feature. Sie unterstützt den unverwalteten Betrieb sowie getrennte Betriebssystem-Dienste für den Execution Owner und den Backend-Guardian. Ein älteres Single-Service-Layout wird abgelehnt: Das Abtrennen eines Kindprozesses begründet keine unabhängige Dienst-Eigentümerschaft. Das Austauschen des Owners oder seiner Node-Runtime erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Eine visuelle Einführung in die Begriffe Owner, Guardian, Node-Topologie und Console
finden Sie zu Beginn in [dem Architekturleitfaden](./architecture.md).

## Update-Mechanismus auswählen {#choose-the-update-mechanism}

| Zweck | Einstiegspunkt | Grenze |
| --- | --- | --- |
| Lokale Supervision, Console und aufgezeichnete Stacks aktualisieren | `runtime update prepare` / `apply` | Prüft den vollständigen lokalen Plan und kann die darin aufgeführten Anwendungen neu starten; siehe [Lokale Runtime-Updates](./cli.md#local-runtime-updates). |
| Das lokale residente Backend austauschen | `backend upgrade <sealed-dist>` über seinen lokalen Supervisor | Behält den Owner und die Anwendungsprozesse bei. Die Fleet kann ihren initiierenden Controller nicht aktualisieren. |
| Entfernte verwaltete Backends austauschen | `fleet rollout` oder Console **Nodes → Managed backend updates** | Verwendet versiegelte Builds und einen gemeinsamen, dauerhaften Receipt über CLI und Console hinweg. |
| Einen älteren unabhängigen Guardian bootstrappen | Natives `backend guardian prepare` und geprüftes `apply` | Ein separates, qualifiziertes Fenster vor der Verwendung von `kernelHandoff@1`. Behält das ausgewählte Backend und den Owner bei. |
| Das Workspace-Bundle eines gekoppelten Hosts austauschen | `fleet upgrade` oder Console **Advanced · workspace source bundle upgrades** | Verwendet den älteren Host-/App-Vertrag und kann Anwendungen neu starten. Unabhängig überwachte Hosts erfordern den Pfad für verwaltete Backends. |

Der erste Übergang von einem gekoppelten Daemon zu einem unabhängigen Owner erfordert
weiterhin ein Wartungsfenster für die Anwendungen. Weder ein Fleet-Plan noch ein
Guardian-Update überträgt die Anwendungseigentümerschaft auf einen neuen Owner-Prozess.

Bei einem lokalen Runtime-Update bleibt der von `prepare` aufgezeichnete
Gesundheitszustand jeder Anwendung bis einschließlich `apply` und der finalen
Abnahme die Untergrenze für die Zulassung; die Verifizierung von Rollback-Runtime-Artefakten
überlappt sich mit den Prüfungen des Consumer-SDKs und der Source-Watches, sodass
beibehaltene Artefakte verifiziert bleiben, ohne die Inspektion zu serialisieren.
Wird bei einer erneuten Prüfung ein schlechterer Gesundheitszustand festgestellt,
wird das Update vor der Zulassung oder vor Prozessänderungen abgelehnt und der
geprüfte Plan bleibt unverändert. Ein besserer Gesundheitszustand allein ändert den
Review-Digest nicht. Prüfungen zu Generation, Konfiguration, Runtime-Rolle und
Infrastruktur gelten weiterhin; eine Worker-Rotation kann die geprüfte Generation
oder das Inventar dennoch ungültig machen.

Die finale Abnahme umfasst alle Rollen, die Anwendungsbereitschaft, Source-Watches,
beibehaltene Starts, Console und native Infrastruktur unter einer einzigen
Beobachtungsfrist. Vorübergehende Startbereitschaft unterscheidet sich von
widersprüchlicher Eigentümerschaft und einem unbekannten Ergebnis. Eine abgelaufene
oder verlorene Beobachtung bewahrt den unbestätigten Receipt; verwenden Sie
`runtime update reconcile <digest>`, um einen vollständig beobachteten,
betriebsbereiten Kandidaten ohne einen weiteren Neustart abzunehmen. Siehe
[Lokale Runtime-Updates](./cli.md#local-runtime-updates) für die
Wiederherstellungsentscheidung und die Befehle.

Die native Dienstinstallation kehrt zurück, bevor der Backend-RPC bereit ist.
Während der geprüften Startbeobachtung meldet JSON `status` den Code `DAEMON_UNAVAILABLE`
sowie eine strukturierte Abwesenheit (`stopped`, `stale`, `silent` oder `unknown`).
Die ersten drei bleiben innerhalb der gemeinsamen Frist ausstehend; unbekannte
Transportfehler und widersprüchliche Identitäten stoppen die Abnahme. Ein fehlender
RPC wird niemals als Erfolg oder als Erlaubnis zum Starten eines weiteren Owners gewertet.

Auf dem aktuellen `main`-Stand übernimmt der Kaltstart die Erstellung der Console
über denselben Lifecycle-Dienst wie explizite CLI-Befehle. Der geprüfte Plan wählt
die Ziel-Console für ein Update und exakt die vorherige Console für eine
Wiederherstellung aus, auch wenn das temporäre Wiederherstellungs-Backend eine andere
Version hat. Eine zuvor deaktivierte Console bleibt deaktiviert. Das Runtime-Update
beobachtet dieses Ergebnis, anstatt ein konkurrierendes `webapp start` zu starten.
Warme Backend-Handoffs behalten die laufende Console bei. Wenn die Wiederherstellung
Console-Assets aus einem anderen Release benötigt, muss der Kaltstarter
`coldConsoleProtocol: 1` ankündigen. Die Wiederherstellung verifiziert diese
Fähigkeit und das beibehaltene Console-Artefakt, bevor sie den Kandidaten stoppt;
ein älterer, nicht unterstützter Starter belässt den Receipt und die Prozesse für
eine Inspektion verfügbar.

Die Wiederherstellung muss auch dann funktionieren, wenn das Backend nie bereit
wurde. `xec update local-stage` baut und installiert eine versiegelte Repair-CLI,
ohne sie auszuwählen oder ein betriebsbereites Backend zu erfordern. Diese CLI kann
einen älteren exakten Receipt wiederherstellen, ohne ihre eigene Runtime zu
aktivieren. Unter macOS verifiziert ein eng begrenzter Wiederherstellungspfad
unabhängig einen leeren, untätigen, nicht beanspruchten Kandidaten-Owner, dessen
Guardian, das ausgewählte Artefakt und native Prozessnachweise. Er zeichnet diesen
ausscheidenden Owner auf, bevor er dessen Dienste stoppt, und nutzt dann die
Wiederherstellung des ursprünglichen Plans. Ein lebendes Backend, eine Anwendung,
ein Worker, eine ausstehende Operation oder eine unbekannte Prozessidentität lehnen
diesen Pfad ab. Der Receipt wird niemals manuell bearbeitet, und die regulären
Wiederherstellungsprüfungen für ein betriebsbereites Backend bleiben bestehen.

Die Backup-Zulassung für lokale Updates folgt dem dauerhaften nativen Receipt über
Backend-Austausch und Wiederherstellung hinweg. Zeitpläne werden nach der
Persistierung eines terminalen Receipts fortgesetzt, ohne dass eine separate
Freigabebenachrichtigung erforderlich ist. Unbekannte Backup-Operationen behalten
ihre Ressourcenansprüche; ein abgeschlossenes Runtime-Update löst diese nicht auf.

Vergewissern Sie sich, dass das ausführende Update-Tool diesen Vertrag umsetzt, und
inspizieren Sie die unabhängig beobachteten Runtime-Rollen; das Vorbereiten oder
Installieren eines Artefakts allein aktiviert es nicht.

## Owner-Kompatibilität {#owner-compatibility}

Ein kompatibler RPC-Umschlag bedeutet kein kompatibles Lifecycle-Verhalten. Ein
versiegeltes Backend deklariert die von ihm benötigten Owner-Verträge; der Owner
kündigt die von ihm implementierten Verträge an. Der aktuelle Vertrag `stackControl@1`
umfasst dauerhaften Stack-Intent, Zulassungs-Fences und bestätigte Prozessbeendigung.
Stack-Stopp und Startzulassung decken dasselbe vollständige Stack-Präfix ab,
einschließlich beibehaltener Anwendungen mit älteren verschachtelten Namen. Watch
und Wiederherstellung können eine solche Anwendung nicht neu starten, solange ihr
übergeordneter Stack durch einen Fence gesperrt ist.

Der optionale Owner-Vertrag `executionScopes@1` verwendet diesen dauerhaften
Mechanismus für `{ project, stack, application? }` wieder. Die privaten
Netron-Operationen `inspectExecution`, `stopExecution` und `enableExecution` binden
einen Anwendungsstopp an seine Startgeneration und die übergeordnete Stack-Revision.
Ein Child-Fence überdauert einen Owner-Neustart; das Aktivieren des übergeordneten
Elements kann ihn nicht aufheben. Das Fortsetzen des Childs erfordert seine
beobachtete Intent-Revision. Die Wiederherstellung installierter Stacks lehnt ein
separat mit einem Fence gesperrtes Child ab, bevor ein Prozess gestartet wird.
Ältere Owner werden vor RPC- oder Wiederherstellungszustandsänderungen abgelehnt.

Dieser Vertrag ist ein Owner-Primitiv. Die öffentliche benannte Operation `stop`
steuert weiterhin die aktuelle Ausführung, ohne diesen dauerhaften Child-Fence
festzuschreiben; sie darf nicht verwendet werden, um einen Ausschluss nach der
Boot-Wiederherstellung zuzusichern. Es gibt außerdem keinen Console- oder
CLI-Selektor, um eine einzelne Anwendung zwischen ihrem Arbeitsbaum und einem
Release umzuschalten. Die Aktivierung erfordert einen Owner-Übergang, unabhängig
von einem Backend-Update. Gleichen Sie vor einem Downgrade des Owners Child-Fences
explizit ab: Ein älterer Owner versteht sie nicht.

Der optionale Vertrag `stoppedStackReconciliation@1` ermöglicht es einem expliziten
lokalen Stack-Start, den vollständigen Anwendungsgraphen eines gestoppten Stacks
abzugleichen, unabhängig davon, ob dessen Quelle ein ausgewähltes Release oder die
registrierte Entwicklungskonfiguration ist. Der Owner validiert die aktuelle
übergeordnete Revision, jede beibehaltene Generation und das Fehlen aktiver
Prozess-Handles. Er widerruft veraltete Source-Watches und zieht nur
Registrierungen ein, die im ausgewählten Graphen fehlen. Logs, Release-Archive,
Infrastruktur und andere Stacks bleiben intakt. Stopp und Abgleich teilen sich eine
einzige Ausführungsgrenze für laufende Operationen; ein paralleler Start kann den
Stack nicht wieder öffnen.

Der Controller schreibt seine bestehende SQLite-Release-Auswahl hinter dem
dauerhaften Stop-Fence fest. Ein fehlgeschlagener Schreibvorgang, eine verlorene
Antwort oder ein Watcher-Fehler belässt den Stack zur Inspektion sowie für einen
expliziten Wiederholungsversuch oder ein Rollback durch den Fence gesperrt. Ein
automatischer Boot oder ein automatisches Fortsetzen zieht niemals beibehaltene
Registrierungen ein. Dieser Vertrag ist für den Backend-Handoff optional; ältere
Owner unterstützen weiterhin unveränderte Stack-Zugehörigkeiten und lehnen eine
Graphenänderung ab, bevor der Controller die Auswahl ändert. Das Aktualisieren des
Owners selbst erfordert weiterhin ein Wartungsfenster für die Anwendungen. Siehe
[Anwendungen eines lokalen Stacks ändern](./releases.md#changing-a-local-stacks-applications).

Führen Sie die **CLI des Kandidaten** mit `backend upgrade <sealed-dist> --check`
aus, bevor Sie die Aktivierung planen. Sie validiert die Owner-Identität und die
Verträge der ausgewählten Instanz, bevor sie an einen Guardian delegiert oder das
Backend draint. Die Prüfung läuft vor der Vorbereitung eines Handoffs erneut, und
der Kandidat verifiziert seinen Owner unabhängig, bevor er die Kontrolle übernimmt.
Ein älterer Owner ohne Capability-Deklaration kann eine neue Anforderung nicht
erfüllen. Eine Versionsabweichung wird ebenfalls abgelehnt; bei einer größeren
Versionsnummer wird keine Abwärtskompatibilität vorausgesetzt.

`backend status --json` gibt `execution.ownerCapabilities` aus. Ein fehlendes Feld
bedeutet, dass das Backend diese Verträge nicht meldet; ein leeres Objekt bedeutet,
dass sein Owner keine angekündigt hat. `handoffSupported: true` beschreibt den
Übertragungsmechanismus, nicht die Kompatibilität mit jedem zukünftigen Backend.
Fehlt ein erforderlicher Vertrag, lassen Sie das aktuelle Backend weiterlaufen und
bereiten Sie einen kontrollierten Owner-Übergang mit Anwendungsinventar,
Bereitschaftsbudgets und Rollback vor. Umgehen Sie die Ablehnung niemals, indem Sie
die aktiven Dateien ersetzen oder eine angekündigte Capability ändern.

Die Vorabprüfung des Kandidaten hat eine Frist von 30 Sekunden. Fehler bewahren
einen strukturierten `BACKEND_PREFLIGHT_*`-Code mit dem Runtime-Hash, der
Kindprozess-PID, der verstrichenen Zeit, der zuletzt gemeldeten Ladephase, dem
Exit-Status und begrenztem stderr. CLI-JSON behält dieselben über Netron
übertragenen Fehlerdetails bei. Eine Ladefortschrittsmeldung dient nur der
Diagnose: Für die Zulassung ist weiterhin eine erfolgreiche Protokollantwort
erforderlich. Eine Zeitüberschreitung mit der Phase `not-reported` bedeutet, dass
kein gültiger Fortschritt empfangen wurde; sie begründet keine bestimmte Ursache
und rechtfertigt nicht die Aktivierung des Kandidaten.

Ein warmes Update erfordert `backendHandoffReviewProtocol: 1` auf dem aktiven
Backend und seinem Guardian. `--check --json` liefert eine schreibgeschützte
Zulassung mit der Controller-Identität, dem Digest der effektiven Konfiguration und
den exakten Backup-Versuchen. Es kann ein bekanntes eigenes Backup inspizieren,
während die Wiederherstellung `pending` ist; es veröffentlicht kein
Bereitschaftszertifikat, bricht keine Arbeit ab und autorisiert keine Außerbetriebnahme.
Unbekannte Ergebnisse, Wiederherstellungen und fremde Operationen blockieren die
Prüfung weiterhin.

Ein eigenständiges `backend upgrade` ist eine unmittelbare Operation: Es holt in
diesem Aufruf eine frische Zulassung ein. Ein separates `--check` ist eine Inspektion,
keine gespeicherte Genehmigung. Fleet- und local-sync-Pläne behalten ihre geprüfte
Zulassung über Aufrufe hinweg bei.

Die Anwendung der Zulassung verwendet die Compare-and-Set-Revisionsprüfungen des
Backup-Operationsjournals. Ein abgeschlossener geprüfter Versuch wird ohne erneute
Ausführung beobachtet. Ein neuer Versuch oder eine geänderte aktive Revision
erfordert einen frischen Plan. Nach dem Drain friert der Controller seinen Checkpoint
ein und vergleicht die Registry, die effektiven Definitionen, die aufgelösten
Infrastrukturdeklarationen und nativen IDs, die Ausführungsumgebung, das
Owner-Grant und das Anwendungsinventar mit der Prüfung.
Der Kandidat prüft die native Infrastruktur gegen genau diesen eingefrorenen
Checkpoint vor der Außerbetriebnahme. Eine verlorene Prepare-Bestätigung wird nicht
erneut versucht: Inspizieren Sie vor dem Fortfahren das ursprüngliche Ticket und
den Checkpoint.

## Erster Übergang {#first-transition}

Führen Sie vor der Planung eines Updates `omnitron backend status --json` aus. `mode: coupled` bedeutet, dass das Backend seine Worker direkt besitzt. Diese aktiven Forks und Threads können nicht ohne Änderung ihres Lebenszyklus an einen anderen Elternprozess übertragen werden. **Der erste Übergang erfordert einen kontrollierten Anwendungsneustart.** Der Upgrade-Befehl weist einen Legacy-Daemon zurück, bevor ein Draining durchgeführt oder etwas gestoppt wird.

Bewahren Sie während eines genehmigten Wartungsfensters die aktuelle Konfiguration, die Projektregistrierungen, den laufenden Bestand und den vorherigen Build auf. Führen Sie Folgendes mit der bestehenden Daemon-Konfiguration zusammen; ersetzen Sie dabei nicht deren Authentifizierungs- oder Zugriffseinstellungen:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Das Verzeichnis muss dem Daemon-Benutzer gehören, den Modus `0700` besitzen und kurz genug für Unix-Socket-Pfade sein (der längste generierte Socket muss innerhalb von 100 Bytes Platz finden). Checkpoints und Sockets verwenden `0600`. Die Konfiguration muss serialisierbar sein; ausführbare Hooks gehören in die Anwendungs-Bootstrap-Module.

Starten Sie von einem versiegelten Backend-Artefakt aus und überprüfen Sie den Anwendungszustand (Health), die Bereitschaft (Readiness), Kind-PIDs, Pool-Mitgliedschaft und die Integrität der registrierten Runtime. Anwendungs-Bootstrap-Worker verwenden den in ihrer Anwendung installierten Omnitron-Adapter und die eigene Titan-Instanz, wodurch die DI-Identität unabhängig vom Abhängigkeitsbaum des Backends gewahrt bleibt (Klassenmodul-Einträge erhalten zudem den exakt geladenen `RootModule`-Konstruktor in `afterCreate(app, RootModule)`, und vertrauenswürdige Owner hängen dedizierte Single-Claim-Storage-Executoren über `@omnitron-dev/omnitron/storage-bootstrap` an). Ein inkompatibler oder fehlender Adapter wird mit einem expliziten Fehler abgewiesen.

## Build und Versiegelung {#build-and-seal}

Erstellen und testen Sie in einem separaten Checkout- oder Staging-Verzeichnis. Erstellen Sie Abhängigkeiten niemals unter einer laufenden Anwendung neu. Der Quellbaum muss sauber sein und das Backend muss eine gültige `BUILD.json` enthalten.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Der Freezer kopiert die installierte Runtime-Abhängigkeits-Closure sowie das aktuelle Node-Executable in einen neuen, dem Instanzkonto gehörenden Verzeichnisbaum (dabei werden nummerierte Pakete mit 4-facher Parallelität kopiert, die Node-22-Binärdatei beibehalten und ein Zusammenführen in ein bereits existierendes Wurzelverzeichnis verweigert), schreibt Paket-Links innerhalb des Artefakts um und zeichnet Datei-Hashes in `RUNTIME.json` auf. Er führt keine Installationsskripte, Paket-Upgrades oder Netzwerkoperationen aus. Optionale `package=compiled-package-directory`-Argumente wählen explizit gebaute Workspace-Pakete aus; deren Versionen müssen mit dem installierten Graphen übereinstimmen. Bewahren Sie das aktuelle versiegelte Artefakt für einen Rollback auf. Wenn das Paket Console enthält, muss dessen vollständige Ausgabe unter `webapp/dist/index.html` vorliegen; ein unvollständiges `webapp`-Verzeichnis wird abgewiesen. Headless-Pakete lassen das Verzeichnis weg. Binden Sie das Frontend vor der Versiegelung ein, statt ein installiertes Artefakt nachträglich zu modifizieren.

Verwenden Sie beim Starten dieses Releases das Node-Executable und die CLI des Artefakts:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Dauerhafte Installation und Kaltstart {#permanent-installation-and-cold-start}

`backend upgrade` installiert sowohl den Kandidaten als auch den Rollback in den dauerhaften Speicher der Instanz, bevor das Backend geleert wird (Draining). Jedes Verzeichnis wird über seinen vollständigen SHA-256 unter `$OMNITRON_HOME/runtime/releases/` adressiert. Beim Kopieren wird ein laufendes Release niemals verschoben oder überschrieben. Das kopierte Node-Executable, das Backend und die Abhängigkeits-Closure werden vor der Veröffentlichung und Ausführung erneut validiert; ein bestehendes Verzeichnis mit abweichendem Inhalt wird abgewiesen.

Der Start-Selektor wird transaktional in `runtime/state.db` gespeichert und nutzt dabei den bestehenden Daemon-Zustandsspeicher mit voller SQLite-Dauerhaftigkeit. Er protokolliert das aktuelle Release, das vorherige Release, die Selektor-Revision sowie ein separat angeheftetes (pinned) Launcher-Release. Ein exklusives Installations-Lease verhindert gleichzeitige Upgrader oder Selektoren; das Lease eines abgestürzten Installers kann wiederhergestellt werden. Der Kaltstart teilt sich dieses Lease, bis der Daemon initialisiert ist, und schließt damit die Race-Condition zwischen Versionsauswahl und PID-Datei.

Verwenden Sie nach dem ersten erfolgreichen Upgrade den stabilen Einstiegspunkt:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Bei einem abweichenden `OMNITRON_HOME` befindet sich der Launcher im `runtime/bin`-Verzeichnis dieser Instanz und behält den Instanzpfad bei. Er folgt dem ausgewählten Release und verwendet das eigene Node dieses Releases. Die normalen Startpfade im Hintergrund (Detached) und im Vordergrund berücksichtigen den Selektor ebenfalls. Ein fehlendes, modifiziertes oder inkompatibles ausgewähltes Artefakt führt zu einem Fehler, niemals zu einem impliziten Fallback auf einen Source-Checkout.

Der Vordergrund-Start gibt das Installations-Lease nach der Initialisierung frei, während der Daemon-Prozess weiterläuft. Ein Launcher, der an die ausgewählte Runtime weiterleitet, wartet auf diesen Prozess und gibt dessen Exit-Status unverändert zurück. Die native CLI-Qualifizierung deckt den Detached-Start, den installierten Vordergrund-Start sowie die Weiterleitung aus einer anderen Runtime ab, einschließlich RPC-Shutdown und eines wiederholten Aufrufs gegen einen bereits laufenden Daemon.

So bereiten Sie eine Installation vor, während Backend und Execution-Owner gestoppt sind:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` kopiert und verifiziert lediglich. `select` verweigert die Ausführung bei einem laufenden Backend oder Owner, einer unvollendeten Aktivierung sowie einem inkompatiblen Migrationsübergang. Verwenden Sie `upgrade` für eine laufende residente Installation. Das Auswählen eines Releases spielt keinen alten Handoff-Checkpoint erneut ab: Ein normaler Kaltstart liest die aktuelle Projekt-Registry und Konfiguration. Ein aktiver Owner mit bestehenden Anwendungen erfordert weiterhin eine validierte Wiederherstellung statt eines Abgleichs beim Start (Startup Reconciliation).

Die Aktivierungsabsicht wird dauerhaft gespeichert, bevor der Vorgänger abgelöst wird; der Selektor wird erst nach den öffentlichen Readiness- und Anwendungsidentitäts-Prüfungen festgeschrieben (Commit). Falls der Koordinator abstürzt oder die Veröffentlichung fehlschlägt, blockiert die unvollendete Aktivierung den Kaltstart. `backend recover` kann einen bereits bereiten Nachfolger verifizieren und bestätigen, ohne einen zweiten Controller zu starten; andernfalls stellt es den verifizierten Rollback wieder her, nachdem nachgewiesen wurde, dass das Backend nicht mehr läuft und der Owner-Bestand unverändert ist. Administrative Diagnosen und Wiederherstellung bleiben während dieses Zustands über den stabilen Launcher zugänglich. Nach einer erfolgreichen Aktivierung wird das bewährte Management-Release zum Recovery-Bootstrap; ein fehlgeschlagener Kandidat kann es nicht ersetzen. Ein späterer Legacy-Rollback behält dieses funktionsfähige Management-Release bei.

`execution/active-backend.json` bleibt ein diagnostischer Beleg. Die Installationsdatenbank dient als Start-Selektor. Es gibt keine automatische Löschung von Releases: Bewahren Sie das ausgewählte Release, das Rollback-Release, das Launcher-Release sowie jedes Artefakt auf, das noch von einem Owner oder einer Anwendung verwendet wird. Insbesondere verlagert die Installation eines dauerhaften Backends einen bereits laufenden Owner nicht von seinem ursprünglichen Artefakt weg.

## Backend ersetzen {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` validiert sowohl das Kandidaten- als auch das Rollback-Artefakt, ohne laufende Anfragen auslaufen zu lassen.
Wann immer erhaltene Infrastruktur vorhanden ist (einschließlich beibehaltener Project-Checkout-Gateway-Generationen), verifiziert die Ersetzung **sowohl** die Kandidaten- als auch die Rollback-Übernahme vor der Delegierung an einen vorhandenen Guardian sowie erneut anhand des eingefrorenen Checkpoints vor der Außerdienststellung und unterscheidet dabei über typisierte Fehlercodes (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`) zwischen Container- und Peer-Ablehnungen. Während der Abnahme nach dem Start bei einer unveränderten, vollständig übereinstimmenden laufenden Zuweisung verzögert `probe-pending` (veralteter oder fehlgeschlagener nativer Probe-Check bei einer weiterhin gesunden Generation) die Abnahme innerhalb der Beobachtungsfrist, anstatt sofort fehlzuschlagen. `omnitron backend select <sha256> --check` unterstützt zusätzlich `--check-return <selected-sha256>` (inkompatibel mit `--schema-plan`), um Deployment- und Rückkehr-Runtimes, bidirektionale Migrationen sowie Live-Kaltstart-Infrastrukturvorschauen in einer einzigen schreibgeschützten Prüfung (`returnCheck`) zu verifizieren, und meldet `directPairRestartProtocol: 1`, wenn eine direkte kalte A→C-Ersetzung unterstützt wird, sowie `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) für vom User-Service-Controller verwaltete Apps, die vor einem Owner-Wechsel eine erneute Auslieferung oder eine Belegprüfung benötigen.
`omnitron --json backend install` meldet `receiverRetentionProtocol: 1` bei administrativen Receiver-Installationen und gibt `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) aus, wenn die Reserveprüfungen vor dem Kopieren den Vorgang ablehnen. Die Aktivierung wiederholt die Validierung vor der Außerdienststellung. Geänderte Datenbank-Migrationsdateien werden standardmäßig abgelehnt. Eine kompatible Master-Schema-Erweiterung erfordert den unten beschriebenen separaten, exakten Plan. Eine Ersetzung prüft außerdem das bestehende Migrationsjournal über den gemeinsamen Kysera-Runner von Omnitron, bevor der öffentliche Ingress geöffnet wird. Ausstehende, geänderte oder nicht genehmigte unbekannte Migrationen verweigern die Bereitschaft; diese Prüfung legt niemals einen Verlauf an und wendet keine Migrationen an. Legacy-Datensätze ohne Prüfsummen bleiben durch `omnitron migrate verify --daemon` ausdrücklich unverifiziert. Das separate Anwenden einer Migration umgeht die Artefakt-Kompatibilitätsprüfung nicht.

Die Ersetzung durchläuft diese Phasen:

1. Aktive SSH-Sitzungen, Dateiübertragungen, Pipelines und Release-Builds ablehnen. Zugelassene RPC-Aufrufe, Property-Operationen, Netron-Tasks und Infrastrukturabgleiche bis zu ihren Antworten sauber abschließen.
2. Kandidaten- und Rollback-Artefakte verifizieren und installieren; native Container-Identität und -Spezifikationen validieren. Projekt-Ownership, Retry-Backoff, Monitoring-Konfiguration und Anwendungsidentitäten in einem privaten Checkpoint erfassen.
3. Metrik-Polling und Alarm-Auswertung pausieren. Das Einsammeln aller angeforderten Child-Samples abschließen und den akzeptierten Batch persistieren. Warten, bis bereits laufende Alarm-Aufgaben abgeschlossen sind. Sobald diese Schritte erfolgreich sind, den neuen Controller-Grant aufzeichnen, bevor seine erste Mutation zugelassen wird. Der Owner prüft die Epoche bei Schreibvorgängen und Bestätigungen.
4. Nur Backend-Dienste außer Dienst stellen. Der Owner führt die Anwendungen weiterhin aus und erfasst Logs.
5. Den Kandidaten starten und vorhandene Infrastruktur übernehmen. Öffentliches RPC öffnen und das Metrik-Polling wieder aufnehmen, sobald der Kandidat bereit ist.
6. Öffentliche Bereitschaft, Owner-Identität, Epoche, Anwendungs-PIDs, Startzeiten und Neustartzähler verifizieren. Erst danach die Außerdienststellung abschließen.

**Wenn die Übergabe vor der Außerdienststellung in ein Timeout läuft.** Das aktive Backend nimmt das Polling wieder auf.
Prüfen Sie `omnitron --json backend installation` auf eine unabgeschlossene Aktivierung sowie
`omnitron --json status` für die Owner- und Anwendungsgenerationen.
`omnitron --json metrics` zeigt den letzten festgeschriebenen Schreibvorgang, eingereihte Samples und
die Anzahl der in diesem Prozess verworfenen Samples an.

Ein aktives Backend, das auf `0f4b697b` oder einem Nachfolger basiert, meldet, worauf es
beim Erreichen des 30-Sekunden-Limits gewartet hat. Beispielsweise kennzeichnet `child metric sampling` einen
ausstehenden Abruf, `metric storage flush` die Persistierung und
`writing the firing delivery receipt` einen Datenbank-Schreibvorgang nach dem Versand eines Alarms.
`pendingSamples` und `writing` zeigen die Metrik-Warteschlange zu diesem Zeitpunkt.
Die Metrik-Persistierung kann abgeschlossen sein, während eine Benachrichtigung noch zugestellt wird.
Ältere Builds meldeten für alle diese Wartevorgänge ein einziges Metrik-Timeout.

Ein Pool kann einen Worker nach der Übergabe im Rahmen seiner regulären Recycling-Richtlinie ersetzen. Vergleichen Sie zuerst das zum Zeitpunkt der Übertragung erfasste Inventar. Ordnen Sie bei einem späteren PID-Wechsel die Worker-ID im Owner-Log dem Recycling-Grund (zum Beispiel `max_lifetime`) und seinem Exit-Code zu.

Ein fehlgeschlagener Kandidat wird gestoppt und das vorherige Artefakt unter einer neuen Epoche gestartet. Ein Rollback verwendet keinen alten Grant erneut. Schlägt der Nachweis der Identität oder der Inventarerhaltung fehl, wird die automatische Wiederherstellung gestoppt, anstatt zu raten, welche Prozesse beendet oder neu gestartet werden sollen.

Ein Dienst, der vor dem Erstellen eines Containers fehlgeschlagen ist, kann seinen Fehlerzustand übertragen, wenn die native Docker-Inspektion bestätigt, dass der Container nicht vorhanden ist. Der Checkpoint bindet dieses Nichtvorhandensein getrennt vom gewünschten Dienst und dessen Fehler; der Kandidat verifiziert es erneut und bewahrt den Fehlerzustand. Ein nicht verfügbarer Docker-Daemon ist kein Beleg für das Nichtvorhandensein. Ein fehlender zuvor beobachteter Container, eine geänderte Container-Identität/-Spezifikation oder ein Legacy-Checkpoint ohne diesen Beleg lehnen die Übertragung weiterhin ab. Die Übergabe repariert keine Infrastruktur und macht aus einem fehlgeschlagenen Dienst keinen gesunden Dienst.

### Früheren Mount-Beleg verifizieren {#historical-mounts}

Einige ältere Backends zeichneten Mounts in der von Docker zurückgegebenen Reihenfolge auf.
Während der Übergabe prüft der Kandidat jeden beibehaltenen Container einmalig. Weicht der
kanonische Vergleich ab, kann der Kandidat den vollständigen
früheren Beleg mit denselben Beobachtungen in ihrer ursprünglichen Reihenfolge vergleichen.
Vergleichsformate dürfen dabei nicht dienstübergreifend gemischt und alternative Reihenfolgen nicht durchprobiert werden.

Nach einer Übereinstimmung verwendet der Monitor kanonische Vergleiche. Er behält die ursprüngliche
Freigabe für die Wiederherstellung bei und prüft die Ressourcen bei der Rückkehr erneut. Fehlen erforderliche
Belege, bricht die Übergabe ab. Eine geänderte Gateway-Datei erfordert ein separates
[geprüftes Konfigurations-Update](./releases.md#prepare-gateway). Ein laufender
Container allein kann nicht belegen, welche Konfiguration seine Worker geladen haben.

## Wiederherstellung nach einem Backend-Absturz {#recovery-after-a-backend-crash}

Ein versiegeltes resident betriebenes Backend führt ein privates Wiederherstellungsjournal neben dem Owner-Socket in `execution/recovery.db`. Es nutzt den SQLite-Store des Daemons mit `synchronous=FULL` weiter. Vor jeder Änderung der Ownership-Buchführung macht es das vorherige Zertifikat dauerhaft ungültig; ein fehlgeschlagener Schreibvorgang lehnt die Mutation ab. Der letzte Snapshot bleibt privat zur Diagnose verfügbar, wird aber niemals als aktuelles Wiederherstellungszertifikat akzeptiert.

Alle fünf Sekunden liest ein ruhiges Backend seinen Owner, die Projekt-Registry und die Infrastruktur-Buchführung, ohne den Ingress auslaufen zu lassen, Container zu provisionieren oder Anwendungen zu pausieren. Es veröffentlicht nur eine stabile Generation ohne unabgeschlossene Execution-Mutation oder Lebenszyklusoperation. Aktive SSH-Sitzungen, Übertragungen, Pipelines und Builds verhindern die Zertifizierung. Unveränderte Snapshots werden nicht neu geschrieben. `execution.recovery` meldet `pending`, `ready` oder `unavailable` samt Begründung; eine ausstehende Operation ist kein Gesundheitsfehler einer Anwendung.

Führen Sie `omnitron backend recover` ohne Checkpoint aus, um ein abgestürztes Backend aus seinem aktuellen Zertifikat wiederherzustellen. Es lehnt einen aktiven Controller, eine unabgeschlossene Aktivierung, ein unverifiziertes oder abweichendes ausgewähltes Artefakt, eine extern geänderte Projekt-Registry, einen geänderten Owner-/Controller-Grant sowie jede Abweichung im aufgezeichneten Anwendungsinventar ab. Die Infrastrukturübernahme prüft die tatsächlichen Container-Spezifikationen vor der öffentlichen Bereitschaft. Die Wiederherstellung bezieht einen neuen abgegrenzten Grant und nutzt denselben validierten Ersetzungspfad wie ein geplantes Update; Anwendungsstarts oder Migrationen werden dabei niemals erneut abgespielt.

Ein Absturz während einer Mutation kann die Wiederherstellung unzertifiziert zurücklassen. Ein geändertes Prozessinventar, einschließlich eines Anwendungsneustarts nach Erstellung des Zertifikats, erfordert ebenfalls einen Abgleich statt einer automatischen Übernahme. Nutzen Sie den gemeldeten Grund und das private Journal zur Untersuchung; stoppen Sie keinen laufenden Owner, um die Prüfung bestehen zu lassen. Wird die Wiederherstellung selbst nach der Vorbereitung ihres Grants unterbrochen, zeichnet die Runtime-Installation den expliziten Übergabe-Checkpoint für `omnitron backend recover /absolute/private/handoff-ID.json` auf.

Zusätzliche gezielte Steuerungsmöglichkeiten für Wiederherstellung und Upgrades:

- **Rollback eines zertifizierten Kandidaten:** Wenn ein Kandidaten-Backend bereits sein
  eigenes Wiederherstellungszertifikat veröffentlicht hat, bevor eine abschließende Inventarprüfung fehlschlug, prüfen Sie das Rollback vorab und
  wenden Sie es an mit
  `omnitron backend recover <checkpoint> --certified-candidate --check` und
  `--review <sha256>`.
- **Kalte Wiederherstellung des aktuellen Zustands:** Nachdem ein geprüfter Writer unter einem
  `unconfirmed`-Hold beendet wurde, prüfen Sie `omnitron backend installation --recovery`
  (`userServiceBinding`) und begutachten Sie die Wiederherstellung mit
  `omnitron backend recover --current-state --check` gefolgt von
  `--review <digest>`.
- **Guardian-Checkpoint & vorgeprüftes Upgrade:** Bereiten Sie eine Guardian-Ersetzung
  aus einem bestehenden Wiederherstellungs-Checkpoint vor mit
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`
  oder führen Sie ein Upgrade aus, das an eine gespeicherte Prüfdatei gebunden ist, mit
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Fortschrittsberichte, Revalidierung & automatisierte lokale Synchronisierung:** Setzen Sie
  `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` zeilenweise getrennte Fortschrittsereignisse auf
  stderr zu streamen. Für einen unveränderten lokalen
  Entwicklungsbereich verwenden Sie `pnpm exec xec update local-auto --status` und
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (wartet beim Herunterfahren/Starten bis zu 60s
  auf jeder Seite auf vorübergehende `pending`-Wiederherstellungszertifikate mit
  `code: 'execution-busy'`; verwendet eine verifizierte installierte
  Runtime und einen passenden vorbereiteten Plan aus einem vorangegangenen `--dry-run` wieder, verifiziert jede
  separat akzeptierte `stack-reattest` (`scopedReview`)-Übergabe für einen geänderten
  sauberen Consumer-Commit über `omnitron --json sdk status --project-dir <root> --stack <stack>`
  vor der Vorbereitung und erneut vor der Aktivierung, erstellt den
  Controller inkrementell über Turbo, während der Controller-Verifier aus seinem eigenen Paket aufgelöst wird, berücksichtigt `OMNITRON_DEV_BUILD_ENV` für explizit
  zugelassene Compiler-Umgebungsvariablen und übergibt die Bereinigung nach der Abnahme
  an einen abgekoppelten Hintergrund-Worker, der in `runtime/accepted-cleanup.json` erfasst wird,
  während veraltete Rollenreferenzen in `runtime/local-updates/` nur
  über eine ununterbrochene Kette akzeptierter Owner-Übergaben freigegeben werden, meldet strukturierte
  Aufbewahrungsgründe unter `policy` / `reasons` und stellt abgelöste Console-Referenzen
  nach Verifizierung außer Dienst),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) beim Überbrücken eines früheren lokalen Backends,
  das vor der Checkout-Gateway-Neustart-Wiederherstellung erstellt wurde, oder
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` für Host-Upgrades
  (einschließlich residenter Linux-User-Manager-Übergaben vom Typ `kind: 'user'`, die
  mit `xec host-operator --user-pair` gestaged wurden, wobei `verifyManagedBoot`
  installierte Belege, ausführbare Dateien, Infrastruktur und Release-Bäume über
  residente Neustarts hinweg erneut nachweist; nach bestätigten kalten Updates im Linux-System- oder User-Scope
  verteilt der Controller automatisch eine separate Aufbewahrungs-Lease, um
  abgelöste Runtimes nach Verifizierung aller vier lokalen SQLite-Stores und Prüfung von
  `node.runtime.retention` außer Dienst zu stellen).
- **Studio- und Flows-Rollback-Kompatibilität:** Bevor Sie einen Controller auf
  ein älteres versiegeltes Release zurückrollen, prüfen Sie `shared/controller-journal-formats.json`
  (`studioProviders: 1`) und lassen Sie aktive Studio-Team-Turns, gleichzeitige
  Adapter-Sitzungen und Peer-Flow-Übertragungen auslaufen oder grenzen Sie sie ab; ein älterer Controller, der vor einem
  Journalformat liegt, kann neuere Raum- oder Flow-Übertragungsdatensätze nicht sicher wieder öffnen.

Das Journal installiert selbst keinen OS-Supervisor und garantiert keine Wiederherstellung nach einem Owner- oder Host-Ausfall. Der unverwaltete Modus erfordert weiterhin einen Operator oder externen Controller, der die Wiederherstellung aufruft, nachdem der Ausfall des Backends nachgewiesen wurde.

## Unabhängige OS-Überwachung {#independent-os-supervision}

Mit `executionHost.enabled` schreibt `omnitron service install --prepare` einen prüfbaren Plan unter `runtime/supervision-plan`, ohne Prozesse zu stoppen oder OS-Dienste zu laden. Der Plan enthält die private Runtime-Konfiguration sowie beide Dienstdefinitionen. Bei einem laufenden Backend erfordert die Vorbereitung dessen aktuelles Recovery-Zertifikat und übernimmt die Umgebung aus diesem Prozess. Sie wartet bis zu 15 Sekunden auf ein ausstehendes Zertifikat und gibt dabei zwischen den Versuchen das Installations-Lease frei, damit der Publisher Fortschritte machen kann. Jeder Versuch wiederholt die Zulassungsprüfungen; das Zertifikat muss sowohl zur aktuellen Backend-PID als auch zur ausgewählten Runtime passen. Nach Ablauf der Wartezeit wird die konkrete Ablehnung gemeldet und kein unvollständiger Plan veröffentlicht. Dieses Warten stoppt niemals Prozesse und umgeht keine Recovery-Validierung. Die Installation behält die vorbereitete Umgebung über die Pause hinweg bei, anstatt sie durch die Werte der installierenden Shell zu ersetzen. Ein aktiver, nicht verwalteter Owner kann die OS-Dienst-Eigentümerschaft nicht im laufenden Betrieb ändern: Führen Sie vor `omnitron service install` einen kontrollierten initialen Shutdown durch. Die Installation lehnt ein laufendes Backend oder einen laufenden Owner ab, anstatt sie implizit zu stoppen.

Der Standardplan fixiert beide Rollen auf die ausgewählte Runtime. Um einen anderen installierten Owner vorzubereiten, verwenden Sie `omnitron service install --prepare --owner-runtime <sha256>`. Der reguläre Artefakt-Verifier prüft dessen versiegelte Bytes, native Kompatibilität und Ausführungsfähigkeiten gegen das ausgewählte Backend. Der Plan zeichnet beide Hashes auf und rendert jede Rolle aus ihrer eigenen ausführbaren Datei; die Installation erfordert identische Hashes für Owner und ausgewähltes Backend sowie denselben Service-Scope. Dies ermöglicht eine explizit qualifizierte Recovery-Kombination, ohne generierte Dienstdateien bearbeiten zu müssen. Damit wird jedoch keine Anwendungs- oder Datenschema-Kompatibilität nachgewiesen: Qualifizieren Sie diese separat, einschließlich etwaiger Einschränkungen beim Source-Watching.

Wiederholen Sie nach dem Stoppen der Instanz `omnitron service install --prepare`, um einen anderen installierten Owner oder ein neu ausgewähltes Backend zu prüfen. Die Vorbereitung validiert Struktur, Instanz, Ausführungsverzeichnis, Service-Scope und native Rollenidentitäten des gespeicherten Plans. Sie kopiert die gespeicherte private Umgebung exakt – einschließlich ihrer Secrets –, selbst wenn die vorbereitende Shell keine entsprechenden Variablen besitzt. Ein ungültiger gespeicherter Datensatz wird abgelehnt; die Vorbereitung ersetzt ihn nicht durch Shell-Standardwerte. Prüfen Sie den neuen Plan vor der Installation. Die Installation lehnt geänderte Owner- oder Backend-Auswahlen weiterhin ab, bis eine explizite Vorbereitung diese Bindungen aufgezeichnet hat.

Vorbereitung und Installation teilen sich die Runtime-Operationssperre. Die Installation erfordert außerdem, dass launchd-Jobs entladen sind bzw. systemd-Units inaktiv sind und kein Job in der Warteschlange steht, und prüft Prozessnachweise erneut, bevor aktive Dateien geschrieben werden. Unbekannte Ergebnisse von OS-Abfragen führen zur Ablehnung der Installation. Verlangen Sie für ein geplantes Owner-Wartungsfenster zunächst ein bereites Recovery-Zertifikat, einen bereiten Guardian ohne ausstehende Operation sowie eine abgeschlossene Runtime-Auswahl; ein Zertifikat kann bereits bereit sein, bevor eine Übergabe abgeschlossen ist.

Prüfen und stoppen Sie für ein Owner-Wartungsfenster jeden Anwendungs-Stack mit `stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie anschließend denselben Modus mit dem zugehörigen Prüf-Digest aus. Dadurch bleiben Datenbanken, Caches, weitere Stack-Container, die Eigentümerschaft und die ausgewählten Releases erhalten, während die Anwendungsfortsetzung dauerhaft deaktiviert und Watcher-/Recovery-Starts abgesichert unterbunden (fenced) werden. Bestätigen Sie das Beenden der Prozesse und jede knotenbezogene Quittung, bevor Sie native Owner-Dienste herunterfahren. Ersetzen Sie dies nicht durch einen vollständigen Stack-Stopp, wenn der Plan vorsieht, dass die Infrastruktur verfügbar bleibt. Beibehaltene Container allein beweisen noch keine Anwendungs- oder Datenschema-Recovery-Sicherheit; qualifizieren Sie die exakten Releases und die Domänen-Recovery separat. Nachdem der neue Owner verifiziert wurde, starten Sie die geprüften Releases explizit und überprüfen Sie deren Zustand. Ein Neustart von Backend oder Owner darf den Wartungsstopp nicht stillschweigend rückgängig machen.

Der Owner läuft unter macOS in `dev.omnitron.owner` bzw. unter Linux in `omnitron-owner.service`. Der bestehende Daemon-Dienst führt einen Guardian aus, dem alle Backend-Generationen gehören. Er verwendet dieselben Austausch- und zertifizierten Recovery-Funktionen wie die CLI. CLI-Upgrades und Recovery delegieren über seinen privaten Unix-Socket, sodass ein aus einer Shell gestarteter Nachfolger sich der OS-Überwachung nicht entziehen kann. Die private Steuerungsidentität des ausgewählten Backends bestimmt dessen Instanz-Home vor der Supervisor-Suche; ein benutzerdefinierter öffentlicher Socket wird niemals auf die Standardinstanz der aufrufenden Shell umgeleitet. Die Recovery bezieht die Instanz aus dem validierten Checkpoint oder dem zertifizierten Journal und prüft deren Ausführungsverzeichnis. Ein Guardian lehnt das Upgrade oder die Recovery einer anderen Instanz ab. Kein öffentlicher HTTP-Endpunkt legt diesen Socket frei.

Eine periodische Zustandsprüfung des Guardians stellt keine Operator-Operation dar. Ein einzelner Befehl kann die Zulassung reservieren, während diese schreibgeschützte Prüfung abgeschlossen wird – für höchstens zehn Sekunden. Ein zweiter Befehl, eine aktive Recovery oder ein Shutdown wird abgelehnt. Die Zulassung wiederholt die Isolationsprüfungen vor Arbeitsbeginn. Ein abgelaufener Befehl wird später niemals ausgeführt, und `operationPending` schließt den reservierten Befehl ein. Die Korrektur liegt im Guardian: Der Austausch allein des Backends kann das Zulassungsverhalten eines älteren Guardians nicht aktualisieren.

Bevor das Backend den verwalteten Owner akzeptiert, verifiziert es die nativen launchd-/systemd-Haupt-PIDs, seinen Guardian-Elternprozess sowie unter Linux getrennte Owner-/Backend-cgroups. Konfigurations- oder Umgebungs-Flags allein können keine Isolation herstellen. Dienst-Einstiegspunkte verifizieren ihr fixiertes Artefakt, bevor sie die Runtime importieren. Backend-Kandidaten verbleiben in der Prozessgruppe des Guardians; der Owner und die Anwendungsprozesse verbleiben in ihrem separaten Dienst.

Falls ein Backend abstürzt, stellt der Guardian es ausschließlich aus einem zertifizierten Checkpoint oder einer protokollierten unterbrochenen Aktivierung wieder her. Falls der Guardian abstürzt, startet das OS ihn neu und es gelten dieselben Eigentümerschaftsprüfungen. Recovery-Wiederholungen nutzen ein begrenztes Backoff und bewahren den Grund auf, wenn der Zustand nicht nachgewiesen werden kann. `omnitron service status` liest die Guardian-Diagnose auch dann aus, wenn das Backend nicht verfügbar ist; die privaten Dateien `execution/supervisor.log`, `supervisor-state.json` und `backend-startup.log` liefern die zugrunde liegenden Nachweise. Ein laufendes, nicht verifiziertes Backend wird niemals automatisch dupliziert oder beendet.

Der Owner-Dienst startet nach einem Absturz während desselben Host-Starts absichtlich nicht automatisch neu. Einige klassische Anwendungen verwenden separate Prozessgruppen, sodass ein neuer Owner nicht davon ausgehen kann, dass alle Prozesse seines Vorgängers verschwunden sind. Eine dauerhafte Quittung unterscheidet zwischen sauberem Shutdown, einem neuen Host-Boot und unklarer Eigentümerschaft. Gleichen Sie die verbleibenden Prozesse vor einer Owner-Recovery ab; das Ändern der Quittung allein stellt keinen Abgleich dar. Ein reguläres `omnitron down` stoppt sowohl Dienste als auch Anwendungen, und `omnitron up` startet sie wieder. Reine Backend-Neustarts durch das OS behalten Anwendungen bei, wenn ein zertifizierter Checkpoint vorliegt.

Für den System-Scope führen Sie die Vorbereitung als Nicht-Root-Instanzeigentümer mit `omnitron service install --scope system --prepare` durch und lassen anschließend einen Administrator die geprüften Unit-Dateien unter den gemeldeten Pfaden installieren. System-Units benennen dieses Konto explizit. Bereiten Sie die Anwendungs-Runtime nicht als root vor und kopieren Sie keine Secrets in Environment-Direktiven der Units. Der private Überwachungsdatensatz behält die erforderlichen Runtime-Umgebungswerte bei; Unit-Definitionen enthalten lediglich den Instanzpfad.

### Migration eines bestehenden Linux-Knotens {#migrating-an-existing-linux-node}

Ein gekoppelter Daemon besitzt seine Anwendungsprozesse. Dessen erster Übergang zu unabhängigen Systemdiensten erfordert einen kontrollierten Neustart der Anwendungen. Nachfolgende **Backend**-Austausche behalten den Owner, die Anwendungs-PIDs und die Bindungen der Runtime-Abhängigkeiten bei. Der Austausch des Owners selbst erfordert weiterhin ein Wartungsfenster.

Bereiten Sie eine versiegelte Kopie mithilfe der Node-Programmdatei und der installierten Abhängigkeiten dieses Knotens vor. Validieren Sie vor jedem Stopp dessen Anwendungs-Bootstrap-Reader, Betriebszustand, Berechtigungen privater Sockets, native Supervisor-Identität und gespeicherte Umgebung. Sichern Sie die alte Konfiguration, Unit-Definitionen, Projektregistrierungen und Online-SQLite-Backups; bereiten Sie die neuen Owner-/Backend-Units sowie ein konkretes Rollback-Verfahren parallel zur laufenden Installation vor.

Ein Owner-Austausch erfordert zudem kalte Anwendungs-Recovery-Prüfungen in beiden Richtungen. Führen Sie die reguläre Release-Zulassung gegen die tatsächlichen Projektregistrierungen, Konfigurationseingaben und ausgewählten Archive für den Kandidaten sowie das Rollback aus. Ein beibehaltenes Start-Handle einer laufenden Anwendung beweist nicht, dass ein neuer Owner deren Release nach einer Änderung dieser Eingaben laden kann. Erfolgreiche Backend-Übergabeprüfungen allein qualifizieren diese Recovery nicht. Beheben Sie Deklarationsabweichungen vor dem Wartungsfenster; umgehen Sie während der Recovery niemals die Digest-Verifizierung.

Bootstrap-Kindprozesse und -Pools verwenden das deklarierte `cwd` der Anwendung und greifen andernfalls auf deren Projektverzeichnis zurück. Persistente Dateien gehören dorthin oder in ein explizit konfiguriertes Datenverzeichnis, niemals in die versiegelte Owner-Runtime. Validieren Sie diese Grenze anhand realer Kindprozesse; ein unveränderter Paket-Hash entschuldigt keine unerwarteten Schreibvorgänge in einen installierten Runtime-Verzeichnisbaum.

Behalten Sie das bestehende Instanzkonto, das Home-Verzeichnis und die Bindungen der Anwendungsabhängigkeiten bei. Die Umstellung einer root-eigenen Bestandsinstallation auf ein anderes Konto ist eine separate Migration: Sie kann Anwendungsdateien, Zugangsdaten und den Containerzugriff beeinträchtigen. Der automatische Ablauf `service install --prepare` erfordert für neue Systeminstallationen weiterhin ein Nicht-Root-Konto. Eine vom Administrator geprüfte Migration einer bestehenden root-eigenen Instanz muss diese Identität und die privaten Steuerungspfade explizit beibehalten; sie autorisiert keinen zweiten Daemon und keine gemeinsam genutzten Sockets.

Deaktivieren Sie während des genehmigten Wartungsfensters das File-Watching, stoppen Sie die Anwendungen geordnet, überprüfen Sie, ob deren Prozesse beendet wurden, und legen Sie anschließend den alten Daemon still. Aktivieren Sie die residente Ausführung, wählen Sie die versiegelte Runtime aus und installieren Sie die beiden unabhängig überwachten Dienste. Starten Sie den Owner vor dem Backend. Bestätigen Sie den ursprünglichen Anwendungsbestand, den Betriebszustand, das bereite Recovery-Zertifikat, getrennte native cgroups und eine zuverlässige Log-Auslieferung, bevor Sie zum nächsten Knoten übergehen.

Planen Sie Prozessstart und Domänenbereitschaft getrennt. Ein Stream-Prozessor kann bereits online sein, während er ein vollständiges Beobachtungsfenster rekonstruiert; eine gesunde Verbindung oder eine laufende PID ist kein Beleg dafür, dass seine Ausgaben nutzbar sind. Legen Sie das Akzeptanzbudget anhand der realen Datenanforderungen, der Startlatenz und der Abtastkadenz des Workloads fest. Beispielsweise kann ein fünfminütiges Eingabefenster an der Fenstergrenze eine weitere volle Minute benötigen. Ein pauschales vierminütiges Health-Timeout würde ein unnötiges Rollback erzwingen und eine zweite Lücke in dieser Eingabe verursachen.

Protokollieren Sie die letzte ausstehende Prüfung, deren Grund und die verstrichene Wartezeit. Eine spätere erfolgreiche Verbindung ersetzt einen früheren Socket-Fehler in der Diagnose; melden Sie diesen veralteten Fehler nicht mehr, wenn eigentlich der Domänenzustand der Blocker ist. Bewahren Sie das ursprüngliche Zustandsergebnis auf und halten Sie abhängige Ausgaben zurück, bis es bestanden ist. Fingieren Sie niemals Vollständigkeit, spielen Sie keine verpasste Prognose erneut ein und starten Sie keinen gesunden Collector wiederholt neu, um eine Datenfenster-Warnung zu beseitigen. Nehmen Sie dieselben Bereitschaftsanforderungen in die Rollback-Verifizierung auf. Wenn die Runtime-Wiederherstellung erfolgreich war, die Datenbereitschaft jedoch noch aussteht, melden Sie diese Zustände getrennt und verifizieren Sie die Recovery, bevor Sie das Wartungsprotokoll schließen.

Ein Rollback stellt Dienst-Eigentümerschaft, Konfiguration und die beibehaltene Runtime wieder her. Es muss zuvor nachweisen, dass der neue Owner und seine Anwendungsprozesse gestoppt wurden. Behalten Sie neu geschriebene Logs, Replikationsbestätigungen und Anwendungsdaten bei: Spielen Sie keinen SQLite-Snapshot aus der Zeit vor dem Übergang darüber ein. Bewahren Sie die Runtime- und Ausführungsjournale des fehlgeschlagenen Übergangs für die Diagnose auf.

Ein Remote-Anwendungs-Deployment erkennt ein stabilisiertes, versiegeltes verwaltetes Backend anhand seiner ausgewählten Runtime, des nativen Guardian-Elternprozesses und getrennter Owner-/Backend-cgroups. Eine veraltete Auswahl oder ein nicht passender Prozess wird abgelehnt. Der gekoppelte `fleet upgrade`-Workflow lehnt einen unabhängig überwachten Knoten ab, bevor irgendeine Anwendung gestoppt oder neu gebunden wird. Verwenden Sie `fleet rollout` für registrierte entfernte verwaltete Backends und `backend upgrade <sealed-runtime>/packages/0/dist` für den lokalen Supervisor. Behalten Sie Framework-Bundles bei, die noch von Anwendungen referenziert werden.

## Checksum-Metadaten für bestehende Migrationen {#checksum-metadata-on-existing-migrations}

Das Hinzufügen einer deklarierten Prüfsumme zu einer bestehenden prozeduralen Migration ändert deren Schema-Operation nicht. Die gemeinsame Kompatibilitätsprüfung, die bei der Cold Selection und beim Backend-Austausch verwendet wird, lässt diese Änderung nur zu, wenn alle Migrationsdateien und -ordner unverändert sind und die ausführbare Syntax der Registry nach dem Entfernen dieser literalen Checksum-Eigenschaften identisch ist. Namen, Reihenfolge, importierte `up`/`down`-Bindings und SQL-Migrationsreferenzen müssen unverändert bleiben. Dynamische Einträge, geänderte Rümpfe, Hooks, zusätzliche Anweisungen und das Ersetzen einer bereits deklarierten Prüfsumme werden abgelehnt. Die Inspektion parst die Registries, ohne sie zu importieren oder Migrationscode auszuführen.

Ein älterer Guardian vergleicht weiterhin die vollständige Registry Byte für Byte. Die Kandidaten-CLI erläutert diese Einschränkung, bevor ein Drain durchgeführt wird. Nutzen Sie den [bestehenden Guardian-Übergang](#updating-the-guardian), um einen Guardian mit `migrationChecksumMetadata: 1` zu installieren, wobei das ausgewählte Backend, der Execution Owner und die Anwendungsprozesse erhalten bleiben. Wiederholen Sie anschließend `backend upgrade --check` und den geprüften Backend-Übergang. Dies erfordert keinen Austausch des Owners; andere Änderungen an den Owner-Fähigkeiten bleiben ein separater Wartungsvorgang.

Durch diese Kompatibilitätsprüfung werden keine Zeilen der Migrationshistorie umgeschrieben oder übernommen. Historische `null`-Prüfsummen bleiben unbekannt, einschließlich ihrer ursprünglichen Ausführungszeiten. Ein Rollback auf eine ältere Registry kann Checksum-Deklarationen entfernen, entfernt jedoch niemals aufgezeichnete Prüfsummen aus der Datenbank. Diese ältere Runtime ist möglicherweise nicht in der Lage, diese Deklarationen zu verifizieren; sie darf nicht als neuer Integritätsnachweis gemeldet werden. Geändertes SQL oder Schema erfordert weiterhin den separaten Schema-Plan weiter unten.

## Kompatible Schema-Erweiterung {#compatible-schema-expansion}

Schema-Änderungen und Backend-Austausch sind getrennte Vorgänge. `omnitron backend schema prepare` liest die Datenbank des laufenden Masters und speichert einen privaten Plan; `omnitron backend schema apply` wendet diesen Plan unter demselben Kysera-Advisory-Lock wie normale Omnitron-Migrationen an oder setzt ihn fort.

Falls der aktive Launcher älter ist als diese Befehle, rufen Sie den verifizierten Kandidaten direkt auf: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Die Installation eines Artefakts allein wählt es nicht aus und aktualisiert nicht den laufenden Launcher. Nach erfolgreicher Backend-Aktivierung verwendet der stabile Launcher das ausgewählte Release.

Aktivieren Sie vor der Vorbereitung eine Kompatibilitätsbrücke, die das Schema-Erweiterungsprotokoll 1 unterstützt und dabei die bestehende Migrations-Registry beibehält. Aktualisieren Sie bei unabhängigen Diensten den Guardian auf ein Release, das Schema-Pläne versteht. Beide Schritte erhalten den Execution Owner und die Anwendungsprozesse. Ein Legacy-Backend ohne das Kompatibilitätsprotokoll wird abgelehnt.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Die Vorbereitung installiert den versiegelten Kandidaten, ohne ihn als Backend auszuwählen oder auszuführen. Ab Omnitron 0.4.13 verwendet sie dieselbe frische Ownership-Prüfung wie der Backend-Handoff: Ein bekanntes, lokal im Besitz befindliches Backup darf fortgesetzt werden, während die Datenbank inspiziert wird. Diese Prüfung bricht weder das Backup ab noch zertifiziert sie die Wiederherstellung. Das Anwenden des Schemas erfordert weiterhin ein aktuelles Idle-Recovery-Zertifikat; durch die Vorbereitung allein wird kein DDL autorisiert. Der Plan identifiziert beide vollständigen Runtime-Hashes, die Instanz, die tatsächliche PostgreSQL-Datenbank- und Schema-Identität, unveränderte Migrationsrümpfe, die geordnete Registry, exakte neue Prüfsummen, die aktuelle Historie und den beibehaltenen Owner. Er enthält kein Datenbankpasswort. Nur Migrationen, die in der geprüften Policy des Kandidaten explizit als abwärtskompatible Erweiterungen deklariert sind, qualifizieren sich. Ein neuer Dateiname allein reicht nicht aus. Die veröffentlichte Policy für 0.4.13 deckt Replication-Receipt-Ergebnisse, Metrik-Historie, Cluster-Leases und nullable Pipeline-Admission-Datensätze ab. Jeder Kandidat deklariert seine unterstützten Erweiterungen in `schema-expansion-policy.ts`. Ein Runtime-Rollback behält additive Spalten und deren Daten bei. Es darf keine destruktive Down-Migration ausführen, um geprüfte Anfragen oder die Recovery-Historie zu löschen. Qualifizieren Sie die beibehaltene Rollback-Runtime gegen das erweiterte Schema und dessen öffentliche DTO-Projektion.

Die Anwendung (`apply`) verifiziert die Live-Instanz und die Auswahl erneut. Sie veröffentlicht den exakten Kompatibilitätsbeleg dauerhaft **vor** der Ausführung von DDL und prüft dann die Historie erneut über Kyseras gesperrte Verbindung. Die Erfassung von Datenbank-Locks ist auf fünf Sekunden pro Lock und einzelne Anweisungen auf sechzig Sekunden begrenzt; eine blockierte Datenbank erzeugt einen Fehler und keine unbegrenzte Wartezeit für das Schema. Eine Unterbrechung des Koordinators kann einen genehmigten Plan hinterlassen: Führen Sie denselben `apply`-Befehl erneut aus. Bereits committete Ergänzungen werden anhand ihrer aufgezeichneten Prüfsummen erkannt und nicht erneut ausgeführt. Unzusammenhängende Änderungen an der Historie, Drift, fehlende Definitionen oder eine andere Datenbank stoppen den Vorgang.

Das Daemon-Journal speichert nun neue Inhaltsprüfsummen über Kyseras nullable Checksum-Spalte. Bestehende Namen, Zeitstempel und unbekannte Legacy-Prüfsummen bleiben unverändert; dies beglaubigt alten Quellcode nicht rückwirkend. Eine schreibgeschützte Inspektion legt die Spalte niemals an. Während des Migrations-Setups fügt Kysera sie hinzu, während der bestehende Lock gehalten wird. Das bereitgestellte Journal und die Lock-Identität bleiben erhalten.

Eine Kompatibilitäts-Runtime akzeptiert zukünftige Migrationshistorie nur dann, wenn ein privater Beleg zu ihrem eigenen unveränderlichen Artefakt, den ursprünglichen Migrationsrümpfen, der Datenbankidentität und jeder beobachteten zukünftigen Prüfsumme passt. Dies unterstützt auch einen Kaltneustart, nachdem eine Migration committet wurde, der Koordinator jedoch abstürzt, bevor der Plan als abgeschlossen markiert wird. Unbekannte zukünftige Zeilen oder solche ohne Prüfsumme werden abgelehnt. Eine Kompatibilitäts-Runtime kann keine Migrationen zurückrollen, die sie nicht besitzt.

In Builds, die `d52ccdde` enthalten, fügt der Alert **Linux storage degraded** die PostgreSQL-Migration `018_host_storage_alert` auf dem Master und die Migration `002_host_storage_alert` auf SQLite-Nodes hinzu. Führen Sie vor der Erweiterung ein kompatibles Backend aus, das lokal erzeugte Alerts von Ereignissen unterscheiden kann, die von einem authentifizierten Node empfangen wurden. Omnitron verifiziert den beibehaltenen Writer und den exakten Migrationsrumpf. Ein früheres Ereignis, dessen Herkunft nicht festgestellt werden kann, bleibt als nicht verifiziert in der Historie. Der Master bindet das neue Schema in seinem lokalen Beleg an beide versiegelten Runtimes. Ein SQLite-Node wendet seine Migration beim Start an und kann mit intakter lokaler Historie zu diesem kompatiblen Backend zurückkehren.
[Host-Storage-Diagnose](./diagnostics.md#host-storage-health)

Um zur beibehaltenen Brücke zurückzukehren, verwenden Sie `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Das Schema bleibt erweitert. Sowohl Upgrade als auch Rollback revalidieren den angewendeten Plan und die Datenbank; `--schema-plan` ist keine allgemeine Kompatibilitäts-Außerkraftsetzung. Bewahren Sie Plan, Beleg, Belegindex und beide versiegelten Releases auf, solange ein Rollback erforderlich bleibt.

Ab Omnitron 0.4.13 kann eine gestoppte verwaltete Instanz eine installierte Runtime anhand derselben angewendeten Nachweise auswählen:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Die Datenbank wird über die private verwaltete Umgebung inspiziert. Das ursprüngliche Rollback-Binary bleibt angepinnt; ein korrigierter Kandidat muss den vollständigen Master- und Node-Migrationsbaum des Ziels beibehalten. Veröffentlichte Genehmigung, Datenbankidentität, Registry-Reihenfolge, Prüfsummen und Historie werden erneut validiert. Die Inspektion verwendet schreibgeschützte PostgreSQL-Sitzungen. Es ist weder DDL noch eine neue Genehmigung impliziert. Die normale Anforderung eines gestoppten Dienstes sowie die Infrastrukturprüfung gelten weiterhin. Andere persistierte Formate, wie etwa ein geprüftes unbekanntes Backup, können unabhängig davon ein älteres Backend verbieten, selbst wenn dessen SQL-Schema kompatibel ist.

Nach einem Rollback auf Anwendungsebene kann das additive Schema bereits committet sein. Bereiten Sie für einen korrigierten Kandidaten mit **identischen Migrationsdefinitionen** ein neues Binding aus dem beibehaltenen, angewendeten Plan vor:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Die Vorbereitung verifiziert die ursprünglichen versiegelten Runtimes, die Datenbankidentität, die Registry-Reihenfolge, die Migrationsrümpfe, die Prüfsummen und die vollständige Ausführungshistorie. Sie behält die ursprüngliche Baseline bei; unbekannte Legacy-Prüfsummen bleiben unbekannt. Das Anwenden des neuen Bindings übernimmt denselben Migrations-Lock und führt kein DDL aus, wenn die geprüfte Erweiterung bereits abgeschlossen ist. Ein unvollendeter Plan muss zuerst fortgesetzt werden; eine neue Migration, eine geänderte Historie oder eine fremde Rollback-Runtime werden abgelehnt. Der ursprüngliche Plan und der Beleg bleiben für Audit und Rollback verfügbar.

Dieser Workflow deckt derzeit Master-PostgreSQL-Erweiterungen ab. Lokale Node-SQLite-Übergänge, destruktive Schema-Änderungen, Reihenfolgeänderungen und Bearbeitungen bereitgestellter Migrationsrümpfe erfordern ein separates Rollout. Kein öffentlicher Console-Endpunkt kann Schema-Pläne oder lokale Artefakte ausführen.

## Aktualisierung des Guardians {#updating-the-guardian}

`omnitron backend guardian` verwaltet den Guardian unabhängig von der Backend-Auswahl und dem Execution Owner. Für unterstützte Benutzerdienste und qualifizierte Linux-Systemdienste im Besitz von `root` speichert `omnitron backend guardian prepare` einen Plan und `omnitron backend guardian apply` wendet ihn an oder setzt ihn fort:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Übergeben Sie das versiegelte Runtime-Stammverzeichnis an `guardian prepare`, nicht dessen Unterverzeichnis `packages/0/dist`. Dieses kompilierte Verzeichnis ist die Eingabe für `backend upgrade`; der Guardian-Installer löst seine eigenen Dateien aus dem Runtime-Manifest auf. Ein geprüfter Rollback verwendet das jeweils aufgezeichnete Artefakt jeder Rolle, wenn sich diese Releases unterscheiden.

Verwenden Sie eine Management-Runtime, die `--check` bereitstellt. Sie liest den vorbereiteten Plan und prüft erneut das ausgewählte Backend, den Owner, das Inventar, ausstehende Operationen, die native Unit sowie die Linux-Stoppgrenze, ohne den Übergang zu starten. Prüfen Sie vor der Freigabe `phase: prepared` und `checked: true`. Ein abgeschlossener Plan liefert seine frühere Quittung mit `checked: false` zurück, was keine erneute Bereitschaftsprüfung darstellt. `apply` führt die Prüfungen unter dem Installations-Lease erneut durch.

Wenden Sie denselben Plan nach Prüfung der aktuellen Nachweise separat an.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Wenn der installierte Launcher älter ist als diese Befehle, rufen Sie die ausführbare `node`-Datei des Kandidaten und `packages/0/dist/cli/omnitron.js` direkt auf. Die Vorbereitung verifiziert und installiert die versiegelte Management-Runtime, zeichnet die geladene Unit-Datei sowie die aktuellen Owner- und Anwendungsidentitäten auf und speichert einen privaten Plan. Dienste werden dabei nicht gestoppt. Der Datensatz enthält die ursprüngliche Supervision-Konfiguration und Unit für die Wiederherstellung; veröffentlichen Sie deren Inhalt nicht.

Das bedienende Backend stellt seinen öffentlichen Socket-Pfad über seinen authentifizierten privaten Control-Service bereit. Das Lesen dieser Konfiguration erfordert kein Wiederherstellungszertifikat. Mit `backupHandoffProtocol: 1` zeichnet der Plan außerdem exakt die lokal gehaltenen Backup-Versuche auf, die der Übergang abbrechen darf. Vorbereitung und `--check` inspizieren diese Operationen lediglich. Wiederherstellungen, unbekannte Ergebnisse sowie Operationen ohne bestätigte lokale Eigentümerschaft bleiben Blocker.

`apply` übergibt die geprüften Referenzen an das reguläre Backend-Handoff. Vor der Vorbereitung und erneut gegen den eingefrorenen Checkpoint vor der Stilllegung des alten Guardians validiert der Übergang das ausgewählte Backend-Artefakt und den Übernahmevertrag erneut. Ein bereits abgeschlossener Versuch wird ohne erneute Ausführung beobachtet; ein neuer oder geänderter aktiver Versuch erfordert einen neuen Plan. Nach dem Drain der genehmigten Backups bezieht das Backend seinen strikten Checkpoint und zeichnet eine Aktivierungsabsicht auf. Erst dann stoppt Omnitron den nativen OS-Job des Guardians, ersetzt dessen Unit und private Konfiguration und startet den neuen Guardian. Das bestehende Backend-Release wird mit einer neuen Controller-Epoche wiederhergestellt. Die Owner- und Anwendungsprozesse verbleiben in ihrem separaten Job. CLI- und Console-Anfragen pausieren, während die Backend-Steuerung wiederhergestellt wird.

Geht die Antwort der Vorbereitung verloren, verbleibt der Plan im Zustand `preparing` mit einem persistierten SHA-256-`prepareBinding`, das Plan-ID, Runtime-Hash, PID, Auswahlrevision, Controller-Grant und Konfigurations-Digests festbindet (wird bei Abbruch gelöscht). Die Fortsetzung desselben Plans muss dessen ursprüngliches Controller-Ticket und ein übereinstimmendes Binding vorfinden; eine unbestätigte Vorbereitung wird niemals wiederholt und ein Erfolg wird niemals aus einer fehlenden Antwort abgeleitet.

Ein Pool kann einen Worker recyceln, während ein Plan auf Prüfung wartet. Wenn die schreibgeschützte Prüfung ein geändertes Inventar vor der Stilllegung ablehnt, erstellen Sie einen neuen Plan und prüfen Sie dessen neue PID- und Inventarnachweise. Bewahren Sie die alte Quittung auf. Eine Änderung nach Beginn des Übergangs erfordert eine Inspektion der ursprünglichen Phase und des Checkpoints.

Der Plan ist fortsetzbar: Führen Sie nach einer Unterbrechung des Koordinators denselben `apply`-Befehl aus. Er lehnt geänderte Units, einen anderen Owner, ein geändertes Anwendungsinventar oder eine widersprüchliche Aktivierung ab. Ein abgeschlossener Plan gibt seine ursprüngliche Quittung zurück, ohne einen weiteren Prozess zu starten; verwenden Sie `omnitron backend status` für den aktuellen Zustand. Um zu einem früheren Guardian zurückzukehren, bereiten Sie einen neuen Plan für dessen aufbewahrte versiegelte Runtime vor. Es wird keine Datenbankmigration durchgeführt, und Kompatibilitätsprüfungen für Backend-Kandidaten bleiben aktiv.

Der Guardian-Austausch unterstützt Benutzerdienste unter launchd/systemd sowie Linux-Systemdienste im Besitz von `root` mit einer geladenen, unabhängig stoppbaren Unit. Im Systembereich prüft die Vorbereitung die installierte Unit, deren ausführbare Datei, die Stopp-Propagierung, Hooks und Drop-ins. `apply` prüft diese Eigenschaften erneut und bewahrt Konto, Umgebung und Arbeitsverzeichnis der Unit. Erstellen und prüfen Sie einen separaten Guardian-Plan für Installationen, die vor dem abgesicherten Fleet-Handoff eingerichtet wurden. Die Aktualisierung der Runtime des Execution Owners erfordert weiterhin ein Anwendungs-Wartungsfenster.

Unter Linux darf die vollständige Guardian-cgroup ausschließlich den aufgezeichneten Guardian und das Backend enthalten, ohne belegte Untergruppen. Eine Ablehnung meldet die relative Gruppe sowie erwartete/beobachtete PIDs getrennt von einem eingefrorenen oder mehrdeutigen Gruppenzustand. Eine Zustandsprüfung kann kurzzeitig einen weiteren Prozess in der Root-Gruppe starten. Während der Vorbereitung und bei der Post-Drain-Stoppgrenzenprüfung in `applySupervisorTransition` kann Omnitron bis zu 1,5 Sekunden zwischen vollständigen Inspektionen warten, wenn beide ursprünglichen Prozesse vorhanden sind (`observeServiceFence` mit einem `revalidate`-Callback). Dabei werden dieselben Prozesslebensdauern verifiziert und nach Beendigung des transienten Kindprozesses sowie vor dem Stoppen der Guardian-Unit Owner-Inventar, Boot-Datensatz, Übergangsplan, Auswahl und Aktivierung erneut validiert (ohne Vorbereitung, Aktivierung oder Stilllegung jemals zu wiederholen). Besteht die Ablehnung weiterhin, untersuchen Sie die gemeldeten PIDs. Ein fehlender Prozess, eine belegte Untergruppe oder ein mehrdeutiger Gruppenzustand lässt die Inspektion fehlschlagen. Prüfung und Anwendung kontrollieren den aktuellen Bereich unverzüglich, einschließlich der Prüfung vor dem Stoppen der Unit.

Der Kernel definiert `cgroup.procs` als ungeordnete Prozessmenge und kann eine PID während eines Lesevorgangs wiederholt ausgeben. Der Reader normalisiert die Reihenfolge und wiederholte Einträge, behält jedoch die strikte Ablehnung zusätzlicher oder fehlender Prozesse bei. Prozesslebensdauern, ausführbare Identitäten und cgroup-Zugehörigkeit werden unabhängig zweimal geprüft; die Normalisierung setzt diese Prüfungen nicht außer Kraft. Siehe die [Linux-cgroup-v2-Schnittstelle](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Der Wiederherstellungs-Checkpoint-Monitor wiederholt einen ausgelasteten Snapshot einmalig nach 250 ms. Dies vermeidet das wiederholte Abtasten eines kurzen Metrik-Drains in derselben Phase einer gemeinsamen Fünf-Sekunden-Periode. Ein ausgelasteter Owner wird niemals zertifiziert: Controller-Generation, laufende Operationen und Eigentumsrevision müssen weiterhin übereinstimmen. Ein dauerhaft ausgelasteter Zustand verbleibt im Status `pending`, und das Stoppen des Monitors bricht die geplante Wiederholung ab.

## Grenzen für das Herunterfahren des Owners {#owner-shutdown-boundaries}

Eine Aktualisierung des Owners ist ein vom Backend-Handoff getrennter Wartungsvorgang. Leiten Sie Anwendungen über den privaten Owner-Control-Service aus, verifizieren Sie, dass deren PIDs beendet wurden, fordern Sie ein geordnetes Herunterfahren des Owners an und warten Sie auf dessen dauerhafte saubere Quittung, bevor Sie den nativen Dienst entladen oder ersetzen. Eine Zeitüberschreitung stellt einen fehlgeschlagenen Übergang dar; starten Sie keinen zweiten Owner und fahren Sie nicht mit dem nächsten Host fort.

Neue systemd-Owner-Units verwenden `SendSIGKILL=no` unter Beibehaltung ihrer cgroup und `Restart=no`. Ein Stopp-Timeout belässt ungelöste Prozesse für eine explizite Wiederherstellung; es berechtigt nicht zu einem erzwungenen Kill. Bestehende installierte Units behalten ihre alten Einstellungen bis zu einer geprüften Unit-Aktualisierung. launchd behält sein endliches OS-Timeout bei: Schließen Sie das private geordnete Herunterfahren ab, bevor Sie dessen Job entladen, anstatt ein unendliches System-Shutdown-Timeout festzulegen.

Der Owner protokolliert die Phasen des Herunterfahrens (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Fehler beim Stoppen von Anwendungen überspringen nicht den abschließenden Beendigungsversuch des Prozessmanagers. Jeder fehlgeschlagene Anwendungsstopp, Manager-Drain, jede fehlgeschlagene Beendigung oder Persistierungsstufe verhindert eine saubere Quittung; wiederholte Shutdown-Aufrufe behalten dieses fehlgeschlagene Ergebnis bei. Native PID-Lebensdauern und leere Prozessgruppen müssen dennoch unabhängig verifiziert werden. Das öffentliche `stopAll` der Anwendung belässt den Manager betriebsbereit; nur der Owner/Lifecycle führt sein endgültiges Herunterfahren durch. Bewahren Sie eine unsaubere Quittung und das native Journal auf. Die Wiederherstellung erfordert Nachweise über die aufgezeichnete Owner-Lebensdauer, das gestoppte Anwendungsinventar und leere OS-Prozessgruppen; das bloße Ändern einer Quittung ist niemals ein Nachweis. Bewahren Sie diese Nachweise und die ursprüngliche Quittung auf, wenn Sie eine explizite Abstimmung aufzeichnen.

Die explizite Absturz-Abstimmung unterstützt launchd unter macOS sowie systemd-Systemdienste unter Linux. Die CLI versiegelt die native Beobachtung vor einem separat genehmigten Drain und verifiziert sie vor der Ausstellung einer einmaligen Bestätigung erneut. Die Vorbereitung erfordert den Nachweis, dass alle aufgezeichneten früheren Owner-Identitäten beendet sind und kein aktiver Owner-Socket mehr existiert. Ein weiterlaufendes Backend/ein Guardian und dessen Socket verbleiben im versiegelten Inventar; sie verhindern nicht die Vorbereitung eines prüfbaren Plans. Sie müssen zusammen mit allen aufgezeichneten Anwendungsprozessen und Sockets vor der Bestätigung gestoppt werden. Die Vorbereitung autorisiert niemals einen Drain und startet keinen neuen Owner. Der Ersatz-Owner prüft dieselben Nachweise unter einem Kernel-Lock mit vererbtem Deskriptor (`lockf` unter macOS, `flock` unter Linux). Nach Beendigung des Hilfsprozesses bleibt der Lock durch Node gehalten; ein Prozessabbruch gibt ihn frei, ohne dass veraltete Lock-Dateien gelöscht werden müssen. Die ursprüngliche unsaubere Quittung bleibt erhalten, und ein dauerhafter Verbrauchsdatensatz verhindert eine Wiederholung bei unterbrochener Veröffentlichung der Bestätigung.

macOS-Nachweise binden die launchd-Domäne und Boot-Session-UUID, PID-Startidentitäten, beobachtete Nachkommen, verbliebene Prozessgruppen sowie Unix-Sockets im Ausführungsverzeichnis. Dies schließt Nicht-Node-Worker ein. Die Host- und Prozesslebensdauer-Fences teilen die stabile `kern.bootsessionuuid`; ein sich ändernder veralteter `kern.boottime`-Text ist niemals ein Nachweis für einen Neustart. Eine unsaubere Legacy-Quittung wird bewahrt und kann nur durch explizite versiegelte Abstimmung an die aktuelle UUID gebunden werden. Saubere Legacy-Shutdown-Quittungen bleiben für den regulären Start gültig; die Protokollzusammenführung behält unvergleichbare aktive Legacy-Schreiber bei. Prozessstarts werden in UTC über einen gemeinsamen Identitätsvertrag für Protokollwiederherstellung, native Owner-Nachweise und Rollout-Koordination erfasst. Eine veraltete Ortszeit-Identität bleibt mehrdeutig, solange ihre PID lebt; eine Änderung der Zeitzone des Beobachters kann weder den Prozesstod beweisen noch einen Update-Fence aufheben. Neue macOS-Wiederherstellungspläne verwenden Protokoll 2, sodass ältere Wiederherstellungswerkzeuge sie ablehnen, anstatt die UTC-Identität fehlzuinterpretieren. Verwenden Sie für einen solchen Plan das aktuelle Wiederherstellungswerkzeug und den aktuellen Owner; ein Legacy-Owner erfordert ein separat geprüftes kompatibles Wiederherstellungsverfahren. Rollout-Journale behalten neben der kanonischen Lebensdauer ein leeres Legacy-Startfeld (`null`), sodass ältere Backends bei einem Rollback konservativ einen aktiven Schreiber beibehalten. Anders als Linux-cgroups können Prozessgruppen keinen nicht aufgezeichneten Prozess aufdecken, der sich vor der Beobachtung abgekoppelt und neu zugeordnet (reparented) hat. Stellen Sie die vollständige aufgezeichnete Kohorte bereit und prüfen Sie den Drain unabhängig; unvollständige native Beobachtungen verweigern die Wiederherstellung. Die Wiederherstellung sendet niemals Signale an Prozesse und übernimmt deren Handles nicht. Siehe das [CLI-Wiederherstellungsverfahren](./cli.md#recover-after-an-execution-owner-crash).

## Änderung der Protokollweiterleitung des Owners {#changing-owner-log-routing}

Eine von aktuellem Omnitron erzeugte launchd-Unit bewahrt strukturiertes stdout zusammen mit stderr auf; systemd verwendet das native Journal. Siehe [Owner- und Supervisor-Journale](./observability.md#owner-and-supervisor-journals) für Pfade und Aufbewahrungsgrenzen. Zuvor erzeugte launchd-Units können noch `StandardOutPath=/dev/null` enthalten.

Behalten Sie bei einer reinen Protokollierungskorrektur exakt dieselbe Owner-Runtime, ausführbare Node-Datei, Argumente, Umgebung und Neustartrichtlinie bei. Sichern Sie die installierte Unit und ändern Sie ausschließlich deren stdout-Ziel. Bereiten Sie den Rollback vor, bevor Sie den Job entladen: Das bloße Ändern einer plist-Datei auf dem Datenträger repariert das stdout des laufenden Owners nicht. Stoppen Sie Backend und Owner geordnet, verifizieren Sie die saubere Shutdown-Quittung des Owners, laden Sie den korrigierten Job neu und stellen Sie anschließend das Backend sowie das exakte Anwendungsinventar wieder her. Bestätigen Sie, dass neue JSON-Datensätze und stderr das Ziel erreichen. Schlägt der Start oder der Anwendungszustand fehl, stoppen Sie die Kandidaten-Jobs geordnet und laden Sie die gespeicherte Unit mit derselben fixierten Runtime neu. Bewahren Sie Datenbanken und Experimentdaten auf; stellen Sie keinen veralteten Datenbank-Snapshot über neue Schreibvorgänge hinweg wieder her. Ein unsicheres Herunterfahren des Owners erfordert eine Abstimmung, keinen automatischen zweiten Owner.

## Langlebige RPC-Clients {#long-lived-rpc-clients}

Das Backend stellt nach einem unterbrochenen privaten Socket ebenfalls die Verbindung zum residenten Execution-Owner wieder her. Jede Verbindung prüft erneut die Eigentümerschaft und die Berechtigungen des Sockets und verifiziert anschließend die Owner-Identität, bevor sie beibehaltene Event-Cursor, Bestätigungen oder Mutationen sendet. Ein anderer Owner wird niemals automatisch übernommen. Das Observation-Polling verwendet einen eigenen Transport mit einer Anfragefrist von vier Sekunden; eine langsame Monitoring-Anfrage kann weder verwaiste Polls ansammeln noch eine lang laufende Anwendungsoperation unterbrechen. Ein Bestätigungsfehler löst eine von einem Beobachtungsfehler getrennte Diagnosemeldung aus. Beide werden aufgelöst, sobald die jeweilige Operation erfolgreich war.

Gleichzeitige Beobachtungsanfragen teilen sich dieselbe ausstehende Operation. Die Aktivierung von Replay wartet auf diese Operation einschließlich Persistierung und Bestätigung, anstatt vorzeitig zurückzukehren, nur weil bereits ein periodischer Poll läuft. Ein fehlgeschlagener Schreibvorgang oder eine fehlgeschlagene Bestätigung hinterlässt weiterhin Einträge im Owner-Journal und löst die Zustellungsdiagnose aus; der Abschluss einer Beobachtung allein ist kein Beweis für eine dauerhafte Zustellung.

Die von `createDaemonClient()` zurückgegebenen Clients sowie der Fleet-TCP-Client stellen nach einer Trennung des Backends beim nächsten Aufruf automatisch die Verbindung wieder her. Mit `client.service(name)` abgerufene Service-Handles bleiben nutzbar: Jeder Aufruf löst den Service über die aktuelle Verbindung auf. Netron bleibt weiterhin für Discovery, Serialisierung, Remote-Properties und Stream-Transport zuständig.

Wiederholte oder gleichzeitige `Netron.connect(address)`-Aufrufe teilen sich einen persistenten Peer auf dieser Instanz. Eine explizite Ersetzung bricht eine veraltete geplante Wiederverbindung ab. Getrennte Principals oder unabhängig verwaltete Verbindungen erfordern separate Netron-Instanzen mit eindeutigen IDs.

Handshakes für den binären Transport haben eine begrenzte Lebensdauer. Ein Disconnect weist eine unvollständige Verbindung sofort zurück; das Stoppen von Netron bricht ausstehende Handshakes und Wiederverbindungs-Timer ab. Ein verspätetes Trennen einer vorherigen Verbindung kann keinen Ersatz-Peer mit derselben Identität entfernen.

Ein Aufruf, der zum Zeitpunkt des Verbindungsabbruchs bereits gesendet wurde, wird sofort mit `TransportLostError` einschließlich seiner `pendingPacketId` zurückgewiesen. Dies ist ein unbekanntes Ergebnis und kein Anfrage-Timeout. **Er wird niemals automatisch erneut ausgeführt:** Eine fehlende Antwort beweist nicht, dass eine Mutation nicht festgeschrieben wurde. Prüfen Sie die Operations-ID oder den aktuellen Zustand, bevor Sie entscheiden, ob Sie erneut senden. Live-Streams und Referenzen, die der alten Verbindung gehörten, müssen von ihrem Consumer neu geöffnet werden.

Während einer geordneten Übergabe erhalten neue Anfragen und Tasks eine explizite `SHUTTING_DOWN`-Zurückweisung, während bereits angenommene Arbeit abgearbeitet wird. Eine erzwungene Trennung kann dennoch dazu führen, dass eine Antwort nicht mehr verfügbar ist. Die Zustellung persistierter Logs und Metriken ist ein separates Protokoll: Journale/Outboxes behalten die ursprünglichen IDs bei, bis ein Datenbank-Commit bestätigt ist, sodass verlorene Bestätigungen sicher erneut abgespielt werden können. Siehe [Erfassung, Persistenz und Replay](./observability.md#capture-persistence-and-replay). Allgemeine RPC-Aufrufe, Live-Streams und beliebige Event-Handler erhalten durch eine Transport-Wiederverbindung keine dauerhafte Zustellung.

Aktualisieren Sie langlebige Consumer auf diesen Client, bevor Sie sich auf den Backend-Austausch verlassen. Ein Update des Backends kann keinen Client-Code ersetzen, der bereits in einem anderen Prozess geladen ist; ältere Consumer, die einen rohen Service-Proxy beibehalten, benötigen einen separaten, kontrollierten Neustart mit der aktualisierten Abhängigkeit. Pinnen Sie diese Abhängigkeit unabhängig vom Backend, insbesondere bei Anwendungen mit registrierten Runtime-Integritätsprüfungen.

## Kurzlebige Socket-Probes {#short-lived-socket-probes}

Titan PM prüft alte Unix-Socket-Dateien, bevor eine Entfernung in Betracht gezogen wird. Eine aktive Verbindung bleibt bis zum ersten Server-Greeting, EOF oder einer begrenzten Frist von 250 ms geöffnet; nur ein explizites `ECONNREFUSED` auf einem alten, nicht zugewiesenen Pfad erlaubt das Entfernen. Dadurch wird vermieden, dass die Verbindung unmittelbar geschlossen wird, bevor eine beibehaltene Anwendung während des Backend-Starts ihr Greeting sendet.

Netron bricht außerdem ein noch nicht gesendetes Greeting ab, wenn die Verbindung geschlossen wird, und beobachtet das Schreibergebnis. Ein erwartetes Schließen vor dem Handshake ist ein Debug-Ereignis; ein Schreibfehler auf einer offenen Verbindung ist ein Fehler mit `connectionId`, Transport und `phase: handshake`. Unterdrücken Sie nicht sämtliche Transport-Schreibfehler: Ein fehlgeschlagener Anwendungs-RPC erfordert eine eigene Zustellungsbewertung.

## Unterbrochene Operation {#interrupted-operation}

Prüfen Sie den Fehler des ursprünglichen Befehls und das private Execution-Verzeichnis, bevor Sie Maßnahmen ergreifen. Geben Sie Checkpoint-Inhalte niemals aus und veröffentlichen Sie sie nicht: Sie enthalten aufgelöste Konfigurationen und Umgebungsvariablen.

| Zustand | Maßnahme |
| --- | --- |
| Schreibgeschützter Status bei ausgefallenem öffentlichem RPC benötigt | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` meldet Phase, `previousAdoptionChecked` und `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` oder `unconfirmed`), ohne den Zustand zu verändern |
| Vorbereitet, ursprüngliches Backend wurde noch nicht abgelöst | `omnitron backend abort /absolute/private/handoff-ID.json` setzt es fort |
| Backend abgelöst oder Kandidat fehlgeschlagen; kein Backend aktiv | `omnitron backend recover /absolute/private/handoff-ID.json` stellt das vorherige Artefakt mit einer neuen Epoche wieder her |
| Nachfolger ist bereit, aber die Veröffentlichung der Auswahl wurde unterbrochen | `backend recover` validiert dessen Artefakt, Owner, Epoche und Inventar und bestätigt anschließend diesen bestehenden Prozess |
| Verwaltetes macOS-Benutzer-Hold im Zustand `prepared`, nachdem die wiederhergestellte Quelle `ready` veröffentlicht hat und beendet wurde | `omnitron --json backend recover --certified-source --check`, danach `--review <sha256>`, um das unbestätigte Hold zu archivieren und die Fortsetzung desselben Releases zu autorisieren |
| Backend-Marker gehört zu einem unbeteiligten aktiven Prozess oder zum ursprünglichen aktiven Backend | Recovery verweigert die Übernahme; prüfen Sie ihn oder brechen Sie eine noch nicht abgelöste Vorbereitung ab |
| Owner beendet, Inventar geändert oder Checkpoint veraltet | Automatische Wiederherstellung wird verweigert; gleichen Sie den tatsächlichen Anwendungszustand ab, bevor Sie Wartungsarbeiten planen |
| Journal-Commit ist unsicher | Recovery liest den dauerhaften Grant, bevor eine weitere Epoche vorbereitet wird |

Recovery-Checkpoints beschreiben einen konkreten Austausch und kein fortlaufend aktualisiertes Backup des Projektzustands. Sie dürfen nach unzusammenhängenden Konfigurations- oder Anwendungsänderungen nicht erneut abgespielt werden.

Bei verwalteten macOS-Benutzerinstallationen, bei denen das vorherige Backend beendet wurde, während der Owner im Zustand `prepared` verblieb, erfordert die Prepared-Source-Wiederherstellung einen Ersatz-Guardian, der `preparedSourceRecoveryProtocol: 1` ankündigt. Die Guardian-Ersetzung verifiziert zwischen `bootout` und `bootstrap` sowohl die beendete PID als auch die entladene launchd-Überwachung und zeichnet `started` vor `bootstrap` auf, sodass das Fortsetzen eines unterbrochenen Schritts niemals doppelte `bootout`- oder `bootstrap`-Aufrufe ausführt. Bei einem dauerhaften Hold bricht der Guardian ausschließlich das exakte ursprüngliche, nicht festgeschriebene Ticket ab und fordert mit seiner persistierten `controllerId` ein einziges Ersatzticket an, anstatt eine verlorene Bestätigung erneut zu senden.

Bei der Überprüfung wiederhergestellter Infrastruktur im Rahmen einer `preparedSource`-Übergabe darf eine eingefrorene, in einen Timeout gelaufene Docker-Health-Probe (`exitCode: -1`) nur dann durch eine spätere erfolgreiche Probe (`exitCode: 0`) ersetzt werden, wenn Container-ID, `startedAt`, der Running-/Healthy-Zustand und strikt fortschreitende Zeitstempel identisch übereinstimmen. `omnitron backend installation --recovery` trennt Umgebungsprüfungen von Writer-Prüfungen und meldet exakte `stateMismatch`-Kategorien (`readiness`, `probe-identity`, `probe-time`, `state` oder `missing`). Während der `--certified-source`-Fortsetzung ist eine Worker-Pool-Rotation nur zulässig, wenn Anwendungszugehörigkeit, Generationen, Watches und Worker-Anzahlen übereinstimmen und die Übernahme nativer Infrastruktur erneut verifiziert wird.

## Diagnose und Zugriff {#diagnostics-and-access}

`omnitron status --json` enthält `execution`; `omnitron backend status --json` meldet Owner-PID/Identität, Controller-Epoche, Phase, Beobachtungsalter und Blocker. Fehlt die Verbindung zum Owner, ist der Anwendungszustand unbekannt. Das Backend schließt aus einem Ausfall des Steuerungskanals nicht darauf, dass Anwendungen gestoppt wurden. `execution.connection` meldet `connected`, `unavailable` oder `owner-changed`, den Zeitstempel der letzten erfolgreichen Beobachtung sowie einen konkreten Fehler. Eine Beobachtung, die älter als fünf Sekunden ist, gilt bereits als nicht verfügbar, noch bevor eine fehlgeschlagene Anfrage zurückkehrt. `omnitron backend status` verwendet den unabhängigen Control-Status-Endpunkt, falls das Anwendungsinventar nicht gelesen werden kann. Console Settings → General zeigt dieselben Verbindungsinformationen und die Guardian-PID der unabhängigen Überwachung an; die Statusleiste kennzeichnet beibehaltene Anwendungszahlen als veraltet und prüft die Erreichbarkeit des Backends unabhängig.

Wenn sowohl der Owner als auch das Backend `df0cf685` enthalten, tauschen reguläre Status-Polls und Handoff-Prüfungen Prozessidentitäten, Health-Status und Event-Cursor aus. Eine Anfrage nach der jüngsten Ausgabe einer Anwendung liest deren Ende bei Bedarf ein. Während eines Rolling-Upgrades verwendet ein älterer Peer weiterhin das vollständige Inventar. Der reguläre Befehl `omnitron logs` liest weiterhin erfasste Einträge einschließlich des beibehaltenen Verlaufs.

Der begrenzte Live-Beobachtungspuffer des Owners speichert bis zu 10.000 Ereignisse. Er ist kein dauerhaftes Log-Archiv. Aktualisierte Owner-/Backend-Paare erfassen vollständige Anwendungseinträge in einem privaten SQLite-Journal und bestätigen exakte IDs und Inhalte erst nach dem Datenbank-Commit und der Dateiprojektion. `capture: legacy-owner` kennzeichnet den älteren flüchtigen Pfad, dessen Live-Lognachrichten auf 4.096 Zeichen abgeschnitten sein können; ein reines Backend-Update kann dies nicht beheben. Unbestätigte Live-Beobachtungen können nach einem Austausch erneut abgespielt werden, und ein Pufferüberlauf bleibt als sichtbare Diagnosemeldung bestehen. Verwenden Sie den [Ingestion-Status](./observability.md#interpreting-diagnostics) und Replikationsbelege, um die dauerhafte Zustellung unabhängig vom Live-Puffer zu bewerten.

Menschliche Viewer-, Operator- und Administrator-Rollen sowie die explizite Mesh-Observer-Identität können den Backend-Status lesen. Die Aktivierung von Artefakten erfordert den lokalen Administrator-Unix-Socket. HTTP-Administratoren können diese private Steuerungsadresse nicht abrufen. Netron erzwingt die Methodenrichtlinie für die Identität des Aufrufers. Die lokale CLI verwendet die vom Betriebssystem autorisierte Administrator-Identität auf dem Unix-Socket. Die Console nutzt das angemeldete Konto über HTTP und WebSocket. Ausführbare Artefaktpfade werden ausschließlich über die lokale administrative Schnittstelle akzeptiert.

Die lokale Anwendungstopologie verbleibt im Owner. Öffentliche Backend-Transporte stellen über ein Update hinweg die Verbindung wieder her. Direkte externe Consumer von Anwendungs-Services, die zuvor über den früheren Netron-Transport des Daemons bereitgestellt wurden, werden nicht automatisch an den Owner weitergeleitet; validieren Sie diese Integrationen, bevor Sie die residente Ausführung aktivieren.

`OMNITRON_HOME=/absolute/instance` wählt ein isoliertes Daemon-Zustandsverzeichnis für Tests oder eine separat konfigurierte Instanz aus. Console-Container besitzen einen instanzspezifischen Namen und ein Ownership-Label; die Standardinstanz behält `omnitron-nginx` bei. Ein Legacy-Container muss seine Eigentümerschaft über seinen Konfigurations-Mount nachweisen, bevor er ersetzt oder gestoppt werden darf. Das Herunterfahren einer Instanz ohne aktivierte Console entfernt niemals einen Console-Container. Anwendungspfade und Stack-Infrastruktur werden nicht neu zugeordnet; eindeutige Listener und eine getrennte Infrastrukturkonfiguration sind weiterhin erforderlich. Ändern Sie nicht `HOME` in der Shell, um einen Daemon zu isolieren.

## Eine Flotte verwalteter Backends aktualisieren {#upgrade-a-fleet-of-managed-backends}

Ein eigenständiger Controller kann ein Omnitron-Backend auf bis zu 128 registrierten Remote-Linux-Servern mit unabhängiger systemd-Überwachung verteilen und aktivieren. Alle Zielsysteme müssen über einen gepinnten SSH-Host-Schlüssel, einen fehlerfreien Execution Owner und einen Guardian verfügen, der `kernelHandoff@1` ankündigt. Der Controller aktualisiert die Server in der angeforderten Reihenfolge und verifiziert jedes Handoff, bevor er den nächsten Server zur Aktivierung kontaktiert. Anwendungsprozesse verbleiben bei ihrem bestehenden Owner.

Die Flottenplanung führt auf jedem Knoten das reguläre `backend upgrade --check` des Kandidaten aus. CLI, Console und ein lokales Upgrade verwenden daher dieselben Owner-Verträge, denselben attestierten Datenbankumfang und dieselben Regeln zur Migrationskompatibilität. Ein eigenständiger Worker prüft seine SQLite-Registry; ein Controller oder ein eingebundener Worker prüft zusätzlich die PostgreSQL-Registry. Kompatible Prüfsummen-Metadaten setzen einen Guardian voraus, der diese verifizieren kann. Tatsächliche Schemaänderungen erfordern weiterhin den separaten Datenbankübergang; die Flotte wendet keine Migrationen an und umgeht auch keine Ablehnung durch einen Guardian. Der Supervisor revalidiert die Kandidaten- und Live-Identitäten beim Anwenden des geprüften Plans.

Qualifizieren Sie bei einem älteren Guardian dessen Übergang vor dem Wartungsfenster auf nativem Linux. Führen Sie die Repository-Fixture auf einem isolierten nativen Host aus oder nutzen Sie den Workflow **Qualify a managed backend handoff** mit den vollständigen Serving- und Kandidaten-Commits sowie der exakten Ziel-Node-Version. Für die Qualifizierung aus verifizierten lokalen Quellen ist keine Veröffentlichung auf GitHub oder npm erforderlich. Das Ergebnis muss genau die getesteten Artefakte und Runtime-Rollen ausweisen; ein reiner Container-Test qualifiziert keine native Dienstüberwachung. Der Test startet eine Anwendung, ersetzt den Guardian, verifiziert die Owner-Identität und erprobt ein Backend-Update sowie ein Rollback, während Anwendungsanfragen und Logs geprüft werden.
Das vollständige native Szenario aktualisiert zuerst den Guardian und verifiziert anschließend unter diesem Guardian den Backend-Austausch und das Rollback, die Absturzwiederherstellung sowie das Guardian-Rollback bei unterbrochenem Koordinator. Das separate Szenario `--backend-only` behält den ursprünglichen Guardian bewusst bei und qualifiziert nur diesen enger gefassten Vorgang.

Dieselbe native Fixture qualifiziert mit `--owner-roundtrip` auch einen Austausch des Execution Owners. Sie verifiziert, dass der geprüfte Footprint genau ihre private Zähleranwendung und keine eigenen Container enthält, und nutzt dann den regulären digestgebundenen Stack-Stopp. Derselbe Vorgang funktioniert mit dem beibehaltenen alten Backend und dem Kandidaten; diese Fixture qualifiziert nicht die separate Erweiterung zur Infrastrukturerhaltung. Sie bestätigt das saubere Herunterfahren des alten Owners, wählt den Kandidaten über die öffentliche CLI aus und startet eindeutige Test-OS-Dienste neu. Der Stack muss bis zu einem expliziten Start gestoppt bleiben. Die Fixture wiederholt die Sequenz für das Rollback, vergleicht das vorhandene Migrationsjournal exakt und prüft, ob jeder protokollierte Testprozess beendet wurde. Das Producer-Journal wird über beide Owner-Wechsel hinweg mit persistenten SQLite-Log-Zeilen abgeglichen: Zeitstempel und mehrzeiliger Text müssen ohne Verluste oder Duplikate übereinstimmen. Jeder private Linux-Owner-/Guardian-Dienst ist einschließlich seiner Kindprozesse auf 2 GiB Arbeitsspeicher, eine CPU und 128 Tasks begrenzt.
Dieses Szenario erfordert in einer realen Installation eine Anwendungspause; ein erfolgreiches Backend-Handoff qualifiziert keinen Owner-Austausch.

Execution Owner, Guardian und aktives Backend können drei unterschiedliche Runtimes verwenden. Beobachten Sie jede Rolle unabhängig und qualifizieren Sie die exakte Kombination mit `--initial-guardian` und `--initial-backend`; bei Auslassung verwenden beide standardmäßig das Owner-Artefakt. Das Rollback stellt jede ursprüngliche Rolle wieder her. Zum Beispiel aus dem Stammverzeichnis des Repositories:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Um einen Entwicklungs-Stack und ein gepinntes Anwendungs-Release durch denselben Owner-Austausch zu testen, ergänzen Sie den Befehl um `--application-sdk <installed-package>` und `--application-sdk-commit <full-sha>`. Entnehmen Sie den SHA-Wert dem geprüften Anwendungs-Release. Vor dem Erstellen der Dienste verifiziert die Fixture den installierten Paketnamen, den sauberen Build-Stempel und den Commit. Das Ergebnis protokolliert den Commit des Anwendungs-Frameworks zusammen mit dem Commit und Artefakt-Hash des Execution Owners. Dies unterstützt ein Anwendungs-SDK, das unabhängig vom Controller veröffentlicht wird.

Verwenden Sie versiegelte Einweg-Artefakte, die für den Host und seine exakte Node-Version gebaut wurden. Die Fixture nutzt private Anwendungsdaten und eindeutige launchd-/systemd-Jobs. Unter Linux sind Berechtigungen zum Erstellen der isolierten Systemdienste erforderlich. Die native GitHub-Qualifizierung umfasst den Owner-Austausch und das Rollback mit der ausgewählten vorherigen und der Kandidatenversion; bei einem separat versionierten aktiven Owner muss vor der Aktivierung dennoch die exakte Rollenkombination geprüft werden.

Für ein Projekt, das einen MASTER-Controller benötigt, verwenden Sie dieselbe Fixture mit `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Dies ist ein separater Modus gegenüber `--owner-roundtrip` und `--backend-only`. Die JSON-Datei muss sich im Besitz des Aufrufers befinden, eine reguläre Datei mit den Rechten 0600 sein und explizite `port`- und `httpPort`-Werte enthalten. Bereiten Sie eine separate Loopback-PostgreSQL-Datenbank vor und übergeben Sie deren URL als `OMNITRON_DATABASE_URL`. Das Szenario exportiert `managedMasterScenario(context)`, verwendet `context.createClient()` für öffentliche Dienste, registriert seine Kind-PIDs mit `context.track(...)` und gibt `{ success: true }` erst zurück, nachdem seine Assertions bestanden sind. Die gemeinsame Fixture verwaltet den nativen Owner-/Guardian-Lebenszyklus und die Bereinigung; das Szenario darf keinen weiteren anonymen Daemon starten oder Migrationen duplizieren. Externe Datenbank-/Store-Fixtures liegen weiterhin in der Verantwortung des Aufrufers. Ein expliziter Unix-`DOCKER_HOST` wird an die native Runtime weitergeleitet, wobei konkurrierende Docker-Kontext-/TLS-Selektoren gelöscht werden.

OS-Unit-Dateien der Fixture werden exklusiv erstellt und anhand von Identität, Inhalt und Berechtigungen nachverfolgt. Ein geprüfter Guardian-Plan autorisiert ausschließlich seinen exakten Austausch; die Bereinigung lehnt eine ausgetauschte Datei ab. Dies schützt unbeteiligte Dienste selbst dann, wenn die Einrichtung oder der Übergang unterbrochen wird. Es handelt sich um isolierte Qualifizierungswerkzeuge, nicht um einen alternativen Produktions-Aktivierungspfad.

Eine fehlgeschlagene Verfügbarkeitsprüfung protokolliert ihre Übergangsphase, getrennte HTTP- und Owner-RPC-Ergebnisse sowie -Dauern, zurückgegebene Prozessidentitäten und das Event-Loop-Delay des Observers. Prüfen Sie `availability-probe-failed` in der Ausführungsausgabe sowie `probe-failures.jsonl` im beibehaltenen Fixture-Verzeichnis. Die Anwendung meldet außerdem langsame Schreibvorgänge der erwarteten Log-Nachweise der Fixture. `availability-final` und die beibehaltene `availability-summary.json` behalten die Zählerstände der Prüfungen auch dann bei, wenn eine spätere Phase fehlschlägt. Der unterbrochene Koordinator bewahrt seine stdout-, stderr-Ausgaben und den abschließenden Fehler in `coordinator-result.json` auf; sein 180-Sekunden-Checkpoint-Budget schließt die vollständige Artefaktverifizierung ein. Ein Fehler eines Kindprozesses wird sofort gemeldet und nicht als Bereitschaftsprüfung wiederholt. Die Fristen für HTTP- und RPC-Prüfungen bleiben unverändert. Ein Verfügbarkeitsfehler weist die Qualifizierung auch dann zurück, wenn die Lebenszyklusübergänge erfolgreich verlaufen; die vollständige Log-Aufbewahrung ist eine separate Prüfung.
Verwenden Sie für die einmalige Installation das [Verfahren für den Guardian-Übergang](#updating-the-guardian). Das Flotten-Handoff beginnt erst, nachdem der Guardian das Protokoll unterstützt. Die erste Verwaltungs-Runtime muss über einen separat qualifizierten nativen Pfad installiert werden, anstatt einen älteren Guardian aufzufordern, ein nicht unterstütztes Flotten-Handoff durchzuführen.

### Batch auf dem Controller veröffentlichen {#publish-the-batch-to-the-controller}

Erstellen und qualifizieren Sie denselben sauberen Git-Commit für jede unterschiedliche Linux-Architektur und exakte Node-Version in der Flotte. Importieren Sie die versiegelten Verzeichnisse unter dem Daemon-Konto des Controllers. Eine Release-Pipeline kann diesen Schritt einmal pro Variante ausführen. Mehrere Server können einen Build gemeinsam wiederverwenden.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Der private Katalog erfasst den Quell-Commit, die Zielplattform und Node-Version, den Runtime-SHA-256, den SHA-256 des komprimierten Archivs sowie die Byte-Anzahl. Ein wiederholter Import desselben Builds ist unbedenklich. Eine abweichende Runtime für denselben Commit und dasselbe Ziel erfordert die Klärung der Build-Diskrepanz. Der Publisher kann fremde Architekturen aufnehmen, ohne das enthaltene Node-Binary auszuführen. Nur der lokale Publisher kann Dateisystempfade übergeben.

Der empfangende Node validiert Archiveinträge vor dem Entpacken und stellt die Berechtigungen jeder validierten regulären Datei wieder her, bevor der versiegelte Runtime-Hash überprüft wird. Ausführbarkeits-Bits bleiben identisch, selbst wenn der Dienst `umask 077` verwendet; der Empfänger ändert die prozessweite Maske nicht. Spezielle Modus-Bits, für Gruppen oder andere beschreibbare Einträge, Links außerhalb der validierten Archivstruktur sowie Eigentümerwechsel werden abgelehnt. Die Verteilung ändert weder die ausgewählte Runtime noch startet sie ein Backend.

### Verteilen, prüfen und aktivieren {#distribute-review-and-activate}

Ersetzen Sie für einen Canary-Rollout mit anschließender Produktion den tatsächlichen 40-stelligen Commit und die registrierten Node-Namen. Ohne Node-Argumente wählt der Controller alle registrierten Remote-Nodes in alphabetischer Reihenfolge ihrer Namen aus. Der lokale Controller verfügt über ein eigenes Übergabeverfahren.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Für einen qualifizierten Batch in einem geplanten Wartungsfenster können Verteilung, Qualifizierung und Aktivierung über einen einzigen Befehl angefordert werden.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Mit `--stage` ordnet der Controller jede aktive Runtime einer exakten Katalogvariante zu, überträgt sie über die registrierte SSH-Verbindung und weist die empfangende Installation an, sie zu verifizieren und zu speichern. Beim Staging bleibt die aktive Auswahl erhalten. Lassen Sie `--stage` weg, um bereits über `omnitron backend install <runtime>` installierte Builds zu prüfen. Bereits ein einzelnes blockiertes Ziel verhindert die Aktivierung des gesamten Plans. Ein erfolgreicher Plan protokolliert das exakte Rollback-Artefakt, den Kandidaten, die aktuelle Auswahlrevision (`preflightSelectionRevision`, ausgegeben durch `fleet rollout status` und in der Console unter **Owner- und Rollback-Details** angezeigt), die Backend-PID, den Owner sowie das Anwendungsinventar.
Zudem bindet er den effektiven Konfigurations-Digest sowie die exakten Backup-Operations-IDs und -Revisionen. CLI und Console zeigen diese Abbruchberechtigungen vor der Anwendung an; abgeschlossene Backup-Archive bleiben erhalten. Wurde ein nicht gestarteter Schema-5-Linux-Systemübergang unabhängig durch eine direkte Installation abgeschlossen, gleichen Sie ihn mit `fleet rollout system-transition observe-external <inboxId> --review <sha256>` ab und bereinigen Sie einen veralteten `pending: 'prepare'`-Journaleintrag mit `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

Öffnen Sie in der Console **Nodes → Verwaltete Backend-Updates → Update planen**. Wählen Sie einen Katalog-Commit und selektieren Sie die Server in Canary-Reihenfolge oder wählen Sie explizit **Alle registrierten Remote-Nodes**. Eine leere Auswahl autorisiert nicht die gesamte Flotte. Aktivieren Sie **Aus Controller-Katalog stagen**, sofern eine Verteilung erforderlich ist. Prüfen Sie die Ergebnisse pro Server und wählen Sie **Geprüften Plan anwenden**. Der Parameter `?rollout=<plan-id>` in der Nodes-URL und `fleet rollout status <plan-id>` verweisen auf dieselbe persistierte Operation. CLI und Console zeigen den Gesamtstatus des Batches sowie das Ergebnis jedes Ziels an. Ist die Vorbereitung blockiert, prüfen Sie das betroffene Ziel in der Console oder dessen `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Der Grund beschreibt die fehlgeschlagene Prüfung. Meldet der Guardian beispielsweise eine laufende Operation, prüfen Sie diese Operation, bevor Sie einen neuen Plan vorbereiten. Der ursprüngliche Beleg bleibt unter seiner ID verfügbar.

Das erweiterte Panel für Workspace-Quellpakete meldet eine separate Legacy-Operation.
Nach jeder erfolgreichen Übergabe prüft der Controller die Anwendungsbereitschaft sowie die Owner-Identität und fährt mit dem nächsten Server fort. Erfordert Ihr Abnahmeverfahren zudem das Vorrücken eines Replikations-Watermarks, den Erfolg einer öffentlichen Transaktion oder eine Ergebnisprüfung durch einen Operator, verwenden Sie für den Canary einen eigenen Plan. Schließen Sie diese Prüfung ab, bevor Sie einen zweiten Plan für die verbleibenden Server einreichen.
Administrative Sitzungen können ein Rollout vorbereiten, starten und abgleichen. Lesezugriff ermöglicht es Operatoren und Betrachtern, den Fortschritt zu verfolgen. Bei jeder Server-Operation wird die Berechtigung des initiierenden Administrators erneut geprüft.

Eine reguläre Pool-Rotation kann nach der Qualifizierung eine PID oder einen Inventar-Digest verändern. Falls der Dispatch noch nicht begonnen hat, erstellen Sie einen neuen Plan und prüfen Sie die neuen Identitäten. Bewahren Sie den ursprünglichen Beleg für das Audit auf. Eine Ablehnung wegen veralteter Daten ist kein Beleg dafür, dass eine Aktivierung stattgefunden hat oder ein Rollback gelaufen ist. Prüfen Sie nach dem Dispatch die ursprüngliche ID. Verfolgen Sie eine noch laufende Operation weiter und gleichen Sie ein unsicheres Ergebnis ab, bevor Sie einen weiteren Plan erstellen.

Die automatische Wiederherstellung folgt der nachgewiesenen Controller-Berechtigung des Nachfolgers und behält die geprüfte Konfiguration bei. Ihre Abbruchliste ist leer: Ein Rollback kann keine Backups abbrechen, die nach der ursprünglichen Prüfung gestartet wurden. Ein neuer aktiver Versuch muss abgeschlossen sein, bevor das Rollback auslaufen kann. Historische Pläne ohne geprüfte Backup-Zulassung bleiben lesbar, können aber nicht aktiviert werden; bereiten Sie für das aktuelle Protokoll einen neuen Plan vor.

### Akzeptierten Node zurücksetzen {#reverse-an-accepted-node}

Setzen Sie ein erfolgreich akzeptiertes, fehlerfreies Ziel mit einer neuen Plan-ID zurück. Geben Sie genau einen Node an und verwenden Sie dessen vorherigen vollständigen Quell-Commit. Seine aufbewahrte Runtime ist bereits installiert, lassen Sie `--stage` daher weg.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Prüfen Sie das JSON vor der Anwendung. Bestätigen Sie genau ein bereites Ziel sowie eine unveränderte Owner-Identität und PID. Sein `previous` muss der akzeptierten Runtime entsprechen. Sein `candidate` muss dem vollständigen SHA-256 entsprechen, der für diesen Node im Vorwärts-Beleg gespeichert wurde. JSON legt vollständige Hashes offen.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Hat sich die Bereitschaft verschlechtert, stoppen Sie weitere Updates und prüfen Sie Auswahl, Owner und Inventar. Gleichen Sie zunächst einen unsicheren Beleg ab. Der Abgleich beobachtet das Ergebnis, ohne es rückgängig zu machen. Ein abgelehnter Rücksetzungsplan erfordert ein separat geprüftes, abgeschottetes (fenced) Wiederherstellungsverfahren.

### Batch verfolgen oder unterbrochene Übergabe wiederherstellen {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Die Planung gibt eine ID zurück, während die Qualifizierung weiterläuft. Mit `--apply` wartet die CLI auf die Qualifizierung, bevor sie die geprüfte Identität übermittelt. Verwenden Sie `--json` für Automatisierungen und `--request-id <uuid>`, wenn ein Aufrufer eine idempotente Planung benötigt. Dieselbe ID bindet den angeforderten Commit, die Node-Auswahl und die Staging-Option. Wird ein Client nach der Übermittlung geschlossen, bleiben akzeptierte Aufträge auf dem Controller bestehen.

Bei einem Aktivierungsfehler stoppt der Controller den Dispatch an nachfolgende Nodes und protokolliert das beobachtete Ergebnis. Vor dem Dispatch belässt eine Ablehnung die bestehende Version aktiv. Ein Ziel mit dem Status `failed` kann eine unveränderte ursprüngliche Runtime, PID und Auswahlrevision beschreiben. Ein Ziel mit dem Status `rolled-back` erfordert den Nachweis einer Aktivierung mit anschließender Rückkehr zur angepinnten vorherigen Runtime. Allein das Vorhandensein des vorherigen Artefakts beweist kein Rollback.

Ein bestätigter Kandidat mit fehlgeschlagener Bereitschaft kann zurückgegeben werden, solange der Guardian die Eigentümerschaft noch verifiziert. Zuvor erfolgreiche Nodes behalten ihre akzeptierten Versionen. Ein Batch kann daher den Status `failed` aufweisen, während ein früheres Ziel `succeeded` ist und spätere Ziele nie angesteuert wurden. CLI und Console bewahren diese Ergebnisse pro Ziel auf, einschließlich des maßgeblichen Abgleichsergebnisses, solange ein nachfolgender Lesezugriff nicht verfügbar ist.

Ein Beleg mit dem Status `uncertain` nach dem Dispatch blockiert ein neues Rollout, bis ein Abgleich Live-Nachweise geprüft hat. Der Abgleich beobachtet den Node, ohne die Übergabe erneut abzuspielen oder eine fehlerhafte Anwendung zu reparieren. Kann die Identität nicht nachgewiesen werden, bleibt die Operation unsicher. Erstellen Sie nach Prüfung eines endgültigen Ergebnisses einen neuen Plan für alle verbleibenden Nodes.

Multi-Controller-Cluster mit Leader-Wahl erfordern empfängerseitiges Fencing über Leader hinweg; dieser Workflow lehnt den Dispatch in dieser Konfiguration ab. Ein Upgrade des Execution Owners, ein Wechsel der Node-Version oder die Anwendung von Schemaänderungen erfordert jeweils einen separat qualifizierten Übergang. Der lokale Console-Container folgt dem Veröffentlichungsverfahren seines Controllers.

### Erhaltung der Service-Unit-Datei {#service-unit-file-preservation}

Die Systemd-Wiederherstellung erhält Eigentümer und Berechtigungsbits der geprüften Service-Datei bei, auch bei einer restriktiven Prozess-umask. Sie schreibt eine exklusive temporäre reguläre Datei, leert den Puffer (Flush), prüft die ursprüngliche Identität und den Inhalt erneut, ersetzt die Datei anschließend atomar und führt ein Flush auf das zugehörige Verzeichnis aus. Ein Symlink an einem der beiden Pfade oder eine gleichzeitige Änderung verhindert die Ersetzung, anstatt dem Link zu folgen.
