---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Schlagen Sie Befehle nach Aufgabe nach, prüfen Sie, was eine Überprüfung autorisiert, und finden Sie den passenden Operator-Leitfaden."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "c270553b3796797a"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist die zentrale Binärdatei. Verwaltungsbefehle nutzen Netron-RPC
über `~/.omnitron/daemon.sock`. Lokale Build-, Konfigurations- und Migrationsbefehle
werden im CLI-Prozess ausgeführt; Anwendungsmigrationen können ohne laufenden
Daemon ausgeführt werden.

Verwenden Sie `omnitron <group> <command> --help`, um die Optionen in Ihrer Installation zu prüfen. Diese Seite folgt der [Quellrevision im API-Index](../reference/api-index.mdx). Einige Befehle erfordern einen neueren Controller als den in einem veröffentlichten Paket.

## Einen laufenden Node prüfen {#check-a-running-node}

Beginnen Sie mit schreibgeschützten Prüfungen. Ersetzen Sie `edge` durch einen Namen aus der Liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Was Sie wissen möchten | Wo Sie nachsehen müssen |
| --- | --- |
| Welcher Code hat die Anfrage gesendet? | Die CLI-Version gehört zur Maschine, die den Befehl ausführt, selbst bei einer Remote-Anfrage. |
| Wurde der gesamte Node aktualisiert? | Vergleichen Sie das Paket und den Git-Commit in jeder Backend-, Owner- und Guardian-Zeile. Eine Backend-Übergabe kann die anderen Rollen auf einem früheren Build belassen. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung und die Owner-Epoche, bevor Sie den Prozesszustand interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse enthalten. Vergrößern Sie Ihr Terminal und lesen Sie die eingerückten Prozesszeilen für deren Namen, Zustände und PIDs. Ein Bindestrich bedeutet, dass für diese Zeile keine PID angegeben wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` für die Bestätigung von Integrität und Release. Ein Online-Prozess kann noch auf eine Abhängigkeit warten. |

Ältere Peers können eine Version oder Kindprozesse auslassen. Behandeln Sie `not reported` als fehlenden Nachweis. Für Automatisierungen fragen Sie `omnitron --json remote status edge` ab und prüfen Sie die zurückgegebenen Rollen und Anwendungsgenerationen.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage aus und geben Sie die Namen aus `omnitron stack list` ein. Dieser
Builder formatiert nur schreibgeschützte Befehle. Namen bleiben in Ihrem Browser.
Führen Sie den resultierenden Befehl selbst gegen den gewünschten Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie dann auf zwei gesunde Beobachtungen
derselben Prozesse. Ändern Sie `reports` und `dev` in Ihr Projekt und Ihren Stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Ein Ersatzprozess kann zwischen den Beobachtungen online gehen.
Die CLI prüft die Generation, die PID und die Neustartanzahl jedes Prozesses zusammen
mit den Release-, Start- und Infrastrukturnachweisen. Eine Änderung der Identität
startet ein neues Paar von Beobachtungen. Ein Timeout lässt den Stack unberührt.

Wenn eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management),
bevor Sie sich für einen Start entscheiden. Vergleichen Sie bei einer Remote-Übertragung den Vorgang
mit dem [Deployment-Protokoll](#trace-a-deployment). Sie können auch
[denselben Bereich in Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Umgebungsvariable                | Auswirkung                                              |
| ----------------------------------------- | ------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Maschinenlesbares JSON; unterdrückt Spinner und Styling |
| `--version`                               | CLI-Version ausgeben                                    |
| `--help`                                  | Befehlsspezifische Hilfe                                |

Befehle, die `--json` unterstützen, geben ein `{ "ok": true, "data": ... }`-Ergebnis
auf stdout zurück; Fehler verwenden `{ "ok": false, "error": ... }` auf stderr. Die Maschinenausgabe
ist ein expliziter Aktionsvertrag. Nicht unterstützte Befehle lehnen das Flag **vor
dem Laden oder Ausführen ihrer Aktion** mit Exit-Code `2`, dem Code
`JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"` ab; sie führen die Operation nicht erst aus,
um sich danach über deren Ausgabe zu beschweren. Dies gilt auch für
`OMNITRON_OUTPUT=json`, verschachtelte Befehle und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet
`JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Seine Operation wurde möglicherweise
abgeschlossen: Prüfen Sie den Zustand, bevor Sie es erneut versuchen. Endliche Befehle validieren ihre Ausgabe
und leeren stdout und stderr vor dem Beenden, sodass große Log-Exporte vollständig bleiben,
wenn sie per Pipe an einen anderen Prozess weitergeleitet werden. Prüfen Sie sowohl das JSON-Ergebnis als auch den Exit-Status.

## Befehlsindex {#command-index}

| Gruppe | Befehle |
| ------ | ------- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Austausch** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokale Runtime-Updates** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **OS-Überwachung** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Controller-Builds & -Releases** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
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
| **Flotte** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux-Systemauslieferung](./cluster.md#linux-system-delivery), [Gateway-Staging](./releases.md#prepare-gateway) |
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

## Topologie-Workspace {#topology-workspace}

`omnitron topology refresh <project> [stack]` erfasst explizit Bootstrap-Abhängigkeitsdeklarationen
in einer privaten SQLite-Datenbank, ohne Anwendungen zu starten. Der Befehl erfordert Admin-Rechte,
verwendet begrenzte separate Leseprozesse und gibt Fehler pro Anwendung zurück, während
die letzten erfolgreichen Metadaten beibehalten werden. Graph-Lesezugriffe bleiben für Viewer verfügbar.
Führen Sie nach Anwendungs- oder Abhängigkeits-Rebuilds eine Aktualisierung durch; prüfen Sie Quell-/Erfassungszeiten
und Abdeckungswarnungen mit `project topology` oder `topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um die
Deklarationen eines vorbereiteten Kandidaten für einen unabhängig verwalteten lokalen Stack zu lesen.
Der Administrator kann sie erfassen, während das vorherige Release läuft. Siehe
[lokale Release-Vorbereitung](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` vergleicht die deklarierte
`capacity`-Richtlinie des Stacks mit den konfigurierten, bereiten und geplanten Replikaten und
übernimmt zulässige Ergänzungen optional in den Topologie-Entwurf.

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte und beobachtete
Platzierung aus. `export` schreibt portables JSON; `draft <project> <stack> <file>` speichert einen
revisionsgeschützten Entwurf; `plan` validiert ihn; `apply <project> <stack> <plan-id>`
akzeptiert dieses Ziel. Die Übernahme ändert weder die ausführbare Konfiguration noch führt sie eine
Migration aus. Siehe [Topologie-Überprüfung, Berechtigungen und Limits](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig `omnitron.migrations.ts`.
`--config` wählt eine Konfiguration aus; `--daemon` wählt explizit die
Daemon-Datenbank aus. `up --dry-run` zeigt eine Vorschau an, `up --to NAME` wählt ein Präfix aus und
`down --steps N` setzt ein Suffix zurück. `verify` beendet sich mit Code 2, wenn die Integrität
unbekannt ist oder nicht übereinstimmt. Direktes `up` und `down` erfordern eine eigenständige Installation. Für eine Schemaänderung an einem geclusterten Controller verwenden Sie den überprüften Backend-Schema-Workflow. Siehe [Migrationskonfiguration und Wiederherstellung](./migrations.md).

## Backend-Austausch {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon eine residente Ausführung
unterstützt. `backend upgrade <sealed-dist> [--from-check <file>] --check` validiert einen Kandidaten und
das Rollback-Artefakt. Ohne `--check` ersetzt der Befehl ausschließlich ein Backend im Resident-Modus.
`backend abort <checkpoint>` bricht die Vorbereitung vor der Stilllegung ab;
`backend recover <checkpoint>` verweigert die Verdrängung eines unbeteiligten aktiven Backends; der Befehl kann einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde.
Übergeben Sie `--check` (`omnitron --json backend recover <checkpoint> --check`) für eine
schreibgeschützte Inspektion einer unterbrochenen Aktivierung, während die öffentliche Backend-API
nicht verfügbar ist; `--check` erteilt niemals Kontrolle, schreibt keine Belege (Receipts) und startet kein Backend.
Die Ausführung einer geprüften Wiederherstellung (`--review <sha256>`) erfordert einen expliziten Modus:
`--certified-source` (kein Checkpoint; für eine verwaltete macOS-Benutzerinstallation, deren
wiederhergestellte vorbereitete Quelle ein Ready-Zertifikat veröffentlicht hat und dann unter einer
`unconfirmed`-Sperre beendet wurde), `--current-state` (kein Checkpoint) oder
`--certified-candidate` (erfordert sowohl einen positionalen `<checkpoint>` als auch
entweder `--check` oder `--review <sha256>`). Die Übergabe von `--review` mit einem bloßen
positionalen `<checkpoint>` ohne `--certified-candidate` wird abgelehnt, damit eine
Inspektion nicht versehentlich eine Wiederherstellung auslöst.

`omnitron backend install <sealed-runtime>` kopiert ein verifiziertes Release ohne Aktivierung in den dauerhaften Speicher. `omnitron backend installation [--recovery] --json` meldet dessen Startauswahl, eine unvollständige Aktivierung sowie (mit `--recovery`) Wiederherstellungsdatensätze. `omnitron backend select <sha256>` wählt ein installiertes Release nur dann aus, wenn Backend und Execution Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dieser Befehl bestätigt die Auswahl nach Erreichen der Bereitschaft und bewahrt das Rollback auf. Der stabile Launcher befindet sich unter `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI und behält dabei den separaten Verwaltungs-Bootstrap für die Wiederherstellung bei. Wenn ein vorheriges Update den Launcher auf einem älteren Release belassen hat, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dadurch wird die ausgewählte installierte Runtime verifiziert und der Launcher unter der Installationssperre atomar aktualisiert. Es wird kein anderes Backend ausgewählt, keine Dienste oder Anwendungen werden neu gestartet, und eine unvollständige Aktivierung wird abgelehnt. Routinemäßige Hilfe- und Versionsaufrufe lesen die private Auswahl, ohne die vollständige Zulassungsprüfung des Backend-Artefakts zu wiederholen; Backend-Starts und -Übergänge verifizieren weiterhin die vollständige versiegelte Runtime.

Bevor Sie einen Owner-Neustart planen, installieren Sie den Kandidaten und führen Sie anschließend dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check
```

Das Ergebnis identifiziert das aktuelle und das vorgeschlagene Release sowie den Migrationsumfang;
das JSON meldet außerdem `directPairRestartProtocol: 1`, wenn ein direkter kalter A→C-Austausch
unterstützt wird, sowie `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) für über User-Service-Controller verwaltete Apps, die
vor einem Owner-Wechsel eine erneute Auslieferung oder Belegprüfung benötigen. Sie können diese Prüfung durchführen, während Anwendungen online sind. Die Auswahl wiederholt die Prüfungen unter der Installationssperre, nachdem Backend und Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht seine vollständige SQLite-Migrationsregistrierung in beiden Releases. Controller, eingebundene Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Registrierungen. Geänderte Worker-Migrationen erfordern einen separaten Datenübergang. Eine erfolgreiche Prüfung für die kalte Auswahl begründet keine Live-Owner-Kompatibilität. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Die Prüfung für ein warmes Backend erfordert `backendHandoffReviewProtocol: 1` auf Controller
und Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften
Controller, den Konfigurations-Digest und die genauen Backup-Versuche. Die Anwendung kann
ausschließlich diese eigenen Versuche über deren Journal-Revisionen abbrechen. Der Kandidat
validiert weiterhin den eingefrorenen Checkpoint vor der Stilllegung; die Prüfung veröffentlicht kein
Wiederherstellungszertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang.
Ein eigenständiges Upgrade führt in diesem Befehl eine neue Zulassungsprüfung durch; ein separates `--check`
ist eine Inspektion, keine dauerhafte Freigabe. Fleet- und Local-Sync-Pläne behalten ihre
geprüfte Autorität über Aufrufe hinweg bei.

Für unterstützte unabhängige Dienste zeichnet `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan> [--check]` validiert ihn oder wendet ihn an bzw. setzt ihn fort, während der Execution Owner und die Anwendungsprozesse erhalten bleiben. Das bestehende Backend-Release wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank und speichert einen Plan für explizit geprüfte kompatible Erweiterungen. `omnitron backend schema apply <plan>` wendet ihn unter der gemeinsamen Migrationssperre an oder setzt ihn fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie die exakte Datenbankhistorie. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder Rollback zwischen seinen beiden versiegelten Releases. Legacy-Brücken, geänderte Definitionen, fremde Datenbanken und lokale Node-Schema-Übergänge werden abgelehnt.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine kalte Auswahl nach einer bereits angewendeten Master-Erweiterung zu. Der Befehl prüft den privaten veröffentlichten Beleg, die ursprünglichen versiegelten Releases, die tatsächliche Datenbank und die vollständige Migrationshistorie. Ein späterer Kandidat muss exakt denselben Master- und Node-Migrationsbaum aufweisen wie das Ziel des Plans. Der Befehl inspiziert lediglich die Datenbank; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Die eigentliche Auswahl erfordert weiterhin ein gestopptes Backend und einen gestoppten Owner. `--check` führt zudem die reguläre Infrastrukturprüfung durch und kann ablehnen, solange ein anderer Vorgang ungeklärt bleibt.

Verwenden Sie die CLI des Kandidaten für `backend upgrade --check`. Der Befehl prüft die deklarierten Lifecycle-Verträge des Owners vor dem Entleeren (Drain) oder Delegieren; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, wenn das Backend diese meldet.

### Wiederherstellung nach einem Absturz des Execution Owners {#recover-after-an-execution-owner-crash}

Ein unsauberes Beenden des Owners kann Anwendungsprozesse aktiv belassen. Ein neuer Owner kann
deren native Prozess-Handles nicht übernehmen, und der reguläre Start verweigert einen unsauberen
Beleg aus demselben Boot-Vorgang. Sichern Sie die Absturzbelege und bereiten Sie ein node-spezifisches
Drain und Rollback vor, bevor Sie überlebende Anwendungen stoppen.

Unter macOS mit launchd oder Linux mit systemd-Systemdiensten versiegelt
`omnitron backend owner-reconcile prepare <worker-pids>` einen privaten
Wiederherstellungsplan. Geben Sie jede
vor dem Absturz aufgezeichnete Anwendungs-, Worker- und Nachfolge-PID als kommagetrennte
Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslebensdauern, den Host-Boot,
konfigurierte Dienste, das Controller-Journal und den unsauberen Owner-Beleg. Linux
zeichnet außerdem die konfigurierten cgroups auf; macOS erfasst die launchd-Domain, die native
Boot-Sitzung, beobachtete Nachfolgeprozesse und deren beibehaltene Prozessgruppen. Der Befehl
schreibt ausschließlich private Plan-/Siegeldatensätze; er öffnet kein SQLite, stoppt keine Dienste und
sendet keine Signale an Anwendungen. Geänderte oder unversiegelte Legacy-Pläne erfordern eine erneute Vorbereitung.

Nach dem separat genehmigten Drain erfordert `omnitron backend owner-reconcile acknowledge
<absolute-plan>`, dass die alten Owner-Identitäten beendet sind, beide konfigurierten
Dienste gestoppt sind, beobachtete Eigentümergruppen leer sind, jede aufgezeichnete Lebensdauer erloschen ist
und keine Execution-Sockets im Kernel vorhanden sind. Unbekannte oder unvollständige Beobachtungen sowie eine
geänderte Konfiguration, ein geändertes Journal, eine geänderte Boot-Sitzung oder ein geänderter Plan verweigern die Wiederherstellung. Nur ein nachweislich
veralteter Owner-Socket darf entfernt werden. Der ursprüngliche unsaubere Beleg wird archiviert; er wird
niemals geändert, um ein sauberes Herunterfahren vorzutäuschen.

