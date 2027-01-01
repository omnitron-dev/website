---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Schlagen Sie Befehle nach Aufgabe nach, prüfen Sie, was eine Überprüfung autorisiert, und finden Sie den passenden Operator-Leitfaden."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "d7475a74676f2bf3"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist die zentrale Einzelbinärdatei. Verwaltungsbefehle nutzen Netron-RPC
über `~/.omnitron/daemon.sock`. Lokale Build-, Konfigurations- und Migrationsbefehle
werden im CLI-Prozess ausgeführt; Anwendungsmigrationen können ohne einen
laufenden Daemon ausgeführt werden.

Verwenden Sie `omnitron <group> <command> --help`, um die Optionen in Ihrer Installation zu prüfen. Diese Seite orientiert sich an der [Quellrevision im API-Index](../reference/api-index.mdx). Einige Befehle erfordern einen neueren Controller als den in einem veröffentlichten Paket.

## Einen laufenden Node prüfen {#check-a-running-node}

Beginnen Sie mit schreibgeschützten Prüfungen. Ersetzen Sie `edge` durch einen Namen aus der Liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Was Sie wissen möchten | Wo Sie nachsehen sollten |
| --- | --- |
| Welcher Code hat die Anfrage gesendet? | Die CLI-Version gehört zu dem Rechner, auf dem der Befehl ausgeführt wird, selbst bei einer Remote-Anfrage. |
| Wurde der gesamte Node aktualisiert? | Vergleichen Sie das Paket und den Git-Commit in jeder Backend-, Owner- und Guardian-Zeile. Eine Backend-Übergabe kann die anderen Rollen auf einem früheren Build belassen. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung und die Owner-Epoche, bevor Sie den Prozesszustand interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse haben. Vergrößern Sie Ihr Terminal und lesen Sie die eingerückten Prozesszeilen für deren Namen, Zustände und PIDs. Ein Gedankenstrich bedeutet, dass für diese Zeile keine PID angegeben wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` für eine Health- und Release-Bestätigung. Ein Online-Prozess kann immer noch auf eine Abhängigkeit warten. |

Ältere Peers können eine Version oder Kindprozesse auslassen. Behandeln Sie `not reported` als fehlenden Nachweis. Für die Automatisierung rufen Sie `omnitron --json remote status edge` auf und prüfen die zurückgegebenen Rollen und Anwendungsgenerationen.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage und geben Sie die Namen aus `omnitron stack list` ein. Dieser
Builder formatiert nur schreibgeschützte Befehle. Namen bleiben in Ihrem Browser.
Führen Sie den resultierenden Befehl selbst gegen den vorgesehenen Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie dann auf zwei fehlerfreie Beobachtungen
derselben Prozesse. Ändern Sie `reports` und `dev` in Ihr Projekt und Ihren Stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Zwischen den Beobachtungen kann ein Ersatz online gehen.
Die CLI prüft die Generation, die PID und den Neustart-Zähler jedes Prozesses zusammen
mit den Release-, Start- und Infrastrukturnachweisen. Eine Änderung der Identität
startet ein neues Beobachtungspaar. Ein Timeout lässt den Stack unberührt.

Wenn eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management),
bevor Sie sich für einen Start entscheiden. Vergleichen Sie bei einer Remote-Übertragung den Vorgang
mit dem [Deployment-Protokoll](#trace-a-deployment). Sie können auch
[denselben Bereich in der Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Env                              | Wirkung                                                |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Maschinenlesbares JSON; unterdrückt Spinner und Styling |
| `--version`                               | CLI-Version ausgeben                                   |
| `--help`                                  | Hilfe pro Befehl                                       |

Befehle, die `--json` unterstützen, geben ein `{ "ok": true, "data": ... }`-Ergebnis
auf stdout zurück; Fehler verwenden `{ "ok": false, "error": ... }` auf stderr. Die maschinelle Ausgabe
ist ein expliziter Aktionsvertrag. Nicht unterstützte Befehle lehnen das Flag **vor dem
Laden oder Ausführen ihrer Aktion** ab, mit Exit-Code `2`, Code
`JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"`; sie führen den Vorgang nicht erst aus
und beschweren sich danach über die Ausgabe. Dies gilt auch für
`OMNITRON_OUTPUT=json`, verschachtelte Befehle und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet
`JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Sein Vorgang könnte
abgeschlossen worden sein: Prüfen Sie den Zustand, bevor Sie es erneut versuchen. Endliche Befehle validieren ihre Ausgabe
und leeren stdout und stderr vor dem Beenden, sodass große Protokollexporte vollständig bleiben,
wenn sie über eine Pipe in einen anderen Prozess geleitet werden. Prüfen Sie sowohl das JSON-Ergebnis als auch den Exit-Status.

## Befehlsindex {#command-index}

| Gruppe | Befehle |
| ----- | -------- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Ersetzung** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokale Runtime-Updates** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **OS-Supervision** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **Controller-Builds & Releases** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Release-Zulassung** | `stack check-release <project> <stack> <id>` |
| **Entwicklungs-SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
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
| **Flotte** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux-Systemauslieferung](./cluster.md#linux-system-delivery), [Gateway-Staging](./releases.md#prepare-gateway) |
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

`omnitron topology refresh <project> [stack]` erfasst explizit Bootstrap-Abhängigkeitsdeklarationen
in einer privaten SQLite-Datenbank, ohne Anwendungen zu starten. Der Befehl erfordert Admin-Rechte,
verwendet begrenzte separate Leseprozesse und gibt Fehler pro Anwendung zurück, während
die letzten erfolgreichen Metadaten erhalten bleiben. Das Lesen des Graphen bleibt für Betrachter verfügbar.
Aktualisieren Sie nach Anwendungs- oder Abhängigkeits-Rebuilds; prüfen Sie Quell-/Erfassungszeiten und
Abdeckungswarnungen mit `project topology` oder `topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um die
Deklarationen eines vorbereiteten Kandidaten für einen unabhängig verwalteten lokalen Stack zu lesen.
Der Administrator kann sie erfassen, während das vorherige Release läuft. Siehe
[lokale Release-Vorbereitung](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` vergleicht die deklarierte
`capacity`-Richtlinie des Stacks mit konfigurierten, bereiten und geplanten Replikaten und
übernimmt optional geeignete Ergänzungen in den Topologie-Entwurf.

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte und beobachtete
Platzierung. `export` schreibt portables JSON; `draft <project> <stack> <file>` speichert einen
revisionsgeschützten Entwurf; `plan` validiert ihn; `apply <project> <stack> <plan-id>`
akzeptiert dieses Ziel. Die Annahme ändert weder die ausführbare Konfiguration noch führt sie eine
Migration aus. Siehe [Topologie-Überprüfung, Berechtigungen und Limits](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig `omnitron.migrations.ts`.
`--config` wählt eine Konfiguration aus; `--daemon` wählt explizit die
Daemon-Datenbank aus. `up --dry-run` zeigt eine Vorschau, `up --to NAME` wählt ein Präfix aus und
`down --steps N` setzt ein Suffix zurück. `verify` beendet mit 2, wenn die Integrität
unbekannt ist oder nicht übereinstimmt. Direkte `up`- und `down`-Befehle erfordern eine Standalone-Installation. Verwenden Sie für eine Schema-Änderung eines geclusterten Controllers den überprüften Backend-Schema-Workflow. Siehe [Migrationskonfiguration und Wiederherstellung](./migrations.md).

## Backend-Austausch {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon residente Ausführung unterstützt. `backend upgrade <sealed-dist> --check` validiert ein Kandidaten- und ein Rollback-Artefakt. Ohne `--check` ersetzt der Befehl nur ein Backend im Resident-Modus. `backend abort <checkpoint>` bricht die Vorbereitung vor der Stilllegung ab; `backend recover <checkpoint>` lehnt es ab, ein nicht zugehöriges aktives Backend zu verdrängen, kann jedoch einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde. Übergeben Sie `--check` (`omnitron --json backend recover <checkpoint> --check`) für eine schreibgeschützte Prüfung einer unterbrochenen Aktivierung, während die öffentliche Backend-API nicht verfügbar ist; `--check` überträgt niemals die Steuerung, schreibt keine Quittungen und startet kein Backend. Bei einer verwalteten macOS-Benutzerinstallation, deren wiederhergestellte vorbereitete Quelle ein Ready-Zertifikat veröffentlicht hat und anschließend unter einer `unconfirmed`-Sperre beendet wurde, führen Sie `omnitron --json backend recover --certified-source --check` aus, um den zertifizierten Datensatz zu prüfen, und `omnitron --json backend recover --certified-source --review <sha256>`, um die Fortsetzung derselben Release-Version zu autorisieren, ohne dies mit einem Checkpoint-Argument oder anderen Wiederherstellungs-Flags zu kombinieren. Die Übergabe von `--review` zusammen mit einem positionalen Checkpoint wird abgelehnt, damit eine Prüfung nicht versehentlich eine Wiederherstellung ausführt.

`omnitron backend install <sealed-runtime>` kopiert eine verifizierte Release-Version ohne Aktivierung in den permanenten Speicher. `omnitron backend installation --json` meldet deren Startauswahl sowie eine unvollständige Aktivierung. `omnitron backend select <sha256>` wählt eine installierte Release-Version nur dann aus, wenn das Backend und der Execution-Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dieser Befehl schreibt die Auswahl nach hergestellter Bereitschaft fest und bewahrt das Rollback auf. Der stabile Launcher befindet sich unter `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI und behält gleichzeitig den separaten Verwaltungs-Bootstrap für die Wiederherstellung bei. Wenn der Launcher nach einem früheren Update auf einer älteren Release-Version verblieben ist, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dadurch wird die ausgewählte installierte Runtime verifiziert und der Launcher unter der Installationssperre atomar aktualisiert. Es wird dabei kein anderes Backend ausgewählt und es werden keine Dienste oder Anwendungen neu gestartet; bei einer unvollständigen Aktivierung wird der Vorgang abgelehnt. Routinemäßige Hilfe- und Versionsaufrufe lesen die private Auswahl, ohne die vollständige Zulassungsprüfung des Backend-Artefakts zu wiederholen; Backend-Starts und -Übergänge verifizieren weiterhin die vollständige versiegelte Runtime.

Installieren Sie den Kandidaten, bevor Sie einen Owner-Neustart planen, und führen Sie dann dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check
```

Das Ergebnis benennt die aktuelle und die vorgeschlagene Release-Version sowie den Migrationsumfang; sein JSON meldet außerdem `directPairRestartProtocol: 1`, wenn ein direkter kalter A→C-Austausch unterstützt wird, sowie `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) für über einen User-Service-Controller verwaltete Apps, die vor einem Owner-Wechsel eine erneute Zustellung oder eine Quittungsprüfung benötigen. Sie können diese Prüfung ausführen, während Anwendungen online sind. Bei der Auswahl werden die Prüfungen unter der Installationssperre wiederholt, nachdem Backend und Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht seine vollständige SQLite-Migrationsregistrierung in beiden Release-Versionen. Controller, registrierte Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Registrierungen. Geänderte Worker-Migrationen erfordern einen separaten Datenübergang. Eine erfolgreiche Prüfung der Kaltauswahl belegt noch keine Live-Kompatibilität mit dem Owner. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Eine warme Backend-Prüfung erfordert `backendHandoffReviewProtocol: 1` auf dem Controller und dem Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften Controller, den Konfigurations-Digest und die exakten Backup-Versuche. Bei der Anwendung können nur diese zugehörigen Versuche über ihre Journal-Revisionen abgebrochen werden. Der Kandidat validiert vor der Stilllegung weiterhin den eingefrorenen Checkpoint; die Prüfung veröffentlicht kein Wiederherstellungszertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang. Ein eigenständiges Upgrade führt in diesem Befehl eine neue Zulassungsprüfung durch; ein separates `--check` ist eine Inspektion und keine dauerhafte Freigabe. Fleet- und local-sync-Pläne behalten ihre geprüfte Autorität über Aufrufe hinweg bei.

