---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Befehle nach Aufgabe nachschlagen, prüfen, was eine Überprüfung autorisiert, und den passenden Operator-Leitfaden finden."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "b20025e1f6757a5e"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist die zentrale ausführbare Datei. Verwaltungsbefehle nutzen Netron RPC
über `~/.omnitron/daemon.sock`. Lokale Build-, Konfigurations- und Migrationsbefehle
werden direkt im CLI-Prozess ausgeführt; Anwendungsmigrationen können auch ohne
laufenden Daemon ausgeführt werden.

Verwenden Sie `omnitron <group> <command> --help`, um die Optionen Ihrer Installation zu prüfen. Diese Seite orientiert sich an der [Quellrevision im API-Index](../reference/api-index.mdx). Einige Befehle erfordern einen neueren Controller als den in einem veröffentlichten Paket enthaltenen.

## Laufenden Node prüfen {#check-a-running-node}

Beginnen Sie mit schreibgeschützten Prüfungen. Ersetzen Sie `edge` durch einen Namen aus der Liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Was Sie wissen möchten | Wo Sie nachsehen können |
| --- | --- |
| Welcher Code hat die Anfrage gesendet? | Die CLI-Version gehört zur Maschine, auf der der Befehl ausgeführt wird – auch bei einer Remote-Anfrage. |
| Wurde der gesamte Node aktualisiert? | Vergleichen Sie Paket und Git-Commit in jeder Backend-, Owner- und Guardian-Zeile. Eine Backend-Übergabe kann dazu führen, dass die anderen Rollen auf einem älteren Build bleiben. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung und die Owner-Epoche, bevor Sie den Prozesszustand interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse enthalten. Verbreitern Sie Ihr Terminal und lesen Sie die eingerückten Prozesszeilen für Namen, Zustände und PIDs. Ein Bindestrich bedeutet, dass für diese Zeile keine PID übermittelt wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` zur Bestätigung von Health und Release. Ein aktiver Prozess kann weiterhin auf eine Abhängigkeit warten. |

Ältere Peers lassen möglicherweise die Version oder Kindprozesse weg. Behandeln Sie `not reported` als fehlenden Nachweis. Für die Automatisierung rufen Sie `omnitron --json remote status edge` auf und prüfen die zurückgegebenen Rollen und Anwendungsgenerationen.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage aus und geben Sie die Namen aus `omnitron stack list` ein. Dieser
Generator formatiert ausschließlich schreibgeschützte Befehle. Namen verbleiben in Ihrem Browser.
Führen Sie den erzeugten Befehl selbst gegen den gewünschten Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie anschließend auf zwei fehlerfreie
Beobachtungen derselben Prozesse. Ersetzen Sie `reports` und `dev` durch Ihr Projekt und Ihren Stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Zwischen zwei Beobachtungen kann ein Ersatzprozess online gehen.
Die CLI prüft Generation, PID und Neustartanzahl jedes Prozesses sowie die Release-,
Start- und Infrastrukturnachweise. Ein Identitätswechsel startet ein neues Beobachtungspaar.
Ein Timeout lässt den Stack unverändert.

Wenn eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management),
bevor Sie sich für einen Start entscheiden. Bei einer Remote-Übertragung vergleichen Sie den Vorgang
mit dem [Deployment-Eintrag](#trace-a-deployment). Sie können
[denselben Bereich auch in Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Umgebungsvariable                | Wirkung                                                        |
| ----------------------------------------- | -------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Maschinenlesbares JSON; unterdrückt Spinner und Formatierungen |
| `--version`                               | CLI-Version ausgeben                                           |
| `--help`                                  | Befehlsbezogene Hilfe                                          |

Befehle, die `--json` unterstützen, geben ein einzelnes `{ "ok": true, "data": ... }`
auf stdout zurück; Fehler nutzen `{ "ok": false, "error": ... }` auf stderr. Die
Maschinenausgabe ist ein expliziter Aktionsvertrag. Nicht unterstützte Befehle weisen das Flag **vor
dem Laden oder Ausführen ihrer Aktion** mit Exit-Code `2`, dem Fehlercode
`JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"` zurück; sie führen die Operation nicht
erst aus, um sich anschließend über die Ausgabe zu beschweren. Dies gilt auch für
`OMNITRON_OUTPUT=json`, verschachtelte Befehle und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet
`JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Seine Operation wurde möglicherweise
abgeschlossen: Prüfen Sie den Zustand vor einem erneuten Versuch. Endliche Befehle validieren ihre Ausgabe
und leeren stdout und stderr vor dem Beenden, sodass große Log-Exporte auch beim
Weiterleiten über eine Pipe an einen anderen Prozess vollständig bleiben. Prüfen Sie sowohl das JSON-Ergebnis als auch den Exit-Status.

## Befehlsindex {#command-index}

| Gruppe | Befehle |
| ----- | -------- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Ersetzung** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokale Runtime-Updates** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **OS-Überwachung** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Controller-Builds & Releases** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Release-Zulassung** | `stack check-release <project> <stack> <id>` |
| **Entwicklungs-SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologie** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **App-Lebenszyklus & Watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informationen & System** | `list` (Alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoring** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Skalierung** | `scale` |
| **Diagnose & Speicher** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Datenbankschema** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux-Systemauslieferung](./cluster.md#linux-system-delivery), [Gateway-Staging](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infrastruktur & Ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipelines** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Backup** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodes** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Zugriff & Dateien** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Wissensdatenbank** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topologie-Arbeitsbereich {#topology-workspace}

`omnitron topology refresh <project> [stack]` erfasst Bootstrap-Abhängigkeitsdeklarationen
explizit im privaten SQLite-Speicher, ohne Anwendungen zu starten. Der Befehl erfordert Admin-Rechte,
nutzt begrenzte separate Reader-Prozesse und gibt Fehler pro Anwendung zurück, während
die zuletzt erfolgreichen Metadaten erhalten bleiben. Lesezugriffe auf den Graphen bleiben für Viewer verfügbar.
Aktualisieren Sie nach Anwendungs- oder Abhängigkeits-Rebuilds und prüfen Sie Quell-/Erfassungszeiten sowie
Abdeckungswarnungen mit `project topology` oder `topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um die
Deklarationen eines vorbereiteten Kandidaten für einen eigenständig verwalteten lokalen Stack einzulesen.
Der Administrator kann diese erfassen, während das vorherige Release noch läuft. Siehe
[lokale Release-Vorbereitung](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` vergleicht die deklarierte
`capacity`-Richtlinie des Stacks mit den konfigurierten, bereiten und geplanten Replikaten und
übernimmt geeignete Ergänzungen optional in den Topologie-Entwurf.

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte und beobachtete
Platzierung. `export` schreibt portables JSON; `draft <project> <stack> <file>` speichert einen
revisionsgeschützten Entwurf; `plan` validiert ihn; `apply <project> <stack> <plan-id>`
übernimmt dieses Ziel. Die Übernahme ändert weder die ausführbare Konfiguration noch führt sie eine
Migration aus. Siehe [Topologie-Überprüfung, Berechtigungen und Limits](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig
`omnitron.migrations.ts`. `--config` wählt eine Konfiguration aus; `--daemon` wählt explizit die
Daemon-Datenbank aus. `up --dry-run` zeigt eine Vorschau an, `up --to NAME` wählt ein Präfix aus und
`down --steps N` macht ein Suffix rückgängig. `verify` beendet sich mit Code 2, wenn die Integrität
unbekannt oder nicht übereinstimmend ist. Direktes `up` und `down` erfordern eine Standalone-Installation. Für Schemaänderungen an einem geclusterten Controller verwenden Sie den geprüften Backend-Schema-Workflow. Siehe [Migrationskonfiguration und -wiederherstellung](./migrations.md).

## Backend-Ersetzung {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon die residente Ausführung unterstützt. `backend upgrade <sealed-dist> [--from-check <file>] --check` validiert einen Kandidaten sowie ein Rollback-Artefakt. Ohne `--check` ersetzt der Befehl ausschließlich ein Backend im Resident-Modus.
`backend abort <checkpoint>` bricht die Vorbereitung vor der Stilllegung ab;
`backend recover <checkpoint>` verweigert das Verdrängen eines nicht zugehörigen aktiven Backends; der Befehl kann einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde.
Übergeben Sie `--check` (`omnitron --json backend recover <checkpoint> --check`) für eine schreibgeschützte Prüfung einer unterbrochenen Aktivierung, während die öffentliche Backend-API nicht verfügbar ist; `--check` erteilt niemals die Kontrolle, schreibt keine Quittungen und startet kein Backend.
Die Ausführung einer geprüften Wiederherstellung (`--review <sha256>`) erfordert einen expliziten Modus:
`--certified-source` (ohne Checkpoint; für eine verwaltete macOS-Benutzerinstallation, deren wiederhergestellte vorbereitete Quelle ein Ready-Zertifikat veröffentlicht hat und anschließend unter einer `unconfirmed`-Sperre beendet wurde), `--current-state` (ohne Checkpoint) oder `--certified-candidate` (erfordert sowohl ein positionales `<checkpoint>` als auch entweder `--check` oder `--review <sha256>`). Die Übergabe von `--review` mit einem bloßen positionalen `<checkpoint>` ohne `--certified-candidate` wird abgewiesen, damit eine Prüfung nicht versehentlich eine Wiederherstellung ausführt.

`omnitron backend install <sealed-runtime>` kopiert ein verifiziertes Release ohne Aktivierung in den dauerhaften Speicher. `omnitron backend installation [--recovery] --json` meldet die Startauswahl, eine unvollständige Aktivierung sowie (mit `--recovery`) Wiederherstellungsdatensätze. `omnitron backend select <sha256>` wählt ein installiertes Release nur dann aus, wenn das Backend und der Execution-Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dieser Befehl schreibt die Auswahl nach erreichter Bereitschaft fest und bewahrt das Rollback. Der stabile Launcher ist `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI und behält zugleich den separaten Management-Bootstrap für die Wiederherstellung bei. Falls ein vorheriges Update den Launcher auf einem älteren Release belassen hat, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dadurch wird die ausgewählte installierte Runtime verifiziert und der Launcher unter der Installationssperre atomar aktualisiert. Es wird dabei kein anderes Backend ausgewählt, keine Dienste oder Anwendungen werden neu gestartet, und eine unvollständige Aktivierung wird abgewiesen. Routinemäßige Hilfe- und Versionsaufrufe lesen die private Auswahl, ohne die vollständige Backend-Artefaktzulassung zu wiederholen; Backend-Starts und -Übergänge verifizieren weiterhin die vollständige versiegelte Runtime.

Bevor Sie einen Neustart des Owners einplanen, installieren Sie den Kandidaten und führen Sie anschließend dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check
```

Das Ergebnis benennt das aktuelle sowie das vorgeschlagene Release und den Migrationsumfang; dessen JSON meldet außerdem `directPairRestartProtocol: 1`, wenn ein direkter kalter A→C-Austausch unterstützt wird, sowie `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) für über einen User-Service-Controller verwaltete Apps, die vor einem Owner-Wechsel eine erneute Auslieferung oder eine Quittungsprüfung benötigen. Sie können diese Prüfung durchführen, während Anwendungen online sind. Die Auswahl wiederholt die Prüfungen unter der Installationssperre, nachdem Backend und Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht seine vollständige SQLite-Migrationsregistrierung in beiden Releases. Controller, eingebundene Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Registrierungen. Geänderte Worker-Migrationen erfordern einen separaten Datenübergang. Eine erfolgreiche Prüfung der kalten Auswahl belegt keine Live-Kompatibilität des Owners. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Die Prüfung eines warmen Backends erfordert `backendHandoffReviewProtocol: 1` auf dem Controller und dem Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften Controller, den Konfigurations-Digest sowie die exakten Backup-Versuche. Beim Anwenden können ausschließlich diese eigenen Versuche über ihre Journal-Revisionen abgebrochen werden. Der Kandidat validiert vor der Stilllegung weiterhin den eingefrorenen Checkpoint; die Prüfung veröffentlicht kein Wiederherstellungszertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang. Ein eigenständiges Upgrade holt in diesem Befehl eine neue Zulassung ein; ein separates `--check` ist lediglich eine Inspektion und keine dauerhafte Freigabe. Fleet- und local-sync-Pläne behalten ihre geprüfte Autorität über Aufrufe hinweg.

Für unterstützte unabhängige Dienste zeichnet `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan> [--check]` validiert diesen oder wendet ihn an bzw. setzt ihn fort, während der Execution-Owner und die Anwendungsprozesse erhalten bleiben. Das bestehende Backend-Release wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank aus und speichert einen Plan für explizit geprüfte kompatible Erweiterungen. `omnitron backend schema apply <plan>` wendet diesen unter der gemeinsamen Migrationssperre an oder setzt ihn fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie die exakte Datenbankhistorie. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder Rollback zwischen seinen beiden versiegelten Releases. Legacy-Brücken, geänderte Definitionen, fremde Datenbanken sowie lokale Node-Schemaübergänge werden abgewiesen.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine kalte Auswahl nach einer bereits angewendeten Master-Erweiterung zu. Der Befehl prüft die privat veröffentlichte Quittung, die ursprünglichen versiegelten Releases, die tatsächliche Datenbank sowie die vollständige Migrationshistorie. Ein späterer Kandidat muss exakt denselben Master- und Node-Migrationsbaum aufweisen wie das Ziel des Plans. Der Befehl inspiziert die Datenbank lediglich; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Die eigentliche Auswahl erfordert weiterhin ein gestopptes Backend und einen gestoppten Owner. `--check` führt zudem die reguläre Infrastrukturprüfung durch und kann die Zulassung verweigern, solange ein anderer Vorgang noch nicht abgeschlossen ist.

Verwenden Sie für `backend upgrade --check` die CLI des Kandidaten. Sie prüft die deklarierten Lifecycle-Verträge des Owners vor dem Draining oder Delegieren; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, sofern das Backend diese meldet.

### Wiederherstellung nach einem Absturz des Execution-Owners {#recover-after-an-execution-owner-crash}

Ein unsauberes Beenden des Owners kann dazu führen, dass Anwendungsprozesse weiterlaufen. Ein neuer Owner kann deren native Prozess-Handles nicht übernehmen, und ein regulärer Start verweigert eine unsaubere Quittung aus demselben Boot-Vorgang. Sichern Sie die Absturznachweise und bereiten Sie ein Node-spezifisches Draining sowie ein Rollback vor, bevor Sie verbleibende Anwendungen stoppen.

Unter macOS mit launchd oder Linux mit systemd-Systemdiensten versiegelt `omnitron backend owner-reconcile prepare <worker-pids>` einen privaten Wiederherstellungsplan. Geben Sie jede aufgezeichnete Anwendungs-, Worker- und Nachfolge-PID vor dem Absturz als kommagetrennte Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslebensdauern, den Host-Boot, konfigurierte Dienste, das Controller-Journal sowie die unsaubere Owner-Quittung. Linux zeichnet zudem die konfigurierten cgroups auf; macOS erfasst die launchd-Domain, die native Boot-Sitzung, beobachtete Nachfolgeprozesse und deren beibehaltene Prozessgruppen. Der Befehl schreibt ausschließlich private Plan- und Siegeldatensätze; er öffnet kein SQLite, stoppt keine Dienste und sendet keine Signale an Anwendungen. Geänderte oder veraltete unversiegelte Pläne erfordern eine erneute Vorbereitung.

