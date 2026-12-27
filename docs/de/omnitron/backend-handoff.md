---
id: "de/omnitron/backend-handoff"
slug: "/de/docs/omnitron/backend-handoff"
title: "Backend-Austausch"
description: "Eine Control Plane austauschen, während ein residenter Owner die Anwendungsprozesse beibehält."
locale: "de"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "729a057e8c859993"
---

# Backend-Austausch {#backend-replacement}

Die residente Ausführung trennt das Backend von dem Prozess, dem die Anwendungen gehören. `omnitron backend upgrade` tauscht das Backend aus, während der residente Owner die Anwendungs-PIDs, Pools, lokalen Topologie-Routen, Watcher und die Protokollaufzeichnung auf der Festplatte beibehält. CLI- und Console-Anfragen pausieren während des Austauschs und stellen danach die Verbindung wieder her; es handelt sich nicht um eine unterbrechungsfreie Verfügbarkeit der Control Plane.

Die residente Ausführung ist unter POSIX optional (Opt-in). Sie unterstützt den nicht verwalteten Betrieb sowie getrennte Betriebssystemdienste für den Execution Owner und den Backend Guardian. Ein älteres Single-Service-Layout wird abgelehnt: Das Abkoppeln eines Kindprozesses begründet keine unabhängige Dienst-Eigentümerschaft. Der Austausch des Owners oder seiner Node-Runtime erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Für eine visuelle Einführung in die Terminologie rund um Owner, Guardian, Node-Topologie und Console beginnen Sie mit [dem Architekturleitfaden](./architecture.md).

## Auswahl des Update-Mechanismus {#choose-the-update-mechanism}

