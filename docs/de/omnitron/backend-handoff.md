---
id: "de/omnitron/backend-handoff"
slug: "/de/docs/omnitron/backend-handoff"
title: "Backend-Austausch"
description: "Tauschen Sie eine Control Plane aus, während ein residenter Owner die Anwendungsprozesse beibehält."
locale: "de"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d50761b98fb312c1"
---

# Backend-Austausch {#backend-replacement}

Die residente Ausführung trennt das Backend von dem Prozess, der die Anwendungen besitzt (Owner). `omnitron backend upgrade` tauscht das Backend aus, während der residente Owner Anwendungs-PIDs, Pools, lokale Topologierouten, Watcher und die Festplatten-Log-Erfassung beibehält. CLI- und Console-Anfragen pausieren während des Austauschs und verbinden sich danach erneut; es handelt sich hierbei nicht um eine unterbrechungsfreie Verfügbarkeit der Control Plane.

Die residente Ausführung ist unter POSIX optional (Opt-in). Sie unterstützt den nicht verwalteten Betrieb sowie getrennte Betriebssystemdienste für den Execution Owner und den Backend Guardian. Ein veraltetes Single-Service-Layout wird abgelehnt: Das Abkoppeln eines Kindprozesses begründet keine unabhängige Dienstinhaberschaft (Service Ownership). Der Austausch des Owners oder seiner Node-Runtime erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Eine visuelle Einführung in die Begriffe Owner, Guardian, Node-Topologie und Console
finden Sie im [Architekturleitfaden](./architecture.md).

## Aktualisierungsmechanismus auswählen {#choose-the-update-mechanism}

