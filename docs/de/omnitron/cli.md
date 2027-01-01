---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Schlagen Sie Befehle nach Aufgabe nach, prüfen Sie, was ein Review autorisiert, und finden Sie den passenden Operator-Leitfaden."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "5b274b0a0ab6cc68"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist das einzige Binary. Verwaltungsbefehle nutzen Netron RPC
über `~/.omnitron/daemon.sock`. Lokale Build-, Konfigurations- und
Migrationsbefehle werden im CLI-Prozess ausgeführt; Anwendungsmigrationen
können auch ohne laufenden Daemon ausgeführt werden.

Verwenden Sie `omnitron <group> <command> --help`, um die Optionen Ihrer Installation zu prüfen. Diese Seite folgt der [Quellrevision im API-Index](../reference/api-index.mdx). Einige Befehle erfordern einen neueren Controller als den in einem veröffentlichten Paket.

## Laufenden Node prüfen {#check-a-running-node}

Beginnen Sie mit schreibgeschützten Prüfungen. Ersetzen Sie `edge` durch einen Namen aus der Liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Was Sie wissen möchten | Wo Sie nachsehen sollten |
| --- | --- |
| Welcher Code hat die Anfrage gesendet? | Die CLI-Version gehört zu dem Rechner, der den Befehl ausführt – auch bei einer Remote-Anfrage. |
| Wurde der gesamte Node aktualisiert? | Vergleichen Sie das Paket und den Git-Commit in jeder Backend-, Owner- und Guardian-Zeile. Ein Backend-Handoff kann die anderen Rollen auf einem älteren Build belassen. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung und die Owner-Epoche, bevor Sie den Prozesszustand interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse enthalten. Vergrößern Sie Ihr Terminal und lesen Sie die eingerückten Prozesszeilen für deren Namen, Zustände und PIDs. Ein Bindestrich bedeutet, dass für diese Zeile keine PID übermittelt wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` für eine Health- und Release-Bestätigung. Ein Online-Prozess kann dennoch auf eine Abhängigkeit warten. |

Ältere Peers lassen möglicherweise eine Version oder Kindprozesse weg. Behandeln Sie `not reported` als fehlenden Nachweis. Für Automatisierungen fordern Sie `omnitron --json remote status edge` an und inspizieren die zurückgegebenen Rollen und Anwendungsgenerationen.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage aus und geben Sie die Namen aus `omnitron stack list` ein.
Dieser Builder formatiert ausschließlich schreibgeschützte Befehle. Die Namen
verbleiben in Ihrem Browser. Führen Sie den erzeugten Befehl selbst gegen den
vorgesehenen Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie anschließend auf
zwei fehlerfreie Beobachtungen derselben Prozesse. Ändern Sie `reports` und
`dev` auf Ihr Projekt und Ihren Stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Zwischen zwei Beobachtungen kann ein Ersatzprozess
online gehen. Die CLI prüft die Generation, PID und Neustartanzahl jedes
Prozesses sowie die Release-, Start- und Infrastrukturnachweise. Eine Änderung
der Identität startet ein neues Beobachtungspaar. Ein Timeout lässt den Stack
unverändert.

Wenn eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management),
bevor Sie sich für einen Start entscheiden. Für einen Remote-Transfer vergleichen
Sie den Vorgang mit dem [Deployment-Datensatz](#trace-a-deployment). Sie können
denselben Bereich auch [in der Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Env                              | Wirkung                                                 |
| ----------------------------------------- | ------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Maschinenlesbares JSON; unterdrückt Spinner und Styling |
| `--version`                               | CLI-Version ausgeben                                    |
| `--help`                                  | Befehlsspezifische Hilfe                                |

Befehle, die `--json` unterstützen, geben genau ein `{ "ok": true, "data": ... }`-Ergebnis
auf stdout aus; Fehler verwenden `{ "ok": false, "error": ... }` auf stderr.
Maschinenlesbare Ausgabe ist ein expliziter Aktionsvertrag. Nicht unterstützte
Befehle lehnen das Flag **vor dem Laden oder Ausführen ihrer Aktion** mit
Exit-Code `2`, Code `JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"` ab;
sie führen den Vorgang nicht erst aus, um sich danach über dessen Ausgabe zu
beschweren. Dies gilt auch für `OMNITRON_OUTPUT=json`, verschachtelte Befehle
und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet
`JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Sein Vorgang wurde
möglicherweise abgeschlossen: Prüfen Sie den Zustand, bevor Sie einen erneuten
Versuch starten. Endliche Befehle validieren ihre Ausgabe und leeren stdout sowie
stderr vor dem Beenden, sodass große Log-Exporte beim Pipen in einen anderen
Prozess vollständig bleiben. Prüfen Sie sowohl das JSON-Ergebnis als auch den
Exit-Status.

## Befehlsindex {#command-index}

| Gruppe | Befehle |
| ------ | ------- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Austausch** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokale Runtime-Updates** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **OS-Supervision** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **Controller-Builds & Releases** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Release-Zulassung** | `stack check-release <project> <stack> <id>` |
| **Development-SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologie** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **App-Lebenszyklus & Watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Information & System** | `list` (Alias `ls`), `status`, `config`, `init`, `system`, `audit` |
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
| **Pipelines** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Backup** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodes** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Zugriff & Dateien** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Wissensdatenbank** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topologie-Workspace {#topology-workspace}

`omnitron topology refresh <project> [stack]` erfasst Bootstrap-Abhängigkeitsdeklarationen
explizit in einer privaten SQLite-Datenbank, ohne Anwendungen zu starten. Der Befehl
erfordert Admin-Rechte, verwendet begrenzte separate Reader-Prozesse und gibt
anwendungsspezifische Fehler zurück, während die letzten erfolgreichen Metadaten
erhalten bleiben. Lesezugriffe auf den Graphen bleiben für Viewer verfügbar.
Aktualisieren Sie nach Anwendungs- oder Abhängigkeits-Rebuilds; prüfen Sie
Quell-/Erfassungszeiten sowie Abdeckungswarnungen mit `project topology` oder
`topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um die
Deklarationen eines vorbereiteten Kandidaten für einen unabhängig verwalteten
lokalen Stack auszulesen. Der Administrator kann diese erfassen, während das
vorherige Release läuft. Siehe [Lokale Release-Vorbereitung](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` vergleicht die deklarierte
`capacity`-Policy des Stacks mit konfigurierten, bereiten und geplanten Replikaten
und stellt berechtigte Ergänzungen optional für den Topologie-Entwurf bereit.

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte und
beobachtete Platzierung aus. `export` schreibt portables JSON;
`draft <project> <stack> <file>` speichert einen revisionsgeschützten Entwurf;
`plan` validiert ihn; `apply <project> <stack> <plan-id>` akzeptiert dieses Ziel.
Die Annahme ändert weder die ausführbare Konfiguration noch führt sie eine
Migration aus. Siehe [Topologie-Review, Berechtigungen und Limits](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig
`omnitron.migrations.ts`. `--config` wählt eine Konfiguration aus; `--daemon`
wählt explizit die Daemon-Datenbank aus. `up --dry-run` zeigt eine Vorschau,
`up --to NAME` wählt ein Präfix und `down --steps N` macht ein Suffix rückgängig.
`verify` beendet sich mit Exit-Code 2, wenn die Integrität unbekannt ist oder
nicht übereinstimmt. Direkte `up`- und `down`-Aufrufe erfordern eine
Standalone-Installation. Für eine Schema-Änderung an einem geclusterten Controller
verwenden Sie den geprüften Backend-Schema-Workflow. Siehe [Migrationskonfiguration und -wiederherstellung](./migrations.md).

## Backend-Austausch {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon die residente Ausführung unterstützt. `backend upgrade <sealed-dist> --check` validiert ein Kandidaten- und ein Rollback-Artefakt. Ohne `--check` wird nur ein Backend im Resident-Modus ersetzt. `backend abort <checkpoint>` bricht die Vorbereitung vor der Stilllegung ab; `backend recover <checkpoint>` lehnt es ab, ein nicht zugehöriges aktives Backend zu verdrängen; es kann einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde.
Übergeben Sie `--check` (`omnitron --json backend recover <checkpoint> --check`) für eine schreibgeschützte Prüfung einer unterbrochenen Aktivierung, solange die öffentliche Backend-API nicht verfügbar ist; `--check` gewährt niemals Kontrolle, schreibt keine Quittungen (Receipts) und startet kein Backend.
Bei einer verwalteten macOS-Benutzerinstallation, deren wiederhergestellte vorbereitete Quelle ein Ready-Zertifikat veröffentlicht hat und anschließend unter einem `unconfirmed`-Hold beendet wurde, führen Sie `omnitron --json backend recover --certified-source --check` aus, um den zertifizierten Datensatz zu prüfen, und `omnitron --json backend recover --certified-source --review <sha256>`, um die Fortsetzung derselben Version zu autorisieren, ohne dies mit einem Checkpoint-Argument oder anderen Recovery-Flags zu kombinieren. Die Übergabe von `--review` zusammen mit einem positionalen Checkpoint wird abgelehnt, sodass eine Prüfung nicht versehentlich eine Wiederherstellung ausführt.

`omnitron backend install <sealed-runtime>` kopiert ein verifiziertes Release ohne Aktivierung in den dauerhaften Speicher. `omnitron backend installation --json` meldet dessen Startauswahl sowie eine unvollendete Aktivierung. `omnitron backend select <sha256>` wählt ein installiertes Release nur aus, während Backend und Execution-Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dies übernimmt die Auswahl nach Erreichen der Bereitschaft und bewahrt das Rollback. Der stabile Launcher befindet sich unter `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI und behält zugleich den separaten Management-Bootstrap für die Wiederherstellung bei. Falls ein vorheriges Update den Launcher auf einem älteren Release belassen hat, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dadurch wird die ausgewählte installierte Runtime verifiziert und der Launcher unter dem Installations-Lock atomar aktualisiert. Es wird dabei kein anderes Backend ausgewählt und es werden keine Dienste oder Anwendungen neu gestartet; eine unvollendete Aktivierung wird abgelehnt. Routinemäßige Hilfe- und Versionsaufrufe lesen die private Auswahl, ohne die vollständige Backend-Artefakt-Zulassung zu wiederholen; Backend-Starts und -Übergänge verifizieren weiterhin die vollständige versiegelte Runtime.

Installieren Sie vor der Planung eines Owner-Neustarts den Kandidaten und führen Sie anschließend dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check
```

Das Ergebnis identifiziert das aktuelle sowie das vorgeschlagene Release und den Migrationsumfang; das JSON meldet außerdem `directPairRestartProtocol: 1`, wenn ein direkter kalter A→C-Austausch unterstützt wird, sowie `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) für über einen User-Service-Controller verwaltete Apps, die vor einem Owner-Wechsel eine erneute Auslieferung oder Quittungsprüfung benötigen. Sie können diese Prüfung ausführen, während Anwendungen online sind. Bei der Auswahl werden die Prüfungen unter dem Installations-Lock wiederholt, nachdem Backend und Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht seine vollständige SQLite-Migrations-Registry in beiden Releases. Controller, eingebundene (enrolled) Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Registries. Geänderte Worker-Migrationen erfordern einen separaten Datenübergang. Eine erfolgreiche Prüfung der kalten Auswahl belegt keine Kompatibilität mit dem laufenden Owner. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Eine warme Backend-Prüfung erfordert `backendHandoffReviewProtocol: 1` auf Controller und Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften Controller, den Konfigurations-Digest und die exakten Backup-Versuche. Beim Anwenden können nur genau diese eigenen Versuche über ihre Journal-Revisionen abgebrochen werden. Der Kandidat validiert vor der Stilllegung weiterhin den eingefrorenen Checkpoint; die Prüfung veröffentlicht kein Recovery-Zertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang. Ein eigenständiges Upgrade holt eine frische Zulassung innerhalb desselben Befehls ein; ein separates `--check` ist eine Inspektion, keine dauerhafte Freigabe. Fleet- und local-sync-Pläne behalten ihre geprüfte Autorität über mehrere Aufrufe hinweg bei.

