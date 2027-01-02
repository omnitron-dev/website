---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Befehle nach Aufgabe nachschlagen, prüfen, was eine Überprüfung autorisiert, und das passende Betreiberhandbuch finden."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "0751851854fd2d77"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist die zentrale ausführbare Datei. Verwaltungsbefehle nutzen Netron RPC
über `~/.omnitron/daemon.sock`. Lokale Build-, Konfigurations- und Migrationsbefehle
werden im CLI-Prozess ausgeführt; Anwendungsmigrationen können auch ohne laufenden
Daemon ausgeführt werden.

Verwenden Sie `omnitron <group> <command> --help`, um die Optionen in Ihrer Installation zu prüfen. Diese Seite folgt der [Quellrevision im API-Index](../reference/api-index.mdx). Einige Befehle erfordern einen neueren Controller als den in einem veröffentlichten Paket enthaltenen.

## Laufenden Node prüfen {#check-a-running-node}

Beginnen Sie mit schreibgeschützten Prüfungen. Ersetzen Sie `edge` durch einen Namen aus der Liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Was Sie wissen möchten | Wo Sie nachsehen müssen |
| --- | --- |
| Welcher Code hat die Anfrage ausgelöst? | Die CLI-Version gehört zu der Maschine, auf der der Befehl ausgeführt wird – auch bei einer Remote-Anfrage. |
| Wurde der gesamte Node aktualisiert? | Vergleichen Sie das Paket und den Git-Commit in jeder Backend-, Owner- und Guardian-Zeile. Eine Backend-Übergabe kann die anderen Rollen auf einem früheren Build belassen. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung und die Owner-Epoche, bevor Sie den Prozessstatus interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse haben. Verbreitern Sie Ihr Terminal und lesen Sie die eingerückten Prozesszeilen für deren Namen, Zustände und PIDs. Ein Bindestrich bedeutet, dass für diese Zeile keine PID übermittelt wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` für die Bestätigung von Integrität und Release. Ein Prozess im Status „online“ wartet möglicherweise noch auf eine Abhängigkeit. |

Ältere Peers lassen möglicherweise eine Version oder Kindprozesse weg. Behandeln Sie `not reported` als fehlenden Nachweis. Für die Automatisierung rufen Sie `omnitron --json remote status edge` auf und prüfen die zurückgegebenen Rollen und Anwendungsgenerationen.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage aus und geben Sie die Namen aus `omnitron stack list` ein. Dieser
Generator formatiert ausschließlich schreibgeschützte Befehle. Namen bleiben in Ihrem Browser.
Führen Sie den resultierenden Befehl selbst gegen den vorgesehenen Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie dann auf zwei fehlerfreie Beobachtungen
derselben Prozesse. Ersetzen Sie `reports` und `dev` durch Ihr Projekt und Ihren Stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Zwischen zwei Beobachtungen kann ein Ersatzprozess online gehen.
Die CLI prüft die Generation, PID und Neustartanzahl jedes Prozesses sowie
die Release-, Start- und Infrastrukturnachweise. Ein Identitätswechsel
startet ein neues Beobachtungspaar. Bei einem Timeout bleibt der Stack unverändert.

Wenn eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management),
bevor Sie sich für einen Start entscheiden. Bei einer Remote-Übertragung vergleichen Sie den Vorgang
mit dem [Deployment-Eintrag](#trace-a-deployment). Sie können denselben Bereich auch
[in der Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Umgebungsvariable                | Wirkung                                                |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Maschinenlesbares JSON; unterdrückt Spinner und Styling |
| `--version`                               | CLI-Version ausgeben                                   |
| `--help`                                  | Hilfe pro Befehl                                       |

Befehle, die `--json` unterstützen, geben genau ein `{ "ok": true, "data": ... }`-Ergebnis
auf stdout aus; Fehler verwenden `{ "ok": false, "error": ... }` auf stderr. Die maschinelle Ausgabe
ist ein expliziter Aktionsvertrag. Nicht unterstützte Befehle weisen das Flag **vor dem
Laden oder Ausführen ihrer Aktion** mit Exit-Code `2`, Fehlercode
`JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"` zurück; sie führen die
Operation nicht erst aus, um sich anschließend über deren Ausgabe zu beschweren. Dies gilt auch für
`OMNITRON_OUTPUT=json`, verschachtelte Befehle und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet
`JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Seine Operation wurde möglicherweise
abgeschlossen: Prüfen Sie den Zustand, bevor Sie einen erneuten Versuch starten. Endliche Befehle validieren ihre Ausgabe
und leeren stdout und stderr vor dem Beenden, sodass große Log-Exporte vollständig bleiben,
wenn sie per Pipe an einen anderen Prozess weitergeleitet werden. Prüfen Sie sowohl das JSON-Ergebnis als auch den Exit-Status.

## Befehlsindex {#command-index}

| Gruppe | Befehle |
| ----- | -------- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Ersetzung** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokale Runtime-Updates** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **OS-Supervision** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Controller-Builds & Releases** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Release-Freigabe** | `stack check-release <project> <stack> <id>` |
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
| **Flotte** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux-Systemauslieferung](./cluster.md#linux-system-delivery), [Gateway-Staging](./releases.md#prepare-gateway) |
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

`omnitron topology refresh <project> [stack]` erfasst explizit Bootstrap-Abhängigkeitsdeklarationen
im privaten SQLite-Speicher, ohne Anwendungen zu starten. Der Befehl erfordert Admin-Rechte,
verwendet begrenzte separate Leseprozesse und gibt Fehler pro Anwendung zurück, während
die letzten erfolgreichen Metadaten erhalten bleiben. Lesezugriffe auf den Graphen bleiben für Betrachter verfügbar.
Aktualisieren Sie nach Neubauten von Anwendungen oder Abhängigkeiten; prüfen Sie Quell-/Erfassungszeiten und
Abdeckungswarnungen mit `project topology` oder `topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um die
Deklarationen eines vorbereiteten Kandidaten für einen eigenständig verwalteten lokalen Stack auszulesen.
Der Administrator kann sie erfassen, während das vorherige Release noch läuft. Siehe
[lokale Release-Vorbereitung](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` vergleicht die
deklarierte `capacity`-Richtlinie des Stacks mit konfigurierten, bereiten und geplanten Replikaten und
stellt optional berechtigte Ergänzungen im Topologie-Entwurf bereit.

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte und beobachtete
Platzierung aus. `export` schreibt portables JSON; `draft <project> <stack> <file>` speichert einen
revisionsgeschützten Entwurf; `plan` validiert ihn; `apply <project> <stack> <plan-id>`
übernimmt dieses Ziel. Die Übernahme ändert weder die ausführbare Konfiguration noch führt sie eine
Migration aus. Siehe [Topologieprüfung, Berechtigungen und Limits](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig `omnitron.migrations.ts`.
`--config` wählt eine Konfiguration aus; `--daemon` wählt explizit die
Daemon-Datenbank aus. `up --dry-run` erstellt eine Vorschau, `up --to NAME` wählt ein Präfix aus und
`down --steps N` macht ein Suffix rückgängig. `verify` beendet sich mit Code 2, wenn die Integrität
unbekannt ist oder nicht übereinstimmt. Direktes `up` und `down` erfordern eine Standalone-Installation. Für eine Schema-Änderung an einem geclusterten Controller verwenden Sie den überprüften Backend-Schema-Workflow. Siehe [Migrationskonfiguration und -wiederherstellung](./migrations.md).

## Backend-Austausch {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon die residente Ausführung unterstützt. `backend upgrade <sealed-dist> [--from-check <file>] --check` validiert ein Kandidaten- und ein Rollback-Artefakt. Ohne `--check` ersetzt es ausschließlich ein Backend im Resident-Modus. `backend abort <checkpoint>` bricht die Vorbereitung vor der Außerdienststellung ab; `backend recover <checkpoint>` verweigert die Verdrängung eines unabhängigen aktiven Backends und kann einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde. Übergeben Sie `--check` (`omnitron --json backend recover <checkpoint> --check`) für eine schreibgeschützte Inspektion einer unterbrochenen Aktivierung, solange die öffentliche Backend-API nicht verfügbar ist; `--check` gewährt niemals Kontrolle, schreibt keine Quittungen und startet kein Backend. Die Ausführung einer geprüften Wiederherstellung (`--review <sha256>`) erfordert einen expliziten Modus: `--certified-source` (kein Checkpoint; für eine verwaltete macOS-Benutzerinstallation, deren wiederhergestellte vorbereitete Quelle ein Ready-Zertifikat veröffentlicht hat und anschließend unter einem `unconfirmed`-Hold beendet wurde), `--current-state` (kein Checkpoint) oder `--certified-candidate` (erfordert sowohl einen positionalen `<checkpoint>` als auch entweder `--check` oder `--review <sha256>`). Die Übergabe von `--review` mit einem bloßen positionalen `<checkpoint>` ohne `--certified-candidate` wird abgewiesen, damit eine Inspektion nicht versehentlich eine Wiederherstellung ausführt.

`omnitron backend install <sealed-runtime>` kopiert ein verifiziertes Release ohne Aktivierung in den dauerhaften Speicher (wobei `receiverRetentionProtocol: 1` für administrative Receiver-Installationen und `RuntimeCopyRefused`-JSON mit `kind: 'runtime-copy-refused'` ausgegeben wird, wenn Reserveprüfungen vor dem Kopieren den Vorgang ablehnen). `omnitron backend installation [--recovery] --json` meldet dessen Startauswahl, eine unvollständige Aktivierung sowie (mit `--recovery`) Wiederherstellungsdatensätze. `omnitron backend select <sha256>` wählt ein installiertes Release nur dann aus, wenn das Backend und der Execution Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dieser Befehl übernimmt die Auswahl nach Erreichen der Bereitschaft und bewahrt das Rollback auf. Der stabile Launcher befindet sich unter `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI und behält gleichzeitig den separaten Verwaltungs-Bootstrap für die Wiederherstellung bei. Falls ein früheres Update den Launcher auf einem älteren Release belassen hat, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dadurch wird die ausgewählte installierte Runtime verifiziert und der Launcher unter der Installationssperre atomar aktualisiert. Es wird weder ein anderes Backend ausgewählt noch werden Dienste oder Anwendungen neu gestartet, und eine unvollständige Aktivierung wird abgelehnt. Reguläre Hilfe- und Versionsaufrufe lesen die private Auswahl, ohne die vollständige Backend-Artefaktzulassung zu wiederholen; Backend-Starts und -Übergänge verifizieren weiterhin die gesamte versiegelte Runtime.

Bevor Sie einen Neustart des Owners einplanen, installieren Sie den Kandidaten und führen Sie anschließend dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Das Ergebnis identifiziert das aktuelle sowie das vorgeschlagene Release und den Migrationsumfang; die Übergabe von `--check-return <selected-sha256>` (inkompatibel mit `--schema-plan`) verifiziert sowohl die Deployment- als auch die Rückkehr-Runtimes, bidirektionale Migrationen und Live-Kaltstart-Infrastrukturvorschauen in einer einzigen schreibgeschützten Inspektion (`returnCheck`). Dessen JSON meldet außerdem `directPairRestartProtocol: 1`, wenn ein direkter kalter A→C-Austausch unterstützt wird, sowie `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) für über einen Benutzerdienst-Controller verwaltete Apps, die vor einem Owner-Wechsel eine erneute Auslieferung oder Quittungsprüfung benötigen. Sie können diese Prüfung ausführen, während Anwendungen online sind. Bei der Auswahl werden die Prüfungen unter der Installationssperre wiederholt, nachdem Backend und Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht seine vollständige SQLite-Migrationsregistrierung in beiden Releases. Controller, registrierte Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Registrierungen. Geänderte Worker-Migrationen erfordern einen separaten Datenübergang. Eine erfolgreiche Kaltauswahlprüfung begründet noch keine Live-Owner-Kompatibilität. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Die Prüfung für einen Warm-Backend-Übergang erfordert `backendHandoffReviewProtocol: 1` auf dem Controller und dem Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften Controller, den Konfigurations-Digest und die exakten Backup-Versuche. Bei der Anwendung können nur diese eigenen Versuche über ihre Journal-Revisionen abgebrochen werden. Der Kandidat validiert vor der Außerdienststellung weiterhin den eingefrorenen Checkpoint; die Prüfung veröffentlicht kein Wiederherstellungszertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang. Ein eigenständiges Upgrade holt in diesem Befehl eine neue Zulassung ein; ein separates `--check` ist lediglich eine Inspektion, keine dauerhafte Genehmigung. Fleet- und Local-Sync-Pläne behalten ihre geprüfte Autorität über Aufrufe hinweg.

Für unterstützte unabhängige Dienste zeichnet `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan> [--check]` validiert ihn oder wendet ihn an bzw. setzt ihn fort, während der Execution Owner und die Anwendungsprozesse erhalten bleiben. Das bestehende Backend-Release wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank und speichert einen Plan für explizit geprüfte kompatible Ergänzungen. `omnitron backend schema apply <plan>` wendet ihn unter der gemeinsamen Migrationssperre an oder setzt ihn fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie die exakte Datenbankhistorie. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder Rollback zwischen seinen beiden versiegelten Releases. Legacy-Brücken, geänderte Definitionen, fremde Datenbanken und lokale Node-Schemaübergänge werden abgewiesen.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine Kaltauswahl nach einer bereits angewendeten Master-Erweiterung zu. Der Befehl prüft die private veröffentlichte Quittung, die ursprünglichen versiegelten Releases, die tatsächliche Datenbank und die vollständige Migrationshistorie. Ein späterer Kandidat muss exakt denselben Master- und Node-Migrationsbaum aufweisen wie das Ziel des Plans. Der Befehl inspiziert die Datenbank lediglich; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Die eigentliche Auswahl erfordert weiterhin ein gestopptes Backend und einen gestoppten Owner. `--check` führt außerdem die reguläre Infrastrukturprüfung durch und kann den Vorgang ablehnen, solange ein anderer Vorgang noch nicht abgeschlossen ist.

Verwenden Sie die CLI des Kandidaten für `backend upgrade --check`. Sie prüft die deklarierten Lebenszyklusverträge des Owners vor dem Draining oder Delegieren; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, wenn das Backend diese meldet.

### Wiederherstellung nach einem Absturz des Execution Owners {#recover-after-an-execution-owner-crash}

Ein unsauberes Beenden des Owners kann Anwendungsprozesse am Leben lassen. Ein neuer Owner kann deren native Prozess-Handles nicht übernehmen, und ein regulärer Start verweigert eine unsaubere Quittung aus demselben Boot-Vorgang. Sichern Sie die Absturznachweise und bereiten Sie einen Node-spezifischen Drain und ein Rollback vor, bevor Sie überlebende Anwendungen stoppen.

Unter macOS mit launchd oder Linux mit systemd-Systemdiensten versiegelt `omnitron backend owner-reconcile prepare <worker-pids>` einen privaten Wiederherstellungsplan. Geben Sie jede vor dem Absturz aufgezeichnete Anwendungs-, Worker- und Nachfolgeprozess-PID als kommagetrennte Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslebensdauern, den Host-Boot, konfigurierte Dienste, das Controller-Journal und die unsaubere Owner-Quittung. Linux zeichnet zudem die konfigurierten cgroups auf; macOS erfasst die launchd-Domain, die native Boot-Sitzung, beobachtete Nachfolgeprozesse und deren beibehaltene Prozessgruppen. Der Befehl schreibt ausschließlich private Plan-/Siegeldatensätze; er öffnet weder SQLite, noch stoppt er Dienste oder sendet Signale an Anwendungen. Geänderte oder unversiegelte Legacy-Pläne erfordern eine erneute Vorbereitung.

Nach dem separat genehmigten Drain erfordert `omnitron backend owner-reconcile acknowledge <absolute-plan>`, dass die alten Owner-Identitäten beendet sind, beide konfigurierten Dienste gestoppt wurden, beobachtete Besitzgruppen leer sind, jede aufgezeichnete Lebensdauer abgelaufen ist und Ausführungs-Sockets nicht mehr im Kernel vorhanden sind. Unbekannte oder unvollständige Beobachtungen sowie Änderungen an Konfiguration, Journal, Boot-Sitzung oder Plan führen zur Verweigerung der Wiederherstellung. Nur ein nachweislich verwaister Owner-Socket darf entfernt werden. Die ursprüngliche unsaubere Quittung wird archiviert; sie wird niemals geändert, um ein sauberes Herunterfahren vorzutäuschen.

Unter macOS deckt dieser Nachweis die angegebenen Identitäten, beobachteten Nachfolgeprozesse und beibehaltenen Prozessgruppen ab. Reguläre launchd-Benutzer verfügen über keine zu cgroups äquivalente Eingrenzung: Ein bereits abgekoppelter und neu zugeordneter Prozess, der nie in dieser Kohorte aufgezeichnet wurde, lässt sich nicht zuverlässig ermitteln. Beziehen Sie unabhängig aufgezeichnete Nachfolgeprozesse ein und überprüfen Sie den Drain; werten Sie eine leere Suche nach Prozessnamen nicht als Nachweis. Native `ps`-, `launchctl`-, `sysctl`- und `lsof`-Beobachtungen müssen allesamt erfolgreich sein.

Die macOS-Boot-Grenze verwendet `kern.bootsessionuuid`, das mit der Prozesslebensdauer-Inspektion geteilt wird. Historischer `kern.boottime`-Text kann driften, während derselbe Kernel weiterläuft; ein geänderter Zeitstempel beweist niemals einen Neustart. Eine unsaubere Legacy-Quittung erfordert selbst bei abweichendem Text einen expliziten Abgleich. Ein neuer Plan bindet die aktuelle UUID und bewahrt dabei die vollständige ursprüngliche Quittung sowie deren Hash. Alte Pläne, die auf Boot-Zeit-Text basieren, müssen erneut vorbereitet werden. Echt saubere Legacy-Quittungen bleiben weiterhin für einen normalen Start berechtigt. Veraltete oder fehlerhaft formatierte Log-Writer-Identitäten bleiben unbestätigt, solange ihre PID lebt; Diagnosen erläutern die Unsicherheit, und die Wiederherstellung wird erst fortgesetzt, nachdem der native Prozesstod festgestellt wurde.

Ein kompatibler Ersatz-Owner verbraucht die Bestätigung einmalig unter einer Kernel-Sperre, bevor er Anwendungen startet. Linux verwendet `flock`; macOS verwendet das native `lockf`. Node behält den gesperrten Dateideskriptor nach Beendigung des Helpers bei; das Beenden des Prozesses gibt ihn frei, ohne eine Sperrdatei zu löschen oder einer veralteten PID zu vertrauen. Ein dauerhafter Verbrauchsdatensatz verhindert zudem eine Wiederholung, falls die abschließende Veröffentlichung der Bestätigung fehlschlägt. Diese privaten Datensätze schützen vor versehentlichen Race Conditions und unterbrochenen Wiederherstellungen; sie stellen keine Attestierung gegenüber einem anderen Prozess mit derselben Dateisystem-UID dar.

Ein fehlgeschlagener Start erfordert einen neuen Plan und neue native Nachweise. Eine ältere Runtime ohne diesen Wiederherstellungsvertrag kann erst wiederhergestellt werden, nachdem ein Ersatz ein echt sauberes Herunterfahren abgeschlossen hat. Versprechen Sie nach einem weiteren Owner-Absturz kein bedingungsloses Rollback auf eine alte Binärdatei. Eine automatische Übernahme verwaister Prozesse ist nicht implementiert.

Siehe [Anforderungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` übernimmt die native Artefaktverifizierung. `omnitron runtime update`
steuert einen geprüften Übergang der lokalen Supervision, der Console und der erfassten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Überprüft die versiegelten Dateien, Links, Ausführungsbits und Host-Kompatibilität, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Installiert den verifizierten Kandidaten und erfasst die aktuelle Installation, Stack-Auswahl, Infrastruktur sowie den Wiederherstellungsplan |
| `omnitron runtime update apply <digest>` | Prüft genau diesen SHA-256-Plan erneut und wendet ihn einmalig an |
| `omnitron runtime update status [digest]` | Liest den dauerhaften Beleg offline aus. Die Angabe eines Digests prüft zusätzlich den installierten Kandidaten. |
| `omnitron runtime update reconcile <digest>` | Akzeptiert einen vollständig beobachteten aktiven Kandidaten, ohne einen Vorgang zu stoppen, zu starten oder erneut abzuspielen |
| `omnitron runtime update recover <digest>` | Gibt eine unterbrochene Zulassung vor dem Herunterfahren frei oder stellt die vorherige Installation nach einem Prozessübergang wieder her und prüft sie |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Zeigt eine Vorschau für Anwendungen, die nach einem Runtime-Update zurückgestellt wurden, oder setzt diese anhand des erfassten Plan-Digests fort |
| `omnitron runtime update reserve <directory>` | Reserviert den Console-Container des Kandidaten vorab, ohne laufende Dienste zu stoppen |
| `omnitron runtime update discard <directory>` | Gibt eine von dieser Instanz erfasste, nicht verwendete Console-Container-Reservierung frei |

Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` durch Zeilenumbrüche getrennte Fortschrittsereignisse auf stderr auszugeben. Bei unverändertem Entwicklungsumfang in einem sauberen Omnitron-Checkout prüft `pnpm exec xec update local-auto --status` den aktuellen Beleg und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` erstellt eine Vorschau des nächsten qualifizierten Commits oder wendet ihn über `local-sync` an (wobei vor der Vorbereitung eines angehefteten lokalen Starts gewartet wird, bis registrierte Consumer-Worktrees mit ungesicherten Änderungen sauber sind, und die verifizierte installierte Runtime sowie der passende vorbereitete Plan aus einem vorangegangenen `--dry-run` wiederverwendet werden, wenn sich nichts geändert hat). Setzen Sie `OMNITRON_DEV_BUILD_ENV`, um zusätzliche Compiler-Umgebungsvariablen in wiederverwendbaren lokalen Builds auf die Allowlist zu setzen.

Um den Fortschritt während eines lokalen Updates zu prüfen, führen Sie `omnitron runtime update status` aus.
Agents können `omnitron --json runtime update status --journal` verwenden,
um den Beleg selbst dann auszulesen, wenn der Daemon gestoppt oder der Kandidat nicht verfügbar ist.
`receipt.phaseEnteredAt` erfasst den Zeitpunkt, zu dem der Updater jede Phase erstmals betreten hat.
Für einen verifizierten ausführbaren Pfad fragen Sie `omnitron --json runtime update status <digest>` ab.

Führen Sie Xec aus einem sauberen Omnitron-Checkout aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Prüfen Sie den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Wiederherstellungseinschränkungen, bevor Sie das Update anwenden. `pnpm exec xec update local-sync --review <digest>` führt den Übergang aus und startet die aufgeführten Anwendungen möglicherweise neu. Prüfen Sie nach einer unterbrochenen Antwort `pnpm exec xec update local-sync --status`; wiederholen Sie einen unsicheren Vorgang nicht. Wenn der Kandidat den geprüften Zustand bereits bereitstellt, verwenden Sie `pnpm exec xec update local-sync --review <digest> --reconcile`.
Die Wiederherstellung erfolgt über `pnpm exec xec update local-sync --review <digest> --rollback`.
Das Cache-Verzeichnis muss für den aktuellen Benutzer privat sein. Xec verwendet eine verifizierte Runtime für denselben Commit und nativen Node-Producer erneut; ein geänderter Checkout erfordert eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es außerdem den abgeschlossenen lokalen Release-Build für genau diesen Commit, diese Plattform, Architektur und Node-Version.
Die Bytes werden vor der Verwendung lokal verifiziert, ohne einen weiteren Build, eine Archivkopie oder eine CI-Anfrage. Ein ungültiges ausgewähltes Artefakt schlägt bei der Verifizierung fehl, anstatt stillschweigend auf einen anderen Build zurückzufallen. Die Vorbereitung aktiviert die Runtime nicht.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen Dateisystem-Nachweis ihres verifizierten Ziels bei. Bei der Wiederverwendung werden Identität, Berechtigungen, Eigentümerschaft und Änderungszeitpunkt jedes Eintrags geprüft, ohne dieselben Inhalte erneut zu lesen. Eine geänderte Datei, ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig; das Wiederherstellen der alten Bytes kann ihn nicht reaktivieren. Ein neuer Prozess oder eine eigenständige Kopie verifiziert unabhängig. Ein serialisierter Pfad und SHA-256 berechtigen niemals zum Überspringen der Verifizierung.

Die Paketierung kopiert bis zu vier unabhängige Pakete gemeinsam. Die Installation schreibt bis zu 16 reguläre Dateien gemeinsam auf den Datenträger, gefolgt von Verzeichnissen nach ihren untergeordneten Einträgen. Jede Phase wartet auf ihre zugelassene I/O, bevor sie einen Fehler zurückgibt, und die Installation wird erst veröffentlicht, nachdem Verifizierung und Dauerhaftigkeit erfolgreich waren. Diese Begrenzungen reduzieren serielle Arbeit, ohne die Zulassung von Backup, Live-Zustand oder Rollback zu verändern.

In Omnitron-Repository-Builds, die `1ffcb13c` enthalten, gibt `local-stage` den Installationsbeleg zurück, sobald die versiegelte Runtime installiert ist. `local-sync` gibt den vorbereiteten Plan zur Prüfung zurück. Ein separater Prozess gibt das temporäre Build-Verzeichnis wieder frei. Behalten Sie bei der Prüfung der Bereinigung denselben Wert für `OMNITRON_DEV_CACHE` bei.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jeden registrierten Workspace, den letzten Entfernungsversuch, eventuelle Fehler sowie den `automatic`-Status des Bereinigungs-Workers nach der Akzeptanz aus `$OMNITRON_HOME/runtime/accepted-cleanup.json` anzuzeigen (`queued | started | deferred | complete`, ebenfalls als `cleanup` in `xec update local-sync --status` und `xec update local-auto --status` ausgegeben; die automatische Außerdienststellung gibt veraltete Rollenreferenzen in `runtime/local-updates/` nur über eine ununterbrochene Kette akzeptierter Eigentümer-Übergaben frei), oder führen Sie `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` aus, um nicht referenzierte installierte Runtimes unter `$OMNITRON_HOME/runtime/releases/` zu prüfen und auszumustern (wobei die 5 neuesten Versionen, kürzlich geänderte Verzeichnisbäume sowie aktive/Rollback-/Docker-Referenzen geschützt bleiben, strukturierte Aufbewahrungsgründe unter `policy` / `reasons` gemeldet und abgelöste Console-Referenzen nach der Verifizierung ausgemustert werden). Nach einer Unterbrechung führen Sie `pnpm exec xec update local-cleanup` aus, um fortzufahren. Saubere lokale Commits verwenden einen verifizierten eingefrorenen `node_modules`-Baum unter `.runtime-build.lock` erneut (funktioniert über unabhängige `pnpm exec`-Checkouts hinweg, aktualisiert Patch-Versionen verifizierter Workspace-Abhängigkeiten ohne vollständige Neuinstallation, meldet die Installationsdauer und geänderte Cache-Eingabegruppen getrennt von der Verifizierung, verwendet versiegelte Workspace-Links für einen einzelnen additiven Subpath-Export unter striktem verschachteltem `verifyDepsBeforeRun=error` erneut, schlägt bei fehlenden Links oder externen Hardlinks vor Payload-Lesevorgängen schnell fehl und liest APFS-Klone unter macOS in Store-Schreibreihenfolge), und Prüfungen des Build-Speicherplatzes erkennen macOS-Disk-Image-Backing-Volumes automatisch (erhöhen Sie die Kapazitätsuntergrenze von 1/64, begrenzt auf 1–8 GiB, mit `OMNITRON_DEV_CACHE_RESERVE_MIB`). Zu den unterstützenden Xec-Update-Unterbefehlen gehören außerdem `xec update revalidate`, `xec update reattest`, `xec update deploy` (unterstützt sowohl Linux-systemd- als auch User-Manager-Richtlinien mit `kind: 'user'`), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(versiegelt eine unbestätigte direkte Vorbereitung über einen unabhängigen verifizierten Operator),
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
(erneuert eine versiegelte Startauswahl eines beibehaltenen Stacks einmalig über einen unabhängigen Erneuerungs-Operator),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(mustert einen veralteten `pending: 'prepare'`-Journaleintrag nach einer akzeptierten direkten Installation oder verifizierten historischen Verlagerung aus; niemals bei einer unsicheren Anwendung),
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
(trennt Archiv-Downloads von Lese-Locks und verwendet ein privates verifiziertes GitHub-Actions-ZIP nach einer fehlgeschlagenen Übertragung erneut),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(erzeugt eine schreibgeschützte Pipeline zur Messung der belegten Linux-Festplattennutzung; `capacity` gibt einen schreibgeschützten `df`-Kapazitäts- und Inode-Bericht für `/` und `/home` aus, ohne Dateibäume zu scannen),
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
(registriert ein verifiziertes User-Manager-Archiv unter `$OMNITRON_HOME/user-pair-operators/<review>` mit optionaler lokaler ZIP-Wiederverwendung)
und `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(setzt eine unterbrochene GitHub-Release-Vorbereitung mit begrenzten Range-Downloads fort).
Der Worker prüft vor dem Entfernen die Identität des Verzeichnisses und das Build-Lock. Die installierte Runtime und der Update-Beleg bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung erfolgt hinsichtlich laufender Arbeiten schreibgeschützt. Ihr Plan benennt genau die lokal geführten Backup-Versuche, die durch das Anwenden des Updates abgebrochen werden dürfen. Wiederherstellungen, unbekannte Ergebnisse und Vorgänge ohne bestätigte lokale Eigentümerschaft blockieren die Zulassung weiterhin; sie werden niemals als erfolgreicher Abbruch behandelt.

Der Gesundheitszustand der vorbereiteten Anwendung bleibt bis zur abschließenden Verifizierung die Mindestschwelle für die Akzeptanz. Bei `apply` wird ein schlechterer Gesundheitszustand vor der Zulassung oder vor Prozessänderungen abgelehnt; der geprüfte Plan wird nicht durch eine schwächere Basislinie ersetzt. Eine Verbesserung allein behält den Digest bei. Andere Änderungen, einschließlich Anwendungsgeneration, Konfiguration, Rollen und Infrastruktur, erfordern weiterhin die bestehenden Prüfungen.
Kaltstart-Infrastrukturvorschauen validieren beibehaltene Gateway-Generationen von Projekt-Checkouts und kennzeichnen Ablehnungen mit typisierten `issue`-Codes
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), sodass ein
nicht gesunder oder nicht verifizierter Peer-Dienst getrennt vom Gateway selbst gemeldet wird (und `probe-pending` bei einer unveränderten Live-Zuweisung sich innerhalb der Beobachtungsfrist nach dem Start stabilisieren kann).
Dadurch wird eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe
[Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest bei. Beim Vergleich seiner Neustart-Absicht werden lediglich die `loadedAt`-Zeitstempel des Projekts ausgeschlossen, sodass das erneute Laden identischer Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung, Release-Auswahlen sowie Owner- und Inventar-Identitäten bleiben gebunden.

Die abschließende Abnahme beobachtet Rollen, Anwendungen, Zustand (Health), Source-Watches, beibehaltene Startdefinitionen, Console und native Container innerhalb einer einheitlichen Frist von 15 Minuten. Eine explizit ausstehende Start- oder Bereitschaftsbeobachtung kann sich innerhalb dieses Zeitbudgets stabilisieren. Eine geänderte Absicht oder fremde Eigentümerschaft führt sofort zur Ablehnung. Ein verlorener Lesevorgang oder eine abgelaufene Beobachtung protokolliert `recovery-required`, ohne einen möglicherweise gesunden Kandidaten automatisch außer Betrieb zu nehmen. Prüfen Sie den Beleg und gleichen Sie den gesamten Serving-Zustand ab, oder fordern Sie eine Wiederherstellung an; keiner der beiden Vorgänge wiederholt einen unsicheren Start.

Eine mit `af43c7e3` gebaute CLI meldet das abgelaufene Zeitbudget in `details.timeoutMs`. Wenn ein Subsystem eine ausstehende Beobachtung geliefert hat, identifiziert `details.lastObservation` deren Phase, den Grund und jede gemeldete PID. Derselbe Grund erscheint in `receipt.error`, wenn Sie das Update offline prüfen. Eine `console`-Beobachtung kann eine ausstehende Console-Veröffentlichung identifizieren. Eine `applications`-Beobachtung kann die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Beim Anwenden des geprüften Digests wird zunächst `draining` protokolliert. In Builds, die `d52ccdde` enthalten, alloziert ein Plan mit `consolePublication` den neuen nginx-Container, während die aktuelle Console und die Anwendungen noch Anfragen bedienen. Seine native ID, sein Port, seine Konfiguration und sein eingehängter Build müssen mit dem Plan übereinstimmen. Der Beleg protokolliert in `consoleAllocation.target`, wann die Allokation begonnen und abgeschlossen wurde. Sobald die alte Console ihre Adresse freigibt, startet der Controller genau diesen Container und liest seinen Build-Stempel über HTTP aus. Eine verlorene Docker-Antwort wird anhand der protokollierten ID abgeglichen.

Auf einer macOS-Instanz, auf der `d52ccdde` läuft, kann launchd das Beenden des Dienstes abschließen, während sein ursprünglicher nginx-Container weiterhin den Namen und Port der Console besitzt. In diesem Fall meldet das Update `The canonical Console belongs to another allocation` und hält den Anwendungsstart an. Derselbe Fehler kann auf diesem Build die Wiederherstellung blockieren. Prüfen Sie die ursprüngliche ID in `plan.consolePublication.containerId`, den Allokationsbeleg und den über HTTP ausgelieferten Build, bevor Sie eine vom Operator unterstützte Wiederherstellung planen. Bewahren Sie den vorhandenen Container und seine Konfiguration auf, bis die bedienende Identität eindeutig festgestellt wurde.

Der mit `d1068168` gebaute Koordinator prüft nach dem überwachten Herunterfahren, welcher Container den öffentlichen Namen hält. Er gibt den geprüften Vorgänger anhand seiner vollständigen Docker-ID frei, bevor er den ausgewählten Controller startet. Falls Docker die Antwort verliert, beobachtet die Wiederherstellung diese ID mithilfe desselben Außerbetriebnahmebelegs. Ein anderer Container unter dem öffentlichen Namen blockiert den Vorgang. Bei der erneuten Prüfung einer bereiten Allokation bleibt der Zeitpunkt erhalten, zu dem sie erstmals bereit wurde.

Bei der Zulassung pausiert der Controller neue Backups und kann die im Plan aufgeführten unvollendeten Versuche abbrechen. Ein bereits abgeschlossener Versuch wird beobachtet, ohne ihn erneut auszuführen. Der Controller verlangt anschließend ein aktuelles Wiederherstellungszertifikat und eine unveränderte Neustart-Absicht, bevor ein Prozess gestoppt wird. Ein neuer Backup-Versuch oder eine geänderte aktive Revision erfordert eine erneute Prüfung. Der aktive Controller kündigt `runtimeRestartAdmissionProtocol: 1` für diesen Zulassungsvertrag an.

Die Pause überdauert den Backend-Austausch: Der neue Controller liest denselben nativen Update-Beleg, bevor er Zeitpläne wiederherstellt und Backup-Effekte zulässt. Gespeicherte Zeitpläne werden fortgesetzt, nachdem `accepted`, `rolled-back` oder `aborted` persistiert wurde, selbst wenn die CLI-Antwort verloren gegangen ist. Während der Haltephase prüft ein einzelner bereichsbezogener Beobachter (Scoped Observer) den Beleg nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und schreibt auch nicht die Zeitpläne des Operators um. `omnitron backup schedules` meldet die Pause; sein JSON-Feld `admission` enthält den Update-Digest und die Phase oder den Grund `unconfirmed`, falls der Nachweis fehlt oder ungültig ist.

Wenn die Zulassung vor dem Herunterfahren fehlschlägt, hebt das Update seine eigene Pause auf und protokolliert `aborted`; die Anwendungen laufen ohne Rollback-Neustart weiter. Eine verlorene Freigabebestätigung hinterlässt `draining` im Beleg. Die Wiederherstellung dieser Phase gibt lediglich die Zulassung desselben Plans frei, ohne Anwendungen zu stoppen oder wiederherzustellen. `omnitron backend status` meldet weiterhin alle Aktivitäten und Wiederherstellungsblocker.

Das Rollback-Backend muss ebenfalls den geprüften Stack-Start unterstützen, es sei denn, jeder Stack verfügt bereits über die exakte gespeicherte Prüfung zur Infrastrukturerhaltung. Die Installation eines neuen Kandidaten fügt diese Fähigkeit der vorherigen Runtime nicht hinzu. Prüfen Sie bei einer älteren Installation zunächst einen reinen Backend-Übergang mit `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Nachdem dieser Übergang geprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor. Der reine Backend-Schritt bewahrt den Owner und die Anwendungen; der nachfolgende lokale Plan deckt deren Neustart ab und behält das aktualisierte Backend für ein Owner-Rollback bei. Siehe [Backend-Übergabe](./backend-handoff.md) für den Geltungsbereich und den Wiederherstellungsvertrag.

Programmatische Verifizierer importieren `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` oder `runtimeDigestRecord` aus `@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` gibt eine `assertUnchanged()`-Prüfung für einen verifizierten Dateisystem-Snapshot (`RuntimeArtifact`) zurück und akzeptiert einen optionalen `readDetails`-Callback, der zwischen der Digest-Verifizierung und der abschließenden Single-Pass-Aktualitätsprüfung ausgeführt wird. Ein geänderter Snapshot macht den Nachweis ungültig; er stellt keine dauerhafte Berechtigung zur Ausführung oder Aktivierung dar.

## Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem Vorgang ab, den Sie verfolgen. Eine abgeschlossene Übertragung bestätigt lediglich die Zustellung. Prüfen Sie den Start und den Zustand jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie die fixierten Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Inspizieren | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich der Umgebungswerte. Halten Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Wiederherstellungskopie verifizieren | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Knoten. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` nutzt den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erstellt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Knoten gebunden ist. Sein QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem fixierten Verifizierer und der Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie die Blocker, bevor Sie etwas stoppen. |

### Verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Prüfen Sie zunächst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich liest Belege. Eine fehlende Antwort allein kann nicht Aufschluss darüber geben, ob der Empfänger bereits gehandelt hat.

- Für ein ausgewähltes Release **bestätigen Sie die laufenden Generationen** mit `omnitron stack confirm-start <project> <stack>`. Geben Sie das ursprüngliche `--release`, den `--manifest`-Digest und die `--node-id` an. Dies prüft die laufenden Anwendungen, ohne eine weitere Kopie zu starten.
- Für einen vollständigen Stopp **bestätigen Sie den ursprünglichen Vorgang** mit `omnitron stack confirm-stop <project> <stack>`. Stimmen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Für ein unterbrochenes lokales Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen, die nach dem Fehlschlagen einer Voraussetzung übersprungen wurden. Prüfen Sie die vorgeschlagene Liste, bevor Sie `--review` angeben.

### Unterbrochene Installation inspizieren {#inspect-an-interrupted-installation}

Verwenden Sie bei einer unterbrochenen passiven Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspektor. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und verifizieren Sie die Host- und Neustartnachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder das lokale Gegenstück `omnitron service recover-stage-fence` verwenden.

`omnitron service recover-installation` prüft einen ausgefallenen Installer und dessen Lease. Ziehen Sie nur das geprüfte Lease auf der registrierten Instanz zurück. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie seinen Beleg beim Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt `omnitron.config.ts` automatisch im
aktuellen Arbeitsverzeichnis oder in einem übergeordneten Verzeichnis.

| Option                       | Wirkung                                                       |
| ---------------------------- | ------------------------------------------------------------- |
| `-c, --config <path>`        | Expliziter Pfad zu `omnitron.config.ts`                       |
| `-p, --project <name>`       | Initialer Projektname (Standard: automatische Erkennung aus CWD) |
| `-f, --foreground`           | Daemon an das Terminal oder einen Supervisor gebunden ausführen |
| `--no-infra`                 | Bereitstellung der Docker-Infrastruktur überspringen          |
| `--no-watch`                 | Dateiüberwachung daemonweit deaktivieren                      |
| `--master`                   | Ersteinrichtung: Als Master in einem Cluster konfigurieren    |
| `--slave [host:port]`        | Ersteinrichtung: Als Slave konfigurieren; optionale Master-Adresse |
| `--webapp` / `--no-webapp`   | Automatischen Start der Console-UI umschalten                 |

Der Start im Vordergrund übergibt die Kontrolle an den Daemon-Lebenszyklus und nicht an den Exit-Handler der CLI. Der Prozess stellt nach der Initialisierung weiterhin RPC bereit; Titan übernimmt das Herunterfahren. Wenn der Daemon bereits läuft, meldet ein weiterer Aufruf von `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon — fährt jedes verwaltete Projekt, jeden Stack und jeden
Infrastruktur-Container, der zu dieser eigenständigen Installation gehört,
geordnet herunter. Gibt ausschließlich Text aus (lehnt `--json` und
`OMNITRON_OUTPUT=json` noch vor dem Start mit Exit-Code `2` ab) und endet
mit einem Exit-Code ungleich null, wenn das Herunterfahren fehlschlägt oder
der Daemon nicht erreichbar ist.

### `omnitron release preflight` {#omnitron-release-preflight}

Prüft die Verfügbarkeit von Build-Tools, die konfigurierte Builder-Kapazität,
aktive und eingereihte Jobs sowie die Unterstützung für die Veröffentlichung
im Shared-Store. Unterstützt `--json` für CI- oder Pipeline-Gates.

### `omnitron release builds [project]` {#omnitron-release-builds}

Listet Controller-Build-Jobs auf, optional eingeschränkt auf ein
registriertes `[project]`. Unterstützt `--json` für Agenten- oder CI-Clients.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Liest einen einzelnen Build-Job anhand seiner ID aus, einschließlich seiner
Gates, seines Fortschritts und des letzten Fehlers. Übergeben Sie `--follow`,
um Phasenübergänge zu beobachten, bis der Job abgeschlossen ist; unterstützt
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Bricht einen eingereihten oder laufenden Build-Job anhand seiner ID ab, ohne
die von anderen Projekten belegten Slots zu beeinträchtigen. Unterstützt
`--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Liest die Deployment-Zulassungsentscheidung für einen lokalen oder entfernten
Stack mithilfe derselben schreibgeschützten Methode wie der
Deployment-Dialog der Console aus. Unterstützt `--json` und endet bei
Ablehnung mit einem Exit-Code ungleich null.

| Option | Wirkung |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: Einen Anwendungsneustart auf demselben Owner mit beibehaltenen Containern prüfen |
| `--add-application <name>` | Mit `--infrastructure preserve`: Das Hinzufügen einer unabhängigen Anwendung (ohne Startabhängigkeiten oder Migrationen) auf einem Empfänger prüfen, der `stoppedStackReconciliation` unterstützt |
| `--return-expansion <digest>` | Mit `--infrastructure preserve`: Die Rückkehr aus einer Einzelanwendungs-Erweiterung prüfen (übergeben Sie das resultierende Review an `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Eine exakte vorbereitete Ersatzquelle erneut prüfen |
| `--recovery-release <id>` | Ein Rückkehr-Release prüfen, das für Schreibvorgänge auf dem migrierten Schema qualifiziert ist |
| `--recovery-run <uuid>` | Native Qualifizierungslauf-ID für das Recovery-Release |
| `--recovery-probe <commit>` | Vollständiger Git-Commit der qualifizierten Anwendungs-Recovery-Probe |
| `--first-write` | Überwachte Anwendungen und First-Write-Zulassung für eine additive Migration prüfen |
| `--verify-run <uuid>` | Eine native geschlossene physische Kopie während der First-Write-Prüfung erneut einlesen |

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon auf seinem Socket antwortet. Exit-Code `0` bedeutet
erreichbar; ein Wert ungleich null bedeutet, dass der Daemon gestoppt oder
nicht erreichbar ist. Gibt ausschließlich Text aus (lehnt `--json` und
`OMNITRON_OUTPUT=json` mit Exit-Code `2` ab; verwenden Sie
`omnitron --json status` oder `omnitron --json health` für strukturierte
Liveness-Prüfungen).

### `omnitron kill` {#omnitron-kill}

Beendet den lokalen Daemon-Prozess zwangsweise, wenn `omnitron down` nicht
reagiert. Führt kein geordnetes Draining von Anwendungen durch; prüfen Sie
anschließend laufende Prozesse und Owner-Quittungen.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im
Resident-Modus hält der Owner die Anwendungen am Laufen, während der
unabhängige Guardian das Backend überwacht. Im Coupled-Modus besitzt der
Daemon auch die Anwendungsprozesse, sodass sein Ausfall diese unterbrechen
kann. OS-Supervision und Anwendungs-Supervision haben getrennte
Zuständigkeiten.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron service install` | OS-Supervision registrieren; der Resident-Modus erfordert ein gestopptes Backend und einen gestoppten Owner |
| `omnitron service install --prepare` | Unabhängige Owner-/Backend-Dienstdefinitionen vorbereiten, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vorbereiten |
| `omnitron service initialize-system-slave [review] [--check]` | Prüft (`--check`) oder initialisiert ausschließlich die Resident-Slave-Richtlinie (`config.json` mit `executionHost.enabled: true`) einer leeren Linux-Installation, wenn sowohl der System- als auch der User-systemd-Manager beide Rollen als nicht vorhanden melden |
| `omnitron service publish-initial-system-plan [review] [--check]` | Prüft (`--check`) oder veröffentlicht den ersten privaten Resident-Supervision-Datensatz (`supervision.json` und `execution/`) auf einer leeren Linux-Installation nach `service install --scope system --prepare` |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Root-Operator-Befehl (in einer sauberen Umgebung ohne `OMNITRON_HOME`, `NODE_OPTIONS` oder `NODE_PATH`) zum Prüfen, Installieren oder Beobachten des ersten gestoppten `/etc/systemd/system`-Unit-Paars; endet bei `partial` mit Exit-Code `1` |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Servicekonto veröffentlicht seinen geprüften Supervision-Datensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Installieren und Starten erfordern das exakte Review. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Liest beide beibehaltenen Runtime-Vorschauen unter der dedizierten Linux-Service-Identität ein. |
| `omnitron service system-transition <operation>` | Überwacht einen geprüften systemd-Paar-Übergang (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`); `--recovery-review` akzeptiert den SHA-256 einer vorhergehenden `prepared.json`, wenn ein inkompatibler, abgelehnter Direct-Operator ersetzt wird, und `--retention <hex>` steuert `retire`, um eine abgelöste Runtime nach einem bestätigten Cold-Update zu entfernen (das versteckte `omnitron service system-seal` versiegelt eine unbestätigte direkte Vorbereitung; das versteckte `omnitron service system-revalidate` erneuert oder beobachtet eine versiegelte Launch-Auswahl für einen beibehaltenen Stack einmalig). |
| `omnitron service receiver-completion --request <base64url>` | Schließt eine unaufgelöste passive Receiver-Installation aus ihrer beibehaltenen verifizierten Quelle über einen unabhängigen Inspektor ab, ohne den Upload erneut abzuspielen. |
| `omnitron service receiver-retention --request <base64url>` | Entfernt nach einer regulären Nachfolge-Installation ausschließlich die verifizierten Duplikate `source/` und `runtime.tgz` aus einer vorherigen passiven Receiver-Stage. |
| `omnitron service user-enrollment --request <input>` | Schreibgeschützte Prüfung der Linux-User-Manager-Registrierung (`--json` erforderlich; löst keine Lease-Challenge oder Mutation aus). |
| `omnitron service user-operator <operation> --review <digest>` | Empfängt oder prüft einen qualifizierten, inaktiven Linux-User-Manager-Operator (`inbox`, `place`, `inspect`) unter dem aktiven Fleet-Lease. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Bereitet einen Linux-User-Manager-Vorschlag unter dem aktiven Fleet-Lease vor, ohne eine Mutation auszulösen. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Bindet einen verifizierten Operator und einen Fleet-User-Plan auf dem registrierten Host (oder prüft die beibehaltene Genehmigung). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Führt den exakt genehmigten User-Manager-Befehl unter dem aktiven Fleet-Lease einmalig aus (`execute`) oder beobachtet ihn (`observe`) (das versteckte `omnitron service user-pair-maintenance --selector <hex>` behandelt geprüfte Gateway-Holds; das versteckte `omnitron service user-pair-retention --request <hex>` entfernt eine abgelöste Runtime im Linux-User-Scope nach einem bestätigten Cold-Update). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Einen veralteten passiven Staging-Fence während eines Linux-System-Delivery-Übergangs prüfen oder wiederherstellen |
| `omnitron service recover-installation` | Eine unterbrochene OS-Service-Installation prüfen oder wiederherstellen |
| `omnitron service uninstall` | Den überwachten Daemon stoppen und den Service entfernen |
| `omnitron service status` | Ob das Betriebssystem den Dienst überwacht und welchen Status es meldet |

Bei der Vorbereitung werden standardmäßig beide Rollen auf die ausgewählte versiegelte Runtime gesetzt. `--owner-runtime`
wählt einen anderen bereits installierten, verifizierten Owner anhand seines vollständigen SHA-256 aus. Seine native
Ausführungsdatei und seine deklarierten Fähigkeiten müssen dem ausgewählten Backend genügen. Installieren Sie
nach dem geprüften Herunterfahren mit demselben Owner-Hash, demselben ausgewählten Backend-Hash und demselben Service-Scope.
Wiederholen Sie `service install --prepare` im gestoppten Zustand, um andere
installierte Rollen zu prüfen. Der gespeicherte Plan muss weiterhin zu derselben Instanz, demselben Execution-Verzeichnis,
demselben Scope und denselben nativen Diensten gehören; seine validierte private Umgebung bleibt exakt erhalten,
einschließlich Geheimnissen, die in der aktuellen Shell nicht vorhanden sind. Ungültige gespeicherte Datensätze
verweigern die Vorbereitung. Die Installation erzwingt einen strikten Rollenabgleich unter dem Runtime-Operation-Lock
und erfordert gestoppte Prozesse sowie ruhende native Dienste; eine fehlende PID allein genügt nicht. Sie stoppt keine
Dienste, wählt keinen Fallback aus und aktualisiert die Fähigkeiten eines alten Owners nicht automatisch. Reine Backend-Updates
verwenden `backend upgrade` und behalten den aktuellen Owner bei.

| Plattform | Scope (`--scope user\|system`) | Was geschrieben wird |
| --------- | ------------------------------ | -------------------- |
| macOS | `user` (Standard für Master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |
| Linux | `system` (Standard für Slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |

**Neustarts erfolgen nur bei Abstürzen (Crash-only)**, sodass `up` und `down`
weiterhin ihre gewohnte Bedeutung behalten. Ein geordnetes `omnitron down`
endet mit Exit-Code `0` und bleibt gestoppt; ein Absturz oder ein `SIGKILL`
endet irregulär und führt zu einem Neustart
(`KeepAlive={SuccessfulExit:false}` unter launchd, `Restart=on-failure`
unter systemd). Durch die Installation des Service verlieren Sie `down`
also nicht.

Im Coupled-Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die auch
`omnitron up` forkt — ein einziger Daemon-Codepfad mit zwei Startern — und dieser
Einstiegspunkt hält eine Single-Instance-PID-Sperre, sodass niemals beide
gleichzeitig binden können.

## Entwicklungs-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Quellanwendung vor dem Start ihre bestehenden esbuild-Kontexte. Eine reparierte Paketinstallation wird selbst dann erneut aufgelöst, wenn sich die Quelldateien der Anwendung nicht geändert haben. CLI und RPC melden nur für bestätigte Online-Anwendungen Erfolg; prüfen Sie einen fehlgeschlagenen oder laufenden Startvorgang, bevor Sie es erneut versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | Den pnpm-Hook und das Distributions-Lockfile des Consumer-Workspace vorbereiten |
| `omnitron sdk dev [checkout]` | Ein lokales SDK auswählen und überwachen; `--stack <name>` aktiviert die Aktualisierung überwachter lokaler Anwendungen; `--reuse-only <digest>` verwendet einen verifizierten Build ohne erneutes Bauen wieder |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Das SDK bauen, einen gestoppten lokalen Arbeitsbaum auf der geprüften Infrastruktur starten und weiter überwachen. Fügen Sie `--no-watch` für einen einzelnen Durchlauf hinzu. |
| `omnitron sdk status [--stack <name>] [--explain]` | Importe verifizieren und die aktive Quelle anzeigen. Bei einem Stack die zugehörigen SDK-Ausgaben und aktuellen Owner-Generationen mit den aufgezeichneten Aktualisierungsbelegen vergleichen. `--explain` führt eine Offline-Diagnose der lokalen Registry-Metadaten, der Checkout-Revision bzw. des -Baums, des Lockfiles bzw. der Eingaben, der aufgelösten SDK-Versionen und von `previous.identity` (`device-changed-without-uuid`; neue macOS-Belege binden APFS-Volume-UUID + Inode) durch, ohne den Owner zu kontaktieren (`admission: "not-checked"`). Unterstützt globales `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Einen frischen `preserve`-Start (oder eine Änderung, die auf deklarierte `staticCheckoutFiles` beschränkt ist) auf einem unveränderten akzeptierten Registry-SDK bestätigen, ohne andere Stacks zu berühren. Akzeptiert vollständige kleingeschriebene SHA-1- (40 Hex-Zeichen) oder SHA-256- (64 Hex-Zeichen) Consumer-Commit-IDs passend zum Repository-Objektformat. |
| `omnitron sdk prepare [checkout] --check` | Ermitteln, ob die nächste Entwicklungsauswahl einen Wiederherstellungs-Snapshot benötigt. Lassen Sie `--check` weg, um ihn aufzubewahren, während Consumer aktiv sind. |
| `omnitron sdk reconcile --stack <name> --check` | Einen aufgezeichneten SDK-Start gegen den Owner prüfen. Lassen Sie `--check` weg, um einen bestätigten Start abzuschließen. |
| `omnitron sdk adopt --stack <name> --check` | Bei gestoppten Consumern die aktuellen Dateien prüfen. `--review <digest>` akzeptiert den geprüften Zustand und behält den früheren unsicheren Versuch im Verlauf. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Einen geprüften eingefrorenen Registry-SDK-Übergang mit expliziten Rollback-Artefakten wiederherstellen oder vorbereiten (überprüft vollständige SHA-1-/SHA-256-Consumer-Objekt-IDs; kann bei einem ersten Übergang ohne vorherigen SDK-Beleg genau einen committeten `@omnitron-dev/prism`-Patch für das Rollback unter `plan.before.rollbackPatch` aufbewahren; setzen Sie `OMNITRON_SDK_INSPECTION_PNPM` auf ein absolutes pnpm-Binary, wenn Sie ein lokales Peer-Projekt prüfen, das ein anderes pnpm pinnt) |
| `omnitron sdk vendored` | Die committeten SDK-Archive wiederherstellen und deren Lockfile-Integrität, installierte Dateien sowie transitive Pakete verifizieren |
| `omnitron sdk recover [--stack <name>]` | Aufbewahrte SDK-Bytes und Abhängigkeitsbindungen ohne erneutes Bauen oder Installieren wiederherstellen |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl ist maschinenlokal.
Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl erstellt
keinen Hintergrund-Watcher. Lassen Sie diesen Befehl laufen oder starten Sie ihn nach dem Beenden erneut.

`recover` erfordert einen aufbewahrten Übergang mit verifizierter Dateieigentümerschaft und gestoppten
Quellanwendungen. Mit `--stack` wird zudem der benannte lokale Stack geprüft. Es
lehnt es ab, fremde Änderungen oder Ausgaben zu überschreiben, deren Eigentümerschaft vor
einem unterbrochenen Build oder einer unterbrochenen Installation nicht aufgezeichnet wurde. Die Wiederherstellung stellt Bytes und Bindungen wieder her; sie
startet Anwendungen nicht neu und bescheinigt auch nicht deren Bereitschaft. Prüfen Sie `sdk status`
und den geprüften Stack-Zustand, bevor Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 verifiziert `sdk status` außerdem die aktuellen Turbo-Build-Eingaben,
den nativen Node-Producer und die Ausgabe-Digests. Ein aktueller Build wird nur
dann gemeldet, wenn sie mit dem gespeicherten Build-Checkpoint übereinstimmen. Geänderte Quellen oder Abhängigkeiten, ein
unvollständiger Build oder ein älterer Checkpoint erfordern `sdk dev` zum erneuten Bauen; die Inspektion
installiert, baut oder startet Anwendungen niemals.

Bei einem Stack, auf dem eine bestätigte Registry-SDK-Installation läuft, verifiziert `sdk status --stack`
außerdem neue Anwendungsgenerationen, die durch eine Kette akzeptierter
`local-sync`-Runtime-Updates erzeugt wurden (unter Verwendung der schreibgeschützten `registrySdk`-Baseline,
die von `runtime update prepare` angehängt wird, wenn ein verlinkter `registeredPath` auf
seinen physischen `root` aufgelöst wird und laufende Generationen, Owner-ID, aufbewahrte Stop-ID sowie
Inventar über Prepare, Admit, Restore und Accept hinweg übereinstimmen). `registrySdk` dient
ausschließlich als Baseline-Nachweis für `sdk status --stack` — es verändert niemals Installationsbelege
und autorisiert weder SDK-Auswahl noch Wiederherstellung, Abgleich oder Migration, und
kann nicht durch einen abgebrochenen Plan, ein Rollback, ein einfaches Stop/Start,
`preservationRenewal` oder einen geänderten Checkout ausgestellt werden. Während der SDK-Aufbewahrung melden Fortschrittszeilen
abgeschlossene reguläre Dateien, symbolische Links und logische MiB höchstens einmal
alle 2 Sekunden (sowie einmal bei `verify`).

Die SDK-Überwachung nutzt Xec Loader für die Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; Turbo-Eingaben entscheiden, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Eingaben in Turbo, einschließlich Generatoren und gemeinsam genutzter Konfiguration. Nicht unterstützte oder unbegrenzte Watch-Roots erzeugen einen expliziten Fehler. Atomare Speichervorgänge werden erkannt, Änderungen werden zusammengeführt und während eines Builds vorgenommene Bearbeitungen werden danach verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine Rebuild-Schleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [Lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein Repository mit vielen benannten Stacks. Registrieren Sie das Repository
einmal; Unterverzeichnis-Konfigurationen steuern Stacks zu diesem Owner bei. Siehe
[Projekte und Stacks](./projects.md) für Zusammensetzung und sichere Konsolidierung.

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron project add <name> <path>` | Ein Repository einmal registrieren |
| `omnitron project configuration list <project>` | Zugehörige Konfigurationsquellen auflisten |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Jeden Quell-Stack importieren; das optionale `--registration` bewahrt einen älteren Namespace |
| `omnitron project configuration detach <project> <name>` | Eine importierte Quelle als eigenständige Registrierung wiederherstellen, ohne Anwendungen neu zu starten |
| `omnitron project topology` (optionales Projekt, `--stack <name>`) | Konfigurierte Abhängigkeiten und Abdeckungswarnungen; unterstützt globales `--json` |
| `omnitron project list` (Alias `proj list`) | Registrierte Projekte auflisten |
| `omnitron project remove <name>` | Registrierung aufheben (löscht keine Dateien) |
| `omnitron project scan` | App-Bootstraps scannen und deren Infrastrukturanforderungen melden |

Aliase: `omnitron proj` funktioniert genauso wie `omnitron project`.

## Stack-Verwaltung {#stack-management}

Ein *Stack* ist eine benannte Umgebung innerhalb eines Projekts (typische
Werte: `dev`, `staging`, `prod`). Stacks grenzen Deployments und
Infrastruktur auf eine Teilmenge der Anwendungen des Projekts ein.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron stack list [-p project]` (Alias `stacks list`) | Alle Stacks über alle Projekte hinweg (filtern mit `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Neuen Stack erstellen (`-t, --type local\|remote\|cluster`, Standard `local`; `-a, --apps` kommagetrennte Namen oder `all`, Standard `all`) |
| `omnitron stack delete <project> <stack>` | Einen Stack löschen |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status pro Anwendung innerhalb des Stacks (und optionales Warten auf die Bestätigung eines Remote-Deployments) |
| `omnitron stack progress <project> [stack]` | Letzte Remote-Transfer-Beobachtung pro Stack, Node und Anwendung, einschließlich ihrer Operations-ID und einer eventuellen Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Voraussetzungsprüfungen und geplante Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Administratorvorschau oder -bestätigung [erhaltener Container-Beobachtungen](#revalidate-local) (`--checkout-restart` überbrückt ein früheres lokales Backend vor der Wiederherstellung nach einem Checkout-Gateway-Neustart). Belässt Anwendungen im vorgefundenen Zustand (gestoppt oder laufend). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Administratorvorschau oder -bestätigung eines [lokalen Gateway-Lua-Reloads](#reload-local-gateway) auf einem laufenden lokalen Working-Tree-Stack mit erhaltenen Containern (`--revalidate` prüft nach einem Docker-Neustart). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Eine lokale Gateway-Änderung nach einem Kaltstart prüfen, ohne Anwendungen zu starten.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Ein fehlendes Release aus dem konfigurierten Store abrufen, die Zielzulassung prüfen und Archive auf einem lokalen oder Remote-Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Den Stack starten. Ein explizites Release wird zur dauerhaften lokalen Auswahl. Spätere Starts verwenden es erneut. Mit `--infrastructure preserve` wenden `--add-application` / `--return-expansion` eine Einzelanwendungs-Erweiterung an oder machen sie rückgängig. |
| `omnitron stack start <project> <stack> --working-tree` | Einen gestoppten lokalen Stack aus seiner registrierten Quelle starten und seine Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes bei einem bestätigten Cluster-Stopp fortsetzen. Teilweise und unbestätigte Ergebnisse beenden mit einem Exit-Code ungleich null. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Jedes Ziel mit `--dry-run` prüfen. Standardmäßig werden Anwendungen und Container gestoppt, während Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um nur Anwendungen zu stoppen und dabei Container sowie Eigentümerschaft zu erhalten. Verwenden Sie für die Ausführung denselben Modus und denselben Digest. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details (Container, Ports) anzeigen |

Ein reiner Wartungsstopp der Anwendungen deaktiviert zudem die automatische Wiederaufnahme
der Anwendungen und behält das ausgewählte Release bei. Ein Neustart des Backends oder Owners
startet es nicht erneut; verwenden Sie stattdessen ein explizites `stack start`. Beide Stopp-Modi
teilen sich dieselben Berechtigungen, Prüfungen, Execution Fences und Quittungen pro Node. Ein
älterer Remote-Node, der die Beibehaltung nicht bestätigen kann, blockiert die Vorbereitung,
anstatt ein destruktives Fallback zu erhalten. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder gesund sind, sich aber ihre beobachtete Generation
geändert hat, kann ein Administrator die Nachweise auf dem laufenden Backend prüfen.
Dies erfordert einen registrierten lokalen Stack, der Eigentümer seiner Infrastruktur
ist, eine beibehaltene Zuweisung sowie eine bestehende Preserve-Startfreigabe.

```bash
omnitron --json stack revalidate sample dev
```

Vergleichen Sie Projekt, Stack, Container-IDs und Änderungen in der Vorschau.
Prüfen Sie `data.launch`, bevor Sie entscheiden, ob Sie bestätigen möchten.

| Was hat sich geändert? | `data.launch` | Wirkung der Bestätigung |
| --- | --- | --- |
| Die Freigabe stimmt weiterhin überein | `unchanged` | Die gespeicherte Startfreigabe bleibt aktuell. |
| Nur die native Beobachtung weicht ab | `renew` | Omnitron erneuert die Freigabe anhand dieser Beobachtung. |
| Der vorherige Start lässt sich aus den neuen Nachweisen nicht reproduzieren | `separate-review-required` | Das Monitoring erhält die neue Beobachtung. Der gespeicherte Start bleibt unverändert. |

Falls der Start eine eigene Prüfung erfordert, inspizieren Sie ihn mit
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Zur Bestätigung übergeben Sie den exakten `data.digest` an
`omnitron stack revalidate sample dev --review <digest>`. Dadurch werden die
Container erneut geprüft. Ein Ersatzcontainer oder ein geänderter Owner, eine
geänderte Konfiguration oder eine geänderte Ingress-Bindung blockiert die Bestätigung.
Keiner der beiden Schritte startet Anwendungen, stellt Container bereit, wählt ein
Release aus oder führt Migrationen aus.

### Lokales Gateway-Lua-Modul neu laden {#reload-local-gateway}

Auf einem laufenden, eigenständig besessenen lokalen Working-Tree-Stack mit einem
erhaltenen Gateway-Container kann ein Administrator eine einzelne vorhandene
`lua/*.lua`-Datei (Modus `0644`), die zwischen zwei verschiedenen 40-stelligen
Git-Commits geändert wurde, prüfen und neu laden, ohne Anwendungen zu stoppen oder
den Container zu ersetzen.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Die Vorschau liest beide Commits aus lokalen Git-Objekten, verifiziert, dass HEAD,
der Git-Index und die live gemounteten Dateien mit `--to` übereinstimmen, validiert
die vier schreibgeschützten Gateway-Mounts (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) und gibt `operation: "reload"` (oder `"adopt"`, wenn ein
zuvor bestätigter Reload nur noch auf den Abgleich durch den Monitor wartet) zusammen
mit einem 64-stelligen SHA-256-`digest` zurück. Bestätigen Sie mit `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Der Reload testet die OpenResty-Konfiguration, speichert eine private Intent-Quittung
unter `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, sendet ein einzelnes
`HUP`-Signal, wartet auf Ersatz-Worker unter demselben Master-Prozess und erneuert die
gespeicherte Startfreigabe nur dann, wenn `launch` den Wert `renew` hat. Geht die
RPC-Bestätigung während der Bestätigung verloren, beendet sich die CLI mit einem
Exit-Code ungleich null sowie `outcome: "unknown"` und führt keinen automatischen
Wiederholungsversuch durch; prüfen Sie den Stack und die Vorschau erneut, bevor Sie
weitere Maßnahmen ergreifen.

Für einen deaktivierten lokalen Stack verwenden Sie `--retained-stop <uuid>` mit dem aktuell abgeschlossenen `--keep-infrastructure`-Stopp (ein Cold-Gateway-Stopp, bei dem kein aktiver Infrastruktur-Monitor läuft, setzt `coldGateway: true` in `stack stop --keep-infrastructure --dry-run`, erfordert eine unabhängige Bestandsbestätigung sowie ein explizites `--review <digest>` und zeichnet `retainedGatewaySha256` auf). `--revalidate` und `--retained-stop` schließen sich gegenseitig aus, und `--retained-stop` muss eine kleingeschriebene v4-UUID sein. Prüfen Sie jede beibehaltene Container-ID, Startzeit und jeden Lua-Hash. Behalten Sie beim Hinzufügen von `--review <digest>` dieselben Commits und dieselbe Stopp-UUID bei. Vorschau und Bestätigung melden `savedStart: null` und `launch: "separate-review-required"`. Anwendungen bleiben gestoppt. Die Gateway-Quittung autorisiert weder ein SDK noch ein Backup oder eine Datenbankmigration.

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

Der Erhaltungsstart prüft die Release-Zulassung und die nativen Infrastrukturnachweise erneut.
Er überspringt Provisionierung, Setup, Migrationen, statische Uploads und Umgebungsbereitstellung;
bei einer Abweichung wird der Start abgelehnt. Eine Änderung der Runtime oder des Installationspfads
kann den früheren Digest ungültig machen und eine erneute Prüfung erfordern.

`stack stop --keep-infrastructure` wählt dauerhaft die Erhaltungsrichtlinie aus. Ein einfacher
Start oder Autostart kann sie nicht stillschweigend durch einen Abgleich ersetzen. Ein explizites
`--infrastructure reconcile` ist ein gesondert geprüfter Provisionierungs-, Setup- und
Migrationsvorgang. Siehe [Infrastruktureigentümerschaft](./infrastructure.md#infrastructure-ownership)
für die Zuständigkeitsabgrenzung.

Vor einem ersten Start oder nach dem Ändern einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint in Console unter **Stacks → Diagnose**. Die JSON-Ausgabe
enthält `checkedAt`, `durationMs`, `status`, strukturierte `checks` sowie eine explizite
`deferred`-Abdeckung. Exit-Code `0` bedeutet, dass die Voraussetzungsprüfungen bestanden
wurden (möglicherweise mit geplanter Erstellung oder geplanten Downloads); `1` bedeutet, dass
Blocker gefunden wurden; `2` bedeutet, dass Nachweise unvollständig sind oder die Anfrage
fehlgeschlagen ist. Eine erfolgreiche Voraussetzungsprüfung zertifiziert weder
Datenbankmigrationen noch den Anwendungsstart. Es werden weder Provisionierungen noch
Migrationen durchgeführt.

Lokale Docker-Prüfungen umfassen die deklarierte Container-Eigentümerschaft,
Spezifikationsänderungen, den Gesundheitszustand, die Verfügbarkeit von Images und benannten
Volumes, Bind-Mounts sowie Host-Port-Konflikte. Prüfungen auf Remote-Zielhosts bleiben
explizit unvollständig; `infra inspect` und `node check` liefern ergänzende Nachweise. Als
Projektkonfiguration gilt die vom Daemon geladene Konfiguration; laden Sie diese neu, nachdem
Sie Projektkonfigurationsdateien bearbeitet haben.

### Einen gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was dadurch festgestellt wird |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portierbare Deployment-Deklarationen auf dem qualifizierten Build-Rechner erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Die öffentliche Host-Konfiguration und Unit-Digests für das Release und den Empfänger lesen. |
| `omnitron host-config attest <profile>` und `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration attestieren und eine kurzlebige passive Installation auf dem Linux-Empfänger autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Tickets des Empfängers installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Subadressen anhand gesalzener Fingerprints von der Standardeingabe gegen ein Wallet prüfen. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Release und Empfänger eines gestoppten Stacks prüfen. Durch Übergabe des zurückgegebenen Digests an `--review` wird diese Platzierung gespeichert (bestätigen Sie Starts mit `stack confirm-start --journal-run <ids...>`). |

Eine Platzierungsentscheidung legt das Ziel fest. Überprüfen Sie nach dem Start den Runtime-Zustand und die Anwendungsdaten. [Release-Lebenszyklus](./releases.md)

## App-Lebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellcode-Überwachung für eine Anwendung. Verwenden Sie `omnitron watch status <app>`, um ihre Registrierung zu prüfen (gibt `Source build <state> · attempt <N> · accepted <N|none>` aus, sofern vorhanden), `omnitron watch suspend <app>`, um sie anzuhalten, während der Prozess läuft, und `omnitron watch resume <app> <receipt>`, um diese Registrierung für zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren das Argument `[app]`. Ohne Angabe einer Anwendung
wirken sie auf **alle** verwalteten Apps.

`start`, `stop` und `restart` geben ausschließlich Text aus und lehnen `--json` sowie
`OMNITRON_OUTPUT=json` ab, bevor eine Aktion gestartet wird. Verwenden Sie `omnitron list --json`
für eine strukturierte Auswertung des resultierenden Anwendungszustands.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron start [app]` | Startet eine benannte App über den laufenden Daemon. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Stoppt die ausgewählten Anwendungen. Übergeben Sie `--force`, um einen erzwungenen Stopp anzufordern. |
| `omnitron restart [app]` | Stoppen + Starten |
| `omnitron reload [app]` | Lädt überwachte Kindprozesse einer benannten Bootstrap-Anwendung sequenziell neu und bricht beim ersten Fehler eines Kindprozesses, bei einer Identitätsänderung oder nach einem Health-Timeout von 30 Sekunden ab. Klassische Anwendungen werden neu gestartet. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie `omnitron start project/test/api` oder `omnitron stop project/test/api`, um die Anfrage auf eine einzelne Prozessgruppe zu beschränken. Eine bestehende Anwendung nutzt ihre registrierte Startdefinition, auch nach dem Neuladen eines Projekts. Bei einem Kurznamen, den sich zwei Stacks teilen, muss der Operator den vollständigen Namen angeben. Fehlt ein registriertes Handle, akzeptieren Start und Neustart eine Deklaration aus dem passenden Projekt und Stack. Kann ein benannter Start den Daemon nicht erreichen, bricht er mit einem Fehler ab. Das Starten des Daemons mit `omnitron up` kann auch die konfigurierten Stacks starten. Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen. Diese Vorgänge erfordern einen reaktionsfähigen Daemon. Überprüfen Sie nach der Meldung über einen nicht verfügbaren Daemon oder nach einem Verbindungsabbruch den beobachteten Anwendungszustand immer mit `omnitron list --json`, anstatt blindlings erneut zu versuchen. Verwenden Sie `omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen**
dauerhaften Anwendungsausschluss in einem aktivierten Stack. Ein späterer Stack-Start oder eine Boot-Wiederherstellung
kann diese Anwendung wieder starten. Betrachten Sie eine erfolgreiche Stopp-Bestätigung nicht als
Garantie dafür, dass ein Port oder eine Workload-Identität für einen Ersatz verfügbar bleibt.
`stack stop` erfasst eine dauerhafte Absicht für den **gesamten Stack**; es ist kein Ersatz
für den Ausschluss einer einzelnen Anwendung, während ihre Geschwisterprozesse aktiv bleiben. Der
[Vertrag für bereichsbezogene Owner](./backend-handoff.md#owner-compatibility) bietet die
zugrunde liegende Abgrenzung, aber der öffentliche Lebenszyklus pro Anwendung stellt diese
Garantie noch nicht bereit.

## Informationen {#information}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, danach eine pro Topologie-Prozess |
| `omnitron status` | Daemon-weite Übersicht (Apps, Uptime, Leader, Infra) |
| `omnitron config [--json]` | Gibt die aufgelöste Ökosystem-Konfiguration aus |
| `omnitron init [--force]` | Erstellt eine Starter-Konfiguration im aktuellen Verzeichnis. Das Überschreiben einer bestehenden Konfiguration erfordert eine Bestätigung oder ausdrücklich `--force`. |
| `omnitron init --existing --check` | Zeigt eine Vorschau der Framework-Deklarationen und Konfiguration für ein bestehendes Paket oder einen bestehenden Workspace an. |
| `omnitron init --existing` | Schreibt eine leere Anwendungs- und Stack-Konfiguration für die Registrierung. |

Das Abbrechen der Überschreibungsabfrage mit Strg+C erhält die bestehende Konfiguration und beendet den Vorgang mit dem Status `130`. Ein nicht-interaktives Ersetzen erfordert `--force`. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Fähigkeiten für einen neuen [Projekt-Starter](./projects.md#choose-a-project) aus. Für bestehende Workspaces folgen Sie der [Anleitung zur Registrierung](./projects.md#bring-an-existing-project).

**Die Kindzeilen von `omnitron list` lesen.** Jede eingerückte Zeile ist
ein Eintrag der Prozesstopologie der App, und zwei ihrer Spalten sagen
etwas aus, was eine einzelne Zahl nicht ausdrücken kann.

Ein Pool-Eintrag — also einer, der `instances > 1` deklariert — führt mehrere
Prozesse aus, und die Zeile gibt eine ihrer PIDs sowie die
aktuelle Anzahl aktiver Worker aus: `transform (worker) ×2`. Wenn diese Anzahl
von der in der Topologie deklarierten Vorgabe abweicht, wird dies als `×1/2` in
Gelb angezeigt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` und nicht `0`, wenn für diese Zeile keine Neustarts gezählt werden.
Der Supervisor führt einen Neustart-Zähler pro Kindprozess, und ein Pool ist kein
Kindprozess des Supervisors; für eine Pool-Zeile lautet die ehrliche Antwort daher, dass dies
nicht erfasst wird. Bei `0` sähen „nie neu gestartet“ und „nicht gezählt“
identisch aus.

`UPTIME` ist die Laufzeit des Prozesses, dessen PID in der Zeile ausgegeben wird —
nicht die der App. Ein Kindprozess, der vor einer Stunde unter einer App neu gestartet wurde, die
seit einer Woche läuft, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl verwendet dieselben begrenzten Kollektoren wie **System** in der Console. Ein benannter Node wird über das authentifizierte Mesh abgefragt. Die JSON-Ausgabe enthält das Ziel, die Erfassungszeiten, die Vollständigkeit und den gesamten Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Kollektoren. Exit-Code 1 weist auf einen nicht verfügbaren, veralteten oder unvollständigen Messwert hin oder darauf, dass die Host-Uhr zu weit vorgeht. Das JSON enthält dennoch jeden erfolgreichen Messwert.

Ein Stack-Start gibt sein Ergebnis ebenfalls in JSON aus. `outcome: "confirmed"` setzt voraus, dass der Stack läuft, jede gemeldete Anwendung online ist und keine Infrastruktur oder Nodes fehlen. Eine unvollständige Antwort enthält die betroffenen Ressourcen und setzt den Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Monitoring {#monitoring}

Der Resident-Modus verwendet unabhängige Owner- und Backend-Guardian-Dienste. Informationen zu Vorbereitung, Absturzwiederherstellung, Systembereich und Owner-Ausfallgrenzen finden Sie unter [Backend-Austausch](./backend-handoff.md#independent-os-supervision).

### `omnitron logs [app]` {#omnitron-logs-app}

Logs fortlaufend anzeigen. Lassen Sie `[app]` weg, um das eigene Log des Daemons zu lesen.

| Option | Wirkung |
| ------ | ------ |
| `-f, --follow` | Neue Einträge streamen |
| `-n, --lines <N>` | Die letzten N Einträge anzeigen (Standard: `50`) |
| `-l, --level <lvl>` | Ein Mindestschweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsspezifisches Level für eine exakte Übereinstimmung. |
| `-g, --grep <pattern>` | Nach regulärem Ausdruck in der Nachricht filtern |
| `--file` | Aus Logdateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--status` | Status von lokaler Erfassung, dauerhafter Warteschlange und Datenbank-Commit anzeigen |
| `--node <name-or-id>` | Replizierte Datensätze von einem registrierten Remote-Node lesen; greift niemals auf lokale Dateien zurück |

Verwenden Sie für die Produktionsdiagnose das vollständige Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet
denselben `OmnitronLogs.streamLogs`-Vertrag wie die Console. `--node` und `--file`
schließen sich gegenseitig aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe erfasst
Quelle und Node; ein leeres Ergebnis belegt nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Interaktives Terminal-Dashboard, das Live-Status, CPU, RSS-Speicher und
Neustart-Zähler pro Prozess anzeigt. Drücken Sie `q` zum Beenden; lehnt `--json` ab.

### `omnitron health [app]` {#omnitron-health-app}

Zusammengesetzter Daemon- und Anwendungs-Health-Bericht aus `titan-health`-Indikatoren.
Lassen Sie `[app]` für die vollständige Daemon-Zusammenfassung weg; unterstützt `--json` und beendet sich mit einem Exit-Code ungleich null,
wenn der Gesamtstatus beeinträchtigt oder fehlerhaft ist.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot der aktuellen CPU-, Speicher-, Latenz- und RPC-Zählerwerte sowie der Bestätigung der Metrik-Speicherung
(`storage.status`). Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--local-postgres-waits` | Untersucht aggregierte Wartezeiten, Tabellenzähler, den Gesamtdatenbankwert `databaseBytes`, Relationsgrößen (`metrics_samples`, `logs`, `sync_ingested`) sowie Indexgrößen und -scans von `metrics_samples` mithilfe des lokalen Control-Plane-PostgreSQL-Profils |

### `omnitron telemetry reset` {#telemetry-reset}

Administratoren können Metriken und Betriebslogs getrennt in der CLI oder Console zurücksetzen.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratoren können den Umfang des ausgewählten Verlaufs mit `--dry-run` (Standard) vorab prüfen. `--scope` akzeptiert `metrics`, `logs` oder `both`. `--review` und `--receipt` erfordern eine kleingeschriebene v4-UUID und können weder miteinander noch mit `--dry-run` kombiniert werden; doppelte Flags für `--scope`, `--review` oder `--receipt` sowie überzählige Positionsargumente werden abgelehnt. Ein Reset löscht diesen Verlauf dauerhaft für alle Anwendungen in der PostgreSQL-Datenbank des Controllers (`public.metrics_samples` und/oder `public.logs`), einschließlich synchronisierter Kopien. Audit-Einträge, Sync-Quittungen, Logdateien, Backups und entfernte Datenbanken bleiben unberührt. Bereits eingereihte oder neue Einträge können nach dem Reset erscheinen.

Bestätigen Sie einmalig mit `--review <uuid>` in derselben Sitzung und demselben Scope innerhalb von zwei Minuten. Validierungsfehler vor dem Start melden `outcome: "not-started"`. Geht die Bestätigungsantwort verloren, beendet sich die CLI mit dem Status `1` und gibt `{ scope, outcome: "unknown", receiptCommand }` zurück; prüfen Sie `--receipt <uuid>` mit demselben Scope, anstatt den Reset zu wiederholen.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft den von der Anwendung gemeldeten Health-Zustand, die deklarierte Readiness und die HTTP-/TCP-Verfügbarkeit.
Ein laufender Prozess oder HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne
Anwendungsnamen werden jede lokale Anwendung und die deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl
der menschenlesbare Modus als auch der JSON-Modus beenden sich mit Status 1, wenn eine Prüfung beeinträchtigt oder fehlerhaft ist;
die JSON-Ausgabe behält die einzelnen Prüfungen und deren Gründe bei.

### `omnitron discover` {#omnitron-discover}

Durchsucht lokale Docker-Container und registrierte SSH-Hosts über
`OmnitronDiscovery.scanAll`, um von Omnitron verwaltete Prozesse und Container aufzudecken,
die noch nicht in der Registry erfasst sind. Nützlich bei der Übernahme einer bestehenden Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ändert die Größe eines deklarierten Prozess-Pools in einer laufenden Bootstrap-Anwendung. Der
Prozessname ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht skaliert werden.
Die Anzahl muss eine positive sichere Ganzzahl (Safe Integer) sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinem
konfigurierten `maxInstances`-Wert (die deklarierte Größe, wenn kein Maximum konfiguriert ist).
Ein automatischer Pool behält seine deklarierte Anfangsgröße als Minimum bei und verwendet sein
konfiguriertes Maximum oder das Vierfache seiner Anfangsgröße, wenn keines angegeben ist.

Dies ändert die Runtime-Zugehörigkeit bis zum Neustart. Die Anwendungskonfiguration wird dadurch nicht
umgeschrieben; ein Neustart stellt die deklarierte Größe wieder her, und die automatische Skalierung bleibt
aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agenten
gibt `omnitron --json scale <app> <count> --process <name>` die Anfrage,
die Beobachtung und `lifetime: "until-restart"` zurück. Läuft eine abgesendete Anfrage in ein Timeout oder
ist ihr Ergebnis unbekannt, prüfen Sie diesen Pool, bevor Sie es erneut versuchen.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab,
ohne die Anwendung zu verändern. Das alleinige Aktualisieren des Backends fügt einem
laufenden Owner diese Fähigkeit nicht hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein Durchlauf über die gesamte Installation, der Probleme samt den zugehörigen Nachweisen und dem jeweils passenden Korrekturbefehl meldet.

Der Befehl liest direkt aus der Datenbank statt über den Daemon, da ein Daemon mit fehlendem Schema RPC-Anfragen weiterhin problemlos beantwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus dem er stammt – diese Tabelle entspricht daher genau der Liste in der Ausgabe:

| Bereich | Geprüfte Aspekte |
| ---- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell er reagiert, ob er kürzlich neu gestartet wurde und ob er Metriken aggregiert |
| `app` | Verwaltete Apps und deren Subprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie tatsächlich antworten |
| `disk` | Freier Speicherplatz im Instanz-Dateisystem sowie der Zustand von Linux-RAID oder NVMe. [Speicherwarnung untersuchen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, die Aktualität ihrer nativen Probes (`infra.health-probe`), Kapazitätsreserven für Storage/MinIO sowie Abdeckung durch Job-Policies (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), ihre veröffentlichten Ports sowie vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen sowie Tabellengröße und Bloat bei `public.logs` und `public.metrics_samples` (einschließlich des Alters der ältesten Zeile und eines Hinweises auf die Vorschau mit `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Quellcodes, die neuer als ihr Build-Output sind, noch nie gebaute Quellen sowie ein Daemon, der älter ist als der Build, den er ausführt |
| `webapp` | Ob die Console ausgeliefert wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine einzelne Meldung, die die Fehler des Tages dominiert; dominierende Wiederholungen, ohne dass eine einzelne Meldung überwiegt; doppelt gespeicherte Zeilen; eine Operation, die unbegrenzt oft wiederholt wird |
| `alerts` | Aktivierte Alert-Regeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Speichermesswerte eingehen |
| `project` | Die Konfiguration jedes registrierten Projekts, direkt aus der Datei statt über den Daemon gelesen |
| `auth` | Welche RPC-Methoden ohne Anmeldeinformationen antworten und ob der Daemon außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die aus eigenem Grund fehlgeschlagen ist, sodass eine Lücke niemals unbemerkt bleibt |

| Option | Wirkung |
| ------ | ------ |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |
| `--volumes-only` | Eingehängte Volumes bei Bedarf untersuchen (gruppiert nach Socket-Fingerabdruck, Gerät und Dateisystem-ID, mit Erkennung von `capacityVaries`) |
| `--compare-volumes <file>` | Aktuelle Beobachtungen eingehängter Volumes mit einem gespeicherten `--volumes-only`-JSON-Snapshot vergleichen |
| `--storage-job <file>` | Eine lokale `StorageJobPolicy`-JSON-Datei (`<= 128 KiB`, im Besitz des Aufrufers, ohne Links und ohne Schreibrechte für Gruppe/Andere; schließt sich gegenseitig mit `--compare-volumes` aus) gegen `OmnitronInfra.observeStorage()` prüfen, ohne Speicherplatz zu reservieren oder Schreibvorgänge zu verifizieren (`data.jobCoverage`, `writeVerified: false`, Befund `infra.storage-job` bei unvollständiger Abdeckung) |

Der Exit-Code ist `1`, sobald ein Befund den Schweregrad `error` hat, sodass sich der Befehl als CI-Gate eignet.

**Was „keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht ausgeführt werden kann, wird getrennt von einer Prüfung ausgewiesen, die gelaufen ist und nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank zieht fünf Prüfungen mit sich, ein nicht antwortender Daemon sieben. Ohne diesen Abschnitt sähen eine stumme Lücke und ein sauberes Ergebnis in der Ausgabe identisch aus, obwohl sie für den Betrieb in entgegengesetzte Richtungen weisen.

Mit `--json` wird dieselbe Unterscheidung über zwei Felder abgebildet:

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

Befunde tragen eine stabile `id` — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` und so weiter. Ein `skipped`-Eintrag nennt die ID, unter der die zugehörige Prüfung gemeldet hätte, oder `prefix.*`, wenn eine Prüfung mehrere IDs meldet.

`project.config-unloadable` sollte man kennen, bevor man darauf stößt: Der Daemon verweigert den Start mit einer Konfiguration, die er nicht laden kann, statt ohne Apps zu starten. Dieser Befund entspricht daher genau dem, was Ihnen ein fehlgeschlagenes `omnitron up` im Verzeichnis dieses Projekts gemeldet hätte. Die Prüfung liest direkt die Dateien, statt den Daemon zu fragen, weil ein Daemon, der eine vor Stunden geladene Konfiguration im Speicher hält, nicht erkennen kann, dass die Datei seither bearbeitet wurde.

### `omnitron storage roots` {#omnitron-storage-roots}

Vorschau oder Speicherung instanzlokaler Dateisystem-Identitäten (`device` + `inode`) für optionale Batch-Speicherreservierungen des Controllers (initialisierbar über `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` und `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Fügen Sie `--native` hinzu, um direkt den nativen lokalen Host anzusprechen. Auf einem verwalteten Master-Daemon mit konfigurierten virtuellen Roots aktivieren diese Roots außerdem den [Reserveschutz für Controller-Metriken](./observability.md#virtual-host-reserve-protection). Siehe [Storage-Roots und Batch-Reservierungen](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefgehende Diagnose für eine App — bereitgestellte Services, Speicheraufschlüsselung, ausstehende Anfragen.

| Option | Wirkung |
| ------ | ------ |
| `--graph` | Live-DI-Abhängigkeitsgraphen statt Speicher und Services darstellen |
| `--format <mermaid|dot|json>` | Graph-Format (Standard `mermaid`) |
| `--focus <token>` | Graphen auf ein Token samt seiner Hülle beschränken |
| `--direction <ancestors|descendants|both>` | Richtung der Hülle (Standard `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls als Zeichenketten.

### `omnitron env <app>` {#omnitron-env-app}

Aufgelöste Umgebungsvariablen einer Anwendung anzeigen (nach Zusammenführung von Projekt-, Stack- und App-Überschreibungen), wobei Secret-Werte standardmäßig geschwärzt werden. Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--reveal` | Secret-Werte im Klartext anzeigen (nur `admin`; ruft `OmnitronDaemon.revealEnv` auf und protokolliert einen Eintrag im Audit-Trail) |

## Remote-Daemons {#remote-daemons}

Verwenden Sie für lokale und entfernte Nodes dieselben [Rollen- und Prozessprüfungen](#check-a-running-node).

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Einen Remote-Host registrieren (Standardport `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remote-Hosts auflisten |
| `omnitron remote status <alias\|uuid> [--health]` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse über den Alias oder die exakte registrierte Node-UUID prüfen (übergeben Sie `--health`, um den aktuellen Zustand von Daemon und Apps mit begrenzten Fehlercodes einzubeziehen) |

## Flotten-Operationen {#fleet-operations}

Aggregiert über alle Remote-Hosts (und den lokalen Daemon).

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron fleet status` | Status über die gesamte Flotte |
| `omnitron fleet health` | Gesundheitszustand über die gesamte Flotte |
| `omnitron fleet metrics` | Aggregierte Metriken über die gesamte Flotte |
| `omnitron fleet list` | Flottenmitglieder mit Aktualität des Heartbeats und aktiven Placement-Hold-Revisionen auflisten |
| `omnitron fleet drain <member-id> [--apply]` | Einen Placement-Hold für einen exakten Endpunkt in der Vorschau anzeigen (Standard) oder setzen; laufende Prozesse bleiben aktiv |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Einen Placement-Hold in der Vorschau prüfen oder aufheben, wenn das Mitglied einen aktuellen Heartbeat (`<= 30s`) und eine übereinstimmende Revision aufweist |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Einen Placement-Hold auf einem Offline-Mitglied in der Vorschau prüfen oder aufheben und das Mitglied als offline markieren (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Einen zuvor veröffentlichten lokalen Pool statischer Assets anhand fixierter Request- und Receipt-Bytes verifizieren |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Einen direkten Linux-Systemübergang und die gespeicherte Rollback-Boot-Vorschau beobachten, ohne Workloads anzuhalten |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Einen Linux-Systemübergang steuern oder prüfen (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` erfordert `--review <sha256>` aus dem akzeptierten `runtime update status --journal`-Receipt-Digest des Hosts, um eine unabhängig abgeschlossene Direktinstallation auf einem noch nicht gestarteten Schema-5-Plan abzugleichen |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Eine unbestätigte direkte Linux-Vorbereitung über einen unabhängigen, verifizierten Operator versiegeln, ohne einen Austausch zu starten |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | Eine einmalige Erneuerung einer versiegelten Launch-Auswahl für einen erhaltenen Stack über einen unabhängigen Erneuerungs-Operator prüfen, einmalig anwenden oder beobachten |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Eine ungelöste passive Receiver-Installation mithilfe eines unabhängigen installierten Inspektors abschließen oder prüfen |
| `omnitron fleet rollout user-enrollment <file>` | Einen registrierten Linux-User-Manager schreibgeschützt untersuchen, bevor eine `userDeploymentPolicy` erstellt wird |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Ein geprüftes Linux-User-Manager-Operator-Archiv ohne Aktivierung ablegen oder inspizieren |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Einen registrierten Linux-User-Manager beobachten und einen Plan zur separaten Freigabe zurückgeben |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Einen geprüften User-Manager-Plan an seinen registrierten Empfänger ausliefern, ohne ihn anzuwenden |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Den exakt freigegebenen User-Manager-Befehl einmalig ausführen (`execute`) oder beobachten (`observe`) |

Für ein registriertes Linux-System folgen Sie [Auslieferung und Übergang](./cluster.md#linux-system-delivery).
Informationen zu Anwendungs-Assets finden Sie unter [Gateway-Staging und Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader Election) {#cluster-leader-election}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron cluster status` | Bestätigte Autorität, Begründung, Lease-Aktualität, Epoche und empfängergeschützte Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Das aktuelle Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der Daemon-Konfiguration.

## Secrets (im Ruhezustand verschlüsselt) {#secrets-encrypted-at-rest}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron secret set <key>` | Ein Secret über verdeckte Terminaleingabe oder stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite stdin-Eingabe für die Automatisierung |
| `omnitron secret get <key>` | Ein entschlüsseltes Secret auslesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte ausgeblendet) |
| `omnitron secret delete <key>` | Ein Secret löschen |
| `omnitron secret sync-probe-netrc <name> --key <key>` | `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in `0700`) aus einem Vault-JSON-Secret `{ "user", "password" }` für [begrenzte JSON-RPC-Integritätsprüfungen](./infrastructure.md#bounded-jsonrpc-probes) atomar materialisieren oder rotieren |

`secret sync-probe-netrc` verbindet sich mit dem ausgewählten aktiven lokalen Controller,
führt einen Vault-Lesevorgang aus, validiert `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) sowie
druckbare ASCII-Zugangsdaten-Tokens (wobei `"`, `#`, `\` und `:` in `user` abgelehnt werden),
serialisiert konkurrierende Schreibvorgänge über ein Staging-Verzeichnis `.{name}.pending` mit Modus `0700`,
führt `fsync` auf die Datei und das übergeordnete Verzeichnis aus und benennt `health.netrc`
atomar an seinen Zielort um. Es lehnt Symlinks, Hardlinks, nicht verwaltete Dateien, falsche Modi/UIDs oder
Größen > 4096 Bytes ab; ein unterbrochener Schreibvorgang hinterlässt `.{name}.pending` und blockiert neue
Synchronisierungen, bis der Operator das Beenden überprüft und das Staging bereinigt. Hängen Sie das übergeordnete
Verzeichnis schreibgeschützt in den Container ein, anstatt die Datei direkt zu binden.

Der Daemon speichert einen verschlüsselten Umschlag in seinem SQLite-Statusspeicher; die frühere Datei
`~/.omnitron/secrets.enc` ist eine Legacy-Migrationsquelle. Ein laufender Daemon besitzt die
Schreibhoheit über den Vault. Ein abgelehnter RPC-Schreibvorgang fällt niemals auf die Änderung seiner Dateien zurück.

Lassen Sie den Wert weg, um ihn ohne Echo im Terminal einzugeben, oder speisen Sie ihn über stdin aus einer
sicheren Quelle ein. Die Eingabe ist auf 64 KiB begrenzt; ein abschließendes LF oder CRLF wird entfernt.
Leere Eingaben sowie sich widersprechende positionale/`--stdin`-Quellen werden abgelehnt. Positionale
Werte bleiben kompatibel, geben aber eine Warnung aus, da Shell-Verlauf und Prozessargumente
sie offenlegen können. `secret get` gibt den Wert absichtlich aus; verwenden Sie diesen Befehl
nur, wenn diese Ausgabe beabsichtigt ist.

Belassen Sie Referenzen in der Projektkonfiguration, zum Beispiel
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen schränken ein,
welche Anwendung den Wert erhält. Legen Sie keine Zugangsdaten in Quelldateien,
Frontend-Bundles oder Befehlsargumenten ab. Die Verschlüsselung im Ruhezustand entbindet nicht
von der Notwendigkeit, die Vault-Passphrase, Status-Backups und das Host-Konto zu schützen.

Das Remote-Deployment sendet aufgelöste Konfigurations- und Migrationsumgebungen über
den SSH-stdin-Kanal von Xec, anstatt Zugangsdaten in Befehlsargumente einzubetten.
Das bestehende Deployment-Lease grenzt diese Operationen weiterhin ab. Die Node-Konfiguration
wird in privaten Dateien (0600) materialisiert, sodass Anwendungen unabhängig vom
Controller neu starten können; ein Administrator dieses Hosts kann sie lesen. Die Migrationsausgabe
nutzt den gemeinsamen Diagnose-Redaktor, dennoch müssen Anwendungen vermeiden,
Secret-Werte selbst auszugeben. Fehlgeschlagene oder unterbrochene Migrationen werden nicht automatisch
wiederholt: Prüfen Sie deren Ledger, bevor Sie entscheiden, ob Sie sie erneut ausführen.

## Deployment {#deployment}

### Projekt-Deployment — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` führt entweder eine registrierte einstufige Deployment-Pipeline
(geprüft gegen `OMNITRON_DEPLOYMENT_TARGET` — siehe
[Deployment-Quittung verifizieren](./releases.md#deployment-target)) oder eine native,
geprüfte unveränderliche Release-Ersetzung aus:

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
`omnitron stack start <project> <stack> --release <id>` deployen oder darauf zurückrollen. Die Rückkehr zu einem früheren
Release nutzt denselben geprüften Workflow mit der vorherigen ID. Für einen lokalen Stack
siehe [Lokalen Stack anheften](./releases.md#pin-a-local-stack).

`omnitron deploy app` und `omnitron rollback` bleiben als Ablehnungen erhalten: Sie beenden sich
mit einem Exit-Code ungleich null, ohne Anwendungen zu verändern, da ihr früherer Pfad pro Anwendung
weder eine angeforderte Version installieren noch ein früheres Artefakt wiederherstellen konnte. Die
entsprechenden RPC-Mutationen lehnen ebenfalls ab, noch bevor Datenbank- oder Prozessänderungen vorgenommen werden.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Erstellen Sie ein Anwendungsartefakt, ohne es auszuliefern oder zu starten. Um ein Release
mit Source-Commits, Manifesten und Gates zu erstellen, verwenden Sie `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Zeigt die Tor-Hidden-Service-Onion-Adressen für jeden Tor-Container auf dieser Maschine an
oder grenzt die Anzeige auf ein einzelnes `[project]` und einen `[stack]` ein. Unterstützt das globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Verwalten Sie Infrastruktur-Container (Postgres / Redis / MinIO /
benutzerdefiniert), die über `omnitronConfig.infrastructure` der jeweiligen App bereitgestellt werden.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron infra up` | Alle Infrastruktur-Dienste bereitstellen und starten |
| `omnitron infra down` | Container entfernen, die zur aktuellen Standalone-Konfiguration gehören, und deren Volumes erhalten. Die Legacy-Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host inspizieren oder einen registrierten Stack auflösen und seine lokalen Container oder Remote-Beobachtungen pro Node anzeigen. [Inventar lesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Logs für einen oder alle Infrastruktur-Dienste anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder einmalig SQL ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Mit `--stack` Migrationen über den registrierten Stack-Eigentümer (`OmnitronProject`) prüfen (`--dry-run`), ausführen (`--review` + `--request-id` nach dem Stoppen der Apps mit `--keep-infrastructure`) oder inspizieren (`--status`); fügen Sie `--release <id> --ledger <file>` für vorbereitete lokale Release-Migrationen mit Ledgern pro Programm hinzu. Ohne `--stack` in einem Standalone-Ökosystem werden Workspace-Skripte `pnpm run migrate` in Abhängigkeitsreihenfolge ausgeführt. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Zugehörige Container unter Verwendung ihrer bestehenden Volumes neu erstellen. |

Direkte Infrastruktur-Mutationen erfordern eine Standalone-Installation. Verwenden Sie bei Projekten, die benannte Stacks deklarieren, den Projekt- und Stack-Lebenszyklus, um Container bereitzustellen oder zu entfernen. Ein aufgenommener Node erfordert eine Zulassung über das Cluster-Lebenszyklusprotokoll. Direkte Container-Operationen überprüfen die Eigentümerschaft und verwenden vor dem Entfernen die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraphen offline validieren |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline show <id>` | Eine Definition und ihre aktuelle Revision inspizieren |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder ihre geprüfte Revision ersetzen, ohne gleichzeitige Änderungen zu überschreiben |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Eine stabile geprüfte Anfrage persistieren, ohne sie auszuführen |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Eine vorbereitete Anfrage beanspruchen und einmalig starten |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Einen geprüften Checkpoint fortsetzen, ohne abgeschlossene Arbeit erneut abzuspielen |
| `omnitron pipeline reconcile <runId>` | Remote-Startquittungen inspizieren, ohne neue Arbeit zu verteilen |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung einreichen |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Schritte, Versuche, Status, Ergebnis `· remote command <unconfirmed\|completed>` pro Schritt, Remote-Arbeitswarnungen bei Läufen im Status `cancelling`/`cancelled`/`interrupted`, aufbewahrte Ausgaben und optionale Verifizierung der Shell-Quittung inspizieren |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und auf die zugehörige Ausführung warten (warnt davor, Remote-Arbeit vor einem erneuten Versuch zu überprüfen; gibt `status` aus und warnt vor `unconfirmed`-Schritten; liest bei einer verlorenen oder fehlgeschlagenen RPC-Antwort `getRunStatus` und gibt `{ runId, outcome: 'unconfirmed', observedStatus }` mit Exit-Code `1` aus) |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine Quellersetzungen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe erzeugen bei dem Status-Befehl einen Exit-Code ungleich null. Definitionen, Limits und Wiederherstellungsverhalten finden Sie unter [Xec-Automatisierung](./automation.md).

## Backups {#backups}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron backup create [database]` | Eine Datenbank sichern oder ohne Argument alle lokal provisionierten Stack-Datenbanken |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Den aktuellen Objektinhalt eines Buckets erfassen |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Die Onion-Identität eines Stacks erfassen |
| `omnitron backup full` | Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Zustand auf diesem Host durchlaufen |
| `omnitron backup list` | Backups mit ihrer ID, ihrem Stack, ihrem Ziel und ihrem Bucket auflisten |
| `omnitron backup restore <id>` | Auf den aufgezeichneten Ursprung wiederherstellen |
| `omnitron backup schedule <target> <cron>` | Eine Datenbank, `all` Datenbanken oder einen `full`-Durchlauf zeitlich planen |
| `omnitron backup schedules` | Konfigurierte Zeitpläne, ihr letztes Ergebnis und die nächste Ausführung anzeigen |
| `omnitron backup unschedule <target>` | Einen Zeitplan entfernen |

Um eine lokale Datenbank von einem wiederkehrenden `all`- oder `full`-Durchlauf auszuschließen, konfigurieren Sie einen [Ausschluss für geplante Datenbank-Backups](./configuration.md#scheduled-database-exclusions) auf dem Daemon, dem der Zeitplan gehört. `omnitron backup schedules` kennzeichnet Datenbanken, die nur für manuelle Backups verfügbar sind. Die JSON-Ausgabe enthält die geladenen `scheduledDatabaseExclusions` und die `excludedDatabases` jedes Durchlaufs. Ein manuelles `omnitron backup create catalog/dev/cache` erfasst die ausgewählte Datenbank weiterhin.

Geben Sie für Ressourcen-Backups das Projekt und den Stack explizit an. Infrastruktur, die beibehalten wird, während schreibende Anwendungsprozesse gestoppt sind, bleibt adressierbar. Der Daemon überprüft die Container-Zugehörigkeit und verwendet dessen unveränderliche ID. Der Archivindex zeichnet Projekt, Stack und Bucket auf; eine Wiederherstellung lehnt einen nicht verfügbaren Ursprung ab, anstatt einen anderen Stack auszuwählen. Ältere Archive ohne Ursprungs-Metadaten erfordern genau ein infrage kommendes lokales Ziel. Ältere Objektarchive beziehen sich auf den Bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Erstellung und Wiederherstellung erfordern Administratorrechte. CLI- und Console-Clients teilen sich den Netron-Vertrag `OmnitronBackups`; `createArtifactBackup` akzeptiert `{ project, stack, kind: 'storage-objects', bucket }` oder `{ project, stack, kind: 'tor-keys' }`.

Ein `full`-Durchlauf meldet jedes Ziel unabhängig voneinander, einschließlich nicht deklarierter Bucket-Bestände und Fehler. Er deckt provisionierte Ressourcen auf dem empfangenden Daemon ab und kontaktiert nicht automatisch entfernte Daemons. Der MinIO-Bucket-Bestand stammt aus den deklarierten `buckets` des Stacks. Eine explizite Artefakterfassung kann einen anderen Bucket auf demselben provisionierten Dienst benennen.

Objektinhalte werden mit begrenzter Parallelität durch die gemeinsame Backup-Pipeline gestreamt. Jeder Vorgang besitzt ein privates Anmeldeinformationsverzeichnis; Zugangsdaten erscheinen nicht in den Befehlsargumenten auf dem Host. Ein Snapshot wird erst nach Abschluss der Übertragung und der Archivvalidierung veröffentlicht. Bestandsänderungen während des Kopiervorgangs, nicht unterstützte Objektnamen und Namen, die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehler.

Diese Objektarchive bewahren die aktuellen Bytes, jedoch weder S3-Versionshistorie noch Richtlinien, Objekt-Metadaten oder Tags. Ein vollständiger Durchlauf ist kein atomarer Snapshot über mehrere Dienste hinweg. Pausieren Sie schreibende Prozesse, wenn Anwendungskonsistenz erforderlich ist. Eine Wiederherstellung überschreibt die archivierten Schlüssel, lässt andere Schlüssel unberührt und setzt einen vorhandenen Bucket voraus. Wenn die Wiederherstellung unterbrochen wird, gleichen Sie das Ziel ab, bevor Sie schreibende Prozesse wieder aufnehmen.

Datenbank-Dumps verwenden eine private Staging-Datei sowie eine gemeinsame Frist für den lokalen Prozess, die Komprimierung, Schreibvorgänge und die Veröffentlichung. Das Standard-Zeitbudget für Datenbankübertragungen beträgt 30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon wie unter [Richtlinie für Datenbank-Backups](./configuration.md#database-backup-policy) beschrieben. Das Ziel wird exklusiv erstellt; eine vorhandene Datei wird niemals überschrieben. Dateiinhalte und das übergeordnete Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Kann die Veröffentlichung oder Indizierung nicht bestätigt werden, bleibt ein vollständiges Ziel erhalten und der Fehler nennt die Datei sowie die Ungewissheit. Prüfen Sie diesen Pfad und den Backup-Index, bevor Sie den Vorgang wiederholen.

Historische `.meta.json`-Einträge werden erst entfernt, nachdem der SQLite-Index dieselbe Identität und dieselben Metadaten dauerhaft bestätigt hat. Bei einem Datenbankfehler, einem widersprüchlichen Eintrag oder einem fehlgeschlagenen Löschen der Datei bleibt die Quelle für einen späteren Wiederholungsversuch erhalten. Dies schützt den Index, prüft jedoch nicht, ob ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, eine unvollständige Erfassung und ein leerer Erfassungsdurchlauf liefern einen CLI-Exit-Status ungleich null. Wiederherstellungen und Änderungen an Zeitplänen erfordern eine positive Bestätigung. Lesebefehle unterscheiden fehlende Diagnosedaten von einem leeren Index und zeigen weiterhin nicht abgedeckte Stacks an, wenn keine Backups oder Zeitpläne existieren. Ein zuvor fehlgeschlagener geplanter Durchlauf bleibt in einer ansonsten erfolgreichen Statusabfrage als Warnung bestehen.

`omnitron backup schedules` meldet das effektive Zeitbudget für Datenbankübertragungen und `databaseFreshness` (`source: 'postgres-index'`, unterteilt inventarisierte lokale PostgreSQL-Datenbanken in `withinSchedule`, `overdue`, `missing`, `unscheduled`, `excluded`, `unconfirmed`, zuzüglich `unreachableStacks` und `inventoryIncomplete`, ebenfalls in `omnitron backup list` enthalten) neben den Zeitplänen und ihren letzten Ergebnissen; `--json` liefert dieselben Diagnosedaten. Ein abgelaufenes Zeitbudget gilt als fehlgeschlagener Vorgang, niemals als erfolgreiches Teil-Backup. PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und brechen beim ersten SQL-Fehler ab. Weder ein SQL-Fehler noch ein Timeout macht bereits auf das Ziel angewendete Anweisungen rückgängig: Die Wiederherstellung ist keine einzelne Transaktion. Halten Sie schreibende Prozesse gestoppt und prüfen Sie das Ziel, bevor Sie entscheiden, ob Sie die Wiederherstellung erneut starten oder einen anderen Weg zur Wiederherstellung wählen.

Dass sich ein lokaler Docker-Client beendet, beweist nicht, dass sein Befehl im Container gestoppt wurde. Die Pipeline meldet eine ungeklärte Bereinigung, statt eine Beendigung zu behaupten. Das Datenbank-Zeitbudget gilt für jeden PostgreSQL-Dump oder jede PostgreSQL-Wiederherstellung auf diesem Daemon; für S3-Übertragungen und Tor-Archive gelten separate Limits. Überschreibungen pro Datenbank und eine verifizierte Beendigung von Exec-Prozessen im Container sind nicht implementiert.

### Einen Vorgang prüfen und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle stellen den bestehenden Vorgangsvertrag `OmnitronBackups` bereit. Sie verwenden dieselben Quittungen (Receipts) wie der Controller; es gibt keine separate CLI-Job-Registrierung.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollendete Backup- und Wiederherstellungsversuche auf. Mit einer vollständigen UUID liest der Befehl diesen Versuch einschließlich seines Abschlussverlaufs aus. Die Prüfung erfolgt schreibgeschützt. Abbruch und Abgleich erfordern Administratorrechte sowie genau die geprüfte Revision. Eine veraltete Revision schlägt fehl, ohne dass eine neuere abgerufen und die Aktion wiederholt wird.

`reconcile` beobachtet dieselbe Ausführung; ein Dump oder eine Wiederherstellung wird dabei niemals wiederholt. `cancel` fordert den Eigentümer auf, diesen Versuch zu stoppen, und wartet auf eine zeitlich begrenzte Bestätigung. Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass das Beenden der Ausführung bestätigt wurde, nicht dass ein Archiv erstellt wurde. Ein unvollendetes oder unbekanntes Ergebnis liefert einen Exit-Code ungleich null und `BACKUP_OUTCOME_UNCONFIRMED` mit der vollständigen Quittung im JSON-Fehler. Ein nicht geprüfter Versuch behält seine Ressourcenreservierung. Keiner der beiden Befehle stuft ein unvollständiges Archiv hoch oder erfindet eine Container-ID, wenn deren Erstellung nicht bestätigt wurde.

In einem mit `982499fb` gebauten Backend trägt eine abgelaufene Datenbankübertragung den Code `BACKUP_DEADLINE_EXCEEDED`. Lesen Sie dessen `state`, bevor Sie handeln. Eine Quittung mit `failed` bestätigt, dass die Ausführung beendet wurde. Eine Quittung mit `unknown` bedeutet, dass die Frist abgelaufen ist und die Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft die Quittung mit der Daemon-Diagnose samt Übertragungsphase und Archivgröße in Bytes. Schlagen Sie bei früheren Builds den passenden geplanten Durchlauf oder Daemon-Fehler nach, wenn eine Quittung nur `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup prüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Executor-Abgleich das Ergebnis eines Datenbank-Backups nicht feststellen kann, kann ein Administrator mit `omnitron backup acknowledge` ein neues Backup zulassen, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl protokolliert den authentifizierten Akteur, den Grund, den Zeitstempel und die geprüfte Revision in der ursprünglichen Quittung. Ihr Zustand bleibt `unknown`; es gibt weder einen Abschlussnachweis noch ein zertifiziertes Archiv. Vorhandene Archive und ungelöste Staging-Dateien bleiben unverändert. Die alte Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf die Datenbank beanspruchen, während Wiederherstellung und andere Eingriffe auf diese Ressource blockiert bleiben, bis der native Abgleich bestätigt, dass die alte Ausführung gestoppt wurde oder nicht mehr vorhanden ist. Der Controller lehnt die Prüfung ab, solange ihm der Versuch noch gehört oder er eine Runtime-Übergabe vorbereitet. `backup operations` zeigt geprüfte unbekannte Versuche weiterhin an.

Ein Exit-Status von null bestätigt lediglich, dass die Prüfung festgeschrieben wurde. Prüfen Sie nach einer unterbrochenen Antwort die ursprüngliche Quittung, anstatt die Entscheidung mit einer neueren Revision zu wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen bei.

Für einen Controller vor diesem RPC verwendet `--offline` dasselbe Vorgangsjournal. Dies setzt voraus, dass alle verwalteten Dienste über den normalen Lebenszyklus gestoppt wurden, ein sauberer Shutdown des protokollierten Eigentümers samt nativem Prozessnachweis vorliegt und eine ausgewählte Runtime genutzt wird, die die Backup-Prüfung unterstützt. Der Befehl stoppt Dienste **nicht** selbst. Bereiten Sie vor diesem Weg das Wartungsfenster und das Rollback vor; der normale Online-Befehl erfordert bei einem fähigen Controller keinen Shutdown.

Sobald eine Prüfung aufgezeichnet ist, lehnen Runtime-Auswahl, Backend-Austausch und Recovery einen Controller ab, der deren Historie und Wiederherstellungsbeschränkung nicht bewahren kann. Ein Rollback muss ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der Ausführungseigentümer auf ihre vorherigen Versionen zurückkehren. Dies ist eine Zulassungsentscheidung, keine Reparatur der fehlenden Ausführungsquittung.

Zeitpläne bleiben über Daemon-Neustarts hinweg erhalten; während der Daemon nicht läuft, werden sie nicht ausgeführt. Aktive Erfassungen, Wiederherstellungen und geplante Aufbewahrungsläufe blockieren die Backend-Übergabe. Die Vorbereitung pausiert die Zulassung neuer Zeitpläne, und eine abgebrochene Übergabe schaltet persistierte Zeitpläne wieder scharf.

Omnitron 0.4.9 grenzt zudem explizite `OmnitronBackups.deleteBackup`-Vorgänge gegeneinander ab. Das Entfernen von Archiven erfolgt asynchron, sodass das Löschen großer Dateien weder RPCs noch Heartbeats blockiert. Wiederherstellung und Löschung eines einzelnen Archivs werden serialisiert; unabhängige Archive bleiben voneinander unabhängig. Eine Löschung wird erst bestätigt, nachdem ihre Dateien und ihr Indexeintrag entfernt wurden. Prüfen Sie im Fehlerfall die gemeldete ID, bevor Sie es erneut versuchen: Dateien können bereits fehlen, während der Index eine unvollendete Bereinigung festhält. Das Auflisten schließt diese Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron k8s pods [namespace]` | Kubernetes-Pods auflisten |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Ein Deployment skalieren |

## Nodes (Infrastrukturmaschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische oder virtuelle Maschinen für Flottenoperationen und
Remote-Deployments. Im Unterschied zu `remote daemons` sind Nodes SSH-Ziele,
auf denen ein Daemon laufen kann, aber nicht muss.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron node list` (Alias `ls`) | Registrierte Nodes und zuletzt beobachtete Konnektivität. `--json` gibt vollständige IDs in `data.nodes` zurück. |
| `omnitron node add ...` | Node registrieren (siehe Flags unten) |
| `omnitron node update <id> ...` | Node aktualisieren |
| `omnitron node remove <id>` (Alias `rm`) | Node entfernen |
| `omnitron node check [id]` | Konnektivitätsprüfung (alle Nodes, falls nicht angegeben) |
| `omnitron node ssh-keys` | Verfügbare SSH-Schlüssel aus `~/.ssh/` auflisten |
| `omnitron node reconcile <node>` | Historische, nicht verifizierte Metriken prüfen; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Testvorfall](./observability.md#alert-drill) von einem registrierten Worker in die Warteschlange stellen und verifizieren. Erfordert einen Administrator. |

Verwenden Sie `omnitron --json node list` für die Flottenautomatisierung. Jeder Node enthält seine vollständige ID, Endpunkte, Runtime, Tags und den aktuellsten Status. Ein Null-Status bedeutet, dass dem Controller noch keine Beobachtung vorliegt. Derselbe Befehl funktioniert auch gegen ältere Controller.

Browser- und CLI-Tooling, das rohe Node-Check-Ergebnisse interpretiert, kann
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` sowie die Typen `OmnitronCheck` /
`OmnitronFinding` aus `@omnitron-dev/omnitron/node-check` importieren. Dies klassifiziert
jede Beobachtung in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
sodass SSH-Timeouts oder fehlerhafte Ausgaben niemals fälschlicherweise als `not-installed` oder
`not-running` interpretiert werden.

Für die SSH-Schlüsselauthentifizierung speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird für einen Inline-Schlüssel **Keep stored key** angezeigt. Das Ändern des Hosts, Ports oder SSH-Kontos eines Nodes erfordert eine explizite Auswahl der Zugangsdaten. Bestehende Inline-Schlüssel werden beim Start in den Vault verschoben. Ist der Vault nicht verfügbar, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten und der Controller meldet die ausstehende Migration.

`node reconcile` arbeitet schreibgeschützt, sofern nicht `--restore` angegeben wird. Es vergleicht vorgehaltene
Quell-Messwerte mit PostgreSQL anhand des ursprünglichen Zeitstempels, des Werts und der normalisierten
Labels. Übereinstimmende Messwerte werden wiederverwendet; fehlende Messwerte werden über Titans
dauerhafte Speichertransaktion wiederhergestellt. Die Quelle akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ist standardmäßig `1` und akzeptiert `1..2000`; eine Seite enthält höchstens 256 Einträge
und 2 MiB. Die JSON-Ausgabe enthält Anzahlen, unaufgelöste Quellzeilen und ein `continuation`-Objekt.
Setzen Sie dessen Felder `after`, `through` und `epoch` mit `--after`, `--through` und
`--epoch` fort. Nach einer fehlgeschlagenen Bestätigung wiederholen Sie denselben Cursor. Das Wiederholen einer
abgeschlossenen Reparatur erzeugt keine neuen Messwerte.

Die Quelle muss das Abgleichsprotokoll unterstützen. Ein älterer Node ohne
nicht verifizierte Einträge antwortet als No-Op. Bereiten Sie für einen älteren Node mit Lücken ein
kompatibles Update oder einen geprüften Wartungs-Worker vor; der Befehl führt nicht stillschweigend
SSH-Code aus. Siehe [historischer Abgleich](./cluster.md#reconcile-historical-metric-receipts).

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
übermittelt das Passwort oder die Schlüssel-Passphrase, und **Ctrl+C** bricht ab, ohne den Node zu ändern.
Eine Pipe wird bis EOF gelesen; ein abschließendes LF/CRLF wird entfernt, während Leerzeichen erhalten bleiben.
Die Eingabe ist auf 64 KiB begrenzt. Secrets sind niemals Befehlszeilenargumente.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Bei `node update` gehört das Secret zur registrierten Authentifizierungsmethode des Nodes, sofern
`--ssh-auth` diese nicht ausdrücklich ändert. Ein bestehender Node mit Schlüsselauthentifizierung erhält somit eine
Schlüssel-Passphrase, ohne dass `--ssh-auth key` wiederholt werden muss.

## Webapp (Console-UI) {#webapp-console-ui}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron webapp build` | Das React + Vite-Bundle bauen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt ausdrücklich den zu dieser Instanz gehörenden Container |
| `omnitron webapp stop` | Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Zustand und veröffentlichte Adresse des Containers auslesen |
| `omnitron webapp open` | Console öffnen und bei Bedarf vorübergehend starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 bietet einen einheitlichen Console-Lebenszyklus für CLI und Daemon. Start verwendet
den lokalen Administrator-Socket des ausführenden Daemons sowie dessen konfigurierte Ports und
Veröffentlichungsrichtlinie. Status und Stop prüfen Docker unabhängig, sodass ein ausgefallenes
Backend das Stoppen seiner Console nicht verhindert. Ein aktives, geprüftes Runtime-Update
reserviert Console-Änderungen, bis dessen Quittung einen Endzustand erreicht.
Diese lokalen Lebenszyklusoperationen nutzen natives macOS/Linux-Locking.

Alle fünf Befehle unterstützen das globale `--json`. Die Build-Ausgabe enthält `distPath` und
`durationMs`; die Subprozess-Ausgabe des Builders wird erfasst. Start meldet beobachtetes
`running`, `healthy`, `port`, `url` und `autoStart`; Stop meldet `stopped` und
`autoStart`. Ein Null-Wert für `autoStart` bedeutet, dass keine gespeicherte Daemon-Konfiguration zum
Aktualisieren vorhanden war. Open wartet auf den Systembrowser-Launcher und meldet `browserOpened`
sowie ob die Console zuvor gestartet wurde.

Lebenszyklusfehler unterscheiden zwischen `outcome: "not-started"` (zum Beispiel wenn der Daemon
nicht vorhanden ist), `"unknown"` (die Container-Operation ist fehlgeschlagen und hat möglicherweise teilweise
Änderungen vorgenommen) und `"applied"` (die Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt,
wie das Öffnen des Systembrowsers, ist fehlgeschlagen). Ein als „applied“ gemeldetes
Ergebnis ist kein Rollback. Prüfen Sie `omnitron --json webapp status`, bevor Sie es erneut versuchen.


## Wissensdatenbank (MCP) {#knowledge-base-mcp}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron kb mcp` | MCP-stdio-Server für KI-Assistenten starten |
| `omnitron kb index [--full]` | Die Wissensdatenbank neu indizieren (`--watch` wird vom Parser in `v0.4.49` akzeptiert, führt aber eine einmalige Neuindizierung durch und beendet sich) |
| `omnitron kb status` | Zustand und Statistiken des KB-Index |
| `omnitron kb query <question>` | Eine Abfrage gegen die KB testen |

## Exit-Codes {#exit-codes}

| Code | Bedeutung |
| ---- | --------- |
| `0`  | Erfolg |
| `1`  | Allgemeiner Fehler (Daemon nicht erreichbar, Autorisierungs-/RPC-Fehler, Konfigurationsfehler, fehlgeschlagenes Gate oder Blocker) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, Prüfsummen-Abweichung bei `migrate verify`, nicht verfügbarer `OmnitronCluster` bei `cluster status` oder unvollständige Nachweise bei `stack diagnose` / `release status` |
| `130` | Durch `Ctrl+C` (`SIGINT`) unterbrochen |

In Kombination mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder
Agent-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — leiten Sie die Ausgabe für jede
  skriptbare Prüfung an jq weiter.
- **`omnitron logs my-app -f --grep error`** — gezieltes Mitverfolgen eines
  häufigen Musters.
- **`omnitron exec my-app users findById '"u_42"'`** — beachten Sie den
  in Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — das Prüfen dessen, was bereits
  läuft, verhindert einen versehentlichen Doppelstart.
- **`omnitron --json`** in Agent-Workflows — parsen Sie niemals die
  formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` baut und verifiziert Artefakte aus Projekt- und Runtime-Commits.
Beim Aufruf von `omnitron release build <project> --issuer <node> --run-id <id>`
wird `--run-id` vor der Auflösung der Test-Baselines validiert (ungültige oder leere IDs
schlagen sofort mit `outcome: 'not-started'` und Exit-Code `1` fehl). Siehe
[Releases und Verifizierung](./releases.md) für Befehle zu Build, Attestierung,
Artifact-Store-Übertragung und Aufbewahrung.

Verwenden Sie `omnitron release status <project>`, um den aktuellen Zustand der Stacks, die Erreichbarkeit der Nodes
und die Anwendungsanzahl neben ihren zuletzt aufgezeichneten Deployments anzuzeigen.
`--json` liefert dieselben Nachweise. Exit `2` signalisiert eine unvollständige Antwort,
einschließlich einer nicht gemeldeten aktuellen Release-Identität; dies darf nicht als
„nichts deployed“ interpretiert werden. `release list` und `show` beschreiben Controller-Artefakte
und die Audit-Historie und stellen keine Aussage darüber dar, dass diese Artefakte aktuell laufen.

`omnitron release status <project> --inspect-installed` ergänzt eine explizite schreibgeschützte
Inspektion der vorgehaltenen Archive, des Bootstraps und des gemeldeten Framework-Builds jedes Stacks.
Es startet keine Anwendungen neu und verändert nicht deren Startnachweise. Archiv-SHA-256
und Byteanzahl identifizieren jedes passende Katalog-Release; Änderungen,
mehrdeutige Treffer und nicht verfügbare Node-Backends bleiben sichtbar. JSON legt diese
Ergebnisse unter `installed` ab, getrennt von verifizierten Startquittungen und der Audit-Historie.
Ein übereinstimmender Bootstrap ist eine Teilprüfung und kein Beweis für den gesamten installierten oder geladenen Code.
Die Operation steht Viewern zur Verfügung und ist durch Node-, Archiv- und Zeitlimits begrenzt.

## Zusätzliche Betriebsbefehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Kontowerkzeug des Projekts auf einem Remote-Stack aus. `--username` legt ein Konto an und speichert das generierte Passwort im Vault; `--show` und `--census` prüfen es. `--remove` erfordert die Konto-ID. Das Projekt stellt sein Rollenmodell und die Werkzeugimplementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Fragt standardmäßig die Gateway-Wartungssperre direkt ab (unterscheidet dabei Transport-, Datenkanal-, Befehls- und JSON-Fehler ohne Auslesen der Container-Umgebung). `on --minutes 15` setzt eine zeitlich begrenzte Sperre und `off` hebt sie auf (trennt gestoppte Gateways von fehlgeschlagenen Container-Prüfungen). Übergeben Sie `--user-hold <hex>` mit `--json` (ohne `--minutes`, strikt an das ausgewählte Remote-Release des Stacks und den registrierten Empfänger gebunden) für geprüfte User-Pair-Wartungsaktionen `review`, `hold`, `verify` und `release`. |
| `omnitron remote restart <alias> <app>` | Startet die benannte Anwendung auf einem registrierten Remote-Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Konto auf. Identische Importe verwenden denselben unveränderlichen Katalogeintrag wieder. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` reicht den Plan ein, nachdem jeder Node qualifiziert wurde. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Einreichung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan (einschließlich `Selection revision at preflight <N>` / `preflightSelectionRevision`) sowie das Ergebnis jedes Servers aus. Verwenden Sie `--wait`, um den Verlauf zu verfolgen. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Gleicht ein unklares Ergebnis mit dem aktuellen Node-Nachweis ab (verwenden Sie `--superseded-by`, wenn gegen einen neueren versiegelten Commit abgeglichen wird). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | Befehle für die registrierte Linux-Systemauslieferung, Receiver-Aufnahme/-Abschluss, Vorbereitungs-Versiegelung, einmalige Revalidierung der Startauswahl und passive Stage-Fence-Wiederherstellung. Siehe [Linux-Systemauslieferung](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Befehle für die schreibgeschützte Linux-User-Manager-Registrierung, Pair-Auslieferung, Planbindung und einmalige residente Übergabe. Siehe [Linux-Systemauslieferung](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Bewahrt unveränderliche statische Asset-Pools über Releases hinweg auf einem Remote-Node oder lokal (`--local`) auf. Siehe [Unveränderliche statische Asset-Pools](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokaler Unix-Socket-Custodian-Workflow für die bilaterale Ed25519- + X25519-Freigabe bestehender Infrastruktur-Bindings. Siehe [Beibehaltene Infrastruktur-Bindings](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Prüft lokal installierte Agent-Studio-Provider-CLIs und die Bereitschaft der Adapter. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Verbindet einen lokalen Subscription-Adapter mit einem Projekt-Workspace oder Planungsraum. Siehe [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Baut und installiert Omnitron auf registrierten Nodes. Beginnen Sie mit `--dry-run`; `--keep` steuert die Anzahl beibehaltener Versionen. Ein nicht sauberer Working Tree erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Generiert ein Vault-Secret, ohne dessen Wert auszugeben. `--bytes` akzeptiert 16–1024 (Standard: 32); `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generiert ein gekoppeltes RPC-Passwort samt bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Prüft Remote-Host-Dienste, ohne sie zu verändern. Optionale wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel für Zugangsdaten werden abgewiesen. |
| `omnitron audit` | Listet Änderungen der Control Plane auf, beginnend mit den neuesten. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Setzen Sie eine Seite mit `--before-id <entry-id>` fort; kombinieren Sie die beiden Cursor-Optionen nicht. `--limit` akzeptiert 1–500 (Standard: 50). |

Kontobereinigungsmodi gehören zum Werkzeug des Projekts: `--leftovers` führt eine Bestandsaufnahme durch, `--leftovers rehearse` zeigt eine Vorschau der Entfernung in zurückgerollten Transaktionen, und `--leftovers apply` fordert die festgeschriebene Entfernung an. Prüfen Sie die Bestandsaufnahme und die Projektrichtlinie, bevor Sie die Bereinigung anwenden.

Fleet-Plan-Quittungen legen die `backupOperations` jedes Ziels offen. CLI und Console zeigen deren IDs, Revisionen und Ressourcen an, bevor der Plan angewendet wird. Abgeschlossene Archive bleiben verfügbar. Ein beendeter Versuch erfordert keinen Abbruch; geänderte oder neue aktive Versuche erfordern eine erneute Prüfung. Ein automatisches Rollback besitzt keine Berechtigung, Backups abzubrechen, die nach der Planung gestartet wurden.

## Fleet-Wiederherstellung und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` fordert den ausgewählten Node auf, eine Bundle-Aktivierung anhand ihrer Quittung wiederherzustellen. Verwenden Sie die vom jeweiligen Vorgang erzeugte Quittung; die Wiederherstellung ist kein neues Release und kein Befehl zum Bereitstellen beliebiger Dateien.

`omnitron infra ingress` verwaltet vom Host betriebenes Ingress unabhängig von Anwendungs-Stacks. Manifestgesteuerte Vorgänge nutzen `expectedGeneration` für Compare-and-Swap-Prüfungen, sodass ein veralteter Plan keinen neueren Eigentümerstatus überschreiben kann:

- `omnitron --json infra ingress configure <host.json>` — einmalige, unveränderliche Einrichtung des Host-Proxys
- `omnitron --json infra ingress status` — konfigurierte und beobachtete Generationen, `ownerRevisions` und `recoveryPending` auslesen
- `omnitron --json infra ingress check <manifest.json>` — schreibgeschützte Aufnahmeprüfung (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — unveränderliches Staging + echtes `nginx -t` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück)
- `omnitron --json infra ingress apply <manifest.json>` — atomare Symlink-Veröffentlichung + Loopback-Bestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — einen `(project, stack, app)`-Eigentümer entfernen
- `omnitron --json infra ingress restore <manifest.json>` — einen Eigentümer über `fromGeneration`, `expectedGeneration` und `expectedOwnerRevision` zurücksetzen
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — eine initiale Legacy-Origin-Übergabe der Sequenz 1 zurücksetzen, bevor ein weiterer Mandant beitritt
- `omnitron --json infra ingress recover` — ein unterbrochenes Veröffentlichungs- oder Takeover-Journal abgleichen

Informationen zu Manifest-Schemas und Takeover-Voraussetzungen finden Sie unter [Vom Host betriebenes öffentliches Ingress](./infrastructure.md#host-owned-public-ingress).

Bewahren Sie für ein kontrolliertes Wartungsfenster die Domains, TLS-Einstellungen und reservierten Ports des Eigentümers und verwenden Sie `[{ "path": "/", "deny": 503 }]` für die Locations jeder Route. Validieren und wenden Sie dies an, bevor Sie zugehörige Dienste oder statische Mounts ändern. HTTPS gibt `503`, `Retry-After: 60` und `Cache-Control: no-store` zurück; andere Eigentümer behalten ihre Routen. Bewahren Sie die vorherige Generation und die Wartungs-Eigentümerrevision für `infra ingress restore` auf. Öffnen Sie den Datenverkehr erst, nachdem private Bereitschaftsprüfungen bestanden wurden. Das Wiederherstellen von Ingress ändert das Routing, nicht Anwendungsprozesse oder Daten. Der Wartungszustand bleibt über Daemon-Neustarts hinweg bestehen, bis eine explizite Veröffentlichung oder Wiederherstellung erfolgt.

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

Informationen zu Passworteingabe, Konto-Paginierung und atomaren Rollenänderungen finden Sie unter [Console-Zugriff](./access.md). Informationen zu unabhängig verifizierten Host-Pins, Sitzungseigentümerschaft und der Trennung über `Ctrl+]` finden Sie unter [SSH-Workspace](./terminal.md).

| Befehl | Ergebnis |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signiert die geprüfte Registrierung auf dem Offline-Inbetriebnahme-Host. Geben Sie `--key-file` und `--output` an, um die öffentliche signierte Registrierung zu schreiben. [Eigentümer-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effektive RPC-Berechtigungen vom laufenden Daemon |
| `omnitron access users` | Sicheres Kontoverzeichnis mit Fortsetzungs-Cursor |
| `omnitron access create` | Erstellt ein Konto mit einem über eine verdeckte Eingabeaufforderung oder stdin eingelesenen Passwort |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Sitzungswiderruf |
| `omnitron access revoke` | Widerruft die Sitzungen eines Kontos |
| `omnitron node ssh-key` | Prüft einen Host-Fingerprint oder vertraut ihm explizit |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Listet Sitzungen auf, die diesem Aufrufer gehören |
| `omnitron terminal close` | Schließt ein eigenes Terminal |

## Datei-Workspace {#file-workspace}

`omnitron files` teilt sich den auditierten Console-Dateidienst. Zu den Befehlen gehören `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden ein beobachtetes `--version`. Für ein einzelnes Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Siehe [Datei-Workspace](./files.md) für Flags, Beispiele, Eigentümerschaft, Grenzwerte und Wiederherstellung.

Das JSON für Stack-Stopp/-Status enthält eine persistente `stopOperation` mit Bestätigung pro Node. Eine verlorene Antwort gilt als unbestätigt, und die CLI beendet sich mit einem Fehler, bis jeder erforderliche Node den Stopp bestätigt. Informationen zu Wiederholungsversuchen, bestehenden Zuweisungs-Bindings und Upgrade-Voraussetzungen finden Sie unter [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was jede Komponente leistet
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich tun
- [Dienst-Referenz](./services-reference.md) — die RPC-Oberfläche, auf die jeder CLI-Befehl abzielt
- [Console](./console.md) — das GUI-Äquivalent