| Zweck | Einstiegspunkt | Abgrenzung |
| --- | --- | --- |
| Lokale Überwachung, Console und erfasste Stacks aktualisieren | `runtime update prepare` / `apply` | Prüft den vollständigen lokalen Plan und kann die darin aufgeführten Anwendungen neu starten; siehe [lokale Runtime-Updates](./cli.md#local-runtime-updates). |
| Das lokale residente Backend austauschen | `backend upgrade <sealed-dist>` über seinen lokalen Supervisor | Behält den Owner und die Anwendungsprozesse bei. Die Fleet kann ihren initiierenden Controller nicht aktualisieren. |
| Entfernte verwaltete Backends austauschen | `fleet rollout` oder in der Console **Nodes → Managed backend updates** | Verwendet versiegelte Builds und einen gemeinsamen, dauerhaften Beleg über CLI und Console hinweg. |
| Einen älteren unabhängigen Guardian bootstrappen | Natives `backend guardian prepare` und geprüftes `apply` | Ein separates, qualifiziertes Wartungsfenster vor der Verwendung von `kernelHandoff@1`. Behält das ausgewählte Backend und den Owner bei. |
| Das Workspace-Bundle eines gekoppelten Hosts austauschen | `fleet upgrade` oder in der Console **Advanced · workspace source bundle upgrades** | Verwendet den älteren Host-/App-Vertrag und kann Anwendungen neu starten. Unabhängig überwachte Hosts erfordern den Pfad für verwaltete Backends. |

Der erste Übergang von einem gekoppelten Daemon zu einem unabhängigen Owner erfordert weiterhin ein Wartungsfenster für die Anwendungen. Weder ein Fleet-Plan noch ein Guardian-Update überträgt die Eigentümerschaft an Anwendungen auf einen neuen Owner-Prozess.

Bei einem lokalen Runtime-Update bleibt der von `prepare` erfasste Gesundheitszustand jeder Anwendung als Mindestanforderung für die Abnahme bis einschließlich `apply` und der endgültigen Abnahme bestehen. Wird bei der erneuten Prüfung ein schlechterer Zustand festgestellt, wird das Update vor der Zulassung oder vor Prozessänderungen abgelehnt, und der geprüfte Plan bleibt unverändert erhalten. Ein besserer Zustand allein ändert den Review-Digest nicht. Prüfungen zu Generation, Konfiguration, Runtime-Rollen und Infrastruktur gelten weiterhin; eine Worker-Rotation kann die geprüfte Generation oder das geprüfte Inventar dennoch ungültig machen.

Die endgültige Abnahme umfasst alle Rollen, die Anwendungsbereitschaft, Quell-Watches, beibehaltene Starts, die Console und die native Infrastruktur innerhalb einer einzigen Beobachtungsfrist. Eine vorübergehende Startbereitschaft unterscheidet sich von widersprüchlicher Eigentümerschaft und einem unbekannten Ergebnis. Eine abgelaufene oder verlorene Beobachtung bewahrt den unbestätigten Beleg; verwenden Sie `runtime update reconcile <digest>`, um einen vollständig beobachteten aktiven Kandidaten ohne erneuten Neustart abzunehmen. Siehe [lokale Runtime-Updates](./cli.md#local-runtime-updates) für die Wiederherstellungsentscheidung und die zugehörigen Befehle.

Die Installation nativer Dienste kehrt zurück, bevor das Backend-RPC bereit ist. Während der geprüften Startbeobachtung meldet JSON `status` den Fehler `DAEMON_UNAVAILABLE` sowie eine strukturierte Abwesenheitsursache (`stopped`, `stale`, `silent` oder `unknown`). Die ersten drei verbleiben innerhalb der gemeinsamen Frist im Status „ausstehend“; unbekannte Transportfehler und widersprüchliche Identitäten brechen die Abnahme ab. Ein fehlendes RPC wird niemals als Erfolg oder als Erlaubnis zum Starten eines weiteren Owners gewertet.

Auf dem aktuellen Stand von `main` übernimmt der Kaltstart die Erstellung der Console über denselben Lifecycle-Dienst wie explizite CLI-Befehle. Der geprüfte Plan wählt die Ziel-Console für ein Update und exakt die vorherige Console für die Wiederherstellung aus – auch dann, wenn das temporäre Wiederherstellungs-Backend eine andere Version hat. Eine zuvor deaktivierte Console bleibt deaktiviert. Das Runtime-Update beobachtet dieses Ergebnis, anstatt ein konkurrierendes `webapp start` auszuführen. Warme Backend-Übergaben (Handoffs) behalten die laufende Console bei. Wenn die Wiederherstellung Console-Assets aus einem anderen Release benötigt, muss der Kaltstarter `coldConsoleProtocol: 1` ankündigen. Die Wiederherstellung prüft diese Fähigkeit und das beibehaltene Console-Artefakt, bevor sie den Kandidaten stoppt; ein älterer, nicht unterstützter Starter belässt den Beleg und die Prozesse zur Inspektion verfügbar.

Die Wiederherstellung muss auch dann funktionieren, wenn das Backend nie bereit geworden ist. `xec update local-stage` baut und installiert eine versiegelte Reparatur-CLI, ohne sie auszuwählen oder ein laufendes Backend zu erfordern. Diese CLI kann einen älteren exakten Beleg wiederherstellen, ohne ihre eigene Runtime zu aktivieren. Unter macOS verifiziert ein eng begrenzter Wiederherstellungspfad unabhängig einen leeren, untätigen, nicht beanspruchten Kandidaten-Owner, dessen Guardian, das ausgewählte Artefakt sowie native Prozessnachweise. Er erfasst diesen ausscheidenden Owner, bevor er dessen Dienste stoppt, und nutzt anschließend die Wiederherstellung des ursprünglichen Plans. Ein lebendes Backend, eine Anwendung, ein Worker, eine ausstehende Operation oder eine unbekannte Prozessidentität lehnt diesen Pfad ab. Der Beleg wird niemals manuell bearbeitet, und die regulären Wiederherstellungsprüfungen für ein laufendes Backend bleiben bestehen.

Die Zulassung von Backups bei lokalen Updates folgt dem dauerhaften nativen Beleg über Backend-Austausch und Wiederherstellung hinweg. Zeitpläne laufen wieder an, nachdem ein abschließender Beleg persistiert wurde, ohne dass eine separate Freigabebenachrichtigung erforderlich ist. Unbekannte Backup-Operationen behalten ihre Ressourcenansprüche bei; ein abgeschlossenes Runtime-Update löst diese nicht auf.

Stellen Sie sicher, dass das ausführende Update-Werkzeug diesen Vertrag implementiert, und prüfen Sie die unabhängig beobachteten Runtime-Rollen; das bloße Vorbereiten oder Installieren eines Artefakts aktiviert es noch nicht.

## Owner-Kompatibilität {#owner-compatibility}

Ein kompatibler RPC-Envelope impliziert kein kompatibles Lifecycle-Verhalten. Ein versiegeltes Backend deklariert die von ihm benötigten Owner-Verträge; der Owner kündigt die Verträge an, die er implementiert. Der aktuelle Vertrag `stackControl@1` umfasst eine dauerhafte Stack-Absicht (Stack Intent), Zulassungs-Fences und bestätigte Prozessbeendigungen. Stack-Stopp und Startzulassung decken dasselbe vollständige Stack-Präfix ab, einschließlich beibehaltener Anwendungen mit älteren verschachtelten Namen. Watch und Wiederherstellung können eine solche Anwendung nicht neu starten, solange ihr übergeordneter Stack durch einen Fence gesperrt ist.

Der optionale Owner-Vertrag `executionScopes@1` nutzt denselben dauerhaften Mechanismus für `{ project, stack, application? }`. Die privaten Netron-Operationen `inspectExecution`, `stopExecution` und `enableExecution` binden einen Anwendungsstopp an seine Start-Generation und die Revision des übergeordneten Stacks. Ein untergeordneter Fence überdauert einen Owner-Neustart; die Freigabe des übergeordneten Elements kann ihn nicht aufheben. Die Wiederaufnahme des untergeordneten Elements erfordert dessen beobachtete Intent-Revision. Die Wiederherstellung installierter Stacks lehnt ein separat gesperrtes untergeordnetes Element ab, bevor ein Prozess gestartet wird. Ältere Owner werden vor Änderungen am RPC oder am Wiederherstellungszustand abgelehnt.

Dieser Vertrag ist ein Owner-Primitiv. Die öffentliche benannte `stop`-Operation steuert weiterhin die laufende Ausführung, ohne diesen dauerhaften untergeordneten Fence zu persistieren; sie darf nicht verwendet werden, um einen Ausschluss nach der Boot-Wiederherstellung zuzusichern. Es gibt außerdem keinen Console- oder CLI-Selektor, um eine einzelne Anwendung zwischen ihrem Arbeitsverzeichnis und einem Release umzuschalten. Die Aktivierung erfordert einen Owner-Übergang unabhängig von einem Backend-Update. Vor einem Downgrade des Owners müssen untergeordnete Fences explizit bereinigt werden: Ein älterer Owner versteht sie nicht.

Der optionale Vertrag `stoppedStackReconciliation@1` ermöglicht es einem expliziten lokalen Stack-Start, den vollständigen Anwendungsgraphen eines gestoppten Stacks abzugleichen – unabhängig davon, ob seine Quelle ein ausgewähltes Release oder die registrierte Entwicklungskonfiguration ist. Der Owner validiert die aktuelle übergeordnete Revision, jede beibehaltene Generation und die Abwesenheit aktiver Prozess-Handles. Er widerruft veraltete Quell-Watches und zieht nur Registrierungen zurück, die im ausgewählten Graphen fehlen. Protokolle, Release-Archive, Infrastruktur und andere Stacks bleiben unberührt. Stopp und Abgleich teilen sich eine gemeinsame Ausführungsgrenze für laufende Vorgänge; ein paralleler Start kann den Stack nicht erneut öffnen.

Der Controller schreibt seine bestehende SQLite-Release-Auswahl hinter dem dauerhaften Stopp-Fence fest. Ein fehlgeschlagener Schreibvorgang, eine verlorene Antwort oder ein Watcher-Fehler belässt den Stack für die Inspektion sowie einen expliziten Wiederholungsversuch oder ein Rollback gesperrt. Ein automatischer Boot- oder Resume-Vorgang zieht niemals beibehaltene Registrierungen zurück. Dieser Vertrag ist für die Backend-Übergabe optional; ältere Owner unterstützen weiterhin unveränderte Stack-Mitgliedschaften und lehnen eine Änderung des Graphen ab, bevor der Controller die Auswahl ändert. Das Aktualisieren des Owners selbst erfordert weiterhin ein Wartungsfenster für die Anwendungen. Siehe [Anwendungen eines lokalen Stacks ändern](./releases.md#changing-a-local-stacks-applications).

Führen Sie die **CLI des Kandidaten** mit `backend upgrade <sealed-dist> --check` aus, bevor Sie die Aktivierung planen. Sie validiert die Owner-Identität und die Verträge der ausgewählten Instanz, bevor sie an einen Guardian delegiert oder das Backend leert (Drain). Die Prüfung läuft vor der Vorbereitung einer Übergabe erneut, und der Kandidat verifiziert seinen Owner unabhängig, bevor er die Kontrolle übernimmt. Ein älterer Owner ohne Fähigkeitsdeklaration kann eine neue Anforderung nicht erfüllen. Eine Versionsabweichung wird ebenfalls abgelehnt; bei einer höheren Versionsnummer wird nicht automatisch Abwärtskompatibilität angenommen.

`backend status --json` stellt `execution.ownerCapabilities` bereit. Ein fehlendes Feld bedeutet, dass das Backend diese Verträge nicht meldet; ein leeres Objekt bedeutet, dass sein Owner keine angekündigt hat. `handoffSupported: true` beschreibt den Übertragungsmechanismus, nicht die Kompatibilität mit jedem zukünftigen Backend. Wenn ein erforderlicher Vertrag fehlt, lassen Sie das aktuelle Backend weiterlaufen und bereiten Sie einen kontrollierten Owner-Übergang mit Anwendungsinventar, Bereitschaftsbudgets und Rollback vor. Umgehen Sie die Ablehnung niemals, indem Sie die aktiven Dateien ersetzen oder eine angekündigte Fähigkeit ändern.

Der Preflight des Kandidaten hat eine Frist von 30 Sekunden. Bei Fehlschlägen bleibt ein strukturierter `BACKEND_PREFLIGHT_*`-Code zusammen mit dem Runtime-Hash, der Kind-PID, der verstrichenen Zeit, der zuletzt gemeldeten Ladephase, dem Exit-Status und begrenztem stderr erhalten. Das CLI-JSON bewahrt dieselben über Netron übermittelten Fehlerdetails. Eine Ladefortschrittsmeldung dient nur der Diagnose: Für die Zulassung ist weiterhin eine erfolgreiche Protokollantwort erforderlich. Eine Zeitüberschreitung mit der Phase `not-reported` bedeutet, dass kein gültiger Fortschritt empfangen wurde; sie belegt keine bestimmte Ursache und rechtfertigt nicht die Aktivierung des Kandidaten.

Ein warmes Update erfordert `backendHandoffReviewProtocol: 1` auf dem laufenden Backend und seinem Guardian. `--check --json` gibt eine schreibgeschützte Zulassung zurück, die die Controller-Identität, den effektiven Konfigurations-Digest und die exakten Backup-Versuche enthält. Es kann ein bekanntes eigenes Backup inspizieren, während die Wiederherstellung auf `pending` steht; es veröffentlicht kein Bereitschaftszertifikat, bricht keine Arbeit ab und autorisiert keine Außerdienststellung. Unbekannte Ergebnisse, Wiederherstellungen und fremde Operationen blockieren die Prüfung weiterhin.

Ein eigenständiges `backend upgrade` ist eine unmittelbare Operation: Es holt bei diesem Aufruf eine frische Zulassung ein. Ein separates `--check` ist eine Inspektion, keine gespeicherte Genehmigung. Fleet- und local-sync-Pläne behalten ihre geprüfte Zulassung über mehrere Aufrufe hinweg bei.

Die Anwendung der Zulassung nutzt die Compare-and-Set-Revisionsprüfungen des Backup-Operationsjournals. Ein abgeschlossener geprüfter Versuch wird ohne erneute Ausführung beobachtet. Ein neuer Versuch oder eine geänderte aktive Revision erfordert einen neuen Plan. Nach dem Drain friert der Controller seinen Checkpoint ein und vergleicht die Registry, die effektiven Definitionen, die aufgelösten Infrastrukturdeklarationen und nativen IDs, die Ausführungsumgebung, das Owner-Grant sowie das Anwendungsinventar mit dem Review.
Der Kandidat prüft die native Infrastruktur gegen exakt diesen eingefrorenen Checkpoint vor der Außerdienststellung. Eine verloren gegangene Prepare-Bestätigung wird nicht erneut versucht: Prüfen Sie das ursprüngliche Ticket und den Checkpoint, bevor Sie fortfahren.

## Erster Übergang {#first-transition}

Führen Sie `omnitron backend status --json` aus, bevor Sie ein Update planen. `mode: coupled` bedeutet, dass das Backend seine Worker direkt besitzt. Diese aktiven Forks und Threads können nicht an einen anderen Elternprozess übertragen werden, ohne ihren Lebenszyklus zu ändern. **Der erste Übergang erfordert einen kontrollierten Neustart der Anwendung.** Der Upgrade-Befehl weist einen Legacy-Daemon ab, bevor irgendetwas geleert oder gestoppt wird.

Bewahren Sie während eines genehmigten Wartungsfensters die aktuelle Konfiguration, Projektregistrierungen, das laufende Inventar und den vorherigen Build auf. Führen Sie Folgendes in die bestehende Daemon-Konfiguration ein; ersetzen Sie dabei nicht deren Authentifizierungs- oder Zugriffseinstellungen:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Das Verzeichnis muss dem Daemon-Benutzer gehören, den Modus `0700` haben und kurz genug für Unix-Socket-Pfade sein (der längste generierte Socket muss in 100 Bytes passen). Checkpoints und Sockets verwenden `0600`. Die Konfiguration muss serialisierbar sein; ausführbare Hooks gehören in die Bootstrap-Module der Anwendung.

Starten Sie von einem versiegelten Backend-Artefakt aus und überprüfen Sie den Zustand (Health), die Bereitschaft (Readiness), Kind-PIDs, Pool-Zugehörigkeit und die Integrität der registrierten Runtime. Bootstrap-Worker der Anwendung verwenden den in ihrer Anwendung installierten Omnitron-Adapter und die Titan-Instanz, wodurch die DI-Identität unabhängig vom Abhängigkeitsbaum des Backends erhalten bleibt. Ein inkompatibler oder fehlender Adapter wird mit einem expliziten Fehler abgewiesen.

## Build und Versiegelung {#build-and-seal}

Erstellen und testen Sie in einem separaten Checkout- oder Staging-Verzeichnis. Bauen Sie niemals Abhängigkeiten unter einer laufenden Anwendung neu. Der Quellbaum muss sauber sein und das Backend muss eine gültige `BUILD.json` enthalten.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Der Freezer kopiert die installierte Runtime-Abhängigkeitshülle (Dependency Closure) und die aktuelle Node-Programmdatei in einen neuen Baum im Besitz des Instanzkontos, schreibt Paket-Links innerhalb des Artefakts um und zeichnet Datei-Hashes in `RUNTIME.json` auf. Er führt keine Installationsskripte, Paket-Upgrades oder Netzwerkoperationen aus. Optionale `package=compiled-package-directory`-Argumente wählen explizit gebaute Workspace-Pakete aus; deren Versionen müssen mit dem installierten Abhängigkeitsgraphen übereinstimmen. Bewahren Sie das aktuelle versiegelte Artefakt für einen Rollback auf. Wenn das Paket Console enthält, muss dessen vollständige Ausgabe unter `webapp/dist/index.html` vorhanden sein; ein unvollständiges `webapp`-Verzeichnis wird abgewiesen. Headless-Pakete lassen das Verzeichnis weg. Binden Sie das Frontend vor dem Versiegeln ein, anstatt ein installiertes Artefakt zu verändern.

Verwenden Sie beim Starten dieses Releases die Node-Programmdatei und das CLI des Artefakts:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Dauerhafte Installation und Kaltstart {#permanent-installation-and-cold-start}

`backend upgrade` installiert sowohl den Kandidaten als auch den Rollback in den dauerhaften Speicher der Instanz, bevor das Backend geleert (draining) wird. Jedes Verzeichnis wird über seinen vollständigen SHA-256 unter `$OMNITRON_HOME/runtime/releases/` adressiert. Beim Kopieren wird niemals ein laufendes Release verschoben oder überschrieben. Die kopierte Node-Programmdatei, das Backend und die Abhängigkeitshülle werden vor Veröffentlichung und Ausführung erneut validiert; ein vorhandenes Verzeichnis mit abweichendem Inhalt wird abgewiesen.

Der Start-Selektor wird transaktional in `runtime/state.db` gespeichert und nutzt dabei den bestehenden Daemon-Zustandsspeicher mit voller SQLite-Persistenz. Er erfasst das aktuelle Release, das vorherige Release, die Selektor-Revision und ein separat angeheftetes Launcher-Release. Ein exklusives Installations-Lease verhindert gleichzeitige Upgrader oder Selektoren; das Lease eines abgestürzten Installers kann wiederhergestellt werden. Der Kaltstart teilt sich dieses Lease, bis der Daemon initialisiert ist, und schließt damit die Race-Condition zwischen Versionsauswahl und PID-Datei.

Verwenden Sie nach dem ersten erfolgreichen Upgrade den stabilen Einstiegspunkt:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Für ein anderes `OMNITRON_HOME` liegt der Launcher im Verzeichnis `runtime/bin` dieser Instanz und behält den Instanzpfad bei. Er folgt dem ausgewählten Release und verwendet die eigene Node-Version dieses Releases. Die normalen Startpfade im Hintergrund (Detached) und im Vordergrund berücksichtigen ebenfalls den Selektor. Ein fehlendes, verändertes oder inkompatibles ausgewähltes Artefakt führt zu einem Fehler, niemals zu einem impliziten Fallback auf einen Quellcode-Checkout.

Der Start im Vordergrund gibt das Installations-Lease nach der Initialisierung frei, während der Daemon-Prozess weiterläuft. Ein Launcher, der an die ausgewählte Runtime weiterleitet, wartet auf diesen Prozess und behält dessen Exit-Status bei. Die native CLI-Qualifizierung deckt den Detached-Start, den installierten Vordergrundstart und die Weiterleitung aus einer anderen Runtime ab, einschließlich RPC-Shutdown und eines wiederholten Aufrufs gegen einen bereits laufenden Daemon.

Um eine Installation vorzubereiten, während das Backend und der Execution-Owner gestoppt sind:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` kopiert und verifiziert nur. `select` verweigert den Dienst bei einem laufenden Backend oder Owner, einer unabgeschlossenen Aktivierung und einem inkompatiblen Migrationsübergang. Verwenden Sie `upgrade` für eine laufende residente Installation. Die Auswahl eines Releases spielt keinen alten Handoff-Checkpoint erneut ab: Ein normaler Kaltstart liest die aktuelle Projektregistrierung und Konfiguration. Ein aktiver Owner mit bestehenden Anwendungen erfordert weiterhin eine validierte Wiederherstellung statt eines Abgleichs beim Start.

Die Aktivierungsabsicht wird vor der Ablösung dauerhaft gespeichert; der Selektor führt das Commit erst nach den öffentlichen Bereitschafts- und Anwendungsidentitätsprüfungen durch. Falls der Koordinator abstürzt oder die Veröffentlichung fehlschlägt, blockiert die unabgeschlossene Aktivierung den Kaltstart. `backend recover` kann einen bereits bereiten Nachfolger verifizieren und bestätigen, ohne einen zweiten Controller zu starten; andernfalls stellt es den verifizierten Rollback wieder her, nachdem nachgewiesen wurde, dass das Backend nicht läuft und das Owner-Inventar unverändert ist. Administrative Diagnosen und Wiederherstellung bleiben in diesem Zustand über den stabilen Launcher zugänglich. Nach einer erfolgreichen Aktivierung wird das bewährte Management-Release zum Recovery-Bootstrap; ein fehlgeschlagener Kandidat kann es nicht ersetzen. Ein späterer Legacy-Rollback behält dieses fähige Management-Release bei.

`execution/active-backend.json` bleibt ein Diagnosenachweis. Die Installationsdatenbank dient als Start-Selektor. Es findet keine automatische Löschung von Releases statt: Behalten Sie das ausgewählte Release, das Rollback-Release, das Launcher-Release sowie jedes Artefakt bei, das noch von einem Owner oder einer Anwendung genutzt wird. Insbesondere verlagert die Installation eines dauerhaften Backends keinen bereits laufenden Owner aus seinem ursprünglichen Artefakt.

## Backend ersetzen {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` validiert sowohl das Kandidaten- als auch das Rollback-Artefakt, ohne Anfragen zu leeren (draining). Die Aktivierung wiederholt die Validierung vor der Ablösung. Geänderte Datenbank-Migrationsdateien werden standardmäßig abgewiesen. Eine kompatible Erweiterung des Master-Schemas erfordert den separaten, nachfolgend beschriebenen genauen Plan. Ein Austausch prüft zudem das bestehende Migrationsjournal über den gemeinsamen Kysera-Runner von Omnitron, bevor der öffentliche Ingress geöffnet wird. Ausstehende, geänderte oder nicht genehmigte unbekannte Migrationen verweigern die Bereitschaft; diese Prüfung erzeugt niemals eine Historie und wendet keine Migrationen an. Legacy-Einträge ohne Prüfsummen bleiben durch `omnitron migrate verify --daemon` explizit unverifiziert. Das separate Anwenden einer Migration umgeht nicht die Kompatibilitätsprüfung des Artefakts.

Der Austausch verläuft über diese Grenzen hinweg:

1. Aktive SSH-Sitzungen, Dateiübertragungen, Pipelines und Release-Builds abweisen. Bereits angenommene RPC-Aufrufe, Property-Operationen, Netron-Tasks und Infrastruktur-Abgleiche bis zu ihren Antworten abarbeiten (draining).
2. Kandidaten- und Rollback-Artefakte verifizieren und installieren; native Container-Identität und Spezifikationen validieren. Projekt-Eigentümerschaft, Retry-Backoff, Monitoring-Konfiguration und Anwendungsidentitäten in einem privaten Checkpoint erfassen.
3. Metrik-Polling und Alert-Auswertung pausieren. Das Einsammeln angeforderter Kind-Messwerte abschließen und den akzeptierten Batch persistieren. Warten, bis bereits laufende Alert-Verarbeitungen abgeschlossen sind. Sobald diese Schritte erfolgreich sind, das neue Controller-Grant erfassen, bevor dessen erste Mutation zugelassen wird. Der Owner prüft die Epoche bei Schreibvorgängen und Bestätigungen.
4. Nur Backend-Dienste außer Betrieb nehmen. Der Owner führt die Anwendungen weiter aus und erfasst weiterhin Logs.
5. Den Kandidaten starten und die bestehende Infrastruktur übernehmen. Öffentliches RPC öffnen und das Metrik-Polling wieder aufnehmen, sobald der Kandidat bereit ist.
6. Öffentliche Bereitschaft, Owner-Identität, Epoche, Anwendungs-PIDs, Startzeiten und Neustartzähler verifizieren. Erst danach die Ablösung abschließen.

**Wenn das Handoff vor der Ablösung in ein Timeout läuft.** Das aktive Backend nimmt das Polling wieder auf.
Prüfen Sie mit `omnitron --json backend installation`, ob eine unabgeschlossene Aktivierung vorliegt, und mit `omnitron --json status` die Owner- und Anwendungsgenerationen.
`omnitron --json metrics` zeigt den letzten festgeschriebenen Schreibvorgang, wartende Messwerte in der Warteschlange sowie die in diesem Prozess verworfene Anzahl.

Ein aktives Backend, das auf `0f4b697b` oder einem Nachfolger basiert, meldet beim 30-Sekunden-Limit, worauf es gewartet hat. Beispielsweise kennzeichnet `child metric sampling` einen ausstehenden Abruf, `metric storage flush` die Persistierung und `writing the firing delivery receipt` einen Datenbank-Schreibvorgang nach dem Versand eines Alerts. `pendingSamples` und `writing` zeigen die Metrik-Warteschlange zu diesem Zeitpunkt. Die Metrik-Persistierung kann abgeschlossen sein, während eine Benachrichtigung noch zugestellt wird. Ältere Builds meldeten für all diese Wartezeiten ein einziges Metrik-Timeout.

Ein Pool kann einen Worker nach dem Handoff gemäß seiner normalen Recycling-Richtlinie ersetzen. Vergleichen Sie zunächst das zum Übergabezeitpunkt erfasste Inventar. Ordnen Sie bei einer späteren PID-Änderung die Worker-ID im Owner-Log dem Recycling-Grund (zum Beispiel `max_lifetime`) und dem Exit-Code zu.

Ein fehlgeschlagener Kandidat wird gestoppt und das vorherige Artefakt unter einer neuen Epoche gestartet. Ein Rollback verwendet kein altes Grant erneut. Gelingt der Nachweis der Identität oder des Inventarerhalts nicht, stoppt die automatische Wiederherstellung, anstatt zu raten, welche Prozesse beendet oder neu gestartet werden müssen.

Ein Dienst, der vor dem Erstellen eines Containers fehlgeschlagen ist, kann seinen Fehlerzustand übertragen, wenn die native Docker-Inspektion bestätigt, dass der Container nicht vorhanden ist. Der Checkpoint bindet dieses Fehlen getrennt vom gewünschten Dienst und dessen Fehler ein; der Kandidat überprüft dies erneut und behält den Fehlerzustand bei. Ein nicht verfügbarer Docker-Daemon gilt nicht als Nachweis des Fehlens. Ein fehlender zuvor beobachteter Container, eine geänderte Container-Identität oder -Spezifikation oder ein Legacy-Checkpoint ohne diesen Nachweis verweigern weiterhin die Übertragung. Ein Handoff repariert keine Infrastruktur und macht keinen fehlgeschlagenen Dienst wieder funktionsfähig.

### Früheren Mount-Nachweis verifizieren {#historical-mounts}

Einige ältere Backends haben Mounts in der von Docker zurückgegebenen Reihenfolge erfasst.
Während des Handoffs prüft der Kandidat jeden beibehaltenen Container einmal. Wenn der kanonische Vergleich abweicht, kann der Kandidat den vollständigen früheren Nachweis mit denselben Beobachtungen in ihrer ursprünglichen Reihenfolge vergleichen.
Er kann keine Vergleichsformate über Dienste hinweg mischen oder alternative Reihenfolgen ausprobieren.

Nach einer Übereinstimmung verwendet der Monitor kanonische Vergleiche. Er behält die ursprüngliche Genehmigung für die Wiederherstellung bei und prüft die Ressourcen bei der Rückkehr erneut. Fehlt ein erforderlicher Nachweis, stoppt der Handoff. Eine geänderte Gateway-Datei erfordert eine separate [überprüfte Konfigurationsaktualisierung](./releases.md#prepare-gateway). Ein laufender Container allein kann nicht beweisen, welche Konfiguration seine Worker geladen haben.

## Wiederherstellung nach einem Backend-Absturz {#recovery-after-a-backend-crash}

Ein versiegeltes residentes Backend führt neben dem Owner-Socket in `execution/recovery.db` ein privates Wiederherstellungsjournal. Es nutzt den SQLite-Store des Daemons mit `synchronous=FULL` weiter. Bevor die Ownership-Buchführung geändert wird, macht es das vorherige Zertifikat dauerhaft ungültig; ein fehlgeschlagener Schreibvorgang lehnt die Mutation ab. Der letzte Snapshot bleibt privat für Diagnosezwecke verfügbar, wird jedoch niemals als aktuelles Wiederherstellungszertifikat akzeptiert.

Alle fünf Sekunden liest ein ruhiges Backend seine Owner-, Projektregister- und Infrastruktur-Buchführung aus, ohne Ingress zu drainen, Container zu provisionieren oder Anwendungen zu pausieren. Es veröffentlicht nur eine stabile Generation ohne unvollendete Execution-Mutation oder Lifecycle-Operation. Aktive SSH-Sitzungen, Transfers, Pipelines und Builds verhindern die Zertifizierung. Unveränderte Snapshots werden nicht neu geschrieben. `execution.recovery` meldet `pending`, `ready` oder `unavailable` samt Begründung; eine ausstehende Operation ist kein Health-Fehler der Anwendung.

Führen Sie `omnitron backend recover` ohne Checkpoint aus, um ein abgestürztes Backend aus seinem aktuellen Zertifikat wiederherzustellen. Der Befehl lehnt einen laufenden Controller, eine unvollendete Aktivierung, ein nicht verifiziertes oder abweichendes ausgewähltes Artefakt, ein extern geändertes Projektregister, einen geänderten Owner-/Controller-Grant sowie jede Abweichung im protokollierten Anwendungsinventar ab. Die Infrastrukturübernahme prüft vor der öffentlichen Bereitschaft die tatsächlichen Container-Spezifikationen. Die Wiederherstellung bezieht einen neuen Fenced-Grant und nutzt denselben validierten Ersetzungspfad wie ein geplantes Update; sie wiederholt niemals den Anwendungsstart oder Migrationen.

Ein Absturz während einer Mutation kann die Wiederherstellung unzertifiziert zurücklassen. Ein geändertes Prozessinventar, einschließlich eines Anwendungsneustarts nach der Zertifikatserstellung, erfordert ebenfalls einen Abgleich statt einer automatischen Übernahme. Nutzen Sie die gemeldete Begründung und das private Journal für die Untersuchung; stoppen Sie keinen laufenden Owner, damit die Prüfung besteht. Wenn die Wiederherstellung selbst nach der Vorbereitung ihres Grants unterbrochen wird, zeichnet die Runtime-Installation den expliziten Handoff-Checkpoint für `omnitron backend recover /absolute/private/handoff-ID.json` auf.

Das Journal selbst installiert keinen OS-Supervisor und verspricht keine Wiederherstellung nach einem Owner-/Host-Ausfall. Der nicht verwaltete Modus erfordert weiterhin einen Operator oder externen Controller, der die Wiederherstellung aufruft, nachdem nachgewiesen wurde, dass das Backend nicht mehr läuft.

## Unabhängige OS-Überwachung {#independent-os-supervision}

Mit `executionHost.enabled` schreibt `omnitron service install --prepare` einen prüfbaren Plan unter `runtime/supervision-plan`, ohne Prozesse zu stoppen oder OS-Dienste zu laden. Der Plan enthält die private Runtime-Konfiguration sowie beide Dienstdefinitionen. Für ein laufendes Backend erfordert die Vorbereitung dessen aktuelles Wiederherstellungszertifikat und übernimmt die Umgebung dieses Prozesses. Sie wartet bis zu 15 Sekunden auf ein ausstehendes Zertifikat und gibt zwischen den Versuchen den Installations-Lease frei, sodass der Publisher fortschreiten kann. Jeder Versuch wiederholt die Zulassungsprüfungen; das Zertifikat muss sowohl zur aktuellen Backend-PID als auch zur ausgewählten Runtime passen. Eine abgelaufene Wartezeit meldet die konkrete Ablehnung und veröffentlicht keinen Teilplan. Diese Wartezeit stoppt niemals Prozesse und umgeht keine Wiederherstellungsvalidierung. Die Installation behält die vorbereitete Umgebung über die Pause hinweg bei, anstatt sie durch die Werte der installierenden Shell zu ersetzen. Ein aktiver, nicht verwalteter Owner kann die OS-Dienst-Eigentümerschaft nicht im laufenden Betrieb ändern: Führen Sie vor `omnitron service install` ein kontrolliertes initiales Herunterfahren durch. Die Installation lehnt ein laufendes Backend oder einen laufenden Owner ab, anstatt diese implizit zu stoppen.

Der Standardplan fixiert beide Rollen auf die ausgewählte Runtime. Um einen anderen installierten Owner vorzubereiten, verwenden Sie `omnitron service install --prepare --owner-runtime <sha256>`. Der reguläre Artefakt-Prüfer überprüft dessen versiegelte Bytes, native Kompatibilität und Ausführungsfähigkeiten gegen das ausgewählte Backend. Der Plan zeichnet beide Hashes auf und rendert jede Rolle aus ihrer eigenen ausführbaren Datei; die Installation erfordert denselben Owner-Hash, denselben ausgewählten Backend-Hash sowie denselben Service-Scope. Dies ermöglicht eine explizit qualifizierte Wiederherstellungskombination, ohne generierte Dienstdateien zu bearbeiten. Eine Anwendungs- oder Datenschema-Kompatibilität wird dadurch nicht hergestellt: Qualifizieren Sie diese separat, einschließlich etwaiger Einschränkungen bei der Quellcode-Überwachung (Source-Watch).

Wiederholen Sie nach dem Stoppen der Instanz `omnitron service install --prepare`, um einen anderen installierten Owner oder ein neu ausgewähltes Backend zu prüfen. Die Vorbereitung validiert die Struktur, Instanz, das Ausführungsverzeichnis, den Service-Scope und die nativen Rollenidentitäten des gespeicherten Plans. Sie kopiert die gespeicherte private Umgebung exakt, einschließlich ihrer Secrets, selbst wenn die vorbereitende Shell keine entsprechenden Variablen besitzt. Ein ungültiger gespeicherter Datensatz wird abgelehnt; die Vorbereitung ersetzt ihn nicht durch Shell-Standardwerte. Prüfen Sie den neuen Plan vor der Installation. Die Installation lehnt geänderte Owner- oder Backend-Auswahlen weiterhin ab, bis eine explizite Vorbereitung diese Bindungen aufgezeichnet hat.

Vorbereitung und Installation teilen sich die Runtime-Operationssperre. Die Installation erfordert außerdem, dass launchd-Jobs entladen sind oder systemd-Units inaktiv sind und keinen Job in der Warteschlange haben, und überprüft Prozessnachweise erneut, bevor aktive Dateien geschrieben werden. Unbekannte OS-Abfrageergebnisse führen zur Ablehnung der Installation. Für ein geplantes Owner-Wartungsfenster müssen zunächst ein bereites Wiederherstellungszertifikat, ein bereiter Guardian ohne ausstehende Operation und eine abgeschlossene Runtime-Auswahl vorliegen; ein Zertifikat kann bereits bereit sein, bevor eine Übergabe abgeschlossen ist.

Prüfen und stoppen Sie für ein Owner-Wartungsfenster jeden Anwendungs-Stack mit `stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie anschließend denselben Modus mit seinem Prüf-Digest aus. Dadurch bleiben Datenbanken, Caches, andere Stack-Container, Eigentümerschaft und ausgewählte Releases erhalten, während die Anwendungswiederaufnahme dauerhaft deaktiviert und Watcher- sowie Wiederherstellungsstarts abgesichert (Fencing) werden. Bestätigen Sie das Beenden der Prozesse und jede Knoten-Quittung (Receipt), bevor Sie native Owner-Dienste herunterfahren. Ersetzen Sie dies nicht durch einen vollständigen Stack-Stopp, wenn der Plan erfordert, dass die Infrastruktur verfügbar bleibt. Beibehaltene Container allein beweisen keine Wiederherstellungssicherheit für Anwendungen oder Datenschemata; qualifizieren Sie die genauen Releases und die Domänenwiederherstellung separat. Nachdem der neue Owner verifiziert wurde, starten Sie die geprüften Releases explizit und prüfen Sie deren Zustand (Health). Ein Backend- oder Owner-Neustart darf den Wartungsstopp nicht stillschweigend rückgängig machen.

Der Owner läuft unter macOS in `dev.omnitron.owner` oder unter Linux als `omnitron-owner.service`. Der bestehende Daemon-Dienst führt einen Guardian aus, der alle Backend-Generationen besitzt. Er verwendet dieselben Ersetzungs- und zertifizierten Wiederherstellungsfunktionen wie die CLI. CLI-Upgrades und Wiederherstellungen delegieren über seinen privaten Unix-Socket, sodass ein aus der Shell gestarteter Nachfolger der OS-Überwachung nicht entkommen kann. Die private Steuerungsidentität des ausgewählten Backends bestimmt sein Instanz-Home vor der Supervisor-Suche; ein benutzerdefinierter öffentlicher Socket wird niemals auf die Standardinstanz der aufrufenden Shell umgeleitet. Die Wiederherstellung bezieht die Instanz aus dem validierten Checkpoint oder dem zertifizierten Journal und prüft ihr Ausführungsverzeichnis. Ein Guardian lehnt das Upgrade oder die Wiederherstellung einer anderen Instanz ab. Kein öffentlicher HTTP-Endpunkt legt diesen Socket frei.

Eine periodische Zustandsprüfung (Health Inspection) des Guardians stellt keine Bedieneroperation dar. Ein einzelner Befehl kann die Zulassung reservieren, während diese schreibgeschützte Prüfung abgeschlossen wird, für höchstens zehn Sekunden. Ein zweiter Befehl, eine aktive Wiederherstellung oder ein Herunterfahren wird abgelehnt. Die Zulassung wiederholt die Isolationsprüfungen, bevor die Arbeit beginnt. Ein abgelaufener Befehl wird später niemals ausgeführt, und `operationPending` schließt den reservierten Befehl ein. Die Korrektur liegt im Guardian: Das alleinige Ersetzen des Backends kann das Zulassungsverhalten eines älteren Guardians nicht aktualisieren.

Bevor das Backend den verwalteten Owner akzeptiert, überprüft es native launchd-/systemd-Haupt-PIDs, seinen Guardian-Elternprozess und unter Linux getrennte Owner-/Backend-cgroups. Konfigurations- oder Umgebungs-Flags allein können keine Isolation herstellen. Einstiegspunkte der Dienste überprüfen ihr fixiertes Artefakt, bevor sie die Runtime importieren. Backend-Kandidaten verbleiben in der Prozessgruppe des Guardians; der Owner und die Anwendungsprozesse verbleiben in ihrem separaten Dienst.

Wenn ein Backend abstürzt, stellt der Guardian es nur aus einem zertifizierten Checkpoint oder einer aufgezeichneten unterbrochenen Aktivierung wieder her. Wenn der Guardian abstürzt, startet das Betriebssystem ihn neu und es gelten dieselben Eigentümerschaftsprüfungen. Wiederherstellungsversuche verwenden ein begrenztes Backoff und bewahren den Grund auf, wenn der Zustand nicht nachgewiesen werden kann. `omnitron service status` liest Guardian-Diagnosen aus, selbst während das Backend nicht verfügbar ist; private `execution/supervisor.log`, `supervisor-state.json` und `backend-startup.log` liefern die zugrunde liegenden Nachweise. Ein laufendes, nicht verifiziertes Backend wird niemals automatisch dupliziert oder beendet.

Der Owner-Dienst wird nach einem Absturz während desselben Host-Boots absichtlich nicht neu gestartet. Einige klassische Anwendungen verwenden separate Prozessgruppen, sodass ein neuer Owner nicht davon ausgehen kann, dass alle Prozesse seines Vorgängers verschwunden sind. Eine dauerhafte Quittung (Receipt) unterscheidet zwischen sauberem Herunterfahren, einem neuen Host-Boot und unsicherer Eigentümerschaft. Gleichen Sie die verbleibenden Prozesse vor der Owner-Wiederherstellung ab; das Ändern der Quittung allein ist kein Abgleich. Ein normales `omnitron down` stoppt sowohl die Dienste als auch die Anwendungen, und `omnitron up` startet sie wieder. Reine Backend-OS-Neustarts behalten Anwendungen bei, wenn ein zertifizierter Checkpoint verfügbar ist.

Bereiten Sie für den System-Scope die Installation als Nicht-Root-Instanz-Owner mit `omnitron service install --scope system --prepare` vor und lassen Sie anschließend einen Administrator die geprüften Unit-Dateien an den gemeldeten Pfaden installieren. System-Units benennen dieses Konto explizit. Bereiten Sie die Anwendungs-Runtime nicht als root vor und kopieren Sie keine Secrets in Unit-Umgebungsdirektiven. Der private Überwachungsdatensatz behält die erforderlichen Runtime-Umgebungswerte bei; Unit-Definitionen enthalten nur den Instanzpfad.

### Migration eines bestehenden Linux-Knotens {#migrating-an-existing-linux-node}

Ein gekoppelter Daemon besitzt seine Anwendungsprozesse. Sein erster Übergang zu unabhängigen Systemdiensten erfordert einen kontrollierten Anwendungsneustart. Nachfolgende **Backend**-Ersetzungen behalten den Owner, die Anwendungs-PIDs und die Runtime-Abhängigkeitsbindungen bei. Das Ersetzen des Owners selbst erfordert weiterhin ein Wartungsfenster.

Bereiten Sie eine versiegelte Kopie unter Verwendung der Node-Programmdatei und der installierten Abhängigkeiten dieses Knotens vor. Validieren Sie vor dem Stoppen jeglicher Prozesse die Anwendungs-Bootstrap-Reader, die Betriebsgesundheit, die Berechtigungen des privaten Sockets, die native Supervisor-Identität und die gespeicherte Umgebung. Sichern Sie die alte Konfiguration, Unit-Definitionen, Projektregistrierungen und Online-SQLite-Backups; bereiten Sie die neuen Owner-/Backend-Units und ein konkretes Rollback-Verfahren parallel zur laufenden Installation vor.

Ein Owner-Austausch erfordert außerdem Kaltstart-Wiederherstellungsprüfungen der Anwendung in beide Richtungen. Führen Sie die reguläre Release-Zulassung gegen die tatsächlichen Projektregistrierungen, Konfigurationseingaben und ausgewählten Archive für den Kandidaten und das Rollback durch. Ein beibehaltenes Start-Handle einer laufenden Anwendung beweist nicht, dass ein neuer Owner deren Release nach einer Änderung dieser Eingaben laden kann. Erfolgreiche Backend-Übergabeprüfungen allein qualifizieren diese Wiederherstellung nicht. Beheben Sie Deklarationsabweichungen (Declaration Drift) vor dem Wartungsfenster; umgehen Sie während der Wiederherstellung keine Digest-Überprüfung.

Bootstrap-Kindprozesse und -Pools verwenden das deklarierte `cwd` der Anwendung und greifen andernfalls auf deren Projektverzeichnis zurück. Persistente Dateien gehören dorthin oder in ein explizit konfiguriertes Datenverzeichnis, niemals in die versiegelte Owner-Runtime. Validieren Sie diese Grenze mit echten Kindprozessen; ein unveränderter Paket-Hash rechtfertigt keine unerwarteten Schreibvorgänge in einen installierten Runtime-Verzeichnisbaum.

Behalten Sie das bestehende Instanzkonto, das Home-Verzeichnis und die Anwendungsabhängigkeitsbindungen bei. Die Umstellung einer root-geführten Bestandsinstallation auf ein anderes Konto ist eine separate Migration: Sie kann Anwendungsdateien, Zugangsdaten und den Container-Zugriff betreffen. Der automatische Ablauf `service install --prepare` erfordert für neue Systeminstallationen weiterhin ein Nicht-Root-Konto. Eine vom Administrator geprüfte Migration einer bestehenden root-geführten Instanz muss diese Identität und die privaten Steuerungspfade explizit beibehalten; sie autorisiert weder einen zweiten Daemon noch gemeinsam genutzte Sockets.

Deaktivieren Sie während des genehmigten Wartungsfensters die Dateiüberwachung, stoppen Sie die Anwendungen kontrolliert, verifizieren Sie, dass ihre Prozesse beendet wurden, und legen Sie dann den alten Daemon still. Aktivieren Sie die residente Ausführung, wählen Sie die versiegelte Runtime aus und installieren Sie die beiden unabhängig überwachten Dienste. Starten Sie den Owner vor dem Backend. Bestätigen Sie den ursprünglichen Anwendungsbestand, die Betriebsgesundheit, das bereite Wiederherstellungszertifikat, die getrennten nativen cgroups und die dauerhafte Protokollzustellung, bevor Sie mit einem weiteren Knoten fortfahren.

Planen Sie Prozessstart und Domänenbereitschaft getrennt. Ein Stream-Prozessor kann bereits online sein, während er ein vollständiges Beobachtungsfenster rekonstruiert; eine gesunde Verbindung oder eine laufende PID ist kein Nachweis dafür, dass seine Ausgaben nutzbar sind. Legen Sie das Akzeptanzbudget anhand der realen Datenanforderungen, der Startlatenz und der Abtastkadenz des Workloads fest. Beispielsweise kann ein fünfminütiges Eingabefenster an der Grenze eine weitere volle Minute erfordern. Ein generischer Vier-Minuten-Health-Timeout würde ein unnötiges Rollback erzwingen und eine zweite Lücke in dieser Eingabe erzeugen.

Erfassen Sie die letzte ausstehende Prüfung, deren Grund und die verstrichene Wartezeit. Eine spätere erfolgreiche Verbindung ersetzt einen früheren Socket-Fehler in der Diagnose; melden Sie diesen veralteten Fehler nicht, wenn die Domänengesundheit der eigentliche Blocker ist. Bewahren Sie das ursprüngliche Gesundheitsergebnis auf und halten Sie abhängige Ausgaben zurück, bis die Prüfung bestanden ist. Fingieren Sie niemals Vollständigkeit, spielen Sie keine verpasste Prognose erneut ab und starten Sie keinen gesunden Collector wiederholt neu, um eine Datenfenster-Warnung zu löschen. Nehmen Sie dieselben Bereitschaftsanforderungen in die Rollback-Verifizierung auf. Wenn die Wiederherstellung der Runtime erfolgreich war, die Datenbereitschaft aber noch aussteht, melden Sie diese Zustände getrennt und verifizieren Sie die Wiederherstellung, bevor Sie das Wartungsprotokoll schließen.

Ein Rollback stellt die Dienst-Eigentümerschaft, die Konfiguration und die beibehaltene Runtime wieder her. Es muss zunächst nachweisen, dass der neue Owner und seine Anwendungsprozesse gestoppt wurden. Behalten Sie neu geschriebene Protokolle, Replikationsbestätigungen und Anwendungsdaten bei: Stellen Sie keinen SQLite-Snapshot aus der Zeit vor dem Übergang darüber wieder her. Bewahren Sie die Runtime- und Ausführungsjournale des fehlgeschlagenen Übergangs für die Diagnose auf.

Ein Remote-Anwendungs-Deployment erkennt ein etabliertes, versiegeltes verwaltetes Backend anhand seiner ausgewählten Runtime, seines nativen Guardian-Elternprozesses und getrennter Owner-/Backend-cgroups. Eine veraltete Auswahl oder ein nicht übereinstimmender Prozess wird abgelehnt. Der gekoppelte `fleet upgrade`-Workflow lehnt einen unabhängig überwachten Knoten ab, bevor er eine Anwendung stoppt oder neu bindet. Verwenden Sie `fleet rollout` für registrierte verwaltete Remote-Backends und `backend upgrade <sealed-runtime>/packages/0/dist` für den lokalen Supervisor. Behalten Sie Framework-Bundles bei, die noch von Anwendungen referenziert werden.

## Prüfsummen-Metadaten für bestehende Migrationen {#checksum-metadata-on-existing-migrations}

Das Hinzufügen einer deklarierten Prüfsumme zu einer bestehenden prozeduralen Migration ändert
deren Schema-Operation nicht. Die gemeinsame Kompatibilitätsprüfung, die bei der Kaltauswahl
und beim Backend-Austausch verwendet wird, lässt diese Änderung nur zu, wenn alle Migrationsdateien
und -ordner unverändert sind und die ausführbare Syntax der Registry nach dem Entfernen
dieser literalen Prüfsummen-Eigenschaften identisch ist. Namen, Reihenfolge, importierte `up`/`down`-Bindings
und SQL-Migrationsreferenzen müssen unverändert bleiben. Dynamische Einträge,
geänderte Rümpfe, Hooks, zusätzliche Anweisungen und das Ersetzen einer bereits deklarierten
Prüfsumme werden abgelehnt. Die Inspektion parst die Registries, ohne sie zu importieren oder
Migrationscode auszuführen.

Ein älterer Guardian vergleicht die vollständige Registry weiterhin Byte für Byte. Die
Kandidaten-CLI erklärt diese Einschränkung, bevor irgendetwas geleert (Draining) wird. Nutzen Sie den
[bestehenden Guardian-Übergang](#updating-the-guardian), um einen Guardian mit
`migrationChecksumMetadata: 1` zu installieren, wobei das ausgewählte Backend, der Execution Owner
und die Anwendungsprozesse erhalten bleiben. Wiederholen Sie anschließend `backend upgrade --check` und den
geprüften Backend-Übergang. Dies erfordert keinen Owner-Austausch; andere
Änderungen der Owner-Fähigkeiten bleiben ein separater Wartungsvorgang.

Durch diese Kompatibilitätsprüfung werden keine Zeilen der Migrationshistorie umgeschrieben oder übernommen.
Historische Null-Prüfsummen bleiben unbekannt, einschließlich ihrer ursprünglichen Ausführungszeiten.
Ein Rollback auf eine ältere Registry kann Prüfsummendeklarationen entfernen, entfernt jedoch niemals
aufgezeichnete Prüfsummen aus der Datenbank. Diese ältere Runtime ist möglicherweise nicht in der Lage,
diese Deklarationen zu verifizieren; sie darf nicht als neuer Integritätsnachweis gemeldet werden. Geändertes
SQL/Schema erfordert weiterhin den unten beschriebenen separaten Schema-Plan.

## Kompatible Schema-Erweiterung {#compatible-schema-expansion}

Schemaänderungen und Backend-Austausch sind getrennte Vorgänge. `omnitron backend schema prepare` liest die Datenbank des laufenden Masters und speichert einen privaten Plan; `omnitron backend schema apply` wendet diesen Plan unter demselben Kysera-Advisory-Lock an wie normale Omnitron-Migrationen oder setzt ihn fort.

Falls der aktive Launcher älter als diese Befehle ist, rufen Sie den verifizierten Kandidaten direkt auf: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Die bloße Installation eines Artefakts wählt es weder aus, noch aktualisiert sie den laufenden Launcher. Nach erfolgreicher Backend-Aktivierung verwendet der stabile Launcher das ausgewählte Release.

Aktivieren Sie vor der Vorbereitung eine Kompatibilitätsbrücke, die das Schema-Erweiterungsprotokoll 1 unterstützt, während die bestehende Migrations-Registry beibehalten wird. Aktualisieren Sie bei unabhängigen Diensten den Guardian auf ein Release, das Schema-Pläne versteht. Beide Schritte erhalten den Execution Owner und die Anwendungsprozesse. Ein Legacy-Backend ohne das Kompatibilitätsprotokoll wird abgelehnt.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Die Vorbereitung installiert den versiegelten Kandidaten, ohne ihn als Backend auszuwählen oder auszuführen. Ab Omnitron 0.4.13 verwendet sie dieselbe aktuelle Ownership-Prüfung wie der Backend-Handoff: Ein bekanntes, lokal geführtes Backup kann weiterlaufen, während die Datenbank inspiziert wird. Diese Prüfung bricht weder das Backup ab noch zertifiziert sie die Wiederherstellung. Das Anwenden des Schemas erfordert weiterhin ein aktuelles Idle-Recovery-Zertifikat; durch die Vorbereitung allein wird kein DDL autorisiert. Der Plan identifiziert beide vollständigen Runtime-Hashes, die Instanz, die tatsächliche PostgreSQL-Datenbank- und Schema-Identität, unveränderte Migrationsrümpfe, die geordnete Registry, exakte neue Prüfsummen, die aktuelle Historie und den beibehaltenen Owner. Er enthält kein Datenbankpasswort. Nur Migrationen, die in der geprüften Richtlinie des Kandidaten explizit als rückwärtskompatible Erweiterungen deklariert sind, qualifizieren sich. Ein neuer Dateiname allein reicht nicht aus. Die veröffentlichte 0.4.13-Richtlinie umfasst Replication-Receipt-Ergebnisse, Metrik-Historie, Cluster-Leases und nullable Pipeline-Admission-Datensätze. Jeder Kandidat deklariert seine unterstützten Erweiterungen in `schema-expansion-policy.ts`. Ein Runtime-Rollback behält additive Spalten und deren Daten bei. Es darf keine destruktive Down-Migration ausführen, um geprüfte Anfragen oder Wiederherstellungshistorien zu löschen. Qualifizieren Sie die beibehaltene Rollback-Runtime gegen das erweiterte Schema und dessen öffentliche DTO-Projektion.

Apply verifiziert die Live-Instanz und die Auswahl erneut. Es veröffentlicht den exakten Kompatibilitätsbeleg dauerhaft **vor** der Ausführung von DDL und prüft dann die Historie erneut auf der gesperrten Kysera-Verbindung. Die Anforderung von Datenbanksperren ist auf fünf Sekunden pro Sperre und einzelne Anweisungen auf sechzig Sekunden begrenzt; eine blockierte Datenbank führt zu einem Fehler, nicht zu einer unbegrenzten Schema-Wartezeit. Eine Unterbrechung des Koordinators kann einen genehmigten Plan hinterlassen: Führen Sie denselben `apply`-Befehl erneut aus. Bereits festgeschriebene Ergänzungen werden anhand ihrer aufgezeichneten Prüfsummen erkannt und nicht erneut ausgeführt. Unzusammenhängende Historienänderungen, Drift, fehlende Definitionen oder eine andere Datenbank stoppen den Vorgang.

Das Daemon-Journal speichert neue Inhaltsprüfsummen nun über die nullable Prüfsummenspalte von Kysera. Bestehende Namen, Zeitstempel und unbekannte Legacy-Prüfsummen bleiben unverändert; dies beglaubigt alte Quellen nicht rückwirkend. Eine schreibgeschützte Inspektion legt die Spalte niemals an. Während des Migrations-Setups fügt Kysera sie hinzu, während es seine bestehende Sperre hält. Das bereitgestellte Journal und die Lock-Identität bleiben erhalten.

Eine Kompatibilitäts-Runtime akzeptiert eine zukünftige Migrationshistorie nur dann, wenn ein privater Beleg mit ihrem eigenen unveränderlichen Artefakt, den ursprünglichen Migrationsrümpfen, der Datenbankidentität und jeder beobachteten zukünftigen Prüfsumme übereinstimmt. Dies unterstützt auch einen Kaltstart, nachdem eine Migration festgeschrieben wurde, der Koordinator jedoch abstürzt, bevor er den Plan als abgeschlossen markieren kann. Unbekannte oder prüfsummenlose zukünftige Zeilen werden abgelehnt. Eine Kompatibilitäts-Runtime kann keine Migrationen zurückrollen, die ihr nicht gehören.

In Builds, die `d52ccdde` enthalten, fügt die Warnung **Linux storage degraded**
auf dem Master die PostgreSQL-Migration `018_host_storage_alert` und auf
SQLite-Nodes die Migration `002_host_storage_alert` hinzu. Betreiben Sie vor der Erweiterung ein kompatibles
Backend, das lokal erzeugte Warnungen von Ereignissen unterscheiden kann, die von
einem authentifizierten Node empfangen wurden. Omnitron verifiziert den beibehaltenen Writer und den exakten
Migrationsrumpf. Ein früheres Ereignis, dessen Herkunft nicht festgestellt werden kann, bleibt in
der Historie als unverifiziert erhalten. Der Master bindet das neue Schema in seinem lokalen Beleg an beide
versiegelten Runtimes. Ein SQLite-Node wendet seine Migration beim Start an und kann
mit intakter lokaler Historie zu diesem kompatiblen Backend zurückkehren.
[Host-Speicherdiagnose](./diagnostics.md#host-storage-health)

Um zur beibehaltenen Brücke zurückzukehren, verwenden Sie `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Das Schema bleibt erweitert. Sowohl Upgrade als auch Rollback validieren den angewendeten Plan und die Datenbank erneut; `--schema-plan` ist keine allgemeine Kompatibilitäts-Außerkraftsetzung. Bewahren Sie den Plan, den Beleg, den Beleg-Index und beide versiegelten Releases so lange auf, wie ein Rollback erforderlich bleibt.

Ab Omnitron 0.4.13 kann eine gestoppte verwaltete Instanz eine installierte Runtime anhand derselben angewendeten Nachweise auswählen:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Die Datenbank wird über die private verwaltete Umgebung inspiziert. Das ursprüngliche Rollback-Binary bleibt fixiert; ein korrigierter Kandidat muss den vollständigen Master- und Node-Migrationsbaum des Ziels beibehalten. Veröffentlichte Genehmigung, Datenbankidentität, Registry-Reihenfolge, Prüfsummen und Historie werden erneut validiert. Die Inspektion nutzt schreibgeschützte PostgreSQL-Sitzungen. Es sind weder DDL noch eine neue Genehmigung impliziert. Die normale Anforderung an gestoppte Dienste und die Infrastrukturprüfung gelten weiterhin. Andere persistierte Formate, wie ein geprüftes unbekanntes Backup, können unabhängig davon ein älteres Backend verbieten, selbst wenn dessen SQL-Schema kompatibel ist.

Nach einem Rollback auf Anwendungsebene ist das additive Schema möglicherweise bereits festgeschrieben.
Bereiten Sie für einen korrigierten Kandidaten mit **identischen Migrationsdefinitionen** eine neue
Bindung aus dem beibehaltenen, angewendeten Plan vor:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Die Vorbereitung verifiziert die ursprünglichen versiegelten Runtimes, die Datenbankidentität, die
Registry-Reihenfolge, die Migrationsrümpfe, die Prüfsummen und die vollständige Ausführungshistorie. Sie behält die
ursprüngliche Baseline bei; unbekannte Legacy-Prüfsummen bleiben unbekannt. Das Anwenden der neuen
Bindung nutzt dieselbe Migrationssperre und führt kein DDL aus, wenn die geprüfte
Erweiterung bereits abgeschlossen ist. Ein unvollendeter Plan muss zuerst fortgesetzt werden; eine neue
Migration, eine geänderte Historie oder eine fremde Rollback-Runtime werden abgelehnt. Der ursprüngliche
Plan und Beleg bleiben für Audits und Rollbacks verfügbar.

Dieser Workflow deckt derzeit Master-PostgreSQL-Erweiterungen ab. Lokale Node-SQLite-Übergänge, destruktive Schemaänderungen, Reihenfolgeänderungen und Bearbeitungen an bereitgestellten Migrationsrümpfen erfordern ein separates Rollout. Kein öffentlicher Console-Endpunkt kann Schema-Pläne oder lokale Artefakte ausführen.

## Guardian aktualisieren {#updating-the-guardian}

`omnitron backend guardian` verwaltet den Guardian unabhängig von der Backend-Auswahl und dem Execution Owner. Für unterstützte Benutzerdienste und qualifizierte, unter root laufende Linux-Systemdienste speichert `omnitron backend guardian prepare` einen Plan, und `omnitron backend guardian apply` wendet diesen an oder setzt ihn fort:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Übergeben Sie an `guardian prepare` das versiegelte Runtime-Stammverzeichnis, nicht dessen Unterverzeichnis `packages/0/dist`. Dieses kompilierte Verzeichnis ist die Eingabe für `backend upgrade`; der Guardian-Installer ermittelt seine eigenen Dateien aus dem Runtime-Manifest. Ein überprüftes Rollback verwendet das für jede Rolle protokollierte Artefakt, wenn sich diese Releases unterscheiden.

Verwenden Sie eine Verwaltungs-Runtime, die `--check` bereitstellt. Sie liest den vorbereiteten Plan und überprüft erneut das ausgewählte Backend, den Owner, das Inventar, ausstehende Operationen, die native Unit sowie die Linux-Stoppgrenze, ohne den Übergang zu starten. Prüfen Sie vor der Freigabe `phase: prepared` und `checked: true`. Ein abgeschlossener Plan gibt seinen früheren Beleg mit `checked: false` zurück, was keine aktuelle Bereitschaftsprüfung darstellt. Apply führt die Prüfungen unter dem Installations-Lease erneut durch.

Nachdem Sie die aktuellen Nachweise geprüft haben, wenden Sie denselben Plan separat an.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Falls der installierte Launcher älter als diese Befehle ist, rufen Sie die `node`-Programmdatei des Kandidaten und `packages/0/dist/cli/omnitron.js` direkt auf. Die Vorbereitung verifiziert und installiert die versiegelte Verwaltungs-Runtime, zeichnet die geladene Unit-Datei sowie die aktuellen Owner- und Anwendungsidentitäten auf und speichert einen privaten Plan. Sie stoppt keine Dienste. Der Datensatz enthält die ursprüngliche Überwachungskonfiguration und Unit für die Wiederherstellung; veröffentlichen Sie dessen Inhalt nicht.

Das bedienende Backend stellt seinen öffentlichen Socket-Pfad über seinen authentifizierten privaten Steuerungsdienst bereit. Das Lesen dieser Konfiguration erfordert kein Wiederherstellungszertifikat. Mit `backupHandoffProtocol: 1` zeichnet der Plan außerdem exakt die lokal eigenen Backup-Versuche auf, die der Übergang abbrechen darf. Die Vorbereitung und `--check` inspizieren diese Operationen lediglich. Wiederherstellungen (Restores), unbekannte Ergebnisse und Operationen ohne bestätigte lokale Eigentümerschaft bleiben Blocker.

Apply übergibt die geprüften Referenzen an den regulären Backend-Handoff. Ein bereits abgeschlossener Versuch wird ohne erneute Ausführung beobachtet; ein neuer oder geänderter aktiver Versuch erfordert einen neuen Plan. Nach dem Leeren (Drain) der genehmigten Backups erhält das Backend seinen strikten Checkpoint und zeichnet eine Aktivierungsabsicht auf. Erst dann stoppt Omnitron den nativen OS-Job des Guardians, ersetzt dessen Unit und private Konfiguration und startet den neuen Guardian. Das bestehende Backend-Release wird mit einer neuen Controller-Epoche wiederhergestellt. Die Owner- und Anwendungsprozesse verbleiben in ihrem separaten Job. CLI- und Console-Anfragen pausieren, während die Backend-Steuerung wiederhergestellt wird.

Geht die Antwort der Vorbereitung verloren, verbleibt der Plan im Zustand `preparing`. Die Fortsetzung desselben Plans muss sein ursprüngliches Controller-Ticket beobachten; sie wiederholt niemals eine unbestätigte Vorbereitung und leitet aus einer fehlenden Antwort niemals einen Erfolg ab.

Ein Pool kann einen Worker recyceln, während ein Plan auf Prüfung wartet. Wenn die schreibgeschützte Prüfung ein geändertes Inventar vor der Außerbetriebnahme ablehnt, erstellen Sie einen neuen Plan und prüfen Sie dessen neue PID- und Inventarnachweise. Bewahren Sie den alten Beleg auf. Eine Änderung nach Beginn des Übergangs erfordert eine Inspektion der ursprünglichen Phase und des Checkpoints.

Der Plan ist fortsetzbar: Führen Sie nach einer Unterbrechung des Koordinators denselben `apply`-Befehl erneut aus. Er lehnt geänderte Units, einen anderen Owner, ein geändertes Anwendungsinventar oder eine konkurrierende Aktivierung ab. Ein abgeschlossener Plan gibt seinen ursprünglichen Beleg zurück, ohne einen weiteren Prozess zu starten; verwenden Sie `omnitron backend status` für den aktuellen Zustand. Um zu einem früheren Guardian zurückzukehren, bereiten Sie einen neuen Plan für dessen aufbewahrte versiegelte Runtime vor. Es wird keine Datenbankmigration durchgeführt, und die Kompatibilitätsprüfungen für Backend-Kandidaten bleiben wirksam.

Der Austausch des Guardians unterstützt Benutzer-launchd-/systemd-Dienste sowie unter root laufende Linux-Systemdienste mit einer geladenen, unabhängig stoppbaren Unit. Im System-Scope prüft die Vorbereitung die installierte Unit, ihre ausführbare Datei, die Stopp-Propagierung, Hooks und Drop-ins. Apply prüft diese Eigenschaften erneut und bewahrt Konto, Umgebung und Arbeitsverzeichnis der Unit. Bereiten und prüfen Sie einen separaten Guardian-Plan für Installationen, die vor dem abgeschotteten Fleet-Handoff entstanden sind. Das Aktualisieren der Runtime des Execution Owners erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Unter Linux darf die vollständige Guardian-cgroup ausschließlich den protokollierten Guardian und das Backend enthalten, ohne belegte untergeordnete Gruppen (Descendants). Eine Ablehnung meldet die relative Gruppe und die erwarteten/beobachteten PIDs getrennt von einem eingefrorenen oder mehrdeutigen Gruppenzustand. Eine Zustandsprüfung (Health Inspection) kann kurzzeitig einen weiteren Prozess in der Root-Gruppe starten. Während der Vorbereitung kann Omnitron zwischen vollständigen Inspektionen bis zu 1,5 Sekunden warten, wenn beide ursprünglichen Prozesse vorhanden sind. Es verifiziert dieselben Prozesslebensdauern und akzeptiert den Plan erst, nachdem der zusätzliche Prozess beendet wurde. Bleibt die Ablehnung bestehen, überprüfen Sie die gemeldeten PIDs. Ein fehlender Prozess, ein belegter Nachkomme oder ein mehrdeutiger Gruppenzustand lässt die Inspektion fehlschlagen. Prüfung und Apply kontrollieren den aktuellen Scope sofort, einschließlich der Prüfung vor dem Stoppen der Unit.

Der Kernel definiert `cgroup.procs` als ungeordnete Prozessmenge und kann eine PID während eines Lesevorgangs wiederholt ausgeben. Der Leser normalisiert die Reihenfolge sowie wiederholte Einträge, behält jedoch die strikte Ablehnung zusätzlicher oder fehlender Prozesse bei. Prozesslebensdauern, Identitäten ausführbarer Dateien und cgroup-Zugehörigkeit werden zweimal unabhängig geprüft; die Normalisierung setzt diese Prüfungen nicht außer Kraft. Siehe die [Linux-cgroup-v2-Schnittstelle](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Der Recovery-Checkpoint-Monitor wiederholt einen belegten Snapshot einmalig nach 250 ms. Dies vermeidet das wiederholte Abtasten eines kurzen Metrik-Drains in derselben Phase einer gemeinsamen Fünf-Sekunden-Periode. Ein beschäftigter Owner wird niemals zertifiziert: Controller-Generation, laufende Operationen und Eigentumsrevision müssen weiterhin übereinstimmen. Ein dauerhaft beschäftigter Zustand verbleibt auf `pending`, und das Stoppen des Monitors bricht den geplanten Wiederholungsversuch ab.

## Grenzen beim Herunterfahren des Owners {#owner-shutdown-boundaries}

Ein Owner-Update ist ein vom Backend-Handoff getrennter Wartungsvorgang. Fahren Sie Anwendungen über den privaten Steuerungsdienst des Owners kontrolliert herunter (Drain), verifizieren Sie, dass deren PIDs beendet wurden, fordern Sie das ordnungsgemäße Herunterfahren des Owners an und warten Sie auf dessen dauerhaften sauberen Beleg, bevor Sie den nativen Dienst entladen oder ersetzen. Ein Timeout gilt als fehlgeschlagener Übergang; starten Sie keinen zweiten Owner und fahren Sie nicht mit dem nächsten Host fort.

Neue systemd-Owner-Units verwenden `SendSIGKILL=no` und behalten dabei ihre cgroup sowie `Restart=no` bei. Ein Stopp-Timeout hinterlässt unaufgelöste Prozesse für eine explizite Wiederherstellung; er autorisiert keinen erzwungenen Kill. Bestehende installierte Units behalten ihre alten Einstellungen bis zu einem geprüften Unit-Update. launchd behält sein endliches OS-Timeout bei: Schließen Sie das private ordnungsgemäße Herunterfahren ab, bevor Sie den Job entladen, anstatt ein unendliches System-Shutdown-Timeout zu setzen.

Der Owner protokolliert die Shutdown-Phasen (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Fehler beim Stoppen von Anwendungen überspringen nicht den abschließenden Beendigungsversuch des Prozessmanagers. Jeder fehlgeschlagene Schritt beim Stoppen einer Anwendung, beim Manager-Drain, bei der Beendigung oder bei der Persistierung verhindert einen sauberen Beleg; wiederholte Shutdown-Aufrufe behalten dieses fehlgeschlagene Ergebnis bei. Native PID-Lebensdauern und leere Prozessgruppen müssen weiterhin unabhängig verifiziert werden. Das öffentliche Anwendungs-`stopAll` belässt den Manager in einem nutzbaren Zustand; nur der Owner/Lifecycle führt sein terminales Herunterfahren aus. Bewahren Sie einen unsauberen Beleg und das native Journal auf. Die Wiederherstellung erfordert Nachweise über die protokollierte Lebensdauer des Owners, das gestoppte Anwendungsinventar und leere OS-Prozessgruppen; das alleinige Ändern eines Belegs ist niemals ein Nachweis. Bewahren Sie diese Nachweise und den ursprünglichen Beleg auf, wenn Sie eine explizite Bereinigung (Reconciliation) protokollieren.

Die explizite Absturzbereinigung unterstützt launchd unter macOS und systemd-Systemdienste unter Linux. Die CLI versiegelt die native Beobachtung vor einem separat genehmigten Drain und verifiziert sie vor der Ausstellung einer einmalig verwendbaren Bestätigung erneut. Die Vorbereitung erfordert den Nachweis, dass alle protokollierten früheren Owner-Identitäten beendet sind und kein aktiver Owner-Socket existiert. Ein noch laufendes Backend bzw. ein noch laufender Guardian und dessen Socket verbleiben im versiegelten Inventar; sie verhindern nicht die Vorbereitung eines prüfbaren Plans. Sie müssen vor der Bestätigung zusammen mit allen protokollierten Anwendungsprozessen und Sockets gestoppt werden. Die Vorbereitung autorisiert niemals einen Drain und startet keinen neuen Owner. Der Ersatz-Owner prüft dieselben Nachweise unter einer Kernel-Sperre über geerbte Deskriptoren (`lockf` unter macOS, `flock` unter Linux). Beim Beenden des Hilfsprogramms bleibt die Sperre durch Node gehalten; beim Tod des Prozesses wird sie ohne Löschen verwaister Lock-Dateien freigegeben. Der ursprüngliche unsaubere Beleg bleibt erhalten, und ein dauerhafter Verbrauchsdatensatz verhindert ein Replay über eine unterbrochene Veröffentlichung der Bestätigung hinweg.

macOS-Nachweise binden die launchd-Domäne und die Boot-Session-UUID, PID-Startidentitäten (Birth Identities), beobachtete Nachkommen, beibehaltene Prozessgruppen und Unix-Sockets im Ausführungsverzeichnis. Dies schließt Nicht-Node-Worker ein. Die Host- und Prozesslebensdauer-Fences teilen sich die stabile `kern.bootsessionuuid`; eine Änderung des älteren `kern.boottime`-Texts ist niemals ein Beweis für einen Neustart. Ein unsauberer Legacy-Beleg bleibt erhalten und kann nur durch eine explizite versiegelte Bereinigung an die aktuelle UUID gebunden werden. Saubere Legacy-Shutdown-Belege bleiben für den normalen Start gültig; die Log-Zusammenführung behält unvergleichbare aktive Legacy-Writer bei. Prozessstarts werden in UTC über einen einheitlichen gemeinsamen Identitätsvertrag für Log-Wiederherstellung, native Owner-Nachweise und Rollout-Koordination erfasst. Eine Legacy-Identität in Ortszeit bleibt mehrdeutig, solange ihre PID lebt; eine Änderung der Zeitzone des Beobachters kann weder den Prozesstod beweisen noch ein Update-Fence freigeben. Neue macOS-Wiederherstellungspläne verwenden Protokoll 2, sodass ältere Wiederherstellungswerkzeuge sie ablehnen, anstatt die UTC-Identität fehlzuinterpretieren. Verwenden Sie für einen solchen Plan das aktuelle Wiederherstellungswerkzeug und den aktuellen Owner; ein Legacy-Owner erfordert ein separat geprüftes kompatibles Wiederherstellungsverfahren. Rollout-Journale behalten neben der kanonischen Lebensdauer ein leeres (null) Legacy-Startfeld bei, sodass ältere Backends während eines Rollbacks konservativ einen aktiven Writer beibehalten. Anders als Linux-cgroups können Prozessgruppen keinen unprotokollierten Prozess aufdecken, der sich vor der Beobachtung abgekoppelt und einem neuen Elternprozess zugeordnet (reparented) hat. Stellen Sie die vollständige protokollierte Kohorte bereit und prüfen Sie den Drain unabhängig; unvollständige native Beobachtungen lehnen eine Wiederherstellung ab. Die Wiederherstellung sendet niemals Signale an Prozesse und übernimmt deren Handles nicht. Siehe das [CLI-Wiederherstellungsverfahren](./cli.md#recover-after-an-execution-owner-crash).

## Log-Routing des Owners ändern {#changing-owner-log-routing}

Eine vom aktuellen Omnitron generierte launchd-Unit bewahrt strukturiertes stdout zusammen mit stderr auf; systemd verwendet das native Journal. Pfade und Aufbewahrungsgrenzen finden Sie unter [Owner- und Supervisor-Journale](./observability.md#owner-and-supervisor-journals). Zuvor generierte launchd-Units können noch `StandardOutPath=/dev/null` enthalten.

Behalten Sie für eine reine Protokollierungskorrektur exakt dieselbe Owner-Runtime, Node-Programmdatei, Argumente, Umgebung und Neustart-Richtlinie bei. Sichern Sie die installierte Unit und ändern Sie ausschließlich deren stdout-Ziel. Bereiten Sie das Rollback vor, bevor Sie den Job entladen: Das bloße Ändern einer plist-Datei auf dem Datenträger repariert nicht das stdout des laufenden Owners. Stoppen Sie Backend und Owner ordnungsgemäß, verifizieren Sie den sauberen Owner-Shutdown-Beleg, laden Sie den korrigierten Job neu und stellen Sie anschließend das Backend und das exakte Anwendungsinventar wieder her. Bestätigen Sie, dass neue JSON-Datensätze und stderr das Ziel erreichen. Schlägt der Start oder der Anwendungszustand fehl, stoppen Sie die Kandidaten-Jobs ordnungsgemäß und laden Sie die gespeicherte Unit mit derselben fixierten Runtime neu. Bewahren Sie Datenbanken und Experimentdaten auf; stellen Sie keinen veralteten Datenbank-Snapshot über neue Schreibvorgänge hinweg wieder her. Ein unsicheres Herunterfahren des Owners erfordert eine Bereinigung (Reconciliation), keinen automatischen zweiten Owner.

## Langlebige RPC-Clients {#long-lived-rpc-clients}

Das Backend verbindet sich auch nach einem unterbrochenen privaten Socket erneut mit dem residenten Execution Owner. Jede Verbindung prüft erneut die Eigentümerschaft und die Berechtigungen des Sockets und verifiziert anschließend die Identität des Owners, bevor zurückgehaltene Event-Cursor, Bestätigungen oder Mutationen gesendet werden. Ein anderer Owner wird niemals automatisch übernommen. Das Observation-Polling verwendet einen eigenen Transport mit einer Request-Deadline von vier Sekunden; eine langsame Monitoring-Anfrage kann keine verwaisten Polls ansammeln oder eine langlaufende Anwendungsoperation unterbrechen. Ein Fehler bei der Bestätigung löst eine andere Diagnosemeldung aus als ein Fehler bei der Observation. Beide werden aufgelöst, sobald die jeweilige Operation erfolgreich ist.

Gleichzeitige Observation-Anfragen teilen sich dieselbe ausstehende Operation. Die Aktivierung des Replays wartet auf diese Operation, einschließlich Persistierung und Bestätigung, anstatt vorzeitig zurückzukehren, weil bereits ein periodischer Poll läuft. Ein fehlgeschlagener Schreibvorgang oder eine fehlgeschlagene Bestätigung hinterlässt weiterhin Einträge im Journal des Owners und löst die Zustellungsdiagnose aus; der Abschluss einer Observation allein ist kein Beweis für eine dauerhafte Zustellung.

Die von `createDaemonClient()` zurückgegebenen Clients und der Fleet-TCP-Client stellen nach einem Verbindungsabbruch des Backends beim nächsten Aufruf wieder eine Verbindung her. Mit `client.service(name)` bezogene Service-Handles bleiben nutzbar: Jeder Aufruf löst den Service über die aktuelle Verbindung auf. Netron ist weiterhin für Discovery, Serialisierung, Remote-Properties und den Stream-Transport zuständig.

Wiederholte oder gleichzeitige `Netron.connect(address)`-Aufrufe teilen sich einen persistenten Peer auf dieser Instanz. Eine explizite Ersetzung bricht eine veraltete geplante Wiederverbindung ab. Getrennte Principals oder unabhängig gehaltene Verbindungen erfordern separate Netron-Instanzen mit eindeutigen IDs.

Binäre Transport-Handshakes haben eine begrenzte Lebensdauer. Ein Disconnect weist eine unvollständige Verbindung sofort ab; das Stoppen von Netron bricht ausstehende Handshakes und Reconnect-Timer ab. Ein verspätetes Disconnect einer vorherigen Verbindung kann keinen Ersatz-Peer mit derselben Identität entfernen.

Ein Aufruf, der bereits gesendet wurde, als die Verbindung abbricht, wird sofort mit `TransportLostError` einschließlich seiner `pendingPacketId` abgewiesen. Dies ist ein unbekanntes Ergebnis, kein Request-Timeout. **Er wird niemals automatisch wiederholt:** Eine fehlende Antwort beweist nicht, dass eine Mutation nicht festgeschrieben wurde. Prüfen Sie die Operations-ID oder den aktuellen Zustand, bevor Sie entscheiden, ob Sie den Aufruf erneut absetzen. Live-Streams und Referenzen, die zur alten Verbindung gehörten, müssen von ihrem Consumer neu geöffnet werden.

Während einer geordneten Übergabe erhalten neue Anfragen und Tasks eine explizite `SHUTTING_DOWN`-Abweisung, während zugelassene Arbeit ausläuft. Eine erzwungene Trennung kann dennoch dazu führen, dass eine Antwort nicht mehr verfügbar ist. Die persistierte Zustellung von Logs und Metriken folgt einem eigenen Protokoll: Journale/Outboxes behalten die ursprünglichen IDs, bis ein Datenbank-Commit bestätigt ist, sodass verlorene Bestätigungen sicher erneut abgespielt werden können. Siehe [Erfassung, Persistenz und Replay](./observability.md#capture-persistence-and-replay). Allgemeine RPC-Aufrufe, Live-Streams und beliebige Event-Handler erhalten durch ein Transport-Reconnect keine dauerhafte Zustellung.

Aktualisieren Sie langlebige Consumer auf diesen Client, bevor Sie sich auf den Backend-Austausch verlassen. Ein Update des Backends kann keinen Client-Code ersetzen, der bereits in einem anderen Prozess geladen ist; ältere Consumer, die einen rohen Service-Proxy behalten, benötigen einen separaten kontrollierten Neustart mit der aktualisierten Abhängigkeit. Pinnen Sie diese Abhängigkeit unabhängig vom Backend, insbesondere bei Anwendungen mit registrierten Runtime-Integritätsprüfungen.

## Kurzlebige Socket-Probes {#short-lived-socket-probes}

Titan PM prüft alte Unix-Socket-Dateien, bevor eine Entfernung in Betracht gezogen wird. Eine aktive Verbindung bleibt bis zum ersten Server-Greeting, einem EOF oder einem begrenzten 250-ms-Zeitlimit geöffnet; nur ein explizites `ECONNREFUSED` auf einem alten, keinem Prozess gehörenden Pfad erlaubt das Entfernen. Dadurch wird vermieden, dass die Verbindung sofort geschlossen wird, bevor eine beibehaltene Anwendung während des Backend-Starts ihr Greeting sendet.

Netron bricht ein noch nicht gesendetes Greeting ebenfalls ab, wenn die Verbindung geschlossen wird, und beobachtet das Ergebnis des Schreibvorgangs. Ein erwartetes Schließen vor dem Handshake ist ein Debug-Ereignis; ein Schreibfehler auf einer offenen Verbindung ist ein Fehler mit `connectionId`, Transport und `phase: handshake`. Unterdrücken Sie nicht alle Transport-Schreibfehler: Ein fehlgeschlagener Anwendungs-RPC erfordert eine eigene Zustellungsbewertung.

## Unterbrochene Operation {#interrupted-operation}

Prüfen Sie den Fehler des ursprünglichen Befehls und das private Ausführungs-Verzeichnis, bevor Sie Maßnahmen ergreifen. Geben Sie Checkpoint-Inhalte niemals aus und veröffentlichen Sie sie nicht: Sie enthalten aufgelöste Konfigurationen und Umgebungsvariablen.

| Zustand | Aktion |
| --- | --- |
| Schreibgeschützter Status benötigt, während öffentlicher RPC nicht erreichbar ist | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` meldet Phase, `previousAdoptionChecked` und `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` oder `unconfirmed`), ohne den Zustand zu verändern |
| Vorbereitet, ursprüngliches Backend ist noch nicht abgetreten | `omnitron backend abort /absolute/private/handoff-ID.json` nimmt es wieder auf |
| Backend abgetreten oder Kandidat fehlgeschlagen; kein Backend aktiv | `omnitron backend recover /absolute/private/handoff-ID.json` stellt das vorherige Artefakt mit einer neuen Epoche wieder her |
| Nachfolger ist bereit, aber die Veröffentlichung der Auswahl wurde unterbrochen | `backend recover` validiert sein Artefakt, den Owner, die Epoche und das Inventar und bestätigt anschließend diesen bestehenden Prozess |
| Verwalteter macOS-Benutzer im Zustand `prepared`-Hold, nachdem die wiederhergestellte Quelle `ready` veröffentlicht hat und beendet wurde | `omnitron --json backend recover --certified-source --check`, dann `--review <sha256>`, um den unbestätigten Hold zu archivieren und die Fortsetzung desselben Releases zu autorisieren |
| Backend-Marker gehört zu einem nicht zugehörigen aktiven Prozess oder dem ursprünglichen aktiven Backend | Die Wiederherstellung verweigert die Übernahme; prüfen Sie den Prozess oder brechen Sie eine noch nicht abgetretene Vorbereitung ab |
| Owner abgestürzt, Inventar geändert oder Checkpoint veraltet | Automatische Wiederherstellung wird verweigert; gleichen Sie den tatsächlichen Anwendungszustand ab, bevor Sie Wartungsarbeiten planen |
| Journal-Commit ist unsicher | Die Wiederherstellung liest den dauerhaften Grant, bevor eine weitere Epoche vorbereitet wird |

Wiederherstellungs-Checkpoints beschreiben einen konkreten Austausch und kein fortlaufend aktualisiertes Backup des Projektzustands. Sie dürfen nach nicht zugehörigen Konfigurations- oder Anwendungsänderungen nicht erneut abgespielt werden.

Bei verwalteten macOS-Benutzerinstallationen, bei denen das vorherige Backend beendet wurde, während der Owner in `prepared` verblieb, erfordert die Wiederherstellung aus der vorbereiteten Quelle einen Ersatz-Guardian, der `preparedSourceRecoveryProtocol: 1` ankündigt. Die Guardian-Ersetzung überprüft zwischen `bootout` und `bootstrap` sowohl die beendete PID als auch die entladene launchd-Supervision und protokolliert `started` vor `bootstrap`, sodass das Fortsetzen eines unterbrochenen Schritts niemals doppelte `bootout`- oder `bootstrap`-Aufrufe ausführt. Bei einem dauerhaften Hold storniert der Guardian ausschließlich das exakte ursprüngliche, noch nicht festgeschriebene Ticket und fordert mit seiner persistierten `controllerId` ein Ersatz-Ticket an, anstatt eine verlorene Bestätigung erneut zu versuchen.

Bei der Überprüfung wiederhergestellter Infrastruktur im Rahmen einer `preparedSource`-Übergabe darf eine eingefrorene, abgelaufene Docker-Health-Probe (`exitCode: -1`) nur dann durch eine spätere erfolgreiche Probe (`exitCode: 0`) abgelöst werden, wenn Container-ID, `startedAt`, Running-/Healthy-Zustand identisch sind und die Zeitstempel strikt voranschreiten. `omnitron backend installation --recovery` trennt Umgebungsprüfungen von Writer-Prüfungen und meldet exakte `stateMismatch`-Kategorien (`readiness`, `probe-identity`, `probe-time`, `state` oder `missing`). Während der `--certified-source`-Fortsetzung ist eine Rotation des Worker-Pools nur zulässig, wenn Anwendungszugehörigkeit, Generationen, Watches und Worker-Anzahlen übereinstimmen und die Übernahme nativer Infrastruktur erneut verifiziert wird.

## Diagnose und Zugriff {#diagnostics-and-access}

`omnitron status --json` enthält `execution`; `omnitron backend status --json` meldet die Owner-PID/Identität, Controller-Epoche, Phase, das Alter der Observation sowie Blocker. Eine fehlende Verbindung zum Owner macht den Anwendungszustand unbekannt. Das Backend schließt aus einem Fehler des Steuerkanals nicht darauf, dass Anwendungen gestoppt wurden. `execution.connection` meldet `connected`, `unavailable` oder `owner-changed`, den Zeitstempel der letzten erfolgreichen Observation sowie einen konkreten Fehler. Eine Observation, die älter als fünf Sekunden ist, gilt bereits als nicht verfügbar, noch bevor eine fehlgeschlagene Anfrage zurückkehrt. `omnitron backend status` verwendet den unabhängigen Control-Status-Endpunkt, falls das Anwendungsinventar nicht gelesen werden kann. Console Settings → General zeigt dieselben Verbindungsinformationen sowie die Guardian-PID der unabhängigen Supervision an; die Statusleiste kennzeichnet beibehaltene Anwendungsanzahlen als veraltet und prüft die Erreichbarkeit des Backends unabhängig.

Wenn sowohl der Owner als auch das Backend `df0cf685` enthalten, tauschen reguläre Status-Polls und Übergabeprüfungen Prozessidentitäten, Health-Status und Event-Cursor aus. Eine Anfrage nach der jüngsten Ausgabe einer Anwendung liest deren Tail bei Bedarf. Während eines Rolling Upgrades verwendet ein älterer Peer weiterhin das vollständige Inventar. Der reguläre Befehl `omnitron logs` liest weiterhin erfasste Einträge einschließlich der beibehaltenen Historie.

Der begrenzte Live-Observation-Puffer des Owners behält 10.000 Events. Er ist kein dauerhaftes Log-Archiv. Aktualisierte Owner-/Backend-Paare erfassen vollständige Anwendungsdatensätze in einem privaten SQLite-Journal und bestätigen exakte IDs und Inhalte erst nach dem Datenbank-Commit und der Dateiprojektion. `capture: legacy-owner` kennzeichnet den älteren flüchtigen Pfad, dessen Live-Log-Nachrichten auf 4.096 Zeichen gekürzt werden können; ein reines Backend-Update kann dies nicht beheben. Unbestätigte Live-Observations können nach einem Austausch erneut abgespielt werden, und ein Pufferüberlauf bleibt eine sichtbare Diagnosemeldung. Verwenden Sie den [Ingestion-Status](./observability.md#interpreting-diagnostics) und Replikationsbelege, um die dauerhafte Zustellung unabhängig vom Live-Puffer zu bewerten.

Menschliche Viewer-, Operator- und Administrator-Rollen sowie die explizite Mesh-Observer-Identität können den Backend-Status lesen. Die Artefakt-Aktivierung erfordert den lokalen Administrator-Unix-Socket. HTTP-Administratoren können diese private Steueradresse nicht abrufen. Netron setzt die Methodenrichtlinie für die Identität des Aufrufers durch. Die lokale CLI verwendet die vom Betriebssystem autorisierte Administrator-Identität auf dem Unix-Socket. Die Console nutzt das angemeldete Konto über HTTP und WebSocket. Ausführbare Artefaktpfade werden ausschließlich über die lokale administrative Schnittstelle akzeptiert.

Die lokale Anwendungstopologie verbleibt im Owner. Öffentliche Backend-Transporte verbinden sich über ein Update hinweg neu. Direkte externe Consumer von Anwendungsdiensten, die auf dem früheren Netron-Transport des Daemons bereitgestellt wurden, werden nicht automatisch an den Owner weitergeleitet; validieren Sie diese Integrationen, bevor Sie die residente Ausführung aktivieren.

`OMNITRON_HOME=/absolute/instance` wählt ein isoliertes Daemon-Zustandsverzeichnis für Tests oder eine separat konfigurierte Instanz aus. Console-Container haben einen instanzspezifischen Namen und ein Ownership-Label; die Standardinstanz behält `omnitron-nginx`. Ein Legacy-Container muss seine Eigentümerschaft über seinen Konfigurations-Mount nachweisen, bevor er ersetzt oder gestoppt werden kann. Das Herunterfahren einer Instanz ohne aktivierte Console entfernt niemals einen Console-Container. Anwendungspfade und Stack-Infrastruktur werden nicht neu zugeordnet; separate Listener und eine eigene Infrastrukturkonfiguration bleiben weiterhin erforderlich. Ändern Sie nicht die `HOME`-Variable der Shell, um einen Daemon zu isolieren.

## Eine Flotte verwalteter Backends aktualisieren {#upgrade-a-fleet-of-managed-backends}

Ein eigenständiger Controller kann ein Omnitron-Backend auf bis zu 128 registrierten Remote-Linux-Servern mit unabhängiger systemd-Überwachung verteilen und aktivieren. Alle Zielsysteme müssen über einen gepinnten SSH-Host-Schlüssel, einen fehlerfreien Execution Owner und einen Guardian verfügen, der `kernelHandoff@1` ankündigt. Der Controller aktualisiert die Server in der angeforderten Reihenfolge und verifiziert jede Übergabe, bevor er den nächsten Server zur Aktivierung kontaktiert. Anwendungsprozesse verbleiben bei ihrem bestehenden Owner.

Bei der Flottenplanung wird das reguläre `backend upgrade --check` des Kandidaten auf jedem Node ausgeführt. CLI, Console und ein lokales Upgrade verwenden daher dieselben Owner-Verträge, denselben attestierten Datenbankbereich und dieselben Regeln zur Migrationskompatibilität. Ein eigenständiger Worker prüft seine SQLite-Registry; ein Controller oder ein eingebundener Worker prüft zusätzlich die PostgreSQL-Registry. Kompatible Prüfsummen-Metadaten setzen einen Guardian voraus, der diese verifizieren kann. Tatsächliche Schemaänderungen erfordern weiterhin die separate Datenbankumstellung; die Flotte wendet keine Migrationen an und umgeht keine Ablehnung durch den Guardian. Der Supervisor validiert beim Anwenden des geprüften Plans sowohl die Kandidaten- als auch die Live-Identitäten erneut.

Für einen älteren Guardian sollten Sie dessen Übergang vor dem Wartungsfenster auf nativem Linux qualifizieren. Führen Sie die Repository-Fixture auf einem isolierten nativen Host aus oder nutzen Sie den Workflow **Qualify a managed backend handoff** mit den vollständigen Serving- und Kandidaten-Commits sowie der exakten Ziel-Node-Version. Eine Veröffentlichung auf GitHub oder npm ist für die Qualifizierung aus verifizierten lokalen Quellen nicht erforderlich. Das Ergebnis muss die exakt getesteten Artefakte und Runtime-Rollen identifizieren; ein reiner Container-Test qualifiziert keine native Service-Überwachung. Der Test startet eine Anwendung, ersetzt den Guardian, verifiziert die Owner-Identität und durchläuft ein Backend-Update samt Rollback, während Anwendungsanfragen und Logs überprüft werden.
Das vollständige native Szenario aktualisiert zuerst den Guardian und verifiziert anschließend unter diesem Guardian den Backend-Austausch und das Rollback, die Absturzwiederherstellung sowie das Guardian-Rollback bei unterbrochenem Koordinator. Das separate Szenario `--backend-only` behält den ursprünglichen Guardian bewusst bei und qualifiziert nur diesen enger gefassten Vorgang.

Dieselbe native Fixture qualifiziert mit `--owner-roundtrip` auch den Austausch eines Execution Owners. Sie verifiziert, dass der geprüfte Footprint exakt ihre private Zähleranwendung und keine eigenen Container enthält, und nutzt dann den regulären Digest-gebundenen Stack-Stopp. Derselbe Vorgang funktioniert mit dem beibehaltenen alten Backend und dem Kandidaten; diese Fixture qualifiziert nicht die separate Erweiterung zur Infrastruktur-Beibehaltung. Sie bestätigt das saubere Herunterfahren des alten Owners, wählt den Kandidaten über die öffentliche CLI aus und startet eindeutige Test-OS-Services neu. Der Stack muss bis zu einem expliziten Start gestoppt bleiben. Die Fixture wiederholt diese Sequenz für das Rollback, vergleicht das bestehende Migrationsjournal exakt und prüft, ob jeder protokollierte Testprozess beendet wurde. Das Producer-Journal wird über beide Owner-Wechsel hinweg mit den dauerhaften SQLite-Log-Zeilen abgeglichen: Zeitstempel und mehrzeiliger Text müssen ohne Verluste oder Duplikate übereinstimmen. Jeder private Linux-Owner-/Guardian-Service ist einschließlich seiner Kindprozesse auf 2 GiB Arbeitsspeicher, eine CPU und 128 Tasks begrenzt.
Dieses Szenario erfordert in einer realen Installation eine Anwendungspause; eine erfolgreiche Backend-Übergabe qualifiziert keinen Owner-Austausch.

Execution Owner, Guardian und Serving-Backend können drei unterschiedliche Runtimes verwenden. Betrachten Sie jede Rolle unabhängig und qualifizieren Sie die exakte Kombination mit `--initial-guardian` und `--initial-backend`; ohne Angabe verwenden beide standardmäßig das Owner-Artefakt. Das Rollback stellt jede ursprüngliche Rolle wieder her. Zum Beispiel vom Repository-Stammverzeichnis aus:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Um einen Entwicklungs-Stack und ein gepinntes Anwendungs-Release durch denselben Owner-Austausch zu testen, fügen Sie dem Befehl `--application-sdk <installed-package>` und `--application-sdk-commit <full-sha>` hinzu. Übernehmen Sie den SHA aus dem geprüften Anwendungs-Release. Vor dem Erstellen der Services verifiziert die Fixture den installierten Paketnamen, den sauberen Build-Stempel und den Commit. Das Ergebnis protokolliert den Commit des Anwendungs-Frameworks zusammen mit dem Commit und dem Artefakt-Hash des Execution Owners. Dies unterstützt ein Anwendungs-SDK, das unabhängig vom Controller veröffentlicht wird.

Verwenden Sie versiegelte Wegwerf-Artefakte, die für den Host und dessen exakte Node-Version erstellt wurden. Die Fixture nutzt private Anwendungsdaten und eindeutige launchd-/systemd-Jobs. Linux erfordert Berechtigungen zum Erstellen der isolierten System-Services. Die native GitHub-Qualifizierung umfasst den Owner-Austausch und das Rollback mit der gewählten Vorgänger- und Kandidatenversion; bei einem separat versionierten Serving-Owner muss vor der Aktivierung dennoch die exakte Rollenkombination geprüft werden.

Für ein Projekt, das einen MASTER-Controller benötigt, verwenden Sie dieselbe Fixture mit `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Dies ist ein separater Modus gegenüber `--owner-roundtrip` und `--backend-only`. Die JSON-Datei muss dem ausführenden Benutzer gehören, eine reguläre Datei mit den Zugriffsrechten 0600 sein und explizite Werte für `port` und `httpPort` enthalten. Bereiten Sie eine separate Loopback-PostgreSQL-Datenbank vor und übergeben Sie deren URL als `OMNITRON_DATABASE_URL`. Das Szenario exportiert `managedMasterScenario(context)`, nutzt `context.createClient()` für öffentliche Services, registriert seine Kind-PIDs mit `context.track(...)` und gibt `{ success: true }` erst zurück, nachdem seine Zusicherungen bestanden sind. Die gemeinsame Fixture verwaltet den nativen Owner-/Guardian-Lebenszyklus sowie die Bereinigung; das Szenario darf keinen weiteren anonymen Daemon starten und keine Migrationen duplizieren. Externe Datenbank-/Store-Fixtures bleiben in der Verantwortung des Aufrufers. Ein expliziter Unix-`DOCKER_HOST` wird an die native Runtime weitergeleitet, wobei konkurrierende Docker-Context-/TLS-Selektoren bereinigt werden.

Fixture-OS-Unit-Dateien werden exklusiv erstellt und anhand von Identität, Inhalt und Berechtigungen nachverfolgt. Ein geprüfter Guardian-Plan autorisiert ausschließlich seinen exakten Ersatz; die Bereinigung lehnt eine ausgetauschte Datei ab. Dies schützt unbeteiligte Services selbst dann, wenn die Einrichtung oder der Übergang unterbrochen wird. Hierbei handelt es sich um isolierte Qualifizierungswerkzeuge, nicht um einen alternativen Produktions-Aktivierungspfad.

Eine fehlgeschlagene Verfügbarkeitsprüfung zeichnet ihre Übergangsphase, getrennte HTTP- und Owner-RPC-Ergebnisse sowie deren Laufzeiten, zurückgegebene Prozessidentitäten und die Event-Loop-Verzögerung des Beobachters auf. Prüfen Sie `availability-probe-failed` in der Ausführungsausgabe sowie `probe-failures.jsonl` im beibehaltenen Fixture-Verzeichnis. Die Anwendung meldet außerdem langsame Schreibvorgänge der von der Fixture erwarteten Log-Nachweise. `availability-final` und die beibehaltene Datei `availability-summary.json` bewahren die Prüfungszählungen selbst dann auf, wenn eine spätere Phase fehlschlägt. Der unterbrochene Koordinator speichert seine stdout-, stderr- und Terminal-Fehlerausgaben in `coordinator-result.json`; sein 180-Sekunden-Checkpoint-Budget schließt die vollständige Artefaktverifizierung ein. Ein Fehler eines Kindprozesses wird sofort gemeldet, statt erneut als Bereitschaftsprüfung versucht zu werden. Die Fristen für HTTP- und RPC-Prüfungen bleiben unverändert. Ein Verfügbarkeitsfehler lehnt die Qualifizierung auch dann ab, wenn die Lebenszyklus-Übergänge erfolgreich sind; die vollständige Log-Aufbewahrung ist eine separate Prüfung.
Verwenden Sie das [Verfahren zum Guardian-Übergang](#updating-the-guardian) für die einmalige Installation. Die Flottenübergabe beginnt erst, nachdem der Guardian das Protokoll unterstützt. Die erste Management-Runtime muss über einen separat qualifizierten nativen Pfad installiert werden, anstatt einen älteren Guardian zu einer nicht unterstützten Flottenübergabe aufzufordern.

### Den Batch beim Controller veröffentlichen {#publish-the-batch-to-the-controller}

Erstellen und qualifizieren Sie denselben sauberen Git-Commit für jede unterschiedliche Linux-Architektur und exakte Node-Version in der Flotte. Importieren Sie die versiegelten Verzeichnisse unter dem Daemon-Konto des Controllers. Eine Release-Pipeline kann diesen Schritt einmal pro Variante ausführen. Mehrere Server können denselben Build wiederverwenden.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Der private Katalog protokolliert den Quell-Commit, die Zielplattform und Node-Version, den SHA-256-Hash der Runtime, den SHA-256-Hash des komprimierten Archivs sowie die Byte-Anzahl. Ein wiederholter Import desselben Builds ist unbedenklich. Eine abweichende Runtime für denselben Commit und dasselbe Ziel erfordert die Klärung der Build-Abweichung. Der Publisher kann fremde Architekturen aufnehmen, ohne das enthaltene Node-Binary auszuführen. Nur der lokale Publisher kann Dateisystempfade übergeben.

Der empfangende Node validiert die Archiveinträge vor dem Entpacken und stellt die Berechtigungen jeder validierten regulären Datei wieder her, bevor er den versiegelten Runtime-Hash verifiziert. Ausführungsbits bleiben selbst dann identisch, wenn der Service `umask 077` verwendet; der Empfänger ändert die prozessweite Maske nicht. Spezielle Modusbits, für Gruppen oder andere beschreibbare Einträge, Links außerhalb der validierten Archivstruktur sowie Eigentümeränderungen werden abgelehnt. Die Verteilung ändert weder die ausgewählte Runtime noch startet sie ein Backend.

### Verteilen, prüfen und aktivieren {#distribute-review-and-activate}

Ersetzen Sie für einen Canary-Lauf mit anschließender Produktionsbereitstellung den tatsächlichen 40-stelligen Commit und die registrierten Node-Namen. Ohne Node-Argumente wählt der Controller alle registrierten Remote-Nodes in alphabetischer Namensreihenfolge aus. Der lokale Controller verfügt über sein eigenes Übergabeverfahren.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Für einen qualifizierten Batch innerhalb eines geplanten Wartungsfensters lassen sich Verteilung, Qualifizierung und Aktivierung über einen einzigen Befehl anfordern.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Mit `--stage` ordnet der Controller jede aktive Serving-Runtime einer exakten Katalogvariante zu, überträgt sie über die eingebundene SSH-Verbindung und weist die empfangende Installation an, sie zu verifizieren und zu speichern. Das Staging behält die aktive Auswahl bei. Lassen Sie `--stage` weg, um Builds zu prüfen, die bereits über `omnitron backend install <runtime>` installiert wurden. Ein einziges blockiertes Zielsystem verhindert die Aktivierung des gesamten Plans. Ein erfolgreicher Plan protokolliert exakt das Rollback-Artefakt, den Kandidaten, die aktuelle Auswahlrevision, die Backend-PID, den Owner und das Anwendungsinventar. Außerdem bindet er den effektiven Konfigurations-Digest sowie die exakten Backup-Vorgangs-IDs und -Revisionen. CLI und Console zeigen diese Abbruchberechtigungen vor dem Anwenden an; abgeschlossene Backup-Archive bleiben erhalten.

Öffnen Sie in der Console **Nodes → Managed backend updates → Plan update**. Wählen Sie einen Katalog-Commit und selektieren Sie die Server in Canary-Reihenfolge oder wählen Sie explizit **All registered remote nodes**. Eine leere Auswahl autorisiert nicht die gesamte Flotte. Aktivieren Sie **Stage from controller catalog**, falls eine Verteilung erforderlich ist. Prüfen Sie die Ergebnisse pro Server und wählen Sie **Apply reviewed plan**. Das `?rollout=<plan-id>` in der Nodes-URL und `fleet rollout status <plan-id>` verweisen auf denselben persistierten Vorgang. CLI und Console zeigen den Gesamtstatus des Batches sowie das Ergebnis jedes Zielsystems an. Wenn die Vorbereitung blockiert ist, prüfen Sie das betroffene Zielsystem in der Console oder dessen `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Der Grund beschreibt die fehlgeschlagene Prüfung. Meldet der Guardian beispielsweise einen laufenden Vorgang, prüfen Sie diesen Vorgang, bevor Sie einen neuen Plan vorbereiten. Der ursprüngliche Beleg bleibt unter seiner ID verfügbar.

Das erweiterte Source-Bundle-Panel des Workspace meldet einen separaten Legacy-Vorgang.
Nach jeder erfolgreichen Übergabe prüft der Controller die Anwendungsbereitschaft sowie die Owner-Identität und fährt mit dem nächsten Server fort. Wenn Ihr Abnahmeverfahren zusätzlich erfordert, dass ein Replikations-Watermark voranschreitet, eine öffentliche Transaktion erfolgreich abgeschlossen wird oder ein Operator das Ergebnis prüft, verwenden Sie einen eigenen Plan für den Canary-Lauf. Schließen Sie diese Prüfung ab, bevor Sie einen zweiten Plan für die verbleibenden Server einreichen. Administrative Sitzungen können ein Rollout vorbereiten, starten und abgleichen. Lesezugriff ermöglicht es Operatoren und Betrachtern, den Fortschritt zu verfolgen. Jeder Servervorgang prüft die Berechtigung des initiierenden Administrators erneut.

Eine reguläre Pool-Rotation kann nach der Qualifizierung eine PID oder einen Inventar-Digest verändern. Wenn die Auslieferung noch nicht begonnen hat, erstellen Sie einen neuen Plan und prüfen Sie dessen aktuelle Identitäten. Bewahren Sie den ursprünglichen Beleg für Audit-Zwecke auf. Eine Ablehnung wegen veralteter Daten ist kein Beleg dafür, dass eine Aktivierung stattgefunden hat oder ein Rollback gelaufen ist. Prüfen Sie nach Beginn der Auslieferung die ursprüngliche ID. Verfolgen Sie einen noch laufenden Vorgang weiter und klären Sie ein unbestimmtes Ergebnis ab, bevor Sie einen weiteren Plan erstellen.

Die automatische Wiederherstellung folgt der nachgewiesenen Controller-Freigabe des Nachfolgers und behält die geprüfte Konfiguration bei. Ihre Abbruchliste ist leer: Ein Rollback kann keine Backups abbrechen, die nach der ursprünglichen Prüfung gestartet wurden. Ein neuer aktiver Versuch muss abgeschlossen sein, bevor das Rollback entleeren kann. Historische Pläne ohne geprüfte Backup-Zulassung bleiben lesbar, können aber nicht aktiviert werden; bereiten Sie für das aktuelle Protokoll einen neuen Plan vor.

### Einen akzeptierten Knoten zurücksetzen {#reverse-an-accepted-node}

Setzen Sie ein erfolgreich akzeptiertes, intaktes Ziel mit einer neuen Plan-ID zurück. Geben Sie genau einen Knoten an und verwenden Sie dessen vorherigen vollständigen Quell-Commit. Die beibehaltene Runtime ist bereits installiert, lassen Sie `--stage` daher weg.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Prüfen Sie das JSON vor der Anwendung. Bestätigen Sie, dass genau ein bereites Ziel vorliegt und die Owner-Identität sowie die PID unverändert sind. Der Wert `previous` muss mit der akzeptierten Runtime übereinstimmen. Der Wert `candidate` muss mit dem vollständigen SHA-256-Hash übereinstimmen, der für diesen Knoten in der Vorwärtsquittung gespeichert wurde. Das JSON gibt vollständige Hashes aus.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Wenn sich die Bereitschaft verschlechtert hat, stoppen Sie weitere Updates und prüfen Sie Auswahl, Owner und Inventar. Gleichen Sie zunächst eine unsichere Quittung ab. Der Abgleich beobachtet das Ergebnis, ohne es rückgängig zu machen. Ein abgelehnter Rücksetzungsplan erfordert ein separat geprüftes, durch Fencing abgesichertes Wiederherstellungsverfahren.

### Einen Batch verfolgen oder eine unterbrochene Übergabe wiederherstellen {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Die Planung gibt eine ID zurück, während die Qualifizierung weiterläuft. Mit `--apply` wartet die CLI auf die Qualifizierung, bevor sie die geprüfte Identität übermittelt. Verwenden Sie `--json` für die Automatisierung und `--request-id <uuid>`, wenn ein Aufrufer eine idempotente Planung benötigt. Dieselbe ID bindet den angeforderten Commit, die Knotenauswahl und die Staging-Wahl. Wird ein Client nach der Übermittlung geschlossen, verbleibt die akzeptierte Arbeit auf dem Controller.

Bei einem Aktivierungsfehler stoppt der Controller die Verteilung an nachfolgende Knoten und zeichnet das beobachtete Ergebnis auf. Vor der Verteilung belässt eine Ablehnung die bestehende Instanz im Betrieb. Ein Ziel mit dem Status `failed` kann eine unveränderte ursprüngliche Runtime, PID und Auswahlrevision beschreiben. Ein Ziel mit dem Status `rolled-back` erfordert den Nachweis einer Aktivierung mit anschließender Rückkehr zur angepinnten vorherigen Runtime. Das bloße Vorhandensein des vorherigen Artefakts beweist noch keinen Rollback.

Ein bestätigter Kandidat mit fehlgeschlagener Bereitschaftsprüfung kann zurückgegeben werden, solange der Guardian weiterhin die Eigentümerschaft verifiziert. Zuvor erfolgreiche Knoten behalten ihre akzeptierten Versionen. Ein Batch kann daher den Status `failed` haben, während ein früheres Ziel `succeeded` ist und spätere Ziele nie verteilt wurden. CLI und Console bewahren diese Ergebnisse pro Ziel auf, einschließlich des maßgeblichen Abgleichergebnisses, solange ein nachfolgender Lesezugriff nicht verfügbar ist.

Eine Quittung mit dem Status `uncertain` nach dem Dispatch blockiert ein neues Rollout, bis der Abgleich Live-Nachweise prüft. Der Abgleich beobachtet den Knoten, ohne die Übergabe erneut abzuspielen oder eine beeinträchtigte Anwendung zu reparieren. Kann die Identität nicht nachgewiesen werden, bleibt der Vorgang unsicher. Erstellen Sie nach der Prüfung eines endgültigen Ergebnisses einen neuen Plan für alle verbleibenden Knoten.

Cluster mit mehreren Controllern und Leader-Wahl erfordern empfängerseitiges Fencing über Leader hinweg; dieser Workflow lehnt die Verteilung in dieser Konfiguration ab. Das Aktualisieren des Execution Owners, das Ändern von Node-Versionen oder das Anwenden von Schema-Änderungen erfordert jeweils einen separat qualifizierten Übergang. Der lokale Console-Container folgt dem Veröffentlichungsverfahren seines Controllers.

### Beibehaltung der Service-Unit-Datei {#service-unit-file-preservation}

Die Systemd-Wiederherstellung bewahrt Eigentümer und Berechtigungsbits der geprüften Service-Datei, auch unter einer restriktiven Prozess-Umask. Sie schreibt eine exklusive temporäre reguläre Datei, leert den Puffer, prüft die ursprüngliche Identität und den Inhalt erneut, ersetzt die Datei anschließend atomisch und synchronisiert ihr Verzeichnis. Ein Symlink an einem der beiden Pfade oder eine gleichzeitige Änderung lehnt die Ersetzung ab, anstatt dem Link zu folgen.
