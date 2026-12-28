---
id: "de/omnitron/backend-handoff"
slug: "/de/docs/omnitron/backend-handoff"
title: "Backend-Austausch"
description: "Eine Control Plane austauschen, während ein residenter Owner die Anwendungsprozesse behält."
locale: "de"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "1c62a1ab46b304ea"
---

# Backend-Austausch {#backend-replacement}

Die residente Ausführung trennt das Backend von dem Prozess, der die Anwendungen hält. `omnitron backend upgrade` ersetzt das Backend, während der residente Owner Anwendungs-PIDs, Pools, lokale Topologie-Routen, Watcher und die Datenträger-Protokollerfassung beibehält. CLI- und Console-Anfragen pausieren während des Austauschs und verbinden sich danach erneut; dies stellt keine unterbrechungsfreie Verfügbarkeit der Control Plane dar.

Die residente Ausführung ist unter POSIX optional (Opt-in). Sie unterstützt den unverwalteten Betrieb sowie getrennte Betriebssystemdienste für den Execution-Owner und den Backend-Guardian. Ein älteres Single-Service-Layout wird abgelehnt: Das Abkoppeln eines Kindprozesses begründet keine eigenständige Dienst-Eigentümerschaft. Der Austausch des Owners oder seiner Node-Runtime erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Für eine visuelle Einführung in die Terminologie rund um Owner, Guardian, Node-Topologie und Console beginnen Sie mit [dem Architekturleitfaden](./architecture.md).

## Update-Mechanismus wählen {#choose-the-update-mechanism}