Für unterstützte unabhängige Dienste zeichnet `omnitron backend guardian prepare <sealed-runtime>` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan>` wendet ihn an oder setzt ihn fort, während Execution-Owner und Anwendungsprozesse erhalten bleiben. Das bestehende Backend-Release wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank und speichert einen Plan für explizit geprüfte kompatible Erweiterungen. `omnitron backend schema apply <plan>` wendet ihn an oder setzt ihn unter dem gemeinsamen Migrations-Lock fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie die exakte Datenbankhistorie. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder Rollback zwischen seinen beiden versiegelten Releases. Legacy-Brücken, geänderte Definitionen, fremde Datenbanken und lokale Node-Schemaübergänge werden abgelehnt.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine kalte Auswahl nach einer bereits angewendeten Master-Erweiterung zu. Der Befehl prüft die privat veröffentlichte Quittung, die ursprünglichen versiegelten Releases, die tatsächliche Datenbank sowie die vollständige Migrationshistorie. Ein späterer Kandidat muss exakt denselben Master- und Node-Migrationsbaum wie das Ziel des Plans aufweisen. Der Befehl inspiziert die Datenbank lediglich; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Die eigentliche Auswahl erfordert weiterhin ein gestopptes Backend und einen gestoppten Owner. `--check` führt zudem die reguläre Infrastrukturprüfung durch und kann ablehnen, solange ein anderer Vorgang ungelöst bleibt.

Verwenden Sie für `backend upgrade --check` die CLI des Kandidaten. Dadurch werden vor dem Draining oder Delegieren die deklarierten Lifecycle-Verträge des Owners geprüft; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, wenn das Backend diese meldet.

### Wiederherstellung nach einem Absturz des Execution-Owners {#recover-after-an-execution-owner-crash}

Ein unsauberes Beenden des Owners kann Anwendungsprozesse am Leben lassen. Ein neuer Owner kann deren native Prozess-Handles nicht übernehmen, und der reguläre Start lehnt eine unsaubere Quittung vom selben Boot-Vorgang ab. Sichern Sie die Absturzbelege und bereiten Sie ein Node-spezifisches Draining und Rollback vor, bevor Sie überlebende Anwendungen stoppen.

Unter macOS mit launchd oder Linux mit systemd-Systemdiensten versiegelt `omnitron backend owner-reconcile prepare <worker-pids>` einen privaten Wiederherstellungsplan. Geben Sie jede aufgezeichnete Anwendungs-, Worker- und Nachfolge-PID vor dem Absturz als kommagetrennte Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslaufzeiten, den Host-Boot, konfigurierte Dienste, das Controller-Journal sowie die unsaubere Owner-Quittung. Linux zeichnet zudem die konfigurierten cgroups auf; macOS zeichnet die launchd-Domäne, die native Boot-Session, beobachtete Nachfolgeprozesse und deren beibehaltene Prozessgruppen auf. Der Befehl schreibt ausschließlich private Plan-/Siegeldatensätze; er öffnet kein SQLite, stoppt keine Dienste und sendet keine Signale an Anwendungen. Geänderte oder unversiegelte Legacy-Pläne erfordern eine neue Vorbereitung.

Nach dem separat genehmigten Draining setzt `omnitron backend owner-reconcile acknowledge <absolute-plan>` voraus, dass die alten Owner-Identitäten beendet sind, beide konfigurierten Dienste gestoppt sind, beobachtete Ownership-Gruppen leer sind, jede aufgezeichnete Laufzeit beendet ist und Execution-Sockets aus dem Kernel entfernt wurden. Unbekannte oder unvollständige Beobachtungen sowie eine geänderte Konfiguration, ein geändertes Journal, eine geänderte Boot-Session oder ein geänderter Plan lehnen die Wiederherstellung ab. Nur ein nachweislich verwaister Owner-Socket darf entfernt werden. Die ursprüngliche unsaubere Quittung wird archiviert; sie wird niemals geändert, um ein sauberes Herunterfahren vorzutäuschen.

Unter macOS deckt dieser Nachweis die angegebenen Identitäten, beobachteten Nachfolgeprozesse und beibehaltenen Prozessgruppen ab. Reguläre launchd-Benutzer verfügen über keine cgroup-äquivalente Eingrenzung: Ein bereits abgekoppelter und neu zugeordneter (reparented) Prozess, der nie in dieser Kohorte aufgezeichnet wurde, lässt sich nicht zuverlässig auffinden. Beziehen Sie unabhängig aufgezeichnete Nachfolgeprozesse ein und überprüfen Sie das Draining; werten Sie eine leere Prozessnamensuche niemals als Beleg. Native `ps`-, `launchctl`-, `sysctl`- und `lsof`-Beobachtungen müssen allesamt erfolgreich sein.

Die macOS-Boot-Grenze verwendet `kern.bootsessionuuid`, gemeinsam mit der Prüfung der Prozesslaufzeit. Historischer `kern.boottime`-Text kann driften, während derselbe Kernel weiterläuft; ein geänderter Zeitstempel beweist niemals einen Neustart. Eine unsaubere Legacy-Quittung erfordert eine explizite Bereinigung (Reconciliation), selbst wenn ihr Text abweicht. Ein neuer Plan bindet die aktuelle UUID und bewahrt gleichzeitig die vollständige Originalquittung sowie deren Hash. Alte Pläne auf Basis von Boot-Time-Text müssen neu vorbereitet werden. Tatsächlich saubere Legacy-Quittungen bleiben für einen normalen Start berechtigt. Veraltete oder fehlerhafte Log-Writer-Identitäten bleiben unbestätigt, solange ihre PID lebt; Diagnosen erläutern die Unsicherheit, und die Wiederherstellung wird erst fortgesetzt, nachdem der native Prozessabbruch festgestellt wurde.

Ein kompatibler Ersatz-Owner konsumiert die Bestätigung einmalig unter einem Kernel-Lock, bevor er Anwendungen startet. Linux verwendet `flock`; macOS verwendet das native `lockf`. Node behält den gesperrten Dateideskriptor nach Beendigung des Helpers bei; das Beenden des Prozesses gibt ihn frei, ohne eine Lock-Datei zu löschen oder einer veralteten PID zu vertrauen. Ein dauerhafter Consume-Datensatz verhindert zudem eine Wiederholung (Replay), wenn die endgültige Veröffentlichung der Bestätigung fehlschlägt. Diese privaten Datensätze schützen vor versehentlichen Race-Conditions und unterbrochener Wiederherstellung; sie sind keine Attestierung gegenüber einem anderen Prozess mit derselben Dateisystem-UID.

Ein fehlgeschlagener Start erfordert einen neuen Plan und frische native Belege. Eine ältere Runtime ohne diesen Wiederherstellungsvertrag kann erst wiederhergestellt werden, nachdem ein Ersatz ein tatsächlich sauberes Herunterfahren abgeschlossen hat. Versprechen Sie nach einem weiteren Owner-Absturz kein bedingungsloses Rollback auf ein altes Binary. Eine automatische Übernahme verwaister Prozesse ist nicht implementiert.

Siehe [Anforderungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` ist für die Verifizierung nativer Artefakte zuständig. `omnitron runtime update`
übernimmt einen geprüften Übergang der lokalen Supervision, der Console und der erfassten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifiziert die versiegelten Dateien, Links, Ausführungsrechte und Host-Kompatibilität, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Installiert den verifizierten Kandidaten und erfasst die aktuelle Installation, Stack-Auswahlen, Infrastruktur sowie den Wiederherstellungsplan |
| `omnitron runtime update apply <digest>` | Überprüft genau diesen SHA-256-Plan erneut und wendet ihn einmalig an |
| `omnitron runtime update status [digest]` | Liest den dauerhaft gespeicherten Beleg offline aus. Wird ein Digest angegeben, wird zusätzlich der installierte Kandidat geprüft. |
| `omnitron runtime update reconcile <digest>` | Akzeptiert einen vollständig beobachteten, aktiv ausliefernden Kandidaten ohne Stoppen, Starten oder erneutes Ausführen einer Operation |
| `omnitron runtime update recover <digest>` | Gibt eine unterbrochene Zulassung vor dem Herunterfahren frei oder stellt nach einem Prozessübergang die vorherige Installation wieder her und prüft sie |
| `omnitron runtime update reserve <directory>` | Registriert vor dem Build ein temporäres Build-Arbeitsverzeichnis unter der lokalen Bereinigungssperre |
| `omnitron runtime update discard <directory>` | Gibt ein registriertes temporäres Build-Arbeitsverzeichnis frei und entfernt es, sobald es nicht mehr benötigt wird |

Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` zeilenweise
Fortschrittsereignisse auf stderr auszugeben. Bei einem unveränderten Entwicklungsbereich
in einem sauberen Omnitron-Checkout prüft `pnpm exec xec update local-auto --status`
den aktuellen Beleg, und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
zeigt eine Vorschau des nächsten qualifizierten Commits an oder wendet ihn über `local-sync` an.

Um den Fortschritt während eines lokalen Updates abzurufen, führen Sie `omnitron runtime update status` aus.
Agents können `omnitron --json runtime update status --journal` verwenden,
um den Beleg auch dann auszulesen, wenn der Daemon beendet ist oder der Kandidat nicht verfügbar ist.
`receipt.phaseEnteredAt` zeichnet den ersten Zeitpunkt auf, zu dem der Updater die jeweilige Phase betreten hat.
Für einen verifizierten Pfad zur ausführbaren Datei fordern Sie `omnitron --json runtime update status <digest>` an.

Führen Sie Xec aus einem sauberen Omnitron-Checkout aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Prüfen Sie den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Einschränkungen
bei der Wiederherstellung, bevor Sie das Update anwenden. `pnpm exec xec update local-sync --review <digest>`
führt den Übergang durch und kann die aufgeführten Anwendungen neu starten. Prüfen Sie nach einer
unterbrochenen Antwort `pnpm exec xec update local-sync --status`; wiederholen Sie keine unsichere Operation.
Wenn der Kandidat bereits den geprüften Zustand bereitstellt, verwenden Sie
`pnpm exec xec update local-sync --review <digest> --reconcile`.
Die Wiederherstellung erfolgt über `pnpm exec xec update local-sync --review <digest> --rollback`.
Das Cache-Verzeichnis muss exklusiv dem aktuellen Benutzer gehören. Xec verwendet eine verifizierte
Runtime für denselben Commit und denselben nativen Node-Producer wieder; ein geänderter Checkout erfordert
eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es zudem den abgeschlossenen lokalen
Release-Build für genau diesen Commit, diese Plattform, Architektur und Node-Version.
Die Bytes werden vor der Verwendung lokal verifiziert, ohne weiteren Build, Archivkopie oder
CI-Anfrage. Ein ungültiges ausgewähltes Artefakt schlägt bei der Verifizierung fehl, anstatt stillschweigend
auf einen anderen Build zurückzufallen. Die Vorbereitung aktiviert die Runtime noch nicht.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen Dateisystem-Nachweis
ihres verifizierten Ziels bei. Bei der Wiederverwendung werden Identität, Berechtigungen,
Eigentümerschaft und Änderungszeit jedes Eintrags geprüft, ohne dieselben Inhalte erneut zu lesen. Eine geänderte Datei,
ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig; das Wiederherstellen der alten Bytes kann ihn nicht wiederbeleben.
Ein neuer Prozess oder eine eigenständige Kopie verifiziert unabhängig. Ein serialisierter Pfad und
ein SHA-256 berechtigen niemals dazu, die Verifizierung zu überspringen.

Beim Paketieren werden bis zu vier unabhängige Pakete gemeinsam kopiert. Bei der Installation
werden bis zu 16 reguläre Dateien gemeinsam auf den Datenträger festgeschrieben, anschließend die Verzeichnisse nach ihren untergeordneten Einträgen. Jede
Phase wartet auf ihre zugelassene I/O, bevor ein Fehler zurückgegeben wird, und die Installation
wird erst nach erfolgreicher Verifizierung und Dauerhaftigkeit veröffentlicht. Diese Begrenzungen reduzieren
serielle Arbeit, ohne die Zulassung für Backups, Live-Zustand oder Rollback zu verändern.

In Omnitron-Repository-Builds, die `1ffcb13c` enthalten, gibt `local-stage` den
Installationsbeleg zurück, sobald die versiegelte Runtime installiert ist. `local-sync`
gibt den vorbereiteten Plan zur Prüfung zurück. Ein separater Prozess gibt das temporäre
Build-Verzeichnis wieder frei. Behalten Sie bei der Prüfung der Bereinigung dasselbe `OMNITRON_DEV_CACHE` bei.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jedes registrierte
Arbeitsverzeichnis, dessen letzten Entfernungsversuch und etwaige Fehler anzuzeigen, oder
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`,
um nicht referenzierte installierte Runtimes unter
`$OMNITRON_HOME/runtime/releases/` zu prüfen und auszumustern (wobei die 5 neuesten Versionen, kürzlich
geänderte Verzeichnisbäume sowie aktive/Rollback-/Docker-Referenzen geschützt bleiben). Nach einer Unterbrechung führen Sie
`pnpm exec xec update local-cleanup` aus, um fortzufahren. Saubere lokale Commits verwenden einen
verifizierten eingefrorenen `node_modules`-Baum unter `.runtime-build.lock` wieder, und Prüfungen auf freien Build-Speicherplatz
erkennen macOS-Disk-Image-Trägervolumes automatisch (erhöhen Sie die Untergrenze von 1/64 der Kapazität,
begrenzt auf 1–8 GiB, über `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Zu den unterstützenden Xec-Update-Unterbefehlen gehören außerdem `xec update revalidate`,
`xec update reattest`, `xec update deploy` und `xec update host-auto`. Der Worker prüft vor dem Entfernen
die Identität des Verzeichnisses sowie die Build-Sperre. Die installierte Runtime und der Update-Beleg
bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung erfolgt im Hinblick auf laufende Vorgänge schreibgeschützt. Ihr Plan benennt genau
die lokal gehaltenen Backup-Versuche, die beim Anwenden des Updates abgebrochen werden dürfen. Wiederherstellungen,
unbekannte Ergebnisse und Operationen ohne bestätigte lokale Eigentümerschaft blockieren weiterhin die
Zulassung; sie werden niemals als erfolgreicher Abbruch gewertet.

Der Gesundheitszustand der vorbereiteten Anwendung bleibt bis zur abschließenden Verifizierung die Mindestanforderung
für die Akzeptanz. Bei `apply` wird ein schlechterer Zustand vor der Zulassung oder vor Prozessänderungen
abgelehnt; der geprüfte Plan wird nicht durch eine schwächere Ausgangsbasis ersetzt. Eine reine Verbesserung
erhält den Digest. Andere Änderungen, einschließlich Anwendungsgeneration,
Konfiguration, Rollen und Infrastruktur, erfordern weiterhin die bestehenden Prüfungen.
Kaltstart-Infrastrukturvorschauen validieren beibehaltene Gateway-Generationen des Projekt-Checkouts
und kennzeichnen Ablehnungen mit typisierten `issue`-Codes
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), sodass ein fehlerhafter oder nicht verifizierter Peer-Dienst
getrennt vom Gateway selbst gemeldet wird.
Dadurch wird eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe
[Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest bei. Beim Vergleich seiner
Neustart-Intention werden ausschließlich `loadedAt`-Zeitstempel des Projekts ausgenommen, sodass das erneute Laden identischer
Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung,
Release-Auswahlen und Owner-/Inventar-Identitäten bleiben gebunden.

Die endgültige Akzeptanz beobachtet Rollen, Anwendungen, Gesundheit, Quell-Watches, beibehaltene
Startdefinitionen, Console und native Container unter einer gemeinsamen Frist von 15 Minuten.
Eine explizit ausstehende Start- oder Bereitschaftsbeobachtung kann innerhalb dieses Zeitbudgets abgeschlossen werden.
Eine geänderte Intention oder fremde Eigentümerschaft führt zur sofortigen Ablehnung. Ein verlorener Lesevorgang oder eine
abgelaufene Beobachtung zeichnet `recovery-required` auf, ohne einen möglicherweise gesunden Kandidaten
automatisch auszumustern. Prüfen Sie den Beleg und gleichen Sie den vollständigen Betriebszustand ab,
oder fordern Sie eine Wiederherstellung an; keine der beiden Operationen wiederholt einen unsicheren Start.

Eine mit `af43c7e3` gebaute CLI meldet das abgelaufene Zeitbudget in `details.timeoutMs`.
Wenn ein Subsystem eine ausstehende Beobachtung gemeldet hat, nennt `details.lastObservation`
dessen Phase, Grund und eine eventuell gemeldete PID. Derselbe Grund erscheint in
`receipt.error`, wenn Sie das Update offline prüfen. Eine `console`-Beobachtung
kann auf eine ausstehende Console-Veröffentlichung hinweisen. Eine `applications`-Beobachtung kann
die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Beim Anwenden des geprüften Digests wird zunächst `draining` aufgezeichnet. In Builds, die
`d52ccdde` enthalten, weist ein Plan mit `consolePublication` den neuen nginx-Container zu,
während die aktuelle Console und die Anwendungen noch aktiv ausliefern. Dessen native ID, Port,
Konfiguration und gemounteter Build müssen dem Plan entsprechen. Der Beleg zeichnet Start und Abschluss der
Zuweisung in `consoleAllocation.target` auf. Sobald die alte Console ihre Adresse freigibt,
startet der Controller denselben Container und liest dessen Build-Stempel über HTTP aus.
Eine verlorene Docker-Antwort wird anhand der aufgezeichneten ID abgeglichen.

Auf einer macOS-Instanz mit `d52ccdde` kann launchd das Beenden des Dienstes abschließen,
während der ursprüngliche nginx-Container noch den Namen und Port der Console hält. In
diesem Fall meldet das Update `The canonical Console belongs to another
allocation` und hält den Anwendungsstart zurück. Derselbe Fehler kann auf diesem Build die Wiederherstellung
blockieren. Prüfen Sie die ursprüngliche ID in `plan.consolePublication.containerId`,
den Zuweisungsbeleg und den über HTTP ausgelieferten Build, bevor Sie eine betreiberunterstützte
Wiederherstellung veranlassen. Bewahren Sie den vorhandenen Container und seine Konfiguration auf,
bis die ausliefernde Identität zweifelsfrei festgestellt wurde.

Der mit `d1068168` gebaute Koordinator verifiziert nach dem überwachten Herunterfahren, welcher Container den
öffentlichen Namen hält. Er gibt den geprüften Vorgänger anhand seiner vollständigen Docker-ID frei,
bevor er den ausgewählten Controller startet. Falls Docker die Antwort verliert,
beobachtet die Wiederherstellung diese ID mithilfe desselben Ausmusterungsbelegs. Ein
anderer Container unter dem öffentlichen Namen blockiert die Operation. Das erneute Prüfen einer bereiten
Zuweisung behält den Zeitpunkt bei, zu dem sie erstmals bereit wurde.

Bei der Zulassung pausiert der Controller neue Backups und kann die im Plan aufgeführten unvollendeten
Versuche abbrechen. Ein Versuch, der bereits abgeschlossen wurde, wird beobachtet, ohne
ihn erneut auszuführen. Der Controller
verlangt anschließend ein frisches Wiederherstellungszertifikat und eine unveränderte Neustart-Intention,
bevor ein Prozess beendet wird. Ein neuer Backup-Versuch oder eine geänderte aktive Revision
erfordert eine erneute Prüfung. Der aktive Controller kündigt für diesen Zulassungsvertrag
`runtimeRestartAdmissionProtocol: 1` an.

Die Pause überdauert den Backend-Austausch: Der neue Controller liest denselben nativen
Update-Beleg, bevor er Zeitpläne wiederherstellt und Backup-Effekte zulässt. Gespeicherte
Zeitpläne werden fortgesetzt, nachdem `accepted`, `rolled-back` oder `aborted` dauerhaft gespeichert wurde – selbst
wenn die CLI-Antwort verloren ging. Während der Haltephase prüft ein einzelner bereichsbezogener Observer den
Beleg nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und überschreibt niemals die
Zeitpläne des Betreibers. `omnitron backup schedules` meldet die Pause; das zugehörige JSON-Feld
`admission` enthält den Update-Digest bzw. die Update-Phase oder einen `unconfirmed`-Grund, falls
der Nachweis fehlt oder ungültig ist.

Schlägt die Zulassung vor dem Herunterfahren fehl, hebt das Update seine eigene Pause auf und zeichnet
`aborted` auf; Anwendungen laufen ohne Rollback-Neustart weiter. Eine verlorene Freigabebestätigung
hinterlässt `draining` im Beleg. Die Wiederherstellung dieser Phase gibt lediglich die
Zulassung desselben Plans frei, ohne Anwendungen zu stoppen oder wiederherzustellen.
`omnitron backend status` meldet weiterhin alle Aktivitäten und Wiederherstellungsblocker.

Das Rollback-Backend muss ebenfalls den geprüften Stack-Start unterstützen, es sei denn, jeder Stack
verfügt bereits über exakt dieselbe gespeicherte Prüfung zur Infrastrukturerhaltung. Die Installation eines neuen
Kandidaten fügt diese Fähigkeit der vorherigen Runtime nicht hinzu. Prüfen Sie bei einer älteren
Installation zunächst einen reinen Backend-Übergang mit
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Nachdem dieser Übergang geprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor.
Der reine Backend-Schritt bewahrt den Owner und die Anwendungen; der nachfolgende lokale
Plan deckt deren Neustart ab und behält das aktualisierte Backend für den Owner-Rollback bei.
Umfang und Wiederherstellungsvertrag finden Sie unter [Backend-Übergabe](./backend-handoff.md).

Programmatische Verifizierer importieren `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` oder
`runtimeDigestRecord` aus `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` gibt eine `assertUnchanged()`-Prüfung für einen verifizierten
Dateisystem-Snapshot (`RuntimeArtifact`) zurück. Ein geänderter Snapshot macht den
Nachweis ungültig; er stellt keine dauerhafte Berechtigung zur Ausführung oder Aktivierung dar.

## Ein Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem Vorgang ab, den Sie verfolgen. Eine abgeschlossene Übertragung bestätigt nur die Zustellung. Prüfen Sie den Start und den Zustand jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie die gepinnten Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Inspizieren | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich der Umgebungswerte. Halten Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Wiederherstellungskopie verifizieren | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Knoten. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` verwendet den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erzeugt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Knoten gebunden ist. Der QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem gepinnten Verifizierer und der Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie die Blocker, bevor Sie etwas stoppen. |

### Eine verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Untersuchen Sie zunächst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich liest Belege (Receipts). Eine fehlende Antwort allein verrät Ihnen nicht, ob der Empfänger bereits gehandelt hat.

- **Bestätigen Sie für ein ausgewähltes Release die laufenden Generationen** mit `omnitron stack confirm-start <project> <stack>`. Geben Sie das ursprüngliche `--release`, den `--manifest`-Digest und die `--node-id` an. Dies prüft die laufenden Anwendungen, ohne eine weitere Kopie zu starten.
- **Bestätigen Sie bei einem vollständigen Stopp den ursprünglichen Vorgang** mit `omnitron stack confirm-stop <project> <stack>`. Gleichen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Bei einem unterbrochenen lokalen Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen, die nach dem Fehlschlagen einer Voraussetzung übersprungen wurden. Prüfen Sie die vorgeschlagene Liste, bevor Sie `--review` angeben.

### Eine unterbrochene Installation untersuchen {#inspect-an-interrupted-installation}

Verwenden Sie bei einer unterbrochenen passiven Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspektor. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und verifizieren Sie die Host- und Neustart-Nachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder das lokale Gegenstück `omnitron service recover-stage-fence` verwenden.

`omnitron service recover-installation` prüft einen abgestürzten Installer und dessen Lease. Ziehen Sie auf der registrierten Instanz nur das geprüfte Lease zurück. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie dessen Beleg (Receipt) zusammen mit dem Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt `omnitron.config.ts` automatisch im aktuellen Arbeitsverzeichnis oder in einem übergeordneten Verzeichnis.

| Option | Wirkung |
| --- | --- |
| `-c, --config <path>` | Expliziter Pfad zu `omnitron.config.ts` |
| `-p, --project <name>` | Anfänglicher Projektname (Standard: automatische Erkennung aus dem CWD) |
| `-f, --foreground` | Den Daemon direkt an das Terminal oder den Supervisor gebunden ausführen |
| `--no-infra` | Docker-Infrastruktur-Provisioning überspringen |
| `--no-watch` | File-Watching daemonweit deaktivieren |
| `--master` | Erster Start: als Master in einem Cluster konfigurieren |
| `--slave [host:port]` | Erster Start: als Slave konfigurieren; optionale Master-Adresse |
| `--webapp` / `--no-webapp` | Automatischen Start der Console-UI umschalten |

Der Start im Vordergrund übergibt die Kontrolle an den Daemon-Lebenszyklus, nicht an den Exit-Handler der CLI. Der Prozess stellt nach der Initialisierung weiterhin RPC bereit; Titan übernimmt das Herunterfahren. Wenn der Daemon bereits läuft, meldet ein weiteres `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon — fährt alle verwalteten Projekte, Stacks und Infrastruktur-Container dieser eigenständigen Installation geordnet herunter. Unterstützt das globale `--json` und beendet sich mit einem Exit-Code ungleich null, wenn das Herunterfahren fehlschlägt oder der Daemon nicht erreichbar ist.

### `omnitron release preflight` {#omnitron-release-preflight}

Prüft die Verfügbarkeit von Build-Tools, die konfigurierte Builder-Kapazität, aktive sowie eingereihte Jobs und die Unterstützung für die Veröffentlichung im Shared Store. Unterstützt `--json` für CI- oder Pipeline-Gates.

### `omnitron release builds [project]` {#omnitron-release-builds}

Listet Build-Jobs des Controllers auf, optional eingeschränkt auf ein registriertes `[project]`. Unterstützt `--json` für Agent- oder CI-Clients.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Liest einen einzelnen Build-Job anhand seiner ID aus, einschließlich seiner Gates, des Fortschritts und des letzten Fehlers. Übergeben Sie `--follow`, um Phasenübergänge bis zum Abschluss des Jobs zu verfolgen; unterstützt `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Bricht einen eingereihten oder laufenden Build-Job anhand seiner ID ab, ohne Slots anderer Projekte zu beeinträchtigen. Unterstützt `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Liest die Zulassungsentscheidung für ein Deployment auf einem lokalen oder entfernten Stack mit derselben schreibgeschützten Methode wie der Deployment-Dialog der Console aus. Unterstützt `--json` und beendet sich bei Ablehnung mit einem Exit-Code ungleich null.

| Option | Wirkung |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: einen Anwendungsneustart auf demselben Owner und mit beibehaltenen Containern prüfen |
| `--add-application <name>` | Zusammen mit `--infrastructure preserve` das Hinzufügen einer unabhängigen Anwendung (ohne Startabhängigkeiten oder Migrationen) auf einem Empfänger prüfen, der `stoppedStackReconciliation` unterstützt |
| `--return-expansion <digest>` | Zusammen mit `--infrastructure preserve` und `--deployment-review` die Rückkehr von einer Einzelanwendungs-Erweiterung prüfen |
| `--prepared <digest>` | Eine exakte vorbereitete Ersatzquelle erneut prüfen |
| `--recovery-release <id>` | Ein Rückkehr-Release prüfen, das für Schreibvorgänge auf dem migrierten Schema qualifiziert ist |
| `--recovery-run <uuid>` | Native Qualifizierungslauf-ID für das Wiederherstellungs-Release |
| `--recovery-probe <commit>` | Vollständiger Git-Commit der qualifizierten Anwendungs-Wiederherstellungs-Probe |
| `--first-write` | Überwachte Anwendungen und die Zulassung für den ersten Schreibvorgang bei einer additiven Migration untersuchen |
| `--verify-run <uuid>` | Eine native geschlossene physische Kopie während der First-Write-Inspektion erneut einlesen |

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon auf seinem Socket antwortet. Exit-Code `0` bedeutet erreichbar; ein Wert ungleich null bedeutet, dass der Daemon gestoppt oder nicht erreichbar ist. Unterstützt `--json`.

### `omnitron kill` {#omnitron-kill}

Beendet den lokalen Daemon-Prozess zwangsweise, wenn `omnitron down` nicht reagiert. Führt kein geordnetes Auslaufen (Draining) der Anwendungen durch; prüfen Sie anschließend die laufenden Prozesse und Owner-Belege.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im Resident-Modus hält der Owner die Anwendungen am Laufen, während der unabhängige Guardian das Backend überwacht. Im gekoppelten Modus (Coupled Mode) besitzt der Daemon auch die Anwendungsprozesse, sodass sein Ausfall diese unterbrechen kann. Betriebssystem-Überwachung und Anwendungsüberwachung haben getrennte Zuständigkeiten.

| Befehl | Wirkung |
| --- | --- |
| `omnitron service install` | Betriebssystem-Überwachung registrieren; der Resident-Modus erfordert ein gestopptes Backend und einen gestoppten Owner |
| `omnitron service install --prepare` | Unabhängige Owner-/Backend-Dienstdefinitionen vorbereiten, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vorbereiten |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Dienstkonto veröffentlicht seinen geprüften Überwachungsdatensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Installation und Start erfordern die exakte Prüfung. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Liest beide beibehaltenen Runtime-Vorschauen unter der dedizierten Linux-Dienstidentität aus. |
| `omnitron service system-transition <operation>` | Überwacht einen geprüften systemd-Paarübergang (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`); `--recovery-review` akzeptiert außerdem den SHA-256 einer vorhergehenden `prepared.json`, wenn ein inkompatibler, abgelehnter direkter Operator ersetzt wird. |
| `omnitron service uninstall` | Den überwachten Daemon stoppen und den Dienst entfernen |
| `omnitron service status` | Zeigt an, ob das Betriebssystem die Überwachung übernimmt und welchen Status es meldet |

