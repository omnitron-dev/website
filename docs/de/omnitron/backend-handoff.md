---
id: "de/omnitron/backend-handoff"
slug: "/de/docs/omnitron/backend-handoff"
title: "Backend-Austausch"
description: "Tauschen Sie eine Control Plane aus, während ein residenter Owner Anwendungsprozesse beibehält."
locale: "de"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d0d6e784b5537060"
---

# Backend-Austausch {#backend-replacement}

Die residente Ausführung trennt das Backend von dem Prozess, dem die Anwendungen gehören. `omnitron backend upgrade` tauscht das Backend aus, während der residente Owner Anwendungs-PIDs, Pools, lokale Topologierouten, Watcher und die Festplatten-Protokollerfassung beibehält. CLI- und Console-Anfragen pausieren während des Austauschs und verbinden sich danach erneut; es handelt sich hierbei nicht um eine unterbrechungsfreie Verfügbarkeit der Control Plane.

Die residente Ausführung ist unter POSIX optional (Opt-in). Sie unterstützt den nicht verwalteten Betrieb sowie getrennte Betriebssystemdienste für den Execution Owner und den Backend Guardian. Ein älteres Single-Service-Layout wird abgelehnt: Das Abtrennen eines Kindprozesses begründet keine unabhängige Service-Eigentümerschaft. Der Austausch des Owners oder seiner Node-Runtime erfordert weiterhin ein Anwendungs-Wartungsfenster.

Für eine visuelle Einführung in Owner, Guardian, Node-Topologie und Console-Terminologie beginnen Sie mit [dem Architekturleitfaden](./architecture.md).

## Aktualisierungsmechanismus wählen {#choose-the-update-mechanism}

