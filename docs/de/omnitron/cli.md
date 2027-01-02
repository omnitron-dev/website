---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Schlagen Sie Befehle nach Aufgabe nach, prüfen Sie, wozu eine Überprüfung autorisiert, und finden Sie den passenden Betriebsleitfaden."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "fcd251b3df3a9498"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist die einzelne ausführbare Datei. Verwaltungsbefehle nutzen Netron RPC
über `~/.omnitron/daemon.sock`. Lokale Build-, Konfigurations- und Migrationsbefehle
werden direkt im CLI-Prozess ausgeführt; Anwendungsmigrationen können auch ohne
laufenden Daemon ausgeführt werden.

Verwenden Sie `omnitron <group> <command> --help`, um die Optionen in Ihrer Installation zu prüfen. Diese Seite orientiert sich an der [Quellrevision im API-Index](../reference/api-index.mdx). Einige Befehle erfordern einen neueren Controller als den in einem veröffentlichten Paket enthaltenen.

## Einen laufenden Node prüfen {#check-a-running-node}

Beginnen Sie mit schreibgeschützten Prüfungen. Ersetzen Sie `edge` durch einen Namen aus der Liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Was Sie wissen möchten | Wo Sie nachsehen können |
| --- | --- |
| Welcher Code hat die Anfrage gesendet? | Die CLI-Version gehört zu dem Rechner, auf dem der Befehl ausgeführt wird – auch bei einer Remote-Anfrage. |
| Wurde der gesamte Node aktualisiert? | Vergleichen Sie Paket und Git-Commit in jeder Backend-, Owner- und Guardian-Zeile. Bei einer Backend-Übergabe können die anderen Rollen auf einem älteren Build verbleiben. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung sowie die Owner-Epoche, bevor Sie den Prozesszustand interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse enthalten. Vergrößern Sie Ihr Terminal und lesen Sie die eingerückten Prozesszeilen für Namen, Zustände und PIDs. Ein Bindestrich bedeutet, dass für diese Zeile keine PID übermittelt wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` für die Health- und Release-Bestätigung. Ein Prozess im Online-Zustand kann noch auf eine Abhängigkeit warten. |

Ältere Peers lassen möglicherweise eine Version oder Kindprozesse weg. Behandeln Sie `not reported` als fehlenden Nachweis. Für die Automatisierung rufen Sie `omnitron --json remote status edge` auf und werten Sie die zurückgegebenen Rollen und Anwendungsgenerationen aus.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage aus und geben Sie die Namen aus `omnitron stack list` ein. Dieser
Builder formatiert ausschließlich schreibgeschützte Befehle. Die Namen bleiben in Ihrem Browser.
Führen Sie den erzeugten Befehl selbst gegen den gewünschten Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie anschließend auf zwei fehlerfreie Beobachtungen
derselben Prozesse. Ändern Sie `reports` und `dev` auf Ihr Projekt und Ihren Stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Zwischen den Beobachtungen kann ein Ersatzprozess online gehen.
Die CLI prüft die Generation, PID und Neustartanzahl jedes Prozesses zusammen
mit den Release-, Start- und Infrastrukturnachweisen. Eine Änderung der Identität
startet ein neues Beobachtungspaar. Eine Zeitüberschreitung lässt den Stack unverändert.

Falls eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management),
bevor Sie sich für einen Start entscheiden. Vergleichen Sie den Vorgang bei einer Remote-Übertragung
mit dem [Deployment-Protokoll](#trace-a-deployment). Sie können denselben Umfang auch
[in Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Umgebungsvariable                | Wirkung                                                      |
| ----------------------------------------- | ------------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Maschinenlesbares JSON; unterdrückt Spinner und Formatierung |
| `--version`                               | CLI-Version ausgeben                                         |
| `--help`                                  | Hilfe für den jeweiligen Befehl                              |

Befehle, die `--json` unterstützen, geben ein `{ "ok": true, "data": ... }`-Ergebnis
auf stdout zurück; Fehler verwenden `{ "ok": false, "error": ... }` auf stderr. Die Maschinenausgabe
stellt einen expliziten Aktionsvertrag dar. Nicht unterstützte Befehle weisen das Flag **vor dem
Laden oder Ausführen ihrer Aktion** mit Exit-Code `2`, dem Code
`JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"` zurück; sie führen die
Operation nicht aus, um sich danach über deren Ausgabe zu beschweren. Dies gilt auch für
`OMNITRON_OUTPUT=json`, verschachtelte Befehle und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet
`JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Seine Operation wurde möglicherweise
abgeschlossen: Prüfen Sie den Zustand, bevor Sie es erneut versuchen. Endliche Befehle validieren ihre Ausgabe
und leeren stdout und stderr vor dem Beenden, sodass große Log-Exporte vollständig bleiben,
wenn sie per Pipe an einen anderen Prozess weitergeleitet werden. Prüfen Sie sowohl das JSON-Ergebnis als auch den Exit-Status.

## Befehlsübersicht {#command-index}

| Gruppe | Befehle |
| ------ | ------- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Ersetzung** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokale Runtime-Updates** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **OS-Überwachung** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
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
in einer privaten SQLite-Datenbank, ohne Anwendungen zu starten. Der Befehl erfordert Admin-Rechte,
verwendet begrenzte separate Leseprozesse und gibt Fehler pro Anwendung zurück, während
die letzten erfolgreichen Metadaten erhalten bleiben. Lesezugriffe auf den Graphen bleiben für Viewer verfügbar.
Aktualisieren Sie nach dem Neubau von Anwendungen oder Abhängigkeiten; prüfen Sie Quell-/Erfassungszeiten sowie
Abdeckungswarnungen mit `project topology` oder `topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um die
Deklarationen eines vorbereiteten Kandidaten für einen eigenständig verwalteten lokalen Stack auszulesen.
Die Administration kann diese erfassen, während das vorherige Release läuft. Siehe
[Vorbereitung lokaler Releases](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` vergleicht die deklarierte
`capacity`-Richtlinie des Stacks mit den konfigurierten, bereiten und geplanten Replikaten und
übernimmt zulässige Ergänzungen optional in den Topologie-Entwurf.

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte und beobachtete
Platzierung aus. `export` schreibt portables JSON; `draft <project> <stack> <file>` speichert einen
revisionsgeschützten Entwurf; `plan` validiert ihn; `apply <project> <stack> <plan-id>`
übernimmt dieses Ziel. Die Übernahme ändert weder die ausführbare Konfiguration noch führt sie eine
Migration aus. Siehe [Topologie-Prüfung, Berechtigungen und Limits](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig `omnitron.migrations.ts`.
`--config` wählt eine Konfiguration aus; `--daemon` wählt explizit die
Daemon-Datenbank aus. `up --dry-run` erzeugt eine Vorschau, `up --to NAME` wählt ein Präfix aus und
`down --steps N` macht ein Suffix rückgängig. `verify` wird mit Code 2 beendet, wenn die Integrität
unbekannt oder inkonsistent ist. Ein direktes `up` und `down` erfordert eine Standalone-Installation. Für Schemaänderungen an einem geclusterten Controller verwenden Sie den überprüften Backend-Schema-Workflow. Siehe [Migrationskonfiguration und Wiederherstellung](./migrations.md).

## Backend-Austausch {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon eine residente Ausführung unterstützt. `backend upgrade <sealed-dist> [--from-check <file>] --check` validiert ein Kandidaten- und ein Rollback-Artefakt. Ohne `--check` ersetzt es nur ein Backend im Resident-Modus. `backend abort <checkpoint>` bricht die Vorbereitung vor der Stilllegung ab; `backend recover <checkpoint>` verweigert die Verdrängung eines unbeteiligten laufenden Backends; es kann einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde. Übergeben Sie `--check` (`omnitron --json backend recover <checkpoint> --check`) für eine schreibgeschützte Prüfung einer unterbrochenen Aktivierung, während die öffentliche Backend-API nicht verfügbar ist; `--check` erteilt niemals die Kontrolle, schreibt keine Quittungen und startet kein Backend. Die Ausführung einer geprüften Wiederherstellung (`--review <sha256>`) erfordert einen expliziten Modus: `--certified-source` (ohne Checkpoint; für eine verwaltete macOS-Benutzerinstallation, deren wiederhergestellte vorbereitete Quelle ein Bereitschaftszertifikat veröffentlicht hat und anschließend unter einem `unconfirmed`-Hold beendet wurde), `--current-state` (ohne Checkpoint) oder `--certified-candidate` (das sowohl ein positionales `<checkpoint>` als auch entweder `--check` oder `--review <sha256>` erfordert). Die Übergabe von `--review` mit einem bloßen positionalen `<checkpoint>` ohne `--certified-candidate` wird abgelehnt, sodass eine Prüfung nicht versehentlich eine Wiederherstellung ausführen kann.

`omnitron backend install <sealed-runtime>` kopiert ein verifiziertes Release ohne Aktivierung in den dauerhaften Speicher (wobei `receiverRetentionProtocol: 1` für administrative Empfänger-Installationen und `RuntimeCopyRefused`-JSON mit `kind: 'runtime-copy-refused'` ausgegeben wird, wenn Reserveprüfungen vor dem Kopieren den Vorgang verweigern). `omnitron backend installation [--recovery] --json` meldet die Startauswahl, eine unvollständige Aktivierung sowie (mit `--recovery`) Wiederherstellungsdatensätze. `omnitron backend select <sha256>` wählt ein installiertes Release nur aus, während das Backend und der Execution-Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dieses schreibt die Auswahl nach erreichter Bereitschaft fest und bewahrt das Rollback auf. Der stabile Launcher ist `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI und behält dabei den separaten Verwaltungs-Bootstrap für die Wiederherstellung bei. Wenn ein vorheriges Update den Launcher auf einem älteren Release belassen hat, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dadurch wird die ausgewählte installierte Runtime verifiziert und der Launcher unter der Installationssperre atomar aktualisiert. Es wählt weder ein anderes Backend aus noch startet es Dienste oder Anwendungen neu und verweigert eine unvollständige Aktivierung. Reguläre Hilfe- und Versionsaufrufe lesen die private Auswahl, ohne die vollständige Zulassung der Backend-Artefakte zu wiederholen; Backend-Starts und -Übergänge verifizieren weiterhin die vollständige versiegelte Runtime.

Bevor Sie einen Owner-Neustart planen, installieren Sie den Kandidaten und führen Sie anschließend dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Das Ergebnis identifiziert das aktuelle und das vorgeschlagene Release sowie den Migrationsumfang; die Übergabe von `--check-return <selected-sha256>` (inkompatibel mit `--schema-plan`) verifiziert sowohl Deployment- als auch Rückkehr-Runtimes, bidirektionale Migrationen und Live-Kaltstart-Infrastrukturvorschauen in einer einzigen schreibgeschützten Prüfung (`returnCheck`). Das JSON meldet außerdem `directPairRestartProtocol: 1`, wenn ein direkter kalter A→C-Austausch unterstützt wird, sowie `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) für über Benutzerdienste vom Controller verwaltete Apps, die vor einem Owner-Wechsel eine erneute Auslieferung oder Quittungsprüfung benötigen. Sie können diese Prüfung ausführen, während Anwendungen online sind. Die Auswahl wiederholt die Prüfungen unter der Installationssperre, nachdem das Backend und der Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht sein vollständiges SQLite-Migrationsregister in beiden Releases. Controller, eingebundene Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Register. Geänderte Worker-Migrationen erfordern einen separaten Datenübergang. Eine erfolgreiche Kalt-Auswahlprüfung belegt keine Live-Owner-Kompatibilität. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Eine warme Backend-Prüfung erfordert `backendHandoffReviewProtocol: 1` auf dem Controller und dem Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften Controller, den Konfigurations-Digest und die genauen Backup-Versuche. Bei der Anwendung können nur diese eigenen Versuche über ihre Journal-Revisionen abgebrochen werden. Der Kandidat validiert vor der Stilllegung weiterhin den eingefrorenen Checkpoint; die Prüfung veröffentlicht kein Wiederherstellungszertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang. Ein eigenständiges Upgrade holt in diesem Befehl eine neue Zulassung ein; ein separates `--check` ist eine Inspektion, keine dauerhafte Genehmigung. Fleet- und Local-Sync-Pläne behalten ihre geprüfte Autorität über Aufrufe hinweg bei.

Für unterstützte unabhängige Dienste zeichnet `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan> [--check]` validiert ihn oder wendet ihn an bzw. setzt ihn fort, während der Execution-Owner und die Anwendungsprozesse erhalten bleiben. Das bestehende Backend-Release wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank und speichert einen Plan für explizit geprüfte kompatible Ergänzungen. `omnitron backend schema apply <plan>` wendet ihn unter der gemeinsamen Migrationssperre an oder setzt ihn fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie die genaue Datenbankhistorie. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder Rollback zwischen seinen beiden versiegelten Releases. Legacy-Bridges, geänderte Definitionen, fremde Datenbanken und lokale Node-Schema-Übergänge werden abgelehnt.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine Kaltauswahl nach einer bereits angewendeten Master-Erweiterung zu. Es prüft die private veröffentlichte Quittung, die ursprünglichen versiegelten Releases, die tatsächliche Datenbank und die vollständige Migrationshistorie. Ein späterer Kandidat muss exakt denselben Master- und Node-Migrationsbaum aufweisen wie das Ziel des Plans. Der Befehl inspiziert die Datenbank nur; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Die eigentliche Auswahl erfordert weiterhin ein gestopptes Backend und einen gestoppten Owner. `--check` führt zudem die reguläre Infrastrukturprüfung durch und kann ablehnen, solange ein anderer Vorgang noch ungelöst ist.

Verwenden Sie die CLI des Kandidaten für `backend upgrade --check`. Es prüft die deklarierten Lebenszyklusverträge des Owners vor dem Entleeren (Draining) oder Delegieren; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, sofern das Backend diese meldet.

### Wiederherstellung nach einem Absturz des Execution-Owners {#recover-after-an-execution-owner-crash}

Ein unsauberes Beenden des Owners kann Anwendungsprozesse aktiv zurücklassen. Ein neuer Owner kann deren native Prozess-Handles nicht übernehmen, und ein regulärer Start verweigert eine unsaubere Quittung aus demselben Systemstart. Bewahren Sie die Absturzbelege auf und bereiten Sie ein Node-spezifisches Draining sowie ein Rollback vor, bevor Sie überlebende Anwendungen stoppen.

Unter macOS mit launchd oder Linux mit systemd-Systemdiensten versiegelt `omnitron backend owner-reconcile prepare <worker-pids>` einen privaten Wiederherstellungsplan. Geben Sie jede vor dem Absturz aufgezeichnete Anwendungs-, Worker- und Nachfolge-PID als kommagetrennte Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslebensdauern, den Host-Boot, konfigurierte Dienste, das Controller-Journal und die unsaubere Owner-Quittung. Linux erfasst zudem die konfigurierten cgroups; macOS erfasst die launchd-Domäne, die native Boot-Sitzung, beobachtete Nachfolgeprozesse und deren beibehaltene Prozessgruppen. Der Befehl schreibt nur private Plan-/Siegeldatensätze; er öffnet kein SQLite, stoppt keine Dienste und sendet keine Signale an Anwendungen. Geänderte oder unversiegelte Legacy-Pläne erfordern eine neue Vorbereitung.

Nach dem separat genehmigten Draining erfordert `omnitron backend owner-reconcile acknowledge <absolute-plan>`, dass die alten Owner-Identitäten beendet sind, beide konfigurierten Dienste gestoppt sind, beobachtete Eigentümergruppen leer sind, jede aufgezeichnete Lebensdauer erloschen ist und Ausführungs-Sockets im Kernel fehlen. Unbekannte oder unvollständige Beobachtungen sowie eine geänderte Konfiguration, ein geändertes Journal, eine geänderte Boot-Sitzung oder ein geänderter Plan verweigern die Wiederherstellung. Nur ein nachweislich verwaister Owner-Socket darf entfernt werden. Die ursprüngliche unsaubere Quittung wird archiviert; sie wird niemals geändert, um ein sauberes Herunterfahren vorzutäuschen.

Unter macOS deckt dieser Nachweis die angegebenen Identitäten, beobachteten Nachfolgeprozesse und beibehaltenen Prozessgruppen ab. Reguläre launchd-Benutzer verfügen über keine zu cgroups gleichwertige Eingrenzung: Ein bereits abgekoppelter und neu zugeordneter (reparented) Prozess, der nie in dieser Kohorte aufgezeichnet wurde, lässt sich nicht zuverlässig ermitteln. Schließen Sie unabhängig aufgezeichnete Nachfolgeprozesse ein und überprüfen Sie das Draining; behandeln Sie eine leere Prozessnamensuche nicht als Beleg. Die nativen Beobachtungen über `ps`, `launchctl`, `sysctl` und `lsof` müssen allesamt erfolgreich sein.

Die macOS-Boot-Grenze verwendet `kern.bootsessionuuid`, gemeinsam mit der Prüfung der Prozesslebensdauer. Historischer `kern.boottime`-Text kann driften, während derselbe Kernel weiterläuft; ein geänderter Zeitstempel beweist niemals einen Neustart. Eine unsaubere Legacy-Quittung benötigt selbst bei abweichendem Text einen expliziten Abgleich. Ein neuer Plan bindet die aktuelle UUID und bewahrt dabei die vollständige ursprüngliche Quittung sowie deren Hash auf. Alte Pläne, die auf Boot-Zeit-Text basieren, müssen neu vorbereitet werden. Echt saubere Legacy-Quittungen bleiben für den normalen Start berechtigt. Veraltete oder fehlerhaft formatierte Log-Writer-Identitäten bleiben unbestätigt, solange ihre PID aktiv ist; Diagnosen erläutern die Unsicherheit, und die Wiederherstellung fährt erst fort, nachdem das native Prozessende festgestellt wurde.

Ein kompatibler Ersatz-Owner verbraucht die Bestätigung einmalig unter einer Kernelsperre, bevor er Anwendungen startet. Linux verwendet `flock`; macOS verwendet sein natives `lockf`. Node behält den gesperrten Dateideskriptor nach Beendigung des Hilfsprogramms bei; der Tod des Prozesses gibt ihn frei, ohne eine Sperrdatei zu löschen oder einer veralteten PID zu vertrauen. Ein dauerhafter Verbrauchsdatensatz verhindert zudem eine Wiederholung (Replay), falls die abschließende Veröffentlichung der Bestätigung fehlschlägt. Diese privaten Datensätze schützen vor versehentlichen Wettlaufsituationen (Race Conditions) und unterbrochener Wiederherstellung; sie sind keine Beglaubigungen gegenüber einem anderen Prozess mit derselben Dateisystem-UID.

Ein fehlgeschlagener Start erfordert einen neuen Plan und frische native Belege. Eine ältere Runtime ohne diesen Wiederherstellungsvertrag kann erst wiederhergestellt werden, nachdem ein Ersatz ein echt sauberes Herunterfahren abgeschlossen hat. Versprechen Sie nach einem weiteren Owner-Absturz kein bedingungsloses Rollback auf alte Binärdateien. Eine automatische Übernahme verwaister Prozesse ist nicht implementiert.

Siehe [Anforderungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` übernimmt die native Artefaktverifizierung. `omnitron runtime update`
übernimmt einen geprüften Übergang der lokalen Überwachung, der Console und der aufgezeichneten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Versiegelte Dateien, Links, Ausführungsbits und Host-Kompatibilität verifizieren, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Den verifizierten Kandidaten installieren und die aktuelle Installation, Stack-Auswahl, Infrastruktur sowie den Wiederherstellungsplan aufzeichnen |
| `omnitron runtime update apply <digest>` | Genau diesen SHA-256-Plan erneut prüfen und einmalig anwenden |
| `omnitron runtime update status [digest]` | Die dauerhafte Quittung offline lesen. Die Angabe eines Digests prüft zusätzlich den installierten Kandidaten. |
| `omnitron runtime update reconcile <digest>` | Einen vollständig beobachteten, aktiv dienenden Kandidaten akzeptieren, ohne eine Operation zu stoppen, zu starten oder erneut abzuspielen |
| `omnitron runtime update recover <digest>` | Eine unterbrochene Zulassung vor dem Herunterfahren freigeben oder die vorherige Installation nach einem Prozessübergang wiederherstellen und prüfen |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Nach einem Runtime-Update zurückgestellte Anwendungen anhand des aufgezeichneten Plan-Digests in der Vorschau anzeigen oder fortsetzen |
| `omnitron runtime update reserve` | Den Kandidaten-Console-Container vorab allokieren, ohne laufende Dienste zu stoppen |
| `omnitron runtime update discard` | Eine ungenutzte, von dieser Instanz aufgezeichnete Console-Container-Reservierung freigeben |

Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` zeilengetrennte Fortschrittsereignisse auf
stderr auszugeben. Bei unverändertem Entwicklungsumfang
in einem sauberen Omnitron-Checkout prüft `pnpm exec xec update local-auto --status`
die aktuelle Quittung, und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
zeigt den nächsten qualifizierten Commit über `local-sync` in der Vorschau an oder wendet ihn an (wobei
die verifizierte installierte Runtime und der passende vorbereitete Plan aus einem vorangegangenen
`--dry-run` wiederverwendet werden, sofern sich nichts geändert hat). Setzen Sie `OMNITRON_DEV_BUILD_ENV`, um
zusätzliche Compiler-Umgebungsvariablen in wiederverwendbaren lokalen Builds auf die Allowlist zu setzen.

Um den Fortschritt während eines lokalen Updates abzurufen, führen Sie `omnitron runtime update status` aus.
Agenten können `omnitron --json runtime update status --journal` verwenden,
um die Quittung selbst dann zu lesen, wenn der Daemon beendet oder der Kandidat nicht verfügbar ist.
`receipt.phaseEnteredAt` zeichnet den Zeitpunkt auf, zu dem der Updater jede Phase erstmals betreten hat.
Für einen verifizierten Pfad zur ausführbaren Datei fragen Sie `omnitron --json runtime update status <digest>` ab.

Führen Sie Xec aus einem sauberen Omnitron-Checkout aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Prüfen Sie den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Wiederherstellungseinschränkungen,
bevor Sie das Update anwenden. `pnpm exec xec update local-sync --review <digest>` führt den
Übergang durch und kann die aufgeführten Anwendungen neu starten. Prüfen Sie nach einer
unterbrochenen Antwort `pnpm exec xec update local-sync --status`; wiederholen Sie
keine ungewisse Operation. Wenn der Kandidat den geprüften Zustand bereits ausliefert,
verwenden Sie `pnpm exec xec update local-sync --review <digest> --reconcile`.
Die Wiederherstellung erfolgt über `pnpm exec xec update local-sync --review <digest> --rollback`.
Das Cache-Verzeichnis muss für den aktuellen Benutzer privat sein. Xec verwendet eine verifizierte
Runtime für denselben Commit und denselben nativen Node-Producer wieder; ein geänderter Checkout erfordert
eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es zudem den abgeschlossenen
lokalen Release-Build für genau diesen Commit, diese Plattform, Architektur und Node-Version.
Die Bytes werden vor der Verwendung lokal verifiziert, ohne einen weiteren Build, eine Archivkopie oder
eine CI-Anfrage. Ein ungültiges ausgewähltes Artefakt schlägt bei der Verifizierung fehl, anstatt stillschweigend
auf einen anderen Build zurückzufallen. Die Vorbereitung aktiviert die Runtime nicht.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen Dateisystemnachweis
ihres verifizierten Ziels bei. Bei der Wiederverwendung werden Identität, Berechtigungen,
Eigentümerschaft und Änderungszeitpunkt jedes Eintrags geprüft, ohne dieselben Inhalte erneut zu lesen. Eine geänderte Datei,
ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig; das Wiederherstellen der alten Bytes kann ihn nicht wiederbeleben.
Ein neuer Prozess oder eine eigenständige Kopie verifiziert unabhängig. Ein serialisierter Pfad und
ein SHA-256-Hash berechtigen niemals dazu, die Verifizierung zu überspringen.

Die Paketierung kopiert bis zu vier unabhängige Pakete gemeinsam. Die Installation schreibt
bis zu 16 reguläre Dateien gemeinsam auf den Datenträger und anschließend Verzeichnisse nach ihren untergeordneten Einträgen. Jede
Phase wartet auf ihre zugelassene I/O, bevor sie einen Fehler zurückgibt, und die Installation
veröffentlicht erst, nachdem Verifizierung und Dauerhaftigkeit erfolgreich waren. Diese Grenzen reduzieren
serielle Arbeit, ohne die Zulassung für Backups, den Live-Zustand oder Rollbacks zu verändern.

In Omnitron-Repository-Builds, die `1ffcb13c` enthalten, gibt `local-stage` die
Installationsquittung zurück, sobald die versiegelte Runtime installiert ist. `local-sync`
gibt den vorbereiteten Plan zur Prüfung zurück. Ein separater Prozess gibt das temporäre
Build-Verzeichnis wieder frei. Behalten Sie bei der Prüfung der Bereinigung denselben `OMNITRON_DEV_CACHE` bei.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jeden registrierten
Workspace, seinen letzten Entfernungsversuch, etwaige Fehler sowie den `automatic` Post-Acceptance-Bereinigungs-Worker-Status
aus `$OMNITRON_HOME/runtime/accepted-cleanup.json` anzuzeigen
(`queued | started | deferred | complete`, auch als `cleanup` in
`xec update local-sync --status` und `xec update local-auto --status` ausgewiesen;
die automatische Ausmusterung gibt veraltete Rollenreferenzen in
`runtime/local-updates/` nur über eine ununterbrochene Kette akzeptierter Eigentümerübergaben
frei), oder verwenden Sie
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`,
um nicht referenzierte installierte Runtimes unter
`$OMNITRON_HOME/runtime/releases/` zu prüfen und auszumustern (wobei die 5 neuesten Versionen, kürzlich
berührte Verzeichnisbäume sowie aktive/Rollback-/Docker-Referenzen geschützt bleiben). Führen Sie nach einer Unterbrechung
`pnpm exec xec update local-cleanup` aus, um fortzufahren. Saubere lokale Commits verwenden einen
verifizierten eingefrorenen `node_modules`-Baum unter `.runtime-build.lock` wieder (was über
unabhängige `pnpm exec`-Checkouts hinweg funktioniert, versiegelte Workspace-Links für einen einzelnen
additiven Subpath-Export unter striktem verschachteltem `verifyDepsBeforeRun=error` wiederverwendet, bei
fehlenden Links oder externen Hardlinks vor dem Lesen der Nutzdaten sofort fehlschlägt und
APFS-Klone unter macOS in Store-Schreibreihenfolge liest), und Build-Speicherplatzprüfungen
erkennen macOS-Disk-Image-Backing-Volumes automatisch (erhöhen Sie die Untergrenze von 1/64
der Kapazität, begrenzt auf 1–8 GiB, mit `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Zu den unterstützenden Xec-Update-Unterbefehlen gehören außerdem `xec update revalidate`,
`xec update reattest`, `xec update deploy` (mit Unterstützung sowohl für Linux-systemd- als auch
für User-Manager-`kind: 'user'`-Richtlinien), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(versiegelt eine unbestätigte direkte Vorbereitung über einen unabhängigen verifizierten Operator),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(mustert einen veralteten `pending: 'prepare'`-Journaleintrag nach einer akzeptierten direkten
Installation oder einer verifizierten historischen Verlagerung aus; niemals bei einem ungewissen Apply),
`xec update fetch <commit> ... --baseline-catalog <file>`
(trennt Archiv-Downloads von Lesesperren),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(generiert eine schreibgeschützte Pipeline zur Messung der belegten Linux-Festplattennutzung),
`xec host-operator <commit> ... --user-pair`
(registriert ein verifiziertes User-Manager-Archiv unter `$OMNITRON_HOME/user-pair-operators/<review>`),
sowie `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(setzt eine unterbrochene GitHub-Release-Vorbereitung mit begrenzten Bereichs-Downloads fort).
Der Worker prüft vor dem Entfernen die Identität des Verzeichnisses
und die Build-Sperre. Die installierte Runtime und die Update-Quittung
bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung ist in Bezug auf laufende Arbeiten schreibgeschützt. Ihr Plan benennt genau
die lokal eigenen Backup-Versuche, die durch die Anwendung des Updates abgebrochen werden können. Wiederherstellungen,
unbekannte Ergebnisse und Operationen ohne bestätigte lokale Eigentümerschaft blockieren weiterhin
die Zulassung; sie werden niemals als erfolgreicher Abbruch gewertet.

Der Zustand der vorbereiteten Anwendung bleibt bis zur abschließenden Verifizierung die Akzeptanzuntergrenze.
Bei `apply` wird ein schlechterer Zustand vor der Zulassung oder Prozessänderungen abgelehnt;
der geprüfte Plan wird nicht durch eine schwächere Basislinie ersetzt. Eine Verbesserung
allein erhält den Digest. Andere Änderungen, einschließlich Anwendungsgeneration,
Konfiguration, Rollen und Infrastruktur, erfordern weiterhin die bestehenden Prüfungen.
Kaltstart-Infrastrukturvorschauen validieren beibehaltene Gateway-Generationen aus Projekt-Checkouts
und kennzeichnen Ablehnungen mit typisierten `issue`-Codes
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), sodass ein
fehlerhafter oder unverifizierter Peer-Dienst getrennt vom Gateway selbst
gemeldet wird (und `probe-pending` bei einer unveränderten Live-Allokation innerhalb der
Beobachtungsfrist nach dem Start abschließen kann).
Dies macht eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe
[Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest bei. Beim Vergleich seiner
Neustartabsicht werden ausschließlich die `loadedAt`-Zeitstempel des Projekts ausgeschlossen, sodass das erneute Laden identischer
Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung,
Release-Auswahl sowie Eigentümer- und Inventaridentitäten bleiben gebunden.

Die abschließende Akzeptanz beobachtet Rollen, Anwendungen, Zustand, Source-Watches, beibehaltene
Startdefinitionen, Console und native Container innerhalb einer einzigen 15-Minuten-Frist.
Eine explizit ausstehende Start- oder Bereitschaftsbeobachtung kann innerhalb dieses
Zeitbudgets abgeschlossen werden. Eine geänderte Absicht oder fremde Eigentümerschaft führt sofort zur Ablehnung. Ein verlorener Lesevorgang oder
eine abgelaufene Beobachtung zeichnet `recovery-required` auf, ohne einen möglicherweise
gesunden Kandidaten automatisch auszumustern. Prüfen Sie die Quittung und gleichen Sie den vollständigen
Serving-Zustand ab, oder fordern Sie eine Wiederherstellung an; keine der beiden Operationen wiederholt einen ungewissen Start.

Eine mit `af43c7e3` erstellte CLI meldet das abgelaufene Budget in `details.timeoutMs`.
Wenn ein Subsystem eine ausstehende Beobachtung geliefert hat, identifiziert `details.lastObservation`
deren Phase, den Grund und jede gemeldete PID. Derselbe Grund erscheint in
`receipt.error`, wenn Sie das Update offline prüfen. Eine `console`-Beobachtung
kann eine ausstehende Console-Veröffentlichung identifizieren. Eine `applications`-Beobachtung kann
die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Das Anwenden des geprüften Digests zeichnet zuerst `draining` auf. In Builds, die
`d52ccdde` enthalten, weist ein Plan mit `consolePublication` den neuen nginx-Container zu,
während die aktuelle Console und die Anwendungen noch Anfragen bedienen. Seine native ID, sein Port,
seine Konfiguration und sein eingehängter Build müssen mit dem Plan übereinstimmen. Der Beleg zeichnet in
`consoleAllocation.target` auf, wann die Zuweisung begonnen und beendet wurde. Sobald die alte
Console ihre Adresse freigibt, startet der Controller denselben Container und liest
dessen Build-Stempel über HTTP. Eine verlorene Docker-Antwort wird anhand der aufgezeichneten ID abgeglichen.

Auf einer macOS-Instanz mit `d52ccdde` kann launchd das Stoppen des Dienstes abschließen,
während sein ursprünglicher nginx-Container noch den Namen und Port der Console besitzt. In
diesem Fall meldet das Update `The canonical Console belongs to another
allocation` und hält den Anwendungsstart an. Derselbe Fehler kann die Wiederherstellung
bei diesem Build blockieren. Prüfen Sie die ursprüngliche ID in `plan.consolePublication.containerId`,
den Zuweisungsbeleg und den über HTTP ausgelieferten Build, bevor Sie
eine betreiberunterstützte Wiederherstellung planen. Bewahren Sie den bestehenden Container und seine Konfiguration auf,
bis die aktive Identität festgestellt wurde.

Der mit `d1068168` erstellte Koordinator prüft nach einem überwachten Herunterfahren, welcher Container den
öffentlichen Namen hält. Er gibt den geprüften Vorgänger
anhand seiner vollständigen Docker-ID frei, bevor er den ausgewählten Controller startet. Wenn Docker
die Antwort verliert, beobachtet die Wiederherstellung diese ID über denselben Ausmusterungsbeleg. Ein
anderer Container unter dem öffentlichen Namen blockiert den Vorgang. Die erneute Prüfung einer bereiten
Zuweisung bewahrt den Zeitpunkt, zu dem sie erstmals bereit wurde.

Bei der Zulassung pausiert der Controller neue Backups und kann die im Plan aufgeführten
unvollendeten Versuche abbrechen. Ein bereits abgeschlossener Versuch wird beobachtet, ohne
ihn erneut auszuführen. Der Controller
verlangt dann ein frisches Wiederherstellungszertifikat und eine unveränderte Neustart-Absicht,
bevor irgendein Prozess gestoppt wird. Ein neuer Backup-Versuch oder eine geänderte aktive Revision
erfordert eine erneute Prüfung. Der aktive Controller kündigt für diesen Zulassungsvertrag
`runtimeRestartAdmissionProtocol: 1` an.

Die Pause überdauert den Backend-Austausch: Der neue Controller liest denselben nativen
Update-Beleg, bevor er Zeitpläne wiederherstellt und Backup-Auswirkungen zulässt. Gespeicherte
Zeitpläne werden fortgesetzt, nachdem `accepted`, `rolled-back` oder `aborted` persistiert wurde, selbst
wenn die CLI-Antwort verloren ging. Während des Haltens prüft ein einzelner bereichsbezogener Observer den
Beleg nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und überschreibt niemals die
Zeitpläne des Betreibers. `omnitron backup schedules` meldet die Pause; sein JSON-Feld
`admission` enthält den Update-Digest/die Update-Phase oder einen `unconfirmed`-Grund, falls
der Nachweis fehlt oder ungültig ist.

Schlägt die Zulassung vor dem Herunterfahren fehl, gibt das Update seine eigene Pause frei und zeichnet
`aborted` auf; Anwendungen laufen ohne Rollback-Neustart weiter. Eine verlorene Freigabebestätigung
hinterlässt `draining` im Beleg. Die Wiederherstellung dieser Phase gibt lediglich die
Zulassung desselben Plans frei, ohne Anwendungen zu stoppen oder wiederherzustellen.
`omnitron backend status` meldet weiterhin alle Aktivitäten und Wiederherstellungsblocker.

Das Rollback-Backend muss ebenfalls den geprüften Stack-Start unterstützen, es sei denn, jeder Stack
verfügt bereits über exakt die gespeicherte Prüfung zur Infrastruktur-Erhaltung. Die Installation eines neuen
Kandidaten fügt diese Fähigkeit der vorherigen Runtime nicht hinzu. Prüfen Sie bei einer älteren
Installation zuerst einen reinen Backend-Übergang mit
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Nachdem dieser Übergang geprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor.
Der reine Backend-Schritt bewahrt den Owner und die Anwendungen; der anschließende lokale
Plan deckt deren Neustart ab und behält das aktualisierte Backend für ein Owner-Rollback bei.
Siehe [Backend-Übergabe](./backend-handoff.md) zu dessen Umfang und Wiederherstellungsvertrag.

Programmatische Verifizierer importieren `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` oder
`runtimeDigestRecord` aus `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` gibt eine `assertUnchanged()`-Prüfung für einen verifizierten
Dateisystem-Snapshot (`RuntimeArtifact`) zurück und akzeptiert einen optionalen
`readDetails`-Callback, der zwischen der Digest-Verifizierung und der abschließenden Single-Pass-Aktualitätsprüfung
ausgeführt wird. Ein geänderter Snapshot macht den
Nachweis ungültig; er ist keine dauerhafte Autorisierung zur Ausführung oder Aktivierung.

## Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem verfolgten Vorgang ab. Eine abgeschlossene Übertragung bestätigt nur die Zustellung. Prüfen Sie den Start und den Zustand jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie die fixierten Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Prüfung | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich Umgebungswerten aus. Halten Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Wiederherstellungskopie verifizieren | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Nodes. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` verwendet den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erzeugt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Node gebunden ist. Ihr QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem fixierten Verifizierer und der Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie die Blocker, bevor Sie irgendetwas stoppen. |

### Verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Prüfen Sie zunächst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich liest Belege aus. Eine fehlende Antwort allein kann nicht zeigen, ob der Empfänger bereits gehandelt hat.

- Für ein ausgewähltes Release **bestätigen Sie die laufenden Generationen** mit `omnitron stack confirm-start <project> <stack>`. Geben Sie das ursprüngliche `--release`, den `--manifest`-Digest und `--node-id` an. Dies prüft die laufenden Anwendungen, ohne eine weitere Kopie zu starten.
- Für einen vollständigen Stopp **bestätigen Sie den ursprünglichen Vorgang** mit `omnitron stack confirm-stop <project> <stack>`. Gleichen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Bei einem unterbrochenen lokalen Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen an, die nach dem Fehlschlagen einer Voraussetzung übersprungen wurden. Verifizieren Sie die vorgeschlagene Liste, bevor Sie `--review` angeben.

### Unterbrochene Installation prüfen {#inspect-an-interrupted-installation}

Verwenden Sie für eine unterbrochene passive Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspektor. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und verifizieren Sie den Host sowie die Neustart-Nachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder das lokale Gegenstück `omnitron service recover-stage-fence` verwenden.

`omnitron service recover-installation` prüft einen ausgefallenen Installer und dessen Lease. Mustern Sie nur das geprüfte Lease auf der registrierten Instanz aus. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie dessen Beleg beim Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt
`omnitron.config.ts` automatisch im aktuellen Arbeitsverzeichnis oder in einem
übergeordneten Verzeichnis.

| Option                       | Auswirkung                                                             |
| ---------------------------- | ---------------------------------------------------------------------- |
| `-c, --config <path>`        | Expliziter Pfad zu `omnitron.config.ts`                                |
| `-p, --project <name>`       | Initialer Projektname (Standard: automatische Erkennung anhand des CWD) |
| `-f, --foreground`           | Führt den Daemon direkt am Terminal oder Supervisor angebunden aus     |
| `--no-infra`                 | Überspringt die Bereitstellung der Docker-Infrastruktur                |
| `--no-watch`                 | Deaktiviert die Dateiüberwachung daemon-weit                           |
| `--master`                   | Ersteinrichtung: als Master in einem Cluster konfigurieren             |
| `--slave [host:port]`        | Ersteinrichtung: als Slave konfigurieren; optionale Master-Adresse     |
| `--webapp` / `--no-webapp`   | Schaltet den automatischen Start der Console-UI um                     |

Der Start im Vordergrund übergibt die Steuerung an den Daemon-Lebenszyklus und nicht an den CLI-Exit-Handler. Der Prozess bedient nach der Initialisierung weiterhin RPC-Anfragen; Titan übernimmt das Herunterfahren. Falls der Daemon bereits läuft, meldet ein weiteres `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon – fährt jedes verwaltete Projekt, jeden Stack und jeden
Infrastruktur-Container dieser eigenständigen Installation geordnet herunter. Unterstützt globales
`--json` und beendet sich mit einem Exit-Code ungleich null, falls das Herunterfahren fehlschlägt oder der Daemon nicht erreichbar ist.

### `omnitron release preflight` {#omnitron-release-preflight}

Prüft die Verfügbarkeit von Build-Tools, die konfigurierte Builder-Kapazität, aktive und
eingereihte Jobs sowie die Unterstützung für Shared-Store-Veröffentlichung. Unterstützt `--json` für CI- oder
Pipeline-Gates.

### `omnitron release builds [project]` {#omnitron-release-builds}

Listet Build-Jobs des Controllers auf, optional eingeschränkt auf ein registriertes `[project]`.
Unterstützt `--json` für Agenten- oder CI-Clients.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Liest einen einzelnen Build-Job anhand seiner ID aus, einschließlich seiner Gates, des Fortschritts und des letzten Fehlers.
Übergeben Sie `--follow`, um Phasenübergänge bis zum Abschluss des Jobs zu verfolgen; unterstützt
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Bricht einen eingereihten oder laufenden Build-Job anhand seiner ID ab, ohne Slots anderer Projekte
zu beeinträchtigen. Unterstützt `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Liest die Deployment-Zulassungsentscheidung für einen lokalen oder entfernten Stack mit derselben
schreibgeschützten Methode wie der Deployment-Dialog der Console aus. Unterstützt `--json` und
beendet sich bei Ablehnung mit einem Exit-Code ungleich null.

| Option | Auswirkung |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: prüft einen Anwendungsneustart auf demselben Owner mit beibehaltenen Containern |
| `--add-application <name>` | Prüft mit `--infrastructure preserve` das Hinzufügen einer unabhängigen Anwendung (ohne Startabhängigkeiten oder Migrationen) auf einem Empfänger, der `stoppedStackReconciliation` unterstützt |
| `--return-expansion <digest>` | Prüft mit `--infrastructure preserve` die Rückkehr aus einer Einzelanwendungs-Erweiterung (übergeben Sie die resultierende Prüfung an `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Prüft eine exakte vorbereitete Ersatzquelle erneut |
| `--recovery-release <id>` | Prüft ein Rückkehr-Release, das für Schreibvorgänge auf dem migrierten Schema qualifiziert ist |
| `--recovery-run <uuid>` | Native Qualifizierungslauf-ID für das Wiederherstellungs-Release |
| `--recovery-probe <commit>` | Vollständiger Git-Commit der qualifizierten Anwendungs-Wiederherstellungssonde |
| `--first-write` | Untersucht überwachte Anwendungen und die First-Write-Zulassung für eine additive Migration |
| `--verify-run <uuid>` | Liest eine native geschlossene physische Kopie während der First-Write-Inspektion erneut ein |

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon auf seinem Socket antwortet. Exit-Code `0` bedeutet erreichbar;
ungleich null bedeutet, dass der Daemon gestoppt oder nicht erreichbar ist. Unterstützt `--json`.

### `omnitron kill` {#omnitron-kill}

Beendet den lokalen Daemon-Prozess zwangsweise, wenn `omnitron down` nicht reagiert. Führt
kein geordnetes Draining von Anwendungen durch; prüfen Sie anschließend laufende Prozesse und
Owner-Belege.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im Resident-Modus
hält der Owner Anwendungen am Laufen, während der unabhängige Guardian das
Backend überwacht. Im Coupled-Modus besitzt der Daemon auch die Anwendungsprozesse, sodass sein
Ausfall diese unterbrechen kann. OS-Überwachung und Anwendungsüberwachung haben
getrennte Zuständigkeiten.

| Befehl | Auswirkung |
| ------ | ---------- |
| `omnitron service install` | Registriert die OS-Überwachung; der Resident-Modus erfordert ein gestopptes Backend und einen gestoppten Owner |
| `omnitron service install --prepare` | Bereitet unabhängige Owner-/Backend-Dienstdefinitionen vor, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Bereitet eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vor |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Dienstkonto veröffentlicht seinen geprüften Überwachungsdatensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Installation und Start erfordern die exakte Prüfung. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Liest beide beibehaltenen Runtime-Vorschauen unter der dedizierten Linux-Dienstidentität. |
| `omnitron service system-transition <operation>` | Überwacht einen geprüften Übergang des systemd-Paars (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` akzeptiert auch die SHA-256-Prüfsumme einer vorherigen `prepared.json`, wenn ein inkompatibler abgelehnter direkter Operator ersetzt wird (das versteckte `omnitron service system-seal` versiegelt eine unbestätigte direkte Vorbereitung). |
| `omnitron service receiver-completion --request <base64url>` | Schließt eine ungelöste passive Empfänger-Installation aus ihrer beibehaltenen verifizierten Quelle über einen unabhängigen Prüfer ab, ohne den Upload zu wiederholen. |
| `omnitron service receiver-retention --request <base64url>` | Entfernt nach einer regulären Nachfolge-Installation nur die verifizierten Duplikate `source/` und `runtime.tgz` aus einer vorherigen passiven Empfänger-Phase. |
| `omnitron service user-enrollment --request <input>` | Schreibgeschützte Prüfung der Linux-User-Manager-Registrierung (`--json` erforderlich; löst weder Lease-Challenge noch Mutation aus). |
| `omnitron service user-operator <operation> --review <digest>` | Empfängt oder prüft einen qualifizierten, inaktiven Linux-User-Manager-Operator (`inbox`, `place`, `inspect`) unter dem aktiven Fleet-Lease. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Bereitet einen Linux-User-Manager-Vorschlag unter dem aktiven Fleet-Lease vor, ohne eine Mutation auszulösen. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Bindet einen verifizierten Operator und Fleet-Benutzerplan auf dem registrierten Host (oder prüft die beibehaltene Freigabe). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Führt den exakt freigegebenen User-Manager-Befehl einmalig aus (`execute`) oder beobachtet ihn (`observe`) unter dem aktiven Fleet-Lease (der versteckte Worker `omnitron service user-pair-maintenance --selector <hex>` behandelt geprüfte Gateway-Holds). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Prüft oder stellt ein Legacy-Passive-Staging-Fence während eines Linux-System-Delivery-Übergangs wieder her |
| `omnitron service recover-installation` | Prüft oder stellt eine unterbrochene OS-Dienstinstallation wieder her |
| `omnitron service uninstall` | Stoppt den überwachten Daemon und entfernt den Dienst |
| `omnitron service status` | Ob das Betriebssystem überwacht und was es meldet |

Bei der Vorbereitung werden standardmäßig beide Rollen auf die ausgewählte versiegelte Runtime gesetzt. `--owner-runtime`
wählt einen anderen bereits installierten, verifizierten Owner anhand seines vollständigen SHA-256 aus. Seine native
ausführbare Datei und deklarierten Fähigkeiten müssen den Anforderungen des ausgewählten Backends genügen. Installieren Sie
nach dem geprüften Herunterfahren mit demselben Owner-Hash, demselben ausgewählten Backend-Hash und demselben Dienstbereich.
Wiederholen Sie `service install --prepare` im gestoppten Zustand, um verschiedene
installierte Rollen zu prüfen. Der gespeicherte Plan muss weiterhin zu derselben Instanz, demselben Ausführungsverzeichnis,
demselben Bereich und denselben nativen Diensten gehören; seine validierte private Umgebung bleibt exakt erhalten,
einschließlich Secrets, die in der aktuellen Shell nicht vorhanden sind. Ungültige gespeicherte Datensätze
verweigern die Vorbereitung. Die Installation behält unter der Runtime-Operationssperre eine strikte Rollenübereinstimmung bei
und erfordert gestoppte Prozesse sowie ruhende native Dienste; eine
fehlende PID allein reicht nicht aus. Sie stoppt keine Dienste, wählt keinen Fallback aus und
aktualisiert die Fähigkeiten eines alten Owners nicht automatisch. Reine Backend-Updates verwenden `backend upgrade` und behalten
den aktuellen Owner bei.

| Plattform | Bereich (`--scope user\|system`) | Was geschrieben wird |
| --------- | -------------------------------- | -------------------- |
| macOS | `user` (Standard für Master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |
| Linux | `system` (Standard für Slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |

**Neustarts erfolgen nur bei Abstürzen**, sodass `up` und `down` ihre bisherige Bedeutung behalten.
Ein geordnetes `omnitron down` endet mit 0 und bleibt gestoppt; ein
Absturz oder ein `SIGKILL` endet abnormal und führt zu einem Neustart
(`KeepAlive={SuccessfulExit:false}` unter launchd, `Restart=on-failure`
unter systemd). Die Installation des Dienstes nimmt Ihnen `down` nicht
weg.

Im Coupled-Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die auch `omnitron up`
forkt – ein einziger Daemon-Codepfad mit zwei Startern –, und dieser Einstiegspunkt
hält einen Single-Instance-PID-Schutz, sodass sich niemals beide gleichzeitig
binden können.

## Entwicklungs-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Quellanwendung
vor dem Start deren bestehende esbuild-Kontexte. Eine reparierte Paketinstallation
wird selbst dann erneut aufgelöst, wenn sich die Quelldateien der Anwendung nicht
geändert haben. CLI und RPC melden einen Erfolg nur für nachweislich online
befindliche Anwendungen; prüfen Sie einen fehlgeschlagenen oder noch laufenden
Start, bevor Sie es erneut versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | Bereitet den pnpm-Hook und das Distributions-Lockfile des Consumer-Workspace vor |
| `omnitron sdk dev [checkout]` | Wählt ein lokales SDK aus und überwacht es; `--stack <name>` aktiviert die Aktualisierung überwachter lokaler Anwendungen; `--reuse-only <digest>` verwendet einen verifizierten Build ohne Neubau wieder |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Baut das SDK, startet einen gestoppten lokalen Arbeitsbaum auf überprüfter Infrastruktur und setzt die Überwachung fort. Fügen Sie `--no-watch` für einen einzelnen Durchlauf hinzu. |
| `omnitron sdk status [--stack <name>] [--explain]` | Überprüft Importe und zeigt die aktive Quelle an. Bei einem Stack werden dessen SDK-Ausgaben und aktuelle Owner-Generationen mit den aufgezeichneten Aktualisierungsbelegen verglichen. `--explain` führt eine Offline-Diagnose lokaler Registry-Metadaten, der Checkout-Revision/des Baums, des Lockfiles/der Inputs, der aufgelösten SDK-Versionen und von `previous.identity` (`device-changed-without-uuid`; neue macOS-Belege binden APFS-Volume-UUID + Inode) durch, ohne den Owner zu kontaktieren (`admission: "not-checked"`). Unterstützt das globale `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Bestätigt einen frischen `preserve`-Start (oder eine auf deklarierte `staticCheckoutFiles` beschränkte Änderung) auf einem unveränderten, akzeptierten Registry-SDK, ohne andere Stacks anzutasten. Akzeptiert vollständige kleingeschriebene SHA-1- (40 Hex-Zeichen) oder SHA-256-Consumer-Commit-IDs (64 Hex-Zeichen), die dem Objektformat des Repositorys entsprechen. |
| `omnitron sdk prepare [checkout] --check` | Ermittelt, ob die nächste Entwicklungsauswahl einen Wiederherstellungs-Snapshot benötigt. Lassen Sie `--check` weg, um ihn beizubehalten, während Consumer Anfragen bedienen. |
| `omnitron sdk reconcile --stack <name> --check` | Prüft einen aufgezeichneten SDK-Start gegen den Owner. Lassen Sie `--check` weg, um einen bestätigten Start abzuschließen. |
| `omnitron sdk adopt --stack <name> --check` | Überprüft aktuelle Dateien bei gestoppten Consumern. `--review <digest>` akzeptiert den überprüften Zustand und behält den früheren unsicheren Versuch in der Historie. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Stellt einen überprüften, eingefrorenen Registry-SDK-Übergang mit expliziten Rollback-Artefakten wieder her oder bereitet ihn vor (überprüft vollständige SHA-1-/SHA-256-Consumer-Objekt-IDs; bei einem ersten Übergang ohne vorherigen SDK-Beleg kann ein exakt committeter `@omnitron-dev/prism`-Patch für das Rollback unter `plan.before.rollbackPatch` beibehalten werden; setzen Sie `OMNITRON_SDK_INSPECTION_PNPM` auf ein absolutes pnpm-Binary, wenn ein benachbartes lokales Projekt inspiziert wird, das ein anderes pnpm fixiert) |
| `omnitron sdk vendored` | Stellt die committeten SDK-Archive wieder her und überprüft deren Lockfile-Integrität, installierte Dateien sowie transitive Pakete |
| `omnitron sdk recover [--stack <name>]` | Stellt beibehaltene SDK-Bytes und Abhängigkeitsbindungen ohne Neubau oder Neuinstallation wieder her |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl ist maschinenlokal.
Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl erstellt
keinen Hintergrund-Watcher. Lassen Sie diesen Befehl weiterlaufen oder setzen Sie ihn nach dem Beenden fort.

`recover` erfordert einen beibehaltenen Übergang mit verifizierter Dateieigentümerschaft
und gestoppten Quellanwendungen. Mit `--stack` prüft es außerdem den benannten lokalen Stack.
Es verweigert das Überschreiben nicht zugehöriger Änderungen oder Ausgaben, deren
Eigentümerschaft vor einem unterbrochenen Build oder einer unterbrochenen Installation nicht
aufgezeichnet wurde. Die Wiederherstellung stellt Bytes und Bindungen wieder her; sie
startet Anwendungen nicht neu und bescheinigt nicht deren Betriebsbereitschaft. Prüfen Sie
`sdk status` und den überprüften Stack-Zustand, bevor Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 überprüft `sdk status` auch die aktuellen Turbo-Build-Inputs,
den nativen Node-Producer und die Ausgabe-Digests. Es meldet nur dann einen aktuellen
Build, wenn diese mit dem gespeicherten Build-Checkpoint übereinstimmen. Geänderte Quellen
oder Abhängigkeiten, ein unvollständiger Build oder ein älterer Checkpoint erfordern einen
Neubau über `sdk dev`; die Inspektion installiert, baut oder startet Anwendungen niemals neu.

Bei einem Stack, auf dem eine bestätigte Registry-SDK-Installation läuft, überprüft
`sdk status --stack` auch neue Anwendungsgenerationen, die durch eine Kette akzeptierter
`local-sync`-Runtime-Updates erzeugt wurden (unter Verwendung der schreibgeschützten
`registrySdk`-Baseline, die von `runtime update prepare` angehängt wird, wenn ein
verknüpfter `registeredPath` auf sein physisches `root` aufgelöst wird und aktive
Generationen, Owner-ID, beibehaltene Stop-ID und Inventar über Prepare, Admit, Restore
und Accept hinweg übereinstimmen). `registrySdk` dient ausschließlich als Baseline-Nachweis
für `sdk status --stack` — es verändert niemals Installationsbelege und autorisiert keine
SDK-Auswahl, Wiederherstellung, Abstimmung oder Migration und kann nicht durch einen
abgebrochenen Plan, ein Rollback, einen einfachen Stop/Start, eine `preservationRenewal`
oder einen geänderten Checkout ausgestellt werden. Während der SDK-Beibehaltung melden
Fortschrittszeilen abgeschlossene reguläre Dateien, symbolische Links und logische MiB
höstens einmal alle 2 Sekunden (sowie einmal bei `verify`).

Die SDK-Überwachung nutzt Xec Loader zur Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; Turbo-Inputs entscheiden, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Inputs in Turbo, einschließlich Generatoren und gemeinsamer Konfigurationen. Nicht unterstützte oder unbegrenzte Watch-Roots erzeugen einen expliziten Fehler. Atomare Speichervorgänge werden erkannt, Änderungen zusammengefasst und während eines Builds vorgenommene Bearbeitungen anschließend verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine Neubauschleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [Lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein Repository mit vielen benannten Stacks. Registrieren Sie das Repository
einmalig; Unterverzeichnis-Konfigurationen steuern Stacks zu diesem Owner bei. Siehe
[Projekte und Stacks](./projects.md) für Zusammensetzung und sichere Konsolidierung.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registriert ein Repository einmalig |
| `omnitron project configuration list <project>` | Listet zugehörige Konfigurationsquellen auf |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importiert jeden Quell-Stack; optionales `--registration` bewahrt einen älteren Namespace |
| `omnitron project configuration detach <project> <name>` | Stellt eine importierte Quelle als eigenständige Registrierung wieder her, ohne Anwendungen neu zu starten |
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
| `omnitron stack delete <project> <stack>` | Einen Stack löschen |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status pro App innerhalb des Stacks (und optionales Warten auf die Bestätigung eines Remote-Deployments) |
| `omnitron stack progress <project> [stack]` | Letzte Remote-Transfer-Beobachtung pro Stack, Node und App, einschließlich ihrer Operations-ID und einer eventuellen Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Prüfung der Voraussetzungen und geplanter Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung von [Beobachtungen beibehaltener Container](#revalidate-local) (`--checkout-restart` überbrückt ein früheres lokales Backend aus der Zeit vor der Wiederherstellung nach einem Checkout-Gateway-Neustart). Belässt Anwendungen im vorgefundenen gestoppten oder laufenden Zustand. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung eines [Neuladens von lokalem Gateway-Lua](#reload-local-gateway) auf einem laufenden lokalen Working-Tree-Stack mit beibehaltenen Containern (`--revalidate` prüft nach einem Docker-Neustart). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Eine lokale Gateway-Änderung nach einem Kaltstart prüfen, ohne Anwendungen zu starten.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Fehlendes Release aus dem konfigurierten Store abrufen, Zielzulassung prüfen und Archive auf einem lokalen oder Remote-Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Den Stack starten. Ein explizites Release wird zur dauerhaften lokalen Auswahl. Spätere Starts verwenden es erneut. Mit `--infrastructure preserve` wenden `--add-application` / `--return-expansion` eine Erweiterung um eine einzelne Anwendung an oder machen sie rückgängig. |
| `omnitron stack start <project> <stack> --working-tree` | Einen gestoppten lokalen Stack aus seinem registrierten Quellcode starten und seine Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes eines bestätigten Cluster-Stopps fortsetzen. Teilweise und unbestätigte Ergebnisse werden mit einem Exit-Code ungleich null beendet. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Prüfen Sie jedes Ziel mit `--dry-run`. Standardmäßig werden Anwendungen und Container gestoppt, während Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um Anwendungen zu stoppen und gleichzeitig Container und Eigentümerschaft beizubehalten. Verwenden Sie denselben Modus und denselben Digest für die Ausführung. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details anzeigen (Container, Ports) |

Ein reiner Anwendungs-Wartungsstopp deaktiviert außerdem die automatische
Wiederaufnahme von Anwendungen und behält das ausgewählte Release bei. Ein
Neustart des Backends oder Owners startet es nicht erneut; verwenden Sie dazu
ein explizites `stack start`. Beide Stopp-Modi teilen sich dieselben
Berechtigungen, Prüfungen, Ausführungs-Fences und Node-spezifischen Quittungen.
Ein älterer Remote-Node, der die Beibehaltung nicht bestätigen kann, blockiert
die Vorbereitung, anstatt einen destruktiven Fallback zu erhalten.
Siehe [Bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder gesund sind, sich aber ihre beobachtete
Generation geändert hat, kann ein Administrator die Nachweise auf dem laufenden
Backend prüfen. Dies erfordert einen registrierten lokalen Stack, der seine
Infrastruktur besitzt, eine beibehaltene Zuweisung sowie eine bestehende
Startgenehmigung für die Beibehaltung.

```bash
omnitron --json stack revalidate sample dev
```

Vergleichen Sie Projekt, Stack, Container-IDs und Änderungen in der Vorschau.
Prüfen Sie `data.launch`, bevor Sie entscheiden, ob Sie bestätigen.

| Was hat sich geändert? | `data.launch` | Auswirkung der Bestätigung |
| --- | --- | --- |
| Die Genehmigung stimmt noch überein | `unchanged` | Die gespeicherte Startgenehmigung bleibt aktuell. |
| Nur die native Beobachtung weicht ab | `renew` | Omnitron erneuert die Genehmigung anhand dieser Beobachtung. |
| Der vorherige Start lässt sich aus den neuen Nachweisen nicht reproduzieren | `separate-review-required` | Das Monitoring erhält die neue Beobachtung. Der gespeicherte Start bleibt unverändert. |

Wenn der Start eine eigene Prüfung benötigt, inspizieren Sie ihn mit
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Zur Bestätigung übergeben Sie exakt den Wert von `data.digest` an
`omnitron stack revalidate sample dev --review <digest>`. Dadurch werden die
Container erneut inspiziert. Ein Ersatz-Container oder ein geänderter Owner,
eine geänderte Konfiguration oder eine geänderte Ingress-Bindung blockiert die
Bestätigung. Keiner der beiden Schritte startet Anwendungen, provisioniert
Container, wählt ein Release aus oder führt Migrationen aus.

### Ein lokales Gateway-Lua-Modul neu laden {#reload-local-gateway}

Auf einem laufenden, eigenständig besessenen lokalen Working-Tree-Stack mit
einem beibehaltenen Gateway-Container kann ein Administrator eine einzelne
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
Absichtsquittung unter `~/.omnitron/gateway-reloads/<container-id>/checkout.json`
auf, sendet ein einzelnes `HUP`-Signal, wartet auf Ersatz-Worker unter
demselben Master und erneuert die gespeicherte Startgenehmigung nur dann, wenn
`launch` den Wert `renew` hat. Geht die RPC-Bestätigung während der Bestätigung
verloren, beendet sich die CLI mit einem Exit-Code ungleich null und
`outcome: "unknown"` und führt keinen automatischen Wiederholungsversuch
durch; prüfen Sie den Stack und führen Sie die Vorschau erneut aus, bevor Sie
eine weitere Aktion ergreifen.

Für einen deaktivierten lokalen Stack verwenden Sie `--retained-stop <uuid>`
mit dem aktuellen abgeschlossenen `--keep-infrastructure`-Stopp (ein
Kalt-Gateway-Stopp, bei dem kein aktiver Infrastruktur-Monitor läuft, setzt
`coldGateway: true` in `stack stop --keep-infrastructure --dry-run` und
erfordert eine unabhängige Bestandsbestätigung sowie ein explizites
`--review <digest>`, wobei `retainedGatewaySha256` aufgezeichnet wird).
`--revalidate` und `--retained-stop` schließen sich gegenseitig aus, und
`--retained-stop` muss eine kleingeschriebene v4-UUID sein. Prüfen Sie jede
beibehaltene Container-ID, Startzeit und jeden Lua-Hash. Behalten Sie dieselben
Commits und dieselbe Stopp-UUID bei, wenn Sie `--review <digest>` hinzufügen.
Vorschau und Bestätigung melden `savedStart: null` und
`launch: "separate-review-required"`. Anwendungen bleiben gestoppt. Die
Gateway-Quittung autorisiert weder ein SDK noch ein Backup oder eine
Datenbankmigration.

### Neustart mit beibehaltener Infrastruktur {#restart-with-preserved-infrastructure}

Für ein beibehaltenes Release inspizieren Sie den Beibehaltungsstart vor der
Ausführung:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Verwenden Sie nach dem geprüften Stopp den zurückgegebenen Digest genau für
diesen Start:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Der Beibehaltungsstart prüft erneut die Release-Zulassung und die nativen
Infrastrukturnachweise. Er überspringt Provisionierung, Setup, Migrationen,
statische Uploads und Umgebungsprovisionierung; eine Abweichung lehnt den Start
ab. Eine Änderung der Runtime oder des Installationspfads kann den früheren
Digest ungültig machen und eine erneute Prüfung erfordern.

`stack stop --keep-infrastructure` wählt die Beibehaltungsrichtlinie dauerhaft
aus. Ein einfacher Start oder Autostart kann sie nicht stillschweigend durch
einen Abgleich (Reconciliation) ersetzen. Ein explizites
`--infrastructure reconcile` ist ein separat geprüfter Vorgang für
Provisionierung, Setup und Migration. Siehe
[Infrastruktureigentümerschaft](./infrastructure.md#infrastructure-ownership) für
die Abgrenzung der Zuständigkeiten.

Vor einem ersten Start oder nach der Änderung einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint unter **Stacks → Diagnose** in Console. Das JSON
enthält `checkedAt`, `durationMs`, `status`, strukturierte `checks` sowie eine
explizite `deferred`-Abdeckung. Exit-Code `0` bedeutet, dass die Prüfung der
Voraussetzungen bestanden wurde, möglicherweise mit geplanter
Erstellung/Downloads; `1` bedeutet, dass Blocker gefunden wurden; `2` bedeutet,
dass Nachweise unvollständig sind oder die Anfrage fehlgeschlagen ist. Eine
erfolgreiche Prüfung der Voraussetzungen zertifiziert weder
Datenbankmigrationen noch den Anwendungsstart. Es wird keine Provisionierung
oder Migration durchgeführt.

Lokale Docker-Prüfungen umfassen die deklarierte Container-Eigentümerschaft,
Spezifikationsänderungen, Zustand (Health), Verfügbarkeit von Images und
benannten Volumes, Bind-Mounts und Host-Port-Konflikte. Prüfungen auf
Remote-Zielhosts bleiben explizit unvollständig; `infra inspect` und
`node check` liefern ergänzende Nachweise. Die Projektkonfiguration ist die vom
Daemon geladene Konfiguration; laden Sie sie neu, nachdem Sie
Projektkonfigurationsdateien bearbeitet haben.

### Einen gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was dadurch festgestellt wird |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portierbare Deployment-Deklarationen auf der qualifizierten Build-Maschine erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Die öffentliche Host-Konfiguration und Unit-Digests für das Release und den Empfänger lesen. |
| `omnitron host-config attest <profile>` und `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration attestieren und eine kurzlebige passive Installation auf dem Linux-Empfänger autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Tickets des Empfängers installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Subadressen anhand von gesalzenen Fingerprints, die von der Standardeingabe gelesen werden, gegen eine Wallet prüfen. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Release und Empfänger eines gestoppten Stacks prüfen. Die Übergabe des zurückgegebenen Digests an `--review` zeichnet diese Platzierung auf (bestätigt Starts mit `stack confirm-start --journal-run <ids...>`). |

Eine Platzierungsentscheidung legt das Ziel fest. Überprüfen Sie nach dem
Start die Runtime-Gesundheit und die Anwendungsdaten. [Release-Lebenszyklus](./releases.md)

## App-Lebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellcode-Überwachung für eine Anwendung. Verwenden Sie `omnitron watch status <app>`, um deren Registrierung zu prüfen (wobei `Source build <state> · attempt <N> · accepted <N|none>` ausgegeben wird, falls vorhanden), `omnitron watch suspend <app>`, um sie anzuhalten, während der Prozess läuft, und `omnitron watch resume <app> <receipt>`, um diese Registrierung für zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren ein `[app]`-Argument. Ohne Angabe einer App wirken sie auf **alle** verwalteten Apps.

`start`, `stop` und `restart` geben ausschließlich Text aus und lehnen `--json` sowie `OMNITRON_OUTPUT=json` vor dem Start einer Aktion ab. Verwenden Sie `omnitron list --json` für eine strukturierte Abfrage des resultierenden Anwendungszustands.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron start [app]` | Startet eine benannte App über den laufenden Daemon. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Stoppt die ausgewählten Anwendungen. Übergeben Sie `--force`, um ein erzwungenes Stoppen anzufordern. |
| `omnitron restart [app]` | Stopp + Start |
| `omnitron reload [app]` | Lädt überwachte Kindprozesse einer benannten Bootstrap-Anwendung sequenziell neu und stoppt beim ersten Fehler eines Kindprozesses, bei einer Identitätsänderung oder nach einem 30-Sekunden-Health-Timeout. Klassische Anwendungen werden neu gestartet. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie `omnitron start project/test/api` oder `omnitron stop project/test/api`, um die Anfrage auf eine Prozessgruppe zu beschränken. Eine bestehende Anwendung verwendet ihre registrierte Startdefinition, auch nach einem Projekt-Reload. Bei einem Kurznamen, den sich zwei Stacks teilen, muss der Betreiber den vollständigen Namen auswählen. Wenn ein registriertes Handle fehlt, akzeptieren Start und Restart eine Deklaration aus dem passenden Projekt und Stack. Wenn ein benannter Start den Daemon nicht erreichen kann, beendet sich der Befehl mit einem Fehler. Das Starten des Daemons mit `omnitron up` kann auch die konfigurierten Stacks starten. Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen. Diese Vorgänge erfordern einen reaktionsfähigen Daemon. Bestätigen Sie den beobachteten Anwendungszustand nach der Meldung eines nicht verfügbaren Daemons oder einer abgebrochenen Verbindung immer mit `omnitron list --json`, statt blind erneut zu versuchen. Verwenden Sie `omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen** dauerhaften Anwendungsausschluss in einem aktivierten Stack. Ein späterer Stack-Start oder eine Boot-Wiederherstellung kann diese Anwendung wieder starten. Betrachten Sie eine erfolgreiche Stopp-Quittung nicht als Zusicherung, dass ein Port oder eine Workload-Identität für einen Ersatz verfügbar bleibt. `stack stop` erfasst eine dauerhafte Absicht für den **gesamten Stack**; es ist kein Ersatz dafür, eine Anwendung auszuschließen, während ihre Geschwisterprozesse aktiv bleiben. Der [Scoped-Owner-Vertrag](./backend-handoff.md#owner-compatibility) stellt die Absicherung auf tieferer Ebene bereit, aber der öffentliche Lebenszyklus pro Anwendung legt diese Garantie noch nicht offen.

## Informationen {#information}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, dann eine pro Topologie-Prozess |
| `omnitron status` | Daemon-weite Übersicht (Apps, Uptime, Leader, Infrastruktur) |
| `omnitron config [--json]` | Gibt die aufgelöste Ecosystem-Konfiguration aus |
| `omnitron init [--force]` | Schreibt eine Starter-Konfiguration in das aktuelle Verzeichnis. Das Überschreiben einer bestehenden Konfiguration erfordert eine Bestätigung oder ein explizites `--force`. |
| `omnitron init --existing --check` | Zeigt eine Vorschau der Framework-Deklarationen und -Konfiguration für ein bestehendes Paket oder einen Workspace. |
| `omnitron init --existing` | Schreibt eine leere Anwendungs- und Stack-Konfiguration für die Registrierung. |

Das Abbrechen der Überschreibungsabfrage mit Strg+C (Ctrl+C) bewahrt die bestehende Konfiguration und beendet sich mit Status `130`. Ein nicht-interaktives Ersetzen erfordert `--force`. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Fähigkeiten für einen neuen [Projekt-Starter](./projects.md#choose-a-project) aus. Für bestehende Workspaces folgen Sie der [Registrierungsanleitung](./projects.md#bring-an-existing-project).

**Kindzeilen von `omnitron list` lesen.** Jede eingerückte Zeile ist ein Eintrag der Prozess-Topologie der App, und zwei ihrer Spalten sagen etwas aus, was eine einzelne Zahl nicht ausdrücken kann.

Ein Pool-Eintrag — also einer, der `instances > 1` deklariert — führt mehrere Prozesse aus, und die Zeile gibt eine ihrer PIDs aus; daher zeigt sie auch die Anzahl der laufenden Worker an: `transform (worker) ×2`. Wenn diese Anzahl von der Deklaration in der Topologie abweicht, wird sie in Gelb als `×1/2` dargestellt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` und nicht `0`, wenn für diese Zeile keine Neustarts gezählt werden. Der Supervisor führt einen Neustartzähler pro Kindprozess, und ein Pool ist kein Supervisor-Kindprozess; für eine Pool-Zeile lautet die ehrliche Antwort daher, dass dies nicht erfasst wird. `0` würde dazu führen, dass „nie neu gestartet“ und „nicht gezählt“ identisch aussähen.

`UPTIME` ist die Laufzeit des Prozesses, dessen PID in der Zeile ausgegeben wird — nicht die der App. Ein Kindprozess, der vor einer Stunde unter einer App neu gestartet wurde, die seit einer Woche läuft, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl verwendet dieselben begrenzten Kollektoren wie Console **System**. Ein benannter Node wird über das authentifizierte Mesh abgefragt. Die JSON-Ausgabe enthält das Ziel, das Timing der Erfassung, die Vollständigkeit und den gesamten Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Kollektoren. Exit-Code 1 weist auf einen nicht verfügbaren, veralteten oder unvollständigen Messwert oder auf eine zu weit vorgehende Host-Uhr hin. Das JSON enthält dennoch jeden erfolgreichen Messwert.

Ein Stack-Start gibt sein Ergebnis ebenfalls im JSON aus. `outcome: "confirmed"` erfordert einen laufenden Stack, dass jede gemeldete Anwendung online ist und dass keine Infrastruktur oder Nodes fehlen. Eine Teilantwort enthält die betroffenen Ressourcen und setzt Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Monitoring {#monitoring}

Der Resident-Modus verwendet unabhängige Owner- und Backend-Guardian-Dienste. Siehe [Backend-Austausch](./backend-handoff.md#independent-os-supervision) für Vorbereitung, Absturzwiederherstellung, Systembereich und Grenzen bei Owner-Ausfällen.

### `omnitron logs [app]` {#omnitron-logs-app}

Logs fortlaufend verfolgen. Lassen Sie `[app]` weg, um das eigene Log des Daemons zu lesen.

| Option | Wirkung |
| ------ | ------- |
| `-f, --follow` | Neue Einträge streamen |
| `-n, --lines <N>` | Letzte N Einträge anzeigen (Standard `50`) |
| `-l, --level <lvl>` | Ein Mindestschweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsdefiniertes Level für eine exakte Übereinstimmung. |
| `-g, --grep <pattern>` | Nach Nachrichten-Regex filtern |
| `--file` | Aus Logdateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--status` | Lokale Erfassung, dauerhafte Warteschlange und Datenbank-Commit-Status anzeigen |
| `--node <name-or-id>` | Replizierte Einträge von einem registrierten Remote-Node lesen; fällt niemals auf lokale Dateien zurück |

Verwenden Sie für die Produktionsdiagnose das vollständige Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet denselben `OmnitronLogs.streamLogs`-Vertrag wie Console. `--node` und `--file` schließen sich gegenseitig aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe zeichnet Quelle und Node auf; ein leeres Ergebnis beweist nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Interaktives Terminal-Dashboard, das Live-Status pro Prozess, CPU, RSS-Speicher und Neustartzähler anzeigt. Drücken Sie `q` zum Beenden; lehnt `--json` ab.

### `omnitron health [app]` {#omnitron-health-app}

Zusammengesetzter Daemon- und Anwendungs-Health-Bericht aus `titan-health`-Indikatoren. Lassen Sie `[app]` für die vollständige Daemon-Zusammenfassung weg; unterstützt `--json` und beendet sich mit einem Exit-Code ungleich null, wenn der Gesamtstatus beeinträchtigt (degraded) oder fehlerhaft (unhealthy) ist.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot der aktuellen CPU-, Speicher-, Latenz- und RPC-Zähler sowie der Bestätigung der Metrikspeicherung (`storage.status`). Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--local-postgres-waits` | Untersucht aggregierte Wartezeiten, Tabellenzähler, `databaseBytes` der gesamten Datenbank, Relationsgrößen (`metrics_samples`, `logs`, `sync_ingested`) sowie Indexgrößen/-scans von `metrics_samples` mithilfe des lokalen Control-Plane-PostgreSQL-Profils |

### `omnitron telemetry reset` {#telemetry-reset}

Administratoren können Metriken und Betriebslogs getrennt in der CLI oder in Console zurücksetzen.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratoren können die Größe des ausgewählten Verlaufs mit `--dry-run` (Standardeinstellung) vorab prüfen. `--scope` akzeptiert `metrics`, `logs` oder `both`. `--review` und `--receipt` erfordern eine v4-UUID in Kleinbuchstaben und können weder miteinander noch mit `--dry-run` kombiniert werden; doppelte `--scope`-, `--review`- oder `--receipt`-Flags sowie überzählige Positionsargumente werden abgelehnt. Ein Reset löscht diesen Verlauf dauerhaft für alle Anwendungen in der PostgreSQL-Datenbank des Controllers (`public.metrics_samples` und/oder `public.logs`), einschließlich synchronisierter Kopien. Audit-Einträge, Sync-Quittungen, Logdateien, Backups und Remote-Datenbanken bleiben erhalten. In der Warteschlange befindliche oder neue Einträge können nach dem Reset erscheinen.

Bestätigen Sie einmalig mit `--review <uuid>` in derselben Sitzung und demselben Scope innerhalb von zwei Minuten. Validierungsfehler vor dem Start melden `outcome: "not-started"`. Geht die Bestätigungsantwort verloren, beendet sich die CLI mit Status `1` und gibt `{ scope, outcome: "unknown", receiptCommand }` zurück; prüfen Sie `--receipt <uuid>` mit demselben Scope, anstatt den Reset zu wiederholen.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft den von der Anwendung gemeldeten Zustand (Health), die deklarierte Bereitschaft (Readiness) sowie die HTTP/TCP-Verfügbarkeit. Ein laufender Prozess oder HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne Anwendungsnamen werden jede lokale Anwendung und die deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl der Text- als auch der JSON-Modus beenden sich mit Status 1, wenn eine Prüfung beeinträchtigt (degraded) oder fehlerhaft (unhealthy) ist; die JSON-Ausgabe behält die einzelnen Prüfungen und ihre Gründe bei.

### `omnitron discover` {#omnitron-discover}

Durchsucht lokale Docker-Container und registrierte SSH-Hosts über `OmnitronDiscovery.scanAll`, um von Omnitron verwaltete Prozesse und Container aufzuspüren, die noch nicht in der Registry erfasst sind. Nützlich bei der Übernahme einer bestehenden Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Passt die Größe eines deklarierten Prozess-Pools in einer laufenden Bootstrap-Anwendung an. Der Prozessname ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht in der Größe angepasst werden. Die Anzahl muss eine positive, sichere Ganzzahl (Safe Integer) sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinem konfigurierten `maxInstances` (bzw. bis zur deklarierten Größe, wenn kein Maximum konfiguriert ist). Ein automatischer Pool behält seine deklarierte Anfangsgröße als Minimum bei und verwendet sein konfiguriertes Maximum oder das Vierfache seiner Anfangsgröße, falls kein Maximum angegeben ist.

Dies ändert die Runtime-Zugehörigkeit bis zum Neustart. Die Anwendungskonfiguration wird dabei nicht umgeschrieben; ein Neustart stellt die deklarierte Größe wieder her, und die automatische Skalierung bleibt aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agents gibt `omnitron --json scale <app> <count> --process <name>` die Anfrage, die Beobachtung und `lifetime: "until-restart"` zurück. Wenn eine abgesendete Anfrage in ein Timeout läuft oder ihr Ergebnis unbekannt ist, prüfen Sie diesen Pool, bevor Sie einen erneuten Versuch starten.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab, ohne die Anwendung zu ändern. Eine alleinige Aktualisierung des Backends fügt diese Fähigkeit keinem laufenden Owner hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein Durchlauf über die gesamte Installation, der Probleme samt den zugehörigen Nachweisen und dem jeweils korrigierenden Befehl meldet.

Der Befehl liest die Datenbank direkt statt über den Daemon, da ein Daemon, dessen Schema verloren gegangen ist, RPCs weiterhin einwandfrei beantwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus dem er stammt; diese Tabelle entspricht daher derselben Liste wie die Ausgabe:

| Bereich | Was geprüft wird |
| ------- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell, ob er kürzlich neu gestartet wurde und ob er Metriken aggregiert |
| `app` | Verwaltete Apps und ihre Subprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie antworten |
| `disk` | Freier Speicherplatz auf dem Instanz-Dateisystem sowie der Zustand von Linux-RAID oder NVMe. [Speicherwarnung untersuchen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, die Aktualität ihrer nativen Probes (`infra.health-probe`), Speicher-/MinIO-Kapazitätsreserven und die Abdeckung durch Job-Policies (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), ihre veröffentlichten Ports sowie vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen sowie Tabellengröße und Bloat auf `public.logs` und `public.metrics_samples` (einschließlich des Alters der ältesten Zeile und eines Hinweises zur Vorschau mit `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Quelldateien, die neuer als ihre Build-Ausgabe sind, noch nie gebaute Quellen und ein Daemon, der älter ist als der Build, den er ausführt |
| `webapp` | Ob die Console ausgeliefert wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine einzelne Meldung, die die Fehler des Tages dominiert; Wiederholungen, die dominieren, ohne dass eine einzelne Meldung heraussticht; doppelt gespeicherte Zeilen; ein Vorgang, der unbegrenzt wiederholt wird |
| `alerts` | Aktivierte Alert-Regeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Speichermesswerte eingehen |
| `project` | Die Konfiguration jedes registrierten Projekts, direkt aus der Datei statt über den Daemon gelesen |
| `auth` | Welche RPC-Methoden ohne Zugangsdaten antworten und ob der Daemon von außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die von sich aus fehlgeschlagen ist, damit eine Lücke niemals unbemerkt bleibt |

| Option | Wirkung |
| ------ | ------- |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |
| `--volumes-only` | Eingehängte Volumes bei Bedarf inspizieren (gruppiert nach Socket-Fingerprint, Gerät und Dateisystem-ID, inklusive Erkennung von `capacityVaries`) |
| `--compare-volumes <file>` | Aktuelle Beobachtungen eingehängter Volumes mit einem gespeicherten `--volumes-only`-JSON-Snapshot vergleichen |
| `--storage-job <file>` | Eine lokale `StorageJobPolicy`-JSON-Datei (`<= 128 KiB`, im Besitz des Aufrufers, keine Links sowie keine Schreibrechte für Gruppe oder Welt; schließt `--compare-volumes` gegenseitig aus) gegen `OmnitronInfra.observeStorage()` prüfen, ohne Speicherplatz zu reservieren oder Schreibvorgänge zu verifizieren (`data.jobCoverage`, `writeVerified: false`, Befund `infra.storage-job` bei unvollständiger Abdeckung) |

Der Exit-Code ist `1`, sobald ein Befund den Schweregrad `error` hat; der Befehl eignet sich daher als CI-Gate.

**Was „keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht ausgeführt werden kann, wird getrennt von einer Prüfung gemeldet, die gelaufen ist und nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank zieht fünf Prüfungen mit sich, ein nicht antwortender Daemon sieben. Ohne diesen Abschnitt sähen eine stille Prüflücke und ein sauberes Ergebnis in der Ausgabe identisch aus, obwohl sie einen Operator in entgegengesetzte Richtungen weisen.

Bei `--json` wird dieselbe Unterscheidung über zwei Felder abgebildet:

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

Befunde tragen eine stabile `id` — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` und so weiter. Ein `skipped`-Eintrag nennt die ID, unter der die jeweilige Prüfung gemeldet hätte, oder `prefix.*`, wenn eine Prüfung mehrere meldet.

`project.config-unloadable` sollte man kennen, bevor man darauf stößt: Der Daemon verweigert den Start mit einer Konfiguration, die er nicht laden kann, statt ohne Apps zu starten. Dieser Befund entspricht daher genau dem, was ein fehlgeschlagenes `omnitron up` im Verzeichnis dieses Projekts gemeldet hätte. Die Prüfung liest die Dateien direkt, statt den Daemon zu fragen, weil ein Daemon, der eine vor Stunden geladene Konfiguration im Speicher hält, nicht erkennen kann, ob die Datei seither bearbeitet wurde.

### `omnitron storage roots` {#omnitron-storage-roots}

Vorschau oder Speichern instanzlokaler Dateisystem-Identitäten (`device` + `inode`) für optionale Controller-Speicher-Batch-Reservierungen (vorbelegbar über `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` und `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Fügen Sie `--native` hinzu, um den nativen lokalen Host direkt anzusprechen. Auf einem verwalteten Master-Daemon mit konfigurierten virtuellen Roots aktivieren diese Roots außerdem den [Reserveschutz für Controller-Metriken](./observability.md#virtual-host-reserve-protection). Siehe [Storage-Roots und Batch-Reservierungen](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefendiagnose für eine App — bereitgestellte Services, Speicheraufschlüsselung, ausstehende Anfragen.

| Option | Wirkung |
| ------ | ------- |
| `--graph` | Live-DI-Abhängigkeitsgraph statt Speicher/Services rendern |
| `--format <mermaid|dot|json>` | Graph-Format (Standard `mermaid`) |
| `--focus <token>` | Den Graphen auf ein Token + dessen Abschluss beschränken |
| `--direction <ancestors|descendants|both>` | Richtung des Abschlusses (Standard `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls als Strings.

### `omnitron env <app>` {#omnitron-env-app}

Aufgelöste Umgebungsvariablen einer Anwendung anzeigen (nach Zusammenführung von Projekt-, Stack- und App-spezifischen Überschreibungen), wobei Secret-Werte standardmäßig geschwärzt werden. Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--reveal` | Secret-Werte im Klartext anzeigen (nur `admin`; ruft `OmnitronDaemon.revealEnv` auf und zeichnet einen Eintrag im Audit-Trail auf) |

## Remote-Daemons {#remote-daemons}

Verwenden Sie für lokale und entfernte Nodes dieselben [Rollen- und Prozessprüfungen](#check-a-running-node).

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Ein Remote-Ziel registrieren (Standardport `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remote-Ziele auflisten |
| `omnitron remote status <alias\|uuid> [--health]` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse nach Alias oder exakter registrierter Node-UUID inspizieren (`--health` übergeben, um den aktuellen Daemon-/App-Zustand mit begrenzten Fehlercodes einzuschließen) |

## Flottenoperationen {#fleet-operations}

Über alle Remote-Ziele (und den lokalen Daemon) hinweg aggregieren.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron fleet status` | Status über die gesamte Flotte |
| `omnitron fleet health` | Zustand über die gesamte Flotte |
| `omnitron fleet metrics` | Aggregierte Metriken über die gesamte Flotte |
| `omnitron fleet list` | Flottenmitglieder mit Heartbeat-Aktualität und aktiven Placement-Hold-Revisionen auflisten |
| `omnitron fleet drain <member-id> [--apply]` | Vorschau (Standard) oder Setzen eines Placement-Holds auf den exakten Endpunkt; laufende Prozesse bleiben aktiv |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Vorschau oder Aufheben eines Placement-Holds, wenn das Mitglied einen aktuellen Heartbeat (`<= 30s`) und eine übereinstimmende Revision hat |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Vorschau oder Aufheben eines Placement-Holds für ein Offline-Mitglied und Markieren als offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Einen zuvor veröffentlichten lokalen Pool statischer Assets anhand fixierter Request- und Receipt-Bytes verifizieren |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Einen direkten Linux-Systemübergang und die gespeicherte Rollback-Boot-Vorschau beobachten, ohne Workloads anzuhalten |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Einen Linux-Systemübergang steuern oder inspizieren (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` erfordert `--review <sha256>` vom akzeptierten `runtime update status --journal`-Receipt-Digest des Hosts, um eine unabhängig abgeschlossene direkte Installation auf einem unversuchten Schema-5-Plan abzugleichen |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Eine unbestätigte direkte Linux-Vorbereitung über einen unabhängigen verifizierten Operator versiegeln, ohne einen Austausch zu starten |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Eine ungeklärte passive Receiver-Installation mithilfe eines unabhängigen installierten Inspektors abschließen oder inspizieren |
| `omnitron fleet rollout user-enrollment <file>` | Einen registrierten Linux-User-Manager schreibgeschützt inspizieren, bevor eine `userDeploymentPolicy` erstellt wird |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Ein geprüftes Linux-User-Manager-Operator-Archiv ohne Aktivierung platzieren oder inspizieren |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Einen registrierten Linux-User-Manager beobachten und einen Plan für eine separate Freigabe zurückgeben |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Einen geprüften User-Manager-Plan an seinen registrierten Empfänger ausliefern, ohne ihn anzuwenden |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Den exakt freigegebenen User-Manager-Befehl einmalig ausführen (`execute`) oder beobachten (`observe`) |

Folgen Sie für ein registriertes Linux-System [Bereitstellung und Übergang](./cluster.md#linux-system-delivery).
Für Anwendungs-Assets siehe [Gateway-Staging und Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader-Wahl) {#cluster-leader-election}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron cluster status` | Bestätigte Autorität, Grund, Lease-Aktualität, Epoche und empfängergeschützte Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Das aktuelle Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der Daemon-Konfiguration.

## Secrets (im Ruhezustand verschlüsselt) {#secrets-encrypted-at-rest}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron secret set <key>` | Ein Secret über verdeckte Terminaleingabe oder Stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite Stdin-Eingabe für die Automatisierung |
| `omnitron secret get <key>` | Ein entschlüsseltes Secret auslesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte ausgeblendet) |
| `omnitron secret delete <key>` | Ein Secret löschen |
| `omnitron secret sync-probe-netrc <name> --key <key>` | `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in `0700`) aus einem Vault-JSON-Secret `{ "user", "password" }` für [begrenzte JSON-RPC-Health-Checks](./infrastructure.md#bounded-jsonrpc-probes) atomar materialisieren oder rotieren |

`secret sync-probe-netrc` verbindet sich mit dem ausgewählten aktiven lokalen Controller, führt einen Vault-Lesevorgang durch, validiert `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) sowie druckbare ASCII-Zugangsdaten-Tokens (wobei `"`, `#`, `\` und `:` in `user` abgelehnt werden), serialisiert parallele Schreibprozesse über ein `0700`-Staging-Verzeichnis `.{name}.pending`, führt ein `fsync` für die Datei und das übergeordnete Verzeichnis aus und benennt `health.netrc` atomar an seinen Zielort um. Symlinks, Hardlinks, nicht verwaltete Dateien, falsche Berechtigungsmodi/UIDs oder eine Dateigröße > 4096 Bytes werden abgelehnt; ein unterbrochener Schreibprozess hinterlässt `.{name}.pending` und blockiert neue Synchronisierungen, bis der Betreiber den Abschluss überprüft und das Staging-Verzeichnis bereinigt. Hängen Sie das übergeordnete Verzeichnis schreibgeschützt in den Container ein, anstatt die Datei direkt per Bind-Mount einzubinden.

Der Daemon speichert einen verschlüsselten Envelope in seinem SQLite-State-Store; die frühere Datei `~/.omnitron/secrets.enc` dient als Legacy-Migrationsquelle. Ein laufender Daemon besitzt die Schreibhoheit über den Vault. Ein abgelehnter RPC-Schreibvorgang fällt niemals darauf zurück, seine Dateien zu ändern.

Lassen Sie den Wert weg, um ihn ohne Echo in einem Terminal einzugeben, oder übergeben Sie ihn aus einer sicheren Quelle über Stdin. Die Eingabe ist auf 64 KiB begrenzt; ein abschließendes LF oder CRLF wird entfernt. Leere Eingaben sowie widersprüchliche Quellen aus Positionsargument und `--stdin` werden abgelehnt. Positionale Werte bleiben kompatibel, geben jedoch eine Warnung aus, da Shell-Verlauf und Prozessargumente sie offenlegen können. `secret get` gibt den Wert absichtlich aus; verwenden Sie diesen Befehl nur, wenn diese Ausgabe ausdrücklich gewünscht ist.

Bewahren Sie Referenzen in der Projektkonfiguration auf, zum Beispiel `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen schränken ein, welche Anwendung den Wert erhält. Platzieren Sie keine Zugangsdaten in Quelldateien, Frontend-Bundles oder Befehlsargumenten. Die Verschlüsselung im Ruhezustand entbindet nicht davon, die Vault-Passphrase, State-Backups und das Host-Konto zu schützen.

Das Remote-Deployment sendet aufgelöste Konfigurationen und die Migrationsumgebung über den SSH-Stdin-Kanal von Xec, statt Zugangsdaten in Befehlsargumente einzubetten. Das bestehende Deployment-Lease grenzt diese Operationen weiterhin ab (Fencing). Die Node-Konfiguration wird in privaten Dateien (0600) materialisiert, damit Anwendungen unabhängig vom Controller neu gestartet werden können; ein Administrator dieses Hosts kann sie lesen. Die Migrationsausgabe nutzt den gemeinsamen Diagnose-Redactor, Anwendungen müssen jedoch weiterhin selbst vermeiden, Secret-Werte auszugeben. Fehlgeschlagene oder unterbrochene Migrationen werden nicht automatisch wiederholt: Prüfen Sie deren Ledger, bevor Sie entscheiden, ob Sie sie erneut ausführen.

## Deployment {#deployment}

### Projekt-Deployment — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` führt entweder eine registrierte einstufige Deployment-Pipeline (geprüft gegen `OMNITRON_DEPLOYMENT_TARGET` — siehe [Deployment-Quittung verifizieren](./releases.md#deployment-target)) oder einen nativen, geprüften unveränderlichen Release-Austausch aus:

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

Sie können ein erstelltes Release auch direkt über `omnitron stack start <project> <stack> --release <id>` deployen oder zurückrollen. Die Rückkehr zu einem früheren Release nutzt denselben geprüften Workflow mit der vorherigen ID. Informationen zu einem lokalen Stack finden Sie unter [Lokalen Stack anheften](./releases.md#pin-a-local-stack).

`omnitron deploy app` und `omnitron rollback` sind beibehaltene Ablehnungsbefehle: Sie beenden sich mit einem Exit-Code ungleich null, ohne Anwendungen zu verändern, da ihr früherer Pfad pro App weder eine angeforderte Version installieren noch ein früheres Artefakt wiederherstellen konnte. Die entsprechenden RPC-Mutationen lehnen ebenfalls ab, bevor Datenbank- oder Prozessänderungen vorgenommen werden.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Erstellt ein Anwendungsartefakt, ohne es auszuliefern oder zu starten. Um ein Release mit Source-Commits, Manifesten und Gates zu erstellen, verwenden Sie `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Zeigt Tor-Hidden-Service-Onion-Adressen für jeden Tor-Container auf dieser Maschine an oder grenzt die Ausgabe auf ein einzelnes `[project]` und einen `[stack]` ein. Unterstützt das globale Flag `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Verwalten Sie Infrastruktur-Container (Postgres / Redis / MinIO / benutzerdefiniert), die gemäß `omnitronConfig.infrastructure` der jeweiligen App bereitgestellt werden.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron infra up` | Alle Infrastruktur-Services bereitstellen und starten |
| `omnitron infra down` | Container entfernen, die zur aktuellen Standalone-Konfiguration gehören, und deren Volumes beibehalten. Die Legacy-Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host inspizieren oder einen registrierten Stack auflösen und seine lokalen Container oder entfernten Beobachtungen pro Node anzeigen. [Inventar lesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Logs für einen oder alle Infrastruktur-Services anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder einmalig SQL ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Mit `--stack`: Migrationen über den registrierten Stack-Eigentümer (`OmnitronProject`) prüfen (`--dry-run`), ausführen (`--review` + `--request-id` nach dem Stoppen der Apps mit `--keep-infrastructure`) oder inspizieren (`--status`); fügen Sie `--release <id> --ledger <file>` für vorbereitete lokale Release-Migrationen mit programmbezogenen Ledgern hinzu. Ohne `--stack` in einem Standalone-Ökosystem werden die Workspace-Skripte `pnpm run migrate` in Abhängigkeitsreihenfolge ausgeführt. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Eigene Container unter Verwendung ihrer bestehenden Volumes neu erstellen. |

Direkte Infrastruktur-Mutationen erfordern eine Standalone-Installation. Verwenden Sie bei Projekten, die benannte Stacks deklarieren, den Projekt- und Stack-Lebenszyklus, um Container bereitzustellen oder zu entfernen. Ein eingebundener Node erfordert eine Aufnahme (Admission) über das Cluster-Lebenszyklusprotokoll. Direkte Container-Operationen prüfen die Eigentümerschaft und verwenden vor dem Entfernen die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraphen offline validieren |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline show <id>` | Eine Definition und ihre aktuelle Revision inspizieren |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder ihre geprüfte Revision ersetzen, ohne gleichzeitige Änderungen zu überschreiben |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Eine stabile geprüfte Anfrage persistieren, ohne sie auszuführen |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Eine vorbereitete Anfrage beanspruchen und einmalig starten |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Einen geprüften Checkpoint fortsetzen, ohne bereits abgeschlossene Arbeit erneut auszuführen |
| `omnitron pipeline reconcile <runId>` | Entfernte Start-Quittungen inspizieren, ohne neue Arbeit zu versenden |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung einreichen |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Schritte, Versuche, Status, aufbewahrte Ausgaben und optionale Verifizierung der Shell-Quittung inspizieren |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und auf das Ende der eigenen Ausführung warten |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine Quellsyntax-Substitutionen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe erzeugen beim Status-Befehl einen Exit-Code ungleich null. Siehe [Xec-Automatisierung](./automation.md) für Definitionen, Limits und Wiederherstellungsverhalten.

## Backups {#backups}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron backup create [database]` | Sichert eine einzelne Datenbank oder ohne Argument jede lokal bereitgestellte Stack-Datenbank |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Erfasst den aktuellen Objektinhalt eines Buckets |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Erfasst die Onion-Identität eines Stacks |
| `omnitron backup full` | Durchläuft Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Status auf diesem Host |
| `omnitron backup list` | Listet Backups mit ihrer ID, ihrem Stack, Ziel und Bucket auf |
| `omnitron backup restore <id>` | Stellt am aufgezeichneten Ursprungsort wieder her |
| `omnitron backup schedule <target> <cron>` | Plant einen Zeitplan für eine einzelne Datenbank, `all` (alle) Datenbanken oder einen `full`-Durchlauf |
| `omnitron backup schedules` | Zeigt konfigurierte Zeitpläne, ihr letztes Ergebnis und die nächste Ausführung an |
| `omnitron backup unschedule <target>` | Entfernt einen Zeitplan |

Um eine lokale Datenbank von einem wiederkehrenden `all`- oder `full`-Durchlauf auszuschließen, konfigurieren Sie einen
[Ausschluss für geplante Datenbanken](./configuration.md#scheduled-database-exclusions)
auf dem Daemon, der ihren Zeitplan verwaltet. `omnitron backup schedules` kennzeichnet
Datenbanken, die nur für manuelle Backups verfügbar sind. Die JSON-Ausgabe enthält die geladenen
`scheduledDatabaseExclusions` sowie die `excludedDatabases` jedes Durchlaufs. Ein manuelles
`omnitron backup create catalog/dev/cache` erfasst die ausgewählte Datenbank weiterhin.

Geben Sie für Ressourcen-Backups explizit das Projekt und den Stack an. Infrastruktur, die
beibehalten wird, während schreibende Anwendungsprozesse gestoppt sind, bleibt weiterhin adressierbar. Der Daemon verifiziert
die Container-Zugehörigkeit und verwendet dessen unveränderliche ID. Der Archivindex speichert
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
und Fehlschläge. Er deckt bereitgestellte Ressourcen auf dem empfangenden Daemon ab;
Remote-Daemons werden nicht automatisch kontaktiert. Das MinIO-Bucket-Inventar stammt
aus den im Stack deklarierten `buckets`. Eine explizite Artefakterfassung kann einen anderen
Bucket auf demselben bereitgestellten Dienst benennen.

Objektinhalte werden mit begrenzter Nebenläufigkeit durch die gemeinsame Backup-Pipeline gestreamt.
Jeder Vorgang besitzt ein privates Anmeldedaten-Verzeichnis; Anmeldedaten erscheinen nicht in den
Befehlsargumenten auf dem Host. Ein Snapshot wird erst nach Übertragung und Archivvalidierung
veröffentlicht. Inventaränderungen während des Kopiervorgangs, nicht unterstützte Objektnamen und Namen,
die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehler.

Diese Objektarchive bewahren den aktuellen Byte-Stand auf, jedoch keine S3-Versionshistorie, Richtlinien,
Objekt-Metadaten oder Tags. Ein `full`-Durchlauf ist kein atomarer Snapshot über mehrere Dienste hinweg.
Halten Sie schreibende Prozesse an, wenn Anwendungskonsistenz erforderlich ist. Eine Wiederherstellung überschreibt die
archivierten Schlüssel, lässt andere Schlüssel unberührt und erfordert einen vorhandenen Bucket. Falls die Wiederherstellung
unterbrochen wird, gleichen Sie das Ziel ab, bevor Sie schreibende Prozesse fortsetzen.

Datenbank-Dumps verwenden eine private Staging-Datei sowie eine gemeinsame Frist für den lokalen Prozess,
die Komprimierung, Dateischreibvorgänge und die Veröffentlichung. Das Standard-Zeitbudget für Datenbankübertragungen beträgt
30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon wie in der
[Richtlinie für Datenbank-Backups](./configuration.md#database-backup-policy) beschrieben. Das Ziel
wird exklusiv erstellt; eine vorhandene Datei wird niemals überschrieben. Dateiinhalte und das
übergeordnete Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Kann die Veröffentlichung
oder Indizierung nicht bestätigt werden, bleibt eine vollständige Zieldatei erhalten und die Fehlermeldung
nennt die Datei sowie die Ungewissheit. Prüfen Sie diesen Pfad und den Backup-Index, bevor Sie
den Vorgang wiederholen.

Historische `.meta.json`-Einträge werden erst entfernt, nachdem der SQLite-Index dieselbe
Identität und dieselben Metadaten dauerhaft bestätigt hat. Bei einem Datenbankfehler, einem widersprüchlichen Eintrag oder
einer fehlgeschlagenen Dateientfernung bleibt die Quelle für einen späteren Wiederholungsversuch erhalten. Dies schützt den Index;
es verifiziert jedoch nicht, ob ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, eine unvollständige Erfassung und ein leerer Erfassungsdurchlauf liefern einen CLI-Exit-Status
ungleich null zurück. Wiederherstellungs- und Zeitplanänderungen erfordern eine explizite Bestätigung.
Lesebefehle unterscheiden fehlende Diagnosedaten von einem leeren Index und zeigen weiterhin
nicht abgedeckte Stacks an, wenn keine Backups oder Zeitpläne existieren. Ein zuvor fehlgeschlagener
geplanter Durchlauf bleibt als Warnung in einer ansonsten erfolgreichen Statusabfrage bestehen.

`omnitron backup schedules` meldet neben den Zeitplänen und ihren letzten Ergebnissen auch das effektive
Zeitbudget für Datenbankübertragungen sowie `databaseFreshness` (`source: 'postgres-index'`, das inventarisierte lokale
PostgreSQL-Datenbanken in `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded` und `unconfirmed` unterteilt, zuzüglich `unreachableStacks` und `inventoryIncomplete`,
die ebenfalls in `omnitron backup list` enthalten sind); `--json` liefert dieselben Diagnosedaten zurück.
Ein abgelaufenes Zeitbudget gilt als fehlgeschlagener Vorgang und niemals als erfolgreiches Teil-Backup.
PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und brechen beim ersten SQL-Fehler ab.
Weder ein SQL-Fehler noch ein Timeout macht bereits auf das Ziel angewendete Anweisungen rückgängig:
Die Wiederherstellung erfolgt nicht als einzelne Transaktion. Belassen Sie schreibende Prozesse im gestoppten Zustand und
prüfen Sie das Ziel, bevor Sie entscheiden, ob Sie erneut wiederherstellen oder auf andere Weise wiederherstellen.

Das Beenden eines lokalen Docker-Clients beweist nicht, dass sein Befehl im Container
gestoppt wurde. Die Pipeline meldet eine ungeklärte Bereinigung, anstatt eine Beendigung zu behaupten.
Das Datenbank-Zeitbudget gilt für jeden PostgreSQL-Dump oder jede Wiederherstellung auf diesem Daemon;
für S3-Übertragungen und Tor-Archive gelten separate Limits. Datenbankbezogene Überschreibungen und eine
verifizierte Beendigung von Exec-Prozessen im Container sind nicht implementiert.

### Einen Vorgang prüfen und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle stellen den bestehenden
`OmnitronBackups`-Vorgangsvertrag bereit. Sie verwenden dieselben Quittungen (Receipts) wie der Controller;
es gibt keine separate CLI-Job-Registry.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollendete Backup- und Wiederherstellungsversuche auf. Mit einer vollständigen UUID
wird der betreffende Versuch einschließlich seines abschließenden Verlaufs ausgelesen. Die Prüfung ist schreibgeschützt.
Abbruch und Abgleich erfordern Administratorrechte sowie genau die Revision,
die geprüft wurde. Eine veraltete Revision schlägt fehl, ohne eine neuere abzurufen und
die Aktion zu wiederholen.

`reconcile` beobachtet dieselbe Ausführung; es wiederholt niemals einen Dump oder eine Wiederherstellung.
`cancel` fordert den Eigentümer auf, diesen Versuch zu stoppen, und wartet auf dessen zeitlich begrenzte Bestätigung.
Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass die gestoppte
Ausführung bestätigt wurde, nicht dass ein Archiv erstellt wurde. Ein unvollendetes oder unbekanntes
Ergebnis liefert einen Exit-Code ungleich null und `BACKUP_OUTCOME_UNCONFIRMED` mit der vollständigen
Quittung im JSON-Fehler. Ein nicht überprüfter Versuch behält seine Ressourcenbelegung bei. Keiner der beiden Befehle stuft
ein unvollständiges Archiv hoch oder erfindet eine Container-ID, wenn deren Erstellung nicht bestätigt wurde.

In einem mit `982499fb` erstellten Backend trägt eine abgelaufene Datenbankübertragung den
Code `BACKUP_DEADLINE_EXCEEDED`. Lesen Sie den `state`, bevor Sie handeln. Eine `failed`-Quittung
bestätigt, dass die Ausführung beendet wurde. Eine `unknown`-Quittung bedeutet, dass die Frist
abgelaufen ist und die Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft die
Quittung mit der Daemon-Diagnose samt Übertragungsphase und Archivgröße in Bytes. Bei früheren Builds suchen Sie nach dem passenden geplanten Durchlauf oder Daemon-Fehler,
wenn eine Quittung lediglich `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup überprüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Executor-Abgleich das Ergebnis eines Datenbank-Backups
nicht feststellen kann, kann ein Administrator `omnitron backup acknowledge` verwenden,
um ein neues Backup zuzulassen, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl protokolliert den authentifizierten Akteur, den Grund, den Zeitstempel und die geprüfte
Revision in der ursprünglichen Quittung. Ihr Status bleibt `unknown`; es gibt weder einen
Abschlussnachweis noch ein zertifiziertes Archiv. Vorhandene Archive und nicht aufgelöste Staging-Dateien
bleiben unberührt. Die alte Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf
die Datenbank beanspruchen, während Wiederherstellung und andere Auswirkungen auf diese Ressource blockiert bleiben,
bis der native Abgleich bestätigt, dass die alte Ausführung gestoppt wurde oder nicht mehr vorhanden ist.
Der Controller verweigert die Überprüfung, solange er den Versuch noch besitzt oder eine
Runtime-Übergabe vorbereitet. `backup operations` zeigt überprüfte unbekannte Versuche weiterhin an.

Ein Exit-Status von null bestätigt nur, dass die Überprüfung festgeschrieben wurde. Prüfen Sie nach einer unterbrochenen
Antwort die ursprüngliche Quittung, anstatt die Entscheidung mit einer
neueren Revision zu wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen bei.

Bei einem Controller vor diesem RPC verwendet `--offline` dasselbe Vorgangsjournal.
Es erfordert, dass alle verwalteten Dienste über den regulären Lebenszyklus gestoppt sind, ein
sauberes Herunterfahren des protokollierten Eigentümers samt nativem Prozessnachweis vorliegt und eine ausgewählte Runtime
verwendet wird, die die Backup-Überprüfung unterstützt. Der Befehl stoppt Dienste **nicht** selbst. Bereiten Sie
Wartungsfenster und Rollback vor diesem Pfad vor; der reguläre Online-Befehl
erfordert auf einem fähigen Controller keinen Shutdown.

Sobald eine Überprüfung protokolliert ist, lehnen Runtime-Auswahl, Backend-Austausch und Wiederherstellung
einen Controller ab, der deren Verlauf und Wiederherstellungsbeschränkung nicht bewahren kann.
Ein Rollback muss ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der
Ausführungseigentümer zu ihren vorherigen Versionen zurückkehren. Dies ist eine Zulassungsentscheidung,
keine Reparatur der fehlenden Ausführungsquittung.

Zeitpläne bleiben über Daemon-Neustarts hinweg erhalten; während der Daemon gestoppt ist, laufen sie nicht.
Aktive Erfassungen, Wiederherstellungen und geplante Aufbewahrungsläufe blockieren eine Backend-Übergabe. Die Vorbereitung
pausiert die Zulassung von Zeitplänen, und eine abgebrochene Übergabe aktiviert persistierte Zeitpläne wieder.

Omnitron 0.4.9 grenzt außerdem explizite `OmnitronBackups.deleteBackup`-Vorgänge ab.
Die Archivlöschung erfolgt asynchron, sodass das Löschen großer Dateien weder
RPCs noch Heartbeats blockiert. Wiederherstellung und Löschung eines Archivs werden serialisiert; unabhängige
Archive bleiben unabhängig. Eine Löschung wird erst bestätigt, nachdem die zugehörigen Dateien und der
Indexeintrag entfernt wurden. Prüfen Sie im Fehlerfall vor einem erneuten Versuch die gemeldete ID:
Dateien können bereits fehlen, während der Index die unvollendete Bereinigung festhält.
Ein Auflisten schließt diese Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Listet Kubernetes-Pods auf |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaliert ein Deployment |

## Nodes (Infrastruktur-Maschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische oder virtuelle Maschinen für Fleet-Operationen und
Remote-Deployments. Anders als `remote daemons` sind Nodes SSH-Ziele, auf denen
ein Daemon laufen kann, aber nicht muss.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron node list` (Alias `ls`) | Registrierte Nodes und zuletzt beobachtete Konnektivität. `--json` gibt vollständige IDs in `data.nodes` zurück. |
| `omnitron node add ...` | Einen Node registrieren (siehe Flags unten) |
| `omnitron node update <id> ...` | Einen Node aktualisieren |
| `omnitron node remove <id>` (Alias `rm`) | Einen Node entfernen |
| `omnitron node check [id]` | Konnektivitätsprüfung (alle Nodes, falls weggelassen) |
| `omnitron node ssh-keys` | Verfügbare SSH-Schlüssel aus `~/.ssh/` auflisten |
| `omnitron node reconcile <node>` | Historische unverifizierte Metriken prüfen; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Testvorfall](./observability.md#alert-drill) von einem eingebundenen Worker in die Warteschlange stellen und verifizieren. Erfordert Administratorrechte. |

Verwenden Sie `omnitron --json node list` für die Fleet-Automatisierung. Jeder Node enthält seine vollständige ID, Endpunkte, Runtime, Tags und den aktuellsten Status. Ein Null-Status bedeutet, dass der Controller noch keine Beobachtung hat. Derselbe Befehl funktioniert auch mit älteren Controllern.

Browser- und CLI-Tooling, das rohe Node-Check-Ergebnisse interpretiert, kann
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` sowie die Typen `OmnitronCheck` /
`OmnitronFinding` aus `@omnitron-dev/omnitron/node-check` importieren. Es
klassifiziert jede Beobachtung als `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
sodass SSH-Timeouts oder fehlerhafte Ausgaben niemals fälschlicherweise als `not-installed`
oder `not-running` interpretiert werden.

Für die SSH-Schlüssel-Authentifizierung speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird für einen Inline-Schlüssel **Keep stored key** angezeigt. Das Ändern von Host, Port oder SSH-Konto eines Nodes erfordert eine explizite Wahl der Zugangsdaten. Bestehende Inline-Schlüssel werden beim Start in den Vault verschoben. Ist der Vault nicht verfügbar, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten und der Controller meldet die ausstehende Migration.

`node reconcile` arbeitet schreibgeschützt, sofern `--restore` nicht angegeben wird. Es vergleicht aufbewahrte
Quell-Samples mit PostgreSQL anhand des ursprünglichen Zeitstempels, Werts und der normalisierten
Labels. Übereinstimmende Samples werden wiederverwendet; fehlende Samples werden über die
dauerhafte Speichertransaktion von Titan wiederhergestellt. Die Quelle akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` hat den Standardwert `1` und akzeptiert `1..2000`; eine Seite enthält höchstens 256 Einträge
und 2 MiB. Die JSON-Ausgabe enthält Zählerstände, unaufgelöste Quellzeilen und ein `continuation`-Objekt.
Setzen Sie dessen `after`, `through` und `epoch` mit `--after`, `--through` und
`--epoch` fort. Nach einer fehlgeschlagenen Bestätigung wiederholen Sie denselben Cursor. Das erneute Ausführen
einer abgeschlossenen Reparatur erzeugt keine neuen Samples.

Die Quelle muss das Abgleichsprotokoll unterstützen. Ein älterer Node ohne
unverifizierte Einträge antwortet als No-op. Bereiten Sie für einen älteren Node mit Lücken ein
kompatibles Update oder einen geprüften Wartungs-Worker vor; der Befehl führt keinen
SSH-Code stillschweigend aus. Siehe [Historischer Abgleich](./cluster.md#reconcile-historical-metric-receipts).

### Flags für `omnitron node add` {#omnitron-node-add-flags}

| Flag | Erforderlich | Standard |
| ---- | -------- | ------- |
| `--name <name>` | ja | — |
| `--host <host>` | ja | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (oder `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Verdeckte Terminal-Eingabeaufforderung oder Einlesen über eine Pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Mit `--ssh-secret-stdin` zeigt ein interaktives Terminal eine maskierte Eingabeaufforderung an: **Enter**
sendet das Passwort oder die Schlüssel-Passphrase ab, und **Strg+C** bricht ab, ohne den Node zu ändern.
Eine Pipe wird bis EOF eingelesen; ein abschließendes LF/CRLF wird entfernt, während Leerzeichen erhalten bleiben.
Die Eingabe ist auf 64 KiB begrenzt. Secrets sind niemals Befehlszeilenargumente.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Bei `node update` gehört das Secret zur registrierten Authentifizierungsmethode des Nodes, sofern
`--ssh-auth` diese nicht explizit ändert. Somit erhält ein bestehender, per Schlüssel authentifizierter Node eine
Schlüssel-Passphrase, ohne dass `--ssh-auth key` wiederholt werden muss.

## Webapp (Console-UI) {#webapp-console-ui}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron webapp build` | Das React- + Vite-Bundle erstellen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt explizit den zu dieser Instanz gehörenden Container |
| `omnitron webapp stop` | Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Zustand und veröffentlichte Adresse des Containers auslesen |
| `omnitron webapp open` | Console öffnen und bei Bedarf vorübergehend starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 bietet einen einheitlichen Console-Lebenszyklus für CLI und Daemon. Start verwendet
den lokalen Administrator-Socket des ausführenden Daemons sowie dessen konfigurierte Ports und
Veröffentlichungsrichtlinie. Status und Stop prüfen Docker unabhängig, sodass ein ausgefallenes
Backend das Stoppen seiner Console nicht verhindert. Ein aktives geprüftes Runtime-Update
reserviert Console-Änderungen, bis dessen Quittung einen Endzustand erreicht.
Diese lokalen Lebenszyklus-Operationen verwenden natives macOS-/Linux-Locking.

Alle fünf Befehle unterstützen das globale `--json`. Die Build-Ausgabe enthält `distPath` und
`durationMs`; die Subprozess-Ausgabe des Builders wird erfasst. Start meldet die beobachteten Felder
`running`, `healthy`, `port`, `url` und `autoStart`; Stop meldet `stopped` und
`autoStart`. Ein Null-Wert für `autoStart` bedeutet, dass keine gespeicherte Daemon-Konfiguration zum
Aktualisieren vorhanden war. Open wartet auf den System-Browser-Launcher und meldet `browserOpened`
sowie, ob die Console zuerst gestartet wurde.

Lebenszyklus-Fehler unterscheiden zwischen `outcome: "not-started"` (zum Beispiel, wenn der Daemon
nicht vorhanden ist), `"unknown"` (die Container-Operation ist fehlgeschlagen und hat möglicherweise Teiländerungen
vorgenommen) und `"applied"` (die Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt,
etwa das Öffnen des System-Browsers, ist fehlgeschlagen). Ein `applied`-Ergebnis
ist kein Rollback. Prüfen Sie vor einem erneuten Versuch `omnitron --json webapp status`.


## Wissensdatenbank (MCP) {#knowledge-base-mcp}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron kb mcp` | MCP-stdio-Server für KI-Assistenten starten |
| `omnitron kb index [--full] [--watch]` | Wissensdatenbank neu indizieren |
| `omnitron kb status` | Zustand und Statistiken des KB-Index |
| `omnitron kb query <question>` | Eine Abfrage gegen die KB testen |

## Exit-Codes {#exit-codes}

| Code | Bedeutung |
| ---- | ------- |
| `0`  | Erfolg |
| `1`  | Allgemeiner Fehler (Daemon nicht erreichbar, Autorisierungs-/RPC-Fehler, Konfigurationsfehler, fehlgeschlagenes Gate oder Blocker) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, `migrate verify`-Prüfsummenabweichung, nicht verfügbares `OmnitronCluster` bei `cluster status` oder unvollständige `stack diagnose`- / `release status`-Nachweise |
| `130` | Durch `Strg+C` (`SIGINT`) unterbrochen |

In Kombination mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder
Agent-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — für jede skriptbare Prüfung per Pipe an jq weiterleiten.
- **`omnitron logs my-app -f --grep error`** — Live-Verfolgung auf ein akutes Muster eingrenzen.
- **`omnitron exec my-app users findById '"u_42"'`** — beachten Sie den in Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — zu prüfen, was bereits läuft, verhindert einen versehentlichen Doppelstart.
- **`omnitron --json`** in Agent-Workflows — parsen Sie niemals die formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` erstellt und verifiziert Artefakte aus Projekt- und Runtime-Commits.
Siehe [Releases und Verifizierung](./releases.md) für Build-, Attestierungs-,
Artifact-Store-Transfer- und Aufbewahrungsbefehle.

Verwenden Sie `omnitron release status <project>`, um aktuelle Stack-Zustände, Node-Erreichbarkeit
und Anwendungsanzahlen neben ihren zuletzt protokollierten Deployments anzuzeigen.
`--json` enthält dieselben Nachweise. Exit-Code `2` signalisiert eine unvollständige Antwort,
einschließlich einer nicht gemeldeten aktuellen Release-Identität; dies darf nicht als
„nichts deployed“ interpretiert werden. `release list` und `show` beschreiben Controller-Artefakte
und die Audit-Historie, stellen jedoch keine Aussage darüber dar, dass diese Artefakte aktuell ausgeführt werden.

`omnitron release status <project> --inspect-installed` fügt eine explizite schreibgeschützte
Prüfung der aufbewahrten Archive, des Bootstraps und des gemeldeten Framework-Builds jedes Stacks
hinzu. Anwendungen werden dadurch nicht neu gestartet und ihre Startnachweise nicht verändert. Archiv-SHA-256
und Byte-Anzahl identifizieren jedes übereinstimmende Katalog-Release; Änderungen,
mehrdeutige Treffer und nicht verfügbare Node-Backends bleiben sichtbar. JSON speichert diese
Ergebnisse in `installed`, getrennt von verifizierten Startquittungen und der Audit-Historie.
Ein übereinstimmender Bootstrap ist eine Teilprüfung, kein Nachweis für sämtlichen installierten oder geladenen Code.
Die Operation steht Betrachtern zur Verfügung und ist durch Node-, Archiv- und Zeitlimits begrenzt.

## Zusätzliche Betriebsbefehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Konto-Tool des Projekts auf einem Remote-Stack aus. `--username` erstellt ein Konto und speichert das generierte Passwort im Vault; `--show` und `--census` prüfen es. `--remove` erfordert die Konto-ID. Das Projekt stellt sein Rollenmodell und die Tool-Implementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Fragt standardmäßig direkt die Wartungssperre des Gateways ab (und unterscheidet dabei zwischen Transport-, Datenkanal-, Befehls- und JSON-Fehlern, ohne die Container-Umgebungsvariablen auszulesen). `on --minutes 15` setzt eine zeitlich begrenzte Sperre und `off` hebt sie auf (wobei gestoppte Gateways von fehlgeschlagenen Container-Prüfungen getrennt behandelt werden). Übergeben Sie `--user-hold <hex>` zusammen mit `--json` (unter Ausschluss von `--minutes`, strikt gebunden an das ausgewählte Remote-Release des Stacks und den registrierten Empfänger) für die geprüften Benutzerpaar-Wartungsaktionen `review`, `hold`, `verify` und `release`. |
| `omnitron remote restart <alias> <app>` | Startet die angegebene Anwendung auf einem registrierten Remote-Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Konto auf. Identische Importe verwenden den unveränderlichen Katalogeintrag wieder. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` reicht den Plan ein, sobald sich jeder Node qualifiziert hat. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Einreichung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan (einschließlich `Selection revision at preflight <N>` / `preflightSelectionRevision`) und das Ergebnis jedes Servers. Verwenden Sie `--wait`, um den Verlauf zu verfolgen. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Prüft ein unklar gebliebenes Ergebnis anhand aktueller Node-Nachweise (verwenden Sie `--superseded-by` beim Abgleich mit einem neueren versiegelten Commit). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Befehle für die registrierte Linux-Systemauslieferung, Empfängeraufnahme/-abschluss, Vorbereitungsversiegelung und passive Stage-Fence-Wiederherstellung. Siehe [Linux-Systemauslieferung](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Befehle für die schreibgeschützte Registrierung im Linux-User-Manager, Paar-Auslieferung, Planbindung und einmalige Resident-Übergabe. Siehe [Linux-Systemauslieferung](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Bewahrt unveränderliche statische Asset-Pools über Releases hinweg auf einem Remote-Node oder lokal (`--local`). Siehe [Unveränderliche statische Asset-Pools](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokaler Unix-Socket-Custodian-Workflow für die bilaterale Ed25519- + X25519-Genehmigung von Legacy-Infrastrukturbindungen. Siehe [Beibehaltene Infrastrukturbindungen](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Prüft lokal installierte Agent-Studio-Provider-CLIs und die Adapter-Bereitschaft. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Verbindet einen lokalen Subscription-Adapter mit einem Projekt-Workspace oder Planungsraum. Siehe [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Erstellt und installiert Omnitron auf registrierten Nodes. Beginnen Sie mit `--dry-run`; `--keep` steuert die aufbewahrten Versionen. Ein unsauberer Arbeitsbaum erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Generiert ein Vault-Secret, ohne dessen Wert auszugeben. `--bytes` akzeptiert 16–1024, Standard 32; `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generiert ein gepaartes RPC-Passwort und einen bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspiziert Remote-Host-Dienste, ohne sie zu verändern. Optionale wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel für Zugangsdaten werden abgelehnt. |
| `omnitron audit` | Listet Änderungen an der Control-Plane auf, beginnend mit den neuesten. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Fahren Sie eine Seite mit `--before-id <entry-id>` fort; kombinieren Sie die beiden Cursor-Optionen nicht. `--limit` akzeptiert 1–500, Standard 50. |

Kontobereinigungsmodi gehören zum Tool des Projekts: `--leftovers` führt eine
Bestandsaufnahme durch, `--leftovers rehearse` zeigt eine Vorschau der Entfernung in zurückgerollten Transaktionen an
und `--leftovers apply` fordert eine festgeschriebene Entfernung an. Prüfen Sie die Bestandsaufnahme und die
Projektrichtlinie, bevor Sie die Bereinigung anwenden.

Fleet-Plan-Belege legen für jedes Ziel die `backupOperations` offen. CLI und Console
zeigen deren IDs, Revisionen und Ressourcen vor der Anwendung des Plans an. Abgeschlossene
Archive bleiben verfügbar. Ein beendeter Versuch erfordert keinen Abbruch; geänderte oder
neue aktive Versuche erfordern eine erneute Prüfung. Ein automatisches Rollback besitzt keine Berechtigung,
nach der Planung gestartete Backups abzubrechen.

## Fleet-Wiederherstellung und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` weist den ausgewählten Node an, eine
Bundle-Aktivierung anhand seines Belegs wiederherzustellen. Verwenden Sie den vom jeweiligen
Vorgang erzeugten Beleg; die Wiederherstellung ist kein neues Release und kein Befehl zum Deployment beliebiger Dateien.

`omnitron infra ingress` verwaltet den vom Host verwalteten Ingress unabhängig von Anwendungs-Stacks.
Manifestgesteuerte Operationen verwenden `expectedGeneration` für Compare-and-Swap-Prüfungen,
sodass ein veralteter Plan keinen neueren Eigentümerzustand überschreiben kann:

- `omnitron --json infra ingress configure <host.json>` — einmalige unveränderliche Host-Proxy-Einrichtung
- `omnitron --json infra ingress status` — konfigurierte und beobachtete Generationen, `ownerRevisions` und `recoveryPending` auslesen
- `omnitron --json infra ingress check <manifest.json>` — schreibgeschützte Aufnahmeprüfung (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — unveränderliches Staging + echtes `nginx -t` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück)
- `omnitron --json infra ingress apply <manifest.json>` — atomare Symlink-Veröffentlichung + Loopback-Bestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — einen Eigentümer `(project, stack, app)` entfernen
- `omnitron --json infra ingress restore <manifest.json>` — einen Eigentümer mithilfe von `fromGeneration`, `expectedGeneration` und `expectedOwnerRevision` zurücksetzen
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — eine initiale Legacy-Origin-Übergabe mit Sequenz 1 zurücksetzen, bevor ein weiterer Mandant beitritt
- `omnitron --json infra ingress recover` — ein unterbrochenes Veröffentlichungs- oder Takeover-Journal abgleichen

Siehe [Vom Host verwalteter öffentlicher Ingress](./infrastructure.md#host-owned-public-ingress) für Manifest-Schemas und Takeover-Voraussetzungen.

Behalten Sie für ein kontrolliertes Wartungsfenster die Domains, TLS und
reservierten Ports des Eigentümers bei und verwenden Sie `[{ "path": "/", "deny": 503 }]` für die Locations jeder Route.
Validieren und wenden Sie dies an, bevor Sie zugehörige Dienste oder statische Mounts ändern. HTTPS gibt
`503`, `Retry-After: 60` und `Cache-Control: no-store` zurück; andere Eigentümer behalten ihre
Routen. Bewahren Sie die vorherige Generation und die Wartungs-Eigentümerrevision für
`infra ingress restore` auf. Geben Sie den Datenverkehr erst frei, nachdem private Bereitschaftsprüfungen bestanden wurden.
Das Wiederherstellen des Ingress ändert das Routing, nicht Anwendungsprozesse oder Daten. Der Wartungszustand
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
| `omnitron access show` | Effektive RPC-Berechtigungen des laufenden Daemons |
| `omnitron access users` | Sicheres Kontoverzeichnis mit Fortsetzungs-Cursor |
| `omnitron access create` | Erstellt ein Konto mit einem Passwort, das über eine verborgene Eingabeaufforderung oder stdin eingelesen wird |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Sitzungswiderruf |
| `omnitron access revoke` | Widerruft die Sitzungen eines Kontos |
| `omnitron node ssh-key` | Prüft einen Host-Fingerabdruck oder vertraut ihm explizit |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Listet Sitzungen auf, die diesem Aufrufer gehören |
| `omnitron terminal close` | Schließt ein eigenes Terminal |

## Datei-Workspace {#file-workspace}

`omnitron files` nutzt denselben auditierten Console-Dateidienst. Zu den Befehlen gehören `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden eine beobachtete `--version`. Für ein einzelnes Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Siehe [Datei-Workspace](./files.md) für Flags, Beispiele, Eigentümerschaft, Grenzwerte und Wiederherstellung.

Das Stack-Stop-/Status-JSON enthält eine dauerhafte `stopOperation` mit Bestätigung pro Node.
Eine verloren gegangene Antwort gilt als unbestätigt, und die CLI beendet sich mit einem Fehler, bis jeder erforderliche Node
den Stopp bestätigt. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Wiederholungsversuche, bestehende Zuweisungsbindungen und Upgrade-Voraussetzungen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was die einzelnen Komponenten tun
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich tun
- [Dienste-Referenz](./services-reference.md) — die RPC-Schnittstelle, auf die jeder
  CLI-Befehl abzielt
- [Console](./console.md) — das GUI-Äquivalent