Bei der Vorbereitung werden beide Rollen standardmäßig auf die ausgewählte versiegelte Runtime gesetzt. `--owner-runtime` wählt einen anderen bereits installierten, verifizierten Owner anhand seines vollständigen SHA-256 aus. Seine native ausführbare Datei und seine deklarierten Fähigkeiten müssen den Anforderungen des ausgewählten Backends genügen. Installieren Sie nach dem geprüften Herunterfahren mit demselben Owner-Hash, dem ausgewählten Backend-Hash und dem Dienst-Scope. Wiederholen Sie `service install --prepare` im gestoppten Zustand, um andere installierte Rollen zu prüfen. Der gespeicherte Plan muss weiterhin zu derselben Instanz, demselben Ausführungsverzeichnis, demselben Scope und denselben nativen Diensten gehören; seine validierte private Umgebung bleibt exakt erhalten, einschließlich Secrets, die in der aktuellen Shell fehlen. Ungültige gespeicherte Datensätze verweigern die Vorbereitung. Die Installation behält den strikten Rollenabgleich unter dem Runtime-Operations-Lock bei und erfordert gestoppte Prozesse sowie ruhende native Dienste; eine fehlende PID allein reicht nicht aus. Sie stoppt keine Dienste, wählt keinen Fallback aus und aktualisiert die Fähigkeiten eines alten Owners nicht automatisch. Reine Backend-Updates verwenden `backend upgrade` und behalten den aktuellen Owner bei.