Nach dem separat genehmigten Draining verlangt `omnitron backend owner-reconcile acknowledge <absolute-plan>`, dass die alten Owner-Identitäten beendet sind, beide konfigurierten Dienste gestoppt wurden, beobachtete Besitzgruppen leer sind, jede aufgezeichnete Lebensdauer erloschen ist und Execution-Sockets nicht mehr im Kernel vorhanden sind. Unbekannte oder unvollständige Beobachtungen sowie Änderungen an Konfiguration, Journal, Boot-Sitzung oder Plan verhindern die Wiederherstellung. Nur ein nachweislich verwaister Owner-Socket darf entfernt werden. Die ursprüngliche unsaubere Quittung wird archiviert; sie wird niemals so verändert, dass sie ein sauberes Herunterfahren behauptet.

Unter macOS deckt dieser Nachweis die übergebenen Identitäten, beobachtete Nachfolgeprozesse sowie beibehaltene Prozessgruppen ab. Reguläre launchd-Benutzer verfügen über keine zu cgroups äquivalente Eingrenzung: Ein bereits abgekoppelter und neu zugeordneter Prozess, der nie in dieser Kohorte aufgezeichnet wurde, lässt sich nicht zuverlässig auffinden. Beziehen Sie unabhängig aufgezeichnete Nachfolgeprozesse mit ein und überprüfen Sie das Draining; werten Sie eine leere Suche nach Prozessnamen nicht als Nachweis. Native Beobachtungen über `ps`, `launchctl`, `sysctl` und `lsof` müssen allesamt erfolgreich sein.

Der macOS-Boot-Fence verwendet `kern.bootsessionuuid`, gemeinsam genutzt mit der Prüfung der Prozesslebensdauer. Historischer `kern.boottime`-Text kann driften, während derselbe Kernel weiterläuft; ein geänderter Zeitstempel beweist niemals einen Neustart. Eine unsaubere Legacy-Quittung erfordert selbst dann einen expliziten Abgleich, wenn ihr Text abweicht. Ein neuer Plan bindet die aktuelle UUID und bewahrt dabei die vollständige ursprüngliche Quittung samt ihrem Hash. Alte Pläne, die auf Boot-Zeit-Text basieren, müssen erneut vorbereitet werden. Echt saubere Legacy-Quittungen bleiben für den normalen Start zulässig. Veraltete oder fehlerhaft formatierte Log-Writer-Identitäten bleiben unbestätigt, solange ihre PID aktiv ist; Diagnosemeldungen erläutern die Unsicherheit, und die Wiederherstellung wird erst fortgesetzt, nachdem der native Prozesstod festgestellt wurde.

Ein kompatibler Ersatz-Owner verbraucht die Bestätigung einmalig unter einer Kernel-Sperre, bevor Anwendungen gestartet werden. Linux verwendet `flock`; macOS verwendet sein natives `lockf`. Node behält den gesperrten Dateideskriptor nach Beendigung des Hilfsprozesses bei; der Tod des Prozesses gibt ihn frei, ohne eine Sperrdatei zu löschen oder einer veralteten PID zu vertrauen. Ein dauerhafter Verbrauchsdatensatz verhindert zudem eine erneute Ausführung, wenn die abschließende Veröffentlichung der Bestätigung fehlschlägt. Diese privaten Datensätze schützen vor versehentlichen Race-Conditions und einer unterbrochenen Wiederherstellung; sie sind keine Attestierungen gegenüber einem anderen Prozess mit derselben Dateisystem-UID.

Ein fehlgeschlagener Start erfordert einen neuen Plan und neue native Nachweise. Eine ältere Runtime ohne diesen Wiederherstellungsvertrag kann erst wiederhergestellt werden, nachdem ein Ersatz ein echt sauberes Herunterfahren abgeschlossen hat. Versprechen Sie nach einem weiteren Owner-Absturz kein bedingungsloses Rollback auf eine alte Binärdatei. Eine automatische Übernahme verwaister Prozesse ist nicht implementiert.

