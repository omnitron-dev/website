---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Schlagen Sie Befehle nach Aufgabe nach, prüfen Sie, was eine Überprüfung autorisiert, und finden Sie den passenden Operator-Leitfaden."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "01331071f3733e12"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist die zentrale ausführbare Datei. Verwaltungsbefehle nutzen
Netron RPC über `~/.omnitron/daemon.sock`. Lokale Build-, Konfigurations- und
Migrationsbefehle werden im CLI-Prozess ausgeführt; Anwendungsmigrationen können
auch ohne laufenden Daemon ausgeführt werden.

Verwenden Sie `omnitron <group> <command> --help`, um die Optionen in Ihrer
Installation zu prüfen. Diese Seite entspricht der [Quellrevision im API-Index](../reference/api-index.mdx). Einige Befehle erfordern einen neueren Controller als den im veröffentlichten Paket enthaltenen.

## Laufenden Node prüfen {#check-a-running-node}

Beginnen Sie mit schreibgeschützten Prüfungen. Ersetzen Sie `edge` durch einen Namen aus der Liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Was Sie wissen möchten | Wo Sie nachsehen sollten |
| --- | --- |
| Welcher Code hat die Anfrage gestellt? | Die CLI-Version gehört zu dem Rechner, auf dem der Befehl ausgeführt wird – auch bei einer Remote-Anfrage. |
| Wurde der gesamte Node aktualisiert? | Vergleichen Sie Paket und Git-Commit in jeder Backend-, Owner- und Guardian-Zeile. Ein Backend-Handoff kann dazu führen, dass die anderen Rollen auf einem früheren Build verbleiben. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung und die Owner-Epoche, bevor Sie den Prozesszustand interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse umfassen. Verbreitern Sie Ihr Terminal und lesen Sie in den eingerückten Prozesszeilen Namen, Zustände und PIDs ab. Ein Bindestrich bedeutet, dass für diese Zeile keine PID übermittelt wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` zur Bestätigung von Health und Release. Ein Online-Prozess kann noch auf eine Abhängigkeit warten. |

Ältere Peers lassen unter Umständen eine Version oder Kindprozesse aus. Behandeln Sie `not reported` als fehlenden Nachweis. Für die Automatisierung rufen Sie `omnitron --json remote status edge` auf und prüfen die zurückgegebenen Rollen und Anwendungsgenerationen.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage aus und geben Sie die Namen aus `omnitron stack list` ein.
Dieser Builder formatiert ausschließlich schreibgeschützte Befehle. Die Namen bleiben in Ihrem Browser.
Führen Sie den resultierenden Befehl selbst gegen den gewünschten Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie dann auf zwei gesunde
Beobachtungen derselben Prozesse. Ersetzen Sie `reports` und `dev` durch Ihr Projekt und Ihren Stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Zwischen zwei Beobachtungen kann ein Ersatzprozess online gehen.
Die CLI prüft Generation, PID und Neustartanzahl jedes Prozesses sowie die Nachweise
für Release, Start und Infrastruktur. Ein Identitätswechsel startet ein neues Beobachtungspaar.
Ein Timeout lässt den Stack unverändert.

Wenn eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management),
bevor Sie sich für einen Start entscheiden. Für einen Remote-Transfer vergleichen Sie den Vorgang
mit dem [Deployment-Eintrag](#trace-a-deployment). Sie können auch
[denselben Scope in der Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Umgebungsvariable                | Wirkung                                                        |
| ----------------------------------------- | -------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Maschinenlesbares JSON; unterdrückt Spinner und Formatierung   |
| `--version`                               | CLI-Version ausgeben                                           |
| `--help`                                  | Befehlsspezifische Hilfe                                       |

Befehle, die `--json` unterstützen, geben ein Ergebnis `{ "ok": true, "data": ... }`
auf stdout zurück; Fehler nutzen `{ "ok": false, "error": ... }` auf stderr. Die maschinenlesbare
Ausgabe ist ein expliziter Aktionsvertrag. Nicht unterstützte Befehle weisen das Flag **vor
dem Laden oder Ausführen ihrer Aktion** mit Exit-Code `2`, dem Code
`JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"` zurück; sie führen die
Operation nicht erst aus, um sich danach über die Ausgabe zu beschweren. Dies gilt auch für
`OMNITRON_OUTPUT=json`, verschachtelte Befehle und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet
`JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Seine Operation wurde
möglicherweise abgeschlossen: Prüfen Sie den Zustand vor einem erneuten Versuch. Endliche Befehle
validieren ihre Ausgabe und leeren stdout und stderr vor dem Beenden, sodass große Log-Exporte
vollständig bleiben, wenn sie per Pipe an einen anderen Prozess weitergeleitet werden. Prüfen Sie sowohl das JSON-Ergebnis als auch den Exit-Status.

## Befehlsverzeichnis {#command-index}

| Gruppe | Befehle |
| ----- | -------- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Austausch** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokale Runtime-Updates** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **OS-Supervision** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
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
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux-Systemauslieferung](./cluster.md#linux-system-delivery), [Gateway-Staging](./releases.md#prepare-gateway) |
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
verwendet begrenzte separate Reader-Prozesse und gibt anwendungsbezogene Fehler zurück,
während die letzten erfolgreichen Metadaten erhalten bleiben. Lesezugriffe auf den Graphen bleiben für Viewer verfügbar.
Aktualisieren Sie nach Anwendungs- oder Abhängigkeits-Rebuilds; prüfen Sie Quell-/Erfassungszeiten
und Abdeckungswarnungen mit `project topology` oder `topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um die
Deklarationen eines vorbereiteten Kandidaten für einen eigenständig geführten lokalen Stack auszulesen.
Der Administrator kann diese erfassen, während das vorherige Release noch läuft. Siehe
[lokale Release-Vorbereitung](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte und beobachtete
Platzierung aus. `export` schreibt portables JSON; `draft <project> <stack> <file>` speichert einen
revisionsgeschützten Entwurf; `plan` validiert ihn; `apply <project> <stack> <plan-id>`
übernimmt dieses Ziel. Die Übernahme ändert weder die ausführbare Konfiguration noch führt sie eine
Migration aus. Siehe [Topologie-Überprüfung, Berechtigungen und Limits](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig `omnitron.migrations.ts`.
`--config` wählt eine Konfiguration aus; `--daemon` wählt explizit die
Daemon-Datenbank aus. `up --dry-run` zeigt eine Vorschau, `up --to NAME` wählt ein Präfix aus und
`down --steps N` rollt ein Suffix zurück. `verify` beendet sich mit 2, wenn die Integrität
unbekannt ist oder nicht übereinstimmt. Direkte `up`- und `down`-Aufrufe erfordern eine Standalone-Installation. Für eine Schema-Änderung an einem geclusterten Controller verwenden Sie den überprüften Backend-Schema-Workflow. Siehe [Migrationskonfiguration und Wiederherstellung](./migrations.md).

## Backend-Austausch {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon die residente Ausführung unterstützt. `backend upgrade <sealed-dist> --check` validiert ein Kandidaten- und ein Rollback-Artefakt. Ohne `--check` ersetzt es ausschließlich ein Backend im Resident-Modus. `backend abort <checkpoint>` bricht die Vorbereitung vor der Außerbetriebnahme ab; `backend recover <checkpoint>` verweigert die Verdrängung eines unbeteiligten laufenden Backends; es kann einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde. Übergeben Sie `--check` (`omnitron --json backend recover <checkpoint> --check`) für eine schreibgeschützte Prüfung einer unterbrochenen Aktivierung, während die öffentliche Backend-API nicht verfügbar ist; `--check` erteilt niemals Kontrolle, schreibt keine Quittungen und startet kein Backend. Bei einer verwalteten macOS-Benutzerinstallation, deren wiederhergestellte vorbereitete Quelle ein Bereitschaftszertifikat veröffentlicht hat und dann unter einem `unconfirmed`-Hold beendet wurde, führen Sie `omnitron --json backend recover --certified-source --check` aus, um den zertifizierten Eintrag zu prüfen, sowie `omnitron --json backend recover --certified-source --review <sha256>`, um die Fortsetzung mit demselben Release zu autorisieren, ohne dies mit einem Checkpoint-Argument oder anderen Wiederherstellungs-Flags zu kombinieren. Die Übergabe von `--review` zusammen mit einem positionalen Checkpoint wird abgelehnt, damit eine Prüfung nicht versehentlich eine Wiederherstellung ausführt.

`omnitron backend install <sealed-runtime>` kopiert ein verifiziertes Release ohne Aktivierung in den dauerhaften Speicher. `omnitron backend installation --json` meldet dessen Startauswahl sowie eine unvollendete Aktivierung. `omnitron backend select <sha256>` wählt ein installiertes Release nur aus, während das Backend und der Execution-Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dies schreibt die Auswahl nach erreichter Bereitschaft fest und bewahrt den Rollback. Der stabile Launcher ist `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI, behält jedoch das separate Management-Bootstrap für die Wiederherstellung bei. Wenn ein früheres Update den Launcher auf einem älteren Release belassen hat, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dies verifiziert die ausgewählte installierte Runtime und aktualisiert den Launcher atomar unter der Installationssperre. Es wählt kein anderes Backend aus, startet weder Dienste noch Anwendungen neu und lehnt eine unvollendete Aktivierung ab. Routinemäßige Hilfe- und Versionsaufrufe lesen die private Auswahl, ohne die vollständige Backend-Artefakt-Zulassung zu wiederholen; Backend-Starts und -Übergänge verifizieren weiterhin die gesamte versiegelte Runtime.

Installieren Sie den Kandidaten, bevor Sie einen Neustart des Owners planen, und führen Sie anschließend dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check
```

Das Ergebnis identifiziert das aktuelle und das vorgeschlagene Release sowie den Migrationsumfang. Sie können diese Prüfung ausführen, während die Anwendungen online sind. Bei der Auswahl werden die Prüfungen unter der Installationssperre wiederholt, nachdem Backend und Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht seine vollständige SQLite-Migrations-Registry in beiden Releases. Controller, eingebundene Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Registries. Geänderte Worker-Migrationen erfordern eine separate Datentransition. Eine erfolgreiche Kalt-Auswahlprüfung belegt keine Live-Owner-Kompatibilität. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Die Prüfung für einen Warm-Backend-Übergang erfordert `backendHandoffReviewProtocol: 1` auf dem Controller und Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften Controller, den Konfigurations-Digest und die genauen Backup-Versuche. Beim Anwenden können ausschließlich diese eigenen Versuche über ihre Journal-Revisionen abgebrochen werden. Der Kandidat validiert vor der Außerbetriebnahme weiterhin den eingefrorenen Checkpoint; die Prüfung veröffentlicht kein Wiederherstellungszertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang. Ein eigenständiges Upgrade holt in diesem Befehl eine neue Zulassung ein; ein separates `--check` ist eine Inspektion, keine dauerhafte Freigabe. Fleet- und local-sync-Pläne behalten ihre geprüfte Autorisierung über Aufrufe hinweg.

Für unterstützte unabhängige Dienste zeichnet `omnitron backend guardian prepare <sealed-runtime>` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan>` wendet diesen an oder setzt ihn fort, während der Execution-Owner und die Anwendungsprozesse erhalten bleiben. Das bestehende Backend-Release wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank und speichert einen Plan für explizit geprüfte kompatible Erweiterungen. `omnitron backend schema apply <plan>` wendet ihn unter der gemeinsamen Migrationssperre an oder setzt ihn fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie die exakte Datenbankhistorie. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder einen Rollback zwischen seinen beiden versiegelten Releases. Legacy-Brücken, geänderte Definitionen, fremde Datenbanken und lokale Node-Schema-Übergänge werden abgelehnt.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine Kaltauswahl nach einer bereits angewendeten Master-Erweiterung zu. Es prüft die private veröffentlichte Quittung, die ursprünglichen versiegelten Releases, die tatsächliche Datenbank und die vollständige Migrationshistorie. Ein späterer Kandidat muss exakt denselben Master- und Node-Migrationsbaum wie das Ziel des Plans aufweisen. Der Befehl inspiziert die Datenbank lediglich; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Die eigentliche Auswahl erfordert weiterhin ein gestopptes Backend und einen gestoppten Owner. `--check` führt zudem die reguläre Infrastrukturprüfung durch und kann ablehnen, solange ein anderer Vorgang noch ungelöst ist.

Verwenden Sie für `backend upgrade --check` die CLI des Kandidaten. Sie prüft die deklarierten Lifecycle-Verträge des Owners vor dem Draining oder Delegieren; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, wenn das Backend diese meldet.

### Wiederherstellung nach einem Absturz des Execution-Owners {#recover-after-an-execution-owner-crash}

Ein unsauberes Beenden des Owners kann Anwendungsprozesse aktiv belassen. Ein neuer Owner kann deren native Prozess-Handles nicht übernehmen, und der reguläre Start lehnt eine unsaubere Quittung aus demselben Boot-Vorgang ab. Sichern Sie die Absturzbelege und bereiten Sie ein Node-spezifisches Draining sowie einen Rollback vor, bevor Sie überlebende Anwendungen stoppen.

Unter macOS mit launchd oder Linux mit systemd-Systemdiensten versiegelt `omnitron backend owner-reconcile prepare <worker-pids>` einen privaten Wiederherstellungsplan. Geben Sie jede aufgezeichnete Anwendungs-, Worker- und Nachfolge-PID vor dem Absturz als kommagetrennte Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslebensdauern, den Host-Boot, konfigurierte Dienste, das Controller-Journal und die unsaubere Owner-Quittung. Linux erfasst zudem die konfigurierten cgroups; macOS erfasst die launchd-Domain, die native Boot-Sitzung, beobachtete Nachfolgeprozesse und deren beibehaltene Prozessgruppen. Der Befehl schreibt ausschließlich private Plan-/Siegel-Einträge; er öffnet weder SQLite noch stoppt er Dienste oder sendet Signale an Anwendungen. Geänderte oder ältere unversiegelte Pläne erfordern eine erneute Vorbereitung.

Nach dem separat genehmigten Draining setzt `omnitron backend owner-reconcile acknowledge <absolute-plan>` voraus, dass die alten Owner-Identitäten beendet, beide konfigurierten Dienste gestoppt, beobachtete Ownership-Gruppen leer, jede aufgezeichnete Lebensdauer erloschen und Execution-Sockets nicht mehr im Kernel vorhanden sind. Unbekannte oder unvollständige Beobachtungen sowie eine geänderte Konfiguration, ein geändertes Journal, eine geänderte Boot-Sitzung oder ein geänderter Plan führen zur Ablehnung der Wiederherstellung. Nur ein nachweislich verwaister Owner-Socket darf entfernt werden. Die ursprüngliche unsaubere Quittung wird archiviert; sie wird niemals geändert, um ein sauberes Herunterfahren vorzutäuschen.

Unter macOS deckt dieser Nachweis die angegebenen Identitäten, beobachteten Nachfolgeprozesse und beibehaltenen Prozessgruppen ab. Gewöhnliche launchd-Benutzer verfügen über keine zu cgroups äquivalente Eingrenzung: Ein bereits abgekoppelter und neu zugeordneter Prozess, der in dieser Kohorte nie erfasst wurde, lässt sich nicht zuverlässig ermitteln. Beziehen Sie unabhängig aufgezeichnete Nachfolgeprozesse ein und prüfen Sie das Draining; werten Sie eine leere Suche nach Prozessnamen nicht als Nachweis. Native Beobachtungen über `ps`, `launchctl`, `sysctl` und `lsof` müssen allesamt erfolgreich sein.

Die macOS-Boot-Fence verwendet `kern.bootsessionuuid`, gemeinsam mit der Prozesslebensdauer-Prüfung. Historischer `kern.boottime`-Text kann driften, während derselbe Kernel weiterläuft; ein geänderter Zeitstempel beweist niemals einen Neustart. Eine unsaubere Legacy-Quittung erfordert einen expliziten Abgleich, selbst wenn ihr Text abweicht. Ein neuer Plan bindet die aktuelle UUID und bewahrt dabei die vollständige ursprüngliche Quittung sowie deren Hash. Alte Pläne auf Basis von Boot-Zeit-Text müssen neu vorbereitet werden. Tatsächlich saubere Legacy-Quittungen bleiben für den normalen Start berechtigt. Legacy- oder fehlerhaft formatierte Log-Writer-Identitäten bleiben unbestätigt, solange ihre PID aktiv ist; Diagnosen erläutern die Unsicherheit, und die Wiederherstellung fährt erst fort, nachdem das native Prozessende festgestellt wurde.

Ein kompatibler Ersatz-Owner verbraucht die Bestätigung einmalig unter einer Kernel-Sperre, bevor er Anwendungen startet. Linux verwendet `flock`; macOS nutzt sein natives `lockf`. Node behält den gesperrten Dateideskriptor nach Beendigung des Hilfsprogramms bei; das Prozessende gibt ihn frei, ohne eine Lock-Datei zu löschen oder einer verwaisten PID zu vertrauen. Ein dauerhafter Verbrauchsdatensatz verhindert zudem eine erneute Ausführung, wenn die abschließende Veröffentlichung der Bestätigung fehlschlägt. Diese privaten Einträge schützen vor versehentlichen Race-Conditions und unterbrochener Wiederherstellung; sie stellen keine Attestierung gegenüber einem anderen Prozess mit derselben Dateisystem-UID dar.

Ein fehlgeschlagener Start erfordert einen neuen Plan und neue native Nachweise. Eine ältere Runtime ohne diesen Wiederherstellungsvertrag kann erst wiederhergestellt werden, nachdem ein Ersatz ein tatsächlich sauberes Herunterfahren abgeschlossen hat. Versprechen Sie nach einem weiteren Owner-Absturz keinen bedingungslosen Rollback auf ein altes Binary. Eine automatische Übernahme verwaister Prozesse ist nicht implementiert.

Siehe [Anforderungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` ist für die native Artefakt-Verifizierung zuständig. `omnitron runtime update` steuert einen geprüften Übergang der lokalen Überwachung, der Console und der erfassten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Überprüft die versiegelten Dateien, Links, Ausführungsrechte und die Host-Kompatibilität, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Installiert den verifizierten Kandidaten und zeichnet die aktuelle Installation, die Stack-Auswahl, die Infrastruktur sowie den Wiederherstellungsplan auf |
| `omnitron runtime update apply <digest>` | Prüft genau diesen SHA-256-Plan erneut und wendet ihn einmalig an |
| `omnitron runtime update status [digest]` | Liest die dauerhafte Quittung offline. Wenn ein Digest angegeben wird, wird zusätzlich der installierte Kandidat geprüft. |
| `omnitron runtime update reconcile <digest>` | Akzeptiert einen vollständig beobachteten, aktiv dienenden Kandidaten, ohne eine Operation zu stoppen, zu starten oder erneut abzuspielen |
| `omnitron runtime update recover <digest>` | Gibt eine unterbrochene Zulassung vor dem Herunterfahren frei oder stellt nach einem Prozessübergang die vorherige Installation wieder her und prüft sie |
| `omnitron runtime update reserve <directory>` | Registriert vor dem Build einen temporären Build-Arbeitsbereich unter der lokalen Bereinigungssperre |
| `omnitron runtime update discard <directory>` | Gibt einen registrierten temporären Build-Arbeitsbereich frei und entfernt ihn, sobald er nicht mehr benötigt wird |

Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` zeilenweise getrennte Fortschrittsereignisse auf stderr auszugeben. Bei einem unveränderten Entwicklungsumfang in einem sauberen Omnitron-Checkout prüft `pnpm exec xec update local-auto --status` die aktuelle Quittung und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` zeigt eine Vorschau für den nächsten qualifizierten Commit an oder wendet ihn über `local-sync` an.

Um den Fortschritt während eines lokalen Updates abzufragen, führen Sie `omnitron runtime update status` aus. Agents können `omnitron --json runtime update status --journal` verwenden, um die Quittung auch dann zu lesen, wenn der Daemon beendet oder der Kandidat nicht verfügbar ist. `receipt.phaseEnteredAt` erfasst den Zeitpunkt, zu dem der Updater erstmals in die jeweilige Phase eingetreten ist. Für einen verifizierten ausführbaren Pfad fragen Sie `omnitron --json runtime update status <digest>` ab.

Führen Sie Xec aus einem sauberen Omnitron-Checkout aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Prüfen Sie den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Einschränkungen für die Wiederherstellung, bevor Sie das Update anwenden. `pnpm exec xec update local-sync --review <digest>` führt den Übergang durch und startet die aufgeführten Anwendungen gegebenenfalls neu. Prüfen Sie nach einer unterbrochenen Antwort `pnpm exec xec update local-sync --status`; wiederholen Sie keine unklare Operation. Wenn der Kandidat bereits den geprüften Zustand bereitstellt, verwenden Sie `pnpm exec xec update local-sync --review <digest> --reconcile`. Für die Wiederherstellung verwenden Sie `pnpm exec xec update local-sync --review <digest> --rollback`. Das Cache-Verzeichnis muss für den aktuellen Benutzer privat sein. Xec verwendet eine verifizierte Runtime für denselben Commit und denselben nativen Node-Producer wieder; ein geänderter Checkout erfordert eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es außerdem den abgeschlossenen lokalen Release-Build für genau diesen Commit, diese Plattform, Architektur und Node-Version. Die Bytes werden vor der Verwendung lokal verifiziert, ohne einen weiteren Build, eine Archivkopie oder eine CI-Anfrage auszulösen. Ein ungültiges ausgewähltes Artefakt schlägt bei der Verifizierung fehl, anstatt stillschweigend auf einen anderen Build zurückzufallen. Die Vorbereitung aktiviert die Runtime noch nicht.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen Dateisystemnachweis ihres verifizierten Ziels bei. Bei der Wiederverwendung werden Identität, Berechtigungen, Eigentümerschaft und Änderungszeitpunkt jedes Eintrags geprüft, ohne dieselben Inhalte erneut zu lesen. Eine geänderte Datei, ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig; das Wiederherstellen der alten Bytes kann ihn nicht wiederbeleben. Ein neuer Prozess oder eine separate Kopie verifiziert unabhängig. Ein serialisierter Pfad und ein SHA-256 berechtigen niemals dazu, die Verifizierung zu überspringen.

Die Paketierung kopiert bis zu vier unabhängige Pakete gemeinsam. Die Installation schreibt bis zu 16 reguläre Dateien gemeinsam auf den Datenträger und anschließend die Verzeichnisse nach ihren untergeordneten Einträgen. Jede Phase wartet auf ihre zugelassene I/O-Operation, bevor sie einen Fehler zurückgibt, und die Installation wird erst veröffentlicht, nachdem Verifizierung und Dauerhaftigkeit erfolgreich waren. Diese Obergrenzen reduzieren serielle Arbeit, ohne die Zulassung für Backups, den Live-Zustand oder Rollbacks zu verändern.

In Omnitron-Repository-Builds, die `1ffcb13c` enthalten, gibt `local-stage` die Installationsquittung zurück, sobald die versiegelte Runtime installiert ist. `local-sync` gibt den vorbereiteten Plan zur Prüfung zurück. Ein separater Prozess gibt das temporäre Build-Verzeichnis wieder frei. Behalten Sie bei der Überprüfung der Bereinigung denselben Wert für `OMNITRON_DEV_CACHE` bei.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jeden registrierten Arbeitsbereich, seinen letzten Entfernungsversuch und eventuelle Fehler anzuzeigen. Führen Sie nach einer Unterbrechung `pnpm exec xec update local-cleanup` aus, um fortzufahren. Der Worker prüft vor dem Entfernen die Identität des Verzeichnisses und die Build-Sperre. Die installierte Runtime und die Update-Quittung bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung erfolgt schreibgeschützt in Bezug auf laufende Arbeiten. Ihr Plan benennt genau die lokal geführten Backup-Versuche, die beim Anwenden des Updates abgebrochen werden dürfen. Wiederherstellungen, unbekannte Ergebnisse und Operationen ohne bestätigte lokale Eigentümerschaft blockieren weiterhin die Zulassung; sie werden niemals als erfolgreicher Abbruch behandelt.

Der Gesundheitszustand der vorbereiteten Anwendung bleibt bis zur abschließenden Verifizierung die Mindestanforderung für die Abnahme. Bei `apply` wird ein schlechterer Zustand vor der Zulassung oder vor Prozessänderungen abgelehnt; der geprüfte Plan wird nicht durch eine schwächere Ausgangsbasis ersetzt. Eine bloße Verbesserung behält den Digest bei. Andere Änderungen, einschließlich Anwendungsgeneration, Konfiguration, Rollen und Infrastruktur, erfordern weiterhin die bestehenden Prüfungen. Dadurch wird eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe [Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest. Beim Vergleich seiner Neustart-Absicht werden lediglich die `loadedAt`-Zeitstempel des Projekts ausgenommen, sodass das erneute Laden identischer Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung, Release-Auswahl sowie Owner-/Inventar-Identitäten bleiben gebunden.

Die abschließende Abnahme beobachtet Rollen, Anwendungen, Gesundheitszustand, Quellüberwachungen, beibehaltene Startdefinitionen, Console und native Container innerhalb einer einzigen Frist von 15 Minuten. Eine explizit ausstehende Start- oder Bereitschaftsbeobachtung kann sich innerhalb dieses Zeitbudgets stabilisieren. Eine geänderte Absicht oder fremde Eigentümerschaft führt zur sofortigen Ablehnung. Ein verlorener Lesevorgang oder eine abgelaufene Beobachtung protokolliert `recovery-required`, ohne einen möglicherweise gesunden Kandidaten automatisch außer Betrieb zu nehmen. Prüfen Sie die Quittung und gleichen Sie den vollständigen aktiven Zustand ab, oder fordern Sie eine Wiederherstellung an; keine der beiden Operationen wiederholt einen unklaren Start.

Eine mit `af43c7e3` gebaute CLI meldet das abgelaufene Zeitbudget in `details.timeoutMs`. Wenn ein Subsystem eine ausstehende Beobachtung gemeldet hat, nennt `details.lastObservation` deren Phase, den Grund und jede gemeldete PID. Derselbe Grund erscheint in `receipt.error`, wenn Sie das Update offline prüfen. Eine `console`-Beobachtung kann auf eine ausstehende Console-Veröffentlichung hinweisen. Eine `applications`-Beobachtung kann die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Das Anwenden des geprüften Digests protokolliert zunächst `draining`. In Builds, die `d52ccdde` enthalten, weist ein Plan mit `consolePublication` den neuen nginx-Container zu, während die aktuelle Console und die Anwendungen noch aktiv bedienen. Dessen native ID, Port, Konfiguration und eingebundener Build müssen dem Plan entsprechen. Die Quittung vermerkt in `consoleAllocation.target`, wann die Zuweisung begonnen und beendet wurde. Sobald die alte Console ihre Adresse freigibt, startet der Controller genau diesen Container und liest dessen Build-Stempel über HTTP aus. Eine verlorene Docker-Antwort wird mit der aufgezeichneten ID abgeglichen.

Auf einer macOS-Instanz mit `d52ccdde` kann launchd das Stoppen des Dienstes abschließen, während sein ursprünglicher nginx-Container noch den Console-Namen und -Port besitzt. In diesem Fall meldet das Update `The canonical Console belongs to another allocation` und hält den Anwendungsstart an. Derselbe Fehler kann auf diesem Build auch die Wiederherstellung blockieren. Prüfen Sie die ursprüngliche ID in `plan.consolePublication.containerId`, die Zuweisungsquittung und den über HTTP ausgelieferten Build, bevor Sie eine vom Operator unterstützte Wiederherstellung planen. Bewahren Sie den vorhandenen Container und seine Konfiguration auf, bis die aktive Identität eindeutig festgestellt wurde.

Der mit `d1068168` gebaute Koordinator prüft nach dem überwachten Herunterfahren, welcher Container den öffentlichen Namen hält. Er gibt den geprüften Vorgänger anhand seiner vollständigen Docker-ID frei, bevor er den ausgewählten Controller startet. Falls Docker die Antwort verliert, beobachtet die Wiederherstellung diese ID anhand derselben Stilllegungsquittung. Ein anderer Container unter dem öffentlichen Namen blockiert die Operation. Das erneute Prüfen einer bereiten Zuweisung behält den Zeitpunkt bei, zu dem sie erstmals bereit wurde.

Bei der Zulassung pausiert der Controller neue Backups und kann die im Plan aufgeführten unvollendeten Versuche abbrechen. Ein bereits abgeschlossener Versuch wird beobachtet, ohne ihn erneut abzuspielen. Der Controller verlangt anschließend ein aktuelles Wiederherstellungszertifikat und eine unveränderte Neustart-Absicht, bevor er einen Prozess stoppt. Ein neuer Backup-Versuch oder eine geänderte aktive Revision erfordert eine neue Prüfung. Der aktive Controller kündigt für diesen Zulassungsvertrag `runtimeRestartAdmissionProtocol: 1` an.

Die Pause überdauert einen Backend-Austausch: Der neue Controller liest dieselbe native Update-Quittung, bevor er Zeitpläne wiederherstellt und Backup-Effekte zulässt. Gespeicherte Zeitpläne werden fortgesetzt, nachdem `accepted`, `rolled-back` oder `aborted` dauerhaft gespeichert wurde, selbst wenn die CLI-Antwort verloren ging. Während die Pause aktiv ist, prüft ein einzelner bereichsbezogener Observer die Quittung nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und schreibt auch die Zeitpläne des Operators nicht um. `omnitron backup schedules` meldet die Pause; sein JSON-Feld `admission` enthält den Update-Digest bzw. die Phase oder einen Grund `unconfirmed`, falls der Nachweis fehlt oder ungültig ist.

Schlägt die Zulassung vor dem Herunterfahren fehl, hebt das Update seine eigene Pause auf und protokolliert `aborted`; Anwendungen laufen ohne Rollback-Neustart weiter. Eine verlorene Freigabebestätigung hinterlässt `draining` in der Quittung. Die Wiederherstellung dieser Phase gibt lediglich die Zulassung genau dieses Plans frei, ohne Anwendungen zu stoppen oder wiederherzustellen. `omnitron backend status` meldet weiterhin alle Aktivitäten und Wiederherstellungsblocker.

Das Rollback-Backend muss ebenfalls den geprüften Stack-Start unterstützen, sofern nicht jeder Stack bereits über genau die gespeicherte Prüfung zur Infrastrukturerhaltung verfügt. Die Installation eines neuen Kandidaten fügt diese Fähigkeit nicht der vorherigen Runtime hinzu. Prüfen Sie bei einer älteren Installation zunächst einen reinen Backend-Übergang mit `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Nachdem dieser Übergang geprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor. Der reine Backend-Schritt bewahrt den Owner und die Anwendungen; der anschließende lokale Plan deckt deren Neustart ab und behält das aktualisierte Backend für den Owner-Rollback bei. Siehe [Backend-Übergabe](./backend-handoff.md) für den Umfang und den Wiederherstellungsvertrag.

Programmatische Verifizierer importieren `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` oder `runtimeDigestRecord` aus `@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` gibt eine `assertUnchanged()`-Prüfung für einen verifizierten Dateisystem-Snapshot (`RuntimeArtifact`) zurück. Ein geänderter Snapshot macht den Nachweis ungültig; er stellt keine dauerhafte Berechtigung zur Ausführung oder Aktivierung dar.

## Ein Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem Vorgang ab, den Sie verfolgen. Eine abgeschlossene Übertragung bestätigt lediglich die Zustellung. Prüfen Sie den Start und den Zustand jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie die gepinnten Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Inspektion | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich der Umgebungswerte. Halten Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Wiederherstellungskopie verifizieren | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Knoten. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` nutzt den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erstellt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Knoten gebunden ist. Ihr QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem gepinnten Verifier und der Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie die Blocker, bevor Sie etwas stoppen. |

### Eine verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Prüfen Sie zunächst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich liest Empfangsbestätigungen aus. Eine fehlende Antwort allein gibt keinen Aufschluss darüber, ob der Empfänger bereits gehandelt hat.

- Für ein ausgewähltes Release **bestätigen Sie die laufenden Generationen** mit `omnitron stack confirm-start <project> <stack>`. Übergeben Sie die ursprünglichen Werte für `--release`, den `--manifest`-Digest und `--node-id`. Dies prüft die laufenden Anwendungen, ohne eine weitere Kopie zu starten.
- Für einen vollständigen Stopp **bestätigen Sie den ursprünglichen Vorgang** mit `omnitron stack confirm-stop <project> <stack>`. Gleichen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Bei einem unterbrochenen lokalen Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen, die nach einer fehlgeschlagenen Voraussetzung übersprungen wurden. Prüfen Sie die vorgeschlagene Liste, bevor Sie `--review` übergeben.

### Eine unterbrochene Installation prüfen {#inspect-an-interrupted-installation}

Verwenden Sie bei einer unterbrochenen passiven Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspektor. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und verifizieren Sie die Host- und Neustartnachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder dessen lokales Gegenstück `omnitron service recover-stage-fence` einsetzen.

`omnitron service recover-installation` prüft einen abgebrochenen Installer und dessen Lease. Ziehen Sie nur den geprüften Lease auf der registrierten Instanz zurück. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie dessen Beleg beim Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt
`omnitron.config.ts` automatisch im aktuellen Arbeitsverzeichnis oder in
jedem übergeordneten Verzeichnis.

| Option                       | Wirkung                                               |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Expliziter Pfad zu `omnitron.config.ts`               |
| `-p, --project <name>`       | Initialer Projektname (Standard: automatische Erkennung aus dem CWD) |
| `-f, --foreground`           | Daemon an das Terminal oder den Supervisor gebunden ausführen |
| `--no-infra`                 | Bereitstellung der Docker-Infrastruktur überspringen  |
| `--no-watch`                 | Dateiüberwachung daemonweit deaktivieren              |
| `--master`                   | Erstausführung: als Master in einem Cluster konfigurieren |
| `--slave [host:port]`        | Erstausführung: als Slave konfigurieren; optionale Master-Adresse |
| `--webapp` / `--no-webapp`   | Automatischen Start der Console-UI umschalten         |

Der Start im Vordergrund übergibt die Kontrolle an den Daemon-Lebenszyklus und nicht an den Exit-Handler der CLI. Der Prozess bedient nach der Initialisierung weiterhin RPC-Anfragen; Titan übernimmt das Herunterfahren. Wenn der Daemon bereits läuft, meldet ein weiteres `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon — fährt jedes verwaltete Projekt, jeden Stack und jeden
Infrastruktur-Container dieser eigenständigen Installation geordnet herunter.
Unterstützt das globale `--json` und beendet sich mit einem Exit-Code ungleich
null, wenn das Herunterfahren fehlschlägt oder der Daemon nicht erreichbar ist.

### `omnitron release preflight` {#omnitron-release-preflight}

Prüft die Verfügbarkeit von Build-Tools, die konfigurierte Builder-Kapazität,
aktive und eingereihte Jobs sowie die Unterstützung für die Veröffentlichung im
Shared Store. Unterstützt `--json` für CI- oder Pipeline-Gates.

### `omnitron release builds [project]` {#omnitron-release-builds}

Listet Build-Jobs des Controllers auf, optional eingeschränkt auf ein
registriertes `[project]`. Unterstützt `--json` für Agent- oder CI-Clients.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Liest einen einzelnen Build-Job anhand seiner ID aus, einschließlich seiner
Gates, des Fortschritts und des letzten Fehlers. Übergeben Sie `--follow`, um
Phasenübergänge zu beobachten, bis der Job abgeschlossen ist; unterstützt `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Bricht einen eingereihten oder laufenden Build-Job anhand seiner ID ab, ohne
Slots anderer Projekte zu beeinträchtigen. Unterstützt `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Liest die Zulassungsentscheidung für das Deployment eines lokalen oder
entfernten Stacks mit derselben schreibgeschützten Methode wie der
Deployment-Dialog der Console aus. Unterstützt `--json` und beendet sich bei
Ablehnung mit einem Exit-Code ungleich null.

| Option | Wirkung |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: einen Anwendungsneustart auf demselben Owner mit beibehaltenen Containern prüfen |
| `--prepared <digest>` | Eine exakte vorbereitete Ersatzquelle erneut prüfen |
| `--recovery-release <id>` | Ein Rückkehr-Release prüfen, das für Schreibvorgänge auf dem migrierten Schema qualifiziert ist |
| `--recovery-run <uuid>` | Native Qualifizierungslauf-ID für das Wiederherstellungs-Release |
| `--recovery-probe <commit>` | Vollständiger Git-Commit der qualifizierten Anwendungs-Wiederherstellungsprobe |
| `--first-write` | Überwachte Anwendungen und die First-Write-Zulassung für eine additive Migration prüfen |
| `--verify-run <uuid>` | Eine native geschlossene physische Kopie während der First-Write-Prüfung erneut einlesen |

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon auf seinem Socket antwortet. Exit-Code `0` bedeutet
erreichbar; ein Wert ungleich null bedeutet, dass der Daemon gestoppt oder nicht
erreichbar ist. Unterstützt `--json`.

### `omnitron kill` {#omnitron-kill}

Beendet den lokalen Daemon-Prozess zwangsweise, wenn `omnitron down` nicht
reagiert. Führt kein geordnetes Draining der Anwendungen durch; prüfen Sie
anschließend die laufenden Prozesse und Owner-Belege.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im Resident-Modus
hält der Owner die Anwendungen am Laufen, während der unabhängige Guardian das
Backend überwacht. Im Coupled-Modus besitzt der Daemon auch die
Anwendungsprozesse, sodass sein Ausfall diese unterbrechen kann. OS-Überwachung
und Anwendungsüberwachung haben getrennte Zuständigkeiten.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron service install` | OS-Überwachung registrieren; der Resident-Modus erfordert ein gestopptes Backend und einen gestoppten Owner |
| `omnitron service install --prepare` | Unabhängige Owner-/Backend-Dienstdefinitionen vorbereiten, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vorbereiten |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Dienstkonto veröffentlicht seinen geprüften Überwachungsdatensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Installation und Start erfordern die exakte Prüfung. |
| `omnitron service uninstall` | Den überwachten Daemon stoppen und den Dienst entfernen |
| `omnitron service status` | Ob das Betriebssystem überwacht und welchen Status es meldet |

Bei der Vorbereitung werden standardmäßig beide Rollen auf die ausgewählte
versiegelte Runtime gesetzt. `--owner-runtime` wählt einen anderen bereits
installierten, verifizierten Owner anhand seines vollständigen SHA-256-Hashs
aus. Dessen native ausführbare Datei und deklarierte Capabilities müssen den
Anforderungen des ausgewählten Backends genügen. Führen Sie die Installation
nach dem geprüften Herunterfahren mit demselben Owner-Hash, demselben
ausgewählten Backend-Hash und demselben Service-Scope durch. Wiederholen Sie
`service install --prepare` im gestoppten Zustand, um andere installierte Rollen
zu prüfen. Der gespeicherte Plan muss weiterhin zu derselben Instanz, demselben
Ausführungsverzeichnis, demselben Scope und denselben nativen Diensten gehören;
seine validierte private Umgebung bleibt exakt erhalten, einschließlich Secrets,
die in der aktuellen Shell nicht vorhanden sind. Ungültige gespeicherte Datensätze
lehnen die Vorbereitung ab. Die Installation erzwingt einen strikten Rollenabgleich
unter der Runtime-Operation-Sperre und erfordert gestoppte Prozesse sowie ruhende
native Dienste; eine fehlende PID allein reicht nicht aus. Sie stoppt keine
Dienste, wählt keinen Fallback und aktualisiert die Capabilities eines alten
Owners nicht automatisch. Reine Backend-Updates verwenden `backend upgrade` und
behalten den aktuellen Owner bei.

| Plattform | Scope (`--scope user\|system`) | Geschriebene Dateien |
| --------- | ------------------------------ | -------------------- |
| macOS | `user` (Standard für Master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |
| Linux | `system` (Standard für Slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |

**Neustarts erfolgen nur bei Abstürzen**, sodass `up` und `down` ihre gewohnte
Bedeutung behalten. Ein geordnetes `omnitron down` endet mit Exit-Code 0 und
bleibt gestoppt; ein Absturz oder ein `SIGKILL` beendet den Prozess abnormal und
führt zu einem Neustart (`KeepAlive={SuccessfulExit:false}` bei launchd,
`Restart=on-failure` bei systemd). Durch die Installation des Dienstes bleibt
`down` weiterhin wie gewohnt nutzbar.

Im Coupled-Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die auch
`omnitron up` forkt — ein gemeinsamer Daemon-Codepfad mit zwei Startern —, und
dieser Einstiegspunkt hält eine Single-Instance-PID-Sperre, sodass niemals beide
gleichzeitig binden können.

## Entwicklungs-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Source-Anwendung vor dem Start deren bestehende esbuild-Kontexte. Eine reparierte Paketinstallation wird erneut aufgelöst, selbst wenn sich die Quelldateien der Anwendung nicht geändert haben. CLI und RPC melden Erfolg nur für bestätigte Online-Anwendungen; prüfen Sie einen fehlgeschlagenen oder noch laufenden Start, bevor Sie es erneut versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | pnpm-Hook und Distributions-Lockfile des Consumer-Workspace vorbereiten |
| `omnitron sdk dev [checkout]` | Lokales SDK auswählen und überwachen; `--stack <name>` aktiviert die Aktualisierung überwachter lokaler Anwendungen; `--reuse-only <digest>` verwendet einen verifizierten Build ohne erneutes Bauen wieder |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK bauen, einen gestoppten lokalen Arbeitsbaum auf geprüfter Infrastruktur starten und die Überwachung fortsetzen. Fügen Sie `--no-watch` für einen einzelnen Durchlauf hinzu. |
| `omnitron sdk status [--stack <name>]` | Importe prüfen und die aktive Quelle anzeigen. Bei einem Stack werden dessen SDK-Ausgaben und aktuelle Owner-Generationen mit den aufgezeichneten Aktualisierungsbelegen verglichen. Unterstützt globales `--json`. |
| `omnitron sdk prepare [checkout] --check` | Ermitteln, ob die nächste Entwicklungsauswahl einen Wiederherstellungs-Snapshot benötigt. Lassen Sie `--check` weg, um ihn beizubehalten, während Consumer Anfragen bedienen. |
| `omnitron sdk reconcile --stack <name> --check` | Einen aufgezeichneten SDK-Start mit dem Owner abgleichen. Lassen Sie `--check` weg, um einen quittierten Start zu bestätigen. |
| `omnitron sdk adopt --stack <name> --check` | Bei gestoppten Consumern aktuelle Dateien prüfen. `--review <digest>` übernimmt den geprüften Zustand und behält den früheren unsicheren Versuch in der Historie. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Einen geprüften, eingefrorenen Registry-SDK-Übergang mit expliziten Rollback-Artefakten wiederherstellen oder vorbereiten |
| `omnitron sdk vendored` | Eingecheckte SDK-Archive wiederherstellen und deren Lockfile-Integrität, installierte Dateien und transitive Pakete verifizieren |
| `omnitron sdk recover [--stack <name>]` | Aufbewahrte SDK-Bytes und Abhängigkeits-Bindings ohne erneutes Bauen oder Installieren wiederherstellen |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl ist maschinenlokal.
Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl erstellt
keinen Hintergrund-Watcher. Lassen Sie diesen Befehl laufen oder setzen Sie ihn nach dem Beenden fort.

`recover` erfordert einen aufbewahrten Übergang mit verifizierter Dateieigentümerschaft und gestoppten
Source-Anwendungen. Mit `--stack` wird zudem der benannte lokale Stack geprüft. Es
verweigert das Überschreiben nicht zugehöriger Änderungen oder Ausgaben, deren Eigentümerschaft
vor einem unterbrochenen Build oder Install nicht aufgezeichnet wurde. Die Wiederherstellung stellt Bytes und Bindings wieder her; sie
startet keine Anwendungen neu und bescheinigt auch nicht deren Betriebsbereitschaft. Prüfen Sie `sdk status`
und den überprüften Stack-Zustand, bevor Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 verifiziert `sdk status` auch die aktuellen Turbo-Build-Eingaben,
den nativen Node-Producer und die Ausgabe-Digests. Es meldet nur dann einen aktuellen Build,
wenn sie mit dem gespeicherten Build-Checkpoint übereinstimmen. Geänderte Quellen oder Abhängigkeiten, ein
unvollständiger Build oder ein älterer Checkpoint erfordern `sdk dev` zum erneuten Bauen; eine Inspektion
installiert, baut oder startet niemals Anwendungen neu.

Die SDK-Überwachung nutzt Xec Loader zur Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; Turbo-Eingaben entscheiden, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Eingaben in Turbo, einschließlich Generatoren und gemeinsam genutzter Konfiguration. Nicht unterstützte oder unbegrenzte Watch-Roots erzeugen einen expliziten Fehler. Atomare Speichervorgänge werden erkannt, Änderungen werden zusammengefasst und während eines Builds vorgenommene Bearbeitungen werden anschließend verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine Rebuild-Schleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein Repository mit vielen benannten Stacks. Registrieren Sie das Repository
einmalig; Konfigurationen in Unterverzeichnissen steuern Stacks zu diesem Owner bei. Siehe
[Projekte und Stacks](./projects.md) für Zusammensetzung und sichere Konsolidierung.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron project add <name> <path>` | Repository einmalig registrieren |
| `omnitron project configuration list <project>` | Zugehörige Konfigurationsquellen auflisten |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Alle Quell-Stacks importieren; optionales `--registration` bewahrt einen älteren Namespace |
| `omnitron project configuration detach <project> <name>` | Importierte Quelle als eigenständige Registrierung wiederherstellen, ohne Anwendungen neu zu starten |
| `omnitron project topology` (optionales Projekt, `--stack <name>`) | Konfigurierte Abhängigkeiten und Abdeckungswarnungen; unterstützt globales `--json` |
| `omnitron project list` (Alias `proj list`) | Registrierte Projekte auflisten |
| `omnitron project remove <name>` | Registrierung aufheben (löscht keine Dateien) |
| `omnitron project scan` | App-Bootstraps scannen und deren Infrastrukturanforderungen melden |

Aliase: `omnitron proj` funktioniert genauso wie `omnitron project`.

## Stack-Verwaltung {#stack-management}

Ein *Stack* ist eine benannte Umgebung innerhalb eines Projekts (typische
Werte: `dev`, `staging`, `prod`). Stacks grenzen Deployments und
Infrastruktur auf eine Teilmenge der Apps des Projekts ein.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron stack list [-p project]` (Alias `stacks list`) | Alle Stacks über alle Projekte hinweg (filtern mit `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Einen neuen Stack erstellen (`-t, --type local\|remote\|cluster`, Standard `local`; `-a, --apps` kommagetrennte Namen oder `all`, Standard `all`) |
| `omnitron stack delete <project> <stack>` | Einen Stack entfernen |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status pro App innerhalb des Stacks (sowie optionales Warten auf die Bestätigung eines Remote-Deployments) |
| `omnitron stack progress <project> [stack]` | Neueste Remote-Transfer-Beobachtung pro Stack, Node und App, einschließlich der Operations-ID und einer eventuellen Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Voraussetzungsprüfungen und geplante Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Administrator-Vorschau oder -Bestätigung von [beibehaltenen Container-Beobachtungen](#revalidate-local). Belässt Anwendungen im vorgefundenen gestoppten oder laufenden Zustand. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung eines [lokalen Gateway-Lua-Neuladens](#reload-local-gateway) auf einem laufenden lokalen Working-Tree-Stack mit beibehaltenen Containern (`--revalidate` prüft nach einem Docker-Neustart). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Eine lokale Gateway-Änderung nach einem Kaltstart prüfen, ohne Anwendungen zu starten.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Ein fehlendes Release aus dem konfigurierten Store abrufen, die Ziel-Zulassung prüfen und Archive auf einem lokalen oder Remote-Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Den Stack starten. Ein explizites Release wird zur dauerhaften lokalen Auswahl. Spätere Starts verwenden es erneut. |
| `omnitron stack start <project> <stack> --working-tree` | Einen gestoppten lokalen Stack aus seiner registrierten Quelle starten und seine Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes bei einem bestätigten Cluster-Stopp fortsetzen. Teilweise oder unbestätigte Ergebnisse beenden den Befehl mit einem Exit-Code ungleich null. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Jedes Ziel mit `--dry-run` prüfen. Standardmäßig werden Anwendungen und Container gestoppt, während Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um Anwendungen zu stoppen und gleichzeitig Container sowie Eigentümerschaft beizubehalten. Verwenden Sie für die Ausführung denselben Modus und denselben Digest. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details anzeigen (Container, Ports) |

Ein reiner Anwendungs-Wartungsstopp deaktiviert außerdem die automatische
Wiederaufnahme der Anwendungen und behält das ausgewählte Release bei. Ein
Neustart des Backends oder Owners startet die Anwendungen nicht erneut;
verwenden Sie ein explizites `stack start`. Beide Stopp-Modi teilen sich
dieselben Berechtigungen, die Prüfung, das Execution-Fence und die Quittungen
pro Node. Ein älterer Remote-Node, der die Beibehaltung nicht bestätigen kann,
blockiert die Vorbereitung, anstatt einen destruktiven Fallback zu erhalten.
Siehe [Bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder healthy sind, sich aber ihre beobachtete
Generation geändert hat, kann ein Administrator die Nachweise auf dem laufenden
Backend prüfen. Dies erfordert einen registrierten lokalen Stack, dem seine
Infrastruktur gehört, eine beibehaltene Zuweisung und eine vorhandene
Startfreigabe für die Beibehaltung (Preserve).

```bash
omnitron --json stack revalidate sample dev
```

Vergleichen Sie das Projekt, den Stack, die Container-IDs und die Änderungen
in der Vorschau. Prüfen Sie `data.launch`, bevor Sie entscheiden, ob Sie
bestätigen möchten.

| Was hat sich geändert? | `data.launch` | Wirkung der Bestätigung |
| --- | --- | --- |
| Die Freigabe stimmt weiterhin überein | `unchanged` | Die gespeicherte Startfreigabe bleibt aktuell. |
| Nur die native Beobachtung weicht ab | `renew` | Omnitron erneuert die Freigabe anhand dieser Beobachtung. |
| Der vorherige Start lässt sich aus den neuen Nachweisen nicht reproduzieren | `separate-review-required` | Das Monitoring erhält die neue Beobachtung. Der gespeicherte Start bleibt unverändert. |

Wenn der Start eine eigene Prüfung erfordert, inspizieren Sie ihn mit
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Zur Bestätigung übergeben Sie den exakten `data.digest` an
`omnitron stack revalidate sample dev --review <digest>`. Dadurch werden die
Container erneut inspiziert. Ein Ersatzcontainer oder ein geänderter Owner,
eine geänderte Konfiguration oder ein geändertes Ingress-Binding blockiert die
Bestätigung. Keiner der beiden Schritte startet Anwendungen, provisioniert
Container, wählt ein Release aus oder führt Migrationen aus.

### Ein lokales Gateway-Lua-Modul neu laden {#reload-local-gateway}

Auf einem laufenden, eigenständig besessenen lokalen Working-Tree-Stack mit
einem beibehaltenen Gateway-Container kann ein Administrator eine einzelne
vorhandene `lua/*.lua`-Datei (Modus `0644`), die zwischen zwei unterschiedlichen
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
`docker-entrypoint.sh`, `maintenance.html`, `lua`) und gibt
`operation: "reload"` (oder `"adopt"`, wenn ein zuvor bestätigtes Neuladen nur
noch auf den Abgleich durch den Monitor wartet) zusammen mit einem
64-stelligen SHA-256-`digest` zurück. Bestätigen Sie mit `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Das Neuladen testet die OpenResty-Konfiguration, zeichnet eine private
Intent-Quittung unter `~/.omnitron/gateway-reloads/<container-id>/checkout.json`
auf, sendet ein `HUP`-Signal, wartet auf Ersatz-Worker unter demselben
Master-Prozess und erneuert die gespeicherte Startfreigabe nur dann, wenn
`launch` gleich `renew` ist. Geht die RPC-Bestätigung während der Bestätigung
verloren, beendet sich die CLI mit einem Exit-Code ungleich null und
`outcome: "unknown"` und führt keinen automatischen erneuten Versuch durch;
prüfen Sie den Stack und die Vorschau erneut, bevor Sie weitere Maßnahmen
ergreifen.

Für einen deaktivierten lokalen Stack verwenden Sie `--retained-stop <uuid>`
mit dem aktuell abgeschlossenen `--keep-infrastructure`-Stopp (ein
Kalt-Gateway-Stopp, bei dem kein aktiver Infrastruktur-Monitor läuft, setzt
`coldGateway: true` in `stack stop --keep-infrastructure --dry-run` und
erfordert eine unabhängige Bestandsbestätigung sowie ein explizites
`--review <digest>`, wobei `retainedGatewaySha256` aufgezeichnet wird).
`--revalidate` und `--retained-stop` schließen sich gegenseitig aus, und
`--retained-stop` muss eine v4-UUID in Kleinbuchstaben sein. Prüfen Sie jede
beibehaltene Container-ID, Startzeit und jeden Lua-Hash. Behalten Sie dieselben
Commits und dieselbe Stopp-UUID bei, wenn Sie `--review <digest>` hinzufügen.
Vorschau und Bestätigung melden `savedStart: null` und
`launch: "separate-review-required"`. Anwendungen bleiben gestoppt. Die
Gateway-Quittung autorisiert weder ein SDK noch ein Backup oder eine
Datenbankmigration.

### Neustart mit beibehaltener Infrastruktur {#restart-with-preserved-infrastructure}

Prüfen Sie bei einem beibehaltenen Release den Start mit Beibehaltung vor der
Ausführung:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Verwenden Sie nach dem geprüften Stopp den zurückgegebenen Digest für genau
diesen Start:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Der Start mit Beibehaltung prüft die Release-Zulassung sowie die nativen
Infrastrukturnachweise erneut. Er überspringt Provisionierung, Setup,
Migrationen, statische Uploads und Umgebungsprovisionierung; bei einer
Abweichung wird der Start abgelehnt. Eine Änderung an der Runtime oder am
Installationspfad kann den früheren Digest ungültig machen und eine erneute
Prüfung erfordern.

`stack stop --keep-infrastructure` wählt dauerhaft die Beibehaltungsrichtlinie
aus. Ein normaler Start oder Autostart kann sie nicht stillschweigend durch
einen Abgleich (Reconciliation) ersetzen. Ein explizites
`--infrastructure reconcile` ist ein separat geprüfter Provisionierungs-,
Setup- und Migrationsvorgang. Siehe
[Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership) für
die Zuständigkeitsgrenze.

Vor einem ersten Start oder nach der Änderung einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint unter **Stacks → Diagnose** in der Console. JSON
enthält `checkedAt`, `durationMs`, `status`, strukturierte `checks` und eine
explizite `deferred`-Abdeckung. Exit-Code `0` bedeutet, dass die
Voraussetzungsprüfungen bestanden wurden (möglicherweise mit geplanter
Erstellung/Downloads); `1` bedeutet, dass Blocker gefunden wurden; `2`
bedeutet, dass Nachweise unvollständig sind oder die Anfrage fehlgeschlagen
ist. Eine erfolgreiche Voraussetzungsprüfung bestätigt weder
Datenbankmigrationen noch den Anwendungsstart. Es wird keine Provisionierung
oder Migration durchgeführt.

Lokale Docker-Prüfungen umfassen die deklarierte Container-Eigentümerschaft,
Spezifikationsänderungen, Health, Image- und Named-Volume-Verfügbarkeit,
Bind-Mounts sowie Host-Portkonflikte. Prüfungen auf Remote-Zielhosts bleiben
ausdrücklich unvollständig; `infra inspect` und `node check` liefern ergänzende
Nachweise. Die Projektkonfiguration entspricht der vom Daemon geladenen
Konfiguration; laden Sie diese nach dem Bearbeiten von
Projektkonfigurationsdateien neu.

### Einen gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was damit festgestellt wird |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portierbare Deployment-Deklarationen auf der qualifizierten Build-Maschine erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Die öffentliche Host-Konfiguration und Unit-Digests für das Release und den Empfänger auslesen. |
| `omnitron host-config attest <profile>` und `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration attestieren und eine kurzlebige passive Installation auf dem Linux-Empfänger autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Tickets des Empfängers installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Subadressen anhand von gesalzenen Fingerprints, die von der Standardeingabe gelesen werden, gegen ein Wallet prüfen. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Das Release und den Empfänger eines gestoppten Stacks prüfen. Die Übergabe des zurückgegebenen Digests an `--review` zeichnet diese Platzierung auf (bestätigen Sie Starts mit `stack confirm-start --journal-run <ids...>`). |

Eine Platzierungsentscheidung legt das Ziel fest. Überprüfen Sie nach dem
Start den Runtime-Health-Zustand und die Anwendungsdaten.
[Release-Lebenszyklus](./releases.md)

## App-Lebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellüberwachung für eine Anwendung. Verwenden Sie `omnitron watch status <app>`, um die Registrierung zu prüfen, `omnitron watch suspend <app>`, um sie während des laufenden Prozesses anzuhalten, und `omnitron watch resume <app> <receipt>`, um diese Registrierung für zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren ein `[app]`-Argument. Ohne Angabe einer App wirken sie auf **alle** verwalteten Apps.

`start`, `stop` und `restart` geben ausschließlich Text aus und lehnen `--json` sowie `OMNITRON_OUTPUT=json` vor dem Start einer Aktion ab. Verwenden Sie `omnitron list --json` für eine strukturierte Abfrage des resultierenden Anwendungsstatus.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron start [app]` | Startet eine benannte App über den laufenden Daemon. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Stoppt die ausgewählten Anwendungen. Übergeben Sie `--force`, um einen erzwungenen Stopp anzufordern. |
| `omnitron restart [app]` | Stopp + Start |
| `omnitron reload [app]` | Lädt eine benannte überwachte Anwendung Kindprozess für Kindprozess neu. Klassische Anwendungen werden neu gestartet. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie `omnitron start project/test/api` oder `omnitron stop project/test/api`, um die Anfrage auf eine Prozessgruppe zu beschränken. Eine bestehende Anwendung nutzt ihre registrierte Startdefinition, auch nach einem Neuladen des Projekts. Bei einem Kurznamen, den sich zwei Stacks teilen, muss der Betreiber den vollständigen Namen auswählen. Fehlt ein registriertes Handle, akzeptieren Start und Neustart eine Deklaration aus dem passenden Projekt und Stack. Wenn ein benannter Start den Daemon nicht erreichen kann, beendet er sich mit einem Fehler. Das Starten des Daemons mit `omnitron up` kann auch seine konfigurierten Stacks starten. Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen. Diese Operationen erfordern einen erreichbaren Daemon. Überprüfen Sie nach der Meldung über einen nicht verfügbaren Daemon oder einem Verbindungsabbruch immer den beobachteten Anwendungsstatus mit `omnitron list --json`, anstatt blind einen erneuten Versuch zu starten. Verwenden Sie `omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen** dauerhaften Anwendungsausschluss in einem aktivierten Stack. Ein späterer Stack-Start oder eine Boot-Wiederherstellung kann diese Anwendung erneut starten. Betrachten Sie eine erfolgreiche Stopp-Quittung nicht als Zusicherung, dass ein Port oder eine Workload-Identität für einen Ersatz verfügbar bleibt. `stack stop` zeichnet eine dauerhafte Absicht für den **gesamten Stack** auf; es ist kein Ersatz dafür, eine einzelne Anwendung auszuschließen, während ihre Geschwisterprozesse aktiv bleiben. Der [Scoped-Owner-Vertrag](./backend-handoff.md#owner-compatibility) stellt die darunterliegende Absicherung bereit, aber der öffentliche Lebenszyklus pro Anwendung macht diese Garantie noch nicht zugänglich.

## Informationen {#information}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, dann eine pro Topologieprozess |
| `omnitron status` | Daemon-weite Übersicht (Apps, Uptime, Leader, Infrastruktur) |
| `omnitron config [--json]` | Gibt die aufgelöste Ecosystem-Konfiguration aus |
| `omnitron init [--force]` | Schreibt eine Starter-Konfiguration in das aktuelle Verzeichnis. Das Überschreiben einer bestehenden Konfiguration erfordert eine Bestätigung oder explizites `--force`. |
| `omnitron init --existing --check` | Zeigt eine Vorschau der Framework-Deklarationen und Konfiguration für ein bestehendes Paket oder einen Workspace. |
| `omnitron init --existing` | Schreibt eine leere Anwendungs- und Stack-Konfiguration für die Registrierung. |

Das Abbrechen der Überschreibungsabfrage mit Strg+C (Ctrl+C) bewahrt die bestehende Konfiguration und beendet mit Status `130`. Ein nicht-interaktives Ersetzen erfordert `--force`. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Fähigkeiten für einen neuen [Projekt-Starter](./projects.md#choose-a-project) aus. Folgen Sie für bestehende Workspaces der [Anleitung zur Registrierung](./projects.md#bring-an-existing-project).

**Die Kindzeilen von `omnitron list` lesen.** Jede eingerückte Zeile ist ein Eintrag der Prozesstopologie der App, und zwei ihrer Spalten sagen etwas aus, was eine einzelne Zahl nicht ausdrücken kann.

Ein Pool-Eintrag – einer, der `instances > 1` deklariert – führt mehrere Prozesse aus, und die Zeile gibt eine ihrer PIDs aus; daher zeigt sie auch ihre aktive Worker-Anzahl an: `transform (worker) ×2`. Wenn diese Anzahl von der Deklaration in der Topologie abweicht, wird sie in Gelb als `×1/2` dargestellt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` und nicht `0`, wenn die Neustarts dieser Zeile nicht gezählt werden. Der Supervisor führt einen Neustart-Zähler pro Kindprozess, und ein Pool ist kein Supervisor-Kindprozess; für eine Pool-Zeile lautet die ehrliche Antwort daher, dass sie nicht erfasst wird. `0` würde dazu führen, dass „nie neu gestartet“ und „nicht gezählt“ identisch aussehen.

`UPTIME` ist die Laufzeit des Prozesses, dessen PID in der Zeile ausgegeben wird – nicht die der App. Ein Kindprozess, der vor einer Stunde unter einer App neu gestartet wurde, die seit einer Woche läuft, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl verwendet dieselben begrenzten Kollektoren wie Console **System**. Ein benannter Node wird über das authentifizierte Mesh abgefragt. JSON enthält das Ziel, den Erfassungszeitpunkt, die Vollständigkeit und den vollständigen Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Kollektoren. Exit-Code 1 weist auf eine nicht verfügbare, veraltete oder unvollständige Messung oder auf eine zu weit vorgehende Host-Uhr hin. Das JSON enthält dennoch jede erfolgreiche Messung.

Ein Stack-Start gibt sein Ergebnis ebenfalls als JSON aus. `outcome: "confirmed"` erfordert einen laufenden Stack, jede gemeldete Anwendung im Online-Status und keine fehlende Infrastruktur oder fehlenden Nodes. Eine unvollständige Antwort enthält die betroffenen Ressourcen und setzt Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Monitoring {#monitoring}

Der residente Modus verwendet unabhängige Owner- und Backend-Guardian-Dienste. Siehe [Backend-Austausch](./backend-handoff.md#independent-os-supervision) für Vorbereitung, Absturzwiederherstellung, Systembereich und Grenzen bei Owner-Ausfällen.

### `omnitron logs [app]` {#omnitron-logs-app}

Logs fortlaufend anzeigen. Lassen Sie `[app]` weg, um das eigene Log des Daemons zu lesen.

| Option | Wirkung |
| ------ | ------ |
| `-f, --follow` | Neue Einträge streamen |
| `-n, --lines <N>` | Die letzten N Einträge anzeigen (Standard `50`) |
| `-l, --level <lvl>` | Ein Mindest-Schweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsdefiniertes Level für einen exakten Treffer. |
| `-g, --grep <pattern>` | Nach Nachrichten-Regex filtern |
| `--file` | Aus Log-Dateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--node <name-or-id>` | Replizierte Einträge von einem registrierten Remote-Node lesen; fällt niemals auf lokale Dateien zurück |

Verwenden Sie für die Produktionsdiagnose das vollständige Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet denselben `OmnitronLogs.streamLogs`-Vertrag wie Console. `--node` und `--file` schließen sich gegenseitig aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe protokolliert Quelle und Node; ein leeres Ergebnis belegt nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Interaktives Terminal-Dashboard, das Live-Status pro Prozess, CPU, RSS-Speicher und Neustart-Zähler anzeigt. Drücken Sie `q` zum Beenden; lehnt `--json` ab.

### `omnitron health [app]` {#omnitron-health-app}

Zusammengesetzter Gesundheitsbericht für Daemon und Anwendungen aus `titan-health`-Indikatoren. Lassen Sie `[app]` für die vollständige Daemon-Zusammenfassung weg; unterstützt `--json` und beendet mit einem Rückgabewert ungleich null, wenn der Gesamtstatus beeinträchtigt (degraded) oder fehlerhaft (unhealthy) ist.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot der aktuellen CPU-, Speicher-, Latenz-, RPC-Zähler und der Bestätigung der Metrikspeicherung (`storage.status`). Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--local-postgres-waits` | Aggregierte Wartezeiten und Tabellenzähler anhand des lokalen Control-Plane-PostgreSQL-Profils prüfen |

### `omnitron telemetry reset` {#telemetry-reset}

Administratoren können Metriken und Betriebslogs getrennt in der CLI oder in Console zurücksetzen.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratoren können den Umfang des ausgewählten Verlaufs mit `--dry-run` (Standardeinstellung) vorab prüfen. `--scope` akzeptiert `metrics`, `logs` oder `both`. `--review` und `--receipt` erfordern eine v4-UUID in Kleinbuchstaben und können weder miteinander noch mit `--dry-run` kombiniert werden; doppelte `--scope`-, `--review`- oder `--receipt`-Flags sowie überzählige Positionsargumente werden abgelehnt. Ein Reset löscht diesen Verlauf dauerhaft für alle Anwendungen in der PostgreSQL-Datenbank des Controllers (`public.metrics_samples` und/oder `public.logs`), einschließlich synchronisierter Kopien. Audit-Einträge, Sync-Quittungen, Log-Dateien, Backups und Remote-Datenbanken bleiben erhalten. Eingereihte oder neue Einträge können nach dem Reset erscheinen.

Bestätigen Sie einmalig mit `--review <uuid>` in derselben Sitzung und demselben Scope innerhalb von zwei Minuten. Validierungsfehler vor dem Start melden `outcome: "not-started"`. Geht die Bestätigungsantwort verloren, beendet sich die CLI mit Status `1` und gibt `{ scope, outcome: "unknown", receiptCommand }` zurück; prüfen Sie `--receipt <uuid>` mit demselben Scope, anstatt den Reset zu wiederholen.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft den von der Anwendung gemeldeten Gesundheitszustand, die deklarierte Bereitschaft (Readiness) und die HTTP-/TCP-Verfügbarkeit. Ein laufender Prozess oder HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne Anwendungsnamen werden jede lokale Anwendung und die deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl der menschenlesbare als auch der JSON-Modus beenden sich mit Status 1, wenn eine Prüfung beeinträchtigt (degraded) oder fehlerhaft (unhealthy) ist; die JSON-Ausgabe behält die einzelnen Prüfungen und deren Gründe bei.

### `omnitron discover` {#omnitron-discover}

Durchsucht lokale Docker-Container und registrierte SSH-Hosts über `OmnitronDiscovery.scanAll`, um von Omnitron verwaltete Prozesse und Container sichtbar zu machen, die noch nicht in der Registry erfasst sind. Nützlich bei der Übernahme einer bestehenden Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ändert die Größe eines deklarierten Prozess-Pools in einer laufenden Bootstrap-Anwendung. Der Prozessname ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht in der Größe geändert werden. Die Anzahl muss eine positive sichere Ganzzahl (Safe Integer) sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinem konfigurierten `maxInstances` (bzw. der deklarierten Größe, wenn kein Maximum konfiguriert ist). Ein automatischer Pool behält seine deklarierte Initialgröße als Minimum bei und verwendet sein konfiguriertes Maximum oder das Vierfache seiner Initialgröße, falls kein Maximum angegeben ist.

Dies ändert die Runtime-Mitgliedschaft bis zum Neustart. Die Anwendungskonfiguration wird dadurch nicht umgeschrieben; ein Neustart stellt die deklarierte Größe wieder her, und die automatische Skalierung bleibt aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agenten gibt `omnitron --json scale <app> <count> --process <name>` die Anfrage, die Beobachtung und `lifetime: "until-restart"` zurück. Wenn eine abgesendete Anfrage ein Timeout erreicht oder ihr Ergebnis unbekannt ist, prüfen Sie diesen Pool vor einem erneuten Versuch.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab, ohne die Anwendung zu verändern. Das alleinige Aktualisieren des Backends fügt diese Fähigkeit einem laufenden Owner nicht hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein vollständiger Durchlauf über die gesamte Installation, der Probleme samt den zugehörigen Nachweisen und dem jeweils passenden Korrekturbefehl meldet.

Es liest die Datenbank direkt statt über den Daemon, da ein Daemon, dessen Schema verloren gegangen ist, dennoch problemlos auf RPCs antwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus dem er stammt; daher entspricht diese Tabelle exakt der Liste in der Ausgabe:

| Bereich | Was geprüft wird |
| ------- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell, ob er kürzlich neu gestartet wurde und ob er Metriken aggregiert |
| `app` | Verwaltete Apps und ihre Unterprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie tatsächlich antworten |
| `disk` | Freier Speicherplatz auf dem Instanz-Dateisystem sowie Linux-RAID- oder NVMe-Zustand. [Speicherwarnung prüfen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, deren Zustand, deren veröffentlichte Ports sowie vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen sowie Tabellengröße und Bloat bei `public.logs` und `public.metrics_samples` (einschließlich des Alters der ältesten Zeile und eines Hinweises auf die Vorschau mit `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Quelldateien, die neuer sind als ihr Build-Output, noch nie gebaute Quelldateien sowie ein Daemon, der älter ist als der ausgeführte Build |
| `webapp` | Ob die Console bereitgestellt wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine einzelne Meldung, die die Fehler des Tages dominiert; dominierende Wiederholungen ohne einzelne Hauptmeldung; doppelt gespeicherte Zeilen; ein Vorgang, der unbegrenzt wiederholt wird |
| `alerts` | Aktivierte Alert-Regeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Arbeitsspeicher-Messwerte eingehen |
| `project` | Die Konfiguration jedes registrierten Projekts, direkt aus der Datei statt vom Daemon gelesen |
| `auth` | Welche RPC-Methoden ohne Anmeldeinformationen antworten und ob der Daemon außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die selbst fehlgeschlagen ist, damit eine Prüflücke niemals unbemerkt bleibt |

| Option | Wirkung |
| ------ | ------- |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |

Der Exit-Code ist `1`, sobald ein Befund den Schweregrad `error` aufweist, sodass der Befehl als CI-Gate genutzt werden kann.

**Was „keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht ausgeführt werden kann, wird getrennt von einer Prüfung ausgewiesen, die gelaufen ist und nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank zieht fünf Prüfungen mit sich, ein nicht antwortender Daemon sieben. Ohne diesen Abschnitt würden eine unbemerkte Lücke und ein sauberes Ergebnis identisch ausgegeben werden, obwohl sie den Betreiber in entgegengesetzte Richtungen weisen.

Unter `--json` erfolgt dieselbe Unterscheidung über zwei Felder:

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

`ok` bedeutet „es wurde nichts gefunden“; `complete` bedeutet „alles wurde geprüft“. Ein Gate, das nur `ok` auswertet, kann eine gesunde Installation nicht von einer ungeprüften unterscheiden.

Befunde tragen eine stabile `id` — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` usw. Ein `skipped`-Eintrag nennt die ID, unter der seine Prüfung berichtet hätte, oder `prefix.*`, wenn eine Prüfung mehrere Befunde meldet.

`project.config-unloadable` sollten Sie kennen, bevor Sie darauf stoßen: Der Daemon verweigert den Start bei einer nicht ladbaren Konfiguration, statt ohne Apps zu starten. Dieser Befund entspricht also dem, was Ihnen ein fehlgeschlagenes `omnitron up` im Verzeichnis dieses Projekts gemeldet hätte. Die Prüfung liest die Dateien direkt, statt den Daemon zu fragen, da ein Daemon mit einer vor Stunden geladenen Konfiguration nicht erkennen kann, ob die Datei seither bearbeitet wurde.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefgehende Diagnose für eine App — bereitgestellte Services, Aufschlüsselung der Speichernutzung, ausstehende Anfragen.

| Option | Wirkung |
| ------ | ------- |
| `--graph` | Live-DI-Abhängigkeitsgraph anstelle von Speicher/Services rendern |
| `--format <mermaid|dot|json>` | Graph-Format (Standard `mermaid`) |
| `--focus <token>` | Den Graphen auf ein Token plus seinen Abschluss beschränken |
| `--direction <ancestors|descendants|both>` | Abschlussrichtung (Standard `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls als Zeichenketten.

### `omnitron env <app>` {#omnitron-env-app}

Zeigt aufgelöste Umgebungsvariablen für eine Anwendung an (nach dem Zusammenführen von Projekt-, Stack- und App-spezifischen Überschreibungen), wobei Secret-Werte standardmäßig geschwärzt sind. Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--reveal` | Secret-Werte im Klartext anzeigen (nur `admin`; ruft `OmnitronDaemon.revealEnv` auf und protokolliert einen Eintrag im Audit-Trail) |

## Remote-Daemons {#remote-daemons}

Verwenden Sie dieselben [Rollen- und Prozessprüfungen](#check-a-running-node) für lokale und entfernte Nodes.

| Befehl | Wirkung |
| ------- | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Ein Remote registrieren (Standardport `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remotes auflisten |
| `omnitron remote status <alias>` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse prüfen |

## Fleet-Operationen {#fleet-operations}

Aggregiert über alle Remotes (und den lokalen Daemon).

| Befehl | Wirkung |
| ------- | ------- |
| `omnitron fleet status` | Status über die gesamte Fleet |
| `omnitron fleet health` | Zustand über die gesamte Fleet |
| `omnitron fleet metrics` | Aggregierte Metriken über die gesamte Fleet |

Für ein registriertes Linux-System folgen Sie [Auslieferung und Übergang](./cluster.md#linux-system-delivery).
Für Anwendungs-Assets siehe [Gateway-Staging und -Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader-Wahl) {#cluster-leader-election}

| Befehl | Wirkung |
| ------- | ------- |
| `omnitron cluster status` | Bestätigte Autorität, Begründung, Lease-Aktualität, Epoche und empfängergeschützte Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Das aktuelle Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der Daemon-Konfiguration.

## Secrets (im Ruhezustand verschlüsselt) {#secrets-encrypted-at-rest}

| Befehl | Wirkung |
| ------- | ------- |
| `omnitron secret set <key>` | Ein Secret über versteckte Terminaleingabe oder stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite stdin-Eingabe für Automatisierungen |
| `omnitron secret get <key>` | Ein entschlüsseltes Secret auslesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte verborgen) |
| `omnitron secret delete <key>` | Ein Secret löschen |

Der Daemon speichert einen verschlüsselten Umschlag in seinem SQLite-State-Store; das frühere `~/.omnitron/secrets.enc` ist eine Legacy-Migrationsquelle. Ein laufender Daemon besitzt das alleinige Schreibrecht für den Vault. Ein abgelehnter RPC-Schreibvorgang fällt niemals darauf zurück, dessen Dateien direkt zu ändern.

Lassen Sie den Wert weg, um ihn ohne Echo im Terminal einzugeben, oder speisen Sie ihn aus einer sicheren Quelle über stdin ein. Die Eingabe ist auf 64 KiB begrenzt; ein abschließendes LF oder CRLF wird entfernt. Leere Eingaben sowie widersprüchliche Quellen aus Positionsargument und `--stdin` werden abgelehnt. Positionswerte bleiben kompatibel, geben jedoch eine Warnung aus, da Shell-Verlauf und Prozessargumente sie offenlegen können. `secret get` gibt den Wert absichtlich aus; verwenden Sie diesen Befehl nur, wenn diese Ausgabe gewünscht ist.

Hinterlegen Sie Referenzen in der Projektkonfiguration, zum Beispiel `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen begrenzen, welche Anwendung den Wert erhält. Platzieren Sie keine Zugangsdaten in Quelldateien, Frontend-Bundles oder Befehlsargumenten. Die Verschlüsselung im Ruhezustand entbindet nicht davon, die Vault-Passphrase, State-Backups und das Host-Konto zu schützen.

Ein Remote-Deployment überträgt aufgelöste Konfigurationen und Migrationsumgebungen über den SSH-stdin-Kanal von Xec, statt Zugangsdaten in Befehlsargumente einzubetten. Das bestehende Deployment-Lease schützt diese Operationen weiterhin. Die Node-Konfiguration wird in privaten Dateien (0600) materialisiert, sodass Anwendungen unabhängig vom Controller neu starten können; ein Administrator dieses Hosts kann sie lesen. Die Migrationsausgabe nutzt den gemeinsamen Diagnose-Redactor, dennoch müssen Anwendungen selbst vermeiden, Secret-Werte auszugeben. Fehlgeschlagene oder unterbrochene Migrationen werden nicht automatisch wiederholt: Prüfen Sie zunächst deren Ledger, bevor Sie entscheiden, ob Sie sie erneut ausführen.

## Deployment {#deployment}

### Projekt-Deployment — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` führt entweder eine registrierte einstufige Deployment-Pipeline (geprüft gegen `OMNITRON_DEPLOYMENT_TARGET` — siehe [Deployment-Beleg prüfen](./releases.md#deployment-target)) oder einen nativen, geprüften Austausch eines unveränderlichen Releases aus:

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

Sie können ein gebautes Release auch direkt über `omnitron stack start <project> <stack> --release <id>` deployen oder zurückrollen. Die Rückkehr zu einem früheren Release nutzt denselben geprüften Workflow mit der vorherigen ID. Für einen lokalen Stack siehe [Einen lokalen Stack anheften](./releases.md#pin-a-local-stack).

`omnitron deploy app` und `omnitron rollback` sind bewusst beibehaltene Ablehnungen: Sie beenden sich mit einem Exit-Code ungleich null, ohne Anwendungen zu verändern, da ihr früherer App-bezogener Pfad weder eine angeforderte Version installieren noch ein früheres Artefakt wiederherstellen konnte. Die entsprechenden RPC-Mutationen lehnen ebenfalls ab, bevor Änderungen an Datenbank oder Prozessen vorgenommen werden.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Erstellt ein Anwendungsartefakt, ohne es auszuliefern oder zu starten. Um ein Release mit Source-Commits, Manifesten und Gates zu bauen, verwenden Sie `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Zeigt die Tor-Hidden-Service-Onion-Adressen für jeden Tor-Container auf diesem Rechner an oder grenzt die Ausgabe auf ein einzelnes `[project]` und einen `[stack]` ein. Unterstützt das globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Verwalten Sie Infrastruktur-Container (Postgres / Redis / MinIO / benutzerdefiniert), die gemäß `omnitronConfig.infrastructure` der jeweiligen App bereitgestellt werden.

| Befehl | Wirkung |
| ------- | ------- |
| `omnitron infra up` | Alle Infrastruktur-Services bereitstellen und starten |
| `omnitron infra down` | Von der aktuellen Standalone-Konfiguration verwaltete Container entfernen und deren Volumes erhalten. Die Legacy-Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host inspizieren oder einen registrierten Stack auflösen und seine lokalen Container oder Remote-Beobachtungen pro Node anzeigen. [Inventar lesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Logs für einen oder alle Infrastruktur-Services anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder einmalig SQL ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Mit `--stack`: Migrationen über den registrierten Stack-Owner (`OmnitronProject`) prüfen (`--dry-run`), ausführen (`--review` + `--request-id` nach dem Stoppen der Apps mit `--keep-infrastructure`) oder inspizieren (`--status`). Ohne `--stack` in einem Standalone-Ökosystem: Workspace-Skripte `pnpm run migrate` in Abhängigkeitsreihenfolge ausführen. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Verwaltete Container unter Verwendung ihrer bestehenden Volumes neu erstellen. |

Direkte Infrastruktur-Mutationen erfordern eine Standalone-Installation. Bei Projekten, die benannte Stacks deklarieren, verwenden Sie den Projekt- und Stack-Lebenszyklus, um Container bereitzustellen oder zu entfernen. Ein eingebundener Node erfordert die Aufnahme über das Cluster-Lebenszyklus-Protokoll. Direkte Container-Operationen prüfen die Eigentümerschaft und verwenden vor dem Entfernen die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraphen offline validieren |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline show <id>` | Eine Definition und ihre aktuelle Revision einsehen |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder ihre geprüfte Revision ersetzen, ohne gleichzeitige Änderungen zu überschreiben |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Eine stabile geprüfte Anfrage persistieren, ohne sie auszuführen |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Eine vorbereitete Anfrage beanspruchen und einmalig starten |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Einen geprüften Checkpoint fortsetzen, ohne bereits abgeschlossene Arbeit erneut auszuführen |
| `omnitron pipeline reconcile <runId>` | Remote-Startbelege prüfen, ohne neue Arbeit zu verteilen |
| `omnitron pipeline run <id> [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung einreichen |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Schritte, Versuche, Status, aufbewahrte Ausgaben und optionale Shell-Beleg-Verifizierung prüfen |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und die zugehörige Ausführung abwarten |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine Quellersetzungen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe erzeugen einen Exit-Code ungleich null beim Statusbefehl. Informationen zu Definitionen, Limits und Wiederherstellungsverhalten finden Sie unter [Xec-Automatisierung](./automation.md).

## Backups {#backups}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron backup create [database]` | Eine Datenbank sichern oder ohne Argument jede lokal bereitgestellte Stack-Datenbank |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Den aktuellen Objektinhalt eines Buckets erfassen |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Die Onion-Identität eines Stacks erfassen |
| `omnitron backup full` | Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Status auf diesem Host durchlaufen |
| `omnitron backup list` | Backups mit ihrer ID, ihrem Stack, Ziel und Bucket auflisten |
| `omnitron backup restore <id>` | Auf den aufgezeichneten Ursprung wiederherstellen |
| `omnitron backup schedule <target> <cron>` | Eine Datenbank, `all` Datenbanken oder einen `full`-Durchlauf planen |
| `omnitron backup schedules` | Konfigurierte Zeitpläne, deren letztes Ergebnis und nächste Ausführung anzeigen |
| `omnitron backup unschedule <target>` | Einen Zeitplan entfernen |

Um eine lokale Datenbank von einem wiederkehrenden `all`- oder `full`-Durchlauf auszuschließen, konfigurieren Sie eine [geplante Datenbank-Ausnahme](./configuration.md#scheduled-database-exclusions) auf dem Daemon, der den entsprechenden Zeitplan besitzt. `omnitron backup schedules` kennzeichnet Datenbanken, die nur für manuelle Backups verfügbar sind. Die JSON-Ausgabe enthält die geladenen `scheduledDatabaseExclusions` sowie die `excludedDatabases` jedes Durchlaufs. Ein manuelles `omnitron backup create catalog/dev/cache` erfasst die ausgewählte Datenbank weiterhin.

Verwenden Sie für Ressourcen-Backups das explizite Projekt und den Stack. Infrastruktur, die beibehalten wird, während schreibende Anwendungsprozesse gestoppt sind, bleibt adressierbar. Der Daemon verifiziert den Container-Besitz und verwendet dessen unveränderliche ID. Der Archivindex zeichnet Projekt, Stack und Bucket auf; eine Wiederherstellung lehnt einen nicht verfügbaren Ursprung ab, anstatt einen anderen Stack zu wählen. Ältere Archive ohne Ursprungsmetadaten erfordern genau ein infrage kommendes lokales Ziel. Ältere Objektarchive beziehen sich auf den `storage`-Bucket.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Erstellung und Wiederherstellung erfordern einen Administrator. CLI- und Console-Clients teilen sich den `OmnitronBackups`-Netron-Vertrag; `createArtifactBackup` akzeptiert `{ project, stack, kind: 'storage-objects', bucket }` oder `{ project, stack, kind: 'tor-keys' }`.

Ein `full`-Durchlauf meldet jedes Ziel unabhängig, einschließlich nicht deklarierter Bucket-Bestände und Fehler. Er deckt bereitgestellte Ressourcen auf dem empfangenden Daemon ab; er kontaktiert nicht automatisch entfernte Daemons. Der MinIO-Bucket-Bestand stammt aus den deklarierten `buckets` des Stacks. Eine explizite Artefakterfassung kann einen anderen Bucket auf demselben bereitgestellten Dienst benennen.

Objektinhalte werden mit begrenzter Parallelität über die gemeinsame Backup-Pipeline gestreamt. Jeder Vorgang besitzt ein privates Zugangsdatenverzeichnis; Zugangsdaten erscheinen nicht in Host-Befehlsargumenten. Ein Snapshot wird erst nach der Übertragung und Archivvalidierung veröffentlicht. Bestandsänderungen während des Kopiervorgangs, nicht unterstützte Objektnamen und Namen, die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehler.

Diese Objektarchive bewahren aktuelle Bytes, nicht jedoch den S3-Versionsverlauf, Richtlinien, Objektmetadaten oder Tags. Ein vollständiger Durchlauf ist kein atomarer Snapshot über Dienste hinweg. Halten Sie schreibende Prozesse an, wenn Anwendungskonsistenz erforderlich ist. Die Wiederherstellung überschreibt die archivierten Schlüssel, lässt andere Schlüssel unberührt und erfordert einen vorhandenen Bucket. Wenn eine Wiederherstellung unterbrochen wird, gleichen Sie das Ziel ab, bevor Sie schreibende Prozesse wieder aufnehmen.

Datenbank-Dumps verwenden eine private Staging-Datei und eine gemeinsame Frist für den lokalen Prozess, die Kompression, das Schreiben der Datei und die Veröffentlichung. Das Standard-Übertragungsbudget für Datenbanken beträgt 30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon, wie unter [Richtlinie für Datenbank-Backups](./configuration.md#database-backup-policy) beschrieben. Das Ziel wird exklusiv erstellt; eine vorhandene Datei wird niemals überschrieben. Dateiinhalte und das übergeordnete Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Wenn die Veröffentlichung oder Indizierung nicht bestätigt werden kann, bleibt ein vollständiges Ziel erhalten und der Fehler nennt die Datei sowie die Unsicherheit. Prüfen Sie diesen Pfad und den Backup-Index, bevor Sie den Vorgang wiederholen.

Historische `.meta.json`-Datensätze werden erst entfernt, nachdem der SQLite-Index dieselbe Identität und dieselben Metadaten dauerhaft bestätigt hat. Ein Datenbankfehler, ein widersprüchlicher Datensatz oder ein fehlgeschlagenes Entfernen der Datei behält die Quelle für einen späteren Wiederholungsversuch bei. Dies schützt den Index; es überprüft nicht, ob ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, eine teilweise Erfassung und ein leerer Erfassungsdurchlauf liefern einen CLI-Exit-Status ungleich null. Wiederherstellungs- und Zeitplanmutationen erfordern eine positive Bestätigung. Lesebefehle unterscheiden fehlende Diagnosedaten von einem leeren Index und zeigen weiterhin nicht abgedeckte Stacks an, wenn keine Backups oder Zeitpläne vorhanden sind. Ein zuvor fehlgeschlagener geplanter Durchlauf bleibt in einer ansonsten erfolgreichen Statusabfrage als Warnung erhalten.

`omnitron backup schedules` meldet das effektive Datenbank-Übertragungsbudget neben den Zeitplänen und ihren letzten Ergebnissen; `--json` liefert dieselben Diagnosedaten zurück. Ein abgelaufenes Budget ist ein fehlgeschlagener Vorgang, niemals ein erfolgreiches Teil-Backup. PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und stoppen beim ersten SQL-Fehler. Weder ein SQL-Fehler noch eine Zeitüberschreitung macht bereits auf das Ziel angewendete Anweisungen rückgängig: Die Wiederherstellung ist keine einzelne Transaktion. Halten Sie schreibende Prozesse gestoppt und prüfen Sie das Ziel, bevor Sie entscheiden, ob Sie erneut wiederherstellen oder auf andere Weise recovern.

Dass sich ein lokaler Docker-Client beendet, beweist nicht, dass sein Befehl im Container gestoppt wurde. Die Pipeline meldet ungelöste Bereinigungen, anstatt eine Beendigung zu behaupten. Das Datenbank-Budget gilt für jeden PostgreSQL-Dump oder jede Wiederherstellung auf diesem Daemon; S3-Übertragungen und Tor-Archive haben separate Limits. Datenbankspezifische Überschreibungen und eine verifizierte Beendigung von `exec`-Prozessen im Container sind nicht implementiert.

### Einen Vorgang prüfen und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle legen den bestehenden `OmnitronBackups`-Vorgangsvertrag offen. Sie verwenden dieselben Belege wie der Controller; es gibt keine separate CLI-Job-Registry.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollendete Backup- und Wiederherstellungsversuche auf. Mit einer vollständigen UUID liest es diesen Versuch einschließlich seines terminalen Verlaufs. Die Prüfung ist schreibgeschützt. Abbruch und Abgleich erfordern einen Administrator und genau die geprüfte Revision. Eine veraltete Revision schlägt fehl, ohne eine neuere abzurufen und die Aktion zu wiederholen.

`reconcile` beobachtet dieselbe Ausführung; es wiederholt niemals einen Dump oder eine Wiederherstellung. `cancel` bittet den Eigentümer, diesen Versuch zu stoppen, und wartet auf dessen zeitlich begrenzte Bestätigung. Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass die gestoppte Ausführung bestätigt wurde, nicht dass ein Archiv erstellt wurde. Ein unvollendetes oder unbekanntes Ergebnis liefert einen Exit-Code ungleich null und `BACKUP_OUTCOME_UNCONFIRMED`, wobei der vollständige Beleg im JSON-Fehler enthalten ist. Ein nicht geprüfter Versuch behält seinen Ressourcenanspruch bei. Keiner der beiden Befehle stuft ein unvollständiges Archiv hoch oder erfindet eine Container-ID, wenn deren Erstellung nicht bestätigt wurde.

In einem mit `982499fb` gebauten Backend trägt eine abgelaufene Datenbankübertragung den Code `BACKUP_DEADLINE_EXCEEDED`. Lesen Sie seinen `state`, bevor Sie handeln. Ein `failed`-Beleg bestätigt, dass die Ausführung beendet wurde. Ein `unknown`-Beleg bedeutet, dass die Frist abgelaufen ist und die Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft den Beleg mit der Daemon-Diagnose samt Übertragungsphase und Archiv-Bytegröße. Schlagen Sie bei früheren Builds den passenden geplanten Durchlauf oder Daemon-Fehler nach, wenn ein Beleg nur `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup prüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Executor-Abgleich das Ergebnis eines Datenbank-Backups nicht feststellen kann, kann ein Administrator `omnitron backup acknowledge` verwenden, um ein neues Backup zuzulassen, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl zeichnet den authentifizierten Akteur, den Grund, den Zeitstempel und die geprüfte Revision im ursprünglichen Beleg auf. Sein Zustand bleibt `unknown`; es gibt keinen Abschlussnachweis und kein zertifiziertes Archiv. Vorhandene Archive und ungelöste Staging-Dateien bleiben intakt. Die alte Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf die Datenbank beanspruchen, während die Wiederherstellung und andere Auswirkungen auf diese Ressource blockiert bleiben, bis der native Abgleich bestätigt, dass die alte Ausführung gestoppt wurde oder nicht mehr existiert. Der Controller lehnt die Prüfung ab, solange er den Versuch noch besitzt oder eine Runtime-Übergabe vorbereitet. `backup operations` zeigt geprüfte unbekannte Versuche weiterhin an.

Ein Exit-Status von null bestätigt nur, dass die Prüfung festgeschrieben wurde. Prüfen Sie nach einer unterbrochenen Antwort den ursprünglichen Beleg, anstatt die Entscheidung mit einer neueren Revision zu wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen bei.

Bei einem Controller, der älter als dieser RPC ist, verwendet `--offline` dasselbe Vorgangsjournal. Dies erfordert, dass alle verwalteten Dienste über den normalen Lebenszyklus gestoppt wurden, ein sauberes Herunterfahren des aufgezeichneten Eigentümers sowie native Prozessnachweise vorliegen und eine ausgewählte Runtime gewählt ist, die die Backup-Prüfung unterstützt. Der Befehl stoppt Dienste **nicht** selbst. Bereiten Sie vor diesem Pfad das Wartungsfenster und das Rollback vor; der normale Online-Befehl erfordert auf einem fähigen Controller kein Herunterfahren.

Sobald eine Prüfung aufgezeichnet ist, lehnen Runtime-Auswahl, Backend-Ersetzung und Wiederherstellung einen Controller ab, der deren Verlauf und Wiederherstellungseinschränkung nicht bewahren kann. Ein Rollback muss ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der Ausführungseigentümer zu ihren vorherigen Versionen zurückkehren. Dies ist eine Zulassungsentscheidung und keine Reparatur des fehlenden Ausführungsbelegs.

Zeitpläne bleiben über Daemon-Neustarts hinweg erhalten; sie laufen nicht, während der Daemon heruntergefahren ist. Aktive Erfassung, Wiederherstellung und geplante Aufbewahrung blockieren eine Backend-Übergabe. Die Vorbereitung pausiert die Zeitplan-Zulassung, und eine abgebrochene Übergabe aktiviert persistierte Zeitpläne erneut.

Omnitron 0.4.9 grenzt außerdem explizite `OmnitronBackups.deleteBackup`-Vorgänge ab. Das Entfernen von Archiven erfolgt asynchron, sodass das Löschen großer Dateien weder RPC noch Heartbeats anhält. Wiederherstellung und Löschung eines Archivs werden serialisiert; unabhängige Archive bleiben unabhängig. Eine Löschung wird erst bestätigt, nachdem ihre Dateien und ihr Indexeintrag entfernt wurden. Prüfen Sie im Fehlerfall vor einem erneuten Versuch die gemeldete ID: Dateien fehlen möglicherweise bereits, während der Index eine unvollendete Bereinigung bewahrt. Das Auflisten schließt diese Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes-Pods auflisten |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Ein Deployment skalieren |

## Nodes (Infrastruktur-Maschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische oder virtuelle Maschinen für Fleet-Operationen und
Remote-Deployments. Anders als `remote daemons` sind Nodes SSH-Ziele,
auf denen gegebenenfalls ein Daemon läuft, aber nicht laufen muss.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron node list` (Alias `ls`) | Registrierte Nodes und zuletzt beobachtete Konnektivität. `--json` gibt vollständige IDs in `data.nodes` zurück. |
| `omnitron node add ...` | Einen Node registrieren (siehe Flags unten) |
| `omnitron node update <id> ...` | Einen Node aktualisieren |
| `omnitron node remove <id>` (Alias `rm`) | Einen Node entfernen |
| `omnitron node check [id]` | Konnektivitätsprüfung (alle Nodes, falls nicht angegeben) |
| `omnitron node ssh-keys` | Verfügbare SSH-Schlüssel aus `~/.ssh/` auflisten |
| `omnitron node reconcile <node>` | Historische nicht verifizierte Metriken prüfen; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Test-Vorfall](./observability.md#alert-drill) von einem registrierten Worker in die Warteschlange stellen und verifizieren. Erfordert Administratorrechte. |

Verwenden Sie `omnitron --json node list` für die Fleet-Automatisierung. Jeder Node enthält seine vollständige ID, Endpunkte, die Runtime, Tags und den aktuellsten Status. Ein Null-Status bedeutet, dass der Controller noch keine Beobachtung vorliegen hat. Derselbe Befehl funktioniert auch mit älteren Controllern.

Browser- und CLI-Tooling, das rohe Node-Check-Ergebnisse interpretiert, kann
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` sowie die Typen `OmnitronCheck` /
`OmnitronFinding` aus `@omnitron-dev/omnitron/node-check` importieren. Dies klassifiziert
jede Beobachtung als `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
sodass SSH-Timeouts oder fehlerhafte Ausgaben niemals fälschlicherweise als `not-installed`
oder `not-running` interpretiert werden.

Für die SSH-Schlüsselauthentifizierung speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird für einen Inline-Schlüssel **Keep stored key** angezeigt. Das Ändern von Host, Port oder SSH-Konto eines Nodes erfordert eine explizite Auswahl der Zugangsdaten. Vorhandene Inline-Schlüssel werden beim Start in den Vault verschoben. Ist der Vault nicht verfügbar, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten und der Controller meldet die ausstehende Migration.

`node reconcile` arbeitet schreibgeschützt, sofern `--restore` nicht angegeben wird. Der Befehl vergleicht aufbewahrte
Quell-Samples anhand des ursprünglichen Zeitstempels, des Werts und normalisierter
Labels mit PostgreSQL. Übereinstimmende Samples werden wiederverwendet; fehlende Samples werden über die dauerhafte Speichertransaktion
von Titan wiederhergestellt. Die Quelle akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ist standardmäßig `1` und akzeptiert `1..2000`; eine Seite enthält höchstens 256 Einträge
und 2 MiB. Die JSON-Ausgabe enthält Zählwerte, unaufgelöste Quellzeilen sowie ein `continuation`-Objekt.
Setzen Sie dessen `after`, `through` und `epoch` mithilfe von `--after`, `--through` und
`--epoch` fort. Nach einer fehlgeschlagenen Bestätigung wiederholen Sie denselben Cursor. Das Wiederholen einer
abgeschlossenen Reparatur erzeugt keine neuen Samples.

Die Quelle muss das Abgleichprotokoll unterstützen. Ein älterer Node ohne
nicht verifizierte Einträge antwortet als No-Op. Bereiten Sie für einen älteren Node mit Lücken ein
kompatibles Update oder einen geprüften Wartungs-Worker vor; der Befehl führt nicht stillschweigend
SSH-Code aus. Siehe [Historischer Abgleich](./cluster.md#reconcile-historical-metric-receipts).

### Flags für `omnitron node add` {#omnitron-node-add-flags}

| Flag | Erforderlich | Standard |
| ---- | -------- | ------- |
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
übermittelt das Passwort oder die Schlüssel-Passphrase, und **Strg+C** bricht ohne Änderung am Node ab.
Eine Pipe wird bis zum EOF gelesen; ein abschließendes LF/CRLF wird entfernt, während Leerzeichen erhalten bleiben.
Die Eingabe ist auf 64 KiB begrenzt. Secrets sind niemals Befehlszeilenargumente.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Bei `node update` gehört das Secret zur registrierten Authentifizierungsmethode des Nodes, sofern
`--ssh-auth` sie nicht ausdrücklich ändert. Somit erhält ein bestehender schlüsselauthentifizierter Node eine Schlüssel-Passphrase,
ohne dass `--ssh-auth key` wiederholt werden muss.

## Webapp (Console-UI) {#webapp-console-ui}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron webapp build` | Das React- + Vite-Bundle bauen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt explizit den Container, der dieser Instanz gehört |
| `omnitron webapp stop` | Die Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Den Zustand und die veröffentlichte Adresse des Containers auslesen |
| `omnitron webapp open` | Console öffnen und bei Bedarf vorübergehend starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 bietet einen einheitlichen Console-Lebenszyklus für CLI und Daemon. Start verwendet
den lokalen Administrator-Socket des ausführenden Daemons sowie dessen konfigurierte Ports und
Veröffentlichungsrichtlinie. Status und Stop prüfen Docker unabhängig, sodass ein ausgefallenes
Backend das Stoppen seiner Console nicht verhindert. Ein aktives, geprüftes Runtime-Update
reserviert Console-Änderungen, bis dessen Quittung einen Endzustand erreicht.
Diese lokalen Lebenszyklus-Operationen nutzen natives macOS-/Linux-Locking.

Alle fünf Befehle unterstützen das globale `--json`. Die Build-Ausgabe enthält `distPath` und
`durationMs`; die Subprozess-Ausgabe des Builders wird erfasst. Start meldet die beobachteten Werte
`running`, `healthy`, `port`, `url` und `autoStart`; Stop meldet `stopped` und
`autoStart`. Ein Null-Wert für `autoStart` bedeutet, dass keine gespeicherte Daemon-Konfiguration zum
Aktualisieren vorhanden war. Open wartet auf den System-Browser-Launcher und meldet `browserOpened`
sowie, ob die Console zuvor gestartet wurde.

Lebenszyklusfehler unterscheiden zwischen `outcome: "not-started"` (beispielsweise wenn der Daemon
fehlt), `"unknown"` (die Container-Operation ist fehlgeschlagen und hat möglicherweise Teiländerungen
vorgenommen) und `"applied"` (die Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt,
wie das Öffnen des Systembrowsers, ist fehlgeschlagen). Ein „applied“-Ergebnis ist kein Rollback.
Prüfen Sie `omnitron --json webapp status`, bevor Sie es erneut versuchen.


## Wissensdatenbank (MCP) {#knowledge-base-mcp}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron kb mcp` | MCP-Stdio-Server für KI-Assistenten starten |
| `omnitron kb index [--full] [--watch]` | Die Wissensdatenbank neu indizieren |
| `omnitron kb status` | Zustand und Statistiken des KB-Index |
| `omnitron kb query <question>` | Eine Abfrage gegen die KB testen |

## Exit-Codes {#exit-codes}

| Code | Bedeutung |
| ---- | ------- |
| `0`  | Erfolg |
| `1`  | Allgemeiner Fehler (RPC-Fehler, Konfigurationsfehler, fehlgeschlagenes Gate oder Blocker) |
| `2`  | Daemon nicht erreichbar, `JSON_OUTPUT_UNSUPPORTED`, Prüfsummenabweichung bei `migrate verify` oder unvollständige Nachweise bei `stack diagnose` / `release status` |
| `3`  | Autorisierung fehlgeschlagen |
| `130` | Durch `Ctrl+C` (`SIGINT`) unterbrochen |

Kombiniert mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder
Agenten-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — für jede skriptfähige Prüfung an jq weiterleiten.
- **`omnitron logs my-app -f --grep error`** — gezieltes Mitverfolgen eines häufigen Musters.
- **`omnitron exec my-app users findById '"u_42"'`** — beachten Sie den in Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — die Prüfung, was bereits läuft, verhindert einen versehentlichen Doppelstart.
- **`omnitron --json`** in Agenten-Workflows — parsen Sie niemals die formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` baut und verifiziert Artefakte aus Projekt- und Runtime-Commits.
Siehe [Releases und Verifizierung](./releases.md) für Befehle zu Build, Attestierung,
Artifact-Store-Transfer und Aufbewahrung.

Verwenden Sie `omnitron release status <project>`, um aktuelle Stack-Zustände, die Erreichbarkeit
von Nodes und die Anzahl der Anwendungen neben ihren zuletzt aufgezeichneten Deployments anzuzeigen.
`--json` liefert dieselben Nachweise. Exit `2` signalisiert eine unvollständige Antwort,
einschließlich einer nicht gemeldeten aktuellen Release-Identität; dies darf nicht als
„nichts deployed“ interpretiert werden. `release list` und `show` beschreiben Controller-Artefakte
und den Audit-Verlauf, nicht jedoch die Aussage, dass diese Artefakte aktuell laufen.

`omnitron release status <project> --inspect-installed` ergänzt eine explizite schreibgeschützte
Prüfung der aufbewahrten Archive, des Bootstraps und des gemeldeten Framework-Builds jedes Stacks.
Anwendungen werden dabei weder neu gestartet noch werden deren Startnachweise verändert. Archiv-SHA-256
und Byte-Anzahl identifizieren jedes passende Katalog-Release; Änderungen,
mehrdeutige Treffer und nicht verfügbare Node-Backends bleiben sichtbar. JSON legt diese Ergebnisse in `installed` ab, getrennt von verifizierten Startquittungen und dem Audit-Verlauf.
Ein passender Bootstrap ist eine Teilprüfung, kein Beweis für den gesamten installierten oder geladenen Code.
Die Operation steht Betrachtern (Viewern) zur Verfügung und ist durch Node-, Archiv- und Zeitlimits begrenzt.

## Zusätzliche Betriebsbefehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Account-Tool des Projekts auf einem Remote-Stack aus. `--username` legt ein Konto an und speichert das generierte Passwort im Vault; `--show` und `--census` inspizieren es. `--remove` erfordert die Konto-ID. Das Projekt stellt sein Rollenmodell und seine Tool-Implementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Liest standardmäßig die Gateway-Wartungssperre. `on --minutes 15` setzt eine zeitlich begrenzte Sperre; `off` hebt sie auf. |
| `omnitron remote restart <alias> <app>` | Startet die benannte Anwendung auf einem registrierten Remote-Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Konto auf. Identische Importe verwenden den unveränderlichen Katalogeintrag wieder. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` übermittelt den Plan, nachdem jeder Node qualifiziert ist. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Übermittlung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan und das Ergebnis jedes Servers. Verwenden Sie `--wait`, um den Vorgang zu verfolgen. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Prüft ein unsicheres Ergebnis gegen aktuelle Node-Nachweise (verwenden Sie `--superseded-by`, wenn gegen einen neueren versiegelten Commit abgeglichen wird). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Behält unveränderliche Pools statischer Assets über Releases hinweg auf einem Remote-Node oder lokal (`--local`) bei. Siehe [Unveränderliche Pools statischer Assets](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokaler Unix-Socket-Custodian-Workflow für die bilaterale Ed25519- + X25519-Freigabe von Legacy-Infrastrukturbindungen. Siehe [Beibehaltene Infrastrukturbindungen](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Prüft lokal installierte Agent-Studio-Provider-CLIs und die Adapter-Bereitschaft. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Verbindet einen lokalen Abo-Adapter mit einem Projekt-Workspace oder Planungsraum. Siehe [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Erstellt und installiert Omnitron auf registrierten Nodes. Beginnen Sie mit `--dry-run`; `--keep` steuert die beibehaltenen Versionen. Ein nicht sauberer Arbeitsbaum erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Erzeugt ein Vault-Secret, ohne dessen Wert auszugeben. `--bytes` akzeptiert 16–1024, Standard 32; `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Erzeugt ein gepaartes RPC-Passwort und einen bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspiziert Remote-Host-Dienste, ohne sie zu verändern. Optionale wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel für Zugangsdaten werden abgelehnt. |
| `omnitron audit` | Listet Änderungen der Control Plane auf, beginnend mit den neuesten. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Führen Sie eine Seite mit `--before-id <entry-id>` fort; kombinieren Sie die beiden Cursor-Optionen nicht. `--limit` akzeptiert 1–500, Standard 50. |

Modi zur Kontobereinigung gehören zum Tool des Projekts: `--leftovers` führt eine
Bestandsaufnahme durch, `--leftovers rehearse` zeigt eine Vorschau der Entfernung
in zurückgerollten Transaktionen und `--leftovers apply` fordert eine
festgeschriebene Entfernung an. Prüfen Sie die Bestandsaufnahme und die
Projektrichtlinie, bevor Sie die Bereinigung anwenden.

Fleet-Plan-Quittungen weisen für jedes Ziel die `backupOperations` aus. CLI und
Console zeigen deren IDs, Revisionen und Ressourcen an, bevor der Plan
angewendet wird. Abgeschlossene Archive bleiben verfügbar. Ein beendeter Versuch
erfordert keinen Abbruch; geänderte oder neue aktive Versuche erfordern eine
erneute Prüfung. Ein automatisches Rollback besitzt keine Berechtigung, nach der
Planung gestartete Backups abzubrechen.

## Fleet-Wiederherstellung und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` fordert den ausgewählten Node auf,
eine Bundle-Aktivierung anhand ihrer Quittung wiederherzustellen. Verwenden Sie
die vom jeweiligen Vorgang erzeugte Quittung; eine Wiederherstellung ist kein
neues Release und kein Befehl zum Bereitstellen beliebiger Dateien.

`omnitron infra ingress` verwaltet vom Host verwalteten Ingress unabhängig von
Anwendungs-Stacks. Manifest-gesteuerte Operationen verwenden `expectedGeneration`
für Compare-and-Swap-Prüfungen, sodass ein veralteter Plan keinen neueren
Owner-Status überschreiben kann:

- `omnitron --json infra ingress configure <host.json>` — einmalige unveränderliche Host-Proxy-Einrichtung
- `omnitron --json infra ingress status` — konfigurierte und beobachtete Generationen, `ownerRevisions` und `recoveryPending` auslesen
- `omnitron --json infra ingress check <manifest.json>` — schreibgeschützte Zulassungsprüfung (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — unveränderliches Staging + echtes `nginx -t` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück)
- `omnitron --json infra ingress apply <manifest.json>` — atomare Symlink-Veröffentlichung + Loopback-Bestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — einen `(project, stack, app)`-Owner entfernen
- `omnitron --json infra ingress restore <manifest.json>` — einen Owner mithilfe von `fromGeneration`, `expectedGeneration` und `expectedOwnerRevision` zurücksetzen
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — eine initiale Legacy-Origin-Übergabe mit Sequenz 1 zurückrollen, bevor ein weiterer Mandant beitritt
- `omnitron --json infra ingress recover` — ein unterbrochenes Veröffentlichungs- oder Übernahme-Journal abgleichen

Siehe [Vom Host verwalteter öffentlicher Ingress](./infrastructure.md#host-owned-public-ingress) für Manifest-Schemas und Voraussetzungen der Übernahme.

Für ein kontrolliertes Wartungsfenster behalten Sie die Domains, TLS-Konfiguration
und reservierten Ports des Owners bei und verwenden Sie
`[{ "path": "/", "deny": 503 }]` für die Locations jeder Route. Validieren und
wenden Sie dies an, bevor Sie zugehörige Dienste oder statische Mounts ändern.
HTTPS gibt `503`, `Retry-After: 60` und `Cache-Control: no-store` zurück; andere
Owner behalten ihre Routen. Bewahren Sie die vorherige Generation und
Wartungs-Owner-Revision für `infra ingress restore` auf. Geben Sie den
Datenverkehr erst frei, nachdem private Readiness-Checks bestanden wurden. Das
Wiederherstellen des Ingress ändert das Routing, nicht die Anwendungsprozesse
oder Daten. Der Wartungszustand bleibt über Daemon-Neustarts hinweg bestehen,
bis eine explizite Veröffentlichung oder Wiederherstellung erfolgt.

## Console-Zugriff und interaktives SSH {#console-access-and-interactive-ssh}

`omnitron access` und `omnitron terminal` verwenden dieselben Dienste und Richtlinien wie die Console.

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

Siehe [Console-Zugriff](./access.md) für Passworteingabe, Kontopaginierung und atomare Rollenänderungen. Siehe [SSH-Workspace](./terminal.md) für unabhängig verifizierte Host-Pins, Sitzungsbesitz und die Trennung per `Ctrl+]`.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signiert die geprüfte Registrierung auf dem Offline-Inbetriebnahme-Host. Geben Sie `--key-file` und `--output` an, um die öffentliche signierte Registrierung zu schreiben. [Owner-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effektive RPC-Berechtigungen vom laufenden Daemon |
| `omnitron access users` | Sicheres Kontoverzeichnis mit Fortsetzungs-Cursor |
| `omnitron access create` | Legt ein Konto mit einem Passwort an, das über eine verdeckte Eingabeaufforderung oder stdin eingelesen wird |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Sitzungswiderruf |
| `omnitron access revoke` | Widerruft die Sitzungen eines Kontos |
| `omnitron node ssh-key` | Inspiziert einen Host-Fingerabdruck oder vertraut ihm explizit |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Listet Sitzungen auf, die diesem Aufrufer gehören |
| `omnitron terminal close` | Schließt ein eigenes Terminal |

## Datei-Workspace {#file-workspace}

`omnitron files` teilt sich den auditierten Dateidienst der Console. Zu den Befehlen gehören `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden ein beobachtetes `--version`. Für ein einzelnes Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Siehe [Datei-Workspace](./files.md) für Flags, Beispiele, Eigentümerschaft, Grenzwerte und Wiederherstellung.

Das Stack-Stop/Status-JSON enthält eine dauerhafte `stopOperation` mit
Bestätigung pro Node. Eine verlorene Antwort gilt als unbestätigt, und die CLI
beendet sich mit Fehlerstatus, bis jeder erforderliche Node den Stopp
bestätigt. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Wiederholungsversuche, bestehende Zuweisungsbindungen und
Upgrade-Voraussetzungen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was jede Komponente tut
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich tun
- [Dienste-Referenz](./services-reference.md) — die RPC-Oberfläche, die jeder
  CLI-Befehl anspricht
- [Console](./console.md) — das GUI-Äquivalent