Für unterstützte unabhängige Dienste zeichnet `omnitron backend guardian prepare <sealed-runtime>` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan>` wendet diesen an oder setzt ihn fort, während der Execution-Owner und die Anwendungsprozesse erhalten bleiben. Die bestehende Backend-Release-Version wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank und speichert einen Plan für explizit geprüfte, kompatible Erweiterungen. `omnitron backend schema apply <plan>` wendet diesen unter der gemeinsamen Migrationssperre an oder setzt ihn fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie den exakten Datenbankverlauf. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder Rollback zwischen seinen beiden versiegelten Release-Versionen. Legacy-Brücken, geänderte Definitionen, fremde Datenbanken und lokale Node-Schemaübergänge werden abgelehnt.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine Kaltauswahl nach einer bereits angewendeten Master-Erweiterung zu. Dabei werden die private veröffentlichte Quittung, die ursprünglichen versiegelten Release-Versionen, die tatsächliche Datenbank und der vollständige Migrationsverlauf geprüft. Ein späterer Kandidat muss exakt denselben Master- und Node-Migrationsbaum aufweisen wie das Ziel des Plans. Der Befehl prüft lediglich die Datenbank; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Die eigentliche Auswahl erfordert weiterhin ein gestopptes Backend und einen gestoppten Owner. `--check` führt zudem die reguläre Infrastrukturprüfung durch und kann ablehnen, solange ein anderer Vorgang noch ungelöst ist.

Verwenden Sie die CLI des Kandidaten für `backend upgrade --check`. Sie prüft die deklarierten Lebenszyklusverträge des Owners vor dem Draining oder Delegieren; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, wenn das Backend diese meldet.

### Wiederherstellung nach einem Absturz des Execution-Owners {#recover-after-an-execution-owner-crash}

Ein unsauberer Beendigungsvorgang des Owners kann Anwendungsprozesse am Leben lassen. Ein neuer Owner kann deren native Prozess-Handles nicht übernehmen, und ein regulärer Start lehnt eine unsaubere Quittung desselben Boot-Vorgangs ab. Sichern Sie die Absturznachweise und bereiten Sie ein knotenspezifisches Draining und Rollback vor, bevor Sie überlebende Anwendungen stoppen.

Unter macOS mit launchd oder Linux mit systemd-Systemdiensten versiegelt `omnitron backend owner-reconcile prepare <worker-pids>` einen privaten Wiederherstellungsplan. Geben Sie jede aufgezeichnete PID von Anwendungen, Workern und Nachfolgeprozessen vor dem Absturz als kommagetrennte Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslebensdauern, den Host-Boot, konfigurierte Dienste, das Controller-Journal und die unsaubere Owner-Quittung. Linux zeichnet zudem die konfigurierten cgroups auf; macOS erfasst die launchd-Domain, die native Boot-Sitzung, beobachtete Nachfolgeprozesse und deren beibehaltene Prozessgruppen. Der Befehl schreibt ausschließlich private Plan-/Siegel-Datensätze; er öffnet kein SQLite, stoppt keine Dienste und sendet keine Signale an Anwendungen. Geänderte oder unversiegelte Legacy-Pläne erfordern eine neue Vorbereitung.

Nach dem separat genehmigten Draining verlangt `omnitron backend owner-reconcile acknowledge
<absolute-plan>`, dass die alten Owner-Identitäten beendet sind, beide konfigurierten Dienste gestoppt wurden, beobachtete Eigentümergruppen leer sind, jede aufgezeichnete Lebensdauer erloschen ist und keine Execution-Sockets mehr im Kernel vorhanden sind. Unbekannte oder unvollständige Beobachtungen sowie eine geänderte Konfiguration, ein geändertes Journal, eine geänderte Boot-Sitzung oder ein geänderter Plan führen zur Ablehnung der Wiederherstellung. Nur ein nachweislich verwaister Owner-Socket darf entfernt werden. Die ursprüngliche unsaubere Quittung wird archiviert; sie wird niemals verändert, um ein sauberes Herunterfahren vorzutäuschen.

Unter macOS deckt dieser Nachweis die übergebenen Identitäten, beobachtete Nachfolgeprozesse und beibehaltene Prozessgruppen ab. Gewöhnliche launchd-Benutzer verfügen über keine zu cgroups äquivalente Eingrenzung: Ein bereits abgekoppelter und neu untergeordneter Prozess, der in dieser Kohorte nie erfasst wurde, lässt sich nicht zuverlässig auffinden. Beziehen Sie unabhängig aufgezeichnete Nachfolgeprozesse ein und überprüfen Sie das Draining; werten Sie eine leere Suche nach Prozessnamen nicht als Nachweis. Die nativen Beobachtungen über `ps`, `launchctl`, `sysctl` und `lsof` müssen allesamt erfolgreich sein.

Die macOS-Boot-Grenze nutzt `kern.bootsessionuuid`, gemeinsam mit der Prüfung der Prozesslebensdauer. Historischer `kern.boottime`-Text kann driften, während derselbe Kernel weiterläuft; ein geänderter Zeitstempel beweist niemals einen Neustart. Eine unsaubere Legacy-Quittung erfordert auch dann einen expliziten Abgleich, wenn ihr Text abweicht. Ein neuer Plan bindet die aktuelle UUID und bewahrt gleichzeitig die vollständige Originalquittung samt ihrem Hash auf. Alte Pläne auf Basis von Boot-Zeit-Text müssen neu vorbereitet werden. Wirklich saubere Legacy-Quittungen bleiben für einen normalen Start berechtigt. Legacy- oder fehlerhafte Log-Writer-Identitäten bleiben unbestätigt, solange ihre PID lebt; Diagnosen erläutern die Unsicherheit, und die Wiederherstellung wird erst fortgesetzt, nachdem der native Prozessabbruch festgestellt wurde.

Ein kompatibler Ersatz-Owner verbraucht die Bestätigung einmalig unter einer Kernel-Sperre, bevor Anwendungen gestartet werden. Linux verwendet `flock`; macOS nutzt sein natives `lockf`. Node behält den gesperrten Dateideskriptor nach dem Beenden des Hilfsprogramms bei; der Prozesstod gibt ihn frei, ohne eine Sperrdatei zu löschen oder einer veralteten PID zu vertrauen. Ein dauerhafter Verbrauchsdatensatz verhindert zudem eine Wiederholung, falls die abschließende Veröffentlichung der Bestätigung fehlschlägt. Diese privaten Datensätze schützen vor versehentlichen Wettlaufsituationen und unterbrochener Wiederherstellung; sie sind keine Attestierung gegenüber einem anderen Prozess mit derselben Dateisystem-UID.

Ein fehlgeschlagener Start erfordert einen neuen Plan und neue native Nachweise. Eine ältere Runtime ohne diesen Wiederherstellungsvertrag kann erst dann wiederhergestellt werden, wenn ein Ersatz ein wirklich sauberes Herunterfahren abgeschlossen hat. Versprechen Sie kein bedingungsloses Rollback auf eine alte Binärdatei nach einem weiteren Owner-Absturz. Eine automatische Übernahme verwaister Prozesse ist nicht implementiert.

Siehe [Anforderungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` übernimmt die Verifizierung nativer Artefakte. `omnitron runtime update`
steuert einen geprüften Übergang der lokalen Supervision, der Console und der erfassten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Versiegelte Dateien, Links, Ausführungsbits und Host-Kompatibilität verifizieren, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Den verifizierten Kandidaten installieren und die aktuelle Installation, Stack-Auswahl, Infrastruktur sowie den Wiederherstellungsplan aufzeichnen |
| `omnitron runtime update apply <digest>` | Diesen exakten SHA-256-Plan erneut prüfen und einmalig anwenden |
| `omnitron runtime update status [digest]` | Die dauerhafte Quittung offline lesen. Die Angabe eines Digests prüft zusätzlich den installierten Kandidaten. |
| `omnitron runtime update reconcile <digest>` | Einen vollständig beobachteten, aktiv bedienenden Kandidaten akzeptieren, ohne einen Vorgang zu stoppen, zu starten oder erneut abzuspielen |
| `omnitron runtime update recover <digest>` | Eine unterbrochene Zulassung vor dem Herunterfahren freigeben oder die vorherige Installation nach einem Prozessübergang wiederherstellen und prüfen |
| `omnitron runtime update reserve <directory>` | Einen temporären Build-Workspace vor dem Build unter der lokalen Bereinigungssperre registrieren |
| `omnitron runtime update discard <directory>` | Einen registrierten temporären Build-Workspace freigeben und entfernen, sobald er nicht mehr benötigt wird |

Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update`
zeilengetrennte Fortschrittsereignisse auf stderr auszugeben. Bei unverändertem
Entwicklungsumfang in einem sauberen Omnitron-Checkout prüft `pnpm exec xec update local-auto --status`
die aktuelle Quittung, und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
zeigt eine Vorschau des nächsten qualifizierten Commits oder wendet ihn über `local-sync` an.

Um den Fortschritt während eines lokalen Updates zu verfolgen, führen Sie `omnitron runtime update status` aus.
Agents können `omnitron --json runtime update status --journal` verwenden,
um die Quittung selbst dann zu lesen, wenn der Daemon nicht läuft oder der Kandidat nicht verfügbar ist.
`receipt.phaseEnteredAt` zeichnet den ersten Zeitpunkt auf, zu dem der Updater die jeweilige Phase betreten hat.
Für einen verifizierten Pfad zu einer ausführbaren Datei fordern Sie `omnitron --json runtime update status <digest>` an.

Führen Sie Xec aus einem sauberen Omnitron-Checkout heraus aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Prüfen Sie den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Einschränkungen
für die Wiederherstellung, bevor Sie das Update anwenden. `pnpm exec xec update local-sync --review <digest>`
führt den Übergang durch und startet gegebenenfalls die aufgeführten Anwendungen neu. Prüfen Sie
nach einer unterbrochenen Antwort `pnpm exec xec update local-sync --status`; wiederholen Sie
keinen unsicheren Vorgang. Wenn der Kandidat bereits den geprüften Zustand bedient,
verwenden Sie `pnpm exec xec update local-sync --review <digest> --reconcile`.
Die Wiederherstellung erfolgt mit `pnpm exec xec update local-sync --review <digest> --rollback`.
Das Cache-Verzeichnis muss auf den aktuellen Benutzer beschränkt sein. Xec verwendet eine verifizierte
Runtime für denselben Commit und denselben nativen Node-Producer erneut; ein geänderter Checkout erfordert
eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es zudem den abgeschlossenen
lokalen Release-Build für genau diesen Commit, diese Plattform, diese Architektur und diese Node-Version.
Die Bytes werden vor der Verwendung lokal verifiziert, ohne einen weiteren Build, eine Archivkopie oder
eine CI-Anfrage. Ein ungültiges ausgewähltes Artefakt schlägt bei der Verifizierung fehl, anstatt stillschweigend
auf einen anderen Build zurückzufallen. Die Vorbereitung aktiviert die Runtime noch nicht.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen
Dateisystem-Nachweis ihres verifizierten Ziels bei. Bei der Wiederverwendung werden Identität, Berechtigungen,
Eigentümerschaft und Änderungszeit jedes Eintrags geprüft, ohne dieselben Inhalte erneut zu lesen. Eine geänderte Datei,
ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig; das Wiederherstellen der alten Bytes kann ihn nicht reaktivieren.
Ein neuer Prozess oder eine separate Kopie verifiziert unabhängig. Ein serialisierter Pfad und ein
SHA-256 berechtigen niemals dazu, die Verifizierung zu überspringen.

Das Packaging kopiert bis zu vier unabhängige Pakete gemeinsam. Die Installation schreibt
bis zu 16 reguläre Dateien gemeinsam auf den Datenträger, gefolgt von Verzeichnissen nach ihren untergeordneten Elementen. Jede
Phase wartet auf ihre zugelassenen I/O-Operationen, bevor ein Fehler zurückgegeben wird, und die Installation
wird erst nach erfolgreicher Verifizierung und Dauerhaftigkeit veröffentlicht. Diese Grenzen reduzieren
serielle Arbeit, ohne die Zulassung für Backup, Live-Zustand oder Rollback zu verändern.

In Omnitron-Repository-Builds, die `1ffcb13c` enthalten, gibt `local-stage` die
Installationsquittung zurück, sobald die versiegelte Runtime installiert ist. `local-sync`
gibt den vorbereiteten Plan zur Prüfung zurück. Ein separater Prozess gibt das temporäre
Build-Verzeichnis wieder frei. Behalten Sie bei der Prüfung der Bereinigung denselben Wert für `OMNITRON_DEV_CACHE` bei.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jeden registrierten
Workspace, den letzten Entfernungsversuch und etwaige Fehler einzusehen, oder
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`,
um nicht referenzierte installierte Runtimes unter
`$OMNITRON_HOME/runtime/releases/` zu prüfen und auszumustern (wobei die 5 neuesten Versionen, kürzlich
geänderte Verzeichnisbäume sowie aktive/Rollback-/Docker-Referenzen geschützt bleiben). Nach einer Unterbrechung führen Sie
`pnpm exec xec update local-cleanup` aus, um fortzufahren. Saubere lokale Commits verwenden einen
verifizierten eingefrorenen `node_modules`-Baum unter `.runtime-build.lock` erneut, und Speicherplatzprüfungen
für Builds erkennen macOS-Disk-Image-Backing-Volumes automatisch (erhöhen Sie die Untergrenze von 1/64
der Kapazität, begrenzt auf 1–8 GiB, über `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Zu den unterstützenden Xec-Update-Unterbefehlen gehören außerdem `xec update revalidate`,
`xec update reattest`, `xec update deploy` und `xec update host-auto`. Der Worker prüft vor dem Entfernen die
Verzeichnisidentität und die Build-Sperre. Die installierte Runtime und die Update-Quittung
bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung ist in Bezug auf laufende Arbeiten schreibgeschützt. Ihr Plan benennt genau
die lokal gehaltenen Backup-Versuche, die beim Anwenden des Updates abgebrochen werden dürfen. Wiederherstellungen,
unbekannte Ergebnisse und Vorgänge ohne bestätigte lokale Eigentümerschaft blockieren weiterhin
die Zulassung; sie werden niemals als erfolgreicher Abbruch gewertet.

Die Gesundheit der vorbereiteten Anwendung bleibt bis zur abschließenden Verifizierung die Mindestanforderung für die Akzeptanz.
Bei `apply` wird ein schlechterer Gesundheitszustand abgelehnt, bevor eine Zulassung oder Prozessänderung erfolgt;
der geprüfte Plan wird nicht durch eine schwächere Ausgangsbasis ersetzt. Eine reine Verbesserung
erhält den Digest. Andere Änderungen, einschließlich Anwendungsgeneration,
Konfiguration, Rollen und Infrastruktur, erfordern weiterhin die bestehenden Prüfungen.
Kaltstart-Infrastrukturvorschauen validieren beibehaltene Gateway-Generationen aus Projekt-Checkouts
und kennzeichnen Ablehnungen mit typisierten `issue`-Codes
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), sodass ein fehlerhafter oder nicht verifizierter Peer-Dienst
getrennt vom Gateway selbst gemeldet wird.
Dies macht eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe
[Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest bei. Beim Vergleich seiner
Neustart-Absicht werden lediglich `loadedAt`-Zeitstempel von Projekten ausgeschlossen, sodass das erneute Laden identischer
Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung,
Release-Auswahl sowie Owner-/Inventar-Identitäten bleiben gebunden.

Die abschließende Akzeptanz beobachtet Rollen, Anwendungen, Gesundheit, Source-Watches, beibehaltene
Startdefinitionen, die Console und native Container innerhalb einer gemeinsamen 15-Minuten-Frist.
Eine explizit ausstehende Start- oder Bereitschaftsbeobachtung kann sich innerhalb dieses
Zeitbudgets stabilisieren. Eine geänderte Absicht oder fremde Eigentümerschaft führt zur sofortigen Ablehnung. Ein verlorener Lesevorgang oder
eine abgelaufene Beobachtung zeichnet `recovery-required` auf, ohne einen
möglicherweise gesunden Kandidaten automatisch auszumustern. Prüfen Sie die Quittung und gleichen Sie den vollständigen
aktiven Zustand ab, oder fordern Sie eine Wiederherstellung an; keiner der beiden Vorgänge wiederholt einen unsicheren Start.

Eine mit `af43c7e3` gebaute CLI meldet das abgelaufene Zeitbudget in `details.timeoutMs`.
Wenn ein Subsystem eine ausstehende Beobachtung gemeldet hat, nennt `details.lastObservation`
dessen Phase, Grund und jede gemeldete PID. Derselbe Grund erscheint in
`receipt.error`, wenn Sie das Update offline prüfen. Eine `console`-Beobachtung
kann auf eine ausstehende Console-Veröffentlichung hinweisen. Eine `applications`-Beobachtung kann
die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Das Anwenden des geprüften Digests zeichnet zunächst `draining` auf. In Builds, die
`d52ccdde` enthalten, weist ein Plan mit `consolePublication` den neuen nginx-Container zu,
während die aktuelle Console und die Anwendungen noch aktiv bedienen. Seine native ID, der Port,
die Konfiguration und der gemountete Build müssen mit dem Plan übereinstimmen. Die Quittung hält in
`consoleAllocation.target` fest, wann die Zuweisung begonnen und abgeschlossen wurde. Sobald die alte
Console ihre Adresse freigibt, startet der Controller genau diesen Container und liest
seinen Build-Stempel über HTTP aus. Eine verlorene Docker-Antwort wird anhand der aufgezeichneten ID abgeglichen.

Auf einer macOS-Instanz mit `d52ccdde` kann launchd das Stoppen des Dienstes abschließen,
während sein ursprünglicher nginx-Container noch den Namen und Port der Console hält. In
diesem Fall meldet das Update `The canonical Console belongs to another
allocation` und hält den Anwendungsstart an. Derselbe Fehler kann bei diesem Build die Wiederherstellung
blockieren. Prüfen Sie die ursprüngliche ID in `plan.consolePublication.containerId`,
die Zuweisungsquittung und den über HTTP ausgelieferten Build, bevor Sie eine
vom Operator unterstützte Wiederherstellung planen. Bewahren Sie den bestehenden Container und seine Konfiguration auf,
bis die bedienende Identität festgestellt wurde.

Der mit `d1068168` gebaute Coordinator prüft nach dem überwachten Herunterfahren, welcher Container den
öffentlichen Namen hält. Er gibt den geprüften Vorgänger
anhand seiner vollständigen Docker-ID frei, bevor er den ausgewählten Controller startet. Falls Docker
die Antwort verliert, beobachtet die Wiederherstellung diese ID über dieselbe Ausmusterungsquittung. Ein
anderer Container unter dem öffentlichen Namen blockiert den Vorgang. Bei der erneuten Prüfung einer bereiten
Zuweisung bleibt der Zeitpunkt erhalten, zu dem sie erstmals bereit wurde.

Bei der Zulassung pausiert der Controller neue Backups und kann die im Plan aufgeführten unvollendeten
Versuche abbrechen. Ein bereits abgeschlossener Versuch wird beobachtet, ohne
ihn erneut abzuspielen. Der Controller
verlangt anschließend ein aktuelles Wiederherstellungszertifikat und eine unveränderte Neustart-Absicht,
bevor ein Prozess gestoppt wird. Ein neuer Backup-Versuch oder eine geänderte aktive Revision
erfordert eine neue Prüfung. Der bedienende Controller kündigt für diesen Zulassungsvertrag
`runtimeRestartAdmissionProtocol: 1` an.

Die Pause überdauert den Backend-Austausch: Der neue Controller liest dieselbe native
Update-Quittung, bevor er Zeitpläne wiederherstellt und Backup-Auswirkungen zulässt. Gespeicherte
Zeitpläne laufen weiter, nachdem `accepted`, `rolled-back` oder `aborted` persistiert wurde, selbst
wenn die CLI-Antwort verloren ging. Während des Haltens prüft ein einzelner bereichsbezogener Observer die
Quittung nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und schreibt die
Zeitpläne des Operators nicht um. `omnitron backup schedules` meldet die Pause; sein JSON-Feld
`admission` enthält den Update-Digest bzw. die Update-Phase oder den Grund `unconfirmed`, falls
der Nachweis fehlt oder ungültig ist.

Schlägt die Zulassung vor dem Herunterfahren fehl, hebt das Update seine eigene Pause auf und zeichnet
`aborted` auf; Anwendungen laufen ohne Rollback-Neustart weiter. Eine verlorene
Freigabebestätigung belässt `draining` in der Quittung. Die Wiederherstellung dieser Phase gibt nur
die Zulassung desselben Plans frei, ohne Anwendungen zu stoppen oder wiederherzustellen.
`omnitron backend status` meldet weiterhin alle Aktivitäten und Blocker für die Wiederherstellung.

Das Rollback-Backend muss ebenfalls einen geprüften Stack-Start unterstützen, es sei denn, jeder Stack
verfügt bereits über exakt die gespeicherte Prüfung zur Infrastrukturerhaltung. Die Installation eines neuen
Kandidaten fügt der vorherigen Runtime diese Fähigkeit nicht hinzu. Prüfen Sie bei einer älteren
Installation zunächst einen reinen Backend-Übergang mit
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Nachdem dieser Übergang geprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor.
Der reine Backend-Schritt bewahrt den Owner und die Anwendungen; der anschließende lokale
Plan deckt deren Neustart ab und behält das aktualisierte Backend für ein Owner-Rollback bei.
Siehe [Backend-Übergabe](./backend-handoff.md) für dessen Umfang und Wiederherstellungsvertrag.

Programmatische Verifizierer importieren `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` oder
`runtimeDigestRecord` aus `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` gibt eine `assertUnchanged()`-Prüfung für einen verifizierten
Dateisystem-Snapshot (`RuntimeArtifact`) zurück. Ein geänderter Snapshot macht den
Nachweis ungültig; er stellt keine dauerhafte Berechtigung zur Ausführung oder Aktivierung dar.

## Ein Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem verfolgten Vorgang ab. Eine abgeschlossene Übertragung bestätigt lediglich die Zustellung. Prüfen Sie den Start und den Zustand jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie die gepinnten Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Prüfung | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich der Umgebungswerte. Halten Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Wiederherstellungskopie verifizieren | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Knoten. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` nutzt den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erzeugt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Knoten gebunden ist. Der QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem gepinnten Verifier und der gepinnten Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie die Blocker, bevor Sie etwas stoppen. |

### Eine verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Prüfen Sie zunächst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich liest Belege aus. Eine fehlende Antwort allein gibt keine Auskunft darüber, ob der Empfänger bereits gehandelt hat.

- Für ein ausgewähltes Release **bestätigen Sie die laufenden Generationen** mit `omnitron stack confirm-start <project> <stack>`. Geben Sie die ursprünglichen Werte für `--release`, den `--manifest`-Digest und `--node-id` an. Dadurch werden die laufenden Anwendungen geprüft, ohne eine weitere Kopie zu starten.
- Für einen vollständigen Stopp **bestätigen Sie den ursprünglichen Vorgang** mit `omnitron stack confirm-stop <project> <stack>`. Gleichen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Bei einem unterbrochenen lokalen Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen, die nach dem Fehlschlagen einer Voraussetzung übersprungen wurden. Prüfen Sie die vorgeschlagene Liste, bevor Sie `--review` übergeben.

### Eine unterbrochene Installation prüfen {#inspect-an-interrupted-installation}

Verwenden Sie bei einer unterbrochenen passiven Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspektor. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und prüfen Sie die Host- und Neustartnachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder das lokale Gegenstück `omnitron service recover-stage-fence` verwenden.

`omnitron service recover-installation` prüft einen ausgefallenen Installer und dessen Lease. Ziehen Sie nur die geprüfte Lease auf der registrierten Instanz zurück. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie dessen Beleg zusammen mit dem Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt `omnitron.config.ts` automatisch im
aktuellen Arbeitsverzeichnis oder einem beliebigen übergeordneten Verzeichnis.

| Option | Auswirkung |
| --- | --- |
| `-c, --config <path>` | Expliziter Pfad zu `omnitron.config.ts` |
| `-p, --project <name>` | Ursprünglicher Projektname (Standard: automatische Erkennung aus dem CWD) |
| `-f, --foreground` | Daemon an das Terminal oder den Supervisor gebunden ausführen |
| `--no-infra` | Docker-Infrastrukturbereitstellung überspringen |
| `--no-watch` | Dateiüberwachung daemonweit deaktivieren |
| `--master` | Ersteinrichtung: als Master in einem Cluster konfigurieren |
| `--slave [host:port]` | Ersteinrichtung: als Slave konfigurieren; optionale Master-Adresse |
| `--webapp` / `--no-webapp` | Automatischen Start der Console-UI umschalten |

Der Start im Vordergrund übergibt die Steuerung an den Daemon-Lebenszyklus und nicht an den Exit-Handler der CLI. Der Prozess stellt nach der Initialisierung weiterhin RPC bereit; Titan übernimmt das Herunterfahren. Wenn der Daemon bereits läuft, meldet ein weiteres `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon — fährt jedes verwaltete Projekt, jeden Stack und jeden
Infrastruktur-Container dieser eigenständigen Installation geordnet herunter. Unterstützt das globale Flag
`--json` und beendet sich mit einem Exit-Code ungleich null, falls das Herunterfahren fehlschlägt oder der Daemon nicht erreichbar ist.

### `omnitron release preflight` {#omnitron-release-preflight}

Prüft die Verfügbarkeit von Build-Tools, die konfigurierte Builder-Kapazität, aktive und eingereihte
Jobs sowie die Unterstützung für die Veröffentlichung im gemeinsamen Store. Unterstützt `--json` für CI- oder
Pipeline-Gates.

### `omnitron release builds [project]` {#omnitron-release-builds}

Listet Build-Jobs des Controllers auf, optional eingeschränkt auf ein registriertes `[project]`.
Unterstützt `--json` für Agent- oder CI-Clients.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Liest einen einzelnen Build-Job anhand seiner ID aus, einschließlich seiner Gates, seines Fortschritts und des letzten Fehlers.
Übergeben Sie `--follow`, um Phasenübergänge zu verfolgen, bis der Job abgeschlossen ist; unterstützt
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Bricht einen eingereihten oder laufenden Build-Job anhand seiner ID ab, ohne Slots
anderer Projekte zu beeinträchtigen. Unterstützt `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Liest die Deployment-Zulassungsentscheidung für einen lokalen oder entfernten Stack mit
derselben schreibgeschützten Methode wie der Deployment-Dialog der Console aus. Unterstützt `--json` und
beendet sich bei Ablehnung mit einem Exit-Code ungleich null.

| Option | Auswirkung |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: einen Anwendungsneustart auf demselben Owner und mit beibehaltenen Containern prüfen |
| `--add-application <name>` | Zusammen mit `--infrastructure preserve`: das Hinzufügen einer unabhängigen Anwendung (ohne Startabhängigkeiten oder Migrationen) auf einem Empfänger prüfen, der `stoppedStackReconciliation` unterstützt |
| `--return-expansion <digest>` | Zusammen mit `--infrastructure preserve` und `--deployment-review`: die Rückkehr von einer Einzelanwendungs-Erweiterung prüfen |
| `--prepared <digest>` | Eine exakte vorbereitete Ersatzquelle erneut prüfen |
| `--recovery-release <id>` | Ein Rückkehr-Release prüfen, das für Schreibvorgänge auf dem migrierten Schema qualifiziert ist |
| `--recovery-run <uuid>` | Native Qualifizierungslauf-ID für das Wiederherstellungs-Release |
| `--recovery-probe <commit>` | Vollständiger Git-Commit der qualifizierten Anwendungs-Wiederherstellungs-Probe |
| `--first-write` | Überwachte Anwendungen und die Erstschreib-Zulassung für eine additive Migration prüfen |
| `--verify-run <uuid>` | Eine native geschlossene physische Kopie während der Erstschreib-Prüfung erneut einlesen |

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon über seinen Socket antwortet. Exit-Code `0` bedeutet erreichbar;
ein Wert ungleich null bedeutet, dass der Daemon gestoppt oder nicht erreichbar ist. Unterstützt `--json`.

### `omnitron kill` {#omnitron-kill}

Beendet den lokalen Daemon-Prozess zwangsweise, wenn `omnitron down` nicht reagiert. Führt
kein geordnetes Auslaufen von Anwendungen durch; prüfen Sie anschließend die laufenden Prozesse und die Belege des Owners.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im Resident-Modus
hält der Owner die Anwendungen am Laufen, während der unabhängige Guardian
das Backend überwacht. Im gekoppelten Modus besitzt der Daemon auch die Anwendungsprozesse, sodass sein
Ausfall diese unterbrechen kann. Betriebssystem-Überwachung und Anwendungsüberwachung haben
getrennte Zuständigkeiten.

| Befehl | Auswirkung |
| --- | --- |
| `omnitron service install` | Betriebssystem-Überwachung registrieren; der Resident-Modus erfordert ein gestopptes Backend und einen gestoppten Owner |
| `omnitron service install --prepare` | Unabhängige Owner-/Backend-Dienstdefinitionen vorbereiten, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vorbereiten |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Dienstkonto veröffentlicht seinen geprüften Überwachungsdatensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Installieren und Starten erfordern die exakte Prüfung. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Liest beide beibehaltenen Runtime-Vorschauen unter der dedizierten Linux-Dienstidentität aus. |
| `omnitron service system-transition <operation>` | Überwacht einen geprüften systemd-Paar-Übergang (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`); `--recovery-review` akzeptiert auch die SHA-256 einer vorhergehenden `prepared.json`, wenn ein inkompatibler abgelehnter Direct Operator ersetzt wird. |
| `omnitron service uninstall` | Den überwachten Daemon stoppen und den Dienst entfernen |
| `omnitron service status` | Ob das Betriebssystem den Dienst überwacht und welchen Status es meldet |

Bei der Vorbereitung werden standardmäßig beide Rollen auf die ausgewählte versiegelte Runtime gesetzt. `--owner-runtime`
wählt einen anderen bereits installierten, verifizierten Owner anhand seines vollständigen SHA-256 aus. Seine native
ausführbare Datei und die deklarierten Fähigkeiten müssen den Anforderungen des ausgewählten Backends genügen. Installieren Sie
nach dem geprüften Herunterfahren mit demselben Owner-Hash, dem ausgewählten Backend-Hash und demselben Service-Scope.
Wiederholen Sie `service install --prepare` im gestoppten Zustand, um verschiedene
installierte Rollen zu prüfen. Der gespeicherte Plan muss weiterhin zu derselben Instanz, demselben Ausführungsverzeichnis,
demselben Scope und denselben nativen Diensten gehören; seine validierte private Umgebung bleibt exakt erhalten,
einschließlich Secrets, die in der aktuellen Shell fehlen. Ungültige gespeicherte Datensätze
verweigern die Vorbereitung. Die Installation behält den strikten Rollenabgleich unter dem Runtime-Vorgangs-Lock bei
und erfordert gestoppte Prozesse sowie ruhende native Dienste; eine fehlende PID allein reicht nicht aus.
Sie stoppt keine Dienste, wählt keinen Fallback aus und aktualisiert die Fähigkeiten eines alten Owners nicht automatisch.
Reine Backend-Updates verwenden `backend upgrade` und behalten den aktuellen Owner bei.

| Plattform | Scope (`--scope user\|system`) | Was geschrieben wird |
| --- | --- | --- |
| macOS | `user` (Standard für Master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |
| Linux | `system` (Standard für Slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |

**Neustarts erfolgen ausschließlich nach Abstürzen**, sodass `up` und `down` ihre bisherige Bedeutung behalten.
Ein geordnetes `omnitron down` beendet sich mit 0 und bleibt gestoppt; ein
Absturz oder ein `SIGKILL` beendet sich abnormal und führt zu einem Neustart
(`KeepAlive={SuccessfulExit:false}` bei launchd, `Restart=on-failure`
bei systemd). Durch die Installation des Dienstes verlieren Sie `down` nicht.

Im gekoppelten Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die auch `omnitron up`
per Fork startet — ein einziger Daemon-Codepfad mit zwei Startern —, und dieser Einstiegspunkt
hält eine Single-Instance-PID-Sperre, sodass niemals beide gleichzeitig
binden können.

## Entwicklungs-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Quellanwendung
vor dem Start ihre bestehenden esbuild-Kontexte. Eine reparierte Paketinstallation
wird auch dann neu aufgelöst, wenn sich die Quelldateien der Anwendung nicht
geändert haben. CLI und RPC melden nur für bestätigte Online-Anwendungen Erfolg;
prüfen Sie einen fehlgeschlagenen oder laufenden Start, bevor Sie es erneut versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | Den pnpm-Hook und das Distributions-Lockfile des Consumer-Workspace vorbereiten |
| `omnitron sdk dev [checkout]` | Ein lokales SDK auswählen und überwachen; `--stack <name>` aktiviert die Aktualisierung überwachter lokaler Anwendungen; `--reuse-only <digest>` verwendet einen verifizierten Build ohne erneutes Bauen wieder |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Das SDK bauen, einen gestoppten lokalen Arbeitsbaum auf geprüfter Infrastruktur starten und die Überwachung fortsetzen. Fügen Sie `--no-watch` für einen einzelnen Durchlauf hinzu. |
| `omnitron sdk status [--stack <name>] [--explain]` | Importe verifizieren und die aktive Quelle anzeigen. Für einen Stack werden dessen SDK-Ausgaben und aktuelle Owner-Generationen mit den aufgezeichneten Aktualisierungsbelegen verglichen. `--explain` führt eine Offline-Diagnose der lokalen Registry-Metadaten, der Checkout-Revision/des Checkout-Trees, des Lockfiles/der Eingaben, der aufgelösten SDK-Versionen und von `previous.identity` (`device-changed-without-uuid`; neue macOS-Belege binden APFS-Volume-UUID + Inode) durch, ohne den Owner zu kontaktieren (`admission: "not-checked"`). Unterstützt das globale `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Einen neuen `preserve`-Start (oder eine auf deklarierte `staticCheckoutFiles` beschränkte Änderung) auf einem unveränderten akzeptierten Registry-SDK bestätigen, ohne andere Stacks zu berühren. Akzeptiert vollständige klein geschriebene SHA-1- (40 Hex) oder SHA-256- (64 Hex) Consumer-Commit-IDs passend zum Objektformat des Repositorys. |
| `omnitron sdk prepare [checkout] --check` | Prüfen, ob die nächste Entwicklungsauswahl einen Wiederherstellungs-Snapshot benötigt. Lassen Sie `--check` weg, um ihn aufzubewahren, während Consumer aktiv sind. |
| `omnitron sdk reconcile --stack <name> --check` | Einen aufgezeichneten SDK-Start gegen den Owner prüfen. Lassen Sie `--check` weg, um einen bestätigten Start abzuschließen. |
| `omnitron sdk adopt --stack <name> --check` | Bei gestoppten Consumern die aktuellen Dateien prüfen. `--review <digest>` akzeptiert den geprüften Zustand und behält den früheren unsicheren Versuch in der Historie. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Einen geprüften eingefrorenen Registry-SDK-Übergang mit expliziten Rollback-Artefakten wiederherstellen oder vorbereiten (überprüft vollständige SHA-1-/SHA-256-Consumer-Objekt-IDs; kann bei einem ersten Übergang ohne vorherigen SDK-Beleg genau einen committeten `@omnitron-dev/prism`-Patch für das Rollback unter `plan.before.rollbackPatch` aufbewahren; setzen Sie `OMNITRON_SDK_INSPECTION_PNPM` auf ein absolutes pnpm-Binary, wenn ein lokales Peer-Projekt geprüft wird, das eine andere pnpm-Version fixiert) |
| `omnitron sdk vendored` | Die committeten SDK-Archive wiederherstellen und deren Lockfile-Integrität, installierte Dateien sowie transitive Pakete verifizieren |
| `omnitron sdk recover [--stack <name>]` | Aufbewahrte SDK-Bytes und Abhängigkeits-Bindings ohne erneutes Bauen oder Installieren wiederherstellen |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl ist maschinenlokal.
Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl erstellt
keinen Hintergrund-Watcher. Lassen Sie diesen Befehl laufen oder starten Sie ihn nach dem Beenden erneut.

`recover` erfordert einen aufbewahrten Übergang mit verifizierter Dateieigentümerschaft
und gestoppten Quellanwendungen. Mit `--stack` wird zusätzlich der benannte lokale Stack geprüft.
Es verweigert das Überschreiben unabhängiger Änderungen oder Ausgaben, deren Eigentümerschaft
vor einem unterbrochenen Build oder einer unterbrochenen Installation nicht aufgezeichnet wurde.
Die Wiederherstellung stellt Bytes und Bindings wieder her; sie startet Anwendungen nicht neu
und bescheinigt nicht deren Betriebsbereitschaft. Prüfen Sie `sdk status` und den geprüften
Stack-Zustand, bevor Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 verifiziert `sdk status` außerdem die aktuellen Turbo-Build-Eingaben,
den nativen Node-Producer und die Ausgabe-Digests. Ein aktueller Build wird nur dann gemeldet,
wenn diese mit dem gespeicherten Build-Checkpoint übereinstimmen. Geänderte Quellen oder
Abhängigkeiten, ein unvollständiger Build oder ein älterer Checkpoint erfordern `sdk dev` für
einen erneuten Build; die Prüfung installiert, baut oder startet niemals Anwendungen neu.

Für einen Stack, auf dem eine bestätigte Registry-SDK-Installation läuft, verifiziert
`sdk status --stack` auch neue Anwendungsgenerationen, die durch eine Kette akzeptierter
`local-sync`-Runtime-Updates erzeugt wurden (unter Verwendung der schreibgeschützten
`registrySdk`-Basislinie, die von `runtime update prepare` angehängt wird, wenn ein verknüpfter
`registeredPath` auf seinen physischen `root` aufgelöst wird und die aktiven Generationen,
die Owner-ID, die aufbewahrte Stopp-ID sowie das Inventar über Prepare, Admit, Restore und
Accept hinweg übereinstimmen). `registrySdk` dient ausschließlich als Basisnachweis für
`sdk status --stack` — es verändert niemals Installationsbelege und autorisiert keine
SDK-Auswahl, Wiederherstellung, Abstimmung oder Migration und kann nicht durch einen
abgebrochenen Plan, ein Rollback, ein einfaches Stoppen/Starten, `preservationRenewal` oder
einen geänderten Checkout ausgestellt werden. Während der SDK-Aufbewahrung melden
Fortschrittszeilen abgeschlossene reguläre Dateien, symbolische Links und logische MiB
höstens einmal alle 2 Sekunden (sowie einmal bei `verify`).

Die SDK-Überwachung nutzt den Xec Loader zur Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; die Turbo-Eingaben entscheiden, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Eingaben in Turbo, einschließlich Generatoren und gemeinsam genutzter Konfiguration. Nicht unterstützte oder unbegrenzte Watch-Roots erzeugen einen expliziten Fehler. Atomare Speichervorgänge werden erkannt, Änderungen zusammengefasst und während eines Builds vorgenommene Bearbeitungen anschließend verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine Rebuild-Schleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein einzelnes Repository mit vielen benannten Stacks. Registrieren Sie das Repository
einmalig; Unterverzeichnis-Konfigurationen steuern Stacks zu diesem Owner bei. Siehe
[Projekte und Stacks](./projects.md) für Zusammensetzung und sichere Konsolidierung.

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron project add <name> <path>` | Ein Repository einmalig registrieren |
| `omnitron project configuration list <project>` | Zugehörige Konfigurationsquellen auflisten |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Jeden Quell-Stack importieren; optionales `--registration` bewahrt einen älteren Namespace |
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

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron stack list [-p project]` (Alias `stacks list`) | Alle Stacks über alle Projekte hinweg (filtern mit `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Einen neuen Stack erstellen (`-t, --type local\|remote\|cluster`, Standard `local`; `-a, --apps` kommagetrennte Namen oder `all`, Standard `all`) |
| `omnitron stack delete <project> <stack>` | Einen Stack löschen |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status pro App innerhalb des Stacks (und optionales Warten auf die Bestätigung eines Remote-Deployments) |
| `omnitron stack progress <project> [stack]` | Aktuellste Beobachtung einer Remote-Übertragung pro Stack, Node und App, einschließlich der Operations-ID und einer etwaigen Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Voraussetzungsprüfungen und geplante Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung von [erhaltenen Container-Beobachtungen](#revalidate-local) (`--checkout-restart` überbrückt ein früheres lokales Backend aus der Zeit vor der Wiederherstellung nach einem Checkout-Gateway-Neustart). Belässt Anwendungen im vorgefundenen gestoppten oder laufenden Zustand. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Administrator-Vorschau oder -Bestätigung eines [lokalen Gateway-Lua-Reloads](#reload-local-gateway) auf einem laufenden lokalen Working-Tree-Stack mit erhaltenen Containern (`--revalidate` prüft nach einem Docker-Neustart). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Eine lokale Gateway-Änderung nach einem Kaltstart prüfen, ohne Anwendungen zu starten.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Ein fehlendes Release aus dem konfigurierten Store abrufen, die Zielzulassung prüfen und Archive auf einem lokalen oder Remote-Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Den Stack starten. Ein explizit angegebenes Release wird zur dauerhaften lokalen Auswahl. Spätere Starts verwenden es wieder. Mit `--infrastructure preserve` wenden `--add-application` / `--return-expansion` eine Einzel-Anwendungs-Erweiterung an oder machen sie rückgängig. |
| `omnitron stack start <project> <stack> --working-tree` | Einen gestoppten lokalen Stack aus seinen registrierten Quelldateien starten und seine Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes bei einem bestätigten Cluster-Stopp fortsetzen. Teilweise oder unbestätigte Ergebnisse beenden mit einem Exit-Code ungleich null. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Jedes Ziel mit `--dry-run` prüfen. Standardmäßig werden Anwendungen und Container gestoppt, während Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um Anwendungen zu stoppen und dabei Container und Eigentümerschaft zu erhalten. Verwenden Sie für die Ausführung denselben Modus und denselben Digest. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details (Container, Ports) anzeigen |

Ein reiner Anwendungs-Wartungsstopp deaktiviert außerdem die automatische
Anwendungsfortsetzung und erhält das ausgewählte Release. Ein Neustart des
Backends oder Owners startet es nicht erneut; verwenden Sie ein explizites
`stack start`. Beide Stopp-Modi teilen sich dieselben Berechtigungen,
Prüfungen, Execution-Fences und Quittungen pro Node. Ein älterer Remote-Node,
der die Beibehaltung nicht bestätigen kann, blockiert die Vorbereitung, anstatt
einen destruktiven Fallback zu erhalten. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder gesund sind, sich aber ihre beobachtete
Generation geändert hat, kann ein Administrator die Nachweise auf dem laufenden
Backend prüfen. Dies erfordert einen registrierten lokalen Stack, der
Eigentümer seiner Infrastruktur ist, eine beibehaltene Zuweisung und eine
bestehende Startgenehmigung für den Erhaltungsmodus.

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

Zur Bestätigung übergeben Sie den exakten `data.digest` an
`omnitron stack revalidate sample dev --review <digest>`. Dadurch werden die
Container erneut inspiziert. Ein Ersatz-Container oder ein geänderter Owner,
eine geänderte Konfiguration oder eine geänderte Ingress-Bindung blockiert die
Bestätigung. Keiner der beiden Schritte startet Anwendungen, stellt Container
bereit, wählt ein Release aus oder führt Migrationen aus.

### Ein lokales Gateway-Lua-Modul neu laden {#reload-local-gateway}

Auf einem laufenden, eigenständig besessenen lokalen Working-Tree-Stack mit
einem erhaltenen Gateway-Container kann ein Administrator eine einzelne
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
`docker-entrypoint.sh`, `maintenance.html`, `lua`) und gibt
`operation: "reload"` (oder `"adopt"`, wenn ein zuvor bestätigter Reload nur
noch auf den Monitor-Abgleich wartet) zusammen mit einem 64-stelligen SHA-256-`digest`
zurück. Bestätigen Sie mit `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Der Reload testet die OpenResty-Konfiguration, zeichnet eine private
Absichtsquittung unter `~/.omnitron/gateway-reloads/<container-id>/checkout.json`
auf, sendet ein `HUP`-Signal, wartet auf Ersatz-Worker unter demselben
Master-Prozess und erneuert die gespeicherte Startgenehmigung nur dann, wenn
`launch` den Wert `renew` hat. Geht die RPC-Bestätigung während der
Bestätigung verloren, beendet sich die CLI mit einem Exit-Code ungleich null
und `outcome: "unknown"` und führt keinen automatischen Wiederholungsversuch
durch; inspizieren Sie den Stack und führen Sie die Vorschau erneut aus, bevor
Sie eine weitere Aktion einleiten.

Für einen deaktivierten lokalen Stack verwenden Sie `--retained-stop <uuid>` mit dem aktuellen abgeschlossenen `--keep-infrastructure`-Stopp (ein kalter Gateway-Stopp, bei dem kein aktiver Infrastruktur-Monitor läuft, setzt `coldGateway: true` in `stack stop --keep-infrastructure --dry-run` und erfordert eine unabhängige Bestandsbestätigung sowie ein explizites `--review <digest>`, wobei `retainedGatewaySha256` aufgezeichnet wird). `--revalidate` und `--retained-stop` schließen sich gegenseitig aus, und `--retained-stop` muss eine v4-UUID in Kleinbuchstaben sein. Prüfen Sie jede beibehaltene Container-ID, Startzeit und jeden Lua-Hash. Behalten Sie beim Hinzufügen von `--review <digest>` dieselben Commits und dieselbe Stopp-UUID bei. Vorschau und Bestätigung melden `savedStart: null` und `launch: "separate-review-required"`. Anwendungen bleiben gestoppt. Die Gateway-Quittung autorisiert weder ein SDK noch ein Backup oder eine Datenbankmigration.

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
Infrastrukturnachweise erneut. Er überspringt Provisionierung, Setup,
Migrationen, statische Uploads und Umgebungsbereitstellung; bei einer Abweichung
wird der Start verweigert. Eine Änderung der Runtime oder des Installationspfads
kann den früheren Digest ungültig machen und eine erneute Prüfung erfordern.

`stack stop --keep-infrastructure` wählt dauerhaft die Erhaltungsrichtlinie
aus. Ein normaler Start oder Autostart kann sie nicht stillschweigend durch
einen Abgleich (Reconciliation) ersetzen. Ein explizites
`--infrastructure reconcile` ist ein gesondert geprüfter Provisionierungs-,
Setup- und Migrationsvorgang. Siehe [Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership)
für die Zuständigkeitsabgrenzung.

Vor einem ersten Start oder nach der Änderung einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint in Console unter **Stacks → Diagnose**. Das JSON
enthält `checkedAt`, `durationMs`, `status`, strukturierte `checks` und
explizite `deferred`-Abdeckung. Exit-Code `0` bedeutet, dass die
Voraussetzungsprüfungen bestanden wurden, möglicherweise mit geplanter Erstellung
oder geplanten Downloads; `1` bedeutet, dass Blocker gefunden wurden; `2` bedeutet,
dass Nachweise unvollständig sind oder die Anfrage fehlgeschlagen ist. Eine
erfolgreiche Voraussetzungsprüfung bescheinigt weder Datenbankmigrationen noch
den Anwendungsstart. Es werden weder Provisionierung noch Migrationen
durchgeführt.

Lokale Docker-Prüfungen umfassen deklarierte Container-Eigentümerschaft,
Spezifikationsänderungen, Zustand (Health), Verfügbarkeit von Images und
benannten Volumes, Bind-Mounts und Host-Port-Konflikte. Prüfungen auf
Remote-Ziel-Hosts bleiben ausdrücklich unvollständig; `infra inspect` und
`node check` liefern ergänzende Nachweise. Die Projektkonfiguration ist die
geladene Konfiguration des Daemons; laden Sie sie nach dem Bearbeiten von
Projektkonfigurationsdateien neu.

### Einen gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was dadurch festgestellt wird |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portierbare Deployment-Deklarationen auf der qualifizierten Build-Maschine erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Öffentliche Host-Konfiguration und Unit-Digests für das Release und den Empfänger lesen. |
| `omnitron host-config attest <profile>` und `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration attestieren und eine kurzlebige passive Installation auf dem Linux-Empfänger autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Tickets des Empfängers installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Subadressen gegen ein Wallet anhand von gesalzenen Fingerprints prüfen, die über die Standardeingabe eingelesen werden. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Release und Empfänger eines gestoppten Stacks prüfen. Durch Übergabe des zurückgegebenen Digests an `--review` wird diese Platzierung aufgezeichnet (Starts werden mit `stack confirm-start --journal-run <ids...>` bestätigt). |

Eine Platzierungsentscheidung legt das Ziel fest. Überprüfen Sie nach dem Start den Runtime-Zustand und die Anwendungsdaten. [Release-Lebenszyklus](./releases.md)

## App-Lebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellcode-Überwachung für eine Anwendung. Verwenden Sie `omnitron watch status <app>`, um die Registrierung zu prüfen (gibt `Source build <state> · attempt <N> · accepted <N|none>` aus, sofern vorhanden), `omnitron watch suspend <app>`, um sie während des laufenden Prozesses anzuhalten, und `omnitron watch resume <app> <receipt>`, um diese Registrierung für zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren ein `[app]`-Argument. Ohne Angabe einer App
wirken sie auf **alle** verwalteten Apps.

`start`, `stop` und `restart` geben ausschließlich Text aus und lehnen `--json` sowie
`OMNITRON_OUTPUT=json` vor dem Start einer Aktion ab. Verwenden Sie `omnitron list --json`
für eine strukturierte Abfrage des resultierenden Anwendungsstatus.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron start [app]` | Startet eine benannte App über den laufenden Daemon. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Stoppt die ausgewählten Anwendungen. Übergeben Sie `--force`, um einen erzwungenen Stopp anzufordern. |
| `omnitron restart [app]` | Stopp + Start |
| `omnitron reload [app]` | Lädt überwachte Kindprozesse einer benannten Bootstrap-Anwendung sequenziell neu und bricht beim ersten Fehler eines Kindprozesses, bei einer Identitätsänderung oder nach einem 30-Sekunden-Health-Timeout ab. Klassische Anwendungen werden neu gestartet. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie `omnitron start project/test/api` oder `omnitron stop project/test/api`, um die Anfrage auf eine Prozessgruppe zu beschränken. Eine bestehende Anwendung verwendet ihre registrierte Startdefinition, auch nach dem Neuladen eines Projekts. Bei einem Kurznamen, den zwei Stacks gemeinsam nutzen, muss der Operator den vollständigen Namen auswählen. Fehlt ein registriertes Handle, akzeptieren Start und Neustart eine Deklaration aus dem passenden Projekt und Stack. Kann ein benannter Start den Daemon nicht erreichen, wird er mit einem Fehler beendet. Das Starten des Daemons mit `omnitron up` kann ebenfalls die konfigurierten Stacks starten. Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen. Diese Operationen erfordern einen reaktionsfähigen Daemon. Bestätigen Sie nach einer Meldung über einen nicht verfügbaren Daemon oder einem Verbindungsabbruch stets den beobachteten Anwendungsstatus mit `omnitron list --json`, anstatt blind einen erneuten Versuch zu starten. Verwenden Sie `omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen**
Anwendungsausschluss in einem aktivierten Stack. Ein späterer Stack-Start oder eine Boot-Wiederherstellung
kann diese Anwendung erneut starten. Verlassen Sie sich bei einem erfolgreichen Stopp-Beleg nicht darauf,
dass ein Port oder eine Workload-Identität für einen Ersatz verfügbar bleibt.
`stack stop` protokolliert eine dauerhafte Absicht für den **gesamten Stack**; es ist kein Ersatz
für den Ausschluss einer einzelnen Anwendung, während deren Geschwisterprozesse aktiv bleiben. Der
[Scoped-Owner-Vertrag](./backend-handoff.md#owner-compatibility) bietet die
zugrunde liegende Abgrenzung, aber der öffentliche Lebenszyklus pro Anwendung stellt diese
Garantie noch nicht bereit.

## Informationen {#information}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, danach eine pro Topologieprozess |
| `omnitron status` | Daemon-weite Übersicht (Apps, Uptime, Leader, Infra) |
| `omnitron config [--json]` | Gibt die aufgelöste Ecosystem-Konfiguration aus |
| `omnitron init [--force]` | Schreibt eine Starter-Konfiguration in das aktuelle Verzeichnis. Das Überschreiben einer bestehenden Konfiguration erfordert eine Bestätigung oder explizites `--force`. |
| `omnitron init --existing --check` | Zeigt eine Vorschau der Framework-Deklarationen und Konfiguration für ein bestehendes Paket oder einen bestehenden Workspace. |
| `omnitron init --existing` | Schreibt eine leere Anwendungs- und Stack-Konfiguration für die Registrierung. |

Das Abbrechen der Überschreibungsabfrage mit Strg+C bewahrt die bestehende Konfiguration und beendet den Vorgang mit Status `130`. Nicht-interaktives Ersetzen erfordert `--force`. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Fähigkeiten für einen neuen [Projekt-Starter](./projects.md#choose-a-project) aus. Folgen Sie für bestehende Workspaces der [Registrierungsanleitung](./projects.md#bring-an-existing-project).

**Kindzeilen von `omnitron list` lesen.** Jede eingerückte Zeile ist
ein Eintrag der Prozesstopologie der App, und zwei ihrer Spalten sagen
etwas aus, das eine einzelne Zahl nicht ausdrücken kann.

Ein Pool-Eintrag — ein Eintrag, der `instances > 1` deklariert — führt mehrere
Prozesse aus und die Zeile gibt eine ihrer PIDs aus, daher zeigt sie auch
die aktive Worker-Anzahl an: `transform (worker) ×2`. Weicht diese Anzahl
von der in der Topologie deklarierten ab, wird sie als `×1/2` in
Gelb dargestellt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` und nicht `0`, wenn die Neustarts dieser Zeile nicht gezählt werden.
Der Supervisor führt einen Neustartzähler pro Kindprozess, und ein Pool ist kein
Supervisor-Kindprozess, daher lautet die ehrliche Antwort für eine Pool-Zeile, dass sie
nicht erfasst wird. `0` würde dazu führen, dass „nie neu gestartet“ und „nicht gezählt“
identisch aussähen.

`UPTIME` ist die Laufzeit des Prozesses, dessen PID die Zeile ausgibt —
nicht die der App. Ein Kindprozess, der vor einer Stunde unter einer App neu gestartet wurde, die
seit einer Woche läuft, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl verwendet dieselben begrenzten Kollektoren wie Console **System**. Ein benannter Node wird über das authentifizierte Mesh abgefragt. Das JSON enthält das Ziel, den Erfassungszeitpunkt, die Vollständigkeit und den vollständigen Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Kollektoren. Exit-Code 1 weist auf einen nicht verfügbaren, veralteten oder unvollständigen Messwert bzw. eine zu weit vorausgehende Host-Uhr hin. Das JSON enthält dennoch alle erfolgreichen Messungen.

Ein Stack-Start gibt sein Ergebnis ebenfalls als JSON aus. `outcome: "confirmed"` erfordert einen laufenden Stack, dass jede gemeldete Anwendung online ist und keine Infrastruktur oder Nodes fehlen. Eine Teilantwort enthält die betroffenen Ressourcen und setzt Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Monitoring {#monitoring}

Der residente Modus nutzt unabhängige Owner- und Backend-Guardian-Dienste. Siehe [Backend-Ersetzung](./backend-handoff.md#independent-os-supervision) für Vorbereitung, Absturzwiederherstellung, Systembereich und Grenzen bei Owner-Ausfällen.

### `omnitron logs [app]` {#omnitron-logs-app}

Logs live verfolgen. Lassen Sie `[app]` weg, um das eigene Log des Daemons zu lesen.

| Option | Wirkung |
| ------ | ------ |
| `-f, --follow` | Neue Einträge streamen |
| `-n, --lines <N>` | Die letzten N Einträge anzeigen (Standard `50`) |
| `-l, --level <lvl>` | Ein minimaler Schweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsdefiniertes Level für eine exakte Übereinstimmung. |
| `-g, --grep <pattern>` | Nach regulärem Ausdruck in der Nachricht filtern |
| `--file` | Aus Logdateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--node <name-or-id>` | Replizierte Einträge von einem registrierten Remote-Node lesen; fällt niemals auf lokale Dateien zurück |

Verwenden Sie für Produktionsdiagnosen das vollständige Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet
denselben `OmnitronLogs.streamLogs`-Vertrag wie Console. `--node` und `--file`
schließen sich gegenseitig aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe erfasst
Quelle und Node; ein leeres Ergebnis belegt nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Interaktives Terminal-Dashboard mit Live-Status pro Prozess, CPU, RSS-Speicher
und Neustartzählern. Drücken Sie `q` zum Beenden; lehnt `--json` ab.

### `omnitron health [app]` {#omnitron-health-app}

Zusammengesetzter Daemon- und Anwendungs-Health-Bericht aus `titan-health`-Indikatoren.
Lassen Sie `[app]` für die vollständige Daemon-Zusammenfassung weg; unterstützt `--json` und beendet sich mit einem Exit-Code ungleich null,
wenn der Gesamtstatus beeinträchtigt (degraded) oder fehlerhaft (unhealthy) ist.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Momentaufnahme von aktuellem CPU-Verbrauch, Speicher, Latenz, RPC-Zählern und Bestätigung der Metrikspeicherung
(`storage.status`). Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--local-postgres-waits` | Untersucht aggregierte Wartezeiten, Tabellenzähler, `databaseBytes` der gesamten Datenbank, Relationsgrößen (`metrics_samples`, `logs`, `sync_ingested`) sowie Indexgrößen/-scans von `metrics_samples` anhand des lokalen Control-Plane-PostgreSQL-Profils |

### `omnitron telemetry reset` {#telemetry-reset}

Administratoren können Metriken und Betriebslogs getrennt in der CLI oder Console zurücksetzen.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratoren können die Größe des ausgewählten Verlaufs mit `--dry-run` (Standardeinstellung) vorab prüfen. `--scope` akzeptiert `metrics`, `logs` oder `both`. `--review` und `--receipt` erfordern eine v4-UUID in Kleinbuchstaben und können weder miteinander noch mit `--dry-run` kombiniert werden; doppelte `--scope`-, `--review`- oder `--receipt`-Flags sowie überschüssige Positionsargumente werden abgelehnt. Ein Zurücksetzen löscht diesen Verlauf dauerhaft für alle Anwendungen in der PostgreSQL-Datenbank des Controllers (`public.metrics_samples` und/oder `public.logs`), einschließlich synchronisierter Kopien. Audit-Datensätze, Sync-Belege, Logdateien, Backups und Remote-Datenbanken bleiben erhalten. Bereits eingereihte oder neue Einträge können nach dem Zurücksetzen erscheinen.

Bestätigen Sie einmalig mit `--review <uuid>` in derselben Sitzung und demselben Scope innerhalb von zwei Minuten. Validierungsfehler vor dem Start melden `outcome: "not-started"`. Geht die Bestätigungsantwort verloren, beendet sich die CLI mit Status `1` und gibt `{ scope, outcome: "unknown", receiptCommand }` zurück; prüfen Sie `--receipt <uuid>` mit demselben Scope, anstatt das Zurücksetzen zu wiederholen.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft den von der Anwendung gemeldeten Zustand, die deklarierte Bereitschaft sowie die HTTP/TCP-Verfügbarkeit.
Ein laufender Prozess oder HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne
App-Namen werden jede lokale Anwendung und die deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl
der menschenlesbare als auch der JSON-Modus werden mit Status 1 beendet, wenn eine Prüfung beeinträchtigt oder fehlerhaft ist;
die JSON-Ausgabe behält die einzelnen Prüfungen und ihre Gründe bei.

### `omnitron discover` {#omnitron-discover}

Durchsucht lokale Docker-Container und registrierte SSH-Hosts über
`OmnitronDiscovery.scanAll`, um von Omnitron verwaltete Prozesse und Container zu erkennen,
die noch nicht in der Registry erfasst sind. Nützlich bei der Übernahme einer bestehenden Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Passt die Größe eines deklarierten Prozess-Pools in einer laufenden Bootstrap-Anwendung an. Der Prozessname
ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht skaliert werden.
Die Anzahl muss eine positive sichere Ganzzahl (Safe Integer) sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinen
konfigurierten `maxInstances` (die deklarierte Größe, wenn kein Maximum konfiguriert ist).
Ein automatischer Pool behält seine deklarierte Anfangsgröße als Minimum bei und verwendet sein
konfiguriertes Maximum oder das Vierfache seiner Anfangsgröße, falls kein Maximum angegeben ist.

Dies ändert die Runtime-Zugehörigkeit bis zum Neustart. Die Anwendungskonfiguration wird dadurch nicht
umgeschrieben; ein Neustart stellt die deklarierte Größe wieder her, und die automatische Skalierung bleibt
aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agenten gibt
`omnitron --json scale <app> <count> --process <name>` die Anfrage,
die Beobachtung und `lifetime: "until-restart"` zurück. Läuft eine abgesetzte Anfrage in ein Timeout oder
ist ihr Ergebnis unbekannt, prüfen Sie diesen Pool, bevor Sie einen erneuten Versuch starten.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab,
ohne die Anwendung zu verändern. Ein alleiniges Aktualisieren des Backends fügt einem laufenden Owner diese
Fähigkeit nicht hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein Durchlauf über die gesamte Installation, der Probleme mitsamt den
Belegen zu ihrer Identifizierung sowie dem jeweiligen Korrekturbefehl meldet.

Der Befehl liest die Datenbank direkt statt über den Daemon, da ein
Daemon, dessen Schema verloren gegangen ist, RPCs weiterhin problemlos
beantwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus dem
er stammt, sodass diese Tabelle derselben Liste wie die Ausgabe entspricht:

| Bereich | Was geprüft wird |
| ---- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell, ob er kürzlich neu gestartet wurde und ob er Metriken aggregiert |
| `app` | Verwaltete Apps und ihre Subprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie antworten |
| `disk` | Freier Speicherplatz auf dem Instanz-Dateisystem sowie Linux-RAID- oder NVMe-Zustand. [Speicherwarnung untersuchen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, Aktualität ihrer nativen Probes (`infra.health-probe`), Speicher-/MinIO-Kapazitätsreserven (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), ihre veröffentlichten Ports sowie vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen sowie Tabellengröße/-Bloat auf `public.logs` und `public.metrics_samples` (einschließlich Alter des ältesten Datensatzes und Hinweis zur Vorschau mit `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Quelldateien, die neuer als ihr Build-Output sind, noch nie gebaute Quellen und ein Daemon, der älter ist als der Build, den er ausführt |
| `webapp` | Ob die Console ausgeliefert wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine einzelne Meldung, die die Fehler des Tages dominiert; dominierende Wiederholungen, ohne dass eine einzelne Meldung überwiegt; doppelt gespeicherte Zeilen; ein Vorgang, der ohne Limit wiederholt wird |
| `alerts` | Aktivierte Alert-Regeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Speicher-Messwerte eintreffen |
| `project` | Die Konfiguration jedes registrierten Projekts, direkt aus der Datei statt über den Daemon gelesen |
| `auth` | Welche RPC-Methoden ohne Zugangsdaten antworten und ob der Daemon außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die selbst fehlgeschlagen ist, damit eine Lücke niemals unbemerkt bleibt |

| Option | Wirkung |
| ------ | ------ |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |
| `--volumes-only` | Eingehängte Volumes bei Bedarf inspizieren (gruppiert nach Socket-Fingerprint, Gerät und Dateisystem-ID; erkennt `capacityVaries`) |
| `--compare-volumes <file>` | Aktuelle Beobachtungen eingehängter Volumes mit einem gespeicherten `--volumes-only`-JSON-Snapshot vergleichen |

Der Exit-Code ist `1`, sobald ein Befund den Schweregrad `error` aufweist,
sodass sich der Befehl als CI-Gate eignet.

**Was „Keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht ausgeführt
werden kann, wird getrennt von einer Prüfung gemeldet, die ausgeführt wurde
und nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank zieht fünf Prüfungen mit sich und ein
nicht antwortender Daemon sieben. Ohne diesen Abschnitt sehen eine stille
Lücke und ein sauberes Ergebnis in der Ausgabe identisch aus, weisen den
Operator jedoch in entgegengesetzte Richtungen.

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

`ok` bedeutet „nichts wurde gefunden“; `complete` bedeutet „alles wurde
geprüft“. Ein Gate, das nur `ok` auswertet, kann eine gesunde Installation
nicht von einer ungeprüften unterscheiden.

Befunde tragen eine stabile `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` und so weiter. Ein `skipped`-Eintrag nennt die
ID, unter der seine Prüfung berichtet hätte, oder `prefix.*`, wenn eine
Prüfung mehrere Befunde meldet.

`project.config-unloadable` sollten Sie kennen, bevor Sie es benötigen:
Der Daemon verweigert den Start bei einer Konfiguration, die er nicht laden
kann, statt ohne Apps zu starten. Dieser Befund entspricht also dem, was
Ihnen ein fehlgeschlagenes `omnitron up` im Verzeichnis dieses Projekts
gemeldet hätte. Die Prüfung liest die Dateien direkt, statt den Daemon zu
fragen, da ein Daemon, der eine vor Stunden geladene Konfiguration im Speicher
hält, nicht erkennen kann, dass die Datei seither bearbeitet wurde.

### `omnitron storage roots` {#omnitron-storage-roots}

Zeigen Sie instanzlokale Dateisystem-Identitäten (`device` + `inode`) für
optionale Controller-Speicher-Batch-Reservierungen in der Vorschau an oder
speichern Sie sie (vorbelegbar über `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` und `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Fügen Sie `--native` hinzu, um direkt den nativen lokalen Host anzusprechen.
Auf einem verwalteten Master-Daemon mit konfigurierten virtuellen Roots
aktivieren diese Roots zudem den
[Controller-Metrik-Reserveschutz](./observability.md#virtual-host-reserve-protection).
Siehe [Storage-Roots und Batch-Reservierungen](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefgehende Diagnose für eine App — bereitgestellte Services,
Speicheraufschlüsselung, ausstehende Anfragen.

| Option | Wirkung |
| ------ | ------ |
| `--graph` | Live-DI-Abhängigkeitsgraph statt Speicher/Services rendern |
| `--format <mermaid|dot|json>` | Graph-Format (Standard `mermaid`) |
| `--focus <token>` | Den Graphen auf ein Token + dessen Abschluss einschränken |
| `--direction <ancestors|descendants|both>` | Richtung des Abschlusses (Standard `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls
als Strings.

### `omnitron env <app>` {#omnitron-env-app}

Zeigt aufgelöste Umgebungsvariablen für eine Anwendung (nach Zusammenführung
von Projekt-, Stack- und App-spezifischen Überschreibungen), wobei
Secret-Werte standardmäßig unkenntlich gemacht werden. Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--reveal` | Secret-Werte im Klartext anzeigen (nur `admin`; ruft `OmnitronDaemon.revealEnv` auf und protokolliert einen Eintrag im Audit-Trail) |

## Remote-Daemons {#remote-daemons}

Verwenden Sie für lokale und entfernte Nodes dieselben
[Rollen- und Prozessprüfungen](#check-a-running-node).

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Remote registrieren (Standard-Port `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remotes auflisten |
| `omnitron remote status <alias\|uuid> [--health]` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse nach Alias oder exakter registrierter Node-UUID inspizieren (`--health` übergeben, um den aktuellen Daemon-/App-Zustand mit begrenzten Fehlercodes einzuschließen) |

## Fleet-Operationen {#fleet-operations}

Über alle Remotes (und den lokalen Daemon) aggregieren.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron fleet status` | Status über die gesamte Fleet |
| `omnitron fleet health` | Zustand über die gesamte Fleet |
| `omnitron fleet metrics` | Aggregierte Metriken über die gesamte Fleet |
| `omnitron fleet list` | Fleet-Mitglieder mit Heartbeat-Aktualität und aktiven Placement-Hold-Revisionen auflisten |
| `omnitron fleet drain <member-id> [--apply]` | Einen Placement-Hold für einen exakten Endpunkt in der Vorschau anzeigen (Standard) oder setzen; laufende Prozesse bleiben aktiv |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Einen Placement-Hold in der Vorschau anzeigen oder aufheben, wenn das Mitglied einen aktuellen Heartbeat (`<= 30s`) und eine übereinstimmende Revision hat |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Einen Placement-Hold für ein Offline-Mitglied in der Vorschau anzeigen oder aufheben und es als offline markieren (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Einen zuvor veröffentlichten lokalen Pool statischer Assets anhand fixierter Request- und Receipt-Bytes verifizieren |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Einen direkten Linux-Systemübergang beobachten, ohne Workloads anzuhalten |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Einen Linux-Systemübergang steuern oder inspizieren (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Folgen Sie für ein registriertes Linux-System
[Auslieferung und Übergang](./cluster.md#linux-system-delivery).
Informationen zu Anwendungs-Assets finden Sie unter
[Gateway-Staging und -Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader-Wahl) {#cluster-leader-election}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron cluster status` | Bestätigte Autorität, Grund, Lease-Aktualität, Epoche und empfängerbegrenzte Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Aktuellen Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der
Daemon-Konfiguration.

## Secrets (im Ruhezustand verschlüsselt) {#secrets-encrypted-at-rest}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron secret set <key>` | Ein Secret über verborgene Terminaleingabe oder stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite stdin-Eingabe für Automatisierung |
| `omnitron secret get <key>` | Ein entschlüsseltes Secret auslesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte verborgen) |
| `omnitron secret delete <key>` | Ein Secret löschen |
| `omnitron secret sync-probe-netrc <name> --key <key>` | `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` innerhalb von `0700`) atomar aus einem Vault-JSON-Secret `{ "user", "password" }` für [begrenzte JSON-RPC-Health-Checks](./infrastructure.md#bounded-jsonrpc-probes) materialisieren oder rotieren |

`secret sync-probe-netrc` verbindet sich mit dem ausgewählten aktiven lokalen
Controller, führt einen Vault-Lesevorgang durch, validiert `<name>`
(`^[a-z0-9][a-z0-9_-]{0,62}$`) sowie druckbare ASCII-Zugangsdaten-Tokens
(wobei `"`, `#`, `\` und `:` in `user` abgelehnt werden), serialisiert
gleichzeitige Schreibvorgänge über ein `0700`-Staging-Verzeichnis
`.{name}.pending`, ruft `fsync` für die Datei und das übergeordnete
Verzeichnis auf und benennt `health.netrc` atomar an den Zielort um. Der
Befehl lehnt Symlinks, Hardlinks, nicht verwaltete Dateien, falsche
Berechtigungen/UIDs oder eine Größe > 4096 Bytes ab; ein unterbrochener
Schreibvorgang hinterlässt `.{name}.pending` und blockiert neue
Synchronisierungen, bis der Operator die Beendigung überprüft und das Staging
bereinigt. Hängen Sie das übergeordnete Verzeichnis schreibgeschützt in den
Container ein, statt die Datei direkt zu binden.

Der Daemon speichert einen verschlüsselten Umschlag in seinem
SQLite-State-Store; das frühere `~/.omnitron/secrets.enc` dient als
Legacy-Migrationsquelle. Ein laufender Daemon besitzt die Schreibhoheit über
den Vault. Ein abgelehnter RPC-Schreibvorgang fällt niemals darauf zurück,
seine Dateien direkt zu ändern.

Lassen Sie den Wert weg, um ihn ohne Echo im Terminal einzugeben, oder
speisen Sie ihn aus einer sicheren Quelle über stdin ein. Die Eingabe ist
auf 64 KiB begrenzt; ein abschließendes LF oder CRLF wird entfernt. Leere
Eingaben sowie widersprüchliche positionale oder `--stdin`-Quellen werden
abgelehnt. Positionale Werte bleiben kompatibel, geben aber eine Warnung aus,
da Shell-Verlauf und Prozessargumente sie offenlegen können. `secret get`
gibt den Wert absichtlich aus; verwenden Sie den Befehl nur, wenn diese
Ausgabe beabsichtigt ist.

Belassen Sie Referenzen in der Projektkonfiguration, zum Beispiel
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen
begrenzen, welche Anwendung den Wert erhält. Hinterlegen Sie keine
Zugangsdaten in Quelldateien, Frontend-Bundles oder Befehlsargumenten. Die
Verschlüsselung im Ruhezustand entbindet nicht davon, die Vault-Passphrase,
Zustands-Backups und das Host-Konto zu schützen.

Das Remote-Deployment sendet die aufgelöste Konfiguration und die
Migrationsumgebung über den SSH-stdin-Kanal von Xec, statt Zugangsdaten in
Befehlsargumente einzubetten. Der bestehende Deployment-Lease grenzt diese
Operationen weiterhin ab. Die Node-Konfiguration wird in privaten Dateien
(0600) materialisiert, sodass Anwendungen unabhängig vom Controller neu
starten können; ein Administrator dieses Hosts kann sie lesen. Die
Migrationsausgabe verwendet den gemeinsamen Diagnose-Redaktor, dennoch müssen
Anwendungen vermeiden, Secret-Werte selbst auszugeben. Fehlgeschlagene oder
unterbrochene Migrationen werden nicht automatisch wiederholt: Prüfen Sie
deren Ledger, bevor Sie entscheiden, ob Sie sie erneut ausführen.

## Deployment {#deployment}

### Projekt-Deployment — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` führt entweder eine registrierte einstufige
Deployment-Pipeline aus (geprüft anhand von `OMNITRON_DEPLOYMENT_TARGET` — siehe
[Deployment-Beleg verifizieren](./releases.md#deployment-target)) oder eine native,
geprüfte Ersetzung durch ein unveränderliches Release:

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

Sie können ein gebautes Release auch direkt über
`omnitron stack start <project> <stack> --release <id>` deployen oder ein Rollback
auf dieses durchführen. Die Rückkehr zu einem früheren Release nutzt denselben
geprüften Workflow mit der vorherigen ID. Informationen zu einem lokalen Stack
finden Sie unter [Lokalen Stack fixieren](./releases.md#pin-a-local-stack).

`omnitron deploy app` und `omnitron rollback` sind bewusst beibehaltene
Ablehnungen: Sie werden mit einem Exit-Code ungleich null beendet, ohne
Anwendungen zu verändern, da ihr früherer Pfad pro Anwendung weder eine
angeforderte Version installieren noch ein früheres Artefakt wiederherstellen
konnte. Die entsprechenden RPC-Mutationen lehnen die Ausführung ebenfalls ab,
bevor Datenbank- oder Prozessänderungen vorgenommen werden.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Erstellt ein Anwendungsartefakt, ohne es auszuliefern oder zu starten. Um ein
Release mit Source-Commits, Manifesten und Gates zu erstellen, verwenden Sie
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Zeigt die Onion-Adressen von Tor Hidden Services für jeden Tor-Container auf
diesem Rechner an oder grenzt die Ausgabe auf ein einzelnes `[project]` und
einen einzelnen `[stack]` ein. Unterstützt das globale Flag `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Verwaltet Infrastruktur-Container (Postgres / Redis / MinIO / benutzerdefiniert),
die gemäß `omnitronConfig.infrastructure` der jeweiligen Anwendung provisioniert
werden.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron infra up` | Alle Infrastrukturdienste provisionieren und starten |
| `omnitron infra down` | Container entfernen, die zur aktuellen Standalone-Konfiguration gehören, und deren Volumes erhalten. Die veraltete Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host inspizieren oder einen registrierten Stack auflösen und dessen lokale Container oder Remote-Beobachtungen pro Node anzeigen. [Inventar auslesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Logs für einen oder alle Infrastrukturdienste anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Mit `--stack` Migrationen über den registrierten Stack-Owner (`OmnitronProject`) prüfen (`--dry-run`), ausführen (`--review` + `--request-id` nach dem Stoppen der Anwendungen mit `--keep-infrastructure`) oder inspizieren (`--status`); fügen Sie `--release <id> --ledger <file>` für vorbereitete lokale Release-Migrationen mit programmbezogenen Ledgern hinzu. Ohne `--stack` in einem Standalone-Ökosystem werden Workspace-Skripte `pnpm run migrate` in Abhängigkeitsreihenfolge ausgeführt. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Zugehörige Container unter Verwendung ihrer vorhandenen Volumes neu erstellen. |

Direkte Infrastruktur-Mutationen erfordern eine Standalone-Installation. Bei
Projekten, die benannte Stacks deklarieren, verwenden Sie den Projekt- und
Stack-Lifecycle, um Container zu provisionieren oder zu entfernen. Ein
aufgenommener Node erfordert die Zulassung über das Cluster-Lifecycle-Protokoll.
Direkte Container-Operationen prüfen die Eigentümerschaft und verwenden vor dem
Entfernen die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraphen offline validieren |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline show <id>` | Eine Definition und ihre aktuelle Revision inspizieren |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder ihre geprüfte Revision ersetzen, ohne gleichzeitige Änderungen zu überschreiben |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Eine stabile geprüfte Anfrage persistieren, ohne sie auszuführen |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Eine vorbereitete Anfrage beanspruchen und einmalig starten |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Einen geprüften Checkpoint fortsetzen, ohne bereits abgeschlossene Arbeit erneut auszuführen |
| `omnitron pipeline reconcile <runId>` | Remote-Startbelege inspizieren, ohne neue Arbeit zu verteilen |
| `omnitron pipeline run <id> [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung einreichen |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Schritte, Versuche, Status, aufbewahrte Ausgaben und optionale Verifizierung des Shell-Belegs inspizieren |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und auf die zugehörige Ausführung warten |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine
Quelltext-Substitutionen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe
erzeugen bei dem Status-Befehl einen Exit-Code ungleich null. Siehe
[Xec-Automatisierung](./automation.md) für Definitionen, Limits und
Wiederherstellungsverhalten.

## Backups {#backups}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron backup create [database]` | Sichert eine einzelne Datenbank oder ohne Argument jede lokal bereitgestellte Stack-Datenbank |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Erfasst den aktuellen Objektinhalt eines einzelnen Buckets |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Erfasst die Onion-Identität eines einzelnen Stacks |
| `omnitron backup full` | Durchläuft Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Status auf diesem Host |
| `omnitron backup list` | Listet Backups mit ihrer ID, ihrem Stack, ihrem Ziel und ihrem Bucket auf |
| `omnitron backup restore <id>` | Stellt den aufgezeichneten Ursprung wieder her |
| `omnitron backup schedule <target> <cron>` | Plant eine einzelne Datenbank, `all` Datenbanken oder einen `full`-Durchlauf |
| `omnitron backup schedules` | Zeigt konfigurierte Zeitpläne, deren letztes Ergebnis und nächste Ausführung an |
| `omnitron backup unschedule <target>` | Entfernt einen Zeitplan |

Um eine lokale Datenbank von einem wiederkehrenden `all`- oder `full`-Durchlauf auszunehmen, konfigurieren Sie einen
[geplanten Datenbankausschluss](./configuration.md#scheduled-database-exclusions)
auf dem Daemon, dem der Zeitplan gehört. `omnitron backup schedules` kennzeichnet Datenbanken, die nur für manuelle Backups verfügbar sind. Die JSON-Ausgabe enthält die geladenen `scheduledDatabaseExclusions` sowie die `excludedDatabases` jedes Durchlaufs. Ein manuelles `omnitron backup create catalog/dev/cache` erfasst die ausgewählte Datenbank weiterhin.

Verwenden Sie für Ressourcen-Backups das explizite Projekt und den expliziten Stack. Infrastruktur, die beibehalten wird, während Anwendungsschreiber gestoppt sind, bleibt adressierbar. Der Daemon überprüft die Container-Eigentümerschaft und verwendet dessen unveränderliche ID. Der Archivindex zeichnet Projekt, Stack und Bucket auf; eine Wiederherstellung lehnt einen nicht verfügbaren Ursprung ab, anstatt einen anderen Stack auszuwählen. Legacy-Archive ohne Ursprungsmetadaten erfordern genau ein geeignetes lokales Ziel. Legacy-Objektarchive verweisen auf den Bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Erstellung und Wiederherstellung erfordern Administratorrechte. CLI- und Console-Clients teilen sich den Netron-Vertrag `OmnitronBackups`; `createArtifactBackup` akzeptiert `{ project, stack, kind: 'storage-objects', bucket }` oder `{ project, stack, kind: 'tor-keys' }`.

Ein `full`-Durchlauf meldet jedes Ziel unabhängig voneinander, einschließlich nicht deklarierter Bucket-Bestände und Fehler. Er deckt bereitgestellte Ressourcen auf dem empfangenden Daemon ab und kontaktiert nicht automatisch entfernte Daemons. Der MinIO-Bucket-Bestand stammt aus den deklarierten `buckets` des Stacks. Eine explizite Artefakterfassung kann einen anderen Bucket auf demselben bereitgestellten Dienst benennen.

Objektinhalte werden mit begrenzter Parallelität durch die gemeinsame Backup-Pipeline gestreamt. Jeder Vorgang besitzt ein privates Verzeichnis für Zugangsdaten; Zugangsdaten erscheinen nicht in Befehlsargumenten des Hosts. Ein Snapshot wird erst nach Übertragung und Archivvalidierung veröffentlicht. Bestandsänderungen während des Kopiervorgangs, nicht unterstützte Objektnamen sowie Namen, die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehler.

Diese Objektarchive bewahren die aktuellen Bytes, nicht jedoch S3-Versionsverläufe, Richtlinien, Objektmetadaten oder Tags. Ein vollständiger Durchlauf ist kein atomarer Snapshot über mehrere Dienste hinweg. Halten Sie Schreibvorgänge an, wenn Anwendungskonsistenz erforderlich ist. Die Wiederherstellung überschreibt die archivierten Schlüssel, lässt andere Schlüssel unberührt und setzt einen vorhandenen Bucket voraus. Wenn eine Wiederherstellung unterbrochen wird, gleichen Sie das Ziel ab, bevor Sie Schreibvorgänge wieder aufnehmen.

Datenbank-Dumps verwenden eine private Staging-Datei und eine einheitliche Frist für den lokalen Prozess, die Komprimierung, das Schreiben von Dateien und die Veröffentlichung. Das Standard-Übertragungsbudget für Datenbanken beträgt 30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon, wie unter [Richtlinie für Datenbank-Backups](./configuration.md#database-backup-policy) beschrieben. Das Ziel wird exklusiv erstellt; eine vorhandene Datei wird niemals überschrieben. Dateiinhalte und das enthaltende Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Kann die Veröffentlichung oder Indizierung nicht bestätigt werden, bleibt ein vollständiges Ziel erhalten, und die Fehlermeldung nennt sowohl die Datei als auch die Ungewissheit. Prüfen Sie diesen Pfad und den Backup-Index, bevor Sie den Vorgang wiederholen.

Historische `.meta.json`-Einträge werden erst entfernt, nachdem der SQLite-Index dieselbe Identität und dieselben Metadaten dauerhaft bestätigt hat. Ein Datenbankfehler, ein widersprüchlicher Datensatz oder ein fehlgeschlagenes Entfernen der Datei behält die Quelle für einen späteren Wiederholungsversuch bei. Dies schützt den Index; es überprüft jedoch nicht, ob ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, teilweise Erfassungen und ein leerer Erfassungsdurchlauf liefern einen CLI-Exit-Status ungleich null zurück. Änderungen an Wiederherstellungen und Zeitplänen erfordern eine positive Bestätigung. Lesebefehle unterscheiden fehlende Diagnosedaten von einem leeren Index und zeigen weiterhin nicht abgedeckte Stacks an, wenn keine Backups oder Zeitpläne existieren. Ein zuvor fehlgeschlagener geplanter Durchlauf bleibt in einer ansonsten erfolgreichen Statusabfrage als Warnung bestehen.

`omnitron backup schedules` meldet neben den Zeitplänen und deren letzten Ergebnissen das effektive Datenbank-Übertragungsbudget sowie `databaseFreshness` (`source: 'postgres-index'`, wodurch inventarisierte lokale PostgreSQL-Datenbanken in `withinSchedule`, `overdue`, `missing`, `unscheduled`, `excluded`, `unconfirmed` unterteilt werden, zuzüglich `unreachableStacks` und `inventoryIncomplete`, die auch in `omnitron backup list` enthalten sind); `--json` liefert dieselben Diagnosedaten zurück. Ein abgelaufenes Budget gilt als fehlgeschlagener Vorgang, niemals als erfolgreiches Teil-Backup. PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und stoppen beim ersten SQL-Fehler. Weder ein SQL-Fehler noch eine Zeitüberschreitung macht bereits auf das Ziel angewendete Anweisungen rückgängig: Die Wiederherstellung ist keine einzelne Transaktion. Lassen Sie Schreibvorgänge gestoppt und prüfen Sie das Ziel, bevor Sie entscheiden, ob Sie erneut wiederherstellen oder auf andere Weise wiederherstellen.

Das Beenden eines lokalen Docker-Clients beweist nicht, dass der Befehl innerhalb des Containers gestoppt wurde. Die Pipeline meldet eine ungelöste Bereinigung, anstatt eine Beendigung zu behaupten. Das Datenbankbudget gilt für jeden PostgreSQL-Dump oder jede PostgreSQL-Wiederherstellung auf diesem Daemon; S3-Übertragungen und Tor-Archive haben separate Grenzwerte. Überschreibungen pro Datenbank und eine verifizierte Beendigung von Exec-Prozessen im Container sind nicht implementiert.

### Einen Vorgang prüfen und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle stellen den bestehenden Vorgangsvertrag `OmnitronBackups` bereit. Sie verwenden dieselben Quittungen (Receipts) wie der Controller; es gibt keine separate CLI-Job-Registry.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollendete Backup- und Wiederherstellungsversuche auf. Mit einer vollständigen UUID liest der Befehl diesen Versuch einschließlich seines abschließenden Verlaufs aus. Die Prüfung ist schreibgeschützt. Abbruch und Abgleich erfordern Administratorrechte sowie genau die geprüfte Revision. Eine veraltete Revision schlägt fehl, ohne eine neuere abzurufen und die Aktion zu wiederholen.

`reconcile` beobachtet dieselbe Ausführung; ein Dump oder eine Wiederherstellung wird dadurch niemals wiederholt. `cancel` fordert den Eigentümer auf, diesen Versuch zu stoppen, und wartet auf dessen zeitlich begrenzte Bestätigung. Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass dessen gestoppte Ausführung bestätigt wurde, nicht dass ein Archiv erstellt wurde. Ein unvollendetes oder unbekanntes Ergebnis liefert einen Exit-Code ungleich null und `BACKUP_OUTCOME_UNCONFIRMED` zusammen mit der vollständigen Quittung im JSON-Fehler. Ein ungeprüfter Versuch behält seinen Ressourcenanspruch. Keiner der Befehle stuft ein unvollständiges Archiv hoch oder erfindet eine Container-ID, wenn deren Erstellung nicht bestätigt wurde.

In einem mit `982499fb` gebauten Backend trägt eine abgelaufene Datenbankübertragung den Code `BACKUP_DEADLINE_EXCEEDED`. Lesen Sie deren `state`, bevor Sie handeln. Eine Quittung mit `failed` bestätigt, dass die Ausführung beendet wurde. Eine Quittung mit `unknown` bedeutet, dass die Frist abgelaufen ist und die Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft die Quittung mit der Daemon-Diagnose einschließlich Übertragungsphase und Archiv-Byteanzahl. Schlagen Sie bei früheren Builds den zugehörigen geplanten Durchlauf oder Daemon-Fehler nach, wenn eine Quittung lediglich `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup prüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Executor-Abgleich das Ergebnis eines Datenbank-Backups nicht feststellen kann, kann ein Administrator `omnitron backup acknowledge` verwenden, um ein neues Backup zuzulassen, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl speichert den authentifizierten Akteur, den Grund, den Zeitstempel und die geprüfte Revision in der ursprünglichen Quittung. Ihr Zustand bleibt `unknown`; es gibt keinen Abschlussnachweis und kein zertifiziertes Archiv. Vorhandene Archive und ungelöste Staging-Dateien bleiben intakt. Die alte Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf die Datenbank beanspruchen, während Wiederherstellungen und andere Auswirkungen auf diese Ressource blockiert bleiben, bis der native Abgleich bestätigt, dass die alte Ausführung gestoppt wurde oder nicht mehr vorhanden ist. Der Controller lehnt eine Prüfung ab, solange er den Versuch noch besitzt oder einen Runtime-Handoff vorbereitet. `backup operations` zeigt geprüfte unbekannte Versuche weiterhin an.

Ein Exit-Status von null bestätigt nur, dass die Prüfung festgeschrieben wurde. Prüfen Sie nach einer unterbrochenen Antwort die ursprüngliche Quittung, anstatt die Entscheidung mit einer neueren Revision zu wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen bei.

Bei einem Controller, der älter als dieser RPC ist, verwendet `--offline` dasselbe Vorgangsjournal. Dies erfordert, dass alle verwalteten Dienste über den normalen Lebenszyklus gestoppt sind, ein sauberes Herunterfahren des aufgezeichneten Eigentümers sowie native Prozessnachweise vorliegen und eine ausgewählte Runtime genutzt wird, die Backup-Prüfungen unterstützt. Der Befehl stoppt Dienste **nicht** selbst. Bereiten Sie vor diesem Pfad das Wartungsfenster und das Rollback vor; der normale Online-Befehl erfordert auf einem geeigneten Controller kein Herunterfahren.

Sobald eine Prüfung aufgezeichnet wurde, lehnen Runtime-Auswahl, Backend-Austausch und Wiederherstellung jeden Controller ab, der deren Verlauf und Wiederherstellungsbeschränkung nicht bewahren kann. Ein Rollback muss ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der Ausführungseigentümer auf ihre vorherigen Versionen zurückgesetzt werden. Dies ist eine Zulassungsentscheidung, keine Reparatur der fehlenden Ausführungsquittung.

Zeitpläne bleiben über Daemon-Neustarts hinweg bestehen; während der Daemon heruntergefahren ist, werden sie nicht ausgeführt. Aktive Erfassungen, Wiederherstellungen und geplante Aufbewahrungen blockieren einen Backend-Handoff. Die Vorbereitung pausiert die Zulassung von Zeitplänen, und ein abgebrochener Handoff aktiviert persistierte Zeitpläne wieder.

Omnitron 0.4.9 schützt außerdem explizite `OmnitronBackups.deleteBackup`-Vorgänge durch Fencing ab. Das Entfernen von Archiven erfolgt asynchron, sodass das Löschen großer Dateien weder RPCs noch Heartbeats blockiert. Wiederherstellung und Löschung eines einzelnen Archivs werden serialisiert; unabhängige Archive bleiben voneinander unabhängig. Eine Löschung wird erst bestätigt, nachdem ihre Dateien und der Indexeintrag entfernt wurden. Prüfen Sie im Fehlerfall vor einem erneuten Versuch die gemeldete ID: Dateien können bereits fehlen, während der Index noch eine unvollendete Bereinigung festhält. Ein Auflisten schließt diese Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Listet Kubernetes-Pods auf |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaliert ein Deployment |

## Nodes (Infrastruktur-Maschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische / virtuelle Maschinen für den Flottenbetrieb und
Remote-Deployments. Anders als `remote daemons` sind Nodes SSH-Ziele,
auf denen ein Daemon laufen kann, aber nicht muss.

| Befehl | Auswirkung |
| ------ | ---------- |
| `omnitron node list` (Alias `ls`) | Registrierte Nodes und zuletzt beobachtete Konnektivität. `--json` gibt vollständige IDs in `data.nodes` zurück. |
| `omnitron node add ...` | Einen Node registrieren (siehe Flags unten) |
| `omnitron node update <id> ...` | Einen Node aktualisieren |
| `omnitron node remove <id>` (Alias `rm`) | Einen Node entfernen |
| `omnitron node check [id]` | Konnektivitätsprüfung (alle Nodes, falls weggelassen) |
| `omnitron node ssh-keys` | Verfügbare SSH-Schlüssel aus `~/.ssh/` auflisten |
| `omnitron node reconcile <node>` | Historische, nicht verifizierte Metriken prüfen; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Testvorfall](./observability.md#alert-drill) bei einem eingebundenen Worker einreihen und verifizieren. Erfordert einen Administrator. |

Verwenden Sie `omnitron --json node list` für die Flottenautomatisierung. Jeder Node enthält seine vollständige ID, Endpunkte, Runtime, Tags und den aktuellsten Status. Ein Null-Status bedeutet, dass der Controller noch keine Beobachtung hat. Derselbe Befehl funktioniert auch mit älteren Controllern.

Browser- und CLI-Werkzeuge, die rohe Node-Check-Ergebnisse interpretieren, können
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` sowie die Typen `OmnitronCheck` /
`OmnitronFinding` aus `@omnitron-dev/omnitron/node-check` importieren. Dies klassifiziert
jede Beobachtung in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
sodass SSH-Timeouts oder fehlerhafte Ausgaben niemals fälschlicherweise als `not-installed` oder
`not-running` interpretiert werden.

Für die SSH-Schlüsselauthentifizierung speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird für einen Inline-Schlüssel **Gespeicherten Schlüssel behalten** angezeigt. Das Ändern von Host, Port oder SSH-Konto eines Nodes erfordert eine explizite Auswahl der Zugangsdaten. Bestehende Inline-Schlüssel werden beim Start in den Vault verschoben. Ist der Vault nicht verfügbar, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten und der Controller meldet die ausstehende Migration.

`node reconcile` arbeitet schreibgeschützt, sofern `--restore` nicht angegeben wird. Der Befehl vergleicht zurückgehaltene
Quell-Samples mit PostgreSQL anhand des ursprünglichen Zeitstempels, des Werts und der normalisierten
Labels. Übereinstimmende Samples werden wiederverwendet; fehlende Samples werden über Titans
dauerhafte Speichertransaktion wiederhergestellt. Die Quelle akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` hat den Standardwert `1` und akzeptiert `1..2000`; eine Seite enthält höchstens 256 Einträge
und 2 MiB. Die JSON-Ausgabe umfasst Zähler, unaufgelöste Quellzeilen und ein `continuation`-Objekt.
Setzen Sie dessen `after`, `through` und `epoch` mithilfe von `--after`, `--through` und
`--epoch` fort. Nach einer fehlgeschlagenen Bestätigung wiederholen Sie denselben Cursor. Das Wiederholen einer
abgeschlossenen Reparatur erzeugt keine neuen Samples.

Die Quelle muss das Abgleichsprotokoll unterstützen. Ein älterer Node ohne
nicht verifizierte Einträge antwortet mit einem No-op. Bereiten Sie für einen älteren Node mit Lücken ein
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

Mit `--ssh-secret-stdin` zeigt ein interaktives Terminal eine maskierte Eingabeaufforderung: **Enter**
übermittelt das Passwort oder die Schlüssel-Passphrase, und **Strg+C** bricht ab, ohne den Node zu ändern.
Eine Pipe wird bis EOF gelesen; ein abschließendes LF/CRLF wird entfernt, während Leerzeichen erhalten bleiben.
Die Eingabe ist auf 64 KiB begrenzt. Secrets sind niemals Befehlszeilenargumente.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Bei `node update` gehört das Secret zur registrierten Authentifizierungsmethode des Nodes, sofern
`--ssh-auth` diese nicht ausdrücklich ändert. So erhält ein bestehender schlüsselauthentifizierter Node eine
Schlüssel-Passphrase, ohne dass `--ssh-auth key` wiederholt werden muss.

## Webapp (Console-UI) {#webapp-console-ui}

| Befehl | Auswirkung |
| ------ | ---------- |
| `omnitron webapp build` | Das React + Vite-Bundle bauen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt ausdrücklich den zu dieser Instanz gehörenden Container |
| `omnitron webapp stop` | Die Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Status und veröffentlichte Adresse des Containers auslesen |
| `omnitron webapp open` | Console öffnen und sie bei Bedarf vorübergehend starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 bietet einen einheitlichen Console-Lebenszyklus für CLI und Daemon. Start nutzt
den lokalen Administrator-Socket des ausführenden Daemons sowie dessen konfigurierte Ports und
Veröffentlichungsrichtlinie. Status und Stop prüfen Docker unabhängig davon, sodass ein ausgefallenes
Backend das Stoppen seiner Console nicht verhindert. Ein aktives, geprüftes Runtime-Update
reserviert Änderungen an der Console, bis sein Beleg einen Endzustand erreicht.
Diese lokalen Lebenszyklus-Operationen nutzen natives macOS-/Linux-Locking.

Alle fünf Befehle unterstützen das globale `--json`. Die Build-Ausgabe enthält `distPath` und
`durationMs`; die Subprozess-Ausgabe des Builders wird erfasst. Start meldet die beobachteten Werte
`running`, `healthy`, `port`, `url` und `autoStart`; Stop meldet `stopped` und
`autoStart`. Ein Null-Wert für `autoStart` bedeutet, dass keine gespeicherte Daemon-Konfiguration zum
Aktualisieren vorhanden war. Open wartet auf den System-Browser-Launcher und meldet `browserOpened`
sowie ob die Console zuvor gestartet wurde.

Lebenszyklus-Fehler unterscheiden zwischen `outcome: "not-started"` (zum Beispiel wenn der Daemon
nicht vorhanden ist), `"unknown"` (die Container-Operation ist fehlgeschlagen und hat möglicherweise teilweise
Änderungen vorgenommen) und `"applied"` (die Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt,
wie etwa das Öffnen des System-Browsers, ist fehlgeschlagen). Das Ergebnis applied ist kein Rollback.
Prüfen Sie `omnitron --json webapp status`, bevor Sie es erneut versuchen.


## Wissensdatenbank (MCP) {#knowledge-base-mcp}

| Befehl | Auswirkung |
| ------ | ---------- |
| `omnitron kb mcp` | MCP-stdio-Server für KI-Assistenten starten |
| `omnitron kb index [--full] [--watch]` | Wissensdatenbank neu indizieren |
| `omnitron kb status` | Zustand und Statistiken des KB-Index |
| `omnitron kb query <question>` | Eine Abfrage gegen die KB testen |

## Exit-Codes {#exit-codes}

| Code | Bedeutung |
| ---- | --------- |
| `0`  | Erfolg |
| `1`  | Allgemeiner Fehler (RPC-Fehler, Konfigurationsfehler, fehlgeschlagenes Gate oder Blocker) |
| `2`  | Daemon nicht erreichbar, `JSON_OUTPUT_UNSUPPORTED`, Prüfsummen-Abweichung bei `migrate verify` oder unvollständige Nachweise bei `stack diagnose` / `release status` |
| `3`  | Autorisierung fehlgeschlagen |
| `130` | Durch `Ctrl+C` (`SIGINT`) unterbrochen |

In Kombination mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder
Agent-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — leiten Sie die Ausgabe an jq weiter, um beliebige
  skriptfähige Prüfungen durchzuführen.
- **`omnitron logs my-app -f --grep error`** — gezieltes Verfolgen eines
  relevanten Musters.
- **`omnitron exec my-app users findById '"u_42"'`** — beachten Sie den
  in Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — zu prüfen, was bereits läuft,
  verhindert einen versehentlichen Doppelstart.
- **`omnitron --json`** in Agent-Workflows — parsen Sie niemals die
  formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` baut und verifiziert Artefakte aus Projekt- und Runtime-Commits.
Siehe [Releases und Verifizierung](./releases.md) für Build-, Attestierungs-,
Artifact-Store-Transfer- und Aufbewahrungsbefehle.

Verwenden Sie `omnitron release status <project>`, um aktuelle Stack-Zustände,
Node-Erreichbarkeit und Anwendungsanzahlen neben ihren zuletzt aufgezeichneten Deployments zu sehen.
`--json` enthält dieselben Nachweise. Exit `2` signalisiert eine unvollständige Antwort,
einschließlich einer nicht gemeldeten aktuellen Release-Identität; dies darf nicht als
„nichts deployed“ interpretiert werden. `release list` und `show` beschreiben Controller-Artefakte
und die Audit-Historie, jedoch keine Aussage darüber, ob diese Artefakte aktuell laufen.

`omnitron release status <project> --inspect-installed` fügt eine ausdrückliche schreibgeschützte
Prüfung der vorgehaltenen Archive, des Bootstraps und des gemeldeten Framework-Builds
jedes Stacks hinzu. Dabei werden Anwendungen nicht neu gestartet und deren Startnachweise nicht verändert. Archiv-SHA-256
und Byte-Anzahl identifizieren jedes passende Katalog-Release; Änderungen,
mehrdeutige Treffer und nicht verfügbare Node-Backends bleiben sichtbar. JSON legt diese
Ergebnisse unter `installed` ab, getrennt von verifizierten Startbelegen und der Audit-Historie.
Ein übereinstimmender Bootstrap ist eine Teilprüfung und kein Nachweis für den gesamten installierten oder geladenen Code.
Die Operation steht Viewern zur Verfügung und ist durch Node-, Archiv- und Zeitlimits begrenzt.

## Weitere operative Befehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Account-Tool des Projekts auf einem Remote-Stack aus. `--username` erstellt einen Account und speichert das generierte Passwort im Vault; `--show` und `--census` prüfen ihn. `--remove` erfordert die Account-ID. Das Projekt stellt sein Rollenmodell und die Tool-Implementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Liest standardmäßig die Gateway-Wartungssperre. `on --minutes 15` setzt eine zeitlich begrenzte Sperre; `off` hebt sie auf. |
| `omnitron remote restart <alias> <app>` | Startet die benannte Anwendung auf einem registrierten Remote-Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Account auf. Identische Importe verwenden den unveränderlichen Katalogeintrag wieder. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` übermittelt den Plan, nachdem jeder Node qualifiziert wurde. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Übermittlung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan und das Ergebnis jedes Servers. Verwenden Sie `--wait`, um den Verlauf zu verfolgen. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Prüft ein unsicheres Ergebnis anhand aktueller Node-Nachweise (verwenden Sie `--superseded-by` beim Abgleich mit einem neueren versiegelten Commit). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Behält unveränderliche Static-Asset-Pools über Releases hinweg auf einem Remote-Node oder lokal (`--local`) bei. Siehe [Unveränderliche Static-Asset-Pools](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokaler Unix-Socket-Custodian-Workflow für die bilaterale Ed25519- + X25519-Freigabe von Legacy-Infrastruktur-Bindings. Siehe [Beibehaltene Infrastruktur-Bindings](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Prüft lokal installierte Agent-Studio-Provider-CLIs und die Adapter-Bereitschaft. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Verbindet einen lokalen Subscription-Adapter mit einem Projekt-Workspace oder Planungsraum. Siehe [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Erstellt und installiert Omnitron auf registrierten Nodes. Beginnen Sie mit `--dry-run`; `--keep` steuert die beibehaltenen Versionen. Ein nicht sauberer Arbeitsbaum erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Generiert ein Vault-Secret, ohne seinen Wert auszugeben. `--bytes` akzeptiert 16–1024, Standard 32; `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generiert ein gekoppeltes RPC-Passwort und einen bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspiziert Remote-Host-Dienste, ohne sie zu verändern. Optionale wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel für Zugangsdaten werden abgewiesen. |
| `omnitron audit` | Listet Control-Plane-Änderungen auf, neueste zuerst. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Setzen Sie eine Seite mit `--before-id <entry-id>` fort; kombinieren Sie die beiden Cursor-Optionen nicht. `--limit` akzeptiert 1–500, Standard 50. |

Account-Bereinigungsmodi gehören zum Tool des Projekts: `--leftovers` führt eine
Bestandsaufnahme durch, `--leftovers rehearse` zeigt eine Vorschau der Entfernung in
zurückgerollten Transaktionen und `--leftovers apply` fordert die festgeschriebene
Entfernung an. Prüfen Sie die Bestandsaufnahme und die Projektrichtlinie, bevor Sie
die Bereinigung anwenden.

Fleet-Plan-Quittungen legen die `backupOperations` jedes Ziels offen. Die CLI und die
Console zeigen ihre IDs, Revisionen und Ressourcen an, bevor der Plan angewendet wird.
Abgeschlossene Archive bleiben verfügbar. Ein beendeter Versuch erfordert keinen Abbruch;
geänderte oder neue aktive Versuche erfordern eine erneute Prüfung. Ein automatisches
Rollback besitzt keine Berechtigung, Backups abzubrechen, die nach der Planung gestartet wurden.

## Fleet-Recovery und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` weist den ausgewählten Node an, eine
Bundle-Aktivierung anhand ihrer Quittung wiederherzustellen. Verwenden Sie die vom
jeweiligen Vorgang erzeugte Quittung; Recovery ist weder ein neues Release noch ein
Befehl zum Bereitstellen beliebiger Dateien.

`omnitron infra ingress` verwaltet den vom Host kontrollierten Ingress unabhängig von
Anwendungs-Stacks. Manifest-gesteuerte Operationen verwenden `expectedGeneration` für
Compare-and-Swap-Prüfungen, sodass ein veralteter Plan keinen neueren Eigentümerstatus
überschreiben kann:

- `omnitron --json infra ingress configure <host.json>` — einmalige unveränderliche Host-Proxy-Einrichtung
- `omnitron --json infra ingress status` — konfigurierte und beobachtete Generationen, `ownerRevisions` und `recoveryPending` auslesen
- `omnitron --json infra ingress check <manifest.json>` — schreibgeschützte Zulassungsprüfung (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — unveränderliches Staging + echtes `nginx -t` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück)
- `omnitron --json infra ingress apply <manifest.json>` — atomare Symlink-Veröffentlichung + Loopback-Bestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — einen `(project, stack, app)`-Eigentümer entfernen
- `omnitron --json infra ingress restore <manifest.json>` — einen Eigentümer mithilfe von `fromGeneration`, `expectedGeneration` und `expectedOwnerRevision` zurücksetzen
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — eine initiale Sequence-1-Legacy-Origin-Übergabe zurückrollen, bevor ein weiterer Tenant beitritt
- `omnitron --json infra ingress recover` — ein unterbrochenes Veröffentlichungs- oder Takeover-Journal abgleichen

Siehe [Vom Host verwalteter öffentlicher Ingress](./infrastructure.md#host-owned-public-ingress) für Manifest-Schemas und Takeover-Voraussetzungen.

Für ein kontrolliertes Wartungsfenster behalten Sie die Domains, TLS-Einstellungen und
reservierten Ports des Eigentümers bei und verwenden `[{ "path": "/", "deny": 503 }]` für die
Locations jeder Route. Validieren und wenden Sie dies an, bevor Sie dessen Dienste oder
statische Mounts ändern. HTTPS gibt `503`, `Retry-After: 60` und `Cache-Control: no-store`
zurück; andere Eigentümer behalten ihre Routen. Bewahren Sie die vorherige Generation und
Wartungs-Owner-Revision für `infra ingress restore` auf. Öffnen Sie den Datenverkehr erst,
nachdem private Bereitschaftsprüfungen bestanden sind. Das Wiederherstellen des Ingress
ändert das Routing, nicht Anwendungsprozesse oder Daten. Die Wartung bleibt über
Daemon-Neustarts hinweg bestehen, bis eine explizite Veröffentlichung oder Wiederherstellung erfolgt.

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

Siehe [Console-Zugriff](./access.md) für Passworteingabe, Account-Paginierung und atomare Rollenänderungen. Siehe [SSH-Workspace](./terminal.md) für unabhängig verifizierte Host-Pins, Session-Eigentümerschaft und das Trennen mit `Ctrl+]`.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signiert das geprüfte Enrollment auf dem Offline-Commissioning-Host. Geben Sie `--key-file` und `--output` an, um das öffentlich signierte Enrollment zu schreiben. [Owner-Recovery](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effektive RPC-Berechtigungen vom laufenden Daemon |
| `omnitron access users` | Sicheres Account-Verzeichnis mit Fortsetzungs-Cursor |
| `omnitron access create` | Erstellt einen Account mit einem über eine verdeckte Eingabeaufforderung oder stdin eingelesenen Passwort |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Session-Widerruf |
| `omnitron access revoke` | Widerruft die Sessions eines Accounts |
| `omnitron node ssh-key` | Prüft einen Host-Fingerprint oder vertraut ihm explizit |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Listet Sessions auf, die diesem Aufrufer gehören |
| `omnitron terminal close` | Schließt ein eigenes Terminal |

## Datei-Workspace {#file-workspace}

`omnitron files` teilt sich den auditierten Console-Dateidienst. Die Befehle umfassen `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden ein beobachtetes `--version`. Für ein einzelnes Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Siehe [Datei-Workspace](./files.md) für Flags, Beispiele, Eigentümerschaft, Limits und Recovery.

Das JSON für Stack-Stop/Status enthält eine dauerhafte `stopOperation` mit Bestätigung pro Node.
Eine verlorene Antwort gilt als unbestätigt, und die CLI beendet sich mit Fehler, bis jeder
erforderliche Node den Stopp bestätigt. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Wiederholungsversuche, bestehende Allokations-Bindings und Upgrade-Voraussetzungen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was jede Komponente tut
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich tun
- [Services-Referenz](./services-reference.md) — die RPC-Oberfläche, die jeder
  CLI-Befehl anspricht
- [Console](./console.md) — das GUI-Äquivalent