Siehe [Anforderungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` ist für die Verifizierung nativer Artefakte zuständig. `omnitron runtime update`
steuert einen geprüften Übergang der lokalen Überwachung, der Console und der erfassten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Überprüft die versiegelten Dateien, Links, Ausführungsbits und die Host-Kompatibilität, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Installiert den verifizierten Kandidaten und erfasst die aktuelle Installation, die Stack-Auswahlen, die Infrastruktur und den Wiederherstellungsplan |
| `omnitron runtime update apply <digest>` | Prüft genau diesen SHA-256-Plan erneut und wendet ihn einmalig an |
| `omnitron runtime update status [digest]` | Liest die dauerhafte Quittung offline aus. Die Angabe eines Digest prüft zusätzlich den installierten Kandidaten. |
| `omnitron runtime update reconcile <digest>` | Akzeptiert einen vollständig beobachteten, laufenden Kandidaten, ohne einen Vorgang zu stoppen, zu starten oder erneut auszuführen |
| `omnitron runtime update recover <digest>` | Gibt eine unterbrochene Zulassung vor dem Herunterfahren frei oder stellt nach einem Prozessübergang die vorherige Installation wieder her und prüft sie |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Zeigt eine Vorschau von Anwendungen an, die nach einem Runtime-Update zurückgestellt wurden, oder setzt sie anhand des erfassten Plan-Digests fort |
| `omnitron runtime update reserve` | Reserviert den Kandidaten-Console-Container vorab, ohne laufende Dienste zu stoppen |
| `omnitron runtime update discard` | Gibt eine von dieser Instanz erfasste, ungenutzte Console-Container-Reservierung wieder frei |

Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` zeilenweise getrennte Fortschrittsereignisse auf
stderr auszugeben. Bei einem unveränderten Entwicklungsumfang in einem sauberen Omnitron-Checkout prüft `pnpm exec xec update local-auto --status`
die aktuelle Quittung, und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
zeigt den nächsten qualifizierten Commit in der Vorschau an oder wendet ihn über `local-sync` an.

Um den Fortschritt während eines lokalen Updates abzurufen, führen Sie `omnitron runtime update status` aus.
Agents können `omnitron --json runtime update status --journal` verwenden,
um die Quittung selbst dann auszulesen, wenn der Daemon beendet ist oder der Kandidat nicht verfügbar ist.
`receipt.phaseEnteredAt` erfasst den Zeitpunkt, zu dem der Updater jede Phase erstmals betreten hat.
Für einen verifizierten Pfad zur ausführbaren Datei fordern Sie `omnitron --json runtime update status <digest>` an.

Führen Sie Xec aus einem sauberen Omnitron-Checkout heraus aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Prüfen Sie den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Wiederherstellungseinschränkungen, bevor
Sie das Update anwenden. `pnpm exec xec update local-sync --review <digest>` führt den
Übergang durch und startet gegebenenfalls die aufgelisteten Anwendungen neu. Prüfen Sie
`pnpm exec xec update local-sync --status` nach einer unterbrochenen Antwort; wiederholen Sie
keinen unsicheren Vorgang. Wenn der Kandidat bereits den geprüften
Zustand bereitstellt, verwenden Sie `pnpm exec xec update local-sync --review <digest> --reconcile`.
Die Wiederherstellung erfolgt über `pnpm exec xec update local-sync --review <digest> --rollback`.
Das Cache-Verzeichnis muss für den aktuellen Benutzer privat sein. Xec verwendet eine verifizierte
Runtime für denselben Commit und nativen Node-Producer erneut; ein geänderter Checkout erfordert
eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es außerdem den abgeschlossenen
lokalen Release-Build für genau diesen Commit, diese Plattform, Architektur und Node-Version.
Die Bytes werden vor der Verwendung lokal verifiziert, ohne einen weiteren Build, eine Archivkopie oder
eine CI-Anfrage. Ein ungültiges ausgewähltes Artefakt schlägt bei der Verifizierung fehl, anstatt stillschweigend
auf einen anderen Build zurückzufallen. Die Vorbereitung aktiviert die Runtime nicht.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen Dateisystem-Nachweis ihres verifizierten Ziels bei.
Bei der Wiederverwendung werden Identität, Berechtigungen, Eigentümerschaft und Änderungszeit jedes Eintrags geprüft, ohne dieselben Inhalte erneut einzulesen. Eine geänderte Datei,
ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig; das Wiederherstellen der alten Bytes kann ihn nicht reaktivieren.
Ein neuer Prozess oder eine eigenständige Kopie verifiziert unabhängig. Ein serialisierter Pfad und
SHA-256 berechtigen niemals zum Überspringen der Verifizierung.

Die Paketierung kopiert bis zu vier unabhängige Pakete gleichzeitig. Die Installation schreibt
bis zu 16 reguläre Dateien gemeinsam auf den Datenträger, anschließend die Verzeichnisse nach ihren untergeordneten Einträgen. Jede
Phase wartet auf ihre zugelassene I/O, bevor sie einen Fehler zurückgibt, und die Installation
veröffentlicht erst nach erfolgreicher Verifizierung und Dauerhaftigkeitsprüfung. Diese Grenzwerte reduzieren
serielle Arbeit, ohne die Backup-, Live-Status- oder Rollback-Zulassung zu verändern.

In Omnitron-Repository-Builds, die `1ffcb13c` enthalten, gibt `local-stage` die
Installationsquittung zurück, sobald die versiegelte Runtime installiert ist. `local-sync`
gibt den vorbereiteten Plan zur Prüfung zurück. Ein separater Prozess gibt das temporäre
Build-Verzeichnis frei. Behalten Sie dasselbe `OMNITRON_DEV_CACHE` bei, wenn Sie die Bereinigung prüfen.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jeden registrierten
Workspace, seinen letzten Entfernungsversuch und etwaige Fehler anzuzeigen, oder
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`,
um nicht referenzierte installierte Runtimes unter
`$OMNITRON_HOME/runtime/releases/` zu prüfen und außer Betrieb zu nehmen (wobei die 5 neuesten Versionen, kürzlich
verwendete Verzeichnisbäume sowie aktive/Rollback-/Docker-Referenzen geschützt bleiben). Nach einer Unterbrechung führen Sie
`pnpm exec xec update local-cleanup` aus, um fortzufahren. Saubere lokale Commits verwenden einen
verifizierten eingefrorenen `node_modules`-Baum unter `.runtime-build.lock` erneut, und Speicherplatzprüfungen
für Builds erkennen macOS-Disk-Image-Backing-Volumes automatisch (erhöhen Sie die Untergrenze von 1/64
der Kapazität, begrenzt auf 1–8 GiB, mit `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Zu den unterstützenden Xec-Update-Unterbefehlen gehören außerdem `xec update revalidate`,
`xec update reattest`, `xec update deploy` und `xec update host-auto`. Der Worker prüft vor dem Entfernen
die Identität des Verzeichnisses und die Build-Sperre. Die installierte Runtime und die Update-Quittung
bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung ist im Hinblick auf laufende Vorgänge schreibgeschützt. Ihr Plan benennt genau die
lokal gehaltenen Backup-Versuche, die beim Anwenden des Updates abgebrochen werden dürfen. Wiederherstellungen,
unbekannte Ergebnisse und Vorgänge ohne bestätigte lokale Eigentümerschaft blockieren weiterhin
die Zulassung; sie werden niemals als erfolgreicher Abbruch behandelt.

Der Gesundheitszustand der vorbereiteten Anwendung bleibt bis zur abschließenden
Verifizierung die Mindestanforderung für die Abnahme. Bei `apply` wird ein schlechterer Zustand vor der Zulassung oder Prozessänderungen
abgelehnt; der geprüfte Plan wird nicht durch eine schwächere Ausgangsbasis ersetzt. Eine bloße Verbesserung
bewahrt den Digest. Andere Änderungen, einschließlich Anwendungsgeneration,
Konfiguration, Rollen und Infrastruktur, erfordern weiterhin die bestehenden Prüfungen.
Kaltstart-Infrastrukturvorschauen validieren beibehaltene Gateway-Generationen des Projekt-Checkouts
und kennzeichnen Ablehnungen mit typisierten `issue`-Codes
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), sodass ein fehlerhafter oder nicht verifizierter Peer-Dienst
getrennt vom Gateway selbst gemeldet wird.
Dadurch wird eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe
[Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest bei. Beim Vergleich seiner
Neustart-Absicht werden nur `loadedAt`-Zeitstempel des Projekts ausgeschlossen, sodass das erneute Laden identischer
Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung,
Release-Auswahlen und Owner-/Inventar-Identitäten bleiben gebunden.

Die endgültige Abnahme überwacht Rollen, Anwendungen, Gesundheitszustand, Quellüberwachungen, beibehaltene
Startdefinitionen, die Console und native Container unter einer gemeinsamen Frist von 15 Minuten.
Eine ausdrücklich ausstehende Start- oder Bereitschaftsbeobachtung kann sich innerhalb dieses
Zeitbudgets einpendeln. Eine geänderte Absicht oder fremde Eigentümerschaft führt sofort zur Ablehnung. Ein verlorener Lesevorgang oder
eine abgelaufene Beobachtung protokolliert `recovery-required`, ohne einen möglicherweise gesunden Kandidaten
automatisch außer Betrieb zu nehmen. Prüfen Sie die Quittung und gleichen Sie den vollständigen
aktiven Zustand ab, oder fordern Sie eine Wiederherstellung an; keiner der beiden Vorgänge wiederholt einen unsicheren Start.

Eine mit `af43c7e3` erstellte CLI meldet das abgelaufene Zeitbudget in `details.timeoutMs`.
Wenn ein Subsystem eine ausstehende Beobachtung geliefert hat, gibt `details.lastObservation`
deren Phase, Grund und jede gemeldete PID an. Derselbe Grund erscheint in
`receipt.error`, wenn Sie das Update offline prüfen. Eine `console`-Beobachtung
kann eine ausstehende Console-Veröffentlichung identifizieren. Eine `applications`-Beobachtung kann
die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Das Anwenden des geprüften Digests erfasst zunächst `draining`. In Builds, die
`d52ccdde` enthalten, weist ein Plan mit `consolePublication` den neuen nginx-Container zu,
während die aktuelle Console und die Anwendungen noch bedienen. Dessen native ID, Port,
Konfiguration und eingehängter Build müssen mit dem Plan übereinstimmen. Die Quittung erfasst in
`consoleAllocation.target`, wann die Zuweisung begonnen und abgeschlossen wurde. Sobald die alte
Console ihre Adresse freigibt, startet der Controller genau diesen Container und liest
dessen Build-Stempel über HTTP aus. Eine verlorene Docker-Antwort wird anhand der erfassten ID abgeglichen.

Auf einer macOS-Instanz mit `d52ccdde` kann launchd das Stoppen des Dienstes abschließen,
während sein ursprünglicher nginx-Container noch den Console-Namen und -Port belegt. In
diesem Fall meldet das Update `The canonical Console belongs to another allocation`
und hält den Anwendungsstart an. Derselbe Fehler kann die Wiederherstellung
bei diesem Build blockieren. Prüfen Sie die ursprüngliche ID in `plan.consolePublication.containerId`,
die Zuweisungsquittung und den über HTTP bereitgestellten Build, bevor Sie eine
operatorgestützte Wiederherstellung planen. Bewahren Sie den vorhandenen Container und seine Konfiguration auf,
bis die aktive Identität eindeutig festgestellt wurde.

Der mit `d1068168` erstellte Koordinator prüft nach dem überwachten Herunterfahren, welcher Container den
öffentlichen Namen hält. Er gibt den geprüften Vorgänger
anhand seiner vollständigen Docker-ID frei, bevor er den ausgewählten Controller startet. Wenn Docker
die Antwort verliert, beobachtet die Wiederherstellung diese ID anhand derselben Außerbetriebnahme-Quittung. Ein
anderer Container unter dem öffentlichen Namen blockiert den Vorgang. Eine erneute Prüfung einer bereiten
Zuweisung behält den Zeitpunkt bei, zu dem sie erstmals bereit wurde.

Bei der Zulassung pausiert der Controller neue Backups und kann die im Plan aufgelisteten unvollendeten
Versuche abbrechen. Ein bereits abgeschlossener Versuch wird beobachtet, ohne
ihn erneut auszuführen. Der Controller
fordert dann ein neues Wiederherstellungszertifikat und eine unveränderte Neustart-Absicht an,
bevor er einen Prozess stoppt. Ein neuer Backup-Versuch oder eine geänderte aktive Revision
erfordert eine erneute Prüfung. Der aktive Controller kündigt für diesen Zulassungsvertrag
`runtimeRestartAdmissionProtocol: 1` an.

Die Pause überdauert den Backend-Austausch: Der neue Controller liest dieselbe native
Update-Quittung, bevor er Zeitpläne wiederherstellt und Backup-Auswirkungen zulässt. Gespeicherte
Zeitpläne werden fortgesetzt, nachdem `accepted`, `rolled-back` oder `aborted` persistiert wurde, selbst
wenn die CLI-Antwort verloren gegangen ist. Während der Pause prüft ein einzelner bereichsbezogener Beobachter die
Quittung nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und schreibt die
Zeitpläne des Operators nicht um. `omnitron backup schedules` meldet die Pause; sein JSON-Feld
`admission` enthält den Update-Digest bzw. die Update-Phase oder den Grund `unconfirmed`, falls
der Nachweis fehlt oder ungültig ist.

Schlägt die Zulassung vor dem Herunterfahren fehl, hebt das Update seine eigene Pause auf und protokolliert
`aborted`; Anwendungen laufen ohne einen Rollback-Neustart weiter. Eine verlorene Freigabebestätigung
belässt `draining` in der Quittung. Die Wiederherstellung dieser Phase gibt lediglich
die Zulassung desselben Plans frei, ohne Anwendungen zu stoppen oder wiederherzustellen.
`omnitron backend status` meldet weiterhin alle Aktivitäten und Wiederherstellungsblocker.

Das Rollback-Backend muss ebenfalls den geprüften Stack-Start unterstützen, es sei denn, jeder Stack
verfügt bereits über exakt die gespeicherte Prüfung zur Infrastrukturerhaltung. Die Installation eines neuen
Kandidaten fügt diese Fähigkeit nicht zur vorherigen Runtime hinzu. Prüfen Sie bei einer älteren
Installation zunächst einen reinen Backend-Übergang mit
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Nachdem dieser Übergang geprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor.
Der reine Backend-Schritt bewahrt den Owner und die Anwendungen; der nachfolgende lokale
Plan deckt deren Neustart ab und behält das aktualisierte Backend für ein Owner-Rollback bei.
Siehe [Backend-Übergabe](./backend-handoff.md) für den Umfang und den Wiederherstellungsvertrag.

Programmatische Verifizierer importieren `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` oder
`runtimeDigestRecord` aus `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` gibt eine `assertUnchanged()`-Prüfung für einen verifizierten
Dateisystem-Snapshot (`RuntimeArtifact`) zurück. Ein geänderter Snapshot macht den
Nachweis ungültig; er ist keine dauerhafte Berechtigung zum Ausführen oder Aktivieren.

## Ein Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem Vorgang ab, den Sie verfolgen. Eine abgeschlossene Übertragung bestätigt nur die Zustellung. Prüfen Sie den Start und den Health-Status jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie die fixierten Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Prüfen | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich der Umgebungswerte aus. Halten Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Wiederherstellungskopie verifizieren | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Nodes. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` verwendet den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erzeugt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Node gebunden ist. Ihr QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem fixierten Verifier und der Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie die Blocker, bevor Sie etwas stoppen. |

### Eine verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Untersuchen Sie zunächst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich liest Quittungen. Eine fehlende Antwort allein verrät Ihnen nicht, ob der Empfänger bereits gehandelt hat.

- Für ein ausgewähltes Release **bestätigen Sie die laufenden Generationen** mit `omnitron stack confirm-start <project> <stack>`. Geben Sie das ursprüngliche `--release`, den `--manifest`-Digest und die `--node-id` an. Dies prüft die laufenden Anwendungen, ohne eine weitere Kopie zu starten.
- Für einen vollständigen Stopp **bestätigen Sie den ursprünglichen Vorgang** mit `omnitron stack confirm-stop <project> <stack>`. Gleichen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Für ein unterbrochenes lokales Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen, die nach einer fehlgeschlagenen Voraussetzung übersprungen wurden. Überprüfen Sie die vorgeschlagene Liste, bevor Sie `--review` angeben.

### Eine unterbrochene Installation prüfen {#inspect-an-interrupted-installation}

Verwenden Sie bei einer unterbrochenen passiven Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspektor. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und prüfen Sie die Host- und Neustartnachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder das lokale Gegenstück `omnitron service recover-stage-fence` verwenden.

`omnitron service recover-installation` überprüft einen nicht mehr aktiven Installer und dessen Lease. Beenden Sie nur das geprüfte Lease auf der registrierten Instanz. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie dessen Quittung beim Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt automatisch
`omnitron.config.ts` im aktuellen Arbeitsverzeichnis oder einem beliebigen
übergeordneten Verzeichnis.

| Option                       | Auswirkung                                                       |
| ---------------------------- | ---------------------------------------------------------------- |
| `-c, --config <path>`        | Expliziter Pfad zu `omnitron.config.ts`                          |
| `-p, --project <name>`       | Initialer Projektname (Standard: automatische Erkennung aus dem CWD) |
| `-f, --foreground`           | Daemon direkt am Terminal oder Supervisor ausführen              |
| `--no-infra`                 | Bereitstellung der Docker-Infrastruktur überspringen             |
| `--no-watch`                 | Dateiüberwachung daemonweit deaktivieren                         |
| `--master`                   | Erster Start: Als Master in einem Cluster konfigurieren          |
| `--slave [host:port]`        | Erster Start: Als Slave konfigurieren; optionale Master-Adresse  |
| `--webapp` / `--no-webapp`   | Automatischen Start der Console-UI umschalten                    |

Der Start im Vordergrund übergibt die Kontrolle an den Daemon-Lebenszyklus, nicht an den Exit-Handler der CLI. Der Prozess bedient nach der Initialisierung weiterhin RPCs; Titan übernimmt das Herunterfahren. Wenn der Daemon bereits läuft, meldet ein weiteres `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon — fährt jedes verwaltete Projekt, jeden Stack und jeden
Infrastruktur-Container dieser eigenständigen Installation geordnet herunter.
Unterstützt das globale `--json` und beendet mit einem Exit-Code ungleich null,
wenn das Herunterfahren fehlschlägt oder der Daemon nicht erreichbar ist.

### `omnitron release preflight` {#omnitron-release-preflight}

Prüft die Verfügbarkeit von Build-Tools, die konfigurierte Builder-Kapazität,
aktive und eingereihte Jobs sowie die Unterstützung für die Veröffentlichung im
Shared Store. Unterstützt `--json` für CI- oder Pipeline-Gates.

### `omnitron release builds [project]` {#omnitron-release-builds}

Listet Build-Jobs des Controllers auf, optional eingeschränkt auf ein
registriertes `[project]`. Unterstützt `--json` für Agenten- oder CI-Clients.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Liest einen einzelnen Build-Job anhand seiner ID aus, einschließlich seiner
Gates, des Fortschritts und des letzten Fehlers. Übergeben Sie `--follow`, um
Phasenübergänge zu beobachten, bis der Job abgeschlossen ist; unterstützt
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Bricht einen eingereihten oder laufenden Build-Job anhand seiner ID ab, ohne
Slots zu beeinträchtigen, die von anderen Projekten belegt werden. Unterstützt
`--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Liest die Zulassungsentscheidung für ein Deployment auf einem lokalen oder
entfernten Stack mit derselben schreibgeschützten Methode aus wie der
Deployment-Dialog der Console. Unterstützt `--json` und beendet bei Ablehnung
mit einem Exit-Code ungleich null.

| Option | Auswirkung |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: Prüft einen Anwendungsneustart auf demselben Owner und mit beibehaltenen Containern |
| `--add-application <name>` | Mit `--infrastructure preserve`: Prüft das Hinzufügen einer einzelnen unabhängigen Anwendung (ohne Startabhängigkeiten oder Migrationen) auf einem Empfänger, der `stoppedStackReconciliation` unterstützt |
| `--return-expansion <digest>` | Mit `--infrastructure preserve`: Prüft die Rückkehr aus einer Einzelanwendungs-Erweiterung (übergeben Sie das resultierende Review an `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Prüft eine exakte vorbereitete Ersatzquelle erneut |
| `--recovery-release <id>` | Prüft ein Rückkehr-Release, das für Schreibvorgänge auf dem migrierten Schema qualifiziert ist |
| `--recovery-run <uuid>` | Native Qualifizierungslauf-ID für das Wiederherstellungs-Release |
| `--recovery-probe <commit>` | Vollständiger Git-Commit der qualifizierten Anwendungs-Wiederherstellungs-Probe |
| `--first-write` | Prüft überwachte Anwendungen und die First-Write-Zulassung für eine additive Migration |
| `--verify-run <uuid>` | Liest eine native geschlossene physische Kopie während der First-Write-Prüfung erneut ein |

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon auf seinem Socket antwortet. Exit-Code `0` bedeutet
erreichbar; ungleich null bedeutet, dass der Daemon gestoppt oder nicht
erreichbar ist. Unterstützt `--json`.

### `omnitron kill` {#omnitron-kill}

Beendet den lokalen Daemon-Prozess zwangsweise, wenn `omnitron down` nicht
reagiert. Führt kein geordnetes Auslaufen der Anwendungen durch; prüfen Sie
anschließend laufende Prozesse und Owner-Quittungen.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im Resident-Modus
hält der Owner die Anwendungen am Laufen, während der unabhängige Guardian das
Backend überwacht. Im Coupled-Modus besitzt der Daemon auch die
Anwendungsprozesse, sodass sein Ausfall diese unterbrechen kann. OS-Überwachung
und Anwendungsüberwachung haben getrennte Verantwortlichkeiten.

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron service install` | OS-Überwachung registrieren; der Resident-Modus erfordert ein gestopptes Backend und einen gestoppten Owner |
| `omnitron service install --prepare` | Unabhängige Owner-/Backend-Dienstdefinitionen vorbereiten, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vorbereiten |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Servicekonto veröffentlicht seinen geprüften Überwachungsdatensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Install und Start erfordern das exakte Review. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Liest beide beibehaltenen Runtime-Vorschauen unter der dedizierten Linux-Service-Identität aus. |
| `omnitron service system-transition <operation>` | Überwacht einen geprüften Übergang des systemd-Paars (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` akzeptiert auch den SHA-256-Hash einer vorherigen `prepared.json`, wenn ein inkompatibler abgelehnter Direct-Operator ersetzt wird. |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Einen veralteten passiven Staging-Fence während eines Linux-System-Delivery-Übergangs prüfen oder wiederherstellen |
| `omnitron service recover-installation` | Eine unterbrochene OS-Service-Installation prüfen oder wiederherstellen |
| `omnitron service uninstall` | Den überwachten Daemon stoppen und den Service entfernen |
| `omnitron service status` | Ob das OS überwacht und was es meldet |

Bei der Vorbereitung werden standardmäßig beide Rollen auf die ausgewählte
versiegelte Runtime gesetzt. `--owner-runtime` wählt einen anderen bereits
installierten, verifizierten Owner anhand seines vollständigen SHA-256 aus.
Dessen native ausführbare Datei und deklarierte Capabilities müssen den
Anforderungen des ausgewählten Backends genügen. Installieren Sie nach dem
geprüften Herunterfahren mit demselben Owner-Hash, dem ausgewählten
Backend-Hash und demselben Service-Scope. Wiederholen Sie
`service install --prepare` im gestoppten Zustand, um verschiedene installierte
Rollen zu prüfen. Der gespeicherte Plan muss weiterhin zu derselben Instanz,
demselben Ausführungsverzeichnis, Scope und denselben nativen Diensten gehören;
seine validierte private Umgebung bleibt exakt erhalten, einschließlich
Secrets, die in der aktuellen Shell fehlen. Ungültige gespeicherte Datensätze
verweigern die Vorbereitung. Die Installation behält den strikten Rollenabgleich
unter der Runtime-Operationssperre bei und erfordert gestoppte Prozesse sowie
ruhende native Dienste; eine fehlende PID allein reicht nicht aus. Sie stoppt
keine Dienste, wählt keinen Fallback und aktualisiert die Capabilities eines
alten Owners nicht automatisch. Reine Backend-Updates verwenden
`backend upgrade` und behalten den aktuellen Owner bei.

| Plattform | Scope (`--scope user\|system`) | Was geschrieben wird |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (Standard für Master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |
| Linux | `system` (Standard für Slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |

**Neustarts erfolgen nur bei Abstürzen (Crash-only)**, sodass `up` und `down`
ihre bisherige Bedeutung behalten. Ein geordnetes `omnitron down` beendet mit 0
und bleibt gestoppt; ein Absturz oder ein `SIGKILL` beendet anomal und führt
zum automatischen Neustart (`KeepAlive={SuccessfulExit:false}` unter launchd,
`Restart=on-failure` unter systemd). Durch die Installation des Dienstes
verlieren Sie `down` nicht.

Im Coupled-Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die auch
`omnitron up` forkt — ein Daemon-Codepfad mit zwei Startern — und dieser
Einstiegspunkt hält eine Single-Instance-PID-Sperre, sodass beide niemals
gleichzeitig binden können.

## Entwicklungs-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Quellanwendung vor dem Start die vorhandenen esbuild-Kontexte. Eine reparierte Paketinstallation wird erneut aufgelöst, selbst wenn sich die Quelldateien der Anwendung nicht geändert haben. CLI und RPC melden einen Erfolg nur für nachweislich aktive Anwendungen; prüfen Sie einen fehlgeschlagenen oder noch laufenden Startvorgang, bevor Sie es erneut versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | Den pnpm-Hook und das Distributions-Lockfile des Consumer-Workspace vorbereiten |
| `omnitron sdk dev [checkout]` | Ein lokales SDK auswählen und überwachen; `--stack <name>` aktiviert die Aktualisierung überwachter lokaler Anwendungen; `--reuse-only <digest>` verwendet einen verifizierten Build ohne erneutes Bauen wieder |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Das SDK bauen, einen gestoppten lokalen Arbeitsbaum auf geprüfter Infrastruktur starten und die Überwachung fortsetzen. Fügen Sie `--no-watch` für einen einmaligen Durchlauf hinzu. |
| `omnitron sdk status [--stack <name>] [--explain]` | Importe verifizieren und die aktive Quelle anzeigen. Bei einem Stack werden dessen SDK-Ausgaben und aktuelle Owner-Generationen mit den aufgezeichneten Aktualisierungs-Receipts verglichen. `--explain` führt eine Offline-Diagnose der lokalen Registry-Metadaten, der Checkout-Revision bzw. des Checkout-Baums, des Lockfiles/der Inputs, der aufgelösten SDK-Versionen sowie von `previous.identity` (`device-changed-without-uuid`; neue macOS-Receipts binden APFS-Volume-UUID + Inode) durch, ohne den Owner zu kontaktieren (`admission: "not-checked"`). Unterstützt das globale `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Einen neuen `preserve`-Start (oder eine Änderung, die auf deklarierte `staticCheckoutFiles` beschränkt ist) auf einem unveränderten, akzeptierten Registry-SDK bestätigen, ohne andere Stacks anzutasten. Akzeptiert vollständige kleingeschriebene SHA-1- (40 Hex-Zeichen) oder SHA-256-Consumer-Commit-IDs (64 Hex-Zeichen), die dem Objektformat des Repositorys entsprechen. |
| `omnitron sdk prepare [checkout] --check` | Ermitteln, ob die nächste Entwicklungsauswahl einen Wiederherstellungs-Snapshot erfordert. Lassen Sie `--check` weg, um ihn beizubehalten, während Consumer aktiv sind. |
| `omnitron sdk reconcile --stack <name> --check` | Einen aufgezeichneten SDK-Start anhand des Owners prüfen. Lassen Sie `--check` weg, um einen quittierten Start zu bestätigen. |
| `omnitron sdk adopt --stack <name> --check` | Bei gestoppten Consumern die aktuellen Dateien prüfen. `--review <digest>` akzeptiert den geprüften Zustand und behält den früheren unsicheren Versuch in der Historie bei. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Einen geprüften eingefrorenen Registry-SDK-Übergang mit expliziten Rollback-Artefakten wiederherstellen oder vorbereiten (überprüft vollständige SHA-1/SHA-256-Consumer-Objekt-IDs; bei einem ersten Übergang ohne vorheriges SDK-Receipt kann genau ein committeter `@omnitron-dev/prism`-Patch für das Rollback unter `plan.before.rollbackPatch` aufbewahrt werden; setzen Sie `OMNITRON_SDK_INSPECTION_PNPM` auf ein absolutes pnpm-Binary, wenn Sie ein lokales Peer-Projekt inspizieren, das ein anderes pnpm fixiert) |
| `omnitron sdk vendored` | Die committeten SDK-Archive wiederherstellen und deren Lockfile-Integrität, installierte Dateien sowie transitive Pakete verifizieren |
| `omnitron sdk recover [--stack <name>]` | Aufbewahrte SDK-Bytes und Abhängigkeitsbindungen ohne erneutes Bauen oder Installieren wiederherstellen |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl ist maschinenlokal.
Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl erstellt
keinen Hintergrund-Watcher. Lassen Sie diesen Befehl weiterlaufen oder starten Sie ihn nach dem Beenden erneut.

`recover` erfordert einen aufbewahrten Übergang mit verifiziertem Dateieigentum und gestoppten
Quellanwendungen. Mit `--stack` wird zudem der angegebene lokale Stack geprüft. Es
verweigert das Überschreiben nicht zugehöriger Bearbeitungen oder Ausgaben, deren Eigentum
vor einem unterbrochenen Build oder einer unterbrochenen Installation nicht aufgezeichnet wurde. Die Wiederherstellung stellt Bytes und Bindungen wieder her; sie
startet Anwendungen nicht neu und zertifiziert nicht deren Einsatzbereitschaft. Prüfen Sie `sdk status`
und den geprüften Stack-Zustand, bevor Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 verifiziert `sdk status` außerdem die aktuellen Turbo-Build-Inputs,
den nativen Node-Producer sowie die Output-Digests. Ein aktueller Build wird nur gemeldet,
wenn diese mit dem gespeicherten Build-Checkpoint übereinstimmen. Geänderte Quellen oder Abhängigkeiten, ein
unvollständiger Build oder ein älterer Checkpoint erfordern einen Neuaufbau durch `sdk dev`; eine Inspektion
installiert, baut oder startet Anwendungen niemals neu.

Bei einem Stack, auf dem eine bestätigte Registry-SDK-Installation läuft, verifiziert `sdk status --stack`
zudem neue Anwendungsgenerationen, die durch eine Kette akzeptierter
`local-sync`-Runtime-Updates erzeugt wurden (unter Verwendung der schreibgeschützten `registrySdk`-Baseline,
die von `runtime update prepare` angehängt wird, wenn ein verknüpfter `registeredPath` auf
sein physisches `root` verweist und die aktiven Generationen, Owner-ID, aufbewahrte Stop-ID sowie
das Inventar über prepare, admit, restore und accept hinweg übereinstimmen). `registrySdk` ist
ausschließlich ein Baseline-Nachweis für `sdk status --stack` — es verändert niemals Installations-Receipts,
autorisiert weder SDK-Auswahl, Wiederherstellung, Abgleich noch Migration und
kann nicht durch einen abgebrochenen Plan, ein Rollback, ein einfaches Stop/Start,
eine `preservationRenewal` oder einen geänderten Checkout ausgestellt werden. Während der SDK-Aufbewahrung melden Fortschrittszeilen
abgeschlossene reguläre Dateien, symbolische Links und logische MiB höchstens einmal
alle 2 Sekunden (sowie einmal bei `verify`).

Die SDK-Überwachung nutzt den Xec Loader zur Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; Turbo-Inputs entscheiden, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Inputs in Turbo, einschließlich Generatoren und gemeinsamer Konfiguration. Nicht unterstützte oder unbegrenzte Watch-Roots erzeugen einen expliziten Fehler. Atomare Speichervorgänge werden erkannt, Änderungen werden zusammengefasst und während eines Builds vorgenommene Bearbeitungen werden danach verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine Rebuild-Schleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [Lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein einzelnes Repository mit mehreren benannten Stacks. Registrieren Sie das Repository
einmal; Unterverzeichnis-Konfigurationen steuern Stacks zu diesem Owner bei. Siehe
[Projekte und Stacks](./projects.md) für die Zusammensetzung und sichere Konsolidierung.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron project add <name> <path>` | Ein Repository einmalig registrieren |
| `omnitron project configuration list <project>` | Eigene Konfigurationsquellen auflisten |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Alle Quell-Stacks importieren; optionales `--registration` behält einen älteren Namespace bei |
| `omnitron project configuration detach <project> <name>` | Eine importierte Quelle als eigenständige Registrierung wiederherstellen, ohne Anwendungen neu zu starten |
| `omnitron project topology` (optionales Projekt, `--stack <name>`) | Konfigurierte Abhängigkeiten und Abdeckungswarnungen; unterstützt das globale `--json` |
| `omnitron project list` (Alias `proj list`) | Registrierte Projekte auflisten |
| `omnitron project remove <name>` | Registrierung aufheben (löscht keine Dateien) |
| `omnitron project scan` | App-Bootstraps scannen und deren Infrastrukturanforderungen melden |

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
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status pro App innerhalb des Stacks (und optionales Warten auf die Bestätigung eines Remote-Deployments) |
| `omnitron stack progress <project> [stack]` | Neueste Remote-Transfer-Beobachtung pro Stack, Node und App, einschließlich ihrer Operations-ID und einer eventuellen Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Prüfung der Voraussetzungen und geplante Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung [beibehaltener Container-Beobachtungen](#revalidate-local) (`--checkout-restart` überbrückt ein früheres lokales Backend vor der Checkout-Gateway-Neustartwiederherstellung). Lässt Anwendungen gestoppt oder laufend, wie vorgefunden. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung eines [lokalen Gateway-Lua-Reloads](#reload-local-gateway) auf einem laufenden lokalen Working-Tree-Stack mit beibehaltenen Containern (`--revalidate` prüft nach einem Docker-Neustart). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Eine lokale Gateway-Änderung nach einem Kaltstart prüfen, ohne Anwendungen zu starten.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Fehlendes Release aus dem konfigurierten Store abrufen, Ziel-Zulassung prüfen und Archive auf einem lokalen oder Remote-Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stack starten. Ein explizites Release wird zur dauerhaften lokalen Auswahl. Spätere Starts verwenden es wieder. Mit `--infrastructure preserve` wenden `--add-application` / `--return-expansion` eine Einzelanwendungs-Erweiterung an oder machen sie rückgängig. |
| `omnitron stack start <project> <stack> --working-tree` | Einen gestoppten lokalen Stack aus seiner registrierten Quelle starten und seine Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes bei einem bestätigten Cluster-Stopp fortsetzen. Teilweise und unbestätigte Ergebnisse werden mit einem Exit-Code ungleich null beendet. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Jedes Ziel mit `--dry-run` prüfen. Standardmäßig werden Anwendungen und Container gestoppt, während Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um Anwendungen zu stoppen und gleichzeitig Container sowie Eigentümerschaft beizubehalten. Verwenden Sie denselben Modus und Digest für die Ausführung. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details anzeigen (Container, Ports) |

Ein reiner Anwendungs-Wartungsstopp deaktiviert zudem die automatische
Anwendungsfortsetzung und behält das ausgewählte Release bei. Ein Neustart des
Backends oder Owners startet es nicht erneut; verwenden Sie ein explizites
`stack start`. Beide Stopp-Modi teilen sich dieselben Berechtigungen, dieselbe
Prüfung, denselben Ausführungs-Fence und dieselben Belege pro Node. Ein älterer
Remote-Node, der die Beibehaltung nicht bestätigen kann, blockiert die
Vorbereitung, anstatt einen destruktiven Fallback zu erhalten. Siehe
[Bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder fehlerfrei (healthy) sind, sich jedoch ihre
beobachtete Generation geändert hat, kann ein Administrator die Nachweise auf
dem laufenden Backend prüfen. Dies erfordert einen registrierten lokalen Stack,
der Eigentümer seiner Infrastruktur ist, eine beibehaltene Zuweisung und eine
bestehende Preserve-Startfreigabe.

```bash
omnitron --json stack revalidate sample dev
```

Vergleichen Sie Projekt, Stack, Container-IDs und Änderungen in der Vorschau.
Prüfen Sie `data.launch`, bevor Sie entscheiden, ob Sie bestätigen möchten.

| Was hat sich geändert? | `data.launch` | Auswirkung der Bestätigung |
| --- | --- | --- |
| Die Freigabe stimmt weiterhin überein | `unchanged` | Die gespeicherte Startfreigabe bleibt aktuell. |
| Nur die native Beobachtung weicht ab | `renew` | Omnitron erneuert die Freigabe anhand dieser Beobachtung. |
| Der vorherige Start lässt sich aus den neuen Nachweisen nicht reproduzieren | `separate-review-required` | Das Monitoring erhält die neue Beobachtung. Der gespeicherte Start bleibt unverändert. |

Wenn der Start eine eigene Prüfung benötigt, untersuchen Sie ihn mit
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Zur Bestätigung übergeben Sie den exakten `data.digest` an
`omnitron stack revalidate sample dev --review <digest>`. Dadurch werden die
Container erneut geprüft. Ein Ersatz-Container oder eine geänderte
Eigentümerschaft, Konfiguration bzw. Ingress-Bindung blockiert die Bestätigung.
Keiner der beiden Schritte startet Anwendungen, stellt Container bereit, wählt
ein Release aus oder führt Migrationen aus.

### Ein lokales Gateway-Lua-Modul neu laden {#reload-local-gateway}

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

Die Vorschau liest beide Commits aus lokalen Git-Objekten, überprüft, dass HEAD,
der Git-Index und die live gemounteten Dateien mit `--to` übereinstimmen,
validiert die vier schreibgeschützten Gateway-Mounts (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`) und gibt
`operation: "reload"` (oder `"adopt"`, wenn ein zuvor bestätigter Reload nur
noch auf den Abgleich durch den Monitor wartet) zusammen mit einem 64-stelligen
SHA-256-`digest` zurück. Bestätigen Sie mit `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Der Reload testet die OpenResty-Konfiguration, speichert einen privaten
Intent-Beleg unter `~/.omnitron/gateway-reloads/<container-id>/checkout.json`,
sendet ein `HUP`-Signal, wartet auf Ersatz-Worker unter demselben Master und
erneuert die gespeicherte Startfreigabe nur dann, wenn `launch` den Wert `renew`
hat. Geht die RPC-Bestätigung während der Bestätigung verloren, beendet sich die
CLI mit einem Exit-Code ungleich null sowie `outcome: "unknown"` und unternimmt
keinen automatischen Wiederholungsversuch; prüfen Sie den Stack und die
Vorschau erneut, bevor Sie eine weitere Aktion ausführen.

Verwenden Sie für einen deaktivierten lokalen Stack `--retained-stop <uuid>` mit dem aktuellen abgeschlossenen `--keep-infrastructure`-Stopp (ein Kalt-Gateway-Stopp, bei dem kein aktiver Infrastruktur-Monitor läuft, setzt `coldGateway: true` in `stack stop --keep-infrastructure --dry-run` und erfordert eine unabhängige Bestandsbestätigung sowie ein explizites `--review <digest>`, wobei `retainedGatewaySha256` aufgezeichnet wird). `--revalidate` und `--retained-stop` schließen sich gegenseitig aus, und `--retained-stop` muss eine kleingeschriebene v4-UUID sein. Prüfen Sie jede beibehaltene Container-ID, Startzeit und jeden Lua-Hash. Behalten Sie dieselben Commits und dieselbe Stopp-UUID bei, wenn Sie `--review <digest>` hinzufügen. Vorschau und Bestätigung melden `savedStart: null` und `launch: "separate-review-required"`. Die Anwendungen bleiben gestoppt. Der Gateway-Beleg autorisiert weder ein SDK noch ein Backup oder eine Datenbankmigration.

### Neustart mit beibehaltener Infrastruktur {#restart-with-preserved-infrastructure}

Prüfen Sie bei einem beibehaltenen Release den Preservation-Start vor der Ausführung:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Verwenden Sie nach dem geprüften Stopp den zurückgegebenen Digest für genau diesen Start:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Der Preservation-Start prüft die Release-Zulassung und die nativen
Infrastruktur-Nachweise erneut. Er überspringt Provisionierung, Setup,
Migrationen, statische Uploads und Umgebungs-Provisionierung; bei einer
Abweichung wird der Start verweigert. Eine Änderung der Runtime oder des
Installationspfads kann den früheren Digest ungültig machen, was eine erneute
Prüfung erfordert.

`stack stop --keep-infrastructure` wählt die Preservation-Richtlinie dauerhaft
aus. Ein einfacher Start oder Autostart kann sie nicht stillschweigend durch
einen Abgleich (Reconciliation) ersetzen. Ein explizites
`--infrastructure reconcile` ist ein separat geprüfter Provisionierungs-,
Setup- und Migrationsvorgang. Siehe
[Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership) für
die Abgrenzung der Verantwortlichkeiten.

Vor einem ersten Start oder nach der Änderung einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint unter **Stacks → Diagnose** in Console. JSON enthält
`checkedAt`, `durationMs`, `status`, strukturierte `checks` und eine explizite
`deferred`-Abdeckung. Exit-Code `0` bedeutet, dass die Voraussetzungsprüfungen
bestanden wurden, möglicherweise mit geplanter Erstellung oder geplanten
Downloads; `1` bedeutet, dass Blocker gefunden wurden; `2` bedeutet, dass
Nachweise unvollständig sind oder die Anfrage fehlgeschlagen ist. Eine
erfolgreiche Voraussetzungsprüfung zertifiziert weder Datenbankmigrationen noch
den Anwendungsstart. Es wird keine Provisionierung oder Migration durchgeführt.

Lokale Docker-Prüfungen umfassen die deklarierte Container-Eigentümerschaft,
Spezifikationsänderungen, den Zustand (Health), die Verfügbarkeit von Images und
benannten Volumes, Bind-Mounts sowie Host-Port-Konflikte.
Remote-Zielhost-Prüfungen bleiben ausdrücklich unvollständig; `infra inspect`
und `node check` liefern ergänzende Nachweise. Die Projektkonfiguration ist die
geladene Konfiguration des Daemons; laden Sie sie nach der Bearbeitung von
Projektkonfigurationsdateien neu.

### Einen gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was damit festgelegt wird |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portierbare Deployment-Deklarationen auf der qualifizierten Build-Maschine erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Die öffentliche Host-Konfiguration und Unit-Digests für das Release und den Empfänger auslesen. |
| `omnitron host-config attest <profile>` und `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration attestieren und eine kurzlebige passive Installation auf dem Linux-Empfänger autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Empfänger-Tickets installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Subadressen anhand von gesalzenen Fingerprints aus der Standardeingabe gegen ein Wallet prüfen. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Release und Empfänger eines gestoppten Stacks prüfen. Durch Übergabe des zurückgegebenen Digests an `--review` wird diese Platzierung gespeichert (bestätigen Sie Starts mit `stack confirm-start --journal-run <ids...>`). |

Eine Platzierungsentscheidung legt das Ziel fest. Überprüfen Sie den Runtime-Zustand und die Anwendungsdaten nach dem Start. [Release-Lebenszyklus](./releases.md)

## App-Lebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellcode-Überwachung für eine Anwendung. Verwenden Sie `omnitron watch status <app>`, um deren Registrierung zu prüfen (wobei `Source build <state> · attempt <N> · accepted <N|none>` ausgegeben wird, sofern vorhanden), `omnitron watch suspend <app>`, um sie während des laufenden Prozesses anzuhalten, und `omnitron watch resume <app> <receipt>`, um diese Registrierung für zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren ein `[app]`-Argument. Ohne Angabe einer App wirken sie auf **alle** verwalteten Apps.

`start`, `stop` und `restart` geben ausschließlich Text aus und lehnen `--json` sowie `OMNITRON_OUTPUT=json` vor dem Start einer Aktion ab. Verwenden Sie `omnitron list --json` für eine strukturierte Abfrage des resultierenden Anwendungszustands.

| Befehl | Auswirkung |
| ------ | ---------- |
| `omnitron start [app]` | Startet eine benannte App über den laufenden Daemon. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Stoppt die ausgewählten Anwendungen. Übergeben Sie `--force`, um ein erzwungenes Beenden anzufordern. |
| `omnitron restart [app]` | Stopp + Start |
| `omnitron reload [app]` | Lädt überwachte Kindprozesse einer benannten Bootstrap-Anwendung sequenziell neu und bricht beim ersten Fehler eines Kindprozesses, einer Identitätsänderung oder einem 30-Sekunden-Health-Timeout ab. Klassische Anwendungen führen einen Neustart durch. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie `omnitron start project/test/api` oder `omnitron stop project/test/api`, um die Anfrage auf eine Prozessgruppe zu beschränken. Eine bestehende Anwendung verwendet ihre registrierte Startdefinition, auch nach einem Projekt-Reload. Wird ein Kurzname von zwei Stacks gemeinsam genutzt, muss der Operator den vollständigen Namen angeben. Fehlt ein registrierter Handle, akzeptieren Start und Restart eine Deklaration aus dem passenden Projekt und Stack. Kann ein benannter Start den Daemon nicht erreichen, wird der Befehl mit einem Fehler beendet. Der Start des Daemons mit `omnitron up` kann ebenfalls die konfigurierten Stacks starten. Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen. Diese Operationen erfordern einen reaktionsfähigen Daemon. Bestätigen Sie nach einer Meldung über einen nicht verfügbaren Daemon oder einem Verbindungsabbruch stets den beobachteten Anwendungszustand mit `omnitron list --json`, anstatt blind erneut zu versuchen. Nutzen Sie `omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen** dauerhaften Ausschluss einer Anwendung in einem aktivierten Stack. Ein späterer Stack-Start oder eine Boot-Wiederherstellung kann diese Anwendung wieder starten. Verlassen Sie sich bei einer erfolgreichen Stopp-Quittung nicht darauf, dass ein Port oder eine Workload-Identität für einen Ersatz verfügbar bleibt. `stack stop` erfasst eine dauerhafte Absicht für den **gesamten Stack**; es ist kein Ersatz dafür, eine einzelne Anwendung auszuschließen, während ihre Geschwisteranwendungen aktiv bleiben. Der [Scoped-Owner-Vertrag](./backend-handoff.md#owner-compatibility) stellt die darunterliegende Absicherung (Fence) bereit, der öffentliche Lebenszyklus auf Anwendungsebene legt diese Garantie jedoch noch nicht offen.

## Informationen {#information}

| Befehl | Auswirkung |
| ------ | ---------- |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, danach eine pro Topologieprozess |
| `omnitron status` | Daemon-weite Übersicht (Apps, Uptime, Leader, Infrastruktur) |
| `omnitron config [--json]` | Gibt die aufgelöste Ecosystem-Konfiguration aus |
| `omnitron init [--force]` | Schreibt eine Starter-Konfiguration in das aktuelle Verzeichnis. Das Überschreiben einer bestehenden Konfiguration erfordert eine Bestätigung oder explizit `--force`. |
| `omnitron init --existing --check` | Zeigt eine Vorschau der Framework-Deklarationen und Konfiguration für ein bestehendes Paket oder einen Workspace. |
| `omnitron init --existing` | Schreibt eine leere Anwendungs- und Stack-Konfiguration für die Registrierung. |

Das Abbrechen der Überschreibabfrage mit Strg+C (Ctrl+C) bewahrt die bestehende Konfiguration und beendet den Befehl mit Status `130`. Ein nicht-interaktives Ersetzen erfordert `--force`. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Funktionen für einen neuen [Projekt-Starter](./projects.md#choose-a-project) aus. Folgen Sie bei bestehenden Workspaces der [Registrierungsanleitung](./projects.md#bring-an-existing-project).

**Lesen der Kindzeilen von `omnitron list`.** Jede eingerückte Zeile ist ein Eintrag der Prozesstopologie der App, und zwei ihrer Spalten sagen etwas aus, was eine einzelne Zahl nicht ausdrücken kann.

Ein Pool-Eintrag – also einer, der `instances > 1` deklariert – führt mehrere Prozesse aus, und die Zeile gibt eine ihrer PIDs aus; daher zeigt sie auch die Live-Anzahl der Worker an: `transform (worker) ×2`. Weicht diese Anzahl von der in der Topologie deklarierten ab, wird sie gelb als `×1/2` dargestellt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` statt `0` an, wenn für diese Zeile keine Neustarts gezählt werden. Der Supervisor führt einen Neustartzähler pro Kindprozess, und ein Pool ist kein Supervisor-Kindprozess; daher lautet die ehrliche Aussage für eine Pool-Zeile, dass dieser Wert nicht erfasst wird. Eine `0` würde „nie neu gestartet“ und „nicht gezählt“ identisch aussehen lassen.

`UPTIME` ist die Laufzeit (Uptime) des Prozesses, dessen PID in der Zeile ausgegeben wird – nicht die der App. Ein Kindprozess, der vor einer Stunde unter einer App neu gestartet wurde, die seit einer Woche läuft, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl verwendet dieselben begrenzten Collectors wie Console **System**. Ein benannter Node wird über das authentifizierte Mesh abgefragt. Die JSON-Ausgabe enthält das Ziel, die Erfassungszeiten, die Vollständigkeit sowie den vollständigen Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Collectors. Exit-Code 1 weist auf einen nicht verfügbaren, veralteten oder unvollständigen Messwert oder auf eine zu weit vorgehende Host-Uhr hin. Das JSON enthält dennoch jede erfolgreiche Messung.

Ein Stack-Start gibt sein Ergebnis ebenfalls als JSON aus. `outcome: "confirmed"` erfordert einen laufenden Stack, dass jede gemeldete Anwendung online ist und keine Infrastruktur oder Nodes fehlen. Eine Teilantwort enthält die betroffenen Ressourcen und setzt Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Überwachung {#monitoring}

Der Resident-Modus nutzt unabhängige Owner- und Backend-Guardian-Dienste. Informationen zu Vorbereitung, Absturz-Wiederherstellung, Systembereich und Owner-Ausfallgrenzen finden Sie unter [Backend-Austausch](./backend-handoff.md#independent-os-supervision).

### `omnitron logs [app]` {#omnitron-logs-app}

Verfolgt Logs fortlaufend. Lassen Sie `[app]` weg, um das eigene Log des Daemons zu lesen.

| Option | Auswirkung |
| ------ | ---------- |
| `-f, --follow` | Neue Einträge live streamen |
| `-n, --lines <N>` | Die letzten N Einträge anzeigen (Standard `50`) |
| `-l, --level <lvl>` | Ein Mindestschweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsdefiniertes Level für eine exakte Übereinstimmung. |
| `-g, --grep <pattern>` | Nach Nachrichten-Regex filtern |
| `--file` | Aus Logdateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--status` | Lokale Erfassung, dauerhafte Warteschlange und Datenbank-Commit-Status anzeigen |
| `--node <name-or-id>` | Replizierte Datensätze von einem registrierten Remote-Node lesen; fällt niemals auf lokale Dateien zurück |

Verwenden Sie für die Produktionsdiagnose den vollständigen Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet denselben `OmnitronLogs.streamLogs`-Vertrag wie Console. `--node` und `--file` schließen sich gegenseitig aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe protokolliert Quelle und Node; ein leeres Ergebnis beweist nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Interaktives Terminal-Dashboard, das den Live-Status pro Prozess, CPU, RSS-Speicher und Neustart-Zähler anzeigt. Drücken Sie `q` zum Beenden; lehnt `--json` ab.

### `omnitron health [app]` {#omnitron-health-app}

Kombinierter Daemon- und Anwendungs-Health-Bericht aus `titan-health`-Indikatoren. Lassen Sie `[app]` für die vollständige Daemon-Zusammenfassung weg; unterstützt `--json` und beendet sich mit einem Exit-Code ungleich null, wenn der Gesamtstatus beeinträchtigt (degraded) oder fehlerhaft (unhealthy) ist.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Momentaufnahme der aktuellen CPU-, Speicher- und Latenzwerte, RPC-Zähler sowie der Bestätigung der Metrik-Speicherung (`storage.status`). Unterstützt `--json`.

| Option | Auswirkung |
| --- | --- |
| `--local-postgres-waits` | Prüft aggregierte Wartezeiten, Tabellenzähler, `databaseBytes` der gesamten Datenbank, Relationsgrößen (`metrics_samples`, `logs`, `sync_ingested`) sowie Indexgrößen/-scans von `metrics_samples` mithilfe des lokalen PostgreSQL-Profils der Control Plane |

### `omnitron telemetry reset` {#telemetry-reset}

Administratoren können Metriken und Betriebslogs getrennt in der CLI oder Console zurücksetzen.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratoren können die Größe des ausgewählten Verlaufs vorab mit `--dry-run` (Standard) anzeigen lassen. `--scope` akzeptiert `metrics`, `logs` oder `both`. `--review` und `--receipt` erfordern eine kleingeschriebene v4-UUID und können weder miteinander noch mit `--dry-run` kombiniert werden; doppelte `--scope`-, `--review`- oder `--receipt`-Flags sowie überschüssige Positionsargumente werden abgelehnt. Ein Reset löscht diesen Verlauf dauerhaft für alle Anwendungen in der PostgreSQL-Datenbank des Controllers (`public.metrics_samples` und/oder `public.logs`), einschließlich synchronisierter Kopien. Audit-Einträge, Sync-Quittungen, Logdateien, Backups und entfernte Datenbanken bleiben unberührt. In der Warteschlange befindliche oder neue Einträge können nach dem Reset erscheinen.

Bestätigen Sie einmalig mit `--review <uuid>` in derselben Sitzung und demselben Scope innerhalb von zwei Minuten. Vorab-Validierungsfehler melden `outcome: "not-started"`. Geht die Bestätigungsantwort verloren, beendet sich die CLI mit Status `1` und gibt `{ scope, outcome: "unknown", receiptCommand }` zurück; prüfen Sie `--receipt <uuid>` mit demselben Scope, anstatt den Reset zu wiederholen.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft den von der Anwendung gemeldeten Zustand, die deklarierte Bereitschaft (Readiness) sowie die HTTP-/TCP-Verfügbarkeit. Ein laufender Prozess oder HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne Anwendungsnamen werden jede lokale Anwendung und die deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl der Text- als auch der JSON-Modus enden mit Status 1, wenn eine Prüfung beeinträchtigt (degraded) oder fehlerhaft (unhealthy) ist; die JSON-Ausgabe behält die einzelnen Prüfungen und deren Gründe bei.

### `omnitron discover` {#omnitron-discover}

Durchsucht lokale Docker-Container und registrierte SSH-Hosts über `OmnitronDiscovery.scanAll`, um von Omnitron verwaltete Prozesse und Container sichtbar zu machen, die noch nicht in der Registry erfasst sind. Nützlich bei der Übernahme einer bestehenden Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Passt die Größe eines deklarierten Prozess-Pools in einer laufenden Bootstrap-Anwendung an. Der Prozessname ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht in der Größe geändert werden. Die Anzahl muss eine positive sichere Ganzzahl (Safe Integer) sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinem konfigurierten `maxInstances` (bzw. der deklarierten Größe, wenn kein Maximum konfiguriert ist). Ein automatischer Pool behält seine deklarierte Initialgröße als Minimum bei und verwendet sein konfiguriertes Maximum oder das Vierfache seiner Initialgröße, falls kein Maximum angegeben ist.

Dies ändert die Runtime-Mitgliedschaft bis zum Neustart. Die Anwendungskonfiguration wird dabei nicht umgeschrieben; ein Neustart stellt die deklarierte Größe wieder her, und die automatische Skalierung bleibt aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agents gibt `omnitron --json scale <app> <count> --process <name>` die Anfrage, die Beobachtung und `lifetime: "until-restart"` zurück. Läuft bei einer abgesetzten Anfrage das Timeout ab oder ist ihr Ausgang unbekannt, prüfen Sie diesen Pool, bevor Sie es erneut versuchen.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab, ohne die Anwendung zu verändern. Ein alleiniges Update des Backends fügt diese Fähigkeit einem laufenden Owner nicht hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein Durchlauf über die gesamte Installation, der Probleme zusammen mit den
identifizierenden Nachweisen und dem Befehl zu ihrer Behebung meldet.

Er liest die Datenbank direkt statt über den Daemon, da ein Daemon,
dessen Schema verloren gegangen ist, RPCs weiterhin problemlos
beantwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus
dem er stammt; diese Tabelle entspricht daher derselben Liste, die auch in
der Ausgabe verwendet wird:

| Bereich | Was geprüft wird |
| ------- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell, ob er kürzlich neu gestartet wurde und ob er Metriken aggregiert |
| `app` | Verwaltete Apps und ihre Unterprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie antworten |
| `disk` | Freier Speicherplatz auf dem Instanz-Dateisystem sowie der Zustand von Linux-RAID oder NVMe. [Speicherwarnung untersuchen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, die Aktualität ihrer nativen Probes (`infra.health-probe`), Speicher-/MinIO-Kapazitätsreserven (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), ihre veröffentlichten Ports sowie vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen sowie Tabellengröße und -Bloat bei `public.logs` und `public.metrics_samples` (einschließlich Alter der ältesten Zeile und Hinweis zur Vorschau über `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Quelldateien, die neuer als ihre Build-Ausgabe sind, noch nie gebaute Quellen und ein Daemon, der älter ist als der Build, den er ausführt |
| `webapp` | Ob die Konsole ausgeliefert wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine Meldung, die die Fehler des Tages dominiert; dominierende Wiederholungen, ohne dass eine einzelne Meldung dominiert; doppelt gespeicherte Zeilen; ein Vorgang, der endlos wiederholt wird |
| `alerts` | Aktivierte Alert-Regeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Arbeitsspeicher-Messwerte eingehen |
| `project` | Die Konfiguration jedes registrierten Projekts, aus der Datei gelesen statt vom Daemon |
| `auth` | Welche RPC-Methoden ohne Anmeldeinformationen antworten und ob der Daemon außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die aufgrund eines eigenen Fehlers fehlgeschlagen ist, sodass eine Lücke niemals unbemerkt bleibt |

| Option | Wirkung |
| ------ | ------- |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |
| `--volumes-only` | Eingehängte Volumes bei Bedarf inspizieren (gruppiert nach Socket-Fingerabdruck, Gerät und Dateisystem-ID, inklusive Erkennung von `capacityVaries`) |
| `--compare-volumes <file>` | Aktuelle Beobachtungen eingehängter Volumes mit einem gespeicherten `--volumes-only`-JSON-Snapshot vergleichen |

Der Exit-Code ist `1`, sobald ein Befund den Schweregrad `error` hat;
der Befehl eignet sich somit als CI-Gate.

**Was „keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht
ausgeführt werden kann, wird getrennt von einer Prüfung gemeldet, die
ausgeführt wurde und nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank zieht fünf Prüfungen mit nach unten, ein
nicht antwortender Daemon sieben. Ohne diesen Abschnitt würden eine stille
Lücke und ein sauberes Ergebnis identisch ausgegeben werden, obwohl sie
Betreiber in entgegengesetzte Richtungen weisen.

Bei `--json` entspricht dieselbe Unterscheidung zwei Feldern:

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

`ok` bedeutet „es wurde nichts gefunden“; `complete` bedeutet „alles wurde
geprüft“. Ein Gate, das nur `ok` auswertet, kann eine gesunde Installation
nicht von einer ungeprüften unterscheiden.

Befunde tragen eine stabile `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` usw. Ein `skipped`-Eintrag nennt die ID,
unter der die jeweilige Prüfung gemeldet hätte, oder `prefix.*`, wenn eine
Prüfung mehrere Befunde liefert.

`project.config-unloadable` sollte man kennen, bevor man darauf stößt:
Der Daemon verweigert den Start bei einer Konfiguration, die er nicht
laden kann, anstatt ohne Apps zu starten – dieser Befund entspricht also
dem, was Ihnen ein fehlgeschlagenes `omnitron up` im Verzeichnis dieses
Projekts gemeldet hätte. Die Prüfung liest die Dateien direkt, statt den
Daemon zu fragen, da ein Daemon mit einer vor Stunden geladenen
Konfiguration nicht erkennen kann, dass die Datei zwischenzeitlich
bearbeitet wurde.

### `omnitron storage roots` {#omnitron-storage-roots}

Vorschau oder Speicherung instanzlokaler Dateisystem-Identitäten (`device`
+ `inode`) für optionale Controller-Storage-Batch-Reservierungen
(vorbelegbar über `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` und `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Fügen Sie `--native` hinzu, um direkt den nativen lokalen Host
anzusprechen. Auf einem verwalteten Master-Daemon mit konfigurierten
virtuellen Roots aktivieren diese Roots außerdem den
[Schutz der Controller-Metriken-Reserve](./observability.md#virtual-host-reserve-protection).
Siehe [Storage Roots und Batch-Reservierungen](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefendiagnose für eine App — bereitgestellte Services,
Speicheraufschlüsselung, ausstehende Anfragen.

| Option | Wirkung |
| ------ | ------- |
| `--graph` | Live-DI-Abhängigkeitsgraph statt Speicher/Services rendern |
| `--format <mermaid|dot|json>` | Graph-Format (Standard: `mermaid`) |
| `--focus <token>` | Den Graphen auf ein Token + dessen Abschluss (Closure) beschränken |
| `--direction <ancestors|descendants|both>` | Richtung des Abschlusses (Standard: `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls
als Strings.

### `omnitron env <app>` {#omnitron-env-app}

Aufgelöste Umgebungsvariablen einer Anwendung anzeigen (nach Zusammenführung
von Projekt-, Stack- und App-spezifischen Überschreibungen), wobei
geheime Werte standardmäßig geschwärzt sind. Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--reveal` | Geheime Werte im Klartext anzeigen (nur `admin`; ruft `OmnitronDaemon.revealEnv` auf und protokolliert einen Eintrag im Audit-Trail) |

## Remote-Daemons {#remote-daemons}

Verwenden Sie dieselben [Rollen- und Prozessprüfungen](#check-a-running-node)
für lokale und entfernte Nodes.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Ein Remote registrieren (Standard-Port `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remotes auflisten |
| `omnitron remote status <alias\|uuid> [--health]` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse anhand des Alias oder der exakten registrierten Node-UUID untersuchen (mit `--health` wird der aktuelle Daemon-/App-Zustand samt begrenzten Fehlercodes einbezogen) |

## Fleet-Operationen {#fleet-operations}

Aggregation über alle Remotes (und den lokalen Daemon).

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron fleet status` | Status über die gesamte Fleet |
| `omnitron fleet health` | Zustand (Health) über die gesamte Fleet |
| `omnitron fleet metrics` | Aggregierte Metriken über die gesamte Fleet |
| `omnitron fleet list` | Fleet-Mitglieder mit Heartbeat-Aktualität und aktiven Placement-Hold-Revisionen auflisten |
| `omnitron fleet drain <member-id> [--apply]` | Vorschau (Standard) oder Setzen eines Placement-Holds für genau diesen Endpoint; laufende Prozesse bleiben aktiv |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Vorschau oder Aufheben eines Placement-Holds, wenn das Mitglied einen aktuellen Heartbeat (`<= 30s`) und eine passende Revision aufweist |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Vorschau oder Aufheben eines Placement-Holds auf einem Offline-Mitglied und Markierung als offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Einen zuvor veröffentlichten lokalen Pool statischer Assets anhand fixierter Request- und Receipt-Bytes verifizieren |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Eine direkte Linux-System-Transition beobachten, ohne Workloads anzuhalten |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Eine Linux-System-Transition steuern oder inspizieren (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Für ein registriertes Linux-System folgen Sie [Bereitstellung und Transition](./cluster.md#linux-system-delivery).
Für Anwendungs-Assets siehe [Gateway-Staging und Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader-Wahl) {#cluster-leader-election}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron cluster status` | Bestätigte Autorität, Grund, Lease-Aktualität, Epoche und empfängergeschützte (recipient-fenced) Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Aktuelles Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der
Daemon-Konfiguration.

## Secrets (im Ruhezustand verschlüsselt) {#secrets-encrypted-at-rest}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron secret set <key>` | Ein Secret über verborgene Terminaleingabe oder stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite stdin-Eingabe für Automatisierung |
| `omnitron secret get <key>` | Ein entschlüsseltes Secret auslesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte verborgen) |
| `omnitron secret delete <key>` | Ein Secret löschen |
| `omnitron secret sync-probe-netrc <name> --key <key>` | `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` innerhalb von `0700`) atomar aus einem Vault-JSON-Secret `{ "user", "password" }` für [begrenzte JSON-RPC-Health-Checks](./infrastructure.md#bounded-jsonrpc-probes) materialisieren oder rotieren |

`secret sync-probe-netrc` verbindet sich mit dem ausgewählten aktiven
lokalen Controller, führt einen Lesezugriff auf den Vault aus, validiert
`<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) sowie druckbare
ASCII-Zugangsdaten-Tokens (wobei `"`, `#`, `\` und `:` in `user` abgelehnt
werden), serialisiert gleichzeitige Schreibvorgänge über ein
`0700`-Staging-Verzeichnis `.{name}.pending`, führt ein `fsync` auf Datei
und übergeordnetem Verzeichnis aus und benennt `health.netrc` atomar an
seinen Zielort um. Symlinks, Hardlinks, nicht verwaltete Dateien, falsche
Berechtigungsmodi/UIDs oder Größen > 4096 Bytes werden abgelehnt; ein
unterbrochener Schreibvorgang hinterlässt `.{name}.pending` und blockiert
neue Synchronisierungen, bis der Betreiber die Beendigung überprüft und das
Staging-Verzeichnis bereinigt hat. Binden Sie das übergeordnete Verzeichnis
schreibgeschützt in den Container ein, statt die Datei direkt zu mounten.

Der Daemon speichert einen verschlüsselten Umschlag (Envelope) in seinem
SQLite-State-Store; das frühere `~/.omnitron/secrets.enc` dient als
Legacy-Migrationsquelle. Ein laufender Daemon besitzt das Schreibrecht für
den Vault. Ein abgelehnter RPC-Schreibvorgang fällt niemals darauf zurück,
dessen Dateien zu ändern.

Lassen Sie den Wert weg, um ihn ohne Echo im Terminal einzugeben, oder
übergeben Sie ihn aus einer sicheren Quelle über stdin. Die Eingabe ist
auf 64 KiB begrenzt; ein abschließendes LF oder CRLF wird entfernt. Leere
Eingaben sowie widersprüchliche Quellen aus positionellem Argument und
`--stdin` werden abgelehnt. Positionelle Werte bleiben kompatibel, geben
jedoch eine Warnung aus, da Shell-Verlauf und Prozessargumente sie
offenlegen können. `secret get` gibt den Wert bewusst aus; verwenden Sie
diesen Befehl nur, wenn diese Ausgabe beabsichtigt ist.

Bewahren Sie Referenzen in der Projektkonfiguration auf, zum Beispiel
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen
schränken ein, welche Anwendung den Wert erhält. Hinterlegen Sie keine
Zugangsdaten in Quelldateien, Frontend-Bundles oder Befehlsargumenten. Die
Verschlüsselung im Ruhezustand entbindet nicht von der Notwendigkeit, die
Vault-Passphrase, State-Backups und das Host-Konto zu schützen.

Ein Remote-Deployment sendet die aufgelöste Konfiguration und die
Migrationsumgebung über den SSH-stdin-Kanal von Xec, statt Zugangsdaten in
Befehlsargumente einzubetten. Das bestehende Deployment-Lease schützt
(fences) diese Operationen weiterhin. Die Node-Konfiguration wird in
privaten Dateien (`0600`) materialisiert, damit Anwendungen unabhängig vom
Controller neu starten können; ein Administrator dieses Hosts kann sie
lesen. Die Migrationsausgabe nutzt den gemeinsamen Diagnose-Redaktor,
Anwendungen müssen es jedoch weiterhin vermeiden, selbst geheime Werte
auszugeben. Fehlgeschlagene oder unterbrochene Migrationen werden nicht
automatisch wiederholt: Prüfen Sie deren Ledger, bevor Sie entscheiden, ob
Sie sie erneut ausführen möchten.

## Deployment {#deployment}

### Projekt-Deployment — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` führt entweder eine registrierte einstufige
Deployment-Pipeline (geprüft gegen `OMNITRON_DEPLOYMENT_TARGET` — siehe
[Deployment-Beleg prüfen](./releases.md#deployment-target)) oder einen nativen,
geprüften und unveränderlichen Release-Austausch aus:

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

Sie können ein erstelltes Release auch direkt über
`omnitron stack start <project> <stack> --release <id>` deployen oder zurücksetzen. Die Rückkehr zu einem früheren
Release nutzt denselben geprüften Workflow mit der vorherigen ID. Informationen zu einem lokalen Stack finden Sie unter
[Lokalen Stack fixieren](./releases.md#pin-a-local-stack).

`omnitron deploy app` und `omnitron rollback` sind bewusst beibehaltene Ablehnungen: Sie werden mit einem
Exit-Code ungleich null beendet, ohne Anwendungen zu verändern, da ihr früherer Pfad pro Anwendung
weder eine angeforderte Version installieren noch ein früheres Artefakt wiederherstellen konnte. Die
entsprechenden RPC-Mutationen lehnen die Ausführung ebenfalls ab, bevor Änderungen an Datenbanken oder Prozessen vorgenommen werden.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Erstellt ein Anwendungsartefakt, ohne es auszuliefern oder zu starten. Um ein Release
mit Quell-Commits, Manifesten und Gates zu erstellen, verwenden Sie `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Zeigt die Tor-Hidden-Service-Onion-Adressen für jeden Tor-Container auf diesem Rechner an
oder grenzt die Ausgabe auf ein einzelnes `[project]` und einen einzelnen `[stack]` ein. Unterstützt die globale Option `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Verwaltet Infrastruktur-Container (Postgres / Redis / MinIO /
benutzerdefiniert), die gemäß `omnitronConfig.infrastructure` der jeweiligen App bereitgestellt werden.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron infra up` | Alle Infrastruktur-Dienste bereitstellen und starten |
| `omnitron infra down` | Container entfernen, die der aktuellen Standalone-Konfiguration gehören, und deren Volumes beibehalten. Die veraltete Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host untersuchen oder einen registrierten Stack auflösen und dessen lokale Container bzw. entfernte Beobachtungen pro Node anzeigen. [Inventar lesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Logs für einen oder alle Infrastruktur-Dienste anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Mit `--stack` Migrationen über den registrierten Stack-Eigentümer (`OmnitronProject`) prüfen (`--dry-run`), ausführen (`--review` + `--request-id`, nachdem Apps mit `--keep-infrastructure` gestoppt wurden) oder einsehen (`--status`); fügen Sie `--release <id> --ledger <file>` für vorbereitete lokale Release-Migrationen mit Ledgern pro Programm hinzu. Ohne `--stack` in einem Standalone-Ökosystem werden die Workspace-Skripte `pnpm run migrate` in Abhängigkeitsreihenfolge ausgeführt. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Eigene Container unter Verwendung ihrer bestehenden Volumes neu erstellen. |

Direkte Infrastruktur-Mutationen erfordern eine Standalone-Installation. Bei Projekten, die benannte Stacks deklarieren, verwenden Sie den Projekt- und Stack-Lifecycle, um Container bereitzustellen oder zu entfernen. Ein eingebundener Node erfordert eine Zulassung über das Cluster-Lifecycle-Protokoll. Direkte Container-Operationen prüfen die Eigentümerschaft und verwenden vor dem Entfernen die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraphen offline validieren |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline show <id>` | Eine Definition und ihre aktuelle Revision untersuchen |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder ihre geprüfte Revision ersetzen, ohne gleichzeitige Bearbeitungen zu überschreiben |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Eine stabile, geprüfte Anfrage persistieren, ohne sie auszuführen |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Eine vorbereitete Anfrage beanspruchen und einmalig starten |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Einen geprüften Checkpoint fortsetzen, ohne bereits abgeschlossene Arbeit erneut auszuführen |
| `omnitron pipeline reconcile <runId>` | Entfernte Startbelege prüfen, ohne neue Arbeit zu starten |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung einreichen |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Schritte, Versuche, Status, aufbewahrte Ausgaben und optionale Verifizierung des Shell-Belegs prüfen |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und auf das Ende der eigenen Ausführung warten |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine Quelltext-Substitutionen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe erzeugen beim Status-Befehl einen Exit-Code ungleich null. Siehe [Xec-Automatisierung](./automation.md) für Definitionen, Limits und das Wiederherstellungsverhalten.

## Backups {#backups}

| Befehl | Auswirkung |
| ------ | ---------- |
| `omnitron backup create [database]` | Eine Datenbank sichern oder ohne Argument jede lokal bereitgestellte Stack-Datenbank sichern |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Den aktuellen Objektinhalt eines Buckets erfassen |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Die Onion-Identität eines Stacks erfassen |
| `omnitron backup full` | Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Status auf diesem Host durchlaufen |
| `omnitron backup list` | Backups mit ID, Stack, Ziel und Bucket auflisten |
| `omnitron backup restore <id>` | Auf den aufgezeichneten Ursprung wiederherstellen |
| `omnitron backup schedule <target> <cron>` | Eine Datenbank, `all`-Datenbanken oder einen `full`-Durchlauf planen |
| `omnitron backup schedules` | Konfigurierte Zeitpläne, ihr letztes Ergebnis und die nächste Ausführung anzeigen |
| `omnitron backup unschedule <target>` | Einen Zeitplan entfernen |

Um eine lokale Datenbank von einem wiederkehrenden `all`- oder `full`-Durchlauf auszunehmen, konfigurieren Sie einen
[Ausschluss für geplante Datenbank-Backups](./configuration.md#scheduled-database-exclusions)
auf dem Daemon, der ihren Zeitplan verwaltet. `omnitron backup schedules` kennzeichnet
Datenbanken, die nur für manuelle Backups verfügbar sind. Die JSON-Ausgabe enthält die geladenen
`scheduledDatabaseExclusions` und die `excludedDatabases` jedes Durchlaufs. Ein manuelles
`omnitron backup create catalog/dev/cache` sichert die ausgewählte Datenbank weiterhin.

Geben Sie für Ressourcen-Backups Projekt und Stack explizit an. Infrastruktur, die bei
gestoppten Schreibprozessen der Anwendung erhalten bleibt, bleibt weiterhin adressierbar. Der Daemon überprüft
die Container-Zugehörigkeit und verwendet dessen unveränderliche ID. Der Archivindex zeichnet
Projekt, Stack und Bucket auf; eine Wiederherstellung lehnt einen nicht verfügbaren Ursprung ab, statt
einen anderen Stack auszuwählen. Ältere Archive ohne Ursprungsmetadaten erfordern genau
ein infrage kommendes lokales Ziel. Ältere Objektarchive beziehen sich auf den Bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Erstellung und Wiederherstellung erfordern Administratorrechte. CLI- und Console-Clients teilen sich den
`OmnitronBackups`-Netron-Vertrag; `createArtifactBackup` akzeptiert
`{ project, stack, kind: 'storage-objects', bucket }` oder
`{ project, stack, kind: 'tor-keys' }`.

Ein `full`-Durchlauf meldet jedes Ziel unabhängig, einschließlich nicht deklarierter
Bucket-Bestände und Fehlschläge. Er deckt bereitgestellte Ressourcen auf dem empfangenden Daemon ab
und kontaktiert nicht automatisch entfernte Daemons. Der MinIO-Bucket-Bestand stammt
aus den deklarierten `buckets` des Stacks. Eine explizite Artefakterfassung kann einen anderen
Bucket auf demselben bereitgestellten Service angeben.

Objektinhalte werden mit begrenzter Parallelität durch die gemeinsame Backup-Pipeline gestreamt.
Jeder Vorgang besitzt ein privates Verzeichnis für Zugangsdaten; Zugangsdaten erscheinen nicht in
Host-Befehlsargumenten. Ein Snapshot wird erst nach Übertragung und
Archivvalidierung veröffentlicht. Bestandsänderungen während des Kopierens, nicht unterstützte Objektnamen und Namen,
die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehler.

Diese Objektarchive sichern die aktuellen Bytes, jedoch weder S3-Versionshistorie noch Richtlinien,
Objektmetadaten oder Tags. Ein vollständiger Durchlauf ist kein atomarer Snapshot über mehrere Services hinweg.
Halten Sie Schreibprozesse an (Quiesce), wenn Anwendungskonsistenz erforderlich ist. Eine Wiederherstellung überschreibt die
archivierten Schlüssel, lässt andere Schlüssel unberührt und setzt einen vorhandenen Bucket voraus. Wird die Wiederherstellung
unterbrochen, gleichen Sie das Ziel ab, bevor Sie Schreibprozesse fortsetzen.

Datenbank-Dumps verwenden eine private Staging-Datei sowie eine gemeinsame Frist für den lokalen Prozess,
die Komprimierung, Schreibvorgänge und die Veröffentlichung. Das Standard-Zeitbudget für Datenbankübertragungen beträgt
30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon wie unter
[Datenbank-Backup-Richtlinie](./configuration.md#database-backup-policy) beschrieben. Das Ziel
wird exklusiv erstellt; eine vorhandene Datei wird niemals überschrieben. Dateiinhalte und
das enthaltende Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Kann die Veröffentlichung
oder Indexierung nicht bestätigt werden, bleibt ein vollständiges Ziel erhalten und die Fehlermeldung
nennt die Datei sowie die Unklarheit. Prüfen Sie diesen Pfad und den Backup-Index, bevor
Sie den Vorgang wiederholen.

Historische `.meta.json`-Einträge werden erst entfernt, nachdem der SQLite-Index dieselbe
Identität und dieselben Metadaten dauerhaft bestätigt hat. Ein Datenbankfehler, ein widersprüchlicher Datensatz oder
ein fehlgeschlagenes Löschen der Datei behält die Quelle für einen späteren Wiederholungsversuch bei. Dies schützt den Index;
es überprüft nicht, ob ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, teilweise Erfassungen und ein leerer Erfassungsdurchlauf liefern einen CLI-Exit-Status ungleich null.
Änderungen an Wiederherstellungen und Zeitplänen erfordern eine positive Bestätigung.
Lesebefehle unterscheiden fehlende Diagnosedaten von einem leeren Index und zeigen weiterhin
nicht abgedeckte Stacks an, wenn keine Backups oder Zeitpläne vorhanden sind. Ein zuvor fehlgeschlagener
geplanter Durchlauf bleibt in einer ansonsten erfolgreichen Statusabfrage als Warnung erhalten.

`omnitron backup schedules` meldet neben den Zeitplänen und deren letzten Ergebnissen auch das effektive Zeitbudget für Datenbankübertragungen und
`databaseFreshness` (`source: 'postgres-index'`, das inventarisierte lokale
PostgreSQL-Datenbanken in `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed` unterteilt, zuzüglich `unreachableStacks` und `inventoryIncomplete`,
die ebenfalls in `omnitron backup list` enthalten sind); `--json` liefert dieselben Diagnosedaten.
Ein abgelaufenes Zeitbudget gilt als fehlgeschlagener Vorgang, niemals als erfolgreiches Teil-Backup.
PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und stoppen beim ersten SQL-Fehler.
Weder ein SQL-Fehler noch ein Timeout macht bereits auf das Ziel angewendete Anweisungen rückgängig:
Die Wiederherstellung ist keine einzelne Transaktion. Lassen Sie Schreibprozesse gestoppt und
prüfen Sie das Ziel, bevor Sie entscheiden, ob Sie erneut wiederherstellen oder auf andere Weise
wiederherstellen möchten.

Dass ein lokaler Docker-Client beendet wird, beweist nicht, dass sein Befehl im Container
gestoppt wurde. Die Pipeline meldet eine ungelöste Bereinigung, statt eine Beendigung zu behaupten.
Das Datenbank-Zeitbudget gilt für jeden PostgreSQL-Dump oder jede Wiederherstellung auf diesem Daemon;
S3-Übertragungen und Tor-Archive haben separate Limits. Überschreibungen pro Datenbank und
eine verifizierte Beendigung von Exec-Prozessen im Container sind nicht implementiert.

### Einen Vorgang prüfen und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle stellen den bestehenden
`OmnitronBackups`-Vorgangsvertrag bereit. Sie verwenden dieselben Belege wie der Controller;
es gibt keine separate CLI-Job-Registry.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollendete Backup- und Wiederherstellungsversuche auf. Mit einer vollständigen UUID
liest es diesen Versuch einschließlich seiner abgeschlossenen Historie aus. Die Prüfung erfolgt schreibgeschützt.
Abbruch und Abgleich erfordern einen Administrator sowie genau die geprüfte
Revision. Eine veraltete Revision schlägt fehl, ohne eine neuere abzurufen und
die Aktion zu wiederholen.

`reconcile` beobachtet dieselbe Ausführung; es wiederholt niemals einen Dump oder eine Wiederherstellung.
`cancel` fordert den Eigentümer auf, diesen Versuch zu stoppen, und wartet auf dessen zeitlich begrenzte Bestätigung.
Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass die gestoppte
Ausführung bestätigt wurde, nicht dass ein Archiv erstellt wurde. Ein unvollendetes oder unbekanntes
Ergebnis gibt einen Exit-Code ungleich null und `BACKUP_OUTCOME_UNCONFIRMED` zusammen mit dem vollständigen
Beleg im JSON-Fehler zurück. Ein nicht überprüfter Versuch behält seine Ressourcenreservierung bei. Keiner der beiden Befehle stuft
ein unvollständiges Archiv hoch oder erfindet eine Container-ID, wenn deren Erstellung nicht bestätigt wurde.

In einem mit `982499fb` erstellten Backend trägt eine abgelaufene Datenbankübertragung den
Code `BACKUP_DEADLINE_EXCEEDED`. Lesen Sie dessen `state`, bevor Sie handeln. Ein `failed`-Beleg
bestätigt, dass die Ausführung beendet wurde. Ein `unknown`-Beleg bedeutet, dass die Frist
abgelaufen ist und die Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft den
Beleg mit der Daemon-Diagnose samt Übertragungsphase und Archiv-Byteanzahl.
Suchen Sie bei früheren Builds nach dem passenden geplanten Durchlauf oder Daemon-Fehler,
wenn ein Beleg nur `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup überprüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Executor-Abgleich das
Ergebnis eines Datenbank-Backups nicht feststellen kann, kann ein Administrator `omnitron backup acknowledge` verwenden,
um ein neues Backup zuzulassen, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl protokolliert den authentifizierten Akteur, den Grund, den Zeitstempel und die geprüfte
Revision im ursprünglichen Beleg. Dessen Status bleibt `unknown`; es gibt weder einen
Abschlussnachweis noch ein zertifiziertes Archiv. Vorhandene Archive und unaufgelöste Staging-Dateien
bleiben intakt. Die alte Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf
die Datenbank beanspruchen, während Wiederherstellung und andere Auswirkungen auf diese Ressource blockiert bleiben,
bis der native Abgleich bestätigt, dass die alte Ausführung gestoppt wurde oder nicht mehr vorhanden ist.
Der Controller lehnt eine Überprüfung ab, solange ihm der Versuch noch gehört oder er eine
Runtime-Übergabe vorbereitet. `backup operations` zeigt überprüfte unbekannte Versuche weiterhin an.

Ein Exit-Status von null bestätigt nur, dass die Überprüfung festgeschrieben wurde. Prüfen Sie nach einer unterbrochenen
Antwort den ursprünglichen Beleg, statt die Entscheidung mit einer
neueren Revision zu wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen bei.

Bei einem Controller vor diesem RPC verwendet `--offline` dasselbe Vorgangsjournal.
Voraussetzung ist, dass alle verwalteten Services über den regulären Lebenszyklus gestoppt wurden, ein
sauberes Herunterfahren des protokollierten Eigentümers samt nativem Prozessnachweis vorliegt und eine ausgewählte Runtime
die Backup-Überprüfung unterstützt. Der Befehl stoppt Services **nicht** selbst. Bereiten Sie
Wartungsfenster und Rollback vor diesem Pfad vor; der reguläre Online-Befehl
erfordert auf einem geeigneten Controller kein Herunterfahren.

Sobald eine Überprüfung protokolliert ist, lehnen Runtime-Auswahl, Backend-Austausch und Wiederherstellung
jeden Controller ab, der deren Historie und Wiederherstellungsbeschränkung nicht bewahren kann.
Ein Rollback muss ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der
Ausführungseigentümer auf ihre vorherigen Versionen zurückkehren. Dies ist eine Zulassungsentscheidung
und keine Reparatur des fehlenden Ausführungsbelegs.

Zeitpläne bleiben über Daemon-Neustarts hinweg bestehen; während der Daemon gestoppt ist, laufen sie nicht.
Aktive Erfassung, Wiederherstellung und geplante Aufbewahrung blockieren die Backend-Übergabe. Die Vorbereitung
pausiert die Zulassung von Zeitplänen, und eine abgebrochene Übergabe aktiviert gespeicherte Zeitpläne wieder.

Omnitron 0.4.9 sichert auch explizite `OmnitronBackups.deleteBackup`-Vorgänge
ab. Das Entfernen von Archiven erfolgt asynchron, sodass das Löschen großer Dateien weder
RPC noch Heartbeats blockiert. Wiederherstellung und Löschung desselben Archivs werden serialisiert; unabhängige
Archive bleiben unabhängig. Eine Löschung wird erst bestätigt, nachdem ihre Dateien und
der Indexeintrag entfernt wurden. Prüfen Sie im Fehlerfall die gemeldete ID vor einem erneuten Versuch:
Dateien können bereits fehlen, während der Index eine unvollständige Bereinigung festhält.
Ein Auflisten schließt diese Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Auswirkung |
| ------ | ---------- |
| `omnitron k8s pods [namespace]` | Kubernetes-Pods auflisten |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Ein Deployment skalieren |

## Nodes (Infrastrukturmaschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische oder virtuelle Maschinen für Flottenoperationen und
Remote-Deployments. Anders als `remote daemons` sind Nodes SSH-Ziele,
auf denen möglicherweise ein Daemon läuft oder auch nicht.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron node list` (Alias `ls`) | Registrierte Nodes und zuletzt beobachtete Konnektivität. `--json` gibt vollständige IDs in `data.nodes` zurück. |
| `omnitron node add ...` | Einen Node registrieren (siehe Flags unten) |
| `omnitron node update <id> ...` | Einen Node aktualisieren |
| `omnitron node remove <id>` (Alias `rm`) | Einen Node entfernen |
| `omnitron node check [id]` | Konnektivitätsprüfung (alle Nodes, falls nicht angegeben) |
| `omnitron node ssh-keys` | Verfügbare SSH-Schlüssel aus `~/.ssh/` auflisten |
| `omnitron node reconcile <node>` | Historische nicht verifizierte Metriken prüfen; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Testvorfall](./observability.md#alert-drill) von einem registrierten Worker in die Warteschlange stellen und verifizieren. Erfordert einen Administrator. |

Verwenden Sie `omnitron --json node list` für die Flottenautomatisierung. Jeder Node enthält seine vollständige ID, Endpunkte, Runtime, Tags und den aktuellsten Status. Ein Status „null“ bedeutet, dass dem Controller noch keine Beobachtung vorliegt. Derselbe Befehl funktioniert auch mit älteren Controllern.

Browser- und CLI-Tooling, das rohe Node-Check-Ergebnisse interpretiert, kann
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` sowie die Typen `OmnitronCheck` /
`OmnitronFinding` aus `@omnitron-dev/omnitron/node-check` importieren. Es klassifiziert
jede Beobachtung in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
sodass SSH-Timeouts oder fehlerhafte Ausgaben niemals fälschlicherweise als `not-installed`
oder `not-running` interpretiert werden.

Für die SSH-Schlüssel-Authentifizierung speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird für einen Inline-Schlüssel **Keep stored key** (Gespeicherten Schlüssel behalten) angezeigt. Das Ändern von Host, Port oder SSH-Konto eines Nodes erfordert eine explizite Auswahl der Zugangsdaten. Vorhandene Inline-Schlüssel werden beim Start in den Vault verschoben. Wenn der Vault nicht verfügbar ist, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten und der Controller meldet die ausstehende Migration.

`node reconcile` ist schreibgeschützt, sofern `--restore` nicht angegeben wird. Es vergleicht aufbewahrte
Quell-Samples anhand des ursprünglichen Zeitstempels, des Werts und normalisierter
Labels mit PostgreSQL. Übereinstimmende Samples werden wiederverwendet; fehlende Samples werden über Titans
dauerhafte Speichertransaktion wiederhergestellt. Die Quelle akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` hat den Standardwert `1` und akzeptiert `1..2000`; eine Seite enthält höchstens 256 Einträge
und 2 MiB. Die JSON-Ausgabe enthält Zähler, unaufgelöste Quellzeilen und ein `continuation`-Objekt.
Setzen Sie dessen `after`, `through` und `epoch` mithilfe von `--after`, `--through` und
`--epoch` fort. Nach einer fehlgeschlagenen Bestätigung wiederholen Sie denselben Cursor. Das Wiederholen
einer abgeschlossenen Reparatur erzeugt keine neuen Samples.

Die Quelle muss das Reconciliation-Protokoll unterstützen. Ein älterer Node ohne
nicht verifizierte Einträge antwortet als No-Op. Bereiten Sie für einen älteren Node mit Lücken ein
kompatibles Update oder einen geprüften Wartungs-Worker vor; der Befehl führt nicht stillschweigend
SSH-Code aus. Siehe [Historische Abstimmung](./cluster.md#reconcile-historical-metric-receipts).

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

Mit `--ssh-secret-stdin` zeigt ein interaktives Terminal eine maskierte Eingabeaufforderung an: **Enter**
sendet das Passwort oder die Schlüssel-Passphrase, und **Strg+C** bricht ab, ohne den Node zu ändern.
Eine Pipe wird bis EOF gelesen; ein abschließendes LF/CRLF wird entfernt, während Leerzeichen erhalten bleiben.
Die Eingabe ist auf 64 KiB begrenzt. Secrets werden niemals als Befehlszeilenargumente übergeben.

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
| `omnitron webapp build` | Das React + Vite-Bundle bauen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt explizit den Container, der zu dieser Instanz gehört |
| `omnitron webapp stop` | Die Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Status und veröffentlichte Adresse des Containers auslesen |
| `omnitron webapp open` | Console öffnen und bei Bedarf vorübergehend starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 bietet einen einheitlichen Console-Lebenszyklus für CLI und Daemon. Start verwendet
den lokalen Administrator-Socket des ausführenden Daemons sowie dessen konfigurierte Ports und
Veröffentlichungsrichtlinie. Status und Stop prüfen Docker unabhängig, sodass ein ausgefallenes
Backend das Stoppen seiner Console nicht verhindert. Ein aktives, geprüftes Runtime-Update
reserviert Console-Änderungen, bis dessen Quittung einen Endzustand erreicht.
Diese lokalen Lebenszyklus-Operationen nutzen natives macOS/Linux-Locking.

Alle fünf Befehle unterstützen das globale `--json`. Die Build-Ausgabe enthält `distPath` und
`durationMs`; die Subprozess-Ausgabe des Builders wird erfasst. Start meldet die beobachteten Felder
`running`, `healthy`, `port`, `url` und `autoStart`; Stop meldet `stopped` und
`autoStart`. Ein `autoStart` mit Wert „null“ bedeutet, dass keine gespeicherte Daemon-Konfiguration zur
Aktualisierung vorhanden war. Open wartet auf den System-Browser-Launcher und meldet `browserOpened`
sowie, ob die Console zuvor gestartet wurde.

Lebenszyklus-Fehler unterscheiden zwischen `outcome: "not-started"` (zum Beispiel, wenn der Daemon
nicht vorhanden ist), `"unknown"` (die Container-Operation ist fehlgeschlagen und hat möglicherweise Teiländerungen
vorgenommen) und `"applied"` (die Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt,
wie etwa das Öffnen des Systembrowsers, ist fehlgeschlagen). Ein Ergebnis „applied“
ist kein Rollback. Prüfen Sie `omnitron --json webapp status`, bevor Sie es erneut versuchen.


## Wissensdatenbank (MCP) {#knowledge-base-mcp}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron kb mcp` | MCP-stdio-Server für KI-Assistenten starten |
| `omnitron kb index [--full] [--watch]` | Die Wissensdatenbank neu indizieren |
| `omnitron kb status` | Zustand und Statistiken des KB-Index |
| `omnitron kb query <question>` | Eine Abfrage gegen die KB testen |

## Exit-Codes {#exit-codes}

| Code | Bedeutung |
| ---- | --------- |
| `0`  | Erfolg |
| `1`  | Allgemeiner Fehler (Daemon nicht erreichbar, Autorisierungs-/RPC-Fehler, Konfigurationsfehler, fehlgeschlagenes Gate oder Blocker) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, `migrate verify`-Prüfsummenabweichung, nicht verfügbarer `OmnitronCluster` bei `cluster status` oder unvollständige Nachweise bei `stack diagnose` / `release status` |
| `130` | Unterbrochen durch `Strg+C` (`SIGINT`) |

In Kombination mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder
Agent-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — leiten Sie die Ausgabe für beliebige
  skriptfähige Prüfungen an jq weiter.
- **`omnitron logs my-app -f --grep error`** — gezieltes Verfolgen eines
  bestimmten Musters.
- **`omnitron exec my-app users findById '"u_42"'`** — beachten Sie den
  in Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — das Prüfen bereits laufender Prozesse
  verhindert einen versehentlichen Doppelstart.
- **`omnitron --json`** in Agent-Workflows — parsen Sie niemals die
  formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` erstellt und verifiziert Artefakte aus Projekt- und Runtime-Commits.
Siehe [Releases und Verifizierung](./releases.md) für Build-, Attestierungs-,
Artifact-Store-Transfer- und Aufbewahrungsbefehle.

Verwenden Sie `omnitron release status <project>`, um aktuelle Stack-Zustände, Node-Erreichbarkeit
und Anwendungsanzahlen neben den zuletzt aufgezeichneten Deployments anzuzeigen.
`--json` liefert dieselben Nachweise. Exit-Code `2` signalisiert eine unvollständige Antwort,
einschließlich einer nicht gemeldeten aktuellen Release-Identität; dies darf nicht als
„nichts bereitgestellt“ interpretiert werden. `release list` und `show` beschreiben Controller-Artefakte
und die Audit-Historie, stellen jedoch keine Aussage darüber dar, dass diese Artefakte aktuell ausgeführt werden.

`omnitron release status <project> --inspect-installed` fügt eine explizite schreibgeschützte
Inspektion der aufbewahrten Archive, des Bootstraps und des gemeldeten Framework-Builds
jedes Stacks hinzu. Es startet keine Anwendungen neu und ändert deren Startnachweise nicht. Archiv-SHA-256
und Byte-Anzahl identifizieren jedes passende Katalog-Release; Änderungen,
mehrdeutige Treffer und nicht verfügbare Node-Backends bleiben sichtbar. JSON legt diese
Ergebnisse in `installed` ab, getrennt von verifizierten Startquittungen und der Audit-Historie.
Ein passender Bootstrap ist eine Teilprüfung, kein Beweis für den gesamten installierten oder geladenen Code.
Die Operation steht Betrachtern (Viewern) zur Verfügung und ist durch Node-, Archiv- und Zeitlimits begrenzt.

## Zusätzliche Betriebsbefehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Konto-Tool des Projekts auf einem Remote-Stack aus. `--username` erstellt ein Konto und speichert dessen generiertes Passwort im Vault; `--show` und `--census` prüfen es. `--remove` erfordert die Konto-ID. Das Projekt stellt sein Rollenmodell und die Tool-Implementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Liest standardmäßig die Gateway-Wartungssperre aus. `on --minutes 15` setzt eine zeitlich begrenzte Sperre; `off` hebt sie auf. |
| `omnitron remote restart <alias> <app>` | Startet die benannte Anwendung auf einem registrierten Remote-Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Konto auf. Identische Importe verwenden den unveränderlichen Katalogeintrag wieder. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` reicht den Plan ein, sobald sich jeder Node qualifiziert hat. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Einreichung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan und das Ergebnis jedes Servers. Verwenden Sie `--wait`, um den Vorgang zu verfolgen. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Gleicht ein unsicheres Ergebnis mit den aktuellen Node-Nachweisen ab (verwenden Sie `--superseded-by`, wenn Sie gegen einen neueren versiegelten Commit abgleichen). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Befehle für die Bereitstellung auf registrierten Linux-Systemen, Empfänger-Aufnahme und passive Stage-Fence-Wiederherstellung. Siehe [Linux-Systembereitstellung](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Behält unveränderliche statische Asset-Pools über Releases hinweg auf einem Remote-Node oder lokal (`--local`) bei. Siehe [Unveränderliche statische Asset-Pools](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokaler Unix-Socket-Custodian-Workflow für die bilaterale Ed25519- + X25519-Freigabe bestehender Infrastruktur-Bindings. Siehe [Beibehaltene Infrastruktur-Bindings](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Prüft lokal installierte Agent-Studio-Provider-CLIs und die Adapter-Bereitschaft. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Verbindet einen lokalen Subscription-Adapter mit einem Projekt-Workspace oder Planungsraum. Siehe [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Baut und installiert Omnitron auf registrierten Nodes. Beginnen Sie mit `--dry-run`; `--keep` steuert die beibehaltenen Versionen. Ein geänderter Arbeitsbaum erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Generiert ein Vault-Secret, ohne dessen Wert auszugeben. `--bytes` akzeptiert 16–1024, Standard ist 32; `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generiert ein zusammengehöriges RPC-Passwort und einen bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Untersucht Remote-Host-Dienste, ohne sie zu verändern. Optionale wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel für Zugangsdaten werden abgelehnt. |
| `omnitron audit` | Listet Änderungen der Control Plane auf, neueste zuerst. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Führen Sie eine Seite mit `--before-id <entry-id>` fort; kombinieren Sie nicht beide Cursor-Optionen. `--limit` akzeptiert 1–500, Standard ist 50. |

Die Modi zur Kontobereinigung gehören zum Tool des Projekts: `--leftovers`
führt eine Bestandsaufnahme durch, `--leftovers rehearse` zeigt eine Vorschau
der Entfernung in zurückgerollten Transaktionen und `--leftovers apply` fordert
die endgültige Entfernung an. Prüfen Sie die Bestandsaufnahme und die
Projektrichtlinie, bevor Sie eine Bereinigung anwenden.

Fleet-Plan-Quittungen geben die `backupOperations` jedes Ziels aus. CLI und
Console zeigen deren IDs, Revisionen und Ressourcen vor dem Anwenden des Plans
an. Abgeschlossene Archive bleiben verfügbar. Ein beendeter Versuch erfordert
keinen Abbruch; geänderte oder neue aktive Versuche erfordern eine erneute
Prüfung. Ein automatisches Rollback besitzt keine Berechtigung zum Abbrechen von
Backups, die nach der Planung gestartet wurden.

## Fleet-Wiederherstellung und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` weist den ausgewählten Node an, eine
Bundle-Aktivierung anhand seiner Quittung wiederherzustellen. Verwenden Sie die
vom jeweiligen Vorgang erzeugte Quittung; die Wiederherstellung ist weder ein
neues Release noch ein Befehl zum Bereitstellen beliebiger Dateien.

`omnitron infra ingress` verwaltet vom Host gehaltenen Ingress unabhängig von
Anwendungs-Stacks. Manifestgesteuerte Operationen verwenden `expectedGeneration`
für Compare-and-Swap-Prüfungen, sodass ein veralteter Plan keinen neueren
Owner-Zustand überschreiben kann:

- `omnitron --json infra ingress configure <host.json>` — einmalige unveränderliche Host-Proxy-Einrichtung
- `omnitron --json infra ingress status` — konfigurierte und beobachtete Generationen, `ownerRevisions` und `recoveryPending` auslesen
- `omnitron --json infra ingress check <manifest.json>` — schreibgeschützte Zulassungsprüfung (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — unveränderliches Staging + echtes `nginx -t` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück)
- `omnitron --json infra ingress apply <manifest.json>` — atomare Symlink-Veröffentlichung + Loopback-Bestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — einen `(project, stack, app)`-Owner entfernen
- `omnitron --json infra ingress restore <manifest.json>` — einen Owner mithilfe von `fromGeneration`, `expectedGeneration` und `expectedOwnerRevision` zurücksetzen
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — eine initiale Sequence-1-Legacy-Origin-Übergabe zurückrollen, bevor ein weiterer Tenant beitritt
- `omnitron --json infra ingress recover` — ein unterbrochenes Veröffentlichungs- oder Takeover-Journal abgleichen

Informationen zu Manifest-Schemas und Takeover-Voraussetzungen finden Sie unter [Vom Host gehaltener öffentlicher Ingress](./infrastructure.md#host-owned-public-ingress).

Für ein kontrolliertes Wartungsfenster behalten Sie die Domains, TLS und
reservierten Ports des Owners bei und verwenden `[{ "path": "/", "deny": 503 }]`
für die Locations jeder Route. Validieren und wenden Sie dies an, bevor Sie
dessen Dienste oder statische Mounts ändern. HTTPS gibt `503`, `Retry-After: 60`
und `Cache-Control: no-store` zurück; andere Owner behalten ihre Routen.
Bewahren Sie die vorherige Generation und die Wartungs-Owner-Revision für
`infra ingress restore` auf. Geben Sie den Datenverkehr erst frei, nachdem
private Bereitschaftsprüfungen erfolgreich waren. Das Wiederherstellen von
Ingress ändert das Routing, nicht Anwendungsprozesse oder Daten. Der
Wartungsmodus bleibt über Daemon-Neustarts hinweg bis zu einer expliziten
Veröffentlichung oder Wiederherstellung bestehen.

## Console-Zugriff und interaktives SSH {#console-access-and-interactive-ssh}

`omnitron access` und `omnitron terminal` nutzen dieselben Dienste und Richtlinien wie Console.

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

Informationen zu Passworteingabe, Konto-Paginierung und atomaren Rollenänderungen finden Sie unter [Console-Zugriff](./access.md). Informationen zu unabhängig verifizierten Host-Pins, Sitzungsbesitz und Trennen über `Ctrl+]` finden Sie unter [SSH-Workspace](./terminal.md).

| Befehl | Ergebnis |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signiert die geprüfte Registrierung auf dem Offline-Inbetriebnahme-Host. Geben Sie `--key-file` und `--output` an, um die öffentlich signierte Registrierung zu schreiben. [Owner-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effektive RPC-Berechtigungen vom laufenden Daemon |
| `omnitron access users` | Sicheres Kontoverzeichnis mit Fortsetzungs-Cursor |
| `omnitron access create` | Erstellt ein Konto mit einem Passwort aus einer verdeckten Eingabeaufforderung oder stdin |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Sitzungswiderruf |
| `omnitron access revoke` | Widerruft die Sitzungen eines Kontos |
| `omnitron node ssh-key` | Prüft einen Host-Fingerabdruck oder vertraut ihm explizit |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Listet Sitzungen im Besitz dieses Aufrufers auf |
| `omnitron terminal close` | Schließt ein eigenes Terminal |

## Datei-Workspace {#file-workspace}

`omnitron files` nutzt denselben auditierten Dateidienst wie Console. Zu den Befehlen gehören `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden eine beobachtete `--version`. Für ein einzelnes Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner aus; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Informationen zu Flags, Beispielen, Besitzrechten, Limits und Wiederherstellung finden Sie unter [Datei-Workspace](./files.md).

Das Stack-Stop-/Status-JSON enthält ein dauerhaftes `stopOperation` mit
Bestätigung pro Node. Eine verlorene Antwort gilt als unbestätigt, und die CLI
wird mit Fehler beendet, bis jeder erforderliche Node den Stopp bestätigt.
Informationen zu Wiederholungsversuchen, bestehenden Zuweisungs-Bindings und
Upgrade-Voraussetzungen finden Sie unter [Bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — welche Aufgaben jede Komponente übernimmt
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich bewirken
- [Dienste-Referenz](./services-reference.md) — die RPC-Schnittstelle, auf die jeder
  CLI-Befehl abzielt
- [Console](./console.md) — das GUI-Äquivalent
