---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Schlagen Sie Befehle nach Aufgabe nach, prüfen Sie, was eine Überprüfung autorisiert, und finden Sie das passende Operator-Handbuch."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "34a13716b7d844b9"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist die zentrale Einzel-Binärdatei. Verwaltungsbefehle nutzen Netron RPC
über `~/.omnitron/daemon.sock`. Lokale Build-, Konfigurations- und Migrationsbefehle
werden direkt im CLI-Prozess ausgeführt; Anwendungsmigrationen können auch ohne einen
laufenden Daemon ausgeführt werden.

Verwenden Sie `omnitron <group> <command> --help`, um die Optionen Ihrer Installation zu prüfen. Diese Seite orientiert sich an der [Quellrevision im API-Index](../reference/api-index.mdx). Einige Befehle erfordern einen neueren Controller als den in einem veröffentlichten Paket.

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
| Wurde der gesamte Node aktualisiert? | Vergleichen Sie Paket und Git-Commit in jeder Backend-, Owner- und Guardian-Zeile. Eine Backend-Übergabe kann dazu führen, dass die anderen Rollen noch auf einem früheren Build laufen. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung und die Owner-Epoche, bevor Sie den Prozessstatus interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse enthalten. Vergrößern Sie Ihr Terminal und lesen Sie die eingerückten Prozesszeilen für Namen, Zustände und PIDs. Ein Bindestrich bedeutet, dass für diese Zeile keine PID angegeben wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` zur Bestätigung von Health und Release. Ein Online-Prozess kann noch auf eine Abhängigkeit warten. |

Ältere Peers lassen möglicherweise eine Version oder Kindprozesse weg. Behandeln Sie `not reported` als fehlenden Nachweis. Für die Automatisierung rufen Sie `omnitron --json remote status edge` auf und prüfen die zurückgegebenen Rollen und Anwendungsgenerationen.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage aus und geben Sie die Namen aus `omnitron stack list` ein. Dieser
Builder formatiert ausschließlich schreibgeschützte Befehle. Die Namen verbleiben in Ihrem Browser.
Führen Sie den erzeugten Befehl selbst gegen den gewünschten Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie anschließend auf zwei fehlerfreie Beobachtungen
derselben Prozesse. Ändern Sie `reports` und `dev` entsprechend Ihrem Projekt und Stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Zwischen den Beobachtungen kann ein Ersatzprozess online gehen.
Die CLI prüft die Generation, PID und den Neustart-Zähler jedes Prozesses sowie
die Release-, Start- und Infrastrukturnachweise. Ein Identitätswechsel
startet ein neues Beobachtungspaar. Ein Timeout lässt den Stack unberührt.

Wenn eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management),
bevor Sie sich für einen Start entscheiden. Vergleichen Sie bei einem Remote-Transfer den Vorgang
mit dem [Deployment-Protokoll](#trace-a-deployment). Sie können denselben Umfang auch
[in der Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Umgebungsvariable                | Wirkung                                                      |
| ----------------------------------------- | ------------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Maschinenlesbares JSON; unterdrückt Spinner und Formatierung |
| `--version`                               | CLI-Version ausgeben                                         |
| `--help`                                  | Befehlsbezogene Hilfe                                        |

Befehle, die `--json` unterstützen, geben genau ein Ergebnis `{ "ok": true, "data": ... }`
über stdout aus; Fehler verwenden `{ "ok": false, "error": ... }` über stderr. Die Maschinenausgabe
ist ein expliziter Aktionsvertrag. Nicht unterstützte Befehle weisen das Flag **vor dem
Laden oder Ausführen ihrer Aktion** mit Exit-Code `2`, dem Code
`JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"` zurück; sie führen den Vorgang nicht erst aus,
um sich danach über die Ausgabe zu beschweren. Dies gilt ebenso für
`OMNITRON_OUTPUT=json`, verschachtelte Befehle und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet
`JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Der zugehörige Vorgang wurde möglicherweise
bereits abgeschlossen: Prüfen Sie den Zustand, bevor Sie es erneut versuchen. Endliche Befehle validieren ihre Ausgabe
und leeren stdout sowie stderr vor dem Beenden, sodass große Log-Exporte vollständig bleiben,
wenn sie in einen anderen Prozess weitergeleitet werden. Prüfen Sie sowohl das JSON-Ergebnis als auch den Exit-Status.

## Befehlsindex {#command-index}

| Gruppe | Befehle |
| ----- | -------- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Austausch** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokale Runtime-Updates** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **OS-Überwachung** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Controller-Builds & Releases** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Release-Zulassung** | `stack check-release <project> <stack> <id>` |
| **Entwicklungs-SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologie** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **App-Lebenszyklus & Watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Information & System** | `list` (Alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoring** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Skalierung** | `scale` |
| **Diagnose** | `doctor`, `inspect`, `exec`, `env` |
| **Datenbankschema** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flotte** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux-Systemauslieferung](./cluster.md#linux-system-delivery), [Gateway-Staging](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infrastruktur & Ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipelines** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Backup** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodes** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Zugriff & Dateien** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Wissensbasis** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topologie-Arbeitsbereich {#topology-workspace}

`omnitron topology refresh <project> [stack]` erfasst Bootstrap-Abhängigkeitsdeklarationen
explizit in privatem SQLite, ohne Anwendungen zu starten. Der Befehl erfordert Admin-Rechte,
verwendet begrenzte separate Leseprozesse und gibt Fehler pro Anwendung zurück, während
die letzten erfolgreichen Metadaten erhalten bleiben. Lesezugriffe auf den Graphen bleiben für Viewer verfügbar.
Führen Sie nach Neu-Builds von Anwendungen oder Abhängigkeiten eine Aktualisierung durch; prüfen Sie Quell-/Erfassungszeiten und
Abdeckungswarnungen mit `project topology` oder `topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um die
Deklarationen eines vorbereiteten Kandidaten für einen eigenständig verwalteten lokalen Stack auszulesen.
Die Administration kann sie erfassen, während das vorherige Release noch läuft. Siehe
[lokale Release-Vorbereitung](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte und beobachtete
Platzierung aus. `export` schreibt portables JSON; `draft <project> <stack> <file>` speichert einen
revisionsgeschützten Entwurf; `plan` validiert ihn; `apply <project> <stack> <plan-id>`
akzeptiert dieses Ziel. Die Übernahme ändert weder die ausführbare Konfiguration noch führt sie eine
Migration aus. Siehe [Topologieprüfung, Berechtigungen und Limits](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig `omnitron.migrations.ts`.
`--config` wählt eine Konfiguration aus; `--daemon` wählt explizit die
Daemon-Datenbank aus. `up --dry-run` zeigt eine Vorschau, `up --to NAME` wählt ein Präfix aus und
`down --steps N` macht ein Suffix rückgängig. `verify` beendet sich mit Exit-Code 2, wenn die Integrität
unbekannt ist oder nicht übereinstimmt. Direkte `up`- und `down`-Aufrufe erfordern eine Standalone-Installation. Für eine Schemaänderung eines geclusterten Controllers verwenden Sie den geprüften Backend-Schema-Workflow. Siehe [Migrationskonfiguration und Wiederherstellung](./migrations.md).

## Backend-Austausch {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon die residente Ausführung unterstützt. `backend upgrade <sealed-dist> --check` validiert ein Kandidaten- und ein Rollback-Artefakt. Ohne `--check` ersetzt es nur ein Backend im Resident-Modus. `backend abort <checkpoint>` bricht die Vorbereitung vor der Stilllegung ab; `backend recover <checkpoint>` verweigert das Verdrängen eines nicht zugehörigen aktiven Backends und kann einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde. Übergeben Sie `--check` (`omnitron --json backend recover <checkpoint> --check`) für eine schreibgeschützte Prüfung einer unterbrochenen Aktivierung, solange die öffentliche Backend-API nicht verfügbar ist; `--check` gewährt niemals Kontrolle, schreibt keine Quittungen und startet kein Backend. Bei einer verwalteten macOS-Benutzerinstallation, deren wiederhergestellte vorbereitete Quelle ein Bereitschaftszertifikat veröffentlicht hat und dann unter einem `unconfirmed`-Hold beendet wurde, führen Sie `omnitron --json backend recover --certified-source --check` aus, um den zertifizierten Datensatz zu prüfen, sowie `omnitron --json backend recover --certified-source --review <sha256>`, um die Fortsetzung desselben Releases zu autorisieren, ohne dies mit einem Checkpoint-Argument oder anderen Wiederherstellungs-Flags zu kombinieren. Die Übergabe von `--review` zusammen mit einem positionalen Checkpoint wird abgelehnt, damit eine Prüfung nicht versehentlich eine Wiederherstellung ausführt.

`omnitron backend install <sealed-runtime>` kopiert ein verifiziertes Release ohne Aktivierung in den dauerhaften Speicher. `omnitron backend installation --json` meldet die zugehörige Startauswahl sowie eine unvollständige Aktivierung. `omnitron backend select <sha256>` wählt ein installiertes Release nur dann aus, wenn das Backend und der Execution Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dieser Befehl bestätigt die Auswahl nach Erreichen der Bereitschaft und bewahrt das Rollback auf. Der stabile Launcher ist `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI und behält dabei den separaten Management-Bootstrap für die Wiederherstellung bei. Falls ein vorheriges Update den Launcher auf einem älteren Release belassen hat, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dies verifiziert die ausgewählte installierte Runtime und aktualisiert den Launcher atomar unter der Installationssperre. Dabei wird weder ein anderes Backend ausgewählt noch werden Dienste oder Anwendungen neu gestartet, und eine unvollständige Aktivierung wird abgelehnt. Routinemäßige Hilfe- und Versionsaufrufe lesen die private Auswahl, ohne die vollständige Zulassung der Backend-Artefakte zu wiederholen; Backend-Starts und Übergänge verifizieren weiterhin die gesamte versiegelte Runtime.

Bevor Sie einen Neustart des Owners planen, installieren Sie den Kandidaten und führen Sie anschließend dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check
```

Das Ergebnis identifiziert das aktuelle und das vorgeschlagene Release sowie den Migrationsumfang. Sie können diese Prüfung ausführen, während Anwendungen online sind. Die Auswahl wiederholt die Prüfungen unter der Installationssperre, nachdem Backend und Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht seine vollständige SQLite-Migrationsregistrierung in beiden Releases. Controller, eingebundene Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Registrierungen. Geänderte Worker-Migrationen erfordern einen separaten Datenübergang. Eine erfolgreiche Cold-Selection-Prüfung belegt keine Kompatibilität mit einem aktiven Owner. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Eine Warm-Backend-Prüfung erfordert `backendHandoffReviewProtocol: 1` auf dem Controller und dem Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften Controller, den Konfigurations-Digest und die genauen Backup-Versuche. Die Anwendung kann nur diese eigenen Versuche über ihre Journal-Revisionen abbrechen. Der Kandidat validiert vor der Stilllegung weiterhin den eingefrorenen Checkpoint; die Prüfung veröffentlicht kein Wiederherstellungszertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang. Ein eigenständiges Upgrade holt in demselben Befehl eine frische Zulassung ein; ein separates `--check` ist eine Inspektion, keine dauerhafte Freigabe. Fleet- und Local-Sync-Pläne behalten ihre geprüfte Autorisierung über Aufrufe hinweg.

Für unterstützte unabhängige Dienste zeichnet `omnitron backend guardian prepare <sealed-runtime>` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan>` wendet ihn an oder setzt ihn fort, während der Execution Owner und die Anwendungsprozesse erhalten bleiben. Das bestehende Backend-Release wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank und speichert einen Plan für explizit geprüfte kompatible Erweiterungen. `omnitron backend schema apply <plan>` wendet ihn an oder setzt ihn unter der gemeinsamen Migrationssperre fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie die exakte Datenbankhistorie. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder Rollback zwischen seinen beiden versiegelten Releases. Legacy-Brücken, geänderte Definitionen, fremde Datenbanken und lokale Node-Schemaübergänge werden abgelehnt.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine Cold Selection nach einer bereits angewendeten Master-Erweiterung zu. Der Befehl prüft die privat veröffentlichte Quittung, die ursprünglichen versiegelten Releases, die tatsächliche Datenbank sowie die vollständige Migrationshistorie. Ein späterer Kandidat muss exakt denselben Master- und Node-Migrationsbaum wie das Ziel des Plans aufweisen. Der Befehl inspiziert lediglich die Datenbank; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Für die eigentliche Auswahl müssen Backend und Owner weiterhin gestoppt sein. `--check` führt außerdem die reguläre Infrastrukturprüfung durch und kann ablehnen, solange ein anderer Vorgang noch ungelöst ist.

Verwenden Sie für `backend upgrade --check` die CLI des Kandidaten. Diese prüft vor dem Draining oder Delegieren die deklarierten Lifecycle-Verträge des Owners; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, wenn das Backend diese meldet.

### Wiederherstellung nach einem Absturz des Execution Owners {#recover-after-an-execution-owner-crash}

Ein unsauberes Beenden des Owners kann Anwendungsprozesse am Leben lassen. Ein neuer Owner kann deren native Prozess-Handles nicht übernehmen, und der reguläre Start lehnt eine unsaubere Quittung aus demselben Boot-Vorgang ab. Sichern Sie die Absturznachweise und bereiten Sie ein Node-spezifisches Draining und Rollback vor, bevor Sie überlebende Anwendungen stoppen.

Unter macOS mit launchd oder unter Linux mit systemd-Systemdiensten versiegelt `omnitron backend owner-reconcile prepare <worker-pids>` einen privaten Wiederherstellungsplan. Geben Sie jede vor dem Absturz aufgezeichnete Anwendungs-, Worker- und Nachkommen-PID als kommagetrennte Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslebensdauern, den Host-Boot, konfigurierte Dienste, das Controller-Journal und die unsaubere Owner-Quittung. Linux zeichnet zusätzlich die konfigurierten cgroups auf; macOS erfasst die launchd-Domain, die native Boot-Sitzung, beobachtete Nachkommen sowie deren beibehaltene Prozessgruppen. Der Befehl schreibt ausschließlich private Plan- und Siegeldatensätze; er öffnet weder SQLite noch stoppt er Dienste oder sendet Signale an Anwendungen. Geänderte oder ältere unversiegelte Pläne erfordern eine erneute Vorbereitung.

Nach dem separat genehmigten Draining erfordert `omnitron backend owner-reconcile acknowledge <absolute-plan>`, dass die alten Owner-Identitäten beendet sind, beide konfigurierten Dienste gestoppt sind, beobachtete Eigentümergruppen leer sind, jede aufgezeichnete Lebensdauer erloschen ist und keine Execution-Sockets mehr im Kernel vorhanden sind. Unbekannte oder unvollständige Beobachtungen sowie Änderungen an Konfiguration, Journal, Boot-Sitzung oder Plan verhindern die Wiederherstellung. Nur ein nachweislich verwaister Owner-Socket darf entfernt werden. Die ursprüngliche unsaubere Quittung wird archiviert; sie wird niemals geändert, um ein sauberes Herunterfahren vorzutäuschen.

Unter macOS deckt dieser Nachweis die angegebenen Identitäten, beobachteten Nachkommen und beibehaltenen Prozessgruppen ab. Reguläre launchd-Benutzer verfügen über keine zu cgroups gleichwertige Eingrenzung: Ein bereits abgekoppelter und neu zugeordneter (reparented) Prozess, der nie in dieser Kohorte aufgezeichnet wurde, lässt sich nicht zuverlässig auffinden. Beziehen Sie unabhängig aufgezeichnete Nachkommen ein und prüfen Sie das Draining; werten Sie eine leere Suche nach Prozessnamen nicht als Beleg. Die nativen Beobachtungen mittels `ps`, `launchctl`, `sysctl` und `lsof` müssen allesamt erfolgreich sein.

Die macOS-Boot-Grenze verwendet `kern.bootsessionuuid`, das auch bei der Prüfung der Prozesslebensdauer genutzt wird. Historischer `kern.boottime`-Text kann abweichen, während derselbe Kernel weiterläuft; ein geänderter Zeitstempel beweist niemals einen Neustart. Eine unsaubere Legacy-Quittung erfordert auch dann einen expliziten Abgleich, wenn sich ihr Text unterscheidet. Ein neuer Plan bindet die aktuelle UUID und bewahrt gleichzeitig die vollständige ursprüngliche Quittung samt ihrem Hash. Alte Pläne, die auf Boot-Zeit-Text basieren, müssen neu vorbereitet werden. Wirklich saubere Legacy-Quittungen bleiben für einen normalen Start berechtigt. Veraltete oder fehlerhaft formatierte Log-Writer-Identitäten bleiben unbestätigt, solange ihre PID lebt; Diagnosen erläutern die Unsicherheit, und die Wiederherstellung wird erst fortgesetzt, nachdem der native Prozesstod festgestellt wurde.

Ein kompatibler Ersatz-Owner verbraucht die Bestätigung einmalig unter einer Kernel-Sperre, bevor Anwendungen gestartet werden. Linux verwendet `flock`; macOS verwendet natives `lockf`. Node behält den gesperrten Dateideskriptor nach Beendigung des Helfers bei; der Tod des Prozesses gibt ihn frei, ohne eine Lock-Datei zu löschen oder einer veralteten PID zu vertrauen. Ein dauerhafter Verbrauchsdatensatz verhindert zudem eine erneute Ausführung, falls die abschließende Veröffentlichung der Bestätigung fehlschlägt. Diese privaten Datensätze schützen vor versehentlichen Race-Conditions und unterbrochener Wiederherstellung; sie sind keine Attestierungen gegen einen anderen Prozess mit derselben Dateisystem-UID.

Ein fehlgeschlagener Start erfordert einen neuen Plan und frische native Nachweise. Eine ältere Runtime ohne diesen Wiederherstellungsvertrag kann erst wiederhergestellt werden, nachdem ein Ersatz ein wirklich sauberes Herunterfahren abgeschlossen hat. Versprechen Sie nach einem weiteren Owner-Absturz kein bedingungsloses Rollback auf eine alte Binärdatei. Eine automatische Übernahme verwaister Prozesse ist nicht implementiert.

Siehe [Anforderungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` ist für die Verifizierung nativer Artefakte zuständig. `omnitron runtime update` steuert einen geprüften Übergang der lokalen Überwachung, der Console und der erfassten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Überprüft die versiegelten Dateien, Links, Ausführungsbits und die Host-Kompatibilität, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Installiert den verifizierten Kandidaten und erfasst die aktuelle Installation, die Stack-Auswahl, die Infrastruktur sowie den Wiederherstellungsplan |
| `omnitron runtime update apply <digest>` | Prüft genau diesen SHA-256-Plan erneut und wendet ihn einmalig an |
| `omnitron runtime update status [digest]` | Liest die dauerhafte Quittung offline aus. Wird ein Digest angegeben, wird zusätzlich der installierte Kandidat geprüft. |
| `omnitron runtime update reconcile <digest>` | Akzeptiert einen vollständig beobachteten aktiven Kandidaten, ohne eine Operation zu stoppen, zu starten oder erneut abzuspielen |
| `omnitron runtime update recover <digest>` | Gibt eine unterbrochene Zulassung vor dem Herunterfahren frei oder stellt die vorherige Installation nach einem Prozessübergang wieder her und prüft sie |
| `omnitron runtime update reserve <directory>` | Registriert vor dem Build einen temporären Build-Arbeitsbereich unter der lokalen Bereinigungssperre |
| `omnitron runtime update discard <directory>` | Gibt einen registrierten temporären Build-Arbeitsbereich frei und entfernt ihn, sobald er nicht mehr benötigt wird |

Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` durch Zeilenumbruch getrennte Fortschrittsereignisse auf stderr auszugeben. Bei unverändertem Entwicklungsumfang in einem sauberen Omnitron-Checkout prüft `pnpm exec xec update local-auto --status` die aktuelle Quittung, und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` zeigt eine Vorschau für den nächsten qualifizierten Commit an oder wendet ihn über `local-sync` an.

Um den Fortschritt während eines lokalen Updates abzurufen, führen Sie `omnitron runtime update status` aus. Agents können `omnitron --json runtime update status --journal` verwenden, um die Quittung selbst dann auszulesen, wenn der Daemon beendet oder der Kandidat nicht verfügbar ist. `receipt.phaseEnteredAt` protokolliert den ersten Zeitpunkt, zu dem der Updater die jeweilige Phase betreten hat. Für einen verifizierten Pfad zur ausführbaren Datei rufen Sie `omnitron --json runtime update status <digest>` auf.

Führen Sie Xec in einem sauberen Omnitron-Checkout aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Prüfen Sie vor der Anwendung den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Einschränkungen bei der Wiederherstellung. `pnpm exec xec update local-sync --review <digest>` führt den Übergang durch und startet die aufgeführten Anwendungen gegebenenfalls neu. Prüfen Sie nach einer unterbrochenen Antwort `pnpm exec xec update local-sync --status`; wiederholen Sie keine unsichere Operation. Wenn der Kandidat den geprüften Zustand bereits bereitstellt, verwenden Sie `pnpm exec xec update local-sync --review <digest> --reconcile`. Für die Wiederherstellung verwenden Sie `pnpm exec xec update local-sync --review <digest> --rollback`. Das Cache-Verzeichnis darf nur für den aktuellen Benutzer zugänglich sein. Xec verwendet eine verifizierte Runtime für denselben Commit und denselben nativen Node-Producer wieder; ein geänderter Checkout erfordert eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es zudem den abgeschlossenen lokalen Release-Build für genau diesen Commit, diese Plattform, Architektur und Node-Version. Die Bytes werden vor der Verwendung lokal verifiziert – ohne einen weiteren Build, eine Archivkopie oder eine CI-Anfrage. Ein ungültiges ausgewähltes Artefakt lässt die Verifizierung fehlschlagen, anstatt stillschweigend auf einen anderen Build zurückzufallen. Durch die Vorbereitung wird die Runtime noch nicht aktiviert.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen Dateisystem-Nachweis ihres verifizierten Ziels bei. Bei der Wiederverwendung werden Identität, Berechtigungen, Eigentümerschaft und Änderungszeit jedes Eintrags geprüft, ohne dieselben Inhalte erneut zu lesen. Eine geänderte Datei, ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig; auch das Wiederherstellen der alten Bytes kann ihn nicht wiederbeleben. Ein neuer Prozess oder eine separate Kopie verifiziert unabhängig. Ein serialisierter Pfad und ein SHA-256-Hash berechtigen niemals dazu, die Verifizierung zu überspringen.

Bei der Paketierung werden bis zu vier unabhängige Pakete gemeinsam kopiert. Bei der Installation werden bis zu 16 reguläre Dateien gemeinsam auf den Datenträger geschrieben (Flush), gefolgt von Verzeichnissen nach ihren untergeordneten Einträgen. Jede Phase wartet auf ihre zugelassene I/O, bevor sie einen Fehler zurückgibt, und die Installation wird erst nach erfolgreicher Verifizierung und Dauerhaftigkeit veröffentlicht. Diese Grenzen reduzieren serielle Arbeit, ohne die Zulassung für Backups, den Live-Zustand oder Rollbacks zu verändern.

In Omnitron-Repository-Builds, die `1ffcb13c` enthalten, gibt `local-stage` die Installationsquittung zurück, sobald die versiegelte Runtime installiert ist. `local-sync` gibt den vorbereiteten Plan zur Prüfung zurück. Ein separater Prozess gibt das temporäre Build-Verzeichnis wieder frei. Behalten Sie bei der Prüfung der Bereinigung dasselbe `OMNITRON_DEV_CACHE` bei.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jeden registrierten Arbeitsbereich, seinen letzten Entfernungsversuch und etwaige Fehler anzuzeigen. Nach einer Unterbrechung führen Sie `pnpm exec xec update local-cleanup` aus, um fortzufahren. Der Worker prüft vor dem Entfernen die Identität des Verzeichnisses sowie die Build-Sperre. Die installierte Runtime und die Update-Quittung bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung arbeitet im Hinblick auf laufende Vorgänge schreibgeschützt. Ihr Plan benennt genau die lokal eigenen Backup-Versuche, die beim Anwenden des Updates abgebrochen werden dürfen. Wiederherstellungen (Restores), unbekannte Ergebnisse und Operationen ohne bestätigte lokale Eigentümerschaft blockieren die Zulassung weiterhin; sie werden niemals als erfolgreicher Abbruch behandelt.

Der Gesundheitszustand (Health) der vorbereiteten Anwendung bleibt bis zur abschließenden Verifizierung die Untergrenze für die Abnahme. Bei `apply` wird ein schlechterer Zustand vor der Zulassung oder vor Prozessänderungen abgelehnt; der geprüfte Plan wird nicht durch eine schwächere Ausgangsbasis ersetzt. Eine reine Verbesserung erhält den Digest. Andere Änderungen, einschließlich Anwendungsgeneration, Konfiguration, Rollen und Infrastruktur, erfordern weiterhin die bestehenden Prüfungen. Dadurch wird eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe [Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest. Beim Vergleich seiner Neustart-Absicht werden lediglich die Projekt-Zeitstempel `loadedAt` ausgeschlossen, sodass das erneute Laden identischer Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung, Release-Auswahl sowie Owner-/Inventar-Identitäten bleiben gebunden.

Die endgültige Abnahme überwacht Rollen, Anwendungen, Health, Source-Watches, beibehaltene Startdefinitionen, die Console und native Container unter einer gemeinsamen Frist von 15 Minuten. Eine explizit ausstehende Start- oder Bereitschaftsbeobachtung kann sich innerhalb dieses Zeitbudgets stabilisieren. Eine geänderte Absicht oder fremde Eigentümerschaft führt sofort zur Ablehnung. Ein verlorener Lesevorgang oder eine abgelaufene Beobachtung protokolliert `recovery-required`, ohne einen möglicherweise gesunden Kandidaten automatisch außer Betrieb zu nehmen. Prüfen Sie die Quittung und gleichen Sie den vollständigen aktiven Zustand ab (Reconcile), oder fordern Sie eine Wiederherstellung an; keine der beiden Operationen wiederholt einen unsicheren Start.

Eine mit `af43c7e3` gebaute CLI meldet das abgelaufene Zeitbudget in `details.timeoutMs`. Wenn ein Subsystem eine ausstehende Beobachtung geliefert hat, gibt `details.lastObservation` deren Phase, Grund sowie eine etwaige gemeldete PID an. Derselbe Grund erscheint in `receipt.error`, wenn Sie das Update offline prüfen. Eine `console`-Beobachtung kann eine ausstehende Console-Veröffentlichung identifizieren. Eine `applications`-Beobachtung kann die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Beim Anwenden des geprüften Digests wird zunächst `draining` protokolliert. In Builds, die `d52ccdde` enthalten, weist ein Plan mit `consolePublication` den neuen nginx-Container zu, während die aktuelle Console und die Anwendungen noch aktiv bedienen. Seine native ID, der Port, die Konfiguration und der eingehängte Build müssen mit dem Plan übereinstimmen. Die Quittung hält in `consoleAllocation.target` fest, wann die Zuweisung begonnen und abgeschlossen wurde. Sobald die alte Console ihre Adresse freigibt, startet der Controller genau diesen Container und liest seinen Build-Stempel über HTTP aus. Eine verlorene Docker-Antwort wird mit der protokollierten ID abgeglichen.

Auf einer macOS-Instanz mit `d52ccdde` kann launchd das Stoppen des Dienstes abschließen, während sein ursprünglicher nginx-Container noch den Console-Namen und -Port belegt. In diesem Fall meldet das Update `The canonical Console belongs to another allocation` und hält den Anwendungsstart zurück. Derselbe Fehler kann auf diesem Build die Wiederherstellung blockieren. Prüfen Sie die ursprüngliche ID in `plan.consolePublication.containerId`, die Zuweisungsquittung und den über HTTP ausgelieferten Build, bevor Sie eine betreiberunterstützte Wiederherstellung anstoßen. Belassen Sie den vorhandenen Container und seine Konfiguration unverändert, bis die aktive Identität eindeutig festgestellt wurde.

Der mit `d1068168` gebaute Koordinator prüft nach dem überwachten Herunterfahren, welcher Container den öffentlichen Namen hält. Er gibt den geprüften Vorgänger anhand seiner vollständigen Docker-ID frei, bevor er den ausgewählten Controller startet. Falls Docker die Antwort verliert, beobachtet die Wiederherstellung diese ID anhand derselben Stilllegungsquittung. Ein anderer Container unter dem öffentlichen Namen blockiert die Operation. Das erneute Prüfen einer bereiten Zuweisung behält den Zeitpunkt bei, zu dem sie erstmals bereit wurde.

Bei der Zulassung pausiert der Controller neue Backups und kann die im Plan aufgeführten unabgeschlossenen Versuche abbrechen. Ein bereits abgeschlossener Versuch wird beobachtet, ohne ihn erneut abzuspielen. Der Controller verlangt anschließend ein aktuelles Wiederherstellungszertifikat und eine unveränderte Neustart-Absicht, bevor er einen Prozess stoppt. Ein neuer Backup-Versuch oder eine geänderte aktive Revision erfordert eine neue Prüfung. Der aktive Controller kündigt für diesen Zulassungsvertrag `runtimeRestartAdmissionProtocol: 1` an.

Die Pause überdauert den Austausch des Backends: Der neue Controller liest dieselbe native Update-Quittung, bevor er Zeitpläne wiederherstellt und Backup-Auswirkungen zulässt. Gespeicherte Zeitpläne laufen weiter, nachdem `accepted`, `rolled-back` oder `aborted` persistiert wurde – selbst wenn die CLI-Antwort verloren ging. Solange die Pause aktiv ist, prüft ein einzelner bereichsbezogener Observer die Quittung nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und überschreibt niemals die Zeitpläne des Betreibers. `omnitron backup schedules` meldet die Pause; das JSON-Feld `admission` enthält den Update-Digest bzw. die Update-Phase oder den Grund `unconfirmed`, falls der Nachweis fehlt oder ungültig ist.

Schlägt die Zulassung vor dem Herunterfahren fehl, hebt das Update seine eigene Pause auf und protokolliert `aborted`; Anwendungen laufen ohne Rollback-Neustart weiter. Eine verlorene Freigabebestätigung hinterlässt `draining` in der Quittung. Die Wiederherstellung dieser Phase gibt lediglich die Zulassung desselben Plans frei, ohne Anwendungen zu stoppen oder wiederherzustellen. `omnitron backend status` meldet weiterhin alle Aktivitäten und Wiederherstellungsblocker.

Das Rollback-Backend muss ebenfalls den geprüften Stack-Start unterstützen, es sei denn, jeder Stack verfügt bereits über exakt die gespeicherte Prüfung zur Infrastrukturerhaltung. Die Installation eines neuen Kandidaten fügt diese Fähigkeit der vorherigen Runtime nicht hinzu. Prüfen Sie bei einer älteren Installation zunächst einen reinen Backend-Übergang mit `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Nachdem dieser Übergang geprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor. Der reine Backend-Schritt erhält den Owner und die Anwendungen; der anschließende lokale Plan deckt deren Neustart ab und behält das aktualisierte Backend für den Owner-Rollback bei. Umfang und Wiederherstellungsvertrag finden Sie unter [Backend-Übergabe](./backend-handoff.md).

Programmatische Verifizierer importieren `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` oder `runtimeDigestRecord` aus `@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` gibt eine `assertUnchanged()`-Prüfung für einen verifizierten Dateisystem-Snapshot (`RuntimeArtifact`) zurück. Ein geänderter Snapshot macht den Nachweis ungültig; er stellt keine dauerhafte Berechtigung zur Ausführung oder Aktivierung dar.

## Ein Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem Vorgang ab, den Sie verfolgen. Eine abgeschlossene Übertragung bestätigt nur die Zustellung. Prüfen Sie den Start und den Zustand (Health) jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie die fixierten Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Inspizieren | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich der Umgebungswerte. Halten Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Wiederherstellungskopie verifizieren | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Nodes. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` verwendet den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erzeugt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Node gebunden ist. Ihr QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem fixierten Verifier und der Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie etwaige Blocker, bevor Sie etwas stoppen. |

### Eine verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Untersuchen Sie zuerst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich liest Quittungen (Receipts). Eine fehlende Antwort allein gibt keinen Aufschluss darüber, ob der Empfänger bereits gehandelt hat.

- Für ein ausgewähltes Release **bestätigen Sie die laufenden Generationen** mit `omnitron stack confirm-start <project> <stack>`. Geben Sie das ursprüngliche `--release`, den `--manifest`-Digest und die `--node-id` an. Dies prüft die laufenden Anwendungen, ohne eine weitere Kopie zu starten.
- Für einen vollständigen Stopp **bestätigen Sie den ursprünglichen Vorgang** mit `omnitron stack confirm-stop <project> <stack>`. Gleichen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Bei einem unterbrochenen lokalen Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen an, die nach dem Fehlschlagen einer Voraussetzung übersprungen wurden. Überprüfen Sie die vorgeschlagene Liste, bevor Sie `--review` angeben.

### Eine unterbrochene Installation inspizieren {#inspect-an-interrupted-installation}

Verwenden Sie bei einer unterbrochenen passiven Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspektor. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und verifizieren Sie die Host- und Neustart-Nachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder das lokale Gegenstück `omnitron service recover-stage-fence` verwenden.

`omnitron service recover-installation` prüft einen ausgefallenen Installer und dessen Lease. Ziehen Sie nur das geprüfte Lease auf der registrierten Instanz zurück. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie dessen Quittung zusammen mit dem Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt `omnitron.config.ts` automatisch im
aktuellen Arbeitsverzeichnis oder in einem übergeordneten Verzeichnis.

| Option                       | Wirkung                                                          |
| ---------------------------- | ---------------------------------------------------------------- |
| `-c, --config <path>`        | Expliziter Pfad zu `omnitron.config.ts`                          |
| `-p, --project <name>`       | Initialer Projektname (Standard: automatische Erkennung aus CWD) |
| `-f, --foreground`           | Daemon an das Terminal oder den Supervisor gebunden ausführen    |
| `--no-infra`                 | Bereitstellung der Docker-Infrastruktur überspringen             |
| `--no-watch`                 | Dateiüberwachung daemonweit deaktivieren                         |
| `--master`                   | Erster Start: als Master in einem Cluster konfigurieren          |
| `--slave [host:port]`        | Erster Start: als Slave konfigurieren; optionale Master-Adresse  |
| `--webapp` / `--no-webapp`   | Automatischen Start der Console-UI umschalten                    |

Der Start im Vordergrund übergibt die Kontrolle an den Daemon-Lebenszyklus und nicht an den Exit-Handler der CLI. Der Prozess bedient nach der Initialisierung weiterhin RPCs; Titan übernimmt das Herunterfahren. Wenn der Daemon bereits läuft, meldet ein weiteres `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon — fährt jedes verwaltete Projekt, jeden Stack und jeden
Infrastruktur-Container dieser eigenständigen Installation geordnet herunter. Unterstützt
das globale Flag `--json` und beendet sich mit einem Exit-Code ungleich null, wenn das Herunterfahren fehlschlägt oder der Daemon nicht erreichbar ist.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspiziert die Verfügbarkeit von Build-Tools, die konfigurierte Builder-Kapazität,
aktive sowie eingereihte Jobs und die Unterstützung für die Veröffentlichung im Shared-Store.
Unterstützt `--json` für CI- oder Pipeline-Gates.

### `omnitron release builds [project]` {#omnitron-release-builds}

Listet Build-Jobs des Controllers auf, optional eingeschränkt auf ein registriertes `[project]`.
Unterstützt `--json` für Agent- oder CI-Clients.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Liest einen einzelnen Build-Job anhand seiner ID aus, einschließlich seiner Gates, seines Fortschritts und des letzten Fehlers.
Übergeben Sie `--follow`, um Phasenübergänge zu beobachten, bis der Job abgeschlossen ist;
unterstützt `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Bricht einen eingereihten oder laufenden Build-Job anhand seiner ID ab, ohne Slots zu beeinträchtigen,
die von anderen Projekten belegt werden. Unterstützt `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Liest die Zulassungsentscheidung für das Deployment eines lokalen oder entfernten Stacks mit derselben
schreibgeschützten Methode wie der Deployment-Dialog der Console aus. Unterstützt `--json` und
beendet sich bei Ablehnung mit einem Exit-Code ungleich null.

| Option | Wirkung |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: prüft einen Anwendungsneustart auf demselben Owner mit beibehaltenen Containern |
| `--prepared <digest>` | Prüft eine exakte vorbereitete Ersatzquelle erneut |
| `--recovery-release <id>` | Prüft ein Rückkehr-Release, das für Schreibvorgänge auf dem migrierten Schema qualifiziert ist |
| `--recovery-run <uuid>` | Native Qualifizierungslauf-ID für das Wiederherstellungs-Release |
| `--recovery-probe <commit>` | Vollständiger Git-Commit der qualifizierten Anwendungs-Wiederherstellungsprobe |
| `--first-write` | Inspiziert überwachte Anwendungen und die Erstschreib-Zulassung für eine additive Migration |
| `--verify-run <uuid>` | Liest eine native geschlossene physische Kopie während der Erstschreib-Inspektion erneut ein |

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon über seinen Socket antwortet. Exit-Code `0` bedeutet erreichbar;
ein Wert ungleich null bedeutet, dass der Daemon gestoppt oder nicht erreichbar ist. Unterstützt `--json`.

### `omnitron kill` {#omnitron-kill}

Beendet den lokalen Daemon-Prozess zwangsweise, wenn `omnitron down` nicht reagiert. Führt
kein geordnetes Entleeren (Draining) der Anwendungen durch; überprüfen Sie anschließend laufende Prozesse
und Owner-Quittungen.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im Resident-Modus
hält der Owner die Anwendungen am Laufen, während der unabhängige Guardian das Backend
überwacht. Im Coupled-Modus besitzt der Daemon auch die Anwendungsprozesse, sodass sein
Ausfall diese unterbrechen kann. OS-Überwachung und Anwendungsüberwachung haben
getrennte Verantwortlichkeiten.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron service install` | OS-Überwachung registrieren; der Resident-Modus erfordert ein gestopptes Backend und einen gestoppten Owner |
| `omnitron service install --prepare` | Unabhängige Owner-/Backend-Dienstdefinitionen vorbereiten, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vorbereiten |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Dienstkonto veröffentlicht seinen geprüften Überwachungsdatensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Installation und Start erfordern die exakte Prüfung. |
| `omnitron service uninstall` | Den überwachten Daemon stoppen und den Dienst entfernen |
| `omnitron service status` | Ob das Betriebssystem überwacht und welchen Status es meldet |

Bei der Vorbereitung werden standardmäßig beide Rollen auf die ausgewählte versiegelte Runtime gesetzt. `--owner-runtime`
wählt einen anderen bereits installierten, verifizierten Owner anhand seines vollständigen SHA-256-Hashs aus. Dessen native
ausführbare Datei und deklarierte Fähigkeiten müssen den Anforderungen des ausgewählten Backends genügen. Installieren Sie
nach dem geprüften Herunterfahren mit demselben Owner-Hash, ausgewählten Backend-Hash und Dienst-Scope. Wiederholen Sie
`service install --prepare` im gestoppten Zustand, um andere installierte Rollen zu prüfen. Der gespeicherte Plan muss weiterhin
zu derselben Instanz, demselben Ausführungsverzeichnis, demselben Scope und denselben nativen Diensten gehören; seine validierte
private Umgebung bleibt exakt erhalten, einschließlich Secrets, die in der aktuellen Shell fehlen. Ungültige gespeicherte
Datensätze verweigern die Vorbereitung. Die Installation erzwingt eine strikte Rollenübereinstimmung unter der
Runtime-Operationssperre und erfordert gestoppte Prozesse sowie ruhende native Dienste; eine fehlende PID allein reicht
nicht aus. Sie stoppt keine Dienste, wählt keinen Fallback aus und aktualisiert die Fähigkeiten eines alten Owners nicht
automatisch. Reine Backend-Updates nutzen `backend upgrade` und behalten den aktuellen Owner bei.

| Plattform | Scope (`--scope user\|system`) | Geschriebene Dateien |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (Standard für Master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |
| Linux | `system` (Standard für Slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |

**Neustarts erfolgen ausschließlich bei Abstürzen**, sodass `up` und `down` ihre bisherige
Bedeutung behalten. Ein geordnetes `omnitron down` beendet sich mit 0 und bleibt gestoppt; ein
Absturz oder ein `SIGKILL` beendet sich abnormal und führt zu einem Neustart
(`KeepAlive={SuccessfulExit:false}` unter launchd, `Restart=on-failure`
unter systemd). Die Installation des Dienstes nimmt Ihnen `down` nicht
weg.

Im Coupled-Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die auch `omnitron up`
forkt — ein Daemon-Codepfad mit zwei Startern — und dieser Einstiegspunkt
hält eine Single-Instance-PID-Sperre, sodass sich niemals beide gleichzeitig
binden können.

## Entwicklungs-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Quellanwendung vor dem Start deren bestehende esbuild-Kontexte. Eine reparierte Paketinstallation wird auch dann neu aufgelöst, wenn sich die Quelldateien der Anwendung nicht geändert haben. CLI und RPC melden nur für bestätigt aktive Anwendungen einen Erfolg; prüfen Sie einen fehlgeschlagenen oder laufenden Startvorgang, bevor Sie es erneut versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | Bereitet den pnpm-Hook des Consumer-Workspace und das Distributions-Lockfile vor |
| `omnitron sdk dev [checkout]` | Wählt ein lokales SDK aus und überwacht es; `--stack <name>` aktiviert die Aktualisierung überwachter lokaler Anwendungen; `--reuse-only <digest>` verwendet einen verifizierten Build ohne erneutes Bauen wieder |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Baut das SDK, startet einen gestoppten lokalen Arbeitsbaum auf der geprüften Infrastruktur und setzt die Überwachung fort. Fügen Sie `--no-watch` für einen einzelnen Durchlauf hinzu. |
| `omnitron sdk status [--stack <name>]` | Überprüft Importe und zeigt die aktive Quelle an. Vergleicht bei einem Stack dessen SDK-Ausgaben und aktuelle Owner-Generationen mit den aufgezeichneten Aktualisierungsbelegen. Unterstützt globales `--json`. |
| `omnitron sdk prepare [checkout] --check` | Ermittelt, ob die nächste Entwicklungsauswahl einen Wiederherstellungs-Snapshot benötigt. Lassen Sie `--check` weg, um ihn beizubehalten, während Consumer-Anwendungen Anfragen bedienen. |
| `omnitron sdk reconcile --stack <name> --check` | Prüft einen aufgezeichneten SDK-Start gegen den Owner. Lassen Sie `--check` weg, um einen quittierten Start zu bestätigen. |
| `omnitron sdk adopt --stack <name> --check` | Prüft aktuelle Dateien bei gestoppten Consumer-Anwendungen. `--review <digest>` akzeptiert den geprüften Zustand und behält den früheren unsicheren Versuch in der Historie. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Stellt einen geprüften Frozen-Registry-SDK-Übergang mit expliziten Rollback-Artefakten wieder her oder bereitet ihn vor |
| `omnitron sdk vendored` | Stellt die committeten SDK-Archive wieder her und überprüft deren Lockfile-Integrität, installierte Dateien sowie transitive Pakete |
| `omnitron sdk recover [--stack <name>]` | Stellt beibehaltene SDK-Bytes und Abhängigkeitsbindungen ohne erneutes Bauen oder Installieren wieder her |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl gilt lokal auf dem jeweiligen Rechner.
Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl erstellt keinen Hintergrund-Watcher. Lassen Sie diesen Befehl weiterlaufen oder setzen Sie ihn nach dem Beenden fort.

`recover` erfordert einen beibehaltenen Übergang mit verifizierter Dateieigentümerschaft und gestoppten Quellanwendungen. Mit `--stack` wird zudem der benannte lokale Stack geprüft. Es verweigert das Überschreiben nicht zugehöriger Änderungen oder Ausgaben, deren Eigentümerschaft vor einem unterbrochenen Build oder einer unterbrochenen Installation nicht aufgezeichnet wurde. Die Wiederherstellung stellt Bytes und Bindings wieder her; sie startet keine Anwendungen neu und bescheinigt nicht deren Betriebsbereitschaft. Prüfen Sie `sdk status` und den geprüften Stack-Zustand, bevor Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 überprüft `sdk status` außerdem die aktuellen Turbo-Build-Eingaben, den nativen Node-Producer und die Ausgabe-Digests. Ein aktueller Build wird nur gemeldet, wenn diese mit dem gespeicherten Build-Checkpoint übereinstimmen. Geänderte Quellen oder Abhängigkeiten, ein unvollständiger Build oder ein älterer Checkpoint erfordern `sdk dev` für einen erneuten Build; eine Prüfung installiert, baut oder startet Anwendungen niemals neu.

Die SDK-Überwachung nutzt Xec Loader für die Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; Turbo-Eingaben entscheiden darüber, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Eingaben in Turbo, einschließlich Generatoren und gemeinsam genutzter Konfiguration. Nicht unterstützte oder unbegrenzte Überwachungs-Wurzelverzeichnisse führen zu einem expliziten Fehler. Atomare Speicherungen werden erkannt, Änderungen werden zusammengefasst und während eines Builds vorgenommene Bearbeitungen werden danach verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine Rebuild-Schleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein Repository mit vielen benannten Stacks. Registrieren Sie das Repository einmal; Konfigurationen in Unterverzeichnissen steuern diesem Owner Stacks bei. Siehe [Projekte und Stacks](./projects.md) für Komposition und sichere Konsolidierung.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registriert ein Repository einmalig |
| `omnitron project configuration list <project>` | Listet zugehörige Konfigurationsquellen auf |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importiert jeden Quell-Stack; optionales `--registration` behält einen älteren Namespace bei |
| `omnitron project configuration detach <project> <name>` | Stellt eine importierte Quelle als eigenständige Registrierung wieder her, ohne Anwendungen neu zu starten |
| `omnitron project topology` (optional Projekt, `--stack <name>`) | Konfigurierte Abhängigkeiten und Abdeckungswarnungen; unterstützt globales `--json` |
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
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Einen neuen Stack erstellen (`-t, --type local\|remote\|cluster`, Standard `local`; `-a, --apps` kommagetrennte Namen oder `all`, Standard `all`) |
| `omnitron stack delete <project> <stack>` | Einen Stack entfernen |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status pro App innerhalb des Stacks (und optionales Warten auf die Bestätigung eines Remote-Deployments) |
| `omnitron stack progress <project> [stack]` | Aktuellste Beobachtung eines Remote-Transfers pro Stack, Node und App, einschließlich Vorgangs-ID und ggf. Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Prüfung der Voraussetzungen und geplanten Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Administrator-Vorschau oder Bestätigung von [Beobachtungen erhaltener Container](#revalidate-local). Belässt Anwendungen im vorgefundenen gestoppten oder laufenden Zustand. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Administrator-Vorschau oder Bestätigung eines [lokalen Gateway-Lua-Reloads](#reload-local-gateway) auf einem laufenden lokalen Working-Tree-Stack mit erhaltenen Containern (`--revalidate` prüft nach einem Docker-Neustart). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Prüfen Sie nach einem Kaltstart Änderungen am lokalen Gateway, ohne Anwendungen zu starten.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Ein fehlendes Release aus dem konfigurierten Store abrufen, die Zielzulassung prüfen und Archive auf einem lokalen oder Remote-Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Den Stack starten. Ein explizit angegebenes Release wird zur dauerhaften lokalen Auswahl. Spätere Starts verwenden es wieder. |
| `omnitron stack start <project> <stack> --working-tree` | Einen gestoppten lokalen Stack aus seinem registrierten Quellverzeichnis starten und seine Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes nach einem bestätigten Cluster-Stopp fortsetzen. Teilweise und unbestätigte Ergebnisse beenden sich mit einem Exit-Code ungleich null. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Prüfen Sie jedes Ziel mit `--dry-run`. Standardmäßig werden Anwendungen und Container gestoppt, während Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um nur Anwendungen zu stoppen und Container sowie Eigentümerschaft zu erhalten. Verwenden Sie denselben Modus und Digest für die Ausführung. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details (Container, Ports) anzeigen |

Ein reiner Wartungsstopp für Anwendungen deaktiviert außerdem die automatische
Wiederaufnahme von Anwendungen und behält das ausgewählte Release bei. Ein Neustart
des Backends oder Owners startet sie nicht erneut; verwenden Sie stattdessen ein
explizites `stack start`. Beide Stopp-Modi teilen sich dieselben Berechtigungen,
Prüfungen, Execution-Fences und Belege pro Node. Ein älterer Remote-Node, der die
Beibehaltung nicht bestätigen kann, blockiert die Vorbereitung, anstatt auf einen
destruktiven Fallback zurückzugreifen. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder gesund sind, sich aber ihre beobachtete
Generation geändert hat, kann ein Administrator den Nachweis auf dem laufenden
Backend prüfen. Dies setzt einen registrierten lokalen Stack mit eigener
Infrastruktur, eine beibehaltene Zuweisung sowie eine bestehende
Preserve-Startfreigabe voraus.

```bash
omnitron --json stack revalidate sample dev
```

Vergleichen Sie Projekt, Stack, Container-IDs und Änderungen in der Vorschau.
Prüfen Sie `data.launch`, bevor Sie sich für eine Bestätigung entscheiden.

| Was hat sich geändert? | `data.launch` | Auswirkung der Bestätigung |
| --- | --- | --- |
| Die Freigabe stimmt weiterhin überein | `unchanged` | Die gespeicherte Startfreigabe bleibt aktuell. |
| Nur die native Beobachtung weicht ab | `renew` | Omnitron erneuert die Freigabe anhand dieser Beobachtung. |
| Der vorherige Start lässt sich aus den neuen Nachweisen nicht reproduzieren | `separate-review-required` | Das Monitoring erhält die neue Beobachtung. Der gespeicherte Start bleibt unverändert. |

Wenn der Start eine eigene Prüfung benötigt, untersuchen Sie ihn mit
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Übergeben Sie zur Bestätigung den exakten `data.digest` an
`omnitron stack revalidate sample dev --review <digest>`. Dabei werden die
Container erneut geprüft. Ein ausgetauschter Container oder ein geänderter Owner,
eine geänderte Konfiguration oder eine geänderte Ingress-Bindung blockiert die
Bestätigung. Keiner der beiden Schritte startet Anwendungen, stellt Container
bereit, wählt ein Release aus oder führt Migrationen aus.

### Lokales Gateway-Lua-Modul neu laden {#reload-local-gateway}

Auf einem laufenden, eigenständig verwalteten lokalen Working-Tree-Stack mit
einem erhaltenen Gateway-Container kann ein Administrator eine einzelne vorhandene
`lua/*.lua`-Datei (Modus `0644`), die zwischen zwei verschiedenen 40-stelligen
Git-Commits geändert wurde, prüfen und neu laden, ohne Anwendungen zu stoppen
oder den Container zu ersetzen.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Die Vorschau liest beide Commits aus lokalen Git-Objekten, verifiziert, dass HEAD,
der Git-Index und die live gemounteten Dateien mit `--to` übereinstimmen,
validiert die vier schreibgeschützten Gateway-Mounts (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`) und gibt `operation: "reload"`
(oder `"adopt"`, wenn ein zuvor bestätigter Reload nur noch auf den Abgleich
durch den Monitor wartet) zusammen mit einem 64-stelligen SHA-256-`digest` zurück.
Bestätigen Sie mit `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Der Reload testet die OpenResty-Konfiguration, zeichnet einen privaten Intent-Beleg
unter `~/.omnitron/gateway-reloads/<container-id>/checkout.json` auf, sendet ein
`HUP`-Signal, wartet auf Ersatz-Worker unter demselben Master-Prozess und erneuert
die gespeicherte Startfreigabe nur, wenn `launch` den Wert `renew` hat. Geht die
RPC-Bestätigung während der Freigabe verloren, beendet sich die CLI mit einem
Exit-Code ungleich null und `outcome: "unknown"` und versucht keinen automatischen
Wiederholungsversuch; prüfen Sie den Stack und führen Sie die Vorschau erneut aus,
bevor Sie weitere Maßnahmen ergreifen.

Verwenden Sie bei einem deaktivierten lokalen Stack `--retained-stop <uuid>` mit der UUID des gültigen, abgeschlossenen Stopps mit `--keep-infrastructure`. Lassen Sie `--revalidate` weg. Prüfen Sie IDs und Startzeiten aller erhaltenen Container sowie die Lua-Hashes. Ergänzen Sie zur Bestätigung `--review <digest>` bei denselben Commits und derselben Stopp-UUID. Die Anwendungen bleiben gestoppt. Der Gateway-Beleg erlaubt keine SDK- oder Datenbankmigration.

### Neustart mit erhaltener Infrastruktur {#restart-with-preserved-infrastructure}

Für ein beibehaltenes Release prüfen Sie den Preserve-Start vor der Ausführung:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Verwenden Sie nach dem geprüften Stopp den zurückgegebenen Digest für genau diesen Start:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Der Preserve-Start prüft die Release-Zulassung sowie die Nachweise der nativen
Infrastruktur erneut. Provisioning, Setup, Migrationen, statische Uploads und
die Bereitstellung der Umgebung werden übersprungen; bei einer Abweichung wird der
Start abgelehnt. Eine Änderung an der Runtime oder am Installationspfad kann den
früheren Digest ungültig machen und eine erneute Prüfung erfordern.

`stack stop --keep-infrastructure` wählt dauerhaft die Erhaltungsrichtlinie aus.
Ein einfacher Start oder Autostart kann sie nicht stillschweigend durch einen
Abgleich ersetzen. Ein explizites `--infrastructure reconcile` ist ein separat
geprüfter Vorgang für Provisioning, Setup und Migration. Informationen zur
Zuständigkeitsgrenze finden Sie unter [Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership).

Vor einem ersten Start oder nach einer Änderung an einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint unter **Stacks → Diagnose** in Console. Die JSON-Ausgabe
enthält `checkedAt`, `durationMs`, `status`, strukturierte `checks` und explizite
`deferred`-Abdeckung. Der Exit-Code `0` bedeutet, dass die Voraussetzungsprüfungen
bestanden wurden, möglicherweise mit geplanten Erstellungen oder Downloads; `1`
bedeutet, dass Blocker gefunden wurden; `2` bedeutet, dass die Nachweise unvollständig
sind oder die Anfrage fehlgeschlagen ist. Eine erfolgreiche Voraussetzungsprüfung
bescheinigt weder Datenbankmigrationen noch einen erfolgreichen Anwendungsstart.
Es werden weder Provisioning noch Migrationen ausgeführt.

Lokale Docker-Prüfungen umfassen die deklarierte Container-Eigentümerschaft,
Spezifikationsänderungen, den Health-Status, die Verfügbarkeit von Images und
Named Volumes, Bind-Mounts sowie Host-Port-Konflikte. Prüfungen auf Remote-Zielhosts
bleiben ausdrücklich unvollständig; `infra inspect` und `node check` liefern
ergänzende Nachweise. Die Projektkonfiguration entspricht der vom Daemon geladenen
Konfiguration; laden Sie sie nach dem Bearbeiten von Projektkonfigurationsdateien neu.

### Einen gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was damit festgelegt wird |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portable Deployment-Deklarationen auf dem qualifizierten Build-Rechner erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Die öffentliche Host-Konfiguration und Unit-Digests für das Release und den Empfänger lesen. |
| `omnitron host-config attest <profile>` and `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration beglaubigen und eine kurzlebige passive Installation auf dem Linux-Empfänger autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Empfänger-Tickets installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Subadressen anhand einer Wallet mithilfe gesalzener Fingerabdrücke aus der Standardeingabe prüfen. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Release und Empfänger eines gestoppten Stacks prüfen. Die Übergabe des zurückgegebenen Digests an `--review` zeichnet diese Platzierung auf (bestätigen Sie Starts mit `stack confirm-start --journal-run <ids...>`). |

Eine Platzierungsentscheidung legt das Ziel fest. Überprüfen Sie nach dem Start die Runtime-Integrität und die Anwendungsdaten. [Release-Lebenszyklus](./releases.md)

## App-Lebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellüberwachung für eine einzelne Anwendung. Verwenden Sie `omnitron watch status <app>`, um die Registrierung zu prüfen, `omnitron watch suspend <app>`, um sie bei laufendem Prozess anzuhalten, und `omnitron watch resume <app> <receipt>`, um diese Registrierung für zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren das Argument `[app]`. Ohne Angabe einer App wirken
sie auf **alle** verwalteten Apps.

`start`, `stop` und `restart` geben ausschließlich Text aus und lehnen `--json`
sowie `OMNITRON_OUTPUT=json` ab, bevor eine Aktion gestartet wird. Verwenden Sie
`omnitron list --json` für eine strukturierte Beobachtung des resultierenden
Anwendungszustands.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron start [app]` | Eine benannte App über den laufenden Daemon starten. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Die ausgewählten Anwendungen stoppen. Übergeben Sie `--force`, um einen erzwungenen Stopp anzufordern. |
| `omnitron restart [app]` | Stopp + Start |
| `omnitron reload [app]` | Eine benannte überwachte Anwendung Kindprozess für Kindprozess neu laden. Klassische Anwendungen werden neu gestartet. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie `omnitron start project/test/api` oder `omnitron stop project/test/api`, um die Anfrage auf eine Prozessgruppe zu beschränken. Eine bestehende Anwendung verwendet ihre registrierte Startdefinition, auch nach einem Neuladen des Projekts. Bei einem Kurznamen, der in zwei Stacks vorkommt, muss der Operator den vollständigen Namen auswählen. Fehlt ein registriertes Handle, akzeptieren start und restart eine Deklaration aus dem passenden Projekt und Stack. Kann ein benannter Start den Daemon nicht erreichen, beendet er sich mit einem Fehler. Der Start des Daemons mit `omnitron up` kann ebenfalls die konfigurierten Stacks starten. Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen. Diese Operationen erfordern einen reaktionsfähigen Daemon. Bestätigen Sie den beobachteten Anwendungszustand nach der Meldung eines nicht verfügbaren Daemons oder einer abgebrochenen Verbindung immer mit `omnitron list --json`, statt blind erneut zu versuchen. Verwenden Sie `omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen**
dauerhaften Anwendungsausschluss in einem aktivierten Stack. Ein späterer Stack-Start
oder eine Boot-Wiederherstellung kann diese Anwendung erneut starten. Verwenden Sie
einen erfolgreichen Stopp-Beleg nicht als Garantie dafür, dass ein Port oder eine
Workload-Identität für einen Ersatz verfügbar bleibt. `stack stop` zeichnet einen
dauerhaften Intent für den **gesamten Stack** auf; es ist kein Ersatz dafür, eine
einzelne Anwendung auszuschließen, während ihre Geschwisteranwendungen aktiv bleiben.
Der [Scoped-Owner-Vertrag](./backend-handoff.md#owner-compatibility) stellt das
Low-Level-Fence bereit, der öffentliche Lebenszyklus pro Anwendung legt diese
Garantie jedoch noch nicht offen.

## Informationen {#information}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, danach eine pro Topologie-Prozess |
| `omnitron status` | Daemon-weite Übersicht (Apps, Uptime, Leader, Infrastruktur) |
| `omnitron config [--json]` | Die aufgelöste Ecosystem-Konfiguration ausgeben |
| `omnitron init [--force]` | Ein Starter-Projekt im aktuellen Verzeichnis erstellen. Das Überschreiben einer vorhandenen Konfiguration erfordert eine Bestätigung oder explizit `--force`. |
| `omnitron init --existing --check` | Vorschau der Framework-Deklarationen und der Konfiguration für ein vorhandenes Paket oder einen vorhandenen Workspace. |
| `omnitron init --existing` | Eine leere Anwendungs- und Stack-Konfiguration für die Registrierung schreiben. |

Das Abbrechen der Überschreibabfrage mit Strg+C erhält die vorhandene Konfiguration und beendet mit Status `130`. Eine nicht-interaktive Ersetzung erfordert `--force`. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Fähigkeiten für ein neues [Starter-Projekt](./projects.md#choose-a-project) aus. Für vorhandene Workspaces folgen Sie der [Anleitung zur Registrierung](./projects.md#bring-an-existing-project).

**Lesen der untergeordneten Zeilen von `omnitron list`.** Jede eingerückte Zeile ist
ein Eintrag der Prozesstopologie der App, und zwei ihrer Spalten drücken
etwas aus, was eine einzelne Zahl nicht leisten kann.

Ein Pool-Eintrag – also einer, der `instances > 1` deklariert – führt mehrere
Prozesse aus, und die Zeile gibt eine ihrer PIDs aus, sodass sie zusätzlich
die aktuelle Live-Worker-Anzahl anzeigt: `transform (worker) ×2`. Wenn diese
Anzahl von der Deklaration in der Topologie abweicht, wird sie in Gelb als
`×1/2` dargestellt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` statt `0`, wenn nichts die Neustarts dieser Zeile zählt.
Der Supervisor führt einen Neustartzähler pro Kindprozess, und ein Pool ist kein
Supervisor-Kindprozess, sodass die ehrliche Antwort für eine Pool-Zeile lautet,
dass sie nicht erfasst wird. `0` würde „nie neu gestartet“ und „nicht gezählt“
identisch aussehen lassen.

`UPTIME` ist die Laufzeit des Prozesses, dessen PID in der Zeile ausgegeben wird –
nicht die der App. Ein Kindprozess, der vor einer Stunde unter einer App neu
gestartet wurde, die seit einer Woche läuft, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl verwendet dieselben begrenzten Collectors wie **System** in der Console. Ein benannter Node wird über das authentifizierte Mesh abgefragt. Das JSON enthält das Ziel, das Timing der Erfassung, die Vollständigkeit und den gesamten Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Collectors. Exit-Code 1 weist auf einen nicht verfügbaren, veralteten oder unvollständigen Messwert oder auf eine zu weit vorgehende Host-Uhr hin. Das JSON enthält dennoch jede erfolgreiche Messung.

Ein Stack-Start gibt sein Ergebnis ebenfalls als JSON aus. `outcome: "confirmed"` setzt voraus, dass der Stack läuft, jede gemeldete Anwendung online ist und keine Infrastruktur oder Nodes fehlen. Eine Teilantwort enthält die betroffenen Ressourcen und setzt den Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Monitoring {#monitoring}

Der residente Modus nutzt unabhängige Owner- und Backend-Guardian-Dienste. Siehe [Backend-Austausch](./backend-handoff.md#independent-os-supervision) für Vorbereitung, Crash-Recovery, Systembereich und Grenzen bei einem Ausfall des Owners.

### `omnitron logs [app]` {#omnitron-logs-app}

Logs verfolgen. Lassen Sie `[app]` weg, um das eigene Log des Daemons zu lesen.

| Option | Wirkung |
| ------ | ------ |
| `-f, --follow` | Neue Einträge streamen |
| `-n, --lines <N>` | Die letzten N Einträge anzeigen (Standard `50`) |
| `-l, --level <lvl>` | Ein Mindest-Schweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsspezifisches Level für eine exakte Übereinstimmung. |
| `-g, --grep <pattern>` | Nach regulärem Ausdruck in der Nachricht filtern |
| `--file` | Aus Logdateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--node <name-or-id>` | Replizierte Einträge von einem registrierten Remote-Node lesen; fällt niemals auf lokale Dateien zurück |

Verwenden Sie für die Produktionsdiagnose das vollständige Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet
denselben `OmnitronLogs.streamLogs`-Vertrag wie die Console. `--node` und `--file`
schließen sich gegenseitig aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe
protokolliert Quelle und Node; ein leeres Ergebnis beweist nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Interaktives Terminal-Dashboard, das Live-Status, CPU, RSS-Speicher und
Neustart-Zähler pro Prozess anzeigt. Drücken Sie `q` zum Beenden; lehnt `--json` ab.

### `omnitron health [app]` {#omnitron-health-app}

Kombinierter Daemon- und Anwendungs-Health-Bericht aus `titan-health`-Indikatoren.
Lassen Sie `[app]` für die vollständige Daemon-Zusammenfassung weg; unterstützt `--json`
und beendet mit einem Wert ungleich null, wenn der Gesamtstatus beeinträchtigt (degraded) oder fehlerhaft (unhealthy) ist.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot der aktuellen CPU-, Speicher-, Latenz- und RPC-Zähler sowie der
Bestätigung des Metrikspeichers (`storage.status`). Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--local-postgres-waits` | Aggregierte Wartezeiten und Tabellenzähler mithilfe des lokalen Control-Plane-PostgreSQL-Profils untersuchen |

### `omnitron telemetry reset` {#telemetry-reset}

Administratoren können Metriken und Betriebsprotokolle in der CLI oder der Console getrennt löschen.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Mit `--dry-run` (Standard) prüfen Administratoren den Umfang der ausgewählten Daten. `--scope` akzeptiert `metrics`, `logs` oder `both`. Das Zurücksetzen löscht diese Daten für alle Anwendungen in der PostgreSQL-Datenbank des Controllers dauerhaft, einschließlich synchronisierter Kopien. Audit-Einträge, Dateien und entfernte Datenbanken bleiben erhalten. Neue und bereits eingereihte Einträge können danach erscheinen.

Bestätigen Sie innerhalb von zwei Minuten einmal mit `--review <uuid>` in derselben Sitzung und mit demselben Bereich. Fehlt die Antwort, prüfen Sie den Beleg mit `--receipt <uuid>` und demselben Bereich. Wiederholen Sie das Zurücksetzen nicht.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft die von der Anwendung gemeldete Integrität (Health), die deklarierte Bereitschaft (Readiness) sowie die HTTP-/TCP-Verfügbarkeit.
Ein aktiver Prozess oder ein HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne
App-Namen werden jede lokale Anwendung und jede deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl der
menschenlesbare als auch der JSON-Modus werden mit Status 1 beendet, wenn eine Prüfung beeinträchtigt oder fehlerhaft ist;
die JSON-Ausgabe behält die einzelnen Prüfungen und deren Gründe bei.

### `omnitron discover` {#omnitron-discover}

Durchsucht lokale Docker-Container und registrierte SSH-Hosts über
`OmnitronDiscovery.scanAll`, um von Omnitron verwaltete Prozesse und Container
aufzudecken, die noch nicht in der Registry erfasst sind. Nützlich bei der Übernahme einer bestehenden Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Passt die Größe eines deklarierten Prozess-Pools in einer laufenden Bootstrap-Anwendung an. Der
Prozessname ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht in der Größe angepasst werden.
Die Anzahl muss eine positive sichere Ganzzahl sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinem
konfigurierten `maxInstances` (oder der deklarierten Größe, wenn kein Maximum konfiguriert ist).
Ein automatischer Pool behält seine deklarierte Anfangsgröße als Minimum bei und verwendet sein
konfiguriertes Maximum bzw. das Vierfache seiner Anfangsgröße, wenn kein Maximum angegeben ist.

Dies ändert die Runtime-Zugehörigkeit bis zum Neustart. Es schreibt die
Anwendungskonfiguration nicht um; ein Neustart stellt die deklarierte Größe wieder her, und die automatische Skalierung bleibt
aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agenten gibt
`omnitron --json scale <app> <count> --process <name>` die Anfrage,
die Beobachtung und `lifetime: "until-restart"` zurück. Wenn bei einer gesendeten Anfrage ein Timeout auftritt oder
ihr Ergebnis unbekannt ist, prüfen Sie diesen Pool vor einem erneuten Versuch.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab,
ohne die Anwendung zu verändern. Ein reines Update des Backends fügt diese Fähigkeit
einem laufenden Owner nicht hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein Durchlauf über die gesamte Installation, der Probleme samt den
Nachweisen zu ihrer Identifikation und dem Befehl zu ihrer Behebung meldet.

Er liest die Datenbank direkt statt über den Daemon,
da ein Daemon, dessen Schema verloren gegangen ist, RPCs weiterhin
problemlos beantwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus dem er
stammt; daher entspricht diese Tabelle derselben Liste, die auch die Ausgabe verwendet:

| Bereich | Was geprüft wird |
| ---- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell, ob er kürzlich neu gestartet wurde, ob er Metriken aggregiert |
| `app` | Verwaltete Apps und ihre Unterprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie antworten |
| `disk` | Freier Speicherplatz im Instanz-Dateisystem sowie der Zustand von Linux-RAID oder NVMe. [Speicherwarnung untersuchen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, ihr Zustand, ihre veröffentlichten Ports und vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen und eine Tabelle, die aufgebläht (bloated) statt nur groß ist |
| `build` | Quelldateien, die neuer als ihre Build-Ausgabe sind, nie gebaute Quellen und ein Daemon, der älter ist als der Build, den er ausführt |
| `webapp` | Ob die Console ausgeliefert wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine einzelne Nachricht, die die Fehler des Tages dominiert; Wiederholungen, die dominieren, während es keine einzelne Nachricht tut; doppelt gespeicherte Zeilen; ein Vorgang, der unbegrenzt wiederholt wird |
| `alerts` | Aktivierte Alert-Regeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Speichermesswerte eintreffen |
| `project` | Die Konfiguration jedes registrierten Projekts, direkt aus der Datei statt vom Daemon gelesen |
| `auth` | Welche RPC-Methoden ohne Zugangsdaten antworten und ob der Daemon außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die selbst fehlgeschlagen ist, sodass eine Lücke niemals unbemerkt bleibt |

| Option | Wirkung |
| ------ | ------ |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |

Der Exit-Code ist `1`, wenn mindestens ein Befund den Schweregrad `error` hat, sodass sich der Befehl
als CI-Gate eignet.

**Was „keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht ausgeführt werden kann, wird
getrennt von einer Prüfung gemeldet, die ausgeführt wurde und nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank zieht fünf Prüfungen mit sich, und ein
nicht antwortender Daemon zieht sieben mit sich. Ohne diesen Abschnitt sehen
eine stille Lücke und ein sauberes Ergebnis in der Ausgabe identisch aus,
weisen den Operator jedoch in entgegengesetzte Richtungen.

Unter `--json` wird dieselbe Unterscheidung über zwei Felder abgebildet:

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

`ok` bedeutet „es wurde nichts gefunden“; `complete` bedeutet „es wurde alles
geprüft“. Ein Gate, das nur `ok` liest, kann eine gesunde Installation
nicht von einer ungeprüften unterscheiden.

Befunde tragen eine stabile `id` – `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` und so weiter. Ein Eintrag unter `skipped` nennt die
ID, unter der die Prüfung ihren Befund gemeldet hätte, oder `prefix.*`, wenn eine Prüfung
mehrere IDs meldet.

`project.config-unloadable` lohnt sich zu kennen, bevor Sie es brauchen:
Der Daemon verweigert den Start mit einer Konfiguration, die er nicht laden kann,
anstatt ohne Apps zu starten – dieser Befund entspricht also dem, was Ihnen ein fehlgeschlagenes
`omnitron up` im Verzeichnis dieses Projekts gemeldet hätte. Die Prüfung
liest die Dateien direkt, statt den Daemon zu fragen, weil ein
Daemon mit einer vor Stunden geladenen Konfiguration nicht erkennen kann, ob die
Datei seither bearbeitet wurde.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefendiagnose für eine App – bereitgestellte Services, Speicheraufschlüsselung,
ausstehende Anfragen.

| Option | Wirkung |
| ------ | ------ |
| `--graph` | Live-DI-Abhängigkeitsgraph anstelle von Speicher/Services rendern |
| `--format <mermaid|dot|json>` | Graphformat (Standard `mermaid`) |
| `--focus <token>` | Den Graphen auf ein Token + seine Hülle (Closure) beschränken |
| `--direction <ancestors|descendants|both>` | Richtung der Hülle (Standard `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls als
Strings.

### `omnitron env <app>` {#omnitron-env-app}

Aufgelöste Umgebungsvariablen für eine Anwendung anzeigen (nach Zusammenführung von Projekt-,
Stack- und App-spezifischen Überschreibungen), wobei Secret-Werte standardmäßig geschwärzt werden. Unterstützt
`--json`.

| Option | Wirkung |
| --- | --- |
| `--reveal` | Secret-Werte im Klartext anzeigen (nur `admin`; ruft `OmnitronDaemon.revealEnv` auf und zeichnet einen Eintrag im Audit-Trail auf) |

## Remote-Daemons {#remote-daemons}

Verwenden Sie für lokale und Remote-Nodes dieselben [Rollen- und Prozessprüfungen](#check-a-running-node).

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Ein Remote registrieren (Standardport `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remotes auflisten |
| `omnitron remote status <alias>` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse inspizieren |

## Flottenoperationen {#fleet-operations}

Aggregiert Daten über alle Remotes (sowie den lokalen Daemon) hinweg.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron fleet status` | Status über die gesamte Flotte |
| `omnitron fleet health` | Systemzustand über die gesamte Flotte |
| `omnitron fleet metrics` | Aggregierte Metriken über die gesamte Flotte |

Für ein registriertes Linux-System folgen Sie [Auslieferung und Übergang](./cluster.md#linux-system-delivery).
Für Anwendungs-Assets siehe [Gateway-Staging und -Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader-Wahl) {#cluster-leader-election}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron cluster status` | Bestätigte Autorität, Grund, Lease-Aktualität, Epoche und empfängergeschützte Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Das aktuelle Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der
Daemon-Konfiguration.

## Secrets (verschlüsselt im Ruhezustand) {#secrets-encrypted-at-rest}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron secret set <key>` | Ein Secret über eine verdeckte Terminaleingabe oder stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite stdin-Eingabe für die Automatisierung |
| `omnitron secret get <key>` | Ein entschlüsseltes Secret auslesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte verborgen) |
| `omnitron secret delete <key>` | Ein Secret löschen |

Der Daemon speichert einen verschlüsselten Envelope in seinem SQLite-State-Store; das frühere
`~/.omnitron/secrets.enc` dient als Legacy-Migrationsquelle. Ein laufender Daemon besitzt
die Schreibhoheit über den Vault. Ein abgelehnter RPC-Schreibvorgang fällt niemals darauf zurück, seine Dateien direkt zu ändern.

Lassen Sie den Wert weg, um ihn ohne Echo in einem Terminal einzugeben, oder speisen Sie ihn aus einer sicheren
Quelle über stdin ein. Die Eingabe ist auf 64 KiB begrenzt; ein abschließendes LF oder CRLF wird entfernt.
Leere Eingaben sowie widersprüchliche Quellen aus Positionsargument und `--stdin` werden abgewiesen. Positionale
Werte bleiben kompatibel, geben jedoch eine Warnung aus, da Shell-Verlauf und Prozessargumente
sie offenlegen können. `secret get` gibt den Wert absichtlich aus; verwenden Sie den Befehl
nur, wenn diese Ausgabe beabsichtigt ist.

Hinterlegen Sie Referenzen in der Projektkonfiguration, beispielsweise
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen schränken ein,
welche Anwendung den Wert erhält. Schreiben Sie keine Zugangsdaten in Quelldateien,
Frontend-Bundles oder Befehlsargumente. Die Verschlüsselung im Ruhezustand entbindet nicht von der
Notwendigkeit, die Vault-Passphrase, State-Backups und das Host-Konto zu schützen.

Das Remote-Deployment sendet aufgelöste Konfigurationen und Migrationsumgebungen über
den SSH-stdin-Kanal von Xec, anstatt Zugangsdaten in Befehlsargumente einzubetten.
Das bestehende Deployment-Lease schützt diese Operationen weiterhin. Die Node-Konfiguration
wird in privaten Dateien (0600) materialisiert, sodass Anwendungen unabhängig vom
Controller neu gestartet werden können; ein Administrator dieses Hosts kann sie lesen. Migrationsausgaben
verwenden den gemeinsamen Diagnose-Redactor, dennoch müssen Anwendungen vermeiden,
Secret-Werte selbst auszugeben. Fehlgeschlagene oder unterbrochene Migrationen werden nicht automatisch
wiederholt: Prüfen Sie deren Ledger, bevor Sie entscheiden, ob Sie sie erneut ausführen.

## Deployment {#deployment}

### Projekt-Deployment — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` führt entweder eine registrierte einstufige Deployment-Pipeline
(geprüft gegen `OMNITRON_DEPLOYMENT_TARGET` — siehe
[Deployment-Quittung verifizieren](./releases.md#deployment-target)) oder eine native,
geprüfte Ersetzung durch ein unveränderliches Release aus:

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
`omnitron stack start <project> <stack> --release <id>` deployen oder ein Rollback durchführen. Die Rückkehr zu einem früheren
Release nutzt denselben geprüften Workflow mit der vorherigen ID. Für einen lokalen Stack
siehe [Einen lokalen Stack anheften](./releases.md#pin-a-local-stack).

`omnitron deploy app` und `omnitron rollback` sind beibehaltene Ablehnungen: Sie werden
mit einem Exit-Code ungleich null beendet, ohne Anwendungen zu verändern, da ihr früherer Pfad pro Anwendung
weder eine angeforderte Version installieren noch ein älteres Artefakt wiederherstellen konnte. Die
entsprechenden RPC-Mutationen verweigern die Ausführung ebenfalls bereits vor Datenbank- oder Prozessänderungen.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Erstellt ein Anwendungsartefakt, ohne es auszuliefern oder zu starten. Um ein Release
mit Quell-Commits, Manifesten und Gates zu bauen, verwenden Sie `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Zeigt die Tor-Hidden-Service-Onion-Adressen für jeden Tor-Container auf dieser Maschine an
oder grenzt die Ausgabe auf ein einzelnes `[project]` und einen `[stack]` ein. Unterstützt globales `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Verwaltet Infrastruktur-Container (Postgres / Redis / MinIO /
benutzerdefiniert), die gemäß `omnitronConfig.infrastructure` der jeweiligen Anwendung bereitgestellt werden.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron infra up` | Alle Infrastruktur-Services bereitstellen und starten |
| `omnitron infra down` | Container entfernen, die der aktuellen Standalone-Konfiguration gehören, und deren Volumes erhalten. Die veraltete Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host inspizieren oder einen registrierten Stack auflösen und seine lokalen Container oder Remote-Beobachtungen pro Node anzeigen. [Inventar lesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Logs für einen oder alle Infrastruktur-Services anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Mit `--stack` Migrationen über den registrierten Stack-Eigentümer (`OmnitronProject`) prüfen (`--dry-run`), ausführen (`--review` + `--request-id` nach dem Stoppen der Apps mit `--keep-infrastructure`) oder inspizieren (`--status`). Ohne `--stack` in einem Standalone-Ökosystem `pnpm run migrate`-Skripte des Workspace in Abhängigkeitsreihenfolge ausführen. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Zugehörige Container unter Verwendung ihrer bestehenden Volumes neu erstellen. |

Direkte Infrastruktur-Mutationen erfordern eine Standalone-Installation. Bei Projekten, die benannte Stacks deklarieren, verwenden Sie den Projekt- und Stack-Lebenszyklus, um Container bereitzustellen oder zu entfernen. Ein eingebundener Node erfordert eine Zulassung über das Cluster-Lifecycle-Protokoll. Direkte Container-Operationen prüfen die Eigentümerschaft und verwenden vor dem Entfernen die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraphen offline validieren |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline show <id>` | Eine Definition und ihre aktuelle Revision inspizieren |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder ihre geprüfte Revision ersetzen, ohne gleichzeitige Änderungen zu überschreiben |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Eine stabile geprüfte Anfrage persistieren, ohne sie auszuführen |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Eine vorbereitete Anfrage beanspruchen und einmalig starten |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Einen geprüften Checkpoint fortsetzen, ohne bereits abgeschlossene Arbeit erneut abzuspielen |
| `omnitron pipeline reconcile <runId>` | Remote-Startquittungen inspizieren, ohne neue Arbeit zu versenden |
| `omnitron pipeline run <id> [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung einreichen |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Schritte, Versuche, Status, aufbewahrte Ausgaben und optionale Verifizierung der Shell-Quittung inspizieren |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und auf die verwaltete Ausführung warten |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine Quellcode-Ersetzungen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe erzeugen beim Status-Befehl einen Exit-Code ungleich null. Siehe [Xec-Automatisierung](./automation.md) für Definitionen, Limits und das Wiederherstellungsverhalten.

## Backups {#backups}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron backup create [database]` | Eine Datenbank oder ohne Argument jede lokal bereitgestellte Stack-Datenbank sichern |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Den aktuellen Objektinhalt eines Buckets erfassen |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Die Onion-Identität eines Stacks erfassen |
| `omnitron backup full` | Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Status auf diesem Host durchlaufen |
| `omnitron backup list` | Backups mit ID, Stack, Ziel und Bucket auflisten |
| `omnitron backup restore <id>` | Auf den aufgezeichneten Ursprung wiederherstellen |
| `omnitron backup schedule <target> <cron>` | Eine einzelne Datenbank, alle Datenbanken (`all`) oder einen vollständigen Durchlauf (`full`) planen |
| `omnitron backup schedules` | Konfigurierte Zeitpläne, deren letztes Ergebnis und die nächste Ausführung anzeigen |
| `omnitron backup unschedule <target>` | Einen Zeitplan entfernen |

Um eine lokale Datenbank von einem wiederkehrenden `all`- oder `full`-Durchlauf auszuschließen, konfigurieren Sie einen
[Ausschluss für geplante Datenbank-Backups](./configuration.md#scheduled-database-exclusions)
auf dem Daemon, dem der zugehörige Zeitplan gehört. `omnitron backup schedules` kennzeichnet
Datenbanken, die nur für manuelle Backups verfügbar sind. Die JSON-Ausgabe enthält die geladenen
`scheduledDatabaseExclusions` sowie die `excludedDatabases` jedes Durchlaufs. Ein manuelles
`omnitron backup create catalog/dev/cache` sichert die ausgewählte Datenbank dennoch.

Geben Sie für Ressourcen-Backups das Projekt und den Stack explizit an. Infrastruktur, die
beibehalten wird, während schreibende Anwendungsprozesse gestoppt sind, bleibt weiterhin adressierbar.
Der Daemon überprüft die Container-Eigentümerschaft und verwendet dessen unveränderliche ID. Der Archivindex speichert
Projekt, Stack und Bucket; eine Wiederherstellung lehnt einen nicht verfügbaren Ursprung ab, anstatt
einen anderen Stack auszuwählen. Ältere Archive ohne Ursprungs-Metadaten erfordern genau
ein geeignetes lokales Ziel. Ältere Objektarchive beziehen sich auf den Bucket `storage`.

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

Ein `full`-Durchlauf meldet jedes Ziel unabhängig voneinander, einschließlich nicht deklarierter Bucket-Bestände
und Fehler. Er deckt bereitgestellte Ressourcen auf dem empfangenden Daemon ab
und kontaktiert nicht automatisch entfernte Daemons. Der MinIO-Bucket-Bestand stammt
aus den im Stack deklarierten `buckets`. Eine explizite Artefakt-Erfassung kann einen anderen
Bucket auf demselben bereitgestellten Dienst benennen.

Objektinhalte werden mit begrenzter Nebenläufigkeit über die gemeinsame Backup-Pipeline gestreamt.
Jeder Vorgang besitzt ein privates Verzeichnis für Zugangsdaten; Zugangsdaten erscheinen nicht in
den Befehlsargumenten auf dem Host. Ein Snapshot wird erst nach Übertragung und Archivvalidierung
veröffentlicht. Bestandsänderungen während des Kopiervorgangs, nicht unterstützte Objektnamen und Namen,
die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehler.

Diese Objektarchive bewahren die aktuellen Bytes auf, jedoch keine S3-Versionshistorie, Richtlinien,
Objekt-Metadaten oder Tags. Ein vollständiger Durchlauf ist kein atomarer Snapshot über mehrere Dienste hinweg.
Halten Sie schreibende Prozesse an, wenn Anwendungskonsistenz erforderlich ist. Eine Wiederherstellung überschreibt die
archivierten Schlüssel, lässt andere Schlüssel unberührt und setzt einen vorhandenen Bucket voraus. Wird eine Wiederherstellung
unterbrochen, gleichen Sie das Ziel ab, bevor Sie schreibende Prozesse wieder aufnehmen.

Datenbank-Dumps verwenden eine private Staging-Datei und ein gemeinsames Zeitlimit für den lokalen Prozess,
die Komprimierung, Schreibvorgänge und die Veröffentlichung. Das Standard-Zeitbudget für Datenbankübertragungen beträgt
30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon wie unter
[Richtlinie für Datenbank-Backups](./configuration.md#database-backup-policy) beschrieben. Das Ziel
wird exklusiv erstellt; eine vorhandene Datei wird niemals überschrieben. Dateiinhalte und
das übergeordnete Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Kann die Veröffentlichung
oder Indexierung nicht bestätigt werden, bleibt eine vollständige Zieldatei erhalten und die Fehlermeldung
nennt die Datei sowie die Unklarheit. Prüfen Sie diesen Pfad und den Backup-Index, bevor
Sie den Vorgang wiederholen.

Historische `.meta.json`-Einträge werden erst entfernt, nachdem der SQLite-Index dieselbe
Identität und dieselben Metadaten dauerhaft bestätigt hat. Ein Datenbankfehler, ein widersprüchlicher Eintrag oder
eine fehlgeschlagene Dateientfernung behält die Quelle für einen späteren Wiederholungsversuch bei. Dies schützt den Index,
überprüft jedoch nicht, ob ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, eine teilweise Erfassung und ein leerer Erfassungsdurchlauf liefern einen CLI-Exit-Status
ungleich null. Änderungen an Wiederherstellungen und Zeitplänen erfordern eine positive Bestätigung.
Lesebefehle unterscheiden fehlende Diagnosedaten von einem leeren Index und zeigen
weiterhin nicht abgedeckte Stacks an, wenn keine Backups oder Zeitpläne vorhanden sind. Ein zuvor fehlgeschlagener
geplanter Durchlauf bleibt in einer ansonsten erfolgreichen Statusabfrage als Warnung erhalten.

`omnitron backup schedules` meldet das effektive Zeitbudget für Datenbankübertragungen neben
den Zeitplänen und deren letzten Ergebnissen; `--json` liefert dieselben Diagnosedaten.
Ein abgelaufenes Zeitbudget gilt als fehlgeschlagener Vorgang, niemals als erfolgreiches Teil-Backup.
PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und stoppen beim ersten SQL-Fehler.
Weder ein SQL-Fehler noch eine Zeitüberschreitung macht bereits auf das Ziel angewendete
Anweisungen rückgängig: Die Wiederherstellung ist keine einzelne Transaktion. Lassen Sie schreibende Prozesse gestoppt und
prüfen Sie das Ziel, bevor Sie entscheiden, ob Sie erneut wiederherstellen oder auf andere Weise
wiederherstellen.

Das Beenden eines lokalen Docker-Clients beweist nicht, dass sein Befehl im Container
gestoppt wurde. Die Pipeline meldet eine ausstehende Bereinigung, anstatt die Beendigung zu behaupten.
Das Datenbank-Zeitbudget gilt für jeden PostgreSQL-Dump oder jede Wiederherstellung auf diesem Daemon;
für S3-Übertragungen und Tor-Archive gelten separate Limits. Überschreibungen pro Datenbank und
eine verifizierte Beendigung von Exec-Prozessen im Container sind nicht implementiert.

### Einen Vorgang prüfen und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle machen den bestehenden
Vorgangsvertrag `OmnitronBackups` verfügbar. Sie verwenden dieselben Belege wie der Controller;
es gibt keine separate CLI-Job-Registrierung.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollendete Backup- und Wiederherstellungsversuche auf. Mit einer vollständigen UUID
liest der Befehl diesen Versuch einschließlich seines Abschlussverlaufs aus. Die Prüfung erfolgt rein lesend.
Abbruch und Abgleich erfordern Administratorrechte sowie genau die geprüfte
Revision. Eine veraltete Revision schlägt fehl, ohne eine neuere abzurufen und
die Aktion zu wiederholen.

`reconcile` beobachtet dieselbe Ausführung und wiederholt niemals einen Dump oder eine Wiederherstellung.
`cancel` fordert den Eigentümer auf, diesen Versuch zu stoppen, und wartet auf dessen zeitlich begrenzte Bestätigung.
Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass die gestoppte
Ausführung bestätigt wurde, nicht dass ein Archiv erstellt wurde. Ein unvollendetes oder unbekanntes
Ergebnis liefert einen Exit-Code ungleich null und `BACKUP_OUTCOME_UNCONFIRMED`, wobei der vollständige
Beleg im JSON-Fehler enthalten ist. Ein nicht geprüfter Versuch behält seine Ressourcenbelegung bei. Keiner der beiden Befehle stuft
ein unvollständiges Archiv hoch oder erfindet eine Container-ID, wenn deren Erstellung nicht bestätigt wurde.

In einem mit `982499fb` gebauten Backend trägt eine abgelaufene Datenbankübertragung den
Code `BACKUP_DEADLINE_EXCEEDED`. Lesen Sie den `state`, bevor Sie handeln. Ein Beleg im Zustand `failed`
bestätigt, dass die Ausführung beendet wurde. Ein Beleg im Zustand `unknown` bedeutet, dass das Zeitlimit
abgelaufen ist und die Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft den
Beleg mit der Daemon-Diagnose samt Übertragungsphase und Archivgröße in
Bytes. Schlagen Sie bei früheren Builds den zugehörigen geplanten Durchlauf oder Daemon-Fehler nach,
wenn ein Beleg nur `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup prüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Executor-Abgleich das
Ergebnis eines Datenbank-Backups nicht feststellen kann, kann ein Administrator mit `omnitron backup acknowledge`
ein neues Backup zulassen, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl protokolliert den authentifizierten Akteur, den Grund, den Zeitstempel und die geprüfte
Revision im ursprünglichen Beleg. Sein Zustand bleibt `unknown`; es gibt weder einen
Abschlussnachweis noch ein zertifiziertes Archiv. Vorhandene Archive und unbereinigte Staging-Dateien
bleiben unverändert erhalten. Die alte Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf
die Datenbank beanspruchen, während Wiederherstellung und andere Auswirkungen auf diese Ressource blockiert bleiben,
bis der native Abgleich bestätigt, dass die alte Ausführung gestoppt wurde oder nicht mehr vorhanden ist.
Der Controller lehnt eine Prüfung ab, solange er den Versuch noch besitzt oder eine
Runtime-Übergabe vorbereitet. `backup operations` zeigt geprüfte unbekannte Versuche weiterhin an.

Ein Exit-Status von null bestätigt lediglich, dass die Prüfung festgeschrieben wurde. Prüfen Sie nach einer unterbrochenen
Antwort den ursprünglichen Beleg, anstatt die Entscheidung mit einer
neueren Revision zu wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen bei.

Bei einem Controller vor diesem RPC verwendet `--offline` dasselbe Vorgangsjournal.
Dies setzt voraus, dass alle verwalteten Dienste über den normalen Lebenszyklus gestoppt wurden, dass
der aufgezeichnete Eigentümer sauber heruntergefahren wurde samt nativem Prozessnachweis und dass eine ausgewählte Runtime
die Backup-Prüfung unterstützt. Der Befehl stoppt Dienste **nicht** selbst. Bereiten Sie vor diesem Weg
das Wartungsfenster und das Rollback vor; der normale Online-Befehl
erfordert auf einem geeigneten Controller kein Herunterfahren.

Sobald eine Prüfung protokolliert ist, lehnen Runtime-Auswahl, Backend-Austausch und Wiederherstellung
einen Controller ab, der deren Verlauf und Wiederherstellungseinschränkung nicht bewahren kann.
Ein Rollback muss ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der
Ausführungseigentümer auf ihre vorherigen Versionen zurückkehren. Dies ist eine Zulassungsentscheidung,
keine Reparatur des fehlenden Ausführungsbelegs.

Zeitpläne bleiben über Daemon-Neustarts hinweg erhalten; sie werden nicht ausgeführt, während der Daemon gestoppt ist.
Eine aktive Erfassung, Wiederherstellung oder geplante Aufbewahrung blockiert die Backend-Übergabe. Die Vorbereitung
pausiert die Zeitplan-Zulassung, und eine abgebrochene Übergabe aktiviert persistierte Zeitpläne wieder.

Omnitron 0.4.9 grenzt außerdem explizite `OmnitronBackups.deleteBackup`-Vorgänge
ab. Das Entfernen von Archiven erfolgt asynchron, sodass das Löschen großer Dateien weder
RPCs noch Heartbeats anhält. Wiederherstellung und Löschung desselben Archivs werden serialisiert; unabhängige
Archive bleiben unabhängig. Eine Löschung wird erst bestätigt, nachdem ihre Dateien und der
Indexeintrag entfernt wurden. Prüfen Sie bei einem Fehler die gemeldete ID, bevor Sie es erneut versuchen:
Dateien sind möglicherweise bereits nicht mehr vorhanden, während der Index die unvollendete Bereinigung festhält.
Eine Auflistung schließt diese Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes-Pods auflisten |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Ein Deployment skalieren |

## Nodes (Infrastrukturmaschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische / virtuelle Maschinen für Flottenoperationen und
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
| `omnitron node reconcile <node>` | Historische, nicht verifizierte Metriken prüfen; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Testvorfall](./observability.md#alert-drill) von einem registrierten Worker in die Warteschlange stellen und verifizieren. Erfordert einen Administrator. |

Verwenden Sie `omnitron --json node list` für die Flottenautomatisierung. Jeder Node enthält seine vollständige ID, Endpunkte, Runtime, Tags und den aktuellsten Status. Ein Null-Status bedeutet, dass dem Controller noch keine Beobachtung vorliegt. Derselbe Befehl funktioniert auch mit älteren Controllern.

Browser- und CLI-Tooling, das rohe Ergebnisse der Node-Prüfung interpretiert, kann
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` sowie die Typen `OmnitronCheck` /
`OmnitronFinding` aus `@omnitron-dev/omnitron/node-check` importieren. Es klassifiziert
jede Beobachtung in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
sodass SSH-Timeouts oder fehlerhafte Ausgaben niemals fälschlicherweise als `not-installed` oder
`not-running` interpretiert werden.

Für die Authentifizierung per SSH-Schlüssel speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird für einen Inline-Schlüssel **Keep stored key** angezeigt. Bei einer Änderung von Host, Port oder SSH-Konto eines Nodes ist eine explizite Auswahl der Zugangsdaten erforderlich. Vorhandene Inline-Schlüssel werden beim Start in den Vault verschoben. Ist der Vault nicht verfügbar, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten, und der Controller meldet die ausstehende Migration.

`node reconcile` arbeitet schreibgeschützt, sofern `--restore` nicht angegeben wird. Es vergleicht
vorgehaltene Quell-Samples anhand des ursprünglichen Zeitstempels, des Werts und der normalisierten
Labels mit PostgreSQL. Übereinstimmende Samples werden wiederverwendet; fehlende Samples werden über
die dauerhafte Speichertransaktion von Titan wiederhergestellt. Die Quelle akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ist standardmäßig `1` und akzeptiert `1..2000`; eine Seite enthält höchstens 256 Einträge
und 2 MiB. Die JSON-Ausgabe enthält Zähler, ungelöste Quellzeilen und ein `continuation`-Objekt.
Setzen Sie dessen `after`, `through` und `epoch` mit `--after`, `--through` und
`--epoch` fort. Nach einer fehlgeschlagenen Bestätigung wiederholen Sie denselben Cursor. Das Wiederholen einer
abgeschlossenen Reparatur erzeugt keine neuen Samples.

Die Quelle muss das Abgleichsprotokoll unterstützen. Ein älterer Node ohne
nicht verifizierte Einträge antwortet als No-Op. Für einen älteren Node mit Lücken bereiten Sie ein
kompatibles Update oder einen geprüften Wartungs-Worker vor; der Befehl führt keinen
SSH-Code stillschweigend aus. Siehe [historischer Abgleich](./cluster.md#reconcile-historical-metric-receipts).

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
übermittelt das Passwort oder die Schlüssel-Passphrase und **Strg+C** bricht ab, ohne den Node zu ändern.
Eine Pipe wird bis EOF gelesen; ein abschließendes LF/CRLF wird entfernt, während Leerzeichen erhalten bleiben.
Die Eingabe ist auf 64 KiB begrenzt. Secrets sind niemals Befehlszeilenargumente.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Bei `node update` gehört das Secret zur registrierten Authentifizierungsmethode des Nodes, sofern
`--ssh-auth` diese nicht ausdrücklich ändert. Somit erhält ein bestehender, per Schlüssel authentifizierter Node eine
Schlüssel-Passphrase, ohne dass `--ssh-auth key` wiederholt werden muss.

## Webapp (Console-UI) {#webapp-console-ui}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron webapp build` | Das React- + Vite-Bundle bauen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt explizit den Container, der dieser Instanz gehört |
| `omnitron webapp stop` | Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Den Status und die veröffentlichte Adresse des Containers auslesen |
| `omnitron webapp open` | Console öffnen und sie bei Bedarf vorübergehend starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 bietet einen einheitlichen Console-Lebenszyklus für CLI und Daemon. Start verwendet
den lokalen Administrator-Socket des ausführenden Daemons sowie dessen konfigurierte Ports und
Veröffentlichungsrichtlinie. Status und Stop prüfen Docker unabhängig davon, sodass ein ausgefallenes
Backend das Stoppen seiner Console nicht verhindert. Ein aktives, geprüftes Runtime-Update
reserviert Console-Änderungen, bis dessen Beleg einen Endzustand erreicht.
Diese lokalen Lebenszyklus-Operationen nutzen natives macOS-/Linux-Locking.

Alle fünf Befehle unterstützen das globale Flag `--json`. Die Build-Ausgabe enthält `distPath` und
`durationMs`; die Subprozess-Ausgabe des Builders wird erfasst. Start meldet beobachtetes
`running`, `healthy`, `port`, `url` und `autoStart`; Stop meldet `stopped` und
`autoStart`. Ein Null-Wert für `autoStart` bedeutet, dass keine gespeicherte Daemon-Konfiguration zum
Aktualisieren vorhanden war. Open wartet auf den System-Browser-Launcher und meldet `browserOpened`
sowie, ob die Console zuvor gestartet wurde.

Lebenszyklus-Fehler unterscheiden zwischen `outcome: "not-started"` (z. B. wenn der Daemon
fehlt), `"unknown"` (die Container-Operation ist fehlgeschlagen und hat möglicherweise teilweise
Änderungen vorgenommen) und `"applied"` (die Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt,
wie etwa das Öffnen des Systembrowsers, ist fehlgeschlagen). Ein Ergebnis vom Typ `"applied"`
stellt keinen Rollback dar. Prüfen Sie `omnitron --json webapp status`, bevor Sie es erneut versuchen.


## Wissensdatenbank (MCP) {#knowledge-base-mcp}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron kb mcp` | MCP-Stdio-Server für KI-Assistenten starten |
| `omnitron kb index [--full] [--watch]` | Wissensdatenbank neu indizieren |
| `omnitron kb status` | Zustand und Statistiken des KB-Index |
| `omnitron kb query <question>` | Eine Abfrage gegen die KB testen |

## Exit-Codes {#exit-codes}

| Code | Bedeutung |
| ---- | --------- |
| `0`  | Erfolg |
| `1`  | Allgemeiner Fehler (RPC-Fehler, Konfigurationsfehler, fehlgeschlagenes Gate oder Blocker) |
| `2`  | Daemon nicht erreichbar, `JSON_OUTPUT_UNSUPPORTED`, `migrate verify`-Prüfsummenabweichung oder unvollständiger `stack diagnose`- / `release status`-Nachweis |
| `3`  | Autorisierung fehlgeschlagen |
| `130` | Unterbrochen durch `Strg+C` (`SIGINT`) |

In Kombination mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder
Agent-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — für jede skriptbare Prüfung an `jq`
  weiterleiten.
- **`omnitron logs my-app -f --grep error`** — Live-Verfolgung auf ein
  häufiges Muster eingrenzen.
- **`omnitron exec my-app users findById '"u_42"'`** — beachten Sie den
  in Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — die Prüfung, was bereits läuft,
  verhindert einen versehentlichen Doppelstart.
- **`omnitron --json`** in Agent-Workflows — parsen Sie niemals die
  formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` baut und verifiziert Artefakte aus Projekt- und Runtime-Commits.
Siehe [Releases und Verifizierung](./releases.md) für Befehle zu Build, Attestierung,
Artifact-Store-Transfer und Aufbewahrung.

Verwenden Sie `omnitron release status <project>`, um aktuelle Stack-Zustände, Node-Erreichbarkeit
und Anwendungsanzahlen neben den zuletzt aufgezeichneten Deployments anzuzeigen.
`--json` liefert dieselben Nachweise. Exit-Code `2` signalisiert eine unvollständige Antwort,
einschließlich einer nicht gemeldeten aktuellen Release-Identität; dies darf nicht als
„nichts bereitgestellt“ interpretiert werden. `release list` und `show` beschreiben Controller-Artefakte
und die Audit-Historie, stellen jedoch keine Aussage darüber dar, ob diese Artefakte aktuell ausgeführt werden.

`omnitron release status <project> --inspect-installed` ergänzt eine explizite schreibgeschützte
Inspektion der vorgehaltenen Archive, des Bootstraps und des gemeldeten Framework-Builds jedes Stacks.
Anwendungen werden dabei nicht neu gestartet und ihre Startnachweise nicht verändert. Archiv-SHA-256
und Byte-Anzahl identifizieren jedes passende Katalog-Release; Modifikationen,
mehrdeutige Treffer und nicht verfügbare Node-Backends bleiben sichtbar. JSON speichert diese Ergebnisse
in `installed`, getrennt von verifizierten Startbelegen und der Audit-Historie.
Ein übereinstimmender Bootstrap ist eine Teilprüfung, kein Beweis für den gesamten installierten oder geladenen Code.
Die Operation steht Viewern zur Verfügung und ist durch Node-, Archiv- und Zeitlimits begrenzt.

## Zusätzliche Betriebsbefehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Konto-Tool des Projekts auf einem entfernten Stack aus. `--username` erstellt ein Konto und speichert das generierte Passwort im Vault; `--show` und `--census` prüfen es. `--remove` erfordert die Konto-ID. Das Projekt stellt sein Rollenmodell und seine Tool-Implementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Liest standardmäßig die Gateway-Wartungssperre aus. `on --minutes 15` setzt eine zeitlich begrenzte Sperre; `off` hebt sie auf. |
| `omnitron remote restart <alias> <app>` | Startet die benannte Anwendung auf einem registrierten entfernten Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Konto auf. Identische Importe verwenden den unveränderlichen Katalogeintrag wieder. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` übermittelt den Plan, nachdem jeder Node qualifiziert wurde. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Übermittlung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan und das Ergebnis jedes Servers aus. Verwenden Sie `--wait`, um den Vorgang zu verfolgen. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Prüft ein unsicheres Ergebnis anhand aktueller Node-Nachweise (verwenden Sie `--superseded-by`, wenn Sie gegen einen neueren versiegelten Commit abgleichen). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Behält unveränderliche statische Asset-Pools über Releases hinweg auf einem entfernten Node oder lokal (`--local`) bei. Siehe [Unveränderliche statische Asset-Pools](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokaler Unix-Socket-Custodian-Workflow für die bilaterale Ed25519 + X25519-Freigabe von Legacy-Infrastruktur-Bindings. Siehe [Beibehaltene Infrastruktur-Bindings](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Prüft lokal installierte Agent Studio-Provider-CLIs und die Adapter-Bereitschaft. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Verbindet einen lokalen Subscription-Adapter mit einem Projekt-Workspace oder Planungsraum. Siehe [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Baut und installiert Omnitron auf registrierten Nodes. Beginnen Sie mit `--dry-run`; `--keep` steuert die beibehaltenen Versionen. Ein unsauberer Arbeitsbaum erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Generiert ein Vault-Secret, ohne dessen Wert auszugeben. `--bytes` akzeptiert 16–1024, Standard 32; `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generiert ein gepaartes RPC-Passwort und einen bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspiziert entfernte Host-Dienste, ohne sie zu verändern. Optionale wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel für Zugangsdaten werden abgelehnt. |
| `omnitron audit` | Listet Änderungen der Control-Plane auf, die neuesten zuerst. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Setzen Sie eine Seite mit `--before-id <entry-id>` fort; kombinieren Sie die beiden Cursor-Optionen nicht. `--limit` akzeptiert 1–500, Standard 50. |

Kontobereinigungsmodi gehören zum Tool des Projekts: `--leftovers` führt eine
Bestandsaufnahme durch, `--leftovers rehearse` zeigt eine Vorschau der Entfernung in zurückgerollten Transaktionen,
und `--leftovers apply` fordert die festgeschriebene Entfernung an. Prüfen Sie die Bestandsaufnahme und die
Projektrichtlinie, bevor Sie die Bereinigung anwenden.

Belege von Flottenplänen legen die `backupOperations` jedes Ziels offen. CLI und Console
zeigen deren IDs, Revisionen und Ressourcen an, bevor der Plan angewendet wird. Abgeschlossene
Archive bleiben verfügbar. Ein beendeter Versuch erfordert keinen Abbruch; geänderte oder
neue aktive Versuche erfordern eine erneute Prüfung. Ein automatisches Rollback hat keine Berechtigung,
Backups abzubrechen, die nach der Planung gestartet wurden.

## Flottenwiederherstellung und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` weist den ausgewählten Node an, eine
Bundle-Aktivierung anhand ihres Belegs wiederherzustellen. Verwenden Sie den vom jeweiligen
Vorgang erzeugten Beleg; eine Wiederherstellung ist kein neues Release und kein Befehl zum Bereitstellen beliebiger Dateien.

`omnitron infra ingress` verwaltet Host-eigenen Ingress unabhängig von Anwendungs-Stacks.
Manifestgestützte Operationen verwenden `expectedGeneration` für Compare-and-Swap-Prüfungen,
sodass ein veralteter Plan keinen neueren Eigentümerstatus überschreiben kann:

- `omnitron --json infra ingress configure <host.json>` — einmalige unveränderliche Host-Proxy-Einrichtung
- `omnitron --json infra ingress status` — konfigurierte und beobachtete Generationen, `ownerRevisions` und `recoveryPending` auslesen
- `omnitron --json infra ingress check <manifest.json>` — schreibgeschützte Zulassungsprüfung (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — unveränderliches Staging + echtes `nginx -t` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück)
- `omnitron --json infra ingress apply <manifest.json>` — atomare Symlink-Veröffentlichung + Loopback-Bestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — einen `(project, stack, app)`-Eigentümer entfernen
- `omnitron --json infra ingress restore <manifest.json>` — einen Eigentümer mit `fromGeneration`, `expectedGeneration` und `expectedOwnerRevision` zurücksetzen
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — eine initiale Sequenz-1-Legacy-Origin-Übergabe zurücksetzen, bevor ein weiterer Mandant beitritt
- `omnitron --json infra ingress recover` — ein unterbrochenes Veröffentlichungs- oder Übernahmejournal abgleichen

Siehe [Host-eigener öffentlicher Ingress](./infrastructure.md#host-owned-public-ingress) für Manifest-Schemas und Übernahmevoraussetzungen.

Für ein kontrolliertes Wartungsfenster behalten Sie die Domains, TLS und
reservierten Ports des Eigentümers bei und verwenden `[{ "path": "/", "deny": 503 }]` für die Locations jeder Route.
Validieren und wenden Sie dies an, bevor Sie dessen Dienste oder statische Mounts ändern. HTTPS gibt
`503`, `Retry-After: 60` und `Cache-Control: no-store` zurück; andere Eigentümer behalten ihre
Routen. Bewahren Sie die vorherige Generation und die Wartungs-Eigentümerrevision für
`infra ingress restore` auf. Öffnen Sie den Datenverkehr erst, nachdem private Bereitschaftsprüfungen bestanden wurden.
Das Wiederherstellen des Ingress ändert das Routing, nicht Anwendungsprozesse oder Daten. Die Wartung
bleibt über Daemon-Neustarts hinweg bestehen, bis eine explizite Veröffentlichung oder Wiederherstellung erfolgt.

## Console-Zugriff und interaktives SSH {#console-access-and-interactive-ssh}

`omnitron access` und `omnitron terminal` verwenden dieselben Dienste und Richtlinien wie Console.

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

Siehe [Console-Zugriff](./access.md) für Passworteingabe, Kontopaginierung und atomare Rollenänderungen. Siehe [SSH-Workspace](./terminal.md) für unabhängig verifizierte Host-Pins, Sitzungseigentümerschaft und das Trennen über `Ctrl+]`.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signiert die geprüfte Registrierung auf dem Offline-Inbetriebnahme-Host. Geben Sie `--key-file` und `--output` an, um die öffentliche signierte Registrierung zu schreiben. [Eigentümer-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effektive RPC-Berechtigungen vom laufenden Daemon |
| `omnitron access users` | Sicheres Kontoverzeichnis mit Fortsetzungs-Cursor |
| `omnitron access create` | Erstellt ein Konto mit einem Passwort, das über eine verdeckte Eingabeaufforderung oder stdin eingelesen wird |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Sitzungswiderruf |
| `omnitron access revoke` | Widerruft die Sitzungen eines Kontos |
| `omnitron node ssh-key` | Inspiziert einen Host-Fingerabdruck oder vertraut ihm explizit |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Listet Sitzungen auf, die diesem Aufrufer gehören |
| `omnitron terminal close` | Schließt ein eigenes Terminal |

## Datei-Workspace {#file-workspace}

`omnitron files` nutzt denselben auditierten Console-Dateidienst. Zu den Befehlen gehören `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden eine beobachtete `--version`. Für ein einzelnes Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Siehe [Datei-Workspace](./files.md) für Flags, Beispiele, Eigentümerschaft, Limits und Wiederherstellung.

Stack-Stop-/Status-JSON enthält eine dauerhafte `stopOperation` mit Bestätigung pro Node.
Eine verlorene Antwort gilt als unbestätigt, und die CLI beendet sich mit einem Fehler, bis jeder erforderliche Node
den Stopp bestätigt. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Wiederholungsversuche, bestehende Zuweisungs-Bindings und Upgrade-Voraussetzungen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was jede Komponente tut
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich tun
- [Dienst-Referenz](./services-reference.md) — die RPC-Oberfläche, die jeder
  CLI-Befehl anspricht
- [Console](./console.md) — das GUI-Äquivalent
