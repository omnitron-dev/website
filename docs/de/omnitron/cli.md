---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Schlagen Sie Befehle nach Aufgabe nach, prüfen Sie, was eine Überprüfung autorisiert, und finden Sie den passenden Betriebsleitfaden."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "56c1cffdd8b6b771"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist das einzige Binary. Verwaltungsbefehle nutzen Netron-RPC
über `~/.omnitron/daemon.sock`. Lokale Build-, Konfigurations- und Migrationsbefehle
werden im CLI-Prozess ausgeführt; Anwendungsmigrationen können ohne laufenden
Daemon ausgeführt werden.

Verwenden Sie `omnitron <group> <command> --help`, um die Optionen Ihrer Installation zu prüfen. Diese Seite orientiert sich an der [Quellrevision im API-Index](../reference/api-index.mdx). Einige Befehle erfordern einen neueren Controller als den in einem veröffentlichten Paket enthaltenen.

## Laufenden Node prüfen {#check-a-running-node}

Beginnen Sie mit schreibgeschützten Prüfungen. Ersetzen Sie `edge` durch einen Namen aus der Liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Was Sie wissen möchten | Wo Sie nachsehen sollten |
| --- | --- |
| Welcher Code hat die Anfrage gesendet? | Die CLI-Version gehört zur Maschine, auf der der Befehl ausgeführt wird – auch bei einer Remote-Anfrage. |
| Wurde der gesamte Node aktualisiert? | Vergleichen Sie das Paket und den Git-Commit in jeder Backend-, Owner- und Guardian-Zeile. Ein Backend-Handoff kann die anderen Rollen auf einem früheren Build belassen. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung und die Owner-Epoche, bevor Sie den Prozessstatus interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse enthalten. Verbreitern Sie Ihr Terminal und lesen Sie die eingerückten Prozesszeilen für deren Namen, Zustände und PIDs. Ein Gedankenstrich bedeutet, dass für diese Zeile keine PID übermittelt wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` für die Health- und Release-Bestätigung. Ein Online-Prozess kann weiterhin auf eine Abhängigkeit warten. |

Ältere Peers lassen möglicherweise eine Version oder Kindprozesse weg. Betrachten Sie `not reported` als fehlenden Nachweis. Für die Automatisierung rufen Sie `omnitron --json remote status edge` auf und werten Sie die zurückgegebenen Rollen und Anwendungsgenerationen aus.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage aus und geben Sie die Namen aus `omnitron stack list` ein.
Dieser Generator formatiert ausschließlich schreibgeschützte Befehle. Namen
bleiben in Ihrem Browser. Führen Sie den resultierenden Befehl selbst gegen den
vorgesehenen Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie dann auf zwei
fehlerfreie Beobachtungen derselben Prozesse. Ändern Sie `reports` und `dev`
auf Ihr Projekt und Ihren Stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Zwischen zwei Beobachtungen kann ein Ersatzprozess
online gehen. Die CLI prüft die Generation, die PID und den Neustartzähler jedes
Prozesses zusammen mit den Release-, Start- und Infrastrukturnachweisen. Ein
Identitätswechsel startet ein neues Beobachtungspaar. Ein Timeout lässt den
Stack unberührt.

Wenn eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management),
bevor Sie sich für einen Start entscheiden. Vergleichen Sie bei einer
Remote-Übertragung den Vorgang mit dem [Deployment-Eintrag](#trace-a-deployment).
Sie können [denselben Umfang auch in der Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Umgebungsvariable | Wirkung |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | Maschinenlesbares JSON; unterdrückt Spinner und Formatierungen |
| `--version` | CLI-Version ausgeben |
| `--help` | Hilfe pro Befehl |

Befehle, die `--json` unterstützen, geben ein `{ "ok": true, "data": ... }`-Ergebnis
auf stdout zurück; Fehler nutzen `{ "ok": false, "error": ... }` auf stderr. Die
Maschinenausgabe ist ein expliziter Aktionsvertrag. Nicht unterstützte Befehle
weisen das Flag **vor dem Laden oder Ausführen ihrer Aktion** mit Exit-Code `2`,
Code `JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"` zurück; sie führen
die Operation nicht erst aus, um sich danach über deren Ausgabe zu beschweren.
Dies gilt auch für `OMNITRON_OUTPUT=json`, verschachtelte Befehle und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet
`JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Seine Operation wurde
möglicherweise abgeschlossen: Prüfen Sie den Zustand vor einem erneuten Versuch.
Endliche Befehle validieren ihre Ausgabe und leeren stdout und stderr vor dem
Beenden, sodass große Log-Exporte vollständig bleiben, wenn sie per Pipe an
einen anderen Prozess weitergeleitet werden. Prüfen Sie sowohl das JSON-Ergebnis
als auch den Exit-Status.

## Befehlsindex {#command-index}

| Gruppe | Befehle |
| --- | --- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Ersetzung** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokale Runtime-Updates** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Betriebssystem-Überwachung** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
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
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux-Systemauslieferung](./cluster.md#linux-system-delivery), [Gateway-Staging](./releases.md#prepare-gateway) |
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
explizit in privatem SQLite, ohne Anwendungen zu starten. Der Befehl erfordert
Admin-Rechte, nutzt begrenzte separate Reader-Prozesse und gibt Fehler pro
Anwendung zurück, während die letzten erfolgreichen Metadaten erhalten bleiben.
Lesezugriffe auf den Graphen bleiben für Viewer verfügbar. Aktualisieren Sie nach
Anwendungs- oder Abhängigkeits-Rebuilds; prüfen Sie Quell-/Erfassungszeiten und
Abdeckungswarnungen mit `project topology` oder `topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um
die Deklarationen eines vorbereiteten Kandidaten für einen eigenständig
verwalteten lokalen Stack auszulesen. Der Administrator kann diese erfassen,
während das vorherige Release noch läuft. Siehe
[lokale Release-Vorbereitung](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` vergleicht die
deklarierte `capacity`-Richtlinie des Stacks mit konfigurierten, bereiten und
geplanten Replikaten und übernimmt geeignete Ergänzungen optional als Staging in
den Topologie-Entwurf.

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte
und beobachtete Platzierung aus. `export` schreibt portables JSON;
`draft <project> <stack> <file>` speichert einen revisionsgeschützten Entwurf;
`plan` validiert ihn; `apply <project> <stack> <plan-id>` übernimmt dieses Ziel.
Die Übernahme ändert weder die ausführbare Konfiguration noch führt sie eine
Migration aus. Siehe [Topologie-Prüfung, Berechtigungen und Limits](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig
`omnitron.migrations.ts`. `--config` wählt eine Konfiguration aus; `--daemon`
wählt explizit die Daemon-Datenbank aus. `up --dry-run` erstellt eine Vorschau,
`up --to NAME` wählt ein Präfix aus und `down --steps N` rollt ein Suffix
zurück. `verify` beendet sich mit Exit-Code 2, wenn die Integrität unbekannt ist
oder nicht übereinstimmt. Direkte `up`- und `down`-Befehle erfordern eine
Standalone-Installation. Verwenden Sie für eine Schemaänderung eines geclusterten
Controllers den geprüften Backend-Schema-Workflow. Siehe
[Migrationskonfiguration und Wiederherstellung](./migrations.md).

## Backend-Austausch {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon die residente Ausführung unterstützt. `backend upgrade <sealed-dist> [--from-check <file>] --check` validiert ein Kandidaten- und ein Rollback-Artefakt. Ohne `--check` ersetzt der Befehl ausschließlich ein Backend im Resident-Modus. `backend abort <checkpoint>` bricht die Vorbereitung vor der Stilllegung ab; `backend recover <checkpoint>` verweigert die Verdrängung eines nicht zugehörigen aktiven Backends; es kann einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde. Übergeben Sie `--check` (`omnitron --json backend recover <checkpoint> --check`) für eine schreibgeschützte Prüfung einer unterbrochenen Aktivierung, während die öffentliche Backend-API nicht verfügbar ist; `--check` erteilt niemals Kontrolle, schreibt keine Quittungen und startet kein Backend. Die Ausführung einer geprüften Wiederherstellung (`--review <sha256>`) erfordert einen expliziten Modus: `--certified-source` (kein Checkpoint; für eine verwaltete macOS-Benutzerinstallation, deren wiederhergestellte vorbereitete Quelle ein Ready-Zertifikat veröffentlicht und sich anschließend unter einer `unconfirmed`-Sperre beendet hat), `--current-state` (kein Checkpoint) oder `--certified-candidate` (erfordert sowohl ein positionales `<checkpoint>` als auch entweder `--check` oder `--review <sha256>`). Die Übergabe von `--review` mit einem bloßen positionalen `<checkpoint>` ohne `--certified-candidate` wird abgelehnt, damit eine Inspektion nicht versehentlich eine Wiederherstellung ausführt.

`omnitron backend install <sealed-runtime>` kopiert ein verifiziertes Release ohne Aktivierung in den dauerhaften Speicher (wobei `receiverRetentionProtocol: 1` für administrative Empfängerinstallationen sowie `RuntimeCopyRefused`-JSON mit `kind: 'runtime-copy-refused'` ausgegeben wird, wenn Speicherreserve-Prüfungen vor dem Kopieren den Vorgang ablehnen). `omnitron backend installation [--recovery] --json` meldet seine Startauswahl, eine unvollständige Aktivierung und (mit `--recovery`) Wiederherstellungsdatensätze. `omnitron backend select <sha256>` wählt ein installiertes Release nur aus, während das Backend und der Execution-Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dieser Befehl bestätigt die Auswahl nach hergestellter Betriebsbereitschaft und bewahrt das Rollback. Der stabile Launcher befindet sich unter `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI und behält zugleich den separaten Management-Bootstrap für die Wiederherstellung bei. Falls ein früheres Update den Launcher auf einem älteren Release belassen hat, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dies verifiziert die ausgewählte installierte Runtime und aktualisiert den Launcher atomar unter der Installationssperre. Dabei wird weder ein anderes Backend ausgewählt noch werden Dienste oder Anwendungen neu gestartet, und eine unvollständige Aktivierung wird abgelehnt. Reguläre Hilfe- und Versionsaufrufe lesen die private Auswahl, ohne die vollständige Backend-Artefaktzulassung zu wiederholen; Backend-Starts und -Übergänge verifizieren weiterhin die gesamte versiegelte Runtime.

Bevor Sie einen Owner-Neustart planen, installieren Sie den Kandidaten und führen Sie anschließend dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Das Ergebnis identifiziert das aktuelle und das vorgeschlagene Release sowie den Migrationsumfang; die Übergabe von `--check-return <selected-sha256>` (inkompatibel mit `--schema-plan`) verifiziert sowohl die Deployment- als auch die Rückkehr-Runtime, bidirektionale Migrationen sowie Live-Vorschauen der Kaltstart-Infrastruktur in einer einzigen schreibgeschützten Prüfung (`returnCheck`). Das JSON meldet außerdem `directPairRestartProtocol: 1`, wenn eine direkte kalte A→C-Ersetzung unterstützt wird, sowie `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) für über User-Services vom Controller verwaltete Anwendungen, die vor einem Owner-Wechsel eine erneute Auslieferung oder eine Quittungsprüfung benötigen. Sie können diese Prüfung ausführen, während Anwendungen online sind. Bei der Auswahl werden die Prüfungen unter der Installationssperre wiederholt, nachdem Backend und Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht in beiden Releases seine vollständige SQLite-Migrationsregistrierung. Controller, eingebundene Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Registrierungen. Geänderte Worker-Migrationen erfordern einen separaten Datenübergang. Eine erfolgreiche Kalt-Auswahlprüfung belegt noch keine Live-Kompatibilität des Owners. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Eine Prüfung für den Warm-Backend-Übergang erfordert `backendHandoffReviewProtocol: 1` auf dem Controller und dem Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften Controller, den Konfigurations-Digest und die genauen Backup-Versuche. Beim Anwenden können ausschließlich diese eigenen Versuche über ihre Journal-Revisionen abgebrochen werden. Der Kandidat validiert vor der Stilllegung weiterhin den eingefrorenen Checkpoint; die Prüfung veröffentlicht kein Wiederherstellungszertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang. Ein eigenständiges Upgrade holt in demselben Befehl eine frische Zulassung ein; ein separates `--check` ist eine Inspektion und keine dauerhafte Genehmigung. Fleet- und local-sync-Pläne behalten ihre geprüfte Autorität über Aufrufe hinweg bei.

Für unterstützte unabhängige Dienste zeichnet `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan> [--check]` validiert diesen oder wendet ihn an bzw. setzt ihn fort, während der Execution-Owner und die Anwendungsprozesse erhalten bleiben. Das bestehende Backend-Release wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank und speichert einen Plan für explizit geprüfte, kompatible Erweiterungen. `omnitron backend schema apply <plan>` wendet diesen unter der gemeinsamen Migrationssperre an oder setzt ihn fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie die exakte Datenbankhistorie. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder Rollback zwischen seinen beiden versiegelten Releases. Legacy-Brücken, geänderte Definitionen, fremde Datenbanken und lokale Node-Schema-Übergänge werden abgelehnt.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine Kaltauswahl nach einer bereits angewendeten Master-Erweiterung zu. Der Befehl prüft die privat veröffentlichte Quittung, die ursprünglichen versiegelten Releases, die tatsächliche Datenbank sowie die vollständige Migrationshistorie. Ein späterer Kandidat muss exakt denselben Master- und Node-Migrationsbaum aufweisen wie das Ziel des Plans. Der Befehl inspiziert die Datenbank lediglich; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Die eigentliche Auswahl erfordert weiterhin ein gestopptes Backend und einen gestoppten Owner. `--check` führt zudem die reguläre Infrastrukturprüfung durch und kann ablehnen, solange ein anderer Vorgang noch ungelöst ist.

Verwenden Sie für `backend upgrade --check` die CLI des Kandidaten. Sie prüft vor dem Leeren (Draining) oder Delegieren die deklarierten Lebenszyklusverträge des Owners; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, wenn das Backend diese meldet.

### Wiederherstellung nach einem Absturz des Execution-Owners {#recover-after-an-execution-owner-crash}

Ein unsauberes Beenden des Owners kann Anwendungsprozesse aktiv zurücklassen. Ein neuer Owner kann deren native Prozess-Handles nicht übernehmen, und ein regulärer Start verweigert eine unsaubere Quittung aus demselben Boot-Vorgang. Sichern Sie die Absturzbelege und bereiten Sie ein Node-spezifisches Draining sowie ein Rollback vor, bevor Sie weiterlaufende Anwendungen stoppen.

Unter macOS mit launchd oder unter Linux mit systemd-Systemdiensten versiegelt `omnitron backend owner-reconcile prepare <worker-pids>` einen privaten Wiederherstellungsplan. Geben Sie jede vor dem Absturz aufgezeichnete Anwendungs-, Worker- und Nachfolge-PID als kommagetrennte Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslebensdauern, den Host-Boot, konfigurierte Dienste, das Controller-Journal und die unsaubere Owner-Quittung. Linux erfasst zudem die konfigurierten cgroups; macOS erfasst die launchd-Domäne, die native Boot-Sitzung, beobachtete Nachfolgeprozesse und deren beibehaltene Prozessgruppen. Der Befehl schreibt ausschließlich private Plan- und Siegeldatensätze; er öffnet kein SQLite, stoppt keine Dienste und sendet keine Signale an Anwendungen. Geänderte oder unversiegelte Legacy-Pläne erfordern eine erneute Vorbereitung.

Nach dem separat genehmigten Draining erfordert `omnitron backend owner-reconcile acknowledge <absolute-plan>`, dass die alten Owner-Identitäten beendet sind, beide konfigurierten Dienste gestoppt sind, beobachtete Eigentümergruppen leer sind, jede aufgezeichnete Lebensdauer erloschen ist und keine Execution-Sockets mehr im Kernel vorhanden sind. Unbekannte oder unvollständige Beobachtungen sowie eine geänderte Konfiguration, ein geändertes Journal, eine geänderte Boot-Sitzung oder ein geänderter Plan lehnen die Wiederherstellung ab. Nur ein nachweislich verwaister Owner-Socket darf entfernt werden. Die ursprüngliche unsaubere Quittung wird archiviert; sie wird niemals geändert, um ein sauberes Herunterfahren vorzutäuschen.

Unter macOS umfasst dieser Nachweis die angegebenen Identitäten, beobachtete Nachfolgeprozesse und beibehaltene Prozessgruppen. Reguläre launchd-Benutzer verfügen über keine zu cgroups äquivalente Eingrenzung: Ein bereits abgekoppelter und neu zugeordneter Prozess, der in dieser Kohorte nie erfasst wurde, lässt sich nicht zuverlässig auffinden. Beziehen Sie unabhängig aufgezeichnete Nachfolgeprozesse ein und überprüfen Sie das Draining; betrachten Sie eine leere Suche nach Prozessnamen nicht als Beleg. Native Beobachtungen über `ps`, `launchctl`, `sysctl` und `lsof` müssen allesamt erfolgreich sein.

Die macOS-Boot-Grenze verwendet `kern.bootsessionuuid`, gemeinsam mit der Inspektion der Prozesslebensdauer. Historischer `kern.boottime`-Text kann driften, während derselbe Kernel weiterläuft; ein geänderter Zeitstempel beweist niemals einen Neustart. Eine unsaubere Legacy-Quittung erfordert einen expliziten Abgleich, selbst wenn sich ihr Text unterscheidet. Ein neuer Plan bindet die aktuelle UUID und bewahrt dabei die vollständige ursprüngliche Quittung samt ihrem Hash. Alte Pläne auf Basis von Boot-Zeit-Text müssen neu vorbereitet werden. Tatsächlich saubere Legacy-Quittungen bleiben für einen normalen Start berechtigt. Veraltete oder fehlerhafte Log-Writer-Identitäten bleiben unbestätigt, solange ihre PID lebt; Diagnosen erläutern die Unsicherheit, und die Wiederherstellung wird erst fortgesetzt, nachdem das native Prozessende festgestellt wurde.

Ein kompatibler Ersatz-Owner verbraucht die Bestätigung einmalig unter einer Kernel-Sperre, bevor er Anwendungen startet. Linux verwendet `flock`; macOS verwendet sein natives `lockf`. Node behält den gesperrten Dateideskriptor bei, nachdem sich der Hilfsprozess beendet hat; der Tod des Prozesses gibt ihn frei, ohne eine Sperrdatei zu löschen oder einer veralteten PID zu vertrauen. Ein dauerhafter Verbrauchsdatensatz verhindert zudem eine erneute Wiedergabe, wenn die abschließende Veröffentlichung der Bestätigung fehlschlägt. Diese privaten Datensätze schützen vor versehentlichen Race Conditions und unterbrochener Wiederherstellung; sie sind keine Attestierungen gegenüber einem anderen Prozess mit derselben Dateisystem-UID.

Ein fehlgeschlagener Start erfordert einen neuen Plan und neue native Nachweise. Eine ältere Runtime ohne diesen Wiederherstellungsvertrag kann erst wiederhergestellt werden, nachdem ein Ersatz ein tatsächlich sauberes Herunterfahren abgeschlossen hat. Versprechen Sie nach einem weiteren Owner-Absturz kein bedingungsloses Rollback auf eine alte Binärdatei. Eine automatische Übernahme verwaister Prozesse ist nicht implementiert.

Siehe [Voraussetzungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` ist für die Verifizierung nativer Artefakte zuständig. `omnitron runtime update`
übernimmt einen geprüften Übergang der lokalen Supervision, der Console und der erfassten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Versiegelte Dateien, Links, Ausführungsbits und Host-Kompatibilität verifizieren, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Den verifizierten Kandidaten installieren und die aktuelle Installation, Stack-Auswahl, Infrastruktur sowie den Wiederherstellungsplan erfassen |
| `omnitron runtime update apply <digest>` | Genau diesen SHA-256-Plan erneut prüfen und einmalig anwenden |
| `omnitron runtime update status [digest]` | Den dauerhaften Beleg offline auslesen. Die Angabe eines Digests prüft außerdem den installierten Kandidaten. |
| `omnitron runtime update reconcile <digest>` | Einen vollständig beobachteten aktiven Kandidaten akzeptieren, ohne einen Vorgang zu stoppen, zu starten oder erneut abzuspielen |
| `omnitron runtime update recover <digest>` | Eine unterbrochene Zulassung vor dem Herunterfahren freigeben oder nach einem Prozessübergang die vorherige Installation wiederherstellen und prüfen |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Nach einem Runtime-Update zurückgestellte Anwendungen anhand des erfassten Plan-Digests in der Vorschau anzeigen oder fortsetzen |
| `omnitron runtime update reserve <directory>` | Den Kandidaten-Container der Console vorab allozieren, ohne laufende Dienste zu stoppen |
| `omnitron runtime update discard <directory>` | Eine von dieser Instanz erfasste, ungenutzte Console-Container-Reservierung freigeben |

Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update`
zeilenweise getrennte Fortschrittsereignisse auf `stderr` auszugeben. Für einen unveränderten
Entwicklungsumfang in einem sauberen Omnitron-Checkout prüft `pnpm exec xec update local-auto --status`
den aktuellen Beleg, und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
zeigt den nächsten qualifizierten Commit über `local-sync` in der Vorschau an oder wendet ihn an
(wobei vor der Vorbereitung eines gepinnten lokalen Starts gewartet wird, bis geänderte registrierte
Consumer-Worktrees sauber sind, die verifizierte installierte Runtime und der passende vorbereitete
Plan aus einem vorangegangenen `--dry-run` wiederverwendet werden, wenn sich nichts geändert hat, und —
wenn ein akzeptierter `scopedReview`-Stack auf einen neuen sauberen Commit vorrückt — ein unabhängig
akzeptiertes `stack-reattest`-Handoff für genau diesen Commit sowie ein frischer Preserve-Stop/Start über
`omnitron --json sdk status --project-dir <root> --stack <stack>` vor der Vorbereitung und erneut vor der
Aktivierung verifiziert wird, während nicht committete Änderungen oder nicht genehmigte Neustarts weiterhin
blockiert werden). Setzen Sie
`OMNITRON_DEV_BUILD_ENV`, um zusätzliche Compiler-Umgebungsvariablen in wiederverwendbaren
lokalen Builds auf die Allowlist zu setzen.

Um den Fortschritt während eines lokalen Updates zu verfolgen, führen Sie `omnitron runtime update status` aus.
Agents können `omnitron --json runtime update status --journal` verwenden,
um den Beleg selbst dann auszulesen, wenn der Daemon nicht läuft oder der Kandidat nicht verfügbar ist.
`receipt.phaseEnteredAt` zeichnet den Zeitpunkt auf, zu dem der Updater jede Phase erstmals betreten hat.
Für einen verifizierten Pfad zu einer ausführbaren Datei fordern Sie `omnitron --json runtime update status <digest>` an.

Führen Sie Xec aus einem sauberen Omnitron-Checkout heraus aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Prüfen Sie den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Wiederherstellungseinschränkungen,
bevor Sie das Update anwenden. `pnpm exec xec update local-sync --review <digest>` führt den
Übergang durch und startet gegebenenfalls die aufgeführten Anwendungen neu. Prüfen Sie nach einer
unterbrochenen Antwort `pnpm exec xec update local-sync --status`; wiederholen Sie keinen
unsicheren Vorgang. Wenn der Kandidat bereits den geprüften Zustand bereitstellt, verwenden Sie
`pnpm exec xec update local-sync --review <digest> --reconcile`.
Die Wiederherstellung erfolgt über `pnpm exec xec update local-sync --review <digest> --rollback`.
Das Cache-Verzeichnis muss privat auf den aktuellen Benutzer beschränkt sein. Xec verwendet eine verifizierte
Runtime für denselben Commit und denselben nativen Node-Producer wieder; ein geänderter Checkout erfordert
eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es außerdem den abgeschlossenen
lokalen Release-Build für genau diesen Commit, diese Plattform, Architektur und Node-Version.
Die Bytes werden vor der Verwendung lokal verifiziert, ohne einen weiteren Build, eine Archivkopie oder eine
CI-Anfrage auszulösen. Ein ungültiges ausgewähltes Artefakt schlägt bei der Verifizierung fehl, anstatt stillschweigend
auf einen anderen Build zurückzufallen. Die Vorbereitung aktiviert die Runtime nicht.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen Dateisystemnachweis
ihres verifizierten Ziels bei. Bei der Wiederverwendung werden Identität, Berechtigungen,
Eigentümerschaft und Änderungszeitpunkt jedes Eintrags geprüft, ohne dieselben Inhalte erneut zu lesen.
Eine geänderte Datei, ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig;
das Wiederherstellen der alten Bytes kann ihn nicht wiederbeleben. Ein neuer Prozess oder eine eigene Kopie
verifiziert unabhängig. Ein serialisierter Pfad und ein SHA-256-Wert berechtigen niemals dazu, die Verifizierung zu überspringen.

Beim Paketieren werden bis zu vier unabhängige Pakete gleichzeitig kopiert. Die Installation schreibt
bis zu 16 reguläre Dateien zusammen auf den Datenträger, gefolgt von Verzeichnissen nach ihren untergeordneten Einträgen.
Jede Phase wartet auf ihre zugelassene I/O, bevor sie einen Fehler zurückgibt, und die Installation
wird erst nach erfolgreicher Verifizierung und Dauerhaftigkeit veröffentlicht. Diese Begrenzungen reduzieren
serielle Arbeit, ohne die Zulassungsbedingungen für Backup, Live-Zustand oder Rollback zu verändern.

In Omnitron-Repository-Builds, die `1ffcb13c` enthalten, gibt `local-stage` den
Installationsbeleg zurück, sobald die versiegelte Runtime installiert ist. `local-sync`
gibt den vorbereiteten Plan zur Prüfung zurück. Ein separater Prozess gibt das temporäre
Build-Verzeichnis wieder frei. Behalten Sie dasselbe `OMNITRON_DEV_CACHE` bei, wenn Sie die Bereinigung prüfen.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jeden registrierten
Workspace, seinen letzten Entfernungsversuch, etwaige Fehler sowie den Status des `automatic`-Workers
für die Bereinigung nach der Akzeptanz aus `$OMNITRON_HOME/runtime/accepted-cleanup.json` anzuzeigen
(`queued | started | deferred | complete`, in `xec update local-sync --status` und `xec update local-auto --status` auch als `cleanup` ausgewiesen;
die automatische Außerdienststellung gibt veraltete Rollenreferenzen in
`runtime/local-updates/` nur über eine ununterbrochene Kette akzeptierter Owner-Handoffs frei), oder
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`,
um nicht referenzierte installierte Runtimes unter
`$OMNITRON_HOME/runtime/releases/` zu prüfen und außer Dienst zu stellen (wobei die 5 neuesten Versionen,
kürzlich berührte Verzeichnisbäume sowie aktive/Rollback-/Docker-Referenzen geschützt werden, strukturierte
Aufbewahrungsgründe unter `policy` / `reasons` gemeldet werden und abgelöste Console-Referenzen
nach der Verifizierung außer Dienst gestellt werden). Nach einer Unterbrechung führen Sie
`pnpm exec xec update local-cleanup` aus, um fortzufahren. Saubere lokale Commits verwenden einen
verifizierten eingefrorenen `node_modules`-Baum unter `.runtime-build.lock` wieder (was über
unabhängige `pnpm exec`-Checkouts hinweg funktioniert, Patch-Versionen verifizierter
Workspace-Abhängigkeiten ohne vollständige Neuinstallation aktualisiert, Installationslaufzeit und
geänderte Cache-Eingabegruppen getrennt von der Verifizierung meldet, versiegelte Workspace-Links
für einen einzelnen additiven Subpath-Export unter striktem verschachteltem `verifyDepsBeforeRun=error` wiederverwendet,
bei fehlenden Links oder externen Hardlinks vor dem Lesen von Payloads sofort fehlschlägt und
APFS-Klone unter macOS in Store-Schreibreihenfolge liest), und Build-Speicherprüfungen erkennen
unter macOS automatisch Backing-Volumes von Disk-Images (erhöhen Sie die 1/64-Kapazitätsuntergrenze,
begrenzt auf 1–8 GiB, mit `OMNITRON_DEV_CACHE_RESERVE_MIB`). Zu den unterstützenden Xec-Update-Unterbefehlen
gehören außerdem `xec update revalidate`, `xec update reattest`, `xec update deploy`
(unterstützt sowohl Linux-systemd als auch User-Manager-Richtlinien mit `kind: 'user'`),
`xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(versiegelt eine unbestätigte direkte Vorbereitung über einen unabhängigen verifizierten Operator),
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
(erneuert eine versiegelte Startauswahl für erhaltene Stacks einmalig über einen unabhängigen
Erneuerungs-Operator),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(löst einen veralteten `pending: 'prepare'`-Journaleintrag nach einer akzeptierten direkten
Installation oder einer verifizierten historischen Verlagerung ab; niemals ein unsicheres Apply),
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
(trennt Archiv-Downloads von Reader-Locks und verwendet nach einer fehlgeschlagenen Übertragung ein privates verifiziertes
GitHub-Actions-ZIP wieder),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(erzeugt eine schreibgeschützte Pipeline zur Messung des zugewiesenen Linux-Speicherplatzes; `capacity`
gibt einen schreibgeschützten `df`-Kapazitäts- und Inode-Bericht für `/` und `/home` aus, ohne
Dateibäume zu scannen),
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
(registriert ein verifiziertes User-Manager-Archiv unter `$OMNITRON_HOME/user-pair-operators/<review>`
mit optionaler lokaler ZIP-Wiederverwendung; schreibt den Download-Fortschritt nach `stderr` und das
JSON-Ergebnis nach `stdout`),
`xec publish-initial-runtime <commit> (--previous <commit> --work <dir> | --source <dir> --artifact <sha256>) --reader-artifact <sha256> --linux-fs <tgz>`
(qualifiziert/setzt fort oder importiert eine verifizierte Linux-x64-`v24.10.0`-Erstinstallationsdistribution
mit gepinntem `@xec-sh/linux-fs` `0.13.10` in
`$OMNITRON_HOME/initial-node-catalog/<artifact>` für **Install Omnitron** in der Console)
und `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(setzt eine unterbrochene GitHub-Release-Vorbereitung mit begrenzten Bereichs-Downloads fort).
Der Worker prüft vor dem Entfernen die Identität des Verzeichnisses
und den Build-Lock. Die installierte Runtime und der Update-Beleg
bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung erfolgt schreibgeschützt im Hinblick auf laufende Arbeiten. Ihr Plan benennt genau die
lokal gehaltenen Backup-Versuche, die beim Anwenden des Updates möglicherweise abgebrochen werden. Wiederherstellungen,
unbekannte Ergebnisse und Vorgänge ohne bestätigte lokale Eigentümerschaft blockieren die Zulassung weiterhin;
sie werden niemals als erfolgreicher Abbruch gewertet.

Der Health-Status der vorbereiteten Anwendung bleibt bis zur abschließenden Verifizierung die Untergrenze für die Abnahme. Bei `apply` wird ein schlechterer Health-Status vor der Zulassung oder vor Prozessänderungen abgelehnt; der geprüfte Plan wird nicht durch eine schwächere Baseline ersetzt. Eine Verbesserung allein erhält den Digest. Andere Änderungen, einschließlich Anwendungsgeneration, Konfiguration, Rollen und Infrastruktur, erfordern weiterhin die bestehenden Prüfungen. Kaltstart-Infrastrukturvorschauen validieren beibehaltene Project-Checkout-Gateway-Generationen und kennzeichnen Ablehnungen mit typisierten `issue`-Codes (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), sodass ein fehlerhafter oder nicht verifizierter Peer-Service getrennt vom Gateway selbst gemeldet wird (und `probe-pending` bei einer unveränderten Live-Zuweisung sich innerhalb der Beobachtungsfrist nach dem Start stabilisieren kann). Dadurch wird eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe [Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest. Beim Vergleich seiner Neustart-Absicht werden nur Projekt-`loadedAt`-Zeitstempel ausgeschlossen, sodass das erneute Laden identischer Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung, Release-Auswahlen sowie Owner- und Inventory-Identitäten bleiben gebunden.

Die endgültige Abnahme beobachtet Rollen, Anwendungen, Health, Source Watches, beibehaltene Startdefinitionen, Console und native Container innerhalb einer gemeinsamen Frist von 15 Minuten. Eine explizit ausstehende Start- oder Bereitschaftsbeobachtung kann sich innerhalb dieses Zeitbudgets stabilisieren. Eine geänderte Absicht oder fremde Eigentümerschaft führt zur sofortigen Ablehnung. Ein verlorener Lesevorgang oder eine abgelaufene Beobachtung protokolliert `recovery-required`, ohne einen möglicherweise gesunden Kandidaten automatisch außer Dienst zu stellen. Prüfen Sie das Receipt und gleichen Sie den vollständigen Serving-Zustand ab oder fordern Sie eine Wiederherstellung an; keine der beiden Operationen wiederholt einen unsicheren Start.

Eine mit `af43c7e3` erstellte CLI meldet das abgelaufene Zeitbudget in `details.timeoutMs`. Wenn ein Subsystem eine ausstehende Beobachtung geliefert hat, identifiziert `details.lastObservation` deren Phase, den Grund und jede gemeldete PID. Derselbe Grund erscheint in `receipt.error`, wenn Sie das Update offline untersuchen. Eine `console`-Beobachtung kann eine ausstehende Console-Veröffentlichung identifizieren. Eine `applications`-Beobachtung kann die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Beim Anwenden des geprüften Digests wird zunächst `draining` protokolliert. In Builds, die `d52ccdde` enthalten, weist ein Plan mit `consolePublication` den neuen nginx-Container zu, während die aktuelle Console und die Anwendungen noch Traffic bedienen. Dessen native ID, Port, Konfiguration und gemounteter Build müssen dem Plan entsprechen. Das Receipt protokolliert in `consoleAllocation.target`, wann die Zuweisung begonnen und abgeschlossen wurde. Sobald die alte Console ihre Adresse freigibt, startet der Controller genau diesen Container und liest dessen Build-Stempel über HTTP aus. Eine verlorene Docker-Antwort wird anhand der protokollierten ID abgeglichen.

Auf einer macOS-Instanz mit `d52ccdde` kann launchd das Stoppen des Dienstes abschließen, während der ursprüngliche nginx-Container weiterhin den Namen und den Port der Console besitzt. In diesem Fall meldet das Update `The canonical Console belongs to another allocation` und hält den Anwendungsstart an. Derselbe Fehler kann auf diesem Build die Wiederherstellung blockieren. Prüfen Sie die ursprüngliche ID in `plan.consolePublication.containerId`, das Zuweisungs-Receipt und den über HTTP ausgelieferten Build, bevor Sie eine betreiberunterstützte Wiederherstellung planen. Bewahren Sie den vorhandenen Container und seine Konfiguration auf, bis die bedienende Identität zweifelsfrei festgestellt wurde.

Der mit `d1068168` erstellte Koordinator prüft nach dem überwachten Herunterfahren, welcher Container den öffentlichen Namen hält. Er gibt den geprüften Vorgänger anhand seiner vollständigen Docker-ID frei, bevor der ausgewählte Controller gestartet wird. Wenn Docker die Antwort verliert, beobachtet die Wiederherstellung diese ID anhand desselben Ausmusterungs-Receipts. Ein anderer Container unter dem öffentlichen Namen blockiert den Vorgang. Das erneute Prüfen einer bereiten Zuweisung behält den Zeitpunkt bei, zu dem sie erstmals bereit wurde.

Bei der Zulassung pausiert der Controller neue Backups und kann die im Plan aufgeführten unvollständigen Versuche abbrechen. Ein bereits abgeschlossener Versuch wird beobachtet, ohne ihn erneut abzuspielen. Der Controller verlangt dann ein frisches Recovery-Zertifikat und eine unveränderte Neustart-Absicht, bevor ein Prozess gestoppt wird. Ein neuer Backup-Versuch oder eine geänderte aktive Revision erfordert eine erneute Prüfung. Der bedienende Controller kündigt für diesen Zulassungsvertrag `runtimeRestartAdmissionProtocol: 1` an.

Die Pause überdauert den Backend-Austausch: Der neue Controller liest dasselbe native Update-Receipt, bevor er Zeitpläne wiederherstellt und Backup-Effekte zulässt. Gespeicherte Zeitpläne werden fortgesetzt, nachdem `accepted`, `rolled-back` oder `aborted` persistiert wurde, selbst wenn die CLI-Antwort verloren ging. Während des Haltezustands prüft ein einzelner bereichsbezogener Observer das Receipt nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und überschreibt niemals die Zeitpläne des Betreibers. `omnitron backup schedules` meldet die Pause; sein JSON-Feld `admission` enthält den Update-Digest und die Update-Phase oder einen `unconfirmed`-Grund, wenn der Nachweis fehlt oder ungültig ist.

Schlägt die Zulassung vor dem Herunterfahren fehl, gibt das Update seine eigene Pause frei und protokolliert `aborted`; Anwendungen laufen ohne Rollback-Neustart weiter. Eine verlorene Freigabebestätigung belässt `draining` im Receipt. Die Wiederherstellung dieser Phase gibt nur die Zulassung desselben Plans frei, ohne Anwendungen zu stoppen oder wiederherzustellen. `omnitron backend status` meldet weiterhin alle Aktivitäten und Wiederherstellungsblocker.

Das Rollback-Backend muss ebenfalls den geprüften Stack-Boot unterstützen, es sei denn, jeder Stack verfügt bereits über genau die gespeicherte Prüfung zur Infrastrukturerhaltung. Die Installation eines neuen Kandidaten fügt der vorherigen Runtime diese Fähigkeit nicht hinzu. Prüfen Sie bei einer älteren Installation zunächst einen reinen Backend-Übergang mit `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Nachdem dieser Übergang geprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor. Der reine Backend-Schritt bewahrt den Owner und die Anwendungen; der nachfolgende lokale Plan deckt deren Neustart ab und behält das aktualisierte Backend für das Owner-Rollback bei. Siehe [Backend-Übergabe](./backend-handoff.md) für den Umfang und den Wiederherstellungsvertrag.

Programmatische Verifizierer importieren `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` oder `runtimeDigestRecord` aus `@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` gibt eine `assertUnchanged()`-Prüfung für einen verifizierten Dateisystem-Snapshot (`RuntimeArtifact`) zurück und akzeptiert einen optionalen `readDetails`-Callback, der zwischen der Digest-Verifizierung und der abschließenden Single-Pass-Aktualitätsprüfung ausgeführt wird. Ein geänderter Snapshot macht den Nachweis ungültig; er ist keine dauerhafte Autorisierung zur Ausführung oder Aktivierung.

## Ein Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem Vorgang ab, den Sie verfolgen. Eine abgeschlossene Übertragung bestätigt nur die Zustellung. Prüfen Sie den Start und den Health-Status jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie die gepinnten Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Inspizieren | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich der Umgebungswerte. Halten Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Wiederherstellungskopie verifizieren | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Nodes. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` verwendet den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erstellt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Node gebunden ist. Ihr QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem gepinnten Verifizierer und der Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie die Blocker, bevor Sie etwas stoppen. |

### Eine verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Untersuchen Sie zunächst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich liest Receipts. Eine fehlende Antwort allein verrät nicht, ob der Empfänger bereits gehandelt hat.

- Für ein ausgewähltes Release **bestätigen Sie die laufenden Generationen** mit `omnitron stack confirm-start <project> <stack>`. Geben Sie das ursprüngliche `--release`, den `--manifest`-Digest und die `--node-id` an. Dies prüft die laufenden Anwendungen, ohne eine weitere Kopie zu starten.
- Für einen vollständigen Stopp **bestätigen Sie die ursprüngliche Operation** mit `omnitron stack confirm-stop <project> <stack>`. Gleichen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Bei einem unterbrochenen lokalen Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen an, die nach dem Fehlschlagen einer Voraussetzung übersprungen wurden. Prüfen Sie die vorgeschlagene Liste, bevor Sie `--review` angeben.

### Eine unterbrochene Installation untersuchen {#inspect-an-interrupted-installation}

Verwenden Sie bei einer unterbrochenen passiven Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspektor. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und prüfen Sie die Host- und Neustartnachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder das lokale Gegenstück `omnitron service recover-stage-fence` verwenden.

`omnitron service recover-installation` prüft einen abgestürzten Installer und dessen Lease. Mustern Sie nur den geprüften Lease auf der registrierten Instanz aus. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie dessen Receipt beim Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt `omnitron.config.ts` automatisch im
aktuellen Arbeitsverzeichnis oder einem übergeordneten Verzeichnis.

| Option                       | Wirkung                                                             |
| ---------------------------- | ------------------------------------------------------------------- |
| `-c, --config <path>`        | Expliziter Pfad zu `omnitron.config.ts`                             |
| `-p, --project <name>`       | Initialer Projektname (Standard: automatische Erkennung aus dem CWD) |
| `-f, --foreground`           | Daemon an das Terminal oder den Supervisor gebunden ausführen        |
| `--no-infra`                 | Docker-Infrastrukturbereitstellung überspringen                     |
| `--no-watch`                 | File-Watching daemonweit deaktivieren                               |
| `--master`                   | Erster Start: Als Master in einem Cluster konfigurieren             |
| `--slave [host:port]`        | Erster Start: Als Slave konfigurieren; optionale Master-Adresse     |
| `--webapp` / `--no-webapp`   | Automatischen Start der Console-UI umschalten                       |

Der Start im Vordergrund übergibt die Steuerung an den Daemon-Lebenszyklus und nicht an den Exit-Handler der CLI. Der Prozess stellt nach der Initialisierung weiterhin RPC bereit; Titan übernimmt das Herunterfahren. Wenn der Daemon bereits läuft, meldet ein weiteres `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon – fährt jedes verwaltete Projekt, jeden Stack und jeden
Infrastruktur-Container dieser eigenständigen Installation geordnet herunter.
Gibt ausschließlich Text aus (lehnt `--json` und `OMNITRON_OUTPUT=json` vor dem
Start mit Exit-Code `2` ab) und beendet sich mit einem Exit-Code ungleich null,
wenn das Herunterfahren fehlschlägt oder der Daemon nicht erreichbar ist.

### `omnitron release preflight` {#omnitron-release-preflight}

Prüft die Verfügbarkeit von Build-Tools, die konfigurierte Builder-Kapazität,
aktive und in der Warteschlange stehende Jobs sowie die Unterstützung für die
Veröffentlichung in einem Shared Store. Unterstützt `--json` für CI- oder
Pipeline-Gates.

### `omnitron release builds [project]` {#omnitron-release-builds}

Listet Build-Jobs des Controllers auf, optional eingeschränkt auf ein
registriertes `[project]`. Unterstützt `--json` für Agent- oder CI-Clients.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Liest einen einzelnen Build-Job anhand seiner ID aus, einschließlich seiner Gates,
seines Fortschritts und des letzten Fehlers. Übergeben Sie `--follow`, um
Phasenübergänge zu verfolgen, bis der Job abgeschlossen ist; unterstützt `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Bricht einen in der Warteschlange stehenden oder laufenden Build-Job anhand seiner
ID ab, ohne Slots anderer Projekte zu beeinträchtigen. Unterstützt `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Liest die Deployment-Zulassungsentscheidung für einen lokalen oder entfernten
Stack mit derselben schreibgeschützten Methode wie der Deployment-Dialog der
Console. Unterstützt `--json` und beendet sich bei Ablehnung mit einem
Exit-Code ungleich null.

| Option | Wirkung |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: Einen Anwendungsneustart auf demselben Owner und mit beibehaltenen Containern prüfen |
| `--add-application <name>` | Mit `--infrastructure preserve`: das Hinzufügen einer unabhängigen Anwendung (ohne Startabhängigkeiten oder Migrationen) auf einem Empfänger prüfen, der `stoppedStackReconciliation` unterstützt |
| `--return-expansion <digest>` | Mit `--infrastructure preserve`: die Rückkehr von einer Erweiterung um eine einzelne Anwendung prüfen (übergeben Sie den resultierenden Prüfbericht an `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Eine exakte vorbereitete Ersatzquelle erneut prüfen |
| `--recovery-release <id>` | Ein Rückkehr-Release prüfen, das für Schreibvorgänge auf dem migrierten Schema qualifiziert ist |
| `--recovery-run <uuid>` | Native Qualifizierungs-Run-ID für das Recovery-Release |
| `--recovery-probe <commit>` | Vollständiger Git-Commit der qualifizierten Anwendungs-Recovery-Probe |
| `--first-write` | Überwachte Anwendungen und die Zulassung des ersten Schreibvorgangs für eine additive Migration prüfen |
| `--verify-run <uuid>` | Eine native geschlossene physische Kopie während der First-Write-Prüfung erneut lesen |

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon auf seinem Socket antwortet. Exit-Code `0` bedeutet
erreichbar; ein Wert ungleich null bedeutet, dass der Daemon gestoppt oder nicht
erreichbar ist. Gibt ausschließlich Text aus (lehnt `--json` und
`OMNITRON_OUTPUT=json` mit Exit-Code `2` ab; verwenden Sie
`omnitron --json status` oder `omnitron --json health` für strukturierte
Liveness-Prüfungen).

### `omnitron kill` {#omnitron-kill}

Beendet den lokalen Daemon-Prozess zwangsweise, wenn `omnitron down` nicht
reagiert. Führt kein geordnetes Draining der Anwendungen durch; prüfen Sie
anschließend laufende Prozesse und Owner-Belege.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im Resident-Modus
hält der Owner Anwendungen am Laufen, während der unabhängige Guardian das
Backend überwacht. Im gekoppelten Modus besitzt der Daemon auch die
Anwendungsprozesse, sodass sein Ausfall diese unterbrechen kann.
Betriebssystem-Supervision und Anwendungs-Supervision haben getrennte
Zuständigkeiten.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron service install` | OS-Supervision registrieren; im Resident-Modus müssen Backend und Owner gestoppt sein |
| `omnitron service install --prepare` | Unabhängige Owner-/Backend-Service-Definitionen vorbereiten, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vorbereiten |
| `omnitron service initialize-system-slave [review] [--check]` | Prüft (`--check`) oder initialisiert ausschließlich die Resident-Slave-Richtlinie (`config.json` mit `executionHost.enabled: true`) einer leeren Linux-Installation, wenn sowohl System- als auch User-systemd-Manager das Fehlen beider Rollen melden |
| `omnitron service publish-initial-system-plan [review] [--check]` | Prüft (`--check`) oder veröffentlicht den ersten privaten Resident-Supervision-Datensatz (`supervision.json` und `execution/`) auf einer leeren Linux-Installation nach `service install --scope system --prepare` |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Root-Operator-Befehl (in einer sauberen Umgebung ohne `OMNITRON_HOME`, `NODE_OPTIONS` oder `NODE_PATH`) zum Prüfen, Installieren oder Beobachten des ersten gestoppten `/etc/systemd/system`-Unit-Paars; beendet sich bei `partial` mit `1` |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Servicekonto veröffentlicht seinen geprüften Supervision-Datensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Installieren und Starten erfordern die exakte Prüfung. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Liest beide beibehaltenen Runtime-Vorschauen unter der dedizierten Linux-Service-Identität. |
| `omnitron service system-transition <operation>` | Überwacht einen geprüften Übergang eines systemd-Paars (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`); `--recovery-review` akzeptiert den SHA-256 einer vorherigen `prepared.json`, wenn ein inkompatibler, abgelehnter direkter Operator ersetzt wird, und `--retention <hex>` steuert `retire`, um eine abgelöste Runtime nach einem bestätigten Cold-Update zu entfernen (das versteckte `omnitron service system-seal` versiegelt eine unbestätigte direkte Vorbereitung; das versteckte `omnitron service system-revalidate` erneuert oder beobachtet eine versiegelte Launch-Auswahl eines beibehaltenen Stacks einmalig). |
| `omnitron service receiver-completion --request <base64url>` | Schließt eine ungelöste passive Receiver-Installation aus ihrer beibehaltenen verifizierten Quelle über einen unabhängigen Inspector ab, ohne den Upload erneut auszuführen. |
| `omnitron service receiver-retention --request <base64url>` | Entfernt nach einer regulären Nachfolgeinstallation ausschließlich die verifizierten Duplikate `source/` und `runtime.tgz` aus einer früheren passiven Receiver-Phase. |
| `omnitron service user-enrollment --request <input>` | Schreibgeschützte Prüfung der Linux-User-Manager-Registrierung (`--json` erforderlich; löst keine Lease-Challenge oder Mutation aus). |
| `omnitron service user-operator <operation> --review <digest>` | Empfängt oder prüft einen qualifizierten, inaktiven Linux-User-Manager-Operator (`inbox`, `place`, `inspect`) unter dem aktiven Fleet-Lease. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Bereitet einen Linux-User-Manager-Vorschlag unter dem aktiven Fleet-Lease vor, ohne eine Mutation auszulösen. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Bindet einen verifizierten Operator und einen Fleet-User-Plan auf dem registrierten Host (oder prüft die beibehaltene Genehmigung). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Führt genau den genehmigten User-Manager-Befehl unter dem aktiven Fleet-Lease einmalig aus (`execute`) oder beobachtet ihn (`observe`) (das versteckte `omnitron service user-pair-maintenance --selector <hex>` behandelt geprüfte Gateway-Holds; das versteckte `omnitron service user-pair-retention --request <hex>` entfernt eine abgelöste Linux-User-Scope-Runtime nach einem bestätigten Cold-Update). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Eine veraltete passive Staging-Fence während eines Linux-System-Delivery-Übergangs prüfen oder wiederherstellen |
| `omnitron service recover-installation` | Eine unterbrochene OS-Service-Installation prüfen oder wiederherstellen |
| `omnitron service uninstall` | Den überwachten Daemon stoppen und den Service entfernen |
| `omnitron service status` | Ob das Betriebssystem die Supervision übernimmt und welchen Status es meldet |

Bei der Vorbereitung werden standardmäßig beide Rollen der ausgewählten versiegelten
Runtime zugewiesen. `--owner-runtime` wählt einen anderen bereits installierten,
verifizierten Owner anhand seines vollständigen SHA-256 aus. Dessen native
ausführbare Datei und deklarierte Fähigkeiten müssen den Anforderungen des
ausgewählten Backends genügen. Installieren Sie nach dem geprüften Herunterfahren
mit demselben Owner-Hash, demselben ausgewählten Backend-Hash und demselben
Service-Scope. Wiederholen Sie `service install --prepare` im gestoppten Zustand,
um andere installierte Rollen zu prüfen. Der gespeicherte Plan muss weiterhin zu
derselben Instanz, demselben Ausführungsverzeichnis, demselben Scope und denselben
nativen Services gehören; seine validierte private Umgebung bleibt exakt erhalten,
einschließlich Secrets, die in der aktuellen Shell fehlen. Ungültige gespeicherte
Datensätze verweigern die Vorbereitung. Die Installation behält den strikten
Rollenabgleich unter der Runtime-Operation-Sperre bei und erfordert gestoppte
Prozesse sowie ruhende native Services; eine fehlende PID allein reicht nicht aus.
Sie stoppt keine Services, wählt keinen Fallback und aktualisiert die Fähigkeiten
eines alten Owners nicht automatisch. Reine Backend-Updates verwenden
`backend upgrade` und behalten den aktuellen Owner bei.

| Plattform | Scope (`--scope user\|system`) | Was geschrieben wird |
| --------- | ------------------------------ | -------------------- |
| macOS | `user` (Standard für Master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |
| Linux | `system` (Standard für Slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |

**Neustarts erfolgen ausschließlich nach Abstürzen (crash-only)**, sodass `up`
und `down` ihre gewohnte Bedeutung behalten. Ein geordnetes `omnitron down`
beendet sich mit 0 und bleibt gestoppt; ein Absturz oder ein `SIGKILL` beendet
den Prozess abnormal und löst einen Neustart aus
(`KeepAlive={SuccessfulExit:false}` unter launchd, `Restart=on-failure` unter
systemd). Durch das Installieren des Services verlieren Sie `down` nicht.

Im gekoppelten Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die
auch `omnitron up` forkt – ein einziger Daemon-Codepfad mit zwei Launchern –,
und dieser Einstiegspunkt hält eine Single-Instance-PID-Sperre, sodass niemals
beide gleichzeitig binden können.

## Entwicklungs-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Quellanwendung deren bestehende esbuild-Kontexte vor dem Start. Eine reparierte Paketinstallation wird erneut aufgelöst, selbst wenn sich die Quelldateien der Anwendung nicht geändert haben. CLI und RPC melden einen Erfolg nur für nachweislich online befindliche Anwendungen; prüfen Sie einen fehlgeschlagenen oder noch laufenden Start, bevor Sie es erneut versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | Den pnpm-Hook und das Distributions-Lockfile des Consumer-Workspace vorbereiten |
| `omnitron sdk dev [checkout]` | Lokales SDK auswählen und überwachen; `--stack <name>` aktiviert die Aktualisierung überwachter lokaler Anwendungen; `--reuse-only <digest>` verwendet einen verifizierten Build ohne Neubau wieder |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Das SDK bauen, einen gestoppten lokalen Arbeitsbaum auf geprüfter Infrastruktur starten und die Überwachung fortsetzen. `--no-watch` für einen einzelnen Durchlauf hinzufügen. |
| `omnitron sdk status [--stack <name>] [--explain]` | Importe verifizieren und die aktive Quelle anzeigen. Bei einem Stack dessen SDK-Ausgaben und aktuelle Owner-Generationen mit den aufgezeichneten Aktualisierungsbelegen vergleichen. `--explain` führt eine Offline-Diagnose der lokalen Registry-Metadaten, des Checkout-Revisions-/Baumstands, von Lockfile/Eingaben, aufgelösten SDK-Versionen und `previous.identity` (`device-changed-without-uuid`; neue macOS-Belege binden APFS-Volume-UUID + Inode) durch, ohne den Owner zu kontaktieren (`admission: "not-checked"`). Unterstützt globales `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Einen frischen `preserve`-Start (oder eine Änderung, die auf deklarierte `staticCheckoutFiles` beschränkt ist) auf einem unveränderten akzeptierten Registry-SDK bestätigen, ohne andere Stacks zu berühren. Akzeptiert vollständige kleingeschriebene SHA-1- (40 Hex-Zeichen) oder SHA-256-Consumer-Commit-IDs (64 Hex-Zeichen), die dem Objektformat des Repositorys entsprechen. |
| `omnitron sdk prepare [checkout] --check` | Ermitteln, ob die nächste Entwicklungsauswahl einen Wiederherstellungs-Snapshot benötigt. `--check` weglassen, um ihn beizubehalten, während Consumer-Anwendungen Anfragen bedienen. |
| `omnitron sdk reconcile --stack <name> --check` | Einen aufgezeichneten SDK-Start gegen den Owner prüfen. `--check` weglassen, um einen quittierten Start zu bestätigen. |
| `omnitron sdk adopt --stack <name> --check` | Bei gestoppten Consumer-Anwendungen aktuelle Dateien prüfen. `--review <digest>` akzeptiert den geprüften Zustand und behält den früheren unsicheren Versuch in der Historie. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Einen geprüften eingefrorenen Registry-SDK-Übergang mit expliziten Rollback-Artefakten wiederherstellen oder vorbereiten (unter Verifizierung vollständiger SHA-1-/SHA-256-Consumer-Objekt-IDs; bei einem ersten Übergang ohne vorherigen SDK-Beleg kann ein exakter committeter `@omnitron-dev/prism`-Patch für das Rollback unter `plan.before.rollbackPatch` vorgehalten werden; setzen Sie `OMNITRON_SDK_INSPECTION_PNPM` auf eine absolute pnpm-Binärdatei, wenn Sie ein paralleles lokales Projekt prüfen, das eine andere pnpm-Version festschreibt) |
| `omnitron sdk vendored` | Die committeten SDK-Archive wiederherstellen und deren Lockfile-Integrität, installierte Dateien sowie transitive Pakete verifizieren |
| `omnitron sdk recover [--stack <name>]` | Beibehaltene SDK-Bytes und Abhängigkeitsbindungen wiederherstellen, ohne neu zu bauen oder zu installieren |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl gilt lokal für die jeweilige Maschine. Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl erstellt keinen Hintergrund-Watcher. Lassen Sie diesen Befehl weiterlaufen oder setzen Sie ihn nach dem Beenden fort.

`recover` erfordert einen beibehaltenen Übergang mit verifizierter Dateieigentümerschaft und gestoppten Quellanwendungen. Mit `--stack` prüft es außerdem den angegebenen lokalen Stack. Es verweigert das Überschreiben unbeteiligter Bearbeitungen oder Ausgaben, deren Eigentümerschaft vor einem unterbrochenen Build oder einer unterbrochenen Installation nicht aufgezeichnet wurde. Die Wiederherstellung stellt Bytes und Bindungen wieder her; sie startet Anwendungen nicht neu und bescheinigt nicht deren Betriebsbereitschaft. Prüfen Sie `sdk status` und den geprüften Stack-Zustand, bevor Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 verifiziert `sdk status` außerdem die aktuellen Turbo-Build-Eingaben, den nativen Node-Producer und die Ausgabe-Digests. Es meldet nur dann einen aktuellen Build, wenn diese mit dem gespeicherten Build-Checkpoint übereinstimmen. Geänderte Quellen oder Abhängigkeiten, ein unvollständiger Build oder ein älterer Checkpoint erfordern `sdk dev` für einen Neubau; die Prüfung installiert, baut oder startet Anwendungen niemals neu.

Bei einem Stack, auf dem eine bestätigte Registry-SDK-Installation läuft, verifiziert `sdk status --stack` auch neue Anwendungsgenerationen, die durch eine Kette akzeptierter `local-sync`-Runtime-Updates erzeugt wurden (unter Verwendung der schreibgeschützten `registrySdk`-Baseline, die von `runtime update prepare` angehängt wird, wenn ein verknüpfter `registeredPath` auf seinen physischen `root` aufgelöst wird und bedienende Generationen, Owner-ID, beibehaltene Stop-ID sowie Inventar über Prepare, Admit, Restore und Accept hinweg übereinstimmen). `registrySdk` dient ausschließlich als Baseline-Nachweis für `sdk status --stack` — es verändert niemals Installationsbelege und autorisiert weder SDK-Auswahl, Wiederherstellung, Abgleich noch Migration, und es kann nicht durch einen abgebrochenen Plan, ein Rollback, ein einfaches Stoppen/Starten, `preservationRenewal` oder einen geänderten Checkout ausgestellt werden. Während der SDK-Aufbewahrung melden Fortschrittszeilen abgeschlossene reguläre Dateien, symbolische Links und logische MiB höchstens alle 2 Sekunden (sowie einmal bei `verify`). Fehler bei der Startprüfung geben strukturierte `[<code>]`-Diagnosen aus (`native-probe-failed`, `infrastructure.preservation-blocked`, `infrastructure-review-changed`, `infrastructure-review-unavailable`, `infrastructure-review-invalid`, `infrastructure-review-required`), und die Checkout-Verifizierung benennt das betroffene `<project>/<stack>` und unterscheidet dabei zwischen `SDK consumer` vs. `SDK rollback checkout (--previous)` sowie nicht committeten Änderungen vs. einem nicht übereinstimmenden `scopedReview`-Commit.

Die SDK-Überwachung nutzt Xec Loader zur Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; Turbo-Eingaben entscheiden, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Eingaben in Turbo, einschließlich Generatoren und gemeinsam genutzter Konfiguration. Nicht unterstützte oder unbegrenzte Überwachungs-Wurzelverzeichnisse erzeugen einen expliziten Fehler. Atomare Speichervorgänge werden erkannt, Änderungen werden zusammengefasst und während eines Builds vorgenommene Bearbeitungen werden danach verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine Rebuild-Schleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [Lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein Repository mit vielen benannten Stacks. Registrieren Sie das Repository einmal; Unterverzeichnis-Konfigurationen steuern Stacks zu diesem Owner bei. Siehe [Projekte und Stacks](./projects.md) für Zusammensetzung und sichere Konsolidierung.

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
Infrastruktur auf eine Teilmenge der Apps des Projekts ein.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron stack list [-p project]` (Alias `stacks list`) | Alle Stacks über alle Projekte hinweg (filtern mit `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Neuen Stack erstellen (`-t, --type local\|remote\|cluster`, Standard `local`; `-a, --apps` kommagetrennte Namen oder `all`, Standard `all`) |
| `omnitron stack delete <project> <stack>` | Einen Stack entfernen |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status pro App innerhalb des Stacks (sowie optionales Warten auf die Bestätigung eines Remote-Deployments) |
| `omnitron stack progress <project> [stack]` | Neueste Remote-Transfer-Beobachtung pro Stack, Node und App, einschließlich Operations-ID und ggf. Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Prüfung der Voraussetzungen und geplanter Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung [erhaltener Container-Beobachtungen](#revalidate-local) (`--checkout-restart` überbrückt ein früheres lokales Backend vor der Checkout-Gateway-Neustartwiederherstellung). Belässt Anwendungen gestoppt oder laufend, wie vorgefunden. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung eines [lokalen Gateway-Lua-Reloads](#reload-local-gateway) auf einem laufenden lokalen Working-Tree-Stack mit erhaltenen Containern (`--revalidate` prüft nach einem Docker-Neustart). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Eine lokale Gateway-Änderung nach einem Kaltstart prüfen, ohne Anwendungen zu starten.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Fehlendes Release aus dem konfigurierten Store abrufen, Zielzulassung prüfen und Archive auf einem lokalen oder Remote-Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Den Stack starten. Ein explizites Release wird zur dauerhaften lokalen Auswahl. Spätere Starts verwenden es erneut. Mit `--infrastructure preserve` wenden `--add-application` / `--return-expansion` eine Einzel-Anwendungs-Erweiterung an oder machen sie rückgängig. |
| `omnitron stack start <project> <stack> --working-tree [--infrastructure preserve --review <digest> --wait-healthy <1-3600>]` | Einen gestoppten lokalen Stack aus seiner registrierten Quelle starten und seine Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. Nach einem bestätigten `--keep-infrastructure`-Stopp wartet die Angabe von `--infrastructure preserve --review <digest> --wait-healthy <seconds>` auf zwei verschiedene Healthy-Beobachtungen derselben bestätigten Prozessgenerationen (`stopOperationId` und `infrastructureReview` in der `--json`-Ausgabe; inkompatibel mit `--dry-run`, `--release`, `--prepared`, `--reinstall`, `--allow-dirty` und `--deployment-review`). Prüfen Sie bei einer verlorenen Antwort oder einem Timeout zuerst `omnitron stack status <project> <stack> --json`, bevor Sie erneut handeln. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes eines bestätigten Cluster-Stopps fortsetzen. Teilweise oder unbestätigte Ergebnisse beenden sich mit einem Exit-Code ungleich null. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Jedes Ziel mit `--dry-run` prüfen. Standardmäßig werden Anwendungen und Container gestoppt, während Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um Anwendungen zu stoppen und dabei Container sowie Eigentümerschaft beizubehalten. Verwenden Sie für die Ausführung denselben Modus und Digest. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details anzeigen (Container, Ports) |

Ein reiner Anwendungs-Wartungsstopp deaktiviert zudem die automatische Anwendungsfortsetzung
und erhält das ausgewählte Release. Ein Neustart des Backends oder Owners startet sie nicht
erneut; verwenden Sie einen expliziten `stack start`. Beide Stopp-Modi teilen sich dieselben Berechtigungen,
Prüfung, Execution Fence und Quittungen pro Node. Ein älterer Remote-Node, der die
Beibehaltung nicht bestätigen kann, blockiert die Vorbereitung, anstatt einen destruktiven Fallback zu erhalten.
Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder healthy sind, sich aber ihre beobachtete Generation
geändert hat, kann ein Administrator die Nachweise auf dem laufenden Backend prüfen.
Dies erfordert einen registrierten lokalen Stack, der Eigentümer seiner Infrastruktur ist, eine
beibehaltene Zuweisung sowie eine bestehende Preserve-Startfreigabe.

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

Falls der Start eine eigene Prüfung benötigt, untersuchen Sie ihn mit
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Übergeben Sie zur Bestätigung den exakten `data.digest` an
`omnitron stack revalidate sample dev --review <digest>`. Dadurch werden die
Container erneut geprüft. Ein Ersatz-Container oder ein geänderter Owner, eine geänderte Konfiguration
oder Ingress-Bindung blockiert die Bestätigung. Keiner der beiden Schritte startet Anwendungen,
provisioniert Container, wählt ein Release aus oder führt Migrationen aus.

### Ein lokales Gateway-Lua-Modul neu laden {#reload-local-gateway}

Auf einem laufenden, eigenständig besessenen lokalen Working-Tree-Stack mit einem erhaltenen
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
und gibt `operation: "reload"` (oder `"adopt"`, wenn ein zuvor bestätigtes Neuladen
nur noch auf den Monitor-Abgleich wartet) zusammen mit einem 64-stelligen SHA-256-`digest`
zurück. Bestätigen Sie mit `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Das Neuladen testet die OpenResty-Konfiguration, zeichnet eine private Intent-Quittung unter
`~/.omnitron/gateway-reloads/<container-id>/checkout.json` auf, sendet ein `HUP`-Signal,
wartet auf Ersatz-Worker unter demselben Master-Prozess und erneuert die gespeicherte
Startfreigabe nur dann, wenn `launch` den Wert `renew` hat. Geht die RPC-Bestätigung
während der Bestätigung verloren, beendet sich die CLI mit einem Exit-Code ungleich null und `outcome: "unknown"` und führt keinen
automatischen Wiederholungsversuch durch; prüfen Sie den Stack und die Vorschau erneut, bevor Sie weitere Maßnahmen ergreifen.

Verwenden Sie bei einem deaktivierten lokalen Stack `--retained-stop <uuid>` zusammen mit dem aktuellen abgeschlossenen `--keep-infrastructure`-Stopp (ein Kalt-Gateway-Stopp, bei dem kein aktiver Infrastruktur-Monitor läuft, setzt `coldGateway: true` in `stack stop --keep-infrastructure --dry-run` und erfordert eine unabhängige Inventar-Bestätigung sowie ein explizites `--review <digest>`, wobei `retainedGatewaySha256` aufgezeichnet wird). `--revalidate` und `--retained-stop` schließen sich gegenseitig aus, und `--retained-stop` muss eine v4-UUID in Kleinbuchstaben sein. Prüfen Sie jede beibehaltene Container-ID, Startzeit und jeden Lua-Hash. Behalten Sie dieselben Commits und dieselbe Stopp-UUID bei, wenn Sie `--review <digest>` hinzufügen. Vorschau und Bestätigung melden `savedStart: null` und `launch: "separate-review-required"`. Anwendungen bleiben gestoppt. Die Gateway-Quittung autorisiert weder ein SDK noch ein Backup oder eine Datenbankmigration.

### Neustart mit beibehaltener Infrastruktur {#restart-with-preserved-infrastructure}

Prüfen Sie bei einem beibehaltenen Release den Preservation-Start vor der Ausführung:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Verwenden Sie nach dem geprüften Stopp den zurückgegebenen Digest genau für diesen Start:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Der Preservation-Start prüft die Release-Zulassung und die nativen Infrastruktur-Nachweise erneut.
Er überspringt Provisionierung, Setup, Migrationen, statische Uploads und Umgebungs-Provisionierung;
eine Abweichung lehnt den Start ab. Eine Änderung der Runtime oder des Installationspfads
kann den früheren Digest ungültig machen und eine erneute Prüfung erfordern.

`stack stop --keep-infrastructure` wählt dauerhaft die Preservation-Richtlinie aus. Ein einfacher
Start oder Autostart kann sie nicht stillschweigend durch einen Abgleich (Reconciliation) ersetzen. Ein explizites
`--infrastructure reconcile` ist ein separat geprüfter Provisionierungs-, Setup- und
Migrationsvorgang. Siehe [Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership)
für die Zuständigkeitsgrenze.

Vor einem ersten Start oder nach der Änderung einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint unter **Stacks → Diagnose** in der Console. JSON enthält
`checkedAt`, `durationMs`, `status`, strukturierte `checks` und eine explizite `deferred`-Abdeckung.
Exit-Code `0` bedeutet, dass die Voraussetzungsprüfungen bestanden wurden, möglicherweise mit geplanten
Erstellungen/Downloads; `1` bedeutet, dass Blocker gefunden wurden; `2` bedeutet, dass die Nachweise unvollständig sind
oder die Anfrage fehlgeschlagen ist. Eine erfolgreiche Voraussetzungsprüfung bescheinigt weder Datenbankmigrationen
noch den Anwendungsstart. Es wird keine Provisionierung oder Migration durchgeführt.

Lokale Docker-Prüfungen umfassen deklarierte Container-Eigentümerschaft, Spezifikationsänderungen,
Health, Verfügbarkeit von Images und benannten Volumes, Bind-Mounts sowie Host-Port-Konflikte.
Prüfungen auf Remote-Zielhosts bleiben ausdrücklich unvollständig; `infra inspect` und
`node check` liefern ergänzende Nachweise. Die Projektkonfiguration entspricht der
geladenen Konfiguration des Daemons; laden Sie diese nach dem Bearbeiten von Projektkonfigurationsdateien neu.

### Einen gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was damit festgelegt wird |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portierbare Deployment-Deklarationen auf der qualifizierten Build-Maschine erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Öffentliche Host-Konfiguration und Unit-Digests für das Release und den Empfänger lesen. |
| `omnitron host-config attest <profile>` und `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration attestieren und eine kurzlebige passive Installation auf dem Linux-Empfänger autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Tickets des Empfängers installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Subadressen anhand gesalzener Fingerprints, die von der Standardeingabe gelesen werden, gegen ein Wallet prüfen. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Release und Empfänger eines gestoppten Stacks prüfen. Die Übergabe des zurückgegebenen Digests an `--review` zeichnet diese Platzierung auf (Startvorgänge mit `stack confirm-start --journal-run <ids...>` bestätigen). |

Eine Platzierungsentscheidung legt das Ziel fest. Prüfen Sie nach dem Start die Runtime-Integrität (Health) und die Anwendungsdaten. [Release-Lebenszyklus](./releases.md)

## App-Lebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellcode-Überwachung für eine Anwendung. Verwenden Sie `omnitron watch status <app>`, um deren Registrierung zu prüfen (gibt `Source build <state> · attempt <N> · accepted <N|none>` aus, sofern vorhanden), `omnitron watch suspend <app>`, um sie bei laufendem Prozess anzuhalten, und `omnitron watch resume <app> <receipt>`, um diese Registrierung für zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren ein `[app]`-Argument. Ohne Angabe einer App
wirken sie auf **alle** verwalteten Apps.

`start`, `stop` und `restart` geben ausschließlich Text aus und lehnen `--json` sowie
`OMNITRON_OUTPUT=json` ab, bevor eine Aktion gestartet wird. Verwenden Sie `omnitron list --json`
für eine strukturierte Abfrage des resultierenden Anwendungszustands.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron start [app]` | Startet eine benannte App über den laufenden Daemon. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Stoppt die ausgewählten Anwendungen. Übergeben Sie `--force`, um ein erzwungenes Stoppen anzufordern. |
| `omnitron restart [app]` | Stopp + Start |
| `omnitron reload [app]` | Lädt überwachte Child-Prozesse für eine benannte Bootstrap-Anwendung sequenziell neu und bricht beim ersten Child-Fehler, einer Identitätsänderung oder einem 30-Sekunden-Health-Timeout ab. Klassische Anwendungen werden neu gestartet. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie `omnitron start project/test/api` oder `omnitron stop project/test/api`, um die Anfrage auf eine Prozessgruppe zu beschränken. Eine bestehende Anwendung verwendet ihre registrierte Startdefinition, auch nach einem Projekt-Reload. Wenn zwei Stacks denselben Kurznamen verwenden, muss der Operator den vollständigen Namen wählen. Fehlt ein registriertes Handle, akzeptieren start und restart eine Deklaration aus dem zugehörigen Projekt und Stack. Wenn ein benannter Start den Daemon nicht erreichen kann, wird er mit einem Fehler beendet. Der Start des Daemons mit `omnitron up` kann ebenfalls seine konfigurierten Stacks starten. Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen. Diese Operationen erfordern einen reaktionsfähigen Daemon. Bestätigen Sie den beobachteten Anwendungszustand nach der Meldung eines nicht verfügbaren Daemons oder einer unterbrochenen Verbindung immer mit `omnitron list --json`, statt blind erneut zu versuchen. Verwenden Sie `omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen**
dauerhaften Anwendungsausschluss in einem aktivierten Stack. Ein späterer Stack-Start oder eine Boot-Wiederherstellung
kann diese Anwendung erneut starten. Betrachten Sie eine erfolgreiche Stop-Quittung nicht als
Garantie dafür, dass ein Port oder eine Workload-Identität für einen Ersatz verfügbar bleibt.
`stack stop` speichert eine dauerhafte Absicht für den **gesamten Stack**; es ist kein Ersatz
dafür, eine einzelne Anwendung auszuschließen, während ihre Geschwisterprozesse aktiv bleiben. Der
[Scoped-Owner-Vertrag](./backend-handoff.md#owner-compatibility) stellt die
zugrunde liegende Abgrenzung (Fence) bereit, aber der öffentliche Lebenszyklus pro Anwendung stellt
diese Garantie noch nicht zur Verfügung.

## Informationen {#information}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, danach eine pro Topologie-Prozess |
| `omnitron status` | Daemon-weite Übersicht (Apps, Uptime, Leader, Infrastruktur) |
| `omnitron config [--json]` | Gibt die aufgelöste Ecosystem-Konfiguration aus |
| `omnitron init [--force]` | Schreibt eine Starter-Konfiguration im aktuellen Verzeichnis. Das Überschreiben einer bestehenden Konfiguration erfordert eine Bestätigung oder ein explizites `--force`. |
| `omnitron init --existing --check` | Zeigt eine Vorschau der Framework-Deklarationen und -Konfiguration für ein bestehendes Paket oder einen bestehenden Workspace. |
| `omnitron init --existing` | Schreibt eine leere Anwendungs- und Stack-Konfiguration für die Registrierung. |

Das Abbrechen der Überschreibungsabfrage mit Ctrl+C behält die bestehende Konfiguration bei und beendet den Vorgang mit Status `130`. Ein nicht-interaktives Ersetzen erfordert `--force`. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Fähigkeiten für einen neuen [Projekt-Starter](./projects.md#choose-a-project) aus. Für bestehende Workspaces folgen Sie der [Registrierungsanleitung](./projects.md#bring-an-existing-project).

**Die Child-Zeilen von `omnitron list` lesen.** Jede eingerückte Zeile ist
ein Eintrag der Prozesstopologie der App, und zwei ihrer Spalten sagen
etwas aus, das eine einzelne Zahl nicht ausdrücken kann.

Ein Pool-Eintrag — einer, der `instances > 1` deklariert — führt mehrere
Prozesse aus, und die Zeile gibt eine ihrer PIDs aus, sodass sie auch
die aktuelle Live-Anzahl der Worker ausgibt: `transform (worker) ×2`. Wenn diese Anzahl
von der in der Topologie deklarierten Anzahl abweicht, wird sie in Gelb als `×1/2`
angezeigt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` und nicht `0`, wenn für diese Zeile keine Neustarts gezählt werden.
Der Supervisor führt einen Neustartzähler pro Child-Prozess, und ein Pool ist kein
Supervisor-Child; daher ist für eine Pool-Zeile die ehrliche Antwort, dass sie
nicht erfasst wird. `0` würde dazu führen, dass „nie neu gestartet“ und „nicht gezählt“
identisch aussähen.

`UPTIME` ist die Laufzeit (Uptime) des Prozesses, dessen PID in der Zeile ausgegeben wird —
nicht die der App. Ein Child-Prozess, der vor einer Stunde unter einer App neu gestartet wurde,
die seit einer Woche läuft, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl verwendet dieselben begrenzten Collectors wie Console **System**. Ein benannter Node wird über das authentifizierte Mesh abgefragt. Das JSON enthält das Ziel, die Erfassungszeiten, die Vollständigkeit und den vollständigen Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Collectors. Exit-Code 1 weist auf einen nicht verfügbaren, veralteten oder unvollständigen Messwert oder auf eine zu weit vorausgehende Host-Uhr hin. Das JSON enthält dennoch jede erfolgreiche Messung.

Ein Stack-Start gibt sein Ergebnis ebenfalls in JSON aus. `outcome: "confirmed"` erfordert einen laufenden Stack, dass jede gemeldete Anwendung online ist und keine Infrastruktur oder Nodes fehlen. Eine unvollständige Antwort enthält die betroffenen Ressourcen und setzt Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Monitoring {#monitoring}

Der Resident-Modus verwendet unabhängige Owner- und Backend-Guardian-Dienste. Siehe [Backend-Ersetzung](./backend-handoff.md#independent-os-supervision) für Vorbereitung, Absturzwiederherstellung, Systembereich und Grenzen bei Owner-Ausfällen.

### `omnitron logs [app]` {#omnitron-logs-app}

Logs fortlaufend anzeigen. Lassen Sie `[app]` weg, um das eigene Log des Daemons zu lesen.

| Option | Wirkung |
| ------ | ------- |
| `-f, --follow` | Neue Einträge fortlaufend streamen |
| `-n, --lines <N>` | Die letzten N Einträge anzeigen (Standard `50`) |
| `-l, --level <lvl>` | Ein Mindestschweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsdefiniertes Level für eine exakte Übereinstimmung. |
| `-g, --grep <pattern>` | Nach regulärem Ausdruck der Nachricht filtern |
| `--file` | Aus Logdateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--status` | Lokale Erfassung, persistente Warteschlange und Datenbank-Commit-Status anzeigen |
| `--node <name-or-id>` | Replizierte Einträge von einem registrierten Remote-Node lesen; fällt niemals auf lokale Dateien zurück |

Verwenden Sie für die Produktionsdiagnose das vollständige Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet
denselben `OmnitronLogs.streamLogs`-Vertrag wie Console. `--node` und `--file`
schließen sich gegenseitig aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe erfasst
Quelle und Node; ein leeres Ergebnis beweist nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Interaktives Terminal-Dashboard, das Live-Status pro Prozess, CPU, RSS-Speicher
und Neustartanzahl anzeigt. Drücken Sie `q` zum Beenden; lehnt `--json` ab.

### `omnitron health [app]` {#omnitron-health-app}

Zusammengesetzter Daemon- und Anwendungs-Health-Bericht aus `titan-health`-Indikatoren.
Lassen Sie `[app]` für die vollständige Daemon-Zusammenfassung weg; unterstützt `--json` und endet mit einem Exit-Code ungleich null,
wenn der Gesamtstatus beeinträchtigt (degraded) oder fehlerhaft (unhealthy) ist.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot der aktuellen CPU-, Speicher-, Latenz-, RPC-Zähler und der Bestätigung der Metrikspeicherung
(`storage.status`). Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--local-postgres-waits` | Untersucht aggregierte Wartezeiten, Tabellenzähler, `databaseBytes` der gesamten Datenbank, Relationsgrößen (`metrics_samples`, `logs`, `sync_ingested`) sowie Indexgrößen/-scans von `metrics_samples` anhand des lokalen Control-Plane-PostgreSQL-Profils |

### `omnitron telemetry reset` {#telemetry-reset}

Administratoren können Metriken und Betriebslogs in der CLI oder Console getrennt zurücksetzen.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratoren können den Umfang des ausgewählten Verlaufs mit `--dry-run` (Standard) vorab prüfen. `--scope` akzeptiert `metrics`, `logs` oder `both`. `--review` und `--receipt` erfordern eine v4-UUID in Kleinbuchstaben und können weder miteinander noch mit `--dry-run` kombiniert werden; doppelte `--scope`-, `--review`- oder `--receipt`-Flags sowie überzählige Positionsargumente werden abgelehnt. Ein Reset löscht diesen Verlauf dauerhaft für alle Anwendungen in der PostgreSQL-Datenbank des Controllers (`public.metrics_samples` und/oder `public.logs`), einschließlich synchronisierter Kopien. Audit-Einträge, Sync-Quittungen, Logdateien, Backups und Remote-Datenbanken bleiben erhalten. Bereits eingereihte oder neue Einträge können nach dem Reset erscheinen.

Bestätigen Sie einmalig innerhalb von zwei Minuten mit `--review <uuid>` in derselben Sitzung und demselben Scope. Validierungsfehler vor dem Start melden `outcome: "not-started"`. Geht die Bestätigungsantwort verloren, beendet sich die CLI mit Status `1` und gibt `{ scope, outcome: "unknown", receiptCommand }` zurück; prüfen Sie `--receipt <uuid>` mit demselben Scope, anstatt den Reset zu wiederholen.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft den von der Anwendung gemeldeten Gesundheitszustand, die deklarierte Bereitschaft (Readiness) und die HTTP/TCP-Verfügbarkeit.
Ein laufender Prozess oder HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne
App-Namen werden jede lokale Anwendung und jede deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl der
menschenlesbare Modus als auch der JSON-Modus enden mit Status 1, wenn eine Prüfung beeinträchtigt (degraded) oder fehlerhaft (unhealthy) ist;
die JSON-Ausgabe behält die einzelnen Prüfungen und deren Gründe bei.

### `omnitron discover` {#omnitron-discover}

Durchsucht lokale Docker-Container und registrierte SSH-Hosts über
`OmnitronDiscovery.scanAll`, um von Omnitron verwaltete Prozesse und Container aufzuspüren,
die noch nicht in der Registry erfasst sind. Nützlich bei der Übernahme einer bestehenden Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Passt die Größe eines deklarierten Prozess-Pools in einer laufenden Bootstrap-Anwendung an. Der Prozessname
ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht in ihrer Größe geändert werden.
Die Anzahl muss eine positive sichere Ganzzahl (Safe Integer) sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinem
konfigurierten `maxInstances` (der deklarierten Größe, wenn kein Maximum konfiguriert ist).
Ein automatischer Pool behält seine deklarierte Anfangsgröße als Minimum bei und verwendet sein
konfiguriertes Maximum oder das Vierfache seiner Anfangsgröße, wenn keines angegeben ist.

Dies ändert die Runtime-Zugehörigkeit bis zum Neustart. Die Anwendungskonfiguration
wird dabei nicht umgeschrieben; ein Neustart stellt die deklarierte Größe wieder her, und die automatische Skalierung bleibt
aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agents
liefert `omnitron --json scale <app> <count> --process <name>` die Anfrage,
die Beobachtung und `lifetime: "until-restart"`. Wenn eine abgesetzte Anfrage in ein Timeout läuft oder
ihr Ergebnis unbekannt ist, prüfen Sie diesen Pool, bevor Sie es erneut versuchen.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab,
ohne die Anwendung zu verändern. Allein das Aktualisieren des Backends fügt einem laufenden Owner diese
Fähigkeit nicht hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein Durchlauf über die gesamte Installation, der Probleme mitsamt den sie identifizierenden Nachweisen und dem jeweils behebenden Befehl meldet.

Der Befehl liest die Datenbank direkt aus und geht nicht über den Daemon, da ein Daemon mit fehlendem Schema RPC-Anfragen weiterhin problemlos beantwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus dem er stammt; diese Tabelle entspricht daher genau der Liste in der Ausgabe:

| Bereich | Was geprüft wird |
| ------- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell, ob er kürzlich neu gestartet wurde und ob er Metriken aggregiert |
| `app` | Verwaltete Apps und ihre Subprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie antworten |
| `disk` | Freier Speicherplatz auf dem Dateisystem der Instanz sowie Linux-RAID- oder NVMe-Zustand. [Eine Speichermeldung prüfen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, die Aktualität ihrer nativen Probes (`infra.health-probe`), Kapazitätsmargen von Storage/MinIO und Abdeckung durch Job-Richtlinien (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), ihre veröffentlichten Ports sowie vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen sowie Tabellengröße/-Bloat bei `public.logs` und `public.metrics_samples` (einschließlich des Alters der ältesten Zeile und eines Hinweises zur Vorschau über `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Quelldateien, die neuer als ihr Build-Output sind, nie gebaute Quelldateien sowie ein Daemon, der älter als der laufende Build ist |
| `webapp` | Ob die Konsole ausgeliefert wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine einzelne Meldung, die die Fehler des Tages dominiert; dominierende Wiederholungen ohne einzelne Hauptmeldung; doppelt gespeicherte Zeilen; ein Vorgang, der unbegrenzt wiederholt wird |
| `alerts` | Aktivierte Alert-Regeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Speichermesswerte eingehen |
| `project` | Die Konfiguration jedes registrierten Projekts, direkt aus der Datei statt über den Daemon gelesen |
| `auth` | Welche RPC-Methoden ohne Zugangsdaten antworten und ob der Daemon außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die selbst fehlgeschlagen ist, sodass eine Prüflücke niemals unbemerkt bleibt |

| Option | Wirkung |
| ------ | ------- |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |
| `--volumes-only` | Eingehängte Volumes bei Bedarf inspizieren (gruppiert nach Socket-Fingerprint, Gerät und Dateisystem-ID, mit Erkennung von `capacityVaries`) |
| `--compare-volumes <file>` | Aktuelle Beobachtungen eingehängter Volumes mit einem gespeicherten `--volumes-only`-JSON-Snapshot vergleichen |
| `--storage-job <file>` | Eine lokale `StorageJobPolicy`-JSON-Datei (`<= 128 KiB`, im Besitz des Aufrufers, ohne Links sowie Gruppen-/Welt-Schreibrechte; schließt `--compare-volumes` gegenseitig aus) gegen `OmnitronInfra.observeStorage()` prüfen, ohne Speicherplatz zu reservieren oder Schreibvorgänge zu verifizieren (`data.jobCoverage`, `writeVerified: false`, Befund `infra.storage-job` bei unvollständiger Abdeckung) |

Der Exit-Code ist `1`, sobald ein Befund den Schweregrad `error` aufweist; der Befehl eignet sich daher als CI-Gate.

**Was „keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht ausgeführt werden konnte, wird getrennt von einer Prüfung gemeldet, die lief und nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank zieht fünf Prüfungen mit sich und ein nicht antwortender Daemon sieben. Ohne diesen Abschnitt würden eine unbemerkte Prüflücke und ein sauberes Ergebnis identisch ausgegeben, obwohl sie für den Operator in entgegengesetzte Richtungen weisen.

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

`ok` bedeutet „es wurde nichts gefunden“; `complete` bedeutet „alles wurde geprüft“. Ein Gate, das nur `ok` auswertet, kann eine intakte Installation nicht von einer ungeprüften unterscheiden.

Befunde tragen eine stabile `id` – `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` und so weiter. Ein `skipped`-Eintrag nennt die ID, unter der seine Prüfung gemeldet hätte, oder `prefix.*`, wenn eine Prüfung mehrere meldet.

`project.config-unloadable` sollte man kennen, bevor man darauf stößt: Der Daemon verweigert den Start mit einer Konfiguration, die er nicht laden kann, statt ohne Apps zu starten. Dieser Befund entspricht also dem, was Ihnen ein fehlgeschlagenes `omnitron up` im Verzeichnis dieses Projekts gemeldet hätte. Die Prüfung liest die Dateien direkt, statt den Daemon zu fragen, da ein Daemon mit einer vor Stunden geladenen Konfiguration nicht wissen kann, ob die Datei seitdem bearbeitet wurde.

### `omnitron storage roots` {#omnitron-storage-roots}

Instanzlokale Dateisystem-Identitäten (`device` + `inode`) für optionale Batch-Reservierungen des Controller-Storage als Vorschau anzeigen oder speichern (vorbelegbar über `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` und `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Fügen Sie `--native` hinzu, um direkt den nativen lokalen Host anzusprechen. Auf einem verwalteten Master-Daemon mit konfigurierten virtuellen Roots aktivieren diese Roots zudem den [Reserveschutz für Controller-Metriken](./observability.md#virtual-host-reserve-protection). Siehe [Storage-Roots und Batch-Reservierungen](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefgehende Diagnose für eine App – bereitgestellte Services, Speicheraufschlüsselung, ausstehende Anfragen.

| Option | Wirkung |
| ------ | ------- |
| `--graph` | Live-DI-Abhängigkeitsgraphen statt Speicher/Services rendern |
| `--format <mermaid|dot|json>` | Graph-Format (Standard `mermaid`) |
| `--focus <token>` | Den Graphen auf ein Token + dessen Hülle einschränken |
| `--direction <ancestors|descendants|both>` | Richtung der Hülle (Standard `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls als Strings.

### `omnitron env <app>` {#omnitron-env-app}

Aufgelöste Umgebungsvariablen einer Anwendung anzeigen (nach Zusammenführung von Projekt-, Stack- und App-spezifischen Überschreibungen), wobei Secret-Werte standardmäßig unkenntlich gemacht werden. Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--reveal` | Secret-Werte im Klartext anzeigen (nur `admin`; ruft `OmnitronDaemon.revealEnv` auf und zeichnet einen Eintrag im Audit-Trail auf) |

## Remote-Daemons {#remote-daemons}

Verwenden Sie für lokale und entfernte Nodes dieselben [Rollen- und Prozessprüfungen](#check-a-running-node).

| Befehl | Wirkung |
| ------- | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Einen Remote-Node registrieren (Standardport `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remote-Nodes auflisten |
| `omnitron remote status <alias\|uuid> [--health]` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse nach Alias oder exakter registrierter Node-UUID inspizieren (`--health` übergeben, um den aktuellen Daemon-/App-Zustand mit begrenzten Fehlercodes einzuschließen) |

## Fleet-Operationen {#fleet-operations}

Über alle Remote-Nodes (und den lokalen Daemon) hinweg aggregieren.

| Befehl | Wirkung |
| ------- | ------- |
| `omnitron fleet status` | Status über die gesamte Fleet |
| `omnitron fleet health` | Zustand über die gesamte Fleet |
| `omnitron fleet metrics` | Aggregierte Metriken über die gesamte Fleet |
| `omnitron fleet list` | Fleet-Mitglieder mit Heartbeat-Aktualität und aktiven Placement-Hold-Revisionen auflisten |
| `omnitron fleet drain <member-id> [--apply]` | Einen Placement-Hold für einen exakten Endpunkt als Vorschau anzeigen (Standard) oder setzen; laufende Prozesse bleiben aktiv |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Einen Placement-Hold als Vorschau anzeigen oder aufheben, wenn das Mitglied einen aktuellen Heartbeat (`<= 30s`) und eine übereinstimmende Revision aufweist |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Einen Placement-Hold bei einem Offline-Mitglied als Vorschau anzeigen oder aufheben und es als offline markieren (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Einen zuvor veröffentlichten lokalen Static-Asset-Pool gegen festgepinnte Request- und Receipt-Bytes verifizieren |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Eine direkte Linux-System-Transition und eine gespeicherte Rollback-Boot-Vorschau beobachten, ohne Workloads zu stoppen |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Eine Linux-System-Transition steuern oder inspizieren (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` erfordert `--review <sha256>` vom akzeptierten `runtime update status --journal`-Receipt-Digest des Hosts, um eine unabhängig abgeschlossene Direktinstallation auf einem nicht versuchten Schema-5-Plan abzugleichen |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Eine unbestätigte direkte Linux-Vorbereitung über einen unabhängigen verifizierten Operator versiegeln, ohne einen Austausch zu starten |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | Eine einmalige Erneuerung einer versiegelten Startauswahl für einen erhaltenen Stack über einen unabhängigen Erneuerungs-Operator prüfen, einmal anwenden oder beobachten |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Eine ungelöste passive Receiver-Installation mithilfe eines unabhängigen installierten Inspektors abschließen oder inspizieren |
| `omnitron fleet rollout user-enrollment <file>` | Einen registrierten Linux-User-Manager schreibgeschützt inspizieren, bevor eine `userDeploymentPolicy` erstellt wird |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Ein geprüftes Linux-User-Manager-Operator-Archiv ohne Aktivierung platzieren oder inspizieren |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Einen registrierten Linux-User-Manager beobachten und einen Plan zur separaten Freigabe zurückgeben |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Einen geprüften User-Manager-Plan an seinen registrierten Empfänger ausliefern, ohne ihn anzuwenden |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Den exakt freigegebenen User-Manager-Befehl einmal ausführen (`execute`) oder beobachten (`observe`) |

Für ein registriertes Linux-System folgen Sie [Auslieferung und Transition](./cluster.md#linux-system-delivery).
Für Anwendungs-Assets siehe [Gateway-Staging und -Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader-Wahl) {#cluster-leader-election}

| Befehl | Wirkung |
| ------- | ------- |
| `omnitron cluster status` | Bestätigte Autorität, Grund, Lease-Aktualität, Epoche und empfängergeschützte Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Das aktuelle Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der Daemon-Konfiguration.

## Secrets (verschlüsselt im Ruhezustand) {#secrets-encrypted-at-rest}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron secret set <key>` | Ein Secret über eine verdeckte Terminaleingabe oder stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite stdin-Eingabe für die Automatisierung |
| `omnitron secret get <key>` | Ein entschlüsseltes Secret lesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte verborgen) |
| `omnitron secret delete <key>` | Ein Secret löschen |
| `omnitron secret sync-probe-netrc <name> --key <key>` | `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` innerhalb von `0700`) aus einem Vault-JSON-Secret `{ "user", "password" }` für [begrenzte JSON-RPC-Health-Checks](./infrastructure.md#bounded-jsonrpc-probes) atomar materialisieren oder rotieren |

`secret sync-probe-netrc` stellt eine Verbindung zum ausgewählten aktiven lokalen Controller her, führt einen Vault-Lesevorgang durch, validiert `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) sowie druckbare ASCII-Zugangsdaten-Tokens (wobei `"`, `#`, `\` und `:` in `user` abgelehnt werden), serialisiert gleichzeitige Schreibvorgänge über ein `0700`-Staging-Verzeichnis `.{name}.pending`, führt ein `fsync` auf der Datei und dem übergeordneten Verzeichnis aus und benennt `health.netrc` atomar an seinen Zielort um. Symlinks, Hardlinks, nicht verwaltete Dateien, falsche Berechtigungsmodi/UIDs oder eine Größe > 4096 Bytes werden abgelehnt; ein unterbrochener Schreibvorgang hinterlässt `.{name}.pending` und blockiert neue Synchronisierungen, bis der Betreiber das Beenden überprüft und das Staging bereinigt. Hängen Sie das übergeordnete Verzeichnis schreibgeschützt in den Container ein, anstatt die Datei direkt per Bind-Mount einzubinden.

Der Daemon speichert einen verschlüsselten Umschlag in seinem SQLite-State-Store; die frühere Datei `~/.omnitron/secrets.enc` dient als Legacy-Migrationsquelle. Ein laufender Daemon besitzt die Schreibhoheit über den Vault. Ein abgelehnter RPC-Schreibvorgang fällt niemals darauf zurück, dessen Dateien zu ändern.

Lassen Sie den Wert weg, um ihn ohne Echo in einem Terminal einzugeben, oder speisen Sie ihn aus einer sicheren Quelle über stdin ein. Die Eingabe ist auf 64 KiB begrenzt; ein abschließendes LF oder CRLF wird entfernt. Leere Eingaben sowie widersprüchliche Quellen aus Positionsargument und `--stdin` werden abgelehnt. Positionswerte bleiben kompatibel, geben jedoch eine Warnung aus, da Shell-Verlauf und Prozessargumente sie offenlegen können. `secret get` gibt den Wert absichtlich aus; verwenden Sie den Befehl nur, wenn diese Ausgabe beabsichtigt ist.

Bewahren Sie Referenzen in der Projektkonfiguration auf, zum Beispiel `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen schränken ein, welche Anwendung den Wert erhält. Platzieren Sie Zugangsdaten nicht in Quelldateien, Frontend-Bundles oder Befehlsargumenten. Die Verschlüsselung im Ruhezustand entbindet nicht von der Notwendigkeit, die Vault-Passphrase, State-Backups und das Host-Konto zu schützen.

Ein Remote-Deployment sendet die aufgelöste Konfiguration und Migrationsumgebung über den SSH-stdin-Kanal von Xec, anstatt Zugangsdaten in Befehlsargumente einzubetten. Das bestehende Deployment-Lease grenzt diese Operationen weiterhin ab. Die Node-Konfiguration wird in privaten Dateien (0600) materialisiert, sodass Anwendungen unabhängig vom Controller neu starten können; ein Administrator dieses Hosts kann sie lesen. Die Migrationsausgabe verwendet den gemeinsamen Diagnose-Redactor, dennoch müssen Anwendungen selbst vermeiden, Secret-Werte auszugeben. Fehlgeschlagene oder unterbrochene Migrationen werden nicht automatisch wiederholt: Prüfen Sie zunächst deren Ledger, bevor Sie entscheiden, ob Sie sie erneut ausführen.

## Deployment {#deployment}

### Projekt-Deployment — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` führt entweder eine registrierte einstufige Deployment-Pipeline (geprüft gegen `OMNITRON_DEPLOYMENT_TARGET` — siehe [Deployment-Beleg verifizieren](./releases.md#deployment-target)) oder einen nativen, geprüften Austausch durch ein unveränderliches Release aus:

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

Sie können ein gebautes Release auch direkt über `omnitron stack start <project> <stack> --release <id>` bereitstellen oder zurücksetzen. Die Rückkehr zu einem früheren Release nutzt denselben geprüften Workflow mit der vorherigen ID. Informationen zu einem lokalen Stack finden Sie unter [Einen lokalen Stack anheften](./releases.md#pin-a-local-stack).

`omnitron deploy app` und `omnitron rollback` sind beibehaltene Ablehnungsbefehle: Sie beenden sich mit einem Exit-Code ungleich null, ohne Anwendungen zu verändern, da ihr früherer Pfad pro App weder eine angeforderte Version installieren noch ein früheres Artefakt wiederherstellen konnte. Die entsprechenden RPC-Mutationen lehnen den Vorgang ebenfalls ab, bevor Änderungen an Datenbank oder Prozessen stattfinden.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Erstellen Sie ein Anwendungsartefakt, ohne es auszuliefern oder zu starten. Um ein Release mit Quell-Commits, Manifesten und Gates zu bauen, verwenden Sie `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Zeigt Tor-Hidden-Service-Onion-Adressen für jeden Tor-Container auf diesem Rechner an oder grenzt die Ausgabe auf ein einzelnes `[project]` und einen `[stack]` ein. Unterstützt das globale Flag `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Verwalten Sie Infrastruktur-Container (Postgres / Redis / MinIO / benutzerdefiniert), die gemäß `omnitronConfig.infrastructure` der jeweiligen App bereitgestellt werden.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron infra up` | Alle Infrastruktur-Services bereitstellen und starten |
| `omnitron infra down` | Container entfernen, die zur aktuellen Standalone-Konfiguration gehören, und deren Volumes beibehalten. Die veraltete Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host untersuchen oder einen registrierten Stack auflösen und seine lokalen Container oder Remote-Beobachtungen pro Node anzeigen. [Inventar lesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Protokolle für einen oder alle Infrastruktur-Services anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Mit `--stack` Migrationen über den registrierten Stack-Eigentümer (`OmnitronProject`) prüfen (`--dry-run`), ausführen (`--review` + `--request-id` nach dem Stoppen der Apps mit `--keep-infrastructure`) oder untersuchen (`--status`); fügen Sie `--release <id> --ledger <file>` für vorbereitete lokale Release-Migrationen mit programmspezifischen Ledgern hinzu. Ohne `--stack` in einem Standalone-Ökosystem werden die Workspace-Skripte `pnpm run migrate` in Abhängigkeitsreihenfolge ausgeführt. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Zugehörige Container unter Verwendung ihrer bestehenden Volumes neu erstellen. |

Direkte Infrastruktur-Mutationen erfordern eine Standalone-Installation. Verwenden Sie bei Projekten, die benannte Stacks deklarieren, den Projekt- und Stack-Lifecycle, um Container bereitzustellen oder zu entfernen. Ein registrierter Node erfordert eine Zulassung über das Cluster-Lifecycle-Protokoll. Direkte Container-Operationen überprüfen vor dem Entfernen die Eigentümerschaft und verwenden die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraphen offline validieren |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline show <id>` | Eine Definition und ihre aktuelle Revision untersuchen |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder ihre geprüfte Revision ersetzen, ohne gleichzeitige Änderungen zu überschreiben |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Eine stabile geprüfte Anfrage persistieren, ohne sie auszuführen |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Eine vorbereitete Anfrage einmalig beanspruchen und starten |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Einen geprüften Checkpoint fortsetzen, ohne bereits abgeschlossene Arbeit erneut auszuführen |
| `omnitron pipeline reconcile <runId>` | Remote-Startbelege untersuchen, ohne neue Arbeit zu versenden |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung übermitteln |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Schritte, Versuche, Status, Ergebnis pro Schritt (`· remote command <unconfirmed\|completed>`), Warnungen zu Remote-Arbeit bei `cancelling`/`cancelled`/`interrupted`-Läufen, aufbewahrte Ausgaben und optionale Verifizierung von Shell-Belegen untersuchen |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und auf die zugehörige Ausführung warten (warnt davor, Remote-Arbeit vor einem erneuten Versuch zu überprüfen; gibt `status` aus und warnt vor `unconfirmed`-Schritten; liest bei einer verlorenen oder fehlgeschlagenen RPC-Antwort `getRunStatus` und gibt `{ runId, outcome: 'unconfirmed', observedStatus }` mit Exit-Code `1` aus) |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine Quellcode-Substitutionen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe erzeugen bei Statusbefehlen einen Exit-Code ungleich null. Informationen zu Definitionen, Limits und Wiederherstellungsverhalten finden Sie unter [Xec-Automatisierung](./automation.md).

## Backups {#backups}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron backup create [database]` | Sichert eine einzelne Datenbank oder ohne Argument jede lokal bereitgestellte Stack-Datenbank |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Erfasst den aktuellen Objektinhalt eines Buckets |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Erfasst die Onion-Identität eines Stacks |
| `omnitron backup full` | Durchläuft Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Status auf diesem Host |
| `omnitron backup list` | Listet Backups mit ID, Stack, Ziel und Bucket auf |
| `omnitron backup restore <id>` | Stellt die Daten am aufgezeichneten Ursprung wieder her |
| `omnitron backup schedule <target> <cron>` | Plant ein Backup für eine Datenbank, alle Datenbanken (`all`) oder einen `full`-Durchlauf |
| `omnitron backup schedules` | Zeigt konfigurierte Zeitpläne, deren letztes Ergebnis und die nächste Ausführung an |
| `omnitron backup unschedule <target>` | Entfernt einen Zeitplan |

Um eine lokale Datenbank von einem wiederkehrenden `all`- oder `full`-Durchlauf auszunehmen, konfigurieren Sie einen
[Ausschluss geplanter Datenbanken](./configuration.md#scheduled-database-exclusions)
auf dem Daemon, der ihren Zeitplan besitzt. `omnitron backup schedules` kennzeichnet
Datenbanken, die nur für manuelle Backups verfügbar sind. Die JSON-Ausgabe enthält die geladenen
`scheduledDatabaseExclusions` sowie die `excludedDatabases` jedes Durchlaufs. Ein manuelles
`omnitron backup create catalog/dev/cache` erfasst die ausgewählte Datenbank weiterhin.

Verwenden Sie für Ressourcen-Backups das explizite Projekt und den expliziten Stack. Infrastruktur, die beibehalten wird,
während schreibende Anwendungsprozesse gestoppt sind, bleibt adressierbar. Der Daemon überprüft
die Container-Zugehörigkeit und verwendet dessen unveränderliche ID. Der Archivindex zeichnet
Projekt, Stack und Bucket auf; eine Wiederherstellung lehnt einen nicht verfügbaren Ursprung ab, anstatt
einen anderen Stack auszuwählen. Ältere Archive ohne Ursprungsmetadaten erfordern genau
ein geeignetes lokales Ziel. Ältere Objektarchive verweisen auf den Bucket `storage`.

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
und Fehlschläge. Er deckt bereitgestellte Ressourcen auf dem empfangenden Daemon ab;
er kontaktiert nicht automatisch entfernte Daemons. Das MinIO-Bucket-Inventar stammt
aus den im Stack deklarierten `buckets`. Eine explizite Artefakterfassung kann einen anderen
Bucket auf demselben bereitgestellten Dienst benennen.

Objektinhalte werden mit begrenzter Nebenläufigkeit durch die gemeinsame Backup-Pipeline gestreamt.
Jeder Vorgang besitzt ein privates Anmeldedatenverzeichnis; Anmeldedaten erscheinen nicht in
Host-Befehlsargumenten. Ein Snapshot wird erst nach der Übertragung und Archivvalidierung
veröffentlicht. Inventaränderungen während des Kopiervorgangs, nicht unterstützte Objektnamen und Namen,
die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehlschlag.

Diese Objektarchive bewahren die aktuellen Bytes, jedoch keine S3-Versionshistorie, Richtlinien,
Objektmetadaten oder Tags. Ein vollständiger Durchlauf ist kein atomarer Snapshot über mehrere Dienste hinweg.
Halten Sie schreibende Prozesse an, wenn Anwendungskonsistenz erforderlich ist. Eine Wiederherstellung überschreibt die
archivierten Schlüssel, lässt andere Schlüssel unberührt und erfordert einen vorhandenen Bucket. Wenn die Wiederherstellung
unterbrochen wird, gleichen Sie das Ziel ab, bevor Sie schreibende Prozesse wieder aufnehmen.

Datenbank-Dumps verwenden eine private Staging-Datei und eine einheitliche Frist für den lokalen Prozess,
die Komprimierung, Dateischreibvorgänge und die Veröffentlichung. Das Standard-Zeitbudget für Datenbankübertragungen beträgt
30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon, wie unter
[Datenbank-Backup-Richtlinie](./configuration.md#database-backup-policy) beschrieben. Das Ziel
wird exklusiv angelegt; eine vorhandene Datei wird niemals überschrieben. Dateiinhalte und
das übergeordnete Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Wenn Veröffentlichung
oder Indizierung nicht bestätigt werden können, bleibt ein vollständiges Ziel erhalten und der Fehler
nennt die Datei sowie die Unklarheit. Prüfen Sie diesen Pfad und den Backup-Index, bevor
Sie den Vorgang wiederholen.

Historische `.meta.json`-Einträge werden erst entfernt, nachdem der SQLite-Index dauerhaft
dieselbe Identität und dieselben Metadaten bestätigt hat. Ein Datenbankfehler, ein widersprüchlicher Eintrag oder
eine fehlgeschlagene Dateientfernung behält die Quelle für einen späteren Wiederholungsversuch bei. Dies schützt den Index;
es verifiziert nicht, dass ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, eine unvollständige Erfassung und ein leerer Erfassungsdurchlauf liefern einen CLI-Exit-Status
ungleich null. Änderungen an Wiederherstellungen und Zeitplänen erfordern eine positive Bestätigung.
Lesebefehle unterscheiden fehlende Diagnosedaten von einem leeren Index und zeigen weiterhin
nicht abgedeckte Stacks an, wenn keine Backups oder Zeitpläne existieren. Ein zuvor fehlgeschlagener
geplanter Durchlauf bleibt eine Warnung in einer ansonsten erfolgreichen Statusabfrage.

`omnitron backup schedules` meldet das effektive Übertragungsbudget für Datenbanken und
`databaseFreshness` (`source: 'postgres-index'`, wobei inventarisierte lokale
PostgreSQL-Datenbanken in `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded` und `unconfirmed` unterteilt werden, zuzüglich `unreachableStacks` und `inventoryIncomplete`,
die ebenfalls in `omnitron backup list` enthalten sind) neben
den Zeitplänen und ihren letzten Ergebnissen; `--json` gibt dieselben Diagnosedaten zurück.
Ein abgelaufenes Zeitbudget gilt als fehlgeschlagener Vorgang und niemals als erfolgreiches Teil-Backup.
PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und stoppen beim ersten SQL-Fehler.
Weder ein SQL-Fehler noch eine Zeitüberschreitung macht bereits auf das Ziel angewendete Anweisungen rückgängig:
Die Wiederherstellung erfolgt nicht als einzelne Transaktion. Halten Sie schreibende Prozesse gestoppt und
prüfen Sie das Ziel, bevor Sie entscheiden, ob Sie erneut wiederherstellen oder auf anderem Weg wiederherstellen.

Das Beenden eines lokalen Docker-Clients beweist nicht, dass der Befehl im Container
gestoppt wurde. Die Pipeline meldet eine ungeklärte Bereinigung, anstatt eine Beendigung zu behaupten.
Das Datenbank-Zeitbudget gilt für jeden PostgreSQL-Dump und jede Wiederherstellung auf diesem Daemon;
S3-Übertragungen und Tor-Archive haben separate Limits. Überschreibungen pro Datenbank und
eine verifizierte Beendigung von Exec-Aufrufen im Container sind nicht implementiert.

### Einen Vorgang prüfen und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle stellen den bestehenden
Vorgangsvertrag von `OmnitronBackups` bereit. Sie verwenden dieselben Quittungen wie der Controller;
es gibt keine separate CLI-Job-Registrierung.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollständige Backup- und Wiederherstellungsversuche auf. Mit einer vollständigen UUID
liest es diesen Versuch einschließlich seiner abgeschlossenen Historie. Die Prüfung erfolgt schreibgeschützt.
Abbruch und Abgleich erfordern Administratorrechte sowie exakt die Revision,
die geprüft wurde. Eine veraltete Revision schlägt fehl, ohne eine neuere abzurufen und
die Aktion zu wiederholen.

`reconcile` beobachtet dieselbe Ausführung; es wiederholt niemals einen Dump oder eine Wiederherstellung.
`cancel` fordert den Eigentümer auf, diesen Versuch zu stoppen, und wartet auf dessen zeitlich begrenzte Bestätigung.
Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass die gestoppte
Ausführung bestätigt wurde, nicht dass ein Archiv erstellt wurde. Ein unvollständiges oder unbekanntes
Ergebnis liefert einen Exit-Code ungleich null und `BACKUP_OUTCOME_UNCONFIRMED`, mit der vollständigen
Quittung im JSON-Fehler. Ein ungeprüfter Versuch behält seine Ressourcenbeanspruchung bei. Keiner der beiden Befehle stuft
ein unvollständiges Archiv hoch oder erfindet eine Container-ID, wenn deren Erstellung nicht bestätigt wurde.

In einem mit `982499fb` erstellten Backend trägt eine abgelaufene Datenbankübertragung den
Code `BACKUP_DEADLINE_EXCEEDED`. Lesen Sie dessen `state`, bevor Sie handeln. Eine `failed`-Quittung
bestätigt, dass die Ausführung beendet wurde. Eine `unknown`-Quittung bedeutet, dass die Frist
abgelaufen ist und die Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft die
Quittung mit der Daemon-Diagnose samt Übertragungsphase und Archiv-Byteanzahl.
Schlagen Sie bei früheren Builds den passenden geplanten Durchlauf oder Daemon-Fehler nach,
wenn eine Quittung nur `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup prüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Executor-Abgleich das
Ergebnis eines Datenbank-Backups nicht feststellen kann, kann ein Administrator mit `omnitron backup acknowledge`
ein neues Backup zulassen, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl speichert den authentifizierten Akteur, den Grund, den Zeitstempel und die geprüfte
Revision in der ursprünglichen Quittung. Ihr Status bleibt `unknown`; es gibt keinen
Abschlussnachweis und kein zertifiziertes Archiv. Vorhandene Archive und ungeklärte Staging-Dateien
bleiben unberührt. Die alte Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf
die Datenbank beanspruchen, während Wiederherstellung und andere Auswirkungen auf diese Ressource blockiert bleiben,
bis der native Abgleich bestätigt, dass die alte Ausführung gestoppt wurde oder nicht mehr vorhanden ist.
Der Controller lehnt eine Prüfung ab, solange er den Versuch noch besitzt oder eine
Runtime-Übergabe vorbereitet. `backup operations` zeigt geprüfte unbekannte Versuche weiterhin an.

Ein Exit-Status von null bestätigt nur, dass die Prüfung festgeschrieben wurde. Prüfen Sie nach einer unterbrochenen
Antwort die ursprüngliche Quittung, anstatt die Entscheidung mit einer
neueren Revision zu wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen.

Bei einem Controller vor diesem RPC verwendet `--offline` dasselbe Vorgangsjournal.
Dies erfordert, dass alle verwalteten Dienste über den normalen Lebenszyklus gestoppt wurden, einen
sauberen Shutdown des aufgezeichneten Eigentümers samt nativem Prozessnachweis sowie eine ausgewählte Runtime,
die die Backup-Prüfung unterstützt. Der Befehl stoppt Dienste **nicht** selbst. Bereiten Sie
vor diesem Weg das Wartungsfenster und das Rollback vor; der normale Online-Befehl
erfordert auf einem geeigneten Controller keinen Shutdown.

Sobald eine Prüfung aufgezeichnet ist, lehnen Runtime-Auswahl, Backend-Austausch und Wiederherstellung
einen Controller ab, der dessen Historie und Wiederherstellungseinschränkung nicht bewahren kann.
Ein Rollback muss ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der
Ausführungseigentümer zu ihren vorherigen Versionen zurückkehren. Dies ist eine Zulassungsentscheidung
und keine Reparatur der fehlenden Ausführungsquittung.

Zeitpläne bleiben über Daemon-Neustarts hinweg erhalten; sie laufen nicht, während der Daemon heruntergefahren ist.
Aktive Erfassung, Wiederherstellung und geplante Aufbewahrung blockieren die Backend-Übergabe. Die Vorbereitung
pausiert die Zulassung neuer Zeitpläne, und eine abgebrochene Übergabe aktiviert persistierte Zeitpläne wieder.

Omnitron 0.4.9 grenzt außerdem explizite `OmnitronBackups.deleteBackup`-Vorgänge
ab. Die Entfernung von Archiven erfolgt asynchron, sodass das Löschen großer Dateien weder
RPC noch Heartbeats blockiert. Wiederherstellung und Löschung desselben Archivs werden serialisiert; unabhängige
Archive bleiben unabhängig. Eine Löschung wird erst bestätigt, nachdem ihre Dateien und der
Indexeintrag entfernt wurden. Prüfen Sie im Fehlerfall die gemeldete ID vor einem erneuten Versuch:
Dateien können bereits fehlen, während der Index die unvollständige Bereinigung festhält.
Das Auflisten schließt diese Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Listet Kubernetes-Pods auf |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaliert ein Deployment |

## Nodes (Infrastrukturmaschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische oder virtuelle Maschinen für Flottenoperationen und Remote-Deployments. Anders als `remote daemons` sind Nodes SSH-Ziele, auf denen möglicherweise ein Daemon läuft oder auch nicht.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron node list` (Alias `ls`) | Registrierte Nodes und zuletzt beobachtete Konnektivität. `--json` gibt vollständige IDs in `data.nodes` zurück. |
| `omnitron node add ...` | Node registrieren (siehe Flags unten) |
| `omnitron node update <id> ...` | Node aktualisieren |
| `omnitron node remove <id>` (Alias `rm`) | Node entfernen |
| `omnitron node check [id]` | Konnektivitätsprüfung (alle Nodes, falls nicht angegeben) |
| `omnitron node ssh-keys` | Verfügbare SSH-Schlüssel aus `~/.ssh/` auflisten |
| `omnitron node reconcile <node>` | Historische unverifizierte Metriken inspizieren; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Testvorfall](./observability.md#alert-drill) von einem eingebundenen Worker in die Warteschlange stellen und verifizieren. Erfordert Administratorrechte. |

Verwenden Sie `omnitron --json node list` für die Flottenautomatisierung. Jeder Node enthält seine vollständige ID, Endpunkte, Runtime, Tags und den aktuellsten Status. Ein Null-Status bedeutet, dass der Controller noch keine Beobachtung hat. Derselbe Befehl funktioniert auch mit älteren Controllern.

Browser- und CLI-Tools, die rohe Node-Check-Ergebnisse interpretieren, können `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` sowie die Typen `OmnitronCheck` / `OmnitronFinding` aus `@omnitron-dev/omnitron/node-check` importieren. Dies klassifiziert jede Beobachtung als `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`, sodass SSH-Timeouts oder fehlerhafte Ausgaben niemals fälschlicherweise als `not-installed` oder `not-running` interpretiert werden.

Für die SSH-Schlüssel-Authentifizierung speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird für einen Inline-Schlüssel **Keep stored key** angezeigt. Das Ändern von Host, Port oder SSH-Konto eines Nodes erfordert eine explizite Auswahl der Zugangsdaten. Vorhandene Inline-Schlüssel werden beim Start in den Vault verschoben. Wenn der Vault nicht verfügbar ist, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten und der Controller meldet die ausstehende Migration.

`node reconcile` arbeitet schreibgeschützt, sofern nicht `--restore` angegeben wird. Es vergleicht aufbewahrte Quell-Samples anhand des ursprünglichen Zeitstempels, des Werts und der normalisierten Labels mit PostgreSQL. Übereinstimmende Samples werden wiederverwendet; fehlende Samples werden über die dauerhafte Speichertransaktion von Titan wiederhergestellt. Die Quelle akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` hat den Standardwert `1` und akzeptiert `1..2000`; eine Seite enthält höchstens 256 Einträge und 2 MiB. Die JSON-Ausgabe umfasst Zählwerte, unaufgelöste Quellzeilen und ein `continuation`-Objekt. Setzen Sie dessen Werte `after`, `through` und `epoch` mit `--after`, `--through` und `--epoch` fort. Nach einer fehlgeschlagenen Bestätigung versuchen Sie es erneut mit demselben Cursor. Das Wiederholen einer abgeschlossenen Reparatur erzeugt keine neuen Samples.

Die Quelle muss das Abgleichsprotokoll unterstützen. Ein älterer Node ohne unverifizierte Einträge antwortet als No-Op. Für einen älteren Node mit Lücken bereiten Sie ein kompatibles Update oder einen geprüften Wartungs-Worker vor; der Befehl führt keinen SSH-Code stillschweigend aus. Siehe [Historischer Abgleich](./cluster.md#reconcile-historical-metric-receipts).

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

Mit `--ssh-secret-stdin` zeigt ein interaktives Terminal eine maskierte Eingabeaufforderung an: **Enter** übermittelt das Passwort oder die Passphrase des Schlüssels, und **Ctrl+C** bricht ab, ohne den Node zu ändern. Eine Pipe wird bis zum EOF gelesen; ein abschließendes LF/CRLF wird entfernt, während Leerzeichen erhalten bleiben. Die Eingabe ist auf 64 KiB begrenzt. Secrets sind niemals Befehlszeilenargumente.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Bei `node update` gehört das Secret zur registrierten Authentifizierungsmethode des Nodes, sofern `--ssh-auth` diese nicht ausdrücklich ändert. Ein bestehender Node mit Schlüsselauthentifizierung erhält somit eine Schlüssel-Passphrase, ohne dass `--ssh-auth key` wiederholt werden muss.

## Webapp (Console-UI) {#webapp-console-ui}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron webapp build` | React- + Vite-Bundle bauen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt ausdrücklich den zu dieser Instanz gehörenden Container |
| `omnitron webapp stop` | Die Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Zustand des Containers und veröffentlichte Adresse auslesen |
| `omnitron webapp open` | Console öffnen und sie bei Bedarf vorübergehend starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 stellt einen einheitlichen Console-Lebenszyklus für CLI und Daemon bereit. Start verwendet den lokalen Administrator-Socket des aktiven Daemons sowie dessen konfigurierte Ports und Veröffentlichungsrichtlinie. Status und Stopp prüfen Docker unabhängig, sodass ein ausgefallenes Backend das Stoppen seiner Console nicht verhindert. Ein aktives, geprüftes Runtime-Update reserviert Console-Änderungen, bis dessen Quittung einen Endzustand erreicht. Diese lokalen Lebenszyklus-Operationen nutzen natives macOS-/Linux-Locking.

Alle fünf Befehle unterstützen das globale `--json`. Die Build-Ausgabe enthält `distPath` und `durationMs`; die Subprozess-Ausgabe des Builders wird erfasst. Start meldet die beobachteten Felder `running`, `healthy`, `port`, `url` und `autoStart`; Stopp meldet `stopped` und `autoStart`. Ein `autoStart`-Wert von null bedeutet, dass keine gespeicherte Daemon-Konfiguration zum Aktualisieren vorhanden war. Open wartet auf den System-Browser-Launcher und meldet `browserOpened` sowie ob die Console zuvor gestartet wurde.

Lebenszyklusfehler unterscheiden zwischen `outcome: "not-started"` (beispielsweise wenn der Daemon fehlt), `"unknown"` (die Container-Operation ist fehlgeschlagen und hat möglicherweise teilweise Änderungen vorgenommen) und `"applied"` (die Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt wie das Öffnen des Systembrowsers ist fehlgeschlagen). Ein „applied“-Ergebnis stellt kein Rollback dar. Prüfen Sie `omnitron --json webapp status`, bevor Sie es erneut versuchen.


## Wissensdatenbank (MCP) {#knowledge-base-mcp}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron kb mcp` | MCP-Stdio-Server für KI-Assistenten starten |
| `omnitron kb index [--full]` | Wissensdatenbank neu indizieren (`--watch` wird vom Parser in `v0.4.51` akzeptiert, führt aber eine einmalige Neuindizierung durch und beendet sich anschließend) |
| `omnitron kb status` | Zustand und Statistiken des KB-Index |
| `omnitron kb query <question>` | Eine Abfrage gegen die KB testen |

## Exit-Codes {#exit-codes}

| Code | Bedeutung |
| ---- | --------- |
| `0`  | Erfolg |
| `1`  | Allgemeiner Fehler (Daemon nicht erreichbar, Autorisierungs-/RPC-Fehler, Konfigurationsfehler, fehlgeschlagenes Gate oder Blocker) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, `migrate verify`-Prüfsummenabweichung, nicht verfügbares `OmnitronCluster` bei `cluster status` oder unvollständige Nachweise bei `stack diagnose` / `release status` |
| `130` | Durch `Ctrl+C` (`SIGINT`) unterbrochen |

In Kombination mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder Agenten-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — Ausgabe für beliebige skriptbasierte Prüfungen per Pipe an jq übergeben.
- **`omnitron logs my-app -f --grep error`** — Live-Verfolgung auf ein bestimmtes Muster eingrenzen.
- **`omnitron exec my-app users findById '"u_42"'`** — Beachten Sie den in Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — Das Prüfen bereits laufender Prozesse verhindert ein versehentliches doppeltes Starten.
- **`omnitron --json`** in Agenten-Workflows — Parsen Sie niemals die formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` erstellt und verifiziert Artefakte aus Projekt- und Runtime-Commits. Beim Aufruf von `omnitron release build <project> --issuer <node> --run-id <id>` wird `--run-id` vor dem Auflösen der Test-Baselines validiert (ungültige oder leere IDs schlagen sofort mit `outcome: 'not-started'` und Exit-Code `1` fehl). Siehe [Releases und Verifizierung](./releases.md) für Build-, Attestierungs-, Artifact-Store-Transfer- und Aufbewahrungsbefehle.

Verwenden Sie `omnitron release status <project>`, um aktuelle Stack-Zustände, Node-Erreichbarkeit und Anwendungszahlen neben ihren zuletzt protokollierten Deployments anzuzeigen. `--json` liefert dieselben Nachweise. Exit-Code `2` signalisiert eine unvollständige Antwort, einschließlich einer nicht gemeldeten aktuellen Release-Identität; dies darf nicht als „nichts bereitgestellt“ interpretiert werden. `release list` und `show` beschreiben Controller-Artefakte und den Audit-Verlauf, nicht jedoch eine Aussage darüber, dass diese Artefakte aktuell ausgeführt werden.

`omnitron release status <project> --inspect-installed` ergänzt eine explizite schreibgeschützte Inspektion der aufbewahrten Archive, des Bootstrap-Codes und des gemeldeten Framework-Builds jedes Stacks. Dabei werden weder Anwendungen neu gestartet noch deren Startnachweise verändert. Archiv-SHA-256 und Byte-Anzahl identifizieren jedes passende Katalog-Release; Änderungen, mehrdeutige Treffer und nicht verfügbare Node-Backends bleiben sichtbar. JSON legt diese Ergebnisse unter `installed` ab, getrennt von verifizierten Startquittungen und dem Audit-Verlauf. Ein übereinstimmender Bootstrap ist eine Teilprüfung, kein Beleg für den gesamten installierten oder geladenen Code. Die Operation steht Viewern zur Verfügung und ist durch Node-, Archiv- und Zeitlimits begrenzt.

## Zusätzliche Betriebsbefehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Konto-Tool des Projekts auf einem Remote-Stack aus. `--username` erstellt ein Konto und speichert das generierte Passwort im Vault; `--show` und `--census` prüfen es. `--remove` erfordert die Konto-ID. Das Projekt stellt sein Rollenmodell und die Tool-Implementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Fragt standardmäßig die Gateway-Wartungssperre direkt ab (wobei Transport-, Data-Channel-, Befehls- und JSON-Fehler unterschieden werden, ohne Container-Umgebungsvariablen auszulesen). `on --minutes 15` setzt eine zeitlich begrenzte Sperre und `off` hebt sie auf (wobei gestoppte Gateways von fehlgeschlagenen Container-Inspections getrennt werden). Übergeben Sie `--user-hold <hex>` zusammen mit `--json` (wobei `--minutes` nicht zulässig ist und strikt an das ausgewählte Remote-Release des Stacks sowie den registrierten Empfänger gebunden wird) für geprüfte User-Pair-Wartungsaktionen wie `review`, `hold`, `verify` und `release`. |
| `omnitron remote restart <alias> <app>` | Startet die angegebene Anwendung auf einem registrierten Remote-Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Konto auf. Identische Importe verwenden den unveränderlichen Katalogeintrag wieder. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` übermittelt den Plan, nachdem sich jeder Node qualifiziert hat. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Übermittlung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan (einschließlich `Selection revision at preflight <N>` / `preflightSelectionRevision`) und das Ergebnis jedes Servers. Verwenden Sie `--wait`, um den Vorgang zu verfolgen. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Gleicht ein ungesichertes Ergebnis mit den aktuellen Node-Nachweisen ab (verwenden Sie `--superseded-by`, wenn Sie gegen einen neueren versiegelten Commit abgleichen). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | Befehle für die registrierte Linux-Systemauslieferung, Empfänger-Aufnahme/-Abschluss, Vorbereitungsversiegelung, einmalige Revalidierung der Startauswahl und passive Stage-Fence-Wiederherstellung. Siehe [Linux-Systemauslieferung](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Befehle für schreibgeschützte Linux-User-Manager-Registrierung, Pair-Auslieferung, Plan-Bindung und einmalige Resident-Übergabe. Siehe [Linux-Systemauslieferung](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Bewahrt unveränderliche statische Asset-Pools über Releases hinweg auf einem Remote-Node oder lokal (`--local`) auf. Siehe [Unveränderliche statische Asset-Pools](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokaler Unix-Socket-Custodian-Workflow für die bilaterale Ed25519- + X25519-Genehmigung von Legacy-Infrastruktur-Bindings. Siehe [Beibehaltene Infrastruktur-Bindings](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Prüft lokal installierte Agent-Studio-Provider-CLIs und die Einsatzbereitschaft der Adapter. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Verbindet einen lokalen Subscription-Adapter mit einem Projekt-Workspace oder Planning Room. Siehe [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Erstellt und installiert Omnitron auf registrierten Nodes. Beginnen Sie mit `--dry-run`; `--keep` steuert die aufbewahrten Versionen. Ein unsauberer Working Tree erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Generiert ein Vault-Secret, ohne dessen Wert auszugeben. `--bytes` akzeptiert 16–1024 (Standard: 32); `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generiert ein zusammengehöriges RPC-Passwort und einen bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspiziert Dienste auf Remote-Hosts, ohne sie zu verändern. Optionale, wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel für Zugangsdaten werden abgewiesen. |
| `omnitron audit` | Listet Änderungen in der Control Plane auf, beginnend mit den neuesten. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Setzen Sie die Seitenausgabe mit `--before-id <entry-id>` fort; kombinieren Sie die beiden Cursor-Optionen nicht. `--limit` akzeptiert 1–500 (Standard: 50). |

Modi zur Kontobereinigung gehören zum jeweiligen Projekt-Tool: `--leftovers` führt eine
Bestandsaufnahme durch, `--leftovers rehearse` zeigt eine Vorschau der Entfernung in zurückgerollten Transaktionen,
und `--leftovers apply` fordert eine festgeschriebene Entfernung an. Prüfen Sie die Bestandsaufnahme und
die Projektrichtlinie, bevor Sie eine Bereinigung anwenden.

Fleet-Plan-Quittungen legen die `backupOperations` jedes Ziels offen. Die CLI und Console
zeigen deren IDs, Revisionen und Ressourcen an, bevor der Plan angewendet wird. Abgeschlossene
Archive bleiben verfügbar. Ein beendeter Versuch erfordert keinen Abbruch; geänderte oder
neue aktive Versuche erfordern eine erneute Prüfung. Ein automatisches Rollback besitzt keine Berechtigung,
Backups abzubrechen, die nach der Planung gestartet wurden.

## Fleet-Wiederherstellung und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` fordert den ausgewählten Node auf, eine
Bundle-Aktivierung anhand seiner Quittung wiederherzustellen. Verwenden Sie die Quittung, die durch den jeweiligen
Vorgang erzeugt wurde; die Wiederherstellung ist kein neues Release und kein Befehl zum Deployment beliebiger Dateien.

`omnitron infra ingress` verwaltet hosteigenen Ingress unabhängig von Anwendungs-Stacks.
Manifest-gesteuerte Operationen verwenden `expectedGeneration` für Compare-and-Swap-Prüfungen,
sodass ein veralteter Plan keinen neueren Eigentümerstatus überschreiben kann:

- `omnitron --json infra ingress configure <host.json>` — einmalige, unveränderliche Einrichtung des Host-Proxys
- `omnitron --json infra ingress status` — konfigurierte und beobachtete Generationen, `ownerRevisions` und `recoveryPending` auslesen
- `omnitron --json infra ingress check <manifest.json>` — schreibgeschützte Aufnahmeprüfung (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — unveränderliches Staging + echtes `nginx -t` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück)
- `omnitron --json infra ingress apply <manifest.json>` — atomare Symlink-Veröffentlichung + Loopback-Bestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — einen `(project, stack, app)`-Eigentümer entfernen
- `omnitron --json infra ingress restore <manifest.json>` — einen Eigentümer mithilfe von `fromGeneration`, `expectedGeneration` und `expectedOwnerRevision` zurücksetzen
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — eine initiale Legacy-Origin-Übergabe mit Sequenz 1 zurücksetzen, bevor ein weiterer Mandant beitritt
- `omnitron --json infra ingress recover` — ein unterbrochenes Veröffentlichungs- oder Takeover-Journal abgleichen

Siehe [Hosteigener öffentlicher Ingress](./infrastructure.md#host-owned-public-ingress) für Manifest-Schemas und Takeover-Voraussetzungen.

Behalten Sie für ein kontrolliertes Wartungsfenster die Domains, TLS-Einstellungen und
reservierten Ports des Eigentümers bei und verwenden Sie `[{ "path": "/", "deny": 503 }]` für die Locations jeder Route.
Führen Sie die Validierung und Anwendung durch, bevor Sie zugehörige Dienste oder statische Mounts ändern. HTTPS gibt
`503`, `Retry-After: 60` und `Cache-Control: no-store` zurück; andere Eigentümer behalten ihre
Routen. Bewahren Sie die vorherige Generation und die Wartungs-Eigentümerrevision für
`infra ingress restore` auf. Geben Sie den Datenverkehr erst frei, nachdem private Bereitschaftsprüfungen erfolgreich waren.
Die Wiederherstellung des Ingress ändert das Routing, nicht Anwendungsprozesse oder Daten. Der Wartungszustand
bleibt über Daemon-Neustarts hinweg bis zu einer expliziten Veröffentlichung oder Wiederherstellung bestehen.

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

Siehe [Console-Zugriff](./access.md) für Passworteingabe, Kontoseitenumbruch und atomare Rollenänderungen. Siehe [SSH-Workspace](./terminal.md) für unabhängig verifizierte Host-Pins, Sitzungseigentümerschaft und das Trennen mit `Ctrl+]`.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signiert die geprüfte Registrierung auf dem Offline-Inbetriebnahme-Host. Geben Sie `--key-file` und `--output` an, um die öffentliche signierte Registrierung zu schreiben. [Eigentümer-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effektive RPC-Berechtigungen vom laufenden Daemon |
| `omnitron access users` | Sicheres Kontoverzeichnis mit Fortsetzungs-Cursor |
| `omnitron access create` | Erstellt ein Konto mit einem Passwort, das über eine verdeckte Eingabeaufforderung oder stdin eingelesen wird |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Sitzungswiderruf |
| `omnitron access revoke` | Widerruft die Sitzungen eines Kontos |
| `omnitron node ssh-key` | Prüft einen Host-Fingerabdruck oder stuft ihn explizit als vertrauenswürdig ein |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Listet Sitzungen auf, die diesem Aufrufer gehören |
| `omnitron terminal close` | Schließt ein eigenes Terminal |

## Datei-Workspace {#file-workspace}

`omnitron files` nutzt denselben auditierten Dateidienst wie Console. Zu den Befehlen gehören `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden eine beobachtete `--version`. Für ein einzelnes Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner aus; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Siehe [Datei-Workspace](./files.md) für Flags, Beispiele, Eigentümerschaft, Grenzwerte und Wiederherstellung.

Die Stack-Stop/Status-JSON-Ausgabe enthält eine dauerhafte `stopOperation` mit Bestätigung pro Node.
Eine verlorene Antwort gilt als unbestätigt, und die CLI beendet sich mit einem Fehler, bis jeder erforderliche Node
den Stopp bestätigt hat. Siehe [Bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Wiederholungsversuche, bestehende Zuweisungs-Bindings und Upgrade-Voraussetzungen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — welche Aufgabe jede Komponente übernimmt
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich bewirken
- [Dienste-Referenz](./services-reference.md) — die RPC-Oberfläche, auf die jeder
  CLI-Befehl abzielt
- [Console](./console.md) — das GUI-Äquivalent