| Plattform | Scope (`--scope user\|system`) | Was geschrieben wird |
| --- | --- | --- |
| macOS | `user` (Standard für Master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |
| Linux | `system` (Standard für Slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |

**Neustarts erfolgen nur bei Abstürzen**, sodass `up` und `down` ihre bisherige Bedeutung behalten. Ein geordnetes `omnitron down` beendet sich mit 0 und bleibt gestoppt; ein Absturz oder ein `SIGKILL` endet anormal und führt zu einem automatischen Neustart (`KeepAlive={SuccessfulExit:false}` unter launchd, `Restart=on-failure` unter systemd). Durch die Installation des Dienstes verlieren Sie `down` nicht.

Im gekoppelten Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die auch `omnitron up` forkt — ein Daemon-Codepfad mit zwei Startern — und dieser Einstiegspunkt hält eine Single-Instance-PID-Sperre, sodass niemals beide gleichzeitig binden können.

## Entwicklungs-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Quellanwendung
vor dem Start deren bestehende esbuild-Kontexte. Eine reparierte
Paketinstallation wird erneut aufgelöst, selbst wenn sich die Quelldateien
der Anwendung nicht geändert haben. CLI und RPC melden Erfolg nur für
bestätigt online befindliche Anwendungen; prüfen Sie einen fehlgeschlagenen oder
laufenden Start, bevor Sie es erneut versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | Bereitet den pnpm-Hook und das Distributions-Lockfile des Consumer-Workspace vor |
| `omnitron sdk dev [checkout]` | Wählt ein lokales SDK aus und überwacht es; `--stack <name>` aktiviert die Aktualisierung überwachter lokaler Anwendungen; `--reuse-only <digest>` verwendet einen verifizierten Build ohne Neubau wieder |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Baut das SDK, startet einen gestoppten lokalen Arbeitsbaum auf geprüfter Infrastruktur und setzt die Überwachung fort. Fügen Sie `--no-watch` für einen einzelnen Durchlauf hinzu. |
| `omnitron sdk status [--stack <name>] [--explain]` | Überprüft Importe und zeigt die aktive Quelle an. Bei einem Stack werden dessen SDK-Ausgaben und aktuelle Owner-Generationen mit den aufgezeichneten Aktualisierungsbelegen verglichen. `--explain` führt eine Offline-Diagnose der lokalen Registry-Metadaten, der Checkout-Revision/des Baums, von Lockfile/Eingaben, der aufgelösten SDK-Versionen und von `previous.identity` (`device-changed-without-uuid`; neue macOS-Belege binden APFS-Volume-UUID + Inode) durch, ohne den Owner zu kontaktieren (`admission: "not-checked"`). Unterstützt globales `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Bestätigt einen frischen `preserve`-Start (oder eine auf deklarierte `staticCheckoutFiles` beschränkte Änderung) auf einem unveränderten akzeptierten Registry-SDK, ohne andere Stacks zu berühren. |
| `omnitron sdk prepare [checkout] --check` | Ermittelt, ob die nächste Entwicklungsauswahl einen Wiederherstellungs-Snapshot benötigt. Lassen Sie `--check` weg, um ihn beizubehalten, während Consumer Anfragen bedienen. |
| `omnitron sdk reconcile --stack <name> --check` | Prüft einen aufgezeichneten SDK-Start gegen den Owner. Lassen Sie `--check` weg, um einen bestätigten Start abzuschließen. |
| `omnitron sdk adopt --stack <name> --check` | Überprüft bei gestoppten Consumern die aktuellen Dateien. `--review <digest>` akzeptiert den geprüften Zustand und behält den früheren unsicheren Versuch in der Historie. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Stellt einen geprüften eingefrorenen Registry-SDK-Übergang mit expliziten Rollback-Artefakten wieder her oder bereitet ihn vor (setzen Sie `OMNITRON_SDK_INSPECTION_PNPM` auf ein absolutes pnpm-Binary, wenn Sie ein paralleles lokales Projekt prüfen, das ein anderes pnpm festlegt) |
| `omnitron sdk vendored` | Stellt die committeten SDK-Archive wieder her und überprüft deren Lockfile-Integrität, installierte Dateien und transitive Pakete |
| `omnitron sdk recover [--stack <name>]` | Stellt beibehaltene SDK-Bytes und Abhängigkeitsbindungen ohne Neubau oder Neuinstallation wieder her |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl ist maschinenlokal.
Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl erstellt
keinen Hintergrund-Watcher. Lassen Sie diesen Befehl weiterlaufen oder nehmen Sie ihn nach dem Beenden wieder auf.

`recover` erfordert einen beibehaltenen Übergang mit verifizierter Dateieigentümerschaft
und gestoppten Quellanwendungen. Mit `--stack` wird zudem der benannte lokale Stack
geprüft. Es weigert sich, nicht zugehörige Änderungen oder Ausgaben zu überschreiben,
deren Eigentümerschaft vor einem unterbrochenen Build oder einer unterbrochenen
Installation nicht aufgezeichnet wurde. Die Wiederherstellung stellt Bytes und
Bindungen wieder her; sie startet Anwendungen nicht neu und bescheinigt nicht deren
Betriebsbereitschaft. Prüfen Sie `sdk status` und den geprüften Stack-Zustand, bevor
Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 überprüft `sdk status` außerdem die aktuellen Turbo-Build-Eingaben,
den nativen Node-Producer und die Ausgabe-Digests. Ein aktueller Build wird nur
gemeldet, wenn sie mit dem gespeicherten Build-Checkpoint übereinstimmen. Geänderte
Quellen oder Abhängigkeiten, ein unvollständiger Build oder ein älterer Checkpoint
erfordern einen Neubau mit `sdk dev`; die Prüfung installiert, baut oder startet
niemals Anwendungen neu.

Für einen Stack, auf dem eine bestätigte Registry-SDK-Installation läuft, überprüft
`sdk status --stack` außerdem neue Anwendungsgenerationen, die durch eine Kette
akzeptierter `local-sync`-Runtime-Updates erzeugt wurden (unter Verwendung der
schreibgeschützten `registrySdk`-Basislinie, die von `runtime update prepare`
angehängt wird, wenn ein verknüpfter `registeredPath` auf sein physisches `root`
verweist und aktive Generationen, Owner-ID, beibehaltene Stop-ID und Inventar über
prepare, admit, restore und accept hinweg übereinstimmen). `registrySdk` dient
ausschließlich als Basislinien-Nachweis für `sdk status --stack` — es verändert
niemals Installationsbelege und autorisiert weder SDK-Auswahl, Wiederherstellung,
Abgleich noch Migration, und es kann nicht durch einen abgebrochenen Plan, ein
Rollback, ein einfaches Stop/Start, `preservationRenewal` oder einen geänderten
Checkout ausgestellt werden. Während der SDK-Aufbewahrung melden Fortschrittszeilen
abgeschlossene reguläre Dateien, symbolische Links und logische MiB höchstens einmal
alle 2 Sekunden (sowie einmal bei `verify`).

Die SDK-Überwachung verwendet Xec Loader zur Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; Turbo-Eingaben entscheiden, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Eingaben in Turbo, einschließlich Generatoren und gemeinsam genutzter Konfigurationen. Nicht unterstützte oder unbegrenzte Watch-Roots erzeugen einen expliziten Fehler. Atomare Speichervorgänge werden erkannt, Änderungen zusammengefasst und während eines Builds vorgenommene Bearbeitungen anschließend verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine Neubau-Schleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein Repository mit vielen benannten Stacks. Registrieren Sie das
Repository einmal; Unterverzeichnis-Konfigurationen steuern Stacks zu diesem Owner
bei. Informationen zu Zusammensetzung und sicherer Konsolidierung finden Sie unter
[Projekte und Stacks](./projects.md).

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registriert ein Repository einmalig |
| `omnitron project configuration list <project>` | Listet eigene Konfigurationsquellen auf |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importiert jeden Quell-Stack; optionales `--registration` behält einen älteren Namespace bei |
| `omnitron project configuration detach <project> <name>` | Stellt eine importierte Quelle als eigenständige Registrierung wieder her, ohne Anwendungen neu zu starten |
| `omnitron project topology` (optionales Projekt, `--stack <name>`) | Konfigurierte Abhängigkeiten und Abdeckungswarnungen; unterstützt globales `--json` |
| `omnitron project list` (Alias `proj list`) | Listet registrierte Projekte auf |
| `omnitron project remove <name>` | Hebt die Registrierung auf (löscht keine Dateien) |
| `omnitron project scan` | Scannt App-Bootstraps und meldet deren Infrastrukturanforderungen |

Aliase: `omnitron proj` funktioniert genauso wie `omnitron project`.

## Stack-Verwaltung {#stack-management}

Ein *Stack* ist eine benannte Umgebung innerhalb eines Projekts (typische
Werte: `dev`, `staging`, `prod`). Stacks grenzen Deployments und
Infrastruktur auf eine Teilmenge der Apps des Projekts ein.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron stack list [-p project]` (Alias `stacks list`) | Alle Stacks über alle Projekte hinweg (filtern mit `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Neuen Stack erstellen (`-t, --type local\|remote\|cluster`, Standard `local`; `-a, --apps` kommagetrennte Namen oder `all`, Standard `all`) |
| `omnitron stack delete <project> <stack>` | Einen Stack löschen |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status pro App innerhalb des Stacks (sowie optionales Warten auf die Bestätigung eines Remote-Deployments) |
| `omnitron stack progress <project> [stack]` | Aktuellste Remote-Transfer-Beobachtung pro Stack, Node und App, einschließlich der Operations-ID und einer etwaigen Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Prüfung der Voraussetzungen und geplanter Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung [erhaltener Container-Beobachtungen](#revalidate-local) (`--checkout-restart` überbrückt ein früheres lokales Backend vor der Wiederherstellung nach Checkout-Gateway-Neustarts). Belässt Anwendungen wie vorgefunden im gestoppten oder laufenden Zustand. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung eines [lokalen Gateway-Lua-Reloads](#reload-local-gateway) auf einem laufenden lokalen Working-Tree-Stack mit erhaltenen Containern (`--revalidate` prüft nach einem Docker-Neustart). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Lokale Gateway-Änderung nach einem Kaltstart prüfen, ohne Anwendungen zu starten.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Fehlendes Release aus dem konfigurierten Store abrufen, Zielzulassung prüfen und Archive auf einem lokalen oder Remote-Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stack starten. Ein explizites Release wird zur dauerhaften lokalen Auswahl und bei späteren Starts wiederverwendet. Mit `--infrastructure preserve` wendet `--add-application` / `--return-expansion` eine Einzelanwendungs-Erweiterung an oder macht sie rückgängig. |
| `omnitron stack start <project> <stack> --working-tree` | Gestoppten lokalen Stack aus seinem registrierten Quellcode starten und seine Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes bei einem bestätigten Cluster-Stopp fortsetzen. Teilweise und unbestätigte Ergebnisse beenden sich mit einem Exit-Code ungleich null. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Jedes Ziel mit `--dry-run` prüfen. Standardmäßig werden Anwendungen und Container gestoppt, während Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um Anwendungen zu stoppen und gleichzeitig Container sowie Eigentümerschaft zu erhalten. Verwenden Sie für die Ausführung denselben Modus und denselben Digest. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details anzeigen (Container, Ports) |

Ein reiner Anwendungs-Wartungsstopp deaktiviert zudem die automatische Wiederaufnahme
von Anwendungen und erhält das ausgewählte Release. Ein Neustart des Backends oder
des Owners startet es nicht erneut; verwenden Sie ein explizites `stack start`. Beide
Stopp-Modi teilen sich dieselben Berechtigungen, Prüfung, Ausführungsabsicherung und
Belege pro Node. Ein älterer Remote-Node, der die Beibehaltung nicht bestätigen kann,
blockiert die Vorbereitung, anstatt einen destruktiven Fallback zu erhalten. Siehe
[bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder gesund sind, sich aber ihre beobachtete Generation
geändert hat, kann ein Administrator die Nachweise auf dem laufenden Backend prüfen.
Dies erfordert einen registrierten lokalen Stack, der seine Infrastruktur besitzt, eine
beibehaltene Zuweisung und eine bestehende Preserve-Startfreigabe.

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

Wenn der Start eine eigene Prüfung erfordert, prüfen Sie ihn mit
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Übergeben Sie zur Bestätigung den exakten `data.digest` an
`omnitron stack revalidate sample dev --review <digest>`. Dadurch werden die
Container erneut geprüft. Ein Ersatzcontainer oder ein geänderter Owner, eine
geänderte Konfiguration oder ein geändertes Ingress-Binding blockiert die Bestätigung.
Keiner der beiden Schritte startet Anwendungen, stellt Container bereit, wählt ein
Release aus oder führt Migrationen aus.

### Lokales Gateway-Lua-Modul neu laden {#reload-local-gateway}

Auf einem laufenden, eigenständig besessenen lokalen Working-Tree-Stack mit erhaltenem
Gateway-Container kann ein Administrator eine einzelne bestehende Datei
`lua/*.lua` (Modus `0644`), die zwischen zwei unterschiedlichen 40-stelligen
Git-Commits geändert wurde, prüfen und neu laden, ohne Anwendungen zu stoppen oder
den Container zu ersetzen.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Die Vorschau liest beide Commits aus lokalen Git-Objekten, verifiziert, dass HEAD, der
Git-Index und die live gemounteten Dateien mit `--to` übereinstimmen, validiert die
vier schreibgeschützten Gateway-Mounts (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) und liefert `operation: "reload"` (oder `"adopt"`, wenn ein
zuvor bestätigter Reload nur noch auf den Abgleich durch den Monitor wartet) zusammen
mit einem 64-stelligen SHA-256-`digest`. Bestätigen Sie mit `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Der Reload testet die OpenResty-Konfiguration, speichert einen privaten Intent-Beleg
unter `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, sendet ein einzelnes
`HUP`-Signal, wartet auf Ersatz-Worker unter demselben Master-Prozess und erneuert die
gespeicherte Startfreigabe nur, wenn `launch` gleich `renew` ist. Geht die
RPC-Bestätigung während der Bestätigung verloren, beendet sich die CLI mit einem
Exit-Code ungleich null sowie `outcome: "unknown"` und wiederholt den Vorgang nicht
automatisch; prüfen Sie den Stack und die Vorschau erneut, bevor Sie eine weitere
Aktion ausführen.

Verwenden Sie bei einem deaktivierten lokalen Stack `--retained-stop <uuid>` mit dem aktuellen abgeschlossenen `--keep-infrastructure`-Stopp (ein kalter Gateway-Stopp, bei dem kein aktiver Infrastruktur-Monitor läuft, setzt `coldGateway: true` in `stack stop --keep-infrastructure --dry-run` und erfordert eine unabhängige Inventar-Bestätigung sowie ein explizites `--review <digest>`, wobei `retainedGatewaySha256` aufgezeichnet wird). `--revalidate` und `--retained-stop` schließen einander aus, und `--retained-stop` muss eine v4-UUID in Kleinbuchstaben sein. Prüfen Sie jede beibehaltene Container-ID, Startzeit und jeden Lua-Hash. Behalten Sie beim Hinzufügen von `--review <digest>` dieselben Commits und dieselbe Stopp-UUID bei. Vorschau und Bestätigung melden `savedStart: null` und `launch: "separate-review-required"`. Anwendungen bleiben gestoppt. Der Gateway-Beleg autorisiert weder ein SDK noch ein Backup oder eine Datenbankmigration.

### Neustart mit erhaltener Infrastruktur {#restart-with-preserved-infrastructure}

Prüfen Sie bei einem beibehaltenen Release den Erhaltungsstart vor der Ausführung:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Verwenden Sie nach dem geprüften Stopp den zurückgegebenen Digest genau für diesen Start:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Der Erhaltungsstart prüft die Release-Zulassung und die nativen Infrastrukturnachweise
erneut. Bereitstellung, Setup, Migrationen, statische Uploads und
Umgebungsbereitstellung werden übersprungen; bei einer Abweichung wird der Start
verweigert. Eine Änderung der Runtime oder des Installationspfads kann den früheren
Digest ungültig machen und eine erneute Prüfung erfordern.

`stack stop --keep-infrastructure` wählt die Erhaltungsrichtlinie dauerhaft aus. Ein
einfacher Start oder Autostart kann sie nicht stillschweigend durch einen Abgleich
ersetzen. Ein explizites `--infrastructure reconcile` ist ein separat geprüfter
Bereitstellungs-, Setup- und Migrationsvorgang. Siehe
[Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership) zur
Abgrenzung der Zuständigkeiten.

Vor einem ersten Start oder nach einer Änderung an einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint unter **Stacks → Diagnose** in der Console. JSON enthält
`checkedAt`, `durationMs`, `status`, strukturierte `checks` und explizite `deferred`-Abdeckung.
Exit-Code `0` bedeutet, dass die Voraussetzungsprüfungen bestanden wurden,
möglicherweise mit geplanten Erstellungen oder Downloads; `1` bedeutet, dass Blocker
gefunden wurden; `2` bedeutet, dass Nachweise unvollständig sind oder die Anfrage
fehlgeschlagen ist. Eine erfolgreiche Voraussetzungsprüfung bescheinigt weder
Datenbankmigrationen noch den Start von Anwendungen. Es werden weder Bereitstellungen
noch Migrationen durchgeführt.

Lokale Docker-Prüfungen umfassen die deklarierte Container-Eigentümerschaft,
Spezifikationsänderungen, Zustand (Health), Verfügbarkeit von Images und benannten
Volumes, Bind-Mounts sowie Host-Port-Konflikte. Remote-Zielhost-Prüfungen bleiben
ausdrücklich unvollständig; `infra inspect` und `node check` liefern ergänzende
Nachweise. Die Projektkonfiguration entspricht der vom Daemon geladenen Konfiguration;
laden Sie sie neu, nachdem Sie Projektkonfigurationsdateien bearbeitet haben.

### Einen gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was dadurch festgestellt wird |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portable Deployment-Deklarationen auf dem qualifizierten Build-Rechner erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Öffentliche Host-Konfiguration und Unit-Digests für das Release und das Zielsystem lesen. |
| `omnitron host-config attest <profile>` und `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration attestieren und eine kurzlebige passive Installation auf dem Linux-Zielsystem autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Tickets des Zielsystems installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Subadressen anhand einer Wallet mithilfe gesalzener Fingerprints prüfen, die von der Standardeingabe gelesen werden. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Release und Zielsystem eines gestoppten Stacks prüfen. Das Übergeben des zurückgegebenen Digests an `--review` zeichnet diese Platzierung auf (bestätigen Sie Starts mit `stack confirm-start --journal-run <ids...>`). |

Eine Platzierungsentscheidung legt das Ziel fest. Überprüfen Sie nach dem Start den Runtime-Zustand und die Anwendungsdaten. [Release-Lebenszyklus](./releases.md)

## App-Lebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellcode-Überwachung für eine Anwendung. Verwenden Sie `omnitron watch status <app>`, um die zugehörige Registrierung zu prüfen (wobei `Source build <state> · attempt <N> · accepted <N|none>` ausgegeben wird, sofern vorhanden), `omnitron watch suspend <app>`, um sie anzuhalten, während der Prozess weiterläuft, und `omnitron watch resume <app> <receipt>`, um diese Registrierung für zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren ein Argument `[app]`. Ohne Angabe einer App wirken sie auf **alle** verwalteten Apps.

`start`, `stop` und `restart` erzeugen ausschließlich Textausgaben und lehnen `--json` sowie `OMNITRON_OUTPUT=json` ab, bevor eine Aktion gestartet wird. Verwenden Sie `omnitron list --json` für eine strukturierte Abfrage des resultierenden Anwendungszustands.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron start [app]` | Startet eine benannte App über den laufenden Daemon. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Stoppt die ausgewählten Anwendungen. Übergeben Sie `--force`, um ein erzwungenes Stoppen anzufordern. |
| `omnitron restart [app]` | Stopp + Start |
| `omnitron reload [app]` | Lädt überwachte Kindprozesse einer benannten Bootstrap-Anwendung sequenziell neu und bricht beim ersten Fehler eines Kindprozesses, bei einer Identitätsänderung oder einem 30-Sekunden-Health-Timeout ab. Klassische Anwendungen werden neu gestartet. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie `omnitron start project/test/api` oder `omnitron stop project/test/api`, um die Anfrage auf eine Prozessgruppe zu beschränken. Eine vorhandene Anwendung nutzt ihre registrierte Startdefinition – auch nach dem Neuladen eines Projekts. Bei einem Kurznamen, den sich zwei Stacks teilen, muss der Betreiber den vollständigen Namen angeben. Fehlt ein registrierter Handle, akzeptieren Start und Neustart eine Deklaration aus dem passenden Projekt und Stack. Erreicht ein benannter Start den Daemon nicht, bricht er mit einem Fehler ab. Das Starten des Daemons mit `omnitron up` kann zudem die konfigurierten Stacks starten. Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen. Diese Operationen erfordern einen reaktionsfähigen Daemon. Überprüfen Sie nach einer Meldung über einen nicht verfügbaren Daemon oder einem Verbindungsabbruch den beobachteten Anwendungszustand stets mit `omnitron list --json`, anstatt blind einen erneuten Versuch zu starten. Verwenden Sie `omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen** dauerhaften Anwendungsausschluss in einem aktivierten Stack. Ein späterer Stack-Start oder eine Boot-Wiederherstellung kann diese Anwendung erneut starten. Betrachten Sie eine erfolgreiche Stopp-Quittung nicht als Zusicherung, dass ein Port oder eine Workload-Identität für einen Ersatz verfügbar bleibt. `stack stop` protokolliert die dauerhafte Absicht für den **gesamten Stack**; es ist kein Ersatz dafür, eine einzelne Anwendung auszuschließen, während ihre Geschwisterprozesse aktiv bleiben. Der [Scoped-Owner-Vertrag](./backend-handoff.md#owner-compatibility) stellt die Absicherung auf niedrigerer Ebene bereit, der öffentliche Lebenszyklus pro Anwendung macht diese Garantie jedoch noch nicht verfügbar.

## Informationen {#information}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, danach eine pro Topologie-Prozess |
| `omnitron status` | Daemon-weite Übersicht (Apps, Uptime, Leader, Infrastruktur) |
| `omnitron config [--json]` | Gibt die aufgelöste Ecosystem-Konfiguration aus |
| `omnitron init [--force]` | Schreibt eine Starter-Konfiguration in das aktuelle Verzeichnis. Das Überschreiben einer bestehenden Konfiguration erfordert eine Bestätigung oder ein explizites `--force`. |
| `omnitron init --existing --check` | Zeigt eine Vorschau der Framework-Deklarationen und der Konfiguration für ein bestehendes Paket oder einen bestehenden Workspace an. |
| `omnitron init --existing` | Schreibt eine leere Anwendungs- und Stack-Konfiguration für die Registrierung. |

Ein Abbruch der Überschreibabfrage mit Strg+C behält die bestehende Konfiguration bei und beendet den Vorgang mit Status `130`. Für eine nicht-interaktive Ersetzung ist `--force` erforderlich. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Fähigkeiten für einen neuen [Projekt-Starter](./projects.md#choose-a-project) aus. Folgen Sie bei bestehenden Workspaces der [Anleitung zur Registrierung](./projects.md#bring-an-existing-project).

**Die Kindzeilen von `omnitron list` lesen.** Jede eingerückte Zeile entspricht einem Eintrag in der Prozesstopologie der App, und zwei ihrer Spalten drücken etwas aus, das eine einzelne Zahl nicht abbilden kann.

Ein Pool-Eintrag – also einer, der `instances > 1` deklariert – führt mehrere Prozesse aus, und die Zeile gibt eine ihrer PIDs sowie die aktuelle Anzahl laufender Worker aus: `transform (worker) ×2`. Weicht diese Anzahl von der in der Topologie deklarierten Vorgabe ab, wird sie gelb als `×1/2` dargestellt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` statt `0`, wenn die Neustarts dieser Zeile nicht gezählt werden. Der Supervisor führt einen Neustartzähler pro Kindprozess, und ein Pool ist kein Supervisor-Kindprozess; für eine Pool-Zeile ist die ehrliche Angabe daher, dass keine Erfassung stattfindet. Eine `0` ließe „nie neu gestartet“ und „nicht gezählt“ identisch aussehen.

`UPTIME` ist die Laufzeit des Prozesses, dessen PID in der Zeile ausgegeben wird – nicht die der App. Ein Kindprozess, der vor einer Stunde unter einer seit einer Woche laufenden App neu gestartet wurde, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl verwendet dieselben begrenzten Collectors wie **System** in der Console. Ein benannter Node wird über das authentifizierte Mesh abgefragt. Die JSON-Ausgabe enthält das Ziel, den Erfassungszeitpunkt, die Vollständigkeit sowie den vollständigen Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Collectors. Exit-Code 1 weist auf einen nicht verfügbaren, veralteten oder unvollständigen Messwert oder auf eine zu weit vorausgehende Host-Uhr hin. Das JSON enthält dennoch alle erfolgreichen Messungen.

Ein Stack-Start gibt sein Ergebnis ebenfalls im JSON-Format zurück. `outcome: "confirmed"` erfordert einen laufenden Stack, dass jede gemeldete Anwendung online ist und keine Infrastruktur oder Nodes fehlen. Eine Teilantwort führt die betroffenen Ressourcen auf und setzt den Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Monitoring {#monitoring}

Der Resident-Modus nutzt unabhängige Owner- und Backend-Guardian-Dienste. Informationen zu Vorbereitung, Absturzwiederherstellung, Systembereich und den Fehlergrenzen des Owners finden Sie unter [Backend-Ersetzung](./backend-handoff.md#independent-os-supervision).

### `omnitron logs [app]` {#omnitron-logs-app}

Logs fortlaufend verfolgen. Lassen Sie `[app]` weg, um das eigene Log des Daemons zu lesen.

| Option | Wirkung |
| ------ | ------ |
| `-f, --follow` | Neue Einträge streamen |
| `-n, --lines <N>` | Die letzten N Einträge anzeigen (Standard `50`) |
| `-l, --level <lvl>` | Ein Mindestschweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsdefiniertes Level für eine exakte Übereinstimmung. |
| `-g, --grep <pattern>` | Nach Nachrichten-Regex filtern |
| `--file` | Aus Logdateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--node <name-or-id>` | Replizierte Datensätze von einem registrierten Remote-Node lesen; fällt niemals auf lokale Dateien zurück |

Verwenden Sie für die Produktionsdiagnose den vollständigen Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet denselben `OmnitronLogs.streamLogs`-Vertrag wie Console. `--node` und `--file` schließen einander aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe erfasst Quelle und Node; ein leeres Ergebnis beweist nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Interaktives Terminal-Dashboard, das den Live-Status pro Prozess, CPU, RSS-Speicher und Neustartzähler anzeigt. Drücken Sie `q` zum Beenden; lehnt `--json` ab.

### `omnitron health [app]` {#omnitron-health-app}

Zusammengesetzter Gesundheitsbericht für Daemon und Anwendung aus `titan-health`-Indikatoren. Lassen Sie `[app]` für die vollständige Daemon-Zusammenfassung weg; unterstützt `--json` und beendet mit einem Exit-Code ungleich null, wenn der Gesamtstatus beeinträchtigt (degraded) oder fehlerhaft (unhealthy) ist.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot der aktuellen Werte für CPU, Arbeitsspeicher, Latenz, RPC-Zähler und der Bestätigung der Metrikspeicherung (`storage.status`). Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--local-postgres-waits` | Untersucht aggregierte Wartezeiten, Tabellenzähler, `databaseBytes` für die gesamte Datenbank, Relationsgrößen (`metrics_samples`, `logs`, `sync_ingested`) sowie Indexgrößen/-scans von `metrics_samples` mithilfe des lokalen PostgreSQL-Profils der Control Plane |

### `omnitron telemetry reset` {#telemetry-reset}

Administratoren können Metriken und Betriebslogs getrennt in der CLI oder Console zurücksetzen.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratoren können die Größe des ausgewählten Verlaufs mit `--dry-run` (Standard) vorab prüfen. `--scope` akzeptiert `metrics`, `logs` oder `both`. `--review` und `--receipt` erfordern eine v4-UUID in Kleinbuchstaben und können weder miteinander noch mit `--dry-run` kombiniert werden; doppelte Flags `--scope`, `--review` oder `--receipt` sowie überzählige Positionsargumente werden abgelehnt. Ein Zurücksetzen löscht diesen Verlauf dauerhaft für alle Anwendungen in der PostgreSQL-Datenbank des Controllers (`public.metrics_samples` und/oder `public.logs`), einschließlich synchronisierter Kopien. Audit-Einträge, Sync-Quittungen, Logdateien, Backups und Remote-Datenbanken bleiben unberührt. Nach dem Zurücksetzen können noch in der Warteschlange befindliche oder neue Einträge erscheinen.

Bestätigen Sie einmalig mit `--review <uuid>` in derselben Sitzung und demselben Scope innerhalb von zwei Minuten. Fehler bei der Vorabvalidierung melden `outcome: "not-started"`. Geht die Bestätigungsantwort verloren, beendet sich die CLI mit Status `1` und gibt `{ scope, outcome: "unknown", receiptCommand }` zurück; prüfen Sie `--receipt <uuid>` mit demselben Scope, anstatt das Zurücksetzen zu wiederholen.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft den von der Anwendung gemeldeten Gesundheitszustand, die deklarierte Bereitschaft (Readiness) sowie die HTTP-/TCP-Verfügbarkeit. Ein laufender Prozess oder HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne Anwendungsnamen werden jede lokale Anwendung und die deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl der Text- als auch der JSON-Modus enden mit Status 1, wenn eine Prüfung beeinträchtigt oder fehlerhaft ist; die JSON-Ausgabe bewahrt die einzelnen Prüfungen und ihre Gründe.

### `omnitron discover` {#omnitron-discover}

Durchsucht lokale Docker-Container und registrierte SSH-Hosts über `OmnitronDiscovery.scanAll`, um von Omnitron verwaltete Prozesse und Container sichtbar zu machen, die noch nicht in der Registry erfasst sind. Nützlich bei der Übernahme einer bestehenden Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Passt die Größe eines deklarierten Prozesspools in einer laufenden Bootstrap-Anwendung an. Der Prozessname ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht skaliert werden. Die Anzahl muss eine positive sichere Ganzzahl sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinem konfigurierten `maxInstances` (bzw. der deklarierten Größe, wenn kein Maximum konfiguriert ist). Ein automatischer Pool behält seine deklarierte Anfangsgröße als Minimum bei und nutzt sein konfiguriertes Maximum oder das Vierfache seiner Anfangsgröße, wenn dieses weggelassen wurde.

Dies ändert die Runtime-Zugehörigkeit bis zum nächsten Neustart. Die Anwendungskonfiguration wird dadurch nicht umgeschrieben; ein Neustart stellt die deklarierte Größe wieder her, und die automatische Skalierung bleibt aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agenten gibt `omnitron --json scale <app> <count> --process <name>` die Anfrage, die Beobachtung und `lifetime: "until-restart"` zurück. Wenn bei einer gesendeten Anfrage ein Timeout auftritt oder ihr Ergebnis unbekannt ist, prüfen Sie diesen Pool vor einem erneuten Versuch.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab, ohne die Anwendung zu ändern. Eine alleinige Aktualisierung des Backends fügt einem laufenden Owner diese Fähigkeit nicht hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein Durchlauf über die gesamte Installation, der Probleme zusammen mit den
Belegen, die sie identifizieren, und dem Befehl zu ihrer Behebung meldet.

Er liest die Datenbank direkt statt über den Daemon, da ein Daemon, dessen
Schema verloren gegangen ist, RPCs weiterhin einwandfrei beantwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus dem
er stammt; diese Tabelle entspricht daher derselben Liste wie die Ausgabe:

| Bereich | Was geprüft wird |
| ------- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell, ob er kürzlich neu gestartet wurde und ob er Metriken aggregiert |
| `app` | Verwaltete Apps und ihre Unterprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie antworten |
| `disk` | Freier Speicherplatz auf dem Instanz-Dateisystem sowie Linux-RAID- oder NVMe-Zustand. [Speicherwarnung prüfen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, die Aktualität ihrer nativen Probes (`infra.health-probe`), Kapazitätsreserven für Storage/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), ihre veröffentlichten Ports sowie vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen sowie Tabellengröße/Bloat bei `public.logs` und `public.metrics_samples` (einschließlich Alter der ältesten Zeile und Hinweis auf die Vorschau mit `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Quelltexte, die neuer als ihre Build-Ausgabe sind, noch nie gebaute Quelltexte und ein Daemon, der älter ist als der Build, den er ausführt |
| `webapp` | Ob die Console ausgeliefert wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine einzelne Meldung, die die Fehler des Tages dominiert; dominierende Wiederholungen, ohne dass eine einzelne Meldung überwiegt; doppelt gespeicherte Zeilen; ein Vorgang, der unbegrenzt wiederholt wird |
| `alerts` | Aktivierte Alarmregeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Speicher-Messwerte eintreffen |
| `project` | Die Konfiguration jedes registrierten Projekts, direkt aus der Datei statt über den Daemon gelesen |
| `auth` | Welche RPC-Methoden ohne Zugangsdaten antworten und ob der Daemon außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die aus eigenem Grund fehlgeschlagen ist, damit eine Lücke niemals unbemerkt bleibt |

| Option | Wirkung |
| ------ | ------- |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |
| `--volumes-only` | Eingehängte Volumes bei Bedarf inspizieren (gruppiert nach Socket-Fingerabdruck, Gerät und Dateisystem-ID, erkennt `capacityVaries`) |
| `--compare-volumes <file>` | Aktuelle Beobachtungen eingehängter Volumes mit einem gespeicherten `--volumes-only`-JSON-Snapshot vergleichen |

Der Exit-Code ist `1`, sobald ein Befund den Schweregrad `error` hat, sodass
sich der Befehl als CI-Gate eignet.

**Was „keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht ausgeführt
werden kann, wird getrennt von einer Prüfung gemeldet, die ausgeführt wurde
und nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank zieht fünf Prüfungen mit sich, und ein nicht
antwortender Daemon sieben. Ohne diesen Abschnitt würden eine stille Lücke und
ein sauberes Ergebnis identisch ausgegeben werden, obwohl sie den Betreiber in
entgegengesetzte Richtungen weisen.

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
überprüft“. Ein Gate, das nur `ok` auswertet, kann eine gesunde Installation
nicht von einer ungeprüften unterscheiden.

Befunde tragen eine stabile `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` und so weiter. Ein `skipped`-Eintrag nennt die
ID, unter der die Prüfung gemeldet hätte, oder `prefix.*`, wenn eine Prüfung
mehrere meldet.

`project.config-unloadable` sollte man kennen, bevor man es braucht: Der Daemon
verweigert den Start mit einer nicht ladbaren Konfiguration, statt ohne Apps zu
starten – dieser Befund entspricht also dem, was Ihnen ein fehlgeschlagenes
`omnitron up` im Verzeichnis dieses Projekts gemeldet hätte. Die Prüfung liest
die Dateien direkt, statt den Daemon zu fragen, da ein Daemon mit einer vor
Stunden geladenen Konfiguration nicht erkennen kann, dass die Datei seither
bearbeitet wurde.

### `omnitron storage roots` {#omnitron-storage-roots}

Vorschau oder Speicherung instanzlokaler Dateisystem-Identitäten (`device` + `inode`) für
optionale Controller-Storage-Batch-Reservierungen (vorbelegbar über
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` und
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Fügen Sie `--native` hinzu, um direkt den nativen lokalen Host anzusprechen.
Siehe [Storage-Roots und Batch-Reservierungen](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefendiagnose für eine App — bereitgestellte Services, Speicheraufschlüsselung,
ausstehende Anfragen.

| Option | Wirkung |
| ------ | ------- |
| `--graph` | Live-DI-Abhängigkeitsgraph statt Speicher/Services rendern |
| `--format <mermaid|dot|json>` | Graph-Format (Standard `mermaid`) |
| `--focus <token>` | Den Graphen auf ein Token + dessen Hülle beschränken |
| `--direction <ancestors|descendants|both>` | Richtung der Hülle (Standard `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls als
Zeichenketten.

### `omnitron env <app>` {#omnitron-env-app}

Aufgelöste Umgebungsvariablen für eine Anwendung anzeigen (nach Zusammenführung
von Projekt-, Stack- und App-spezifischen Überschreibungen), wobei Secret-Werte
standardmäßig geschwärzt sind. Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--reveal` | Secret-Werte im Klartext anzeigen (nur `admin`; ruft `OmnitronDaemon.revealEnv` auf und protokolliert einen Eintrag im Audit-Trail) |

## Remote-Daemons {#remote-daemons}

Verwenden Sie dieselben [Rollen- und Prozessprüfungen](#check-a-running-node) für lokale und Remote-Nodes.

| Befehl | Wirkung |
| ------- | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Ein Remote registrieren (Standardport `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remotes auflisten |
| `omnitron remote status <alias\|uuid> [--health]` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse per Alias oder exakter registrierter Node-UUID inspizieren (`--health` übergeben, um den aktuellen Daemon-/App-Zustand mit begrenzten Fehlercodes einzuschließen) |

## Fleet-Operationen {#fleet-operations}

Aggregiert über alle Remotes (und den lokalen Daemon).

| Befehl | Wirkung |
| ------- | ------- |
| `omnitron fleet status` | Status über die gesamte Fleet |
| `omnitron fleet health` | Zustand über die gesamte Fleet |
| `omnitron fleet metrics` | Aggregierte Metriken über die gesamte Fleet |
| `omnitron fleet list` | Fleet-Mitglieder mit Heartbeat-Aktualität und aktiven Placement-Hold-Revisionen auflisten |
| `omnitron fleet drain <member-id> [--apply]` | Vorschau (Standard) oder Setzen eines exakten Endpoint-Placement-Holds; laufende Prozesse bleiben aktiv |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Vorschau oder Aufheben eines Placement-Holds, wenn das Mitglied einen aktuellen Heartbeat (`<= 30s`) und eine passende Revision aufweist |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Vorschau oder Aufheben eines Placement-Holds bei einem Offline-Mitglied und Markieren als offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Einen zuvor veröffentlichten lokalen Static-Asset-Pool gegen gepinnte Request- und Receipt-Bytes verifizieren |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Einen direkten Linux-Systemübergang beobachten, ohne Workloads anzuhalten |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Einen Linux-Systemübergang steuern oder inspizieren (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Folgen Sie für ein registriertes Linux-System [Auslieferung und Übergang](./cluster.md#linux-system-delivery).
Für Anwendungs-Assets siehe [Gateway-Staging und -Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader-Wahl) {#cluster-leader-election}

| Befehl | Wirkung |
| ------- | ------- |
| `omnitron cluster status` | Bestätigte Autorität, Grund, Lease-Aktualität, Epoche und empfängergefencete Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Das aktuelle Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der
Daemon-Konfiguration.

## Secrets (im Ruhezustand verschlüsselt) {#secrets-encrypted-at-rest}

| Befehl | Wirkung |
| ------- | ------- |
| `omnitron secret set <key>` | Ein Secret über versteckte Terminaleingabe oder stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite stdin-Eingabe für Automatisierung |
| `omnitron secret get <key>` | Ein entschlüsseltes Secret auslesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte verborgen) |
| `omnitron secret delete <key>` | Ein Secret löschen |
| `omnitron secret sync-probe-netrc <name> --key <key>` | `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in `0700`) aus einem Vault-JSON-Secret `{ "user", "password" }` für [begrenzte JSON-RPC-Health-Checks](./infrastructure.md#bounded-jsonrpc-probes) atomar materialisieren oder rotieren |

`secret sync-probe-netrc` verbindet sich mit dem ausgewählten aktiven lokalen
Controller, führt einen Vault-Lesevorgang aus, validiert `<name>`
(`^[a-z0-9][a-z0-9_-]{0,62}$`) sowie druckbare ASCII-Zugangsdaten-Tokens (wobei
`"`, `#`, `\` und `:` in `user` abgelehnt werden), serialisiert parallele
Schreibvorgänge über ein `0700`-Staging-Verzeichnis `.{name}.pending`, ruft
`fsync` auf die Datei und das übergeordnete Verzeichnis auf und benennt
`health.netrc` atomar an seinen Zielort um. Symlinks, Hardlinks, nicht
verwaltete Dateien, falsche Berechtigungen/UIDs oder Größen > 4096 Bytes werden
abgewiesen; ein unterbrochener Schreibvorgang hinterlässt `.{name}.pending` und
blockiert neue Synchronisierungen, bis der Betreiber die Beendigung überprüft und
das Staging-Verzeichnis bereinigt. Mounten Sie das übergeordnete Verzeichnis
schreibgeschützt in den Container, statt die Datei direkt per Bind-Mount
einzubinden.

Der Daemon speichert einen verschlüsselten Umschlag (Envelope) in seinem
SQLite-State-Store; das frühere `~/.omnitron/secrets.enc` ist eine
Legacy-Migrationsquelle. Ein laufender Daemon besitzt das Schreibrecht für den
Vault. Ein abgelehnter RPC-Schreibvorgang fällt niemals darauf zurück, dessen
Dateien direkt zu ändern.

Lassen Sie den Wert weg, um ihn ohne Echo im Terminal einzugeben, oder führen
Sie ihn über eine sichere Quelle per stdin zu. Die Eingabe ist auf 64 KiB
begrenzt; ein abschließendes LF oder CRLF wird entfernt. Leere Eingaben sowie
widersprüchliche Quellen (positional/`--stdin`) werden abgewiesen. Positionale
Werte bleiben kompatibel, geben aber eine Warnung aus, da Shell-Verlauf und
Prozessargumente sie offenlegen können. `secret get` gibt den Wert absichtlich
aus; verwenden Sie es nur, wenn diese Ausgabe beabsichtigt ist.

Bewahren Sie Referenzen in der Projektkonfiguration auf, zum Beispiel
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen
begrenzen, welche Anwendung den Wert erhält. Platzieren Sie keine
Zugangsdaten in Quelldateien, Frontend-Bundles oder Befehlsargumenten. Die
Verschlüsselung im Ruhezustand entbindet nicht davon, die Vault-Passphrase,
State-Backups und das Host-Konto zu schützen.

Das Remote-Deployment sendet aufgelöste Konfigurationen und
Migrationsumgebungen über den SSH-stdin-Kanal von Xec, statt Zugangsdaten in
Befehlsargumente einzubetten. Das bestehende Deployment-Lease fencet diese
Operationen weiterhin. Die Node-Konfiguration wird in privaten Dateien (0600)
materialisiert, sodass Anwendungen unabhängig vom Controller neu gestartet
werden können; ein Administrator dieses Hosts kann sie lesen. Die
Migrationsausgabe nutzt den gemeinsamen Diagnose-Redactor, Anwendungen müssen
jedoch weiterhin vermeiden, Secret-Werte selbst auszugeben. Fehlgeschlagene
oder unterbrochene Migrationen werden nicht automatisch wiederholt: Prüfen Sie
deren Ledger, bevor Sie entscheiden, ob Sie sie erneut ausführen.

## Deployment {#deployment}

### Projekt-Deployment — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` führt entweder eine registrierte einstufige
Deployment-Pipeline aus (geprüft gegen `OMNITRON_DEPLOYMENT_TARGET` — siehe
[Deployment-Beleg verifizieren](./releases.md#deployment-target)) oder einen
nativen, geprüften Austausch unveränderlicher Releases:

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
`omnitron stack start <project> <stack> --release <id>` deployen oder darauf
zurücksetzen. Die Rückkehr zu einem früheren Release nutzt denselben geprüften
Workflow mit der vorherigen ID. Informationen zu einem lokalen Stack finden Sie
unter [Lokalen Stack fixieren](./releases.md#pin-a-local-stack).

`omnitron deploy app` und `omnitron rollback` sind bewusst beibehaltene
Ablehnungen: Sie werden mit einem Exit-Code ungleich null beendet, ohne
Anwendungen zu ändern, da ihr früherer Pfad pro App weder eine angeforderte
Version installieren noch ein älteres Artefakt wiederherstellen konnte. Die
entsprechenden RPC-Mutationen werden ebenfalls bereits vor Datenbank- oder
Prozessänderungen abgelehnt.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Erstellt ein Anwendungsartefakt, ohne es auszuliefern oder zu starten. Um ein
Release mit Source-Commits, Manifesten und Gates zu erstellen, verwenden Sie
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Zeigt die Onion-Adressen von Tor-Hidden-Services für jeden Tor-Container auf
diesem Rechner an oder grenzt die Ausgabe auf ein einzelnes `[project]` und
einen einzelnen `[stack]` ein. Unterstützt das globale Flag `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Verwalten Sie Infrastruktur-Container (Postgres / Redis / MinIO /
benutzerdefiniert), die gemäß `omnitronConfig.infrastructure` der jeweiligen App
bereitgestellt werden.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron infra up` | Alle Infrastruktur-Dienste bereitstellen und starten |
| `omnitron infra down` | Container entfernen, die zur aktuellen Standalone-Konfiguration gehören, und deren Volumes beibehalten. Die veraltete Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host inspizieren oder einen registrierten Stack auflösen und dessen lokale Container bzw. Remote-Beobachtungen pro Node anzeigen. [Inventar lesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Logs für einen oder alle Infrastruktur-Dienste anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder einmalig SQL ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Mit `--stack` Migrationen über den registrierten Stack-Eigentümer (`OmnitronProject`) prüfen (`--dry-run`), ausführen (`--review` + `--request-id` nach dem Stoppen der Apps mit `--keep-infrastructure`) oder inspizieren (`--status`); fügen Sie `--release <id> --ledger <file>` für vorbereitete lokale Release-Migrationen mit Ledger pro Programm hinzu. Ohne `--stack` in einem Standalone-Ökosystem werden die Workspace-Skripte `pnpm run migrate` in Abhängigkeitsreihenfolge ausgeführt. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Eigene Container unter Verwendung ihrer bestehenden Volumes neu erstellen. |

Direkte Infrastruktur-Mutationen erfordern eine Standalone-Installation. Für Projekte, die benannte Stacks deklarieren, verwenden Sie den Projekt- und Stack-Lifecycle, um Container bereitzustellen oder zu entfernen. Ein registrierter Node erfordert eine Zulassung über das Cluster-Lifecycle-Protokoll. Direkte Container-Operationen prüfen die Eigentümerschaft und verwenden vor dem Entfernen die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraphen offline validieren |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline show <id>` | Eine Definition und ihre aktuelle Revision inspizieren |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder ihre geprüfte Revision ersetzen, ohne gleichzeitige Änderungen zu überschreiben |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Eine stabile geprüfte Anfrage persistieren, ohne sie auszuführen |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Eine vorbereitete Anfrage einmalig beanspruchen und starten |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Einen geprüften Checkpoint fortsetzen, ohne abgeschlossene Arbeitsschritte erneut auszuführen |
| `omnitron pipeline reconcile <runId>` | Remote-Startbelege inspizieren, ohne neue Arbeitsschritte zu verteilen |
| `omnitron pipeline run <id> [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung einreichen |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Schritte, Versuche, Status, aufbewahrte Ausgaben und optionale Verifizierung des Shell-Belegs inspizieren |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und auf die eigene Ausführung warten |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine Quellsyntax-Ersetzungen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe erzeugen beim Statusbefehl einen Exit-Code ungleich null. Informationen zu Definitionen, Limits und Wiederherstellungsverhalten finden Sie unter [Xec-Automatisierung](./automation.md).

## Backups {#backups}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron backup create [database]` | Sichert eine Datenbank oder ohne Argument jede lokal bereitgestellte Stack-Datenbank |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Erfasst den aktuellen Objektbestand eines Buckets |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Erfasst die Onion-Identität eines Stacks |
| `omnitron backup full` | Durchläuft Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Status auf diesem Host |
| `omnitron backup list` | Listet Backups mit ihrer ID, ihrem Stack, ihrem Ziel und ihrem Bucket auf |
| `omnitron backup restore <id>` | Stellt die Daten am erfassten Ursprung wieder her |
| `omnitron backup schedule <target> <cron>` | Plant ein Backup für eine Datenbank, `all` Datenbanken oder einen `full`-Durchlauf |
| `omnitron backup schedules` | Zeigt konfigurierte Zeitpläne, deren letztes Ergebnis und die nächste Ausführung an |
| `omnitron backup unschedule <target>` | Entfernt einen Zeitplan |

Um eine lokale Datenbank von einem wiederkehrenden `all`- oder `full`-Durchlauf auszuschließen, konfigurieren Sie einen
[geplanten Datenbankausschluss](./configuration.md#scheduled-database-exclusions)
auf dem Daemon, dem der Zeitplan gehört. `omnitron backup schedules` weist
Datenbanken aus, die nur für manuelle Backups verfügbar sind. Die zugehörige JSON-Ausgabe enthält die geladenen
`scheduledDatabaseExclusions` sowie die `excludedDatabases` jedes Durchlaufs. Ein manuelles
`omnitron backup create catalog/dev/cache` erfasst die ausgewählte Datenbank weiterhin.

Verwenden Sie für Ressourcen-Backups das explizite Projekt und den expliziten Stack. Infrastruktur, die beibehalten wird,
während schreibende Anwendungsprozesse gestoppt sind, bleibt adressierbar. Der Daemon überprüft die
Container-Eigentümerschaft und verwendet dessen unveränderliche ID. Der Archivindex zeichnet
Projekt, Stack und Bucket auf; eine Wiederherstellung lehnt einen nicht verfügbaren Ursprung ab, anstatt
einen anderen Stack zu wählen. Ältere Archive ohne Ursprungsmetadaten erfordern genau ein
geeignetes lokales Ziel. Ältere Objektarchive verweisen auf den Bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Erstellung und Wiederherstellung erfordern einen Administrator. CLI- und Console-Clients teilen sich den
`OmnitronBackups`-Netron-Contract; `createArtifactBackup` akzeptiert
`{ project, stack, kind: 'storage-objects', bucket }` oder
`{ project, stack, kind: 'tor-keys' }`.

Ein `full`-Durchlauf meldet jedes Ziel unabhängig, einschließlich nicht deklarierter Bucket-Inventare
und Fehlern. Er deckt bereitgestellte Ressourcen auf dem empfangenden Daemon ab;
entfernte Daemons werden nicht automatisch kontaktiert. Das MinIO-Bucket-Inventar stammt
aus den deklarierten `buckets` des Stacks. Eine explizite Artefakterfassung kann einen anderen
Bucket auf demselben bereitgestellten Dienst benennen.

Objektinhalte werden mit begrenzter Nebenläufigkeit durch die gemeinsame Backup-Pipeline gestreamt.
Jeder Vorgang besitzt ein privates Verzeichnis für Zugangsdaten; Zugangsdaten erscheinen nicht in
Host-Befehlsargumenten. Ein Snapshot wird erst nach der Übertragung und Archivvalidierung
veröffentlicht. Inventaränderungen während des Kopiervorgangs, nicht unterstützte Objektnamen und Namen,
die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehler.

Diese Objektarchive bewahren die aktuellen Bytes auf, nicht jedoch die S3-Versionshistorie, Richtlinien,
Objektmetadaten oder Tags. Ein vollständiger Durchlauf ist kein atomarer Snapshot über mehrere Dienste hinweg.
Halten Sie schreibende Prozesse an, wenn Anwendungskonsistenz erforderlich ist. Eine Wiederherstellung überschreibt die
archivierten Schlüssel, lässt andere Schlüssel unberührt und erfordert einen vorhandenen Bucket. Wenn eine Wiederherstellung
unterbrochen wird, gleichen Sie das Ziel ab, bevor Sie schreibende Prozesse wieder aufnehmen.

Datenbank-Dumps verwenden eine private Staging-Datei und eine gemeinsame Frist für den lokalen Prozess,
die Komprimierung, Schreibvorgänge in Dateien und die Veröffentlichung. Das Standard-Zeitbudget für den Datenbanktransfer beträgt
30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon wie in der
[Richtlinie für Datenbank-Backups](./configuration.md#database-backup-policy) beschrieben. Das Ziel
wird exklusiv angelegt; eine bestehende Datei wird niemals überschrieben. Dateiinhalte und
das übergeordnete Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Wenn Veröffentlichung
oder Indizierung nicht bestätigt werden können, bleibt eine vollständige Zieldatei erhalten und der Fehler
nennt die Datei sowie die Ungewissheit. Überprüfen Sie diesen Pfad und den Backup-Index, bevor Sie
den Vorgang wiederholen.

Historische `.meta.json`-Datensätze werden erst entfernt, nachdem der SQLite-Index dieselbe
Identität und dieselben Metadaten dauerhaft bestätigt hat. Ein Datenbankfehler, ein widersprüchlicher Datensatz oder
eine fehlgeschlagene Dateientfernung behält die Quelle für einen späteren Wiederholungsversuch bei. Dies schützt den Index;
es überprüft nicht, ob ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, eine unvollständige Erfassung und ein leerer Erfassungsdurchlauf liefern einen CLI-Exit-Code
ungleich null. Wiederherstellungs- und Zeitplanänderungen erfordern eine positive Bestätigung.
Lesebefehle unterscheiden fehlende Diagnosedaten von einem leeren Index und zeigen weiterhin
nicht abgedeckte Stacks an, wenn keine Backups oder Zeitpläne vorhanden sind. Ein zuvor fehlgeschlagener
geplanter Durchlauf bleibt eine Warnung in einer ansonsten erfolgreichen Statusabfrage.

`omnitron backup schedules` meldet das wirksame Zeitbudget für den Datenbanktransfer sowie
`databaseFreshness` (`source: 'postgres-index'`, das inventarisierte lokale
PostgreSQL-Datenbanken in `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed` sowie `unreachableStacks` und `inventoryIncomplete` aufteilt,
was auch in `omnitron backup list` enthalten ist) neben den
Zeitplänen und deren letzten Ergebnissen; `--json` liefert dieselben Diagnosedaten.
Ein abgelaufenes Budget gilt als fehlgeschlagener Vorgang, niemals als erfolgreiches Teil-Backup.
PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und stoppen beim ersten SQL-Fehler.
Weder ein SQL-Fehler noch ein Timeout macht bereits auf das Ziel angewendete Anweisungen rückgängig: Die Wiederherstellung ist keine einzelne Transaktion. Lassen Sie schreibende Prozesse gestoppt und
überprüfen Sie das Ziel, bevor Sie entscheiden, ob Sie erneut wiederherstellen oder eine andere Wiederherstellungsmethode
wählen.

Das Beenden eines lokalen Docker-Clients beweist nicht, dass sein Befehl im Container
gestoppt wurde. Die Pipeline meldet eine nicht aufgelöste Bereinigung, anstatt eine Beendigung zu behaupten.
Das Datenbank-Budget gilt für jeden PostgreSQL-Dump oder jede Wiederherstellung auf diesem Daemon;
S3-Übertragungen und Tor-Archive haben separate Limits. Datenbankbezogene Überschreibungen und eine
verifizierte Beendigung von Exec-Prozessen im Container sind nicht implementiert.

### Einen Vorgang inspizieren und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle legen den bestehenden
`OmnitronBackups`-Operations-Contract offen. Sie verwenden dieselben Belege wie der Controller;
es gibt keine separate CLI-Job-Registry.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollendete Backup- und Wiederherstellungsversuche auf. Mit einer vollständigen UUID wird
dieser Versuch einschließlich seines terminalen Verlaufs ausgelesen. Die Inspektion ist schreibgeschützt.
Abbruch und Abgleich erfordern einen Administrator sowie genau die Revision,
die inspiziert wurde. Eine veraltete Revision schlägt fehl, ohne eine neuere abzurufen und
die Aktion zu wiederholen.

`reconcile` beobachtet dieselbe Ausführung; es wiederholt niemals einen Dump oder eine Wiederherstellung.
`cancel` fordert den Eigentümer auf, diesen Versuch zu stoppen, und wartet auf dessen zeitlich begrenzte Bestätigung.
Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass dessen gestoppte
Ausführung bestätigt wurde, nicht dass ein Archiv erstellt wurde. Ein unvollendetes oder unbekanntes
Ergebnis liefert einen Exit-Code ungleich null und `BACKUP_OUTCOME_UNCONFIRMED` mit dem vollständigen
Beleg im JSON-Fehler. Ein ungeprüfter Versuch behält seine Ressourcenreservierung. Keiner der beiden Befehle stuft
ein unvollständiges Archiv hoch oder erfindet eine Container-ID, wenn dessen Erstellung nicht bestätigt wurde.

In einem mit `982499fb` gebauten Backend trägt eine abgelaufene Datenbankübertragung den
Code `BACKUP_DEADLINE_EXCEEDED`. Lesen Sie dessen `state`, bevor Sie handeln. Ein Beleg mit `failed`
bestätigt, dass die Ausführung beendet wurde. Ein Beleg mit `unknown` bedeutet, dass die Frist
abgelaufen ist und die Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft den
Beleg mit der Daemon-Diagnose einschließlich Übertragungsphase und Archivgröße in Bytes.
Bei früheren Builds suchen Sie nach dem passenden geplanten Durchlauf oder Daemon-Fehler,
wenn ein Beleg nur `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup prüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Executor-Abgleich das Ergebnis eines
Datenbank-Backups nicht feststellen kann, kann ein Administrator `omnitron backup acknowledge` verwenden,
um ein neues Backup zuzulassen, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl zeichnet den authentifizierten Akteur, den Grund, den Zeitstempel und die geprüfte
Revision im ursprünglichen Beleg auf. Dessen Status bleibt `unknown`; es gibt weder einen
Abschlussnachweis noch ein zertifiziertes Archiv. Vorhandene Archive und nicht aufgelöste Staging-Dateien
bleiben erhalten. Die alte Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf
die Datenbank beanspruchen, während Wiederherstellung und andere Auswirkungen auf diese Ressource blockiert bleiben,
bis ein nativer Abgleich bestätigt, dass die alte Ausführung gestoppt wurde oder nicht mehr vorhanden ist.
Der Controller lehnt die Prüfung ab, solange ihm der Versuch noch gehört oder er einen
Runtime-Handoff vorbereitet. `backup operations` zeigt geprüfte unbekannte Versuche weiterhin an.

Ein Exit-Code null bestätigt nur, dass die Prüfung festgeschrieben wurde. Nach einer unterbrochenen
Antwort inspizieren Sie den ursprünglichen Beleg, anstatt die Entscheidung mit einer
neueren Revision zu wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen.

Bei einem Controller vor diesem RPC verwendet `--offline` dasselbe Operationsjournal.
Dies erfordert, dass alle verwalteten Dienste über den regulären Lebenszyklus gestoppt sind, einen
sauberen Shutdown des erfassten Eigentümers mit nativem Prozessnachweis sowie eine ausgewählte Runtime,
die die Backup-Prüfung unterstützt. Der Befehl stoppt Dienste **nicht** selbst. Bereiten Sie
Wartungsfenster und Rollback vor diesem Pfad vor; der normale Online-Befehl
erfordert auf einem fähigen Controller keinen Shutdown.

Sobald eine Prüfung aufgezeichnet wurde, lehnen Runtime-Auswahl, Backend-Austausch und Wiederherstellung
einen Controller ab, der dessen Verlauf und Wiederherstellungsbeschränkung nicht bewahren kann.
Ein Rollback muss ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der
Ausführungseigentümer zu ihren vorherigen Versionen zurückkehren. Dies ist eine Zulassungsentscheidung,
keine Reparatur des fehlenden Ausführungsbelegs.

Zeitpläne bleiben über Daemon-Neustarts hinweg bestehen; sie laufen nicht, während der Daemon gestoppt ist.
Aktive Erfassung, Wiederherstellung und geplante Aufbewahrung blockieren einen Backend-Handoff. Die Vorbereitung
pausiert die Zeitplanzulassung, und ein abgebrochener Handoff aktiviert persistierte Zeitpläne wieder.

Omnitron 0.4.9 sichert außerdem explizite `OmnitronBackups.deleteBackup`-Vorgänge
durch Fencing ab. Das Entfernen von Archiven erfolgt asynchron, sodass das Löschen großer Dateien weder
RPC noch Heartbeats blockiert. Wiederherstellung und Löschung eines Archivs werden serialisiert; unabhängige
Archive bleiben unabhängig. Eine Löschung wird erst bestätigt, nachdem ihre Dateien und der
Indexeintrag entfernt wurden. Inspizieren Sie bei einem Fehler vor einem erneuten Versuch die gemeldete ID:
Dateien sind möglicherweise bereits nicht mehr vorhanden, während der Index eine unvollendete Bereinigung festhält.
Ein Auflisten schließt diese Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Listet Kubernetes-Pods auf |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaliert ein Deployment |

## Nodes (Infrastrukturmaschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische oder virtuelle Maschinen für Flottenoperationen und
Remote-Deployments. Anders als `remote daemons` sind Nodes SSH-Ziele, auf denen
möglicherweise ein Daemon läuft – oder auch nicht.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron node list` (Alias `ls`) | Registrierte Nodes und zuletzt beobachtete Konnektivität. `--json` gibt vollständige IDs in `data.nodes` zurück. |
| `omnitron node add ...` | Einen Node registrieren (siehe Flags unten) |
| `omnitron node update <id> ...` | Einen Node aktualisieren |
| `omnitron node remove <id>` (Alias `rm`) | Einen Node entfernen |
| `omnitron node check [id]` | Konnektivitätsprüfung (alle Nodes, falls weggelassen) |
| `omnitron node ssh-keys` | Verfügbare SSH-Schlüssel aus `~/.ssh/` auflisten |
| `omnitron node reconcile <node>` | Historische, nicht verifizierte Metriken prüfen; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Testvorfall](./observability.md#alert-drill) von einem registrierten Worker in die Warteschlange stellen und verifizieren. Erfordert Administratorrechte. |

Verwenden Sie `omnitron --json node list` für die Flottenautomatisierung. Jeder Node enthält seine vollständige ID, Endpunkte, Runtime, Tags und den aktuellsten Status. Ein Status null bedeutet, dass dem Controller noch keine Beobachtung vorliegt. Derselbe Befehl funktioniert auch mit älteren Controllern.

Browser- und CLI-Tooling, das rohe Node-Check-Ergebnisse interpretiert, kann
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` sowie die Typen `OmnitronCheck` /
`OmnitronFinding` aus `@omnitron-dev/omnitron/node-check` importieren. Dadurch wird
jede Beobachtung als `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
klassifiziert, sodass SSH-Timeouts oder fehlerhafte Ausgaben niemals fälschlicherweise
als `not-installed` oder `not-running` interpretiert werden.

Für die SSH-Schlüssel-Authentifizierung speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird bei einem Inline-Schlüssel **Keep stored key** angezeigt. Eine Änderung von Host, Port oder SSH-Konto eines Nodes erfordert eine explizite Wahl der Zugangsdaten. Vorhandene Inline-Schlüssel werden beim Start in den Vault verschoben. Ist der Vault nicht verfügbar, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten und der Controller meldet die ausstehende Migration.

`node reconcile` arbeitet schreibgeschützt, sofern nicht `--restore` angegeben wird. Der Befehl vergleicht aufbewahrte
Quell-Samples anhand des ursprünglichen Zeitstempels, des Werts und der normalisierten
Labels mit PostgreSQL. Übereinstimmende Samples werden wiederverwendet; fehlende Samples werden über Titans
dauerhafte Speichertransaktion wiederhergestellt. Die Quelle akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` hat den Standardwert `1` und akzeptiert `1..2000`; eine Seite enthält höchstens 256 Einträge
und 2 MiB. Die JSON-Ausgabe umfasst Zähler, unaufgelöste Quellzeilen und ein `continuation`-Objekt.
Setzen Sie dessen `after`, `through` und `epoch` mithilfe von `--after`, `--through` und
`--epoch` fort. Nach einer fehlgeschlagenen Bestätigung versuchen Sie denselben Cursor erneut. Das Wiederholen
einer abgeschlossenen Reparatur erzeugt keine neuen Samples.

Die Quelle muss das Reconciliation-Protokoll unterstützen. Ein älterer Node ohne
nicht verifizierte Einträge antwortet als No-Op. Bereiten Sie für einen älteren Node mit Lücken ein
kompatibles Update oder einen geprüften Wartungs-Worker vor; der Befehl führt keinen
SSH-Code stillschweigend aus. Siehe [historische Reconciliation](./cluster.md#reconcile-historical-metric-receipts).

### Flags für `omnitron node add` {#omnitron-node-add-flags}

| Flag | Erforderlich | Standard |
| ---- | -------- | ------- |
| `--name <name>` | ja | — |
| `--host <host>` | ja | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (oder `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Verdeckte Terminal-Eingabeaufforderung oder Einlesen aus einer Pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Bei `--ssh-secret-stdin` zeigt ein interaktives Terminal eine maskierte Eingabeaufforderung an: Mit **Eingabetaste**
senden Sie das Passwort oder die Schlüssel-Passphrase ab, und **Strg+C** bricht ab, ohne den Node zu ändern.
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
| ------- | ------ |
| `omnitron webapp build` | Das React- + Vite-Bundle bauen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt explizit den zu dieser Instanz gehörenden Container |
| `omnitron webapp stop` | Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Zustand und veröffentlichte Adresse des Containers auslesen |
| `omnitron webapp open` | Console öffnen und bei Bedarf vorübergehend starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 bietet einen einheitlichen Console-Lebenszyklus für CLI und Daemon. Der Start verwendet
den lokalen Administrator-Socket des ausliefernden Daemons sowie dessen konfigurierte Ports und
Veröffentlichungsrichtlinie. Status und Stopp prüfen Docker unabhängig davon, sodass ein ausgefallenes
Backend das Stoppen seiner Console nicht verhindert. Ein aktives, geprüftes Runtime-Update
reserviert Console-Änderungen, bis dessen Quittung einen Endzustand erreicht.
Diese lokalen Lebenszyklusoperationen nutzen natives macOS-/Linux-Locking.

Alle fünf Befehle unterstützen das globale Flag `--json`. Die Build-Ausgabe enthält `distPath` und
`durationMs`; die Subprozess-Ausgabe des Builders wird erfasst. Start meldet die beobachteten Werte
`running`, `healthy`, `port`, `url` und `autoStart`; Stopp meldet `stopped` und
`autoStart`. Ein `autoStart`-Wert von null bedeutet, dass keine gespeicherte Daemon-Konfiguration zum
Aktualisieren vorhanden war. Open wartet auf den System-Browser-Launcher und meldet `browserOpened`
sowie ob die Console zuvor gestartet wurde.

Lebenszyklusfehler unterscheiden zwischen `outcome: "not-started"` (beispielsweise wenn der Daemon
fehlt), `"unknown"` (die Container-Operation ist fehlgeschlagen und hat möglicherweise partielle
Änderungen vorgenommen) und `"applied"` (die Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt,
wie das Öffnen des Systembrowsers, ist fehlgeschlagen). Ein Ergebnis vom Typ `"applied"`
ist kein Rollback. Prüfen Sie `omnitron --json webapp status`, bevor Sie es erneut versuchen.


## Wissensdatenbank (MCP) {#knowledge-base-mcp}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron kb mcp` | MCP-stdio-Server für KI-Assistenten starten |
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
| `130` | Unterbrochen durch `Ctrl+C` (`SIGINT`) |

In Kombination mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder
Agenten-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — leiten Sie die Ausgabe für beliebige
  skriptfähige Prüfungen an jq weiter.
- **`omnitron logs my-app -f --grep error`** — Live-Verfolgung gezielt auf ein
  relevantes Muster eingrenzen.
- **`omnitron exec my-app users findById '"u_42"'`** — beachten Sie den in
  Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — die Prüfung, was bereits läuft,
  verhindert versehentliche Doppelstarts.
- **`omnitron --json`** in Agenten-Workflows — parsen Sie niemals die
  formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` baut und verifiziert Artefakte aus Projekt- und Runtime-Commits.
Siehe [Releases und Verifizierung](./releases.md) für Befehle zu Build, Attestierung,
Artefakt-Store-Transfer und Aufbewahrung.

Verwenden Sie `omnitron release status <project>`, um aktuelle Stack-Zustände, Node-Erreichbarkeit
und Anwendungsanzahlen neben den zuletzt aufgezeichneten Deployments anzuzeigen.
`--json` liefert dieselben Nachweise. Exit-Code `2` signalisiert eine unvollständige Antwort,
einschließlich einer nicht gemeldeten aktuellen Release-Identität; dies darf nicht als
„nichts bereitgestellt“ interpretiert werden. `release list` und `show` beschreiben Controller-Artefakte
und die Audit-Historie und stellen keine Aussage darüber dar, dass diese Artefakte derzeit laufen.

`omnitron release status <project> --inspect-installed` ergänzt eine explizite, schreibgeschützte
Inspektion der aufbewahrten Archive, des Bootstrap und des gemeldeten Framework-Builds
jedes Stacks. Anwendungen werden dabei weder neu gestartet noch wird deren Startnachweis verändert. Archiv-SHA-256
und Byte-Anzahl identifizieren jedes passende Katalog-Release; Änderungen,
mehrdeutige Treffer und nicht verfügbare Node-Backends bleiben sichtbar. JSON legt diese
Ergebnisse in `installed` ab, getrennt von verifizierten Startquittungen und der Audit-Historie.
Ein passender Bootstrap ist eine Teilprüfung und kein Nachweis für den gesamten installierten oder geladenen Code.
Die Operation steht Viewern zur Verfügung und wird durch Node-, Archiv- und Zeitlimits begrenzt.

## Weitere Betriebsbefehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Konto-Tool des Projekts auf einem Remote-Stack aus. `--username` erstellt ein Konto und speichert das generierte Passwort im Vault; `--show` und `--census` inspizieren es. `--remove` erfordert die Konto-ID. Das Projekt stellt sein Rollenmodell und seine Tool-Implementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Liest standardmäßig die Gateway-Wartungssperre aus. `on --minutes 15` setzt eine zeitlich begrenzte Sperre; `off` hebt sie auf. |
| `omnitron remote restart <alias> <app>` | Startet die benannte Anwendung auf einem registrierten Remote-Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Konto auf. Identische Importe verwenden den unveränderlichen Katalogeintrag erneut. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` reicht den Plan ein, nachdem sich jeder Node qualifiziert hat. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Einreichung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan und das Ergebnis jedes Servers aus. Verwenden Sie `--wait`, um den Vorgang zu verfolgen. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Prüft ein unsicheres Ergebnis anhand aktueller Node-Nachweise (verwenden Sie `--superseded-by`, wenn gegen einen neueren versiegelten Commit abgeglichen wird). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Bewahrt unveränderliche statische Asset-Pools über Releases hinweg auf einem Remote-Node oder lokal (`--local`) auf. Siehe [Unveränderliche statische Asset-Pools](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokaler Unix-Socket-Custodian-Workflow zur bilateralen Ed25519- + X25519-Genehmigung von Legacy-Infrastruktur-Bindings. Siehe [Beibehaltene Infrastruktur-Bindings](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Überprüft lokal installierte Agent-Studio-Provider-CLIs und die Adapter-Bereitschaft. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Verbindet einen lokalen Abonnement-Adapter mit einem Projekt-Workspace oder Planungsraum. Siehe [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Erstellt und installiert Omnitron auf registrierten Nodes. Beginnen Sie mit `--dry-run`; `--keep` steuert die aufbewahrten Versionen. Ein nicht sauberer Arbeitsbaum erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Generiert ein Vault-Secret, ohne dessen Wert auszugeben. `--bytes` akzeptiert 16–1024, Standard ist 32; `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generiert ein gepaartes RPC-Passwort und einen bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspiziert Dienste auf Remote-Hosts, ohne sie zu verändern. Optionale wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel für Zugangsdaten werden abgelehnt. |
| `omnitron audit` | Listet Änderungen an der Control Plane auf, neueste zuerst. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Setzen Sie eine Seite mit `--before-id <entry-id>` fort; kombinieren Sie die beiden Cursor-Optionen nicht. `--limit` akzeptiert 1–500, Standard ist 50. |

Konto-Bereinigungsmodi gehören zum Tool des Projekts: `--leftovers` führt eine
Bestandsaufnahme durch, `--leftovers rehearse` zeigt eine Vorschau der Entfernung
in zurückgerollten Transaktionen und `--leftovers apply` fordert eine
festgeschriebene Entfernung an. Prüfen Sie die Bestandsaufnahme und die
Projektrichtlinie, bevor Sie eine Bereinigung anwenden.

Fleet-Plan-Quittungen weisen für jedes Ziel `backupOperations` aus. Die CLI und
die Console zeigen deren IDs, Revisionen und Ressourcen an, bevor der Plan
angewendet wird. Abgeschlossene Archive bleiben verfügbar. Ein beendeter Versuch
erfordert keine Stornierung; geänderte oder neue aktive Versuche erfordern eine
erneute Prüfung. Ein automatisches Rollback besitzt keine Berechtigung, nach der
Planung gestartete Backups abzubrechen.

## Fleet-Wiederherstellung und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` weist den ausgewählten Node an, eine
Bundle-Aktivierung anhand seiner Quittung wiederherzustellen. Verwenden Sie die
vom jeweiligen Vorgang erzeugte Quittung; die Wiederherstellung ist weder ein
neues Release noch ein Befehl zum Bereitstellen beliebiger Dateien.

`omnitron infra ingress` verwaltet Host-eigenen Ingress unabhängig von
Anwendungs-Stacks. Manifestgesteuerte Vorgänge verwenden `expectedGeneration`
für Compare-and-Swap-Prüfungen, sodass ein veralteter Plan keinen neueren
Eigentümer-Zustand überschreiben kann:

- `omnitron --json infra ingress configure <host.json>` — einmalige unveränderliche Host-Proxy-Einrichtung
- `omnitron --json infra ingress status` — konfigurierte und beobachtete Generationen, `ownerRevisions` und `recoveryPending` auslesen
- `omnitron --json infra ingress check <manifest.json>` — schreibgeschützte Zulassungsprüfung (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — unveränderliches Staging + echtes `nginx -t` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück)
- `omnitron --json infra ingress apply <manifest.json>` — atomare Symlink-Veröffentlichung + Loopback-Bestätigung (unterstützt `preparedOwnerRevision` und anfängliches Legacy-`takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — einen `(project, stack, app)`-Eigentümer entfernen
- `omnitron --json infra ingress restore <manifest.json>` — einen Eigentümer mithilfe von `fromGeneration`, `expectedGeneration` und `expectedOwnerRevision` zurücksetzen
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — eine anfängliche Legacy-Origin-Übergabe mit Sequenz 1 zurückrollen, bevor ein weiterer Tenant beitritt
- `omnitron --json infra ingress recover` — ein unterbrochenes Veröffentlichungs- oder Takeover-Journal abgleichen

Siehe [Host-eigener öffentlicher Ingress](./infrastructure.md#host-owned-public-ingress) für Manifest-Schemas und Takeover-Voraussetzungen.

Für ein kontrolliertes Wartungsfenster behalten Sie die Domains, TLS und
reservierten Ports des Eigentümers bei und verwenden
`[{ "path": "/", "deny": 503 }]` für die Locations jeder Route. Validieren und
wenden Sie dies an, bevor Sie die zugehörigen Dienste oder statischen Mounts
ändern. HTTPS gibt `503`, `Retry-After: 60` und `Cache-Control: no-store` zurück;
andere Eigentümer behalten ihre Routen. Bewahren Sie die vorherige Generation
und die Wartungs-Eigentümer-Revision für `infra ingress restore` auf. Öffnen Sie
den Datenverkehr erst, nachdem private Bereitschaftsprüfungen bestanden wurden.
Das Wiederherstellen von Ingress ändert das Routing, nicht Anwendungsprozesse
oder Daten. Die Wartung bleibt über Daemon-Neustarts hinweg bestehen, bis eine
explizite Veröffentlichung oder Wiederherstellung erfolgt.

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

Siehe [Console-Zugriff](./access.md) für Passworteingabe, Konto-Paginierung und atomare Rollenänderungen. Siehe [SSH-Workspace](./terminal.md) für unabhängig verifizierte Host-Pins, Sitzungsbesitz und Trennung mit `Ctrl+]`.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signiert die geprüfte Registrierung auf dem Offline-Inbetriebnahme-Host. Geben Sie `--key-file` und `--output` an, um die öffentliche signierte Registrierung zu schreiben. [Eigentümer-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effektive RPC-Berechtigungen vom laufenden Daemon |
| `omnitron access users` | Sicheres Kontoverzeichnis mit Fortsetzungs-Cursor |
| `omnitron access create` | Erstellt ein Konto mit einem Passwort, das über eine verdeckte Eingabeaufforderung oder stdin eingelesen wird |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Sitzungswiderruf |
| `omnitron access revoke` | Widerruft die Sitzungen eines Kontos |
| `omnitron node ssh-key` | Inspiziert oder vertraut explizit einem Host-Fingerabdruck |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Listet Sitzungen auf, die diesem Aufrufer gehören |
| `omnitron terminal close` | Schließt ein eigenes Terminal |

## Datei-Workspace {#file-workspace}

`omnitron files` nutzt gemeinsam den auditierten Console-Dateidienst. Zu den Befehlen gehören `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden eine beobachtete `--version`. Für ein Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Siehe [Datei-Workspace](./files.md) für Flags, Beispiele, Besitzverhältnisse, Limits und Wiederherstellung.

Das Stop-/Status-JSON eines Stacks enthält eine dauerhafte `stopOperation` mit
Bestätigung pro Node. Eine verlorene Antwort gilt als unbestätigt, und die CLI
beendet sich mit einem Fehler, bis jeder erforderliche Node den Stopp bestätigt.
Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops) für
Wiederholungsversuche, bestehende Zuweisungs-Bindings und Upgrade-Voraussetzungen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was jede Komponente tut
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich tun
- [Dienst-Referenz](./services-reference.md) — die RPC-Oberfläche, die jeder
  CLI-Befehl anspricht
- [Console](./console.md) — das GUI-Äquivalent
