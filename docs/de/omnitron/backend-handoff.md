---
id: "de/omnitron/backend-handoff"
slug: "/de/docs/omnitron/backend-handoff"
title: "Backend-Austausch"
description: "Eine Control Plane austauschen, während ein residenter Owner die Anwendungsprozesse beibehält."
locale: "de"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "3f7f3cc649e155fc"
---

# Backend-Austausch {#backend-replacement}

Die residente Ausführung trennt das Backend von dem Prozess, der die Anwendungen besitzt. `omnitron backend upgrade` ersetzt das Backend, während der residente Owner Anwendungs-PIDs, Pools, lokale Topologierouten, Watcher und die Festplatten-Protokollerfassung beibehält. CLI- und Console-Anfragen pausieren während des Austauschs und verbinden sich danach erneut; es handelt sich hierbei nicht um eine unterbrechungsfreie Verfügbarkeit der Control Plane.

Die residente Ausführung ist unter POSIX optional (Opt-in). Sie unterstützt den nicht verwalteten Betrieb sowie getrennte Betriebssystemdienste für den Execution Owner und den Backend Guardian. Ein älteres Single-Service-Layout wird abgelehnt: Das Abtrennen eines Kindprozesses begründet keine unabhängige Dienst-Inhaberschaft. Der Austausch des Owners oder seiner Node-Runtime erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Eine visuelle Einführung in Owner, Guardian, Node-Topologie und die Console-Terminologie finden Sie im [Architektur-Leitfaden](./architecture.md).

## Update-Mechanismus auswählen {#choose-the-update-mechanism}

