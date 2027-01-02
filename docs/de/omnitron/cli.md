---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Schlagen Sie Befehle nach Aufgabe nach, prüfen Sie, was eine Überprüfung autorisiert, und finden Sie den passenden Operator-Leitfaden."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "2dc8f639fefc6903"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist die zentrale ausführbare Binärdatei. Verwaltungsbefehle nutzen Netron-RPC
über `~/.omnitron/daemon.sock`. Lokale Build-, Konfigurations- und Migrationsbefehle
werden im CLI-Prozess ausgeführt; Anwendungsmigrationen können ohne einen
laufenden Daemon ausgeführt werden.

Verwenden Sie `omnitron <group> <command> --help`, um die Optionen in Ihrer Installation zu prüfen. Diese Seite orientiert sich an der [Quellrevision im API-Index](../reference/api-index.mdx). Einige Befehle erfordern einen neueren Controller als den in einem veröffentlichten Paket enthaltenen.

## Einen laufenden Node prüfen {#check-a-running-node}

Beginnen Sie mit schreibgeschützten Prüfungen. Ersetzen Sie `edge` durch einen Namen aus der Liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Was Sie wissen möchten | Wo Sie nachsehen sollten |
| --- | --- |
| Welcher Code hat die Anfrage gesendet? | Die CLI-Version gehört zur Maschine, auf der der Befehl ausgeführt wird – auch bei einer Remote-Anfrage. |
| Wurde der gesamte Node aktualisiert? | Vergleichen Sie das Paket und den Git-Commit in jeder Backend-, Owner- und Guardian-Zeile. Eine Backend-Übergabe kann die anderen Rollen auf einem früheren Build belassen. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung und die Owner-Epoche, bevor Sie den Prozesszustand interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse umfassen. Vergrößern Sie Ihr Terminal und lesen Sie die eingerückten Prozesszeilen für deren Namen, Zustände und PIDs. Ein Bindestrich bedeutet, dass für diese Zeile keine PID übermittelt wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` zur Bestätigung von Health und Release. Ein Prozess im Online-Zustand kann noch auf eine Abhängigkeit warten. |

Ältere Peers lassen möglicherweise eine Version oder Kindprozesse weg. Betrachten Sie `not reported` als fehlenden Nachweis. Für die Automatisierung fordern Sie `omnitron --json remote status edge` an und werten die zurückgegebenen Rollen und Anwendungsgenerationen aus.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage aus und geben Sie die Namen aus `omnitron stack list` ein. Dieser
Generator formatiert ausschließlich schreibgeschützte Befehle. Die Namen bleiben in Ihrem Browser.
Führen Sie den resultierenden Befehl selbst gegen den gewünschten Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie dann auf zwei fehlerfreie Beobachtungen
derselben Prozesse. Ändern Sie `reports` und `dev` in Ihr Projekt und Ihren Stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Zwischen den Beobachtungen kann eine Ersetzung online gehen.
Die CLI prüft die Generation, PID und Neustartanzahl jedes Prozesses sowie
die Release-, Start- und Infrastrukturnachweise. Ein Identitätswechsel
startet ein neues Beobachtungspaar. Ein Timeout lässt den Stack unberührt.

Wenn eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management),
bevor Sie sich für einen Start entscheiden. Vergleichen Sie bei einer Remote-Übertragung den Vorgang
mit dem [Deployment-Eintrag](#trace-a-deployment). Sie können denselben
Bereich auch [in der Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Umgebungsvariable                | Wirkung                                                         |
| ----------------------------------------- | --------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Maschinenlesbares JSON; unterdrückt Spinner und Formatierung    |
| `--version`                               | CLI-Version ausgeben                                            |
| `--help`                                  | Hilfe für den jeweiligen Befehl                                 |

Befehle, die `--json` unterstützen, geben genau ein `{ "ok": true, "data": ... }`-Ergebnis
auf stdout zurück; Fehler nutzen `{ "ok": false, "error": ... }` auf stderr. Die Maschinenausgabe
ist ein expliziter Aktionsvertrag. Nicht unterstützte Befehle lehnen das Flag **vor dem
Laden oder Ausführen ihrer Aktion** mit Exit-Code `2`, dem Code
`JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"` ab; sie führen die Operation nicht
erst aus, um sich anschließend über deren Ausgabe zu beschweren. Dies gilt auch für
`OMNITRON_OUTPUT=json`, verschachtelte Befehle und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet
`JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Seine Operation wurde möglicherweise
abgeschlossen: Prüfen Sie den Zustand vor einem erneuten Versuch. Endliche Befehle validieren ihre Ausgabe
und leeren stdout und stderr vor dem Beenden vollständig, sodass große Log-Exporte auch dann komplett
bleiben, wenn sie per Pipe an einen anderen Prozess übergeben werden. Prüfen Sie sowohl das JSON-Ergebnis als auch den Exit-Status.

## Befehlsindex {#command-index}

| Gruppe | Befehle |
| ----- | -------- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Ersetzung** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokale Runtime-Updates** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Betriebssystem-Überwachung** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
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
| **Diagnose & Storage** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Datenbankschema** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux-Systemauslieferung](./cluster.md#linux-system-delivery), [Gateway-Staging](./releases.md#prepare-gateway) |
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
in einer privaten SQLite-Datenbank, ohne Anwendungen zu starten. Dies erfordert Admin-Rechte,
verwendet begrenzte separate Leseprozesse und gibt Fehler pro Anwendung zurück, während
die letzten erfolgreichen Metadaten erhalten bleiben. Lesezugriffe auf den Graphen bleiben für Viewer verfügbar.
Aktualisieren Sie nach Anwendungs- oder Abhängigkeits-Rebuilds; prüfen Sie Quell-/Erfassungszeiten und
Abdeckungswarnungen mit `project topology` oder `topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um die
Deklarationen eines vorbereiteten Kandidaten für einen eigenständig verwalteten lokalen Stack auszulesen.
Der Administrator kann sie erfassen, während das vorherige Release läuft. Siehe
[lokale Release-Vorbereitung](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` vergleicht die deklarierte
`capacity`-Richtlinie des Stacks mit den konfigurierten, bereiten und geplanten Replikaten und
übernimmt zulässige Ergänzungen optional in den Topologie-Entwurf.

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte und beobachtete
Platzierung aus. `export` schreibt portables JSON; `draft <project> <stack> <file>` speichert einen
revisionsgeschützten Entwurf; `plan` validiert ihn; `apply <project> <stack> <plan-id>`
übernimmt dieses Ziel. Die Übernahme ändert weder die ausführbare Konfiguration noch führt sie eine
Migration aus. Siehe [Topologie-Überprüfung, Berechtigungen und Limits](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig `omnitron.migrations.ts`.
`--config` wählt eine Konfiguration aus; `--daemon` wählt explizit die
Daemon-Datenbank aus. `up --dry-run` zeigt eine Vorschau an, `up --to NAME` wählt ein Präfix aus und
`down --steps N` macht ein Suffix rückgängig. `verify` beendet sich mit Exit-Code 2, wenn die Integrität
unbekannt ist oder nicht übereinstimmt. Direktes `up` und `down` erfordern eine Standalone-Installation. Für eine Schemaänderung eines geclusterten Controllers verwenden Sie den überprüften Backend-Schema-Workflow. Siehe [Migrationskonfiguration und -wiederherstellung](./migrations.md).

## Backend-Austausch {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon die residente Ausführung unterstützt. `backend upgrade <sealed-dist> [--from-check <file>] --check` validiert ein Kandidaten- und ein Rollback-Artefakt. Ohne `--check` wird ausschließlich ein Backend im Resident-Modus ersetzt. `backend abort <checkpoint>` bricht die Vorbereitung vor der Außerdienststellung ab; `backend recover <checkpoint>` verweigert die Verdrängung eines nicht zugehörigen laufenden Backends; es kann einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde. Übergeben Sie `--check` (`omnitron --json backend recover <checkpoint> --check`), um eine unterbrochene Aktivierung schreibgeschützt zu prüfen, während die öffentliche Backend-API nicht verfügbar ist; `--check` gewährt niemals die Kontrolle, schreibt keine Quittungen und startet kein Backend. Die Ausführung einer geprüften Wiederherstellung (`--review <sha256>`) erfordert einen expliziten Modus: `--certified-source` (kein Checkpoint; für eine verwaltete macOS-Benutzerinstallation, deren wiederhergestellte vorbereitete Quelle ein Ready-Zertifikat veröffentlicht hat und anschließend unter einem `unconfirmed`-Hold beendet wurde), `--current-state` (kein Checkpoint) oder `--certified-candidate` (was sowohl einen positionalen `<checkpoint>` als auch entweder `--check` oder `--review <sha256>` erfordert). Die Übergabe von `--review` mit einem bloßen positionalen `<checkpoint>` ohne `--certified-candidate` wird abgelehnt, damit eine Inspektion nicht versehentlich eine Wiederherstellung ausführt.

`omnitron backend install <sealed-runtime>` kopiert ein verifiziertes Release ohne Aktivierung in den dauerhaften Speicher (wobei `receiverRetentionProtocol: 1` für administrative Empfänger-Installationen und `RuntimeCopyRefused`-JSON mit `kind: 'runtime-copy-refused'` ausgegeben wird, wenn Reserve-Prüfungen vor dem Kopieren den Vorgang ablehnen). `omnitron backend installation [--recovery] --json` meldet seine Startauswahl, eine unvollständige Aktivierung sowie (mit `--recovery`) Wiederherstellungsdatensätze. `omnitron backend select <sha256>` wählt ein installiertes Release nur aus, während Backend und Execution-Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dieses schreibt die Auswahl nach Erreichen der Bereitschaft fest und bewahrt das Rollback. Der stabile Launcher befindet sich unter `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI und behält dabei den separaten Management-Bootstrap für die Wiederherstellung bei. Falls ein früheres Update den Launcher auf einem älteren Release belassen hat, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dadurch wird die ausgewählte installierte Runtime verifiziert und der Launcher unter der Installationssperre atomar aktualisiert. Es wird kein anderes Backend ausgewählt, keine Dienste oder Anwendungen werden neu gestartet, und eine unvollständige Aktivierung wird abgelehnt. Routineaufrufe für Hilfe und Version lesen die private Auswahl, ohne die vollständige Backend-Artefakt-Zulassung zu wiederholen; Backend-Starts und -Übergänge verifizieren weiterhin die komplette versiegelte Runtime.

Bevor Sie einen Neustart des Execution-Owners planen, installieren Sie den Kandidaten und führen Sie anschließend dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Das Ergebnis identifiziert das aktuelle und das vorgeschlagene Release sowie den Migrationsumfang; die Übergabe von `--check-return <selected-sha256>` (inkompatibel mit `--schema-plan`) prüft sowohl die Deployment- als auch die Rückkehr-Runtime, bidirektionale Migrationen und Live-Vorschauen der Kaltstart-Infrastruktur in einer einzigen schreibgeschützten Inspektion (`returnCheck`). Sein JSON meldet außerdem `directPairRestartProtocol: 1`, wenn ein direkter kalter A→C-Austausch unterstützt wird, sowie `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) für über Benutzerdienste vom Controller verwaltete Apps, die vor einem Owner-Wechsel eine erneute Auslieferung oder eine Quittungsprüfung benötigen. Sie können diese Prüfung durchführen, während Anwendungen online sind. Die Auswahl wiederholt die Prüfungen unter der Installationssperre, nachdem Backend und Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht seine vollständige SQLite-Migrationsregistrierung in beiden Releases. Controller, eingebundene Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Registrierungen. Geänderte Worker-Migrationen erfordern eine separate Datenüberführung. Eine erfolgreiche Kalt-Auswahlprüfung belegt keine Live-Owner-Kompatibilität. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Eine Warm-Backend-Prüfung erfordert `backendHandoffReviewProtocol: 1` auf dem Controller und dem Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften Controller, den Konfigurations-Digest sowie die exakten Backup-Versuche. Die Anwendung kann nur diese eigenen Versuche über deren Journal-Revisionen abbrechen. Der Kandidat validiert vor der Außerdienststellung weiterhin den eingefrorenen Checkpoint; die Prüfung veröffentlicht kein Wiederherstellungszertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang. Ein eigenständiges Upgrade führt in diesem Befehl eine neue Zulassung durch; ein separates `--check` ist eine Inspektion und keine dauerhafte Freigabe. Fleet- und local-sync-Pläne behalten ihre geprüfte Autorisierung über mehrere Aufrufe hinweg bei.

Für unterstützte unabhängige Dienste zeichnet `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan> [--check]` validiert ihn oder wendet ihn an bzw. setzt ihn fort, während Execution-Owner und Anwendungsprozesse erhalten bleiben. Das bestehende Backend-Release wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank und speichert einen Plan für explizit geprüfte kompatible Ergänzungen. `omnitron backend schema apply <plan>` wendet ihn unter der gemeinsamen Migrationssperre an oder setzt ihn fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie den exakten Datenbankverlauf. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder Rollback zwischen seinen beiden versiegelten Releases. Legacy-Brücken, geänderte Definitionen, fremde Datenbanken und lokale Knoten-Schemaübergänge werden abgelehnt.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine kalte Auswahl nach einer bereits angewendeten Master-Erweiterung zu. Es prüft die private veröffentlichte Quittung, die ursprünglichen versiegelten Releases, die tatsächliche Datenbank und den vollständigen Migrationsverlauf. Ein späterer Kandidat muss exakt denselben Master- und Knoten-Migrationsbaum aufweisen wie das Ziel des Plans. Der Befehl inspiziert lediglich die Datenbank; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Die eigentliche Auswahl erfordert weiterhin ein gestopptes Backend und einen gestoppten Owner. `--check` führt zudem die reguläre Infrastrukturprüfung durch und kann ablehnen, solange ein anderer Vorgang noch ungelöst ist.

Verwenden Sie für `backend upgrade --check` die CLI des Kandidaten. Sie prüft die deklarierten Lebenszyklusverträge des Owners vor dem Entleeren (Drain) oder Delegieren; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, wenn das Backend diese meldet.

### Wiederherstellung nach einem Absturz des Execution-Owners {#recover-after-an-execution-owner-crash}

Ein unsauberes Beenden des Owners kann Anwendungsprozesse am Leben lassen. Ein neuer Owner kann deren native Prozess-Handles nicht übernehmen, und ein regulärer Start verweigert eine unsaubere Quittung aus demselben Boot-Vorgang. Sichern Sie die Absturzbelege und bereiten Sie ein knotenspezifisches Entleeren (Drain) und Rollback vor, bevor Sie überlebende Anwendungen stoppen.

Unter macOS mit launchd oder unter Linux mit systemd-Systemdiensten versiegelt `omnitron backend owner-reconcile prepare <worker-pids>` einen privaten Wiederherstellungsplan. Geben Sie jede vor dem Absturz aufgezeichnete Anwendungs-, Worker- und Nachfolge-PID als kommagetrennte Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslebensdauern, den Host-Boot, konfigurierte Dienste, das Controller-Journal und die unsaubere Owner-Quittung. Linux erfasst zudem die konfigurierten cgroups; macOS erfasst die launchd-Domain, die native Boot-Sitzung, beobachtete Nachfolgeprozesse und deren beibehaltene Prozessgruppen. Der Befehl schreibt ausschließlich private Plan-/Siegeldatensätze; er öffnet weder SQLite, noch stoppt er Dienste oder sendet Signale an Anwendungen. Geänderte oder ältere unversiegelte Pläne erfordern eine erneute Vorbereitung.

Nach dem separat genehmigten Drain setzt `omnitron backend owner-reconcile acknowledge <absolute-plan>` voraus, dass die alten Owner-Identitäten beendet sind, beide konfigurierten Dienste gestoppt sind, beobachtete Eigentümergruppen leer sind, jede aufgezeichnete Lebensdauer abgelaufen ist und keine Execution-Sockets im Kernel vorhanden sind. Unbekannte oder unvollständige Beobachtungen sowie eine geänderte Konfiguration, ein geändertes Journal, eine geänderte Boot-Sitzung oder ein geänderter Plan verweigern die Wiederherstellung. Nur ein nachweislich verwaister Owner-Socket darf entfernt werden. Die ursprüngliche unsaubere Quittung wird archiviert; sie wird niemals geändert, um ein sauberes Herunterfahren vorzutäuschen.

Unter macOS deckt dieser Nachweis die übergebenen Identitäten, beobachteten Nachfolgeprozesse und beibehaltenen Prozessgruppen ab. Gewöhnliche launchd-Benutzer verfügen über keine zu cgroups äquivalente Eingrenzung: Ein bereits abgekoppelter und neu zugeordneter (reparented) Prozess, der nie in dieser Kohorte aufgezeichnet wurde, lässt sich nicht zuverlässig ermitteln. Schließen Sie unabhängig aufgezeichnete Nachfolgeprozesse ein und auditieren Sie den Drain; betrachten Sie eine leere Prozessnamensuche nicht als Beleg. Die nativen Beobachtungen mittels `ps`, `launchctl`, `sysctl` und `lsof` müssen allesamt erfolgreich sein.

Der macOS-Boot-Fence verwendet `kern.bootsessionuuid`, gemeinsam mit der Inspektion der Prozesslebensdauer. Historischer `kern.boottime`-Text kann driften, während derselbe Kernel weiterläuft; ein geänderter Zeitstempel beweist niemals einen Neustart. Eine unsaubere Legacy-Quittung erfordert einen expliziten Abgleich, selbst wenn ihr Text abweicht. Ein neuer Plan bindet die aktuelle UUID und bewahrt dabei die vollständige ursprüngliche Quittung samt ihrem Hash. Alte Pläne auf Basis von Boot-Zeit-Text müssen erneut vorbereitet werden. Echt saubere Legacy-Quittungen bleiben für den normalen Start berechtigt. Veraltete oder fehlerhaft formatierte Log-Writer-Identitäten bleiben unbestätigt, solange ihre PID aktiv ist; Diagnosen erläutern die Unsicherheit, und die Wiederherstellung wird erst fortgesetzt, nachdem das native Prozessende festgestellt wurde.

Ein kompatibler Ersatz-Owner konsumiert die Bestätigung einmalig unter einer Kernel-Sperre, bevor er Anwendungen startet. Linux verwendet `flock`; macOS verwendet sein natives `lockf`. Node behält den gesperrten Dateideskriptor nach dem Beenden des Helfers bei; das Prozessende gibt ihn frei, ohne eine Sperrdatei zu löschen oder einer veralteten PID zu vertrauen. Ein dauerhafter Verbrauchsdatensatz verhindert zudem eine erneute Ausführung (Replay), falls die abschließende Veröffentlichung der Bestätigung fehlschlägt. Diese privaten Datensätze schützen vor versehentlichen Race Conditions und unterbrochener Wiederherstellung; sie sind keine Attestierungen gegenüber einem anderen Prozess mit derselben Dateisystem-UID.

Ein fehlgeschlagener Start erfordert einen neuen Plan und neue native Nachweise. Eine ältere Runtime ohne diesen Wiederherstellungsvertrag kann erst wiederhergestellt werden, nachdem ein Ersatz ein echt sauberes Herunterfahren abgeschlossen hat. Versprechen Sie nach einem weiteren Owner-Absturz kein bedingungsloses Rollback auf ein altes Binary. Eine automatische Übernahme verwaister Prozesse ist nicht implementiert.

Siehe [Anforderungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` ist für die Verifizierung nativer Artefakte zuständig. `omnitron runtime update`
steuert einen geprüften Übergang der lokalen Überwachung, der Console und der aufgezeichneten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Überprüft die versiegelten Dateien, Links, Ausführungsbits und die Host-Kompatibilität, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Installiert den verifizierten Kandidaten und zeichnet die aktuelle Installation, die Stack-Auswahlen, die Infrastruktur und den Wiederherstellungsplan auf |
| `omnitron runtime update apply <digest>` | Überprüft genau diesen SHA-256-Plan erneut und wendet ihn einmalig an |
| `omnitron runtime update status [digest]` | Liest die dauerhafte Quittung offline. Wenn ein Digest angegeben wird, wird auch der installierte Kandidat geprüft. |
| `omnitron runtime update reconcile <digest>` | Akzeptiert einen vollständig beobachteten aktiven Kandidaten, ohne eine Operation zu stoppen, zu starten oder erneut abzuspielen |
| `omnitron runtime update recover <digest>` | Gibt eine unterbrochene Zulassung vor dem Herunterfahren frei oder stellt die vorherige Installation nach einem Prozessübergang wieder her und prüft sie |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Zeigt eine Vorschau von Anwendungen an, die nach einem Runtime-Update zurückgestellt wurden, oder setzt sie anhand des aufgezeichneten Plan-Digests fort |
| `omnitron runtime update reserve <directory>` | Reserviert den Kandidaten-Console-Container vorab, ohne laufende Dienste zu stoppen |
| `omnitron runtime update discard <directory>` | Gibt eine ungenutzte Console-Container-Reservierung frei, die von dieser Instanz aufgezeichnet wurde |

Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` durch Zeilenumbrüche getrennte Fortschrittsereignisse auf
stderr auszugeben. Bei einem unveränderten Entwicklungsumfang in einem sauberen Omnitron-Checkout prüft `pnpm exec xec update local-auto --status`
die aktuelle Quittung, und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
zeigt den nächsten qualifizierten Commit in der Vorschau an oder wendet ihn über `local-sync` an (wobei die
verifizierte installierte Runtime und der passende vorbereitete Plan aus einem vorangegangenen
`--dry-run` wiederverwendet werden, sofern sich nichts geändert hat). Setzen Sie `OMNITRON_DEV_BUILD_ENV`, um
zusätzliche Compiler-Umgebungsvariablen in wiederverwendbaren lokalen Builds auf die Allowlist zu setzen.

Um den Fortschritt während eines lokalen Updates abzurufen, führen Sie `omnitron runtime update status` aus.
Agents können `omnitron --json runtime update status --journal` verwenden,
um die Quittung selbst dann auszulesen, wenn der Daemon beendet ist oder der Kandidat nicht verfügbar ist.
`receipt.phaseEnteredAt` protokolliert den Zeitpunkt, zu dem der Updater jede Phase erstmals betreten hat.
Für einen verifizierten Pfad zur ausführbaren Datei fordern Sie `omnitron --json runtime update status <digest>` an.

Führen Sie Xec aus einem sauberen Omnitron-Checkout heraus aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Prüfen Sie den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Einschränkungen bei der Wiederherstellung, bevor
Sie das Update anwenden. `pnpm exec xec update local-sync --review <digest>` führt den
Übergang aus und startet die aufgeführten Anwendungen gegebenenfalls neu. Prüfen Sie
`pnpm exec xec update local-sync --status` nach einer unterbrochenen Antwort; wiederholen
Sie keine unsichere Operation. Wenn der Kandidat bereits den geprüften
Zustand bereitstellt, verwenden Sie `pnpm exec xec update local-sync --review <digest> --reconcile`.
Die Wiederherstellung erfolgt mit `pnpm exec xec update local-sync --review <digest> --rollback`.
Das Cache-Verzeichnis muss privat für den aktuellen Benutzer sein. Xec verwendet eine verifizierte
Runtime für denselben Commit und denselben nativen Node-Producer wieder; ein geänderter Checkout erfordert
eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es zudem den abgeschlossenen
lokalen Release-Build für genau diesen Commit, diese Plattform, Architektur und Node-Version.
Die Bytes werden vor der Verwendung lokal verifiziert, ohne dass ein weiterer Build, eine Archivkopie oder eine
CI-Anfrage erforderlich ist. Ein ungültiges ausgewähltes Artefakt schlägt bei der Verifizierung fehl, anstatt stillschweigend
auf einen anderen Build zurückzufallen. Die Vorbereitung aktiviert die Runtime nicht.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen Dateisystem-Nachweis
ihres verifizierten Ziels bei. Bei der Wiederverwendung werden für jeden Eintrag Identität, Berechtigungen,
Eigentümerschaft und Änderungszeitpunkt geprüft, ohne dieselben Inhalte erneut zu lesen. Eine geänderte Datei,
ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig; das Wiederherstellen der alten Bytes kann ihn nicht wiederbeleben.
Ein neuer Prozess oder eine separate Kopie verifiziert unabhängig. Ein serialisierter Pfad und
SHA-256 berechtigen niemals dazu, die Verifizierung zu überspringen.

Beim Packaging werden bis zu vier unabhängige Pakete gemeinsam kopiert. Die Installation schreibt
bis zu 16 reguläre Dateien gemeinsam auf den Datenträger (Flush) und anschließend Verzeichnisse nach ihren untergeordneten Einträgen. Jede
Phase wartet auf ihre zugelassenen I/O-Operationen, bevor sie einen Fehler zurückgibt, und die Installation
wird erst veröffentlicht, nachdem Verifizierung und Dauerhaftigkeit erfolgreich waren. Diese Obergrenzen reduzieren
serielle Arbeit, ohne die Zulassung von Backups, Live-Status oder Rollback zu verändern.

In Omnitron-Repository-Builds, die `1ffcb13c` enthalten, gibt `local-stage` die
Installationsquittung zurück, sobald die versiegelte Runtime installiert ist. `local-sync`
gibt den vorbereiteten Plan zur Prüfung zurück. Ein separater Prozess gibt das temporäre
Build-Verzeichnis wieder frei. Behalten Sie bei der Prüfung der Bereinigung dasselbe `OMNITRON_DEV_CACHE` bei.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jeden registrierten
Workspace, den letzten Entfernungsversuch, eventuelle Fehler sowie den Status des
`automatic`-Bereinigungs-Workers nach der Annahme aus `$OMNITRON_HOME/runtime/accepted-cleanup.json`
anzuzeigen (`queued | started | deferred | complete`, ebenfalls als `cleanup` in
`xec update local-sync --status` und `xec update local-auto --status` ausgegeben;
die automatische Ausmusterung gibt veraltete Rollenreferenzen in
`runtime/local-updates/` nur über eine ununterbrochene Kette akzeptierter Owner-Übergaben frei), oder
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`,
um nicht mehr referenzierte installierte Runtimes unter
`$OMNITRON_HOME/runtime/releases/` zu prüfen und auszumustern (wobei die 5 neuesten Versionen, kürzlich
berührte Verzeichnisbäume sowie aktive/Rollback-/Docker-Referenzen geschützt bleiben). Führen Sie nach einer Unterbrechung
`pnpm exec xec update local-cleanup` aus, um fortzufahren. Saubere lokale Commits verwenden einen
verifizierten, eingefrorenen `node_modules`-Baum unter `.runtime-build.lock` wieder (was über
unabhängige `pnpm exec`-Checkouts hinweg funktioniert, versiegelte Workspace-Links für einen einzelnen
additiven Subpath-Export unter strengem verschachteltem `verifyDepsBeforeRun=error` wiederverwendet, bei fehlenden Links oder externen Hardlinks noch vor dem Lesen von Nutzdaten sofort abbricht und
APFS-Klone unter macOS in Store-Schreibreihenfolge liest), und Build-Speicherplatzprüfungen
erkennen zugrunde liegende macOS-Disk-Image-Volumes automatisch (erhöhen Sie die
Untergrenze von 1/64 der Kapazität, begrenzt auf 1–8 GiB, mit `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Zu den unterstützenden Xec-Update-Unterbefehlen gehören außerdem `xec update revalidate`,
`xec update reattest`, `xec update deploy` (mit Unterstützung sowohl für Linux-systemd- als auch
User-Manager-Richtlinien vom Typ `kind: 'user'`), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(versiegelt eine unbestätigte direkte Vorbereitung über einen unabhängigen verifizierten Operator),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(mustert einen veralteten Journaleintrag `pending: 'prepare'` nach einer akzeptierten direkten
Installation oder verifizierten historischen Verlagerung aus; niemals ein unsicheres Apply),
`xec update fetch <commit> ... --baseline-catalog <file>`
(trennt Archiv-Downloads von Lese-Locks),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(erzeugt eine schreibgeschützte Pipeline zur Messung der belegten Linux-Festplattennutzung),
`xec host-operator <commit> ... --user-pair`
(registriert ein verifiziertes User-Manager-Archiv unter `$OMNITRON_HOME/user-pair-operators/<review>`)
und `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(setzt eine unterbrochene GitHub-Release-Vorbereitung mit begrenzten Range-Downloads fort).
Der Worker prüft vor dem Entfernen die Identität des Verzeichnisses
und das Build-Lock. Die installierte Runtime und die Update-Quittung
bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung erfolgt in Bezug auf laufende Arbeiten schreibgeschützt. Ihr Plan benennt genau die
lokal im eigenen Besitz befindlichen Backup-Versuche, die durch das Anwenden des Updates abgebrochen werden dürfen. Wiederherstellungen,
unbekannte Ergebnisse und Operationen ohne bestätigte lokale Eigentümerschaft blockieren weiterhin
die Zulassung; sie werden niemals als erfolgreicher Abbruch behandelt.

Der Gesundheitszustand der vorbereiteten Anwendung bleibt bis zur abschließenden
Verifizierung die Untergrenze für die Annahme. Bei `apply` wird ein schlechterer Zustand vor der Zulassung oder vor Prozessänderungen
abgelehnt; der geprüfte Plan wird nicht durch eine schwächere Basislinie ersetzt. Eine reine Verbesserung
behält den Digest bei. Andere Änderungen, einschließlich Anwendungsgeneration,
Konfiguration, Rollen und Infrastruktur, erfordern weiterhin die bestehenden Prüfungen.
Kaltstart-Infrastrukturvorschauen validieren beibehaltene Gateway-Generationen aus Projekt-Checkouts
und kennzeichnen Ablehnungen mit typisierten `issue`-Codes
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), sodass ein
nicht gesunder oder nicht verifizierter Peer-Dienst getrennt vom Gateway
selbst gemeldet wird (und `probe-pending` bei einer unveränderten Live-Zuweisung innerhalb
der Beobachtungsfrist nach dem Start abgeschlossen werden kann).
Dadurch wird eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe
[Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest bei. Beim Vergleich seines
Neustart-Intents werden lediglich die `loadedAt`-Zeitstempel des Projekts ausgeschlossen, sodass das erneute Laden identischer
Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung,
Release-Auswahlen sowie Owner-/Inventar-Identitäten bleiben gebunden.

Die endgültige Annahme beobachtet Rollen, Anwendungen, Zustand, Source-Watches, beibehaltene
Startdefinitionen, Console und native Container innerhalb einer einzigen Frist von 15 Minuten.
Eine explizit ausstehende Start- oder Bereitschaftsbeobachtung kann innerhalb dieses
Zeitbudgets abgeschlossen werden. Ein geänderter Intent oder eine fremde Eigentümerschaft führt sofort zur Ablehnung. Ein fehlgeschlagener Lesevorgang oder
eine abgelaufene Beobachtung protokolliert `recovery-required`, ohne einen
möglicherweise gesunden Kandidaten automatisch auszumustern. Prüfen Sie die Quittung und gleichen Sie den vollständigen
aktiven Zustand ab, oder fordern Sie eine Wiederherstellung an; keine der beiden Operationen wiederholt einen unsicheren Start.

Eine mit `af43c7e3` gebaute CLI meldet das abgelaufene Zeitbudget in `details.timeoutMs`.
Wenn ein Subsystem eine ausstehende Beobachtung geliefert hat, identifiziert `details.lastObservation`
deren Phase, den Grund und jede gemeldete PID. Derselbe Grund erscheint in
`receipt.error`, wenn Sie das Update offline inspizieren. Eine `console`-Beobachtung
kann eine ausstehende Console-Veröffentlichung identifizieren. Eine `applications`-Beobachtung kann
die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Das Anwenden des geprüften Digests zeichnet zunächst `draining` auf. In Builds, die
`d52ccdde` enthalten, weist ein Plan mit `consolePublication` den neuen nginx-Container zu,
während die aktuelle Console und die Anwendungen noch Anfragen bedienen. Seine native ID, der Port,
die Konfiguration und der eingehängte Build müssen dem Plan entsprechen. Der Beleg zeichnet in
`consoleAllocation.target` auf, wann die Zuweisung begonnen und geendet hat. Sobald die alte
Console ihre Adresse freigibt, startet der Controller genau diesen Container und liest
seinen Build-Stempel über HTTP aus. Eine verlorene Docker-Antwort wird mit der aufgezeichneten ID abgeglichen.

Auf einer macOS-Instanz mit `d52ccdde` kann launchd das Stoppen des Dienstes abschließen,
während sein ursprünglicher nginx-Container weiterhin den Namen und Port der Console besitzt. In
diesem Fall meldet das Update `The canonical Console belongs to another
allocation` und hält den Anwendungsstart an. Derselbe Fehler kann die Wiederherstellung
auf diesem Build blockieren. Inspizieren Sie die ursprüngliche ID in `plan.consolePublication.containerId`,
den Zuweisungsbeleg und den über HTTP ausgelieferten Build, bevor Sie eine
operatorgestützte Wiederherstellung planen. Bewahren Sie den vorhandenen Container und seine Konfiguration,
bis die ausliefernde Identität festgestellt wurde.

Der mit `d1068168` gebaute Koordinator prüft nach dem überwachten Herunterfahren, welcher Container
den öffentlichen Namen hält. Er gibt den geprüften Vorgänger
über seine vollständige Docker-ID frei, bevor er den ausgewählten Controller startet. Wenn Docker
die Antwort verliert, beobachtet die Wiederherstellung diese ID anhand desselben Ausmusterungsbelegs. Ein
anderer Container unter dem öffentlichen Namen blockiert den Vorgang. Eine erneute Prüfung einer bereiten
Zuweisung bewahrt den Zeitpunkt, zu dem sie erstmals bereit wurde.

Bei der Zulassung pausiert der Controller neue Backups und kann die im Plan aufgeführten
unvollendeten Versuche abbrechen. Ein bereits abgeschlossener Versuch wird beobachtet, ohne
ihn erneut auszuführen. Der Controller
verlangt dann ein frisches Wiederherstellungszertifikat und eine unveränderte Neustartabsicht,
bevor er einen Prozess stoppt. Ein neuer Backup-Versuch oder eine geänderte aktive Revision
erfordert eine erneute Prüfung. Der ausliefernde Controller kündigt
`runtimeRestartAdmissionProtocol: 1` für diesen Zulassungsvertrag an.

Die Pause überdauert den Backend-Austausch: Der neue Controller liest denselben nativen
Update-Beleg, bevor er Zeitpläne wiederherstellt und Backup-Effekte zulässt. Gespeicherte
Zeitpläne werden fortgesetzt, nachdem `accepted`, `rolled-back` oder `aborted` persistiert wurde, selbst
wenn die CLI-Antwort verloren ging. Solange sie gehalten wird, prüft ein einzelner bereichsbezogener Beobachter
den Beleg nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und überschreibt niemals die
Zeitpläne des Operators. `omnitron backup schedules` meldet die Pause; sein JSON-Feld
`admission` enthält den Update-Digest bzw. die Update-Phase oder einen `unconfirmed`-Grund, falls
der Nachweis fehlt oder ungültig ist.

Schlägt die Zulassung vor dem Herunterfahren fehl, hebt das Update seine eigene Pause auf und zeichnet
`aborted` auf; Anwendungen laufen ohne Rollback-Neustart weiter. Eine verlorene
Freigabebestätigung hinterlässt `draining` im Beleg. Die Wiederherstellung dieser Phase
gibt lediglich die Zulassung desselben Plans frei, ohne Anwendungen zu stoppen oder wiederherzustellen.
`omnitron backend status` meldet weiterhin alle Aktivitäten und Wiederherstellungsblocker.

Das Rollback-Backend muss ebenfalls den geprüften Stack-Start unterstützen, es sei denn, jeder Stack
verfügt bereits über die exakte gespeicherte Prüfung zur Infrastrukturerhaltung. Die Installation eines neuen
Kandidaten fügt diese Fähigkeit nicht zur vorherigen Runtime hinzu. Prüfen Sie bei einer älteren
Installation zunächst einen reinen Backend-Übergang mit
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Nachdem dieser Übergang geprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor.
Der reine Backend-Schritt erhält den Owner und die Anwendungen; der anschließende lokale
Plan deckt deren Neustart ab und behält das aktualisierte Backend für den Owner-Rollback bei.
Siehe [Backend-Übergabe](./backend-handoff.md) für den Umfang und den Wiederherstellungsvertrag.

Programmatische Verifizierer importieren `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` oder
`runtimeDigestRecord` aus `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` gibt eine `assertUnchanged()`-Prüfung für einen verifizierten
Dateisystem-Snapshot (`RuntimeArtifact`) zurück und akzeptiert einen optionalen `readDetails`-
Callback, der zwischen der Digest-Verifizierung und der abschließenden Single-Pass-
Aktualitätsprüfung ausgeführt wird. Ein geänderter Snapshot macht den
Nachweis ungültig; er ist keine dauerhafte Autorisierung zur Ausführung oder Aktivierung.

## Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem verfolgten Vorgang ab. Eine abgeschlossene Übertragung bestätigt nur die Zustellung. Prüfen Sie den Start und den Zustand jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie gepinnte Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Inspizieren | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich Umgebungswerten aus. Halten Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Wiederherstellungskopie verifizieren | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Nodes. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` verwendet den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erzeugt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Node gebunden ist. Ihr QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem gepinnten Verifizierer und der Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie die Blocker, bevor Sie etwas stoppen. |

### Verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Inspizieren Sie zunächst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich liest Belege. Eine fehlende Antwort allein gibt keinen Aufschluss darüber, ob der Empfänger bereits gehandelt hat.

- **Bestätigen Sie** für ein ausgewähltes Release **die laufenden Generationen** mit `omnitron stack confirm-start <project> <stack>`. Geben Sie das ursprüngliche `--release`, den `--manifest`-Digest und die `--node-id` an. Dies prüft die laufenden Anwendungen, ohne eine weitere Kopie zu starten.
- **Bestätigen Sie** für einen vollständigen Stopp **den ursprünglichen Vorgang** mit `omnitron stack confirm-stop <project> <stack>`. Gleichen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Für ein unterbrochenes lokales Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen, die nach dem Fehlschlagen einer Voraussetzung übersprungen wurden. Prüfen Sie die vorgeschlagene Liste, bevor Sie `--review` übergeben.

### Unterbrochene Installation inspizieren {#inspect-an-interrupted-installation}

Verwenden Sie für eine unterbrochene passive Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspektor. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und verifizieren Sie die Host- und Neustartnachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder das lokale Gegenstück `omnitron service recover-stage-fence` verwenden.

`omnitron service recover-installation` prüft einen ausgefallenen Installer und dessen Lease. Mustern Sie nur den geprüften Lease auf der registrierten Instanz aus. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie dessen Beleg zusammen mit dem Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt `omnitron.config.ts`
automatisch im aktuellen Arbeitsverzeichnis oder einem beliebigen
übergeordneten Verzeichnis.

| Option                       | Wirkung                                               |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Expliziter Pfad zu `omnitron.config.ts`               |
| `-p, --project <name>`       | Initialer Projektname (Standard: automatische Erkennung aus CWD) |
| `-f, --foreground`           | Daemon direkt im Terminal oder unter dem Supervisor ausführen |
| `--no-infra`                 | Bereitstellung der Docker-Infrastruktur überspringen  |
| `--no-watch`                 | Dateiüberwachung daemonweit deaktivieren              |
| `--master`                   | Erster Start: Als Master in einem Cluster konfigurieren |
| `--slave [host:port]`        | Erster Start: Als Slave konfigurieren; optionale Master-Adresse |
| `--webapp` / `--no-webapp`   | Automatischen Start der Console-UI umschalten         |

Der Start im Vordergrund übergibt die Kontrolle an den Daemon-Lebenszyklus und nicht an den Exit-Handler der CLI. Der Prozess bedient nach der Initialisierung weiterhin RPC-Anfragen; Titan übernimmt das Herunterfahren. Läuft der Daemon bereits, meldet ein weiteres `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon — fährt jedes verwaltete Projekt, jeden Stack und jeden
Infrastruktur-Container, der zu dieser eigenständigen Installation gehört,
kontrolliert herunter. Gibt ausschließlich Text aus (lehnt `--json` und
`OMNITRON_OUTPUT=json` noch vor dem Start mit Exit-Code `2` ab) und beendet
sich mit einem Exit-Code ungleich null, wenn das Herunterfahren fehlschlägt
oder der Daemon nicht erreichbar ist.

### `omnitron release preflight` {#omnitron-release-preflight}

Prüft die Verfügbarkeit von Build-Tools, die konfigurierte Builder-Kapazität,
aktive sowie eingereihte Jobs und die Unterstützung für die Veröffentlichung im
Shared Store. Unterstützt `--json` für CI- oder Pipeline-Gates.

### `omnitron release builds [project]` {#omnitron-release-builds}

Listet Build-Jobs des Controllers auf, optional eingeschränkt auf ein
registriertes `[project]`. Unterstützt `--json` für Agenten- oder CI-Clients.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Liest einen einzelnen Build-Job anhand seiner ID aus, einschließlich seiner
Gates, seines Fortschritts und des letzten Fehlers. Übergeben Sie `--follow`,
um Phasenübergänge zu verfolgen, bis der Job abgeschlossen ist; unterstützt
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Bricht einen eingereihten oder laufenden Build-Job anhand seiner ID ab, ohne
die von anderen Projekten belegten Slots zu beeinträchtigen. Unterstützt
`--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Liest die Deployment-Zulassungsentscheidung für einen lokalen oder entfernten
Stack über dieselbe schreibgeschützte Methode wie der Deployment-Dialog der
Console aus. Unterstützt `--json` und beendet sich bei Ablehnung mit einem
Exit-Code ungleich null.

| Option | Wirkung |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: Prüft einen Anwendungsneustart auf demselben Owner mit beibehaltenen Containern |
| `--add-application <name>` | Mit `--infrastructure preserve`: Prüft das Hinzufügen einer unabhängigen Anwendung (ohne Startabhängigkeiten oder Migrationen) auf einem Zielsystem, das `stoppedStackReconciliation` unterstützt |
| `--return-expansion <digest>` | Mit `--infrastructure preserve`: Prüft die Rückkehr aus einer Einzelanwendungs-Erweiterung (übergeben Sie die resultierende Prüfung an `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Prüft eine exakt vorbereitete Ersatzquelle erneut |
| `--recovery-release <id>` | Prüft ein Rückkehr-Release, das für Schreibvorgänge auf dem migrierten Schema qualifiziert ist |
| `--recovery-run <uuid>` | Native Qualifizierungs-Lauf-ID für das Recovery-Release |
| `--recovery-probe <commit>` | Vollständiger Git-Commit der qualifizierten Anwendungs-Recovery-Probe |
| `--first-write` | Prüft überwachte Anwendungen und die First-Write-Zulassung für eine additive Migration |
| `--verify-run <uuid>` | Liest eine native geschlossene physische Kopie während der First-Write-Prüfung erneut ein |

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon über seinen Socket antwortet. Exit-Code `0` bedeutet
erreichbar; ein Wert ungleich null bedeutet, dass der Daemon gestoppt oder nicht
erreichbar ist. Gibt ausschließlich Text aus (lehnt `--json` und
`OMNITRON_OUTPUT=json` mit Exit-Code `2` ab; verwenden Sie
`omnitron --json status` oder `omnitron --json health` für strukturierte
Liveness-Prüfungen).

### `omnitron kill` {#omnitron-kill}

Beendet den lokalen Daemon-Prozess zwangsweise, wenn `omnitron down` nicht
reagiert. Führt kein kontrolliertes Draining von Anwendungen durch; prüfen Sie
anschließend laufende Prozesse und Owner-Quittungen.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im Resident-Modus
hält der Owner die Anwendungen am Laufen, während der unabhängige Guardian das
Backend überwacht. Im gekoppelten Modus besitzt der Daemon auch die
Anwendungsprozesse, sodass sein Ausfall diese unterbrechen kann.
Betriebssystem-Überwachung und Anwendungsüberwachung haben getrennte
Zuständigkeiten.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron service install` | Registriert die Betriebssystem-Überwachung; der Resident-Modus erfordert ein gestopptes Backend und einen gestoppten Owner |
| `omnitron service install --prepare` | Bereitet unabhängige Owner-/Backend-Service-Definitionen vor, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Bereitet eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vor |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Servicekonto veröffentlicht seinen geprüften Überwachungsdatensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Installation und Start erfordern die exakte Prüfung. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Liest beide beibehaltenen Runtime-Vorschauen unter der dedizierten Linux-Service-Identität ein. |
| `omnitron service system-transition <operation>` | Überwacht einen geprüften Übergang des systemd-Paars (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` akzeptiert beim Ersetzen eines inkompatiblen abgelehnten direkten Operators auch den SHA-256 einer vorherigen `prepared.json` (der versteckte Befehl `omnitron service system-seal` versiegelt eine unbestätigte direkte Vorbereitung). |
| `omnitron service receiver-completion --request <base64url>` | Schließt eine unaufgelöste passive Receiver-Installation aus ihrer beibehaltenen verifizierten Quelle über einen unabhängigen Inspector ab, ohne den Upload erneut auszuführen. |
| `omnitron service receiver-retention --request <base64url>` | Entfernt nach einer regulären Nachfolge-Installation ausschließlich die verifizierten Duplikate `source/` und `runtime.tgz` aus einer früheren passiven Receiver-Stufe. |
| `omnitron service user-enrollment --request <input>` | Schreibgeschützte Prüfung des Linux-User-Manager-Enrollments (`--json` erforderlich; löst weder eine Lease-Challenge noch eine Mutation aus). |
| `omnitron service user-operator <operation> --review <digest>` | Empfängt oder prüft einen qualifizierten, inaktiven Linux-User-Manager-Operator (`inbox`, `place`, `inspect`) unter dem aktiven Fleet-Lease. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Bereitet einen Linux-User-Manager-Vorschlag unter dem aktiven Fleet-Lease vor, ohne eine Mutation auszulösen. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Bindet einen verifizierten Operator und Fleet-Benutzerplan auf dem registrierten Host (oder prüft die beibehaltene Freigabe). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Führt den exakt freigegebenen User-Manager-Befehl einmalig aus (`execute`) oder beobachtet ihn (`observe`) unter dem aktiven Fleet-Lease (der versteckte Worker `omnitron service user-pair-maintenance --selector <hex>` behandelt geprüfte Gateway-Holds). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Prüft oder stellt einen Legacy-Passive-Staging-Fence während eines Linux-System-Delivery-Übergangs wieder her |
| `omnitron service recover-installation` | Prüft oder stellt eine unterbrochene Betriebssystem-Service-Installation wieder her |
| `omnitron service uninstall` | Stoppt den überwachten Daemon und entfernt den Service |
| `omnitron service status` | Gibt an, ob das Betriebssystem die Überwachung durchführt und welchen Status es meldet |

Bei der Vorbereitung werden standardmäßig beide Rollen auf die ausgewählte versiegelte Runtime gesetzt. `--owner-runtime` wählt einen anderen bereits installierten, verifizierten Owner über dessen vollständigen SHA-256 aus. Seine native ausführbare Datei und seine deklarierten Fähigkeiten müssen den Anforderungen des ausgewählten Backends genügen. Führen Sie die Installation nach dem geprüften Herunterfahren mit demselben Owner-Hash, demselben ausgewählten Backend-Hash und demselben Service-Scope durch. Wiederholen Sie `service install --prepare` im gestoppten Zustand, um andere installierte Rollen zu prüfen. Der gespeicherte Plan muss weiterhin zu derselben Instanz, demselben Ausführungsverzeichnis, demselben Scope und denselben nativen Services gehören; seine validierte private Umgebung bleibt exakt erhalten, einschließlich Secrets, die in der aktuellen Shell fehlen. Ungültige gespeicherte Datensätze verweigern die Vorbereitung. Die Installation erzwingt unter dem Runtime-Operations-Lock einen strikten Rollenabgleich und setzt gestoppte Prozesse sowie ruhende native Services voraus; eine fehlende PID allein reicht nicht aus. Sie stoppt keine Services, wählt keinen Fallback aus und aktualisiert die Fähigkeiten eines alten Owners nicht automatisch. Reine Backend-Updates nutzen `backend upgrade` und behalten den aktuellen Owner bei.

| Plattform | Scope (`--scope user\|system`) | Was geschrieben wird |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (Standard für Master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |
| Linux | `system` (Standard für Slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |

**Neustarts erfolgen ausschließlich bei Abstürzen**, sodass `up` und `down` ihre bisherige Bedeutung behalten. Ein kontrolliertes `omnitron down` beendet sich mit Code 0 und bleibt gestoppt; ein Absturz oder ein `SIGKILL` beendet sich anormal und führt zu einem automatischen Neustart (`KeepAlive={SuccessfulExit:false}` unter launchd, `Restart=on-failure` unter systemd). Die Installation des Service nimmt Ihnen `down` nicht weg.

Im gekoppelten Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die `omnitron up` forkt — ein Daemon-Codepfad mit zwei Startern —, und dieser Einstiegspunkt hält eine Single-Instance-PID-Sperre, sodass sich niemals beide gleichzeitig binden können.

## Entwicklungs-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Quellanwendung deren bestehende esbuild-Kontexte vor dem Start. Eine reparierte Paketinstallation wird auch dann erneut aufgelöst, wenn sich die Quelldateien der Anwendung nicht geändert haben. CLI und RPC melden einen Erfolg nur für bestätigte Online-Anwendungen; prüfen Sie einen fehlgeschlagenen oder noch laufenden Start, bevor Sie es erneut versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | Den pnpm-Hook des Consumer-Workspace und das Distributions-Lockfile vorbereiten |
| `omnitron sdk dev [checkout]` | Ein lokales SDK auswählen und überwachen; `--stack <name>` aktiviert das Aktualisieren überwachter lokaler Anwendungen; `--reuse-only <digest>` verwendet einen verifizierten Build ohne erneutes Bauen wieder |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Das SDK bauen, einen gestoppten lokalen Arbeitsbaum auf geprüfter Infrastruktur starten und die Überwachung fortsetzen. Fügen Sie `--no-watch` für einen einzelnen Durchlauf hinzu. |
| `omnitron sdk status [--stack <name>] [--explain]` | Importe verifizieren und die aktive Quelle anzeigen. Bei einem Stack werden dessen SDK-Ausgaben und aktuelle Owner-Generationen mit den aufgezeichneten Refresh-Belegen verglichen. `--explain` führt eine Offline-Diagnose der lokalen Registry-Metadaten, Checkout-Revision/des Checkout-Trees, des Lockfiles/der Eingaben, der aufgelösten SDK-Versionen und von `previous.identity` (`device-changed-without-uuid`; neue macOS-Belege binden APFS-Volume-UUID + Inode) durch, ohne den Owner zu kontaktieren (`admission: "not-checked"`). Unterstützt globales `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Einen frischen `preserve`-Start (oder eine Änderung, die auf deklarierte `staticCheckoutFiles` beschränkt ist) auf einem unveränderten, akzeptierten Registry-SDK bestätigen, ohne andere Stacks zu berühren. Akzeptiert vollständige kleingeschriebene SHA-1- (40 Hex-Zeichen) oder SHA-256-Consumer-Commit-IDs (64 Hex-Zeichen) passend zum Objektformat des Repositorys. |
| `omnitron sdk prepare [checkout] --check` | Ermitteln, ob die nächste Entwicklungsauswahl einen Recovery-Snapshot benötigt. Lassen Sie `--check` weg, um ihn beizubehalten, während Consumer Anfragen bedienen. |
| `omnitron sdk reconcile --stack <name> --check` | Einen aufgezeichneten SDK-Start gegen den Owner prüfen. Lassen Sie `--check` weg, um einen bestätigten Start abzuschließen. |
| `omnitron sdk adopt --stack <name> --check` | Bei gestoppten Consumern die aktuellen Dateien prüfen. `--review <digest>` akzeptiert den geprüften Zustand und behält den früheren unsicheren Versuch in der Historie bei. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Einen geprüften, eingefrorenen Registry-SDK-Übergang mit expliziten Rollback-Artefakten wiederherstellen oder vorbereiten (verifiziert vollständige SHA-1-/SHA-256-Consumer-Objekt-IDs; bei einem ersten Übergang ohne vorherigen SDK-Beleg kann ein exakter committeter `@omnitron-dev/prism`-Patch für den Rollback unter `plan.before.rollbackPatch` beibehalten werden; setzen Sie `OMNITRON_SDK_INSPECTION_PNPM` auf ein absolutes pnpm-Binary, wenn ein benachbartes lokales Projekt inspiziert wird, das ein anderes pnpm pinnt) |
| `omnitron sdk vendored` | Die committeten SDK-Archive wiederherstellen und deren Lockfile-Integrität, installierte Dateien sowie transitive Pakete verifizieren |
| `omnitron sdk recover [--stack <name>]` | Zurückbehaltene SDK-Bytes und Abhängigkeitsbindungen wiederherstellen, ohne neu zu bauen oder zu installieren |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl ist maschinenlokal.
Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl erstellt
keinen Hintergrund-Watcher. Lassen Sie diesen Befehl laufen oder setzen Sie ihn nach dem Beenden fort.

`recover` erfordert einen zurückbehaltenen Übergang mit verifizierter Dateieigentümerschaft und gestoppten
Quellanwendungen. Mit `--stack` prüft es außerdem den benannten lokalen Stack. Es
verweigert das Überschreiben nicht zugehöriger Änderungen oder Ausgaben, deren Eigentümerschaft vor
einem unterbrochenen Build oder einer unterbrochenen Installation nicht aufgezeichnet wurde. Die Wiederherstellung stellt Bytes und Bindungen wieder her; sie
startet keine Anwendungen neu und bescheinigt auch nicht deren Betriebsbereitschaft. Prüfen Sie `sdk status`
und den geprüften Stack-Zustand, bevor Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 verifiziert `sdk status` außerdem die aktuellen Turbo-Build-Eingaben,
den nativen Node-Producer und die Ausgabe-Digests. Es meldet nur dann einen aktuellen Build,
wenn diese mit dem gespeicherten Build-Checkpoint übereinstimmen. Geänderte Quellen oder Abhängigkeiten, ein
unvollständiger Build oder ein älterer Checkpoint erfordern `sdk dev` für einen Neubau; die Inspektion
installiert, baut oder startet Anwendungen niemals neu.

Bei einem Stack, auf dem eine bestätigte Registry-SDK-Installation läuft, verifiziert `sdk status --stack`
außerdem neue Anwendungsgenerationen, die durch eine Kette akzeptierter
`local-sync`-Runtime-Updates erzeugt wurden (unter Verwendung der schreibgeschützten `registrySdk`-Baseline,
die von `runtime update prepare` angehängt wird, wenn ein verknüpfter `registeredPath` auf
sein physisches `root` aufgelöst wird und bedienende Generationen, Owner-ID, zurückbehaltene Stop-ID und
Inventar über prepare, admit, restore und accept hinweg übereinstimmen). `registrySdk` dient
ausschließlich als Baseline-Nachweis für `sdk status --stack` — es verändert niemals Installationsbelege
und autorisiert weder SDK-Auswahl, Recovery, Abgleich noch Migration, und
kann nicht durch einen abgebrochenen Plan, Rollback, einfaches Stop/Start,
`preservationRenewal` oder einen geänderten Checkout ausgestellt werden. Während der SDK-Aufbewahrung melden Fortschrittszeilen
abgeschlossene reguläre Dateien, symbolische Links und logische MiB höchstens einmal
alle 2 Sekunden (und einmal bei `verify`).

Die SDK-Überwachung nutzt Xec Loader zur Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; Turbo-Eingaben entscheiden darüber, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Eingaben in Turbo, einschließlich Generatoren und gemeinsam genutzter Konfigurationen. Nicht unterstützte oder unbegrenzte Watch-Roots erzeugen einen expliziten Fehler. Atomare Speichervorgänge werden erkannt, Änderungen werden zusammengefasst und während eines Builds vorgenommene Bearbeitungen werden anschließend verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine Rebuild-Schleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein Repository mit vielen benannten Stacks. Registrieren Sie das Repository
einmalig; Unterverzeichnis-Konfigurationen tragen Stacks zu diesem Owner bei. Siehe
[Projekte und Stacks](./projects.md) für Zusammensetzung und sichere Konsolidierung.

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron project add <name> <path>` | Ein Repository einmalig registrieren |
| `omnitron project configuration list <project>` | Eigene Konfigurationsquellen auflisten |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Jeden Quell-Stack importieren; optionales `--registration` bewahrt einen älteren Namespace |
| `omnitron project configuration detach <project> <name>` | Eine importierte Quelle als eigenständige Registrierung wiederherstellen, ohne Anwendungen neu zu starten |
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
| ------- | ------ |
| `omnitron stack list [-p project]` (Alias `stacks list`) | Alle Stacks über alle Projekte hinweg (filtern mit `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Neuen Stack erstellen (`-t, --type local\|remote\|cluster`, Standard `local`; `-a, --apps` kommagetrennte Namen oder `all`, Standard `all`) |
| `omnitron stack delete <project> <stack>` | Stack entfernen |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status pro App innerhalb des Stacks (sowie optionales Warten auf die Bestätigung eines Remote-Deployments) |
| `omnitron stack progress <project> [stack]` | Neueste Remote-Transfer-Beobachtung pro Stack, Node und App, einschließlich Operations-ID und etwaiger Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Voraussetzungsprüfungen und geplante Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung [beibehaltener Container-Beobachtungen](#revalidate-local) (`--checkout-restart` überbrückt ein früheres lokales Backend vor der Einführung der Checkout-Gateway-Neustartwiederherstellung). Belässt Anwendungen im vorgefundenen gestoppten oder laufenden Zustand. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung für ein [lokales Neuladen des Gateway-Lua-Moduls](#reload-local-gateway) auf einem laufenden lokalen Working-Tree-Stack mit beibehaltenen Containern (`--revalidate` prüft nach einem Docker-Neustart). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Lokale Gateway-Änderung nach einem Kaltstart prüfen, ohne Anwendungen zu starten.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Fehlendes Release aus dem konfigurierten Store abrufen, Ziel-Zulassung prüfen und Archive auf einem lokalen oder Remote-Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Den Stack starten. Ein explizites Release wird zur dauerhaften lokalen Auswahl. Spätere Starts verwenden es erneut. Mit `--infrastructure preserve` wenden `--add-application` / `--return-expansion` eine Erweiterung um eine einzelne Anwendung an oder machen sie rückgängig. |
| `omnitron stack start <project> <stack> --working-tree` | Gestoppten lokalen Stack aus seinen registrierten Quellen starten und die Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes bei einem bestätigten Cluster-Stopp fortsetzen. Teilweise und unbestätigte Ergebnisse beenden mit einem Exit-Code ungleich null. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Jedes Ziel mit `--dry-run` prüfen. Standardmäßig werden Anwendungen und Container gestoppt, während Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um nur Anwendungen zu stoppen und Container sowie Eigentümerschaft beizubehalten. Verwenden Sie für die Ausführung denselben Modus und Digest. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details anzeigen (Container, Ports) |

Ein reiner Anwendungs-Wartungsstopp deaktiviert zudem die automatische Wiederaufnahme
von Anwendungen und behält das ausgewählte Release bei. Ein Neustart des Backends oder Owners startet es
nicht erneut; verwenden Sie einen expliziten `stack start`. Beide Stopp-Modi teilen sich dieselben Berechtigungen,
Prüfungen, Ausführungsabgrenzungen (Execution Fence) und Quittungen pro Node. Ein älterer Remote-Node, der die Beibehaltung nicht bestätigen kann,
blockiert die Vorbereitung, anstatt einen destruktiven Fallback zu erhalten.
Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder fehlerfrei (healthy) sind, sich aber ihre beobachtete
Generation geändert hat, kann ein Administrator die Nachweise auf dem laufenden Backend prüfen.
Dies erfordert einen registrierten lokalen Stack, der seine Infrastruktur selbst besitzt, eine
beibehaltene Zuweisung sowie eine bestehende Startgenehmigung für die Beibehaltung (Preserve).

```bash
omnitron --json stack revalidate sample dev
```

Vergleichen Sie Projekt, Stack, Container-IDs und Änderungen in der Vorschau.
Prüfen Sie `data.launch`, bevor Sie entscheiden, ob Sie bestätigen möchten.

| Was hat sich geändert? | `data.launch` | Auswirkung der Bestätigung |
| --- | --- | --- |
| Die Genehmigung stimmt weiterhin überein | `unchanged` | Die gespeicherte Startgenehmigung bleibt aktuell. |
| Nur die native Beobachtung weicht ab | `renew` | Omnitron erneuert die Genehmigung anhand dieser Beobachtung. |
| Der vorherige Start lässt sich aus den neuen Nachweisen nicht reproduzieren | `separate-review-required` | Das Monitoring erhält die neue Beobachtung. Der gespeicherte Start bleibt unverändert. |

Wenn der Start eine eigene Prüfung erfordert, inspizieren Sie ihn mit
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Übergeben Sie zur Bestätigung den exakten `data.digest` an
`omnitron stack revalidate sample dev --review <digest>`. Dabei werden die
Container erneut geprüft. Ein Ersatzcontainer oder eine geänderte Eigentümerschaft, Konfiguration
oder Ingress-Bindung blockiert die Bestätigung. Keiner der beiden Schritte startet Anwendungen,
stellt Container bereit, wählt ein Release aus oder führt Migrationen aus.

### Lokales Gateway-Lua-Modul neu laden {#reload-local-gateway}

Auf einem laufenden, eigenständig besessenen lokalen Working-Tree-Stack mit einem beibehaltenen
Gateway-Container kann ein Administrator eine einzelne bestehende
`lua/*.lua`-Datei (Modus `0644`), die zwischen zwei verschiedenen 40-stelligen Git-Commits
geändert wurde, prüfen und neu laden, ohne Anwendungen zu stoppen oder den Container zu ersetzen.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Die Vorschau liest beide Commits aus lokalen Git-Objekten, verifiziert, dass HEAD, der Git-Index
und die live gemounteten Dateien mit `--to` übereinstimmen, validiert die vier schreibgeschützten
Gateway-Mounts (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
und gibt `operation: "reload"` (oder `"adopt"`, wenn ein zuvor bestätigtes
Neuladen nur noch auf den Abgleich durch den Monitor wartet) zusammen mit einem 64-stelligen SHA-256-`digest`
zurück. Bestätigen Sie mit `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Das Neuladen testet die OpenResty-Konfiguration, zeichnet eine private Absichtsquittung unter
`~/.omnitron/gateway-reloads/<container-id>/checkout.json` auf, sendet ein einzelnes `HUP`-Signal,
wartet auf Ersatz-Worker unter demselben Master-Prozess und erneuert die gespeicherte
Startgenehmigung nur, wenn `launch` gleich `renew` ist. Geht die RPC-Bestätigung während der
Bestätigung verloren, beendet die CLI mit einem Exit-Code ungleich null und `outcome: "unknown"` und führt
keinen automatischen Wiederholungsversuch durch; prüfen Sie den Stack und die Vorschau erneut, bevor Sie weitere Maßnahmen ergreifen.

Verwenden Sie für einen deaktivierten lokalen Stack `--retained-stop <uuid>` mit dem aktuell abgeschlossenen `--keep-infrastructure`-Stopp (ein kalter Gateway-Stopp, bei dem kein aktiver Infrastruktur-Monitor läuft, setzt `coldGateway: true` in `stack stop --keep-infrastructure --dry-run` und erfordert eine unabhängige Inventarbestätigung sowie ein explizites `--review <digest>`, wobei `retainedGatewaySha256` aufgezeichnet wird). `--revalidate` und `--retained-stop` schließen einander aus, und `--retained-stop` muss eine v4-UUID in Kleinbuchstaben sein. Prüfen Sie jede beibehaltene Container-ID, Startzeit und jeden Lua-Hash. Behalten Sie dieselben Commits und dieselbe Stopp-UUID bei, wenn Sie `--review <digest>` hinzufügen. Vorschau und Bestätigung melden `savedStart: null` und `launch: "separate-review-required"`. Anwendungen bleiben gestoppt. Die Gateway-Quittung autorisiert weder ein SDK noch ein Backup oder eine Datenbankmigration.

### Neustart mit beibehaltener Infrastruktur {#restart-with-preserved-infrastructure}

Prüfen Sie bei einem beibehaltenen Release den Erhaltungsstart (Preservation Start) vor der Ausführung:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Verwenden Sie nach dem geprüften Stopp den zurückgegebenen Digest für genau diesen Start:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Der Erhaltungsstart prüft die Release-Zulassung und die nativen Infrastrukturnachweise erneut.
Er überspringt Provisioning, Setup, Migrationen, statische Uploads und die Umgebungsbereitstellung;
bei einer Abweichung wird der Start abgelehnt. Eine Änderung der Runtime oder des Installationspfads
kann den früheren Digest ungültig machen, sodass eine erneute Prüfung erforderlich wird.

`stack stop --keep-infrastructure` wählt dauerhaft die Erhaltungsrichtlinie (Preservation Policy) aus. Ein einfacher
Start oder Autostart kann sie nicht stillschweigend durch einen Abgleich (Reconciliation) ersetzen. Explizites
`--infrastructure reconcile` ist ein separat geprüfter Provisioning-, Setup- und
Migrationsvorgang. Siehe [Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership)
für die Abgrenzung der Zuständigkeiten.

Vor einem ersten Start oder nach einer Änderung einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint unter **Stacks → Diagnose** in der Console. Die JSON-Ausgabe enthält
`checkedAt`, `durationMs`, `status`, strukturierte `checks` und eine explizite `deferred`-Abdeckung.
Exit-Code `0` bedeutet, dass die Voraussetzungsprüfungen bestanden wurden, möglicherweise mit geplanter Erstellung oder Downloads;
`1` bedeutet, dass Blocker gefunden wurden; `2` bedeutet, dass Nachweise unvollständig sind
oder die Anfrage fehlgeschlagen ist. Eine erfolgreiche Voraussetzungsprüfung bescheinigt weder Datenbankmigrationen
noch den Anwendungsstart. Es werden weder Provisioning noch Migrationen durchgeführt.

Lokale Docker-Prüfungen umfassen die deklarierte Container-Eigentümerschaft, Spezifikationsänderungen,
Zustand (Health), Verfügbarkeit von Images und Named Volumes, Bind-Mounts sowie Host-Port-Konflikte.
Prüfungen auf Remote-Zielhosts bleiben ausdrücklich unvollständig; `infra inspect` und
`node check` liefern ergänzende Nachweise. Die Projektkonfiguration ist die vom Daemon
geladene Konfiguration; laden Sie sie nach dem Bearbeiten von Projektkonfigurationsdateien neu.

### Gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was er feststellt |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portierbare Deployment-Deklarationen auf dem qualifizierten Build-Rechner erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Die öffentliche Host-Konfiguration und Unit-Digests für das Release und den Empfänger lesen. |
| `omnitron host-config attest <profile>` und `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration attestieren und eine kurzlebige passive Installation auf dem Linux-Empfänger autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Empfänger-Tickets installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Subadressen anhand gesalzener Fingerprints aus der Standardeingabe gegen ein Wallet prüfen. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Das Release und den Empfänger eines gestoppten Stacks prüfen. Die Übergabe des zurückgegebenen Digests an `--review` zeichnet diese Platzierung auf (bestätigen Sie Starts mit `stack confirm-start --journal-run <ids...>`). |

Eine Platzierungsentscheidung legt das Ziel fest. Überprüfen Sie nach dem Start den Runtime-Zustand und die Anwendungsdaten. [Release-Lebenszyklus](./releases.md)

## Anwendungslebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellcode-Überwachung für eine Anwendung. Verwenden Sie `omnitron watch status <app>`, um ihre Registrierung zu prüfen (bei Vorhandensein wird `Source build <state> · attempt <N> · accepted <N|none>` ausgegeben), `omnitron watch suspend <app>`, um sie anzuhalten, während der Prozess läuft, und `omnitron watch resume <app> <receipt>`, um diese Registrierung für zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren ein `[app]`-Argument. Ohne Angabe einer App wirken sie auf **alle** verwalteten Apps.

`start`, `stop` und `restart` geben ausschließlich Text aus und lehnen `--json` sowie `OMNITRON_OUTPUT=json` ab, bevor eine Aktion gestartet wird. Verwenden Sie `omnitron list --json`, um den resultierenden Anwendungszustand strukturiert abzufragen.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron start [app]` | Startet eine benannte App über den laufenden Daemon. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Stoppt die ausgewählten Anwendungen. Übergeben Sie `--force`, um ein erzwungenes Beenden anzufordern. |
| `omnitron restart [app]` | Stoppen + Starten |
| `omnitron reload [app]` | Lädt überwachte Kindprozesse für eine benannte Bootstrap-Anwendung sequenziell neu und bricht beim ersten Fehler eines Kindprozesses, einer Identitätsänderung oder einem 30-Sekunden-Health-Timeout ab. Klassische Anwendungen werden neu gestartet. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie `omnitron start project/test/api` oder `omnitron stop project/test/api`, um die Anfrage auf eine Prozessgruppe zu beschränken. Eine bestehende Anwendung verwendet ihre registrierte Startdefinition, auch nach einem Neuladen des Projekts. Bei einem Kurznamen, der von zwei Stacks gemeinsam genutzt wird, muss der Operator den vollständigen Namen auswählen. Fehlt ein registriertes Handle, akzeptieren `start` und `restart` eine Deklaration aus dem passenden Projekt und Stack. Wenn ein benannter Start den Daemon nicht erreichen kann, wird der Befehl mit einem Fehler beendet. Ein Start des Daemons mit `omnitron up` kann ebenfalls die konfigurierten Stacks starten. Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen. Diese Operationen erfordern einen erreichbaren Daemon. Bestätigen Sie den beobachteten Anwendungszustand nach der Meldung eines nicht verfügbaren Daemons oder einer abgebrochenen Verbindung stets mit `omnitron list --json`, anstatt blind einen erneuten Versuch zu starten. Verwenden Sie `omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen** dauerhaften Anwendungsausschluss in einem aktivierten Stack. Ein späterer Stack-Start oder eine Boot-Wiederherstellung kann diese Anwendung wieder starten. Betrachten Sie eine erfolgreiche Stop-Quittung nicht als Zusicherung, dass ein Port oder eine Workload-Identität für einen Ersatz verfügbar bleibt. `stack stop` speichert die dauerhafte Absicht für den **gesamten Stack**; es ist kein Ersatz dafür, eine einzelne Anwendung auszuschließen, während ihre Geschwisterprozesse aktiv bleiben. Der [Scoped-Owner-Vertrag](./backend-handoff.md#owner-compatibility) bietet die darunterliegende Absicherung, aber der öffentliche Lebenszyklus pro Anwendung stellt diese Garantie noch nicht bereit.

## Informationen {#information}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, danach eine pro Topologieprozess |
| `omnitron status` | Daemon-weite Übersicht (Apps, Uptime, Leader, Infrastruktur) |
| `omnitron config [--json]` | Gibt die aufgelöste Ecosystem-Konfiguration aus |
| `omnitron init [--force]` | Schreibt eine Starter-Konfiguration in das aktuelle Verzeichnis. Das Überschreiben einer bestehenden Konfiguration erfordert eine Bestätigung oder explizites `--force`. |
| `omnitron init --existing --check` | Vorschau der Framework-Deklarationen und Konfiguration für ein bestehendes Paket oder einen Workspace. |
| `omnitron init --existing` | Schreibt eine leere Anwendungs- und Stack-Konfiguration für die Registrierung. |

Das Abbrechen der Überschreibungsabfrage mit Strg+C (Ctrl+C) erhält die bestehende Konfiguration und beendet den Vorgang mit Status `130`. Ein nicht-interaktives Ersetzen erfordert `--force`. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Fähigkeiten für einen neuen [Projekt-Starter](./projects.md#choose-a-project) aus. Folgen Sie bei bestehenden Workspaces der [Anleitung zur Registrierung](./projects.md#bring-an-existing-project).

**Die Kindzeilen von `omnitron list` lesen.** Jede eingerückte Zeile ist ein Eintrag der Prozesstopologie der App, und zwei ihrer Spalten sagen etwas aus, was eine einzelne Zahl nicht abbilden kann.

Ein Pool-Eintrag – also einer, der `instances > 1` deklariert – führt mehrere Prozesse aus, und die Zeile gibt eine ihrer PIDs aus; daher zeigt sie auch die Live-Anzahl der Worker an: `transform (worker) ×2`. Wenn diese Anzahl von der in der Topologie deklarierten Anzahl abweicht, wird sie gelb als `×1/2` dargestellt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` statt `0`, wenn für diese Zeile keine Neustarts gezählt werden. Der Supervisor führt einen Neustart-Zähler pro Kindprozess, und ein Pool ist kein Kindprozess des Supervisors; für eine Pool-Zeile lautet die ehrliche Angabe daher, dass dies nicht erfasst wird. `0` würde „nie neu gestartet“ und „nicht gezählt“ identisch aussehen lassen.

`UPTIME` ist die Laufzeit des Prozesses, dessen PID in der Zeile ausgegeben wird – nicht die der App. Ein Kindprozess, der vor einer Stunde unter einer App neu gestartet wurde, die seit einer Woche läuft, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl nutzt dieselben begrenzten Kollektoren wie Console **System**. Ein benannter Node wird über das authentifizierte Mesh abgefragt. Die JSON-Ausgabe enthält das Ziel, den Erfassungszeitpunkt, die Vollständigkeit und den gesamten Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Kollektoren. Exit-Code 1 weist auf einen nicht verfügbaren, veralteten oder unvollständigen Messwert oder auf eine zu weit vorausgehende Host-Uhr hin. Das JSON enthält dennoch alle erfolgreichen Messwerte.

Ein Stack-Start gibt sein Ergebnis ebenfalls im JSON-Format aus. `outcome: "confirmed"` setzt einen laufenden Stack voraus, bei dem jede gemeldete Anwendung online ist und keine Infrastruktur oder Nodes fehlen. Eine Teilantwort enthält die betroffenen Ressourcen und setzt Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Überwachung {#monitoring}

Der Resident-Modus verwendet unabhängige Owner- und Backend-Guardian-Dienste. Informationen zu Vorbereitung, Absturzwiederherstellung, Systembereich und Grenzen bei Owner-Ausfällen finden Sie unter [Backend-Austausch](./backend-handoff.md#independent-os-supervision).

### `omnitron logs [app]` {#omnitron-logs-app}

Protokolle fortlaufend anzeigen. Lassen Sie `[app]` weg, um das eigene Protokoll des Daemons zu lesen.

| Option | Wirkung |
| ------ | ------ |
| `-f, --follow` | Neue Einträge fortlaufend streamen |
| `-n, --lines <N>` | Die letzten N Einträge anzeigen (Standard `50`) |
| `-l, --level <lvl>` | Mindestschweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsspezifisches Level für eine exakte Übereinstimmung. |
| `-g, --grep <pattern>` | Nach Nachrichten-Regex filtern |
| `--file` | Aus Protokolldateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--status` | Lokale Erfassung, persistente Warteschlange und Datenbank-Commit-Status anzeigen |
| `--node <name-or-id>` | Replizierte Datensätze von einem registrierten Remote-Node lesen; greift niemals auf lokale Dateien zurück |

Verwenden Sie für die Produktionsdiagnose das vollständige Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet denselben `OmnitronLogs.streamLogs`-Vertrag wie Console. `--node` und `--file` schließen sich gegenseitig aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe erfasst Quelle und Node; ein leeres Ergebnis beweist nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Interaktives Terminal-Dashboard, das Live-Status, CPU, RSS-Speicher und Neustart-Zähler pro Prozess anzeigt. Drücken Sie `q` zum Beenden; lehnt `--json` ab.

### `omnitron health [app]` {#omnitron-health-app}

Kombinierter Daemon- und Anwendungs-Health-Bericht aus `titan-health`-Indikatoren. Lassen Sie `[app]` für die vollständige Daemon-Zusammenfassung weg; unterstützt `--json` und endet mit einem Exit-Code ungleich null, wenn der Gesamtstatus beeinträchtigt oder fehlerhaft ist.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot der aktuellen CPU-, Speicher-, Latenz-, RPC-Zähler und der Bestätigung des Metrikspeichers (`storage.status`). Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--local-postgres-waits` | Untersucht aggregierte Wartezeiten, Tabellenzähler, `databaseBytes` der gesamten Datenbank, Relationsgrößen (`metrics_samples`, `logs`, `sync_ingested`) sowie Indexgrößen/-scans von `metrics_samples` anhand des lokalen Control-Plane-PostgreSQL-Profils |

### `omnitron telemetry reset` {#telemetry-reset}

Administratoren können Metriken und Betriebsprotokolle getrennt in der CLI oder in Console zurücksetzen.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratoren können die Größe des ausgewählten Verlaufs mit `--dry-run` (Standard) vorab prüfen. `--scope` akzeptiert `metrics`, `logs` oder `both`. `--review` und `--receipt` erfordern eine v4-UUID in Kleinbuchstaben und können weder miteinander noch mit `--dry-run` kombiniert werden; doppelte `--scope`-, `--review`- oder `--receipt`-Flags sowie überzählige Positionsargumente werden zurückgewiesen. Ein Zurücksetzen löscht diesen Verlauf dauerhaft für alle Anwendungen in der PostgreSQL-Datenbank des Controllers (`public.metrics_samples` und/oder `public.logs`), einschließlich synchronisierter Kopien. Audit-Einträge, Sync-Quittungen, Protokolldateien, Backups und entfernte Datenbanken bleiben unberührt. Bereits eingereihte oder neue Einträge können nach dem Zurücksetzen erscheinen.

Bestätigen Sie einmalig innerhalb von zwei Minuten mit `--review <uuid>` in derselben Sitzung und demselben Scope. Validierungsfehler vor dem Start melden `outcome: "not-started"`. Geht die Bestätigungsantwort verloren, beendet sich die CLI mit Status `1` und gibt `{ scope, outcome: "unknown", receiptCommand }` zurück; prüfen Sie `--receipt <uuid>` mit demselben Scope, anstatt das Zurücksetzen zu wiederholen.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft die von der Anwendung gemeldete Integrität, die deklarierte Bereitschaft sowie die HTTP/TCP-Verfügbarkeit. Ein laufender Prozess oder HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne Anwendungsnamen werden jede lokale Anwendung und die deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl der Text- als auch der JSON-Modus enden mit Status 1, wenn eine Prüfung beeinträchtigt oder fehlerhaft ist; die JSON-Ausgabe behält die einzelnen Prüfungen und ihre Gründe bei.

### `omnitron discover` {#omnitron-discover}

Durchsucht lokale Docker-Container und registrierte SSH-Hosts über `OmnitronDiscovery.scanAll`, um von Omnitron verwaltete Prozesse und Container aufzufinden, die noch nicht in der Registry erfasst sind. Nützlich bei der Übernahme einer bestehenden Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Passt die Größe eines deklarierten Prozess-Pools in einer laufenden Bootstrap-Anwendung an. Der Prozessname ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht skaliert werden. Die Anzahl muss eine positive sichere Ganzzahl (Safe Integer) sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinem konfigurierten `maxInstances` (oder der deklarierten Größe, wenn kein Maximum konfiguriert ist). Ein automatischer Pool behält seine deklarierte Anfangsgröße als Minimum bei und verwendet sein konfiguriertes Maximum oder das Vierfache seiner Anfangsgröße, wenn kein Maximum angegeben ist.

Dies ändert die Runtime-Zugehörigkeit bis zum Neustart. Die Anwendungskonfiguration wird dabei nicht umgeschrieben; ein Neustart stellt die deklarierte Größe wieder her, und die automatische Skalierung bleibt aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agenten gibt `omnitron --json scale <app> <count> --process <name>` die Anfrage, die Beobachtung und `lifetime: "until-restart"` zurück. Wenn eine abgesendete Anfrage ein Timeout erreicht oder ihr Ergebnis unbekannt ist, prüfen Sie diesen Pool vor einem erneuten Versuch.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab, ohne die Anwendung zu verändern. Ein alleiniges Update des Backends fügt diese Fähigkeit einem laufenden Owner nicht hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein Durchlauf über die gesamte Installation, der Probleme zusammen mit den
Belegen, die sie identifizieren, sowie dem Befehl zu ihrer Behebung meldet.

Der Befehl liest die Datenbank direkt aus statt über den Daemon,
da ein Daemon, dessen Schema verloren gegangen ist, RPCs weiterhin
problemlos beantwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus dem
er stammt, sodass diese Tabelle derselben Liste entspricht, die auch die Ausgabe verwendet:

| Bereich | Was geprüft wird |
| ---- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell, ob er kürzlich neu gestartet wurde, ob er Metriken aggregiert |
| `app` | Verwaltete Apps und ihre Subprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie antworten |
| `disk` | Freier Speicherplatz auf dem Instanz-Dateisystem sowie Linux-RAID- oder NVMe-Zustand. [Speicherwarnung untersuchen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, die Aktualität ihrer nativen Probes (`infra.health-probe`), Speicher-/MinIO-Kapazitätsreserven und Job-Policy-Abdeckung (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), ihre veröffentlichten Ports sowie vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen sowie Tabellengröße/-Bloat auf `public.logs` und `public.metrics_samples` (einschließlich des Alters der ältesten Zeile und eines Hinweises auf die Vorschau mit `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Quellen, die neuer sind als ihre Build-Ausgabe, Quellen, die noch nie gebaut wurden, sowie ein Daemon, der älter ist als der Build, den er ausführt |
| `webapp` | Ob die Console ausgeliefert wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine einzelne Meldung, die die Fehler des Tages dominiert; dominierende Wiederholungen, wenn keine einzelne Meldung dominiert; doppelt gespeicherte Zeilen; ein Vorgang, der unbegrenzt wiederholt wird |
| `alerts` | Aktivierte Alert-Regeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Arbeitsspeicher-Messwerte eintreffen |
| `project` | Die Konfiguration jedes registrierten Projekts, direkt aus der Datei gelesen statt über den Daemon |
| `auth` | Welche RPC-Methoden ohne Anmeldeinformationen antworten und ob der Daemon außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die von sich aus fehlgeschlagen ist, sodass eine Lücke niemals unbemerkt bleibt |

| Option | Auswirkung |
| ------ | ------ |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |
| `--volumes-only` | Eingehängte Volumes bei Bedarf untersuchen (gruppiert nach Socket-Fingerprint, Gerät und Dateisystem-ID, mit Erkennung von `capacityVaries`) |
| `--compare-volumes <file>` | Aktuelle Beobachtungen eingehängter Volumes mit einem gespeicherten `--volumes-only`-JSON-Snapshot vergleichen |
| `--storage-job <file>` | Eine lokale `StorageJobPolicy`-JSON-Datei (`<= 128 KiB`, im Eigentum des Aufrufers, keine Links sowie keine Gruppen-/Welt-Schreibrechte; schließt `--compare-volumes` gegenseitig aus) gegen `OmnitronInfra.observeStorage()` prüfen, ohne Speicherplatz zu reservieren oder Schreibvorgänge zu verifizieren (`data.jobCoverage`, `writeVerified: false`, Befund `infra.storage-job` bei unvollständiger Abdeckung) |

Der Exit-Code ist `1`, wenn ein Befund den Schweregrad `error` aufweist, sodass
der Befehl als CI-Gate genutzt werden kann.

**Was „keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht ausgeführt werden kann,
wird getrennt von einer Prüfung gemeldet, die ausgeführt wurde und nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank zieht fünf Prüfungen mit sich herunter, und ein
nicht antwortender Daemon sieben. Ohne diesen Abschnitt würden eine
stille Lücke und ein sauberes Ergebnis identisch ausgegeben werden, obwohl sie einen
Operator in entgegengesetzte Richtungen weisen.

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

`ok` bedeutet „nichts gefunden“; `complete` bedeutet „alles wurde
geprüft“. Ein Gate, das nur `ok` auswertet, kann eine gesunde
Installation nicht von einer ungeprüften unterscheiden.

Befunde tragen eine stabile `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` und so weiter. Ein `skipped`-Eintrag nennt die
ID, unter der die jeweilige Prüfung gemeldet hätte, oder `prefix.*`, wenn eine Prüfung
mehrere meldet.

`project.config-unloadable` sollte man kennen, bevor man darauf
stößt: Der Daemon verweigert den Start bei einer Konfiguration, die er nicht laden kann,
anstatt ohne Apps zu starten – dieser Befund entspricht also dem, was Ihnen ein fehlgeschlagenes
`omnitron up` im Verzeichnis dieses Projekts mitgeteilt hätte. Die
Prüfung liest die Dateien direkt aus, statt den Daemon zu fragen, denn ein
Daemon, der eine vor Stunden geladene Konfiguration im Speicher hält, kann Ihnen nicht sagen, ob die
Datei seitdem bearbeitet wurde.

### `omnitron storage roots` {#omnitron-storage-roots}

Instanzlokale Dateisystem-Identitäten (`device` + `inode`) für
optionale Controller-Speicher-Batch-Reservierungen in der Vorschau anzeigen oder speichern (vorbelegbar über
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` und
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Fügen Sie `--native` hinzu, um den nativen lokalen Host direkt anzusprechen. Auf einem verwalteten
Master-Daemon mit konfigurierten virtuellen Roots aktivieren diese Roots außerdem den
[Reserveschutz für Controller-Metriken](./observability.md#virtual-host-reserve-protection).
Siehe [Storage-Roots und Batch-Reservierungen](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefgehende Diagnose für eine App — bereitgestellte Services,
Speicheraufschlüsselung, ausstehende Anfragen.

| Option | Auswirkung |
| ------ | ------ |
| `--graph` | Live-DI-Abhängigkeitsgraph anstelle von Speicher/Services rendern |
| `--format <mermaid|dot|json>` | Graph-Format (Standard `mermaid`) |
| `--focus <token>` | Den Graphen auf ein Token + dessen Hülle beschränken |
| `--direction <ancestors|descendants|both>` | Richtung der Hülle (Standard `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls
als Strings.

### `omnitron env <app>` {#omnitron-env-app}

Aufgelöste Umgebungsvariablen für eine Anwendung anzeigen (nach dem Zusammenführen von Projekt-,
Stack- und App-spezifischen Überschreibungen), wobei Secret-Werte standardmäßig unkenntlich gemacht werden. Unterstützt
`--json`.

| Option | Auswirkung |
| --- | --- |
| `--reveal` | Secret-Werte im Klartext anzeigen (nur `admin`; ruft `OmnitronDaemon.revealEnv` auf und protokolliert einen Eintrag im Audit-Trail) |

## Remote-Daemons {#remote-daemons}

Verwenden Sie dieselben [Rollen- und Prozessprüfungen](#check-a-running-node) für lokale und entfernte Nodes.

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Einen Remote-Node registrieren (Standardport `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remotes auflisten |
| `omnitron remote status <alias\|uuid> [--health]` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse über den Alias oder die exakte registrierte Node-UUID untersuchen (übergeben Sie `--health`, um den aktuellen Daemon-/App-Zustand mit begrenzten Fehlercodes einzuschließen) |

## Fleet-Operationen {#fleet-operations}

Aggregation über alle Remotes (und den lokalen Daemon).

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron fleet status` | Status über die gesamte Fleet |
| `omnitron fleet health` | Zustand (Health) über die gesamte Fleet |
| `omnitron fleet metrics` | Aggregierte Metriken über die gesamte Fleet |
| `omnitron fleet list` | Fleet-Mitglieder mit Heartbeat-Aktualität und aktiven Placement-Hold-Revisionen auflisten |
| `omnitron fleet drain <member-id> [--apply]` | Vorschau (Standard) oder Setzen eines exakten Endpoint-Placement-Holds; laufende Prozesse bleiben aktiv |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Vorschau oder Aufheben eines Placement-Holds, wenn das Mitglied einen aktuellen Heartbeat (`<= 30s`) und eine passende Revision aufweist |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Vorschau oder Aufheben eines Placement-Holds für ein Offline-Mitglied und Markieren als offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Einen zuvor veröffentlichten lokalen Static-Asset-Pool gegen gepinnte Request- und Receipt-Bytes verifizieren |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Eine direkte Linux-Systemtransition und die gespeicherte Rollback-Boot-Vorschau beobachten, ohne Workloads anzuhalten |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Eine Linux-Systemtransition steuern oder inspizieren (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` erfordert `--review <sha256>` aus dem akzeptierten `runtime update status --journal`-Receipt-Digest des Hosts, um eine unabhängig abgeschlossene Direktinstallation auf einem nicht versuchten Schema-5-Plan abzugleichen |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Eine unbestätigte direkte Linux-Vorbereitung über einen unabhängigen verifizierten Operator versiegeln, ohne einen Austausch zu starten |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Eine ungeklärte passive Receiver-Installation mithilfe eines unabhängigen installierten Inspektors abschließen oder inspizieren |
| `omnitron fleet rollout user-enrollment <file>` | Einen registrierten Linux-User-Manager schreibgeschützt inspizieren, bevor eine `userDeploymentPolicy` erstellt wird |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Ein geprüftes Linux-User-Manager-Operator-Archiv ohne Aktivierung platzieren oder inspizieren |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Einen registrierten Linux-User-Manager beobachten und einen Plan zur separaten Genehmigung zurückgeben |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Einen geprüften User-Manager-Plan an seinen registrierten Empfänger liefern, ohne ihn anzuwenden |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Den exakt genehmigten User-Manager-Befehl einmalig ausführen (`execute`) oder beobachten (`observe`) |

Folgen Sie für ein registriertes Linux-System [Bereitstellung und Transition](./cluster.md#linux-system-delivery).
Für Anwendungs-Assets siehe [Gateway-Staging und -Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader-Wahl) {#cluster-leader-election}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron cluster status` | Bestätigte Autorität, Grund, Lease-Aktualität, Epoche und empfängergeschützte Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Die aktuelle Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der
Daemon-Konfiguration.

## Secrets (im Ruhezustand verschlüsselt) {#secrets-encrypted-at-rest}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron secret set <key>` | Ein Secret über eine verborgene Terminaleingabe oder stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite stdin-Eingabe für die Automatisierung |
| `omnitron secret get <key>` | Ein entschlüsseltes Secret auslesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte verborgen) |
| `omnitron secret delete <key>` | Ein Secret löschen |
| `omnitron secret sync-probe-netrc <name> --key <key>` | `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` innerhalb von `0700`) aus einem Vault-JSON-Secret `{ "user", "password" }` für [begrenzte JSON-RPC-Health-Checks](./infrastructure.md#bounded-jsonrpc-probes) atomar materialisieren oder rotieren |

`secret sync-probe-netrc` verbindet sich mit dem ausgewählten aktiven lokalen Controller,
führt einen Vault-Lesevorgang aus, validiert `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) sowie
druckbare ASCII-Zugangsdaten-Tokens (wobei `"`, `#`, `\` und `:` in `user` abgelehnt werden),
serialisiert gleichzeitige Schreibvorgänge über ein Staging-Verzeichnis `.{name}.pending` mit Modus `0700`,
führt `fsync` für die Datei und das übergeordnete Verzeichnis aus und benennt `health.netrc`
atomar an seinen Zielort um. Symlinks, Hardlinks, nicht verwaltete Dateien, falsche Modi/UIDs oder
eine Größe > 4096 Bytes werden abgelehnt; ein unterbrochener Schreibvorgang hinterlässt `.{name}.pending`,
was neue Synchronisierungen blockiert, bis der Operator die Beendigung überprüft und das Staging bereinigt.
Binden Sie das übergeordnete Verzeichnis schreibgeschützt in den Container ein, statt die Datei direkt per Bind-Mount einzuhängen.

Der Daemon speichert einen verschlüsselten Umschlag (Envelope) in seinem SQLite-Statusspeicher; das frühere
`~/.omnitron/secrets.enc` dient als Legacy-Migrationsquelle. Ein laufender Daemon hält die
Schreibhoheit über den Vault. Ein abgelehnter RPC-Schreibvorgang fällt niemals darauf zurück, dessen Dateien zu ändern.

Lassen Sie den Wert weg, um ihn ohne Echo im Terminal einzugeben, oder speisen Sie ihn aus einer sicheren
Quelle über stdin ein. Die Eingabe ist auf 64 KiB begrenzt; ein abschließendes LF oder CRLF wird entfernt.
Leere Eingaben sowie widersprüchliche Quellen über Positionsargumente und `--stdin` werden abgelehnt.
Positionswerte bleiben kompatibel, geben jedoch eine Warnung aus, da Shell-Verlauf und Prozessargumente
sie offenlegen können. `secret get` gibt den Wert absichtlich aus; verwenden Sie den Befehl
nur, wenn diese Ausgabe gewünscht ist.

Bewahren Sie Referenzen in der Projektkonfiguration auf, zum Beispiel
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen schränken ein,
welche Anwendung den Wert erhält. Hinterlegen Sie keine Zugangsdaten in Quelldateien,
Frontend-Bundles oder Befehlsargumenten. Die Verschlüsselung im Ruhezustand entbindet nicht davon,
die Vault-Passphrase, Status-Backups und das Host-Konto zu schützen.

Beim Remote-Deployment werden die aufgelöste Konfiguration und die Migrationsumgebung über
den SSH-stdin-Kanal von Xec übertragen, anstatt Zugangsdaten in Befehlsargumente einzubetten.
Das bestehende Deployment-Lease grenzt diese Vorgänge weiterhin ab. Die Node-Konfiguration
wird in privaten Dateien (0600) materialisiert, sodass Anwendungen unabhängig vom Controller
neu gestartet werden können; ein Administrator dieses Hosts kann sie lesen. Die Migrationsausgabe
verwendet den gemeinsamen Diagnose-Redactor, dennoch müssen Anwendungen selbst vermeiden,
Secret-Werte auszugeben. Fehlgeschlagene oder unterbrochene Migrationen werden nicht automatisch
wiederholt: Prüfen Sie zunächst deren Ledger, bevor Sie entscheiden, ob Sie sie erneut ausführen.

## Deployment {#deployment}

### Projekt-Deployment — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` führt entweder eine registrierte einstufige Deployment-Pipeline
(geprüft gegen `OMNITRON_DEPLOYMENT_TARGET` — siehe
[Deployment-Beleg verifizieren](./releases.md#deployment-target)) oder einen nativen,
geprüften Austausch unveränderlicher Releases aus:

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
`omnitron stack start <project> <stack> --release <id>` bereitstellen oder darauf zurücksetzen. Die Rückkehr zu einem früheren
Release nutzt denselben geprüften Workflow mit der vorherigen ID. Informationen zu einem lokalen Stack
finden Sie unter [Lokalen Stack anheften](./releases.md#pin-a-local-stack).

`omnitron deploy app` und `omnitron rollback` sind beibehaltene Ablehnungen: Sie beenden sich
mit einem Rückgabecode ungleich null, ohne Anwendungen zu ändern, da ihr früherer Pro-App-Pfad
weder eine angeforderte Version installieren noch ein früheres Artefakt wiederherstellen konnte. Auch die
entsprechenden RPC-Mutationen lehnen Vorgänge ab, bevor Änderungen an Datenbank oder Prozessen vorgenommen werden.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Erstellt ein Anwendungsartefakt, ohne es auszuliefern oder zu starten. Um ein Release
mit Quell-Commits, Manifesten und Gates zu erstellen, verwenden Sie `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Zeigt die Onion-Adressen von Tor-Hidden-Services für jeden Tor-Container auf diesem Rechner an
oder grenzt die Ausgabe auf ein einzelnes `[project]` und einen einzelnen `[stack]` ein. Unterstützt das globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Verwalten Sie Infrastruktur-Container (Postgres / Redis / MinIO /
benutzerdefiniert), die gemäß `omnitronConfig.infrastructure` pro App bereitgestellt werden.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron infra up` | Alle Infrastruktur-Dienste bereitstellen und starten |
| `omnitron infra down` | Container entfernen, die zur aktuellen Standalone-Konfiguration gehören, und deren Volumes beibehalten. Die veraltete Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host inspizieren oder einen registrierten Stack auflösen und seine lokalen Container oder Remote-Beobachtungen pro Node anzeigen. [Inventar lesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Logs für einen oder alle Infrastruktur-Dienste anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Mit `--stack` Migrationen über den registrierten Stack-Eigentümer (`OmnitronProject`) prüfen (`--dry-run`), ausführen (`--review` + `--request-id`, nachdem Apps mit `--keep-infrastructure` gestoppt wurden) oder inspizieren (`--status`); fügen Sie `--release <id> --ledger <file>` für vorbereitete lokale Release-Migrationen mit Ledgern pro Programm hinzu. Ohne `--stack` in einem Standalone-Ökosystem werden die Workspace-Skripte `pnpm run migrate` in Abhängigkeitsreihenfolge ausgeführt. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Eigene Container unter Verwendung ihrer bestehenden Volumes neu erstellen. |

Direkte Infrastruktur-Mutationen erfordern eine Standalone-Installation. Für Projekte, die benannte Stacks deklarieren, verwenden Sie den Projekt- und Stack-Lebenszyklus, um Container bereitzustellen oder zu entfernen. Ein eingebundener Node erfordert die Zulassung über das Cluster-Lebenszyklus-Protokoll. Direkte Container-Operationen überprüfen die Eigentümerschaft und verwenden vor dem Entfernen die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraphen offline validieren |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline show <id>` | Eine Definition und ihre aktuelle Revision inspizieren |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder ihre geprüfte Revision ersetzen, ohne gleichzeitige Bearbeitungen zu überschreiben |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Eine stabile geprüfte Anfrage persistieren, ohne sie auszuführen |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Eine vorbereitete Anfrage beanspruchen und einmalig starten |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Einen geprüften Checkpoint fortsetzen, ohne bereits abgeschlossene Arbeitsschritte erneut auszuführen |
| `omnitron pipeline reconcile <runId>` | Remote-Startbelege inspizieren, ohne neue Arbeit zu veranlassen |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung einreichen |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Schritte, Versuche, Status, aufbewahrte Ausgaben und optionale Verifizierung des Shell-Belegs inspizieren |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und auf die Beendigung der eigenen Ausführung warten |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine Quellcode-Ersetzungen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe erzeugen beim Status-Befehl einen Exit-Code ungleich null. Siehe [Xec-Automatisierung](./automation.md) für Definitionen, Limits und Wiederherstellungsverhalten.

## Backups {#backups}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron backup create [database]` | Sichert eine Datenbank oder ohne Argument jede lokal provisionierte Stack-Datenbank |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Erfasst den aktuellen Objektinhalt eines Buckets |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Erfasst die Onion-Identität eines Stacks |
| `omnitron backup full` | Durchläuft Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Status auf diesem Host |
| `omnitron backup list` | Listet Backups mit ihrer ID, ihrem Stack, Ziel und Bucket auf |
| `omnitron backup restore <id>` | Stellt am aufgezeichneten Ursprung wieder her |
| `omnitron backup schedule <target> <cron>` | Plant eine Datenbank, alle (`all`) Datenbanken oder einen `full`-Durchlauf |
| `omnitron backup schedules` | Zeigt konfigurierte Zeitpläne, deren letztes Ergebnis und die nächste Ausführung an |
| `omnitron backup unschedule <target>` | Entfernt einen Zeitplan |

Um eine lokale Datenbank von einem wiederkehrenden `all`- oder `full`-Durchlauf auszuschließen, konfigurieren Sie einen
[Ausschluss für geplante Datenbank-Backups](./configuration.md#scheduled-database-exclusions)
auf dem Daemon, dem der Zeitplan gehört. `omnitron backup schedules` kennzeichnet
Datenbanken, die nur für manuelle Backups verfügbar sind. Die JSON-Ausgabe enthält die geladenen
`scheduledDatabaseExclusions` sowie die `excludedDatabases` jedes Durchlaufs. Ein manuelles
`omnitron backup create catalog/dev/cache` erfasst die ausgewählte Datenbank weiterhin.

Geben Sie für Ressourcen-Backups das Projekt und den Stack explizit an. Infrastruktur, die bei gestoppten
schreibenden Anwendungsprozessen erhalten bleibt, bleibt weiterhin adressierbar. Der Daemon überprüft die
Container-Zugehörigkeit und verwendet dessen unveränderliche ID. Der Archivindex zeichnet Projekt, Stack und
Bucket auf; eine Wiederherstellung lehnt einen nicht verfügbaren Ursprung ab, anstatt einen anderen Stack
auszuwählen. Ältere Archive ohne Ursprungs-Metadaten erfordern genau ein infrage kommendes lokales Ziel.
Ältere Objektarchive beziehen sich auf den Bucket `storage`.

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
und Fehler. Er deckt provisionierte Ressourcen auf dem empfangenden Daemon ab und kontaktiert nicht
automatisch entfernte Daemons. Das MinIO-Bucket-Inventar stammt aus den deklarierten
`buckets` des Stacks. Eine explizite Artefakterfassung kann einen anderen Bucket auf demselben
provisionierten Dienst benennen.

Objektinhalte werden mit begrenzter Parallelität durch die gemeinsame Backup-Pipeline gestreamt.
Jeder Vorgang besitzt ein privates Verzeichnis für Anmeldeinformationen; Zugangsdaten erscheinen nicht
in den Befehlsargumenten des Hosts. Ein Snapshot wird erst nach Übertragung und Archivvalidierung
veröffentlicht. Inventaränderungen während des Kopiervorgangs, nicht unterstützte Objektnamen und Namen,
die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehler.

Diese Objektarchive bewahren die aktuellen Bytes auf, jedoch keine S3-Versionshistorie, Richtlinien,
Objektmetadaten oder Tags. Ein vollständiger Durchlauf ist kein atomarer Snapshot über mehrere Dienste hinweg.
Halten Sie schreibende Prozesse an, wenn Anwendungskonsistenz erforderlich ist. Eine Wiederherstellung überschreibt
die archivierten Schlüssel, lässt andere Schlüssel unberührt und setzt einen vorhandenen Bucket voraus. Falls eine
Wiederherstellung unterbrochen wird, gleichen Sie das Ziel ab, bevor Sie schreibende Prozesse wieder aufnehmen.

Datenbank-Dumps verwenden eine private Staging-Datei und eine einheitliche Frist für den lokalen Prozess,
die Komprimierung, Dateischreibvorgänge und Veröffentlichung. Das Standard-Zeitbudget für die Datenbankübertragung
beträgt 30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon wie unter
[Richtlinie für Datenbank-Backups](./configuration.md#database-backup-policy) beschrieben. Das Ziel wird
exklusiv erstellt; eine vorhandene Datei wird niemals überschrieben. Dateiinhalte und das übergeordnete
Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Kann die Veröffentlichung
oder Indizierung nicht bestätigt werden, bleibt eine vollständige Zieldatei erhalten und die Fehlermeldung
nennt die Datei sowie die Ungewissheit. Prüfen Sie diesen Pfad und den Backup-Index, bevor Sie den Vorgang wiederholen.

Historische `.meta.json`-Einträge werden erst entfernt, nachdem der SQLite-Index dieselbe Identität und
dieselben Metadaten dauerhaft bestätigt hat. Ein Datenbankfehler, ein widersprüchlicher Datensatz oder eine
fehlgeschlagene Dateientfernung behält die Quelle für einen späteren Wiederholungsversuch bei. Dies schützt den Index;
es überprüft nicht, ob ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, eine unvollständige Erfassung und ein leerer Erfassungsdurchlauf liefern einen
CLI-Exit-Code ungleich null. Wiederherstellungs- und Zeitplanänderungen erfordern eine positive Bestätigung.
Lesebefehle unterscheiden fehlende Diagnosedaten von einem leeren Index und zeigen auch dann nicht abgedeckte
Stacks an, wenn keine Backups oder Zeitpläne vorhanden sind. Ein zuvor fehlgeschlagener geplanter Durchlauf
bleibt in einer ansonsten erfolgreichen Statusabfrage als Warnung erhalten.

`omnitron backup schedules` meldet neben den Zeitplänen und deren letzten Ergebnissen das effektive
Zeitbudget für Datenbankübertragungen sowie `databaseFreshness` (`source: 'postgres-index'`, das inventarisierte
lokale PostgreSQL-Datenbanken in `withinSchedule`, `overdue`, `missing`, `unscheduled`, `excluded` und
`unconfirmed` unterteilt, zuzüglich `unreachableStacks` und `inventoryIncomplete`, die ebenfalls in
`omnitron backup list` enthalten sind); `--json` gibt dieselben Diagnosedaten zurück.
Ein abgelaufenes Zeitbudget gilt als fehlgeschlagener Vorgang, niemals als erfolgreiches Teil-Backup.
PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und brechen beim ersten SQL-Fehler ab.
Weder ein SQL-Fehler noch eine Zeitüberschreitung macht bereits auf das Ziel angewendete Anweisungen rückgängig:
Die Wiederherstellung erfolgt nicht als einzelne Transaktion. Lassen Sie schreibende Prozesse gestoppt und
prüfen Sie das Ziel, bevor Sie entscheiden, ob Sie erneut wiederherstellen oder auf andere Weise recovern.

Das Beenden eines lokalen Docker-Clients beweist nicht, dass sein Befehl im Container gestoppt wurde.
Die Pipeline meldet eine ungeklärte Bereinigung, anstatt eine Beendigung zu behaupten.
Das Datenbank-Zeitbudget gilt für jeden PostgreSQL-Dump oder jede Wiederherstellung auf diesem Daemon;
S3-Übertragungen und Tor-Archive unterliegen separaten Limits. Datenbank-spezifische Überschreibungen und
eine verifizierte Beendigung von Exec-Prozessen im Container sind nicht implementiert.

### Einen Vorgang inspizieren und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle machen den bestehenden
Vorgangsvertrag von `OmnitronBackups` zugänglich. Sie verwenden dieselben Quittungen wie der Controller;
es gibt keine separate CLI-Job-Registry.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollendete Backup- und Wiederherstellungsversuche auf. Mit einer
vollständigen UUID liest der Befehl diesen Versuch einschließlich seines Abschlussverlaufs aus. Die Inspektion
erfolgt schreibgeschützt. Abbruch und Abgleich erfordern Administratorrechte sowie genau die Revision, die
inspiziert wurde. Eine veraltete Revision schlägt fehl, ohne automatisch eine neuere abzurufen und die Aktion
zu wiederholen.

`reconcile` beobachtet dieselbe Ausführung; es wiederholt niemals einen Dump oder eine Wiederherstellung.
`cancel` fordert den Eigentümer auf, diesen Versuch zu stoppen, und wartet auf dessen zeitlich begrenzte Bestätigung.
Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass die gestoppte
Ausführung bestätigt wurde, nicht dass ein Archiv erstellt wurde. Ein unvollendetes oder unbekanntes Ergebnis
liefert einen Exit-Code ungleich null sowie `BACKUP_OUTCOME_UNCONFIRMED` mit der vollständigen Quittung im JSON-Fehler.
Ein nicht geprüfter Versuch behält seinen Ressourcenanspruch. Keiner der beiden Befehle stuft ein unvollständiges
Archiv hoch oder erfindet eine Container-ID, wenn deren Erstellung nicht bestätigt wurde.

In einem mit `982499fb` erstellten Backend trägt eine abgelaufene Datenbankübertragung den Code
`BACKUP_DEADLINE_EXCEEDED`. Lesen Sie dessen `state`, bevor Sie handeln. Eine Quittung mit `failed` bestätigt,
dass die Ausführung beendet wurde. Eine Quittung mit `unknown` bedeutet, dass die Frist abgelaufen ist und die
Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft die Quittung mit der Daemon-Diagnose samt
Übertragungsphase und Archiv-Byteanzahl. Bei älteren Builds suchen Sie den passenden geplanten Durchlauf oder
Daemon-Fehler heraus, wenn eine Quittung nur `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup prüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Executor-Abgleich das Ergebnis eines Datenbank-Backups
nicht feststellen kann, kann ein Administrator mit `omnitron backup acknowledge` ein neues Backup
zulassen, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl speichert den authentifizierten Akteur, die Begründung, den Zeitstempel und die geprüfte Revision
in der ursprünglichen Quittung. Ihr Zustand bleibt `unknown`; es liegen weder ein Abschlussnachweis noch ein
zertifiziertes Archiv vor. Vorhandene Archive und nicht aufgelöste Staging-Dateien bleiben unberührt. Die alte
Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf die Datenbank beanspruchen,
während Wiederherstellung und andere Einwirkungen auf diese Ressource blockiert bleiben, bis der native Abgleich
bestätigt, dass die alte Ausführung gestoppt wurde oder nicht mehr vorhanden ist. Der Controller lehnt die Prüfung
ab, solange er den Versuch noch besitzt oder eine Runtime-Übergabe vorbereitet. `backup operations` zeigt
geprüfte unbekannte Versuche weiterhin an.

Ein Exit-Code von null bestätigt nur, dass die Prüfung festgeschrieben wurde. Prüfen Sie nach einer
unterbrochenen Antwort die ursprüngliche Quittung, anstatt die Entscheidung mit einer neueren Revision zu
wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen bei.

Bei einem Controller aus der Zeit vor diesem RPC nutzt `--offline` dasselbe Vorgangsjournal.
Es setzt voraus, dass alle verwalteten Dienste über den regulären Lebenszyklus gestoppt wurden, der aufgezeichnete
Eigentümer sauber heruntergefahren wurde samt nativem Prozessnachweis vorliegt und eine ausgewählte Runtime die
Backup-Prüfung unterstützt. Der Befehl stoppt Dienste **nicht** selbst. Bereiten Sie vor diesem Pfad das
Wartungsfenster und ein Rollback vor; der reguläre Online-Befehl erfordert auf einem fähigen Controller kein
Herunterfahren.

Sobald eine Prüfung erfasst wurde, lehnen Runtime-Auswahl, Backend-Austausch und Wiederherstellung jeden
Controller ab, der deren Verlauf und Wiederherstellungsbeschränkung nicht bewahren kann. Ein Rollback muss
ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der Ausführungseigentümer auf ihre
vorherigen Versionen zurückgesetzt werden. Dies ist eine Zulassungsentscheidung, keine Reparatur der fehlenden
Ausführungsquittung.

Zeitpläne bleiben über Daemon-Neustarts hinweg erhalten; während der Daemon gestoppt ist, laufen sie nicht.
Aktive Erfassung, Wiederherstellung und geplante Aufbewahrung blockieren eine Backend-Übergabe. Die Vorbereitung
pausiert die Zulassung von Zeitplänen, und eine abgebrochene Übergabe aktiviert gespeicherte Zeitpläne wieder.

Omnitron 0.4.9 grenzt zudem explizite `OmnitronBackups.deleteBackup`-Vorgänge
ab. Das Entfernen von Archiven erfolgt asynchron, sodass das Löschen großer Dateien weder RPC noch
Heartbeats blockiert. Wiederherstellung und Löschung desselben Archivs werden serialisiert; unabhängige
Archive bleiben unabhängig. Eine Löschung wird erst bestätigt, nachdem sowohl die Dateien als auch der
Indexeintrag entfernt wurden. Prüfen Sie im Fehlerfall vor einem erneuten Versuch die gemeldete ID:
Dateien sind möglicherweise bereits nicht mehr vorhanden, während der Index eine unvollständige Bereinigung
festhält. Ein Auflisten schließt diese Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Listet Kubernetes-Pods auf |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaliert ein Deployment |

## Nodes (Infrastrukturmaschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische oder virtuelle Maschinen für Flottenoperationen und
Remote-Deployments. Anders als `remote daemons` sind Nodes SSH-Ziele, auf
denen ein Daemon laufen kann, aber nicht muss.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron node list` (Alias `ls`) | Registrierte Nodes und zuletzt beobachtete Konnektivität. `--json` gibt vollständige IDs in `data.nodes` zurück. |
| `omnitron node add ...` | Einen Node registrieren (siehe Flags unten) |
| `omnitron node update <id> ...` | Einen Node aktualisieren |
| `omnitron node remove <id>` (Alias `rm`) | Einen Node entfernen |
| `omnitron node check [id]` | Konnektivitätsprüfung (alle Nodes, falls nicht angegeben) |
| `omnitron node ssh-keys` | Verfügbare SSH-Schlüssel aus `~/.ssh/` auflisten |
| `omnitron node reconcile <node>` | Historische, nicht verifizierte Metriken prüfen; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Test-Vorfall](./observability.md#alert-drill) von einem registrierten Worker in die Warteschlange stellen und verifizieren. Erfordert Administratorrechte. |

Verwenden Sie `omnitron --json node list` für die Flottenautomatisierung. Jeder Node enthält seine vollständige ID, Endpoints, Runtime, Tags und den aktuellsten Status. Ein null-Status bedeutet, dass dem Controller noch keine Beobachtung vorliegt. Derselbe Befehl funktioniert auch bei älteren Controllern.

Browser- und CLI-Tooling, das rohe Node-Check-Ergebnisse interpretiert, kann
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` sowie die Typen `OmnitronCheck` /
`OmnitronFinding` aus `@omnitron-dev/omnitron/node-check` importieren. Es klassifiziert
jede Beobachtung in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
sodass SSH-Timeouts oder fehlerhafte Ausgaben niemals fälschlicherweise als `not-installed`
oder `not-running` interpretiert werden.

Für die Authentifizierung per SSH-Schlüssel speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird für einen Inline-Schlüssel **Keep stored key** angezeigt. Das Ändern von Host, Port oder SSH-Konto eines Nodes erfordert eine explizite Wahl der Zugangsdaten. Bestehende Inline-Schlüssel werden beim Start in den Vault verschoben. Ist der Vault nicht verfügbar, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten, und der Controller meldet die ausstehende Migration.

`node reconcile` arbeitet schreibgeschützt, sofern `--restore` nicht angegeben wird. Es vergleicht aufbewahrte
Quell-Samples mit PostgreSQL anhand des ursprünglichen Zeitstempels, Werts und normalisierter
Labels. Übereinstimmende Samples werden wiederverwendet; fehlende Samples werden über die
dauerhafte Speichertransaktion von Titan wiederhergestellt. Die Quelle akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ist standardmäßig `1` und akzeptiert `1..2000`; eine Seite enthält höchstens 256 Einträge
und 2 MiB. Die JSON-Ausgabe enthält Zähler, ungelöste Quellzeilen und ein `continuation`-Objekt.
Setzen Sie dessen `after`, `through` und `epoch` mit `--after`, `--through` und
`--epoch` fort. Nach einer fehlgeschlagenen Bestätigung versuchen Sie es erneut mit demselben Cursor. Das Wiederholen einer
abgeschlossenen Reparatur erzeugt keine neuen Samples.

Die Quelle muss das Reconciliation-Protokoll unterstützen. Ein älterer Node ohne
nicht verifizierte Einträge antwortet als No-op. Bei einem älteren Node mit Lücken bereiten Sie ein
kompatibles Update oder einen geprüften Wartungs-Worker vor; der Befehl führt nicht stillschweigend
SSH-Code aus. Siehe [Historischer Abgleich](./cluster.md#reconcile-historical-metric-receipts).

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
übermittelt das Passwort oder die Schlüssel-Passphrase, und **Strg+C** bricht ab, ohne den Node zu verändern.
Eine Pipe wird bis EOF gelesen; ein abschließendes LF/CRLF wird entfernt, während Leerzeichen erhalten bleiben.
Die Eingabe ist auf 64 KiB begrenzt. Secrets sind niemals Kommandozeilenargumente.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Bei `node update` gehört das Secret zur registrierten Authentifizierungsmethode des Nodes, sofern
`--ssh-auth` diese nicht ausdrücklich ändert. Daher erhält ein bestehender Node mit Schlüsselauthentifizierung eine
Schlüssel-Passphrase, ohne dass `--ssh-auth key` wiederholt werden muss.

## Webapp (Console-UI) {#webapp-console-ui}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron webapp build` | Das React- + Vite-Bundle bauen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt explizit den zu dieser Instanz gehörenden Container |
| `omnitron webapp stop` | Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Status und veröffentlichte Adresse des Containers auslesen |
| `omnitron webapp open` | Console öffnen und bei Bedarf vorübergehend starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 bietet einen einheitlichen Console-Lifecycle für CLI und Daemon. Start verwendet
den lokalen Administrator-Socket des ausführenden Daemons sowie dessen konfigurierte Ports und
Veröffentlichungsrichtlinie. Status und Stop prüfen Docker unabhängig, sodass ein ausgefallenes
Backend das Stoppen seiner Console nicht verhindert. Ein aktives, geprüftes Runtime-Update
reserviert Console-Änderungen, bis dessen Quittung einen Endzustand erreicht.
Diese lokalen Lifecycle-Operationen verwenden natives macOS-/Linux-Locking.

Alle fünf Befehle unterstützen das globale `--json`. Die Build-Ausgabe enthält `distPath` und
`durationMs`; die Subprozess-Ausgabe des Builders wird erfasst. Start meldet die beobachteten Werte
`running`, `healthy`, `port`, `url` und `autoStart`; Stop meldet `stopped` und
`autoStart`. Ist `autoStart` null, bedeutet dies, dass keine gespeicherte Daemon-Konfiguration zum
Aktualisieren vorhanden war. Open wartet auf den System-Browser-Launcher und meldet `browserOpened`
sowie, ob die Console zuerst gestartet wurde.

Lifecycle-Fehler unterscheiden zwischen `outcome: "not-started"` (zum Beispiel wenn der Daemon
fehlt), `"unknown"` (die Container-Operation ist fehlgeschlagen und hat möglicherweise Teiländerungen
vorgenommen) und `"applied"` (die Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt,
wie das Öffnen des System-Browsers, ist fehlgeschlagen). Ein „applied“-Ergebnis
ist kein Rollback. Prüfen Sie vor einem erneuten Versuch `omnitron --json webapp status`.


## Wissensdatenbank (MCP) {#knowledge-base-mcp}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron kb mcp` | MCP-Stdio-Server für KI-Assistenten starten |
| `omnitron kb index [--full]` | Wissensdatenbank neu indizieren (`--watch` wird in `v0.4.48` vom Parser akzeptiert, führt aber eine einmalige Neuindizierung durch und beendet sich dann) |
| `omnitron kb status` | Zustand und Statistiken des KB-Index |
| `omnitron kb query <question>` | Eine Abfrage gegen die KB testen |

## Exit-Codes {#exit-codes}

| Code | Bedeutung |
| ---- | --------- |
| `0`  | Erfolg |
| `1`  | Allgemeiner Fehler (Daemon nicht erreichbar, Autorisierungs-/RPC-Fehler, Konfigurationsfehler, fehlgeschlagenes Gate oder Blocker) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, `migrate verify`-Prüfsummenabweichung, nicht verfügbarer `OmnitronCluster` bei `cluster status` oder unvollständige Nachweise bei `stack diagnose` / `release status` |
| `130` | Durch `Ctrl+C` (`SIGINT`) unterbrochen |

In Kombination mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder
Agent-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — für jede skriptfähige Prüfung
  an jq weiterleiten.
- **`omnitron logs my-app -f --grep error`** — Follow-Ausgabe gezielt auf ein
  relevantes Muster eingrenzen.
- **`omnitron exec my-app users findById '"u_42"'`** — beachten Sie den
  in Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — zu prüfen, was bereits läuft,
  verhindert versehentliches doppeltes Starten.
- **`omnitron --json`** in Agent-Workflows — parsen Sie niemals die
  formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` baut und verifiziert Artefakte aus Projekt- und Runtime-Commits.
Siehe [Releases und Verifizierung](./releases.md) für Befehle zu Build, Attestierung,
Artifact-Store-Übertragung und Aufbewahrung.

Verwenden Sie `omnitron release status <project>`, um aktuelle Stack-Zustände, Node-Erreichbarkeit
und Anwendungsanzahlen neben den zuletzt protokollierten Deployments anzuzeigen.
`--json` liefert dieselben Nachweise. Exit `2` signalisiert eine unvollständige Antwort,
einschließlich einer nicht gemeldeten aktuellen Release-Identität; dies darf nicht als
„nichts deployed“ interpretiert werden. `release list` und `show` beschreiben Controller-Artefakte
und die Audit-Historie, erheben aber keinen Anspruch darauf, dass diese Artefakte aktuell laufen.

`omnitron release status <project> --inspect-installed` fügt eine explizite, schreibgeschützte
Prüfung der aufbewahrten Archive, des Bootstrap und des gemeldeten Framework-Builds jedes Stacks
hinzu. Dabei werden Anwendungen nicht neu gestartet und ihre Startnachweise nicht verändert. Archive-SHA-256
und Byte-Anzahl identifizieren jedes übereinstimmende Katalog-Release; Änderungen,
mehrdeutige Treffer und nicht verfügbare Node-Backends bleiben sichtbar. JSON legt diese
Ergebnisse in `installed` ab, getrennt von verifizierten Startquittungen und der Audit-Historie.
Ein übereinstimmender Bootstrap ist eine Teilprüfung, kein Nachweis für den gesamten installierten oder geladenen Code.
Der Vorgang steht Viewern zur Verfügung und ist durch Node-, Archiv- und Zeitlimits begrenzt.

## Zusätzliche Betriebsbefehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Konto-Tool des Projekts auf einem Remote-Stack aus. `--username` legt ein Konto an und speichert dessen generiertes Passwort im Vault; `--show` und `--census` inspizieren es. `--remove` erfordert die Konto-ID. Das Projekt stellt sein Rollenmodell und die Tool-Implementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Fragt standardmäßig die Gateway-Wartungssperre direkt ab (und unterscheidet Transport-, Datenkanal-, Befehls- und JSON-Fehler, ohne Container-Umgebungsvariablen auszulesen). `on --minutes 15` setzt eine zeitlich begrenzte Sperre und `off` gibt sie frei (und trennt gestoppte Gateways von fehlgeschlagenen Container-Inspektionen). Übergeben Sie `--user-hold <hex>` mit `--json` (wobei `--minutes` nicht zulässig ist, strikt gebunden an das ausgewählte Remote-Release des Stacks und den registrierten Empfänger) für geprüfte Benutzerpaar-Wartungsaktionen `review`, `hold`, `verify` und `release`. |
| `omnitron remote restart <alias> <app>` | Startet die benannte Anwendung auf einem registrierten Remote-Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Konto auf. Identische Importe verwenden den unveränderlichen Katalogeintrag wieder. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` reicht den Plan ein, nachdem sich jeder Node qualifiziert hat. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Übermittlung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan (einschließlich `Selection revision at preflight <N>` / `preflightSelectionRevision`) und das Ergebnis jedes Servers. Verwenden Sie `--wait`, um den Vorgang zu verfolgen. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Prüft ein unsicheres Ergebnis anhand aktueller Node-Nachweise (verwenden Sie `--superseded-by` beim Abgleich mit einem neueren versiegelten Commit). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Befehle für registrierte Linux-Systemauslieferung, Empfänger-Aufnahme/-Abschluss, Vorbereitungsversiegelung und passive Stage-Fence-Wiederherstellung. Siehe [Linux-Systemauslieferung](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Befehle für schreibgeschützte Linux-User-Manager-Registrierung, Paar-Auslieferung, Planbindung und einmalige residente Übergabe. Siehe [Linux-Systemauslieferung](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Bewahrt unveränderliche statische Asset-Pools über Releases hinweg auf einem Remote-Node oder lokal (`--local`) auf. Siehe [Unveränderliche statische Asset-Pools](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokaler Unix-Socket-Custodian-Workflow für die bilaterale Ed25519- + X25519-Genehmigung beibehaltener Legacy-Infrastrukturbindungen. Siehe [Beibehaltene Infrastrukturbindungen](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspiziert lokal installierte Agent-Studio-Provider-CLIs und die Adapter-Bereitschaft. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Verbindet einen lokalen Abonnement-Adapter mit einem Projekt-Workspace oder Planungsraum. Siehe [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Erstellt und installiert Omnitron auf registrierten Nodes. Beginnen Sie mit `--dry-run`; `--keep` steuert die aufbewahrten Versionen. Ein unsauberer Arbeitsbaum erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Generiert ein Vault-Secret, ohne dessen Wert auszugeben. `--bytes` akzeptiert 16–1024, Standard 32; `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generiert ein gepaartes RPC-Passwort und einen bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspiziert Remote-Host-Dienste, ohne sie zu verändern. Optionale wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel für Zugangsdaten werden abgelehnt. |
| `omnitron audit` | Listet Änderungen der Control Plane auf, beginnend mit den neuesten. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Setzen Sie eine Seite mit `--before-id <entry-id>` fort; kombinieren Sie die beiden Cursor-Optionen nicht. `--limit` akzeptiert 1–500, Standard 50. |

Kontobereinigungsmodi gehören zum Tool des Projekts: `--leftovers` führt eine
Bestandsaufnahme durch, `--leftovers rehearse` zeigt eine Vorschau der Entfernung in zurückgerollten Transaktionen,
und `--leftovers apply` fordert eine festgeschriebene Entfernung an. Prüfen Sie die Bestandsaufnahme und
die Projektrichtlinie, bevor Sie die Bereinigung anwenden.

Fleet-Plan-Belege legen die `backupOperations` jedes Ziels offen. CLI und Console
zeigen deren IDs, Revisionen und Ressourcen an, bevor der Plan angewendet wird. Abgeschlossene
Archive bleiben verfügbar. Ein beendeter Versuch erfordert keinen Abbruch; geänderte oder
neue aktive Versuche erfordern eine erneute Prüfung. Ein automatisches Rollback besitzt keine Berechtigung,
Backups abzubrechen, die nach der Planung gestartet wurden.

## Fleet-Wiederherstellung und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` fordert den ausgewählten Node auf, eine
Bundle-Aktivierung anhand ihres Belegs wiederherzustellen. Verwenden Sie den von der jeweiligen
Operation erzeugten Beleg; eine Wiederherstellung ist weder ein neues Release noch ein Befehl zum Bereitstellen beliebiger Dateien.

`omnitron infra ingress` verwaltet Host-eigenen Ingress unabhängig von Anwendungs-Stacks.
Manifestgesteuerte Operationen verwenden `expectedGeneration` für Compare-and-Swap-Prüfungen,
sodass ein veralteter Plan keinen neueren Eigentümerstatus überschreiben kann:

- `omnitron --json infra ingress configure <host.json>` — einmalige unveränderliche Host-Proxy-Einrichtung
- `omnitron --json infra ingress status` — konfigurierte und beobachtete Generationen, `ownerRevisions` und `recoveryPending` auslesen
- `omnitron --json infra ingress check <manifest.json>` — schreibgeschützte Zulassungsprüfung (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — unveränderliches Staging + echtes `nginx -t` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück)
- `omnitron --json infra ingress apply <manifest.json>` — atomare Symlink-Veröffentlichung + Loopback-Bestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — einen `(project, stack, app)`-Eigentümer entfernen
- `omnitron --json infra ingress restore <manifest.json>` — einen Eigentümer mithilfe von `fromGeneration`, `expectedGeneration` und `expectedOwnerRevision` zurücksetzen
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — eine initiale Sequence-1-Legacy-Origin-Übergabe zurücksetzen, bevor ein weiterer Mandant beitritt
- `omnitron --json infra ingress recover` — ein unterbrochenes Veröffentlichungs- oder Übernahme-Journal abgleichen

Siehe [Host-eigener öffentlicher Ingress](./infrastructure.md#host-owned-public-ingress) für Manifest-Schemas und Übernahmevoraussetzungen.

Bewahren Sie für ein kontrolliertes Wartungsfenster die Domains, TLS-Einstellungen und
reservierten Ports des Eigentümers und verwenden Sie `[{ "path": "/", "deny": 503 }]` für die Locations jeder Route.
Validieren und wenden Sie das Manifest an, bevor Sie dessen Dienste oder statische Mounts ändern. HTTPS gibt
`503`, `Retry-After: 60` und `Cache-Control: no-store` zurück; andere Eigentümer behalten ihre
Routen. Bewahren Sie die vorherige Generation und die Wartungs-Eigentümerrevision für
`infra ingress restore` auf. Geben Sie den Datenverkehr erst frei, nachdem private Bereitschaftsprüfungen bestanden wurden.
Das Wiederherstellen von Ingress ändert das Routing, nicht Anwendungsprozesse oder Daten. Der Wartungsmodus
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

Siehe [Console-Zugriff](./access.md) für Passworteingabe, Kontopaginierung und atomare Rollenänderungen. Siehe [SSH-Arbeitsbereich](./terminal.md) für unabhängig verifizierte Host-Pins, Sitzungseigentümerschaft und das Trennen mit `Ctrl+]`.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signiert die geprüfte Registrierung auf dem Offline-Inbetriebnahme-Host. Geben Sie `--key-file` und `--output` an, um die öffentliche signierte Registrierung zu schreiben. [Eigentümer-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effektive RPC-Berechtigungen vom laufenden Daemon |
| `omnitron access users` | Sicheres Kontoverzeichnis mit Fortsetzungs-Cursor |
| `omnitron access create` | Konto mit einem Passwort erstellen, das aus einer verborgenen Eingabeaufforderung oder stdin gelesen wird |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Sitzungswiderruf |
| `omnitron access revoke` | Sitzungen eines Kontos widerrufen |
| `omnitron node ssh-key` | Einen Host-Fingerabdruck inspizieren oder ihm explizit vertrauen |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Sitzungen auflisten, die diesem Aufrufer gehören |
| `omnitron terminal close` | Ein eigenes Terminal schließen |

## Datei-Arbeitsbereich {#file-workspace}

`omnitron files` nutzt denselben geprüften Console-Dateidienst. Zu den Befehlen gehören `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden eine beobachtete `--version`. Für ein einzelnes Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Siehe [Datei-Arbeitsbereich](./files.md) für Flags, Beispiele, Eigentümerschaft, Grenzwerte und Wiederherstellung.

Das Stack-Stop-/Status-JSON enthält eine dauerhafte `stopOperation` mit Bestätigung pro Node.
Eine verlorene Antwort gilt als unbestätigt, und die CLI wird mit einem Fehlercode beendet, bis jeder erforderliche Node
den Stopp bestätigt hat. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Wiederholungsversuche, bestehende Zuweisungsbindungen und Upgrade-Voraussetzungen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was die einzelnen Komponenten tun
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich tun
- [Dienste-Referenz](./services-reference.md) — die RPC-Oberfläche, die jeder
  CLI-Befehl anspricht
- [Console](./console.md) — das GUI-Äquivalent