Unter macOS deckt dieser Nachweis die angegebenen Identitäten, beobachteten Nachfolgeprozesse und
beibehaltenen Prozessgruppen ab. Reguläre launchd-Benutzer verfügen über keine cgroup-äquivalente
Isolation: Ein bereits abgekoppelter und neu zugeordneter (reparented) Prozess, der nie in dieser
Kohorte aufgezeichnet wurde, lässt sich nicht zuverlässig ermitteln. Beziehen Sie unabhängig aufgezeichnete Nachfolgeprozesse ein
und prüfen Sie das Drain; werten Sie eine leere Suche nach Prozessnamen nicht als Beleg.
Native Beobachtungen über `ps`, `launchctl`, `sysctl` und `lsof` müssen allesamt erfolgreich sein.

Der macOS-Boot-Fence verwendet `kern.bootsessionuuid`, gemeinsam mit der Inspektion der
Prozesslebensdauer. Historischer `kern.boottime`-Text kann driften, während derselbe Kernel
weiterläuft; ein geänderter Zeitstempel beweist niemals einen Neustart. Ein unsauberer Legacy-Beleg erfordert
einen expliziten Abgleich, selbst wenn sein Text abweicht. Ein neuer Plan bindet die aktuelle
UUID und bewahrt dabei den vollständigen ursprünglichen Beleg sowie dessen Hash. Alte Pläne auf Basis von
Boot-Zeit-Text müssen neu vorbereitet werden. Tatsächlich saubere Legacy-Belege bleiben für den
normalen Start zulässig. Veraltete oder fehlerhaft formatierte Log-Writer-Identitäten bleiben
unbestätigt, solange ihre PID aktiv ist; Diagnosen erläutern die Ungewissheit, und die
Wiederherstellung wird erst fortgesetzt, nachdem die Beendigung auf nativer Ebene festgestellt wurde.

Ein kompatibler Ersatz-Owner konsumiert die Bestätigung einmalig unter einer Kernel-Sperre,
bevor Anwendungen gestartet werden. Linux verwendet `flock`; macOS verwendet sein natives
`lockf`. Node behält den gesperrten Dateideskriptor nach Beendigung des Helfers bei; der Tod des Prozesses
gibt ihn frei, ohne eine Lock-Datei zu löschen oder einer veralteten PID zu vertrauen. Ein dauerhafter
Verbrauchsdatensatz verhindert zudem ein erneutes Abspielen (Replay), wenn die endgültige Veröffentlichung der Bestätigung fehlschlägt.
Diese privaten Datensätze schützen vor versehentlichen Race Conditions und unterbrochenen Wiederherstellungen;
sie stellen keine Attestierungen gegenüber einem anderen Prozess mit derselben Dateisystem-UID dar.

Ein fehlgeschlagener Start erfordert einen neuen Plan und neue native Nachweise. Eine ältere Runtime
ohne diesen Wiederherstellungsvertrag kann erst wiederhergestellt werden, nachdem ein Ersatz
ein tatsächlich sauberes Herunterfahren abgeschlossen hat. Versprechen Sie kein bedingungsloses
Rollback auf alte Binaries nach einem weiteren Owner-Absturz. Eine automatische Übernahme verwaister Prozesse ist nicht
implementiert.

Siehe [Anforderungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` ist für die Verifizierung nativer Artefakte zuständig. `omnitron runtime update` steuert einen geprüften Übergang der lokalen Supervision, der Console und der erfassten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Versiegelte Dateien, Links, Ausführungsbits und Host-Kompatibilität verifizieren, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Den verifizierten Kandidaten installieren und die aktuelle Installation, Stack-Auswahl, Infrastruktur sowie den Wiederherstellungsplan erfassen |
| `omnitron runtime update apply <digest>` | Genau diesen SHA-256-Plan erneut prüfen und einmalig anwenden |
| `omnitron runtime update status [digest]` | Den dauerhaften Beleg offline auslesen. Die Angabe eines Digests prüft zudem den installierten Kandidaten. |
| `omnitron runtime update reconcile <digest>` | Einen vollständig beobachteten aktiven Kandidaten übernehmen, ohne einen Vorgang zu stoppen, zu starten oder erneut auszuführen |
| `omnitron runtime update recover <digest>` | Eine unterbrochene Zulassung vor dem Herunterfahren freigeben oder die vorherige Installation nach einem Prozesswechsel wiederherstellen und prüfen |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Anwendungen, die nach einem Runtime-Update zurückgestellt wurden, anhand des erfassten Plan-Digests in der Vorschau anzeigen oder fortsetzen |
| `omnitron runtime update reserve` | Den Kandidaten-Console-Container vorab allokieren, ohne laufende Dienste zu stoppen |
| `omnitron runtime update discard` | Eine nicht genutzte Console-Container-Reservierung freigeben, die von dieser Instanz erfasst wurde |

Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` zeilenweise getrennte Fortschrittsereignisse auf stderr auszugeben. Bei unverändertem Entwicklungsumfang in einem sauberen Omnitron-Checkout prüft `pnpm exec xec update local-auto --status` den aktuellen Beleg, und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` zeigt den nächsten qualifizierten Commit in der Vorschau an oder wendet ihn über `local-sync` an (wobei die verifizierte installierte Runtime und der passende vorbereitete Plan aus einem vorherigen `--dry-run` wiederverwendet werden, sofern sich nichts geändert hat). Setzen Sie `OMNITRON_DEV_BUILD_ENV`, um zusätzliche Compiler-Umgebungsvariablen für wiederverwendbare lokale Builds freizugeben.

Führen Sie während eines lokalen Updates `omnitron runtime update status` aus, um den Fortschritt abzurufen.
Agents können `omnitron --json runtime update status --journal` verwenden,
um den Beleg selbst dann auszulesen, wenn der Daemon gestoppt oder der Kandidat nicht verfügbar ist.
`receipt.phaseEnteredAt` erfasst den Zeitpunkt, zu dem der Updater jede Phase erstmals betreten hat.
Für einen verifizierten Pfad zur ausführbaren Datei fordern Sie `omnitron --json runtime update status <digest>` an.

Führen Sie Xec aus einem sauberen Omnitron-Checkout aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Prüfen Sie vor der Anwendung den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Einschränkungen bei der Wiederherstellung. `pnpm exec xec update local-sync --review <digest>` führt den Übergang durch und startet die aufgeführten Anwendungen gegebenenfalls neu. Prüfen Sie nach einer unterbrochenen Antwort `pnpm exec xec update local-sync --status`; wiederholen Sie keinen unsicheren Vorgang. Wenn der Kandidat bereits den geprüften Zustand ausliefert, verwenden Sie `pnpm exec xec update local-sync --review <digest> --reconcile`. Die Wiederherstellung erfolgt mit `pnpm exec xec update local-sync --review <digest> --rollback`. Das Cache-Verzeichnis muss für den aktuellen Benutzer privat sein. Xec verwendet eine verifizierte Runtime für denselben Commit und nativen Node-Producer wieder; ein geänderter Checkout erfordert eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es außerdem den abgeschlossenen lokalen Release-Build für genau diesen Commit, diese Plattform, diese Architektur und diese Node-Version. Die Bytes werden vor der Verwendung lokal verifiziert, ohne einen weiteren Build, eine Archivkopie oder eine CI-Anfrage. Ein ungültiges ausgewähltes Artefakt schlägt bei der Verifizierung fehl, statt stillschweigend auf einen anderen Build zurückzufallen. Die Vorbereitung aktiviert die Runtime nicht.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen Dateisystem-Nachweis ihres verifizierten Ziels bei. Bei der Wiederverwendung werden Identität, Berechtigungen, Eigentümerschaft und Änderungszeit jedes Eintrags geprüft, ohne dieselben Inhalte erneut einzulesen. Eine geänderte Datei, ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig; das Wiederherstellen der alten Bytes kann ihn nicht wiederbeleben. Ein neuer Prozess oder eine separate Kopie verifiziert unabhängig. Ein serialisierter Pfad und ein SHA-256 berechtigen niemals dazu, die Verifizierung zu überspringen.

Beim Packaging werden bis zu vier unabhängige Pakete gemeinsam kopiert. Bei der Installation werden bis zu 16 reguläre Dateien gemeinsam auf den Datenträger geschrieben (Flush), gefolgt von den Verzeichnissen nach ihren untergeordneten Einträgen. Jede Phase wartet auf ihre zugelassenen E/A-Operationen, bevor ein Fehler zurückgegeben wird, und die Installation wird erst nach erfolgreicher Verifizierung und Dauerhaftigkeit veröffentlicht. Diese Grenzen reduzieren serielle Arbeit, ohne die Zulassungsregeln für Backups, den Live-Zustand oder Rollbacks zu verändern.

In Omnitron-Repository-Builds, die `1ffcb13c` enthalten, gibt `local-stage` den Installationsbeleg zurück, sobald die versiegelte Runtime installiert ist. `local-sync` gibt den vorbereiteten Plan zur Prüfung zurück. Ein separater Prozess gibt das temporäre Build-Verzeichnis wieder frei. Behalten Sie dasselbe `OMNITRON_DEV_CACHE` bei, wenn Sie die Bereinigung prüfen.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jeden registrierten Workspace, seinen letzten Entfernungsversuch und etwaige Fehler anzuzeigen, oder `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`, um nicht referenzierte installierte Runtimes unter `$OMNITRON_HOME/runtime/releases/` zu prüfen und auszumustern (wobei die 5 neuesten Versionen, kürzlich geänderte Verzeichnisbäume sowie aktive, Rollback- und Docker-Referenzen geschützt bleiben). Führen Sie nach einer Unterbrechung `pnpm exec xec update local-cleanup` aus, um fortzufahren. Saubere lokale Commits verwenden einen verifizierten eingefrorenen `node_modules`-Baum unter `.runtime-build.lock` wieder, und Build-Speicherplatzprüfungen erkennen macOS-Disk-Image-Trägervolumes automatisch (erhöhen Sie die Kapazitätsuntergrenze von 1/64, begrenzt auf 1–8 GiB, mit `OMNITRON_DEV_CACHE_RESERVE_MIB`). Zu den unterstützenden Xec-Update-Unterbefehlen gehören außerdem `xec update revalidate`, `xec update reattest`, `xec update deploy` (unterstützt sowohl Linux-systemd- als auch User-Manager-Richtlinien vom Typ `kind: 'user'`), `xec update host-auto`, `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--dry-run] [--review <digest>]` (zieht einen veralteten `pending: 'prepare'`-Journal-Eintrag nach einer akzeptierten Direktinstallation zurück; niemals ein unsicheres Apply), `xec update fetch <commit> ... --baseline-catalog <file>` (trennt Archiv-Downloads von Reader-Locks) und `xec host-operator <commit> ... --user-pair` (registriert ein verifiziertes User-Manager-Archiv unter `$OMNITRON_HOME/user-pair-operators/<review>`). Der Worker prüft vor dem Entfernen die Identität des Verzeichnisses und das Build-Lock. Die installierte Runtime und der Update-Beleg bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung erfolgt in Bezug auf laufende Vorgänge schreibgeschützt. Ihr Plan benennt genau die lokal eigenen Backup-Versuche, die beim Anwenden des Updates abgebrochen werden dürfen. Wiederherstellungen, unbekannte Ergebnisse und Vorgänge ohne bestätigte lokale Eigentümerschaft blockieren weiterhin die Zulassung; sie werden niemals als erfolgreicher Abbruch gewertet.

Der Integritätszustand der vorbereiteten Anwendung bleibt bis zur abschließenden Verifizierung das Mindestniveau für die Abnahme. Bei `apply` wird ein schlechterer Zustand vor der Zulassung oder vor Prozessänderungen abgelehnt; der geprüfte Plan wird nicht durch eine schwächere Ausgangsbasis ersetzt. Eine Verbesserung allein erhält den Digest. Andere Änderungen, einschließlich Anwendungsgeneration, Konfiguration, Rollen und Infrastruktur, erfordern weiterhin die bestehenden Prüfungen. Kaltstart-Infrastrukturvorschauen validieren beibehaltene Projekt-Checkout-Gateway-Generationen und kennzeichnen Ablehnungen mit typisierten `issue`-Codes (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `peer-unverified`, `peer-unhealthy`), sodass ein fehlerhafter oder nicht verifizierter Peer-Dienst getrennt vom Gateway selbst gemeldet wird. Dadurch wird eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe [Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest. Beim Vergleich seiner Neustart-Absicht werden lediglich die `loadedAt`-Zeitstempel des Projekts ausgenommen, sodass ein erneutes Laden identischer Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung, Release-Auswahl sowie Eigentümer- und Inventaridentitäten bleiben gebunden.

Die abschließende Abnahme beobachtet Rollen, Anwendungen, Zustand, Source-Watches, beibehaltene Startdefinitionen, die Console und native Container innerhalb einer einheitlichen Frist von 15 Minuten. Eine explizit ausstehende Start- oder Bereitschaftsbeobachtung kann sich innerhalb dieses Zeitbudgets stabilisieren. Eine geänderte Absicht oder fremde Eigentümerschaft führt sofort zur Ablehnung. Ein verlorener Lesevorgang oder eine abgelaufene Beobachtung protokolliert `recovery-required`, ohne einen möglicherweise gesunden Kandidaten automatisch auszumustern. Prüfen Sie den Beleg und gleichen Sie den vollständigen aktiven Zustand ab, oder fordern Sie eine Wiederherstellung an; keiner der beiden Vorgänge wiederholt einen unsicheren Start.

Eine mit `af43c7e3` erstellte CLI meldet das abgelaufene Zeitbudget in `details.timeoutMs`. Wenn ein Subsystem eine ausstehende Beobachtung geliefert hat, benennt `details.lastObservation` deren Phase, den Grund und jede gemeldete PID. Derselbe Grund erscheint in `receipt.error`, wenn Sie das Update offline prüfen. Eine `console`-Beobachtung kann eine ausstehende Console-Veröffentlichung identifizieren. Eine `applications`-Beobachtung kann die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Das Anwenden des geprüften Digests protokolliert zunächst `draining`. In Builds, die `d52ccdde` enthalten, allokiert ein Plan mit `consolePublication` den neuen nginx-Container, während die aktuelle Console und die Anwendungen noch Anfragen bedienen. Seine native ID, der Port, die Konfiguration und der eingehängte Build müssen mit dem Plan übereinstimmen. Der Beleg erfasst Beginn und Ende der Allokation in `consoleAllocation.target`. Sobald die alte Console ihre Adresse freigibt, startet der Controller genau diesen Container und liest seinen Build-Stempel über HTTP aus. Eine verlorene Docker-Antwort wird anhand der erfassten ID abgeglichen.

Auf einer macOS-Instanz mit `d52ccdde` kann launchd das Beenden des Dienstes abschließen, während sein ursprünglicher nginx-Container noch den Namen und Port der Console besitzt. In diesem Fall meldet das Update `The canonical Console belongs to another allocation` und hält den Anwendungsstart an. Derselbe Fehler kann auf diesem Build die Wiederherstellung blockieren. Prüfen Sie die ursprüngliche ID in `plan.consolePublication.containerId`, den Allokationsbeleg und den über HTTP ausgelieferten Build, bevor Sie eine betreiberunterstützte Wiederherstellung einplanen. Bewahren Sie den vorhandenen Container und seine Konfiguration auf, bis die ausliefernde Identität eindeutig festgestellt wurde.

Der mit `d1068168` erstellte Koordinator überprüft nach dem überwachten Herunterfahren, welcher Container den öffentlichen Namen hält. Er gibt den geprüften Vorgänger anhand seiner vollständigen Docker-ID frei, bevor er den ausgewählten Controller startet. Wenn Docker die Antwort verliert, erkennt die Wiederherstellung diese ID anhand desselben Stilllegungsbelegs. Ein anderer Container unter dem öffentlichen Namen blockiert den Vorgang. Die erneute Prüfung einer bereiten Zuweisung behält den Zeitpunkt bei, zu dem sie erstmals bereit wurde.

Bei der Zulassung pausiert der Controller neue Backups und kann die im Plan aufgeführten unvollendeten Versuche abbrechen. Ein bereits abgeschlossener Versuch wird erkannt, ohne ihn erneut abzuspielen. Der Controller erfordert dann ein frisches Wiederherstellungszertifikat und eine unveränderte Neustart-Absicht, bevor er einen Prozess stoppt. Ein neuer Backup-Versuch oder eine geänderte aktive Revision erfordert eine erneute Prüfung. Der aktive Controller kündigt `runtimeRestartAdmissionProtocol: 1` für diesen Zulassungsvertrag an.

Die Pause überdauert einen Backend-Austausch: Der neue Controller liest denselben nativen Update-Beleg, bevor er Zeitpläne wiederherstellt und Backup-Auswirkungen zulässt. Gespeicherte Zeitpläne laufen weiter, nachdem `accepted`, `rolled-back` oder `aborted` persistiert wurde, selbst wenn die CLI-Antwort verloren gegangen ist. Während der Sperre prüft ein einzelner bereichsbezogener Observer den Beleg nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und überschreibt niemals die Zeitpläne des Operators. `omnitron backup schedules` meldet die Pause; sein JSON-Feld `admission` enthält den Update-Digest bzw. die Update-Phase oder einen `unconfirmed`-Grund, falls der Nachweis fehlt oder ungültig ist.

Schlägt die Zulassung vor dem Herunterfahren fehl, hebt das Update seine eigene Pause auf und protokolliert `aborted`; die Anwendungen laufen ohne Rollback-Neustart weiter. Eine verlorene Freigabebestätigung hinterlässt `draining` im Beleg. Die Wiederherstellung dieser Phase gibt lediglich die Zulassung desselben Plans frei, ohne Anwendungen zu stoppen oder wiederherzustellen. `omnitron backend status` meldet weiterhin alle Aktivitäten und Wiederherstellungsblocker.

Das Rollback-Backend muss ebenfalls den geprüften Stack-Start unterstützen, es sei denn, jeder Stack verfügt bereits über exakt die gespeicherte Prüfung zur Infrastrukturerhaltung. Die Installation eines neuen Kandidaten fügt diese Fähigkeit nicht zur vorherigen Runtime hinzu. Prüfen Sie bei einer älteren Installation zunächst einen reinen Backend-Übergang mit `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Nachdem dieser Übergang geprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor. Der reine Backend-Schritt erhält den Owner und die Anwendungen; der nachfolgende lokale Plan deckt deren Neustart ab und behält das aktualisierte Backend für ein Owner-Rollback bei. Weitere Informationen zum Umfang und Wiederherstellungsvertrag finden Sie unter [Backend-Übergabe](./backend-handoff.md).