| Zweck | Einstiegspunkt | Abgrenzung |
| --- | --- | --- |
| Lokale Supervision, Console und erfasste Stacks aktualisieren | `runtime update prepare` / `apply` | Prüft den vollständigen lokalen Plan und kann die darin aufgeführten Anwendungen neu starten; siehe [lokale Runtime-Updates](./cli.md#local-runtime-updates). |
| Lokales residentes Backend ersetzen | `backend upgrade <sealed-dist>` über seinen lokalen Supervisor | Behält den Owner und die Anwendungsprozesse bei. Die Fleet kann ihren initiierenden Controller nicht aktualisieren. |
| Entfernte verwaltete Backends ersetzen | `fleet rollout` oder Console **Nodes → Managed backend updates** | Verwendet versiegelte Builds und einen gemeinsamen, dauerhaften Beleg über CLI und Console hinweg. |
| Älteren unabhängigen Guardian bootstrappen | Natives `backend guardian prepare` und geprüftes `apply` | Ein separates, qualifiziertes Fenster vor der Nutzung von `kernelHandoff@1`. Behält das ausgewählte Backend und den Owner bei. |
| Workspace-Bundle eines gekoppelten Hosts ersetzen | `fleet upgrade` oder Console **Advanced · workspace source bundle upgrades** | Verwendet den älteren Host/App-Vertrag und kann Anwendungen neu starten. Unabhängig überwachte Hosts erfordern den Pfad für verwaltete Backends. |

Der erste Übergang von einem gekoppelten Daemon zu einem unabhängigen Owner erfordert weiterhin ein Wartungsfenster für die Anwendungen. Weder ein Fleet-Plan noch ein Guardian-Update überträgt die Anwendungs-Inhaberschaft auf einen neuen Owner-Prozess.

Bei einem lokalen Runtime-Update bleibt der von `prepare` erfasste Gesundheitszustand jeder Anwendung bis einschließlich `apply` und der endgültigen Abnahme die Mindestanforderung für die Akzeptanz. Wird bei einer erneuten Prüfung ein schlechterer Zustand festgestellt, wird das Update vor der Zulassung oder Prozessänderungen abgelehnt und der geprüfte Plan bleibt unverändert. Ein besserer Zustand allein ändert den Prüf-Digest nicht. Prüfungen auf Generation, Konfiguration, Runtime-Rolle und Infrastruktur gelten weiterhin; eine Worker-Rotation kann die geprüfte Generation oder das Inventar weiterhin ungültig machen.

Die endgültige Abnahme umfasst alle Rollen, die Anwendungsbereitschaft, Source-Watches, beibehaltene Starts, die Console und die native Infrastruktur innerhalb einer einzigen Beobachtungsfrist. Vorübergehende Startbereitschaft unterscheidet sich von widersprüchlicher Inhaberschaft und einem unbekannten Ergebnis. Eine abgelaufene oder verlorene Beobachtung bewahrt den unbestätigten Beleg; verwenden Sie `runtime update reconcile <digest>`, um einen vollständig beobachteten, aktiven Kandidaten ohne erneuten Neustart zu akzeptieren. Die Wiederherstellungsentscheidung und die zugehörigen Befehle finden Sie unter [lokale Runtime-Updates](./cli.md#local-runtime-updates).

Die native Dienstinstallation kehrt zurück, bevor das Backend-RPC bereit ist. Während der geprüften Startbeobachtung meldet der JSON-`status` `DAEMON_UNAVAILABLE` sowie eine strukturierte Abwesenheit (`stopped`, `stale`, `silent` oder `unknown`). Die ersten drei verbleiben innerhalb der gemeinsamen Frist im Status „ausstehend“; unbekannte Transportfehler und widersprüchliche Identitäten brechen die Abnahme ab. Ein fehlendes RPC wird niemals als Erfolg oder als Erlaubnis gewertet, einen weiteren Owner zu starten.

Auf dem aktuellen `main`-Stand steuert der Kaltstart die Erstellung der Console über denselben Lifecycle-Dienst wie explizite CLI-Befehle. Der geprüfte Plan wählt die Ziel-Console für ein Update und exakt die vorherige Console für eine Wiederherstellung aus – auch dann, wenn das temporäre Wiederherstellungs-Backend eine andere Version hat. Eine zuvor deaktivierte Console bleibt deaktiviert. Das Runtime-Update beobachtet dieses Ergebnis, anstatt ein konkurrierendes `webapp start` zu starten. Warme Backend-Übergaben behalten die aktive Console bei. Wenn die Wiederherstellung Console-Assets aus einem anderen Release benötigt, muss der Kaltstarter `coldConsoleProtocol: 1` ankündigen. Die Wiederherstellung prüft diese Fähigkeit und das beibehaltene Console-Artefakt, bevor sie den Kandidaten stoppt; ein älterer, nicht unterstützter Starter belässt den Beleg und die Prozesse zur Inspektion verfügbar.

Die Wiederherstellung muss auch dann funktionieren, wenn das Backend nie bereit geworden ist. `xec update local-stage` baut und installiert eine versiegelte Reparatur-CLI, ohne sie auszuwählen oder ein aktives Backend vorauszusetzen. Diese CLI kann einen älteren exakten Beleg wiederherstellen, ohne eine eigene Runtime zu aktivieren. Unter macOS verifiziert ein eng gefasster Wiederherstellungspfad unabhängig einen leeren, untätigen, nicht beanspruchten Kandidaten-Owner, seinen Guardian, das ausgewählte Artefakt sowie native Prozessnachweise. Er protokolliert diesen ausscheidenden Owner vor dem Stoppen seiner Dienste und nutzt dann die Wiederherstellung des ursprünglichen Plans. Ein aktives Backend, eine Anwendung, ein Worker, eine ausstehende Operation oder eine unbekannte Prozessidentität lehnt diesen Pfad ab. Der Beleg wird niemals manuell bearbeitet, und die regulären Wiederherstellungsprüfungen für ein aktives Backend bleiben bestehen.

Die Backup-Zulassung bei lokalen Updates folgt dem dauerhaften nativen Beleg über Backend-Austausch und Wiederherstellung hinweg. Zeitpläne laufen weiter, nachdem ein abschließender Beleg persistiert wurde, ohne dass eine separate Freigabebenachrichtigung erforderlich ist. Unbekannte Backup-Operationen behalten ihre Ressourcenansprüche bei; ein abgeschlossenes Runtime-Update löst diese nicht auf.

Vergewissern Sie sich, dass das ausführende Update-Werkzeug diesen Vertrag implementiert, und prüfen Sie die unabhängig beobachteten Runtime-Rollen; das bloße Vorbereiten oder Installieren eines Artefakts aktiviert es noch nicht.

## Owner-Kompatibilität {#owner-compatibility}

Ein kompatibler RPC-Umschlag (Envelope) bedeutet nicht automatisch kompatibles Lifecycle-Verhalten. Ein versiegeltes Backend deklariert die benötigten Owner-Verträge; der Owner kündigt die Verträge an, die er implementiert. Der aktuelle Vertrag `stackControl@1` umfasst dauerhaften Stack-Intent, Zulassungs-Fences und bestätigte Prozessbeendigung. Stack-Stopp und Start-Zulassung decken dasselbe vollständige Stack-Präfix ab, einschließlich beibehaltener Anwendungen mit älteren verschachtelten Namen. Watch und Wiederherstellung können eine solche Anwendung nicht neu starten, solange ihr übergeordneter Stack durch einen Fence gesperrt ist.

Der optionale Owner-Vertrag `executionScopes@1` nutzt denselben dauerhaften Mechanismus für `{ project, stack, application? }`. Die privaten Netron-Operationen `inspectExecution`, `stopExecution` und `enableExecution` binden einen Anwendungsstopp an seine Start-Generation und die Revision des übergeordneten Stacks. Ein Kind-Fence überdauert einen Owner-Neustart; das Aktivieren des übergeordneten Elements kann ihn nicht aufheben. Die Wiederaufnahme des Kindelements erfordert dessen beobachtete Intent-Revision. Die Wiederherstellung installierter Stacks lehnt ein separat per Fence gesperrtes Kindelement ab, bevor ein Prozess gestartet wird. Ältere Owner werden abgelehnt, bevor RPC- oder Wiederherstellungszustandsänderungen erfolgen.

Dieser Vertrag ist ein Owner-Primitiv. Die öffentliche benannte `stop`-Operation steuert weiterhin die aktuelle Ausführung, ohne diesen dauerhaften Kind-Fence festzuschreiben; sie darf nicht verwendet werden, um einen Ausschluss nach der Boot-Wiederherstellung zuzusichern. Zudem gibt es keinen Console- oder CLI-Selektor, um eine einzelne Anwendung zwischen ihrem Arbeitsbaum (Working Tree) und einem Release umzuschalten. Die Aktivierung erfordert einen Owner-Übergang, unabhängig von einem Backend-Update. Bereinigen Sie Kind-Fences vor einem Downgrade des Owners explizit: Ein älterer Owner versteht sie nicht.

Der optionale Vertrag `stoppedStackReconciliation@1` ermöglicht es einem expliziten lokalen Stack-Start, den vollständigen Anwendungsgraphen eines gestoppten Stacks abzugleichen, unabhängig davon, ob seine Quelle ein ausgewähltes Release oder die registrierte Entwicklungskonfiguration ist. Der Owner validiert die aktuelle Revision des übergeordneten Elements, jede beibehaltene Generation sowie das Fehlen aktiver Prozess-Handles. Er widerruft veraltete Source-Watches und zieht nur Registrierungen zurück, die im ausgewählten Graphen nicht vorkommen. Protokolle, Release-Archive, Infrastruktur und andere Stacks bleiben intakt. Stopp und Abgleich teilen sich eine gemeinsame Ausführungsgrenze für laufende Vorgänge; ein paralleler Start kann den Stack nicht wieder öffnen.

Der Controller schreibt seine bestehende SQLite-Release-Auswahl hinter dem dauerhaften Stopp-Fence fest. Ein fehlgeschlagener Schreibvorgang, eine verlorene Antwort oder ein Watcher-Fehler belässt den Stack per Fence gesperrt für die Inspektion sowie für einen expliziten Wiederholungsversuch oder ein Rollback. Ein automatischer Boot- oder Wiederaufnahmevorgang zieht niemals beibehaltene Registrierungen zurück. Dieser Vertrag ist für die Backend-Übergabe optional; ältere Owner unterstützen weiterhin unveränderte Stack-Mitgliedschaften und lehnen eine Änderung des Graphen ab, bevor der Controller die Auswahl ändert. Die Aktualisierung des Owners selbst erfordert weiterhin ein Wartungsfenster für die Anwendungen. Siehe [Anwendungen eines lokalen Stacks ändern](./releases.md#changing-a-local-stacks-applications).

Führen Sie die **CLI des Kandidaten** mit `backend upgrade <sealed-dist> --check` aus, bevor Sie die Aktivierung planen. Dies validiert die Owner-Identität und die Verträge der ausgewählten Instanz, bevor an einen Guardian delegiert oder das Backend geleert (Drain) wird. Die Prüfung läuft vor der Vorbereitung einer Übergabe erneut, und der Kandidat verifiziert seinen Owner unabhängig, bevor er die Kontrolle übernimmt. Ein älterer Owner ohne Fähigkeitsdeklaration kann eine neue Anforderung nicht erfüllen. Eine Versionsabweichung wird ebenfalls abgelehnt; eine höhere Versionsnummer wird nicht automatisch als abwärtskompatibel angenommen.

`backend status --json` legt `execution.ownerCapabilities` offen. Ein fehlendes Feld bedeutet, dass das Backend diese Verträge nicht meldet; ein leeres Objekt bedeutet, dass sein Owner keine Verträge angekündigt hat. `handoffSupported: true` beschreibt den Übertragungsmechanismus, nicht die Kompatibilität mit jedem zukünftigen Backend. Wenn ein erforderlicher Vertrag fehlt, lassen Sie das aktuelle Backend weiterlaufen und bereiten Sie einen kontrollierten Owner-Übergang mit Anwendungsinventar, Bereitschaftsbudgets und Rollback vor. Umgehen Sie die Ablehnung niemals, indem Sie die aktiven Dateien ersetzen oder eine angekündigte Fähigkeit ändern.

Der Preflight des Kandidaten hat eine Frist von 30 Sekunden. Fehlschläge bewahren einen strukturierten `BACKEND_PREFLIGHT_*`-Code mit dem Runtime-Hash, der Kind-PID, der verstrichenen Zeit, der zuletzt gemeldeten Ladephase, dem Exit-Status und begrenztem stderr. CLI-JSON behält dieselben über Netron übertragenen Fehlerdetails bei. Eine Ladefortschrittsmeldung dient nur der Diagnose: Die Zulassung erfordert weiterhin eine erfolgreiche Protokollantwort. Eine Zeitüberschreitung mit der Phase `not-reported` bedeutet, dass kein gültiger Fortschritt empfangen wurde; sie stellt keine bestimmte Ursache fest und rechtfertigt keine Aktivierung des Kandidaten.

Ein warmes Update erfordert `backendHandoffReviewProtocol: 1` auf dem aktiven Backend und seinem Guardian. `--check --json` gibt eine schreibgeschützte Zulassung zurück, welche die Controller-Identität, den Digest der effektiven Konfiguration und die exakten Backup-Versuche enthält. Es kann ein bekanntes eigenes Backup inspizieren, während die Wiederherstellung auf `pending` steht; es veröffentlicht kein Bereit-Zertifikat, bricht keine Arbeit ab und autorisiert keine Ausmusterung. Unbekannte Ergebnisse, Wiederherstellungen und fremde Operationen blockieren die Prüfung weiterhin.

Ein eigenständiges `backend upgrade` ist eine unmittelbare Operation: Es holt bei diesem Aufruf eine frische Zulassung ein. Ein separates `--check` ist eine Inspektion, keine gespeicherte Genehmigung. Fleet- und local-sync-Pläne behalten ihre geprüfte Zulassung über Aufrufe hinweg bei.

Die Anwendung der Zulassung nutzt die Compare-and-Set-Revisionsprüfungen des Backup-Operationsjournals. Ein abgeschlossener geprüfter Versuch wird ohne erneute Ausführung beobachtet. Ein neuer Versuch oder eine geänderte aktive Revision erfordert einen neuen Plan. Nach dem Drain friert der Controller seinen Checkpoint ein und vergleicht die Registry, die effektiven Definitionen, die aufgelösten Infrastrukturdeklarationen und nativen IDs, die Ausführungsumgebung, den Owner-Grant und das Anwendungsinventar mit der Prüfung. Der Kandidat prüft die native Infrastruktur vor der Ausmusterung gegen genau diesen eingefrorenen Checkpoint. Eine verlorene Prepare-Bestätigung wird nicht erneut versucht: Inspizieren Sie vor dem Fortfahren das ursprüngliche Ticket und den Checkpoint.

## Erster Übergang {#first-transition}

Führen Sie `omnitron backend status --json` aus, bevor Sie ein Update planen. `mode: coupled` bedeutet, dass das Backend seine Worker direkt besitzt. Diese aktiven Forks und Threads können nicht ohne Änderung ihres Lebenszyklus an einen anderen Elternprozess übergeben werden. **Der erste Übergang erfordert einen kontrollierten Anwendungsneustart.** Der Upgrade-Befehl lehnt einen Legacy-Daemon ab, bevor Anfragen abgebaut (Draining) oder Prozesse gestoppt werden.

Sichern Sie während eines genehmigten Wartungsfensters die aktuelle Konfiguration, die Projektregistrierungen, das laufende Inventar und den vorherigen Build. Führen Sie Folgendes in die bestehende Daemon-Konfiguration ein; ersetzen Sie dabei nicht deren Authentifizierungs- oder Zugriffseinstellungen:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Das Verzeichnis muss dem Daemon-Benutzer gehören, den Modus `0700` besitzen und kurz genug für Unix-Socket-Pfade sein (der längste generierte Socket-Pfad muss innerhalb von 100 Bytes liegen). Checkpoints und Sockets verwenden `0600`. Die Konfiguration muss serialisierbar sein; ausführbare Hooks gehören in Anwendungs-Bootstrap-Module.

Starten Sie von einem versiegelten Backend-Artefakt aus und überprüfen Sie den Anwendungszustand (Health), die Bereitschaft (Readiness), die Kind-PIDs, die Pool-Zugehörigkeit sowie die Integrität der registrierten Runtime. Anwendungs-Bootstrap-Worker verwenden den in ihrer Anwendung installierten Omnitron-Adapter und die eigene Titan-Instanz, wodurch die DI-Identität unabhängig vom Abhängigkeitsbaum des Backends erhalten bleibt. Ein inkompatibler oder fehlender Adapter wird mit einem expliziten Fehler abgelehnt.

## Build und Versiegelung {#build-and-seal}

Erstellen und testen Sie in einem separaten Checkout oder Staging-Verzeichnis. Erstellen Sie Abhängigkeiten niemals unter einer laufenden Anwendung neu. Der Quellbaum muss sauber sein und das Backend muss eine gültige `BUILD.json` enthalten.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Der Freezer kopiert die installierte Runtime-Abhängigkeitshülle (Dependency Closure) und die aktuelle Node-Programmdatei in einen neuen Verzeichnisbaum, der dem Instanzkonto gehört (wobei nummerierte Pakete mit 4-facher Parallelität kopiert werden, die Node-22-Binärdatei erhalten bleibt und eine Zusammenführung in ein bereits bestehendes Stammverzeichnis verweigert wird), schreibt Paket-Links innerhalb des Artefakts um und zeichnet Datei-Hashes in `RUNTIME.json` auf. Er führt keine Installationsskripte, Paket-Upgrades oder Netzwerkoperationen aus. Optionale Argumente im Format `package=compiled-package-directory` wählen explizit gebaute Workspace-Pakete aus; deren Versionen müssen mit dem installierten Abhängigkeitsgraphen übereinstimmen. Bewahren Sie das aktuelle versiegelte Artefakt für einen Rollback auf. Wenn das Paket Console enthält, muss dessen vollständige Ausgabe unter `webapp/dist/index.html` vorhanden sein; ein unvollständiges `webapp`-Verzeichnis wird abgelehnt. Headless-Pakete lassen das Verzeichnis weg. Binden Sie das Frontend vor der Versiegelung ein, anstatt ein installiertes Artefakt nachträglich zu verändern.

Verwenden Sie die Node-Programmdatei und die CLI des Artefakts, wenn Sie dieses Release starten:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Dauerhafte Installation und Kaltstart {#permanent-installation-and-cold-start}

`backend upgrade` installiert sowohl das Kandidaten- als auch das Rollback-Artefakt in den dauerhaften Speicher der Instanz, bevor das Backend geleert wird. Jedes Verzeichnis wird über seinen vollständigen SHA-256-Hash unter `$OMNITRON_HOME/runtime/releases/` adressiert. Beim Kopieren wird niemals ein laufendes Release verschoben oder überschrieben. Die kopierte Node-Programmdatei, das Backend und die Abhängigkeitshülle werden vor der Veröffentlichung und Ausführung erneut validiert; ein bestehendes Verzeichnis mit abweichendem Inhalt wird abgelehnt.

Der Start-Selektor wird transaktional in `runtime/state.db` gespeichert und nutzt dabei den bestehenden Daemon-Zustandsspeicher mit vollständiger SQLite-Persistenz. Er erfasst das aktuelle Release, das vorherige Release, die Selektor-Revision sowie ein separat angeheftetes (pinned) Launcher-Release. Ein exklusives Installations-Lease verhindert gleichzeitige Upgrades oder Selektor-Änderungen; das Lease eines abgestürzten Installers kann wiederhergestellt werden. Der Kaltstart teilt dieses Lease, bis der Daemon initialisiert ist, und schließt damit die Race Condition zwischen Versionsauswahl und PID-Datei.

Verwenden Sie nach dem ersten erfolgreichen Upgrade den stabilen Einstiegspunkt:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Bei einem anderen `OMNITRON_HOME` liegt der Launcher im Verzeichnis `runtime/bin` dieser Instanz und behält den Instanzpfad bei. Er folgt dem ausgewählten Release und verwendet die eigene Node-Laufzeitumgebung dieses Releases. Auch die regulären Startpfade im Hintergrund (Detached) und im Vordergrund berücksichtigen den Selektor. Ein fehlendes, verändertes oder inkompatibles ausgewähltes Artefakt führt zu einem Fehler und niemals zu einem impliziten Fallback auf einen Source-Checkout.

Der Start im Vordergrund gibt das Installations-Lease nach der Initialisierung frei, während der Daemon-Prozess weiterläuft. Ein Launcher, der an die ausgewählte Runtime weiterleitet, wartet auf diesen Prozess und übernimmt dessen Exit-Status. Die native CLI-Qualifizierung deckt den Hintergrundstart (Detached), den installierten Vordergrundstart und die Weiterleitung aus einer anderen Runtime ab, einschließlich RPC-Herunterfahren und eines erneuten Aufrufs gegen einen bereits laufenden Daemon.

Um eine Installation vorzubereiten, während das Backend und der Execution Owner gestoppt sind:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` kopiert und verifiziert ausschließlich. `select` lehnt ein laufendes Backend oder einen laufenden Owner, eine unvollständige Aktivierung sowie einen inkompatiblen Migrationsübergang ab. Verwenden Sie `upgrade` für eine laufende residente Installation. Die Auswahl eines Releases spielt keinen alten Handoff-Checkpoint erneut ein: Ein normaler Kaltstart liest das aktuelle Projektregister und die aktuelle Konfiguration. Ein aktiver Owner mit bestehenden Anwendungen erfordert weiterhin eine validierte Wiederherstellung statt eines Abgleichs beim Start.

Die Aktivierungsabsicht wird vor der Außerdienststellung dauerhaft gespeichert; der Selektor übernimmt die Änderung (Commit) erst nach Prüfungen der öffentlichen Bereitschaft und der Anwendungsidentität. Falls der Koordinator abstürzt oder die Veröffentlichung fehlschlägt, blockiert die unvollständige Aktivierung den Kaltstart. `backend recover` kann einen bereits bereiten Nachfolger verifizieren und bestätigen, ohne einen zweiten Controller zu starten; andernfalls stellt es den verifizierten Rollback wieder her, nachdem nachgewiesen wurde, dass das Backend nicht mehr läuft und das Owner-Inventar unverändert ist. Administrative Diagnosen und Wiederherstellungsfunktionen bleiben in diesem Zustand über den stabilen Launcher zugänglich. Nach einer erfolgreichen Aktivierung wird das bewährte Management-Release zum Recovery-Bootstrap; ein fehlgeschlagener Kandidat kann es nicht ersetzen. Ein späterer Legacy-Rollback behält dieses funktionsfähige Management-Release bei.

`execution/active-backend.json` bleibt ein Diagnosebeleg. Die Installationsdatenbank dient als Start-Selektor. Es gibt keine automatische Löschung von Releases: Bewahren Sie das ausgewählte Release, das Rollback-Release, das Launcher-Release sowie jedes Artefakt auf, das noch von einem Owner oder einer Anwendung verwendet wird. Insbesondere verlagert die Installation eines dauerhaften Backends keinen bereits laufenden Owner aus seinem ursprünglichen Artefakt.

## Backend ersetzen {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` validiert sowohl das Kandidaten- als auch das Rollback-Artefakt, ohne Anfragen abzubauen (Draining).
Wann immer erhaltene Infrastruktur vorhanden ist (einschließlich beibehaltener
Project-Checkout-Gateway-Generationen), verifiziert der Austausch **sowohl** die Übernahme
durch den Kandidaten als auch durch den Rollback vor der Delegierung an einen bestehenden
Guardian und erneut gegen den eingefrorenen Checkpoint vor der Außerdienststellung, wobei
Container- und Peer-Ablehnungen über typisierte Fehlercodes (`inspection-unavailable`,
`ownership-unverified`, `unhealthy`, `probe-unverified`, `peer-unverified`, `peer-unhealthy`)
unterschieden werden. `omnitron backend select <sha256> --check` meldet zusätzlich
`directPairRestartProtocol: 1`, wenn ein direkter kalter A→C-Austausch unterstützt wird,
sowie `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) für über den
User-Service-Controller verwaltete Apps, die vor einem Owner-Wechsel eine erneute
Auslieferung oder eine Belegprüfung benötigen. Die Aktivierung wiederholt die Validierung
vor der Außerdienststellung. Geänderte Datenbank-Migrationsdateien werden standardmäßig
abgelehnt. Eine kompatible Erweiterung des Master-Schemas erfordert den separaten, unten
beschriebenen exakten Plan. Ein Austausch überprüft zudem das bestehende Migrationsjournal
über den gemeinsamen Kysera-Runner von Omnitron, bevor der öffentliche Ingress geöffnet
wird. Ausstehende, geänderte oder nicht genehmigte unbekannte Migrationen verweigern die
Bereitschaft; diese Prüfung legt niemals einen Verlauf an und wendet keine Migrationen an.
Legacy-Einträge ohne Prüfsummen bleiben durch `omnitron migrate verify --daemon` explizit
unverifiziert. Das separate Anwenden einer Migration umgeht die Artefakt-Kompatibilitätsprüfung
nicht.

Der Austausch durchläuft folgende Phasen:

1. Aktive SSH-Sitzungen, Dateiübertragungen, Pipelines und Release-Builds ablehnen. Zugelassene RPC-Aufrufe, Property-Operationen, Netron-Aufgaben und den Infrastruktur-Abgleich bis zum Abschluss ihrer Antworten abarbeiten (Drain).
2. Kandidaten- und Rollback-Artefakte verifizieren und installieren; native Container-Identität und Spezifikationen validieren. Projekt-Eigentümerschaft, Retry-Backoff, Monitoring-Konfiguration und Anwendungsidentitäten in einem privaten Checkpoint erfassen.
3. Metrik-Abfragen und Alert-Auswertung pausieren. Alle angeforderten Kind-Samples zu Ende einsammeln und den akzeptierten Batch persistieren. Abwarten, bis bereits laufende Alert-Vorgänge abgeschlossen sind. Sobald diese Schritte erfolgreich waren, die neue Controller-Berechtigung (Grant) aufzeichnen, bevor deren erste Mutation zugelassen wird. Der Owner prüft die Epoche bei Schreibvorgängen und Bestätigungen.
4. Ausschließlich Backend-Dienste außer Dienst stellen. Der Owner führt die Anwendungen weiter aus und zeichnet weiterhin Protokolle auf.
5. Den Kandidaten starten und die bestehende Infrastruktur übernehmen. Öffentliches RPC freigeben und die Metrik-Abfragen fortsetzen, sobald der Kandidat bereit ist.
6. Öffentliche Bereitschaft, Owner-Identität, Epoche, Anwendungs-PIDs, Startzeiten und Neustartzähler verifizieren. Erst danach die Außerdienststellung abschließen.

**Wenn der Handoff vor der Außerdienststellung in ein Timeout läuft.** Das bedienende Backend
nimmt die Abfragen wieder auf. Prüfen Sie `omnitron --json backend installation` auf eine
unvollständige Aktivierung und `omnitron --json status` auf die Owner- und Anwendungsgenerationen.
`omnitron --json metrics` zeigt den letzten festgeschriebenen Schreibvorgang, wartende Samples
und die Anzahl der in diesem Prozess verworfenen Samples an.

Ein bedienendes Backend, das ab `0f4b697b` oder einem Nachfolger gebaut wurde, meldet,
worauf es beim Erreichen der 30-Sekunden-Frist gewartet hat. Beispielsweise kennzeichnet
`child metric sampling` einen ausstehenden Abruf, `metric storage flush` die Persistierung und
`writing the firing delivery receipt` einen Datenbankschreibvorgang nach dem Versand eines
Alerts. `pendingSamples` und `writing` zeigen die Metrik-Warteschlange zu diesem Zeitpunkt an.
Die Metrik-Persistierung kann abgeschlossen werden, während eine Benachrichtigung noch
ausgeliefert wird. Ältere Builds meldeten für all diese Wartezeiten ein einziges Metrik-Timeout.

Ein Pool kann einen Worker nach dem Handoff im Rahmen seiner normalen Recycling-Richtlinie ersetzen. Vergleichen Sie zuerst das zum Zeitpunkt der Übergabe erfasste Inventar. Bei einer späteren PID-Änderung ordnen Sie die Worker-ID im Owner-Protokoll ihrem Recycling-Grund (zum Beispiel `max_lifetime`) und ihrem Exit-Code zu.

Ein fehlgeschlagener Kandidat wird gestoppt und das vorherige Artefakt unter einer neuen Epoche gestartet. Ein Rollback verwendet keine alte Berechtigung wieder. Kann der Erhalt der Identität oder des Inventars nicht nachgewiesen werden, bricht die automatische Wiederherstellung ab, statt zu raten, welche Prozesse beendet oder neu gestartet werden müssen.

Ein Dienst, der vor dem Erstellen eines Containers fehlgeschlagen ist, kann seinen Fehlerzustand übertragen, wenn eine native Docker-Inspektion bestätigt, dass der Container nicht vorhanden ist. Der Checkpoint bindet dieses Nichtvorhandensein getrennt vom gewünschten Dienst und seinem Fehler; der Kandidat verifiziert es erneut und bewahrt den Fehlerzustand. Ein nicht erreichbarer Docker-Daemon ist kein Nachweis für das Nichtvorhandensein. Ein fehlender, zuvor beobachteter Container, eine geänderte Container-Identität oder -Spezifikation sowie ein Legacy-Checkpoint ohne diesen Nachweis lehnen die Übertragung weiterhin ab. Ein Handoff repariert keine Infrastruktur und macht keinen fehlgeschlagenen Dienst wieder gesund.

### Früheren Mount-Beleg verifizieren {#historical-mounts}

Einige ältere Backends haben Mounts in der von Docker zurückgegebenen Reihenfolge
aufgezeichnet. Während des Handoffs prüft der Kandidat jeden beibehaltenen Container einmal.
Wenn der kanonische Vergleich abweicht, kann der Kandidat den vollständigen früheren Beleg
mit denselben Beobachtungen in ihrer ursprünglichen Reihenfolge vergleichen. Er darf keine
Vergleichsformate über Dienste hinweg mischen oder alternative Reihenfolgen ausprobieren.

Nach einer Übereinstimmung verwendet der Monitor kanonische Vergleiche. Er behält die
ursprüngliche Genehmigung für die Wiederherstellung bei und prüft die Ressourcen bei der
Rückkehr erneut. Fehlt ein erforderlicher Nachweis, bricht der Handoff ab. Eine geänderte
Gateway-Datei erfordert eine separate
[geprüfte Konfigurationsaktualisierung](./releases.md#prepare-gateway). Ein laufender
Container allein kann nicht belegen, welche Konfiguration seine Worker geladen haben.

## Wiederherstellung nach einem Backend-Absturz {#recovery-after-a-backend-crash}

Ein versiegeltes residentes Backend führt ein privates Recovery-Journal neben dem Owner-Socket in `execution/recovery.db`. Es nutzt den Daemon-SQLite-Store mit `synchronous=FULL` wieder. Bevor es die Eigentumsbuchführung ändert, macht es das vorherige Zertifikat dauerhaft ungültig; ein fehlgeschlagener Schreibvorgang lehnt die Mutation ab. Der letzte Snapshot bleibt privat zur Diagnose verfügbar, wird aber niemals als aktuelles Recovery-Zertifikat akzeptiert.

Alle fünf Sekunden liest ein ruhiges Backend seine Owner-, Projektregister- und Infrastrukturbuchführung aus, ohne den Ingress zu leeren (Drain), Container bereitzustellen oder Anwendungen anzuhalten. Es veröffentlicht nur eine stabile Generation ohne unvollständige Execution-Mutation oder Lebenszyklus-Operation. Aktive SSH-Sitzungen, Übertragungen, Pipelines und Builds verhindern eine Zertifizierung. Unveränderte Snapshots werden nicht neu geschrieben. `execution.recovery` meldet `pending`, `ready` oder `unavailable` zusammen mit dem Grund; eine ausstehende Operation ist kein Gesundheitsfehler der Anwendung.

Führen Sie `omnitron backend recover` ohne Checkpoint aus, um ein abgestürztes Backend aus seinem aktuellen Zertifikat wiederherzustellen. Es lehnt einen aktiven Controller, eine unvollständige Aktivierung, ein unverifiziertes oder abweichendes ausgewähltes Artefakt, ein extern geändertes Projektregister, eine geänderte Owner-/Controller-Freigabe (Grant) sowie jede Abweichung im aufgezeichneten Anwendungsinventar ab. Die Infrastrukturübernahme prüft die tatsächlichen Container-Spezifikationen vor der öffentlichen Bereitschaft. Die Wiederherstellung bezieht einen frischen abgeschirmten (fenced) Grant und verwendet denselben validierten Austauschpfad wie ein geplantes Update; sie wiederholt niemals den Anwendungsstart oder Migrationen.

Ein Absturz während einer Mutation kann die Wiederherstellung unzertifiziert zurücklassen. Ein geändertes Prozessinventar – einschließlich eines Anwendungsneustarts nach der Zertifikatserstellung – erfordert ebenfalls einen Abgleich statt einer automatischen Übernahme. Nutzen Sie den gemeldeten Grund und das private Journal zur Untersuchung; stoppen Sie keinen laufenden Owner, um die Prüfung zu bestehen. Wird die Wiederherstellung selbst nach der Vorbereitung ihres Grants unterbrochen, zeichnet die Runtime-Installation den expliziten Handoff-Checkpoint für `omnitron backend recover /absolute/private/handoff-ID.json` auf.

Zusätzliche gezielte Wiederherstellungs- und Upgrade-Steuerungen:

- **Rollback auf zertifizierten Kandidaten:** Wenn ein Kandidaten-Backend bereits sein
  eigenes Recovery-Zertifikat veröffentlicht hat, bevor eine abschließende Inventarprüfung
  fehlschlug, zeigen Sie eine Vorschau an und führen das Rollback mit
  `omnitron backend recover <checkpoint> --certified-candidate --check` sowie
  `--review <sha256>` aus.
- **Kalte Wiederherstellung des aktuellen Zustands:** Nachdem ein geprüfter Writer unter
  einem `unconfirmed`-Hold beendet wurde, inspizieren Sie
  `omnitron backend installation --recovery` (`userServiceBinding`) und prüfen Sie die
  Wiederherstellung mit `omnitron backend recover --current-state --check`, gefolgt von
  `--review <digest>`.
- **Guardian-Checkpoint & vorgeprüftes Upgrade:** Bereiten Sie einen Guardian-Austausch
  aus einem bestehenden Recovery-Checkpoint mit
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` vor oder
  führen Sie ein Upgrade aus, das an eine gespeicherte Prüfdatei gebunden ist, mit
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Fortschrittsberichterstattung, Revalidierung & automatisierter lokaler Abgleich:** Setzen Sie
  `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` zeilenweise getrennte
  Fortschrittsereignisse auf stderr zu streamen. Verwenden Sie für einen unveränderten lokalen
  Entwicklungsbereich `pnpm exec xec update local-auto --status` und
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (wartet bis zu 60 s auf jeder
  Seite auf vorübergehende `pending` Recovery-Zertifikate mit `code: 'execution-busy'` während
  des Herunterfahrens/Startens; verwendet eine verifizierte installierte Runtime und einen passenden
  vorbereiteten Plan aus einem vorangegangenen `--dry-run` wieder, baut den Controller inkrementell
  über Turbo und löst dabei den Controller-Verifier aus seinem eigenen Paket auf, und berücksichtigt
  `OMNITRON_DEV_BUILD_ENV` für explizit in einer Allowlist aufgeführte Compiler-Umgebungsvariablen),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`), wenn ein früheres lokales Backend überbrückt wird, das
  älter als die Checkout-Gateway-Neustart-Wiederherstellung ist, oder
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` für Host-Upgrades
  (einschließlich residenter Handoffs des Linux-User-Managers `kind: 'user'`, die mit
  `xec host-operator --user-pair` bereitgestellt wurden, wobei `verifyManagedBoot` installierte
  Quittungen, ausführbare Dateien, Infrastruktur und Release-Bäume über residente Neustarts hinweg
  erneut nachweist).
- **Rollback-Kompatibilität für Studio und Flows:** Bevor Sie einen Controller auf ein älteres
  versiegeltes Release zurücksetzen, prüfen Sie `shared/controller-journal-formats.json`
  (`studioProviders: 1`) und beenden (drain) oder schirmen (fence) Sie aktive Studio-Team-Züge,
  gleichzeitige Adapter-Sitzungen und Peer-Flow-Übertragungen ab; ein älterer Controller, der vor
  einem Journal-Format liegt, kann neuere Raum- oder Flow-Übertragungsdatensätze nicht sicher
  wieder öffnen.

Das Journal selbst installiert keinen OS-Supervisor und verspricht keine Wiederherstellung bei einem Owner- oder Host-Ausfall. Der unverwaltete Modus erfordert weiterhin einen Operator oder einen externen Controller, der die Wiederherstellung aufruft, nachdem nachgewiesen wurde, dass das Backend beendet ist.

## Unabhängige OS-Überwachung {#independent-os-supervision}

Bei aktiviertem `executionHost.enabled` schreibt `omnitron service install --prepare` einen prüfbaren Plan unter `runtime/supervision-plan`, ohne Prozesse zu stoppen oder OS-Dienste zu laden. Der Plan enthält die private Runtime-Konfiguration sowie beide Dienstdefinitionen. Bei einem aktiven Backend erfordert die Vorbereitung dessen aktuelles Wiederherstellungszertifikat und übernimmt die Umgebung von diesem Prozess. Sie wartet bis zu 15 Sekunden auf ein ausstehendes Zertifikat und gibt zwischen den Versuchen das Installations-Lease frei, damit der Publisher Fortschritte machen kann. Jeder Versuch wiederholt die Zulassungsprüfungen; das Zertifikat muss sowohl zur aktuellen Backend-PID als auch zur ausgewählten Runtime passen. Eine abgelaufene Wartezeit meldet die konkrete Ablehnung und veröffentlicht keinen Teilplan. Dieses Warten stoppt niemals Prozesse und umgeht auch nicht die Wiederherstellungsvalidierung. Die Installation behält die vorbereitete Umgebung über die Pause hinweg bei, anstatt sie durch die Werte der installierenden Shell zu ersetzen. Ein aktiver, nicht verwalteter Owner kann die OS-Dienst-Eigentümerschaft nicht im laufenden Betrieb ändern: Führen Sie vor `omnitron service install` einen kontrollierten initialen Shutdown durch. Die Installation lehnt ein laufendes Backend oder einen laufenden Owner ab, anstatt sie implizit zu stoppen.

Der Standardplan bindet beide Rollen an die ausgewählte Runtime. Um einen anderen
installierten Owner vorzubereiten, verwenden Sie `omnitron service install --prepare --owner-runtime <sha256>`.
Der reguläre Artefakt-Verifier prüft dessen versiegelte Bytes, native Kompatibilität und
Ausführungsfähigkeiten gegen das ausgewählte Backend. Der Plan erfasst beide Hashes
und rendert jede Rolle aus ihrer eigenen ausführbaren Datei; die Installation erfordert denselben Owner-
und ausgewählten Backend-Hash sowie denselben Service-Scope. Dies ermöglicht eine explizit qualifizierte
Wiederherstellungskombination, ohne generierte Dienstdateien zu bearbeiten. Eine Anwendungs- oder Datenschema-Kompatibilität
wird dadurch nicht nachgewiesen: Qualifizieren Sie diese separat, einschließlich etwaiger Einschränkungen beim Source-Watch.

Nachdem Sie die Instanz gestoppt haben, wiederholen Sie `omnitron service install --prepare`, um
einen anderen installierten Owner oder ein neu ausgewähltes Backend zu prüfen. Die Vorbereitung validiert
Struktur, Instanz, Ausführungsverzeichnis, Service-Scope und native Rollenidentitäten
des gespeicherten Plans. Sie kopiert die gespeicherte private Umgebung exakt, einschließlich ihrer
Secrets, selbst wenn die vorbereitende Shell keine entsprechenden Variablen besitzt. Ein ungültiger
gespeicherter Datensatz wird abgelehnt; die Vorbereitung ersetzt ihn nicht durch Shell-Standardwerte.
Prüfen Sie den neuen Plan vor der Installation. Die Installation lehnt geänderte Owner-
oder Backend-Auswahlen weiterhin ab, bis eine explizite Vorbereitung diese Bindungen aufgezeichnet hat.

Vorbereitung und Installation teilen sich die Runtime-Operationssperre. Die Installation erfordert außerdem,
dass launchd-Jobs entladen oder systemd-Units inaktiv ohne eingereihten
Job sind, und prüft Prozessnachweise erneut, bevor aktive Dateien geschrieben werden. Unbekannte OS-Abfrageergebnisse
lehnen die Installation ab. Verlangen Sie für ein geplantes Owner-Wartungsfenster zuerst ein bereites
Wiederherstellungszertifikat, einen bereiten Guardian ohne ausstehende Operation sowie eine stabile
Runtime-Auswahl; ein Zertifikat kann bereit werden, bevor ein Handoff abgeschlossen ist.

Prüfen und stoppen Sie für ein Owner-Wartungsfenster jeden Anwendungs-Stack mit
`stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie anschließend
denselben Modus mit dem zugehörigen Prüf-Digest aus. Dadurch bleiben Datenbanken, Caches, andere Stack-Container,
Eigentümerschaft und ausgewählte Releases erhalten, während die Wiederaufnahme der Anwendung
dauerhaft deaktiviert und Watcher-/Wiederherstellungsstarts abgeschottet werden. Bestätigen Sie das Beenden der Prozesse und jede
Knotenquittung, bevor Sie die nativen Owner-Dienste herunterfahren. Ersetzen Sie dies nicht durch einen
vollständigen Stack-Stopp, wenn der Plan erfordert, dass die Infrastruktur verfügbar bleibt.
Beibehaltene Container allein beweisen noch nicht die Sicherheit der Anwendungs- oder Datenschema-Wiederherstellung;
qualifizieren Sie die exakten Releases und die Domänen-Wiederherstellung separat. Nachdem der neue Owner
verifiziert wurde, starten Sie die geprüften Releases explizit und prüfen Sie deren Zustand. Ein Backend-
oder Owner-Neustart darf den Wartungsstopp nicht stillschweigend rückgängig machen.

Der Owner läuft unter macOS in `dev.omnitron.owner` oder unter Linux in `omnitron-owner.service`. Der bestehende Daemon-Dienst führt einen Guardian aus, der alle Backend-Generationen besitzt. Er verwendet dieselben Austausch- und zertifizierten Wiederherstellungsfunktionen wie die CLI. CLI-Upgrades und Wiederherstellungen delegieren über dessen privaten Unix-Socket, sodass ein über die Shell gestarteter Nachfolger der OS-Überwachung nicht entkommen kann. Die private Steuerungsidentität des ausgewählten Backends bestimmt dessen Instanzverzeichnis vor dem Supervisor-Lookup; ein benutzerdefinierter öffentlicher Socket wird niemals auf die Standardinstanz der aufrufenden Shell umgeleitet. Die Wiederherstellung bezieht die Instanz aus dem validierten Checkpoint oder dem zertifizierten Journal und prüft deren Ausführungsverzeichnis. Ein Guardian lehnt das Upgrade oder die Wiederherstellung einer anderen Instanz ab. Kein öffentlicher HTTP-Endpunkt legt diesen Socket offen.

Eine periodische Zustandsprüfung durch den Guardian stellt keine Operator-Operation dar. Ein Befehl kann die Zulassung reservieren, während diese schreibgeschützte Prüfung abgeschlossen wird, für höchstens zehn Sekunden. Ein zweiter Befehl, eine aktive Wiederherstellung oder ein Shutdown wird abgelehnt. Die Zulassung wiederholt die Isolationsprüfungen, bevor die Arbeit beginnt. Ein abgelaufener Befehl wird niemals später ausgeführt, und `operationPending` schließt den reservierten Befehl ein. Die Korrektur liegt im Guardian: Der alleinige Austausch des Backends kann das Zulassungsverhalten eines älteren Guardians nicht aktualisieren.

Bevor das Backend den verwalteten Owner akzeptiert, verifiziert es die nativen launchd-/systemd-Haupt-PIDs, seinen Guardian-Elternprozess und unter Linux getrennte Owner-/Backend-cgroups. Konfigurations- oder Umgebungs-Flags allein können keine Isolation herstellen. Diensteinstiegspunkte verifizieren ihr gepinntes Artefakt vor dem Importieren der Runtime. Backend-Kandidaten verbleiben in der Prozessgruppe des Guardians; der Owner und die Anwendungsprozesse verbleiben in ihrem separaten Dienst.

Stirbt ein Backend, stellt der Guardian es nur aus einem zertifizierten Checkpoint oder einer aufgezeichneten unterbrochenen Aktivierung wieder her. Stirbt der Guardian, startet das Betriebssystem ihn neu und dieselben Eigentümerschaftsprüfungen greifen. Wiederherstellungsversuche nutzen ein begrenztes Backoff und bewahren den Grund auf, wenn der Zustand nicht nachgewiesen werden kann. `omnitron service status` liest die Guardian-Diagnose selbst dann aus, wenn das Backend nicht verfügbar ist; die privaten Dateien `execution/supervisor.log`, `supervisor-state.json` und `backend-startup.log` liefern die zugrunde liegenden Nachweise. Ein laufendes, nicht verifiziertes Backend wird niemals dupliziert oder automatisch beendet.

Der Owner-Dienst startet nach einem Absturz innerhalb desselben Host-Boots bewusst nicht automatisch neu. Einige klassische Anwendungen verwenden separate Prozessgruppen, sodass ein neuer Owner nicht davon ausgehen kann, dass alle Prozesse seines Vorgängers verschwunden sind. Eine dauerhafte Quittung unterscheidet zwischen sauberem Shutdown, einem neuen Host-Boot und unsicherer Eigentümerschaft. Bereinigen Sie die überlebenden Prozesse vor der Owner-Wiederherstellung; das bloße Ändern der Quittung stellt keine Bereinigung dar. Ein reguläres `omnitron down` stoppt sowohl die Dienste als auch die Anwendungen, und `omnitron up` startet sie wieder. Reine Backend-OS-Neustarts behalten Anwendungen bei, wenn ein zertifizierter Checkpoint verfügbar ist.

Für den System-Scope führen Sie die Vorbereitung als Nicht-Root-Instanzbesitzer mit `omnitron service install --scope system --prepare` durch und lassen anschließend die geprüften Unit-Dateien durch einen Administrator an den gemeldeten Pfaden installieren. System-Units benennen dieses Konto explizit. Bereiten Sie die Anwendungs-Runtime nicht als Root vor und kopieren Sie keine Secrets in Unit-Umgebungsdirektiven. Der private Überwachungsdatensatz behält erforderliche Runtime-Umgebungswerte bei; Unit-Definitionen enthalten lediglich den Instanzpfad.

### Migration eines bestehenden Linux-Knotens {#migrating-an-existing-linux-node}

Ein gekoppelter Daemon besitzt seine Anwendungsprozesse. Dessen erster Übergang zu unabhängigen Systemdiensten erfordert einen kontrollierten Anwendungsneustart. Nachfolgende **Backend**-Austausche behalten den Owner, die Anwendungs-PIDs und die Runtime-Abhängigkeitsbindungen bei. Der Austausch des Owners selbst erfordert weiterhin ein Wartungsfenster.

Bereiten Sie eine versiegelte Kopie unter Verwendung der Node-Executable und der installierten Abhängigkeiten dieses Knotens vor. Bevor Sie irgendetwas stoppen, validieren Sie dessen Anwendungs-Bootstrap-Reader, den Betriebszustand, die Berechtigungen des privaten Sockets, die native Supervisor-Identität und die gespeicherte Umgebung. Sichern Sie die alte Konfiguration, Unit-Definitionen, Projektregistrierungen und Online-SQLite-Backups; bereiten Sie die neuen Owner-/Backend-Units sowie ein konkretes Rollback-Verfahren parallel zur laufenden Installation vor.

Ein Owner-Austausch erfordert zudem Kaltstart-Wiederherstellungsprüfungen der Anwendungen in beiden
Richtungen. Führen Sie die reguläre Release-Zulassung gegen die tatsächlichen Projektregistrierungen,
Konfigurationseingaben und ausgewählten Archive für den Kandidaten sowie für das
Rollback aus. Ein beibehaltenes Start-Handle einer laufenden Anwendung beweist nicht, dass ein
neuer Owner deren Release nach einer Änderung dieser Eingaben laden kann. Erfolgreiche Backend-Handoff-Prüfungen
allein qualifizieren diese Wiederherstellung nicht. Beheben Sie Deklarationsabweichungen
vor dem Wartungsfenster; umgehen Sie während der Wiederherstellung keine Digest-Verifizierung.

Bootstrap-Kindprozesse und Pools verwenden das deklarierte `cwd` der Anwendung und fallen andernfalls
auf deren Projektverzeichnis zurück. Persistente Dateien gehören dorthin oder in ein explizit
konfiguriertes Datenverzeichnis, niemals in die versiegelte Owner-Runtime. Validieren Sie diese
Grenze mit echten Kindprozessen; ein unveränderter Paket-Hash entschuldigt keine
unerwarteten Schreibvorgänge in einen installierten Runtime-Verzeichnisbaum.

Behalten Sie das bestehende Instanzkonto, das Home-Verzeichnis und die Anwendungs-Abhängigkeitsbindungen bei. Der Wechsel einer unter Root laufenden Bestandsinstallation auf ein anderes Konto ist eine separate Migration: Er kann Anwendungsdateien, Zugangsdaten und den Container-Zugriff beeinträchtigen. Der automatische Ablauf `service install --prepare` erfordert für neue Systeminstallationen weiterhin ein Nicht-Root-Konto. Eine vom Administrator geprüfte Migration einer bestehenden Instanz im Root-Besitz muss diese Identität und die privaten Steuerungspfade explizit beibehalten; sie autorisiert weder einen zweiten Daemon noch gemeinsam genutzte Sockets.

Deaktivieren Sie während des genehmigten Wartungsfensters das File-Watching, stoppen Sie die Anwendungen geordnet, verifizieren Sie, dass deren Prozesse beendet wurden, und legen Sie anschließend den alten Daemon still. Aktivieren Sie die residente Ausführung, wählen Sie die versiegelte Runtime aus und installieren Sie die beiden unabhängig überwachten Dienste. Starten Sie den Owner vor dem Backend. Bestätigen Sie den ursprünglichen Anwendungsbestand, den Betriebszustand, das bereite Wiederherstellungszertifikat, die getrennten nativen cgroups sowie die dauerhafte Log-Zustellung, bevor Sie zum nächsten Knoten übergehen.

Planen Sie Prozessstart und Domänenbereitschaft getrennt. Ein Stream-Prozessor kann
online sein, während er ein vollständiges Beobachtungsfenster rekonstruiert; eine gesunde Verbindung
oder eine laufende PID ist kein Nachweis dafür, dass seine Ausgaben verwendbar sind. Bemessen Sie das
Akzeptanzbudget anhand der realen Datenanforderungen, Startlatenz und Abtastkadenz der Workload.
Beispielsweise kann ein fünfminütiges Eingabefenster an der Grenze eine weitere volle Minute
erfordern. Ein pauschales vierminütiges Health-Timeout würde ein unnötiges
Rollback erzwingen und eine zweite Lücke in dieser Eingabe erzeugen.

Erfassen Sie die letzte ausstehende Prüfung, deren Grund und die verstrichene Wartezeit. Eine spätere
erfolgreiche Verbindung ersetzt einen früheren Socket-Fehler in der Diagnose; melden Sie
diesen veralteten Fehler nicht, wenn tatsächlich der Domänenzustand der Blocker ist. Bewahren Sie das
ursprüngliche Zustandsergebnis auf und halten Sie abhängige Ausgaben zurück, bis die Prüfung bestanden ist. Fingieren Sie niemals
Vollständigkeit, spielen Sie keine verpasste Prognose erneut ab und starten Sie keinen gesunden
Collector wiederholt neu, um eine Datenfenster-Warnung zu beseitigen. Nehmen Sie dieselben Bereitschaftsanforderungen
in die Rollback-Verifizierung auf. Wenn die Wiederherstellung der Runtime erfolgreich war, die Datenbereitschaft
jedoch noch aussteht, melden Sie diese Zustände getrennt und verifizieren Sie die Erholung, bevor Sie das
Wartungsprotokoll schließen.

Ein Rollback stellt die Dienst-Eigentümerschaft, die Konfiguration und die beibehaltene Runtime wieder her. Es muss zunächst nachweisen, dass der neue Owner und seine Anwendungsprozesse gestoppt wurden. Behalten Sie neu geschriebene Logs, Replikationsbestätigungen und Anwendungsdaten bei: Spielen Sie keinen SQLite-Snapshot aus der Zeit vor dem Übergang darüber zurück. Bewahren Sie die Runtime- und Ausführungsjournale des fehlgeschlagenen Übergangs zur Diagnose auf.

Das Remote-Anwendungs-Deployment erkennt ein stabiles, versiegeltes verwaltetes Backend anhand seiner ausgewählten Runtime, des nativen Guardian-Elternprozesses und der getrennten Owner-/Backend-cgroups. Eine veraltete Auswahl oder ein nicht passender Prozess wird abgelehnt. Der gekoppelte `fleet upgrade`-Workflow lehnt einen unabhängig überwachten Knoten ab, bevor irgendeine Anwendung gestoppt oder neu gebunden wird. Verwenden Sie `fleet rollout` für registrierte verwaltete Remote-Backends und `backend upgrade <sealed-runtime>/packages/0/dist` für den lokalen Supervisor. Behalten Sie Framework-Bundles bei, die noch von Anwendungen referenziert werden.

## Prüfsummen-Metadaten für bestehende Migrationen {#checksum-metadata-on-existing-migrations}

Das Hinzufügen einer deklarierten Prüfsumme zu einer bestehenden prozeduralen Migration ändert deren Schema-Operation nicht. Die gemeinsame Kompatibilitätsprüfung, die bei der Kaltauswahl und beim Backend-Austausch verwendet wird, lässt diese Änderung nur zu, wenn alle Migrationsdateien und -ordner unverändert sind und die ausführbare Syntax der Registry nach dem Entfernen dieser literalen Prüfsummen-Eigenschaften identisch ist. Namen, Reihenfolge, importierte `up`/`down`-Bindings und SQL-Migrationsreferenzen müssen unverändert bleiben. Dynamische Einträge, geänderte Bodies, Hooks, zusätzliche Anweisungen sowie das Ersetzen einer bereits deklarierten Prüfsumme werden abgelehnt. Die Inspektion parst die Registries, ohne sie zu importieren oder Migrationscode auszuführen.

Ein älterer Guardian vergleicht die vollständige Registry weiterhin Byte für Byte. Die Kandidaten-CLI erläutert diese Einschränkung, bevor ein Drain gestartet wird. Verwenden Sie den [bestehenden Guardian-Übergang](#updating-the-guardian), um einen Guardian mit `migrationChecksumMetadata: 1` zu installieren, wobei das ausgewählte Backend, der Execution Owner und die Anwendungsprozesse beibehalten werden. Wiederholen Sie anschließend `backend upgrade --check` und den geprüften Backend-Übergang. Dies erfordert keinen Austausch des Owners; andere Änderungen der Owner-Fähigkeiten bleiben ein separater Wartungsvorgang.

Durch diese Kompatibilitätsprüfung werden keine Zeilen der Migrationshistorie umgeschrieben oder übernommen. Historische Null-Prüfsummen bleiben unbekannt, einschließlich ihrer ursprünglichen Ausführungszeiten. Ein Rollback auf eine ältere Registry kann Prüfsummen-Deklarationen entfernen, löscht jedoch niemals aufgezeichnete Prüfsummen aus der Datenbank. Diese ältere Runtime ist möglicherweise nicht in der Lage, diese Deklarationen zu verifizieren; sie darf nicht als neuer Integritätsnachweis ausgewiesen werden. Geändertes SQL/Schema erfordert weiterhin den separaten Schema-Plan weiter unten.

## Kompatible Schema-Erweiterung {#compatible-schema-expansion}

Schema-Änderungen und Backend-Austausch sind getrennte Vorgänge. `omnitron backend schema prepare` liest die Datenbank des laufenden Masters und speichert einen privaten Plan; `omnitron backend schema apply` wendet diesen Plan an oder setzt ihn unter demselben Kysera-Advisory-Lock wie normale Omnitron-Migrationen fort.

Wenn der aktive Launcher älter ist als diese Befehle, rufen Sie den verifizierten Kandidaten direkt auf: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Die Installation eines Artefakts allein wählt es weder aus noch aktualisiert es den laufenden Launcher. Nach erfolgreicher Backend-Aktivierung verwendet der stabile Launcher das ausgewählte Release.

Aktivieren Sie vor der Vorbereitung eine Kompatibilitätsbrücke, die das Schema-Erweiterungsprotokoll 1 unterstützt, während die bestehende Migrations-Registry beibehalten wird. Aktualisieren Sie bei unabhängigen Diensten den Guardian auf ein Release, das Schema-Pläne versteht. Beide Schritte erhalten den Execution Owner und die Anwendungsprozesse. Ein Legacy-Backend ohne das Kompatibilitätsprotokoll wird abgelehnt.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Die Vorbereitung installiert den versiegelten Kandidaten, ohne ihn als Backend auszuwählen oder auszuführen. Ab Omnitron 0.4.13 verwendet sie dieselbe aktuelle Ownership-Prüfung wie das Backend-Handoff: Ein bekanntes, lokal im Besitz befindliches Backup darf weiterlaufen, während die Datenbank inspiziert wird. Diese Prüfung bricht weder das Backup ab noch zertifiziert sie die Wiederherstellung. Das Anwenden des Schemas erfordert weiterhin ein aktuelles Idle-Recovery-Zertifikat; durch die Vorbereitung allein wird keine DDL autorisiert. Der Plan identifiziert beide vollständigen Runtime-Hashes, die Instanz, die tatsächliche PostgreSQL-Datenbank- und Schema-Identität, unveränderte Migrations-Bodies, die geordnete Registry, exakte neue Prüfsummen, die aktuelle Historie sowie den beibehaltenen Owner. Er enthält kein Datenbankpasswort. Es qualifizieren sich nur Migrationen, die in der geprüften Policy des Kandidaten explizit als abwärtskompatible Erweiterungen deklariert sind. Ein neuer Dateiname allein reicht nicht aus. Die veröffentlichte Policy für 0.4.13 deckt Replication-Receipt-Ergebnisse, Metrik-Historie, Cluster-Leases und nullable Pipeline-Admission-Datensätze ab. Jeder Kandidat deklariert seine unterstützten Erweiterungen in `schema-expansion-policy.ts`. Ein Runtime-Rollback behält additive Spalten und deren Daten bei. Es darf keine destruktive Down-Migration ausführen, um geprüfte Anfragen oder die Wiederherstellungshistorie zu löschen. Qualifizieren Sie die beibehaltene Rollback-Runtime gegen das erweiterte Schema und dessen öffentliche DTO-Projektion.

Apply überprüft die Live-Instanz und die Auswahl erneut. Es veröffentlicht das exakte Kompatibilitäts-Receipt dauerhaft **vor** der Ausführung von DDL und prüft anschließend die Historie erneut auf der gesperrten Verbindung von Kysera. Die Erfassung von Datenbank-Locks ist auf fünf Sekunden pro Lock und einzelne Anweisungen auf sechzig Sekunden begrenzt; eine blockierte Datenbank führt zu einem Fehler, nicht zu einem unbegrenzten Warten auf das Schema. Eine Unterbrechung des Koordinators kann einen genehmigten Plan hinterlassen: Führen Sie denselben `apply`-Befehl erneut aus. Bereits committete Ergänzungen werden anhand ihrer aufgezeichneten Prüfsummen erkannt und nicht erneut ausgeführt. Unzusammenhängende Änderungen der Historie, Drift, fehlende Definitionen oder eine andere Datenbank stoppen den Vorgang.

Das Daemon-Journal speichert neue Inhaltsprüfsummen nun über die nullable Prüfsummenspalte von Kysera. Bestehende Namen, Zeitstempel und unbekannte Legacy-Prüfsummen bleiben unverändert; dadurch wird alter Quellcode nicht rückwirkend testiert. Eine schreibgeschützte Inspektion legt die Spalte niemals an. Während des Migrations-Setups fügt Kysera sie hinzu, während es seinen bestehenden Lock hält. Die bereitgestellte Journal- und Lock-Identität bleibt erhalten.

Eine Kompatibilitäts-Runtime akzeptiert eine zukünftige Migrationshistorie nur dann, wenn ein privates Receipt zu ihrem eigenen unveränderlichen Artefakt, den ursprünglichen Migrations-Bodies, der Datenbankidentität und jeder beobachteten zukünftigen Prüfsumme passt. Dies unterstützt auch einen Kaltstart, nachdem eine Migration committet wurde, der Koordinator jedoch beendet wird, bevor der Plan als abgeschlossen markiert ist. Unbekannte oder prüfsummenlose zukünftige Zeilen werden abgelehnt. Eine Kompatibilitäts-Runtime kann keine Migrationen zurückrollen, die ihr nicht gehören.

In Builds, die `d52ccdde` enthalten, fügt der Alert **Linux storage degraded** die PostgreSQL-Migration `018_host_storage_alert` auf dem Master und die Migration `002_host_storage_alert` auf SQLite-Nodes hinzu. Betreiben Sie vor der Erweiterung ein kompatibles Backend, das lokal erzeugte Alerts von Ereignissen unterscheiden kann, die von einem authentifizierten Node empfangen wurden. Omnitron verifiziert den beibehaltenen Writer und den exakten Migrations-Body. Ein früheres Ereignis, dessen Herkunft nicht festgestellt werden kann, bleibt als unverifiziert in der Historie. Der Master bindet das neue Schema in seinem lokalen Receipt an beide versiegelten Runtimes. Ein SQLite-Node wendet seine Migration beim Start an und kann mit intakter lokaler Historie zu diesem kompatiblen Backend zurückkehren.
[Host-Storage-Diagnose](./diagnostics.md#host-storage-health)

Um zur beibehaltenen Brücke zurückzukehren, verwenden Sie `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Das Schema bleibt erweitert. Sowohl Upgrade als auch Rollback validieren den angewendeten Plan und die Datenbank erneut; `--schema-plan` ist keine allgemeine Kompatibilitäts-Außerkraftsetzung. Bewahren Sie den Plan, das Receipt, den Receipt-Index und beide versiegelten Releases so lange auf, wie ein Rollback erforderlich bleibt.

Ab Omnitron 0.4.13 kann eine gestoppte verwaltete Instanz anhand derselben angewendeten Nachweise eine installierte Runtime auswählen:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Die Datenbank wird über die private verwaltete Umgebung inspiziert. Das ursprüngliche Rollback-Binary bleibt angeheftet; ein korrigierter Kandidat muss den vollständigen Master- und Node-Migrationsbaum des Ziels beibehalten. Veröffentlichte Genehmigung, Datenbankidentität, Registry-Reihenfolge, Prüfsummen und Historie werden erneut validiert. Die Inspektion nutzt schreibgeschützte PostgreSQL-Sitzungen. Es sind weder DDL noch eine neue Genehmigung impliziert. Die normale Anforderung eines gestoppten Dienstes und die Infrastrukturprüfung gelten weiterhin. Andere persistierte Formate, wie etwa ein geprüftes unbekanntes Backup, können unabhängig davon ein älteres Backend verbieten, selbst wenn dessen SQL-Schema kompatibel ist.

Nach einem Rollback auf Anwendungsebene kann das additive Schema bereits committet sein. Bereiten Sie für einen korrigierten Kandidaten mit **identischen Migrationsdefinitionen** ein neues Binding aus dem beibehaltenen, angewendeten Plan vor:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Die Vorbereitung verifiziert die ursprünglichen versiegelten Runtimes, die Datenbankidentität, die Registry-Reihenfolge, Migrations-Bodies, Prüfsummen und die vollständige Ausführungshistorie. Sie behält die ursprüngliche Baseline bei; unbekannte Legacy-Prüfsummen bleiben unbekannt. Das Anwenden des neuen Bindings übernimmt denselben Migrations-Lock und führt keine DDL aus, wenn die geprüfte Erweiterung bereits abgeschlossen ist. Ein unvollständiger Plan muss zuerst fortgesetzt werden; eine neue Migration, eine geänderte Historie oder eine fremde Rollback-Runtime wird abgelehnt. Der ursprüngliche Plan und das Receipt bleiben für Audit und Rollback verfügbar.

Dieser Workflow deckt derzeit Master-PostgreSQL-Erweiterungen ab. Lokale Node-SQLite-Übergänge, destruktive Schema-Änderungen, Reihenfolgeänderungen und Bearbeitungen bereits bereitgestellter Migrations-Bodies erfordern ein separates Rollout. Kein öffentlicher Console-Endpunkt kann Schema-Pläne oder lokale Artefakte ausführen.

## Den Guardian aktualisieren {#updating-the-guardian}

`omnitron backend guardian` verwaltet den Guardian unabhängig von der Backend-Auswahl und dem Execution Owner. Für unterstützte Benutzerdienste und qualifizierte Linux-Systemdienste im Besitz von Root speichert `omnitron backend guardian prepare` einen Plan, und `omnitron backend guardian apply` wendet ihn an oder setzt ihn fort:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Übergeben Sie an `guardian prepare` das versiegelte Runtime-Stammverzeichnis, nicht dessen Unterverzeichnis `packages/0/dist`. Dieses kompilierte Verzeichnis dient als Eingabe für `backend upgrade`; das Installationsprogramm des Guardians löst seine eigenen Dateien über das Runtime-Manifest auf. Ein überprüftes Rollback verwendet das jeweils für die Rolle erfasste Artefakt, wenn sich diese Releases unterscheiden.

Verwenden Sie eine Management-Runtime, die `--check` bereitstellt. Sie liest den vorbereiteten Plan und prüft das ausgewählte Backend, den Owner, das Inventar, ausstehende Vorgänge, die native Unit sowie die Linux-Stoppgrenze erneut, ohne den Übergang zu starten. Prüfen Sie vor der Freigabe `phase: prepared` und `checked: true`. Ein abgeschlossener Plan gibt seinen früheren Beleg mit `checked: false` zurück, was keine erneute Bereitschaftsprüfung darstellt. Bei der Anwendung werden die Prüfungen unter dem Installations-Lease erneut durchgeführt.

Wenden Sie nach der Prüfung der aktuellen Nachweise denselben Plan separat an.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Wenn der installierte Launcher älter ist als diese Befehle, rufen Sie die `node`-Programmdatei des Kandidaten und `packages/0/dist/cli/omnitron.js` direkt auf. Die Vorbereitung verifiziert und installiert die versiegelte Management-Runtime, erfasst die geladene Unit-Datei sowie die aktuellen Owner- und Anwendungsidentitäten und speichert einen privaten Plan. Sie stoppt keine Dienste. Der Datensatz enthält die ursprüngliche Supervision-Konfiguration und die Unit für die Wiederherstellung; veröffentlichen Sie deren Inhalte nicht.

Das bedienende Backend stellt seinen öffentlichen Socket-Pfad über seinen authentifizierten privaten Steuerungsdienst bereit. Für das Lesen dieser Konfiguration ist kein Wiederherstellungszertifikat erforderlich. Mit `backupHandoffProtocol: 1` erfasst der Plan außerdem exakt die lokal eigenen Backup-Versuche, die der Übergang abbrechen darf. Die Vorbereitung und `--check` prüfen diese Vorgänge nur. Wiederherstellungen, unbekannte Ergebnisse und Vorgänge ohne bestätigte lokale Eigentümerschaft bleiben Blocker.

Die Anwendung übergibt die überprüften Referenzen an den regulären Backend-Handoff. Vor der Vorbereitung und erneut gegen den eingefrorenen Checkpoint vor der Außerbetriebnahme des alten Guardians validiert der Übergang das ausgewählte Backend-Artefakt und den Übernahmevertrag erneut. Ein bereits abgeschlossener Versuch wird ohne Wiederholung beobachtet; ein neuer oder geänderter aktiver Versuch erfordert einen neuen Plan. Nachdem die freigegebenen Backups geleert wurden, holt das Backend seinen strikten Checkpoint ein und zeichnet eine Aktivierungsabsicht auf. Erst dann stoppt Omnitron den nativen OS-Job des Guardians, ersetzt dessen Unit und private Konfiguration und startet den neuen Guardian. Das bestehende Backend-Release wird mit einer neuen Controller-Epoche wiederhergestellt. Die Owner- und Anwendungsprozesse verbleiben in ihrem separaten Job. CLI- und Console-Anfragen pausieren, während die Backend-Steuerung wiederhergestellt wird.

Geht die Vorbereitungsantwort verloren, verbleibt der Plan im Zustand `preparing` mit einem persistierten SHA-256-`prepareBinding`, das Plan-ID, Runtime-Hash, PID, Auswahlrevision, Controller-Grant und Konfigurations-Digests festschreibt (und bei Abbruch gelöscht wird). Die Fortsetzung desselben Plans muss sein ursprüngliches Controller-Ticket und die passende Bindung vorfinden; eine nicht bestätigte Vorbereitung wird niemals wiederholt und aus einer fehlenden Antwort wird niemals auf Erfolg geschlossen.

Ein Pool kann einen Worker recyceln, während ein Plan auf die Überprüfung wartet. Wenn die schreibgeschützte Prüfung vor der Außerbetriebnahme ein geändertes Inventar ablehnt, erstellen Sie einen neuen Plan und prüfen Sie dessen neue PID- und Inventarnachweise. Bewahren Sie den alten Beleg auf. Eine Änderung nach Beginn des Übergangs erfordert eine Prüfung der ursprünglichen Phase und des Checkpoints.

Der Plan ist fortsetzbar: Führen Sie nach einer Unterbrechung des Koordinators denselben `apply`-Befehl aus. Er lehnt geänderte Units, einen anderen Owner, ein geändertes Anwendungsinventar oder eine widersprüchliche Aktivierung ab. Ein abgeschlossener Plan gibt seinen ursprünglichen Beleg zurück, ohne einen weiteren Prozess zu starten; verwenden Sie `omnitron backend status` für den aktuellen Zustand. Um zu einem früheren Guardian zurückzukehren, bereiten Sie einen neuen Plan für dessen aufbewahrte versiegelte Runtime vor. Es wird keine Datenbankmigration durchgeführt, und die Kompatibilitätsprüfungen für Backend-Kandidaten bleiben wirksam.

Der Austausch des Guardians unterstützt Benutzerdienste unter launchd/systemd sowie Linux-Systemdienste im Besitz von Root mit einer geladenen, unabhängig stoppbaren Unit. Im Systembereich prüft die Vorbereitung die installierte Unit, deren ausführbare Datei, die Stopp-Propagierung, Hooks und Drop-ins. Bei der Anwendung werden diese Eigenschaften erneut geprüft und das Konto, die Umgebung sowie das Arbeitsverzeichnis der Unit beibehalten. Bereiten Sie für Installationen, die vor dem abgesicherten Flotten-Handoff entstanden sind, einen separaten Guardian-Plan vor und prüfen Sie ihn. Die Aktualisierung der Runtime des Execution Owners erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Unter Linux darf die vollständige Guardian-cgroup ausschließlich den erfassten Guardian und das Backend enthalten, ohne belegte untergeordnete Gruppen. Eine Ablehnung meldet die relative Gruppe und die erwarteten/beobachteten PIDs getrennt von einem eingefrorenen oder mehrdeutigen Gruppenzustand. Eine Zustandsprüfung kann in der Stammgruppe kurzzeitig einen weiteren Prozess starten. Während der Vorbereitung kann Omnitron bis zu 1,5 Sekunden zwischen vollständigen Prüfungen warten, wenn beide ursprünglichen Prozesse vorhanden sind. Es verifiziert dieselben Prozesslebensdauern und akzeptiert den Plan erst, nachdem der zusätzliche Prozess beendet wurde. Bleibt die Ablehnung bestehen, prüfen Sie die gemeldeten PIDs. Ein fehlender Prozess, eine belegte untergeordnete Gruppe oder ein mehrdeutiger Gruppenzustand führt zum Fehlschlagen der Prüfung. Überprüfung und Anwendung prüfen den aktuellen Geltungsbereich sofort, einschließlich der Prüfung vor dem Stoppen der Unit.

Der Kernel definiert `cgroup.procs` als ungeordnete Prozessmenge und kann eine PID während eines Lesevorgangs wiederholen. Der Reader normalisiert die Reihenfolge und wiederholte Einträge, lehnt zusätzliche oder fehlende Prozesse aber weiterhin strikt ab. Prozesslebensdauern, Programmdatei-Identitäten und die cgroup-Zugehörigkeit werden unabhängig voneinander zweimal geprüft; die Normalisierung setzt diese Prüfungen nicht außer Kraft. Siehe die [Linux-cgroup-v2-Schnittstelle](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Der Wiederherstellungs-Checkpoint-Monitor wiederholt einen belegten Snapshot einmal nach 250 ms. Dadurch wird vermieden, dass ein kurzes Leeren von Metriken wiederholt in derselben Phase einer gemeinsamen Fünf-Sekunden-Periode abgetastet wird. Ein beschäftigter Owner wird niemals zertifiziert: Controller-Generation, laufende Vorgänge und Eigentumsrevision müssen weiterhin übereinstimmen. Ein dauerhaft beschäftigter Zustand bleibt `pending`, und das Stoppen des Monitors bricht den geplanten Wiederholungsversuch ab.

## Grenzen beim Herunterfahren des Owners {#owner-shutdown-boundaries}

Eine Owner-Aktualisierung ist ein separater Wartungsvorgang, getrennt von einem Backend-Handoff. Leeren Sie die Anwendungen über den privaten Steuerungsdienst des Owners, verifizieren Sie, dass deren PIDs beendet wurden, fordern Sie ein geordnetes Herunterfahren des Owners an und warten Sie auf den dauerhaft gespeicherten sauberen Beleg, bevor Sie den nativen Dienst entladen oder ersetzen. Eine Zeitüberschreitung bedeutet einen fehlgeschlagenen Übergang; starten Sie keinen zweiten Owner und fahren Sie nicht mit dem nächsten Host fort.

Neue systemd-Owner-Units verwenden `SendSIGKILL=no`, während ihre cgroup und `Restart=no` beibehalten werden. Eine Stopp-Zeitüberschreitung belässt ungelöste Prozesse für eine explizite Wiederherstellung; sie autorisiert keinen erzwungenen Kill. Bestehende installierte Units behalten ihre alten Einstellungen bis zu einer überprüften Unit-Aktualisierung bei. launchd behält sein endliches OS-Timeout bei: Schließen Sie das private geordnete Herunterfahren ab, bevor Sie dessen Job entladen, anstatt ein unendliches System-Shutdown-Timeout zu setzen.

Der Owner protokolliert die Phasen des Herunterfahrens (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Fehler beim Stoppen von Anwendungen überspringen nicht den abschließenden Beendigungsversuch des Prozessmanagers. Jeder fehlgeschlagene Schritt beim Stoppen einer Anwendung, Leeren des Managers, Beenden oder Persistieren verhindert einen sauberen Beleg; wiederholte Shutdown-Aufrufe behalten dieses fehlgeschlagene Ergebnis bei. Native PID-Lebensdauern und leere Prozessgruppen müssen weiterhin unabhängig verifiziert werden. Das öffentliche `stopAll` der Anwendung belässt den Manager nutzbar; nur der Owner/Lifecycle führt dessen endgültiges Herunterfahren durch. Bewahren Sie einen unsauberen Beleg und das native Journal auf. Die Wiederherstellung erfordert einen Nachweis über die erfasste Owner-Lebensdauer, das gestoppte Anwendungsinventar und leere OS-Prozessgruppen; das bloße Ändern eines Belegs ist niemals ein Nachweis. Bewahren Sie diese Nachweise und den ursprünglichen Beleg auf, wenn Sie eine explizite Abstimmung erfassen.

Die explizite Absturz-Abstimmung unterstützt launchd unter macOS sowie systemd-Systemdienste unter Linux. Die CLI versiegelt die native Beobachtung vor einem separat genehmigten Drain und verifiziert sie vor der Ausstellung einer einmaligen Bestätigung erneut. Die Vorbereitung erfordert, dass alle erfassten vorherigen Owner-Identitäten nachweislich nicht mehr existieren und kein aktiver Owner-Socket vorhanden ist. Ein verbleibendes Backend bzw. ein verbleibender Guardian und dessen Socket bleiben im versiegelten Inventar; sie verhindern nicht die Vorbereitung eines überprüfbaren Plans. Sie müssen zusammen mit allen erfassten Anwendungsprozessen und Sockets vor der Bestätigung gestoppt werden. Die Vorbereitung autorisiert niemals einen Drain und startet keinen neuen Owner. Der Ersatz-Owner prüft dieselben Nachweise unter einer Kernel-Sperre mit vererbtem Deskriptor (`lockf` unter macOS, `flock` unter Linux). Nach dem Beenden des Hilfsprozesses bleibt die Sperre durch Node gehalten; beim Tod des Prozesses wird sie ohne Löschen verwaister Sperrdateien freigegeben. Der ursprüngliche unsaubere Beleg bleibt intakt, und ein dauerhafter Verbrauchsdatensatz verhindert eine Wiederholung bei unterbrochener Veröffentlichung der Bestätigung.

macOS-Nachweise binden die launchd-Domäne und die Boot-Session-UUID, PID-Erstellungsidentitäten, beobachtete Nachfolgeprozesse, beibehaltene Prozessgruppen und Unix-Sockets des Ausführungsverzeichnisses. Sie umfassen auch Nicht-Node-Worker. Die Host- und Prozesslebensdauer-Fences teilen sich die stabile `kern.bootsessionuuid`; ein sich ändernder veralteter `kern.boottime`-Text ist niemals ein Nachweis für einen Neustart. Ein unsauberer Legacy-Beleg bleibt erhalten und kann nur durch eine explizite versiegelte Abstimmung an die aktuelle UUID gebunden werden. Saubere Legacy-Shutdown-Belege bleiben für einen normalen Start gültig; die Log-Zusammenführung behält nicht vergleichbare aktive Legacy-Schreiber bei. Prozesserstellungszeiten werden über einen gemeinsamen Identitätsvertrag in UTC für Log-Wiederherstellung, native Owner-Nachweise und Rollout-Koordination erfasst. Eine Legacy-Identität in Ortszeit bleibt mehrdeutig, solange ihre PID aktiv ist; eine Änderung der Zeitzone des Beobachters kann weder den Tod eines Prozesses beweisen noch einen Update-Fence freigeben. Neue macOS-Wiederherstellungspläne verwenden Protokoll 2, sodass ältere Wiederherstellungswerkzeuge sie ablehnen, anstatt die UTC-Identität fehlzuinterpretieren. Verwenden Sie für einen solchen Plan das aktuelle Wiederherstellungswerkzeug und den aktuellen Owner; ein Legacy-Owner erfordert ein separat geprüftes kompatibles Wiederherstellungsverfahren. Rollout-Journale behalten neben der kanonischen Lebensdauer ein Legacy-Erstellungsfeld mit dem Wert Null bei, damit ältere Backends bei einem Rollback konservativ einen aktiven Schreiber beibehalten. Anders als Linux-cgroups können Prozessgruppen keinen nicht erfassten Prozess aufdecken, der sich vor der Beobachtung abgekoppelt und einen neuen Elternprozess erhalten hat. Stellen Sie die vollständige erfasste Kohorte bereit und prüfen Sie den Drain unabhängig; unvollständige native Beobachtungen lehnen die Wiederherstellung ab. Die Wiederherstellung sendet niemals Signale an Prozesse und übernimmt niemals deren Handles. Siehe das [CLI-Wiederherstellungsverfahren](./cli.md#recover-after-an-execution-owner-crash).

## Log-Routing des Owners ändern {#changing-owner-log-routing}

Eine von einer aktuellen Omnitron-Version erzeugte launchd-Unit behält strukturiertes stdout zusammen mit stderr bei; systemd verwendet das native Journal. Pfade und Aufbewahrungsgrenzen finden Sie unter [Owner- und Supervisor-Journale](./observability.md#owner-and-supervisor-journals). Zuvor erzeugte launchd-Units können noch `StandardOutPath=/dev/null` enthalten.

Behalten Sie bei einer reinen Protokollierungskorrektur exakt die Owner-Runtime, die Node-Programmdatei, die Argumente, die Umgebung und die Neustartrichtlinie bei. Sichern Sie die installierte Unit und ändern Sie ausschließlich das stdout-Ziel. Bereiten Sie das Rollback vor, bevor Sie den Job entladen: Das bloße Ändern einer plist-Datei auf der Festplatte repariert nicht den stdout-Datenstrom des laufenden Owners. Stoppen Sie Backend und Owner geordnet, verifizieren Sie den sauberen Shutdown-Beleg des Owners, laden Sie den korrigierten Job neu und stellen Sie anschließend das Backend sowie das exakte Anwendungsinventar wieder her. Bestätigen Sie, dass neue JSON-Datensätze und stderr das Ziel erreichen. Schlägt der Start oder der Gesundheitszustand der Anwendungen fehl, stoppen Sie die Kandidaten-Jobs geordnet und laden Sie die gespeicherte Unit mit derselben festgeschriebenen Runtime erneut. Bewahren Sie Datenbanken und Experimentdaten auf; stellen Sie keinen veralteten Datenbank-Snapshot über neue Schreibvorgänge hinweg wieder her. Ein unsicheres Herunterfahren des Owners erfordert eine Abstimmung, keinen automatisch gestarteten zweiten Owner.

## Langlebige RPC-Clients {#long-lived-rpc-clients}

Das Backend stellt nach einem unterbrochenen privaten Socket auch die Verbindung zum residenten Execution-Owner wieder her. Jede Verbindung prüft Eigentümerschaft und Berechtigungen des Sockets erneut und verifiziert anschließend die Identität des Owners, bevor zurückgehaltene Ereignis-Cursor, Bestätigungen oder Mutationen gesendet werden. Ein anderer Owner wird niemals automatisch übernommen. Das Observation-Polling verwendet einen eigenen Transport mit einer Request-Deadline von vier Sekunden; eine langsame Monitoring-Anfrage kann weder verwaiste Polls ansammeln noch eine langlaufende Anwendungsoperation unterbrechen. Ein Bestätigungsfehler löst eine separate Diagnosemeldung getrennt von einem Observation-Fehler aus. Beide werden aufgelöst, nachdem die entsprechende Operation erfolgreich war.

Gleichzeitige Observation-Anfragen teilen sich dieselbe ausstehende Operation. Die Aktivierung von Replay wartet auf diese Operation – einschließlich Persistenz und Bestätigung –, anstatt vorzeitig zurückzukehren, weil bereits ein periodischer Poll läuft. Ein fehlgeschlagener Schreibvorgang oder eine fehlgeschlagene Bestätigung hinterlässt dennoch Einträge im Owner-Journal und löst die Zustellungsdiagnose aus; der Abschluss einer Observation allein ist kein Nachweis für eine dauerhafte Zustellung.

Die von `createDaemonClient()` zurückgegebenen Clients und der Fleet-TCP-Client verbinden sich beim nächsten Aufruf nach einer Trennung des Backends automatisch wieder. Mit `client.service(name)` bezogene Service-Handles bleiben verwendbar: Jeder Aufruf löst den Service gegen die aktuelle Verbindung auf. Netron bleibt weiterhin für Discovery, Serialisierung, Remote-Properties und Stream-Transport zuständig.

Wiederholte oder gleichzeitige `Netron.connect(address)`-Aufrufe teilen sich einen persistenten Peer auf dieser Instanz. Eine explizite Ersetzung bricht eine veraltete geplante Wiederverbindung ab. Getrennte Principals oder unabhängig verwaltete Verbindungen erfordern separate Netron-Instanzen mit eindeutigen IDs.

Binäre Transport-Handshakes haben eine begrenzte Lebensdauer. Ein Disconnect weist eine unvollständige Verbindung sofort zurück; das Stoppen von Netron bricht ausstehende Handshakes und Reconnect-Timer ab. Ein verspätetes Trennen einer vorherigen Verbindung kann keinen Ersatz-Peer mit derselben Identität entfernen.

Ein bereits gesendeter Aufruf wird bei einem Verbindungsabbruch sofort mit `TransportLostError` einschließlich seiner `pendingPacketId` zurückgewiesen. Dies ist ein unbekanntes Ergebnis, kein Request-Timeout. **Er wird niemals automatisch erneut abgespielt:** Eine fehlende Antwort beweist nicht, dass eine Mutation nicht festgeschrieben wurde. Prüfen Sie die Operations-ID oder den aktuellen Zustand, bevor Sie entscheiden, ob Sie erneut senden. Live-Streams und Referenzen, die der alten Verbindung gehörten, müssen von ihrem Consumer neu geöffnet werden.

Während einer geordneten Übergabe erhalten neue Anfragen und Aufgaben eine explizite `SHUTTING_DOWN`-Ablehnung, während zugelassene Arbeit ausläuft. Eine erzwungene Trennung kann weiterhin dazu führen, dass eine Antwort nicht verfügbar ist. Die Zustellung persistierter Logs und Metriken ist ein separates Protokoll: Journale/Outboxen behalten die ursprünglichen IDs bei, bis ein Datenbank-Commit bestätigt wurde, sodass verlorene Bestätigungen sicher erneut abgespielt werden können. Siehe [Erfassung, Persistenz und Replay](./observability.md#capture-persistence-and-replay). Generische RPC-Aufrufe, Live-Streams und beliebige Event-Handler erhalten durch eine Transport-Wiederverbindung keine dauerhafte Zustellung.

Aktualisieren Sie langlebige Consumer auf diesen Client, bevor Sie sich auf die Backend-Ersetzung verlassen. Eine Aktualisierung des Backends kann keinen Client-Code ersetzen, der bereits in einem anderen Prozess geladen ist; ältere Consumer, die einen rohen Service-Proxy behalten, benötigen einen separaten kontrollierten Neustart mit der aktualisierten Abhängigkeit. Pinnen Sie diese Abhängigkeit unabhängig vom Backend, insbesondere bei Anwendungen mit registrierten Runtime-Integritätsprüfungen.

## Kurzlebige Socket-Probes {#short-lived-socket-probes}

Titan PM prüft alte Unix-Socket-Dateien, bevor eine Entfernung in Betracht gezogen wird. Eine aktive Verbindung bleibt bis zum ersten Server-Greeting, bis EOF oder bis zu einer begrenzten Frist von 250 ms geöffnet; nur ein explizites `ECONNREFUSED` auf einem alten, keinem Prozess gehörenden Pfad erlaubt die Entfernung. Dies verhindert ein sofortiges Schließen, bevor eine beibehaltene Anwendung während des Backend-Starts ihr Greeting sendet.

Netron bricht außerdem ein ungesendetes Greeting ab, wenn die Verbindung geschlossen wird, und beobachtet das Schreibergebnis. Ein erwartetes Schließen vor dem Handshake ist ein Debug-Ereignis; ein Schreibfehler auf einer offenen Verbindung ist ein Fehler mit `connectionId`, Transport und `phase: handshake`. Unterdrücken Sie nicht pauschal alle Transport-Schreibfehler: Ein fehlgeschlagener Anwendungs-RPC erfordert eine eigene Zustellungsbewertung.

## Unterbrochene Operation {#interrupted-operation}

Prüfen Sie den Fehler des ursprünglichen Befehls und das private Ausführungsverzeichnis, bevor Sie Maßnahmen ergreifen. Geben Sie niemals Checkpoint-Inhalte aus und veröffentlichen Sie diese nicht: Sie enthalten aufgelöste Konfigurationen und Umgebungsvariablen.

| Zustand | Maßnahme |
| --- | --- |
| Schreibgeschützter Status benötigt, während öffentlicher RPC nicht verfügbar ist | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` meldet Phase, `previousAdoptionChecked` und `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` oder `unconfirmed`), ohne den Zustand zu verändern |
| Vorbereitet, ursprüngliches Backend ist noch nicht ausgeschieden | `omnitron backend abort /absolute/private/handoff-ID.json` setzt es fort |
| Backend ausgeschieden oder Kandidat fehlgeschlagen; kein Backend ist aktiv | `omnitron backend recover /absolute/private/handoff-ID.json` stellt das vorherige Artefakt mit einer neuen Epoche wieder her |
| Nachfolger ist bereit, aber die Veröffentlichung der Auswahl wurde unterbrochen | `backend recover` validiert dessen Artefakt, Owner, Epoche und Inventar und bestätigt anschließend diesen bestehenden Prozess |
| Verwalteter macOS-Benutzer-`prepared`-Hold, nachdem die wiederhergestellte Quelle `ready` veröffentlicht hat und beendet wurde | `omnitron --json backend recover --certified-source --check`, danach `--review <sha256>`, um den unbestätigten Hold zu archivieren und die Fortsetzung mit demselben Release zu autorisieren |
| Backend-Marker gehört zu einem nicht zugehörigen laufenden Prozess oder dem ursprünglichen aktiven Backend | Die Wiederherstellung verweigert die Übernahme; prüfen Sie den Prozess oder brechen Sie eine Vorbereitung ab, die noch nicht ausgeschieden ist |
| Owner beendet, Inventar geändert oder Checkpoint veraltet | Automatische Wiederherstellung wird verweigert; gleichen Sie den tatsächlichen Anwendungszustand ab, bevor Sie Wartungsarbeiten planen |
| Journal-Commit ist ungewiss | Die Wiederherstellung liest das dauerhafte Grant, bevor sie eine weitere Epoche vorbereitet |

Wiederherstellungs-Checkpoints beschreiben eine bestimmte Ersetzung und kein kontinuierlich aktualisiertes Backup des Projektzustands. Sie dürfen nach unabhängigen Konfigurations- oder Anwendungsänderungen nicht erneut abgespielt werden.

Bei verwalteten macOS-Benutzerinstallationen, bei denen das vorherige Backend beendet wurde, während der Owner in `prepared` verblieb, erfordert die Prepared-Source-Wiederherstellung einen Ersatz-Guardian, der `preparedSourceRecoveryProtocol: 1` ankündigt. Die Guardian-Ersetzung verifiziert sowohl die beendete PID als auch die entladene launchd-Überwachung zwischen `bootout` und `bootstrap` und zeichnet `started` vor `bootstrap` auf, sodass das Fortsetzen eines unterbrochenen Schritts niemals doppelte `bootout`- oder `bootstrap`-Aufrufe ausführt. Bei einem dauerhaften Hold storniert der Guardian ausschließlich das exakte ursprüngliche, nicht festgeschriebene Ticket und fordert ein Ersatz-Ticket mit seiner persistierten `controllerId` an, statt eine verlorene Bestätigung erneut zu versuchen.

Bei der Verifizierung wiederhergestellter Infrastruktur im Rahmen einer `preparedSource`-Übergabe darf eine eingefrorene, in ein Timeout gelaufene Docker-Health-Probe (`exitCode: -1`) nur dann durch eine spätere erfolgreiche Probe (`exitCode: 0`) abgelöst werden, wenn Container-ID, `startedAt`, der Zustand „running/healthy“ sowie streng voranschreitende Zeitstempel übereinstimmen. `omnitron backend installation --recovery` trennt Umgebungsprüfungen von Writer-Prüfungen und meldet exakte `stateMismatch`-Kategorien (`readiness`, `probe-identity`, `probe-time`, `state` oder `missing`). Während einer `--certified-source`-Fortsetzung ist die Worker-Pool-Rotation nur zulässig, wenn Anwendungszugehörigkeit, Generationen, Watches und Worker-Anzahlen übereinstimmen und die Übernahme nativer Infrastruktur erneut verifiziert wird.

## Diagnose und Zugriff {#diagnostics-and-access}

`omnitron status --json` enthält `execution`; `omnitron backend status --json` meldet Owner-PID/Identität, Controller-Epoche, Phase, Observation-Alter und Blocker. Eine fehlende Owner-Verbindung macht den Anwendungszustand unbekannt. Das Backend schließt aus einem Fehler des Kontrollkanals nicht darauf, dass Anwendungen gestoppt wurden. `execution.connection` meldet `connected`, `unavailable` oder `owner-changed`, den Zeitstempel der letzten erfolgreichen Observation und einen konkreten Fehler. Eine Observation, die älter als fünf Sekunden ist, gilt als nicht verfügbar, noch bevor eine fehlgeschlagene Anfrage zurückkehrt. `omnitron backend status` verwendet den unabhängigen Control-Status-Endpunkt, falls das Anwendungsinventar nicht gelesen werden kann. Console Settings → General zeigt dieselben Verbindungsinformationen und die Guardian-PID der unabhängigen Überwachung an; die Statusleiste kennzeichnet beibehaltene Anwendungszahlen als veraltet und prüft die Erreichbarkeit des Backends unabhängig.

Wenn sowohl der Owner als auch das Backend `df0cf685` enthalten, tauschen reguläre Status-Polls und Handoff-Prüfungen Prozessidentitäten, Health-Daten und Ereignis-Cursor aus. Eine Anfrage nach der jüngsten Ausgabe einer Anwendung liest deren Tail bei Bedarf. Während eines Rolling Upgrades verwendet ein älterer Peer weiterhin das vollständige Inventar. Der reguläre Befehl `omnitron logs` liest weiterhin erfasste Datensätze einschließlich der aufbewahrten Historie.

Der begrenzte Live-Observation-Puffer des Owners speichert 10.000 Ereignisse. Er ist nicht das dauerhafte Log-Archiv. Aktualisierte Owner/Backend-Paare erfassen vollständige Anwendungsdatensätze in einem privaten SQLite-Journal und bestätigen exakte IDs und Inhalte erst nach Datenbank-Commit und Dateiprojektion. `capture: legacy-owner` kennzeichnet den älteren flüchtigen Pfad, dessen Live-Log-Nachrichten auf 4.096 Zeichen gekürzt sein können; ein reines Backend-Update kann dies nicht beheben. Unbestätigte Live-Observations können nach einer Ersetzung erneut abgespielt werden, und ein Pufferüberlauf bleibt eine sichtbare Diagnosemeldung. Verwenden Sie [Ingestionsstatus](./observability.md#interpreting-diagnostics) und Replikationsbelege, um die dauerhafte Zustellung unabhängig vom Live-Puffer zu bewerten.

Menschliche Viewer-, Operator- und Administratorrollen sowie die explizite Mesh-Observer-Identität können den Backend-Status lesen. Die Artefakt-Aktivierung erfordert den lokalen Administrator-Unix-Socket. HTTP-Administratoren können diese private Kontrolladresse nicht beziehen. Netron setzt die Methodenrichtlinie für die Identität des Aufrufers durch. Die lokale CLI verwendet die vom Betriebssystem autorisierte Administrator-Identität auf dem Unix-Socket. Die Console nutzt das angemeldete Konto über HTTP und WebSocket. Ausführbare Artefaktpfade werden ausschließlich über die lokale administrative Schnittstelle akzeptiert.

Die lokale Anwendungstopologie verbleibt im Owner. Öffentliche Backend-Transporte verbinden sich über ein Update hinweg wieder. Direkte externe Consumer von Anwendungsservices, die über den früheren Netron-Transport des Daemons bereitgestellt wurden, werden nicht automatisch an den Owner weitergeleitet; validieren Sie diese Integrationen, bevor Sie die residente Ausführung aktivieren.

`OMNITRON_HOME=/absolute/instance` wählt ein isoliertes Daemon-Zustandsverzeichnis für Tests oder eine separat konfigurierte Instanz aus. Console-Container tragen einen instanzspezifischen Namen und ein Eigentümer-Label; die Standardinstanz behält `omnitron-nginx` bei. Ein Legacy-Container muss seine Eigentümerschaft über seinen Konfigurations-Mount nachweisen, bevor er ersetzt oder gestoppt werden kann. Das Herunterfahren einer Instanz ohne aktivierte Console entfernt niemals einen Console-Container. Anwendungspfade und Stack-Infrastruktur werden nicht neu zugeordnet; eindeutige Listener und Infrastrukturkonfigurationen sind weiterhin erforderlich. Ändern Sie nicht `HOME` der Shell, um einen Daemon zu isolieren.

## Eine Flotte verwalteter Backends aktualisieren {#upgrade-a-fleet-of-managed-backends}

Ein eigenständiger Controller kann ein Omnitron-Backend auf bis zu 128 registrierten Remote-Linux-Servern mit unabhängiger systemd-Überwachung verteilen und aktivieren. Alle Zielsysteme müssen über einen gepinnten SSH-Host-Key, einen fehlerfreien Execution Owner und einen Guardian verfügen, der `kernelHandoff@1` ankündigt. Der Controller aktualisiert die Server in der angeforderten Reihenfolge und verifiziert jeden Handoff, bevor er den nächsten Server zur Aktivierung kontaktiert. Anwendungsprozesse verbleiben bei ihrem bestehenden Owner.

Bei der Flottenplanung wird auf jedem Knoten das reguläre `backend upgrade --check` des Kandidaten ausgeführt. CLI, Console und ein lokales Upgrade verwenden daher dieselben Owner-Verträge, denselben attestierten Datenbankbereich und dieselben Migrationskompatibilitätsregeln. Ein eigenständiger Worker prüft seine SQLite-Registry; ein Controller oder eingebundener Worker prüft zusätzlich die PostgreSQL-Registry. Kompatible Prüfsummen-Metadaten setzen einen Guardian voraus, der diese verifizieren kann. Tatsächliche Schemaänderungen erfordern weiterhin die separate Datenbankumstellung; die Flotte wendet keine Migrationen an und umgeht keine Ablehnung durch den Guardian. Der Supervisor validiert beim Anwenden des geprüften Plans sowohl den Kandidaten als auch die aktiven Identitäten erneut.

Bei einem älteren Guardian sollten Sie dessen Übergang vor dem Wartungsfenster auf nativem Linux qualifizieren. Führen Sie die Repository-Fixture auf einem isolierten nativen Host aus oder nutzen Sie den Workflow **Qualify a managed backend handoff** mit den vollständigen Commits der aktiven und der Kandidatenversion sowie der exakten Ziel-Node-Version. Für die Qualifizierung aus verifizierten lokalen Quellen sind weder GitHub noch eine npm-Veröffentlichung erforderlich. Das Ergebnis muss die exakt getesteten Artefakte und Runtime-Rollen ausweisen; ein reiner Container-Test qualifiziert keine native Service-Überwachung. Der Test startet eine Anwendung, ersetzt den Guardian, verifiziert die Owner-Identität und führt ein Backend-Update samt Rollback durch, während Anwendungsanfragen und Logs geprüft werden.
Das vollständige native Szenario aktualisiert zuerst den Guardian und verifiziert anschließend unter diesem Guardian den Backend-Austausch sowie das Rollback, die Absturzwiederherstellung und das Guardian-Rollback bei unterbrochenem Koordinator. Das separate Szenario `--backend-only` behält den ursprünglichen Guardian bewusst bei und qualifiziert nur diesen enger gefassten Vorgang.

Dieselbe native Fixture qualifiziert mit `--owner-roundtrip` auch den Austausch eines Execution Owners. Sie prüft, ob der geprüfte Bestand exakt die private Counter-Anwendung und keine vom Owner verwalteten Container enthält, und nutzt anschließend den regulären Digest-gebundenen Stack-Stopp. Derselbe Vorgang funktioniert mit dem beibehaltenen alten Backend und dem Kandidaten; diese Fixture qualifiziert nicht die separate Erweiterung zur Beibehaltung der Infrastruktur. Sie bestätigt das saubere Herunterfahren des alten Owners, wählt den Kandidaten über die öffentliche CLI aus und startet eindeutige Test-OS-Services neu. Der Stack muss bis zu einem expliziten Start gestoppt bleiben. Die Fixture wiederholt diese Sequenz für das Rollback, gleicht das vorhandene Migrationsjournal exakt ab und prüft, ob jeder protokollierte Testprozess beendet wurde. Das Producer-Journal wird über beide Owner-Wechsel hinweg mit den dauerhaft gespeicherten SQLite-Logzeilen verglichen: Zeitstempel und mehrzeilige Texte müssen ohne Verluste oder Duplikate übereinstimmen. Jeder private Linux-Owner-/Guardian-Service ist einschließlich seiner Kindprozesse auf 2 GiB Arbeitsspeicher, eine CPU und 128 Tasks begrenzt.
Dieses Szenario erfordert in einer realen Installation eine Anwendungspause; ein erfolgreicher Backend-Handoff qualifiziert keinen Owner-Austausch.

Der Execution Owner, der Guardian und das aktive Backend können drei verschiedene Runtimes verwenden. Beobachten Sie jede Rolle unabhängig voneinander und qualifizieren Sie die exakte Kombination mit `--initial-guardian` und `--initial-backend`; werden sie weggelassen, verwenden beide standardmäßig das Owner-Artefakt. Ein Rollback stellt jede ursprüngliche Rolle wieder her. Beispielsweise aus dem Repository-Stammverzeichnis:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Um einen Entwicklungs-Stack und ein gepinntes Anwendungs-Release durch denselben Owner-Austausch zu testen, fügen Sie dem Befehl `--application-sdk <installed-package>` und `--application-sdk-commit <full-sha>` hinzu. Übernehmen Sie den SHA aus dem geprüften Anwendungs-Release. Vor dem Erstellen von Services prüft die Fixture den installierten Paketnamen, den sauberen Build-Stempel und den Commit. Das Ergebnis erfasst den Commit des Anwendungs-Frameworks zusammen mit dem Commit und dem Artefakt-Hash des Execution Owners. Dies unterstützt ein unabhängig vom Controller veröffentlichtes Anwendungs-SDK.

Verwenden Sie versiegelte Einweg-Artefakte, die für den Host und dessen exakte Node-Version erstellt wurden. Die Fixture nutzt private Anwendungsdaten und eindeutige launchd-/systemd-Jobs. Unter Linux ist die Berechtigung zum Erstellen der isolierten System-Services erforderlich. Die native GitHub-Qualifizierung umfasst den Owner-Austausch und das Rollback mit der ausgewählten vorherigen Version und der Kandidatenversion; ein separat versionierter aktiver Owner erfordert vor der Aktivierung dennoch die Prüfung seiner exakten Rollenkombination.

Für ein Projekt, das einen MASTER-Controller benötigt, verwenden Sie dieselbe Fixture mit `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Dies ist ein separater Modus gegenüber `--owner-roundtrip` und `--backend-only`. Die JSON-Datei muss im eigenen Besitz sein, eine reguläre Datei mit den Rechten 0600 sein und explizite Werte für `port` und `httpPort` enthalten. Bereiten Sie eine separate Loopback-PostgreSQL-Datenbank vor und übergeben Sie deren URL als `OMNITRON_DATABASE_URL`. Das Szenario exportiert `managedMasterScenario(context)`, nutzt `context.createClient()` für öffentliche Services, registriert seine Kind-PIDs über `context.track(...)` und gibt `{ success: true }` erst zurück, nachdem seine Assertions bestanden wurden. Die gemeinsame Fixture verantwortet den nativen Owner-/Guardian-Lebenszyklus und die Bereinigung; das Szenario darf keinen weiteren anonymen Daemon starten und keine Migrationen duplizieren. Externe Datenbank-/Store-Fixtures bleiben in der Verantwortung des Aufrufers. Ein expliziter Unix-`DOCKER_HOST` wird an die native Runtime weitergeleitet, wobei konkurrierende Docker-Kontext-/TLS-Selektoren gelöscht werden.

OS-Unit-Dateien der Fixture werden exklusiv erstellt und anhand von Identität, Inhalt und Berechtigungen nachverfolgt. Ein geprüfter Guardian-Plan autorisiert ausschließlich dessen exakten Austausch; die Bereinigung lehnt eine ausgetauschte Datei ab. Dies schützt unbeteiligte Services selbst dann, wenn die Einrichtung oder der Übergang unterbrochen wird. Hierbei handelt es sich um isolierte Qualifizierungswerkzeuge und nicht um einen alternativen Aktivierungspfad für die Produktion.

Eine fehlgeschlagene Verfügbarkeitsprüfung erfasst ihre Übergangsphase, separate HTTP- und Owner-RPC-Ergebnisse sowie -Dauern, zurückgegebene Prozessidentitäten und die Event-Loop-Verzögerung des Beobachters. Prüfen Sie `availability-probe-failed` in der Ausführungsausgabe sowie `probe-failures.jsonl` im beibehaltenen Fixture-Verzeichnis. Die Anwendung meldet zudem langsame Schreibvorgänge der erwarteten Log-Nachweise der Fixture. `availability-final` und die beibehaltene Datei `availability-summary.json` bewahren die Prüfungszähler auch dann auf, wenn eine spätere Phase fehlschlägt. Der unterbrochene Koordinator speichert seine stdout-, stderr- und abschließenden Fehlerausgaben in `coordinator-result.json`; sein 180-Sekunden-Checkpoint-Budget umfasst die vollständige Artefaktverifizierung. Ein Fehler eines Kindprozesses wird sofort gemeldet, statt im Rahmen der Bereitschaftsprüfung erneut versucht zu werden. Die Fristen für HTTP- und RPC-Prüfungen bleiben unverändert. Ein Verfügbarkeitsfehler führt auch dann zur Ablehnung der Qualifizierung, wenn die Lebenszyklusübergänge erfolgreich sind; die vollständige Log-Aufbewahrung ist eine separate Prüfung.
Verwenden Sie das [Verfahren zum Guardian-Übergang](#updating-the-guardian) für die einmalige Installation. Der Flotten-Handoff beginnt erst, nachdem der Guardian das Protokoll unterstützt. Die erste Management-Runtime muss über einen separat qualifizierten nativen Pfad installiert werden, anstatt einen älteren Guardian mit einem nicht unterstützten Flotten-Handoff zu beauftragen.

### Den Batch auf dem Controller veröffentlichen {#publish-the-batch-to-the-controller}

Erstellen und qualifizieren Sie denselben sauberen Git-Commit für jede einzelne Linux-Architektur und exakte Node-Version in der Flotte. Importieren Sie die versiegelten Verzeichnisse unter dem Daemon-Konto des Controllers. Eine Release-Pipeline kann diesen Schritt einmal pro Variante ausführen. Mehrere Server können denselben Build wiederverwenden.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Der private Katalog erfasst den Quell-Commit, die Zielplattform und Node-Version, den Runtime-SHA-256, den SHA-256 des komprimierten Archivs sowie die Byte-Anzahl. Ein wiederholter Import desselben Builds ist sicher. Eine abweichende Runtime für denselben Commit und dasselbe Ziel erfordert das Beheben der Build-Abweichung. Der Publisher kann fremde Architekturen zulassen, ohne das enthaltene Node-Binary auszuführen. Nur der lokale Publisher kann Dateisystempfade bereitstellen.

Der empfangende Node validiert die Archiveinträge vor dem Entpacken und stellt die Berechtigungen jeder validierten regulären Datei wieder her, bevor er den Hash der versiegelten Runtime überprüft. Ausführungsbits bleiben identisch, selbst wenn der Dienst `umask 077` verwendet; der Empfänger ändert die prozessweite Maske nicht. Spezielle Modus-Bits, für Gruppen oder andere beschreibbare Einträge, Links außerhalb der validierten Archivstruktur sowie Eigentümerwechsel werden abgelehnt. Die Verteilung ändert weder die ausgewählte Runtime noch startet sie ein Backend.

### Verteilen, prüfen und aktivieren {#distribute-review-and-activate}

Für ein Canary-Deployment gefolgt von der Produktion setzen Sie den tatsächlichen 40-stelligen Commit und die registrierten Node-Namen ein. Ohne Node-Argumente wählt der Controller alle registrierten Remote-Nodes in alphabetischer Namensreihenfolge aus. Der lokale Controller verfügt über ein eigenes Übergabeverfahren.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Für einen qualifizierten Batch in einem geplanten Wartungsfenster können Verteilung, Qualifizierung und Aktivierung über einen einzigen Befehl angefordert werden.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Mit `--stage` ordnet der Controller jede aktive Runtime einer exakten Katalogvariante zu, überträgt sie über die registrierte SSH-Verbindung und weist die empfangende Installation an, sie zu verifizieren und zu speichern. Das Staging behält die aktive Auswahl bei. Lassen Sie `--stage` weg, um Builds zu prüfen, die bereits über `omnitron backend install <runtime>` installiert wurden. Ein einziges blockiertes Ziel verhindert die Aktivierung des gesamten Plans. Ein erfolgreicher Plan zeichnet das exakte Rollback-Artefakt, den Kandidaten, die aktuelle Auswahlrevision (`preflightSelectionRevision`, ausgegeben von `fleet rollout status` und in der Console unter **Owner and rollback details** angezeigt), die Backend-PID, den Eigentümer und das Anwendungsinventar auf. Außerdem bindet er den effektiven Konfigurations-Digest sowie die exakten Backup-Operations-IDs und -Revisionen. CLI und Console zeigen diese Abbruchberechtigungen vor dem Anwenden an; abgeschlossene Backup-Archive bleiben erhalten. Wurde ein nicht versuchter Schema-5-Linux-Systemübergang unabhängig durch eine direkte Installation abgeschlossen, gleichen Sie ihn mit `fleet rollout system-transition observe-external <inboxId> --review <sha256>` ab und schließen Sie einen veralteten `pending: 'prepare'`-Journaleintrag mit `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>` ab.

Öffnen Sie in der Console **Nodes → Managed backend updates → Plan update**. Wählen Sie einen Katalog-Commit und selektieren Sie die Server in Canary-Reihenfolge, oder wählen Sie ausdrücklich **All registered remote nodes**. Eine leere Auswahl autorisiert nicht die gesamte Flotte. Aktivieren Sie **Stage from controller catalog**, falls eine Verteilung erforderlich ist. Prüfen Sie die Ergebnisse pro Server und wählen Sie **Apply reviewed plan**. Der Parameter `?rollout=<plan-id>` in der Nodes-URL und `fleet rollout status <plan-id>` verweisen auf denselben persistierten Vorgang. CLI und Console zeigen den Gesamtstatus des Batches sowie das Ergebnis für jedes Ziel an. Wenn die Vorbereitung blockiert ist, prüfen Sie das betroffene Ziel in der Console oder dessen `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Die Begründung beschreibt die fehlgeschlagene Prüfung. Meldet der Guardian beispielsweise einen laufenden Vorgang, prüfen Sie diesen Vorgang, bevor Sie einen neuen Plan erstellen. Der ursprüngliche Beleg bleibt unter seiner ID verfügbar.

Das erweiterte Panel für Workspace-Quell-Bundles meldet einen separaten Legacy-Vorgang. Nach jeder erfolgreichen Übergabe prüft der Controller die Anwendungsbereitschaft und die Eigentümeridentität und fährt mit dem nächsten Server fort. Wenn Ihr Abnahmeverfahren zusätzlich erfordert, dass ein Replikations-Watermark fortschreitet, eine öffentliche Transaktion erfolgreich ist oder ein Operator das Ergebnis prüft, verwenden Sie einen eigenen Plan für das Canary-Deployment. Schließen Sie diese Prüfung ab, bevor Sie einen zweiten Plan für die verbleibenden Server einreichen. Administrative Sitzungen können ein Rollout vorbereiten, starten und abgleichen. Lesezugriff ermöglicht es Operatoren und Betrachtern, den Fortschritt zu verfolgen. Jeder Servervorgang überprüft die Berechtigung des auslösenden Administrators erneut.

Eine reguläre Pool-Rotation kann nach der Qualifizierung eine PID oder einen Inventar-Digest ändern. Wenn die Ausführung noch nicht gestartet wurde, erstellen Sie einen neuen Plan und prüfen Sie dessen aktuelle Identitäten. Bewahren Sie den ursprünglichen Beleg für Audit-Zwecke auf. Eine Ablehnung wegen veralteter Daten ist kein Beweis dafür, dass eine Aktivierung stattgefunden hat oder ein Rollback gelaufen ist. Nach dem Start der Ausführung prüfen Sie die ursprüngliche ID. Verfolgen Sie einen noch laufenden Vorgang weiter und gleichen Sie ein unklares Ergebnis ab, bevor Sie einen weiteren Plan erstellen.

Die automatische Wiederherstellung folgt der nachgewiesenen Controller-Freigabe des Nachfolgers und behält die geprüfte Konfiguration bei. Ihre Abbruchliste ist leer: Ein Rollback kann Backups, die nach der ursprünglichen Prüfung gestartet wurden, nicht abbrechen. Ein neuer aktiver Versuch muss abgeschlossen sein, bevor das Rollback auslaufen kann. Historische Pläne ohne geprüfte Backup-Zulassung bleiben lesbar, können aber nicht aktiviert werden; erstellen Sie einen neuen Plan für das aktuelle Protokoll.

### Einen akzeptierten Node zurücksetzen {#reverse-an-accepted-node}

Setzen Sie ein erfolgreich akzeptiertes, gesundes Ziel mit einer neuen Plan-ID zurück. Geben Sie genau einen Node an und verwenden Sie dessen vorherigen vollständigen Quell-Commit. Die beibehaltene Runtime ist bereits installiert, lassen Sie daher `--stage` weg.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Prüfen Sie das JSON vor dem Anwenden. Bestätigen Sie genau ein bereites Ziel sowie unveränderte Eigentümeridentität und PID. Sein `previous` muss mit der akzeptierten Runtime übereinstimmen. Sein `candidate` muss mit dem vollständigen SHA-256 übereinstimmen, der für diesen Node im Vorwärts-Beleg gespeichert wurde. Das JSON gibt vollständige Hashes aus.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Hat sich die Bereitschaft verschlechtert, stoppen Sie weitere Updates und prüfen Sie Auswahl, Eigentümer und Inventar. Gleichen Sie einen unklaren Beleg zuerst ab. Der Abgleich beobachtet das Ergebnis, ohne es rückgängig zu machen. Ein abgelehnter Rücksetzungsplan erfordert ein separat geprüftes, abgeschottetes Wiederherstellungsverfahren.

### Einen Batch verfolgen oder eine unterbrochene Übergabe wiederherstellen {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Die Planung gibt eine ID zurück, während die Qualifizierung weiterläuft. Mit `--apply` wartet die CLI auf die Qualifizierung, bevor sie die geprüfte Identität einreicht. Verwenden Sie `--json` für die Automatisierung und `--request-id <uuid>`, wenn ein Aufrufer eine idempotente Planung benötigt. Dieselbe ID bindet den angeforderten Commit, die Node-Auswahl und die Staging-Option. Das Schließen eines Clients nach der Einreichung belässt die angenommene Arbeit auf dem Controller.

Bei einem Aktivierungsfehler stoppt der Controller die Verteilung an nachfolgende Nodes und zeichnet das beobachtete Ergebnis auf. Vor dem Start der Ausführung belässt eine Ablehnung die bestehende Instanz aktiv. Ein Ziel mit dem Status `failed` kann eine unveränderte ursprüngliche Runtime, PID und Auswahlrevision beschreiben. Ein Ziel mit dem Status `rolled-back` erfordert den Nachweis einer Aktivierung gefolgt von der Rückkehr zur angepinnten vorherigen Runtime. Das bloße Vorhandensein des vorherigen Artefakts beweist noch kein Rollback.

Ein bestätigter Kandidat mit fehlgeschlagener Bereitschaft kann zurückgegeben werden, solange der Guardian die Eigentümerschaft weiterhin verifiziert. Zuvor erfolgreiche Nodes behalten ihre akzeptierten Versionen. Ein Batch kann daher `failed` sein, während ein früheres Ziel `succeeded` ist und spätere Ziele nie angestoßen wurden. CLI und Console bewahren diese Ergebnisse pro Ziel auf, einschließlich des maßgeblichen Abgleichsergebnisses, solange ein nachfolgender Lesevorgang nicht verfügbar ist.

Ein Beleg mit dem Status `uncertain` nach dem Start der Ausführung blockiert ein neues Rollout, bis der Abgleich Live-Nachweise überprüft hat. Der Abgleich beobachtet den Node, ohne die Übergabe erneut abzuspielen oder eine fehlerhafte Anwendung zu reparieren. Kann die Identität nicht nachgewiesen werden, bleibt der Vorgang ungewiss. Nach Prüfung eines abschließenden Ergebnisses erstellen Sie einen neuen Plan für alle verbleibenden Nodes.

Gewählte Multi-Controller-Cluster erfordern ein empfängerseitiges Fencing über Leader hinweg; dieser Workflow lehnt die Ausführung in dieser Konfiguration ab. Das Aktualisieren des Execution-Owners, das Ändern von Node-Versionen oder das Anwenden von Schema-Änderungen erfordert jeweils einen separat qualifizierten Übergang. Der lokale Console-Container folgt dem Veröffentlichungsverfahren seines Controllers.

### Erhalt der Service-Unit-Datei {#service-unit-file-preservation}

Die Systemd-Wiederherstellung bewahrt Eigentümer und Berechtigungsbits der geprüften Service-Datei, auch unter einer restriktiven Prozess-Umask. Sie schreibt eine exklusive temporäre reguläre Datei, leert den Puffer (Flush), überprüft erneut die ursprüngliche Identität und den Inhalt, ersetzt dann die Datei atomisch und leert den Verzeichnispuffer. Ein Symlink an einem der beiden Pfade oder eine gleichzeitige Änderung lehnt das Ersetzen ab, anstatt dem Link zu folgen.