| Zweck | Einstiegspunkt | Abgrenzung |
| --- | --- | --- |
| Lokale Supervision, Console und erfasste Stacks aktualisieren | `runtime update prepare` / `apply` | Prüft den vollständigen lokalen Plan und kann die darin aufgeführten Anwendungen neu starten; siehe [lokale Runtime-Updates](./cli.md#local-runtime-updates). |
| Lokales residentes Backend austauschen | `backend upgrade <sealed-dist>` über den lokalen Supervisor | Behält den Owner und die Anwendungsprozesse bei. Die Fleet kann ihren initiierenden Controller nicht aktualisieren. |
| Entfernte verwaltete Backends austauschen | `fleet rollout` oder Console **Nodes → Managed backend updates** | Verwendet versiegelte Builds und eine gemeinsame, dauerhafte Quittung (Receipt) über CLI und Console hinweg. |
| Älteren unabhängigen Guardian initialisieren | Natives `backend guardian prepare` und geprüftes `apply` | Ein separates, qualifiziertes Wartungsfenster vor der Nutzung von `kernelHandoff@1`. Behält das ausgewählte Backend und den Owner bei. |
| Workspace-Bundle eines gekoppelten Hosts austauschen | `fleet upgrade` oder Console **Advanced · workspace source bundle upgrades** | Verwendet den älteren Host-/App-Vertrag und kann Anwendungen neu starten. Unabhängig überwachte Hosts erfordern den Pfad für verwaltete Backends. |

Der erste Übergang von einem gekoppelten Daemon zu einem unabhängigen Owner erfordert weiterhin ein Anwendungs-Wartungsfenster. Weder ein Fleet-Plan noch ein Guardian-Update überträgt die Eigentümerschaft an Anwendungen auf einen neuen Owner-Prozess.

Bei einem lokalen Runtime-Update bleibt der von `prepare` erfasste Gesundheitszustand jeder Anwendung bis einschließlich `apply` und der finalen Abnahme die Mindestanforderung für die Akzeptanz. Ergibt eine erneute Prüfung einen schlechteren Gesundheitszustand, wird das Update vor der Zulassung oder Prozessänderungen abgelehnt und der geprüfte Plan bleibt unverändert erhalten. Ein besserer Gesundheitszustand allein ändert den Prüf-Digest nicht. Prüfungen von Generation, Konfiguration, Runtime-Rolle und Infrastruktur gelten weiterhin; eine Worker-Rotation kann die geprüfte Generation oder das Inventar weiterhin ungültig machen.

Die finale Abnahme umfasst alle Rollen, die Anwendungsbereitschaft, Source-Watches, beibehaltene Starts, die Console und die native Infrastruktur unter einer gemeinsamen Beobachtungsfrist. Eine vorübergehende Startbereitschaft unterscheidet sich von widersprüchlicher Eigentümerschaft und einem unbekannten Ergebnis. Eine abgelaufene oder verlorene Beobachtung bewahrt die unbestätigte Quittung; verwenden Sie `runtime update reconcile <digest>`, um einen vollständig beobachteten aktiven Kandidaten ohne erneuten Neustart abzunehmen. Informationen zur Wiederherstellungsentscheidung und den Befehlen finden Sie unter [Lokale Runtime-Updates](./cli.md#local-runtime-updates).

Die Installation des nativen Dienstes kehrt zurück, bevor der Backend-RPC bereit ist. Während der geprüften Startbeobachtung meldet der JSON-`status` `DAEMON_UNAVAILABLE` sowie eine strukturierte Abwesenheit (`stopped`, `stale`, `silent` oder `unknown`). Die ersten drei bleiben innerhalb der gemeinsamen Frist ausstehend; unbekannte Transportfehler und widersprüchliche Identitäten stoppen die Abnahme. Ein fehlender RPC wird niemals als Erfolg oder als Erlaubnis gewertet, einen weiteren Owner zu starten.

Auf dem aktuellen `main`-Stand übernimmt der Kaltstart die Erstellung der Console über denselben Lifecycle-Service wie explizite CLI-Befehle. Der geprüfte Plan wählt die Ziel-Console für ein Update und exakt die vorherige Console für eine Wiederherstellung aus, auch wenn das temporäre Wiederherstellungs-Backend eine andere Version hat. Eine zuvor deaktivierte Console bleibt deaktiviert. Das Runtime-Update beobachtet dieses Ergebnis, anstatt ein konkurrierendes `webapp start` zu starten. Warme Backend-Übergaben (Handoffs) behalten die laufende Console bei. Wenn die Wiederherstellung Console-Assets aus einem anderen Release benötigt, muss der Kaltstarter `coldConsoleProtocol: 1` ankündigen. Die Wiederherstellung prüft diese Fähigkeit und das beibehaltene Console-Artefakt, bevor der Kandidat gestoppt wird; ein älterer, nicht unterstützter Starter belässt die Quittung und die Prozesse für die Inspektion verfügbar.

Die Wiederherstellung muss auch dann funktionieren, wenn das Backend nie bereit geworden ist. `xec update local-stage` erstellt und installiert eine versiegelte Reparatur-CLI, ohne sie auszuwählen oder ein laufendes Backend vorauszusetzen. Diese CLI kann eine ältere exakte Quittung wiederherstellen, ohne ihre eigene Runtime zu aktivieren. Unter macOS verifiziert ein eng begrenzter Wiederherstellungspfad unabhängig einen leeren, untätigen, nicht beanspruchten Kandidaten-Owner, seinen Guardian, das ausgewählte Artefakt und native Prozessnachweise. Er erfasst diesen ausscheidenden Owner, bevor er dessen Dienste stoppt, und verwendet anschließend die Wiederherstellung des ursprünglichen Plans. Ein aktives Backend, eine laufende Anwendung, ein Worker, ein ausstehender Vorgang oder eine unbekannte Prozessidentität verweigert diesen Pfad. Die Quittung wird niemals manuell bearbeitet, und die regulären Wiederherstellungsprüfungen für laufende Backends bleiben bestehen.

Die Zulassung von Backups bei lokalen Updates folgt der dauerhaften nativen Quittung über den Backend-Austausch und die Wiederherstellung hinweg. Zeitpläne laufen weiter, nachdem eine abschließende Quittung persistiert wurde, ohne dass eine separate Freigabebenachrichtigung erforderlich ist. Unbekannte Backup-Vorgänge behalten ihre Ressourcenansprüche bei; ein abgeschlossenes Runtime-Update löst diese nicht auf.

Stellen Sie sicher, dass das ausführende Update-Werkzeug diesen Vertrag implementiert, und prüfen Sie die unabhängig beobachteten Runtime-Rollen; das bloße Vorbereiten oder Installieren eines Artefakts aktiviert es noch nicht.

## Owner-Kompatibilität {#owner-compatibility}

Ein kompatibler RPC-Envelope impliziert kein kompatibles Lifecycle-Verhalten. Ein versiegeltes Backend deklariert die von ihm benötigten Owner-Verträge; der Owner kündigt die Verträge an, die er implementiert. Der aktuelle Vertrag `stackControl@1` umfasst einen dauerhaften Stack-Intent, Zulassungs-Fences und bestätigte Prozessbeendigung. Stack-Stopp und Startzulassung decken dasselbe vollständige Stack-Präfix ab, einschließlich beibehaltener Anwendungen mit älteren verschachtelten Namen. Watch und Recovery können eine solche Anwendung nicht neu starten, solange ihr übergeordneter Stack gesperrt (fenced) ist.

Der optionale Owner-Vertrag `executionScopes@1` nutzt denselben dauerhaften Mechanismus für `{ project, stack, application? }` wieder. Die privaten Netron-Operationen `inspectExecution`, `stopExecution` und `enableExecution` binden einen Anwendungsstopp an seine Start-Generation und die Revision des übergeordneten Stacks. Ein Kind-Fence überdauert einen Neustart des Owners; das Aktivieren des übergeordneten Elements kann ihn nicht aufheben. Das Fortsetzen des Kindelements erfordert dessen beobachtete Intent-Revision. Die Wiederherstellung installierter Stacks lehnt ein separat gesperrtes Kindelement ab, bevor ein Prozess gestartet wird. Ältere Owner werden abgelehnt, bevor RPC- oder Wiederherstellungszustände geändert werden.

Dieser Vertrag ist ein Owner-Primitiv. Die öffentliche benannte Operation `stop` steuert weiterhin die aktuelle Ausführung, ohne diesen dauerhaften Kind-Fence festzuschreiben; sie darf nicht verwendet werden, um einen Ausschluss nach einer Boot-Wiederherstellung zuzusichern. Es gibt außerdem keinen Console- oder CLI-Selektor, um eine einzelne Anwendung zwischen ihrem Arbeitsverzeichnis (Working Tree) und einem Release umzuschalten. Die Aktivierung erfordert einen Owner-Übergang, unabhängig von einem Backend-Update. Gleichen Sie Kind-Fences vor einem Downgrade des Owners explizit ab: Ein älterer Owner versteht sie nicht.

Der optionale Vertrag `stoppedStackReconciliation@1` ermöglicht es einem expliziten lokalen Stack-Start, den vollständigen Anwendungsgraphen eines gestoppten Stacks abzugleichen, unabhängig davon, ob seine Quelle ein ausgewähltes Release oder die registrierte Entwicklungskonfiguration ist. Der Owner validiert die aktuelle übergeordnete Revision, jede beibehaltene Generation sowie das Fehlen aktiver Prozess-Handles. Er widerruft veraltete Source-Watches und zieht nur Registrierungen zurück, die im ausgewählten Graphen nicht vorhanden sind. Logs, Release-Archive, Infrastruktur und andere Stacks bleiben unberührt. Stopp und Abgleich teilen sich eine gemeinsame In-Flight-Ausführungsgrenze; ein paralleler Start kann den Stack nicht erneut öffnen.

Der Controller schreibt seine bestehende SQLite-Release-Auswahl hinter dem dauerhaften Stopp-Fence fest. Ein fehlgeschlagener Schreibvorgang, eine verlorene Antwort oder ein Watcher-Fehler belässt den Stack zur Inspektion sowie für eine explizite Wiederholung oder ein Rollback gesperrt. Ein automatischer Boot/Resume-Vorgang zieht niemals beibehaltene Registrierungen zurück. Dieser Vertrag ist für das Backend-Handoff optional; ältere Owner unterstützen weiterhin eine unveränderte Stack-Mitgliedschaft und lehnen eine Graph-Änderung ab, bevor der Controller die Auswahl ändert. Die Aktualisierung des Owners selbst erfordert weiterhin ein Anwendungs-Wartungsfenster. Siehe [Anwendungen eines lokalen Stacks ändern](./releases.md#changing-a-local-stacks-applications).

Führen Sie die **CLI des Kandidaten** mit `backend upgrade <sealed-dist> --check` aus, bevor Sie die Aktivierung planen. Dies validiert die Owner-Identität und die Verträge der ausgewählten Instanz, bevor an einen Guardian delegiert oder das Backend geleert (Drain) wird. Die Prüfung läuft vor der Vorbereitung eines Handoffs erneut, und der Kandidat verifiziert seinen Owner unabhängig, bevor er die Kontrolle übernimmt. Ein älterer Owner ohne Fähigkeitsdeklaration kann eine neue Anforderung nicht erfüllen. Eine Versionsabweichung wird ebenfalls abgelehnt; bei einer höheren Versionsnummer wird nicht automatisch Abwärtskompatibilität angenommen.

`backend status --json` stellt `execution.ownerCapabilities` bereit. Ein fehlendes Feld bedeutet, dass das Backend diese Verträge nicht meldet; ein leeres Objekt bedeutet, dass sein Owner keine angekündigt hat. `handoffSupported: true` beschreibt den Übertragungsmechanismus, nicht die Kompatibilität mit jedem zukünftigen Backend. Wenn ein erforderlicher Vertrag fehlt, lassen Sie das aktuelle Backend weiterlaufen und bereiten Sie einen kontrollierten Owner-Übergang mit Anwendungsinventar, Bereitschaftsbudgets und Rollback vor. Umgehen Sie die Ablehnung niemals, indem Sie die aktiven Dateien ersetzen oder eine angekündigte Fähigkeit ändern.

Der Preflight-Check des Kandidaten hat eine Frist von 30 Sekunden. Fehlschläge bewahren einen strukturierten Code `BACKEND_PREFLIGHT_*` mit Runtime-Hash, Kind-PID, verstrichener Zeit, zuletzt gemeldeter Ladephase, Exit-Status und begrenztem Stderr. Das CLI-JSON behält dieselben über Netron übertragenen Fehlerdetails bei. Eine Ladefortschrittsmeldung dient nur der Diagnose: Die Zulassung erfordert weiterhin eine erfolgreiche Protokollantwort. Eine Zeitüberschreitung mit der Phase `not-reported` bedeutet, dass kein gültiger Fortschritt empfangen wurde; sie belegt keine bestimmte Ursache und rechtfertigt nicht die Aktivierung des Kandidaten.

Ein warmes Update erfordert `backendHandoffReviewProtocol: 1` auf dem laufenden Backend und seinem Guardian. `--check --json` gibt eine schreibgeschützte Zulassung zurück, die die Controller-Identität, den Digest der effektiven Konfiguration und die exakten Backup-Versuche enthält. Es kann ein bekanntes eigenes Backup prüfen, während die Wiederherstellung auf `pending` steht; es veröffentlicht kein Bereitschaftszertifikat, bricht keine Arbeit ab und autorisiert keine Außerbetriebnahme. Unbekannte Ergebnisse, Wiederherstellungen und fremde Vorgänge blockieren die Prüfung weiterhin.

Ein eigenständiges `backend upgrade` ist ein unmittelbarer Vorgang: Es holt bei diesem Aufruf eine frische Zulassung ein. Ein separates `--check` ist eine Inspektion, keine gespeicherte Genehmigung. Fleet- und Local-Sync-Pläne behalten ihre geprüfte Zulassung über Aufrufe hinweg bei.

Die Anwendung der Zulassung verwendet die Compare-and-Set-Revisionsprüfungen des Backup-Operationsjournals. Ein abgeschlossener geprüfter Versuch wird ohne erneute Wiedergabe (Replay) beobachtet. Ein neuer Versuch oder eine geänderte aktive Revision erfordert einen neuen Plan. Nach dem Drain friert der Controller seinen Checkpoint ein und vergleicht die Registry, die effektiven Definitionen, die aufgelösten Infrastrukturdeklarationen und nativen IDs, die Ausführungsumgebung, das Owner-Grant und das Anwendungsinventar mit der Prüfung. Der Kandidat prüft die native Infrastruktur vor der Außerbetriebnahme gegen exakt diesen eingefrorenen Checkpoint. Eine verlorene Prepare-Bestätigung wird nicht erneut versucht: Prüfen Sie das ursprüngliche Ticket und den Checkpoint, bevor Sie fortfahren.

## Erster Übergang {#first-transition}

Führen Sie vor der Planung eines Updates `omnitron backend status --json` aus. `mode: coupled` bedeutet, dass das Backend seine Worker direkt besitzt. Diese aktiven Forks und Threads können nicht an einen anderen Elternprozess übertragen werden, ohne ihren Lebenszyklus zu verändern. **Der erste Übergang erfordert einen kontrollierten Neustart der Anwendung.** Der Upgrade-Befehl lehnt einen Legacy-Daemon ab, bevor laufende Vorgänge abgebaut oder Prozesse gestoppt werden.

Bewahren Sie während eines genehmigten Wartungsfensters die aktuelle Konfiguration, die Projektregistrierungen, den laufenden Bestand und den vorherigen Build auf. Führen Sie Folgendes in die bestehende Daemon-Konfiguration ein; ersetzen Sie dabei nicht deren Authentifizierungs- oder Zugriffseinstellungen:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Das Verzeichnis muss dem Daemon-Benutzer gehören, den Modus `0700` besitzen und kurz genug für Unix-Socket-Pfade sein (der längste generierte Socket-Pfad muss innerhalb von 100 Bytes liegen). Checkpoints und Sockets verwenden `0600`. Die Konfiguration muss serialisierbar sein; ausführbare Hooks gehören in die Bootstrap-Module der Anwendung.

Starten Sie mit einem versiegelten Backend-Artefakt und überprüfen Sie den Zustand (Health) der Anwendung, die Bereitschaft (Readiness), die Child-PIDs, die Pool-Zugehörigkeit sowie die Integrität der registrierten Runtime. Bootstrap-Worker einer Anwendung verwenden den jeweils installierten Omnitron-Adapter und die Titan-Instanz der Anwendung, wodurch die DI-Identität unabhängig vom Abhängigkeitsbaum des Backends erhalten bleibt. Ein inkompatibler oder fehlender Adapter wird mit einer expliziten Fehlermeldung abgelehnt.

## Build und Versiegelung {#build-and-seal}

Führen Sie Build und Tests in einem separaten Checkout- oder Staging-Verzeichnis durch. Bauen Sie Abhängigkeiten niemals unterhalb einer laufenden Anwendung neu. Der Quellbaum muss sauber sein und das Backend muss eine gültige `BUILD.json` enthalten.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Der Freezer kopiert die installierte Runtime-Abhängigkeitshülle sowie das aktuelle Node-Executable in einen neuen Verzeichnisbaum, der dem Instanzkonto gehört, schreibt Paketverknüpfungen innerhalb des Artefakts um und erfasst Datei-Hashes in `RUNTIME.json`. Er führt weder Installationsskripte noch Paket-Upgrades oder Netzwerkoperationen aus. Optionale Argumente im Format `package=compiled-package-directory` wählen explizit gebaute Workspace-Pakete aus; deren Versionen müssen mit dem installierten Abhängigkeitsgraphen übereinstimmen. Bewahren Sie das aktuell versiegelte Artefakt für ein Rollback auf. Wenn das Paket die Console enthält, muss deren vollständige Ausgabe unter `webapp/dist/index.html` vorliegen; ein unvollständiges `webapp`-Verzeichnis wird abgelehnt. Headless-Pakete lassen dieses Verzeichnis weg. Binden Sie das Frontend vor dem Versiegeln ein, statt ein installiertes Artefakt nachträglich zu ändern.

Verwenden Sie beim Starten dieses Releases das Node-Executable und die CLI des Artefakts:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Dauerhafte Installation und Kaltstart {#permanent-installation-and-cold-start}

`backend upgrade` installiert sowohl den Kandidaten als auch das Rollback-Artefakt in den dauerhaften Speicher der Instanz, bevor das Backend abgebaut wird. Jedes Verzeichnis wird über seinen vollständigen SHA-256-Hash unter `$OMNITRON_HOME/runtime/releases/` adressiert. Beim Kopieren wird niemals ein laufendes Release verschoben oder überschrieben. Das kopierte Node-Executable, das Backend und die Abhängigkeitshülle werden vor der Veröffentlichung und Ausführung erneut validiert; ein bereits vorhandenes Verzeichnis mit abweichendem Inhalt wird abgelehnt.

Der Start-Selektor wird transaktional in `runtime/state.db` gespeichert, wobei der bestehende Daemon-Statusspeicher mit vollständiger SQLite-Dauerhaftigkeit genutzt wird. Er protokolliert das aktuelle Release, das vorherige Release, die Selektor-Revision sowie ein separat gepinntes Launcher-Release. Ein exklusives Installations-Lease verhindert gleichzeitige Upgrades oder Selektor-Änderungen; das Lease eines abgestürzten Installers kann wiederhergestellt werden. Der Kaltstart teilt sich dieses Lease, bis der Daemon initialisiert ist, und schließt so die Race-Condition zwischen Versionsauswahl und PID-Datei.

Verwenden Sie nach dem ersten erfolgreichen Upgrade den stabilen Einstiegspunkt:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Für ein anderes `OMNITRON_HOME` befindet sich der Launcher im Verzeichnis `runtime/bin` der jeweiligen Instanz und behält den Instanzpfad bei. Er folgt dem ausgewählten Release und verwendet das eigene Node dieses Releases. Auch die regulären Startpfade im Hintergrund- (Detached) und Vordergrundbetrieb berücksichtigen den Selektor. Ein fehlendes, verändertes oder inkompatibles ausgewähltes Artefakt führt zu einem Fehler – niemals zu einem impliziten Fallback auf einen Quell-Checkout.

Der Start im Vordergrund gibt das Installations-Lease nach der Initialisierung frei, während der Daemon-Prozess weiterläuft. Ein Launcher, der an die ausgewählte Runtime weiterleitet, wartet auf diesen Prozess und übernimmt dessen Exit-Status. Die native CLI-Qualifizierung deckt den Detached-Start, den installierten Vordergrundstart sowie die Weiterleitung aus einer anderen Runtime ab, einschließlich des Herunterfahrens per RPC und eines erneuten Aufrufs gegen einen bereits laufenden Daemon.

Um eine Installation vorzubereiten, während das Backend und der Execution Owner gestoppt sind:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` kopiert und verifiziert ausschließlich. `select` verweigert die Ausführung bei einem laufenden Backend oder Owner, einer unvollständigen Aktivierung sowie einem inkompatiblen Migrationsübergang. Verwenden Sie `upgrade` für eine laufende residente Installation. Die Auswahl eines Releases spielt keinen alten Handoff-Checkpoint erneut ab: Ein normaler Kaltstart liest die aktuelle Projekt-Registry und Konfiguration. Ein aktiver Owner mit bestehenden Anwendungen erfordert weiterhin eine validierte Wiederherstellung anstelle eines Abgleichs beim Start.

Die Aktivierungsabsicht wird vor dem Rückzug (Retirement) dauerhaft gespeichert; der Selektor führt den Commit erst nach erfolgreichen Prüfungen der öffentlichen Bereitschaft und der Anwendungsidentitäten aus. Wenn der Koordinator abstürzt oder die Veröffentlichung fehlschlägt, blockiert die unvollständige Aktivierung den Kaltstart. `backend recover` kann einen bereits bereiten Nachfolger verifizieren und bestätigen, ohne einen zweiten Controller zu starten; andernfalls stellt es das verifizierte Rollback wieder her, nachdem nachgewiesen wurde, dass das Backend nicht mehr läuft und der Bestand des Owners unverändert ist. Administrative Diagnose- und Wiederherstellungsfunktionen bleiben in diesem Zustand über den stabilen Launcher zugänglich. Nach einer erfolgreichen Aktivierung wird das bewährte Management-Release zum Recovery-Bootstrap; ein fehlgeschlagener Kandidat kann es nicht ersetzen. Ein späteres Legacy-Rollback behält dieses funktionsfähige Management-Release bei.

`execution/active-backend.json` bleibt ein diagnostischer Beleg. Die Installationsdatenbank dient als Start-Selektor. Es erfolgt keine automatische Löschung von Releases: Behalten Sie das ausgewählte Release, das Rollback- und das Launcher-Release sowie jedes Artefakt bei, das noch von einem Owner oder einer Anwendung verwendet wird. Insbesondere verschiebt die Installation eines dauerhaften Backends einen bereits laufenden Owner nicht aus seinem ursprünglichen Artefakt.

## Backend ersetzen {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` validiert sowohl das Kandidaten- als auch das Rollback-Artefakt, ohne Anfragen abzubauen. Die Aktivierung wiederholt die Validierung vor dem Rückzug. Geänderte Datenbank-Migrationsdateien werden standardmäßig abgelehnt. Eine kompatible Erweiterung des Master-Schemas erfordert den unten beschriebenen separaten, exakten Plan. Ein Austausch prüft vor dem Öffnen des öffentlichen Ingress zudem das bestehende Migrationsjournal über den gemeinsamen Kysera-Runner von Omnitron. Ausstehende, geänderte oder nicht genehmigte unbekannte Migrationen verweigern die Bereitschaft; diese Prüfung legt niemals einen Verlauf an und wendet keine Migrationen an. Legacy-Einträge ohne Prüfsummen bleiben durch `omnitron migrate verify --daemon` explizit unverifiziert. Das separate Anwenden einer Migration umgeht die Artefakt-Kompatibilitätsprüfung nicht.

Der Austausch erfolgt über die folgenden Stufen:

1. Aktive SSH-Sitzungen, Dateiübertragungen, Pipelines und Release-Builds ablehnen. Bereits angenommene RPC-Aufrufe, Property-Operationen, Netron-Tasks und den Infrastruktur-Abgleich bis zum Abschluss ihrer Antworten abbauen.
2. Kandidaten- und Rollback-Artefakte verifizieren und installieren; native Container-Identität und -Spezifikationen validieren. Projekt-Eigentümerschaft, Retry-Backoff, Monitoring-Konfiguration und Anwendungsidentitäten in einem privaten Checkpoint erfassen.
3. Metrik-Abfrage (Polling) und Alert-Auswertung pausieren. Die Erfassung aller bereits angeforderten Child-Samples abschließen und den angenommenen Batch persistieren. Abwarten, bis bereits laufende Alert-Aufgaben abgeschlossen sind. Sobald diese Schritte erfolgreich waren, die neue Controller-Berechtigung (Grant) erfassen, bevor die erste Mutation zugelassen wird. Der Owner prüft die Epoche bei Schreibvorgängen und Bestätigungen.
4. Nur die Backend-Dienste beenden. Der Owner führt die Anwendungen weiter aus und erfasst weiterhin Logs.
5. Den Kandidaten starten und die bestehende Infrastruktur übernehmen. Den öffentlichen RPC-Zugriff öffnen und die Metrik-Abfrage wiederaufnehmen, sobald der Kandidat bereit ist.
6. Öffentliche Bereitschaft, Owner-Identität, Epoche, Anwendungs-PIDs, Startzeiten und Neustart-Zähler verifizieren. Erst danach den Rückzug vollständig abschließen.

**Wenn beim Handoff vor dem Rückzug eine Zeitüberschreitung auftritt.** Das aktive Backend nimmt das Polling wieder auf.
Prüfen Sie `omnitron --json backend installation` auf eine unvollständige Aktivierung und
`omnitron --json status` auf die Generationen von Owner und Anwendungen.
`omnitron --json metrics` zeigt den zuletzt festgeschriebenen Schreibvorgang, eingereihte Samples sowie
die Anzahl der in diesem Prozess verworfenen Samples.

Ein aktives Backend auf Basis von `0f4b697b` oder eines Nachfolgers meldet, worauf es
beim Ablauf der 30-Sekunden-Frist gewartet hat. Beispielsweise bezeichnet `child metric sampling` einen
ausstehenden Abruf, `metric storage flush` die Persistierung und
`writing the firing delivery receipt` einen Datenbank-Schreibvorgang nach dem Versand eines
Alerts. `pendingSamples` und `writing` zeigen den Zustand der Metrik-Warteschlange zu diesem Zeitpunkt.
Die Metrik-Persistierung kann abgeschlossen sein, während eine Benachrichtigung noch zugestellt wird.
Ältere Builds meldeten für alle diese Wartezeiten ein einziges allgemeines Metrik-Timeout.

Ein Pool kann einen Worker nach dem Handoff gemäß seiner regulären Recycling-Richtlinie ersetzen. Vergleichen Sie zunächst den zum Zeitpunkt der Übergabe erfassten Bestand. Bei einer späteren PID-Änderung ordnen Sie die Worker-ID im Owner-Log dem jeweiligen Recycling-Grund (zum Beispiel `max_lifetime`) und seinem Exit-Code zu.

Ein fehlgeschlagener Kandidat wird gestoppt und das vorherige Artefakt unter einer neuen Epoche gestartet. Ein Rollback verwendet keine alte Berechtigung wieder. Kann der Nachweis über die Identität oder den Erhalt des Bestands nicht erbracht werden, stoppt die automatische Wiederherstellung, statt auf Verdacht Prozesse zu beenden oder neu zu starten.

Ein Dienst, der vor der Erstellung eines Containers fehlgeschlagen ist, kann seinen Fehlerzustand übertragen, wenn die native Docker-Inspektion bestätigt, dass der Container nicht vorhanden ist. Der Checkpoint verknüpft dieses Fehlen separat mit dem gewünschten Dienst und seinem Fehler; der Kandidat prüft dies erneut und behält den Fehlerzustand bei. Ein nicht erreichbarer Docker-Daemon ist kein Nachweis für das Fehlen. Ein fehlender, zuvor beobachteter Container, eine geänderte Container-Identität oder -Spezifikation sowie ein Legacy-Checkpoint ohne diesen Nachweis führen weiterhin zur Ablehnung der Übergabe. Ein Handoff repariert keine Infrastruktur und macht keinen fehlgeschlagenen Dienst wieder gesund.

### Früheren Mount-Beleg verifizieren {#historical-mounts}

Einige ältere Backends haben Mounts in der von Docker zurückgegebenen Reihenfolge aufgezeichnet.
Während des Handoffs prüft der Kandidat jeden beibehaltenen Container einmal. Wenn der
kanonische Vergleich abweicht, kann der Kandidat den vollständigen
früheren Beleg mit denselben Beobachtungen in ihrer ursprünglichen Reihenfolge vergleichen.
Er darf dabei keine Vergleichsformate über Dienste hinweg mischen oder alternative Reihenfolgen ausprobieren.

Nach einer Übereinstimmung verwendet der Monitor kanonische Vergleiche. Er behält die ursprüngliche
Freigabe für die Wiederherstellung bei und prüft die Ressourcen bei einer Rückkehr erneut. Wenn ein erforderlicher
Nachweis fehlt, wird der Handoff gestoppt. Eine geänderte Gateway-Datei erfordert ein separates
[geprüftes Konfigurationsupdate](./releases.md#prepare-gateway). Ein laufender
Container allein kann nicht belegen, welche Konfiguration seine Worker geladen haben.

## Wiederherstellung nach einem Backend-Absturz {#recovery-after-a-backend-crash}

Ein versiegeltes residentes Backend führt neben dem Owner-Socket ein privates Wiederherstellungsjournal in `execution/recovery.db`. Es verwendet den SQLite-Speicher des Daemons mit `synchronous=FULL` weiter. Bevor die Owner-Buchführung geändert wird, macht es das vorherige Zertifikat dauerhaft ungültig; ein fehlgeschlagener Schreibvorgang lehnt die Mutation ab. Der letzte Snapshot bleibt privat zur Diagnose verfügbar, wird aber niemals als aktuelles Wiederherstellungszertifikat akzeptiert.

Alle fünf Sekunden liest ein ruhiges Backend seinen Owner, seine Projekt-Registry und seine Infrastruktur-Buchführung aus, ohne Ingress zu entleeren, Container bereitzustellen oder Anwendungen zu pausieren. Es veröffentlicht ausschließlich eine stabile Generation ohne unabgeschlossene Ausführungs-Mutation oder Lebenszyklusoperation. Aktive SSH-Sitzungen, Transfers, Pipelines und Builds verhindern eine Zertifizierung. Unveränderte Snapshots werden nicht neu geschrieben. `execution.recovery` meldet `pending`, `ready` oder `unavailable` zusammen mit dem Grund; eine ausstehende Operation ist kein Fehlerzustand der Anwendung.

Führen Sie `omnitron backend recover` ohne Checkpoint aus, um ein abgestürztes Backend anhand seines aktuellen Zertifikats wiederherzustellen. Der Befehl lehnt einen aktiven Controller, eine unabgeschlossene Aktivierung, ein nicht verifiziertes oder abweichendes ausgewähltes Artefakt, eine extern geänderte Projekt-Registry, einen geänderten Owner-/Controller-Grant sowie jede Abweichung im aufgezeichneten Anwendungsinventar ab. Die Infrastrukturübernahme prüft die tatsächlichen Container-Spezifikationen vor der öffentlichen Einsatzbereitschaft. Die Wiederherstellung bezieht einen neuen abgesicherten (fenced) Grant und nutzt denselben validierten Austauschpfad wie ein geplantes Update; sie wiederholt niemals den Anwendungsstart oder Migrationen.

Ein Absturz während einer Mutation kann dazu führen, dass die Wiederherstellung unzertifiziert bleibt. Ein verändertes Prozessinventar, einschließlich eines Anwendungsneustarts nach Erstellung des Zertifikats, erfordert ebenfalls einen Abgleich statt einer automatischen Übernahme. Nutzen Sie den gemeldeten Grund und das private Journal zur Analyse; stoppen Sie keinen laufenden Owner, um die Prüfung bestehen zu lassen. Wird die Wiederherstellung selbst nach der Vorbereitung ihres Grants unterbrochen, zeichnet die Runtime-Installation den expliziten Handoff-Checkpoint für `omnitron backend recover /absolute/private/handoff-ID.json` auf.

Das Journal selbst installiert keinen OS-Supervisor und verspricht keine Wiederherstellung nach einem Owner-/Host-Ausfall. Im nicht verwalteten Modus ist weiterhin ein Operator oder externer Controller erforderlich, der die Wiederherstellung aufruft, nachdem nachgewiesen wurde, dass das Backend nicht mehr läuft.

## Unabhängige OS-Überwachung {#independent-os-supervision}

Bei aktiviertem `executionHost.enabled` schreibt `omnitron service install --prepare` einen prüfbaren Plan unter `runtime/supervision-plan`, ohne Prozesse zu stoppen oder OS-Dienste zu laden. Der Plan enthält die private Runtime-Konfiguration sowie beide Dienstdefinitionen. Bei einem laufenden Backend erfordert die Vorbereitung dessen aktuelles Recovery-Zertifikat und übernimmt die Umgebung aus diesem Prozess. Sie wartet bis zu 15 Sekunden auf ein ausstehendes Zertifikat und gibt zwischen den Versuchen das Installations-Lease frei, damit der Publisher Fortschritte machen kann. Jeder Versuch wiederholt die Zulassungsprüfungen; das Zertifikat muss sowohl zur aktuellen Backend-PID als auch zur ausgewählten Runtime passen. Eine abgelaufene Wartezeit meldet die konkrete Ablehnung und veröffentlicht keinen Teilplan. Dieses Warten stoppt niemals Prozesse und umgeht auch nicht die Recovery-Validierung. Die Installation behält die vorbereitete Umgebung über die Pause hinweg bei, anstatt sie durch die Werte der installierenden Shell zu ersetzen. Ein aktiver, nicht verwalteter Owner kann die OS-Dienst-Eigentümerschaft nicht im laufenden Betrieb wechseln: Führen Sie vor `omnitron service install` ein kontrolliertes initiales Herunterfahren durch. Die Installation lehnt ein laufendes Backend oder einen laufenden Owner ab, anstatt sie implizit zu stoppen.

Der Standardplan bindet beide Rollen an die ausgewählte Runtime. Um einen anderen installierten Owner vorzubereiten, verwenden Sie `omnitron service install --prepare --owner-runtime <sha256>`. Der reguläre Artefakt-Verifier prüft dessen versiegelte Bytes, native Kompatibilität und Ausführungsfähigkeiten gegen das ausgewählte Backend. Der Plan erfasst beide Hashes und rendert jede Rolle aus ihrer eigenen ausführbaren Datei; die Installation erfordert dieselben Owner- und ausgewählten Backend-Hashes sowie denselben Dienstbereich (Service Scope). Dies ermöglicht eine explizit qualifizierte Recovery-Kombination, ohne generierte Dienstdateien bearbeiten zu müssen. Eine Anwendungs- oder Datenschema-Kompatibilität wird dadurch nicht nachgewiesen: Qualifizieren Sie diese separat, einschließlich etwaiger Einschränkungen beim Source-Watch.

Wiederholen Sie nach dem Stoppen der Instanz `omnitron service install --prepare`, um einen anderen installierten Owner oder ein neu ausgewähltes Backend zu prüfen. Die Vorbereitung validiert Struktur, Instanz, Ausführungsverzeichnis, Dienstbereich und native Rollenidentitäten des gespeicherten Plans. Sie kopiert die gespeicherte private Umgebung exakt einschließlich ihrer Secrets, selbst wenn die vorbereitende Shell keine entsprechenden Variablen besitzt. Ein ungültiger gespeicherter Datensatz wird abgelehnt; die Vorbereitung ersetzt ihn nicht durch Shell-Standardwerte. Prüfen Sie den neuen Plan vor der Installation. Die Installation lehnt geänderte Owner- oder Backend-Auswahlen weiterhin ab, bis eine explizite Vorbereitung diese Bindungen aufgezeichnet hat.

Vorbereitung und Installation teilen sich die Runtime-Operationssperre. Die Installation erfordert außerdem, dass launchd-Jobs entladen sind bzw. systemd-Units inaktiv sind und kein Job in der Warteschlange steht, und prüft Prozessnachweise erneut, bevor aktive Dateien geschrieben werden. Unbekannte OS-Abfrageergebnisse führen zur Ablehnung der Installation. Stellen Sie für ein geplantes Owner-Wartungsfenster zunächst sicher, dass ein bereites Recovery-Zertifikat, ein bereiter Guardian ohne ausstehende Operation und eine abgeschlossene Runtime-Auswahl vorliegen; ein Zertifikat kann bereit werden, bevor ein Handoff abgeschlossen ist.

Prüfen und stoppen Sie für ein Owner-Wartungsfenster jeden Anwendungs-Stack mit `stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie denselben Modus anschließend mit dessen Prüf-Digest aus. Dadurch bleiben Datenbanken, Caches, andere Stack-Container, Eigentümerschaft und ausgewählte Releases erhalten, während die Wiederaufnahme von Anwendungen dauerhaft deaktiviert und Watcher-/Recovery-Starts abgesperrt werden. Bestätigen Sie das Beenden der Prozesse und jede knotenspezifische Quittung, bevor Sie native Owner-Dienste herunterfahren. Ersetzen Sie dies nicht durch einen vollständigen Stack-Stopp, wenn der Plan vorsieht, dass die Infrastruktur verfügbar bleibt. Beibehaltene Container allein beweisen noch keine Sicherheit bei der Anwendungs- oder Datenschema-Wiederherstellung; qualifizieren Sie die exakten Releases und das Domain-Recovery separat. Starten Sie nach der Verifizierung des neuen Owners die geprüften Releases explizit und überprüfen Sie deren Zustand (Health). Ein Backend- oder Owner-Neustart darf den Wartungsstopp nicht stillschweigend rückgängig machen.

Der Owner läuft unter macOS in `dev.omnitron.owner` bzw. unter Linux in `omnitron-owner.service`. Der bestehende Daemon-Dienst führt einen Guardian aus, dem alle Backend-Generationen gehören. Er nutzt dieselben Ersetzungs- und zertifizierten Recovery-Funktionen wie die CLI. CLI-Upgrades und Recovery delegieren über seinen privaten Unix-Socket, sodass ein aus einer Shell gestarteter Nachfolger der OS-Überwachung nicht entkommen kann. Die private Steuerungsidentität des ausgewählten Backends bestimmt dessen Instanz-Home vor der Supervisor-Suche; ein benutzerdefinierter öffentlicher Socket wird niemals auf die Standardinstanz der aufrufenden Shell umgeleitet. Das Recovery ermittelt die Instanz aus dem validierten Checkpoint oder dem zertifizierten Journal und prüft deren Ausführungsverzeichnis. Ein Guardian lehnt das Upgrade oder Recovery einer anderen Instanz ab. Kein öffentlicher HTTP-Endpunkt legt diesen Socket frei.

Eine periodische Guardian-Zustandsprüfung (Health Inspection) stellt keine Operator-Operation dar. Ein Befehl kann die Zulassung reservieren, während diese schreibgeschützte Prüfung abgeschlossen wird, für maximal zehn Sekunden. Ein zweiter Befehl, ein aktives Recovery oder ein Herunterfahren wird abgelehnt. Die Zulassung wiederholt Isolationsprüfungen vor Beginn der Arbeit. Ein abgelaufener Befehl wird später niemals ausgeführt, und `operationPending` schließt den reservierten Befehl ein. Die Korrektur liegt im Guardian: Das alleinige Ersetzen des Backends kann das Zulassungsverhalten eines älteren Guardians nicht aktualisieren.

Vor der Akzeptanz des verwalteten Owners verifiziert das Backend die nativen launchd-/systemd-Haupt-PIDs, seinen Guardian-Elternprozess und unter Linux getrennte Owner-/Backend-cgroups. Konfigurations- oder Umgebungs-Flags allein können keine Isolation herstellen. Diensteinstiegspunkte verifizieren ihr gepinntes Artefakt, bevor sie die Runtime importieren. Backend-Kandidaten verbleiben in der Prozessgruppe des Guardians; der Owner und die Anwendungsprozesse verbleiben in ihrem separaten Dienst.

Falls ein Backend abstürzt, stellt der Guardian es nur aus einem zertifizierten Checkpoint oder einer aufgezeichneten unterbrochenen Aktivierung wieder her. Falls der Guardian abstürzt, startet das OS ihn neu und es gelten dieselben Eigentümerschaftsprüfungen. Recovery-Wiederholungsversuche verwenden ein begrenztes Backoff und bewahren den Grund auf, wenn der Zustand nicht nachgewiesen werden kann. `omnitron service status` liest Guardian-Diagnosedaten selbst dann aus, wenn das Backend nicht verfügbar ist; die privaten Dateien `execution/supervisor.log`, `supervisor-state.json` und `backend-startup.log` liefern die zugrunde liegenden Nachweise. Ein laufendes, nicht verifiziertes Backend wird niemals automatisch dupliziert oder beendet.

Der Owner-Dienst startet nach einem Absturz während desselben Host-Boots absichtlich nicht neu. Einige klassische Anwendungen verwenden eigene Prozessgruppen, sodass ein neuer Owner nicht davon ausgehen kann, dass alle Prozesse seines Vorgängers verschwunden sind. Eine dauerhafte Quittung unterscheidet zwischen sauberem Herunterfahren, einem neuen Host-Boot und unklarer Eigentümerschaft. Bereinigen Sie die überlebenden Prozesse vor der Owner-Wiederherstellung; das Ändern der Quittung allein ist kein Abgleich. Ein reguläres `omnitron down` stoppt sowohl Dienste als auch Anwendungen, und `omnitron up` startet sie wieder. Reine Backend-Neustarts durch das OS behalten Anwendungen bei, sofern ein zertifizierter Checkpoint verfügbar ist.

Führen Sie für den System-Scope die Vorbereitung als Nicht-Root-Instanzeigentümer mit `omnitron service install --scope system --prepare` durch und lassen Sie anschließend einen Administrator die geprüften Unit-Dateien an den gemeldeten Pfaden installieren. System-Units benennen dieses Konto explizit. Bereiten Sie die Anwendungs-Runtime nicht als Root vor und kopieren Sie keine Secrets in Environment-Direktiven der Unit. Der private Überwachungsdatensatz bewahrt erforderliche Runtime-Umgebungswerte auf; Unit-Definitionen enthalten lediglich den Instanzpfad.

### Migration eines bestehenden Linux-Knotens {#migrating-an-existing-linux-node}

Ein gekoppelter Daemon besitzt seine Anwendungsprozesse. Dessen erster Übergang zu unabhängigen Systemdiensten erfordert einen kontrollierten Neustart der Anwendungen. Nachfolgende **Backend**-Ersetzungen behalten den Owner, die Anwendungs-PIDs und die Bindungen der Runtime-Abhängigkeiten bei. Der Austausch des Owners selbst erfordert weiterhin ein Wartungsfenster.

Bereiten Sie eine versiegelte Kopie unter Verwendung der ausführbaren Node-Datei und der installierten Abhängigkeiten dieses Knotens vor. Validieren Sie vor dem Stoppen jeglicher Prozesse die Anwendungs-Bootstrap-Reader, den operativen Zustand, die Berechtigungen des privaten Sockets, die native Supervisor-Identität und die gespeicherte Umgebung. Sichern Sie die alte Konfiguration, Unit-Definitionen, Projektregistrierungen und Online-SQLite-Backups; bereiten Sie die neuen Owner-/Backend-Units sowie ein konkretes Rollback-Verfahren parallel zur laufenden Installation vor.

Ein Owner-Austausch erfordert zudem kalte Anwendungs-Recovery-Prüfungen in beiden Richtungen. Führen Sie die reguläre Release-Zulassung gegen die tatsächlichen Projektregistrierungen, Konfigurationseingaben und ausgewählten Archive für den Kandidaten sowie das Rollback aus. Ein beibehaltenes Start-Handle einer laufenden Anwendung beweist nicht, dass ein neuer Owner deren Release laden kann, nachdem sich diese Eingaben geändert haben. Erfolgreiche Backend-Handoff-Prüfungen allein qualifizieren diese Wiederherstellung nicht. Beheben Sie Deklarationsabweichungen vor dem Wartungsfenster; umgehen Sie während des Recovery niemals die Digest-Verifizierung.

Bootstrap-Kindprozesse und -Pools verwenden das deklarierte `cwd` der Anwendung und greifen andernfalls auf deren Projektverzeichnis zurück. Persistente Dateien gehören dorthin oder in ein explizit konfiguriertes Datenverzeichnis, niemals in die versiegelte Owner-Runtime. Validieren Sie diese Grenze mit echten Kindprozessen; ein unveränderter Paket-Hash rechtfertigt keine unerwarteten Schreibvorgänge in einen installierten Runtime-Verzeichnisbaum.

Behalten Sie das bestehende Instanzkonto, das Home-Verzeichnis und die Bindungen der Anwendungsabhängigkeiten bei. Die Umstellung einer Legacy-Installation im Besitz von Root auf ein anderes Konto ist eine separate Migration: Sie kann sich auf Anwendungsdateien, Zugangsdaten und den Containerzugriff auswirken. Der automatische Ablauf `service install --prepare` erfordert für neue Systeminstallationen weiterhin ein Nicht-Root-Konto. Eine vom Administrator geprüfte Migration einer bestehenden Instanz im Besitz von Root muss diese Identität und die privaten Steuerungspfade explizit beibehalten; sie autorisiert keinen zweiten Daemon und keine gemeinsam genutzten Sockets.

Deaktivieren Sie während des genehmigten Wartungsfensters das File-Watching, stoppen Sie die Anwendungen geordnet, überprüfen Sie, ob deren Prozesse beendet wurden, und legen Sie dann den alten Daemon still. Aktivieren Sie die residente Ausführung, wählen Sie die versiegelte Runtime aus und installieren Sie die beiden unabhängig überwachten Dienste. Starten Sie den Owner vor dem Backend. Bestätigen Sie den ursprünglichen Anwendungsbestand, den operativen Zustand, das bereite Recovery-Zertifikat, die getrennten nativen cgroups und die dauerhafte Log-Zustellung, bevor Sie zum nächsten Knoten übergehen.

Planen Sie Prozessstart und fachliche Bereitschaft (Domain Readiness) getrennt. Ein Stream-Prozessor kann bereits online sein, während er ein vollständiges Beobachtungsfenster rekonstruiert; eine gesunde Verbindung oder eine laufende PID ist kein Nachweis dafür, dass seine Ausgaben nutzbar sind. Legen Sie das Akzeptanzbudget anhand des realen Datenbedarfs, der Startlatenz und der Abtastrate des Workloads fest. Beispielsweise kann ein fünfminütiges Eingabefenster am Übergang eine weitere volle Minute erfordern. Ein pauschales vierminütiges Health-Timeout würde ein unnötiges Rollback erzwingen und eine zweite Lücke in dieser Eingabe erzeugen.

Protokollieren Sie die letzte ausstehende Prüfung, deren Grund und die verstrichene Wartezeit. Eine spätere erfolgreiche Verbindung ersetzt einen früheren Socket-Fehler in der Diagnose; melden Sie diesen veralteten Fehler nicht, wenn die fachliche Gesundheit der eigentliche Blocker ist. Bewahren Sie das ursprüngliche Gesundheitsergebnis auf und halten Sie abhängige Ausgaben zurück, bis es bestanden ist. Fingieren Sie niemals Vollständigkeit, spielen Sie keine verpasste Prognose erneut ab und starten Sie keinen gesunden Collector wiederholt neu, um eine Datenfenster-Warnung zu beseitigen. Beziehen Sie dieselben Bereitschaftsanforderungen in die Rollback-Verifizierung ein. Wenn die Runtime-Wiederherstellung erfolgreich war, die Datenbereitschaft jedoch noch aussteht, melden Sie diese Zustände getrennt und verifizieren Sie die Wiederherstellung, bevor Sie das Wartungsprotokoll schließen.

Das Rollback stellt Dienst-Eigentümerschaft, Konfiguration und die beibehaltene Runtime wieder her. Es muss zunächst nachweisen, dass der neue Owner und seine Anwendungsprozesse gestoppt wurden. Behalten Sie neu geschriebene Logs, Replikationsbestätigungen und Anwendungsdaten bei: Spielen Sie keinen SQLite-Snapshot aus der Zeit vor dem Übergang darüber ein. Bewahren Sie die Runtime- und Ausführungsjournale des fehlgeschlagenen Übergangs zur Diagnose auf.

Das Remote-Anwendungs-Deployment erkennt ein etabliertes, versiegeltes verwaltetes Backend anhand seiner ausgewählten Runtime, seines nativen Guardian-Elternprozesses und getrennter Owner-/Backend-cgroups. Eine veraltete Auswahl oder ein nicht passender Prozess wird abgelehnt. Der gekoppelte `fleet upgrade`-Workflow lehnt einen unabhängig überwachten Knoten ab, bevor eine Anwendung gestoppt oder neu gebunden wird. Verwenden Sie `fleet rollout` für registrierte, verwaltete Remote-Backends und `backend upgrade <sealed-runtime>/packages/0/dist` für den lokalen Supervisor. Behalten Sie Framework-Bundles bei, die noch von Anwendungen referenziert werden.

## Prüfsummen-Metadaten für bestehende Migrationen {#checksum-metadata-on-existing-migrations}

Das Hinzufügen einer deklarierten Prüfsumme zu einer bestehenden prozeduralen Migration ändert deren Schema-Operation nicht. Die gemeinsame Kompatibilitätsprüfung, die bei der kalten Auswahl und beim Backend-Austausch verwendet wird, lässt diese Änderung nur dann zu, wenn alle Migrationsdateien und -ordner unverändert sind und die ausführbare Syntax der Registry nach dem Entfernen dieser literalen Prüfsummen-Eigenschaften identisch ist. Namen, Reihenfolge, importierte `up`/`down`-Bindings und SQL-Migrationsreferenzen müssen unverändert bleiben. Dynamische Einträge, geänderte Rümpfe, Hooks, zusätzliche Anweisungen sowie das Ersetzen einer bereits deklarierten Prüfsumme werden abgelehnt. Die Inspektion parst die Registries, ohne sie zu importieren oder Migrationscode auszuführen.

Ein älterer Guardian vergleicht weiterhin die gesamte Registry Byte für Byte. Die Kandidaten-CLI erläutert diese Einschränkung, bevor sie irgendetwas drainiert. Nutzen Sie den [bestehenden Guardian-Übergang](#updating-the-guardian), um einen Guardian mit `migrationChecksumMetadata: 1` zu installieren, wobei das ausgewählte Backend, der Execution Owner und die Anwendungsprozesse beibehalten werden. Wiederholen Sie anschließend `backend upgrade --check` und den geprüften Backend-Übergang. Dies erfordert keinen Austausch des Owners; andere Änderungen an den Fähigkeiten des Owners bleiben ein separater Wartungsvorgang.

Durch diese Kompatibilitätsprüfung werden keine Zeilen der Migrationshistorie umgeschrieben oder übernommen. Historische Null-Prüfsummen bleiben unbekannt, einschließlich ihrer ursprünglichen Ausführungszeiten. Ein Rollback auf eine ältere Registry kann Prüfsummen-Deklarationen entfernen, löscht jedoch niemals aufgezeichnete Prüfsummen aus der Datenbank. Diese ältere Runtime ist möglicherweise nicht in der Lage, diese Deklarationen zu verifizieren; sie darf nicht als neuer Integritätsnachweis gemeldet werden. Geändertes SQL oder Schema erfordert weiterhin den separaten Schemaplan weiter unten.

## Kompatible Schemaerweiterung {#compatible-schema-expansion}

Schemaänderungen und der Austausch des Backends sind getrennte Vorgänge. `omnitron backend schema prepare` liest die Datenbank des laufenden Masters aus und speichert einen privaten Plan; `omnitron backend schema apply` wendet diesen Plan unter demselben Kysera-Advisory-Lock wie normale Omnitron-Migrationen an oder setzt ihn fort.

Falls der aktive Launcher älter ist als diese Befehle, rufen Sie den verifizierten Kandidaten direkt auf: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Die bloße Installation eines Artefakts wählt dieses weder aus noch aktualisiert sie den laufenden Launcher. Nach erfolgreicher Aktivierung des Backends verwendet der stabile Launcher das ausgewählte Release.

Aktivieren Sie vor der Vorbereitung eine Kompatibilitätsbrücke, die das Schemaerweiterungs-Protokoll 1 unterstützt und dabei die bestehende Migrations-Registry beibehält. Aktualisieren Sie bei unabhängigen Diensten den Guardian auf ein Release, das Schemapläne versteht. Beide Schritte erhalten den Execution Owner und die Anwendungsprozesse. Ein Legacy-Backend ohne das Kompatibilitätsprotokoll wird abgelehnt.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Die Vorbereitung installiert den versiegelten Kandidaten, ohne ihn als Backend auszuwählen oder auszuführen. Ab Omnitron 0.4.13 nutzt sie dieselbe aktuelle Ownership-Prüfung wie das Backend-Handoff: Ein bekanntes, lokal im Besitz befindliches Backup darf weiterlaufen, während die Datenbank inspiziert wird. Diese Prüfung bricht weder das Backup ab, noch zertifiziert sie die Wiederherstellung. Das Anwenden des Schemas erfordert weiterhin ein aktuelles Idle-Recovery-Zertifikat; durch die Vorbereitung allein wird kein DDL autorisiert. Der Plan identifiziert beide vollständigen Runtime-Hashes, die Instanz, die tatsächliche PostgreSQL-Datenbank- und Schema-Identität, unveränderte Migrationsrümpfe, die geordnete Registry, exakte neue Prüfsummen, die aktuelle Historie und den beibehaltenen Owner. Er enthält kein Datenbankpasswort. Es qualifizieren sich nur Migrationen, die in der geprüften Richtlinie des Kandidaten ausdrücklich als rückwärtskompatible Erweiterungen deklariert sind. Ein neuer Dateiname allein reicht nicht aus. Die veröffentlichte 0.4.13-Richtlinie umfasst Replikationsquittungs-Ergebnisse, Metrikhistorie, Cluster-Leases und nullable Pipeline-Aufnahmedatensätze. Jeder Kandidat deklariert seine unterstützten Erweiterungen in `schema-expansion-policy.ts`. Ein Runtime-Rollback behält additive Spalten und deren Daten bei. Es darf keine destruktive Down-Migration ausführen, um geprüfte Anfragen oder die Wiederherstellungshistorie zu löschen. Qualifizieren Sie die beibehaltene Rollback-Runtime gegen das erweiterte Schema und dessen öffentliche DTO-Projektion.

Apply verifiziert die Live-Instanz und die Auswahl erneut. Es veröffentlicht die exakte Kompatibilitätsquittung dauerhaft, **bevor** DDL ausgeführt wird, und prüft die Historie anschließend erneut über die gesperrte Verbindung von Kysera. Die Erfassung von Datenbanksperren ist auf fünf Sekunden pro Sperre und einzelne Anweisungen auf sechzig Sekunden begrenzt; eine blockierte Datenbank erzeugt einen Fehler statt eines unbegrenzten Schema-Wartevorgangs. Eine Unterbrechung des Koordinators kann einen genehmigten Plan zurücklassen: Führen Sie denselben `apply`-Befehl erneut aus. Bereits festgeschriebene Erweiterungen werden anhand ihrer aufgezeichneten Prüfsummen erkannt und nicht erneut abgespielt. Unzusammenhängende Änderungen an der Historie, Drift, fehlende Definitionen oder eine andere Datenbank stoppen den Vorgang.

Das Daemon-Journal speichert neue Inhaltsprüfsummen nun über die nullable Prüfsummenspalte von Kysera. Bestehende Namen, Zeitstempel und unbekannte Legacy-Prüfsummen bleiben unverändert; dies beglaubigt alten Quellcode nicht rückwirkend. Eine schreibgeschützte Inspektion legt die Spalte niemals an. Während des Migrations-Setups fügt Kysera sie hinzu, während es seine bestehende Sperre hält. Das bereitgestellte Journal und die Sperr-Identität bleiben erhalten.

Eine Kompatibilitäts-Runtime akzeptiert eine zukünftige Migrationshistorie nur dann, wenn eine private Quittung mit ihrem eigenen unveränderlichen Artefakt, den ursprünglichen Migrationsrümpfen, der Datenbankidentität und jeder beobachteten zukünftigen Prüfsumme übereinstimmt. Dies unterstützt auch einen Kaltstart, nachdem eine Migration festgeschrieben wurde, der Koordinator jedoch abstürzt, bevor er den Plan als abgeschlossen markiert. Unbekannte oder prüfsummenlose zukünftige Zeilen werden abgelehnt. Eine Kompatibilitäts-Runtime kann keine Migrationen zurückrollen, die sie nicht besitzt.

In Builds, die `d52ccdde` enthalten, fügt die Warnmeldung **Linux storage degraded** die PostgreSQL-Migration `018_host_storage_alert` auf dem Master und die Migration `002_host_storage_alert` auf SQLite-Nodes hinzu. Führen Sie vor der Erweiterung ein kompatibles Backend aus, das lokal erzeugte Warnmeldungen von Ereignissen unterscheiden kann, die von einem authentifizierten Node empfangen wurden. Omnitron verifiziert den beibehaltenen Writer und den exakten Migrationsrumpf. Ein früheres Ereignis, dessen Herkunft nicht festgestellt werden kann, bleibt als nicht verifiziert in der Historie. Der Master bindet das neue Schema in seiner lokalen Quittung an beide versiegelten Runtimes. Ein SQLite-Node wendet seine Migration beim Start an und kann mit intakter lokaler Historie zu diesem kompatiblen Backend zurückkehren. [Host-Speicherdiagnose](./diagnostics.md#host-storage-health)

Um zur beibehaltenen Brücke zurückzukehren, verwenden Sie `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Das Schema bleibt erweitert. Sowohl Upgrade als auch Rollback validieren den angewendeten Plan und die Datenbank erneut; `--schema-plan` ist keine allgemeine Kompatibilitäts-Außerkraftsetzung. Bewahren Sie den Plan, die Quittung, den Quittungsindex und beide versiegelten Releases auf, solange ein Rollback erforderlich bleibt.

Ab Omnitron 0.4.13 kann eine gestoppte verwaltete Instanz mithilfe derselben angewendeten Nachweise eine installierte Runtime auswählen:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Die Datenbank wird über die private verwaltete Umgebung inspiziert. Das ursprüngliche Rollback-Binary bleibt angeheftet; ein korrigierter Kandidat muss den vollständigen Master- und Node-Migrationsbaum des Ziels beibehalten. Veröffentlichte Genehmigung, Datenbankidentität, Registry-Reihenfolge, Prüfsummen und Historie werden erneut validiert. Die Inspektion nutzt schreibgeschützte PostgreSQL-Sitzungen. Es ist kein DDL und keine neue Genehmigung impliziert. Die normale Anforderung gestoppter Dienste und die Infrastrukturprüfung gelten weiterhin. Andere persistierte Formate, wie etwa ein geprüftes unbekanntes Backup, können unabhängig davon ein älteres Backend verbieten, selbst wenn dessen SQL-Schema kompatibel ist.

Nach einem Rollback auf Anwendungsebene ist das additive Schema möglicherweise bereits festgeschrieben. Bereiten Sie für einen korrigierten Kandidaten mit **identischen Migrationsdefinitionen** eine neue Bindung aus dem beibehaltenen, angewendeten Plan vor:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Die Vorbereitung verifiziert die ursprünglichen versiegelten Runtimes, die Datenbankidentität, die Registry-Reihenfolge, die Migrationsrümpfe, die Prüfsummen und die vollständige Ausführungshistorie. Sie behält die ursprüngliche Baseline bei; unbekannte Legacy-Prüfsummen bleiben unbekannt. Das Anwenden der neuen Bindung belegt dieselbe Migrationssperre und führt kein DDL aus, wenn die geprüfte Erweiterung bereits abgeschlossen ist. Ein unvollendeter Plan muss zuerst fortgesetzt werden; eine neue Migration, eine geänderte Historie oder eine fremde Rollback-Runtime wird abgelehnt. Der ursprüngliche Plan und die Quittung bleiben für Audit und Rollback verfügbar.

Dieser Workflow deckt derzeit PostgreSQL-Erweiterungen des Masters ab. Lokale SQLite-Übergänge auf Nodes, destruktive Schemaänderungen, Reihenfolgeänderungen und Bearbeitungen bereits bereitgestellter Migrationsrümpfe erfordern ein separates Rollout. Kein öffentlicher Console-Endpunkt kann Schemapläne oder lokale Artefakte ausführen.

## Den Guardian aktualisieren {#updating-the-guardian}

`omnitron backend guardian` verwaltet den Guardian unabhängig von der Backend-Auswahl und dem Execution Owner. Für unterstützte Benutzerdienste und qualifizierte Linux-Systemdienste im Besitz von root speichert `omnitron backend guardian prepare` einen Plan, und `omnitron backend guardian apply` wendet ihn an oder setzt ihn fort:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Übergeben Sie das versiegelte Runtime-Stammverzeichnis an `guardian prepare`, nicht dessen Unterverzeichnis `packages/0/dist`. Dieses kompilierte Verzeichnis ist die Eingabe für `backend upgrade`; der Guardian-Installer ermittelt seine eigenen Dateien aus dem Runtime-Manifest. Ein überprüftes Rollback verwendet das jeweils protokollierte Artefakt jeder Rolle, wenn sich diese Releases unterscheiden.

Verwenden Sie eine Management-Runtime, die `--check` bereitstellt. Sie liest den vorbereiteten Plan und überprüft das ausgewählte Backend, den Owner, das Inventar, ausstehende Operationen, die native Unit und die Linux-Stoppgrenze erneut, ohne den Übergang zu starten. Prüfen Sie vor der Freigabe `phase: prepared` und `checked: true`. Ein abgeschlossener Plan gibt seine frühere Quittung mit `checked: false` zurück, was keine erneute Bereitschaftsprüfung darstellt. Apply führt die Prüfungen unter dem Installations-Lease erneut durch.

Wenden Sie denselben Plan nach Prüfung der aktuellen Nachweise separat an.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Falls der installierte Launcher älter als diese Befehle ist, rufen Sie die `node`-Programmdatei des Kandidaten und `packages/0/dist/cli/omnitron.js` direkt auf. Die Vorbereitung überprüft und installiert die versiegelte Management-Runtime, protokolliert die geladene Unit-Datei sowie die aktuellen Owner- und Anwendungsidentitäten und speichert einen privaten Plan. Dienste werden dabei nicht gestoppt. Der Datensatz enthält die ursprüngliche Supervisionskonfiguration und Unit für die Wiederherstellung; veröffentlichen Sie seinen Inhalt nicht.

Das bedienende Backend stellt seinen öffentlichen Socket-Pfad über seinen authentifizierten privaten Steuerungsdienst bereit. Das Lesen dieser Konfiguration erfordert kein Wiederherstellungszertifikat. Mit `backupHandoffProtocol: 1` protokolliert der Plan außerdem exakt die lokal gehaltenen Backup-Versuche, die der Übergang abbrechen darf. Die Vorbereitung und `--check` inspizieren diese Operationen lediglich. Wiederherstellungen, unbekannte Ergebnisse und Operationen ohne bestätigte lokale Eigentümerschaft bleiben Blocker.

Apply übergibt die überprüften Referenzen an das reguläre Backend-Handoff. Ein bereits abgeschlossener Versuch wird ohne erneute Ausführung beobachtet; ein neuer oder geänderter aktiver Versuch erfordert einen neuen Plan. Nach dem Leeren (Drain) der genehmigten Backups bezieht das Backend seinen strikten Checkpoint und protokolliert eine Aktivierungsabsicht. Erst dann stoppt Omnitron den nativen Betriebssystem-Job des Guardians, ersetzt dessen Unit und private Konfiguration und startet den neuen Guardian. Das bestehende Backend-Release wird mit einer neuen Controller-Epoche wiederhergestellt. Der Owner und die Anwendungsprozesse verbleiben in ihrem separaten Job. CLI- und Console-Anfragen pausieren, während die Backend-Steuerung wiederhergestellt wird.

Geht die Antwort der Vorbereitung verloren, verbleibt der Plan im Zustand `preparing`. Bei der Fortsetzung desselben Plans muss dessen ursprüngliches Controller-Ticket beobachtet werden; eine unbestätigte Vorbereitung wird niemals wiederholt und aus einer fehlenden Antwort wird niemals auf Erfolg geschlossen.

Ein Pool kann einen Worker recyceln, während ein Plan auf die Überprüfung wartet. Lehnt die schreibgeschützte Prüfung ein geändertes Inventar vor der Außerdienststellung ab, erstellen Sie einen neuen Plan und prüfen Sie dessen neue PID- und Inventarnachweise. Bewahren Sie die alte Quittung auf. Eine Änderung nach Beginn des Übergangs erfordert eine Inspektion der ursprünglichen Phase und des ursprünglichen Checkpoints.

Der Plan ist fortsetzbar: Führen Sie nach einer Unterbrechung des Koordinators denselben `apply`-Befehl erneut aus. Er lehnt geänderte Units, einen anderen Owner, ein geändertes Anwendungsinventar oder eine widersprüchliche Aktivierung ab. Ein abgeschlossener Plan gibt seine ursprüngliche Quittung zurück, ohne einen weiteren Prozess zu starten; verwenden Sie `omnitron backend status` für den aktuellen Zustand. Um zu einem früheren Guardian zurückzukehren, bereiten Sie einen neuen Plan für dessen aufbewahrte versiegelte Runtime vor. Es wird keine Datenbankmigration durchgeführt, und die Kompatibilitätsprüfungen für Backend-Kandidaten bleiben wirksam.

Der Guardian-Austausch unterstützt Benutzerdienste unter launchd/systemd sowie Linux-Systemdienste im Besitz von root mit einer geladenen, unabhängig stoppbaren Unit. Im Systembereich prüft die Vorbereitung die installierte Unit, ihre ausführbare Datei, die Stopp-Propagierung, Hooks und Drop-ins. Apply überprüft diese Eigenschaften erneut und bewahrt das Konto, die Umgebung und das Arbeitsverzeichnis der Unit. Bereiten Sie für Installationen, die vor dem abgeschotteten Flotten-Handoff entstanden sind, einen separaten Guardian-Plan vor und überprüfen Sie ihn. Die Aktualisierung der Runtime des Execution Owners erfordert weiterhin ein Wartungsfenster für die Anwendungen.

Unter Linux darf die vollständige Guardian-cgroup ausschließlich den protokollierten Guardian und das protokollierte Backend enthalten, ohne belegte untergeordnete Gruppen. Eine Ablehnung meldet die relative Gruppe sowie die erwarteten/beobachteten PIDs getrennt von einem eingefrorenen oder mehrdeutigen Gruppenzustand. Eine Zustandsprüfung kann kurzzeitig einen weiteren Prozess in der Stammgruppe starten. Während der Vorbereitung kann Omnitron bis zu 1,5 Sekunden zwischen vollständigen Inspektionen warten, wenn beide ursprünglichen Prozesse vorhanden sind. Dabei werden dieselben Prozesslebensdauern verifiziert und der Plan erst akzeptiert, nachdem der zusätzliche Prozess beendet wurde. Besteht die Ablehnung weiterhin, untersuchen Sie die gemeldeten PIDs. Ein fehlender Prozess, eine belegte untergeordnete Gruppe oder ein mehrdeutiger Gruppenzustand lässt die Inspektion fehlschlagen. Überprüfung und Apply prüfen den aktuellen Bereich sofort, einschließlich der Prüfung vor dem Stoppen der Unit.

Der Kernel definiert `cgroup.procs` als ungeordnete Prozessmenge und kann während eines Lesevorgangs eine PID wiederholen. Der Leser normalisiert Reihenfolge und wiederholte Einträge, behält jedoch die strikte Ablehnung zusätzlicher oder fehlender Prozesse bei. Prozesslebensdauern, Identitäten ausführbarer Dateien und cgroup-Zugehörigkeit werden unabhängig voneinander zweimal geprüft; die Normalisierung setzt diese Prüfungen nicht außer Kraft. Siehe die [Linux cgroup v2-Schnittstelle](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Der Wiederherstellungs-Checkpoint-Monitor wiederholt einen ausgelasteten Snapshot einmalig nach 250 ms. Dies vermeidet das wiederholte Abtasten eines kurzen Metrik-Drains in derselben Phase einer gemeinsamen Fünf-Sekunden-Periode. Ein ausgelasteter Owner wird niemals zertifiziert: Controller-Generation, laufende Operationen und Eigentümerrevision müssen weiterhin übereinstimmen. Ein dauerhaft ausgelasteter Zustand bleibt `pending`, und das Stoppen des Monitors bricht den geplanten Wiederholungsversuch ab.

## Grenzen beim Herunterfahren des Owners {#owner-shutdown-boundaries}

Ein Owner-Update ist ein vom Backend-Handoff getrennter Wartungsvorgang. Leeren (Drain) Sie Anwendungen über den privaten Steuerungsdienst des Owners, verifizieren Sie, dass deren PIDs beendet wurden, fordern Sie ein geordnetes Herunterfahren des Owners an und warten Sie auf dessen dauerhafte saubere Quittung, bevor Sie den nativen Dienst entladen oder ersetzen. Eine Zeitüberschreitung ist ein fehlgeschlagener Übergang; starten Sie keinen zweiten Owner und fahren Sie nicht mit dem nächsten Host fort.

Neue systemd-Owner-Units verwenden `SendSIGKILL=no` und behalten dabei ihre cgroup und `Restart=no` bei. Eine Stopp-Zeitüberschreitung belässt unaufgelöste Prozesse für eine explizite Wiederherstellung; sie berechtigt nicht zu einem erzwungenen Kill. Bestehende installierte Units behalten ihre alten Einstellungen bis zu einer überprüften Unit-Aktualisierung. launchd behält sein endliches Betriebssystem-Timeout bei: Schließen Sie das private geordnete Herunterfahren ab, bevor Sie dessen Job entladen, anstatt ein unendliches System-Shutdown-Timeout festzulegen.

Der Owner protokolliert die Phasen des Herunterfahrens (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Fehler beim Stoppen von Anwendungen überspringen nicht den abschließenden Beendigungsversuch des Prozessmanagers. Jeder fehlgeschlagene Anwendungsstopp, Manager-Drain, jede fehlgeschlagene Beendigung oder Persistierung verhindert eine saubere Quittung; wiederholte Shutdown-Aufrufe behalten dieses fehlgeschlagene Ergebnis bei. Native PID-Lebensdauern und leere Prozessgruppen müssen weiterhin unabhängig verifiziert werden. Das öffentliche Anwendungs-`stopAll` lässt den Manager nutzbar; nur der Owner/Lebenszyklus führt dessen endgültiges Herunterfahren aus. Bewahren Sie eine unsaubere Quittung und das native Journal auf. Die Wiederherstellung erfordert Nachweise über die protokollierte Owner-Lebensdauer, das gestoppte Anwendungsinventar und leere Betriebssystem-Prozessgruppen; das alleinige Ändern einer Quittung ist niemals ein Nachweis. Bewahren Sie diese Nachweise und die ursprüngliche Quittung auf, wenn Sie eine explizite Abstimmung (Reconciliation) protokollieren.

Die explizite Absturzwiederherstellung (Crash Reconciliation) unterstützt launchd unter macOS und systemd-Systemdienste unter Linux. Die CLI versiegelt die native Beobachtung vor einem separat genehmigten Drain und verifiziert sie anschließend erneut, bevor eine einmalig verwendbare Bestätigung ausgestellt wird. Die Vorbereitung erfordert den Nachweis, dass alle protokollierten früheren Owner-Identitäten nicht mehr existieren und kein aktiver Owner-Socket vorhanden ist. Ein verbleibendes Backend/Guardian und dessen Socket verbleiben im versiegelten Inventar; sie verhindern nicht die Vorbereitung eines überprüfbaren Plans. Sie müssen zusammen mit allen protokollierten Anwendungsprozessen und Sockets vor der Bestätigung gestoppt werden. Die Vorbereitung autorisiert niemals einen Drain und startet keinen neuen Owner. Der Ersatz-Owner prüft dieselben Nachweise unter einer Kernel-Sperre mit vererbtem Deskriptor (`lockf` unter macOS, `flock` unter Linux). Beim Beenden des Hilfsprozesses bleibt die Sperre durch Node gehalten; beim Tod des Prozesses wird sie freigegeben, ohne dass veraltete Sperrdateien gelöscht werden müssen. Die ursprüngliche unsaubere Quittung bleibt intakt, und ein dauerhafter Verbrauchsdatensatz verhindert eine erneute Ausführung über eine unterbrochene Bestätigungsveröffentlichung hinweg.

macOS-Nachweise binden die launchd-Domäne und die Boot-Session-UUID, PID-Geburtsidentitäten, beobachtete Nachfolgeprozesse, beibehaltene Prozessgruppen sowie Unix-Sockets im Ausführungsverzeichnis. Dies schließt Nicht-Node-Worker ein. Die Host- und Prozesslebensdauer-Zäune (Fences) teilen die stabile `kern.bootsessionuuid`; ein sich ändernder Legacy-Text von `kern.boottime` ist niemals ein Nachweis für einen Neustart. Eine unsaubere Legacy-Quittung wird aufbewahrt und kann nur durch eine explizite versiegelte Abstimmung an die aktuelle UUID gebunden werden. Saubere Legacy-Shutdown-Quittungen bleiben für den regulären Start gültig; die Log-Zusammenführung behält unvergleichbare aktive Legacy-Schreiber bei. Prozessgeburten werden in UTC über einen gemeinsamen Identitätsvertrag für Log-Wiederherstellung, native Owner-Nachweise und Rollout-Koordination erfasst. Eine Legacy-Identität in Ortszeit bleibt mehrdeutig, solange ihre PID lebt; eine Änderung der Zeitzone des Beobachters kann weder den Prozesstod belegen noch einen Update-Zaun freigeben. Neue macOS-Wiederherstellungspläne verwenden Protokoll 2, sodass frühere Wiederherstellungswerkzeuge sie ablehnen, anstatt die UTC-Identität fehlzuinterpretieren. Verwenden Sie für einen solchen Plan das aktuelle Wiederherstellungswerkzeug und den aktuellen Owner; ein Legacy-Owner erfordert ein separat überprüftes kompatibles Wiederherstellungsverfahren. Rollout-Journale behalten ein Null-Legacy-Geburtsfeld neben der kanonischen Lebensdauer bei, sodass ältere Backends während eines Rollbacks konservativ einen aktiven Schreiber beibehalten. Anders als Linux-cgroups können Prozessgruppen keinen unprotokollierten Prozess aufdecken, der sich vor der Beobachtung gelöst und neu zugeordnet (reparented) hat. Stellen Sie die vollständige protokollierte Kohorte bereit und prüfen Sie den Drain unabhängig; unvollständige native Beobachtungen lehnen die Wiederherstellung ab. Die Wiederherstellung sendet niemals Signale an Prozesse und übernimmt niemals deren Handles. Siehe das [CLI-Wiederherstellungsverfahren](./cli.md#recover-after-an-execution-owner-crash).

## Log-Routing des Owners ändern {#changing-owner-log-routing}

Eine von aktuellem Omnitron erzeugte launchd-Unit behält strukturiertes stdout zusammen mit stderr bei; systemd verwendet das native Journal. Siehe [Owner- und Supervisor-Journale](./observability.md#owner-and-supervisor-journals) für Pfade und Aufbewahrungsgrenzen. Zuvor erzeugte launchd-Units können noch `StandardOutPath=/dev/null` enthalten.

Behalten Sie für eine reine Protokollierungskorrektur exakt die Owner-Runtime, die Node-Programmdatei, die Argumente, die Umgebung und die Neustartrichtlinie bei. Sichern Sie die installierte Unit und ändern Sie ausschließlich deren stdout-Ziel. Bereiten Sie das Rollback vor, bevor Sie den Job entladen: Das bloße Ändern einer plist auf der Festplatte repariert nicht das stdout des laufenden Owners. Stoppen Sie Backend und Owner geordnet, verifizieren Sie die saubere Owner-Shutdown-Quittung, laden Sie den korrigierten Job neu und stellen Sie anschließend das Backend sowie das exakte Anwendungsinventar wieder her. Bestätigen Sie, dass neue JSON-Datensätze und stderr das Ziel erreichen. Schlägt der Start oder die Anwendungsintegrität fehl, stoppen Sie die Kandidaten-Jobs geordnet und laden Sie die gespeicherte Unit mit derselben fixierten Runtime neu. Bewahren Sie Datenbanken und Experimentdaten auf; stellen Sie keinen veralteten Datenbank-Snapshot über neue Schreibvorgänge hinweg wieder her. Ein ungewisses Herunterfahren des Owners erfordert eine Abstimmung, keinen automatischen zweiten Owner.

## Langlebige RPC-Clients {#long-lived-rpc-clients}

Das Backend stellt nach einer Unterbrechung des privaten Sockets ebenfalls die Verbindung zum residenten Execution Owner wieder her. Jede Verbindung prüft erneut Eigentümerschaft und Berechtigungen des Sockets und verifiziert anschließend die Identität des Owners, bevor beibehaltene Event-Cursor, Bestätigungen oder Mutationen gesendet werden. Ein anderer Owner wird niemals automatisch übernommen. Das Observation-Polling verwendet einen eigenen Transport mit einer Request-Frist von vier Sekunden; eine langsame Monitoring-Anfrage kann weder verwaiste Polls ansammeln noch einen langlaufenden Anwendungsbetrieb unterbrechen. Ein Bestätigungsfehler löst eine separate Diagnosemeldung getrennt von einem Beobachtungsfehler aus. Beide werden aufgelöst, sobald die jeweilige Operation erfolgreich ist.

Gleichzeitige Beobachtungsanfragen teilen sich dieselbe ausstehende Operation. Die Aktivierung der Wiedergabe (Replay) wartet auf diese Operation einschließlich Persistierung und Bestätigung, anstatt vorzeitig zurückzukehren, weil bereits ein periodischer Poll läuft. Ein fehlgeschlagener Schreibvorgang oder eine fehlgeschlagene Bestätigung hinterlässt dennoch Einträge im Journal des Owners und löst die Zustellungsdiagnose aus; der Abschluss einer Beobachtung allein ist noch kein Beweis für eine dauerhafte Zustellung.

Die von `createDaemonClient()` zurückgegebenen Clients sowie der Fleet-TCP-Client verbinden sich beim nächsten Aufruf nach einem Backend-Verbindungsabbruch erneut. Über `client.service(name)` bezogene Service-Handles bleiben nutzbar: Jeder Aufruf löst den Service über die aktuelle Verbindung auf. Netron bleibt weiterhin für Discovery, Serialisierung, Remote Properties und Stream-Transport zuständig.

Wiederholte oder gleichzeitige Aufrufe von `Netron.connect(address)` teilen sich einen persistenten Peer auf dieser Instanz. Eine explizite Ersetzung bricht eine veraltete geplante Wiederverbindung ab. Separate Principals oder unabhängig gehaltene Verbindungen erfordern separate Netron-Instanzen mit eindeutigen IDs.

Binäre Transport-Handshakes haben eine begrenzte Lebensdauer. Ein Disconnect weist eine unvollständige Verbindung sofort ab; das Stoppen von Netron bricht ausstehende Handshakes und Reconnect-Timer ab. Ein verspäteter Disconnect einer früheren Verbindung kann einen Ersatz-Peer mit derselben Identität nicht entfernen.

Ein bereits gesendeter Aufruf, bei dem die Verbindung abbricht, wird sofort mit `TransportLostError` einschließlich seiner `pendingPacketId` abgewiesen. Dies ist ein unbekanntes Ergebnis, kein Request-Timeout. **Er wird niemals automatisch erneut ausgeführt:** Eine fehlende Antwort beweist nicht, dass eine Mutation nicht festgeschrieben wurde. Prüfen Sie die Operations-ID oder den aktuellen Zustand, bevor Sie entscheiden, ob Sie den Aufruf erneut absetzen. Live-Streams und Referenzen, die zur alten Verbindung gehörten, müssen von ihrem Consumer erneut geöffnet werden.

Während eines geordneten Handoffs erhalten neue Anfragen und Tasks eine explizite `SHUTTING_DOWN`-Ablehnung, während angenommene Arbeit abgearbeitet wird. Ein erzwungener Verbindungsabbruch kann dennoch dazu führen, dass eine Antwort nicht mehr verfügbar ist. Die Zustellung persistierter Logs und Metriken ist ein separates Protokoll: Journale/Outboxen behalten die ursprünglichen IDs bis zur Bestätigung eines Datenbank-Commits, sodass verlorene Bestätigungen sicher erneut gesendet werden können. Siehe [Erfassung, Persistierung und Replay](./observability.md#capture-persistence-and-replay). Generische RPC-Aufrufe, Live-Streams und beliebige Event-Handler erhalten durch einen Transport-Reconnect keine dauerhafte Zustellung.

Aktualisieren Sie langlebige Consumer auf diesen Client, bevor Sie sich auf das Ersetzen des Backends verlassen. Ein Update des Backends kann keinen Client-Code ersetzen, der bereits in einem anderen Prozess geladen ist; ältere Consumer, die einen rohen Service-Proxy behalten, benötigen einen separaten, kontrollierten Neustart mit der aktualisierten Abhängigkeit. Pinnen Sie diese Abhängigkeit unabhängig vom Backend, insbesondere bei Anwendungen mit registrierten Laufzeit-Integritätsprüfungen.

## Kurzlebige Socket-Probes {#short-lived-socket-probes}

Titan PM prüft alte Unix-Socket-Dateien, bevor eine Entfernung in Betracht gezogen wird. Eine aktive Verbindung bleibt bis zum ersten Server-Greeting, bis EOF oder bis zu einer begrenzten Frist von 250 ms geöffnet; nur ein explizites `ECONNREFUSED` auf einem alten, nicht mehr zugeordneten Pfad erlaubt die Entfernung. Dies verhindert ein sofortiges Schließen, noch bevor eine beibehaltene Anwendung während des Backend-Starts ihr Greeting sendet.

Netron bricht ein noch nicht gesendetes Greeting ebenfalls ab, wenn die Verbindung geschlossen wird, und beobachtet das Schreibergebnis. Ein erwartetes Schließen vor dem Handshake ist ein Debug-Ereignis; ein Schreibfehler auf einer offenen Verbindung ist ein Fehler mit `connectionId`, Transport und `phase: handshake`. Unterdrücken Sie nicht sämtliche Transport-Schreibfehler: Ein fehlgeschlagener Anwendungs-RPC erfordert eine eigene Zustellungsbewertung.

## Unterbrochene Operation {#interrupted-operation}

Prüfen Sie den Fehler des ursprünglichen Befehls und das private Execution-Verzeichnis, bevor Sie Maßnahmen ergreifen. Geben Sie Checkpoint-Inhalte niemals aus und veröffentlichen Sie sie nicht: Sie enthalten die aufgelöste Konfiguration sowie Umgebungsvariablen.

| Zustand | Aktion |
| --- | --- |
| Vorbereitet, ursprüngliches Backend ist noch nicht abgetreten | `omnitron backend abort /absolute/private/handoff-ID.json` nimmt es wieder auf |
| Backend abgetreten oder Kandidat fehlgeschlagen; kein Backend aktiv | `omnitron backend recover /absolute/private/handoff-ID.json` stellt das vorherige Artefakt mit einer neuen Epoche wieder her |
| Nachfolger ist bereit, aber die Veröffentlichung der Auswahl wurde unterbrochen | `backend recover` validiert Artefakt, Owner, Epoche und Inventar und bestätigt anschließend diesen bestehenden Prozess |
| Backend-Marker gehört zu einem unbeteiligten aktiven Prozess oder dem ursprünglichen aktiven Backend | Recovery verweigert die Übernahme; prüfen Sie ihn oder brechen Sie eine Vorbereitung ab, bei der das ursprüngliche Backend noch nicht abgetreten ist |
| Owner beendet, Inventar geändert oder Checkpoint veraltet | Automatische Recovery wird verweigert; gleichen Sie den tatsächlichen Anwendungszustand ab, bevor Sie Wartungsarbeiten planen |
| Journal-Commit ist unsicher | Recovery liest den dauerhaften Grant, bevor eine weitere Epoche vorbereitet wird |

Recovery-Checkpoints beschreiben einen bestimmten Austauschvorgang, kein fortlaufend aktualisiertes Backup des Projektzustands. Sie dürfen nach unabhängigen Konfigurations- oder Anwendungsänderungen nicht erneut abgespielt werden.

## Diagnose und Zugriff {#diagnostics-and-access}

`omnitron status --json` enthält `execution`; `omnitron backend status --json` meldet Owner-PID/Identität, Controller-Epoche, Phase, Alter der Beobachtung und Blocker. Eine fehlende Owner-Verbindung macht den Anwendungszustand unbekannt. Das Backend schließt aus einem Ausfall des Steuerungskanals nicht darauf, dass Anwendungen gestoppt wurden. `execution.connection` meldet `connected`, `unavailable` oder `owner-changed`, den Zeitstempel der letzten erfolgreichen Beobachtung sowie einen konkreten Fehler. Eine Beobachtung, die älter als fünf Sekunden ist, gilt als nicht verfügbar, noch bevor eine fehlgeschlagene Anfrage zurückkehrt. `omnitron backend status` verwendet den unabhängigen Control-Status-Endpunkt, falls das Anwendungsinventar nicht gelesen werden kann. Console Settings → General zeigt dieselben Verbindungsinformationen und die Guardian-PID der unabhängigen Überwachung an; die Statusleiste kennzeichnet beibehaltene Anwendungszählungen als veraltet und prüft die Erreichbarkeit des Backends unabhängig.

Wenn sowohl der Owner als auch das Backend `df0cf685` enthalten, tauschen routinemäßige Status-Polls und Handoff-Prüfungen Prozessidentitäten, Health-Status und Event-Cursor aus. Eine Anfrage nach der jüngsten Ausgabe einer Anwendung liest deren Tail bei Bedarf. Während eines Rolling Upgrades verwendet ein älterer Peer weiterhin das vollständige Inventar. Der reguläre Befehl `omnitron logs` liest weiterhin erfasste Datensätze einschließlich der beibehaltenen Historie.

Der begrenzte Live-Beobachtungspuffer des Owners speichert 10.000 Ereignisse. Er ist nicht das dauerhafte Log-Archiv. Aktualisierte Owner/Backend-Paare erfassen vollständige Anwendungsdatensätze in einem privaten SQLite-Journal und bestätigen exakte IDs sowie Inhalte erst nach dem Datenbank-Commit und der Dateiprojektion. `capture: legacy-owner` kennzeichnet den älteren flüchtigen Pfad, dessen Live-Log-Nachrichten auf 4.096 Zeichen gekürzt werden können; ein reines Backend-Update kann dies nicht beheben. Nicht bestätigte Live-Beobachtungen können nach einem Austausch erneut abgespielt werden, und ein Pufferüberlauf bleibt als Diagnosemeldung sichtbar. Nutzen Sie den [Ingestion-Status](./observability.md#interpreting-diagnostics) und Replikationsbelege, um die dauerhafte Zustellung unabhängig vom Live-Puffer zu bewerten.

Menschliche Viewer-, Operator- und Administratorrollen sowie die explizite Mesh-Observer-Identität können den Backend-Status lesen. Die Aktivierung von Artefakten erfordert den lokalen Administrator-Unix-Socket. HTTP-Administratoren können diese private Steuerungsadresse nicht beziehen. Netron setzt die Methoden-Policy für die Identität des Aufrufers durch. Die lokale CLI verwendet die vom Betriebssystem autorisierte Administrator-Identität auf dem Unix-Socket. Console verwendet das angemeldete Konto über HTTP und WebSocket. Pfade zu ausführbaren Artefakten werden ausschließlich über die lokale administrative Schnittstelle akzeptiert.

Die lokale Anwendungstopologie verbleibt im Owner. Öffentliche Backend-Transporte verbinden sich über ein Update hinweg erneut. Direkte externe Consumer von Anwendungs-Services, die über den früheren Netron-Transport des Daemons bereitgestellt wurden, werden nicht automatisch an den Owner weitergeleitet; validieren Sie diese Integrationen, bevor Sie die residente Ausführung aktivieren.

`OMNITRON_HOME=/absolute/instance` wählt ein isoliertes Daemon-Zustandsverzeichnis für Tests oder eine separat konfigurierte Instanz aus. Console-Container erhalten einen instanzspezifischen Namen und ein Ownership-Label; die Standardinstanz behält `omnitron-nginx`. Ein Legacy-Container muss seine Eigentümerschaft über seinen Konfigurations-Mount nachweisen, bevor er ersetzt oder gestoppt werden kann. Das Herunterfahren einer Instanz ohne aktivierte Console entfernt niemals einen Console-Container. Anwendungspfade und Stack-Infrastruktur werden nicht neu zugeordnet; eindeutige Listener und eine eigene Infrastrukturkonfiguration sind weiterhin erforderlich. Ändern Sie nicht die `HOME`-Variable der Shell, um einen Daemon zu isolieren.

## Eine Flotte verwalteter Backends aktualisieren {#upgrade-a-fleet-of-managed-backends}

Ein eigenständiger Controller kann ein Omnitron-Backend auf bis zu 128 registrierten Remote-Linux-Servern mit unabhängiger systemd-Überwachung verteilen und aktivieren. Alle Ziele müssen über einen fixierten SSH-Hostschlüssel, einen fehlerfreien Ausführungs-Owner und einen Guardian verfügen, der `kernelHandoff@1` ankündigt. Der Controller aktualisiert die Server in der angeforderten Reihenfolge und verifiziert jeden Handoff, bevor er den nächsten Server zur Aktivierung kontaktiert. Anwendungsprozesse bleiben bei ihrem bestehenden Owner.

Bei der Flottenplanung wird auf jedem Node das reguläre `backend upgrade --check` des Kandidaten ausgeführt. CLI, Console und ein lokales Upgrade verwenden daher dieselben Owner-Verträge, denselben attestierten Datenbankbereich und dieselben Regeln zur Migrationskompatibilität. Ein eigenständiger Worker prüft seine SQLite-Registry; ein Controller oder ein eingebundener Worker prüft zusätzlich die PostgreSQL-Registry. Kompatible Prüfsummen-Metadaten setzen einen Guardian voraus, der diese verifizieren kann. Tatsächliche Schemaänderungen erfordern weiterhin die separate Datenbank-Transition; die Flotte wendet keine Migrationen an und umgeht keine Ablehnung durch den Guardian. Der Supervisor validiert beim Anwenden des geprüften Plans sowohl die Kandidaten- als auch die Live-Identitäten erneut.

Qualifizieren Sie bei einem älteren Guardian dessen Transition vor dem Wartungsfenster auf nativem Linux. Führen Sie die Repository-Fixture auf einem isolierten nativen Host aus oder nutzen Sie den Workflow **Qualify a managed backend handoff** mit den vollständigen Commits der aktiven sowie der Kandidatenversion und der exakten Ziel-Node-Version. Für die Qualifizierung aus verifizierten lokalen Quellen sind weder eine Veröffentlichung auf GitHub noch auf npm erforderlich. Das Ergebnis muss die exakt getesteten Artefakte und Runtime-Rollen ausweisen; ein reiner Container-Test qualifiziert keine native Dienstüberwachung. Der Test startet eine Anwendung, ersetzt den Guardian, verifiziert die Owner-Identität und führt ein Backend-Update sowie einen Rollback durch, während Anwendungsanfragen und Logs überprüft werden.
Das vollständige native Szenario aktualisiert zuerst den Guardian und verifiziert anschließend unter diesem Guardian den Backend-Austausch und Rollback, die Absturzwiederherstellung sowie den Guardian-Rollback bei unterbrochenem Koordinator. Das separate Szenario `--backend-only` behält den ursprünglichen Guardian bewusst bei und qualifiziert nur diesen enger gefassten Vorgang.

Dieselbe native Fixture qualifiziert mit `--owner-roundtrip` auch den Austausch eines Ausführungs-Owners. Sie verifiziert, dass der geprüfte Bestand exakt seine private Zähler-Anwendung und keine eigenen Container enthält, und nutzt dann den regulären Digest-gebundenen Stack-Stopp. Derselbe Vorgang funktioniert mit dem beibehaltenen alten Backend und dem Kandidaten; diese Fixture qualifiziert nicht die separate Erweiterung zur Infrastruktur-Beibehaltung. Sie bestätigt das saubere Herunterfahren des alten Owners, wählt den Kandidaten über die öffentliche CLI aus und startet eindeutige Test-Betriebssystemdienste neu. Der Stack muss bis zu einem expliziten Start gestoppt bleiben. Die Fixture wiederholt die Sequenz für den Rollback, vergleicht das vorhandene Migrationsjournal exakt und prüft, ob jeder protokollierte Testprozess beendet wurde. Das Producer-Journal wird über beide Owner-Wechsel hinweg mit dauerhaften SQLite-Log-Zeilen verglichen: Zeitstempel und mehrzeiliger Text müssen ohne Verluste oder Duplikate übereinstimmen. Jeder private Linux-Owner-/Guardian-Dienst ist inklusive seiner Kindprozesse auf 2 GiB Arbeitsspeicher, eine CPU und 128 Tasks begrenzt. Dieses Szenario erfordert in einer realen Installation eine Anwendungspause; ein erfolgreicher Backend-Handoff qualifiziert keinen Owner-Austausch.

Ausführungs-Owner, Guardian und aktives Backend können drei unterschiedliche Runtimes verwenden. Beobachten Sie jede Rolle unabhängig voneinander und qualifizieren Sie die exakte Kombination mit `--initial-guardian` und `--initial-backend`; wenn diese Parameter weggelassen werden, greifen beide standardmäßig auf das Owner-Artefakt zurück. Ein Rollback stellt jede ursprüngliche Rolle wieder her. Zum Beispiel vom Stammverzeichnis des Repositorys aus:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Um einen Entwicklungs-Stack und ein fixiertes Anwendungs-Release durch denselben Owner-Austausch zu testen, fügen Sie dem Befehl `--application-sdk <installed-package>` und `--application-sdk-commit <full-sha>` hinzu. Entnehmen Sie den SHA-Hash dem geprüften Anwendungs-Release. Vor dem Erstellen der Dienste verifiziert die Fixture den installierten Paketnamen, den sauberen Build-Stempel und den Commit. Das Ergebnis protokolliert den Commit des Anwendungs-Frameworks zusammen mit dem Commit und dem Artefakt-Hash des Ausführungs-Owners. Dies unterstützt ein unabhängig vom Controller veröffentlichtes Anwendungs-SDK.

Verwenden Sie versiegelte Einweg-Artefakte, die für den Host und seine exakte Node-Version erstellt wurden. Die Fixture nutzt private Anwendungsdaten und eindeutige launchd-/systemd-Jobs. Unter Linux ist die Berechtigung zum Erstellen der isolierten Systemdienste erforderlich. Die native GitHub-Qualifizierung umfasst den Owner-Austausch sowie den Rollback mit der ausgewählten vorherigen und der Kandidatenversion; bei einem separat versionierten aktiven Owner muss vor der Aktivierung dennoch dessen exakte Rollenkombination geprüft werden.

Für ein Projekt, das einen MASTER-Controller benötigt, verwenden Sie dieselbe Fixture mit `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Dies ist ein separater Modus gegenüber `--owner-roundtrip` und `--backend-only`. Die JSON-Datei muss sich im Besitz des Aufrufers befinden, eine reguläre Datei sein, die Berechtigung 0600 besitzen sowie explizite Werte für `port` und `httpPort` enthalten. Bereiten Sie eine separate Loopback-PostgreSQL-Datenbank vor und übergeben Sie deren URL als `OMNITRON_DATABASE_URL`. Das Szenario exportiert `managedMasterScenario(context)`, nutzt `context.createClient()` für öffentliche Dienste, registriert seine Kind-PIDs mit `context.track(...)` und gibt erst dann `{ success: true }` zurück, wenn seine Zusicherungen bestanden sind. Die gemeinsame Fixture verwaltet den nativen Owner-/Guardian-Lebenszyklus sowie die Bereinigung; das Szenario darf keinen weiteren anonymen Daemon starten und keine Migrationen duplizieren. Externe Datenbank-/Store-Fixtures bleiben in der Verantwortung des Aufrufers. Ein expliziter Unix-`DOCKER_HOST` wird an die native Runtime weitergeleitet, wobei konkurrierende Docker-Context-/TLS-Selektoren bereinigt werden.

Betriebssystem-Unit-Dateien der Fixture werden exklusiv erstellt und nach Identität, Inhalt und Berechtigungen nachverfolgt. Ein geprüfter Guardian-Plan autorisiert ausschließlich seinen exakten Austausch; die Bereinigung lehnt eine ausgetauschte Datei ab. Dies schützt unbeteiligte Dienste selbst dann, wenn die Einrichtung oder die Transition unterbrochen wird. Hierbei handelt es sich um isolierte Qualifizierungswerkzeuge, nicht um einen alternativen Produktions-Aktivierungspfad.

Eine fehlgeschlagene Verfügbarkeitsprüfung erfasst ihre Transitionsphase, getrennte HTTP- und Owner-RPC-Ergebnisse samt Laufzeiten, zurückgegebene Prozessidentitäten sowie die Event-Loop-Verzögerung des Beobachters. Prüfen Sie `availability-probe-failed` in der Ausführungsausgabe und `probe-failures.jsonl` im beibehaltenen Fixture-Verzeichnis. Die Anwendung meldet außerdem langsame Schreibvorgänge des erwarteten Log-Nachweises der Fixture. `availability-final` und die beibehaltene Datei `availability-summary.json` bewahren die Prüfungszähler selbst dann, wenn eine spätere Phase fehlschlägt. Der unterbrochene Koordinator speichert seine stdout-, stderr- und abschließenden Fehlerdaten in `coordinator-result.json`; sein 180-Sekunden-Checkpoint-Budget schließt die vollständige Artefaktverifizierung ein. Der Ausfall eines Kindprozesses wird sofort gemeldet, statt als Bereitschaftsprüfung erneut versucht zu werden. Die Zeitlimits für HTTP- und RPC-Prüfungen bleiben unverändert. Ein Verfügbarkeitsfehler weist die Qualifizierung selbst dann zurück, wenn die Lebenszyklus-Transitionen erfolgreich sind; die vollständige Log-Aufbewahrung ist eine separate Prüfung.
Nutzen Sie für die einmalige Installation das [Verfahren zur Guardian-Transition](#updating-the-guardian). Der Flotten-Handoff beginnt erst, nachdem der Guardian das Protokoll unterstützt. Die erste Verwaltungs-Runtime muss über einen separat qualifizierten nativen Pfad installiert werden, statt einen älteren Guardian zu einem nicht unterstützten Flotten-Handoff aufzufordern.

### Den Batch auf dem Controller veröffentlichen {#publish-the-batch-to-the-controller}

Erstellen und qualifizieren Sie denselben sauberen Git-Commit für jede unterschiedliche Linux-Architektur und exakte Node-Version in der Flotte. Importieren Sie die versiegelten Verzeichnisse unter dem Daemon-Konto des Controllers. Eine Release-Pipeline kann diesen Schritt einmal pro Variante ausführen. Mehrere Server können denselben Build wiederverwenden.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Der private Katalog protokolliert den Quell-Commit, die Zielplattform und Node-Version, den SHA-256-Hash der Runtime, den SHA-256-Hash des komprimierten Archivs sowie die Byte-Anzahl. Ein wiederholter Import desselben Builds ist unbedenklich. Eine abweichende Runtime für denselben Commit und dasselbe Ziel erfordert die Behebung der Build-Abweichung. Der Publisher kann fremde Architekturen aufnehmen, ohne das enthaltene Node-Binary auszuführen. Nur der lokale Publisher kann Dateisystempfade bereitstellen.

Der empfangende Node validiert Archiveinträge vor dem Entpacken und stellt die Berechtigungen jeder validierten regulären Datei wieder her, bevor der versiegelte Runtime-Hash verifiziert wird. Ausführungsbits bleiben selbst dann identisch, wenn der Dienst `umask 077` verwendet; der Empfänger ändert die prozessweite Maske nicht. Spezielle Modusbits, für Gruppen oder andere beschreibbare Einträge, Links außerhalb der validierten Archivstruktur sowie Eigentümerwechsel werden abgelehnt. Die Verteilung ändert weder die ausgewählte Runtime noch startet sie ein Backend.

### Verteilen, prüfen und aktivieren {#distribute-review-and-activate}

Für ein Canary-Deployment mit anschließender Produktionsfreigabe ersetzen Sie den Platzhalter durch den tatsächlichen 40-stelligen Commit und die registrierten Node-Namen. Ohne Node-Argumente wählt der Controller alle registrierten Remote-Nodes in alphabetischer Reihenfolge ihrer Namen aus. Der lokale Controller verfügt über ein eigenes Handoff-Verfahren.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Für einen qualifizierten Batch innerhalb eines geplanten Wartungsfensters lassen sich Verteilung, Qualifizierung und Aktivierung über einen einzigen Befehl anfordern.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Mit `--stage` ordnet der Controller jede aktive Runtime exakt einer Katalogvariante zu, überträgt sie über die registrierte SSH-Verbindung und weist die empfangende Installation an, sie zu verifizieren und zu speichern. Durch das Staging bleibt die aktive Auswahl unverändert. Lassen Sie `--stage` weg, um Builds zu prüfen, die bereits über `omnitron backend install <runtime>` installiert wurden. Ein einziges blockiertes Ziel verhindert die Aktivierung des gesamten Plans. Ein erfolgreicher Plan erfasst exakt das Rollback-Artefakt, den Kandidaten, die aktuelle Auswahlrevision, die Backend-PID, den Owner sowie das Anwendungsinventar. Zudem bindet er den effektiven Konfigurations-Digest sowie die exakten Backup-Operations-IDs und -Revisionen. CLI und Console zeigen diese Abbruchberechtigungen vor dem Anwenden an; abgeschlossene Backup-Archive bleiben erhalten.

Öffnen Sie in Console **Nodes → Managed backend updates → Plan update**. Wählen Sie einen Katalog-Commit aus und selektieren Sie die Server in Canary-Reihenfolge, oder wählen Sie explizit **All registered remote nodes**. Eine leere Auswahl autorisiert nicht die gesamte Flotte. Aktivieren Sie **Stage from controller catalog**, falls eine Verteilung erforderlich ist. Prüfen Sie die Ergebnisse pro Server und wählen Sie **Apply reviewed plan**. Der Parameter `?rollout=<plan-id>` in der Nodes-URL und `fleet rollout status <plan-id>` verweisen auf denselben persistierten Vorgang. CLI und Console zeigen den Gesamtstatus des Batches sowie das Ergebnis jedes Ziels an. Falls die Vorbereitung blockiert ist, prüfen Sie das betroffene Ziel in Console oder dessen Feld `data.targets[].reason` in `omnitron --json fleet rollout status <plan-id>`. Der Grund beschreibt die fehlgeschlagene Prüfung. Meldet der Guardian beispielsweise einen laufenden Vorgang, prüfen Sie diesen Vorgang, bevor Sie einen neuen Plan vorbereiten. Der ursprüngliche Beleg bleibt unter seiner ID verfügbar.

Das erweiterte Workspace-Source-Bundle-Panel meldet einen separaten Legacy-Vorgang. Nach jedem erfolgreichen Handoff prüft der Controller die Anwendungsbereitschaft sowie die Owner-Identität und fährt mit dem nächsten Server fort. Wenn Ihr Abnahmeverfahren zusätzlich erfordert, dass ein Replikations-Watermark voranschreitet, eine öffentliche Transaktion erfolgreich abgeschlossen wird oder ein Operator das Ergebnis prüft, verwenden Sie einen eigenen Plan für das Canary-Deployment. Schließen Sie diese Prüfung ab, bevor Sie einen zweiten Plan für die verbleibenden Server einreichen. Administrative Sitzungen können einen Rollout vorbereiten, starten und abgleichen. Lesezugriff ermöglicht es Operatoren und Betrachtern, den Fortschritt zu verfolgen. Bei jedem Servervorgang wird die Berechtigung des auslösenden Administrators erneut geprüft.

Eine reguläre Pool-Rotation kann nach der Qualifizierung eine PID oder einen Inventar-Digest verändern. Falls die Verteilung noch nicht begonnen hat, erstellen Sie einen neuen Plan und prüfen Sie dessen aktuelle Identitäten. Bewahren Sie den ursprünglichen Beleg für das Audit auf. Eine Ablehnung wegen veralteter Daten ist kein Beleg dafür, dass eine Aktivierung stattgefunden hat oder ein Rollback gelaufen ist. Prüfen Sie nach Beginn der Verteilung die ursprüngliche ID. Verfolgen Sie einen noch laufenden Vorgang weiter und klären Sie ein unbestimmtes Ergebnis, bevor Sie einen weiteren Plan erstellen.

Die automatische Wiederherstellung folgt der bestätigten Controller-Freigabe des Nachfolgers und bewahrt die geprüfte Konfiguration. Ihre Abbruchliste ist leer: Ein Rollback kann keine Backups abbrechen, die nach der ursprünglichen Prüfung gestartet wurden. Ein neuer aktiver Versuch muss abgeschlossen sein, bevor ein Rollback auslaufen kann. Historische Pläne ohne geprüfte Backup-Zulassung bleiben lesbar, können aber nicht aktiviert werden; erstellen Sie für das aktuelle Protokoll einen neuen Plan.

### Akzeptierten Node zurücksetzen {#reverse-an-accepted-node}

Setzen Sie ein erfolgreich akzeptiertes, gesundes Ziel mit einer neuen Plan-ID zurück. Geben Sie genau einen Node an und verwenden Sie dessen vorherigen vollständigen Source-Commit. Seine beibehaltene Runtime ist bereits installiert, lassen Sie `--stage` daher weg.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Prüfen Sie das JSON vor der Anwendung. Bestätigen Sie, dass genau ein bereites Ziel vorliegt und Owner-Identität sowie PID unverändert sind. Sein `previous`-Wert muss mit der akzeptierten Runtime übereinstimmen. Sein `candidate`-Wert muss dem vollständigen SHA-256 entsprechen, der für diesen Node in der Forward-Quittung gespeichert wurde. Das JSON gibt vollständige Hashes aus.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Wenn sich die Bereitschaft verschlechtert hat, stoppen Sie weitere Updates und prüfen Sie Auswahl, Owner und Inventar. Gleichen Sie eine unsichere Quittung zuerst ab. Der Abgleich beobachtet das Ergebnis, ohne es rückgängig zu machen. Ein abgelehnter Umkehrplan erfordert ein separat geprüftes Fenced-Recovery-Verfahren.

### Einen Batch verfolgen oder ein unterbrochenes Handoff wiederherstellen {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Die Planung gibt eine ID zurück, während die Qualifizierung weiterläuft. Mit `--apply` wartet die CLI auf die Qualifizierung, bevor sie die geprüfte Identität übermittelt. Verwenden Sie `--json` für die Automatisierung und `--request-id <uuid>`, wenn ein Aufrufer eine idempotente Planung benötigt. Dieselbe ID bindet den angeforderten Commit, die Node-Auswahl und die Staging-Wahl. Wird ein Client nach der Übermittlung geschlossen, verbleibt die akzeptierte Arbeit auf dem Controller.

Bei einem Aktivierungsfehler stoppt der Controller die Zuteilung weiterer Nodes und protokolliert das beobachtete Ergebnis. Vor der Zuteilung belässt eine Ablehnung die bestehende Instanz im Betrieb. Ein Ziel mit dem Status `failed` kann eine unveränderte ursprüngliche Runtime, PID und Auswahlrevision beschreiben. Ein Ziel mit dem Status `rolled-back` erfordert den Nachweis einer Aktivierung mit anschließender Rückkehr zur gepinnten vorherigen Runtime. Das bloße Vorhandensein des vorherigen Artefakts beweist keinen Rollback.

Ein bestätigter Kandidat mit fehlgeschlagener Bereitschaft kann zurückgegeben werden, solange der Guardian weiterhin die Eigentümerschaft verifiziert. Zuvor erfolgreiche Nodes behalten ihre akzeptierten Versionen. Ein Batch kann daher den Status `failed` haben, während ein früheres Ziel `succeeded` ist und spätere Ziele nie zugeteilt wurden. CLI und Console bewahren diese Ergebnisse pro Ziel auf, einschließlich des maßgeblichen Abgleichsergebnisses, solange ein nachfolgender Lesevorgang nicht verfügbar ist.

Eine nach der Zuteilung ausgestellte Quittung mit dem Status `uncertain` blockiert ein neues Rollout, bis der Abgleich die Live-Nachweise geprüft hat. Der Abgleich beobachtet den Node, ohne das Handoff erneut abzuspielen oder eine fehlerhafte Anwendung zu reparieren. Kann die Identität nicht nachgewiesen werden, bleibt der Vorgang unsicher. Erstellen Sie nach der Prüfung eines Endergebnisses einen neuen Plan für alle verbleibenden Nodes.

Gewählte Multi-Controller-Cluster erfordern empfängerseitiges Fencing über Leader hinweg; dieser Workflow lehnt die Zuteilung in dieser Konfiguration ab. Ein Upgrade des Execution Owners, ein Wechsel der Node-Versionen oder die Anwendung von Schemaänderungen erfordern jeweils einen separat qualifizierten Übergang. Der lokale Console-Container folgt dem Veröffentlichungsverfahren seines Controllers.

### Erhalt von Service-Unit-Dateien {#service-unit-file-preservation}

Die Systemd-Wiederherstellung bewahrt Eigentümer und Berechtigungsbits der geprüften Service-Datei, auch unter einer restriktiven Prozess-Umask. Sie schreibt eine exklusive temporäre reguläre Datei, führt einen Flush durch, prüft die ursprüngliche Identität sowie den Inhalt erneut, ersetzt die Datei anschließend atomar und führt einen Flush für deren Verzeichnis aus. Ein Symlink an einem der beiden Pfade oder eine gleichzeitige Änderung lehnt die Ersetzung ab, anstatt dem Link zu folgen.