| Zweck | Einstiegspunkt | Abgrenzung |
| --- | --- | --- |
| Lokale Überwachung, Console und erfasste Stacks aktualisieren | `runtime update prepare` / `apply` | Prüft den vollständigen lokalen Plan und kann die darin aufgeführten Anwendungen neu starten; siehe [lokale Runtime-Updates](./cli.md#local-runtime-updates). |
| Das lokale residente Backend austauschen | `backend upgrade <sealed-dist>` über seinen lokalen Supervisor | Behält den Owner und die Anwendungsprozesse bei. Die Fleet kann ihren initiierenden Controller nicht aktualisieren. |
| Entfernte verwaltete Backends austauschen | `fleet rollout` oder Console **Nodes → Managed backend updates** | Verwendet versiegelte Builds und eine gemeinsame, persistente Quittung (Receipt) über CLI und Console hinweg. |
| Einen älteren unabhängigen Guardian initialisieren | Natives `backend guardian prepare` und geprüftes `apply` | Ein separates, qualifiziertes Wartungsfenster vor der Verwendung von `kernelHandoff@1`. Behält das ausgewählte Backend und den Owner bei. |
| Workspace-Bundle eines gekoppelten Hosts austauschen | `fleet upgrade` oder Console **Advanced · workspace source bundle upgrades** | Verwendet den älteren Host-/App-Vertrag und kann Anwendungen neu starten. Unabhängig überwachte Hosts erfordern den Pfad für verwaltete Backends. |

Der erste Übergang von einem gekoppelten Daemon zu einem unabhängigen Owner erfordert weiterhin ein Wartungsfenster für die Anwendungen. Weder ein Fleet-Plan noch ein Guardian-Update überträgt die Anwendungs-Eigentümerschaft auf einen neuen Owner-Prozess.

Bei einem lokalen Runtime-Update bleibt der von `prepare` erfasste Gesundheitszustand jeder Anwendung bis einschließlich `apply` und der endgültigen Abnahme die Mindestanforderung. Wird bei einer erneuten Prüfung ein schlechterer Zustand festgestellt, wird das Update vor der Zulassung oder Prozessänderungen abgelehnt und der geprüfte Plan bleibt unverändert. Ein besserer Zustand allein ändert den Review-Digest nicht. Prüfungen auf Generation, Konfiguration, Runtime-Rollen und Infrastruktur gelten weiterhin; eine Worker-Rotation kann die geprüfte Generation oder das Inventar weiterhin ungültig machen.

Die endgültige Abnahme umfasst alle Rollen, die Anwendungsbereitschaft, Source-Watches, beibehaltene Starts, die Console und die native Infrastruktur innerhalb einer einzigen Beobachtungsfrist. Eine vorübergehende Startbereitschaft unterscheidet sich von widersprüchlicher Eigentümerschaft und einem unbekannten Ergebnis. Eine abgelaufene oder verlorene Beobachtung erhält die unbestätigte Quittung (Receipt); verwenden Sie `runtime update reconcile <digest>`, um einen vollständig beobachteten, aktiven Kandidaten ohne erneuten Neustart abzunehmen. Siehe [lokale Runtime-Updates](./cli.md#local-runtime-updates) für die Wiederherstellungsentscheidung und die zugehörigen Befehle.

Die Installation des nativen Dienstes kehrt zurück, bevor der Backend-RPC bereit ist. Während der geprüften Startbeobachtung meldet der JSON-`status` `DAEMON_UNAVAILABLE` und eine strukturierte Abwesenheit (`stopped`, `stale`, `silent` oder `unknown`). Die ersten drei verbleiben innerhalb der gemeinsamen Frist im Status ausstehend; unbekannte Transportfehler und widersprüchliche Identitäten brechen die Abnahme ab. Ein fehlender RPC wird niemals als Erfolg oder als Berechtigung zum Starten eines weiteren Owners gewertet.

Auf dem aktuellen `main`-Stand übernimmt der Kaltstart die Erstellung der Console über denselben Lifecycle-Dienst wie explizite CLI-Befehle. Der geprüfte Plan wählt die Ziel-Console für ein Update und exakt die vorherige Console für eine Wiederherstellung aus, auch dann, wenn das temporäre Wiederherstellungs-Backend eine andere Version hat. Eine zuvor deaktivierte Console bleibt deaktiviert. Das Runtime-Update beobachtet dieses Ergebnis, anstatt ein konkurrierendes `webapp start` zu starten. Warme Backend-Übergaben behalten die aktive Console bei. Wenn die Wiederherstellung Console-Assets aus einem anderen Release benötigt, muss der Kaltstarter `coldConsoleProtocol: 1` ankündigen. Die Wiederherstellung prüft diese Fähigkeit und das beibehaltene Console-Artefakt, bevor der Kandidat gestoppt wird; ein älterer, nicht unterstützter Starter belässt Quittung und Prozesse zur Inspektion verfügbar.

Die Wiederherstellung muss auch dann funktionieren, wenn das Backend nie bereit wurde. `xec update local-stage` erstellt und installiert eine versiegelte Reparatur-CLI, ohne sie auszuwählen oder ein aktives Backend vorauszusetzen. Diese CLI kann eine ältere exakte Quittung wiederherstellen, ohne ihre eigene Runtime zu aktivieren. Unter macOS prüft ein eng begrenzter Wiederherstellungspfad unabhängig einen leeren, inaktiven, nicht beanspruchten Kandidaten-Owner, dessen Guardian, das ausgewählte Artefakt sowie native Prozessnachweise. Er zeichnet diesen ausscheidenden Owner auf, bevor er dessen Dienste stoppt, und nutzt dann die Wiederherstellung des ursprünglichen Plans. Ein aktives Backend, eine laufende Anwendung, ein Worker, eine ausstehende Operation oder eine unbekannte Prozessidentität lehnen diesen Pfad ab. Die Quittung wird niemals manuell bearbeitet, und die regulären Wiederherstellungsprüfungen für ein aktives Backend bleiben bestehen.

Die Zulassung lokaler Update-Backups folgt der persistenten nativen Quittung über den Backend-Austausch und die Wiederherstellung hinweg. Zeitpläne laufen wieder an, nachdem eine abschließende Quittung persistiert wurde, ohne dass eine separate Freigabebenachrichtigung erforderlich ist. Unbekannte Backup-Operationen behalten ihre Ressourcenansprüche bei; ein abgeschlossenes Runtime-Update löst diese nicht auf.

Vergewissern Sie sich, dass das ausführende Update-Werkzeug diesen Vertrag implementiert, und prüfen Sie die unabhängig beobachteten Runtime-Rollen; das bloße Vorbereiten oder Installieren eines Artefakts aktiviert es noch nicht.

## Owner-Kompatibilität {#owner-compatibility}

Ein kompatibler RPC-Envelope impliziert kein kompatibles Lifecycle-Verhalten. Ein versiegeltes Backend deklariert die benötigten Owner-Verträge; der Owner kündigt die Verträge an, die er implementiert. Der aktuelle Vertrag `stackControl@1` umfasst eine persistente Stack-Absicht (Intent), Zulassungsbarrieren (Admission Fences) und eine bestätigte Prozessbeendigung. Stack-Stopp und Startzulassung decken dasselbe vollständige Stack-Präfix ab, einschließlich beibehaltener Anwendungen mit älteren verschachtelten Namen. Watch und Recovery können eine solche Anwendung nicht neu starten, solange ihr übergeordneter Stack abgesperrt (fenced) ist.

Der optionale Owner-Vertrag `executionScopes@1` nutzt denselben persistenten Mechanismus für `{ project, stack, application? }`. Die privaten Netron-Operationen `inspectExecution`, `stopExecution` und `enableExecution` binden einen Anwendungsstopp an seine Start-Generation und die Revision des übergeordneten Stacks. Eine untergeordnete Sperre (Child Fence) übersteht einen Neustart des Owners; das Aktivieren des übergeordneten Stacks kann sie nicht aufheben. Das Fortsetzen der untergeordneten Anwendung erfordert deren beobachtete Intent-Revision. Die Wiederherstellung installierter Stacks lehnt eine separat gesperrte untergeordnete Anwendung ab, bevor irgendein Prozess gestartet wird. Ältere Owner werden vor Änderungen am RPC- oder Wiederherstellungszustand abgewiesen.

Dieser Vertrag ist ein Owner-Primitiv. Die öffentliche benannte `stop`-Operation steuert weiterhin die laufende Ausführung, ohne diese persistente untergeordnete Sperre festzuschreiben; sie darf nicht verwendet werden, um einen Ausschluss nach einer Boot-Wiederherstellung zuzusichern. Es gibt außerdem keinen Console- oder CLI-Selektor, um eine einzelne Anwendung zwischen ihrem Arbeitsverzeichnis und einem Release umzuschalten. Die Aktivierung erfordert einen Owner-Übergang, unabhängig von einem Backend-Update. Bereinigen Sie vor einem Downgrade des Owners untergeordnete Sperren explizit: Ein älterer Owner versteht sie nicht.

Der optionale Vertrag `stoppedStackReconciliation@1` ermöglicht es einem expliziten lokalen Stack-Start, den vollständigen Anwendungsgraphen eines gestoppten Stacks abzugleichen, unabhängig davon, ob dessen Quelle ein ausgewähltes Release oder die registrierte Entwicklungskonfiguration ist. Der Owner validiert die aktuelle übergeordnete Revision, jede beibehaltene Generation sowie das Fehlen aktiver Prozess-Handles. Er widerruft veraltete Source-Watches und entfernt ausschließlich Registrierungen, die im ausgewählten Graphen fehlen. Protokolle, Release-Archive, Infrastruktur und andere Stacks bleiben unberührt. Stopp und Abgleich teilen sich eine gemeinsame Ausführungsgrenze für laufende Vorgänge; ein paralleler Start kann den Stack nicht wieder öffnen.

Der Controller schreibt seine bestehende SQLite-Release-Auswahl hinter der persistenten Stopp-Sperre fest. Ein fehlgeschlagener Schreibvorgang, eine verlorene Antwort oder ein Watcher-Fehler belässt den Stack für die Inspektion sowie für einen expliziten Wiederholungsversuch oder ein Rollback gesperrt. Ein automatischer Boot- oder Wiederaufnahmevorgang entfernt niemals beibehaltene Registrierungen. Dieser Vertrag ist für eine Backend-Übergabe optional; ältere Owner unterstützen weiterhin eine unveränderte Stack-Zugehörigkeit und lehnen eine Graph-Änderung ab, bevor der Controller die Auswahl ändert. Eine Aktualisierung des Owners selbst erfordert weiterhin ein Wartungsfenster für die Anwendungen. Siehe [Anwendungen eines lokalen Stacks ändern](./releases.md#changing-a-local-stacks-applications).

Führen Sie die **CLI des Kandidaten** mit `backend upgrade <sealed-dist> --check` aus, bevor Sie die Aktivierung planen. Sie validiert die Owner-Identität und die Verträge der ausgewählten Instanz, bevor an einen Guardian delegiert oder das Backend geleert (drained) wird. Die Prüfung läuft vor der Vorbereitung einer Übergabe erneut, und der Kandidat verifiziert seinen Owner unabhängig, bevor er die Kontrolle übernimmt. Ein älterer Owner ohne Fähigkeitsdeklaration kann eine neue Anforderung nicht erfüllen. Auch eine Versionsabweichung wird abgelehnt; eine höhere Versionsnummer wird nicht automatisch als abwärtskompatibel angenommen.

`backend status --json` gibt `execution.ownerCapabilities` aus. Ein fehlendes Feld bedeutet, dass das Backend diese Verträge nicht meldet; ein leeres Objekt bedeutet, dass sein Owner keine angekündigt hat. `handoffSupported: true` beschreibt den Übertragungsmechanismus, nicht die Kompatibilität mit jedem zukünftigen Backend. Wenn ein erforderlicher Vertrag fehlt, lassen Sie das aktuelle Backend weiterlaufen und bereiten Sie einen kontrollierten Owner-Übergang mit Anwendungsinventar, Bereitschaftsbudgets und Rollback vor. Umgehen Sie die Ablehnung niemals durch das Ersetzen aktiver Dateien oder das Ändern einer angekündigten Fähigkeit.

Der Preflight des Kandidaten hat eine Frist von 30 Sekunden. Fehler bewahren einen strukturierten `BACKEND_PREFLIGHT_*` Code zusammen mit dem Runtime-Hash, der Kind-PID, der verstrichenen Zeit, der zuletzt gemeldeten Ladephase, dem Exit-Status und begrenztem Stderr. CLI-JSON behält dieselben über Netron übertragenen Fehlerdetails bei. Eine Ladefortschrittsmeldung dient nur der Diagnose: Für die Zulassung ist weiterhin eine erfolgreiche Protokollantwort erforderlich. Eine Zeitüberschreitung mit der Phase `not-reported` bedeutet, dass kein gültiger Fortschritt empfangen wurde; sie weist weder auf eine bestimmte Ursache hin noch rechtfertigt sie die Aktivierung des Kandidaten.

Ein warmes Update erfordert `backendHandoffReviewProtocol: 1` auf dem aktiven Backend und seinem Guardian. `--check --json` gibt eine schreibgeschützte Zulassung zurück, die die Controller-Identität, den effektiven Konfigurations-Digest und exakte Backup-Versuche enthält. Es kann ein bekanntes eigenes Backup inspizieren, während die Wiederherstellung `pending` ist; es veröffentlicht kein Bereitschaftszertifikat, bricht keine Arbeiten ab und autorisiert keine Außerdienststellung. Unbekannte Ergebnisse, Wiederherstellungen und fremde Operationen blockieren die Prüfung weiterhin.

Ein eigenständiges `backend upgrade` ist eine unmittelbare Operation: Es holt sich bei diesem Aufruf eine neue Zulassung ein. Ein separates `--check` dient der Inspektion und ist keine gespeicherte Genehmigung. Fleet- und Local-Sync-Pläne behalten ihre geprüfte Zulassung über mehrere Aufrufe hinweg bei.

Die Anwendung der Zulassung nutzt die Compare-and-Set-Revisionsprüfungen des Backup-Operationsjournals. Ein abgeschlossener geprüfter Versuch wird ohne erneute Ausführung beobachtet. Ein neuer Versuch oder eine geänderte aktive Revision erfordert einen neuen Plan. Nach dem Leeren (Drain) friert der Controller seinen Checkpoint ein und gleicht Registry, effektive Definitionen, aufgelöste Infrastrukturdeklarationen und native IDs, Ausführungsumgebung, Owner-Grant und Anwendungsinventar mit der Prüfung ab.
Der Kandidat prüft die native Infrastruktur vor der Außerdienststellung anhand genau dieses eingefrorenen Checkpoints. Eine verlorene Prepare-Bestätigung wird nicht wiederholt: Prüfen Sie vor dem Fortfahren das ursprüngliche Ticket und den Checkpoint.

## Erster Übergang {#first-transition}

Führen Sie `omnitron backend status --json` aus, bevor Sie ein Update planen. `mode: coupled` bedeutet, dass das Backend seine Worker direkt besitzt. Diese aktiven Forks und Threads lassen sich nicht ohne Änderung ihres Lebenszyklus an einen anderen Elternprozess übertragen. **Der erste Übergang erfordert einen kontrollierten Anwendungsneustart.** Der Upgrade-Befehl lehnt einen Legacy-Daemon ab, bevor irgendetwas geleert oder gestoppt wird.

Bewahren Sie während eines genehmigten Wartungsfensters die aktuelle Konfiguration, die Projektregistrierungen, den laufenden Bestand sowie den vorherigen Build auf. Führen Sie Folgendes in die bestehende Daemon-Konfiguration ein; ersetzen Sie dabei nicht deren Authentifizierungs- oder Zugriffseinstellungen:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Das Verzeichnis muss dem Daemon-Benutzer gehören, den Modus `0700` besitzen und kurz genug für Unix-Socket-Pfade sein (der längste generierte Socket muss innerhalb von 100 Bytes Platz finden). Checkpoints und Sockets verwenden `0600`. Die Konfiguration muss serialisierbar sein; ausführbare Hooks gehören in die Anwendungs-Bootstrap-Module.

Starten Sie mit einem versiegelten Backend-Artefakt und überprüfen Sie den Anwendungszustand (Health), die Bereitschaft (Readiness), die Kind-PIDs, die Pool-Zugehörigkeit sowie die Integrität der registrierten Runtime. Anwendungs-Bootstrap-Worker verwenden den in ihrer Anwendung installierten Omnitron-Adapter sowie die eigene Titan-Instanz und wahren so die DI-Identität unabhängig vom Abhängigkeitsbaum des Backends. Ein inkompatibler oder fehlender Adapter wird mit einer eindeutigen Fehlermeldung abgewiesen.

## Build und Versiegelung {#build-and-seal}

Erstellen und testen Sie in einem separaten Checkout- oder Staging-Verzeichnis. Erstellen Sie Abhängigkeiten niemals unter einer laufenden Anwendung neu. Der Quellbaum muss sauber sein und das Backend muss eine gültige `BUILD.json` enthalten.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Der Freezer kopiert die installierte Runtime-Abhängigkeitshülle (Dependency Closure) und die aktuelle Node-Binärdatei in einen neuen Baum im Besitz des Instanz-Accounts, schreibt Paket-Links innerhalb des Artefakts um und zeichnet Datei-Hashes in `RUNTIME.json` auf. Er führt weder Installationsskripte noch Paket-Upgrades oder Netzwerkoperationen aus. Optionale Argumente der Form `package=compiled-package-directory` wählen explizit gebaute Workspace-Pakete aus; deren Versionen müssen mit dem installierten Abhängigkeitsgraphen übereinstimmen. Bewahren Sie das aktuelle versiegelte Artefakt für einen Rollback auf. Wenn das Paket die Console enthält, muss deren vollständige Ausgabe unter `webapp/dist/index.html` vorliegen; ein unvollständiges `webapp`-Verzeichnis wird abgewiesen. Headless-Pakete lassen dieses Verzeichnis weg. Binden Sie das Frontend vor dem Versiegeln ein, statt ein installiertes Artefakt nachträglich zu verändern.

Verwenden Sie beim Starten dieses Release die Node-Binärdatei und die CLI des Artefakts:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Dauerhafte Installation und Kaltstart {#permanent-installation-and-cold-start}

`backend upgrade` installiert sowohl den Kandidaten als auch den Rollback in den dauerhaften Speicher der Instanz, bevor das Backend geleert wird. Jedes Verzeichnis wird über seinen vollständigen SHA-256-Hash unter `$OMNITRON_HOME/runtime/releases/` adressiert. Beim Kopieren wird niemals ein laufendes Release verschoben oder überschrieben. Die kopierte Node-Binärdatei, das Backend und die Abhängigkeitshülle werden vor der Veröffentlichung und Ausführung erneut validiert; ein bestehendes Verzeichnis mit abweichendem Inhalt wird abgewiesen.

Der Start-Selektor wird transaktional in `runtime/state.db` gespeichert und nutzt dabei den bestehenden Daemon-Statusspeicher mit voller SQLite-Persistenz. Er erfasst das aktuelle Release, das vorherige Release, die Selektor-Revision und ein separat gepinntes Launcher-Release. Eine exklusive Installations-Lease verhindert parallele Upgrader oder Selektoren; die Lease eines abgestürzten Installers lässt sich zurückgewinnen. Ein Kaltstart teilt sich diese Lease, bis der Daemon initialisiert ist, und schließt damit die Race-Condition zwischen Versionsauswahl und PID-Datei.

Verwenden Sie nach dem ersten erfolgreichen Upgrade den stabilen Einstiegspunkt:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Für ein abweichendes `OMNITRON_HOME` liegt der Launcher im Verzeichnis `runtime/bin` der jeweiligen Instanz und behält den Instanzpfad bei. Er folgt dem ausgewählten Release und verwendet dessen eigene Node-Binärdatei. Auch die regulären Startpfade im Hintergrund (Detached) und im Vordergrund berücksichtigen den Selektor. Ein fehlendes, modifiziertes oder inkompatibles ausgewähltes Artefakt führt zu einem Fehler – niemals zu einem impliziten Fallback auf einen Quellcode-Checkout.

Der Start im Vordergrund gibt die Installations-Lease nach der Initialisierung frei, während der Daemon-Prozess weiterläuft. Ein Launcher, der an die ausgewählte Runtime weiterleitet, wartet auf diesen Prozess und reicht dessen Exit-Status durch. Die native CLI-Qualifizierung deckt den Detached-Start, den installierten Vordergrundstart sowie die Weiterleitung aus einer anderen Runtime ab, einschließlich RPC-Shutdown und eines wiederholten Aufrufs gegen einen bereits laufenden Daemon.

Um eine Installation vorzubereiten, während Backend und Execution-Owner gestoppt sind:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` kopiert und verifiziert lediglich. `select` lehnt ein laufendes Backend oder einen laufenden Owner, eine unvollendete Aktivierung sowie einen inkompatiblen Migrationsübergang ab. Verwenden Sie `upgrade` für eine laufende residente Installation. Die Auswahl eines Release spielt keinen alten Handoff-Checkpoint erneut ab: Ein normaler Kaltstart liest die aktuelle Projektregistrierung und Konfiguration. Ein aktiver Owner mit bestehenden Anwendungen erfordert weiterhin eine validierte Wiederherstellung statt eines Abgleichs beim Start.

Die Aktivierungsabsicht wird noch vor der Außerdienststellung dauerhaft gespeichert; der Selektor übernimmt erst nach den Prüfungen auf öffentliche Bereitschaft und Anwendungsidentität. Bricht der Koordinator ab oder schlägt die Veröffentlichung fehl, blockiert die unvollendete Aktivierung einen Kaltstart. `backend recover` kann einen bereits bereiten Nachfolger verifizieren und bestätigen, ohne einen zweiten Controller zu starten; andernfalls stellt es den verifizierten Rollback wieder her, nachdem nachgewiesen wurde, dass das Backend nicht mehr läuft und der Bestand des Owners unverändert ist. Administrative Diagnosen und Wiederherstellungen bleiben in diesem Zustand über den stabilen Launcher zugänglich. Nach einer erfolgreichen Aktivierung wird das bewährte Management-Release zum Recovery-Bootstrap; ein fehlgeschlagener Kandidat kann es nicht ersetzen. Ein späterer Legacy-Rollback behält dieses funktionsfähige Management-Release bei.

`execution/active-backend.json` bleibt ein Diagnosebeleg. Die Installationsdatenbank fungiert als Start-Selektor. Es findet keine automatische Löschung von Releases statt: Behalten Sie das ausgewählte Release, das Rollback-Release, das Launcher-Release sowie jedes Artefakt auf, das noch von einem Owner oder einer Anwendung genutzt wird. Insbesondere verlagert die Installation eines dauerhaften Backends einen bereits laufenden Owner nicht aus seinem ursprünglichen Artefakt heraus.

## Backend ersetzen {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` validiert sowohl das Kandidaten- als auch das Rollback-Artefakt, ohne Anfragen zu leeren. Bei der Aktivierung wird diese Validierung vor der Außerdienststellung wiederholt. Geänderte Datenbank-Migrationsdateien werden standardmäßig abgewiesen. Eine kompatible Erweiterung des Master-Schemas erfordert den unten beschriebenen separaten, exakten Plan. Ein Austausch prüft zudem das bestehende Migrationsjournal über den gemeinsamen Kysera-Runner von Omnitron, bevor der öffentliche Ingress geöffnet wird. Ausstehende, geänderte oder nicht genehmigte unbekannte Migrationen verweigern die Bereitschaft; diese Prüfung legt niemals einen Verlauf an und wendet keine Migrationen an. Legacy-Einträge ohne Prüfsummen bleiben durch `omnitron migrate verify --daemon` ausdrücklich unverifiziert. Das separate Anwenden einer Migration umgeht die Artefakt-Kompatibilitätsprüfung nicht.

Der Austausch durchläuft die folgenden Phasen:

1. Aktive SSH-Sitzungen, Dateiübertragungen, Pipelines und Release-Builds ablehnen. Zugelassene RPC-Aufrufe, Property-Operationen, Netron-Aufgaben und den Infrastrukturabgleich bis zum Abschluss ihrer Antworten leeren.
2. Kandidaten- und Rollback-Artefakte verifizieren und installieren; native Container-Identität und Spezifikationen validieren. Projekt-Eigentümerschaft, Retry-Backoff, Monitoring-Konfiguration sowie Anwendungsidentitäten in einem privaten Checkpoint erfassen.
3. Metrik-Polling und Alarm-Auswertung pausieren. Alle angeforderten Kind-Samples fertig erfassen und den angenommenen Batch persistieren. Warten, bis bereits laufende Alarm-Verarbeitungen abgeschlossen sind. Sobald diese Schritte erfolgreich waren, das neue Controller-Grant aufzeichnen, bevor die erste Mutation zugelassen wird. Der Owner prüft die Epoche bei Schreibvorgängen und Bestätigungen.
4. Nur Backend-Dienste außer Dienst stellen. Der Owner betreibt Anwendungen weiter und erfasst weiterhin Logs.
5. Den Kandidaten starten und die bestehende Infrastruktur übernehmen. Öffentliches RPC freigeben und Metrik-Polling fortsetzen, sobald der Kandidat bereit ist.
6. Öffentliche Bereitschaft, Owner-Identität, Epoche, Anwendungs-PIDs, Startzeiten und Neustart-Zähler verifizieren. Erst danach die Außerdienststellung abschließen.

**Wenn das Handoff vor der Außerdienststellung in ein Timeout läuft.** Das bedienende Backend nimmt das Polling wieder auf.
Prüfen Sie `omnitron --json backend installation` auf eine unvollendete Aktivierung sowie
`omnitron --json status` auf die Generationen von Owner und Anwendungen.
`omnitron --json metrics` zeigt den letzten festgeschriebenen Schreibvorgang, eingereihte Samples und
die in diesem Prozess verworfenen Einträge an.

Ein bedienendes Backend ab Build `0f4b697b` oder neuer meldet zum 30-Sekunden-Limit, worauf es gewartet hat. Beispielsweise bezeichnet `child metric sampling` einen noch ausstehenden Abruf, `metric storage flush` die Persistierung und `writing the firing delivery receipt` einen Datenbank-Schreibvorgang nach dem Versand eines Alarms. `pendingSamples` und `writing` zeigen die Metrik-Warteschlange zu diesem Zeitpunkt. Die Metrik-Persistierung kann abgeschlossen sein, während eine Benachrichtigung noch zugestellt wird. Ältere Builds meldeten für all diese Wartezeiten nur ein einziges allgemeines Metrik-Timeout.

Ein Pool kann einen Worker nach dem Handoff im Rahmen seiner regulären Recycling-Richtlinie ersetzen. Vergleichen Sie zunächst den zum Übergabezeitpunkt erfassten Bestand. Bei einer späteren PID-Änderung ordnen Sie die Worker-ID im Owner-Log ihrem Recycling-Grund (z. B. `max_lifetime`) und ihrem Exit-Code zu.

Ein fehlgeschlagener Kandidat wird gestoppt und das vorherige Artefakt unter einer neuen Epoche gestartet. Ein Rollback verwendet kein altes Grant erneut. Gelingt der Nachweis der Identität oder der Bestandserhaltung nicht, stoppt die automatische Wiederherstellung, statt zu raten, welche Prozesse beendet oder neu gestartet werden sollen.

Ein Dienst, der noch vor der Erstellung eines Containers fehlgeschlagen ist, kann seinen Fehlerzustand übertragen, sofern eine native Docker-Inspektion bestätigt, dass der Container nicht existiert. Der Checkpoint verknüpft dieses Nichtvorhandensein getrennt vom gewünschten Dienst und seinem Fehler; der Kandidat prüft dies erneut und behält den Fehlerzustand bei. Ein nicht erreichbarer Docker-Daemon gilt nicht als Nachweis des Nichtvorhandenseins. Ein fehlender, zuvor beobachteter Container, eine geänderte Container-Identität oder -Spezifikation oder ein Legacy-Checkpoint ohne diesen Nachweis lehnen die Übertragung weiterhin ab. Ein Handoff repariert keine Infrastruktur und macht keinen fehlgeschlagenen Dienst wieder gesund.

### Früheren Mount-Beleg verifizieren {#historical-mounts}

Einige ältere Backends erfassten Mounts in der von Docker zurückgegebenen Reihenfolge.
Während des Handoffs prüft der Kandidat jeden beibehaltenen Container einmalig. Weicht der
kanonische Vergleich ab, kann der Kandidat den vollständigen früheren Beleg mit denselben
Beobachtungen in ihrer ursprünglichen Reihenfolge abgleichen.
Dabei dürfen weder Vergleichsformate über Dienste hinweg gemischt noch alternative Reihenfolgen ausprobiert werden.

Nach einer Übereinstimmung verwendet der Monitor kanonische Vergleiche. Er behält die
ursprüngliche Genehmigung für die Wiederherstellung bei und prüft die Ressourcen bei der
Rückkehr erneut. Fehlen erforderliche Nachweise, bricht das Handoff ab. Eine geänderte
Gateway-Datei erfordert ein separates
[geprüftes Konfigurations-Update](./releases.md#prepare-gateway). Ein laufender
Container allein kann nicht beweisen, welche Konfiguration seine Worker geladen haben.

## Wiederherstellung nach einem Backend-Absturz {#recovery-after-a-backend-crash}

Ein versiegeltes residentes Backend führt ein privates Wiederherstellungsjournal neben dem Owner-Socket unter `execution/recovery.db`. Es verwendet den Daemon-SQLite-Speicher mit `synchronous=FULL` wieder. Bevor die Eigentumsbuchführung geändert wird, macht es das vorherige Zertifikat dauerhaft ungültig; ein fehlgeschlagener Schreibvorgang lehnt die Mutation ab. Der letzte Snapshot bleibt privat für die Diagnose verfügbar, wird jedoch niemals als aktuelles Wiederherstellungszertifikat akzeptiert.

Alle fünf Sekunden liest ein ruhiges Backend seine Owner-, Projektregister- und Infrastrukturbuchführung, ohne Ingress zu entleeren, Container bereitzustellen oder Anwendungen zu pausieren. Es veröffentlicht nur eine stabile Generation ohne unabgeschlossene Ausführungsmutation oder Lebenszyklusoperation. Aktive SSH-Sitzungen, Transfers, Pipelines und Builds verhindern die Zertifizierung. Unveränderte Snapshots werden nicht neu geschrieben. `execution.recovery` meldet `pending`, `ready` oder `unavailable` zusammen mit dem Grund; eine ausstehende Operation ist kein Fehler des Anwendungszustands.

Führen Sie `omnitron backend recover` ohne Checkpoint aus, um ein abgestürztes Backend aus seinem aktuellen Zertifikat wiederherzustellen. Es lehnt einen aktiven Controller, eine unvollständige Aktivierung, ein nicht verifiziertes oder abweichendes ausgewähltes Artefakt, ein extern geändertes Projektregister, einen geänderten Owner-/Controller-Grant oder jede Abweichung im aufgezeichneten Anwendungsinventar ab. Die Infrastrukturübernahme prüft die tatsächlichen Container-Spezifikationen vor der öffentlichen Bereitschaft. Die Wiederherstellung bezieht einen neuen gefencten Grant und nutzt denselben validierten Austauschpfad wie ein geplantes Update; sie wiederholt niemals den Anwendungsstart oder Migrationen.

Ein Absturz während einer Mutation kann die Wiederherstellung unzertifiziert zurücklassen. Ein geändertes Prozessinventar, einschließlich eines Anwendungsneustarts nach dem Zertifikat, erfordert ebenfalls einen Abgleich statt einer automatischen Übernahme. Nutzen Sie den gemeldeten Grund und das private Journal zur Untersuchung; stoppen Sie keinen aktiven Owner, um die Prüfung bestehen zu lassen. Wenn die Wiederherstellung selbst nach der Vorbereitung ihres Grants unterbrochen wird, zeichnet die Runtime-Installation den expliziten Handoff-Checkpoint für `omnitron backend recover /absolute/private/handoff-ID.json` auf.

Zusätzliche gezielte Wiederherstellungs- und Upgrade-Steuerungen:

- **Rollback auf zertifizierten Kandidaten:** Wenn ein Kandidaten-Backend bereits sein eigenes Wiederherstellungszertifikat veröffentlicht hat, bevor eine abschließende Inventarprüfung fehlgeschlagen ist, können Sie das Rollback mit `omnitron backend recover <checkpoint> --certified-candidate --check` in der Vorschau prüfen und mit `--review <sha256>` anwenden.
- **Kalte Wiederherstellung des aktuellen Zustands:** Nachdem ein geprüfter Writer unter einer `unconfirmed`-Sperre beendet wurde, untersuchen Sie `omnitron backend installation --recovery` (`userServiceBinding`) und prüfen Sie die Wiederherstellung mit `omnitron backend recover --current-state --check`, gefolgt von `--review <digest>`.
- **Guardian-Checkpoint und vorgeprüftes Upgrade:** Bereiten Sie einen Guardian-Austausch aus einem vorhandenen Wiederherstellungs-Checkpoint mit `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` vor oder führen Sie ein an eine gespeicherte Prüfdatei gebundenes Upgrade mit `omnitron backend upgrade <dist> --from-check <file>` aus.
- **Fortschrittsberichterstattung und automatisierte lokale Synchronisierung:** Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` zeilenweise getrennte Fortschrittsereignisse auf stderr zu streamen. Verwenden Sie bei unverändertem lokalem Entwicklungsumfang `pnpm exec xec update local-auto --status` und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (oder `pnpm exec xec host-update` für Host-Upgrades).
- **Rollback-Kompatibilität für Studio und Flows:** Prüfen Sie vor dem Rollback eines Controllers auf ein älteres versiegeltes Release `shared/controller-journal-formats.json` (`studioProviders: 1`) und entleeren oder fencen Sie aktive Studio-Team-Züge, gleichzeitige Adapter-Sitzungen und Peer-Flow-Transfers; ein älterer Controller, der vor einem Journalformat entstanden ist, kann neuere Raum- oder Flow-Transfer-Datensätze nicht sicher wieder öffnen.

Das Journal installiert selbst keinen OS-Supervisor und verspricht keine Wiederherstellung nach einem Owner- oder Host-Ausfall. Der unverwaltete Modus erfordert weiterhin einen Operator oder externen Controller, der die Wiederherstellung auslöst, nachdem nachgewiesen wurde, dass das Backend nicht mehr läuft.

## Unabhängige OS-Überwachung {#independent-os-supervision}

Mit `executionHost.enabled` schreibt `omnitron service install --prepare` einen prüfbaren Plan unter `runtime/supervision-plan`, ohne Prozesse zu stoppen oder OS-Dienste zu laden. Der Plan enthält die private Runtime-Konfiguration sowie beide Dienstdefinitionen. Für ein laufendes Backend erfordert die Vorbereitung dessen aktuelles Recovery-Zertifikat und übernimmt die Umgebungsvariablen aus diesem Prozess. Sie wartet bis zu 15 Sekunden auf ein ausstehendes Zertifikat und gibt dabei zwischen den Versuchen das Installations-Lease frei, damit der Publisher Fortschritte machen kann. Jeder Versuch wiederholt die Zulassungsprüfungen; das Zertifikat muss sowohl zur aktuellen Backend-PID als auch zur ausgewählten Runtime passen. Eine abgelaufene Wartezeit meldet die konkrete Ablehnung und veröffentlicht keinen Teilplan. Diese Wartezeit stoppt niemals Prozesse und umgeht keine Recovery-Validierung. Die Installation behält die vorbereitete Umgebung über die Pause hinweg bei, anstatt sie durch die Werte der installierenden Shell zu ersetzen. Ein aktiver nicht verwalteter Owner kann die OS-Dienst-Eigentümerschaft nicht im laufenden Betrieb ändern: Führen Sie vor `omnitron service install` einen kontrollierten initialen Shutdown durch. Die Installation lehnt ein laufendes Backend oder einen laufenden Owner ab, anstatt sie implizit zu stoppen.

Der Standardplan fixiert beide Rollen auf die ausgewählte Runtime. Um einen anderen
installierten Owner vorzubereiten, verwenden Sie `omnitron service install --prepare --owner-runtime <sha256>`.
Der reguläre Artefakt-Verifier prüft dessen versiegelte Bytes, native Kompatibilität und
Ausführungsfähigkeiten gegen das ausgewählte Backend. Der Plan erfasst beide Hashes
und erzeugt jede Rolle aus ihrer eigenen ausführbaren Datei; die Installation erfordert denselben Owner-
und ausgewählten Backend-Hash sowie denselben Service-Scope. Dies ermöglicht eine explizit qualifizierte
Recovery-Kombination, ohne generierte Dienstdateien zu bearbeiten. Eine Anwendungs- oder Datenschema-Kompatibilität
wird dadurch nicht festgestellt: Qualifizieren Sie diese separat, einschließlich etwaiger Einschränkungen beim Source-Watch.

Wiederholen Sie nach dem Stoppen der Instanz `omnitron service install --prepare`, um
einen anderen installierten Owner oder ein neu ausgewähltes Backend zu prüfen. Die Vorbereitung validiert
die Struktur des gespeicherten Plans, die Instanz, das Ausführungsverzeichnis, den Service-Scope und die nativen
Rollenidentitäten. Sie kopiert die gespeicherte private Umgebung exakt – einschließlich ihrer
Secrets –, selbst wenn die vorbereitende Shell keine entsprechenden Variablen besitzt. Ein ungültiger
gespeicherter Datensatz wird abgelehnt; die Vorbereitung ersetzt ihn nicht durch Shell-Standardwerte.
Prüfen Sie den neuen Plan vor der Installation. Die Installation lehnt geänderte Owner-
oder Backend-Auswahlen weiterhin ab, bis eine explizite Vorbereitung diese Bindungen aufgezeichnet hat.

Vorbereitung und Installation teilen sich die Runtime-Operationssperre. Die Installation erfordert
außerdem, dass launchd-Jobs entladen sind bzw. systemd-Units inaktiv sind und kein Job
in der Warteschlange steht, und prüft die Prozessnachweise erneut, bevor aktive Dateien geschrieben werden. Unbekannte OS-Abfrageergebnisse
führen zur Ablehnung der Installation. Stellen Sie für ein geplantes Owner-Wartungsfenster zunächst sicher, dass ein bereites
Recovery-Zertifikat, ein bereiter Guardian ohne ausstehende Operation und eine abgeschlossene
Runtime-Auswahl vorliegen; ein Zertifikat kann bereit sein, bevor ein Handoff abgeschlossen ist.

Prüfen und stoppen Sie für ein Owner-Wartungsfenster jeden Anwendungs-Stack mit
`stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie anschließend
denselben Modus mit seinem Review-Digest aus. Dadurch bleiben Datenbanken, Caches, andere Stack-Container,
Eigentümerschaft und ausgewählte Releases erhalten, während die Wiederaufnahme von Anwendungen
dauerhaft deaktiviert und Watcher-/Recovery-Starts gesperrt werden. Bestätigen Sie die Beendigung der Prozesse sowie jede
Bestätigung pro Knoten, bevor Sie native Owner-Dienste herunterfahren. Ersetzen Sie dies nicht durch einen
vollständigen Stack-Stopp, wenn der Plan vorsieht, dass die Infrastruktur verfügbar bleibt.
Beibehaltene Container allein beweisen noch keine Sicherheit für Anwendungs- oder Datenschema-Recovery;
qualifizieren Sie die exakten Releases und die Domänen-Recovery separat. Nachdem der neue Owner
verifiziert wurde, starten Sie die geprüften Releases explizit und überprüfen deren Zustand. Ein Neustart des Backends
oder des Owners darf den Wartungsstopp nicht stillschweigend rückgängig machen.

Der Owner läuft unter macOS in `dev.omnitron.owner` bzw. unter Linux in `omnitron-owner.service`. Der bestehende Daemon-Dienst betreibt einen Guardian, der alle Backend-Generationen besitzt. Er verwendet dieselben Funktionen für den Austausch und die zertifizierte Recovery wie die CLI. CLI-Upgrades und Recovery delegieren über seinen privaten Unix-Socket, sodass ein über die Shell gestarteter Nachfolger der OS-Überwachung nicht entgehen kann. Die private Steuerungsidentität des ausgewählten Backends bestimmt dessen Instanz-Home vor der Supervisor-Suche; ein benutzerdefinierter öffentlicher Socket wird niemals auf die Standardinstanz der aufrufenden Shell umgeleitet. Die Recovery ermittelt die Instanz aus dem validierten Checkpoint oder dem zertifizierten Journal und prüft ihr Ausführungsverzeichnis. Ein Guardian lehnt das Upgrade oder die Recovery einer anderen Instanz ab. Kein öffentlicher HTTP-Endpunkt legt diesen Socket frei.

Eine periodische Guardian-Zustandsprüfung stellt keine Operator-Operation dar. Ein Befehl kann die Zulassung reservieren, während diese schreibgeschützte Prüfung abgeschlossen wird – für höchstens zehn Sekunden. Ein zweiter Befehl, eine aktive Recovery oder ein Shutdown wird abgelehnt. Die Zulassung wiederholt die Isolationsprüfungen vor Beginn der Arbeit. Ein Befehl nach Zeitüberschreitung wird später niemals ausgeführt, und `operationPending` schließt den reservierten Befehl ein. Die Korrektur liegt im Guardian: Der alleinige Austausch des Backends kann das Zulassungsverhalten eines älteren Guardians nicht aktualisieren.

Vor der Übernahme des verwalteten Owners verifiziert das Backend die nativen launchd-/systemd-Main-PIDs, seinen Guardian-Elternprozess und unter Linux getrennte Owner-/Backend-cgroups. Konfiguration oder Umgebungsvariablen-Flags allein können keine Isolation herstellen. Diensteinstiegspunkte verifizieren ihr fixiertes Artefakt, bevor sie die Runtime importieren. Backend-Kandidaten verbleiben in der Prozessgruppe des Guardians; der Owner und Anwendungsprozesse verbleiben in ihrem separaten Dienst.

Stürzt ein Backend ab, stellt der Guardian es nur aus einem zertifizierten Checkpoint oder einer aufgezeichneten unterbrochenen Aktivierung wieder her. Stürzt der Guardian ab, startet ihn das OS neu, und dieselben Eigentümerschaftsprüfungen greifen. Recovery-Wiederholungsversuche verwenden ein begrenztes Backoff und bewahren den Grund auf, wenn der Zustand nicht nachgewiesen werden kann. `omnitron service status` liest Guardian-Diagnosen selbst dann, wenn das Backend nicht verfügbar ist; private `execution/supervisor.log`, `supervisor-state.json` und `backend-startup.log` liefern die zugrunde liegenden Nachweise. Ein lebendes, nicht verifiziertes Backend wird niemals dupliziert oder automatisch beendet.

Der Owner-Dienst startet nach einem Absturz während desselben Host-Boots bewusst nicht neu. Einige klassische Anwendungen nutzen separate Prozessgruppen, sodass ein neuer Owner nicht davon ausgehen kann, dass alle Prozesse seines Vorgängers verschwunden sind. Ein dauerhafter Nachweis unterscheidet zwischen einem sauberen Shutdown, einem neuen Host-Boot und ungewisser Eigentümerschaft. Bereinigen Sie die überlebenden Prozesse vor der Owner-Recovery; das bloße Ändern des Nachweises ist keine Bereinigung. Ein reguläres `omnitron down` stoppt sowohl Dienste als auch Anwendungen, und `omnitron up` startet sie wieder. Reine Backend-OS-Neustarts behalten Anwendungen bei, wenn ein zertifizierter Checkpoint verfügbar ist.

Für den System-Scope führen Sie die Vorbereitung als Nicht-Root-Instanz-Owner mit `omnitron service install --scope system --prepare` durch und lassen die geprüften Unit-Dateien anschließend von einem Administrator unter den gemeldeten Pfaden installieren. System-Units benennen dieses Konto explizit. Bereiten Sie die Anwendungs-Runtime nicht als Root vor und kopieren Sie keine Secrets in Unit-Umgebungsdirektiven. Der private Überwachungsdatensatz bewahrt erforderliche Runtime-Umgebungswerte; Unit-Definitionen enthalten lediglich den Instanzpfad.

### Migration eines bestehenden Linux-Knotens {#migrating-an-existing-linux-node}

Ein gekoppelter Daemon besitzt seine Anwendungsprozesse. Sein erster Übergang zu unabhängigen Systemdiensten erfordert einen kontrollierten Anwendungsneustart. Nachfolgende **Backend**-Ersetzungen behalten den Owner, die Anwendungs-PIDs und die Runtime-Abhängigkeitsbindungen bei. Das Ersetzen des Owners selbst erfordert weiterhin ein Wartungsfenster.

Bereiten Sie eine versiegelte Kopie unter Verwendung der ausführbaren Node-Datei und der installierten Abhängigkeiten dieses Knotens vor. Validieren Sie vor dem Stoppen jeglicher Prozesse die Anwendungs-Bootstrap-Reader, die Betriebsbereitschaft, die privaten Socket-Berechtigungen, die native Supervisor-Identität sowie die gespeicherte Umgebung. Sichern Sie die alte Konfiguration, die Unit-Definitionen, die Projektregistrierungen und Online-SQLite-Backups; bereiten Sie die neuen Owner-/Backend-Units und ein konkretes Rollback-Verfahren parallel zur laufenden Installation vor.

Ein Owner-Austausch erfordert zudem kalte Anwendungs-Recovery-Prüfungen in beide
Richtungen. Führen Sie die reguläre Release-Zulassung gegen die tatsächlichen Projektregistrierungen,
Konfigurationseingaben und ausgewählten Archive für den Kandidaten und
das Rollback aus. Ein beibehaltener Start-Handle einer laufenden Anwendung beweist nicht, dass ein
neuer Owner deren Release nach einer Änderung dieser Eingaben laden kann. Erfolgreiche Backend-Handoff-Prüfungen
allein qualifizieren diese Recovery nicht. Beheben Sie Deklarationsabweichungen
vor dem Wartungsfenster; umgehen Sie während der Recovery nicht die Digest-Verifizierung.

Bootstrap-Kindprozesse und Pools verwenden das deklarierte `cwd` der Anwendung und fallen andernfalls
auf deren Projektverzeichnis zurück. Persistente Dateien gehören dorthin oder in ein explizit
konfiguriertes Datenverzeichnis, niemals in die versiegelte Owner-Runtime. Validieren Sie diese
Grenze mit echten Kindprozessen; ein unveränderter Paket-Hash entschuldigt keine
unerwarteten Schreibzugriffe in einen installierten Runtime-Baum.

Behalten Sie das bestehende Instanzkonto, das Home-Verzeichnis und die Anwendungs-Abhängigkeitsbindungen bei. Die Umstellung einer Root-geführten Legacy-Installation auf ein anderes Konto ist eine separate Migration: Sie kann Anwendungsdateien, Zugangsdaten und den Container-Zugriff beeinträchtigen. Der automatische `service install --prepare`-Ablauf erfordert für neue Systeminstallationen weiterhin ein Nicht-Root-Konto. Eine von einem Administrator geprüfte Migration einer bestehenden Root-geführten Instanz muss diese Identität und die privaten Steuerungspfade explizit beibehalten; sie autorisiert weder einen zweiten Daemon noch gemeinsam genutzte Sockets.

Deaktivieren Sie während des genehmigten Fensters die Dateiüberwachung, stoppen Sie Anwendungen kontrolliert, verifizieren Sie, dass deren Prozesse beendet sind, und legen Sie anschließend den alten Daemon still. Aktivieren Sie die residente Ausführung, wählen Sie die versiegelte Runtime aus und installieren Sie die beiden unabhängig überwachten Dienste. Starten Sie den Owner vor dem Backend. Bestätigen Sie das ursprüngliche Anwendungsinventar, die Betriebsbereitschaft, das bereite Recovery-Zertifikat, getrennte native cgroups und die dauerhafte Log-Zustellung, bevor Sie zu einem anderen Knoten übergehen.

Planen Sie Prozessstart und Domänenbereitschaft getrennt. Ein Stream-Prozessor kann
online sein, während er ein vollständiges Beobachtungsfenster rekonstruiert; eine gesunde Verbindung
oder eine laufende PID ist kein Nachweis dafür, dass seine Ausgaben nutzbar sind. Legen Sie das Akzeptanzbudget
anhand der realen Datenanforderungen, Startlatenz und Abtastrate
der Workload fest. Beispielsweise kann ein fünfminütiges Eingabefenster an der Grenze eine weitere volle Minute
erfordern. Ein generisches vierminütiges Health-Timeout würde ein unnötiges
Rollback erzwingen und eine zweite Lücke in dieser Eingabe verursachen.

Erfassen Sie die letzte ausstehende Prüfung, deren Grund und die verstrichene Wartezeit. Eine spätere
erfolgreiche Verbindung ersetzt in der Diagnose einen früheren Socket-Fehler; melden Sie diesen
veralteten Fehler nicht, wenn die Domänenbereitschaft der eigentliche Blocker ist. Bewahren Sie das
ursprüngliche Health-Ergebnis auf und halten Sie abhängige Ausgaben zurück, bis es bestanden ist. Fingieren Sie
niemals Vollständigkeit, spielen Sie keine verpasste Prognose erneut ab und starten Sie einen gesunden
Collector nicht wiederholt neu, um eine Datenfenster-Warnung zu löschen. Beziehen Sie dieselben Bereitschaftsanforderungen
in die Rollback-Verifizierung ein. Wenn die Wiederherstellung der Runtime erfolgreich war, die Datenbereitschaft
jedoch noch aussteht, melden Sie diese Zustände getrennt und verifizieren Sie die Recovery, bevor Sie den
Wartungsdatensatz schließen.

Das Rollback stellt die Dienst-Eigentümerschaft, die Konfiguration und die beibehaltene Runtime wieder her. Es muss zunächst nachweisen, dass der neue Owner und seine Anwendungsprozesse gestoppt wurden. Behalten Sie neu geschriebene Logs, Replikationsbestätigungen und Anwendungsdaten bei: Stellen Sie keinen SQLite-Snapshot aus der Zeit vor dem Übergang darüber wieder her. Bewahren Sie die Runtime- und Ausführungsjournale des fehlgeschlagenen Übergangs zur Diagnose auf.

Die Remote-Anwendungsbereitstellung erkennt ein etabliertes, versiegeltes verwaltetes Backend anhand seiner ausgewählten Runtime, seines nativen Guardian-Elternprozesses und seiner getrennten Owner-/Backend-cgroups. Eine veraltete Auswahl oder ein nicht passender Prozess wird abgelehnt. Der gekoppelte `fleet upgrade`-Workflow lehnt einen unabhängig überwachten Knoten ab, bevor irgendeine Anwendung gestoppt oder neu gebunden wird. Verwenden Sie `fleet rollout` für registrierte Remote-verwaltete Backends und `backend upgrade <sealed-runtime>/packages/0/dist` für den lokalen Supervisor. Behalten Sie Framework-Bundles bei, die noch von Anwendungen referenziert werden.

## Prüfsummen-Metadaten für bestehende Migrationen {#checksum-metadata-on-existing-migrations}

Das Hinzufügen einer deklarierten Prüfsumme zu einer bestehenden prozeduralen Migration ändert deren Schema-Operation nicht. Die gemeinsame Kompatibilitätsprüfung, die bei der Kaltauswahl und beim Backend-Austausch verwendet wird, lässt diese Änderung nur zu, wenn alle Migrationsdateien und -ordner unverändert sind und die ausführbare Syntax der Registry nach dem Entfernen dieser literalen Prüfsummen-Eigenschaften identisch ist. Namen, Reihenfolge, importierte `up`/`down`-Bindings und SQL-Migrationsreferenzen müssen unverändert bleiben. Dynamische Einträge, geänderte Rümpfe, Hooks, zusätzliche Anweisungen sowie das Ersetzen einer bereits deklarierten Prüfsumme werden abgelehnt. Die Prüfung parst die Registries, ohne sie zu importieren oder Migrationscode auszuführen.

Ein älterer Guardian vergleicht die vollständige Registry noch Byte für Byte. Die Kandidaten-CLI erläutert diese Einschränkung, bevor irgendetwas geleert (drained) wird. Nutzen Sie den [bestehenden Guardian-Übergang](#updating-the-guardian), um einen Guardian mit `migrationChecksumMetadata: 1` zu installieren, wobei das ausgewählte Backend, der Execution Owner und die Anwendungsprozesse beibehalten werden. Wiederholen Sie anschließend `backend upgrade --check` und den geprüften Backend-Übergang. Dies erfordert keinen Austausch des Owners; andere Fähigkeitsänderungen des Owners bleiben ein separater Wartungsvorgang.

Durch diese Kompatibilitätsprüfung werden keine Zeilen der Migrationshistorie umgeschrieben oder übernommen. Historische Null-Prüfsummen bleiben unbekannt, einschließlich ihrer ursprünglichen Ausführungszeiten. Ein Rollback auf eine ältere Registry kann Prüfsummen-Deklarationen entfernen, löscht jedoch niemals aufgezeichnete Prüfsummen aus der Datenbank. Diese ältere Runtime ist möglicherweise nicht in der Lage, diese Deklarationen zu verifizieren; sie darf nicht als neuer Integritätsnachweis ausgewiesen werden. Geändertes SQL oder ein geändertes Schema erfordert weiterhin den separaten Schema-Plan weiter unten.

## Kompatible Schema-Erweiterung {#compatible-schema-expansion}

Schema-Änderungen und Backend-Austausch sind getrennte Vorgänge. `omnitron backend schema prepare` liest die Datenbank des laufenden Masters und speichert einen privaten Plan; `omnitron backend schema apply` wendet diesen Plan an oder setzt ihn unter demselben Kysera-Advisory-Lock wie normale Omnitron-Migrationen fort.

Falls der aktive Launcher älter als diese Befehle ist, rufen Sie den verifizierten Kandidaten direkt auf: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Die bloße Installation eines Artefakts wählt es nicht aus und aktualisiert auch nicht den laufenden Launcher. Nach erfolgreicher Aktivierung des Backends verwendet der stabile Launcher das ausgewählte Release.

Aktivieren Sie vor der Vorbereitung eine Kompatibilitätsbrücke, die das Schema-Erweiterungsprotokoll 1 unterstützt und dabei die bestehende Migrations-Registry beibehält. Aktualisieren Sie bei unabhängigen Diensten den Guardian auf ein Release, das Schema-Pläne versteht. Beide Schritte erhalten den Execution Owner und die Anwendungsprozesse. Ein Legacy-Backend ohne das Kompatibilitätsprotokoll wird abgelehnt.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Die Vorbereitung installiert den versiegelten Kandidaten, ohne ihn als Backend auszuwählen oder auszuführen. Ab Omnitron 0.4.13 nutzt sie dieselbe aktuelle Eigentumsprüfung (Ownership Review) wie die Backend-Übergabe: Ein bekanntes, lokal gehaltenes Backup darf während der Datenbankinspektion weiterlaufen. Diese Prüfung bricht weder das Backup ab, noch zertifiziert sie die Wiederherstellung. Das Anwenden des Schemas erfordert weiterhin ein aktuelles Idle-Recovery-Zertifikat; durch die Vorbereitung allein wird kein DDL autorisiert. Der Plan identifiziert beide vollständigen Runtime-Hashes, die Instanz, die tatsächliche PostgreSQL-Datenbank und Schema-Identität, unveränderte Migrationsrümpfe, die geordnete Registry, exakte neue Prüfsummen, die aktuelle Historie sowie den beibehaltenen Owner. Er enthält kein Datenbankpasswort. Es qualifizieren sich ausschließlich Migrationen, die in der geprüften Richtlinie des Kandidaten explizit als abwärtskompatible Erweiterungen deklariert sind. Ein neuer Dateiname allein reicht nicht aus. Die veröffentlichte 0.4.13-Richtlinie umfasst Replikationsquittungs-Ergebnisse, Metrik-Historien, Cluster-Leases und nullable Pipeline-Admission-Datensätze. Jeder Kandidat deklariert seine unterstützten Erweiterungen in `schema-expansion-policy.ts`. Ein Runtime-Rollback behält additive Spalten und deren Daten bei. Es darf keine destruktive Down-Migration ausführen, um geprüfte Anfragen oder die Wiederherstellungshistorie zu löschen. Qualifizieren Sie die beibehaltene Rollback-Runtime gegen das erweiterte Schema und dessen öffentliche DTO-Projektion.

Die Anwendung überprüft die Live-Instanz und die Auswahl erneut. Sie veröffentlicht die exakte Kompatibilitätsquittung dauerhaft, **bevor** DDL ausgeführt wird, und prüft die Historie anschließend erneut auf der gesperrten Verbindung von Kysera. Die Erfassung von Datenbank-Locks ist auf fünf Sekunden pro Lock und einzelne Anweisungen auf sechzig Sekunden begrenzt; eine blockierte Datenbank führt zu einem Fehler, nicht zu einem unbegrenzten Warten auf das Schema. Eine Unterbrechung des Koordinators kann einen genehmigten Plan hinterlassen: Führen Sie denselben `apply`-Befehl erneut aus. Bereits festgeschriebene Ergänzungen werden anhand ihrer aufgezeichneten Prüfsummen erkannt und nicht erneut abgespielt. Unabhängige Änderungen an der Historie, Drift, fehlende Definitionen oder eine andere Datenbank stoppen den Vorgang.

Das Daemon-Journal speichert neue Inhaltsprüfsummen nun über die nullable Prüfsummen-Spalte von Kysera. Bestehende Namen, Zeitstempel und unbekannte Legacy-Prüfsummen bleiben unverändert; dies testiert alten Quellcode nicht rückwirkend. Eine schreibgeschützte Inspektion legt die Spalte niemals an. Während des Migrations-Setups fügt Kysera sie hinzu, während es seinen bestehenden Lock hält. Die bereitgestellte Journal- und Lock-Identität bleibt erhalten.

Eine Kompatibilitäts-Runtime akzeptiert zukünftige Migrationshistorie nur dann, wenn eine private Quittung zu ihrem eigenen unveränderlichen Artefakt, den ursprünglichen Migrationsrümpfen, der Datenbankidentität und jeder beobachteten zukünftigen Prüfsumme passt. Dies unterstützt auch einen Kaltneustart, nachdem eine Migration festgeschrieben wurde, der Koordinator jedoch beendet wurde, bevor er den Plan als abgeschlossen markieren konnte. Unbekannte oder prüfsummenlose zukünftige Zeilen werden abgelehnt. Eine Kompatibilitäts-Runtime kann keine Migrationen zurückrollen, die ihr nicht gehören.

In Builds, die `d52ccdde` enthalten, fügt die Warnung **Linux storage degraded** die PostgreSQL-Migration `018_host_storage_alert` auf dem Master und die Migration `002_host_storage_alert` auf SQLite-Nodes hinzu. Betreiben Sie vor der Erweiterung ein kompatibles Backend, das lokal erzeugte Warnungen von Ereignissen unterscheiden kann, die von einem authentifizierten Node empfangen wurden. Omnitron verifiziert den beibehaltenen Writer und den exakten Migrationsrumpf. Ein früheres Ereignis, dessen Herkunft nicht festgestellt werden kann, verbleibt als unverifiziert in der Historie. Der Master bindet das neue Schema in seiner lokalen Quittung an beide versiegelten Runtimes. Ein SQLite-Node wendet seine Migration beim Start an und kann mit intakter lokaler Historie zu diesem kompatiblen Backend zurückkehren. [Host-Speicherdiagnose](./diagnostics.md#host-storage-health)

Um zur beibehaltenen Brücke zurückzukehren, verwenden Sie `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Das Schema bleibt erweitert. Sowohl Upgrade als auch Rollback validieren den angewendeten Plan und die Datenbank erneut; `--schema-plan` ist keine allgemeine Kompatibilitäts-Übersteuerung. Bewahren Sie den Plan, die Quittung, den Quittungsindex sowie beide versiegelten Releases auf, solange ein Rollback weiterhin erforderlich bleibt.

Ab Omnitron 0.4.13 kann eine gestoppte verwaltete Instanz eine installierte Runtime mithilfe derselben angewendeten Nachweise auswählen:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Die Datenbank wird über die private verwaltete Umgebung inspiziert. Das ursprüngliche Rollback-Binary bleibt angeheftet; ein korrigierter Kandidat muss den vollständigen Master- und Node-Migrationsbaum des Ziels beibehalten. Veröffentlichte Genehmigung, Datenbankidentität, Registry-Reihenfolge, Prüfsummen und Historie werden erneut validiert. Die Inspektion verwendet schreibgeschützte PostgreSQL-Sitzungen. Damit sind weder DDL noch eine neue Genehmigung impliziert. Die normale Anforderung gestoppter Dienste und die Infrastrukturprüfung gelten weiterhin. Andere persistierte Formate, wie etwa ein geprüftes unbekanntes Backup, können ein älteres Backend unabhängig davon verbieten, selbst wenn dessen SQL-Schema kompatibel ist.

Nach einem Rollback auf Anwendungsebene ist das additive Schema möglicherweise bereits festgeschrieben. Für einen korrigierten Kandidaten mit **identischen Migrationsdefinitionen** bereiten Sie eine neue Bindung aus dem beibehaltenen, angewendeten Plan vor:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Die Vorbereitung verifiziert die ursprünglichen versiegelten Runtimes, die Datenbankidentität, die Registry-Reihenfolge, die Migrationsrümpfe, die Prüfsummen und die vollständige Ausführungshistorie. Sie behält die ursprüngliche Baseline bei; unbekannte Legacy-Prüfsummen bleiben unbekannt. Das Anwenden der neuen Bindung belegt denselben Migrations-Lock und führt kein DDL aus, wenn die geprüfte Erweiterung bereits abgeschlossen ist. Ein unvollendeter Plan muss zuerst fortgesetzt werden; eine neue Migration, eine geänderte Historie oder eine fremde Rollback-Runtime wird abgelehnt. Der ursprüngliche Plan und die Quittung bleiben für Audit und Rollback verfügbar.

Dieser Workflow deckt derzeit Master-PostgreSQL-Erweiterungen ab. Lokale Node-SQLite-Übergänge, destruktive Schema-Änderungen, Reihenfolgeänderungen und Bearbeitungen an bereitgestellten Migrationsrümpfen erfordern ein separates Rollout. Kein öffentlicher Console-Endpunkt kann Schema-Pläne oder lokale Artefakte ausführen.

## Guardian aktualisieren {#updating-the-guardian}

`omnitron backend guardian` verwaltet den Guardian unabhängig von der Backend-Auswahl und dem Execution Owner. Für unterstützte Benutzerdienste und qualifizierte Linux-Systemdienste mit Root-Eigentümerschaft speichert `omnitron backend guardian prepare` einen Plan und `omnitron backend guardian apply` wendet ihn an oder setzt ihn fort:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Übergeben Sie an `guardian prepare` das versiegelte Runtime-Stammverzeichnis, nicht dessen Unterverzeichnis `packages/0/dist`. Dieses kompilierte Verzeichnis dient als Eingabe für `backend upgrade`; das Guardian-Installationsprogramm löst seine eigenen Dateien aus dem Runtime-Manifest auf. Ein überprüfter Rollback verwendet das jeweils protokollierte Artefakt jeder Rolle, wenn sich diese Releases unterscheiden.

Verwenden Sie eine Management-Runtime, die `--check` bereitstellt. Sie liest den vorbereiteten Plan und überprüft das ausgewählte Backend, den Owner, das Inventar, ausstehende Operationen, die native Unit und die Linux-Stopp-Grenze erneut, ohne den Übergang zu starten. Prüfen Sie vor der Freigabe `phase: prepared` und `checked: true`. Ein abgeschlossener Plan gibt seinen früheren Beleg mit `checked: false` zurück, was keine erneute Bereitschaftsprüfung darstellt. Beim Anwenden werden die Prüfungen unter dem Installations-Lease erneut ausgeführt.

Nachdem Sie die aktuellen Nachweise geprüft haben, wenden Sie denselben Plan separat an.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Wenn der installierte Launcher älter ist als diese Befehle, rufen Sie die `node`-Programmdatei des Kandidaten und `packages/0/dist/cli/omnitron.js` direkt auf. Die Vorbereitung überprüft und installiert die versiegelte Management-Runtime, protokolliert die geladene Unit-Datei sowie die aktuellen Owner- und Anwendungsidentitäten und speichert einen privaten Plan. Sie stoppt keine Dienste. Der Datensatz enthält die ursprüngliche Überwachungskonfiguration und Unit für die Wiederherstellung; veröffentlichen Sie dessen Inhalt nicht.

Das aktive Backend stellt seinen öffentlichen Socket-Pfad über seinen authentifizierten privaten Steuerungsdienst bereit. Das Lesen dieser Konfiguration erfordert kein Wiederherstellungszertifikat. Mit `backupHandoffProtocol: 1` protokolliert der Plan außerdem genau die lokal gehaltenen Backup-Versuche, die der Übergang abbrechen darf. Die Vorbereitung und `--check` prüfen diese Operationen lediglich. Wiederherstellungen (Restores), unbekannte Ergebnisse und Operationen ohne bestätigte lokale Eigentümerschaft bleiben Blocker.

Beim Anwenden werden die geprüften Referenzen an das reguläre Backend-Handoff übergeben. Ein bereits abgeschlossener Versuch wird ohne erneute Ausführung berücksichtigt; ein neuer oder geänderter aktiver Versuch erfordert einen neuen Plan. Nach dem Leerlaufenlassen der freigegebenen Backups erhält das Backend seinen strikten Checkpoint und protokolliert eine Aktivierungsabsicht. Erst dann stoppt Omnitron den nativen OS-Job des Guardians, ersetzt dessen Unit und private Konfiguration und startet den neuen Guardian. Das bestehende Backend-Release wird mit einer neuen Controller-Epoche wiederhergestellt. Der Owner und die Anwendungsprozesse verbleiben in ihrem separaten Job. CLI- und Console-Anfragen pausieren, während die Backend-Steuerung wiederhergestellt wird.

Wenn die Antwort der Vorbereitung verloren geht, bleibt der Plan im Zustand `preparing`. Die Fortsetzung desselben Plans muss sein ursprüngliches Controller-Ticket berücksichtigen; eine unbestätigte Vorbereitung wird niemals wiederholt und aus einer fehlenden Antwort wird niemals auf Erfolg geschlossen.

Ein Pool kann einen Worker recyceln, während ein Plan auf die Prüfung wartet. Wenn die schreibgeschützte Prüfung vor der Außerbetriebnahme ein geändertes Inventar ablehnt, erstellen Sie einen neuen Plan und prüfen Sie dessen neue PID- und Inventarnachweise. Bewahren Sie den alten Beleg auf. Eine Änderung nach Beginn des Übergangs erfordert eine Überprüfung der ursprünglichen Phase und des ursprünglichen Checkpoints.

Der Plan ist fortsetzbar: Führen Sie nach einer Unterbrechung des Koordinators denselben `apply`-Befehl erneut aus. Er lehnt geänderte Units, einen anderen Owner, ein geändertes Anwendungsinventar oder eine widersprüchliche Aktivierung ab. Ein abgeschlossener Plan gibt seinen ursprünglichen Beleg zurück, ohne einen weiteren Prozess zu starten; verwenden Sie `omnitron backend status` für den aktuellen Zustand. Um zu einem vorherigen Guardian zurückzukehren, bereiten Sie einen neuen Plan für dessen aufbewahrte versiegelte Runtime vor. Es wird keine Datenbankmigration durchgeführt, und die Kompatibilitätsprüfungen für Backend-Kandidaten bleiben wirksam.

Der Austausch des Guardians unterstützt Benutzerdienste unter launchd/systemd sowie Linux-Systemdienste mit Root-Eigentümerschaft und einer geladenen, unabhängig stoppbaren Unit. Im Systembereich prüft die Vorbereitung die installierte Unit, ihre Programmdatei, die Stopp-Propagierung, Hooks und Drop-ins. Beim Anwenden werden diese Eigenschaften erneut geprüft und das Konto, die Umgebung sowie das Arbeitsverzeichnis der Unit beibehalten. Bereiten Sie für Installationen, die vor dem abgesicherten Fleet-Handoff entstanden sind, einen separaten Guardian-Plan vor und prüfen Sie ihn. Die Aktualisierung der Runtime des Execution Owners erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Unter Linux darf die gesamte Guardian-cgroup ausschließlich den protokollierten Guardian und das protokollierte Backend enthalten, ohne belegte untergeordnete Gruppen. Eine Ablehnung meldet die relative Gruppe sowie erwartete/beobachtete PIDs getrennt von einem eingefrorenen oder mehrdeutigen Gruppenzustand. Eine Zustandsprüfung kann kurzzeitig einen weiteren Prozess in der Stammgruppe starten. Während der Vorbereitung kann Omnitron bis zu 1,5 Sekunden zwischen vollständigen Prüfungen warten, wenn beide ursprünglichen Prozesse vorhanden sind. Es verifiziert dieselben Prozesslebensdauern und akzeptiert den Plan erst, nachdem der zusätzliche Prozess beendet wurde. Besteht die Ablehnung weiterhin, untersuchen Sie die gemeldeten PIDs. Ein fehlender Prozess, eine belegte untergeordnete Gruppe oder ein mehrdeutiger Gruppenzustand führt zum Fehlschlagen der Prüfung. Überprüfung und Anwendung prüfen den aktuellen Bereich sofort, einschließlich der Prüfung vor dem Stoppen der Unit.

Der Kernel definiert `cgroup.procs` als ungeordnete Prozessmenge und kann eine PID während eines Lesevorgangs wiederholen. Der Reader normalisiert die Reihenfolge sowie wiederholte Einträge und behält dabei die strikte Ablehnung zusätzlicher oder fehlender Prozesse bei. Prozesslebensdauern, Programmdatei-Identitäten und cgroup-Zugehörigkeit werden unabhängig voneinander zweimal geprüft; die Normalisierung setzt diese Prüfungen nicht außer Kraft. Siehe das [Linux cgroup v2-Interface](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Der Recovery-Checkpoint-Monitor wiederholt einen ausgelasteten Snapshot einmalig nach 250 ms. Dies vermeidet das wiederholte Abtasten eines kurzen Metrik-Drains in derselben Phase einer gemeinsamen Fünf-Sekunden-Periode. Ein ausgelasteter Owner wird niemals zertifiziert: Controller-Generation, laufende Operationen und Eigentümer-Revision müssen weiterhin übereinstimmen. Ein dauerhaft ausgelasteter Zustand bleibt `pending`, und das Stoppen des Monitors bricht den geplanten Wiederholungsversuch ab.

## Grenzen beim Herunterfahren des Owners {#owner-shutdown-boundaries}

Ein Owner-Update ist ein vom Backend-Handoff getrennter Wartungsvorgang. Fahren Sie Anwendungen über den privaten Owner-Steuerungsdienst kontrolliert herunter (Drain), verifizieren Sie, dass deren PIDs beendet wurden, fordern Sie ein geordnetes Herunterfahren des Owners an und warten Sie auf den dauerhaften sauberen Beleg, bevor Sie den nativen Dienst entladen oder ersetzen. Eine Zeitüberschreitung stellt einen fehlgeschlagenen Übergang dar; starten Sie keinen zweiten Owner und fahren Sie nicht mit dem nächsten Host fort.

Neue systemd-Owner-Units verwenden `SendSIGKILL=no`, während ihre cgroup und `Restart=no` beibehalten werden. Eine Stopp-Zeitüberschreitung hinterlässt ungelöste Prozesse für eine explizite Wiederherstellung; sie berechtigt nicht zu einem erzwungenen Beenden (Kill). Bestehende installierte Units behalten ihre alten Einstellungen bis zu einer geprüften Unit-Aktualisierung bei. launchd behält sein endliches OS-Timeout bei: Schließen Sie das private geordnete Herunterfahren ab, bevor Sie den Job entladen, anstatt ein unendliches System-Shutdown-Timeout zu konfigurieren.

Der Owner protokolliert die Phasen des Herunterfahrens (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Fehler beim Stoppen von Anwendungen überspringen nicht den abschließenden Beendigungsversuch des Prozessmanagers. Jeder fehlgeschlagene Schritt beim Stoppen einer Anwendung, beim Manager-Drain, bei der Beendigung oder bei der Persistierung verhindert einen sauberen Beleg; wiederholte Shutdown-Aufrufe behalten dieses fehlgeschlagene Ergebnis bei. Native PID-Lebensdauern und leere Prozessgruppen müssen weiterhin unabhängig verifiziert werden. Das öffentliche `stopAll` der Anwendung lässt den Manager nutzbar; nur der Owner/Lifecycle führt sein endgültiges Herunterfahren durch. Bewahren Sie einen unsauberen Beleg und das native Journal auf. Die Wiederherstellung erfordert Nachweise über die protokollierte Owner-Lebensdauer, das gestoppte Anwendungsinventar und leere OS-Prozessgruppen; das bloße Ändern eines Belegs ist niemals ein Nachweis. Bewahren Sie diese Nachweise und den ursprünglichen Beleg auf, wenn Sie eine explizite Bereinigung (Reconciliation) protokollieren.

Die explizite Absturz-Bereinigung (Crash Reconciliation) unterstützt launchd unter macOS und systemd-Systemdienste unter Linux. Die CLI versiegelt die native Beobachtung vor einem separat freigegebenen Drain und überprüft sie anschließend erneut, bevor sie eine einmalig verwendbare Bestätigung ausstellt. Die Vorbereitung erfordert den Nachweis, dass alle protokollierten vorherigen Owner-Identitäten nicht mehr existieren und kein aktiver Owner-Socket vorhanden ist. Ein verbleibendes Backend/ein verbleibender Guardian und dessen Socket verbleiben im versiegelten Inventar; sie verhindern nicht das Vorbereiten eines prüfbaren Plans. Sie müssen vor der Bestätigung zusammen mit allen protokollierten Anwendungsprozessen und Sockets gestoppt werden. Die Vorbereitung autorisiert niemals einen Drain und startet keinen neuen Owner. Der Ersatz-Owner prüft dieselben Nachweise unter einer Kernel-Sperre mit vererbtem Deskriptor (`lockf` unter macOS, `flock` unter Linux). Nach dem Beenden des Hilfsprozesses bleibt die Sperre durch Node gehalten; der Prozesstod gibt sie frei, ohne dass veraltete Sperrdateien gelöscht werden müssen. Der ursprüngliche unsaubere Beleg bleibt intakt, und ein dauerhafter Verbrauchsdatensatz verhindert ein erneutes Einspielen (Replay) bei unterbrochener Veröffentlichung der Bestätigung.

macOS-Nachweise binden die launchd-Domäne und Boot-Session-UUID, PID-Erstellungsidentitäten, beobachtete Nachfolgeprozesse, beibehaltene Prozessgruppen sowie Unix-Sockets im Ausführungsverzeichnis. Dies schließt Nicht-Node-Worker ein. Die Host- und Prozesslebensdauer-Fences teilen sich die stabile `kern.bootsessionuuid`; eine Änderung des Legacy-Textes von `kern.boottime` ist niemals ein Nachweis für einen Neustart. Ein unsauberer Legacy-Beleg wird aufbewahrt und kann nur durch eine explizite versiegelte Bereinigung an die aktuelle UUID gebunden werden. Saubere Legacy-Shutdown-Belege bleiben für den regulären Start gültig; die Log-Zusammenführung behält nicht vergleichbare aktive Legacy-Writer bei. Prozess-Erstellungszeiten werden in UTC über einen einzigen gemeinsamen Identitätsvertrag für Log-Wiederherstellung, native Owner-Nachweise und Rollout-Koordination erfasst. Eine Legacy-Identität in Ortszeit bleibt mehrdeutig, solange ihre PID lebt; eine Änderung der Zeitzone des Beobachters kann weder den Prozesstod nachweisen noch einen Update-Fence freigeben. Neue macOS-Wiederherstellungspläne verwenden Protokoll 2, sodass ältere Wiederherstellungswerkzeuge diese ablehnen, anstatt die UTC-Identität fehlzuinterpretieren. Verwenden Sie für einen solchen Plan das aktuelle Wiederherstellungswerkzeug und den aktuellen Owner; ein Legacy-Owner erfordert ein separat geprüftes kompatibles Wiederherstellungsverfahren. Rollout-Journale behalten ein Null-Feld für die Legacy-Erstellungszeit neben der kanonischen Lebensdauer bei, sodass ältere Backends bei einem Rollback konservativ einen aktiven Writer beibehalten. Anders als Linux-cgroups können Prozessgruppen keinen unprotokollierten Prozess aufdecken, der sich vor der Beobachtung abgekoppelt und einen neuen Elternprozess erhalten hat. Stellen Sie die vollständige protokollierte Kohorte bereit und prüfen Sie den Drain unabhängig; unvollständige native Beobachtungen verweigern die Wiederherstellung. Die Wiederherstellung sendet niemals Signale an Prozesse und übernimmt niemals deren Handles. Siehe das [CLI-Wiederherstellungsverfahren](./cli.md#recover-after-an-execution-owner-crash).

## Log-Routing des Owners ändern {#changing-owner-log-routing}

Eine von aktuellem Omnitron erzeugte launchd-Unit behält strukturiertes stdout zusammen mit stderr bei; systemd verwendet das native Journal. Siehe [Owner- und Supervisor-Journale](./observability.md#owner-and-supervisor-journals) für Pfade und Aufbewahrungsgrenzen. Zuvor erzeugte launchd-Units können noch `StandardOutPath=/dev/null` enthalten.

Behalten Sie bei einer reinen Logging-Korrektur exakt die Owner-Runtime, die Node-Programmdatei, die Argumente, die Umgebung und die Neustartrichtlinie bei. Sichern Sie die installierte Unit und ändern Sie nur deren stdout-Ziel. Bereiten Sie den Rollback vor dem Entladen des Jobs vor: Das bloße Ändern einer plist auf der Festplatte repariert das stdout des laufenden Owners nicht. Stoppen Sie das Backend und den Owner geordnet, verifizieren Sie den sauberen Shutdown-Beleg des Owners, laden Sie den korrigierten Job neu und stellen Sie anschließend das Backend und das exakte Anwendungsinventar wieder her. Bestätigen Sie, dass neue JSON-Datensätze und stderr das Ziel erreichen. Wenn der Start oder der Anwendungszustand fehlschlägt, stoppen Sie die Kandidaten-Jobs geordnet und laden Sie die gespeicherte Unit mit derselben fixierten Runtime neu. Bewahren Sie Datenbanken und Experimentdaten auf; stellen Sie keinen veralteten Datenbank-Snapshot über neue Schreibvorgänge wieder her. Ein unsicheres Herunterfahren des Owners erfordert eine Bereinigung (Reconciliation), keinen automatischen zweiten Owner.

## Langlebige RPC-Clients {#long-lived-rpc-clients}

Das Backend stellt nach einem unterbrochenen privaten Socket zudem die Verbindung zum residenten Execution Owner wieder her. Jede Verbindung prüft Eigentümerschaft und Berechtigungen des Sockets erneut und verifiziert anschließend die Identität des Owners, bevor vorgehaltene Event-Cursor, Bestätigungen oder Mutationen gesendet werden. Ein anderer Owner wird niemals automatisch übernommen. Das Observation-Polling verwendet einen eigenen Transport mit einer Request-Frist von vier Sekunden; eine langsame Monitoring-Anfrage kann weder verwaiste Polls ansammeln noch eine lang laufende Anwendungsoperation unterbrechen. Ein Bestätigungsfehler löst eine andere Diagnosemeldung aus als ein Observation-Fehler. Beide werden aufgelöst, sobald die jeweilige Operation erfolgreich abgeschlossen wurde.

Gleichzeitige Observation-Anfragen teilen sich dieselbe ausstehende Operation. Die Aktivierung von Replay wartet auf diese Operation – einschließlich Persistierung und Bestätigung –, statt vorzeitig zurückzukehren, weil bereits ein periodischer Poll läuft. Ein fehlgeschlagener Schreibvorgang oder eine fehlgeschlagene Bestätigung hinterlässt dennoch Einträge im Owner-Journal und löst die Zustellungsdiagnose aus; der Abschluss einer Observation allein ist kein Beleg für eine dauerhafte Zustellung.

Die von `createDaemonClient()` zurückgegebenen Clients sowie der Fleet-TCP-Client verbinden sich beim nächsten Aufruf nach einem Verbindungsabbruch des Backends erneut. Mit `client.service(name)` bezogene Service-Handles bleiben nutzbar: Jeder Aufruf löst den Service über die aktuelle Verbindung auf. Netron bleibt weiterhin für Discovery, Serialisierung, Remote-Properties und Stream-Transport zuständig.

Wiederholte oder gleichzeitige Aufrufe von `Netron.connect(address)` teilen sich auf dieser Instanz einen einzigen persistenten Peer. Ein expliziter Austausch bricht einen obsoleten geplanten Reconnect ab. Getrennte Principals oder unabhängig verwaltete Verbindungen erfordern separate Netron-Instanzen mit eindeutigen IDs.

Handshakes des binären Transports haben eine begrenzte Lebensdauer. Ein Disconnect weist eine unvollständige Verbindung sofort zurück; das Stoppen von Netron bricht ausstehende Handshakes und Reconnect-Timer ab. Ein verspäteter Disconnect einer vorherigen Verbindung kann keinen Ersatz-Peer mit derselben Identität entfernen.

Ein bereits gesendeter Aufruf wird bei einem Verbindungsabbruch sofort mit `TransportLostError` einschließlich seiner `pendingPacketId` abgelehnt. Dies ist ein unbekanntes Ergebnis und kein Request-Timeout. **Er wird niemals automatisch erneut abgespielt:** Eine fehlende Antwort beweist nicht, dass eine Mutation nicht festgeschrieben wurde. Prüfen Sie die Operations-ID oder den aktuellen Zustand, bevor Sie entscheiden, ob ein erneuter Versand erfolgen soll. Live-Streams und Referenzen, die der alten Verbindung gehörten, müssen von ihrem Consumer neu geöffnet werden.

Während eines geordneten Handoffs erhalten neue Anfragen und Tasks eine explizite `SHUTTING_DOWN`-Ablehnung, während bereits angenommene Arbeit abgearbeitet wird. Ein erzwungener Verbindungsabbruch kann weiterhin dazu führen, dass eine Antwort nicht verfügbar ist. Die Zustellung persistierter Logs und Metriken folgt einem eigenen Protokoll: Journale/Outboxen behalten die ursprünglichen IDs bei, bis ein Datenbank-Commit bestätigt ist, sodass verlorene Bestätigungen sicher erneut abgespielt werden können. Siehe [Erfassung, Persistenz und Replay](./observability.md#capture-persistence-and-replay). Allgemeine RPC-Aufrufe, Live-Streams und beliebige Event-Handler erhalten durch einen Transport-Reconnect keine dauerhafte Zustellung.

Aktualisieren Sie langlebige Consumer auf diesen Client, bevor Sie sich auf einen Backend-Austausch verlassen. Ein Update des Backends kann keinen Client-Code ersetzen, der bereits in einem anderen Prozess geladen ist; ältere Consumer, die einen rohen Service-Proxy vorhalten, benötigen einen separaten, kontrollierten Neustart mit der aktualisierten Abhängigkeit. Fixieren Sie diese Abhängigkeit unabhängig vom Backend, insbesondere bei Anwendungen mit registrierten Runtime-Integritätsprüfungen.

## Kurzlebige Socket-Probes {#short-lived-socket-probes}

Titan PM prüft alte Unix-Socket-Dateien, bevor eine Entfernung in Betracht gezogen wird. Eine aktive Verbindung bleibt bis zur ersten Server-Begrüßung, bis EOF oder bis zu einer begrenzten Frist von 250 ms geöffnet; nur ein explizites `ECONNREFUSED` auf einem alten, nicht mehr zugeordneten Pfad erlaubt die Entfernung. Dadurch wird verhindert, dass die Verbindung unmittelbar bevor eine beibehaltene Anwendung während des Backend-Starts ihre Begrüßung sendet geschlossen wird.

Netron bricht zudem eine noch nicht gesendete Begrüßung ab, wenn die Verbindung geschlossen wird, und beobachtet das Ergebnis des Schreibvorgangs. Ein erwartetes Schließen vor dem Handshake ist ein Debug-Ereignis; ein Schreibfehler auf einer offenen Verbindung ist ein Fehler mit `connectionId`, Transport und `phase: handshake`. Unterdrücken Sie nicht pauschal alle Transport-Schreibfehler: Ein fehlgeschlagener Anwendungs-RPC erfordert eine eigene Zustellungsbewertung.

## Unterbrochene Operation {#interrupted-operation}

Prüfen Sie die Fehlermeldung des ursprünglichen Befehls und das private Ausführungsverzeichnis, bevor Sie Maßnahmen ergreifen. Geben Sie Checkpoint-Inhalte niemals aus und veröffentlichen Sie sie nicht: Sie enthalten aufgelöste Konfigurationen und Umgebungsvariablen.

| Zustand | Maßnahme |
| --- | --- |
| Schreibgeschützter Status wird benötigt, während der öffentliche RPC nicht erreichbar ist | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` meldet Phase, `previousAdoptionChecked` und `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` oder `unconfirmed`), ohne den Zustand zu verändern |
| Vorbereitet, ursprüngliches Backend wurde noch nicht abgelöst | `omnitron backend abort /absolute/private/handoff-ID.json` setzt es fort |
| Backend abgelöst oder Kandidat fehlgeschlagen; kein Backend läuft mehr | `omnitron backend recover /absolute/private/handoff-ID.json` stellt das vorherige Artefakt mit einer neuen Epoche wieder her |
| Nachfolger ist bereit, aber die Veröffentlichung der Auswahl wurde unterbrochen | `backend recover` validiert dessen Artefakt, Owner, Epoche und Inventar und bestätigt anschließend diesen bestehenden Prozess |
| Verwalteter macOS-Benutzer-`prepared`-Hold, nachdem die wiederhergestellte Quelle `ready` gemeldet und beendet wurde | `omnitron --json backend recover --certified-source --check`, danach `--review <sha256>`, um den unbestätigten Hold zu archivieren und die Fortsetzung mit demselben Release zu autorisieren |
| Backend-Marker gehört zu einem nicht zugehörigen laufenden Prozess oder zum ursprünglichen aktiven Backend | Die Wiederherstellung verweigert die Übernahme; prüfen Sie den Prozess oder brechen Sie eine Vorbereitung ab, die noch nicht abgelöst wurde |
| Owner beendet, Inventar geändert oder Checkpoint ist veraltet | Die automatische Wiederherstellung wird verweigert; gleichen Sie den tatsächlichen Anwendungszustand ab, bevor Sie Wartungsarbeiten planen |
| Journal-Commit ist ungewiss | Die Wiederherstellung liest den dauerhaften Grant, bevor eine weitere Epoche vorbereitet wird |

Wiederherstellungs-Checkpoints beschreiben einen bestimmten Austauschvorgang und kein fortlaufend aktualisiertes Backup des Projektzustands. Nach davon unabhängigen Konfigurations- oder Anwendungsänderungen dürfen sie nicht erneut abgespielt werden.

Bei verwalteten macOS-Benutzerinstallationen, bei denen das vorherige Backend beendet wurde, während der Owner im Zustand `prepared` verblieb, erfordert die Prepared-Source-Wiederherstellung einen Ersatz-Guardian, der `preparedSourceRecoveryProtocol: 1` signalisiert. Der Guardian-Austausch verifiziert zwischen `bootout` und `bootstrap` sowohl die beendete PID als auch die entladene launchd-Überwachung und zeichnet vor `bootstrap` `started` auf, sodass das Fortsetzen eines unterbrochenen Schritts niemals doppelte `bootout`- oder `bootstrap`-Aufrufe absetzt. Bei einem dauerhaften Hold storniert der Guardian ausschließlich genau das ursprüngliche, noch nicht festgeschriebene Ticket und fordert mit seiner persistierten `controllerId` genau ein Ersatzticket an, anstatt eine verlorene Bestätigung erneut zu versuchen.

Bei der Verifizierung wiederhergestellter Infrastruktur im Rahmen eines `preparedSource`-Handoffs darf eine eingefrorene, abgelaufene Docker-Health-Probe (`exitCode: -1`) nur dann durch eine spätere erfolgreiche Probe (`exitCode: 0`) ersetzt werden, wenn Container-ID, `startedAt` und der Zustand „running/healthy“ identisch sind und die Zeitstempel streng fortschreiten. `omnitron backend
installation --recovery` trennt Umgebungsprüfungen von Writer-Prüfungen und meldet exakte `stateMismatch`-Kategorien (`readiness`, `probe-identity`, `probe-time`, `state` oder `missing`). Während einer `--certified-source`-Fortsetzung ist eine Worker-Pool-Rotation nur zulässig, wenn Anwendungszugehörigkeit, Generationen, Watches und Worker-Anzahlen übereinstimmen und die Übernahme der nativen Infrastruktur erneut verifiziert wird.

## Diagnose und Zugriff {#diagnostics-and-access}

`omnitron status --json` enthält `execution`; `omnitron backend status --json` meldet Owner-PID/Identität, Controller-Epoche, Phase, Observation-Alter und Blocker. Fehlt die Verbindung zum Owner, ist der Anwendungszustand unbekannt. Das Backend schließt aus einem Ausfall des Steuerkanals nicht darauf, dass Anwendungen gestoppt wurden. `execution.connection` meldet `connected`, `unavailable` oder `owner-changed`, den Zeitstempel der letzten erfolgreichen Observation sowie einen konkreten Fehler. Eine Observation, die älter als fünf Sekunden ist, gilt bereits als nicht verfügbar, noch bevor eine fehlgeschlagene Anfrage zurückkehrt. `omnitron backend status` nutzt den unabhängigen Control-Status-Endpunkt, falls das Anwendungsinventar nicht gelesen werden kann. Console Settings → General zeigt dieselben Verbindungsinformationen und die PID des Independent-Supervision-Guardians an; die Statusleiste kennzeichnet beibehaltene Anwendungszahlen als veraltet und prüft die Erreichbarkeit des Backends unabhängig.

Wenn sowohl der Owner als auch das Backend `df0cf685` enthalten, tauschen reguläre Status-Polls und Handoff-Prüfungen Prozessidentitäten, Health-Status und Event-Cursor aus. Eine Anfrage nach der jüngsten Ausgabe einer Anwendung liest deren Tail bei Bedarf. Während eines Rolling Upgrades verwendet ein älterer Peer weiterhin das vollständige Inventar. Der reguläre Befehl `omnitron logs` liest weiterhin erfasste Einträge einschließlich der vorgehaltenen Historie.

Der begrenzte Live-Observation-Puffer des Owners hält 10.000 Events vor. Er ist kein dauerhaftes Log-Archiv. Aktualisierte Owner-/Backend-Paare erfassen vollständige Anwendungseinträge in einem privaten SQLite-Journal und bestätigen exakte IDs und Inhalte erst nach dem Datenbank-Commit und der Dateiprojektion. `capture: legacy-owner` kennzeichnet den älteren flüchtigen Pfad, dessen Live-Log-Nachrichten auf 4.096 Zeichen abgeschnitten werden können; ein reines Backend-Update kann dies nicht beheben. Unbestätigte Live-Observations können nach einem Austausch erneut abgespielt werden, und ein Pufferüberlauf bleibt als sichtbare Diagnosemeldung bestehen. Verwenden Sie den [Ingestionsstatus](./observability.md#interpreting-diagnostics) und Replikationsbelege, um die dauerhafte Zustellung unabhängig vom Live-Puffer zu bewerten.

Menschliche Viewer-, Operator- und Administratorrollen sowie die explizite Mesh-Observer-Identität können den Backend-Status lesen. Die Aktivierung eines Artefakts erfordert den lokalen Administrator-Unix-Socket. HTTP-Administratoren können diese private Steueradresse nicht abrufen. Netron setzt die Methodenrichtlinie für die Identität des Aufrufers durch. Die lokale CLI verwendet die vom Betriebssystem autorisierte Administratoridentität auf dem Unix-Socket. Die Console nutzt das angemeldete Konto über HTTP und WebSocket. Pfade zu ausführbaren Artefakten werden ausschließlich über die lokale administrative Schnittstelle akzeptiert.

Die lokale Anwendungstopologie verbleibt im Owner. Öffentliche Backend-Transporte verbinden sich über ein Update hinweg neu. Direkte externe Consumer von Anwendungsdiensten, die auf dem früheren Netron-Transport des Daemons bereitgestellt wurden, werden nicht automatisch an den Owner weitergeleitet; validieren Sie diese Integrationen, bevor Sie die residente Ausführung aktivieren.

`OMNITRON_HOME=/absolute/instance` wählt ein isoliertes Daemon-Zustandsverzeichnis für Tests oder eine separat konfigurierte Instanz aus. Console-Container besitzen einen instanzspezifischen Namen und ein Eigentümer-Label; die Standardinstanz behält `omnitron-nginx` bei. Ein Legacy-Container muss seine Eigentümerschaft über seinen Konfigurations-Mount nachweisen, bevor er ersetzt oder gestoppt werden kann. Das Herunterfahren einer Instanz ohne aktivierte Console entfernt niemals einen Console-Container. Anwendungspfade und Stack-Infrastruktur werden nicht neu zugeordnet; getrennte Listener und eine eigene Infrastrukturkonfiguration sind weiterhin erforderlich. Ändern Sie nicht die `HOME`-Variable der Shell, um einen Daemon zu isolieren.

## Eine Flotte verwalteter Backends aktualisieren {#upgrade-a-fleet-of-managed-backends}

Ein eigenständiger Controller kann ein Omnitron-Backend auf bis zu 128 registrierte entfernte Linux-Server mit unabhängiger systemd-Überwachung verteilen und dort aktivieren. Alle Zielsysteme müssen über einen gepinnten SSH-Hostschlüssel, einen fehlerfreien Execution Owner und einen Guardian verfügen, der `kernelHandoff@1` ankündigt. Der Controller aktualisiert die Server in der angeforderten Reihenfolge und verifiziert jede Übergabe, bevor er den nächsten Server zur Aktivierung kontaktiert. Anwendungsprozesse verbleiben bei ihrem bestehenden Owner.

Die Flottenplanung führt auf jedem Node das reguläre `backend upgrade --check` des Kandidaten aus. CLI, Console und ein lokales Upgrade verwenden daher dieselben Owner-Verträge, denselben attestierten Datenbankbereich und dieselben Regeln zur Migrationskompatibilität. Ein eigenständiger Worker prüft seine SQLite-Registry; ein Controller oder ein registrierter Worker prüft zusätzlich die PostgreSQL-Registry. Kompatible Prüfsummen-Metadaten setzen einen Guardian voraus, der diese verifizieren kann. Tatsächliche Schemaänderungen erfordern weiterhin den separaten Datenbankübergang; die Flotte wendet keine Migrationen an und umgeht keine Ablehnung durch einen Guardian. Der Supervisor validiert den Kandidaten und die Live-Identitäten bei der Anwendung des geprüften Plans erneut.

Bei einem älteren Guardian sollten Sie dessen Übergang vor dem Wartungsfenster auf nativem Linux qualifizieren. Führen Sie die Repository-Fixture auf einem isolierten nativen Host aus oder nutzen Sie den Workflow **Qualify a managed backend handoff** mit den vollständigen Serving- und Kandidaten-Commits sowie der exakten Ziel-Node-Version. Für die Qualifizierung aus verifizierten lokalen Quellen sind weder eine Veröffentlichung auf GitHub noch auf npm erforderlich. Das Ergebnis muss die exakt getesteten Artefakte und Runtime-Rollen ausweisen; ein reiner Container-Test qualifiziert keine native Dienstüberwachung. Der Test startet eine Anwendung, ersetzt den Guardian, verifiziert die Owner-Identität und durchläuft ein Backend-Update sowie ein Rollback, während Anwendungsanfragen und Logs geprüft werden.
Das vollständige native Szenario aktualisiert zuerst den Guardian und verifiziert anschließend unter diesem Guardian den Backend-Austausch sowie das Rollback, die Absturzwiederherstellung und das Guardian-Rollback bei einem unterbrochenen Koordinator. Das separate `--backend-only`-Szenario behält den ursprünglichen Guardian bewusst bei und qualifiziert nur diesen enger gefassten Vorgang.

Dieselbe native Fixture qualifiziert mit `--owner-roundtrip` auch den Austausch eines Execution Owners. Sie verifiziert, dass der geprüfte Footprint exakt die zugehörige private Zähleranwendung und keine eigenen Container enthält, und nutzt anschließend den regulären, an den Digest gebundenen Stack-Stopp. Derselbe Vorgang funktioniert mit dem beibehaltenen alten Backend und dem Kandidaten; diese Fixture qualifiziert nicht die separate Erweiterung zur Infrastruktur-Beibehaltung. Sie bestätigt das saubere Herunterfahren des alten Owners, wählt den Kandidaten über die öffentliche CLI aus und startet eindeutige Test-Betriebssystemdienste neu. Der Stack muss bis zu einem expliziten Start gestoppt bleiben. Die Fixture wiederholt diese Sequenz für das Rollback, vergleicht das bestehende Migrationsjournal exakt und prüft, ob jeder aufgezeichnete Testprozess beendet wurde. Das Producer-Journal wird über beide Owner-Wechsel hinweg mit den dauerhaften SQLite-Log-Zeilen abgeglichen: Zeitstempel und mehrzeilige Texte müssen ohne Verluste oder Duplikate übereinstimmen. Jeder private Linux-Owner-/Guardian-Dienst ist einschließlich seiner Kindprozesse auf 2 GiB Arbeitsspeicher, eine CPU und 128 Tasks begrenzt.
Dieses Szenario erfordert in einer realen Installation eine Anwendungspause; eine erfolgreiche Backend-Übergabe qualifiziert keinen Owner-Austausch.

Der Execution Owner, der Guardian und das aktive Backend können drei unterschiedliche Runtimes verwenden. Betrachten Sie jede Rolle unabhängig und qualifizieren Sie die exakte Kombination mit `--initial-guardian` und `--initial-backend`; bei Nichtangabe verwenden beide standardmäßig das Owner-Artefakt. Ein Rollback stellt jede ursprüngliche Rolle wieder her. Beispielsweise aus dem Repository-Stammverzeichnis:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Um einen Entwicklungs-Stack und ein gepinntes Anwendungs-Release durch denselben Owner-Austausch zu testen, fügen Sie dem Befehl `--application-sdk <installed-package>` und `--application-sdk-commit <full-sha>` hinzu. Entnehmen Sie den SHA dem geprüften Anwendungs-Release. Vor dem Erstellen der Dienste verifiziert die Fixture den Namen des installierten Pakets, den sauberen Build-Stempel und den Commit. Das Ergebnis protokolliert den Commit des Anwendungs-Frameworks zusammen mit dem Commit und dem Artefakt-Hash des Execution Owners. Dies unterstützt ein unabhängig vom Controller veröffentlichtes Anwendungs-SDK.

Verwenden Sie versiegelte Einweg-Artefakte, die für den Host und seine exakte Node-Version erstellt wurden. Die Fixture nutzt private Anwendungsdaten und eindeutige launchd-/systemd-Jobs. Unter Linux ist die Berechtigung zum Erstellen der isolierten Systemdienste erforderlich. Die native GitHub-Qualifizierung umfasst den Owner-Austausch und das Rollback mit der ausgewählten vorherigen Version und der Kandidatenversion; bei einem separat versionierten Serving Owner muss die exakte Rollenkombination dennoch vor der Aktivierung geprüft werden.

Für ein Projekt, das einen MASTER-Controller benötigt, verwenden Sie dieselbe Fixture mit `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Dies ist ein separater Modus gegenüber `--owner-roundtrip` und `--backend-only`. Die JSON-Datei muss eine reguläre Datei im eigenen Besitz mit den Rechten 0600 sein und explizite Werte für `port` und `httpPort` enthalten. Bereiten Sie eine separate Loopback-PostgreSQL-Datenbank vor und übergeben Sie deren URL als `OMNITRON_DATABASE_URL`. Das Szenario exportiert `managedMasterScenario(context)`, nutzt `context.createClient()` für öffentliche Dienste, registriert seine Kind-PIDs mit `context.track(...)` und gibt `{ success: true }` erst zurück, nachdem seine Assertions bestanden wurden. Die gemeinsame Fixture verwaltet den nativen Owner-/Guardian-Lebenszyklus und die Bereinigung; das Szenario darf keinen weiteren anonymen Daemon starten oder Migrationen duplizieren. Externe Datenbank-/Store-Fixtures bleiben in der Verantwortung des Aufrufers. Ein expliziter Unix-`DOCKER_HOST` wird an die native Runtime weitergeleitet, wobei konkurrierende Docker-Context-/TLS-Selektoren bereinigt werden.

Die Betriebssystem-Unit-Dateien der Fixture werden exklusiv erstellt und anhand von Identität, Inhalt und Berechtigungen nachverfolgt. Ein geprüfter Guardian-Plan autorisiert ausschließlich seinen exakten Ersatz; die Bereinigung verweigert eine ausgetauschte Datei. Dies schützt unbeteiligte Dienste selbst dann, wenn die Einrichtung oder der Übergang unterbrochen wird. Hierbei handelt es sich um isolierte Qualifizierungswerkzeuge, nicht um einen alternativen Aktivierungspfad für die Produktion.

Eine fehlgeschlagene Verfügbarkeitsprüfung erfasst ihre Übergangsphase, getrennte HTTP- und Owner-RPC-Ergebnisse sowie -Dauern, zurückgegebene Prozessidentitäten und die Event-Loop-Verzögerung des Beobachters. Prüfen Sie `availability-probe-failed` in der Ausführungsausgabe sowie `probe-failures.jsonl` im beibehaltenen Fixture-Verzeichnis. Die Anwendung meldet außerdem langsame Schreibvorgänge der erwarteten Log-Nachweise der Fixture. `availability-final` und die beibehaltene `availability-summary.json` bewahren die Probe-Zählwerte selbst dann, wenn eine spätere Phase fehlschlägt. Der unterbrochene Koordinator speichert sein stdout, stderr und den abschließenden Fehler in `coordinator-result.json`; sein Checkpoint-Budget von 180 Sekunden umfasst die vollständige Artefaktverifizierung. Ein Fehler eines Kindprozesses wird sofort gemeldet und nicht als Bereitschaftsprüfung wiederholt. Die Fristen für HTTP- und RPC-Probes bleiben unverändert. Ein Verfügbarkeitsfehler weist die Qualifizierung auch dann zurück, wenn die Lebenszyklusübergänge erfolgreich sind; die vollständige Log-Aufbewahrung ist eine separate Prüfung.
Verwenden Sie für die einmalige Installation das [Verfahren für den Guardian-Übergang](#updating-the-guardian). Die Flottenübergabe beginnt erst, nachdem der Guardian das Protokoll unterstützt. Die erste Management-Runtime muss über einen separat qualifizierten nativen Pfad installiert werden, anstatt einen älteren Guardian aufzufordern, eine nicht unterstützte Flottenübergabe durchzuführen.

### Den Batch auf dem Controller veröffentlichen {#publish-the-batch-to-the-controller}

Erstellen und qualifizieren Sie denselben sauberen Git-Commit für jede unterschiedliche Linux-Architektur und exakte Node-Version in der Flotte. Importieren Sie die versiegelten Verzeichnisse unter dem Daemon-Konto des Controllers. Eine Release-Pipeline kann diesen Schritt einmal pro Variante ausführen. Mehrere Server können denselben Build wiederverwenden.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Der private Katalog erfasst den Quell-Commit, die Zielplattform und Node-Version, die SHA-256-Prüfsumme der Runtime, die SHA-256-Prüfsumme des komprimierten Archivs sowie die Byte-Anzahl. Ein wiederholter Import desselben Builds ist unbedenklich. Eine abweichende Runtime für denselben Commit und dasselbe Ziel erfordert die Behebung der Build-Abweichung. Der Publisher kann fremde Architekturen aufnehmen, ohne das enthaltene Node-Binary auszuführen. Nur der lokale Publisher kann Dateisystempfade übergeben.

Der empfangende Node validiert Archiveinträge vor dem Entpacken und stellt die Berechtigungen jeder validierten regulären Datei wieder her, bevor der versiegelte Runtime-Hash verifiziert wird. Ausführungsbits bleiben identisch, selbst wenn der Dienst `umask 077` verwendet; der Empfänger ändert die prozessweite Maske nicht. Spezielle Modus-Bits, für Gruppe oder Andere beschreibbare Einträge, Links außerhalb der validierten Archivstruktur sowie Eigentümerwechsel werden abgelehnt. Die Verteilung ändert weder die ausgewählte Runtime noch startet sie ein Backend.

### Verteilen, prüfen und aktivieren {#distribute-review-and-activate}

Für ein Canary-Deployment gefolgt von der Produktion ersetzen Sie die Platzhalter durch den tatsächlichen 40-stelligen Commit und die registrierten Node-Namen. Ohne Node-Argumente wählt der Controller alle registrierten entfernten Nodes in alphabetischer Namensreihenfolge aus. Der lokale Controller verfügt über sein eigenes Übergabeverfahren.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Für einen qualifizierten Batch in einem geplanten Wartungsfenster können Verteilung, Qualifizierung und Aktivierung mit einem einzigen Befehl angefordert werden.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Mit `--stage` ordnet der Controller jede aktive Runtime exakt einer Katalogvariante zu, überträgt sie über die registrierte SSH-Verbindung und weist die empfangende Installation an, sie zu verifizieren und zu speichern. Das Staging behält die aktive Auswahl bei. Lassen Sie `--stage` weg, um Builds zu prüfen, die bereits über `omnitron backend install <runtime>` installiert wurden. Ein einziges blockiertes Zielsystem verhindert die Aktivierung des gesamten Plans. Ein erfolgreicher Plan erfasst das exakte Rollback-Artefakt, den Kandidaten, die aktuelle Auswahlrevision, die Backend-PID, den Owner und das Anwendungsinventar. Zudem bindet er den effektiven Konfigurations-Digest sowie die exakten Backup-Operations-IDs und -Revisionen. CLI und Console zeigen diese Abbruchberechtigungen vor der Anwendung an; abgeschlossene Backup-Archive bleiben erhalten.

Öffnen Sie in der Console **Nodes → Managed backend updates → Plan update**. Wählen Sie einen Katalog-Commit und selektieren Sie die Server in Canary-Reihenfolge oder wählen Sie explizit **All registered remote nodes**. Eine leere Auswahl autorisiert nicht die gesamte Flotte. Aktivieren Sie **Stage from controller catalog**, falls eine Verteilung erforderlich ist. Prüfen Sie die Ergebnisse pro Server und wählen Sie **Apply reviewed plan**. Die Nodes-URL `?rollout=<plan-id>` und `fleet rollout status <plan-id>` verweisen auf denselben persistierten Vorgang. CLI und Console zeigen den Gesamtstatus des Batches sowie das Ergebnis jedes Zielsystems an. Wenn die Vorbereitung blockiert ist, prüfen Sie das betroffene Ziel in der Console oder dessen `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Der Grund beschreibt die fehlgeschlagene Prüfung. Meldet der Guardian beispielsweise einen laufenden Vorgang, prüfen Sie diesen Vorgang, bevor Sie einen neuen Plan vorbereiten. Der ursprüngliche Beleg bleibt unter seiner ID verfügbar.

Das erweiterte Panel für Workspace-Quell-Bundles meldet einen separaten Legacy-Vorgang.
Nach jeder erfolgreichen Übergabe prüft der Controller die Anwendungsbereitschaft sowie die Owner-Identität und fährt mit dem nächsten Server fort. Wenn Ihr Abnahmeverfahren außerdem erfordert, dass ein Replikations-Watermark voranschreitet, eine öffentliche Transaktion erfolgreich abgeschlossen wird oder ein Operator das Ergebnis prüft, verwenden Sie einen eigenen Plan für den Canary. Schließen Sie diese Prüfung ab, bevor Sie einen zweiten Plan für die verbleibenden Server einreichen. Administrative Sitzungen können ein Rollout vorbereiten, starten und abgleichen. Lesezugriff ermöglicht es Operatoren und Betrachtern, den Fortschritt zu verfolgen. Jeder Server-Vorgang prüft die Berechtigung des initiierenden Administrators erneut.

Eine reguläre Pool-Rotation kann nach der Qualifizierung eine PID oder einen Inventar-Digest ändern. Wenn die Verteilung noch nicht begonnen hat, erstellen Sie einen neuen Plan und prüfen Sie die neuen Identitäten. Bewahren Sie den ursprünglichen Beleg für das Audit auf. Eine Ablehnung wegen veralteter Daten ist kein Beleg dafür, dass eine Aktivierung stattgefunden hat oder ein Rollback ausgeführt wurde. Nach Beginn der Verteilung prüfen Sie die ursprüngliche ID. Verfolgen Sie einen noch laufenden Vorgang und klären Sie ein ungesichertes Ergebnis ab, bevor Sie einen weiteren Plan erstellen.

Die automatische Wiederherstellung folgt der nachgewiesenen Controller-Berechtigung des Nachfolgers und behält die geprüfte Konfiguration bei. Ihre Abbruchliste ist leer: Ein Rollback kann keine Backups abbrechen, die nach der ursprünglichen Prüfung gestartet wurden. Ein neuer aktiver Versuch muss abgeschlossen sein, bevor das Rollback vollständig ablaufen kann. Historische Pläne ohne geprüfte Backup-Zulassung bleiben lesbar, können aber nicht aktiviert werden; bereiten Sie einen neuen Plan für das aktuelle Protokoll vor.

### Einen akzeptierten Node zurücksetzen {#reverse-an-accepted-node}

Setzen Sie ein erfolgreich akzeptiertes, fehlerfreies Ziel mit einer neuen Plan-ID zurück. Benennen Sie genau einen Node und verwenden Sie dessen vorherigen vollständigen Source-Commit. Die beibehaltene Runtime ist bereits installiert, lassen Sie `--stage` daher weg.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Prüfen Sie das JSON vor der Anwendung. Bestätigen Sie, dass genau ein Ziel bereit ist und die Owner-Identität sowie die PID unverändert sind. Sein `previous`-Wert muss mit der akzeptierten Runtime übereinstimmen. Sein `candidate`-Wert muss mit dem vollständigen SHA-256 übereinstimmen, der für diesen Node im Vorwärts-Beleg gespeichert wurde. Das JSON gibt vollständige Hashes aus.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Wenn sich die Bereitschaft verschlechtert hat, stoppen Sie weitere Updates und prüfen Sie Auswahl, Owner und Inventar. Gleichen Sie einen unsicheren Beleg zuerst ab (Reconciliation). Der Abgleich beobachtet das Ergebnis, ohne es rückgängig zu machen. Ein abgelehnter Plan zum Zurücksetzen erfordert ein separat geprüftes, abgeschottetes Wiederherstellungsverfahren.

### Einen Batch verfolgen oder einen unterbrochenen Handoff wiederherstellen {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Die Planung gibt eine ID zurück, während die Qualifizierung weiterläuft. Mit `--apply` wartet die CLI auf die Qualifizierung, bevor sie die geprüfte Identität übermittelt. Verwenden Sie `--json` für die Automatisierung und `--request-id <uuid>`, wenn ein Aufrufer eine idempotente Planung benötigt. Dieselbe ID bindet den angeforderten Commit, die Node-Auswahl und die Staging-Wahl. Wird ein Client nach der Übermittlung geschlossen, verbleibt die akzeptierte Arbeit auf dem Controller.

Bei einem Aktivierungsfehler stoppt der Controller die Zuweisung weiterer Nodes und zeichnet das beobachtete Ergebnis auf. Vor der Zuweisung belässt eine Ablehnung die bestehende Instanz im Betrieb. Ein Ziel mit dem Status `failed` kann eine unveränderte ursprüngliche Runtime, PID und Auswahl-Revision beschreiben. Ein Ziel mit dem Status `rolled-back` erfordert den Nachweis einer Aktivierung mit anschließender Rückkehr zur angehefteten vorherigen Runtime. Allein das Vorhandensein des vorherigen Artefakts beweist noch keinen Rollback.

Ein bestätigter Kandidat mit fehlgeschlagener Bereitschaft kann zurückübergeben werden, wenn der Guardian die Eigentümerschaft weiterhin verifiziert. Zuvor erfolgreiche Nodes behalten ihre akzeptierten Versionen. Ein Batch kann daher den Status `failed` haben, während ein früheres Ziel `succeeded` ist und spätere Ziele nie zugewiesen wurden. CLI und Console bewahren diese Ergebnisse pro Ziel auf, einschließlich des maßgeblichen Abgleichsergebnisses, solange ein Folge-Lesevorgang nicht verfügbar ist.

Ein nach der Zuweisung ausgestellter Beleg mit dem Status `uncertain` blockiert ein neues Rollout, bis ein Abgleich Live-Nachweise prüft. Der Abgleich beobachtet den Node, ohne den Handoff erneut abzuspielen oder eine fehlerhafte Anwendung zu reparieren. Kann die Identität nicht nachgewiesen werden, bleibt der Vorgang unsicher. Erstellen Sie nach der Prüfung eines endgültigen Ergebnisses einen neuen Plan für alle verbleibenden Nodes.

Cluster mit mehreren per Wahl bestimmten Controllern erfordern ein empfängerseitiges Fencing zwischen den Leadern; dieser Workflow lehnt die Zuweisung in dieser Konfiguration ab. Ein Upgrade des Execution-Owners, ein Wechsel der Node-Versionen oder das Anwenden von Schema-Änderungen erfordert jeweils einen separat qualifizierten Übergang. Der lokale Console-Container folgt dem Veröffentlichungsverfahren seines Controllers.

### Erhalt der Service-Unit-Datei {#service-unit-file-preservation}

Die Systemd-Wiederherstellung bewahrt den Eigentümer und die Berechtigungsbits der geprüften Service-Datei, auch unter einer restriktiven Prozess-Umask. Sie schreibt eine exklusive temporäre reguläre Datei, leert die Puffer, prüft die ursprüngliche Identität sowie den Inhalt erneut, ersetzt die Datei dann atomisch und leert die Puffer des zugehörigen Verzeichnisses. Ein Symlink an einem der beiden Pfade oder eine gleichzeitige Änderung führt zur Ablehnung der Ersetzung, anstatt dem Link zu folgen.