Programmatische Prüfer importieren `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` oder `runtimeDigestRecord` aus `@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` gibt eine `assertUnchanged()`-Prüfung für einen verifizierten Dateisystem-Snapshot (`RuntimeArtifact`) zurück. Ein geänderter Snapshot macht den Nachweis ungültig; er stellt keine dauerhafte Autorisierung zur Ausführung oder Aktivierung dar.

## Ein Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem Vorgang ab, den Sie verfolgen. Eine abgeschlossene Übertragung bestätigt nur die Zustellung. Prüfen Sie den Start und den Zustand jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie gepinnte Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Prüfen | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich der Umgebungswerte. Halten Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Wiederherstellungskopie verifizieren | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Nodes. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` nutzt den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erzeugt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Node gebunden ist. Ihr QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem gepinnten Prüfer und der Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie die Blocker, bevor Sie etwas stoppen. |

### Eine verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Prüfen Sie zunächst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich liest Belege. Eine fehlende Antwort allein gibt keinen Aufschluss darüber, ob der Empfänger bereits gehandelt hat.

- Für ein ausgewähltes Release **bestätigen Sie die laufenden Generationen** mit `omnitron stack confirm-start <project> <stack>`. Geben Sie die ursprünglichen Werte für `--release`, `--manifest`-Digest und `--node-id` an. Dies prüft die laufenden Anwendungen, ohne eine weitere Kopie zu starten.
- Für einen vollständigen Stopp **bestätigen Sie den ursprünglichen Vorgang** mit `omnitron stack confirm-stop <project> <stack>`. Gleichen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Bei einem unterbrochenen lokalen Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen an, die nach dem Fehlschlagen einer Voraussetzung übersprungen wurden. Prüfen Sie die vorgeschlagene Liste, bevor Sie `--review` übergeben.

### Eine unterbrochene Installation prüfen {#inspect-an-interrupted-installation}

Verwenden Sie bei einer unterbrochenen passiven Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspektor. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und verifizieren Sie die Host- und Neustart-Nachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder das lokale Gegenstück `omnitron service recover-stage-fence` verwenden.

`omnitron service recover-installation` prüft einen ausgefallenen Installer und dessen Lease. Legen Sie auf der registrierten Instanz nur das geprüfte Lease still. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie dessen Beleg zusammen mit dem Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt `omnitron.config.ts` automatisch im
aktuellen Arbeitsverzeichnis oder in einem übergeordneten Verzeichnis.

| Option                       | Wirkung                                                                  |
| ---------------------------- | ------------------------------------------------------------------------ |
| `-c, --config <path>`        | Expliziter Pfad zu `omnitron.config.ts`                                  |
| `-p, --project <name>`       | Initialer Projektname (Standard: automatische Erkennung aus dem CWD)     |
| `-f, --foreground`           | Daemon an das Terminal oder den Supervisor gebunden ausführen            |
| `--no-infra`                 | Bereitstellung der Docker-Infrastruktur überspringen                     |
| `--no-watch`                 | Dateiüberwachung daemonweit deaktivieren                                 |
| `--master`                   | Erster Start: als Master in einem Cluster konfigurieren                  |
| `--slave [host:port]`        | Erster Start: als Slave konfigurieren; optionale Master-Adresse          |
| `--webapp` / `--no-webapp`   | Automatischen Start der Console-UI umschalten                            |

Der Start im Vordergrund gibt die Kontrolle an den Daemon-Lebenszyklus zurück, nicht an den Exit-Handler der CLI. Der Prozess bedient nach der Initialisierung weiterhin RPC-Anfragen; Titan übernimmt das Herunterfahren. Läuft der Daemon bereits, meldet ein weiteres `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon – fährt jedes verwaltete Projekt, jeden Stack und jeden
Infrastruktur-Container dieser Standalone-Installation geordnet herunter.
Unterstützt das globale `--json` und beendet sich mit einem Exit-Code ungleich
null, wenn das Herunterfahren fehlschlägt oder der Daemon nicht erreichbar ist.

### `omnitron release preflight` {#omnitron-release-preflight}

Prüft die Verfügbarkeit von Build-Tools, die konfigurierte Builder-Kapazität,
aktive und in der Warteschlange stehende Jobs sowie die Unterstützung für
Shared-Store-Veröffentlichungen. Unterstützt `--json` für CI- oder
Pipeline-Gates.

### `omnitron release builds [project]` {#omnitron-release-builds}

Listet Controller-Build-Jobs auf, optional eingeschränkt auf ein registriertes
`[project]`. Unterstützt `--json` für Agenten- oder CI-Clients.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Liest einen einzelnen Build-Job anhand seiner ID aus, einschließlich seiner
Gates, des Fortschritts und des letzten Fehlers. Übergeben Sie `--follow`, um
Phasenübergänge bis zum Abschluss des Jobs zu verfolgen; unterstützt `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Bricht einen in der Warteschlange stehenden oder laufenden Build-Job anhand
seiner ID ab, ohne von anderen Projekten belegte Slots zu beeinträchtigen.
Unterstützt `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Liest die Deployment-Zulassungsentscheidung für einen lokalen oder entfernten
Stack mit derselben schreibgeschützten Methode wie der Deployment-Dialog der
Console aus. Unterstützt `--json` und beendet sich bei Ablehnung mit einem
Exit-Code ungleich null.

| Option | Wirkung |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: Anwendungsneustart auf demselben Owner und mit beibehaltenen Containern prüfen |
| `--add-application <name>` | Mit `--infrastructure preserve`: Hinzufügen einer unabhängigen Anwendung (ohne Startabhängigkeiten oder Migrationen) auf einem Empfänger prüfen, der `stoppedStackReconciliation` unterstützt |
| `--return-expansion <digest>` | Mit `--infrastructure preserve`: Rückkehr von einer Einzelanwendungs-Erweiterung prüfen (übergeben Sie die resultierende Prüfung an `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Eine exakte vorbereitete Ersatzquelle erneut prüfen |
| `--recovery-release <id>` | Ein Rückkehr-Release prüfen, das für Schreibvorgänge auf dem migrierten Schema qualifiziert ist |
| `--recovery-run <uuid>` | Native Qualifizierungslauf-ID für das Recovery-Release |
| `--recovery-probe <commit>` | Vollständiger Git-Commit der qualifizierten Anwendungs-Recovery-Probe |
| `--first-write` | Überwachte Anwendungen und First-Write-Zulassung für eine additive Migration untersuchen |
| `--verify-run <uuid>` | Eine native geschlossene physische Kopie während der First-Write-Inspektion erneut einlesen |

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon auf seinem Socket antwortet. Exit-Code `0` bedeutet
erreichbar; ein Wert ungleich null bedeutet, dass der Daemon gestoppt oder nicht
erreichbar ist. Unterstützt `--json`.

### `omnitron kill` {#omnitron-kill}

Beendet den lokalen Daemon-Prozess zwangsweise, wenn `omnitron down` nicht
reagiert. Führt kein geordnetes Application Draining durch; prüfen Sie
anschließend laufende Prozesse und Owner-Belege.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im Resident-Modus
hält der Owner die Anwendungen am Laufen, während der unabhängige Guardian das
Backend überwacht. Im Coupled-Modus besitzt der Daemon auch die
Anwendungsprozesse, sodass sein Ausfall diese unterbrechen kann. OS-Überwachung
und Anwendungsüberwachung haben getrennte Zuständigkeiten.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron service install` | OS-Überwachung registrieren; der Resident-Modus erfordert ein gestopptes Backend und einen gestoppten Owner |
| `omnitron service install --prepare` | Unabhängige Owner-/Backend-Dienstdefinitionen vorbereiten, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vorbereiten |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Dienstkonto veröffentlicht seinen geprüften Überwachungsdatensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Installation und Start erfordern die exakte Prüfung. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Liest beide beibehaltenen Runtime-Vorschauen unter der dedizierten Linux-Dienstidentität aus. |
| `omnitron service system-transition <operation>` | Überwacht einen geprüften systemd-Paar-Übergang (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` akzeptiert auch den SHA-256-Hash einer vorherigen `prepared.json`, wenn ein inkompatibler, abgelehnter direkter Operator ersetzt wird. |
| `omnitron service user-operator <operation> --review <digest>` | Empfängt oder inspiziert einen qualifizierten, inaktiven Linux-User-Manager-Operator (`inbox`, `place`, `inspect`) unter dem aktiven Fleet-Lease. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Bereitet einen Linux-User-Manager-Vorschlag unter dem aktiven Fleet-Lease vor, ohne eine Änderung auszulösen. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Bindet einen verifizierten Operator und einen Fleet-Benutzerplan auf dem registrierten Host (oder inspiziert die beibehaltene Freigabe). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Führt den exakt freigegebenen User-Manager-Befehl einmalig aus (`execute`) oder beobachtet ihn (`observe`) unter dem aktiven Fleet-Lease (der versteckte Worker `omnitron service user-pair-maintenance --selector <hex>` verarbeitet geprüfte Gateway-Holds). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Eine veraltete passive Staging-Fence während eines Linux-Systemauslieferungs-Übergangs inspizieren oder wiederherstellen |
| `omnitron service recover-installation` | Eine unterbrochene OS-Dienstinstallation inspizieren oder wiederherstellen |
| `omnitron service uninstall` | Den überwachten Daemon stoppen und den Dienst entfernen |
| `omnitron service status` | Zeigt an, ob das Betriebssystem überwacht und was es meldet |

Die Vorbereitung weist beiden Rollen standardmäßig die ausgewählte versiegelte Runtime zu. `--owner-runtime` wählt einen anderen bereits installierten, verifizierten Owner anhand seines vollständigen SHA-256-Hashs aus. Dessen native ausführbare Datei und deklarierte Capabilities müssen den Anforderungen des ausgewählten Backends genügen. Installieren Sie nach dem geprüften Herunterfahren mit demselben Owner-Hash, dem ausgewählten Backend-Hash und demselben Scope. Wiederholen Sie `service install --prepare` im gestoppten Zustand, um verschiedene installierte Rollen zu prüfen. Der gespeicherte Plan muss weiterhin zu derselben Instanz, demselben Ausführungsverzeichnis, demselben Scope und denselben nativen Diensten gehören; seine validierte private Umgebung bleibt exakt erhalten, einschließlich Secrets, die in der aktuellen Shell fehlen. Ungültige gespeicherte Datensätze verweigern die Vorbereitung. Die Installation behält den strikten Rollenabgleich unter dem Runtime-Operations-Lock bei und erfordert gestoppte Prozesse sowie ruhende native Dienste; eine fehlende PID allein reicht nicht aus. Sie stoppt keine Dienste, wählt keinen Fallback aus und aktualisiert auch nicht automatisch die Capabilities eines alten Owners. Reine Backend-Updates verwenden `backend upgrade` und behalten den aktuellen Owner bei.