| Zweck | Einstiegspunkt | Abgrenzung |
| --- | --- | --- |
| Lokale Supervision, Console und erfasste Stacks aktualisieren | `runtime update prepare` / `apply` | Prüft den vollständigen lokalen Plan und kann die darin aufgeführten Anwendungen neu starten; siehe [Lokale Runtime-Updates](./cli.md#local-runtime-updates). |
| Das lokale residente Backend austauschen | `backend upgrade <sealed-dist>` über seinen lokalen Supervisor | Behält den Owner und die Anwendungsprozesse bei. Die Flotte kann ihren initiierenden Controller nicht selbst aktualisieren. |
| Entfernte verwaltete Backends austauschen | `fleet rollout` oder Console **Nodes → Managed backend updates** | Verwendet versiegelte Builds und einen gemeinsamen, dauerhaften Beleg (Receipt) über CLI und Console hinweg. |
| Einen älteren unabhängigen Guardian per Bootstrap einrichten | Natives `backend guardian prepare` und geprüftes `apply` | Ein separates, qualifiziertes Fenster vor der Nutzung von `kernelHandoff@1`. Behält das ausgewählte Backend und den Owner bei. |
| Das Workspace-Bundle eines gekoppelten Hosts austauschen | `fleet upgrade` oder Console **Advanced · workspace source bundle upgrades** | Verwendet den Legacy-Host/App-Vertrag und kann Anwendungen neu starten. Unabhängig überwachte Hosts erfordern den Pfad für verwaltete Backends. |

Der erste Übergang von einem gekoppelten Daemon zu einem unabhängigen Owner erfordert
weiterhin ein Wartungsfenster für die Anwendungen. Weder ein Flottenplan noch ein Guardian-Update
überträgt die Anwendungsinhaberschaft auf einen neuen Owner-Prozess.

Bei einem lokalen Runtime-Update bleibt der von `prepare` erfasste Gesundheitszustand
jeder Anwendung über `apply` bis zur endgültigen Abnahme (Acceptance) die Untergrenze für die Zulassung.
Wird bei einer erneuten Prüfung ein schlechterer Zustand festgestellt, wird das Update vor der Zulassung oder vor Prozessänderungen abgelehnt und der geprüfte Plan bleibt unverändert erhalten.
Ein besserer Gesundheitszustand allein ändert den Review-Digest nicht. Prüfungen auf Generation, Konfiguration, Runtime-Rolle und Infrastruktur gelten weiterhin; eine Worker-Rotation kann die geprüfte Generation oder das Inventar nach wie vor ungültig machen.

Die endgültige Abnahme umfasst alle Rollen, die Anwendungsbereitschaft, Source-Watches, beibehaltene
Starts (Retained Launches), die Console und die native Infrastruktur innerhalb einer einzigen Beobachtungsfrist.
Eine vorübergehende Startbereitschaft unterscheidet sich von einer widersprüchlichen Inhaberschaft und einem unbekannten
Ergebnis. Eine abgelaufene oder verlorene Beobachtung bewahrt den unbestätigten Beleg (Receipt); verwenden Sie
`runtime update reconcile <digest>`, um einen vollständig beobachteten, aktiven Kandidaten
ohne erneuten Neustart abzunehmen. Siehe [Lokale Runtime-Updates](./cli.md#local-runtime-updates)
für die Wiederherstellungsentscheidung und die zugehörigen Befehle.

Die Installation nativer Dienste kehrt zurück, bevor der Backend-RPC bereit ist. Während der
geprüften Startbeobachtung meldet der JSON-`status` `DAEMON_UNAVAILABLE` sowie eine
strukturierte Abwesenheitsursache (`stopped`, `stale`, `silent` oder `unknown`). Die ersten drei
bleiben innerhalb der gemeinsamen Frist ausstehend; unbekannte Transportfehler und
widersprüchliche Identitäten stoppen die Abnahme. Ein fehlender RPC wird niemals als Erfolg
oder als Erlaubnis zum Starten eines weiteren Owners gewertet.

Auf dem aktuellen `main`-Stand übernimmt der Kaltstart die Erstellung der Console über denselben Lifecycle-Service
wie explizite CLI-Befehle. Der geprüfte Plan wählt die Ziel-Console
für ein Update und exakt die vorherige Console für eine Wiederherstellung aus – auch dann, wenn das
temporäre Wiederherstellungs-Backend eine andere Version hat. Eine zuvor deaktivierte Console
bleibt deaktiviert. Das Runtime-Update beobachtet dieses Ergebnis, anstatt ein
konkurrierendes `webapp start` zu starten. Warme Backend-Übergaben (Handoffs) behalten die aktive Console bei.
Wenn die Wiederherstellung Console-Assets aus einem anderen Release benötigt, muss der Kaltstarter
`coldConsoleProtocol: 1` ankündigen. Die Wiederherstellung prüft diese Fähigkeit und das
beibehaltene Console-Artefakt, bevor der Kandidat gestoppt wird; ein älterer, nicht unterstützter
Starter lässt den Beleg und die Prozesse zur Inspektion verfügbar.

Die Wiederherstellung muss auch dann funktionieren, wenn das Backend nie bereit wurde. `xec update local-stage`
erstellt und installiert eine versiegelte Reparatur-CLI, ohne sie auszuwählen oder ein aktives
Backend vorauszusetzen. Diese CLI kann einen älteren exakten Beleg wiederherstellen, ohne eine eigene Runtime zu aktivieren. Unter
macOS prüft ein eng gefasster Wiederherstellungspfad unabhängig einen leeren, untätigen, nicht beanspruchten
Kandidaten-Owner, dessen Guardian, das ausgewählte Artefakt und native Prozessnachweise.
Er protokolliert diesen ausscheidenden Owner, bevor er dessen Dienste stoppt, und nutzt dann die
Wiederherstellung des ursprünglichen Plans. Ein lebendes Backend, eine Anwendung, ein Worker, eine ausstehende
Operation oder eine unbekannte Prozessidentität verweigern diesen Pfad. Der Beleg wird niemals
manuell bearbeitet, und die normalen Wiederherstellungsprüfungen für ein aktives Backend bleiben bestehen.

Die Backup-Zulassung bei lokalen Updates folgt dem dauerhaften nativen Beleg über Backend-Austausch
und Wiederherstellung hinweg. Zeitpläne laufen nach dem Persistieren eines abschließenden Belegs
ohne separate Freigabebenachrichtigung weiter. Unbekannte Backup-Operationen
behalten ihre Ressourcenansprüche bei; ein abgeschlossenes Runtime-Update löst diese nicht auf.

Vergewissern Sie sich, dass das ausführende Update-Tool diesen Vertrag implementiert, und prüfen Sie die
unabhängig beobachteten Runtime-Rollen;
das bloße Vorbereiten oder Installieren eines Artefakts aktiviert es noch nicht.

## Owner-Kompatibilität {#owner-compatibility}

Ein kompatibler RPC-Umschlag (Envelope) bedeutet nicht automatisch kompatibles Lifecycle-Verhalten. Ein versiegeltes
Backend deklariert die von ihm benötigten Owner-Verträge; der Owner kündigt die
Verträge an, die er implementiert. Der aktuelle Vertrag `stackControl@1` umfasst einen dauerhaften
Stack-Intent, Zulassungssperren (Admission Fences) und die bestätigte Prozessbeendigung.
Stack-Stopp und Startzulassung decken dasselbe vollständige Stack-Präfix ab, einschließlich
beibehaltener Anwendungen mit verschachtelten Legacy-Namen. Watch und Wiederherstellung können eine
solche Anwendung nicht neu starten, solange ihr übergeordneter Stack gesperrt (fenced) ist.

Der optionale Owner-Vertrag `executionScopes@1` nutzt diesen dauerhaften Mechanismus für
`{ project, stack, application? }` erneut. Die privaten Netron-Operationen
`inspectExecution`, `stopExecution` und `enableExecution` binden den Stopp einer Anwendung
an ihre Startgeneration und die Revision des übergeordneten Stacks. Eine untergeordnete Sperre (Child Fence) überdauert einen
Owner-Neustart; das Aktivieren des übergeordneten Elements kann sie nicht aufheben. Die Wiederaufnahme des untergeordneten Elements erfordert
seine beobachtete Intent-Revision. Die Wiederherstellung installierter Stacks lehnt ein separat
gesperrtes untergeordnetes Element ab, bevor ein Prozess gestartet wird. Ältere Owner werden bereits vor RPC-
oder Recovery-Statusänderungen abgelehnt.

Dieser Vertrag ist ein Owner-Primitiv. Die öffentliche benannte Operation `stop` steuert weiterhin
die aktuelle Ausführung, ohne diese dauerhafte untergeordnete Sperre festzuschreiben; sie darf nicht
verwendet werden, um einen Ausschluss nach der Boot-Wiederherstellung zuzusichern. Es gibt außerdem keinen Console- oder
CLI-Selektor, um eine einzelne Anwendung zwischen ihrem Arbeitsbaum (Working Tree) und einem Release umzuschalten.
Die Aktivierung erfordert einen Owner-Übergang, unabhängig von einem Backend-Update.
Vor einem Downgrade des Owners müssen untergeordnete Sperren explizit bereinigt werden: Ein Legacy-Owner
versteht diese nicht.

Der optionale Vertrag `stoppedStackReconciliation@1` ermöglicht es einem expliziten lokalen
Stack-Start, den vollständigen Anwendungsgraphen eines gestoppten Stacks abzugleichen, unabhängig davon, ob
seine Quelle ein ausgewähltes Release oder die registrierte Entwicklungskonfiguration ist. Der
Owner validiert die aktuelle übergeordnete Revision, jede beibehaltene Generation und das
Fehlen aktiver Prozess-Handles. Er widerruft veraltete Source-Watches und zieht
nur Registrierungen zurück, die im ausgewählten Graphen nicht vorhanden sind. Logs, Release-Archive,
Infrastruktur und andere Stacks bleiben intakt. Stopp und Abgleich teilen sich
eine laufende Ausführungsgrenze (In-Flight Execution Boundary); ein paralleler Start kann den Stack nicht erneut öffnen.

Der Controller schreibt seine bestehende SQLite-Release-Auswahl hinter der dauerhaften
Stopp-Sperre fest. Ein fehlgeschlagener Schreibvorgang, eine verlorene Antwort oder ein Watcher-Fehler belässt den Stack gesperrt
zur Inspektion sowie für einen expliziten Wiederholungsversuch oder ein Rollback. Ein automatischer Boot-/Fortsetzungsvorgang
zieht beibehaltene Registrierungen niemals zurück. Dieser Vertrag ist für das Backend-Handoff optional;
ältere Owner unterstützen weiterhin eine unveränderte Stack-Mitgliedschaft und lehnen eine Graph-Änderung ab,
bevor der Controller die Auswahl ändert. Die Aktualisierung des Owners selbst
erfordert weiterhin ein Wartungsfenster für die Anwendungen. Siehe
[Anwendungen eines lokalen Stacks ändern](./releases.md#changing-a-local-stacks-applications).

Führen Sie die **CLI des Kandidaten** mit `backend upgrade <sealed-dist> --check` aus, bevor Sie
die Aktivierung planen. Sie validiert die Owner-Identität und die Verträge der ausgewählten Instanz,
bevor sie an einen Guardian delegiert oder das Backend leert (Drain). Die Prüfung läuft
vor der Vorbereitung eines Handoffs erneut, und der Kandidat verifiziert seinen
Owner unabhängig, bevor er die Kontrolle übernimmt. Ein älterer Owner ohne Fähigkeitsdeklaration
kann eine neue Anforderung nicht erfüllen. Eine Versionsabweichung wird ebenfalls abgelehnt; eine höhere
Versionsnummer wird nicht als abwärtskompatibel angenommen.

`backend status --json` stellt `execution.ownerCapabilities` bereit. Ein fehlendes Feld
bedeutet, dass das Backend diese Verträge nicht meldet; ein leeres Objekt bedeutet, dass sein
Owner keine angekündigt hat. `handoffSupported: true` beschreibt den Übertragungsmechanismus,
nicht jedoch die Kompatibilität mit jedem zukünftigen Backend. Wenn ein erforderlicher Vertrag fehlt,
lassen Sie das aktuelle Backend weiterlaufen und bereiten Sie einen kontrollierten Owner-Übergang mit
Anwendungsinventar, Bereitschaftsbudgets (Readiness Budgets) und Rollback vor. Umgehen Sie die Ablehnung niemals,
indem Sie die aktiven Dateien ersetzen oder eine angekündigte Fähigkeit ändern.

Der Kandidaten-Preflight hat eine Frist von 30 Sekunden. Fehlschläge bewahren einen strukturierten
`BACKEND_PREFLIGHT_*`-Code mit dem Runtime-Hash, der Kind-PID, der verstrichenen Zeit, der zuletzt
gemeldeten Ladephase, dem Exit-Status und begrenztem Stderr. Das CLI-JSON behält dieselben
über Netron übertragenen Fehlerdetails bei. Eine Ladefortschrittsmeldung dient nur der Diagnose:
Die Zulassung erfordert weiterhin eine erfolgreiche Protokollantwort. Ein Timeout mit der Phase
`not-reported` bedeutet, dass kein gültiger Fortschritt empfangen wurde; dies belegt keine
bestimmte Ursache und rechtfertigt nicht die Aktivierung des Kandidaten.

Ein warmes Update erfordert `backendHandoffReviewProtocol: 1` auf dem aktiven Backend
und seinem Guardian. `--check --json` gibt eine schreibgeschützte Zulassung zurück, die die
Controller-Identität, den effektiven Konfigurations-Digest und die genauen Backup-Versuche enthält.
Es kann ein bekanntes eigenes Backup inspizieren, während die Wiederherstellung `pending` ist; es veröffentlicht
kein Bereit-Zertifikat, bricht keine Arbeit ab und autorisiert keine Außerdienststellung. Unbekannte
Ergebnisse, Wiederherstellungen und fremde Operationen blockieren die Prüfung weiterhin.

Ein eigenständiges `backend upgrade` ist eine unmittelbare Operation: Es holt bei diesem Aufruf
eine neue Zulassung ein. Ein separates `--check` ist eine Inspektion und keine gespeicherte
Genehmigung. Flotten- und Local-Sync-Pläne behalten ihre geprüfte Zulassung über mehrere Aufrufe hinweg bei.

Das Anwenden der Zulassung nutzt die Compare-and-Set-Revisionsprüfungen des Backup-Operationsjournals.
Ein abgeschlossener geprüfter Versuch wird ohne Wiederholung (Replay) übernommen. Ein neuer
Versuch oder eine geänderte aktive Revision erfordert einen neuen Plan. Nach dem Drain friert der
Controller seinen Checkpoint ein und vergleicht die Registry, die effektiven Definitionen,
die aufgelösten Infrastrukturdeklarationen und nativen IDs, die Ausführungsumgebung, das Owner-Grant
sowie das Anwendungsinventar mit der Prüfung.
Der Kandidat überprüft die native Infrastruktur gegen genau diesen eingefrorenen Checkpoint
vor der Außerdienststellung. Eine verlorene Prepare-Bestätigung wird nicht erneut versucht: Prüfen Sie das
ursprüngliche Ticket und den Checkpoint, bevor Sie fortfahren.

## Erster Übergang {#first-transition}

Führen Sie vor der Planung eines Updates `omnitron backend status --json` aus. `mode: coupled` bedeutet, dass das Backend seine Worker direkt besitzt. Diese aktiven Forks und Threads lassen sich nicht ohne Änderung ihres Lebenszyklus an einen anderen Elternprozess übertragen. **Der erste Übergang erfordert einen kontrollierten Neustart der Anwendungen.** Der Upgrade-Befehl lehnt einen Legacy-Daemon ab, noch bevor etwas gedraint oder gestoppt wird.

Sichern Sie während eines genehmigten Wartungsfensters die aktuelle Konfiguration, Projektregistrierungen, den laufenden Bestand sowie den vorherigen Build. Führen Sie Folgendes in die bestehende Daemon-Konfiguration zusammen; ersetzen Sie dabei nicht deren Authentifizierungs- oder Zugriffseinstellungen:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Das Verzeichnis muss dem Daemon-Benutzer gehören, den Modus `0700` besitzen und kurz genug für Unix-Socket-Pfade sein (der längste generierte Socket-Pfad muss innerhalb von 100 Bytes liegen). Checkpoints und Sockets verwenden `0600`. Die Konfiguration muss serialisierbar sein; ausführbare Hooks gehören in die Bootstrap-Module der Anwendung.

Starten Sie von einem versiegelten Backend-Artefakt aus und überprüfen Sie den Zustand (Health), die Bereitschaft (Readiness), die Kind-PIDs, die Pool-Zugehörigkeit sowie die Integrität der registrierten Runtime. Bootstrap-Worker der Anwendung verwenden den in der Anwendung installierten Omnitron-Adapter und die Titan-Instanz der Anwendung, wodurch die DI-Identität unabhängig vom Abhängigkeitsbaum des Backends gewahrt bleibt. Ein inkompatibler oder fehlender Adapter wird mit einem expliziten Fehler abgewiesen.

## Build und Versiegelung {#build-and-seal}

Bauen und testen Sie in einem separaten Checkout- oder Staging-Verzeichnis. Erstellen Sie niemals Abhängigkeiten unter einer laufenden Anwendung neu. Der Quellbaum muss sauber sein und das Backend muss eine gültige `BUILD.json` enthalten.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Der Freezer kopiert die installierte Runtime-Abhängigkeitshülle (Dependency Closure) sowie das aktuelle Node-Executable in einen neuen Verzeichnisbaum im Besitz des Instanz-Kontos, schreibt Paketverknüpfungen innerhalb des Artefakts um und protokolliert Datei-Hashes in `RUNTIME.json`. Dabei führt er keine Installationsskripte, Paket-Upgrades oder Netzwerkoperationen aus. Optionale Argumente im Format `package=compiled-package-directory` wählen explizit gebaute Workspace-Pakete aus; deren Versionen müssen mit dem installierten Abhängigkeitsgraphen übereinstimmen. Bewahren Sie das aktuelle versiegelte Artefakt für einen Rollback auf. Wenn das Paket die Console enthält, muss deren vollständige Ausgabe unter `webapp/dist/index.html` vorliegen; ein unvollständiges `webapp`-Verzeichnis wird abgewiesen. Headless-Pakete lassen dieses Verzeichnis weg. Binden Sie das Frontend vor dem Versiegeln ein, anstatt ein bereits installiertes Artefakt nachträglich zu verändern.

Verwenden Sie beim Starten dieses Releases das Node-Executable und die CLI des Artefakts:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Dauerhafte Installation und Kaltstart {#permanent-installation-and-cold-start}

`backend upgrade` installiert sowohl den Kandidaten als auch den Rollback in den dauerhaften Speicher der Instanz, bevor das Backend gedraint wird. Jedes Verzeichnis wird über seinen vollständigen SHA-256-Hash unter `$OMNITRON_HOME/runtime/releases/` adressiert. Beim Kopieren wird ein laufendes Release niemals verschoben oder überschrieben. Das kopierte Node-Executable, das Backend und die Abhängigkeitshülle werden vor Veröffentlichung und Ausführung erneut validiert; ein bestehendes Verzeichnis mit abweichendem Inhalt wird abgewiesen.

Der Start-Selektor wird transaktional in `runtime/state.db` gespeichert, wobei der bestehende Daemon-Statusspeicher mit voller SQLite-Persistenz genutzt wird. Er verzeichnet das aktuelle Release, das vorherige Release, die Selektor-Revision sowie ein separat gepinntes Launcher-Release. Ein exklusives Installations-Lease verhindert konkurrierende Upgrader oder Selektoren; das Lease eines abgestürzten Installers kann wiederhergestellt werden. Der Kaltstart teilt sich dieses Lease, bis der Daemon initialisiert ist, und schließt damit die Race Condition zwischen Versionsauswahl und PID-Datei.

Verwenden Sie nach dem ersten erfolgreichen Upgrade den stabilen Einstiegspunkt:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Bei einem abweichenden `OMNITRON_HOME` befindet sich der Launcher im Verzeichnis `runtime/bin` dieser Instanz und behält den Instanzpfad bei. Er folgt dem ausgewählten Release und verwendet dessen eigenes Node. Die regulären Startpfade im Hintergrund (Detached) und im Vordergrund berücksichtigen den Selektor ebenfalls. Ein fehlendes, verändertes oder inkompatibles ausgewähltes Artefakt führt zu einem Fehler – niemals zu einem impliziten Fallback auf einen Source-Checkout.

Der Vordergrundstart gibt das Installations-Lease nach der Initialisierung frei, während der Daemon-Prozess weiterläuft. Ein Launcher, der an die ausgewählte Runtime weiterleitet, wartet auf diesen Prozess und übernimmt dessen Exit-Status. Die native CLI-Qualifikation deckt den Detached-Start, den installierten Vordergrundstart sowie die Weiterleitung aus einer anderen Runtime ab – einschließlich RPC-Shutdown und eines wiederholten Aufrufs gegen einen bereits laufenden Daemon.

Um eine Installation vorzubereiten, während Backend und Execution-Owner gestoppt sind:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` kopiert und verifiziert lediglich. `select` lehnt einen laufenden Backend- oder Owner-Prozess, eine unabgeschlossene Aktivierung sowie einen inkompatiblen Migrationsübergang ab. Verwenden Sie `upgrade` für eine laufende residente Installation. Die Auswahl eines Releases spielt keinen alten Handoff-Checkpoint erneut ein: Ein normaler Kaltstart liest die aktuelle Projektregistrierung und Konfiguration. Ein aktiver Owner mit bestehenden Anwendungen erfordert weiterhin eine validierte Wiederherstellung anstelle eines Abgleichs beim Start.

Die Aktivierungsabsicht wird vor der Außerbetriebnahme dauerhaft gespeichert; der Selektor wird erst nach den öffentlichen Bereitschafts- und Anwendungsidentitätsprüfungen festgeschrieben. Falls der Koordinator abstürzt oder die Veröffentlichung fehlschlägt, blockiert die unabgeschlossene Aktivierung den Kaltstart. `backend recover` kann einen bereits bereiten Nachfolger verifizieren und bestätigen, ohne einen zweiten Controller zu starten; andernfalls stellt es den verifizierten Rollback wieder her, nachdem nachgewiesen wurde, dass das Backend nicht mehr läuft und der Bestand des Owners unverändert ist. Administrative Diagnosen und Wiederherstellung bleiben in diesem Zustand über den stabilen Launcher zugänglich. Nach einer erfolgreichen Aktivierung wird das bewährte Management-Release zum Recovery-Bootstrap; ein fehlgeschlagener Kandidat kann es nicht ersetzen. Ein späterer Legacy-Rollback behält dieses funktionsfähige Management-Release bei.

`execution/active-backend.json` bleibt ein diagnostischer Beleg. Die Installationsdatenbank dient als Start-Selektor. Eine automatische Löschung von Releases findet nicht statt: Bewahren Sie das ausgewählte Release, das Rollback- und das Launcher-Release sowie jedes Artefakt auf, das noch von einem Owner oder einer Anwendung verwendet wird. Insbesondere verschiebt die Installation eines dauerhaften Backends keinen bereits laufenden Owner aus seinem ursprünglichen Artefakt.

## Das Backend ersetzen {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` validiert sowohl das Kandidaten- als auch das Rollback-Artefakt, ohne Anfragen zu drainen.
Wann immer erhaltene Infrastruktur vorhanden ist (einschließlich beibehaltener Gateway-Generationen aus Projekt-Checkouts), verifiziert der Austausch **sowohl** die Übernahme durch den Kandidaten als auch durch den Rollback vor der Übergabe an einen bestehenden Guardian sowie erneut gegen den eingefrorenen Checkpoint vor der Außerbetriebnahme und unterscheidet dabei Container- von Peer-Ablehnungen über typisierte Problemcodes (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `peer-unverified`, `peer-unhealthy`). `omnitron backend select <sha256> --check` meldet zusätzlich `directPairRestartProtocol: 1`, sofern ein direkter kalter A→C-Austausch unterstützt wird, sowie `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) für über einen User-Service-Controller verwaltete Apps, die vor einem Owner-Wechsel eine erneute Auslieferung oder eine Prüfung des Belegs benötigen. Die Aktivierung wiederholt die Validierung vor der Außerbetriebnahme. Geänderte Datenbank-Migrationsdateien werden standardmäßig abgewiesen. Eine kompatible Master-Schema-Erweiterung erfordert den separaten, unten beschriebenen exakten Plan. Ein Austausch prüft zudem das bestehende Migrationsjournal über den gemeinsamen Kysera-Runner von Omnitron, bevor der öffentliche Ingress geöffnet wird. Ausstehende, geänderte oder nicht genehmigte unbekannte Migrationen verweigern die Bereitschaft; diese Prüfung legt niemals eine Historie an und wendet keine Migrationen an. Legacy-Einträge ohne Prüfsummen bleiben bei `omnitron migrate verify --daemon` explizit unverifiziert. Das separate Anwenden einer Migration umgeht die Artefakt-Kompatibilitätsprüfung nicht.

Der Austausch vollzieht sich entlang dieser Grenzen:

1. Aktive SSH-Sitzungen, Dateiübertragungen, Pipelines und Release-Builds abweisen. Bereits angenommene RPC-Aufrufe, Property-Operationen, Netron-Tasks und Infrastruktur-Abgleiche bis zum Abschluss ihrer Antworten abarbeiten (drain).
2. Kandidaten- und Rollback-Artefakte verifizieren und installieren; native Container-Identität und -Spezifikationen validieren. Projekt-Ownership, Retry-Backoff, Monitoring-Konfiguration und Anwendungsidentitäten in einem privaten Checkpoint erfassen.
3. Metrik-Polling und Alarm-Auswertung pausieren. Die Erfassung bereits angeforderter Kind-Messwerte abschließen und den angenommenen Batch persistieren. Warten, bis bereits laufende Alarm-Vorgänge abgeschlossen sind. Sobald diese Schritte erfolgreich sind, das neue Controller-Grant erfassen, bevor die erste Mutation zugelassen wird. Der Owner prüft die Epoche bei Schreibvorgängen und Bestätigungen.
4. Ausschließlich Backend-Dienste außer Betrieb nehmen. Der Owner führt die Anwendungen weiter aus und zeichnet weiterhin Protokolle auf.
5. Den Kandidaten starten und die bestehende Infrastruktur übernehmen. Den öffentlichen RPC öffnen und das Metrik-Polling wieder aufnehmen, sobald der Kandidat bereit ist.
6. Öffentliche Bereitschaft, Owner-Identität, Epoche, Anwendungs-PIDs, Startzeiten und Neustart-Zähler verifizieren. Erst danach die Außerbetriebnahme abschließen.

**Wenn der Handoff vor der Außerbetriebnahme in ein Timeout läuft.** Das aktive Backend nimmt das Polling wieder auf.
Prüfen Sie `omnitron --json backend installation` auf eine unabgeschlossene Aktivierung und
`omnitron --json status` für die Owner- und Anwendungsgenerationen.
`omnitron --json metrics` zeigt den letzten festgeschriebenen Schreibvorgang, eingereihte Messwerte sowie
die Anzahl der in diesem Prozess verworfenen Messwerte.

Ein aktives Backend, das auf `0f4b697b` oder einem Nachfolge-Commit basiert, meldet beim Ablauf der
30-Sekunden-Frist, worauf es gewartet hat. Beispielsweise bezeichnet `child metric sampling` einen
ausstehenden Abruf, `metric storage flush` die Persistierung und
`writing the firing delivery receipt` einen Datenbank-Schreibvorgang nach dem Versand eines Alarms.
`pendingSamples` und `writing` zeigen die Metrik-Warteschlange zu diesem Zeitpunkt.
Die Metrik-Persistierung kann abgeschlossen sein, während eine Benachrichtigung noch ausgeliefert wird.
Ältere Builds meldeten für all diese Wartezeiten ein einziges Metrik-Timeout.

Ein Pool kann einen Worker nach dem Handoff gemäß seiner regulären Recycling-Richtlinie ersetzen. Vergleichen Sie zunächst den zum Zeitpunkt der Übergabe erfassten Bestand. Ordnen Sie bei einem späteren PID-Wechsel die Worker-ID im Owner-Protokoll dem Recycling-Grund (zum Beispiel `max_lifetime`) und seinem Exit-Code zu.

Ein fehlgeschlagener Kandidat wird gestoppt und das vorherige Artefakt wird unter einer neuen Epoche gestartet. Ein Rollback verwendet kein altes Grant erneut. Gelingt der Nachweis der Identität oder der Bestandserhaltung nicht, bricht die automatische Wiederherstellung ab, anstatt zu raten, welche Prozesse beendet oder neu gestartet werden sollen.

Ein Dienst, der vor dem Erstellen eines Containers fehlgeschlagen ist, kann seinen Fehlerzustand übertragen, wenn eine native Docker-Inspektion bestätigt, dass der Container nicht vorhanden ist. Der Checkpoint bindet dieses Nichtvorhandensein getrennt vom gewünschten Dienst und dessen Fehler; der Kandidat verifiziert es erneut und übernimmt den Fehlerzustand. Ein nicht erreichbarer Docker-Daemon gilt nicht als Nachweis des Nichtvorhandenseins. Ein fehlender zuvor beobachteter Container, eine geänderte Container-Identität oder -Spezifikation sowie ein Legacy-Checkpoint ohne diesen Nachweis verweigern die Übertragung weiterhin. Der Handoff repariert keine Infrastruktur und macht keinen fehlgeschlagenen Dienst wieder funktionsfähig.

### Früheren Mount-Nachweis verifizieren {#historical-mounts}

Einige ältere Backends haben Mounts in der von Docker zurückgegebenen Reihenfolge protokolliert.
Während des Handoffs prüft der Kandidat jeden beibehaltenen Container einmalig. Weicht der
kanonische Vergleich ab, kann der Kandidat den vollständigen früheren Nachweis
gegen dieselben Beobachtungen in ihrer ursprünglichen Reihenfolge vergleichen.
Er darf dabei keine Vergleichsformate über Dienste hinweg mischen oder alternative Reihenfolgen durchprobieren.

Nach einer Übereinstimmung verwendet der Monitor kanonische Vergleiche. Er behält die ursprüngliche
Genehmigung für den Wiederherstellungsfall bei und prüft die Ressourcen bei einer Rückkehr erneut. Fehlt ein
erforderlicher Nachweis, bricht der Handoff ab. Eine geänderte Gateway-Datei erfordert eine separate
[geprüfte Konfigurationsaktualisierung](./releases.md#prepare-gateway). Ein laufender
Container allein kann nicht beweisen, welche Konfiguration seine Worker geladen haben.

## Wiederherstellung nach einem Backend-Absturz {#recovery-after-a-backend-crash}

Ein versiegeltes residentes Backend führt ein privates Recovery-Journal neben dem Owner-Socket in `execution/recovery.db`. Es nutzt denselben SQLite-Store des Daemons mit `synchronous=FULL`. Bevor es die Eigentumsbuchführung ändert, macht es das vorherige Zertifikat dauerhaft ungültig; ein fehlgeschlagener Schreibvorgang weist die Mutation ab. Der letzte Snapshot bleibt privat für Diagnosezwecke verfügbar, wird aber niemals als aktuelles Recovery-Zertifikat akzeptiert.

Alle fünf Sekunden liest ein ruhiges Backend seine Owner-, Projekt-Registry- und Infrastruktur-Buchführung, ohne den Ingress zu leeren, Container bereitzustellen oder Anwendungen zu pausieren. Es veröffentlicht nur eine stabile Generation ohne unabgeschlossene Execution-Mutation oder Lebenszyklus-Operation. Aktive SSH-Sitzungen, Übertragungen, Pipelines und Builds verhindern die Zertifizierung. Unveränderte Snapshots werden nicht neu geschrieben. `execution.recovery` meldet `pending`, `ready` oder `unavailable` zusammen mit dem Grund; eine ausstehende Operation ist kein Fehler des Anwendungszustands.

Führen Sie `omnitron backend recover` ohne Checkpoint aus, um ein abgestürztes Backend aus seinem aktuellen Zertifikat wiederherzustellen. Der Befehl lehnt einen aktiven Controller, eine unabgeschlossene Aktivierung, ein nicht verifiziertes oder abweichendes ausgewähltes Artefakt, eine extern geänderte Projekt-Registry, einen geänderten Owner-/Controller-Grant sowie jede Abweichung im aufgezeichneten Anwendungsinventar ab. Die Infrastruktur-Übernahme prüft die tatsächlichen Container-Spezifikationen vor der öffentlichen Einsatzbereitschaft. Die Wiederherstellung holt einen neuen abgegrenzten Grant (fenced grant) ein und nutzt denselben validierten Ersetzungspfad wie ein geplantes Update; Anwendungsstarts oder Migrationen werden dabei niemals erneut abgespielt.

Ein Absturz während einer Mutation kann die Wiederherstellung unzertifiziert hinterlassen. Ein verändertes Prozessinventar – einschließlich eines Anwendungsneustarts nach Erstellung des Zertifikats – erfordert ebenfalls einen Abgleich statt einer automatischen Übernahme. Nutzen Sie den gemeldeten Grund und das private Journal zur Untersuchung; stoppen Sie keinen aktiven Owner, nur damit die Prüfung erfolgreich ist. Wenn die Wiederherstellung selbst nach der Vorbereitung ihres Grants unterbrochen wird, zeichnet die Runtime-Installation den expliziten Handoff-Checkpoint für `omnitron backend recover /absolute/private/handoff-ID.json` auf.

Zusätzliche gezielte Steuerungsoptionen für Wiederherstellung und Upgrades:

- **Rollback eines zertifizierten Kandidaten:** Wenn ein Kandidaten-Backend bereits sein eigenes Recovery-Zertifikat veröffentlicht hat, bevor eine abschließende Inventarprüfung fehlgeschlagen ist, können Sie den Rollback mit `omnitron backend recover <checkpoint> --certified-candidate --check` in der Vorschau prüfen und mit `--review <sha256>` anwenden.
- **Kalte Wiederherstellung des aktuellen Zustands (Cold Current-State Recovery):** Nachdem ein geprüfter Writer unter einem `unconfirmed`-Hold beendet wurde, inspizieren Sie `omnitron backend installation --recovery` (`userServiceBinding`) und prüfen Sie die Wiederherstellung mit `omnitron backend recover --current-state --check`, gefolgt von `--review <digest>`.
- **Guardian-Checkpoint & vorgeprüftes Upgrade:** Bereiten Sie eine Guardian-Ersetzung aus einem bestehenden Recovery-Checkpoint mit `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` vor, oder führen Sie ein an eine gespeicherte Prüfdatei gebundenes Upgrade mit `omnitron backend upgrade <dist> --from-check <file>` aus.
- **Fortschrittsmeldungen, Revalidierung & automatisierter lokaler Sync:** Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` zeilenweise getrennte Fortschrittsereignisse auf stderr zu streamen. Bei unverändertem lokalem Entwicklungsumfang verwenden Sie `pnpm exec xec update local-auto --status` und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (wartet beim Herunterfahren und Starten jeweils bis zu 60s auf vorübergehend auf `pending` stehende Recovery-Zertifikate mit `code: 'execution-busy'`), `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>` (`stack revalidate --checkout-restart`), um ein älteres lokales Backend zu überbrücken, das noch vor der Unterstützung der Checkout-Gateway-Neustart-Wiederherstellung erstellt wurde, oder `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` für Host-Upgrades.
- **Rollback-Kompatibilität für Studio und Flows:** Bevor Sie einen Controller auf ein älteres versiegeltes Release zurücksetzen, prüfen Sie `shared/controller-journal-formats.json` (`studioProviders: 1`) und leeren (drain) oder sperren (fence) Sie aktive Studio-Team-Turns, parallele Adapter-Sitzungen sowie Peer-Flow-Übertragungen; ein älterer Controller, der vor einem bestimmten Journal-Format erschienen ist, kann neuere Room- oder Flow-Transfer-Datensätze nicht sicher erneut öffnen.

Das Journal selbst installiert keinen OS-Supervisor und garantiert keine Wiederherstellung nach einem Ausfall des Owners oder Hosts. Im Unmanaged-Modus muss weiterhin ein Operator oder ein externer Controller die Wiederherstellung aufrufen, nachdem nachgewiesen wurde, dass das Backend nicht mehr läuft.

## Unabhängige OS-Überwachung {#independent-os-supervision}

Mit `executionHost.enabled` schreibt `omnitron service install --prepare` einen überprüfbaren Plan unter `runtime/supervision-plan`, ohne Prozesse anzuhalten oder OS-Dienste zu laden. Der Plan enthält die private Runtime-Konfiguration sowie beide Dienstdefinitionen. Für ein aktives Backend erfordert die Vorbereitung dessen aktuelles Recovery-Zertifikat und übernimmt die Umgebung aus diesem Prozess. Sie wartet bis zu 15 Sekunden auf ein ausstehendes Zertifikat und gibt zwischen den Versuchen das Installations-Lease frei, damit der Publisher vorankommen kann. Jeder Versuch wiederholt die Admission-Prüfungen; das Zertifikat muss sowohl zur aktuellen Backend-PID als auch zur ausgewählten Runtime passen. Eine abgelaufene Wartezeit meldet die konkrete Ablehnung und veröffentlicht keinen Teilplan. Dieses Warten hält niemals Prozesse an und umgeht niemals die Recovery-Validierung. Die Installation behält die vorbereitete Umgebung über die Pause hinweg bei, statt sie durch die Werte der installierenden Shell zu ersetzen. Ein aktiver, nicht verwalteter Owner kann die OS-Dienst-Eigentümerschaft nicht im laufenden Betrieb ändern: Führen Sie vor `omnitron service install` einen kontrollierten initialen Shutdown durch. Die Installation lehnt ein laufendes Backend oder einen laufenden Owner ab, anstatt sie implizit anzuhalten.

Der Standardplan fixiert beide Rollen auf die ausgewählte Runtime. Um einen anderen
installierten Owner vorzubereiten, verwenden Sie `omnitron service install --prepare --owner-runtime <sha256>`.
Der reguläre Artefakt-Verifier prüft dessen versiegelte Bytes, native Kompatibilität und
Ausführungsfähigkeiten gegen das ausgewählte Backend. Der Plan erfasst beide Hashes
und erzeugt jede Rolle aus ihrer eigenen ausführbaren Datei; die Installation erfordert denselben Owner-
und ausgewählten Backend-Hash sowie denselben Service-Scope. Dies ermöglicht eine explizit qualifizierte
Recovery-Kombination, ohne generierte Dienstdateien bearbeiten zu müssen. Damit ist keine Anwendungs- oder Datenschema-Kompatibilität
nachgewiesen: Qualifizieren Sie diese separat, einschließlich etwaiger Einschränkungen beim Source-Watch.

Wiederholen Sie nach dem Anhalten der Instanz `omnitron service install --prepare`, um
einen anderen installierten Owner oder ein neu ausgewähltes Backend zu überprüfen. Die Vorbereitung validiert
die Struktur des gespeicherten Plans, die Instanz, das Ausführungsverzeichnis, den Service-Scope und die nativen
Rollenidentitäten. Sie kopiert die gespeicherte private Umgebung exakt, einschließlich ihrer
Secrets, selbst wenn die vorbereitende Shell keine entsprechenden Variablen besitzt. Ein ungültiger
gespeicherter Datensatz wird abgelehnt; die Vorbereitung ersetzt ihn nicht durch Shell-Standardwerte.
Überprüfen Sie den neuen Plan vor der Installation. Die Installation lehnt geänderte Owner-
oder Backend-Auswahlen weiterhin ab, bis eine explizite Vorbereitung diese Bindungen aufgezeichnet hat.

Vorbereitung und Installation teilen sich das Runtime-Operations-Lock. Die Installation erfordert
außerdem, dass launchd-Jobs entladen sind oder systemd-Units inaktiv sind und kein Job
in der Warteschlange steht, und prüft Prozessnachweise erneut, bevor aktive Dateien geschrieben werden. Unbekannte OS-Abfrageergebnisse
führen zur Ablehnung der Installation. Fordern Sie für ein geplantes Owner-Wartungsfenster zunächst ein bereites
Recovery-Zertifikat, einen bereiten Guardian ohne ausstehende Operation und eine abgeschlossene
Runtime-Auswahl an; ein Zertifikat kann bereit werden, bevor ein Handoff abgeschlossen ist.

Überprüfen und stoppen Sie für ein Owner-Wartungsfenster jeden Anwendungs-Stack mit
`stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie anschließend denselben
Modus mit seinem Review-Digest aus. Dadurch bleiben Datenbanken, Caches, andere Stack-Container,
Eigentümerschaft und ausgewählte Releases erhalten, während das Wiederaufnehmen von Anwendungen
dauerhaft deaktiviert und Watcher-/Recovery-Starts abgegrenzt (fenced) werden. Bestätigen Sie das Beenden der Prozesse und jeden
knotenspezifischen Nachweis (Receipt), bevor Sie native Owner-Dienste herunterfahren. Ersetzen Sie dies nicht durch einen
vollständigen Stack-Stopp, wenn der Plan vorsieht, dass die Infrastruktur verfügbar bleibt.
Beibehaltene Container allein beweisen keine Recovery-Sicherheit für Anwendungen oder Datenschemata;
qualifizieren Sie die exakten Releases und die Domain-Recovery separat. Nachdem der neue Owner
verifiziert wurde, starten Sie die überprüften Releases explizit und prüfen Sie deren Health-Zustand. Ein Neustart
des Backends oder Owners darf den Wartungsstopp nicht stillschweigend rückgängig machen.

Der Owner läuft unter macOS in `dev.omnitron.owner` oder unter Linux in `omnitron-owner.service`. Der bestehende Daemon-Dienst betreibt einen Guardian, der alle Backend-Generationen besitzt. Er verwendet dieselben Austausch- und zertifizierten Recovery-Funktionen wie die CLI. CLI-Upgrades und Recovery delegieren über seinen privaten Unix-Socket, sodass ein über die Shell gestarteter Nachfolger der OS-Überwachung nicht entkommen kann. Die private Control-Identität des ausgewählten Backends bestimmt vor der Supervisor-Suche sein Instanz-Home; ein benutzerdefinierter öffentlicher Socket wird niemals auf die Standardinstanz der aufrufenden Shell umgeleitet. Die Recovery ermittelt die Instanz aus dem validierten Checkpoint oder dem zertifizierten Journal und prüft deren Ausführungsverzeichnis. Ein Guardian lehnt das Upgrade oder die Recovery einer anderen Instanz ab. Kein öffentlicher HTTP-Endpunkt legt diesen Socket frei.

Eine periodische Health-Inspektion des Guardians stellt keine Operator-Operation dar. Ein Befehl kann die Admission reservieren, während diese schreibgeschützte Inspektion abgeschlossen wird – für höchstens zehn Sekunden. Ein zweiter Befehl, eine aktive Recovery oder ein Shutdown wird abgelehnt. Die Admission wiederholt die Isolationsprüfungen vor Arbeitsbeginn. Ein abgelaufener Befehl wird niemals später ausgeführt, und `operationPending` schließt den reservierten Befehl ein. Die Korrektur liegt im Guardian: Der alleinige Austausch des Backends kann das Admission-Verhalten eines älteren Guardians nicht aktualisieren.

Bevor das Backend den verwalteten Owner akzeptiert, verifiziert es native launchd-/systemd-Haupt-PIDs, seinen Guardian-Elternprozess und – unter Linux – getrennte Owner-/Backend-cgroups. Konfigurations- oder Umgebungs-Flags allein können keine Isolation herstellen. Dienst-Einstiegspunkte verifizieren ihr fixiertes Artefakt, bevor sie die Runtime importieren. Backend-Kandidaten verbleiben in der Prozessgruppe des Guardians; der Owner und die Anwendungsprozesse verbleiben in ihrem separaten Dienst.

Falls ein Backend abstürzt, stellt der Guardian es nur aus einem zertifizierten Checkpoint oder einer aufgezeichneten unterbrochenen Aktivierung wieder her. Falls der Guardian abstürzt, startet das OS ihn neu und es gelten dieselben Eigentümerschaftsprüfungen. Recovery-Wiederholungsversuche verwenden ein begrenztes Backoff und bewahren den Grund auf, wenn der Zustand nicht nachgewiesen werden kann. `omnitron service status` liest Guardian-Diagnosen auch dann aus, wenn das Backend nicht verfügbar ist; private Dateien wie `execution/supervisor.log`, `supervisor-state.json` und `backend-startup.log` liefern die zugrunde liegenden Nachweise. Ein aktives, nicht verifiziertes Backend wird niemals automatisch dupliziert oder beendet.

Der Owner-Dienst startet nach einem Absturz während desselben Host-Boots bewusst nicht neu. Einige klassische Anwendungen verwenden separate Prozessgruppen, sodass ein neuer Owner nicht davon ausgehen kann, dass alle Prozesse seines Vorgängers verschwunden sind. Ein dauerhafter Nachweis (Receipt) unterscheidet zwischen sauberem Shutdown, einem neuen Host-Boot und unsicherer Eigentümerschaft. Bereinigen Sie die überlebenden Prozesse vor der Owner-Recovery; das bloße Ändern des Nachweises ist kein Abgleich. Ein reguläres `omnitron down` stoppt sowohl Dienste als auch Anwendungen, und `omnitron up` startet sie wieder. Reine Backend-OS-Neustarts behalten Anwendungen bei, sofern ein zertifizierter Checkpoint verfügbar ist.

Führen Sie die Vorbereitung für den System-Scope als nicht-root-Instanzeigentümer mit `omnitron service install --scope system --prepare` durch und lassen Sie anschließend einen Administrator die überprüften Unit-Dateien unter den gemeldeten Pfaden installieren. System-Units benennen dieses Konto explizit. Bereiten Sie die Anwendungs-Runtime nicht als root vor und kopieren Sie keine Secrets in Unit-Umgebungsdirektiven. Der private Überwachungsdatensatz behält die erforderlichen Runtime-Umgebungswerte bei; Unit-Definitionen enthalten nur den Instanzpfad.

### Migration eines bestehenden Linux-Knotens {#migrating-an-existing-linux-node}

Ein gekoppelter Daemon besitzt seine Anwendungsprozesse. Sein erster Übergang zu unabhängigen Systemdiensten erfordert einen kontrollierten Neustart der Anwendungen. Nachfolgende **Backend**-Austausche behalten den Owner, die Anwendungs-PIDs und die Bindungen der Runtime-Abhängigkeiten bei. Der Austausch des Owners selbst erfordert weiterhin ein Wartungsfenster.

Bereiten Sie eine versiegelte Kopie mithilfe der Node-Programmdatei und der installierten Abhängigkeiten dieses Knotens vor. Validieren Sie vor jedem Stopp die Anwendungs-Bootstrap-Reader, den betrieblichen Health-Zustand, die Berechtigungen privater Sockets, die native Supervisor-Identität und die gespeicherte Umgebung. Sichern Sie die alte Konfiguration, Unit-Definitionen, Projektregistrierungen und Online-SQLite-Backups; bereiten Sie die neuen Owner-/Backend-Units sowie ein konkretes Rollback-Verfahren parallel zur laufenden Installation vor.

Ein Owner-Austausch erfordert außerdem Kaltstart-Recovery-Prüfungen für Anwendungen in beide
Richtungen. Führen Sie die reguläre Release-Admission gegen die tatsächlichen Projektregistrierungen,
Konfigurationseingaben und ausgewählten Archive für den Kandidaten und das
Rollback aus. Ein beibehaltenes Launch-Handle einer laufenden Anwendung beweist nicht, dass ein
neuer Owner deren Release laden kann, nachdem sich diese Eingaben geändert haben. Erfolgreiche Backend-Handoff-Prüfungen
allein qualifizieren diese Recovery nicht. Beheben Sie Deklarations-Drift
vor dem Wartungsfenster; umgehen Sie während der Recovery niemals die Digest-Verifizierung.

Bootstrap-Kindprozesse und -Pools verwenden das deklarierte `cwd` der Anwendung und fallen
andernfalls auf deren Projektverzeichnis zurück. Persistente Dateien gehören dorthin oder in ein explizit
konfiguriertes Datenverzeichnis, niemals in die versiegelte Owner-Runtime. Validieren Sie diese
Grenze mit echten Kindprozessen; ein unveränderter Paket-Hash rechtfertigt keine
unerwarteten Schreibvorgänge in einen installierten Runtime-Verzeichnisbaum.

Behalten Sie das bestehende Instanzkonto, das Home-Verzeichnis und die Bindungen der Anwendungsabhängigkeiten bei. Die Umstellung einer root-eigenen Legacy-Installation auf ein anderes Konto ist eine separate Migration: Sie kann Anwendungsdateien, Zugangsdaten und den Containerzugriff beeinträchtigen. Der automatische `service install --prepare`-Ablauf erfordert für neue Systeminstallationen weiterhin ein Nicht-Root-Konto. Eine vom Administrator geprüfte Migration einer bestehenden root-eigenen Instanz muss diese Identität und die privaten Control-Pfade explizit beibehalten; sie autorisiert weder einen zweiten Daemon noch gemeinsam genutzte Sockets.

Deaktivieren Sie während des genehmigten Wartungsfensters das File-Watching, stoppen Sie Anwendungen kontrolliert, verifizieren Sie, dass deren Prozesse beendet wurden, und legen Sie anschließend den alten Daemon still. Aktivieren Sie die residente Ausführung, wählen Sie die versiegelte Runtime aus und installieren Sie die beiden unabhängig überwachten Dienste. Starten Sie den Owner vor dem Backend. Bestätigen Sie den ursprünglichen Anwendungsbestand, den betrieblichen Health-Zustand, ein bereites Recovery-Zertifikat, getrennte native cgroups und eine zuverlässige Log-Zustellung, bevor Sie zum nächsten Knoten übergehen.

Planen Sie Prozessstart und fachliche Bereitschaft (Domain Readiness) getrennt. Ein Stream-Processor kann
online sein, während er ein vollständiges Beobachtungsfenster rekonstruiert; eine gesunde Verbindung
oder eine laufende PID ist kein Beleg dafür, dass seine Ausgaben nutzbar sind. Bemessen Sie das Akzeptanzbudget
anhand der realen Datenanforderungen, der Startlatenz und der Abtastkadenz des Workloads.
Beispielsweise kann ein fünfminütiges Eingabefenster an der Fenstergrenze eine weitere volle Minute
erfordern. Ein generisches vierminütiges Health-Timeout würde ein unnötiges
Rollback erzwingen und eine zweite Lücke in dieser Eingabe erzeugen.

Erfassen Sie die letzte ausstehende Prüfung, ihren Grund und die verstrichene Wartezeit. Eine spätere
erfolgreiche Verbindung ersetzt in der Diagnose einen früheren Socket-Fehler; melden Sie
diesen veralteten Fehler nicht, wenn die fachliche Gesundheit (Domain Health) der eigentliche Blocker ist. Bewahren Sie das
ursprüngliche Health-Ergebnis auf und halten Sie abhängige Ausgaben zurück, bis die Prüfung bestanden ist. Fingieren Sie niemals
Vollständigkeit, spielen Sie keine verpasste Prognose erneut ein und starten Sie einen gesunden
Collector nicht wiederholt neu, um eine Datenfenster-Warnung zu beseitigen. Beziehen Sie dieselben Bereitschaftsanforderungen
in die Rollback-Verifizierung ein. Wenn die Wiederherstellung der Runtime erfolgreich war, die Datenbereitschaft
jedoch noch aussteht, melden Sie diese Zustände getrennt und verifizieren Sie die Recovery, bevor Sie das
Wartungsprotokoll schließen.

Ein Rollback stellt die Dienst-Eigentümerschaft, die Konfiguration und die beibehaltene Runtime wieder her. Es muss zunächst nachweisen, dass der neue Owner und seine Anwendungsprozesse gestoppt wurden. Behalten Sie neu geschriebene Logs, Replikationsbestätigungen und Anwendungsdaten bei: Spielen Sie keinen SQLite-Snapshot aus der Zeit vor dem Übergang darüber ein. Bewahren Sie die Runtime- und Ausführungsjournale des fehlgeschlagenen Übergangs für die Diagnose auf.

Das Remote-Anwendungs-Deployment erkennt ein etabliertes, versiegeltes verwaltetes Backend anhand seiner ausgewählten Runtime, des nativen Guardian-Elternprozesses und getrennter Owner-/Backend-cgroups. Eine veraltete Auswahl oder ein nicht passender Prozess wird abgelehnt. Der gekoppelte `fleet upgrade`-Workflow lehnt einen unabhängig überwachten Knoten ab, bevor irgendeine Anwendung gestoppt oder neu gebunden wird. Verwenden Sie `fleet rollout` für registrierte entfernte verwaltete Backends und `backend upgrade <sealed-runtime>/packages/0/dist` für den lokalen Supervisor. Behalten Sie Framework-Bundles bei, die noch von Anwendungen referenziert werden.

## Prüfsummen-Metadaten für bestehende Migrationen {#checksum-metadata-on-existing-migrations}

Das Hinzufügen einer deklarierten Prüfsumme zu einer bestehenden prozeduralen Migration ändert deren Schema-Operation nicht. Die gemeinsame Kompatibilitätsprüfung, die bei der kalten Auswahl und beim Backend-Austausch verwendet wird, lässt diese Änderung nur dann zu, wenn alle Migrationsdateien und -ordner unverändert sind und die ausführbare Syntax der Registry nach dem Entfernen dieser literalen Prüfsummen-Eigenschaften identisch ist. Namen, Reihenfolge, importierte `up`/`down`-Bindings und SQL-Migrationsreferenzen müssen unverändert bleiben. Dynamische Einträge, geänderte Funktionsrümpfe, Hooks, zusätzliche Anweisungen und das Ersetzen einer bereits deklarierten Prüfsumme werden abgelehnt. Die Inspektion parst die Registries, ohne sie zu importieren oder Migrationscode auszuführen.

Ein älterer Guardian vergleicht die vollständige Registry noch Byte für Byte. Die Kandidaten-CLI erläutert diese Einschränkung, bevor irgendetwas geleert (gedraint) wird. Verwenden Sie den [bestehenden Guardian-Übergang](#updating-the-guardian), um einen Guardian mit `migrationChecksumMetadata: 1` zu installieren, wobei das ausgewählte Backend, der Execution Owner und die Anwendungsprozesse erhalten bleiben. Wiederholen Sie anschließend `backend upgrade --check` und den geprüften Backend-Übergang. Dies erfordert keinen Austausch des Execution Owners; andere Änderungen an den Fähigkeiten des Owners bleiben ein separater Wartungsvorgang.

Durch diese Kompatibilitätsprüfung werden keine Zeilen der Migrationshistorie umgeschrieben oder übernommen. Historische Null-Prüfsummen bleiben unbekannt, einschließlich ihrer ursprünglichen Ausführungszeiten. Ein Rollback auf eine ältere Registry kann Prüfsummendeklarationen entfernen, entfernt jedoch niemals aufgezeichnete Prüfsummen aus der Datenbank. Diese ältere Runtime ist möglicherweise nicht in der Lage, diese Deklarationen zu verifizieren; sie darf nicht als neuer Integritätsnachweis gemeldet werden. Geändertes SQL bzw. ein geändertes Schema erfordert weiterhin den unten beschriebenen separaten Schema-Plan.

## Kompatible Schema-Erweiterung {#compatible-schema-expansion}

Schema-Änderungen und Backend-Austausch sind getrennte Vorgänge. `omnitron backend schema prepare` liest die Datenbank des laufenden Masters und speichert einen privaten Plan; `omnitron backend schema apply` wendet diesen Plan unter demselben Kysera-Advisory-Lock wie normale Omnitron-Migrationen an oder setzt ihn fort.

Falls der aktive Launcher älter als diese Befehle ist, rufen Sie den verifizierten Kandidaten direkt auf: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Die bloße Installation eines Artefakts wählt es noch nicht aus und aktualisiert den laufenden Launcher nicht. Nach erfolgreicher Backend-Aktivierung verwendet der stabile Launcher das ausgewählte Release.

Aktivieren Sie vor der Vorbereitung eine Kompatibilitätsbrücke, die das Schema-Erweiterungsprotokoll 1 unterstützt und dabei die bestehende Migrations-Registry beibehält. Bei eigenständigen Diensten aktualisieren Sie den Guardian auf ein Release, das Schema-Pläne versteht. Beide Schritte erhalten den Execution Owner und die Anwendungsprozesse. Ein Legacy-Backend ohne das Kompatibilitätsprotokoll wird abgelehnt.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Die Vorbereitung installiert den versiegelten Kandidaten, ohne ihn als Backend auszuwählen oder auszuführen. Ab Omnitron 0.4.13 verwendet sie dieselbe aktuelle Ownership-Prüfung wie das Backend-Handoff: Ein bekanntes, lokal geführtes Backup darf weiterlaufen, während die Datenbank inspiziert wird. Diese Prüfung bricht weder das Backup ab noch zertifiziert sie die Wiederherstellung. Das Anwenden des Schemas erfordert weiterhin ein aktuelles Idle-Recovery-Zertifikat; allein durch die Vorbereitung wird kein DDL autorisiert. Der Plan identifiziert beide vollständigen Runtime-Hashes, die Instanz, die tatsächliche PostgreSQL-Datenbank- und Schema-Identität, unveränderte Migrationsrümpfe, die geordnete Registry, die exakten neuen Prüfsummen, die aktuelle Historie und den beibehaltenen Owner. Er enthält kein Datenbankpasswort. Nur Migrationen, die in der geprüften Richtlinie des Kandidaten ausdrücklich als abwärtskompatible Erweiterungen deklariert sind, kommen infrage. Ein neuer Dateiname allein reicht nicht aus. Die veröffentlichte Richtlinie für 0.4.13 deckt Replikationsquittungsergebnisse, Metrik-Historien, Cluster-Leases und nullable Pipeline-Zulassungsdatensätze ab. Jeder Kandidat deklariert seine unterstützten Erweiterungen in `schema-expansion-policy.ts`. Ein Runtime-Rollback behält additive Spalten und deren Daten bei. Es darf keine destruktive Down-Migration ausführen, um geprüfte Anfragen oder die Wiederherstellungshistorie zu löschen. Qualifizieren Sie die beibehaltene Rollback-Runtime gegen das erweiterte Schema und dessen öffentliche DTO-Projektion.

Apply überprüft die Live-Instanz und die Auswahl erneut. Es veröffentlicht die exakte Kompatibilitätsquittung dauerhaft, **bevor** DDL ausgeführt wird, und prüft die Historie anschließend erneut über die gesperrte Kysera-Verbindung. Die Erfassung von Datenbanksperren ist auf fünf Sekunden pro Sperre und einzelne Anweisungen auf sechzig Sekunden begrenzt; eine blockierte Datenbank erzeugt einen Fehler, keine unbegrenzte Schema-Wartezeit. Eine Unterbrechung des Koordinators kann einen genehmigten Plan hinterlassen: Führen Sie denselben `apply`-Befehl erneut aus. Bereits festgeschriebene (committete) Ergänzungen werden anhand ihrer aufgezeichneten Prüfsummen erkannt und nicht erneut ausgeführt. Unzusammenhängende Historienänderungen, Drift, fehlende Definitionen oder eine andere Datenbank stoppen den Vorgang.

Das Daemon-Journal speichert neue Inhaltsprüfsummen nun über Kyseras nullable Prüfsummenspalte. Bestehende Namen, Zeitstempel und unbekannte Legacy-Prüfsummen bleiben unverändert; dies attestiert ältere Quellen nicht rückwirkend. Eine schreibgeschützte Inspektion legt die Spalte niemals an. Während des Migrations-Setups fügt Kysera sie hinzu, während es seine bestehende Sperre hält. Das bereitgestellte Journal und die Sperridentität bleiben erhalten.

Eine Kompatibilitäts-Runtime akzeptiert zukünftige Migrationshistorie nur dann, wenn eine private Quittung zu ihrem eigenen unveränderlichen Artefakt, den ursprünglichen Migrationsrümpfen, der Datenbankidentität und jeder beobachteten zukünftigen Prüfsumme passt. Dies unterstützt auch einen Kaltstart, nachdem eine Migration festgeschrieben wurde, der Koordinator jedoch abstürzt, bevor er den Plan als abgeschlossen markieren kann. Unbekannte zukünftige Zeilen oder solche ohne Prüfsumme werden abgelehnt. Eine Kompatibilitäts-Runtime kann keine Migrationen zurückrollen, die sie nicht besitzt.

In Builds, die `d52ccdde` enthalten, fügt der Alarm **Linux storage degraded** die PostgreSQL-Migration `018_host_storage_alert` auf dem Master und die Migration `002_host_storage_alert` auf SQLite-Nodes hinzu. Betreiben Sie vor der Erweiterung ein kompatibles Backend, das lokal erzeugte Alarme von Ereignissen unterscheiden kann, die von einem authentifizierten Node empfangen wurden. Omnitron verifiziert den beibehaltenen Writer und den exakten Migrationsrumpf. Ein früheres Ereignis, dessen Ursprung nicht festgestellt werden kann, bleibt als unverifiziert in der Historie. Der Master bindet das neue Schema in seiner lokalen Quittung an beide versiegelten Runtimes. Ein SQLite-Node wendet seine Migration beim Start an und kann mit intakter lokaler Historie zu diesem kompatiblen Backend zurückkehren. [Host-Speicherdiagnose](./diagnostics.md#host-storage-health)

Um zur beibehaltenen Brücke zurückzukehren, verwenden Sie `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Das Schema bleibt erweitert. Sowohl Upgrade als auch Rollback validieren den angewendeten Plan und die Datenbank erneut; `--schema-plan` ist keine allgemeine Kompatibilitäts-Übersteuerung. Bewahren Sie den Plan, die Quittung, den Quittungsindex und beide versiegelten Releases so lange auf, wie ein Rollback erforderlich bleibt.

Ab Omnitron 0.4.13 kann eine gestoppte verwaltete Instanz eine installierte Runtime anhand derselben angewendeten Nachweise auswählen:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Die Datenbank wird über die private verwaltete Umgebung inspiziert. Das ursprüngliche Rollback-Binary bleibt fixiert (gepinnt); ein korrigierter Kandidat muss den vollständigen Master- und Node-Migrationsbaum des Ziels beibehalten. Die veröffentlichte Genehmigung, die Datenbankidentität, die Registry-Reihenfolge, die Prüfsummen und die Historie werden erneut validiert. Die Inspektion verwendet schreibgeschützte PostgreSQL-Sitzungen. Es sind weder DDL noch eine neue Genehmigung impliziert. Die normale Anforderung gestoppter Dienste und die Infrastrukturprüfung gelten weiterhin. Andere persistierte Formate, wie etwa ein geprüftes unbekanntes Backup, können ein älteres Backend unabhängig davon verbieten, selbst wenn dessen SQL-Schema kompatibel ist.

Nach einem Rollback auf Anwendungsebene kann das additive Schema bereits festgeschrieben sein. Bereiten Sie für einen korrigierten Kandidaten mit **identischen Migrationsdefinitionen** eine neue Bindung aus dem beibehaltenen, angewendeten Plan vor:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Die Vorbereitung verifiziert die ursprünglichen versiegelten Runtimes, die Datenbankidentität, die Registry-Reihenfolge, die Migrationsrümpfe, die Prüfsummen und die vollständige Ausführungshistorie. Sie behält die ursprüngliche Basislinie bei; unbekannte Legacy-Prüfsummen bleiben unbekannt. Das Anwenden der neuen Bindung übernimmt dieselbe Migrationssperre und führt kein DDL aus, wenn die geprüfte Erweiterung bereits abgeschlossen ist. Ein unvollständiger Plan muss zuerst fortgesetzt werden; eine neue Migration, eine geänderte Historie oder eine fremde Rollback-Runtime wird abgelehnt. Der ursprüngliche Plan und die Quittung bleiben für Audits und Rollbacks verfügbar.

Dieser Workflow deckt derzeit Master-PostgreSQL-Erweiterungen ab. Lokale Node-SQLite-Übergänge, destruktive Schema-Änderungen, Reihenfolgeänderungen und Bearbeitungen an bereitgestellten Migrationsrümpfen erfordern ein separates Rollout. Kein öffentlicher Console-Endpunkt kann Schema-Pläne oder lokale Artefakte ausführen.

## Guardian aktualisieren {#updating-the-guardian}

`omnitron backend guardian` verwaltet den Guardian unabhängig von der Backend-Auswahl und dem Execution-Owner. Für unterstützte Benutzerdienste sowie qualifizierte Linux-Systemdienste im Eigentum von root speichert `omnitron backend guardian prepare` einen Plan, und `omnitron backend guardian apply` wendet diesen an oder setzt ihn fort:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Übergeben Sie an `guardian prepare` das Stammverzeichnis der versiegelten Runtime, nicht deren Unterverzeichnis `packages/0/dist`. Dieses kompilierte Verzeichnis dient als Eingabe für `backend upgrade`; der Guardian-Installer löst seine eigenen Dateien über das Runtime-Manifest auf. Ein geprüfter Rollback verwendet jeweils das aufgezeichnete Artefakt jeder Rolle, wenn sich diese Releases unterscheiden.

Verwenden Sie eine Management-Runtime, die `--check` bereitstellt. Diese liest den vorbereiteten Plan und prüft das ausgewählte Backend, den Owner, das Inventar, ausstehende Operationen, die native Unit sowie die Linux-Stoppgrenze erneut, ohne den Übergang zu starten. Prüfen Sie vor der Freigabe `phase: prepared` und `checked: true`. Ein abgeschlossener Plan liefert seine frühere Quittung mit `checked: false` zurück, was keine erneute Bereitschaftsprüfung darstellt. Beim Anwenden werden die Prüfungen erneut unter dem Installations-Lease durchgeführt.

Nachdem Sie die aktuellen Nachweise geprüft haben, wenden Sie denselben Plan separat an.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Falls der installierte Launcher älter ist als diese Befehle, rufen Sie die `node`-Binärdatei des Kandidaten und `packages/0/dist/cli/omnitron.js` direkt auf. Die Vorbereitung verifiziert und installiert die versiegelte Management-Runtime, zeichnet die geladene Unit-Datei sowie die aktuellen Owner- und Anwendungsidentitäten auf und speichert einen privaten Plan. Sie stoppt keine Dienste. Der Datensatz enthält die ursprüngliche Supervisionskonfiguration und Unit für die Wiederherstellung; veröffentlichen Sie seinen Inhalt nicht.

Das aktive Backend liefert seinen öffentlichen Socket-Pfad über seinen authentifizierten privaten Steuerungsdienst. Das Auslesen dieser Konfiguration erfordert kein Wiederherstellungszertifikat. Mit `backupHandoffProtocol: 1` zeichnet der Plan außerdem exakt diejenigen lokal im Eigentum befindlichen Backup-Versuche auf, die der Übergang abbrechen darf. Die Vorbereitung und `--check` inspizieren diese Operationen lediglich. Wiederherstellungen, unbekannte Ergebnisse sowie Operationen ohne bestätigte lokale Eigentümerschaft bleiben Blocker.

Die Anwendung übergibt die geprüften Referenzen an das reguläre Backend-Handoff. Vor der Vorbereitung sowie erneut gegen den eingefrorenen Checkpoint vor dem Außerbetriebnehmen des alten Guardians validiert der Übergang das ausgewählte Backend-Artefakt und den Übernahmevertrag (Adoption Contract) erneut. Ein bereits abgeschlossener Versuch wird ohne erneute Ausführung beobachtet; ein neuer oder geänderter aktiver Versuch erfordert einen neuen Plan. Nachdem die freigegebenen Backups geordnet beendet wurden, holt das Backend seinen strikten Checkpoint ein und zeichnet eine Aktivierungsabsicht auf. Erst dann stoppt Omnitron den nativen OS-Job des Guardians, ersetzt dessen Unit und private Konfiguration und startet den neuen Guardian. Das bestehende Backend-Release wird mit einer frischen Controller-Epoche wiederhergestellt. Die Owner- und Anwendungsprozesse verbleiben in ihrem separaten Job. CLI- und Console-Anfragen pausieren, während die Backend-Steuerung wiederhergestellt wird.

Falls die Antwort der Vorbereitung verloren geht, verbleibt der Plan im Status `preparing` mit einem persistierten SHA-256-`prepareBinding`, das Plan-ID, Runtime-Hash, PID, Auswahlrevision, Controller-Grant und Konfigurations-Digests fest verankert (wird bei Abbruch gelöscht). Die Fortsetzung desselben Plans muss sein ursprüngliches Controller-Ticket und das passende Binding beobachten; sie wiederholt niemals eine unbestätigte Vorbereitung und leitet aus einer fehlenden Antwort niemals einen Erfolg ab.

Ein Pool kann einen Worker recyceln, während ein Plan auf die Prüfung wartet. Wenn die schreibgeschützte Prüfung ein geändertes Inventar vor dem Außerbetriebnehmen ablehnt, bereiten Sie einen neuen Plan vor und prüfen Sie dessen neue PID- und Inventarnachweise. Bewahren Sie die alte Quittung auf. Eine Änderung nach Beginn des Übergangs erfordert die Inspektion der ursprünglichen Phase und des Checkpoints.

Der Plan ist fortsetzbar: Führen Sie nach einer Unterbrechung des Koordinators denselben `apply`-Befehl erneut aus. Er lehnt geänderte Units, einen anderen Owner, ein geändertes Anwendungsinventar oder eine widersprüchliche Aktivierung ab. Ein abgeschlossener Plan gibt seine ursprüngliche Quittung zurück, ohne einen weiteren Prozess zu starten; verwenden Sie `omnitron backend status` für den aktuellen Zustand. Um zu einem früheren Guardian zurückzukehren, bereiten Sie einen neuen Plan für dessen aufbewahrte versiegelte Runtime vor. Es wird keine Datenbankmigration durchgeführt, und die Kompatibilitätsprüfungen für Backend-Kandidaten bleiben wirksam.

Der Guardian-Austausch unterstützt Benutzerdienste unter launchd/systemd sowie Linux-Systemdienste im Eigentum von root mit einer geladenen, unabhängig stoppbaren Unit. Im System-Scope prüft die Vorbereitung die installierte Unit, deren ausführbare Datei, Stopp-Propagierung, Hooks und Drop-ins. Die Anwendung prüft diese Eigenschaften erneut und bewahrt das Konto, die Umgebung sowie das Arbeitsverzeichnis der Unit. Bereiten Sie für Installationen, die vor dem abgesicherten Flotten-Handoff entstanden sind, einen separaten Guardian-Plan vor und prüfen Sie ihn. Die Aktualisierung der Runtime des Execution-Owners erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Unter Linux darf die gesamte Guardian-cgroup ausschließlich den aufgezeichneten Guardian und das Backend enthalten, ohne belegte untergeordnete Gruppen. Eine Ablehnung meldet die relative Gruppe sowie die erwarteten/beobachteten PIDs getrennt von einem eingefrorenen oder mehrdeutigen Gruppenzustand. Eine Zustandsprüfung kann kurzzeitig einen weiteren Prozess in der Root-Gruppe starten. Während der Vorbereitung kann Omnitron bis zu 1,5 Sekunden zwischen vollständigen Prüfungen warten, wenn beide ursprünglichen Prozesse vorhanden sind. Es verifiziert dieselben Prozesslebensdauern und akzeptiert den Plan erst, nachdem der zusätzliche Prozess beendet wurde. Bleibt die Ablehnung bestehen, inspizieren Sie die gemeldeten PIDs. Ein fehlender Prozess, ein belegter Nachkomme oder ein mehrdeutiger Gruppenzustand lässt die Prüfung fehlschlagen. Prüfung und Anwendung überprüfen den aktuellen Scope sofort, einschließlich der Prüfung vor dem Stoppen der Unit.

Der Kernel definiert `cgroup.procs` als ungeordnete Prozessmenge und kann während eines Lesevorgangs eine PID doppelt ausgeben. Der Reader normalisiert die Reihenfolge sowie wiederholte Einträge, behält jedoch die strikte Ablehnung zusätzlicher oder fehlender Prozesse bei. Prozesslebensdauern, Identitäten ausführbarer Dateien und cgroup-Zugehörigkeit werden zweimal unabhängig voneinander geprüft; die Normalisierung setzt diese Prüfungen nicht außer Kraft. Siehe die [Linux-cgroup-v2-Schnittstelle](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Der Wiederherstellungs-Checkpoint-Monitor wiederholt einen ausgelasteten Snapshot einmal nach 250 ms. Dadurch wird vermieden, dass ein kurzer Metrik-Drain wiederholt in derselben Phase einer gemeinsamen Fünf-Sekunden-Periode abgetastet wird. Ein beschäftigter Owner wird niemals zertifiziert: Controller-Generation, laufende Operationen und Eigentümer-Revision müssen weiterhin übereinstimmen. Ein dauerhaft beschäftigter Zustand bleibt `pending`, und das Stoppen des Monitors bricht den geplanten Wiederholungsversuch ab.

## Grenzen beim Herunterfahren des Owners {#owner-shutdown-boundaries}

Ein Owner-Update ist ein von einem Backend-Handoff getrennter Wartungsvorgang. Fahren Sie die Anwendungen über den privaten Owner-Steuerungsdienst geordnet herunter (Drain), verifizieren Sie, dass deren PIDs beendet wurden, fordern Sie das geordnete Herunterfahren des Owners an und warten Sie auf dessen dauerhaft gespeicherte saubere Quittung, bevor Sie den nativen Dienst entladen oder ersetzen. Eine Zeitüberschreitung ist ein fehlgeschlagener Übergang; starten Sie keinen zweiten Owner und fahren Sie nicht mit dem nächsten Host fort.

Neue systemd-Owner-Units verwenden `SendSIGKILL=no` und behalten dabei ihre cgroup sowie `Restart=no` bei. Eine Stopp-Zeitüberschreitung belässt ungelöste Prozesse für eine explizite Wiederherstellung; sie autorisiert kein erzwungenes Beenden. Bereits installierte Units behalten ihre alten Einstellungen bis zu einem geprüften Unit-Update. launchd behält sein endliches OS-Timeout bei: Schließen Sie das private geordnete Herunterfahren ab, bevor Sie dessen Job entladen, anstatt ein unbegrenztes System-Shutdown-Timeout zu setzen.

Der Owner protokolliert die Phasen des Herunterfahrens (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Fehler beim Stoppen von Anwendungen überspringen nicht den abschließenden Beendigungsversuch des Prozessmanagers. Jeder fehlgeschlagene Schritt beim Stoppen einer Anwendung, beim Manager-Drain, bei der Beendigung oder bei der Persistierung verhindert eine saubere Quittung; wiederholte Shutdown-Aufrufe behalten dieses fehlgeschlagene Ergebnis bei. Native PID-Lebensdauern und leere Prozessgruppen müssen weiterhin unabhängig verifiziert werden. Das öffentliche `stopAll` für Anwendungen lässt den Manager nutzbar; nur der Owner/Lifecycle führt sein endgültiges Herunterfahren aus. Bewahren Sie eine unsaubere Quittung und das native Journal auf. Die Wiederherstellung erfordert Nachweise über die aufgezeichnete Lebensdauer des Owners, das gestoppte Anwendungsinventar und leere OS-Prozessgruppen; das alleinige Ändern einer Quittung ist niemals ein Nachweis. Bewahren Sie diese Belege und die ursprüngliche Quittung auf, wenn Sie eine explizite Bereinigung (Reconciliation) protokollieren.

Die explizite Absturzbereinigung (Crash Reconciliation) unterstützt launchd unter macOS sowie systemd-Systemdienste unter Linux. Die CLI versiegelt die native Beobachtung vor einem separat genehmigten Drain und verifiziert sie vor der Ausstellung einer einmaligen Bestätigung erneut. Die Vorbereitung erfordert den Nachweis, dass alle aufgezeichneten früheren Owner-Identitäten nicht mehr existieren und kein aktiver Owner-Socket vorhanden ist. Ein noch laufendes Backend bzw. ein Guardian und dessen Socket verbleiben im versiegelten Inventar; sie verhindern nicht die Vorbereitung eines prüfbaren Plans. Sie müssen jedoch zusammen mit allen aufgezeichneten Anwendungsprozessen und Sockets vor der Bestätigung gestoppt werden. Die Vorbereitung autorisiert niemals einen Drain und startet keinen neuen Owner. Der Ersatz-Owner prüft dieselben Nachweise unter einer Kernel-Sperre mit vererbtem Deskriptor (`lockf` unter macOS, `flock` unter Linux). Beim Beenden des Hilfsprozesses bleibt die Sperre durch Node gehalten; beim Tod des Prozesses wird sie ohne Löschen verwaister Lock-Dateien freigegeben. Die ursprüngliche unsaubere Quittung bleibt erhalten, und ein dauerhaft gespeicherter Verbrauchsnachweis verhindert eine Wiederholung über eine unterbrochene Veröffentlichung der Bestätigung hinweg.

macOS-Nachweise binden die launchd-Domäne und die Boot-Session-UUID, PID-Erstellungsidentitäten, beobachtete Nachkommenprozesse, beibehaltene Prozessgruppen sowie Unix-Sockets im Ausführungsverzeichnis. Dies schließt Nicht-Node-Worker ein. Die Host- und Prozesslebensdauer-Fences teilen sich die stabile `kern.bootsessionuuid`; eine Änderung des älteren `kern.boottime`-Texts ist niemals ein Beweis für einen Neustart. Eine unsaubere Legacy-Quittung wird aufbewahrt und kann nur durch eine explizite versiegelte Bereinigung an die aktuelle UUID gebunden werden. Saubere Legacy-Shutdown-Quittungen bleiben für den regulären Start gültig; die Log-Zusammenführung behält unvergleichbare aktive Legacy-Schreiber bei. Prozesserstellungszeiten werden in UTC über einen gemeinsamen Identitätsvertrag für Log-Wiederherstellung, native Owner-Nachweise und Rollout-Koordination erfasst. Eine ältere Lokalzeit-Identität bleibt mehrdeutig, solange ihre PID lebt; eine Änderung der Zeitzone des Beobachters kann weder den Prozesstod beweisen noch einen Update-Fence freigeben. Neue macOS-Wiederherstellungspläne verwenden Protokoll 2, sodass ältere Wiederherstellungswerkzeuge diese ablehnen, anstatt die UTC-Identität fehlzuinterpretieren. Verwenden Sie für einen solchen Plan das aktuelle Wiederherstellungswerkzeug und den aktuellen Owner; ein Legacy-Owner erfordert ein separat geprüftes kompatibles Wiederherstellungsverfahren. Rollout-Journale behalten ein leeres (null) Legacy-Erstellungsfeld neben der kanonischen Lebensdauer bei, sodass ältere Backends während eines Rollbacks konservativ einen aktiven Schreiber beibehalten. Anders als Linux-cgroups können Prozessgruppen keinen nicht aufgezeichneten Prozess aufdecken, der sich vor der Beobachtung abgekoppelt und neu zugeordnet hat. Stellen Sie die vollständige aufgezeichnete Kohorte bereit und prüfen Sie den Drain unabhängig; unvollständige native Beobachtungen lehnen die Wiederherstellung ab. Die Wiederherstellung sendet niemals Signale an Prozesse und übernimmt niemals deren Handles. Siehe das [CLI-Wiederherstellungsverfahren](./cli.md#recover-after-an-execution-owner-crash).

## Log-Routing des Owners ändern {#changing-owner-log-routing}

Eine von aktuellem Omnitron generierte launchd-Unit behält strukturiertes stdout zusammen mit stderr bei; systemd verwendet das native Journal. Siehe [Owner- und Supervisor-Journale](./observability.md#owner-and-supervisor-journals) für Pfade und Aufbewahrungsgrenzen. Zuvor generierte launchd-Units können noch `StandardOutPath=/dev/null` enthalten.

Behalten Sie für eine reine Protokollierungskorrektur exakt dieselbe Owner-Runtime, Node-Binärdatei, Argumente, Umgebung und Neustartrichtlinie bei. Sichern Sie die installierte Unit und ändern Sie ausschließlich das stdout-Ziel. Bereiten Sie den Rollback vor dem Entladen des Jobs vor: Das bloße Ändern einer plist-Datei auf der Festplatte korrigiert das stdout des laufenden Owners nicht. Stoppen Sie Backend und Owner geordnet, verifizieren Sie die saubere Shutdown-Quittung des Owners, laden Sie den korrigierten Job neu und stellen Sie anschließend das Backend sowie das exakte Anwendungsinventar wieder her. Bestätigen Sie, dass neue JSON-Datensätze und stderr das Ziel erreichen. Falls der Start oder die Anwendungsintegrität fehlschlägt, stoppen Sie die Kandidaten-Jobs geordnet und laden Sie die gesicherte Unit mit derselben festgeschriebenen Runtime neu. Bewahren Sie Datenbanken und Experimentdaten auf; stellen Sie keinen veralteten Datenbank-Snapshot über neue Schreibvorgänge wieder her. Ein ungewisses Herunterfahren des Owners erfordert eine Bereinigung, keinen automatischen zweiten Owner.

## Langlebige RPC-Clients {#long-lived-rpc-clients}

Das Backend verbindet sich auch nach einem unterbrochenen privaten Socket erneut mit dem residenten Execution Owner. Bei jeder Verbindung werden Socket-Eigentümerschaft und -Berechtigungen erneut geprüft und anschließend die Owner-Identität verifiziert, bevor zurückgehaltene Event-Cursor, Bestätigungen oder Mutationen gesendet werden. Ein anderer Owner wird niemals automatisch übernommen. Das Observation-Polling verwendet einen eigenen Transport mit einer Request-Deadline von vier Sekunden; eine langsame Monitoring-Anfrage kann weder verwaiste Polls ansammeln noch einen lang laufenden Anwendungsvorgang unterbrechen. Ein Bestätigungsfehler löst eine von einem Observation-Fehler getrennte Diagnose aus. Beide lösen sich auf, sobald der entsprechende Vorgang erfolgreich abgeschlossen wurde.

Gleichzeitige Observation-Anfragen teilen sich denselben ausstehenden Vorgang. Beim Aktivieren der Wiedergabe (Replay) wird auf diesen Vorgang – einschließlich Persistierung und Bestätigung – gewartet, statt vorzeitig zurückzukehren, weil bereits ein periodischer Poll läuft. Ein fehlgeschlagener Schreibvorgang oder eine fehlgeschlagene Bestätigung hinterlässt weiterhin Datensätze im Owner-Journal und löst die Zustellungsdiagnose aus; der Abschluss einer Observation allein ist noch kein Beleg für eine dauerhafte Zustellung.

Die von `createDaemonClient()` zurückgegebenen Clients sowie der Fleet-TCP-Client verbinden sich nach einer Trennung des Backends beim nächsten Aufruf erneut. Mit `client.service(name)` abgerufene Service-Handles bleiben nutzbar: Jeder Aufruf löst den Service über die aktuelle Verbindung auf. Netron ist weiterhin für Discovery, Serialisierung, Remote Properties und Stream-Transport zuständig.

Wiederholte oder gleichzeitige `Netron.connect(address)`-Aufrufe teilen sich einen persistenten Peer auf dieser Instanz. Eine explizite Ersetzung bricht eine veraltete geplante Wiederverbindung ab. Getrennte Principals oder unabhängig verwaltete Verbindungen erfordern separate Netron-Instanzen mit eindeutigen IDs.

Binäre Transport-Handshakes haben eine begrenzte Lebensdauer. Ein Disconnect weist eine unvollendete Verbindung sofort ab; das Stoppen von Netron bricht ausstehende Handshakes und Reconnect-Timer ab. Ein verspäteter Disconnect einer vorherigen Verbindung kann keinen Ersatz-Peer mit derselben Identität entfernen.

Ein Aufruf, der bei Verbindungsabbruch bereits gesendet wurde, wird sofort mit `TransportLostError` einschließlich seiner `pendingPacketId` zurückgewiesen. Dies stellt ein unbekanntes Ergebnis dar, keinen Request-Timeout. **Er wird niemals automatisch wiederholt:** Eine fehlende Antwort beweist nicht, dass eine Mutation nicht festgeschrieben (committed) wurde. Prüfen Sie die Operations-ID oder den aktuellen Zustand, bevor Sie entscheiden, ob erneut gesendet werden soll. Live-Streams und Referenzen, die der alten Verbindung gehörten, müssen von ihrem Consumer neu geöffnet werden.

Während einer geordneten Übergabe erhalten neue Anfragen und Tasks eine explizite `SHUTTING_DOWN`-Zurückweisung, während bereits angenommene Aufgaben abgearbeitet werden. Ein erzwungener Verbindungsabbruch kann dennoch dazu führen, dass eine Antwort nicht mehr verfügbar ist. Die persistierte Zustellung von Logs und Metriken verwendet ein separates Protokoll: Journale/Outboxen behalten die ursprünglichen IDs bei, bis ein Datenbank-Commit bestätigt ist, sodass verlorene Bestätigungen sicher erneut wiedergegeben werden können. Siehe [Erfassung, Persistenz und Wiedergabe](./observability.md#capture-persistence-and-replay). Generische RPC-Aufrufe, Live-Streams und beliebige Event-Handler erhalten durch eine Transport-Wiederverbindung keine dauerhafte Zustellung.

Aktualisieren Sie langlebige Consumer auf diesen Client, bevor Sie sich auf die Backend-Ersetzung verlassen. Eine Aktualisierung des Backends kann keinen Client-Code ersetzen, der bereits in einem anderen Prozess geladen ist; ältere Consumer, die einen rohen Service-Proxy vorhalten, benötigen einen separaten kontrollierten Neustart mit der aktualisierten Abhängigkeit. Pinnen Sie diese Abhängigkeit unabhängig vom Backend, insbesondere bei Anwendungen mit registrierten Runtime-Integritätsprüfungen.

## Kurzlebige Socket-Prüfungen {#short-lived-socket-probes}

Titan PM prüft alte Unix-Socket-Dateien, bevor ein Entfernen in Betracht gezogen wird. Eine aktive Verbindung bleibt bis zum ersten Server-Greeting, bis EOF oder bis zu einer begrenzten Frist von 250 ms geöffnet; nur ein explizites `ECONNREFUSED` auf einem alten, nicht beanspruchten Pfad erlaubt das Entfernen. Dadurch wird ein sofortiges Schließen vermieden, bevor eine beibehaltene Anwendung während des Backend-Starts ihr Greeting sendet.

Netron bricht zudem ein noch nicht gesendetes Greeting ab, wenn die Verbindung geschlossen wird, und überwacht das Schreibergebnis. Ein erwartetes Schließen vor dem Handshake ist ein Debug-Ereignis; ein Schreibfehler bei geöffneter Verbindung ist ein Fehler mit `connectionId`, Transport und `phase: handshake`. Unterdrücken Sie nicht sämtliche Transport-Schreibfehler: Ein fehlgeschlagener Anwendungs-RPC erfordert eine eigene Zustellungsbewertung.

## Unterbrochener Vorgang {#interrupted-operation}

Prüfen Sie den Fehler des ursprünglichen Befehls und das private Execution-Verzeichnis, bevor Sie Maßnahmen ergreifen. Geben Sie Checkpoint-Inhalte niemals aus und veröffentlichen Sie sie nicht: Sie enthalten aufgelöste Konfigurationen und Umgebungsvariablen.

| Zustand | Maßnahme |
| --- | --- |
| Schreibgeschützter Status benötigt, während öffentlicher RPC nicht erreichbar ist | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` meldet Phase, `previousAdoptionChecked` und `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` oder `unconfirmed`), ohne den Zustand zu verändern |
| Vorbereitet, ursprüngliches Backend ist noch nicht abgetreten | `omnitron backend abort /absolute/private/handoff-ID.json` nimmt es wieder auf |
| Backend abgetreten oder Kandidat fehlgeschlagen; kein Backend aktiv | `omnitron backend recover /absolute/private/handoff-ID.json` stellt das vorherige Artefakt mit einer neuen Epoche wieder her |
| Nachfolger ist bereit, aber die Veröffentlichung der Auswahl wurde unterbrochen | `backend recover` validiert Artefakt, Owner, Epoche und Inventar und bestätigt anschließend diesen bestehenden Prozess |
| Verwalteter macOS-Benutzer-`prepared`-Hold, nachdem die wiederhergestellte Quelle `ready` veröffentlicht hat und beendet wurde | `omnitron --json backend recover --certified-source --check`, anschließend `--review <sha256>`, um den unbestätigten Hold zu archivieren und die Fortsetzung mit demselben Release zu autorisieren |
| Backend-Markierung gehört zu einem unbeteiligten aktiven Prozess oder zum ursprünglichen aktiven Backend | Die Wiederherstellung verweigert die Übernahme; prüfen Sie den Prozess oder brechen Sie eine noch nicht abgetretene Vorbereitung ab |
| Owner beendet, Inventar geändert oder Checkpoint veraltet | Automatische Wiederherstellung wird verweigert; gleichen Sie den tatsächlichen Anwendungszustand ab, bevor Sie Wartungsarbeiten planen |
| Journal-Commit ist ungewiss | Die Wiederherstellung liest den dauerhaften Grant, bevor sie eine weitere Epoche vorbereitet |

Wiederherstellungs-Checkpoints beschreiben eine bestimmte Ersetzung und keine fortlaufend aktualisierte Sicherung des Projektzustands. Sie dürfen nach unabhängigen Konfigurations- oder Anwendungsänderungen nicht erneut wiedergegeben werden.

Bei verwalteten macOS-Benutzerinstallationen, bei denen sich das vorherige Backend beendet hat, während der Owner im Zustand `prepared` verblieb, erfordert die Prepared-Source-Wiederherstellung einen Ersatz-Guardian, der `preparedSourceRecoveryProtocol: 1` ankündigt. Die Guardian-Ersetzung verifiziert zwischen `bootout` und `bootstrap` sowohl die beendete PID als auch die entladene launchd-Supervision und zeichnet vor `bootstrap` den Zustand `started` auf, sodass das Fortsetzen eines unterbrochenen Schritts niemals doppelte `bootout`- oder `bootstrap`-Aufrufe ausführt. Bei einem dauerhaften Hold storniert der Guardian ausschließlich das exakte ursprüngliche, noch nicht festgeschriebene Ticket und fordert mit seiner persistierten `controllerId` ein Ersatzticket an, statt eine verlorene Bestätigung erneut zu versuchen.

Bei der Überprüfung wiederhergestellter Infrastruktur im Rahmen eines `preparedSource`-Handoffs darf eine eingefrorene, in den Timeout gelaufene Docker-Health-Probe (`exitCode: -1`) nur dann durch eine spätere erfolgreiche Probe (`exitCode: 0`) abgelöst werden, wenn Container-ID, `startedAt`, der Running-/Healthy-Zustand sowie streng aufsteigende Zeitstempel übereinstimmen. `omnitron backend installation --recovery` trennt Umgebungsprüfungen von Writer-Prüfungen und meldet exakte `stateMismatch`-Kategorien (`readiness`, `probe-identity`, `probe-time`, `state` oder `missing`). Während einer Fortsetzung mit `--certified-source` ist eine Rotation des Worker-Pools nur zulässig, wenn Anwendungszugehörigkeit, Generationen, Watches und Worker-Anzahlen übereinstimmen und die Übernahme nativer Infrastruktur erneut verifiziert wird.

## Diagnose und Zugriff {#diagnostics-and-access}

`omnitron status --json` enthält `execution`; `omnitron backend status --json` meldet die Owner-PID/Identität, die Controller-Epoche, die Phase, das Alter der Observation sowie Blocker. Eine fehlende Owner-Verbindung macht den Anwendungszustand unbekannt. Das Backend schließt aus einem Ausfall des Steuerkanals nicht darauf, dass Anwendungen gestoppt wurden. `execution.connection` meldet `connected`, `unavailable` oder `owner-changed`, den Zeitstempel der letzten erfolgreichen Observation und einen konkreten Fehler. Eine Observation, die älter als fünf Sekunden ist, gilt als nicht verfügbar, noch bevor eine fehlgeschlagene Anfrage zurückkehrt. `omnitron backend status` nutzt den unabhängigen Control-Status-Endpunkt, falls das Anwendungsinventar nicht gelesen werden kann. Console Settings → General zeigt dieselben Verbindungsinformationen sowie die Guardian-PID der unabhängigen Supervision an; die Statusleiste kennzeichnet zurückgehaltene Anwendungszahlen als veraltet und prüft die Erreichbarkeit des Backends unabhängig.

Wenn sowohl der Owner als auch das Backend `df0cf685` enthalten, tauschen routinemäßige Status-Polls und Handoff-Prüfungen Prozessidentitäten, Health-Status und Event-Cursor aus. Eine Anfrage nach der jüngsten Ausgabe einer Anwendung liest deren Ende (Tail) bei Bedarf aus. Während eines Rolling Upgrades verwendet ein älterer Peer weiterhin das vollständige Inventar. Der reguläre Befehl `omnitron logs` liest weiterhin die erfassten Datensätze einschließlich der aufbewahrten Historie.

Der begrenzte Live-Observation-Puffer des Owners hält 10.000 Ereignisse vor. Er ist kein dauerhaftes Log-Archiv. Aktualisierte Owner-/Backend-Paare erfassen vollständige Anwendungsdatensätze in einem privaten SQLite-Journal und bestätigen exakte IDs und Inhalte erst nach Datenbank-Commit und Dateiprojektion. `capture: legacy-owner` kennzeichnet den älteren flüchtigen Pfad, dessen Live-Log-Nachrichten auf 4.096 Zeichen gekürzt sein können; ein reines Backend-Update kann dies nicht beheben. Unbestätigte Live-Observations können nach einer Ersetzung erneut wiedergegeben werden, und ein Pufferüberlauf bleibt als sichtbare Diagnose erhalten. Nutzen Sie den [Ingestion-Status](./observability.md#interpreting-diagnostics) und Replikationsbelege, um die dauerhafte Zustellung unabhängig vom Live-Puffer zu beurteilen.

Menschliche Viewer-, Operator- und Administrator-Rollen sowie die explizite Mesh-Observer-Identität können den Backend-Status lesen. Die Aktivierung von Artefakten erfordert den lokalen Administrator-Unix-Socket. HTTP-Administratoren können diese private Steueradresse nicht abrufen. Netron setzt die Methodenrichtlinie für die Identität des Aufrufers durch. Die lokale CLI verwendet die vom Betriebssystem autorisierte Administrator-Identität auf dem Unix-Socket. Die Console nutzt das angemeldete Konto über HTTP und WebSocket. Ausführbare Artefaktpfade werden ausschließlich über die lokale administrative Schnittstelle akzeptiert.

Die lokale Anwendungstopologie verbleibt im Owner. Öffentliche Backend-Transporte verbinden sich über ein Update hinweg erneut. Direkte externe Consumer von Anwendungsdiensten, die über den früheren Netron-Transport des Daemons bereitgestellt wurden, werden nicht automatisch an den Owner weitergeleitet; validieren Sie diese Integrationen, bevor Sie die residente Ausführung aktivieren.

`OMNITRON_HOME=/absolute/instance` wählt ein isoliertes Daemon-Zustandsverzeichnis für Tests oder eine separat konfigurierte Instanz aus. Console-Container erhalten einen instanzspezifischen Namen und ein Ownership-Label; die Standardinstanz behält `omnitron-nginx`. Ein Legacy-Container muss seine Eigentümerschaft über seinen Konfigurations-Mount nachweisen, bevor er ersetzt oder gestoppt werden kann. Das Herunterfahren einer Instanz ohne aktivierte Console entfernt niemals einen Console-Container. Anwendungspfade und Stack-Infrastruktur werden nicht neu zugeordnet; separate Listener und eine eigene Infrastrukturkonfiguration sind weiterhin erforderlich. Ändern Sie nicht die `HOME`-Variable der Shell, um einen Daemon zu isolieren.

## Eine Flotte verwalteter Backends aktualisieren {#upgrade-a-fleet-of-managed-backends}

Ein eigenständiger Controller kann ein Omnitron-Backend auf bis zu 128 registrierten Remote-Linux-Servern mit unabhängiger systemd-Überwachung verteilen und aktivieren. Alle Zielsysteme müssen über einen gepinnten SSH-Host-Schlüssel, einen fehlerfreien Execution-Owner und einen Guardian verfügen, der `kernelHandoff@1` ankündigt. Der Controller aktualisiert die Server in der angeforderten Reihenfolge und verifiziert jede Übergabe, bevor er den nächsten Server zur Aktivierung kontaktiert. Anwendungsprozesse verbleiben bei ihrem bestehenden Owner.

Die Flottenplanung führt auf jedem Node das reguläre `backend upgrade --check` des Kandidaten aus. CLI, Console und ein lokales Upgrade verwenden daher dieselben Owner-Verträge, denselben attestierten Datenbank-Scope und dieselben Regeln zur Migrationskompatibilität. Ein eigenständiger Worker prüft seine SQLite-Registry; ein Controller oder ein registrierter Worker prüft zusätzlich die PostgreSQL-Registry. Kompatible Prüfsummen-Metadaten erfordern einen Guardian, der diese verifizieren kann. Tatsächliche Schemaänderungen erfordern weiterhin den separaten Datenbankübergang; die Flotte wendet keine Migrationen an und umgeht keine Ablehnung durch den Guardian. Der Supervisor validiert beim Anwenden des geprüften Plans sowohl den Kandidaten als auch die Live-Identitäten erneut.

Qualifizieren Sie bei einem älteren Guardian dessen Übergang vor dem Wartungsfenster auf nativem Linux. Führen Sie die Repository-Fixture auf einem isolierten nativen Host aus oder nutzen Sie den Workflow **Qualify a managed backend handoff** mit den vollständigen Serving- und Kandidaten-Commits sowie der exakten Ziel-Node-Version. Für die Qualifizierung aus verifizierten lokalen Quellen sind weder GitHub noch eine npm-Veröffentlichung erforderlich. Das Ergebnis muss die exakt getesteten Artefakte und Runtime-Rollen ausweisen; ein reiner Container-Test qualifiziert keine native Service-Überwachung. Der Test startet eine Anwendung, ersetzt den Guardian, verifiziert die Owner-Identität und erprobt ein Backend-Update sowie ein Rollback, während Anwendungsanfragen und Logs geprüft werden.
Das vollständige native Szenario aktualisiert zuerst den Guardian und verifiziert anschließend unter diesem Guardian den Backend-Austausch sowie das Rollback, die Absturzwiederherstellung und das Guardian-Rollback bei unterbrochenem Koordinator. Das separate Szenario `--backend-only` behält den ursprünglichen Guardian bewusst bei und qualifiziert nur diesen engeren Vorgang.

Dieselbe native Fixture qualifiziert mit `--owner-roundtrip` auch den Austausch des Execution-Owners. Sie verifiziert, dass der geprüfte Footprint exakt seine private Counter-Anwendung und keine im Besitz befindlichen Container enthält, und nutzt dann den regulären Digest-gebundenen Stack-Stopp. Derselbe Vorgang funktioniert mit dem beibehaltenen alten Backend und dem Kandidaten; diese Fixture qualifiziert nicht die separate Erweiterung zur Infrastruktur-Beibehaltung. Sie bestätigt das saubere Herunterfahren des alten Owners, wählt den Kandidaten über die öffentliche CLI aus und startet eindeutige Test-OS-Services neu. Der Stack muss bis zu einem expliziten Start gestoppt bleiben. Die Fixture wiederholt die Sequenz für das Rollback, vergleicht das bestehende Migrationsjournal exakt und prüft, ob jeder protokollierte Testprozess beendet wurde. Das Producer-Journal wird über beide Owner-Wechsel hinweg mit den dauerhaften SQLite-Logzeilen verglichen: Zeitstempel und mehrzeiliger Text müssen ohne Verluste oder Duplikate übereinstimmen. Jeder private Linux-Owner-/Guardian-Service ist einschließlich seiner Nachfolgeprozesse auf 2 GiB Arbeitsspeicher, eine CPU und 128 Tasks begrenzt.
Dieses Szenario erfordert in einer realen Installation eine Anwendungspause; eine erfolgreiche Backend-Übergabe qualifiziert keinen Owner-Austausch.

Execution-Owner, Guardian und Serving-Backend können drei unterschiedliche Runtimes verwenden. Beobachten Sie jede Rolle unabhängig voneinander und qualifizieren Sie die exakte Kombination mit `--initial-guardian` und `--initial-backend`; bei Nichtangabe verwenden beide standardmäßig das Owner-Artefakt. Das Rollback stellt jede ursprüngliche Rolle wieder her. Zum Beispiel vom Repository-Stammverzeichnis aus:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Um einen Entwicklungs-Stack und ein gepinntes Anwendungs-Release durch denselben Owner-Austausch zu testen, fügen Sie dem Befehl `--application-sdk <installed-package>` und `--application-sdk-commit <full-sha>` hinzu. Entnehmen Sie den SHA dem geprüften Anwendungs-Release. Vor dem Erstellen der Services verifiziert die Fixture den installierten Paketnamen, den sauberen Build-Zeitstempel und den Commit. Das Ergebnis erfasst den Commit des Anwendungs-Frameworks zusammen mit dem Commit und dem Artefakt-Hash des Execution-Owners. Dies unterstützt ein unabhängig vom Controller veröffentlichtes Anwendungs-SDK.

Verwenden Sie versiegelte Einweg-Artefakte, die für den Host und dessen exakte Node-Version erstellt wurden. Die Fixture nutzt private Anwendungsdaten und eindeutige launchd-/systemd-Jobs. Unter Linux ist die Berechtigung zum Erstellen der isolierten System-Services erforderlich. Die native GitHub-Qualifizierung umfasst den Owner-Austausch und das Rollback mit der ausgewählten vorherigen Version und der Kandidatenversion; bei einem separat versionierten Serving-Owner muss vor der Aktivierung dennoch die exakte Rollenkombination geprüft werden.

Für ein Projekt, das einen MASTER-Controller benötigt, verwenden Sie dieselbe Fixture mit `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Dies ist ein von `--owner-roundtrip` und `--backend-only` getrennter Modus. Die JSON-Datei muss im eigenen Besitz sein, eine reguläre Datei mit den Berechtigungen 0600 sein und explizite `port`- sowie `httpPort`-Werte enthalten. Bereiten Sie eine separate Loopback-PostgreSQL-Datenbank vor und übergeben Sie deren URL als `OMNITRON_DATABASE_URL`. Das Szenario exportiert `managedMasterScenario(context)`, verwendet `context.createClient()` für öffentliche Services, registriert seine Kind-PIDs mit `context.track(...)` und gibt `{ success: true }` erst zurück, nachdem seine Assertions bestanden wurden. Die gemeinsame Fixture verwaltet den nativen Owner-/Guardian-Lebenszyklus sowie die Bereinigung; das Szenario darf keinen weiteren anonymen Daemon starten oder Migrationen duplizieren. Externe Datenbank-/Store-Fixtures liegen weiterhin in der Verantwortung des Aufrufers. Ein expliziter Unix-`DOCKER_HOST` wird mit bereinigten konkurrierenden Docker-Context-/TLS-Selektoren an die native Runtime weitergeleitet.

OS-Unit-Dateien der Fixture werden exklusiv erstellt und anhand von Identität, Inhalt und Berechtigungen nachverfolgt. Ein geprüfter Guardian-Plan autorisiert nur seinen exakten Austausch; die Bereinigung lehnt eine ausgetauschte Datei ab. Dies schützt unbeteiligte Services selbst dann, wenn das Setup oder der Übergang unterbrochen wird. Hierbei handelt es sich um isolierte Qualifizierungswerkzeuge und nicht um einen alternativen Aktivierungspfad für die Produktion.

Eine fehlgeschlagene Verfügbarkeitsprüfung erfasst ihre Übergangsphase, getrennte HTTP- und Owner-RPC-Ergebnisse sowie -Dauern, zurückgegebene Prozessidentitäten und die Event-Loop-Verzögerung des Observers. Prüfen Sie `availability-probe-failed` in der Ausführungsausgabe sowie `probe-failures.jsonl` im beibehaltenen Fixture-Verzeichnis. Die Anwendung meldet außerdem langsame Schreibvorgänge der erwarteten Log-Nachweise der Fixture. `availability-final` und die beibehaltene Datei `availability-summary.json` bewahren die Prüfungszähler auch dann auf, wenn eine spätere Phase fehlschlägt. Der unterbrochene Koordinator speichert sein stdout, stderr und den abschließenden Fehler in `coordinator-result.json`; sein 180-Sekunden-Checkpoint-Budget schließt die vollständige Artefaktverifizierung ein. Ein Fehler eines Kindprozesses wird sofort gemeldet und nicht als Bereitschaftsprüfung wiederholt. Die Fristen für HTTP- und RPC-Prüfungen bleiben unverändert. Ein Verfügbarkeitsfehler führt auch dann zur Ablehnung der Qualifizierung, wenn die Lebenszyklusübergänge erfolgreich sind; die vollständige Log-Aufbewahrung ist eine separate Prüfung.
Verwenden Sie für die einmalige Installation das [Verfahren für den Guardian-Übergang](#updating-the-guardian). Die Flottenübergabe beginnt erst, nachdem der Guardian das Protokoll unterstützt. Die erste Verwaltungs-Runtime muss über einen separat qualifizierten nativen Pfad installiert werden, anstatt einen älteren Guardian mit einer nicht unterstützten Flottenübergabe zu beauftragen.

### Den Batch auf dem Controller veröffentlichen {#publish-the-batch-to-the-controller}

Erstellen und qualifizieren Sie denselben sauberen Git-Commit für jede unterschiedliche Linux-Architektur und exakte Node-Version in der Flotte. Importieren Sie die versiegelten Verzeichnisse unter dem Daemon-Konto des Controllers. Eine Release-Pipeline kann diesen Schritt einmal pro Variante ausführen. Mehrere Server können denselben Build wiederverwenden.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Der private Katalog erfasst den Quell-Commit, die Zielplattform und Node-Version, die Runtime-SHA-256-Prüfsumme, die SHA-256-Prüfsumme des komprimierten Archivs sowie die Byte-Anzahl. Ein wiederholter Import desselben Builds ist unbedenklich. Eine abweichende Runtime für denselben Commit und dasselbe Ziel erfordert die Behebung der Build-Abweichung. Der Publisher kann fremde Architekturen aufnehmen, ohne die enthaltene Node-Binärdatei auszuführen. Nur der lokale Publisher kann Dateisystempfade angeben.

Der empfangende Node validiert die Archiveinträge vor dem Entpacken und stellt die Berechtigungen jeder validierten regulären Datei wieder her, bevor der versiegelte Runtime-Hash verifiziert wird. Ausführbarkeitsbits bleiben identisch, selbst wenn der Service `umask 077` verwendet; der Empfänger ändert die prozessweite Maske nicht. Spezielle Mode-Bits, für Gruppen oder andere beschreibbare Einträge, Links außerhalb der validierten Archivstruktur sowie Eigentümerwechsel werden abgelehnt. Die Verteilung ändert weder die ausgewählte Runtime noch startet sie ein Backend.

### Verteilen, prüfen und aktivieren {#distribute-review-and-activate}

Ersetzen Sie für einen Canary-Lauf mit anschließender Produktion den Platzhalter durch den tatsächlichen 40-stelligen Commit und die registrierten Node-Namen. Ohne Node-Argumente wählt der Controller alle registrierten Remote-Nodes in alphabetischer Namensreihenfolge aus. Der lokale Controller besitzt ein eigenes Übergabeverfahren.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Für einen qualifizierten Batch in einem geplanten Wartungsfenster können Verteilung, Qualifizierung und Aktivierung über einen einzigen Befehl angefordert werden.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Mit `--stage` ordnet der Controller jede aktive Runtime einer exakten Katalogvariante zu, überträgt sie über die registrierte SSH-Verbindung und weist die empfangende Installation an, sie zu verifizieren und zu speichern. Das Staging behält die aktive Auswahl bei. Lassen Sie `--stage` weg, um Builds zu prüfen, die bereits über `omnitron backend install <runtime>` installiert wurden. Ein einzelnes blockiertes Zielsystem verhindert die Aktivierung des gesamten Plans. Ein erfolgreicher Plan erfasst das exakte Rollback-Artefakt, den Kandidaten, die aktuelle Auswahlrevision, die Backend-PID, den Owner sowie das Anwendungsinventar. Zudem bindet er den effektiven Konfigurations-Digest sowie die exakten Backup-Operations-IDs und -Revisionen. CLI und Console zeigen diese Abbruchberechtigungen vor dem Anwenden an; abgeschlossene Backup-Archive bleiben erhalten.

Öffnen Sie in Console **Nodes → Managed backend updates → Plan update**. Wählen Sie einen Katalog-Commit aus und selektieren Sie die Server in Canary-Reihenfolge, oder wählen Sie explizit **All registered remote nodes**. Eine leere Auswahl autorisiert nicht die gesamte Flotte. Aktivieren Sie **Stage from controller catalog**, falls eine Verteilung erforderlich ist. Prüfen Sie die Ergebnisse pro Server und wählen Sie **Apply reviewed plan**. Der Parameter `?rollout=<plan-id>` der Nodes-URL und `fleet rollout status <plan-id>` verweisen auf denselben persistierten Vorgang. CLI und Console zeigen den Gesamtstatus des Batches sowie das Ergebnis jedes Zielsystems an. Wenn die Vorbereitung blockiert ist, prüfen Sie das betroffene Zielsystem in Console oder dessen `data.targets[].reason` über `omnitron --json fleet rollout status <plan-id>`. Die Begründung beschreibt die fehlgeschlagene Prüfung. Meldet der Guardian beispielsweise einen laufenden Vorgang, prüfen Sie diesen Vorgang, bevor Sie einen neuen Plan vorbereiten. Der ursprüngliche Beleg bleibt unter seiner ID verfügbar.

Das erweiterte Workspace-Quellpaket-Panel meldet einen separaten Legacy-Vorgang.
Nach jeder erfolgreichen Übergabe prüft der Controller die Anwendungsbereitschaft sowie die Owner-Identität und fährt mit dem nächsten Server fort. Wenn Ihr Abnahmeverfahren zudem erfordert, dass ein Replikations-Watermark voranschreitet, eine öffentliche Transaktion erfolgreich abgeschlossen wird oder ein Operator das Ergebnis prüft, verwenden Sie einen eigenen Plan für den Canary-Server. Schließen Sie diese Prüfung ab, bevor Sie einen zweiten Plan für die verbleibenden Server einreichen. Administrative Sitzungen können ein Rollout vorbereiten, starten und abgleichen. Lesezugriff ermöglicht es Operatoren und Betrachtern, den Fortschritt zu verfolgen. Jeder Server-Vorgang überprüft die Berechtigung des initiierenden Administrators erneut.

Eine reguläre Pool-Rotation kann nach der Qualifizierung eine PID oder einen Inventar-Digest verändern. Wenn die Verteilung noch nicht begonnen hat, erstellen Sie einen neuen Plan und prüfen Sie dessen aktuelle Identitäten. Bewahren Sie den ursprünglichen Beleg für das Audit auf. Eine Ablehnung wegen veralteter Daten ist kein Beleg dafür, dass eine Aktivierung stattgefunden hat oder ein Rollback ausgeführt wurde. Prüfen Sie nach Beginn der Verteilung die ursprüngliche ID. Verfolgen Sie einen noch laufenden Vorgang weiter und gleichen Sie ein unklares Ergebnis ab, bevor Sie einen weiteren Plan erstellen.

Die automatische Wiederherstellung folgt der nachgewiesenen Controller-Berechtigung des Nachfolgers und behält die geprüfte Konfiguration bei. Ihre Abbruchliste ist leer: Ein Rollback kann keine Backups abbrechen, die nach der ursprünglichen Prüfung gestartet wurden. Ein neuer aktiver Versuch muss erst abgeschlossen sein, bevor das Rollback leerlaufen kann. Historische Pläne ohne geprüfte Backup-Zulassung bleiben lesbar, können aber nicht aktiviert werden; bereiten Sie für das aktuelle Protokoll einen neuen Plan vor.

### Einen akzeptierten Node zurücksetzen {#reverse-an-accepted-node}

Setzen Sie ein erfolgreich akzeptiertes, gesundes Ziel mit einer neuen Plan-ID zurück. Geben Sie genau einen Node an und verwenden Sie dessen vorherigen vollständigen Source-Commit. Seine beibehaltene Runtime ist bereits installiert, lassen Sie `--stage` daher weg.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Prüfen Sie das JSON vor der Anwendung. Bestätigen Sie genau ein bereites Ziel sowie unveränderte Owner-Identität und PID. Sein Wert `previous` muss mit der akzeptierten Runtime übereinstimmen. Sein Wert `candidate` muss mit dem vollständigen SHA-256 übereinstimmen, der für diesen Node im Vorwärts-Beleg gespeichert wurde. JSON gibt vollständige Hashes aus.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Wenn sich die Bereitschaft verschlechtert hat, stoppen Sie weitere Updates und prüfen Sie Auswahl, Owner und Inventar. Gleichen Sie zunächst einen unsicheren Beleg ab. Der Abgleich beobachtet das Ergebnis, ohne es rückgängig zu machen. Ein abgelehnter Rücksetzplan erfordert ein separat geprüftes, abgeschottetes Wiederherstellungsverfahren.

### Einen Batch verfolgen oder eine unterbrochene Übergabe wiederherstellen {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Die Planung gibt eine ID zurück, während die Qualifizierung weiterläuft. Mit `--apply` wartet die CLI auf die Qualifizierung, bevor sie die geprüfte Identität übermittelt. Verwenden Sie `--json` für die Automatisierung und `--request-id <uuid>`, wenn ein Aufrufer eine idempotente Planung benötigt. Dieselbe ID bindet den angeforderten Commit, die Node-Auswahl und die Staging-Auswahl. Das Schließen eines Clients nach der Übermittlung belässt akzeptierte Arbeit auf dem Controller.

Bei einem Aktivierungsfehler stoppt der Controller die Verteilung an spätere Nodes und zeichnet das beobachtete Ergebnis auf. Vor dem Versand belässt eine Ablehnung die bestehende Instanz an Ort und Stelle. Ein Ziel mit dem Status `failed` kann eine unveränderte ursprüngliche Runtime, PID und Auswahlrevision beschreiben. Ein Ziel mit dem Status `rolled-back` erfordert den Nachweis einer Aktivierung mit anschließender Rückkehr zur gepinnten vorherigen Runtime. Das bloße Vorhandensein des vorherigen Artefakts beweist noch kein Rollback.

Ein bestätigter Kandidat mit fehlgeschlagener Bereitschaft kann zurückgegeben werden, solange der Guardian weiterhin die Eigentümerschaft verifiziert. Zuvor erfolgreiche Nodes behalten ihre akzeptierten Versionen. Ein Batch kann daher den Status `failed` haben, während ein früheres Ziel `succeeded` ist und spätere Ziele nie versandt wurden. CLI und Console bewahren diese Ergebnisse pro Ziel auf, einschließlich des maßgeblichen Abgleichergebnisses, solange ein anschließendes Auslesen nicht verfügbar ist.

Ein Beleg mit dem Status `uncertain` nach dem Versand blockiert einen neuen Rollout, bis der Abgleich Live-Nachweise geprüft hat. Der Abgleich beobachtet den Node, ohne die Übergabe erneut abzuspielen oder eine fehlerhafte Anwendung zu reparieren. Kann die Identität nicht nachgewiesen werden, bleibt der Vorgang unsicher. Erstellen Sie nach der Prüfung eines Endergebnisses einen neuen Plan für alle verbleibenden Nodes.

Gewählte Multi-Controller-Cluster erfordern empfängerseitiges Fencing über Leader hinweg; dieser Workflow verweigert in dieser Konfiguration den Versand. Das Aktualisieren des Execution-Owners, das Ändern von Node-Versionen oder das Anwenden von Schema-Änderungen erfordert jeweils einen separat qualifizierten Übergang. Der lokale Console-Container folgt dem Veröffentlichungsverfahren seines Controllers.

### Beibehaltung der Service-Unit-Datei {#service-unit-file-preservation}

Die Systemd-Wiederherstellung bewahrt den Eigentümer und die Berechtigungsbits der geprüften Service-Datei, einschließlich unter einer restriktiven Prozess-Umask. Sie schreibt eine exklusive temporäre reguläre Datei, leert die Puffer (Flush), prüft die ursprüngliche Identität und den Inhalt erneut und ersetzt dann die Datei atomar und leert das Verzeichnis auf die Festplatte. Ein Symlink an einem der beiden Pfade oder eine gleichzeitige Änderung verweigert die Ersetzung, anstatt dem Link zu folgen.
