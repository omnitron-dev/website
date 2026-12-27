---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Schlagen Sie Befehle nach Aufgabe nach, prüfen Sie, was eine Überprüfung autorisiert, und finden Sie den passenden Operator-Leitfaden."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "4b96cc98377b8b22"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist die einzige Binärdatei. Verwaltungsbefehle nutzen Netron-RPC
über `~/.omnitron/daemon.sock`. Lokale Build-, Konfigurations- und Migrationsbefehle
werden im CLI-Prozess ausgeführt; Anwendungsmigrationen können ohne einen
laufenden Daemon ausgeführt werden.

Verwenden Sie `omnitron <group> <command> --help`, um die Optionen in Ihrer Installation zu prüfen. Diese Seite folgt der [Quellrevision im API-Index](../reference/api-index.mdx). Einige Befehle erfordern einen neueren Controller als den in einem veröffentlichten Paket.

## Einen laufenden Node prüfen {#check-a-running-node}

Beginnen Sie mit schreibgeschützten Prüfungen. Ersetzen Sie `edge` durch einen Namen aus der Liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Was Sie wissen möchten | Wo Sie nachsehen sollten |
| --- | --- |
| Welcher Code hat die Anfrage gesendet? | Die CLI-Version gehört zu dem Rechner, auf dem der Befehl ausgeführt wird – auch bei einer Remote-Anfrage. |
| Wurde der gesamte Node aktualisiert? | Vergleichen Sie das Paket und den Git-Commit in jeder Backend-, Owner- und Guardian-Zeile. Eine Backend-Übergabe kann die anderen Rollen auf einem früheren Build belassen. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung und die Owner-Epoche, bevor Sie den Prozessstatus interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse enthalten. Verbreitern Sie Ihr Terminal und lesen Sie die eingerückten Prozesszeilen für deren Namen, Zustände und PIDs. Ein Gedankenstrich bedeutet, dass für diese Zeile keine PID übermittelt wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` zur Bestätigung von Zustand und Release. Ein Online-Prozess kann noch auf eine Abhängigkeit warten. |

Ältere Peers lassen möglicherweise eine Version oder Kindprozesse weg. Behandeln Sie `not reported` als fehlenden Nachweis. Für die Automatisierung fordern Sie `omnitron --json remote status edge` an und prüfen die zurückgegebenen Rollen und Anwendungsgenerationen.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage aus und geben Sie die Namen aus `omnitron stack list` ein. Dieser
Builder formatiert nur schreibgeschützte Befehle. Namen bleiben in Ihrem Browser.
Führen Sie den resultierenden Befehl selbst gegen den vorgesehenen Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie dann auf zwei gesunde Beobachtungen
derselben Prozesse. Ändern Sie `reports` und `dev` auf Ihr Projekt und Ihren Stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Zwischen den Beobachtungen kann ein Ersatzprozess online gehen.
Die CLI prüft die Generation, die PID und die Neustartanzahl jedes Prozesses zusammen
mit den Nachweisen für Release, Start und Infrastruktur. Ein Identitätswechsel
startet ein neues Beobachtungspaar. Eine Zeitüberschreitung lässt den Stack unberührt.

Wenn eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management),
bevor Sie sich für einen Start entscheiden. Bei einer Remote-Übertragung vergleichen Sie den Vorgang
mit dem [Deployment-Eintrag](#trace-a-deployment). Sie können auch
[denselben Bereich in Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Env                              | Wirkung                                                |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Maschinenlesbares JSON; unterdrückt Spinner und Styling |
| `--version`                               | CLI-Version ausgeben                                   |
| `--help`                                  | Befehlsbezogene Hilfe                                  |

Befehle, die `--json` unterstützen, geben ein `{ "ok": true, "data": ... }`-Ergebnis
auf stdout aus; Fehler verwenden `{ "ok": false, "error": ... }` auf stderr. Die Maschinenausgabe
ist ein expliziter Aktionsvertrag. Nicht unterstützte Befehle lehnen das Flag **vor dem
Laden oder Ausführen ihrer Aktion** mit Exit-Code `2`, dem Code
`JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"` ab; sie führen den Vorgang nicht erst aus,
um sich danach über die Ausgabe zu beschweren. Dies gilt auch für
`OMNITRON_OUTPUT=json`, verschachtelte Befehle und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet
`JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Sein Vorgang wurde möglicherweise bereits
abgeschlossen: Prüfen Sie den Zustand vor einem erneuten Versuch. Endliche Befehle validieren ihre Ausgabe
und leeren stdout und stderr vor dem Beenden vollständig, sodass große Log-Exporte vollständig bleiben,
wenn sie per Pipe an einen anderen Prozess weitergeleitet werden. Prüfen Sie sowohl das JSON-Ergebnis als auch den Exit-Status.

## Befehlsindex {#command-index}

| Gruppe | Befehle |
| ----- | -------- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Austausch** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Controller-Builds** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Release-Zulassung** | `stack check-release <project> <stack> <id>` |
| **Entwicklungs-SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topologie** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **App-Lebenszyklus** | `start`, `stop`, `restart`, `reload` |
| **Information** | `list` (Alias `ls`), `status`, `config`, `init` |
| **Monitoring** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Skalierung** | `scale` |
| **Diagnose** | `doctor`, `inspect`, `exec`, `env` |
| **Datenbankschema** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, [Linux-Systemauslieferung](./cluster.md#linux-system-delivery), [Gateway-Staging](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Deployment** | `deploy app`, `deploy build`, `rollback` |
| **Infrastruktur** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Pipelines** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Backup** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodes** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Zugriff** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Wissensdatenbank** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topologie-Arbeitsbereich {#topology-workspace}

`omnitron topology refresh <project> [stack]` erfasst Bootstrap-Abhängigkeitsdeklarationen
explizit in einer privaten SQLite-Datenbank, ohne Anwendungen zu starten. Der Befehl erfordert Admin-Rechte,
verwendet begrenzte separate Leseprozesse und gibt Fehler pro Anwendung zurück, während
die letzten erfolgreichen Metadaten erhalten bleiben. Das Lesen des Graphen bleibt für Viewer verfügbar.
Aktualisieren Sie nach Anwendungs- oder Abhängigkeits-Rebuilds; prüfen Sie Quell-/Erfassungszeiten und
Abdeckungswarnungen mit `project topology` oder `topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um die
Deklarationen eines vorbereiteten Kandidaten für einen unabhängig verwalteten lokalen Stack auszulesen.
Der Administrator kann sie erfassen, während das vorherige Release noch läuft. Siehe
[lokale Release-Vorbereitung](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte und beobachtete
Platzierung aus. `export` schreibt portables JSON; `draft <project> <stack> <file>` speichert einen
revisionsgeschützten Entwurf; `plan` validiert ihn; `apply <project> <stack> <plan-id>`
übernimmt dieses Ziel. Die Übernahme ändert keine ausführbare Konfiguration und führt keine
Migration aus. Siehe [Topologie-Prüfung, Berechtigungen und Limits](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig `omnitron.migrations.ts`.
`--config` wählt eine Konfiguration aus; `--daemon` wählt explizit die
Daemon-Datenbank aus. `up --dry-run` zeigt eine Vorschau an, `up --to NAME` wählt ein Präfix aus und
`down --steps N` macht ein Suffix rückgängig. `verify` beendet sich mit Exit-Code 2, wenn die Integrität
unbekannt ist oder nicht übereinstimmt. Direkte `up`- und `down`-Aufrufe erfordern eine eigenständige Installation. Für eine Schemaänderung an einem geclusterten Controller verwenden Sie den überprüften Backend-Schema-Workflow. Siehe [Migrationskonfiguration und -wiederherstellung](./migrations.md).

## Backend-Austausch {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon die residente Ausführung
unterstützt. `backend upgrade <sealed-dist> --check` validiert ein Kandidaten- und
Rollback-Artefakt. Ohne `--check` ersetzt es ausschließlich ein Backend im Resident-Modus.
`backend abort <checkpoint>` bricht die Vorbereitung vor der Außerdienststellung ab;
`backend recover <checkpoint>` verweigert die Verdrängung eines nicht zugehörigen aktiven Backends; es kann einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde.
Übergeben Sie `--check` (`omnitron --json backend recover <checkpoint> --check`) für eine
schreibgeschützte Inspektion einer unterbrochenen Aktivierung, während die öffentliche Backend-API nicht
verfügbar ist; `--check` erteilt niemals die Kontrolle, schreibt keine Belege (Receipts) und startet kein Backend.
Für eine verwaltete macOS-Benutzerinstallation, deren wiederhergestellte vorbereitete Quelle ein
Bereitschaftszertifikat veröffentlicht hat und dann unter einer `unconfirmed`-Sperre beendet wurde, führen Sie
`omnitron --json backend recover --certified-source --check` aus, um den
zertifizierten Datensatz zu prüfen, und `omnitron --json backend recover --certified-source --review <sha256>`,
um die Fortsetzung mit demselben Release zu autorisieren, ohne dies mit einem Checkpoint-Argument
oder anderen Recovery-Flags zu kombinieren. Die Übergabe von `--review` zusammen mit einem positionalen Checkpoint
wird abgelehnt, damit eine Inspektion nicht versehentlich eine Wiederherstellung ausführt.

`omnitron backend install <sealed-runtime>` kopiert ein verifiziertes Release ohne Aktivierung in den dauerhaften Speicher. `omnitron backend installation --json` meldet die Startauswahl und eine unvollständige Aktivierung. `omnitron backend select <sha256>` wählt ein installiertes Release nur aus, während das Backend und der Execution-Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dieses schreibt die Auswahl nach erreichter Bereitschaft fest und bewahrt das Rollback auf. Der stabile Launcher ist `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI und behält dabei den separaten Management-Bootstrap für die Wiederherstellung bei. Falls ein vorheriges Update den Launcher auf einem älteren Release belassen hat, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dies verifiziert die ausgewählte installierte Runtime und aktualisiert den Launcher atomar unter der Installationssperre. Es wählt kein anderes Backend aus, startet weder Dienste noch Anwendungen neu und lehnt eine unvollständige Aktivierung ab. Routinemäßige Hilfe- und Versionsaufrufe lesen die private Auswahl, ohne die vollständige Backend-Artefaktzulassung zu wiederholen; Backend-Starts und -Übergänge verifizieren weiterhin die gesamte versiegelte Runtime.

Bevor Sie einen Neustart des Owners planen, installieren Sie den Kandidaten und führen Sie anschließend dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check
```

Das Ergebnis identifiziert das aktuelle sowie das vorgeschlagene Release und den Migrationsumfang. Sie können diese Prüfung ausführen, während Anwendungen online sind. Bei der Auswahl werden die Prüfungen unter der Installationssperre wiederholt, nachdem Backend und Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht seine vollständige SQLite-Migrationsregistrierung in beiden Releases. Controller, registrierte Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Registrierungen. Geänderte Worker-Migrationen erfordern einen separaten Datenübergang. Eine erfolgreiche Prüfung der Kaltauswahl belegt noch keine Live-Owner-Kompatibilität. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Die Warm-Backend-Prüfung erfordert `backendHandoffReviewProtocol: 1` auf dem Controller
und dem Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften
Controller, den Konfigurations-Digest und die genauen Backup-Versuche. Bei der Anwendung können
nur diese eigenen Versuche über ihre Journal-Revisionen abgebrochen werden. Der Kandidat validiert
vor der Außerdienststellung weiterhin den eingefrorenen Checkpoint; die Prüfung veröffentlicht kein
Wiederherstellungszertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang.
Ein eigenständiges Upgrade holt in diesem Befehl eine neue Zulassung ein; ein separates `--check`
ist eine Inspektion und keine dauerhafte Genehmigung. Fleet- und Local-Sync-Pläne behalten ihre
geprüfte Autorisierung über Aufrufe hinweg bei.

Für unterstützte unabhängige Dienste zeichnet `omnitron backend guardian prepare <sealed-runtime>` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan>` wendet ihn an oder setzt ihn fort, während der Execution-Owner und die Anwendungsprozesse beibehalten werden. Das bestehende Backend-Release wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank und speichert einen Plan für explizit geprüfte kompatible Erweiterungen. `omnitron backend schema apply <plan>` wendet ihn unter der gemeinsamen Migrationssperre an oder setzt ihn fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie die genaue Datenbankhistorie. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder Rollback zwischen seinen beiden versiegelten Releases. Legacy-Brücken, geänderte Definitionen, fremde Datenbanken und lokale Node-Schemaübergänge werden abgelehnt.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine Kaltauswahl nach einer bereits angewendeten Master-Erweiterung zu. Es prüft den privaten veröffentlichten Beleg (Receipt), die ursprünglichen versiegelten Releases, die tatsächliche Datenbank und die vollständige Migrationshistorie. Ein späterer Kandidat muss exakt denselben Master- und Node-Migrationsbaum aufweisen wie das Ziel des Plans. Der Befehl inspiziert die Datenbank lediglich; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Die eigentliche Auswahl erfordert weiterhin ein gestopptes Backend und einen gestoppten Owner. `--check` führt zudem die reguläre Infrastrukturprüfung durch und kann die Ausführung verweigern, solange eine andere Operation noch nicht abgeschlossen ist.

Verwenden Sie für `backend upgrade --check` die CLI des Kandidaten. Sie prüft die deklarierten Lebenszyklusverträge des Owners vor dem Entleeren (Draining) oder Delegieren; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, wenn das Backend diese meldet.

### Wiederherstellung nach einem Absturz des Execution-Owners {#recover-after-an-execution-owner-crash}

Ein unsauberes Beenden des Owners kann dazu führen, dass Anwendungsprozesse weiterlaufen. Ein neuer Owner kann
deren native Prozess-Handles nicht übernehmen, und ein regulärer Start lehnt einen unsauberen Beleg
aus demselben Boot-Vorgang ab. Sichern Sie die Absturznachweise und bereiten Sie ein Node-spezifisches Draining
und Rollback vor, bevor Sie verbleibende Anwendungen stoppen.

Unter macOS mit launchd oder unter Linux mit systemd-Systemdiensten
versiegelt `omnitron backend owner-reconcile prepare <worker-pids>` einen privaten
Wiederherstellungsplan. Geben Sie jede
vor dem Absturz aufgezeichnete Anwendungs-, Worker- und Nachfolge-PID als kommagetrennte
Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslebensdauern, den Host-Boot,
konfigurierte Dienste, das Controller-Journal und den unsauberen Owner-Beleg. Linux
erfasst zudem die konfigurierten cgroups; macOS erfasst die launchd-Domain, die native Boot-Session,
beobachtete Nachfolgeprozesse und deren beibehaltene Prozessgruppen. Der Befehl
schreibt ausschließlich private Plan- und Siegeldatensätze; er öffnet kein SQLite, stoppt keine Dienste und
sendet keine Signale an Anwendungen. Geänderte oder unversiegelte Legacy-Pläne erfordern eine neue Vorbereitung.

Nach dem separat genehmigten Drain erfordert `omnitron backend owner-reconcile acknowledge <absolute-plan>`, dass die alten Owner-Identitäten beendet sind, beide konfigurierten
Dienste gestoppt wurden, beobachtete Eigentümergruppen leer sind, jede aufgezeichnete Prozesslebensdauer erloschen ist
und Execution-Sockets nicht mehr im Kernel vorhanden sind. Unbekannte oder unvollständige Beobachtungen
sowie eine geänderte Konfiguration, ein geändertes Journal, eine geänderte Boot-Session oder ein geänderter Plan verweigern die Wiederherstellung. Nur ein nachweislich
verwaister Owner-Socket darf entfernt werden. Der ursprüngliche unsaubere Beleg wird archiviert; er wird
niemals verändert, um ein sauberes Herunterfahren vorzutäuschen.

Unter macOS deckt dieser Nachweis die übergebenen Identitäten, beobachteten Nachfolgeprozesse und
beibehaltenen Prozessgruppen ab. Reguläre launchd-Benutzer verfügen über keine zu cgroups äquivalente
Eingrenzung: Ein bereits abgekoppelter und neu zugeordneter (reparented) Prozess, der nie in dieser
Kohorte erfasst wurde, lässt sich nicht zuverlässig auffinden. Beziehen Sie unabhängig aufgezeichnete Nachfolgeprozesse
ein und überprüfen Sie den Drain; betrachten Sie eine leere Suche nach Prozessnamen nicht als Beweis.
Native `ps`-, `launchctl`-, `sysctl`- und `lsof`-Beobachtungen müssen alle erfolgreich sein.

Der macOS-Boot-Fence verwendet `kern.bootsessionuuid`, gemeinsam mit der Inspektion der Prozesslebensdauer.
Historischer `kern.boottime`-Text kann driften, während derselbe Kernel weiterläuft;
ein geänderter Zeitstempel beweist niemals einen Neustart. Ein unsauberer Legacy-Beleg erfordert
selbst dann einen expliziten Abgleich, wenn sich sein Text unterscheidet. Ein neuer Plan bindet die aktuelle
UUID und bewahrt gleichzeitig den vollständigen ursprünglichen Beleg sowie dessen Hash auf. Alte Pläne, die
auf Boot-Time-Text basieren, müssen neu vorbereitet werden. Tatsächlich saubere Legacy-Belege bleiben
weiterhin für den normalen Start berechtigt. Veraltete oder fehlerhaft formatierte Log-Writer-Identitäten bleiben
unbestätigt, solange ihre PID aktiv ist; Diagnosen erläutern die Unsicherheit, und die
Wiederherstellung wird erst fortgesetzt, nachdem die Beendigung auf nativer Ebene festgestellt wurde.

Ein kompatibler Ersatz-Owner verbraucht die Bestätigung einmalig unter einer Kernel-Sperre,
bevor er Anwendungen startet. Linux verwendet `flock`; macOS nutzt sein natives
`lockf`. Node behält den gesperrten Dateideskriptor nach Beendigung des Hilfsprogramms bei; beim Beenden
des Prozesses wird er freigegeben, ohne dass eine Lock-Datei gelöscht oder einer veralteten PID vertraut werden muss. Ein dauerhafter
Verbrauchsdatensatz verhindert zudem eine erneute Wiedergabe (Replay), falls die abschließende Veröffentlichung der Bestätigung fehlschlägt.
Diese privaten Datensätze schützen vor versehentlichen Race Conditions und unterbrochener Wiederherstellung;
sie sind keine Attestierungen gegenüber einem anderen Prozess mit derselben Dateisystem-UID.

Ein fehlgeschlagener Start erfordert einen neuen Plan und neue native Nachweise. Eine ältere Runtime
ohne diesen Wiederherstellungsvertrag kann erst wiederhergestellt werden, nachdem ein Ersatz ein
tatsächlich sauberes Herunterfahren abgeschlossen hat. Sichern Sie nach einem weiteren Owner-Absturz kein bedingungsloses
Rollback auf alte Binaries zu. Eine automatische Übernahme verwaister Prozesse ist nicht
implementiert.

Siehe [Anforderungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` ist für die Verifizierung nativer Artefakte zuständig. `omnitron runtime update`
steuert einen überprüften Übergang der lokalen Supervision, der Console und der erfassten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Versiegelte Dateien, Links, Ausführungsbits und Host-Kompatibilität verifizieren, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Den verifizierten Kandidaten installieren und die aktuelle Installation, Stack-Auswahl, Infrastruktur sowie den Wiederherstellungsplan erfassen |
| `omnitron runtime update apply <digest>` | Genau diesen SHA-256-Plan erneut prüfen und einmalig anwenden |
| `omnitron runtime update status [digest]` | Den dauerhaften Beleg offline auslesen. Wenn ein Digest angegeben wird, wird zusätzlich der installierte Kandidat geprüft. |
| `omnitron runtime update reconcile <digest>` | Einen vollständig beobachteten, aktiv bedienenden Kandidaten akzeptieren, ohne einen Vorgang zu stoppen, zu starten oder erneut auszuführen |
| `omnitron runtime update recover <digest>` | Eine unterbrochene Admission vor dem Herunterfahren freigeben oder die vorherige Installation nach einem Prozessübergang wiederherstellen und prüfen |

Um den Fortschritt während eines lokalen Updates zu verfolgen, führen Sie `omnitron runtime update status` aus.
Agents können `omnitron --json runtime update status --journal` verwenden,
um den Beleg selbst dann auszulesen, wenn der Daemon beendet oder der Kandidat nicht verfügbar ist.
`receipt.phaseEnteredAt` zeichnet den Zeitpunkt auf, zu dem der Updater die jeweilige Phase erstmals betreten hat.
Für einen verifizierten Pfad zur ausführbaren Datei fragen Sie `omnitron --json runtime update status <digest>` ab.

Führen Sie Xec aus einem sauberen Omnitron-Checkout aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Prüfen Sie den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Einschränkungen für die Wiederherstellung, bevor
Sie das Update anwenden. `pnpm exec xec update local-sync --review <digest>` führt den
Übergang durch und kann die aufgeführten Anwendungen neu starten. Prüfen Sie nach einer unterbrochenen Antwort
`pnpm exec xec update local-sync --status`; wiederholen Sie keinen unklaren Vorgang. Falls der Kandidat den geprüften
Zustand bereits bedient, verwenden Sie `pnpm exec xec update local-sync --review <digest> --reconcile`.
Die Wiederherstellung erfolgt mit `pnpm exec xec update local-sync --review <digest> --rollback`.
Das Cache-Verzeichnis muss für den aktuellen Benutzer privat sein. Xec verwendet eine verifizierte
Runtime für denselben Commit und denselben nativen Node-Producer erneut; ein geänderter Checkout erfordert
eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es außerdem den abgeschlossenen
lokalen Release-Build für genau diesen Commit, diese Plattform, Architektur und Node-Version.
Die Bytes werden vor der Verwendung lokal verifiziert, ohne einen weiteren Build, eine Archivkopie oder
eine CI-Anfrage. Ein ungültiges ausgewähltes Artefakt schlägt bei der Verifizierung fehl, anstatt stillschweigend
auf einen anderen Build zurückzufallen. Die Vorbereitung aktiviert die Runtime nicht.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen Dateisystem-Nachweis
ihres verifizierten Ziels bei. Bei der Wiederverwendung werden Identität, Berechtigungen,
Eigentümerschaft und Änderungszeit jedes Eintrags geprüft, ohne dieselben Inhalte erneut einzulesen. Eine geänderte Datei,
ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig; das Wiederherstellen der alten Bytes kann ihn nicht reaktivieren.
Ein neuer Prozess oder eine separate Kopie verifiziert unabhängig. Ein serialisierter Pfad und
ein SHA-256 berechtigen niemals dazu, die Verifizierung zu überspringen.

Beim Packaging werden bis zu vier unabhängige Pakete gemeinsam kopiert. Die Installation schreibt
bis zu 16 reguläre Dateien gemeinsam auf den Datenträger (Flush), gefolgt von Verzeichnissen nach ihren untergeordneten Einträgen. Jede
Phase wartet auf ihre zugelassene I/O, bevor sie einen Fehler zurückgibt, und die Installation
wird erst nach erfolgreicher Verifizierung und Dauerhaftigkeit veröffentlicht. Diese Obergrenzen reduzieren
serielle Arbeit, ohne die Admission für Backups, den Live-Zustand oder Rollbacks zu verändern.

In Omnitron-Repository-Builds, die `1ffcb13c` enthalten, gibt `local-stage` den
Installationsbeleg zurück, sobald die versiegelte Runtime installiert ist. `local-sync`
gibt den vorbereiteten Plan zur Prüfung zurück. Ein separater Prozess gibt das temporäre
Build-Verzeichnis wieder frei. Behalten Sie bei der Inspektion der Bereinigung dasselbe `OMNITRON_DEV_CACHE` bei.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jeden registrierten
Workspace, seinen letzten Entfernungsversuch und etwaige Fehler anzuzeigen. Nach einer Unterbrechung führen Sie
`pnpm exec xec update local-cleanup` aus, um fortzufahren. Der Worker prüft vor dem Entfernen
die Identität des Verzeichnisses und die Build-Sperre. Die installierte Runtime und der Update-Beleg
bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung erfolgt in Bezug auf laufende Arbeiten schreibgeschützt. Ihr Plan benennt genau die
lokal gehaltenen Backup-Versuche, die beim Anwenden des Updates abgebrochen werden dürfen. Wiederherstellungen (Restores),
unklare Ergebnisse und Operationen ohne bestätigte lokale Eigentümerschaft blockieren weiterhin
die Admission; sie werden niemals als erfolgreicher Abbruch gewertet.

Der Gesundheitszustand der vorbereiteten Anwendung bleibt bis zur abschließenden Verifizierung die Untergrenze für die Abnahme.
Bei `apply` wird ein schlechterer Zustand vor der Admission oder vor Prozessänderungen abgelehnt;
der geprüfte Plan wird nicht durch eine schwächere Ausgangsbasis ersetzt. Eine bloße Verbesserung
erhält den Digest. Andere Änderungen – einschließlich Anwendungsgeneration,
Konfiguration, Rollen und Infrastruktur – erfordern weiterhin die bestehenden Prüfungen.
Dadurch wird eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe
[Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest bei. Beim Vergleich seiner
Neustart-Intention werden lediglich die Projekt-Zeitstempel `loadedAt` ausgenommen, sodass das erneute Laden identischer
Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung,
Release-Auswahlen sowie Owner- und Inventar-Identitäten bleiben gebunden.

Die abschließende Abnahme beobachtet Rollen, Anwendungen, Gesundheit, Source-Watches, beibehaltene
Startdefinitionen, Console und native Container innerhalb einer gemeinsamen 15-Minuten-Frist.
Eine explizit ausstehende Start- oder Bereitschaftsbeobachtung kann sich innerhalb dieses
Zeitbudgets einpendeln. Eine geänderte Intention oder fremde Eigentümerschaft führt sofort zur Ablehnung. Ein verlorener Lesevorgang oder
eine abgelaufene Beobachtung protokolliert `recovery-required`, ohne einen möglicherweise
gesunden Kandidaten automatisch außer Betrieb zu nehmen. Prüfen Sie den Beleg und gleichen Sie den vollständigen
aktiven Zustand ab, oder fordern Sie eine Wiederherstellung an; keine der beiden Operationen wiederholt einen unklaren Start.

Eine mit `af43c7e3` gebaute CLI meldet das abgelaufene Zeitbudget in `details.timeoutMs`.
Wenn ein Subsystem eine ausstehende Beobachtung geliefert hat, identifiziert `details.lastObservation`
deren Phase, Grund und jede gemeldete PID. Derselbe Grund erscheint in
`receipt.error`, wenn Sie das Update offline prüfen. Eine `console`-Beobachtung
kann auf eine ausstehende Console-Veröffentlichung hinweisen. Eine `applications`-Beobachtung kann
die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Beim Anwenden des geprüften Digests wird zunächst `draining` protokolliert. In Builds, die
`d52ccdde` enthalten, allokiert ein Plan mit `consolePublication` den neuen nginx-Container,
während die aktuelle Console und die Anwendungen noch aktiv bedienen. Seine native ID, der Port,
die Konfiguration und der eingehängte Build müssen dem Plan entsprechen. Der Beleg hält in `consoleAllocation.target` fest,
wann die Allokation begonnen und abgeschlossen wurde. Sobald die alte
Console ihre Adresse freigibt, startet der Controller genau diesen Container und liest
seinen Build-Stempel über HTTP aus. Eine verlorene Docker-Antwort wird mit der aufgezeichneten ID abgeglichen.

Auf einer macOS-Instanz mit `d52ccdde` kann launchd das Stoppen des Dienstes abschließen,
während der ursprüngliche nginx-Container weiterhin den Console-Namen und -Port hält. In
diesem Fall meldet das Update `The canonical Console belongs to another allocation`
und hält den Anwendungsstart an. Derselbe Fehler kann auf diesem Build auch die Wiederherstellung blockieren.
Prüfen Sie die ursprüngliche ID in `plan.consolePublication.containerId`,
den Allokationsbeleg und den über HTTP ausgelieferten Build, bevor Sie eine
betreiberunterstützte Wiederherstellung einleiten. Bewahren Sie den vorhandenen Container und seine Konfiguration auf,
bis die aktiv bedienende Identität festgestellt wurde.

Der mit `d1068168` gebaute Koordinator prüft nach dem überwachten Herunterfahren, welcher Container
den öffentlichen Namen hält. Er gibt den geprüften Vorgänger
anhand seiner vollständigen Docker-ID frei, bevor er den ausgewählten Controller startet. Falls Docker
die Antwort verliert, beobachtet die Wiederherstellung diese ID mithilfe desselben Außerbetriebnahme-Belegs. Ein
anderer Container unter dem öffentlichen Namen blockiert den Vorgang. Das erneute Prüfen einer bereiten
Allokation bewahrt den Zeitpunkt, zu dem sie erstmals bereit war.

Bei der Admission pausiert der Controller neue Backups und kann die im Plan aufgeführten
unvollendeten Versuche abbrechen. Ein bereits abgeschlossener Versuch wird beobachtet, ohne
ihn erneut auszuführen. Anschließend erfordert der Controller
ein frisches Wiederherstellungszertifikat und eine unveränderte Neustart-Intention,
bevor ein Prozess gestoppt wird. Ein neuer Backup-Versuch oder eine geänderte aktive Revision
erfordert eine erneute Prüfung. Der aktiv bedienende Controller kündigt für diesen Admission-Vertrag
`runtimeRestartAdmissionProtocol: 1` an.

Die Pause überdauert den Austausch des Backends: Der neue Controller liest denselben nativen
Update-Beleg aus, bevor er Zeitpläne wiederherstellt und Backup-Effekte zulässt. Gespeicherte
Zeitpläne laufen weiter, nachdem `accepted`, `rolled-back` oder `aborted` persistiert wurde, selbst
wenn die CLI-Antwort verloren ging. Solange die Pause anhält, prüft ein einzelner bereichsbezogener Observer den
Beleg nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und überschreibt nicht die
Zeitpläne des Betreibers. `omnitron backup schedules` meldet die Pause; sein JSON-Feld
`admission` enthält den Update-Digest/die Update-Phase oder den Grund `unconfirmed`, falls
der Nachweis fehlt oder ungültig ist.

Schlägt die Admission vor dem Herunterfahren fehl, hebt das Update seine eigene Pause auf und protokolliert
`aborted`; Anwendungen laufen ohne Rollback-Neustart weiter. Eine verlorene Freigabebestätigung
belässt `draining` im Beleg. Die Wiederherstellung dieser Phase
gibt lediglich die Admission desselben Plans frei, ohne Anwendungen zu stoppen oder wiederherzustellen.
`omnitron backend status` meldet weiterhin alle Aktivitäten und Wiederherstellungsblocker.

Das Rollback-Backend muss ebenfalls einen geprüften Stack-Start unterstützen, es sei denn, jeder Stack
verfügt bereits über genau die gespeicherte Prüfung zur Infrastrukturerhaltung. Die Installation eines neuen
Kandidaten fügt diese Fähigkeit nicht zur vorherigen Runtime hinzu. Bei einer älteren
Installation prüfen Sie zunächst einen reinen Backend-Übergang mit
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Nachdem dieser Übergang geprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor.
Der reine Backend-Schritt bewahrt den Owner und die Anwendungen; der nachfolgende lokale
Plan deckt deren Neustart ab und behält das aktualisierte Backend für ein Owner-Rollback bei.
Siehe [Backend-Übergabe](./backend-handoff.md) für den zugehörigen Umfang und Wiederherstellungsvertrag.

Programmatische Verifizierer importieren `verifyRuntimeArtifact` oder `inspectRuntimeArtifact`
aus `@omnitron-dev/omnitron/runtime-artifact`. Letzteres gibt eine
`assertUnchanged()`-Prüfung für einen verifizierten Dateisystem-Snapshot zurück. Ein geänderter Snapshot
macht den Nachweis ungültig; er stellt keine dauerhafte Berechtigung zur Ausführung oder Aktivierung dar.

## Ein Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem Vorgang ab, den Sie verfolgen. Eine abgeschlossene Übertragung bestätigt lediglich die Zustellung. Prüfen Sie den Start und den Zustand jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie die gepinnten Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Inspektion | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich Umgebungswerten aus. Behandeln Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Wiederherstellungskopie prüfen | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Nodes. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` verwendet den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erzeugt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Node gebunden ist. Ihr QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem gepinnten Verifizierer und der gepinnten Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie die Blocker, bevor Sie etwas stoppen. |

### Eine verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Prüfen Sie zunächst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich liest Belege aus. Eine fehlende Antwort allein gibt keinen Aufschluss darüber, ob der Empfänger bereits gehandelt hat.

- **Bestätigen Sie die laufenden Generationen** für ein ausgewähltes Release mit `omnitron stack confirm-start <project> <stack>`. Geben Sie die ursprünglichen Werte für `--release`, `--manifest`-Digest und `--node-id` an. Dies prüft die laufenden Anwendungen, ohne eine weitere Kopie zu starten.
- **Bestätigen Sie den ursprünglichen Vorgang** bei einem vollständigen Stopp mit `omnitron stack confirm-stop <project> <stack>`. Gleichen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Bei einem unterbrochenen lokalen Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen an, die nach dem Fehlschlagen einer Voraussetzung übersprungen wurden. Prüfen Sie die vorgeschlagene Liste, bevor Sie `--review` angeben.

### Eine unterbrochene Installation untersuchen {#inspect-an-interrupted-installation}

Verwenden Sie bei einer unterbrochenen passiven Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspektor. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und prüfen Sie die Host- und Neustart-Nachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder das lokale Gegenstück `omnitron service recover-stage-fence` verwenden.

`omnitron service recover-installation` prüft einen ausgefallenen Installer und dessen Lease. Ziehen Sie nur das geprüfte Lease auf der registrierten Instanz zurück. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie dessen Beleg beim Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt `omnitron.config.ts` automatisch im aktuellen Arbeitsverzeichnis oder einem übergeordneten Verzeichnis.

| Option | Wirkung |
| --- | --- |
| `-c, --config <path>` | Expliziter Pfad zu `omnitron.config.ts` |
| `-p, --project <name>` | Initialer Projektname (Standard: automatische Erkennung aus dem CWD) |
| `-f, --foreground` | Führt den Daemon an das Terminal oder den Supervisor gebunden aus |
| `--no-infra` | Überspringt die Bereitstellung der Docker-Infrastruktur |
| `--no-watch` | Deaktiviert die Dateiüberwachung daemonweit |
| `--master` | Erster Start: Als Master in einem Cluster konfigurieren |
| `--slave [host:port]` | Erster Start: Als Slave konfigurieren; optionale Master-Adresse |
| `--webapp` / `--no-webapp` | Schaltet den automatischen Start der Console-UI um |

Der Start im Vordergrund übergibt die Kontrolle an den Daemon-Lebenszyklus, nicht an den Exit-Handler der CLI. Der Prozess bedient nach der Initialisierung weiterhin RPCs; Titan übernimmt das Herunterfahren. Wenn der Daemon bereits läuft, meldet ein weiteres `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon – fährt jedes Projekt, jeden Stack und jeden Infrastruktur-Container ordnungsgemäß herunter.

### `omnitron release preflight` {#omnitron-release-preflight}

Prüft die Verfügbarkeit von Werkzeugen, die konfigurierte Builder-Kapazität, aktive sowie eingereihte Jobs und die Unterstützung für die Veröffentlichung im Shared Store. Verwenden Sie `--json` in einer Pipeline.

### `omnitron release builds` {#omnitron-release-builds}

Listet Controller-Jobs auf, optional eingeschränkt auf ein Projekt. Verwenden Sie `--json` in einem Agenten oder CI-Client.

### `omnitron release job` {#omnitron-release-job}

Liest einen einzelnen Job anhand seiner ID aus. Verwenden Sie `--follow`, um die Phasen zu beobachten, bis der Job abgeschlossen ist.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Bricht den angegebenen eingereihten oder laufenden Job ab. Andere Projekte behalten ihre Slots.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Prüft die Zulassung für ein angegebenes Projekt, einen Stack und eine Release-ID. Dies verwendet dieselbe schreibgeschützte Methode wie der Deployment-Dialog der Console. Bei einer Ablehnung ist der Exit-Status ungleich null.

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon aktiv ist. Exit-Code `0` = aktiv, ungleich null = inaktiv.

### `omnitron kill` {#omnitron-kill}

Beendet den Daemon-Prozess zwangsweise. Verwenden Sie diesen Befehl nur, wenn `down` nicht reagiert.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im Resident-Modus hält der Owner die Anwendungen am Laufen, während der unabhängige Guardian das Backend überwacht. Im gekoppelten Modus verwaltet der Daemon auch die Anwendungsprozesse, sodass sein Ausfall diese unterbrechen kann. Betriebssystemüberwachung und Anwendungsüberwachung haben getrennte Zuständigkeiten.

| Befehl | Wirkung |
| --- | --- |
| `omnitron service install` | Registriert die Betriebssystemüberwachung; der Resident-Modus erfordert ein gestopptes Backend und einen gestoppten Owner |
| `omnitron service install --prepare` | Bereitet unabhängige Owner-/Backend-Dienstdefinitionen vor, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Bereitet eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vor |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Dienstkonto veröffentlicht seinen geprüften Überwachungsdatensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Installation und Start erfordern die exakte Prüfung. |
| `omnitron service uninstall` | Stoppt den überwachten Daemon und entfernt den Dienst |
| `omnitron service status` | Zeigt an, ob das Betriebssystem die Überwachung durchführt und welchen Status es meldet |

Bei der Vorbereitung werden standardmäßig beide Rollen auf die ausgewählte versiegelte Runtime gesetzt. `--owner-runtime` wählt einen anderen bereits installierten, verifizierten Owner anhand seines vollständigen SHA-256 aus. Dessen native ausführbare Datei und deklarierte Fähigkeiten müssen die Anforderungen des ausgewählten Backends erfüllen. Installieren Sie nach dem geprüften Herunterfahren mit demselben Owner-Hash, dem ausgewählten Backend-Hash und demselben Dienstbereich. Wiederholen Sie `service install --prepare` im gestoppten Zustand, um verschiedene installierte Rollen zu prüfen. Der gespeicherte Plan muss weiterhin zu derselben Instanz, demselben Ausführungsverzeichnis, demselben Bereich und denselben nativen Diensten gehören; seine validierte private Umgebung bleibt exakt erhalten, einschließlich Secrets, die in der aktuellen Shell fehlen. Ungültige gespeicherte Datensätze verweigern die Vorbereitung. Die Installation behält den strikten Rollenabgleich unter der Runtime-Operationssperre bei und erfordert gestoppte Prozesse sowie ruhende native Dienste; eine fehlende PID allein reicht nicht aus. Sie stoppt keine Dienste, wählt keinen Fallback und aktualisiert die Fähigkeiten eines alten Owners nicht automatisch. Reine Backend-Updates verwenden `backend upgrade` und behalten den aktuellen Owner bei.

| Plattform | Geschriebene Datei |
| --- | --- |
| macOS | LaunchAgent unter `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | systemd-User-Unit unter `~/.config/systemd/user/omnitron-daemon.service` |

**Neustarts erfolgen nur bei Abstürzen (crash-only)**, sodass `up` und `down` ihre bisherige Bedeutung behalten. Ein ordnungsgemäßes `omnitron down` beendet sich mit Exit-Code 0 und bleibt gestoppt; ein Absturz oder ein `SIGKILL` beendet sich anomal und wird neu gestartet (`KeepAlive={SuccessfulExit:false}` bei launchd, `Restart=on-failure` bei systemd). Die Installation des Dienstes nimmt Ihnen `down` also nicht weg.

Im gekoppelten Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die `omnitron up` forkt – ein Daemon-Codepfad mit zwei Startern –, und dieser Einstiegspunkt hält eine Single-Instance-PID-Sperre, sodass niemals beide gleichzeitig binden können.

## Entwicklungs-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Quellanwendung
vor dem Start deren bestehende esbuild-Kontexte. Eine reparierte Paketinstallation wird
erneut aufgelöst, selbst wenn sich die Quelldateien der Anwendung nicht geändert haben. CLI und RPC
melden einen Erfolg nur für bestätigt online befindliche Anwendungen; prüfen Sie einen fehlgeschlagenen oder
noch laufenden Startvorgang, bevor Sie es erneut versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | Bereitet den pnpm-Hook und die Distributions-Lockfile des Consumer-Workspace vor |
| `omnitron sdk dev [checkout]` | Wählt ein lokales SDK aus und überwacht es; `--stack <name>` aktiviert die Aktualisierung überwachter lokaler Anwendungen |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Erstellt das SDK, startet einen gestoppten lokalen Arbeitsbaum auf der geprüften Infrastruktur und setzt die Überwachung fort. Fügen Sie `--no-watch` für einen einzelnen Durchlauf hinzu. |
| `omnitron sdk status [--stack <name>]` | Überprüft Importe und zeigt die aktive Quelle an. Vergleicht für einen Stack dessen SDK-Ausgaben und aktuelle Owner-Generationen mit den aufgezeichneten Aktualisierungsbelegen. Unterstützt das globale `--json`. |
| `omnitron sdk prepare [checkout] --check` | Ermittelt, ob die nächste Entwicklungsauswahl einen Wiederherstellungs-Snapshot benötigt. Lassen Sie `--check` weg, um ihn beizubehalten, während Consumer Anfragen bedienen. |
| `omnitron sdk reconcile --stack <name> --check` | Prüft einen aufgezeichneten SDK-Start gegen den Owner. Lassen Sie `--check` weg, um einen quittierten Start zu bestätigen. |
| `omnitron sdk adopt --stack <name> --check` | Prüft bei gestoppten Consumern die aktuellen Dateien. `--review <digest>` übernimmt den geprüften Zustand und behält den früheren unsicheren Versuch in der Historie. |
| `omnitron sdk registry` | Stellt die eingefrorene Registry-Installation wieder her |
| `omnitron sdk vendored` | Stellt die committeten SDK-Archive wieder her und überprüft deren Lockfile-Integrität, installierte Dateien sowie transitive Pakete |
| `omnitron sdk recover [--stack <name>]` | Stellt aufbewahrte SDK-Bytes und Abhängigkeits-Bindings ohne erneuten Build oder Installation wieder her |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl ist maschinenlokal.
Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl erstellt
keinen Hintergrund-Watcher. Lassen Sie diesen Befehl weiterlaufen oder setzen Sie ihn nach dem Beenden fort.

`recover` erfordert einen aufbewahrten Übergang mit verifizierter Dateieigentümerschaft und gestoppten
Quellanwendungen. Mit `--stack` wird zudem der benannte lokale Stack geprüft. Der Befehl
verweigert das Überschreiben nicht zugehöriger Änderungen oder Ausgaben, deren Eigentümerschaft vor einem
unterbrochenen Build oder einer unterbrochenen Installation nicht aufgezeichnet wurde. Die Wiederherstellung stellt Bytes und Bindings wieder her; sie
startet Anwendungen nicht neu und bescheinigt nicht deren Betriebsbereitschaft. Prüfen Sie `sdk status`
und den geprüften Stack-Zustand, bevor Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 überprüft `sdk status` außerdem die aktuellen Turbo-Build-Eingaben,
den nativen Node-Producer und die Ausgabe-Digests. Es meldet einen aktuellen Build nur
dann, wenn diese mit dem gespeicherten Build-Checkpoint übereinstimmen. Geänderte Quellen oder Abhängigkeiten, ein
unvollständiger Build oder ein älterer Checkpoint erfordern einen erneuten Build über `sdk dev`; die Prüfung
installiert, erstellt oder startet niemals Anwendungen neu.

Die SDK-Überwachung nutzt den Xec Loader für die Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; Turbo-Eingaben entscheiden, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Eingaben in Turbo, einschließlich Generatoren und gemeinsam genutzter Konfiguration. Nicht unterstützte oder unbegrenzte Watch-Roots erzeugen einen expliziten Fehler. Atomare Speichervorgänge werden erkannt, Änderungen zusammengefasst und Bearbeitungen, die während eines Builds vorgenommen werden, anschließend verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine Build-Schleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein Repository mit vielen benannten Stacks. Registrieren Sie das Repository
einmal; Unterverzeichniskonfigurationen steuern Stacks zu diesem Owner bei. Siehe
[Projekte und Stacks](./projects.md) für Komposition und sichere Konsolidierung.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registriert ein Repository einmalig |
| `omnitron project configuration list <project>` | Listet zugehörige Konfigurationsquellen auf |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importiert jeden Quell-Stack; optionales `--registration` bewahrt einen älteren Namespace |
| `omnitron project configuration detach <project> <name>` | Stellt eine importierte Quelle wieder als eigenständige Registrierung her, ohne Anwendungen neu zu starten |
| `omnitron project topology` (optionales Projekt, `--stack <name>`) | Konfigurierte Abhängigkeiten und Abdeckungswarnungen; unterstützt das globale `--json` |
| `omnitron project list` (Alias `proj list`) | Listet registrierte Projekte auf |
| `omnitron project remove <name>` | Hebt die Registrierung auf (löscht keine Dateien) |
| `omnitron project scan` | Durchsucht App-Bootstraps und meldet deren Infrastrukturanforderungen |

Aliase: `omnitron proj` funktioniert genauso wie `omnitron project`.

## Stack-Verwaltung {#stack-management}

Ein *Stack* ist eine benannte Umgebung innerhalb eines Projekts (typische
Werte: `dev`, `staging`, `prod`). Stacks grenzen Deployments und
Infrastruktur auf eine Teilmenge der Apps des Projekts ein.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron stack list [-p project]` (Alias `stacks list`) | Alle Stacks über alle Projekte hinweg (filtern mit `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Neuen Stack erstellen (`-t, --type local\|remote\|cluster`, Standard `local`; `-a, --apps` kommagetrennte Namen oder `all`, Standard `all`) |
| `omnitron stack delete <project> <stack>` | Stack löschen |
| `omnitron stack status <project> <stack>` | Status pro App innerhalb des Stacks |
| `omnitron stack progress <project> [stack]` | Neueste Remote-Transfer-Beobachtung pro Stack, Node und App, einschließlich Operations-ID und ggf. Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Voraussetzungsprüfungen und geplante Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Administrator-Vorschau oder Bestätigung [beibehaltener Container-Beobachtungen](#revalidate-local). Belässt Anwendungen je nach vorgefundenem Zustand gestoppt oder laufend. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Administrator-Vorschau oder Bestätigung eines [lokalen Gateway-Lua-Reloads](#reload-local-gateway) auf einem laufenden lokalen Working-Tree-Stack mit beibehaltenen Containern. |
| `omnitron stack prepare-release <project> <stack> <release>` | Fehlendes Release aus dem konfigurierten Store abrufen, Ziel-Admission prüfen und Archive auf einem lokalen Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>]` | Stack starten. Ein explizites Release wird zur dauerhaften lokalen Auswahl. Spätere Starts verwenden es erneut. |
| `omnitron stack start <project> <stack> --working-tree` | Gestoppten lokalen Stack aus seiner registrierten Quelle starten und seine Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes eines bestätigten Cluster-Stopps fortsetzen. Teilweise und unbestätigte Ergebnisse werden mit einem Exit-Code ungleich null beendet. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Prüfen Sie jedes Ziel mit `--dry-run`. Standardmäßig werden Anwendungen und Container gestoppt, wobei Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um Anwendungen zu stoppen und gleichzeitig Container sowie Eigentümerschaft beizubehalten. Verwenden Sie denselben Modus und Digest für die Ausführung. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details anzeigen (Container, Ports) |

Ein reiner Anwendungs-Wartungsstopp deaktiviert zudem die automatische
Anwendungsfortsetzung und behält das ausgewählte Release bei. Ein Neustart des
Backends oder Owners startet den Stack nicht erneut; verwenden Sie stattdessen
explizit `stack start`. Beide Stopp-Modi teilen sich dieselben Berechtigungen,
Prüfungen, Execution Fences und Quittungen pro Node. Ein älterer Remote-Node,
der die Beibehaltung nicht bestätigen kann, blockiert die Vorbereitung, anstatt
ein destruktives Fallback zu erhalten. Siehe
[bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder fehlerfrei (healthy) sind, sich jedoch ihre
beobachtete Generation geändert hat, kann ein Administrator die Nachweise auf
dem laufenden Backend prüfen. Dies setzt einen registrierten lokalen Stack
voraus, dem seine Infrastruktur gehört, eine beibehaltene Zuweisung sowie eine
bestehende Startfreigabe im Preserve-Modus.

```bash
omnitron --json stack revalidate sample dev
```

Vergleichen Sie Projekt, Stack, Container-IDs und Änderungen in der Vorschau.
Prüfen Sie `data.launch`, bevor Sie entscheiden, ob Sie bestätigen.

| Was hat sich geändert? | `data.launch` | Auswirkung der Bestätigung |
| --- | --- | --- |
| Die Freigabe stimmt weiterhin überein | `unchanged` | Die gespeicherte Startfreigabe bleibt aktuell. |
| Nur die native Beobachtung weicht ab | `renew` | Omnitron erneuert die Freigabe anhand dieser Beobachtung. |
| Der vorherige Start lässt sich aus den neuen Nachweisen nicht reproduzieren | `separate-review-required` | Das Monitoring erhält die neue Beobachtung. Der gespeicherte Start bleibt unverändert. |

Falls der Startvorgang eine eigene Prüfung erfordert, untersuchen Sie ihn mit
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Zur Bestätigung übergeben Sie den exakten `data.digest` an
`omnitron stack revalidate sample dev --review <digest>`. Dadurch werden die
Container erneut geprüft. Ein Ersatz-Container oder ein geänderter Owner, eine
geänderte Konfiguration oder eine geänderte Ingress-Bindung blockiert die
Bestätigung. Keiner der beiden Schritte startet Anwendungen, provisioniert
Container, wählt ein Release aus oder führt Migrationen aus.

### Lokales Gateway-Lua-Modul neu laden {#reload-local-gateway}

Auf einem laufenden, eigenständig besessenen lokalen Working-Tree-Stack mit
einem beibehaltenen Gateway-Container kann ein Administrator eine einzelne
bestehende `lua/*.lua`-Datei (Modus `0644`), die zwischen zwei unterschiedlichen
40-stelligen Git-Commits geändert wurde, prüfen und neu laden, ohne Anwendungen
zu stoppen oder den Container zu ersetzen.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Die Vorschau liest beide Commits aus lokalen Git-Objekten, verifiziert, dass
HEAD, der Git-Index und die live gemounteten Dateien mit `--to` übereinstimmen,
validiert die vier schreibgeschützten Gateway-Mounts (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`) und liefert
`operation: "reload"` (oder `"adopt"`, wenn ein zuvor bestätigter Reload nur
noch auf die Monitor-Abgleichung wartet) zusammen mit einem 64-stelligen
SHA-256-`digest`. Bestätigen Sie mit `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Der Reload testet die OpenResty-Konfiguration, zeichnet eine private
Intent-Quittung unter `~/.omnitron/gateway-reloads/<container-id>/checkout.json`
auf, sendet ein einzelnes `HUP`-Signal, wartet auf Ersatz-Worker unter demselben
Master-Prozess und erneuert die gespeicherte Startfreigabe nur dann, wenn
`launch` den Wert `renew` hat. Geht die RPC-Bestätigung während der Bestätigung
verloren, beendet sich die CLI mit einem Exit-Code ungleich null und
`outcome: "unknown"` und führt keinen automatischen Wiederholungsversuch durch;
prüfen Sie den Stack und die Vorschau erneut, bevor Sie weitere Maßnahmen
ergreifen.

### Neustart mit beibehaltener Infrastruktur {#restart-with-preserved-infrastructure}

Prüfen Sie bei einem beibehaltenen Release den Preserve-Start vor der Ausführung:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Verwenden Sie nach dem geprüften Stopp den zurückgegebenen Digest für genau diesen Start:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Der Preserve-Start prüft erneut die Release-Admission sowie die nativen
Infrastrukturnachweise. Er überspringt Provisionierung, Setup, Migrationen,
statische Uploads und die Umgebungsprovisionierung; bei einer Abweichung wird
der Start verweigert. Eine Änderung an der Runtime oder am Installationspfad
kann den früheren Digest ungültig machen und eine erneute Prüfung erfordern.

`stack stop --keep-infrastructure` wählt dauerhaft die Beibehaltungsrichtlinie
(Preservation Policy) aus. Ein einfacher Start oder Autostart kann sie nicht
stillschweigend durch eine Angleichung (Reconciliation) ersetzen. Ein explizites
`--infrastructure reconcile` ist ein gesondert geprüfter Provisionierungs-,
Setup- und Migrationsvorgang. Siehe
[Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership)
zur Abgrenzung der Verantwortlichkeiten.

Vor einem ersten Start oder nach dem Ändern einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint unter **Stacks → Diagnose** in der Console. Die
JSON-Ausgabe enthält `checkedAt`, `durationMs`, `status`, strukturierte
`checks` und eine explizite `deferred`-Abdeckung. Exit-Code `0` bedeutet, dass
die Voraussetzungsprüfungen bestanden wurden, ggf. mit geplanter Erstellung oder
geplanten Downloads; `1` bedeutet, dass Blocker gefunden wurden; `2` bedeutet,
dass Nachweise unvollständig sind oder die Anfrage fehlgeschlagen ist. Eine
erfolgreiche Voraussetzungsprüfung bescheinigt weder Datenbankmigrationen noch
den Anwendungsstart. Es werden weder Provisionierung noch Migrationen
durchgeführt.

Lokale Docker-Prüfungen umfassen die deklarierte Container-Eigentümerschaft,
Spezifikationsänderungen, Health-Zustand, Verfügbarkeit von Images und
benannten Volumes, Bind-Mounts sowie Host-Port-Konflikte. Prüfungen auf
Remote-Zielhosts bleiben ausdrücklich unvollständig; `infra inspect` und
`node check` liefern ergänzende Nachweise. Als Projektkonfiguration gilt die
vom Daemon geladene Konfiguration; laden Sie sie nach dem Bearbeiten von
Projektkonfigurationsdateien neu.

### Gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was damit festgelegt wird |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portable Deployment-Deklarationen auf dem qualifizierten Build-Rechner erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Öffentliche Host-Konfiguration und Unit-Digests für das Release und den Empfänger auslesen. |
| `omnitron host-config attest <profile>` und `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration attestieren und eine kurzlebige passive Installation auf dem Linux-Empfänger autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Empfänger-Tickets installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Unteradressen anhand von gesalzenen Fingerprints von der Standardeingabe gegen ein Wallet prüfen. |
| `omnitron stack select-placement <project> <stack>` | Release und Empfänger eines gestoppten Stacks prüfen. Die Übergabe des zurückgegebenen Digests an `--review` zeichnet diese Platzierung auf. |

Eine Platzierungsentscheidung legt das Ziel fest. Überprüfen Sie nach dem
Start den Runtime-Health-Status und die Anwendungsdaten.
[Release-Lebenszyklus](./releases.md)

## App-Lebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellbeobachtung für eine Anwendung. Verwenden Sie
`omnitron watch status <app>`, um ihre Registrierung zu prüfen,
`omnitron watch suspend <app>`, um sie anzuhalten, während der Prozess läuft,
und `omnitron watch resume <app> <receipt>`, um diese Registrierung für
zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren ein `[app]`-Argument. Ohne Angabe einer App wirken sie
auf **alle** verwalteten Apps.

`start`, `stop` und `restart` verwenden in 0.4.9 eine Textausgabe. Sie lehnen
`--json` und `OMNITRON_OUTPUT=json` ab, bevor eine Aktion gestartet wird.
Verwenden Sie `omnitron list --json` für eine strukturierte Beobachtung des
resultierenden Anwendungszustands.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron start [app]` | Eine benannte App über den laufenden Daemon starten. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Die ausgewählten Anwendungen stoppen. Übergeben Sie `--force`, um einen erzwungenen Stopp anzufordern. |
| `omnitron restart [app]` | Stopp + Start |
| `omnitron reload [app]` | Eine benannte überwachte Anwendung Kindprozess für Kindprozess neu laden. Klassische Anwendungen werden neu gestartet. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie
`omnitron start project/test/api` oder `omnitron stop project/test/api`, um die
Anfrage auf eine Prozessgruppe zu beschränken. Eine bestehende Anwendung nutzt
ihre registrierte Startdefinition, auch nach einem Projekt-Reload. Bei einem
Kurznamen, den sich zwei Stacks teilen, muss der Bediener den vollständigen
Namen auswählen. Fehlt ein registriertes Handle, akzeptieren Start und Restart
eine Deklaration aus dem passenden Projekt und Stack. Kann ein benannter Start
den Daemon nicht erreichen, bricht er mit einem Fehler ab. Das Starten des
Daemons mit `omnitron up` kann ebenfalls seine konfigurierten Stacks starten.
Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen.
Diese Operationen erfordern einen ansprechbaren Daemon. Start und Stopp melden
einen Verbindungsfehler mit einem Exit-Code ungleich null. In 0.4.9 kann Restart
nach der Meldung eines nicht verfügbaren Daemons den Exit-Code 0 zurückgeben;
überprüfen Sie den beobachteten Anwendungszustand, anstatt sich allein auf
diesen Exit-Code zu verlassen. Bricht die Verbindung nach dem Senden der Anfrage
ab, prüfen Sie `omnitron list`, bevor Sie es erneut versuchen. Verwenden Sie
`omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen**
dauerhaften Anwendungsausschluss in einem aktivierten Stack. Ein späterer
Stack-Start oder eine Boot-Wiederherstellung kann diese Anwendung wieder
starten. Betrachten Sie eine erfolgreiche Stopp-Quittung nicht als Zusicherung,
dass ein Port oder eine Workload-Identität für einen Ersatz verfügbar bleibt.
`stack stop` zeichnet eine dauerhafte Absicht für den **gesamten Stack** auf;
es ist kein Ersatz dafür, eine einzelne Anwendung auszuschließen, während ihre
Geschwisteranwendungen aktiv bleiben. Der
[eingegrenzte Owner-Vertrag](./backend-handoff.md#owner-compatibility) stellt
die zugrunde liegende Schranke (Fence) bereit, der öffentliche Lebenszyklus pro
Anwendung legt diese Garantie jedoch noch nicht offen.

## Informationen {#information}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, danach eine pro Topologieprozess |
| `omnitron status` | Daemon-weite Übersicht (Apps, Uptime, Leader, Infrastruktur) |
| `omnitron config [--json]` | Gibt die aufgelöste Ecosystem-Konfiguration aus |
| `omnitron init [--force]` | Schreibt ein Starter-Projekt in das aktuelle Verzeichnis. Das Überschreiben einer bestehenden Konfiguration erfordert eine Bestätigung oder ein explizites `--force`. |
| `omnitron init --existing --check` | Zeigt eine Vorschau der Framework-Deklarationen und Konfiguration für ein bestehendes Paket oder einen bestehenden Workspace an. |
| `omnitron init --existing` | Schreibt eine leere Anwendungs- und Stack-Konfiguration für die Registrierung. |

Das Abbrechen der Überschreibungsabfrage mit Strg+C behält die bestehende Konfiguration bei und beendet den Vorgang mit dem Status `130`. Ein nicht-interaktives Ersetzen erfordert `--force`. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Fähigkeiten für ein neues [Starter-Projekt](./projects.md#choose-a-project) aus. Für bestehende Workspaces folgen Sie der [Anleitung zur Registrierung](./projects.md#bring-an-existing-project).

**Lesen der untergeordneten Zeilen von `omnitron list`.** Jede eingerückte Zeile ist ein Eintrag der Prozesstopologie der App, und zwei ihrer Spalten drücken etwas aus, was eine einzelne Zahl nicht abbilden kann.

Ein Pool-Eintrag – also einer, der `instances > 1` deklariert – führt mehrere Prozesse aus, und die Zeile gibt eine ihrer PIDs sowie die aktuelle Anzahl aktiver Worker aus: `transform (worker) ×2`. Weicht diese Anzahl von der Deklaration in der Topologie ab, wird sie gelb als `×1/2` dargestellt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` und nicht `0`, wenn die Neustarts dieser Zeile nicht gezählt werden. Der Supervisor führt einen Neustartzähler pro Kindprozess, und ein Pool ist kein Kindprozess des Supervisors; für eine Pool-Zeile ist daher die ehrliche Angabe, dass nicht gezählt wird. `0` würde „nie neu gestartet“ und „nicht gezählt“ identisch aussehen lassen.

`UPTIME` ist die Laufzeit des Prozesses, dessen PID in der Zeile ausgegeben wird – nicht die der App. Ein Kindprozess, der vor einer Stunde unter einer App neu gestartet wurde, die seit einer Woche läuft, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl verwendet dieselben begrenzten Kollektoren wie **System** in der Console. Ein benannter Node wird über das authentifizierte Mesh abgefragt. Das JSON enthält das Ziel, den Erfassungszeitpunkt, die Vollständigkeit und den gesamten Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Kollektoren. Exit-Code 1 weist auf einen nicht verfügbaren, veralteten oder unvollständigen Messwert oder auf eine zu weit vorgehende Host-Uhr hin. Das JSON enthält dennoch alle erfolgreichen Messwerte.

Ein Stack-Start gibt sein Ergebnis ebenfalls als JSON aus. `outcome: "confirmed"` setzt einen laufenden Stack voraus, bei dem jede gemeldete Anwendung online ist und keine Infrastruktur oder Nodes fehlen. Eine Teilantwort enthält die betroffenen Ressourcen und setzt den Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Monitoring {#monitoring}

Der residente Modus nutzt unabhängige Owner- und Backend-Guardian-Dienste. Informationen zu Vorbereitung, Absturzwiederherstellung, Systembereich und den Grenzen bei Owner-Ausfällen finden Sie unter [Backend-Ersetzung](./backend-handoff.md#independent-os-supervision).

### `omnitron logs [app]` {#omnitron-logs-app}

Logs fortlaufend mitlesen. Lassen Sie `[app]` weg, um das eigene Log des Daemons zu lesen.

| Option | Wirkung |
| ------ | ------- |
| `-f, --follow` | Neue Einträge live streamen |
| `-n, --lines <N>` | Die letzten N Einträge anzeigen (Standard: `50`) |
| `-l, --level <lvl>` | Ein Mindestschweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsspezifisches Level für eine exakte Übereinstimmung. |
| `-g, --grep <pattern>` | Nach regulärem Ausdruck in der Nachricht filtern |
| `--file` | Aus Logdateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--node <name-or-id>` | Replizierte Einträge von einem registrierten Remote-Node lesen; fällt niemals auf lokale Dateien zurück |

Verwenden Sie für die Produktivdiagnose das vollständige Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet denselben `OmnitronLogs.streamLogs`-Vertrag wie die Console. `--node` und `--file` schließen sich gegenseitig aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe erfasst Quelle und Node; ein leeres Ergebnis beweist nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Live-TUI-Dashboard – Terminal-App, die CPU / RSS / Neustartzähler pro Prozess in Echtzeit anzeigt. Beenden mit `q`.

### `omnitron health [app]` {#omnitron-health-app}

Zusammengesetzter Health-Bericht aus `titan-health`-Indikatoren.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Momentaufnahme der aktuellen CPU- / Speicher- / Latenz- / RPC-Zähler.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft die von der Anwendung gemeldete Health, die deklarierte Readiness sowie die HTTP/TCP-Verfügbarkeit. Ein laufender Prozess oder HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne App-Namen werden alle lokalen Anwendungen und die deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl der lesbare Modus als auch der JSON-Modus werden mit Status 1 beendet, wenn eine Prüfung beeinträchtigt oder fehlerhaft ist; die JSON-Ausgabe behält die einzelnen Prüfungen und ihre Gründe bei.

### `omnitron discover` {#omnitron-discover}

Durchsucht Docker + SSH auf bekannten Hosts nach von Omnitron verwalteten Prozessen, die noch nicht in der Registry stehen. Nützlich bei der Migration einer bestehenden Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ändert die Größe eines deklarierten Prozesspools in einer laufenden Bootstrap-Anwendung. Der Prozessname ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht skaliert werden. Die Anzahl muss eine positive sichere Ganzzahl sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinem konfigurierten `maxInstances` (die deklarierte Größe, wenn kein Maximum konfiguriert ist). Ein automatischer Pool behält seine deklarierte Anfangsgröße als Minimum bei und verwendet sein konfiguriertes Maximum – oder das Vierfache seiner Anfangsgröße, falls kein Maximum angegeben ist.

Dies ändert die Runtime-Zugehörigkeit bis zum nächsten Neustart. Die Anwendungskonfiguration wird dabei nicht umgeschrieben; ein Neustart stellt die deklarierte Größe wieder her, und automatische Skalierung bleibt aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agenten gibt `omnitron --json scale <app> <count> --process <name>` die Anfrage, die Beobachtung und `lifetime: "until-restart"` zurück. Wenn eine abgesendete Anfrage ein Timeout erreicht oder ihr Ergebnis unbekannt ist, prüfen Sie diesen Pool, bevor Sie es erneut versuchen.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab, ohne die Anwendung zu verändern. Allein das Aktualisieren des Backends fügt einem laufenden Owner diese Fähigkeit nicht hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein Durchlauf über die gesamte Installation, der Probleme samt den zugehörigen Nachweisen und dem Befehl zur Behebung meldet.

Der Befehl liest direkt aus der Datenbank statt über den Daemon, da ein Daemon mit fehlendem Schema RPCs weiterhin einwandfrei beantwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus dem er stammt; diese Tabelle entspricht daher genau der Liste in der Ausgabe:

| Bereich | Was geprüft wird |
| ------- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell, ob er kürzlich neu gestartet wurde, ob er Metriken aggregiert |
| `app` | Verwaltete Apps und ihre Unterprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie antworten |
| `disk` | Freier Speicherplatz im Instanz-Dateisystem sowie der Zustand von Linux-RAID oder NVMe. [Speicherwarnung untersuchen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, ihr Zustand, ihre veröffentlichten Ports sowie vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen und Tabellen, die aufgebläht statt bloß groß sind |
| `build` | Quelldateien, die neuer als ihr Build-Output sind, nie gebaute Quellen und ein Daemon, der älter ist als der Build, den er ausführt |
| `webapp` | Ob die Console ausgeliefert wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine einzelne Nachricht, die die Fehler des Tages dominiert; Wiederholungen, die dominieren, ohne dass es eine einzelne Nachricht tut; doppelt gespeicherte Zeilen; ein Vorgang, der unbegrenzt wiederholt wird |
| `alerts` | Aktivierte Alert-Regeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Speichermesswerte eintreffen |
| `project` | Die Konfiguration jedes registrierten Projekts, direkt aus der Datei statt über den Daemon gelesen |
| `auth` | Welche RPC-Methoden ohne Zugangsdaten antworten und ob der Daemon außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die selbst fehlgeschlagen ist, damit eine Lücke niemals unbemerkt bleibt |

| Option | Wirkung |
| ------ | ------- |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |

Der Exit-Code ist `1`, wenn ein Befund den Schweregrad `error` hat; somit eignet sich der Befehl als CI-Gate.

**Was „keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht ausgeführt werden kann, wird getrennt von einer Prüfung gemeldet, die lief und nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank zieht fünf Prüfungen mit sich, und ein nicht antwortender Daemon sieben. Ohne diesen Abschnitt würden eine stille Lücke und ein sauberes Ergebnis identisch ausgegeben – obwohl sie in entgegengesetzte Richtungen weisen.

Bei `--json` spiegelt sich dieselbe Unterscheidung in zwei Feldern wider:

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` bedeutet „nichts gefunden“; `complete` bedeutet „alles geprüft“. Ein Gate, das nur `ok` auswertet, kann eine gesunde Installation nicht von einer ungeprüften unterscheiden.

Befunde tragen eine stabile `id` – `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` und so weiter. Ein `skipped`-Eintrag nennt die ID, unter der die Prüfung gemeldet hätte, oder `prefix.*`, wenn eine Prüfung mehrere meldet.

`project.config-unloadable` sollte man kennen, bevor man darauf stößt: Der Daemon verweigert den Start bei einer nicht ladbaren Konfiguration, statt ohne Apps zu starten – dieser Befund entspricht also dem, was ein fehlgeschlagenes `omnitron up` im Verzeichnis dieses Projekts gemeldet hätte. Die Prüfung liest die Dateien direkt, statt den Daemon zu fragen, da ein Daemon mit einer vor Stunden geladenen Konfiguration nicht erkennen kann, ob die Datei inzwischen bearbeitet wurde.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefendiagnose für eine App – bereitgestellte Services, Speicheraufschlüsselung, ausstehende Anfragen.

| Option | Wirkung |
| ------ | ------- |
| `--graph` | Live-DI-Abhängigkeitsgraph statt Speicher/Services darstellen |
| `--format <mermaid|dot|json>` | Graph-Format (Standard: `mermaid`) |
| `--focus <token>` | Den Graphen auf ein Token und dessen Abschluss beschränken |
| `--direction <ancestors|descendants|both>` | Richtung des Abschlusses (Standard: `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls als Strings.

### `omnitron env <app>` {#omnitron-env-app}

Aufgelöste Umgebungsvariablen für eine App anzeigen (nach Zusammenführung von Projekt-, Stack- und App-spezifischen Überschreibungen).

## Remote-Daemons {#remote-daemons}

Verwenden Sie für lokale und Remote-Nodes dieselben [Rollen- und Prozessprüfungen](#check-a-running-node).

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Einen Remote-Daemon registrieren (Standardport: `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remotes auflisten |
| `omnitron remote status <alias>` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse inspizieren |

## Flottenoperationen {#fleet-operations}

Aggregiert über alle Remotes (sowie den lokalen Daemon).

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron fleet status` | Status über die gesamte Flotte |
| `omnitron fleet health` | Health über die gesamte Flotte |
| `omnitron fleet metrics` | Aggregierte Metriken über die gesamte Flotte |

Folgen Sie für ein registriertes Linux-System [Bereitstellung und Übergang](./cluster.md#linux-system-delivery). Informationen zu Anwendungs-Assets finden Sie unter [Gateway-Staging und -Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader-Wahl) {#cluster-leader-election}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron cluster status` | Bestätigte Autorität, Grund, Lease-Aktualität, Epoche und empfängergeschützte Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Aktuelles Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der Daemon-Konfiguration.

## Secrets (im Ruhezustand verschlüsselt) {#secrets-encrypted-at-rest}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron secret set <key>` | Ein Secret über verborgene Terminaleingabe oder stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite stdin-Eingabe für Automatisierung |
| `omnitron secret get <key>` | Ein entschlüsseltes Secret lesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte verborgen) |
| `omnitron secret delete <key>` | Ein Secret löschen |

Der Daemon speichert einen verschlüsselten Umschlag (Envelope) in seinem SQLite-Zustandsspeicher; die frühere Datei
`~/.omnitron/secrets.enc` dient als Legacy-Migrationsquelle. Ein laufender Daemon besitzt die
Schreibhoheit über den Vault. Ein abgelehnter RPC-Schreibvorgang fällt niemals darauf zurück, seine Dateien direkt zu ändern.

Lassen Sie den Wert weg, um ihn ohne Echo im Terminal einzugeben, oder speisen Sie ihn aus einer sicheren
Quelle über stdin ein. Die Eingabe ist auf 64 KiB begrenzt; ein abschließendes LF oder CRLF wird entfernt.
Leere Eingaben und widersprüchliche Quellen aus Positionsargument und `--stdin` werden abgewiesen. Positionswerte
bleiben kompatibel, geben jedoch eine Warnung aus, da Shell-Verlauf und Prozessargumente
sie offenlegen können. `secret get` gibt den Wert absichtlich aus; verwenden Sie diesen Befehl
nur, wenn diese Ausgabe beabsichtigt ist.

Belassen Sie Referenzen in der Projektkonfiguration, zum Beispiel
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen schränken ein,
welche Anwendung den Wert erhält. Platzieren Sie keine Zugangsdaten in Quelldateien,
Frontend-Bundles oder Befehlsargumenten. Die Verschlüsselung im Ruhezustand entbindet nicht davon,
die Vault-Passphrase, Zustandssicherungen und das Host-Konto zu schützen.

Das Remote-Deployment sendet aufgelöste Konfigurationen und die Migrationsumgebung über den
SSH-stdin-Kanal von Xec, statt Zugangsdaten in Befehlsargumente einzubetten.
Das bestehende Deployment-Lease grenzt diese Operationen weiterhin ab (Fencing). Die Node-Konfiguration
wird in privaten Dateien (0600) materialisiert, sodass Anwendungen unabhängig vom Controller
neu starten können; ein Administrator dieses Hosts kann sie lesen. Die Migrationsausgabe
nutzt den gemeinsamen Diagnose-Redactor, Anwendungen müssen jedoch weiterhin vermeiden,
Secret-Werte selbst auszugeben. Fehlgeschlagene oder unterbrochene Migrationen werden nicht automatisch
wiederholt: Prüfen Sie das zugehörige Ledger, bevor Sie entscheiden, ob Sie sie erneut ausführen.

## Deployment {#deployment}

### Stack-Deployment und Rollback {#stack-deployment-and-rollback}

Deployen Sie ein erstelltes Release mit `omnitron stack start <project> <stack> --release <id>`.
Die Rückkehr zu einem vorherigen Release nutzt denselben Workflow mit der geprüften vorherigen
ID. Admission, zutreffende Transferprüfungen und Readiness gelten weiterhin. Informationen zu Vorbereitung, kontrolliertem Wechsel und Rollback für einen lokalen Stack finden Sie unter [Lokalen Stack anheften](./releases.md#pin-a-local-stack).

`omnitron deploy app` und `omnitron rollback` sind beibehaltene Ablehnungsbefehle: Sie werden mit
einem Exit-Code ungleich null beendet, ohne Anwendungen zu verändern. Ihr früherer Pfad pro App konnte
zwar aktuellen Code neu starten, aber weder eine angeforderte Version installieren noch ein früheres
Artefakt wiederherstellen. Die entsprechenden RPC-Mutationen lehnen ebenfalls ab, bevor Datenbank- oder
Prozessänderungen stattfinden. Die Akzeptanz eines Strategie-Labels in einem historischen Datensatz impliziert keinen Rolling-, Blue-Green- oder Canary-Rollout.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Erstellt ein Anwendungsartefakt, ohne es auszuliefern oder zu starten. Um ein Release
mit Quell-Commits, Manifesten und Gates zu erstellen, verwenden Sie `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Zeigt die Tor-Onion-Adressen für Hidden Services des laufenden
Stacks an. Top-Level-Befehl; keine Flags.

## Infrastruktur {#infrastructure}

Verwalten Sie Infrastruktur-Container (Postgres / Redis / MinIO /
benutzerdefiniert), die gemäß `omnitronConfig.infrastructure` jeder App bereitgestellt werden.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron infra up` | Alle Infrastruktur-Dienste bereitstellen und starten |
| `omnitron infra down` | Container entfernen, die zur aktuellen Standalone-Konfiguration gehören, und deren Volumes erhalten. Die Legacy-Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host inspizieren oder einen registrierten Stack auflösen und dessen lokale Container oder Remote-Beobachtungen pro Node anzeigen. [Inventar lesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Logs für einen oder alle Infrastruktur-Dienste anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder einmalig SQL ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--dry-run]` | In einem Standalone-Ökosystem die ausgewählten Anwendungen zu Paket-Migrationsskripten auflösen und jedes Paket einmalig in Abhängigkeitsreihenfolge ausführen. Pakete mit `--dry-run` vorab anzeigen. Ein fehlschlagendes Skript stoppt die Sequenz und benennt seine Anwendung. |
| `omnitron infra reset --yes` | Zugehörige Container unter Verwendung ihrer bestehenden Volumes neu erstellen. |

Direkte Infrastruktur-Mutationen erfordern eine Standalone-Installation. Für Projekte, die benannte Stacks deklarieren, verwenden Sie den Projekt- und Stack-Lifecycle, um Container bereitzustellen oder zu entfernen. Ein eingebundener Node erfordert eine Admission über das Cluster-Lifecycle-Protokoll. Direkte Container-Operationen prüfen die Eigentümerschaft und verwenden vor dem Entfernen die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraphen offline validieren. |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder ihre geprüfte Revision ersetzen, ohne gleichzeitige Änderungen zu überschreiben |
| `omnitron pipeline run <id> [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung einreichen |
| `omnitron pipeline status <runId> [--json] [--output]` | Schritte, Versuche, Status und optional aufbewahrte Ausgaben inspizieren |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und auf die Beendigung der eigenen Ausführung warten |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine Quellcode-Ersetzungen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe erzeugen beim Status-Befehl einen Exit-Code ungleich null. Siehe [Xec-Automatisierung](./automation.md) für Definitionen, Limits und Wiederherstellungsverhalten.

## Backups {#backups}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron backup create [database]` | Eine Datenbank sichern oder ohne Argument jede lokal bereitgestellte Stack-Datenbank |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Den aktuellen Objektinhalt eines Buckets erfassen |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Die Onion-Identität eines Stacks erfassen |
| `omnitron backup full` | Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Zustand auf diesem Host durchlaufen |
| `omnitron backup list` | Backups mit ID, Stack, Ziel und Bucket auflisten |
| `omnitron backup restore <id>` | Auf den protokollierten Ursprung wiederherstellen |
| `omnitron backup schedule <target> <cron>` | Eine Datenbank, `all`-Datenbanken oder einen `full`-Durchlauf planen |
| `omnitron backup schedules` | Konfigurierte Zeitpläne, deren letztes Ergebnis und die nächste Ausführung anzeigen |
| `omnitron backup unschedule <target>` | Einen Zeitplan entfernen |

Um eine lokale Datenbank von einem wiederkehrenden `all`- oder `full`-Durchlauf auszuschließen, konfigurieren Sie einen
[geplanten Datenbankausschluss](./configuration.md#scheduled-database-exclusions)
auf dem Daemon, der den entsprechenden Zeitplan verwaltet. `omnitron backup schedules` kennzeichnet
Datenbanken, die nur für manuelle Backups verfügbar sind. Die JSON-Ausgabe enthält die geladenen
`scheduledDatabaseExclusions` sowie die `excludedDatabases` jedes Durchlaufs. Ein manuelles
`omnitron backup create catalog/dev/cache` erfasst die ausgewählte Datenbank weiterhin.

Verwenden Sie für Ressourcen-Backups explizit das Projekt und den Stack. Infrastruktur, die
beibehalten wird, während schreibende Anwendungsprozesse gestoppt sind, bleibt weiterhin adressierbar. Der Daemon überprüft
die Container-Zugehörigkeit und verwendet dessen unveränderliche ID. Der Archivindex protokolliert
Projekt, Stack und Bucket; eine Wiederherstellung lehnt einen nicht verfügbaren Ursprung ab, anstatt
einen anderen Stack auszuwählen. Ältere Archive ohne Ursprungsmetadaten erfordern genau
ein infrage kommendes lokales Ziel. Ältere Objektarchive beziehen sich auf den Bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Erstellung und Wiederherstellung erfordern Administratorrechte. CLI- und Console-Clients teilen sich den
Netron-Vertrag `OmnitronBackups`; `createArtifactBackup` akzeptiert
`{ project, stack, kind: 'storage-objects', bucket }` oder
`{ project, stack, kind: 'tor-keys' }`.

Ein `full`-Durchlauf meldet jedes Ziel unabhängig, einschließlich nicht deklarierter Bucket-Inventare
und Fehler. Er deckt bereitgestellte Ressourcen auf dem empfangenden Daemon ab;
entfernte Daemons werden dabei nicht automatisch kontaktiert. Das MinIO-Bucket-Inventar stammt
aus den deklarierten `buckets` des Stacks. Eine explizite Artefakterfassung kann einen anderen
Bucket auf demselben bereitgestellten Dienst benennen.

Objektinhalte werden mit begrenzter Parallelität durch die gemeinsame Backup-Pipeline gestreamt.
Jeder Vorgang besitzt ein eigenes privates Verzeichnis für Zugangsdaten; Zugangsdaten erscheinen nicht in
Host-Befehlsargumenten. Ein Snapshot wird erst nach Abschluss der Übertragung und der Archivvalidierung
veröffentlicht. Inventaränderungen während des Kopiervorgangs, nicht unterstützte Objektnamen und Namen,
die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehler.

Diese Objektarchive sichern die aktuellen Bytes, jedoch keine S3-Versionshistorie, Richtlinien,
Objektmetadaten oder Tags. Ein vollständiger Durchlauf ist kein atomarer Snapshot über mehrere Dienste hinweg.
Pausieren Sie schreibende Prozesse, wenn Anwendungskonsistenz erforderlich ist. Eine Wiederherstellung überschreibt die
archivierten Schlüssel, lässt andere Schlüssel unberührt und setzt einen vorhandenen Bucket voraus. Falls eine Wiederherstellung
unterbrochen wird, gleichen Sie das Ziel ab, bevor Sie schreibende Prozesse wieder aufnehmen.

Datenbank-Dumps verwenden eine private Staging-Datei sowie eine gemeinsame Frist für den lokalen Prozess,
die Komprimierung, Dateischreibvorgänge und die Veröffentlichung. Das Standardbudget für die Datenbankübertragung beträgt
30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon, wie in der
[Datenbank-Backup-Richtlinie](./configuration.md#database-backup-policy) beschrieben. Das Ziel
wird exklusiv erstellt; eine vorhandene Datei wird niemals überschrieben. Dateiinhalte und
das übergeordnete Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Falls Veröffentlichung
oder Indizierung nicht bestätigt werden können, bleibt eine vollständige Zieldatei erhalten und die Fehlermeldung
nennt die Datei sowie die Unklarheit. Prüfen Sie diesen Pfad und den Backup-Index, bevor Sie
den Vorgang wiederholen.

Historische `.meta.json`-Datensätze werden erst entfernt, nachdem der SQLite-Index dieselbe
Identität und dieselben Metadaten dauerhaft bestätigt hat. Ein Datenbankfehler, ein widersprüchlicher Datensatz oder
ein fehlgeschlagenes Entfernen der Datei behält die Quelle für einen späteren Wiederholungsversuch bei. Dies schützt den Index;
es überprüft nicht, ob ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, eine teilweise Erfassung sowie ein leerer Erfassungsdurchlauf liefern einen CLI-Exit-Status
ungleich null. Änderungen an Wiederherstellungen und Zeitplänen erfordern eine positive Bestätigung.
Lesebefehle unterscheiden fehlende Diagnosedaten von einem leeren Index und zeigen weiterhin
nicht abgedeckte Stacks an, wenn keine Backups oder Zeitpläne vorhanden sind. Ein zuvor fehlgeschlagener
geplanter Durchlauf bleibt in einer ansonsten erfolgreichen Statusabfrage als Warnung bestehen.

`omnitron backup schedules` gibt das effektive Budget für Datenbankübertragungen neben
den Zeitplänen und deren letzten Ergebnissen aus; `--json` liefert dieselben Diagnosedaten.
Ein abgelaufenes Budget gilt als fehlgeschlagener Vorgang, niemals als erfolgreiches Teil-Backup.
PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und stoppen beim ersten SQL-Fehler.
Weder ein SQL-Fehler noch eine Zeitüberschreitung macht bereits auf das Ziel angewendete Anweisungen
rückgängig: Die Wiederherstellung ist keine einzelne Transaktion. Lassen Sie schreibende Prozesse gestoppt und
prüfen Sie das Ziel, bevor Sie entscheiden, ob Sie erneut wiederherstellen oder auf andere Weise wiederherstellen.

Dass sich ein lokaler Docker-Client beendet, beweist noch nicht, dass der zugehörige Befehl im Container
gestoppt wurde. Die Pipeline meldet eine ungeklärte Bereinigung, anstatt eine Beendigung zu behaupten.
Das Datenbankbudget gilt für jeden PostgreSQL-Dump und jede PostgreSQL-Wiederherstellung auf diesem Daemon;
S3-Übertragungen und Tor-Archive haben eigene Limits. Überschreibungen pro Datenbank sowie
eine verifizierte Beendigung von Exec-Prozessen im Container sind nicht implementiert.

### Einen Vorgang prüfen und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle stellen den bestehenden
`OmnitronBackups`-Vorgangsvertrag bereit. Sie verwenden dieselben Belege (Receipts) wie der Controller;
es gibt keine separate CLI-Job-Registrierung.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollendete Backup- und Wiederherstellungsversuche auf. Mit einer vollständigen UUID
wird der jeweilige Versuch einschließlich seines Verlaufs bis zum Endzustand ausgelesen. Die Prüfung ist schreibgeschützt.
Abbruch und Abgleich erfordern Administratorrechte sowie genau die Revision,
die geprüft wurde. Eine veraltete Revision schlägt fehl, ohne eine neuere abzurufen und
die Aktion zu wiederholen.

`reconcile` beobachtet dieselbe Ausführung; es wiederholt niemals einen Dump oder eine Wiederherstellung.
`cancel` fordert den Eigentümer auf, diesen Versuch zu stoppen, und wartet auf dessen zeitlich begrenzte Bestätigung.
Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass die gestoppte
Ausführung bestätigt wurde, nicht dass ein Archiv erstellt wurde. Ein unvollendetes oder unbekanntes
Ergebnis liefert einen Exit-Code ungleich null und `BACKUP_OUTCOME_UNCONFIRMED` mit dem vollständigen
Beleg im JSON-Fehler. Ein nicht überprüfter Versuch behält seine Ressourcenreservierung bei. Keiner der Befehle stuft
ein unvollständiges Archiv hoch oder erfindet eine Container-ID, wenn deren Erstellung nicht bestätigt wurde.

In einem mit `982499fb` gebauten Backend trägt eine abgelaufene Datenbankübertragung den
Code `BACKUP_DEADLINE_EXCEEDED`. Lesen Sie den jeweiligen `state`, bevor Sie handeln. Ein Beleg mit `failed`
bestätigt, dass die Ausführung beendet wurde. Ein Beleg mit `unknown` bedeutet, dass die Frist
abgelaufen ist und die Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft den
Beleg mit der Daemon-Diagnose samt Übertragungsphase und Archiv-Byteanzahl. Bei früheren Builds sehen Sie im passenden geplanten Durchlauf oder Daemon-Fehler nach,
wenn ein Beleg nur `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup überprüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Executor-Abgleich das Ergebnis
eines Datenbank-Backups nicht feststellen kann, kann ein Administrator `omnitron backup acknowledge` verwenden,
um ein neues Backup zuzulassen, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl protokolliert den authentifizierten Akteur, den Grund, den Zeitstempel und die überprüfte
Revision im ursprünglichen Beleg. Dessen Zustand bleibt `unknown`; es gibt keinen
Abschlussnachweis und kein zertifiziertes Archiv. Vorhandene Archive und ungeklärte Staging-Dateien
bleiben erhalten. Die alte Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf
die Datenbank beanspruchen, während Wiederherstellung und andere Auswirkungen auf diese Ressource blockiert bleiben,
bis der native Abgleich bestätigt, dass die alte Ausführung gestoppt wurde oder nicht mehr vorhanden ist.
Der Controller lehnt eine Überprüfung ab, solange er den Versuch noch besitzt oder ein
Runtime-Handoff vorbereitet. `backup operations` zeigt überprüfte unbekannte Versuche weiterhin an.

Ein Exit-Status von null bestätigt nur, dass die Überprüfung festgeschrieben wurde. Nach einer unterbrochenen
Antwort prüfen Sie den ursprünglichen Beleg, anstatt die Entscheidung mit einer
neueren Revision zu wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen bei.

Bei einem Controller vor diesem RPC verwendet `--offline` dasselbe Vorgangsjournal.
Dies erfordert, dass alle verwalteten Dienste über den regulären Lebenszyklus gestoppt wurden, dass ein
sauberes Herunterfahren des protokollierten Eigentümers samt nativem Prozessnachweis vorliegt und dass eine ausgewählte Runtime
Backup-Überprüfungen unterstützt. Der Befehl stoppt Dienste **nicht** selbst. Bereiten Sie
Wartungsfenster und Rollback vor diesem Weg vor; der reguläre Online-Befehl
erfordert auf einem fähigen Controller kein Herunterfahren.

Sobald eine Überprüfung protokolliert wurde, lehnen Runtime-Auswahl, Backend-Austausch und Wiederherstellung
einen Controller ab, der deren Verlauf und Wiederherstellungsbeschränkung nicht bewahren kann.
Ein Rollback muss ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der
Ausführungseigentümer zu ihren vorherigen Versionen zurückkehren. Dies ist eine Zulassungsentscheidung,
keine Reparatur des fehlenden Ausführungsbelegs.

Zeitpläne bleiben über Daemon-Neustarts hinweg erhalten; sie laufen nicht, während der Daemon gestoppt ist.
Aktive Erfassungen, Wiederherstellungen und geplante Aufbewahrungsvorgänge blockieren das Backend-Handoff. Die Vorbereitung
pausiert die Zeitplanzulassung, und ein abgebrochenes Handoff aktiviert persistierte Zeitpläne erneut.

Omnitron 0.4.9 grenzt außerdem explizite `OmnitronBackups.deleteBackup`-Vorgänge
ab. Das Entfernen von Archiven erfolgt asynchron, sodass das Löschen großer Dateien
RPCs oder Heartbeats nicht blockiert. Wiederherstellung und Löschung eines Archivs werden serialisiert; unabhängige
Archive bleiben unabhängig. Eine Löschung wird erst bestätigt, nachdem ihre Dateien und
ihr Indexeintrag entfernt wurden. Prüfen Sie im Fehlerfall die gemeldete ID vor einem erneuten Versuch:
Dateien sind möglicherweise bereits nicht mehr vorhanden, während der Index die unvollendete Bereinigung noch festhält.
Das Auflisten schließt diese Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes-Pods auflisten |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Ein Deployment skalieren |

## Nodes (Infrastrukturmaschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische oder virtuelle Maschinen für Fleet-Operationen und
Remote-Deployments. Im Unterschied zu `remote daemons` sind Nodes SSH-Ziele,
auf denen nicht zwingend ein Daemon laufen muss.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron node list` (Alias `ls`) | Registrierte Nodes und zuletzt beobachtete Konnektivität. `--json` gibt vollständige IDs in `data.nodes` zurück. |
| `omnitron node add ...` | Einen Node registrieren (siehe Flags unten) |
| `omnitron node update <id> ...` | Einen Node aktualisieren |
| `omnitron node remove <id>` (Alias `rm`) | Einen Node entfernen |
| `omnitron node check [id]` | Konnektivitätsprüfung (alle Nodes, falls nicht angegeben) |
| `omnitron node ssh-keys` | Verfügbare SSH-Schlüssel aus `~/.ssh/` auflisten |
| `omnitron node reconcile <node>` | Historische, nicht verifizierte Metriken prüfen; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Testvorfall](./observability.md#alert-drill) von einem registrierten Worker aus in die Warteschlange stellen und verifizieren. Erfordert Administratorrechte. |

Verwenden Sie `omnitron --json node list` für die Fleet-Automatisierung. Jeder Node enthält seine vollständige ID, Endpunkte, Runtime, Tags und den aktuellsten Status. Ein Null-Status bedeutet, dass der Controller noch keine Beobachtung vorliegen hat. Derselbe Befehl funktioniert auch gegen ältere Controller.

Für die SSH-Schlüssel-Authentifizierung speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird für einen Inline-Schlüssel **Keep stored key** angezeigt. Das Ändern von Host, Port oder SSH-Konto eines Nodes erfordert eine explizite Auswahl der Zugangsdaten. Bestehende Inline-Schlüssel werden beim Start in den Vault verschoben. Ist der Vault nicht verfügbar, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten und der Controller meldet die ausstehende Migration.

`node reconcile` arbeitet schreibgeschützt, sofern nicht `--restore` angegeben wird. Der Befehl vergleicht aufbewahrte
Quell-Samples anhand des ursprünglichen Zeitstempels, des Werts und normalisierter
Labels mit PostgreSQL. Übereinstimmende Samples werden wiederverwendet; fehlende Samples werden über die
dauerhafte Speichertransaktion von Titan wiederhergestellt. Die Quelle akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ist standardmäßig auf `1` gesetzt und akzeptiert `1..2000`; eine Seite enthält höchstens 256 Einträge
und 2 MiB. Die JSON-Ausgabe enthält Zähler, ungelöste Quellzeilen und ein `continuation`-Objekt.
Setzen Sie dessen Werte `after`, `through` und `epoch` mit `--after`, `--through` und
`--epoch` fort. Nach einer fehlgeschlagenen Bestätigung versuchen Sie denselben Cursor erneut. Das Wiederholen einer
abgeschlossenen Reparatur erzeugt keine neuen Samples.

Die Quelle muss das Abgleichsprotokoll unterstützen. Ein älterer Node ohne
nicht verifizierte Einträge antwortet als No-Op. Bereiten Sie für einen älteren Node mit Lücken ein
kompatibles Update oder einen geprüften Wartungs-Worker vor; der Befehl führt keinen
SSH-Code stillschweigend aus. Siehe [Historischer Abgleich](./cluster.md#reconcile-historical-metric-receipts).

### Flags für `omnitron node add` {#omnitron-node-add-flags}

| Flag | Erforderlich | Standard |
| ---- | ------------ | -------- |
| `--name <name>` | ja | — |
| `--host <host>` | ja | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (oder `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Verdeckte Terminal-Eingabeaufforderung oder Lesen aus einer Pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Mit `--ssh-secret-stdin` zeigt ein interaktives Terminal eine maskierte Eingabeaufforderung an: **Eingabetaste**
übermittelt das Passwort oder die Schlüssel-Passphrase, und **Strg+C** bricht ab, ohne den Node zu ändern.
Eine Pipe wird bis zum EOF gelesen; ein abschließendes LF/CRLF wird entfernt, während Leerzeichen erhalten bleiben.
Die Eingabe ist auf 64 KiB begrenzt. Secrets sind niemals Befehlszeilenargumente.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Bei `node update` gehört das Secret zur registrierten Authentifizierungsmethode des Nodes, sofern
`--ssh-auth` diese nicht ausdrücklich ändert. So erhält ein bestehender, per Schlüssel authentifizierter Node eine
Schlüssel-Passphrase, ohne dass `--ssh-auth key` wiederholt werden muss.

## Webapp (Console-UI) {#webapp-console-ui}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron webapp build` | Das React-+-Vite-Bundle erstellen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt ausdrücklich den zu dieser Instanz gehörenden Container |
| `omnitron webapp stop` | Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Status des Containers und die veröffentlichte Adresse auslesen |
| `omnitron webapp open` | Console öffnen und bei Bedarf vorübergehend starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 bietet einen einheitlichen Console-Lebenszyklus für CLI und Daemon. Start verwendet
den lokalen Administrator-Socket des ausführenden Daemons sowie dessen konfigurierte Ports und
Veröffentlichungsrichtlinie. Status und Stop prüfen Docker unabhängig davon, sodass ein ausgefallenes
Backend das Stoppen seiner Console nicht verhindert. Ein aktives, geprüftes Runtime-Update
reserviert Console-Änderungen, bis dessen Beleg einen Endzustand erreicht.
Diese lokalen Lebenszyklusoperationen verwenden natives Locking unter macOS/Linux.

Alle fünf Befehle unterstützen das globale Flag `--json`. Die Build-Ausgabe enthält `distPath` und
`durationMs`; die Subprozess-Ausgabe des Builders wird erfasst. Start meldet die beobachteten Werte
`running`, `healthy`, `port`, `url` und `autoStart`; Stop meldet `stopped` und
`autoStart`. Ein `autoStart`-Wert von null bedeutet, dass keine gespeicherte Daemon-Konfiguration zum
Aktualisieren vorhanden war. Open wartet auf den System-Browser-Launcher und meldet `browserOpened`
sowie ob die Console zuvor gestartet wurde.

Lebenszyklusfehler unterscheiden zwischen `outcome: "not-started"` (beispielsweise wenn der Daemon
nicht vorhanden ist), `"unknown"` (die Container-Operation ist fehlgeschlagen und hat möglicherweise partielle
Änderungen vorgenommen) und `"applied"` (die Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt,
wie das Öffnen des Systembrowsers, ist fehlgeschlagen). Ein Ergebnis mit dem Status „applied“
ist kein Rollback. Prüfen Sie `omnitron --json webapp status`, bevor Sie es erneut versuchen.


## Wissensdatenbank (MCP) {#knowledge-base-mcp}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron kb mcp` | MCP-Stdio-Server für KI-Assistenten starten |
| `omnitron kb index [--full] [--watch]` | Wissensdatenbank neu indizieren |
| `omnitron kb status` | Zustand und Statistiken des KB-Index |
| `omnitron kb query <question>` | Eine Abfrage gegen die Wissensdatenbank testen |

## Exit-Codes {#exit-codes}

| Code | Bedeutung |
| ---- | --------- |
| `0`  | Erfolg |
| `1`  | Allgemeiner Fehler (RPC-Fehler, Konfigurationsfehler usw.) |
| `2`  | Daemon nicht erreichbar |
| `3`  | Autorisierung fehlgeschlagen |

In Kombination mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder
Agent-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — für jede skriptgestützte
  Prüfung an jq weiterleiten.
- **`omnitron logs my-app -f --grep error`** — Live-Verfolgung auf ein
  aktives Muster eingrenzen.
- **`omnitron exec my-app users findById '"u_42"'`** — beachten Sie den
  in Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — zu prüfen, was bereits
  läuft, verhindert einen versehentlichen Doppelstart.
- **`omnitron --json`** in Agent-Workflows — parsen Sie niemals die
  formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` erstellt und verifiziert Artefakte aus Projekt- und Runtime-Commits.
Siehe [Releases und Verifizierung](./releases.md) für Befehle zu Build, Attestierung,
Artifact-Store-Transfer und Aufbewahrung.

Verwenden Sie `omnitron release status <project>`, um den aktuellen Stack-Status, die Erreichbarkeit
der Nodes und die Anzahl der Anwendungen neben den zuletzt protokollierten Deployments anzuzeigen.
`--json` liefert dieselben Nachweise. Der Exit-Code `2` signalisiert eine unvollständige Antwort,
einschließlich einer nicht gemeldeten aktuellen Release-Identität; dies darf nicht als
„nichts bereitgestellt“ interpretiert werden. `release list` und `show` beschreiben Controller-Artefakte
und die Audit-Historie, stellen jedoch keine Aussage darüber dar, ob diese Artefakte aktuell ausgeführt werden.

`omnitron release status <project> --inspect-installed` ergänzt eine explizite schreibgeschützte
Prüfung der aufbewahrten Archive, des Bootstraps und des gemeldeten Framework-Builds jedes Stacks.
Anwendungen werden dabei weder neu gestartet noch werden deren Startnachweise verändert. Archiv-SHA-256
und Byte-Anzahl identifizieren jedes passende Katalog-Release; Änderungen,
mehrdeutige Treffer und nicht verfügbare Node-Backends bleiben sichtbar. JSON legt diese
Ergebnisse in `installed` ab, getrennt von verifizierten Startbelegen und der Audit-Historie.
Ein übereinstimmender Bootstrap ist eine Teilprüfung, kein Beweis für den gesamten installierten oder geladenen Code.
Die Operation steht Viewern zur Verfügung und ist durch Node-, Archiv- und Zeitlimits begrenzt.

## Weitere betriebliche Befehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Konto-Werkzeug des Projekts auf einem Remote-Stack aus. `--username` erstellt ein Konto und speichert das generierte Passwort im Vault; `--show` und `--census` prüfen es. `--remove` erfordert die Konto-ID. Das Projekt stellt sein Rollenmodell und die Werkzeugimplementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Liest standardmäßig die Wartungssperre des Gateways aus. `on --minutes 15` setzt eine zeitlich begrenzte Sperre; `off` hebt sie auf. |
| `omnitron remote restart <alias> <app>` | Startet die benannte Anwendung auf einem registrierten Remote-Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Konto auf. Identische Importe verwenden den unveränderlichen Katalogeintrag wieder. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` übermittelt den Plan, nachdem jeder Node qualifiziert wurde. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Übermittlung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan und das Ergebnis jedes Servers. Verwenden Sie `--wait`, um den Vorgang zu verfolgen. |
| `omnitron fleet rollout reconcile <id>` | Prüft ein unsicheres Ergebnis anhand aktueller Node-Nachweise. |
| `omnitron fleet upgrade [nodes...]` | Erstellt und installiert Omnitron auf registrierten Nodes. Starten Sie mit `--dry-run`; `--keep` steuert die Anzahl der aufbewahrten Versionen. Ein nicht bereinigter Arbeitsbaum erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Generiert ein Vault-Secret, ohne dessen Wert auszugeben. `--bytes` akzeptiert 16–1024, Standard 32; `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generiert ein gepaartes RPC-Passwort und einen bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Prüft Dienste auf Remote-Hosts, ohne sie zu verändern. Optionale wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel für Zugangsdaten werden abgelehnt. |
| `omnitron audit` | Listet Änderungen an der Control Plane auf, beginnend mit der neuesten. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Setzen Sie eine Seite mit `--before-id <entry-id>` fort; kombinieren Sie die beiden Cursor-Optionen nicht. `--limit` akzeptiert 1–500, Standard 50. |

Modi zur Kontobereinigung gehören zum Werkzeug des Projekts: `--leftovers` führt eine
Bestandsaufnahme durch, `--leftovers rehearse` zeigt eine Vorschau der Entfernung in zurückgerollten Transaktionen an,
und `--leftovers apply` fordert eine festgeschriebene Entfernung an. Prüfen Sie die Bestandsaufnahme und
die Projektrichtlinie, bevor Sie eine Bereinigung anwenden.

Belege von Fleet-Plänen weisen die `backupOperations` jedes Ziels aus. CLI und Console
zeigen deren IDs, Revisionen und Ressourcen vor dem Anwenden des Plans an. Abgeschlossene
Archive bleiben verfügbar. Ein beendeter Versuch erfordert keinen Abbruch; geänderte oder
neue aktive Versuche erfordern eine erneute Prüfung. Ein automatisches Rollback verfügt über keine Berechtigung,
Backups abzubrechen, die nach der Planung gestartet wurden.

## Fleet-Wiederherstellung und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` weist den ausgewählten Node an, eine
Bundle-Aktivierung anhand ihres Receipts wiederherzustellen. Verwenden Sie das von der jeweiligen
Operation erzeugte Receipt; eine Wiederherstellung ist kein neues Release und kein Befehl zum Bereitstellen beliebiger Dateien.

`omnitron infra ingress` verwaltet hosteigenen Ingress unabhängig von Anwendungs-Stacks.
`status` liest die konfigurierte und beobachtete Generation; `recover` stellt eine
unterbrochene Veröffentlichung wieder her. Manifestgesteuerte Operationen verwenden die erwartete Generation
für Compare-and-Swap-Prüfungen, sodass ein veralteter Plan keinen neueren Owner-Zustand überschreiben kann.
Konsultieren Sie `omnitron infra ingress --help` für die verfügbaren Operationen und übergeben Sie
das JSON-Manifest, das zum vorgesehenen Host und Owner gehört.

Für ein kontrolliertes Wartungsfenster behalten Sie die Domains, TLS und
reservierten Ports des Owners bei und verwenden Sie `[{ "path": "/", "deny": 503 }]` für die Locations jeder Route.
Validieren und wenden Sie dies an, bevor Sie dessen Services oder statische Mounts ändern. HTTPS gibt
`503`, `Retry-After: 60` und `Cache-Control: no-store` zurück; andere Owner behalten ihre
Routen. Bewahren Sie die vorherige Generation und die Wartungs-Revision des Owners für
`infra ingress restore` auf. Geben Sie den Datenverkehr erst frei, nachdem private Readiness-Checks bestanden wurden.
Das Wiederherstellen von Ingress ändert das Routing, nicht die Anwendungsprozesse oder Daten. Die Wartung
bleibt über Daemon-Neustarts hinweg bestehen, bis eine explizite Veröffentlichung oder Wiederherstellung erfolgt.

## Console-Zugriff und interaktives SSH {#console-access-and-interactive-ssh}

`omnitron access` und `omnitron terminal` verwenden dieselben Services und Richtlinien wie Console.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

Siehe [Console-Zugriff](./access.md) für Passworteingabe, Konto-Paginierung und atomare Rollenänderungen. Siehe [SSH-Workspace](./terminal.md) für unabhängig verifizierte Host-Pins, Sitzungsinhaberschaft und die Trennung per `Ctrl+]`.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Das geprüfte Enrollment auf dem Offline-Inbetriebnahme-Host signieren. Geben Sie `--key-file` und `--output` an, um das öffentlich signierte Enrollment zu schreiben. [Owner-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effektive RPC-Berechtigungen vom laufenden Daemon |
| `omnitron access users` | Sicheres Kontoverzeichnis mit Fortsetzungs-Cursor |
| `omnitron access create` | Ein Konto mit einem Passwort erstellen, das über eine verborgene Eingabeaufforderung oder stdin eingelesen wird |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Sitzungswiderruf |
| `omnitron access revoke` | Die Sitzungen eines Kontos widerrufen |
| `omnitron node ssh-key` | Einen Host-Fingerprint prüfen oder ihm explizit vertrauen |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Sitzungen auflisten, die diesem Aufrufer gehören |
| `omnitron terminal close` | Ein eigenes Terminal schließen |

## Datei-Workspace {#file-workspace}

`omnitron files` nutzt gemeinsam den auditierten Console-Dateiservice. Die Befehle umfassen `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden eine beobachtete `--version`. Für ein einzelnes Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Siehe [Datei-Workspace](./files.md) für Flags, Beispiele, Inhaberschaft, Limits und Wiederherstellung.

Das JSON für Stack-Stopp/Status enthält eine dauerhafte `stopOperation` mit Bestätigung pro Node.
Eine verlorene Antwort gilt als unbestätigt, und die CLI wird mit einem Fehler beendet, bis jeder erforderliche Node
den Stopp bestätigt. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Wiederholungsversuche, bestehende Zuweisungsbindungen und Upgrade-Voraussetzungen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was jede Komponente tut
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich tun
- [Services-Referenz](./services-reference.md) — die RPC-Schnittstelle, auf die jeder
  CLI-Befehl abzielt
- [Console](./console.md) — das GUI-Äquivalent