| Plattform | Scope (`--scope user\|system`) | Was geschrieben wird |
| --------- | ------------------------------ | -------------------- |
| macOS | `user` (Standard für Master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |
| Linux | `system` (Standard für Slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |

**Neustarts erfolgen ausschließlich bei Abstürzen (crash-only)**, sodass `up` und
`down` ihre bisherige Bedeutung behalten. Ein geordnetes `omnitron down` beendet
sich mit 0 und bleibt gestoppt; ein Absturz oder ein `SIGKILL` beendet sich
abnormal und wird neu gestartet (`KeepAlive={SuccessfulExit:false}` unter launchd,
`Restart=on-failure` unter systemd). Durch die Installation des Dienstes verlieren
Sie `down` nicht.

Im Coupled-Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die auch
`omnitron up` forkt – ein Daemon-Codepfad mit zwei Startern –, und dieser
Einstiegspunkt hält einen Single-Instance-PID-Guard, sodass niemals beide
gleichzeitig binden können.

## Entwicklungs-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Quellanwendung vor dem Start deren bestehende esbuild-Kontexte. Eine reparierte Paketinstallation wird erneut aufgelöst, selbst wenn sich die Quelldateien der Anwendung nicht geändert haben. CLI und RPC melden einen Erfolg nur für nachweislich aktive Anwendungen; prüfen Sie einen fehlgeschlagenen oder noch laufenden Start, bevor Sie es erneut versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | Den pnpm-Hook des Consumer-Workspace und das Distributions-Lockfile vorbereiten |
| `omnitron sdk dev [checkout]` | Ein lokales SDK auswählen und überwachen; `--stack <name>` aktiviert die Aktualisierung überwachter lokaler Anwendungen; `--reuse-only <digest>` verwendet einen verifizierten Build ohne erneuten Build wieder |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Das SDK bauen, einen gestoppten lokalen Arbeitsbaum auf geprüfter Infrastruktur starten und weiter überwachen. Fügen Sie `--no-watch` für einen einzelnen Durchlauf hinzu. |
| `omnitron sdk status [--stack <name>] [--explain]` | Importe verifizieren und die aktive Quelle anzeigen. Bei einem Stack werden dessen SDK-Ausgaben und aktuelle Owner-Generationen mit den aufgezeichneten Aktualisierungsbelegen verglichen. `--explain` führt eine Offline-Diagnose der lokalen Registry-Metadaten, der Checkout-Revision bzw. des Dateibaums, des Lockfiles/der Inputs, der aufgelösten SDK-Versionen und von `previous.identity` (`device-changed-without-uuid`; neue macOS-Belege binden APFS-Volume-UUID + Inode) durch, ohne den Owner zu kontaktieren (`admission: "not-checked"`). Unterstützt globales `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Einen frischen `preserve`-Start (oder eine Änderung, die auf deklarierte `staticCheckoutFiles` beschränkt ist) auf einem unveränderten, akzeptierten Registry-SDK bestätigen, ohne andere Stacks zu berühren. Akzeptiert vollständige kleingeschriebene SHA-1- (40 Hex-Zeichen) oder SHA-256-Consumer-Commit-IDs (64 Hex-Zeichen), passend zum Objektformat des Repositorys. |
| `omnitron sdk prepare [checkout] --check` | Ermitteln, ob die nächste Entwicklungsauswahl einen Wiederherstellungs-Snapshot erfordert. Lassen Sie `--check` weg, um ihn beizubehalten, während Consumer Anfragen bedienen. |
| `omnitron sdk reconcile --stack <name> --check` | Einen aufgezeichneten SDK-Start gegen den Owner prüfen. Lassen Sie `--check` weg, um einen quittierten Start zu bestätigen. |
| `omnitron sdk adopt --stack <name> --check` | Bei gestoppten Consumern die aktuellen Dateien prüfen. `--review <digest>` akzeptiert den geprüften Zustand und behält den früheren unsicheren Versuch in der Historie. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Einen geprüften eingefrorenen Registry-SDK-Übergang mit expliziten Rollback-Artefakten wiederherstellen oder vorbereiten (überprüft vollständige SHA-1-/SHA-256-Consumer-Objekt-IDs; kann bei einem ersten Übergang ohne vorherigen SDK-Beleg einen exakt committeten `@omnitron-dev/prism`-Patch für ein Rollback unter `plan.before.rollbackPatch` vorhalten; setzen Sie `OMNITRON_SDK_INSPECTION_PNPM` auf eine absolute pnpm-Binary, wenn ein benachbartes lokales Projekt inspiziert wird, das eine andere pnpm-Version pinnt) |
| `omnitron sdk vendored` | Die committeten SDK-Archive wiederherstellen und deren Lockfile-Integrität, installierte Dateien sowie transitive Pakete verifizieren |
| `omnitron sdk recover [--stack <name>]` | Vorgehaltene SDK-Bytes und Abhängigkeitsbindungen ohne erneuten Build oder erneute Installation wiederherstellen |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl gilt lokal für die jeweilige Maschine.
Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl startet keinen
Hintergrund-Watcher. Lassen Sie diesen Befehl laufen oder setzen Sie ihn nach dem Beenden fort.

`recover` erfordert einen vorgehaltenen Übergang mit verifizierter Dateizugehörigkeit und gestoppten
Quellanwendungen. Mit `--stack` prüft es zudem den benannten lokalen Stack. Es
verweigert das Überschreiben nicht zugehöriger Änderungen oder Ausgaben, deren Zugehörigkeit vor
einem unterbrochenen Build oder einer unterbrochenen Installation nicht aufgezeichnet wurde. Die Wiederherstellung stellt Bytes und Bindungen wieder her; sie
startet Anwendungen weder neu noch bescheinigt sie deren Betriebsbereitschaft. Prüfen Sie `sdk status`
und den geprüften Stack-Zustand, bevor Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 verifiziert `sdk status` außerdem die aktuellen Turbo-Build-Inputs,
den nativen Node-Producer sowie die Ausgabe-Digests. Es meldet nur dann einen aktuellen Build,
wenn diese mit dem gespeicherten Build-Checkpoint übereinstimmen. Geänderte Quellen oder Abhängigkeiten, ein
unvollständiger Build oder ein älterer Checkpoint erfordern einen erneuten Build mit `sdk dev`; die Inspektion
installiert, baut oder startet Anwendungen niemals neu.

Bei einem Stack, auf dem eine bestätigte Registry-SDK-Installation läuft, verifiziert `sdk status --stack`
auch neue Anwendungsgenerationen, die durch eine Kette akzeptierter
`local-sync`-Runtime-Updates erzeugt wurden (unter Verwendung der schreibgeschützten `registrySdk`-Baseline,
die von `runtime update prepare` angehängt wird, wenn ein verknüpfter `registeredPath` auf
sein physisches `root` verweist und bedienende Generationen, Owner-ID, vorgehaltene Stop-ID und
Inventar über Prepare, Admit, Restore und Accept hinweg übereinstimmen). `registrySdk` dient
ausschließlich als Baseline-Nachweis für `sdk status --stack` — es verändert niemals Installationsbelege
und autorisiert weder SDK-Auswahl, Wiederherstellung, Abgleich noch Migration;
zudem kann es nicht durch einen abgebrochenen Plan, ein Rollback, einen einfachen Stopp/Start,
ein `preservationRenewal` oder einen geänderten Checkout ausgestellt werden. Während des Vorhaltens des SDKs melden Fortschrittszeilen
abgeschlossene reguläre Dateien, symbolische Links und logische MiB höchstens einmal
alle 2 Sekunden (sowie einmal bei `verify`).

Die SDK-Überwachung nutzt den Xec Loader zur Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; Turbo-Inputs entscheiden, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Inputs in Turbo, einschließlich Generatoren und gemeinsam genutzter Konfiguration. Nicht unterstützte oder unbegrenzte Watch-Wurzeln erzeugen einen expliziten Fehler. Atomare Speichervorgänge werden erkannt, Änderungen zusammengefasst und während eines Builds vorgenommene Bearbeitungen im Anschluss verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine erneute Build-Schleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein Repository mit vielen benannten Stacks. Registrieren Sie das Repository
einmalig; Konfigurationen in Unterverzeichnissen steuern Stacks zu diesem Owner bei. Siehe
[Projekte und Stacks](./projects.md) für Zusammensetzung und sichere Konsolidierung.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron project add <name> <path>` | Ein Repository einmalig registrieren |
| `omnitron project configuration list <project>` | Zugehörige Konfigurationsquellen auflisten |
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
Infrastruktur auf eine Teilmenge der Anwendungen des Projekts ein.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron stack list [-p project]` (Alias `stacks list`) | Alle Stacks über alle Projekte hinweg (filtern mit `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Neuen Stack erstellen (`-t, --type local\|remote\|cluster`, Standard `local`; `-a, --apps` kommagetrennte Namen oder `all`, Standard `all`) |
| `omnitron stack delete <project> <stack>` | Stack entfernen |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status pro Anwendung innerhalb des Stacks (und optionales Warten auf die Bestätigung eines Remote-Deployments) |
| `omnitron stack progress <project> [stack]` | Neueste Remote-Transferbeobachtung pro Stack, Node und Anwendung, einschließlich ihrer Operations-ID und einer etwaigen Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Voraussetzungsprüfungen und geplante Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung von [erhaltenen Container-Beobachtungen](#revalidate-local) (`--checkout-restart` überbrückt ein früheres lokales Backend vor der Checkout-Gateway-Neustart-Wiederherstellung). Belässt Anwendungen gestoppt oder laufend, wie vorgefunden. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung eines [lokalen Gateway-Lua-Neuladens](#reload-local-gateway) auf einem laufenden lokalen Working-Tree-Stack mit erhaltenen Containern (`--revalidate` prüft nach einem Docker-Neustart). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Prüfen Sie eine lokale Gateway-Änderung nach einem Kaltstart, ohne Anwendungen zu starten.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Fehlendes Release aus dem konfigurierten Store abrufen, Zielzulassung prüfen und Archive auf einem lokalen oder Remote-Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stack starten. Ein explizites Release wird zur dauerhaften lokalen Auswahl. Spätere Starts verwenden es erneut. Mit `--infrastructure preserve` wenden `--add-application` / `--return-expansion` eine Erweiterung um eine einzelne Anwendung an oder machen sie rückgängig. |
| `omnitron stack start <project> <stack> --working-tree` | Einen gestoppten lokalen Stack aus seinem registrierten Quellcode starten und seine Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes in einem bestätigten Cluster-Stopp fortsetzen. Teilweise und unbestätigte Ergebnisse werden mit einem Exit-Code ungleich null beendet. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Jedes Ziel mit `--dry-run` prüfen. Standardmäßig werden Anwendungen und Container gestoppt, während Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um Anwendungen zu stoppen und gleichzeitig Container sowie Eigentümerschaft zu erhalten. Verwenden Sie für die Ausführung denselben Modus und Digest. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details anzeigen (Container, Ports) |

Ein Wartungsstopp nur für Anwendungen deaktiviert außerdem die automatische
Wiederaufnahme der Anwendungen und behält das ausgewählte Release bei. Ein
Backend- oder Owner-Neustart startet es nicht erneut; verwenden Sie ein
explizites `stack start`. Beide Stopp-Modi teilen sich dieselben Berechtigungen,
Prüfungen, Ausführungsbarrieren und Quittungen pro Node. Ein Legacy-Remote-Node,
der die Beibehaltung nicht bestätigen kann, blockiert die Vorbereitung, statt
einen destruktiven Fallback zu erhalten. Siehe
[bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder gesund sind, sich aber ihre beobachtete
Generation geändert hat, kann ein Administrator die Nachweise auf dem laufenden
Backend prüfen. Dies erfordert einen registrierten lokalen Stack, der seine
Infrastruktur selbst besitzt, eine beibehaltene Zuweisung sowie eine bestehende
Preserve-Startfreigabe.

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
Container erneut geprüft. Ein Ersatz-Container oder ein geänderter Owner, eine
geänderte Konfiguration oder Ingress-Bindung blockiert die Bestätigung. Keiner der
beiden Schritte startet Anwendungen, stellt Container bereit, wählt ein Release
aus oder führt Migrationen aus.

### Ein lokales Gateway-Lua-Modul neu laden {#reload-local-gateway}

Auf einem laufenden, eigenständig besessenen lokalen Working-Tree-Stack mit
einem erhaltenen Gateway-Container kann ein Administrator eine einzelne
vorhandene `lua/*.lua`-Datei (Modus `0644`), die zwischen zwei verschiedenen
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
noch auf die Monitor-Abgleichung wartet) zusammen mit einem 64-stelligen
SHA-256-`digest` zurück. Bestätigen Sie mit `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Das Neuladen testet die OpenResty-Konfiguration, zeichnet eine private
Absichtsquittung unter
`~/.omnitron/gateway-reloads/<container-id>/checkout.json` auf, sendet ein
`HUP`-Signal, wartet auf Ersatz-Worker unter demselben Master und erneuert die
gespeicherte Startfreigabe nur dann, wenn `launch` den Wert `renew` hat. Geht
die RPC-Bestätigung während der Bestätigung verloren, beendet sich die CLI mit
einem Exit-Code ungleich null und `outcome: "unknown"` und wiederholt den
Vorgang nicht automatisch; prüfen Sie den Stack und die Vorschau erneut, bevor
Sie eine weitere Aktion ausführen.

Verwenden Sie bei einem deaktivierten lokalen Stack `--retained-stop <uuid>` mit
dem aktuell abgeschlossenen `--keep-infrastructure`-Stopp (ein kalter
Gateway-Stopp, bei dem kein aktiver Infrastruktur-Monitor läuft, setzt
`coldGateway: true` in `stack stop --keep-infrastructure --dry-run` und erfordert
eine unabhängige Bestandsbestätigung sowie ein explizites `--review <digest>`,
wobei `retainedGatewaySha256` aufgezeichnet wird). `--revalidate` und
`--retained-stop` schließen einander aus, und `--retained-stop` muss eine
kleingeschriebene v4-UUID sein. Prüfen Sie jede beibehaltene Container-ID,
Startzeit und jeden Lua-Hash. Behalten Sie beim Hinzufügen von
`--review <digest>` dieselben Commits und dieselbe Stopp-UUID bei. Vorschau und
Bestätigung melden `savedStart: null` und `launch: "separate-review-required"`.
Anwendungen bleiben gestoppt. Die Gateway-Quittung autorisiert weder ein SDK
noch ein Backup oder eine Datenbankmigration.

### Neustart mit erhaltener Infrastruktur {#restart-with-preserved-infrastructure}

Prüfen Sie bei einem beibehaltenen Release den Erhaltungsstart vor der Ausführung:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Verwenden Sie nach dem geprüften Stopp den zurückgegebenen Digest für genau diesen Start:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Der Erhaltungsstart prüft die Release-Zulassung und die nativen
Infrastrukturnachweise erneut. Er überspringt Bereitstellung, Einrichtung,
Migrationen, statische Uploads und Umgebungsbereitstellung; eine Abweichung
verweigert den Start. Eine Änderung der Runtime oder des Installationspfads kann
den früheren Digest ungültig machen und eine erneute Prüfung erfordern.

`stack stop --keep-infrastructure` wählt dauerhaft die Erhaltungsrichtlinie aus.
Ein einfacher Start oder Autostart kann sie nicht stillschweigend durch einen
Abgleich ersetzen. Ein explizites `--infrastructure reconcile` ist ein separat
geprüfter Vorgang für Bereitstellung, Einrichtung und Migration. Siehe
[Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership) für
die Zuständigkeitsgrenze.

Vor einem ersten Start oder nach einer Änderung einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint in Console unter **Stacks → Diagnose**. JSON enthält
`checkedAt`, `durationMs`, `status`, strukturierte `checks` und eine explizite
`deferred`-Abdeckung. Exit-Code `0` bedeutet, dass die Voraussetzungsprüfungen
bestanden wurden, möglicherweise mit geplanten Erstellungen/Downloads; `1`
bedeutet, dass Blocker gefunden wurden; `2` bedeutet, dass die Nachweise
unvollständig sind oder die Anfrage fehlgeschlagen ist. Eine erfolgreiche
Voraussetzungsprüfung zertifiziert weder Datenbankmigrationen noch den
Anwendungsstart. Es wird keine Bereitstellung oder Migration durchgeführt.

Lokale Docker-Prüfungen umfassen deklarierte Container-Eigentümerschaft,
Spezifikationsänderungen, Gesundheit, Image- und Named-Volume-Verfügbarkeit,
Bind-Mounts sowie Host-Port-Konflikte. Prüfungen auf Remote-Zielhosts bleiben
explizit unvollständig; `infra inspect` und `node check` liefern ergänzende
Nachweise. Die Projektkonfiguration ist die geladene Konfiguration des Daemons;
laden Sie sie nach dem Bearbeiten von Projektkonfigurationsdateien neu.

### Einen gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was er festlegt |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portierbare Deployment-Deklarationen auf der qualifizierten Build-Maschine erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Die öffentliche Host-Konfiguration und Unit-Digests für das Release und den Empfänger lesen. |
| `omnitron host-config attest <profile>` und `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration attestieren und eine kurzlebige passive Installation auf dem Linux-Empfänger autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Empfänger-Tickets installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Subadressen anhand von gesalzenen Fingerabdrücken aus der Standardeingabe gegen ein Wallet prüfen. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Release und Empfänger eines gestoppten Stacks prüfen. Die Übergabe des zurückgegebenen Digests an `--review` zeichnet diese Platzierung auf (bestätigte Starts erfolgen mit `stack confirm-start --journal-run <ids...>`). |

Eine Platzierungsentscheidung legt das Ziel fest. Überprüfen Sie nach dem Start
die Runtime-Gesundheit und die Anwendungsdaten. [Release-Lebenszyklus](./releases.md)

## App-Lebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellbeobachtung für eine Anwendung. Verwenden Sie `omnitron watch status <app>`, um deren Registrierung zu prüfen (wobei, sofern vorhanden, `Source build <state> · attempt <N> · accepted <N|none>` ausgegeben wird), `omnitron watch suspend <app>`, um sie während des laufenden Prozesses anzuhalten, und `omnitron watch resume <app> <receipt>`, um diese Registrierung für zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren ein `[app]`-Argument. Ohne Angabe einer App wirken sie auf **alle** verwalteten Apps.

`start`, `stop` und `restart` geben ausschließlich Text aus und lehnen `--json` sowie `OMNITRON_OUTPUT=json` ab, bevor eine Aktion gestartet wird. Verwenden Sie `omnitron list --json` für eine strukturierte Abfrage des resultierenden Anwendungszustands.

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron start [app]` | Startet eine benannte App über den laufenden Daemon. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Stoppt die ausgewählten Anwendungen. Übergeben Sie `--force`, um einen erzwungenen Stopp anzufordern. |
| `omnitron restart [app]` | Stopp + Start |
| `omnitron reload [app]` | Lädt überwachte Kindprozesse einer benannten Bootstrap-Anwendung sequenziell neu und bricht beim ersten Fehler eines Kindprozesses, einer Identitätsänderung oder einem 30-Sekunden-Health-Timeout ab. Klassische Anwendungen werden neu gestartet. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie `omnitron start project/test/api` oder `omnitron stop project/test/api`, um die Anfrage auf eine Prozessgruppe zu beschränken. Eine bestehende Anwendung verwendet ihre registrierte Startdefinition, auch nach dem Neuladen eines Projekts. Wird ein Kurzname von zwei Stacks gemeinsam genutzt, muss der Operator den vollständigen Namen auswählen. Fehlt ein registriertes Handle, akzeptieren Start und Neustart eine Deklaration aus dem passenden Projekt und Stack. Wenn ein benannter Start den Daemon nicht erreichen kann, wird er mit einem Fehler beendet. Der Start des Daemons mit `omnitron up` kann ebenfalls seine konfigurierten Stacks starten. Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen. Diese Operationen erfordern einen reaktionsfähigen Daemon. Überprüfen Sie nach der Meldung eines nicht verfügbaren Daemons oder einer abgebrochenen Verbindung den beobachteten Anwendungszustand stets mit `omnitron list --json`, anstatt blind weitere Versuche zu unternehmen. Verwenden Sie `omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen** dauerhaften Ausschluss der Anwendung in einem aktivierten Stack. Ein späterer Stack-Start oder eine Boot-Wiederherstellung kann diese Anwendung erneut starten. Betrachten Sie eine erfolgreiche Stopp-Quittung nicht als Zusicherung, dass ein Port oder eine Workload-Identität für einen Ersatz verfügbar bleibt. `stack stop` zeichnet die dauerhafte Absicht für den **gesamten Stack** auf; es ist kein Ersatz dafür, eine einzelne Anwendung auszuschließen, während ihre Geschwisteranwendungen aktiv bleiben. Der [Scoped-Owner-Vertrag](./backend-handoff.md#owner-compatibility) stellt die Absicherung auf niedrigerer Ebene bereit, der öffentliche Lebenszyklus pro Anwendung macht diese Garantie jedoch noch nicht verfügbar.

## Informationen {#information}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, danach eine pro Topologie-Prozess |
| `omnitron status` | Daemonweite Übersicht (Apps, Uptime, Leader, Infrastruktur) |
| `omnitron config [--json]` | Gibt die aufgelöste Ecosystem-Konfiguration aus |
| `omnitron init [--force]` | Schreibt eine Starter-Konfiguration in das aktuelle Verzeichnis. Das Überschreiben einer bestehenden Konfiguration erfordert eine Bestätigung oder ausdrückliches `--force`. |
| `omnitron init --existing --check` | Zeigt eine Vorschau der Framework-Deklarationen und -Konfiguration für ein bestehendes Paket oder einen bestehenden Workspace. |
| `omnitron init --existing` | Schreibt eine leere Anwendungs- und Stack-Konfiguration für die Registrierung. |

Das Abbrechen der Überschreibabfrage mit Strg+C erhält die bestehende Konfiguration und beendet den Vorgang mit dem Status `130`. Eine nicht-interaktive Ersetzung erfordert `--force`. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Fähigkeiten für einen neuen [Projekt-Starter](./projects.md#choose-a-project) aus. Folgen Sie bei bestehenden Workspaces der [Anleitung zur Registrierung](./projects.md#bring-an-existing-project).

**Die Kindzeilen von `omnitron list` lesen.** Jede eingerückte Zeile ist ein Eintrag der Prozesstopologie der App, und zwei ihrer Spalten drücken etwas aus, was eine einzelne Zahl nicht leisten kann.

Ein Pool-Eintrag — ein Eintrag, der `instances > 1` deklariert — führt mehrere Prozesse aus, und die Zeile gibt eine ihrer PIDs aus; daher wird auch die aktuelle Anzahl aktiver Worker angezeigt: `transform (worker) ×2`. Weicht diese Anzahl von der in der Topologie deklarierten Anzahl ab, wird sie gelb als `×1/2` dargestellt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` und nicht `0`, wenn die Neustarts dieser Zeile nicht gezählt werden. Der Supervisor führt einen Neustartzähler pro Kindprozess, und ein Pool ist kein Kindprozess des Supervisors; für eine Pool-Zeile lautet die ehrliche Angabe daher, dass dies nicht erfasst wird. `0` würde „nie neu gestartet“ und „nicht gezählt“ identisch aussehen lassen.

`UPTIME` ist die Laufzeit des Prozesses, dessen PID in der Zeile ausgegeben wird — nicht die der App. Ein Kindprozess, der vor einer Stunde unter einer App neu gestartet wurde, die seit einer Woche läuft, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl verwendet dieselben begrenzten Kollektoren wie **System** in der Console. Ein benannter Node wird über das authentifizierte Mesh abgefragt. Das JSON enthält das Ziel, den Erfassungszeitpunkt, die Vollständigkeit sowie den kompletten Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Kollektoren. Exit-Code 1 weist auf einen nicht verfügbaren, veralteten oder unvollständigen Messwert oder auf eine zu weit vorausgehende Host-Uhr hin. Das JSON enthält dennoch jeden erfolgreichen Messwert.

Ein Stack-Start gibt sein Ergebnis ebenfalls als JSON aus. `outcome: "confirmed"` setzt einen laufenden Stack, alle gemeldeten Anwendungen im Status online sowie keine fehlende Infrastruktur und keine fehlenden Nodes voraus. Eine Teilantwort enthält die betroffenen Ressourcen und setzt den Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Monitoring {#monitoring}

Der residente Modus nutzt unabhängige Owner- und Backend-Guardian-Dienste. Siehe [Backend-Austausch](./backend-handoff.md#independent-os-supervision) zu Vorbereitung, Absturzwiederherstellung, Systembereich und Fehlergrenzen des Owners.

### `omnitron logs [app]` {#omnitron-logs-app}

Verfolgt Logs fortlaufend. Lassen Sie `[app]` weg, um das eigene Log des Daemons zu lesen.

| Option | Auswirkung |
| ------ | ------ |
| `-f, --follow` | Neue Einträge live streamen |
| `-n, --lines <N>` | Die letzten N Einträge anzeigen (Standard `50`) |
| `-l, --level <lvl>` | Mindestschweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsspezifisches Level für eine exakte Übereinstimmung. |
| `-g, --grep <pattern>` | Nach regulärem Ausdruck in der Nachricht filtern |
| `--file` | Aus Logdateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--status` | Status der lokalen Erfassung, der dauerhaften Warteschlange und der Datenbank-Commits anzeigen |
| `--node <name-or-id>` | Replizierte Einträge von einem registrierten Remote-Node lesen; greift niemals auf lokale Dateien zurück |

Verwenden Sie für die Produktionsdiagnose das vollständige Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet denselben `OmnitronLogs.streamLogs`-Vertrag wie die Console. `--node` und `--file` schließen einander aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe protokolliert Quelle und Node; ein leeres Ergebnis belegt nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Interaktives Terminal-Dashboard, das Live-Status, CPU, RSS-Speicher und Neustartanzahl pro Prozess anzeigt. Drücken Sie `q` zum Beenden; lehnt `--json` ab.

### `omnitron health [app]` {#omnitron-health-app}

Zusammengesetzter Gesundheitsbericht für Daemon und Anwendungen aus `titan-health`-Indikatoren. Lassen Sie `[app]` für die vollständige Daemon-Zusammenfassung weg; unterstützt `--json` und wird mit einem Exit-Code ungleich null beendet, wenn der Gesamtstatus beeinträchtigt oder fehlerhaft ist.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Momentaufnahme von aktueller CPU-Auslastung, Speicher, Latenz, RPC-Zählern und Bestätigung der Metrikspeicherung (`storage.status`). Unterstützt `--json`.

| Option | Auswirkung |
| --- | --- |
| `--local-postgres-waits` | Untersucht aggregierte Wartezeiten, Tabellenzähler, `databaseBytes` der gesamten Datenbank, Relationsgrößen (`metrics_samples`, `logs`, `sync_ingested`) sowie Indexgrößen und -scans von `metrics_samples` anhand des lokalen PostgreSQL-Profils der Control Plane |

### `omnitron telemetry reset` {#telemetry-reset}

Administratorinnen und Administratoren können Metriken und Betriebslogs getrennt in der CLI oder Console zurücksetzen.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratoren können die Größe des ausgewählten Verlaufs vorab mit `--dry-run` (Standard) prüfen. `--scope` akzeptiert `metrics`, `logs` oder `both`. `--review` und `--receipt` erfordern eine v4-UUID in Kleinbuchstaben und können weder miteinander noch mit `--dry-run` kombiniert werden; doppelte `--scope`-, `--review`- oder `--receipt`-Flags sowie überzählige Positionsargumente werden abgelehnt. Ein Reset löscht diesen Verlauf dauerhaft für alle Anwendungen in der PostgreSQL-Datenbank des Controllers (`public.metrics_samples` und/oder `public.logs`), einschließlich synchronisierter Kopien. Audit-Einträge, Sync-Quittungen, Logdateien, Backups und Remote-Datenbanken bleiben unberührt. Nach dem Reset können sich noch in der Warteschlange befindliche oder neue Einträge erscheinen.

Bestätigen Sie einmalig mit `--review <uuid>` innerhalb von zwei Minuten in derselben Sitzung und demselben Scope. Validierungsfehler vor dem Start melden `outcome: "not-started"`. Geht die Bestätigungsantwort verloren, beendet sich die CLI mit Status `1` und gibt `{ scope, outcome: "unknown", receiptCommand }` zurück; prüfen Sie `--receipt <uuid>` mit demselben Scope, anstatt den Reset zu wiederholen.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft den von der Anwendung gemeldeten Gesundheitszustand, die deklarierte Bereitschaft sowie die HTTP/TCP-Verfügbarkeit. Ein aktiver Prozess oder HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne Anwendungsnamen werden jede lokale Anwendung und die deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl der Text- als auch der JSON-Modus enden mit Status 1, wenn eine Prüfung beeinträchtigt oder fehlerhaft ist; die JSON-Ausgabe behält die einzelnen Prüfungen und deren Gründe bei.

### `omnitron discover` {#omnitron-discover}

Durchsucht lokale Docker-Container und registrierte SSH-Hosts über `OmnitronDiscovery.scanAll`, um von Omnitron verwaltete Prozesse und Container sichtbar zu machen, die noch nicht in der Registry erfasst sind. Nützlich bei der Übernahme einer bestehenden Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Passt die Größe eines deklarierten Prozess-Pools in einer laufenden Bootstrap-Anwendung an. Der Prozessname ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht in der Größe angepasst werden. Die Anzahl muss eine positive sichere Ganzzahl sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinem konfigurierten `maxInstances` (die deklarierte Größe, wenn kein Maximum konfiguriert ist). Ein automatischer Pool behält seine deklarierte Ausgangsgröße als Minimum bei und verwendet sein konfiguriertes Maximum oder das Vierfache seiner Ausgangsgröße, falls dieses fehlt.

Dies ändert die Runtime-Mitgliedschaft bis zum nächsten Neustart. Die Anwendungskonfiguration wird dabei nicht umgeschrieben; ein Neustart stellt die deklarierte Größe wieder her, und die automatische Skalierung bleibt aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agenten gibt `omnitron --json scale <app> <count> --process <name>` die Anfrage, die Beobachtung und `lifetime: "until-restart"` zurück. Wenn eine abgesendete Anfrage ein Timeout erreicht oder ihr Ergebnis unbekannt ist, prüfen Sie diesen Pool, bevor Sie es erneut versuchen.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab, ohne die Anwendung zu verändern. Ein alleiniges Aktualisieren des Backends fügt diese Fähigkeit keinem laufenden Owner hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein einziger Durchlauf über die gesamte Installation, der Probleme mitsamt den
Nachweisen zu ihrer Identifikation und dem Befehl zur Behebung meldet.

Der Befehl liest die Datenbank direkt statt über den Daemon, da ein Daemon,
dessen Schema abhandengekommen ist, RPCs weiterhin problemlos beantwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus dem er
stammt, sodass diese Tabelle derselben Liste entspricht, die auch die Ausgabe verwendet:

| Bereich | Was geprüft wird |
| ---- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell, ob er kürzlich neu gestartet wurde und ob er Metriken aggregiert |
| `app` | Verwaltete Apps und ihre Subprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie antworten |
| `disk` | Freier Speicherplatz auf dem Instanz-Dateisystem sowie Linux-RAID- oder NVMe-Zustand. [Speicherwarnung untersuchen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, die Aktualität ihrer nativen Probes (`infra.health-probe`), Speicher-/MinIO-Kapazitätsreserven (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), ihre veröffentlichten Ports sowie vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen sowie Tabellengröße/-Bloat bei `public.logs` und `public.metrics_samples` (einschließlich des Alters der ältesten Zeile und eines Hinweises zur Vorschau von `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Quelldateien, die neuer sind als ihr Build-Output, nie gebaute Quelldateien sowie ein Daemon, der älter ist als der Build, auf dem er ausgeführt wird |
| `webapp` | Ob die Konsole bereitgestellt wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine einzelne Meldung, die die Fehler des Tages dominiert; dominierende Wiederholungen, ohne dass eine einzelne Meldung überwiegt; doppelt gespeicherte Zeilen; ein Vorgang, der unbegrenzt wiederholt wird |
| `alerts` | Aktivierte Alert-Regeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Speichermesswerte eintreffen |
| `project` | Die Konfiguration jedes registrierten Projekts, direkt aus der Datei statt über den Daemon gelesen |
| `auth` | Welche RPC-Methoden ohne Anmeldeinformationen antworten und ob der Daemon außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die selbst fehlgeschlagen ist, sodass eine Lücke niemals unbemerkt bleibt |

| Option | Wirkung |
| ------ | ------- |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |
| `--volumes-only` | Eingehängte Volumes bei Bedarf inspizieren (gruppiert nach Socket-Fingerprint, Gerät und Dateisystem-ID, inklusive Erkennung von `capacityVaries`) |
| `--compare-volumes <file>` | Aktuelle Beobachtungen eingehängter Volumes mit einem gespeicherten `--volumes-only`-JSON-Snapshot vergleichen |

Der Exit-Code ist `1`, sobald ein Befund den Schweregrad `error` aufweist, sodass
sich der Befehl als CI-Gate eignet.

**Was „keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht ausgeführt werden kann,
wird getrennt von einer Prüfung gemeldet, die gelaufen ist und nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank zieht fünf Prüfungen mit sich, und ein Daemon,
der nicht antwortet, sieben. Ohne diesen Abschnitt sähen eine unbemerkte Lücke
und ein sauberes Ergebnis in der Ausgabe identisch aus, weisen den Betreiber aber
in entgegengesetzte Richtungen.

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

`ok` bedeutet „es wurde nichts gefunden“; `complete` bedeutet „alles wurde
geprüft“. Ein Gate, das nur `ok` auswertet, kann eine gesunde Installation nicht
von einer ungeprüften unterscheiden.

Befunde tragen eine stabile `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` und so weiter. Ein `skipped`-Eintrag nennt die ID,
unter der seine Prüfung gemeldet hätte, oder `prefix.*`, wenn eine Prüfung
mehrere Befunde meldet.

`project.config-unloadable` lohnt sich zu kennen, bevor Sie ihn benötigen: Der
Daemon verweigert den Start bei einer Konfiguration, die er nicht laden kann,
anstatt ohne Apps zu starten. Dieser Befund entspricht also dem, was Ihnen ein
fehlgeschlagenes `omnitron up` im Verzeichnis dieses Projekts mitgeteilt hätte. Die
Prüfung liest die Dateien direkt, statt den Daemon zu fragen, da ein Daemon, der
eine vor Stunden geladene Konfiguration im Speicher hält, nicht erkennen kann,
ob die Datei seither bearbeitet wurde.

### `omnitron storage roots` {#omnitron-storage-roots}

Zeigt instanzlokale Dateisystem-Identitäten (`device` + `inode`) für optionale
Controller-Storage-Batch-Reservierungen in der Vorschau an oder speichert sie
(vorbelegbar über `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` und
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Fügen Sie `--native` hinzu, um direkt den nativen lokalen Host anzusprechen. Auf
einem verwalteten Master-Daemon mit konfigurierten virtuellen Roots aktivieren
diese Roots außerdem den
[Controller-Metriken-Reserveschutz](./observability.md#virtual-host-reserve-protection).
Siehe [Storage-Roots und Batch-Reservierungen](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefendiagnose für eine App — bereitgestellte Services, Speicheraufschlüsselung,
ausstehende Anfragen.

| Option | Wirkung |
| ------ | ------- |
| `--graph` | Live-DI-Abhängigkeitsgraph statt Speicher/Services rendern |
| `--format <mermaid|dot|json>` | Graphformat (Standard `mermaid`) |
| `--focus <token>` | Graph auf ein Token + dessen Abschluss beschränken |
| `--direction <ancestors|descendants|both>` | Abschlussrichtung (Standard `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls als
Strings.

### `omnitron env <app>` {#omnitron-env-app}

Zeigt die aufgelösten Umgebungsvariablen für eine Anwendung (nach Zusammenführung
von Projekt-, Stack- und App-spezifischen Überschreibungen), wobei Secret-Werte
standardmäßig unkenntlich gemacht sind. Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--reveal` | Secret-Werte im Klartext anzeigen (nur `admin`; ruft `OmnitronDaemon.revealEnv` auf und zeichnet einen Eintrag im Audit-Trail auf) |

## Remote-Daemons {#remote-daemons}

Verwenden Sie dieselben [Rollen- und Prozessprüfungen](#check-a-running-node) für lokale und entfernte Nodes.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Remote registrieren (Standardport `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remotes auflisten |
| `omnitron remote status <alias\|uuid> [--health]` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse anhand des Alias oder der exakten registrierten Node-UUID inspizieren (geben Sie `--health` an, um den aktuellen Daemon-/App-Zustand mit begrenzten Fehlercodes einzubeziehen) |

## Fleet-Operationen {#fleet-operations}

Aggregiert über alle Remotes (und den lokalen Daemon).

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron fleet status` | Status über die gesamte Fleet |
| `omnitron fleet health` | Zustand über die gesamte Fleet |
| `omnitron fleet metrics` | Aggregierte Metriken über die gesamte Fleet |
| `omnitron fleet list` | Fleet-Mitglieder mit Heartbeat-Aktualität und aktiven Placement-Hold-Revisionen auflisten |
| `omnitron fleet drain <member-id> [--apply]` | Vorschau (Standard) oder Setzen eines Placement-Holds für den exakten Endpunkt; laufende Prozesse bleiben aktiv |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Vorschau oder Aufheben eines Placement-Holds, wenn das Mitglied einen aktuellen Heartbeat (`<= 30s`) und eine passende Revision aufweist |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Vorschau oder Aufheben eines Placement-Holds bei einem Offline-Mitglied und Markierung als offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Einen zuvor veröffentlichten lokalen Pool statischer Assets anhand fixierter Request- und Receipt-Bytes verifizieren |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Eine direkte Linux-Systemtransition beobachten, ohne Workloads anzuhalten |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Eine Linux-Systemtransition steuern oder inspizieren (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` erfordert `--review <sha256>` aus dem akzeptierten `runtime update status --journal`-Receipt-Digest des Hosts, um eine unabhängig abgeschlossene direkte Installation auf einem nicht gestarteten Schema-5-Plan abzugleichen |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Ein geprüftes Linux-User-Manager-Operator-Archiv ohne Aktivierung ablegen oder inspizieren |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Einen registrierten Linux-User-Manager beobachten und einen Plan zur separaten Freigabe zurückgeben |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Einen geprüften User-Manager-Plan an seinen registrierten Empfänger ausliefern, ohne ihn anzuwenden |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Den exakt freigegebenen User-Manager-Befehl einmalig ausführen (`execute`) oder beobachten (`observe`) |

Für ein registriertes Linux-System folgen Sie [Auslieferung und Transition](./cluster.md#linux-system-delivery).
Für Anwendungs-Assets siehe [Gateway-Staging und -Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader-Wahl) {#cluster-leader-election}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron cluster status` | Bestätigte Autorität, Grund, Lease-Aktualität, Epoche und empfängerbeschränkte Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Aktuellen Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der
Daemon-Konfiguration.

## Secrets (im Ruhezustand verschlüsselt) {#secrets-encrypted-at-rest}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron secret set <key>` | Secret über verdeckte Terminaleingabe oder stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite stdin-Eingabe für Automatisierung |
| `omnitron secret get <key>` | Entschlüsseltes Secret lesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte verborgen) |
| `omnitron secret delete <key>` | Ein Secret löschen |
| `omnitron secret sync-probe-netrc <name> --key <key>` | `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` innerhalb von `0700`) atomar aus einem einzelnen Vault-JSON-Secret `{ "user", "password" }` für [begrenzte JSON-RPC-Health-Checks](./infrastructure.md#bounded-jsonrpc-probes) materialisieren oder rotieren |

`secret sync-probe-netrc` verbindet sich mit dem ausgewählten aktiven lokalen
Controller, führt einen Vault-Lesevorgang aus, validiert `<name>`
(`^[a-z0-9][a-z0-9_-]{0,62}$`) sowie druckbare ASCII-Anmelde-Tokens (wobei `"`,
`#`, `\` und `:` in `user` abgelehnt werden), serialisiert parallele
Schreibvorgänge über ein `.{name}.pending`-Staging-Verzeichnis mit Modus `0700`,
ruft `fsync` für die Datei und das übergeordnete Verzeichnis auf und benennt
`health.netrc` atomar an seinen Zielort um. Symlinks, Hardlinks, nicht verwaltete
Dateien, falsche Modi/UIDs oder eine Größe > 4096 Bytes werden abgelehnt; ein
unterbrochener Schreibvorgang hinterlässt `.{name}.pending` und blockiert neue
Synchronisierungen, bis der Betreiber die Beendigung überprüft und das Staging
bereinigt. Hängen Sie das übergeordnete Verzeichnis schreibgeschützt in den
Container ein, statt die Datei direkt zu binden.

Der Daemon speichert einen verschlüsselten Envelope in seinem SQLite-State-Store;
das frühere `~/.omnitron/secrets.enc` dient als Legacy-Migrationsquelle. Ein
laufender Daemon besitzt die Schreibhoheit über den Vault. Ein abgelehnter
RPC-Schreibvorgang fällt niemals darauf zurück, seine Dateien direkt zu ändern.

Lassen Sie den Wert weg, um ihn ohne Echo im Terminal einzugeben, oder führen Sie
ihn aus einer sicheren Quelle über stdin zu. Die Eingabe ist auf 64 KiB begrenzt;
ein abschließendes LF oder CRLF wird entfernt. Leere Eingaben und
widersprüchliche positionale/`--stdin`-Quellen werden abgelehnt. Positionale Werte
bleiben kompatibel, geben aber eine Warnung aus, da Shell-Verlauf und
Prozessargumente sie offenlegen können. `secret get` gibt den Wert absichtlich
aus; verwenden Sie ihn nur, wenn diese Ausgabe beabsichtigt ist.

Belassen Sie Referenzen in der Projektkonfiguration, zum Beispiel
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen
begrenzen, welche Anwendung den Wert erhält. Hinterlegen Sie keine
Anmeldeinformationen in Quelldateien, Frontend-Bundles oder Befehlsargumenten.
Die Verschlüsselung im Ruhezustand entbindet nicht davon, die Vault-Passphrase,
State-Backups und das Host-Konto zu schützen.

Ein Remote-Deployment sendet die aufgelöste Konfiguration und die
Migrationsumgebung über den SSH-stdin-Kanal von Xec, statt Anmeldeinformationen
in Befehlsargumente einzubetten. Der bestehende Deployment-Lease grenzt diese
Operationen weiterhin ein. Die Node-Konfiguration wird in privaten Dateien
(`0600`) materialisiert, sodass Anwendungen unabhängig vom Controller neu
starten können; ein Administrator dieses Hosts kann sie lesen. Die
Migrationsausgabe verwendet den gemeinsamen Diagnose-Redactor, dennoch müssen
Anwendungen weiterhin vermeiden, Secret-Werte selbst auszugeben. Fehlgeschlagene
oder unterbrochene Migrationen werden nicht automatisch wiederholt: Prüfen Sie
deren Ledger, bevor Sie entscheiden, ob Sie sie erneut ausführen.

## Deployment {#deployment}

### Projekt-Deployment — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` führt entweder eine registrierte einstufige
Deployment-Pipeline (geprüft gegen `OMNITRON_DEPLOYMENT_TARGET` — siehe
[Deployment-Beleg überprüfen](./releases.md#deployment-target)) oder einen
nativen geprüften unveränderlichen Release-Austausch aus:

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
`omnitron stack start <project> <stack> --release <id>` bereitstellen oder
zurücksetzen. Die Rückkehr zu einem vorherigen Release verwendet denselben
geprüften Workflow mit der vorherigen ID. Informationen zu einem lokalen Stack
finden Sie unter [Einen lokalen Stack anheften](./releases.md#pin-a-local-stack).

`omnitron deploy app` und `omnitron rollback` sind beibehaltene
Ablehnungsbefehle: Sie beenden sich mit einem Exit-Code ungleich null, ohne
Anwendungen zu verändern, da ihr früherer Pfad pro App weder eine angeforderte
Version installieren noch ein früheres Artefakt wiederherstellen konnte. Die
entsprechenden RPC-Mutationen werden ebenfalls abgelehnt, bevor Datenbank- oder
Prozessänderungen vorgenommen werden.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Erstellen Sie ein Anwendungsartefakt, ohne es auszuliefern oder zu starten. Um
ein Release mit Source-Commits, Manifesten und Gates zu erstellen, verwenden
Sie `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Zeigt die Tor-Hidden-Service-Onion-Adressen für jeden Tor-Container auf diesem
Rechner an oder grenzt die Ausgabe auf ein einzelnes `[project]` und einen
einzelnen `[stack]` ein. Unterstützt das globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Verwalten Sie Infrastruktur-Container (Postgres / Redis / MinIO /
benutzerdefiniert), die gemäß `omnitronConfig.infrastructure` jeder App
bereitgestellt werden.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron infra up` | Alle Infrastruktur-Services bereitstellen und starten |
| `omnitron infra down` | Container entfernen, die der aktuellen eigenständigen Konfiguration gehören, und deren Volumes beibehalten. Die veraltete Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host untersuchen oder einen registrierten Stack auflösen und seine lokalen Container oder Remote-Beobachtungen pro Node anzeigen. [Inventar lesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Logs für einen oder alle Infrastruktur-Services anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Mit `--stack` Migrationen über den registrierten Stack-Eigentümer (`OmnitronProject`) prüfen (`--dry-run`), ausführen (`--review` + `--request-id` nach dem Stoppen der Apps mit `--keep-infrastructure`) oder untersuchen (`--status`); fügen Sie `--release <id> --ledger <file>` für vorbereitete lokale Release-Migrationen mit programmbezogenen Ledgern hinzu. Ohne `--stack` in einem eigenständigen Ökosystem werden Workspace-Skripte `pnpm run migrate` in Abhängigkeitsreihenfolge ausgeführt. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Zugehörige Container unter Verwendung ihrer vorhandenen Volumes neu erstellen. |

Direkte Infrastruktur-Mutationen erfordern eine eigenständige Installation. Bei Projekten, die benannte Stacks deklarieren, verwenden Sie den Projekt- und Stack-Lifecycle, um Container bereitzustellen oder zu entfernen. Ein registrierter Node erfordert eine Zulassung über das Cluster-Lifecycle-Protokoll. Direkte Container-Operationen überprüfen vor dem Entfernen die Eigentümerschaft und verwenden die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraphen offline validieren |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline show <id>` | Eine Definition und ihre aktuelle Revision untersuchen |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder ihre geprüfte Revision ersetzen, ohne gleichzeitige Änderungen zu überschreiben |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Eine stabile geprüfte Anfrage persistieren, ohne sie auszuführen |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Eine vorbereitete Anfrage beanspruchen und einmalig starten |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Einen geprüften Checkpoint fortsetzen, ohne bereits abgeschlossene Arbeit erneut abzuspielen |
| `omnitron pipeline reconcile <runId>` | Remote-Startbelege untersuchen, ohne neue Arbeit zu verteilen |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung einreichen |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Schritte, Versuche, Status, aufbewahrte Ausgaben und optionale Shell-Beleg-Verifizierung untersuchen |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und auf die zugehörige Ausführung warten |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine Quellsyntax-Ersetzungen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe erzeugen bei dem Status-Befehl einen Exit-Code ungleich null. Definitionen, Limits und Wiederherstellungsverhalten finden Sie unter [Xec-Automatisierung](./automation.md).

## Backups {#backups}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron backup create [database]` | Eine Datenbank sichern oder ohne Argument jede lokal bereitgestellte Stack-Datenbank |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Den aktuellen Objektinhalt eines Buckets erfassen |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Die Onion-Identität eines Stacks erfassen |
| `omnitron backup full` | Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Status auf diesem Host durchlaufen |
| `omnitron backup list` | Backups mit ID, Stack, Ziel und Bucket auflisten |
| `omnitron backup restore <id>` | Auf den aufgezeichneten Ursprung wiederherstellen |
| `omnitron backup schedule <target> <cron>` | Eine Datenbank, `all` Datenbanken oder einen `full`-Durchlauf zeitlich planen |
| `omnitron backup schedules` | Konfigurierte Zeitpläne, deren letztes Ergebnis und die nächste Ausführung anzeigen |
| `omnitron backup unschedule <target>` | Einen Zeitplan entfernen |

Um eine lokale Datenbank von einem wiederkehrenden `all`- oder `full`-Durchlauf auszuschließen, konfigurieren Sie einen
[Ausschluss geplanter Datenbanken](./configuration.md#scheduled-database-exclusions)
auf dem Daemon, der den zugehörigen Zeitplan verwaltet. `omnitron backup schedules` kennzeichnet
Datenbanken, die nur für ein manuelles Backup verfügbar sind. Die JSON-Ausgabe enthält die geladenen
`scheduledDatabaseExclusions` sowie die `excludedDatabases` jedes Durchlaufs. Ein manuelles
`omnitron backup create catalog/dev/cache` erfasst die ausgewählte Datenbank weiterhin.

Verwenden Sie für Ressourcen-Backups explizit Projekt und Stack. Infrastruktur, die beibehalten wird,
während schreibende Anwendungsprozesse gestoppt sind, bleibt adressierbar. Der Daemon überprüft
die Container-Eigentümerschaft und verwendet dessen unveränderliche ID. Der Archivindex zeichnet
Projekt, Stack und Bucket auf; eine Wiederherstellung lehnt einen nicht verfügbaren Ursprung ab, anstatt
einen anderen Stack auszuwählen. Ältere Archive ohne Ursprungsmetadaten erfordern genau
ein geeignetes lokales Ziel. Ältere Objektarchive beziehen sich auf den Bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Erstellung und Wiederherstellung erfordern einen Administrator. CLI- und Console-Clients teilen sich den
`OmnitronBackups`-Netron-Vertrag; `createArtifactBackup` akzeptiert
`{ project, stack, kind: 'storage-objects', bucket }` oder
`{ project, stack, kind: 'tor-keys' }`.

Ein `full`-Durchlauf meldet jedes Ziel unabhängig voneinander, einschließlich nicht deklarierter Bucket-Bestände
und Fehler. Er deckt bereitgestellte Ressourcen auf dem empfangenden Daemon ab;
er kontaktiert nicht automatisch entfernte Daemons. Der MinIO-Bucket-Bestand stammt
aus den im Stack deklarierten `buckets`. Eine explizite Artefakterfassung kann einen anderen
Bucket auf demselben bereitgestellten Dienst benennen.

Objektinhalte werden mit begrenzter Nebenläufigkeit durch die gemeinsame Backup-Pipeline gestreamt.
Jeder Vorgang besitzt ein privates Verzeichnis für Zugangsdaten; Zugangsdaten erscheinen nicht in
Host-Befehlsargumenten. Ein Snapshot wird erst nach Abschluss der Übertragung und Archivvalidierung
veröffentlicht. Bestandsänderungen während des Kopiervorgangs, nicht unterstützte Objektnamen und Namen,
die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehler.

Diese Objektarchive bewahren die aktuellen Bytes, nicht aber S3-Versionshistorie, Richtlinien,
Objektmetadaten oder Tags. Ein `full`-Durchlauf ist kein atomarer Snapshot über mehrere Dienste hinweg.
Halten Sie schreibende Prozesse an, wenn Anwendungskonsistenz erforderlich ist. Eine Wiederherstellung überschreibt die
archivierten Schlüssel, lässt andere Schlüssel unberührt und erfordert einen vorhandenen Bucket. Wenn die Wiederherstellung
unterbrochen wird, gleichen Sie das Ziel ab, bevor Sie schreibende Prozesse wieder aufnehmen.

Datenbank-Dumps verwenden eine private Staging-Datei und eine einheitliche Frist für den lokalen Prozess,
die Komprimierung, Dateischreibvorgänge und Veröffentlichung. Das Standard-Übertragungsbudget für Datenbanken beträgt
30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon, wie unter
[Richtlinie für Datenbank-Backups](./configuration.md#database-backup-policy) beschrieben. Das Ziel
wird exklusiv erstellt; eine vorhandene Datei wird niemals überschrieben. Dateiinhalte und
das übergeordnete Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Wenn Veröffentlichung
oder Indizierung nicht bestätigt werden können, bleibt ein vollständiges Ziel erhalten und der Fehler
nennt die Datei sowie die Ungewissheit. Prüfen Sie diesen Pfad und den Backup-Index, bevor
Sie den Vorgang wiederholen.

Historische `.meta.json`-Einträge werden erst entfernt, nachdem der SQLite-Index dieselbe
Identität und dieselben Metadaten dauerhaft bestätigt hat. Ein Datenbankfehler, ein widersprüchlicher Datensatz oder
eine fehlgeschlagene Dateientfernung behält die Quelle für einen späteren Wiederholungsversuch bei. Dies schützt den Index;
es verifiziert nicht, ob ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, eine unvollständige Erfassung und ein leerer Erfassungsdurchlauf liefern einen CLI-Exit-Status ungleich null.
Wiederherstellungs- und Zeitplanänderungen erfordern eine positive Bestätigung.
Lesebefehle unterscheiden zwischen fehlenden Diagnosedaten und einem leeren Index und zeigen weiterhin
nicht abgedeckte Stacks an, wenn keine Backups oder Zeitpläne vorhanden sind. Ein zuvor fehlgeschlagener
geplanter Durchlauf bleibt eine Warnung in einer ansonsten erfolgreichen Statusabfrage.

`omnitron backup schedules` meldet neben den Zeitplänen und deren letzten Ergebnissen das effektive
Datenbank-Übertragungsbudget sowie `databaseFreshness` (`source: 'postgres-index'`, das inventarisierte lokale
PostgreSQL-Datenbanken in `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed` unterteilt, zuzüglich `unreachableStacks` und `inventoryIncomplete`,
die ebenfalls in `omnitron backup list` enthalten sind); `--json` liefert dieselben Diagnosedaten zurück.
Ein abgelaufenes Budget gilt als fehlgeschlagener Vorgang, niemals als erfolgreiches Teil-Backup.
PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und stoppen beim ersten SQL-Fehler.
Weder ein SQL-Fehler noch ein Timeout macht bereits auf das Ziel angewendete Anweisungen rückgängig:
Die Wiederherstellung erfolgt nicht in einer einzigen Transaktion. Lassen Sie schreibende Prozesse gestoppt und
prüfen Sie das Ziel, bevor Sie entscheiden, ob Sie erneut wiederherstellen oder auf andere Weise
wiederherstellen möchten.

Das Beenden eines lokalen Docker-Clients beweist nicht, dass sein Befehl im Container
gestoppt wurde. Die Pipeline meldet eine ungelöste Bereinigung, anstatt eine Beendigung zu behaupten.
Das Datenbankbudget gilt für jeden PostgreSQL-Dump oder jede Wiederherstellung auf diesem Daemon;
S3-Übertragungen und Tor-Archive haben separate Limits. Überschreibungen pro Datenbank und
eine verifizierte Beendigung von `exec`-Prozessen im Container sind nicht implementiert.

### Einen Vorgang prüfen und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle machen den bestehenden
`OmnitronBackups`-Vorgangsvertrag zugänglich. Sie verwenden dieselben Quittungen wie der Controller;
es gibt keine separate CLI-Job-Registry.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollendete Backup- und Wiederherstellungsversuche auf. Mit einer vollständigen UUID
liest es diesen Versuch einschließlich seines abschließenden Verlaufs aus. Die Prüfung ist schreibgeschützt.
Abbruch und Abgleich erfordern einen Administrator und genau die Revision,
die geprüft wurde. Eine veraltete Revision schlägt fehl, ohne eine neuere abzurufen und
die Aktion zu wiederholen.

`reconcile` beobachtet dieselbe Ausführung; es wiederholt niemals einen Dump oder eine Wiederherstellung.
`cancel` fordert den Eigentümer auf, diesen Versuch zu stoppen, und wartet auf dessen zeitlich begrenzte Bestätigung.
Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass dessen gestoppte
Ausführung bestätigt wurde, nicht dass ein Archiv erstellt wurde. Ein unvollendetes oder unbekanntes
Ergebnis gibt einen Exit-Code ungleich null und `BACKUP_OUTCOME_UNCONFIRMED` zurück, mit der vollständigen
Quittung im JSON-Fehler. Ein ungeprüfter Versuch behält seinen Ressourcenanspruch. Keiner der beiden Befehle stuft
ein unvollständiges Archiv hoch oder erfindet eine Container-ID, wenn deren Erstellung nicht bestätigt wurde.

In einem Backend, das mit `982499fb` gebaut wurde, trägt eine abgelaufene Datenbankübertragung den
Code `BACKUP_DEADLINE_EXCEEDED`. Lesen Sie deren `state`, bevor Sie handeln. Eine Quittung mit `failed`
bestätigt, dass die Ausführung beendet wurde. Eine Quittung mit `unknown` bedeutet, dass die Frist
abgelaufen ist und die Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft die
Quittung mit der Daemon-Diagnose einschließlich Übertragungsphase und Archiv-Byteanzahl.
Bei früheren Builds schlagen Sie den passenden geplanten Durchlauf oder Daemon-Fehler nach,
wenn eine Quittung nur `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup prüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Executor-Abgleich das Ergebnis eines
Datenbank-Backups nicht feststellen kann, kann ein Administrator `omnitron backup acknowledge` verwenden,
um ein neues Backup zuzulassen, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl speichert den authentifizierten Akteur, Grund, Zeitstempel und die geprüfte
Revision in der ursprünglichen Quittung. Ihr Status bleibt `unknown`; es gibt keinen
Abschlussnachweis und kein zertifiziertes Archiv. Vorhandene Archive und ungelöste Staging-Dateien
bleiben erhalten. Die alte Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf
die Datenbank beanspruchen, während Wiederherstellung und andere Auswirkungen auf diese Ressource blockiert bleiben,
bis der native Abgleich bestätigt, dass die alte Ausführung gestoppt wurde oder nicht mehr vorhanden ist.
Der Controller lehnt die Prüfung ab, solange er den Versuch noch besitzt oder ein
Runtime-Handoff vorbereitet. `backup operations` zeigt geprüfte unbekannte Versuche weiterhin an.

Ein Exit-Status von null bestätigt nur, dass die Prüfung festgeschrieben wurde. Prüfen Sie nach einer unterbrochenen
Antwort die ursprüngliche Quittung, anstatt die Entscheidung mit einer
neueren Revision zu wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen bei.

Bei einem Controller vor diesem RPC verwendet `--offline` dasselbe Vorgangsjournal.
Es erfordert, dass alle verwalteten Dienste über den regulären Lebenszyklus gestoppt sind, einen
sauberen Shutdown des aufgezeichneten Eigentümers samt nativem Prozessnachweis sowie eine ausgewählte Runtime,
die die Backup-Prüfung unterstützt. Der Befehl stoppt die Dienste **nicht** selbst. Bereiten Sie
vor diesem Pfad das Wartungsfenster und das Rollback vor; der normale Online-Befehl
erfordert auf einem fähigen Controller keinen Shutdown.

Sobald eine Prüfung aufgezeichnet wurde, lehnen Runtime-Auswahl, Backend-Austausch und Wiederherstellung
einen Controller ab, der ihren Verlauf und die Wiederherstellungsbeschränkung nicht bewahren kann.
Ein Rollback muss ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der
Ausführungseigentümer zu ihren vorherigen Versionen zurückkehren. Dies ist eine Zulassungsentscheidung,
keine Reparatur der fehlenden Ausführungsquittung.

Zeitpläne bleiben über Daemon-Neustarts hinweg bestehen; sie laufen nicht, während der Daemon gestoppt ist.
Aktive Erfassung, Wiederherstellung und geplante Aufbewahrung blockieren einen Backend-Handoff. Die Vorbereitung
pausiert die Zeitplanzulassung, und ein abgebrochener Handoff aktiviert persistierte Zeitpläne erneut.

Omnitron 0.4.9 schützt zudem explizite `OmnitronBackups.deleteBackup`-Vorgänge ab.
Die Archiventfernung erfolgt asynchron, sodass das Löschen großer Dateien weder
RPCs noch Heartbeats blockiert. Wiederherstellung und Löschung desselben Archivs werden serialisiert; unabhängige
Archive bleiben unabhängig. Eine Löschung wird erst bestätigt, nachdem die Dateien und der
Indexeintrag entfernt wurden. Prüfen Sie bei einem Fehler die gemeldete ID vor einem erneuten Versuch:
Dateien können bereits entfernt sein, während der Index noch eine unvollständige Bereinigung festhält.
Das Auflisten schließt diese Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron k8s pods [namespace]` | Kubernetes-Pods auflisten |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Ein Deployment skalieren |

## Nodes (Infrastruktur-Maschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische oder virtuelle Maschinen für Flottenoperationen und
Remote-Deployments. Anders als `remote daemons` sind Nodes SSH-Ziele, auf denen
möglicherweise ein Daemon läuft oder auch nicht.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron node list` (Alias `ls`) | Registrierte Nodes und zuletzt beobachtete Konnektivität. `--json` gibt vollständige IDs in `data.nodes` zurück. |
| `omnitron node add ...` | Node registrieren (siehe Flags unten) |
| `omnitron node update <id> ...` | Node aktualisieren |
| `omnitron node remove <id>` (Alias `rm`) | Node entfernen |
| `omnitron node check [id]` | Konnektivitätsprüfung (alle Nodes, falls ausgelassen) |
| `omnitron node ssh-keys` | Verfügbare SSH-Schlüssel aus `~/.ssh/` auflisten |
| `omnitron node reconcile <node>` | Historische unverifizierte Metriken prüfen; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Test-Vorfall](./observability.md#alert-drill) von einem registrierten Worker in die Warteschlange stellen und verifizieren. Erfordert einen Administrator. |

Verwenden Sie `omnitron --json node list` für die Flottenautomatisierung. Jeder Node enthält seine vollständige ID, Endpunkte, Runtime, Tags und den aktuellsten Status. Ein Null-Status bedeutet, dass dem Controller noch keine Beobachtung vorliegt. Derselbe Befehl funktioniert auch gegen ältere Controller.

Browser- und CLI-Tools, die rohe Node-Check-Ergebnisse auswerten, können
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` sowie die Typen `OmnitronCheck` /
`OmnitronFinding` aus `@omnitron-dev/omnitron/node-check` importieren. Dies klassifiziert
jede Beobachtung als `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
sodass SSH-Timeouts oder fehlerhafte Ausgaben niemals fälschlicherweise als `not-installed` oder
`not-running` interpretiert werden.

Für die SSH-Schlüsselauthentifizierung speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird für einen Inline-Schlüssel **Keep stored key** angezeigt. Das Ändern von Host, Port oder SSH-Konto eines Nodes erfordert eine explizite Auswahl der Zugangsdaten. Bestehende Inline-Schlüssel werden beim Start in den Vault verschoben. Ist der Vault nicht verfügbar, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten und der Controller meldet die ausstehende Migration.

`node reconcile` arbeitet schreibgeschützt, sofern `--restore` nicht angegeben wird. Es vergleicht aufbewahrte
Quell-Samples anhand des ursprünglichen Zeitstempels, des Werts und der normalisierten
Labels mit PostgreSQL. Übereinstimmende Samples werden wiederverwendet; fehlende Samples werden über die
dauerhafte Speichertransaktion von Titan wiederhergestellt. Die Quelle akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ist standardmäßig `1` und akzeptiert `1..2000`; eine Seite enthält höchstens 256 Einträge
und 2 MiB. Die JSON-Ausgabe enthält Zählerstände, ungelöste Quellzeilen sowie ein `continuation`-Objekt.
Setzen Sie dessen `after`, `through` und `epoch` mithilfe von `--after`, `--through` und
`--epoch` fort. Nach einer fehlgeschlagenen Bestätigung wiederholen Sie denselben Cursor. Das Wiederholen einer
abgeschlossenen Reparatur erzeugt keine neuen Samples.

Die Quelle muss das Reconciliation-Protokoll unterstützen. Ein älterer Node ohne
unverifizierte Einträge antwortet als No-Op. Bereiten Sie für einen älteren Node mit Lücken ein
kompatibles Update oder einen geprüften Maintenance-Worker vor; der Befehl führt nicht stillschweigend
SSH-Code aus. Siehe [historischer Abgleich](./cluster.md#reconcile-historical-metric-receipts).

### `omnitron node add`-Flags {#omnitron-node-add-flags}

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
sendet das Passwort oder die Schlüssel-Passphrase ab, und **Ctrl+C** bricht ohne Änderung am Node ab.
Eine Pipe wird bis zum EOF gelesen; ein abschließendes LF/CRLF wird entfernt, während Leerzeichen erhalten bleiben.
Die Eingabe ist auf 64 KiB begrenzt. Secrets sind niemals Befehlszeilenargumente.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Bei `node update` gehört das Secret zur registrierten Authentifizierungsmethode des Nodes, sofern
`--ssh-auth` diese nicht ausdrücklich ändert. Ein bestehender, schlüsselauthentifizierter Node erhält somit eine
Schlüssel-Passphrase, ohne dass `--ssh-auth key` wiederholt werden muss.

## Webapp (Console-UI) {#webapp-console-ui}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron webapp build` | Das React- + Vite-Bundle bauen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt explizit den zu dieser Instanz gehörenden Container |
| `omnitron webapp stop` | Die Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Status und veröffentlichte Adresse des Containers auslesen |
| `omnitron webapp open` | Console öffnen und bei Bedarf vorübergehend starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 bietet einen einheitlichen Console-Lebenszyklus für CLI und Daemon. Start nutzt
den lokalen Administrator-Socket des aktiven Daemons sowie dessen konfigurierte Ports und
Veröffentlichungsrichtlinie. Status und Stop prüfen Docker unabhängig davon, sodass ein ausgefallenes
Backend das Stoppen seiner Console nicht verhindert. Ein aktives geprüftes Runtime-Update
reserviert Console-Änderungen, bis dessen Quittung einen Endzustand erreicht.
Diese lokalen Lebenszyklus-Operationen verwenden natives macOS/Linux-Locking.

Alle fünf Befehle unterstützen das globale `--json`. Die Build-Ausgabe enthält `distPath` und
`durationMs`; die Subprozess-Ausgabe des Builders wird erfasst. Start meldet die beobachteten Werte
`running`, `healthy`, `port`, `url` und `autoStart`; Stop meldet `stopped` und
`autoStart`. Ein `autoStart` mit Wert null bedeutet, dass keine gespeicherte Daemon-Konfiguration zum
Aktualisieren vorlag. Open wartet auf den System-Browser-Launcher und meldet `browserOpened`
sowie, ob die Console zuvor gestartet wurde.

Lebenszyklus-Fehler unterscheiden zwischen `outcome: "not-started"` (zum Beispiel wenn der Daemon
fehlt), `"unknown"` (die Container-Operation ist fehlgeschlagen und hat möglicherweise Teiländerungen
vorgenommen) und `"applied"` (die Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt,
wie das Öffnen des System-Browsers, ist fehlgeschlagen). Ein „applied“-Ergebnis
stellt kein Rollback dar. Prüfen Sie `omnitron --json webapp status`, bevor Sie einen erneuten Versuch starten.


## Wissensdatenbank (MCP) {#knowledge-base-mcp}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron kb mcp` | MCP-stdio-Server für KI-Assistenten starten |
| `omnitron kb index [--full] [--watch]` | Wissensdatenbank neu indizieren |
| `omnitron kb status` | Zustand und Statistiken des KB-Index |
| `omnitron kb query <question>` | Eine Abfrage gegen die KB testen |

## Exit-Codes {#exit-codes}

| Code | Bedeutung |
| ---- | --------- |
| `0`  | Erfolg |
| `1`  | Allgemeiner Fehler (Daemon nicht erreichbar, Autorisierungs-/RPC-Fehler, Konfigurationsfehler, fehlgeschlagene Prüfung oder Blocker) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, `migrate verify`-Prüfsummenabweichung, nicht verfügbarer `OmnitronCluster` bei `cluster status` oder unvollständige Nachweise bei `stack diagnose` / `release status` |
| `130` | Unterbrochen durch `Ctrl+C` (`SIGINT`) |

In Kombination mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder
Agent-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — für beliebige skriptbare Prüfungen
  an `jq` weiterleiten.
- **`omnitron logs my-app -f --grep error`** — Live-Ausgabe auf ein
  akutes Muster eingrenzen.
- **`omnitron exec my-app users findById '"u_42"'`** — beachten Sie den
  in Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — zu prüfen, was bereits läuft,
  verhindert einen versehentlichen Doppelstart.
- **`omnitron --json`** in Agent-Workflows — parsen Sie niemals die
  formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` erstellt und verifiziert Artefakte aus Projekt- und Runtime-Commits.
Siehe [Releases und Verifizierung](./releases.md) für Befehle zu Build, Attestierung,
Artifact-Store-Übertragung und Aufbewahrung.

Verwenden Sie `omnitron release status <project>`, um aktuelle Stack-Zustände, Node-Erreichbarkeit
und Anwendungszahlen neben den zuletzt aufgezeichneten Deployments einzusehen.
`--json` enthält dieselben Nachweise. Exit-Code `2` signalisiert eine unvollständige Antwort,
einschließlich einer nicht gemeldeten aktuellen Release-Identität; dies darf nicht als
„nichts deployed“ interpretiert werden. `release list` und `show` beschreiben Controller-Artefakte
und den Audit-Verlauf, stellen jedoch keine Aussage darüber dar, dass diese Artefakte aktuell laufen.

`omnitron release status <project> --inspect-installed` ergänzt eine explizite, schreibgeschützte
Inspektion der aufbewahrten Archive, des Bootstraps und des gemeldeten Framework-Builds jedes Stacks.
Anwendungen werden dabei weder neu gestartet noch werden deren Startnachweise verändert. Archiv-SHA-256
und Byte-Anzahl identifizieren jedes passende Katalog-Release; Modifikationen,
mehrdeutige Treffer und nicht verfügbare Node-Backends bleiben sichtbar. JSON führt diese
Ergebnisse in `installed`, getrennt von verifizierten Startquittungen und dem Audit-Verlauf.
Ein passender Bootstrap ist nur eine Teilprüfung und kein Beweis für den gesamten installierten oder geladenen Code.
Die Operation steht Viewern zur Verfügung und unterliegt Node-, Archiv- und Zeitlimits.

## Weitere Betriebsbefehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Account-Tool des Projekts auf einem Remote-Stack aus. `--username` legt einen Account an und speichert das generierte Passwort im Vault; `--show` und `--census` prüfen ihn. `--remove` erfordert die Account-ID. Das Projekt stellt sein Rollenmodell und die Tool-Implementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Liest standardmäßig die Gateway-Wartungssperre aus. `on --minutes 15` setzt eine zeitlich begrenzte Sperre; `off` hebt sie auf. Übergeben Sie `--user-hold <hex>` zusammen mit `--json` (wobei `--minutes` nicht zulässig ist) für die geprüften User-Pair-Wartungsaktionen `review`, `hold`, `verify` und `release`. |
| `omnitron remote restart <alias> <app>` | Startet die benannte Anwendung auf einem registrierten Remote-Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Account auf. Identische Importe verwenden den unveränderlichen Katalogeintrag erneut. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` reicht den Plan ein, nachdem jeder Node qualifiziert wurde. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Einreichung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan (einschließlich `Selection revision at preflight <N>` / `preflightSelectionRevision`) und das Ergebnis jedes Servers aus. Verwenden Sie `--wait`, um den Vorgang zu verfolgen. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Prüft ein unsicheres Ergebnis anhand aktueller Node-Nachweise (verwenden Sie `--superseded-by`, wenn Sie gegen einen neueren versiegelten Commit abgleichen). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Befehle für die registrierte Linux-Systemauslieferung, die Empfängeraufnahme und die passive Wiederherstellung von Stage-Fences. Siehe [Linux-Systemauslieferung](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Befehle für die Auslieferung von Linux-User-Manager-Paaren, die Planbindung und die einmalige residente Übergabe. Siehe [Linux-Systemauslieferung](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Hält unveränderliche statische Asset-Pools über Releases hinweg auf einem Remote-Node oder lokal (`--local`) vor. Siehe [Unveränderliche statische Asset-Pools](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokaler Unix-Socket-Custodian-Workflow für die bilaterale Ed25519 + X25519-Freigabe bestehender Infrastruktur-Bindings. Siehe [Beibehaltene Infrastruktur-Bindings](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Prüft lokal installierte Agent-Studio-Provider-CLIs und die Adapter-Bereitschaft. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Verbindet einen lokalen Subscription-Adapter mit einem Projekt-Workspace oder Planungsraum. Siehe [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Erstellt und installiert Omnitron auf registrierten Nodes. Starten Sie mit `--dry-run`; `--keep` steuert beibehaltene Versionen. Ein nicht sauberer Arbeitsbaum erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Generiert ein Vault-Secret, ohne dessen Wert auszugeben. `--bytes` akzeptiert 16–1024, Standard 32; `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generiert ein zusammengehöriges RPC-Passwort und einen bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Prüft Dienste auf dem Remote-Host, ohne sie zu verändern. Optionale wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel für Zugangsdaten werden abgelehnt. |
| `omnitron audit` | Listet Änderungen an der Control Plane auf, neueste zuerst. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Setzen Sie eine Seite mit `--before-id <entry-id>` fort; kombinieren Sie die beiden Cursor-Optionen nicht. `--limit` akzeptiert 1–500, Standard 50. |

Modi zur Account-Bereinigung gehören zum Tool des Projekts: `--leftovers` führt eine
Bestandsaufnahme durch, `--leftovers rehearse` zeigt eine Vorschau der Entfernung in zurückgerollten Transaktionen,
und `--leftovers apply` fordert eine festgeschriebene Entfernung an. Prüfen Sie die Bestandsaufnahme und die
Projektrichtlinie, bevor Sie eine Bereinigung anwenden.

Fleet-Plan-Receipts legen für jedes Ziel die `backupOperations` offen. Die CLI und Console
zeigen deren IDs, Revisionen und Ressourcen an, bevor der Plan angewendet wird. Abgeschlossene
Archive bleiben verfügbar. Ein beendeter Versuch erfordert keinen Abbruch; geänderte oder
neue aktive Versuche erfordern eine erneute Prüfung. Ein automatisches Rollback besitzt keine Berechtigung,
Backups abzubrechen, die nach der Planung gestartet wurden.

## Fleet-Wiederherstellung und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` fordert den ausgewählten Node auf, eine
Bundle-Aktivierung anhand ihres Receipts wiederherzustellen. Verwenden Sie das von der jeweiligen
Operation erzeugte Receipt; die Wiederherstellung ist kein neues Release und kein Befehl zum Bereitstellen beliebiger Dateien.

`omnitron infra ingress` verwaltet den vom Host verwalteten Ingress unabhängig von Anwendungs-Stacks.
Manifestgesteuerte Operationen verwenden `expectedGeneration` für Compare-and-Swap-Prüfungen,
sodass ein veralteter Plan keinen neueren Eigentümerstatus überschreiben kann:

- `omnitron --json infra ingress configure <host.json>` — einmalige unveränderliche Einrichtung des Host-Proxys
- `omnitron --json infra ingress status` — konfigurierte und beobachtete Generationen, `ownerRevisions` und `recoveryPending` auslesen
- `omnitron --json infra ingress check <manifest.json>` — schreibgeschützte Aufnahmeprüfung (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — unveränderliches Staging + echtes `nginx -t` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück)
- `omnitron --json infra ingress apply <manifest.json>` — atomare Symlink-Veröffentlichung + Loopback-Bestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — einen `(project, stack, app)`-Eigentümer entfernen
- `omnitron --json infra ingress restore <manifest.json>` — einen Eigentümer mithilfe von `fromGeneration`, `expectedGeneration` und `expectedOwnerRevision` zurücksetzen
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — eine initiale Legacy-Origin-Übergabe mit Sequenz 1 zurückrollen, bevor ein weiterer Mandant beitritt
- `omnitron --json infra ingress recover` — ein unterbrochenes Veröffentlichungs- oder Takeover-Journal abgleichen

Siehe [Vom Host verwalteter öffentlicher Ingress](./infrastructure.md#host-owned-public-ingress) für Manifest-Schemas und Voraussetzungen für die Übernahme.

Bewahren Sie für ein kontrolliertes Wartungsfenster die Domains, TLS-Einstellungen und
reservierten Ports des Eigentümers und verwenden Sie `[{ "path": "/", "deny": 503 }]` für die Locations jeder Route.
Validieren und wenden Sie dies an, bevor Sie dessen Dienste oder statische Mounts ändern. HTTPS gibt
`503`, `Retry-After: 60` und `Cache-Control: no-store` zurück; andere Eigentümer behalten ihre
Routen. Bewahren Sie die vorherige Generation und die Eigentümerrevision der Wartung für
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

Siehe [Console-Zugriff](./access.md) für Passworteingabe, Account-Paginierung und atomare Rollenänderungen. Siehe [SSH-Workspace](./terminal.md) für unabhängig verifizierte Host-Pins, Sitzungseigentümerschaft und das Trennen mit `Ctrl+]`.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signiert die geprüfte Registrierung auf dem Offline-Inbetriebnahme-Host. Geben Sie `--key-file` und `--output` an, um die öffentliche signierte Registrierung zu schreiben. [Wiederherstellung des Installations-Eigentümers](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effektive RPC-Berechtigungen des laufenden Daemons |
| `omnitron access users` | Sicheres Account-Verzeichnis mit Fortsetzungs-Cursor |
| `omnitron access create` | Legt einen Account mit einem Passwort an, das über eine verborgene Eingabeaufforderung oder stdin eingelesen wird |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Widerruf der Sitzung |
| `omnitron access revoke` | Widerruft die Sitzungen eines Accounts |
| `omnitron node ssh-key` | Prüft einen Host-Fingerprint oder vertraut ihm explizit |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Listet Sitzungen auf, die diesem Aufrufer gehören |
| `omnitron terminal close` | Schließt ein eigenes Terminal |

## Datei-Workspace {#file-workspace}

`omnitron files` teilt sich den auditierten Dateidienst mit Console. Zu den Befehlen gehören `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden ein beobachtetes `--version`. Für ein einzelnes Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Siehe [Datei-Workspace](./files.md) für Flags, Beispiele, Eigentümerschaft, Limits und Wiederherstellung.

Das JSON von Stack-Stop/-Status enthält eine dauerhafte `stopOperation` mit Bestätigung pro Node.
Eine verlorene Antwort gilt als unbestätigt, und die CLI beendet sich mit einem Fehler, bis jeder erforderliche Node
den Stopp bestätigt. Siehe [Bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Wiederholungsversuche, bestehende Zuweisungs-Bindings und Upgrade-Voraussetzungen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was die einzelnen Komponenten tun
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich tun
- [Services-Referenz](./services-reference.md) — die RPC-Oberfläche, auf die jeder
  CLI-Befehl abzielt
- [Console](./console.md) — das GUI-Äquivalent
