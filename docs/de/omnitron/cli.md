---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Schlagen Sie Befehle nach Aufgabenbereich nach, prüfen Sie, was eine Überprüfung autorisiert, und finden Sie den passenden Betriebsleitfaden."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "39aace3766add286"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist die zentrale ausführbare Datei. Verwaltungsbefehle nutzen Netron-RPC
über `~/.omnitron/daemon.sock`. Lokale Build-, Konfigurations- und Migrationsbefehle
werden im CLI-Prozess ausgeführt; Anwendungsmigrationen können ohne einen
laufenden Daemon ausgeführt werden.

Verwenden Sie `omnitron <group> <command> --help`, um die Optionen in Ihrer Installation zu prüfen. Diese Seite orientiert sich an der [Quellrevision im API-Index](../reference/api-index.mdx). Einige Befehle erfordern einen neueren Controller als den in einem veröffentlichten Paket enthaltenen.

## Laufenden Node prüfen {#check-a-running-node}

Beginnen Sie mit schreibgeschützten Prüfungen. Ersetzen Sie `edge` durch einen Namen aus der Liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Was Sie wissen möchten | Wo Sie nachsehen sollten |
| --- | --- |
| Welcher Code hat die Anfrage ausgelöst? | Die CLI-Version gehört zu dem Rechner, auf dem der Befehl ausgeführt wird – auch bei einer Remote-Anfrage. |
| Wurde der gesamte Node aktualisiert? | Vergleichen Sie das Paket und den Git-Commit in jeder Zeile für Backend, Owner und Guardian. Bei einer Backend-Übergabe können die anderen Rollen auf einem älteren Build verbleiben. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung und die Owner-Epoche, bevor Sie den Prozessstatus interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse enthalten. Vergrößern Sie Ihr Terminal und lesen Sie die eingerückten Prozesszeilen für Namen, Zustände und PIDs. Ein Gedankenstrich bedeutet, dass für diese Zeile keine PID übermittelt wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` zur Bestätigung von Health und Release. Ein Prozess im Zustand Online kann weiterhin auf eine Abhängigkeit warten. |

Ältere Peers lassen möglicherweise eine Version oder Kindprozesse weg. Behandeln Sie `not reported` als fehlenden Nachweis. Für die Automatisierung fordern Sie `omnitron --json remote status edge` an und prüfen die zurückgegebenen Rollen und Anwendungsgenerationen.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage aus und geben Sie die Namen aus `omnitron stack list` ein. Dieser
Builder formatiert ausschließlich schreibgeschützte Befehle. Namen verbleiben in Ihrem Browser.
Führen Sie den erzeugten Befehl selbst gegen den vorgesehenen Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie anschließend auf zwei gesunde Beobachtungen
derselben Prozesse. Passen Sie `reports` und `dev` an Ihr Projekt und Ihren Stack an.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Zwischen den Beobachtungen kann eine Ersatzinstanz online gehen.
Die CLI prüft Generation, PID und Neustart-Zähler jedes Prozesses sowie
die Nachweise zu Release, Start und Infrastruktur. Ein Identitätswechsel
startet ein neues Beobachtungspaar. Eine Zeitüberschreitung lässt den Stack unverändert.

Wenn eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management),
bevor Sie sich für einen Start entscheiden. Vergleichen Sie bei einer Remote-Übertragung den Vorgang
mit dem [Deployment-Protokoll](#trace-a-deployment). Sie können auch
[denselben Bereich in der Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Umgebungsvariable                | Wirkung                                                         |
| ----------------------------------------- | --------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Maschinenlesbares JSON; unterdrückt Spinner und Formatierungen  |
| `--version`                               | CLI-Version ausgeben                                            |
| `--help`                                  | Hilfe für den jeweiligen Befehl                                 |

Befehle, die `--json` unterstützen, liefern ein einzelnes `{ "ok": true, "data": ... }`-Ergebnis
auf stdout zurück; Fehler verwenden `{ "ok": false, "error": ... }` auf stderr. Die maschinenlesbare Ausgabe
ist ein expliziter Aktionsvertrag. Nicht unterstützte Befehle weisen das Flag **vor dem
Laden oder Ausführen ihrer Aktion** mit Exit-Code `2`, Fehlercode
`JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"` ab; sie führen den Vorgang nicht
zuerst aus, um sich danach über die Ausgabe zu beschweren. Dies gilt ebenso für
`OMNITRON_OUTPUT=json`, verschachtelte Befehle und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet
`JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Sein Vorgang wurde möglicherweise
abgeschlossen: Prüfen Sie den Zustand, bevor Sie es erneut versuchen. Endliche Befehle validieren ihre Ausgabe
und leeren stdout sowie stderr vor dem Beenden vollständig, sodass große Log-Exporte auch dann komplett bleiben,
wenn sie per Pipe an einen anderen Prozess übergeben werden. Prüfen Sie sowohl das JSON-Ergebnis als auch den Exit-Status.

## Befehlsindex {#command-index}

| Gruppe | Befehle |
| ----- | -------- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Austausch** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Lokale Runtime-Updates** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **OS-Überwachung** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Controller-Builds & -Releases** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Release-Zulassung** | `stack check-release <project> <stack> <id>` |
| **Entwicklungs-SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologie** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **App-Lebenszyklus & Watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informationen & System** | `list` (Alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoring** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Skalierung** | `scale` |
| **Diagnose** | `doctor`, `inspect`, `exec`, `env` |
| **Datenbankschema** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux-Systemauslieferung](./cluster.md#linux-system-delivery), [Gateway-Staging](./releases.md#prepare-gateway) |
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

## Topologie-Arbeitsbereich {#topology-workspace}

`omnitron topology refresh <project> [stack]` erfasst Bootstrap-Abhängigkeitsdeklarationen
explizit in einer privaten SQLite-Datenbank, ohne Anwendungen zu starten. Der Befehl erfordert Admin-Rechte,
nutzt begrenzte separate Leseprozesse und gibt Fehler pro Anwendung zurück, während
die zuletzt erfolgreich erfassten Metadaten erhalten bleiben. Lesezugriffe auf den Graphen bleiben für Viewer verfügbar.
Aktualisieren Sie nach Neubauten von Anwendungen oder Abhängigkeiten; prüfen Sie Quell-/Erfassungszeiten sowie
Abdeckungswarnungen mit `project topology` oder `topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um die
Deklarationen eines vorbereiteten Kandidaten für einen eigenständig verwalteten lokalen Stack einzulesen.
Der Administrator kann sie erfassen, während das vorherige Release noch läuft. Siehe
[Vorbereitung lokaler Releases](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte und beobachtete
Platzierung aus. `export` schreibt portables JSON; `draft <project> <stack> <file>` speichert einen
revisionsgeschützten Entwurf; `plan` validiert ihn; `apply <project> <stack> <plan-id>`
akzeptiert dieses Ziel. Die Akzeptanz ändert weder die ausführbare Konfiguration noch führt sie eine
Migration aus. Siehe [Topologie-Prüfung, Berechtigungen und Limits](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig
`omnitron.migrations.ts`. `--config` wählt eine Konfiguration aus; `--daemon` wählt explizit die
Daemon-Datenbank aus. `up --dry-run` zeigt eine Vorschau an, `up --to NAME` wählt ein Präfix aus und
`down --steps N` macht ein Suffix rückgängig. `verify` beendet sich mit Exit-Code 2, wenn die Integrität
unbekannt oder nicht übereinstimmend ist. Direktes `up` und `down` erfordern eine eigenständige Installation. Verwenden Sie für eine Schema-Änderung eines geclusterten Controllers den geprüften Backend-Schema-Workflow. Siehe [Migrationskonfiguration und Wiederherstellung](./migrations.md).

## Backend-Austausch {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon eine residente Ausführung unterstützt. `backend upgrade <sealed-dist> --check` validiert ein Kandidaten- und ein Rollback-Artefakt. Ohne `--check` ersetzt es ausschließlich ein Backend im Resident-Modus. `backend abort <checkpoint>` bricht die Vorbereitung vor der Stilllegung ab; `backend recover <checkpoint>` verweigert das Verdrängen eines nicht zugehörigen aktiven Backends, kann jedoch einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde. Übergeben Sie `--check` (`omnitron --json backend recover <checkpoint> --check`) für eine schreibgeschützte Inspektion einer unterbrochenen Aktivierung, solange die öffentliche Backend-API nicht verfügbar ist; `--check` gewährt niemals Kontrolle, schreibt keine Quittungen und startet kein Backend. Führen Sie bei einer verwalteten macOS-Benutzerinstallation, deren wiederhergestellte vorbereitete Quelle ein Bereitschaftszertifikat veröffentlicht hat und anschließend unter einem `unconfirmed`-Hold beendet wurde, `omnitron --json backend recover --certified-source --check` zur Inspektion des zertifizierten Datensatzes aus sowie `omnitron --json backend recover --certified-source --review <sha256>`, um die Fortsetzung mit demselben Release zu autorisieren, ohne dies mit einem Checkpoint-Argument oder anderen Recovery-Flags zu kombinieren. Die Übergabe von `--review` zusammen mit einem positionalen Checkpoint wird abgelehnt, damit eine Inspektion nicht versehentlich eine Wiederherstellung ausführt.

`omnitron backend install <sealed-runtime>` kopiert ein verifiziertes Release ohne Aktivierung in den dauerhaften Speicher. `omnitron backend installation --json` meldet die zugehörige Startauswahl sowie eine unvollendete Aktivierung. `omnitron backend select <sha256>` wählt ein installiertes Release nur aus, während Backend und Execution Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dies schreibt die Auswahl nach erreichter Bereitschaft fest und bewahrt das Rollback. Der stabile Launcher befindet sich unter `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI und behält dabei den separaten Management-Bootstrap für die Wiederherstellung bei. Falls ein früheres Update den Launcher auf einem älteren Release belassen hat, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dadurch wird die ausgewählte installierte Runtime verifiziert und der Launcher unter der Installationssperre atomar aktualisiert. Es wird weder ein anderes Backend ausgewählt noch werden Services oder Anwendungen neu gestartet, und eine unvollendete Aktivierung wird abgelehnt. Routineaufrufe für Hilfe und Version lesen die private Auswahl, ohne die vollständige Backend-Artefakt-Zulassung zu wiederholen; Backend-Starts und -Übergänge verifizieren weiterhin die vollständige versiegelte Runtime.

Installieren Sie den Kandidaten, bevor Sie einen Owner-Neustart einplanen, und führen Sie anschließend dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check
```

Das Ergebnis identifiziert das aktuelle und das vorgeschlagene Release sowie den Migrationsumfang. Sie können diese Prüfung ausführen, während Anwendungen online sind. Die Auswahl wiederholt die Prüfungen unter der Installationssperre, nachdem Backend und Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht seine vollständige SQLite-Migrationsregistrierung in beiden Releases. Controller, registrierte Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Registrierungen. Geänderte Worker-Migrationen erfordern einen separaten Datenübergang. Eine erfolgreiche Prüfung der Kaltauswahl begründet keine Live-Owner-Kompatibilität. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Die Warm-Backend-Prüfung erfordert `backendHandoffReviewProtocol: 1` auf dem Controller und dem Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften Controller, den Konfigurations-Digest sowie die exakten Backup-Versuche. Beim Anwenden können nur diese eigenen Versuche über ihre Journal-Revisionen abgebrochen werden. Der Kandidat validiert vor der Stilllegung weiterhin den eingefrorenen Checkpoint; die Prüfung veröffentlicht kein Recovery-Zertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang. Ein eigenständiges Upgrade führt in demselben Befehl eine frische Zulassung durch; ein separates `--check` ist eine Inspektion und keine dauerhafte Freigabe. Fleet- und local-sync-Pläne behalten ihre geprüfte Autorisierung über Aufrufe hinweg bei.

Für unterstützte unabhängige Services zeichnet `omnitron backend guardian prepare <sealed-runtime>` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan>` wendet ihn an oder setzt ihn fort, während Execution Owner und Anwendungsprozesse erhalten bleiben. Das bestehende Backend-Release wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank und speichert einen Plan für explizit geprüfte kompatible Erweiterungen. `omnitron backend schema apply <plan>` wendet ihn unter der gemeinsamen Migrationssperre an oder setzt ihn fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie die exakte Datenbankhistorie. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder Rollback zwischen dessen beiden versiegelten Releases. Legacy-Bridges, geänderte Definitionen, fremde Datenbanken und lokale Node-Schema-Übergänge werden abgelehnt.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine Kaltauswahl nach einer bereits angewendeten Master-Erweiterung zu. Der Befehl prüft die privat veröffentlichte Quittung, die ursprünglichen versiegelten Releases, die tatsächliche Datenbank und die vollständige Migrationshistorie. Ein späterer Kandidat muss exakt denselben Master- und Node-Migrationsbaum wie das Ziel des Plans aufweisen. Der Befehl inspiziert lediglich die Datenbank; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Die eigentliche Auswahl erfordert weiterhin ein gestopptes Backend und einen gestoppten Owner. `--check` führt zudem die reguläre Infrastrukturprüfung durch und kann ablehnen, solange ein anderer Vorgang noch nicht abgeschlossen ist.

Verwenden Sie für `backend upgrade --check` die CLI des Kandidaten. Sie prüft vor dem Draining oder Delegieren die deklarierten Lifecycle-Verträge des Owners; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, wenn das Backend diese meldet.

### Wiederherstellung nach einem Execution-Owner-Absturz {#recover-after-an-execution-owner-crash}

Ein unsauberes Beenden des Owners kann Anwendungsprozesse aktiv belassen. Ein neuer Owner kann deren native Prozess-Handles nicht übernehmen, und der reguläre Start verweigert eine unsaubere Quittung aus demselben Boot-Vorgang. Sichern Sie die Absturznachweise und bereiten Sie ein Node-spezifisches Draining sowie Rollback vor, bevor Sie überlebende Anwendungen stoppen.

Unter macOS mit launchd oder Linux mit systemd-Systemdiensten versiegelt `omnitron backend owner-reconcile prepare <worker-pids>` einen privaten Wiederherstellungsplan. Geben Sie jede vor dem Absturz aufgezeichnete Anwendungs-, Worker- und Nachfolge-PID als kommagetrennte Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslebensdauern, den Host-Boot, konfigurierte Services, das Controller-Journal sowie die unsaubere Owner-Quittung. Linux erfasst zudem die konfigurierten cgroups; macOS erfasst die launchd-Domain, die native Boot-Sitzung, beobachtete Nachfolgeprozesse und deren beibehaltene Prozessgruppen. Der Befehl schreibt ausschließlich private Plan-/Siegeldatensätze; er öffnet kein SQLite, stoppt keine Services und sendet keine Signale an Anwendungen. Geänderte oder veraltete unversiegelte Pläne erfordern eine erneute Vorbereitung.

Nach dem separat genehmigten Draining setzt `omnitron backend owner-reconcile acknowledge <absolute-plan>` voraus, dass die alten Owner-Identitäten beendet sind, beide konfigurierten Services gestoppt wurden, beobachtete Ownership-Gruppen leer sind, jede aufgezeichnete Lebensdauer erloschen ist und Execution-Sockets im Kernel fehlen. Unbekannte oder unvollständige Beobachtungen sowie eine geänderte Konfiguration, ein geändertes Journal, eine geänderte Boot-Sitzung oder ein geänderter Plan führen zur Ablehnung der Wiederherstellung. Nur ein nachweislich verwaister Owner-Socket darf entfernt werden. Die ursprüngliche unsaubere Quittung wird archiviert; sie wird niemals geändert, um ein sauberes Herunterfahren vorzutäuschen.

Unter macOS deckt dieser Nachweis die angegebenen Identitäten, beobachtete Nachfolgeprozesse und beibehaltene Prozessgruppen ab. Reguläre launchd-Benutzer verfügen über keine zu cgroups gleichwertige Eingrenzung: Ein bereits abgekoppelter und neu zugeordneter Prozess, der nie in dieser Kohorte aufgezeichnet wurde, lässt sich nicht zuverlässig ermitteln. Schließen Sie unabhängig aufgezeichnete Nachfolgeprozesse ein und auditieren Sie das Draining; werten Sie eine leere Prozessnamensuche nicht als Nachweis. Native Beobachtungen über `ps`, `launchctl`, `sysctl` und `lsof` müssen allesamt erfolgreich sein.

Die macOS-Boot-Grenze verwendet `kern.bootsessionuuid`, gemeinsam mit der Inspektion der Prozesslebensdauer. Historischer `kern.boottime`-Text kann driften, während derselbe Kernel weiterläuft; ein geänderter Zeitstempel beweist niemals einen Neustart. Eine unsaubere Legacy-Quittung erfordert einen expliziten Abgleich, selbst wenn ihr Text abweicht. Ein neuer Plan bindet die aktuelle UUID und bewahrt dabei die vollständige ursprüngliche Quittung sowie deren Hash. Alte Pläne auf Basis von Boot-Zeit-Text müssen neu vorbereitet werden. Echt saubere Legacy-Quittungen bleiben für den normalen Start berechtigt. Veraltete oder fehlerhafte Log-Writer-Identitäten bleiben unbestätigt, solange ihre PID aktiv ist; Diagnosen erläutern die Unsicherheit, und die Wiederherstellung fährt erst fort, nachdem das native Beenden festgestellt wurde.

Ein kompatibler Ersatz-Owner verbraucht die Bestätigung einmalig unter einer Kernel-Sperre, bevor Anwendungen gestartet werden. Linux verwendet `flock`; macOS verwendet sein natives `lockf`. Node behält den gesperrten Dateideskriptor bei, nachdem der Helper beendet wurde; der Prozessabbruch gibt ihn frei, ohne eine Lock-Datei zu löschen oder einer veralteten PID zu vertrauen. Ein dauerhafter Verbrauchsdatensatz verhindert zudem eine Wiederholung, wenn die abschließende Veröffentlichung der Bestätigung fehlschlägt. Diese privaten Datensätze schützen vor versehentlichen Race Conditions und unterbrochener Wiederherstellung; sie sind keine Attestierungen gegenüber einem anderen Prozess mit derselben Dateisystem-UID.

Ein fehlgeschlagener Start erfordert einen neuen Plan und neue native Nachweise. Eine ältere Runtime ohne diesen Wiederherstellungsvertrag kann erst wiederhergestellt werden, nachdem ein Ersatz ein echt sauberes Herunterfahren abgeschlossen hat. Versprechen Sie nach einem weiteren Owner-Absturz kein bedingungsloses Rollback auf eine alte Binärdatei. Eine automatische Übernahme verwaister Prozesse ist nicht implementiert.

Siehe [Anforderungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` ist für die Verifizierung nativer Artefakte zuständig. `omnitron runtime update` steuert einen geprüften Übergang der lokalen Überwachung, der Console und der erfassten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Die versiegelten Dateien, Links, Ausführungsbits und die Host-Kompatibilität überprüfen, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Den verifizierten Kandidaten installieren sowie die aktuelle Installation, die Stack-Auswahlen, die Infrastruktur und den Wiederherstellungsplan erfassen |
| `omnitron runtime update apply <digest>` | Genau diesen SHA-256-Plan erneut prüfen und einmalig anwenden |
| `omnitron runtime update status [digest]` | Den dauerhaften Beleg offline lesen. Bei Angabe eines Digests wird zusätzlich der installierte Kandidat geprüft. |
| `omnitron runtime update reconcile <digest>` | Einen vollständig beobachteten aktiven Kandidaten akzeptieren, ohne einen Vorgang zu stoppen, zu starten oder erneut abzuspielen |
| `omnitron runtime update recover <digest>` | Eine unterbrochene Zulassung vor dem Herunterfahren freigeben oder nach einem Prozessübergang die vorherige Installation wiederherstellen und prüfen |
| `omnitron runtime update reserve <directory>` | Vor dem Build einen temporären Build-Arbeitsbereich unter der lokalen Bereinigungssperre registrieren |
| `omnitron runtime update discard <directory>` | Einen registrierten temporären Build-Arbeitsbereich freigeben und entfernen, sobald er nicht mehr benötigt wird |

Setzen Sie `OMNITRON_UPDATE_PROGRESS=1`, um während `omnitron --json runtime update` zeilenweise getrennte Fortschrittsereignisse auf stderr auszugeben. Für einen unveränderten Entwicklungsumfang in einem sauberen Omnitron-Checkout prüft `pnpm exec xec update local-auto --status` den aktuellen Beleg, und `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` erstellt eine Vorschau für den nächsten qualifizierten Commit oder wendet ihn über `local-sync` an.

Um den Fortschritt während eines lokalen Updates anzuzeigen, führen Sie `omnitron runtime update status` aus. Agents können `omnitron --json runtime update status --journal` verwenden, um den Beleg auch dann auszulesen, wenn der Daemon beendet oder der Kandidat nicht verfügbar ist. `receipt.phaseEnteredAt` zeichnet den Zeitpunkt auf, zu dem der Updater jede Phase erstmals betreten hat. Für einen verifizierten ausführbaren Pfad fordern Sie `omnitron --json runtime update status <digest>` an.

Führen Sie Xec aus einem sauberen Omnitron-Checkout heraus aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Prüfen Sie den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Wiederherstellungseinschränkungen, bevor Sie das Update anwenden. `pnpm exec xec update local-sync --review <digest>` führt den Übergang durch und startet die aufgelisteten Anwendungen möglicherweise neu. Prüfen Sie nach einer unterbrochenen Antwort `pnpm exec xec update local-sync --status`; wiederholen Sie keinen unklaren Vorgang. Wenn der Kandidat den geprüften Zustand bereits bereitstellt, verwenden Sie `pnpm exec xec update local-sync --review <digest> --reconcile`. Die Wiederherstellung erfolgt über `pnpm exec xec update local-sync --review <digest> --rollback`. Das Cache-Verzeichnis muss für den aktuellen Benutzer privat sein. Xec verwendet eine verifizierte Runtime für denselben Commit und denselben nativen Node-Producer wieder; ein geänderter Checkout erfordert eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es außerdem den abgeschlossenen lokalen Release-Build für genau diesen Commit, diese Plattform, Architektur und Node-Version. Die Bytes werden vor der Verwendung lokal verifiziert, ohne einen weiteren Build, eine Archivkopie oder eine CI-Anfrage. Ein ungültiges ausgewähltes Artefakt schlägt bei der Verifizierung fehl, anstatt stillschweigend auf einen anderen Build zurückzufallen. Die Vorbereitung aktiviert die Runtime noch nicht.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen Dateisystem-Nachweis ihres verifizierten Ziels bei. Bei der Wiederverwendung werden Identität, Berechtigungen, Eigentümerschaft und Änderungszeit jedes Eintrags geprüft, ohne dieselben Inhalte erneut einzulesen. Eine geänderte Datei, ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig; auch das Wiederherstellen der alten Bytes kann ihn nicht reaktivieren. Ein neuer Prozess oder eine separate Kopie verifiziert unabhängig. Ein serialisierter Pfad und ein SHA-256-Hash berechtigen niemals dazu, die Verifizierung zu überspringen.

Beim Paketieren werden bis zu vier unabhängige Pakete gleichzeitig kopiert. Bei der Installation werden bis zu 16 reguläre Dateien gemeinsam auf den Datenträger geschrieben und anschließend die Verzeichnisse nach ihren untergeordneten Elementen. Jede Phase wartet auf ihre zugelassene I/O, bevor ein Fehler zurückgegeben wird, und die Installation wird erst nach erfolgreicher Verifizierung und Dauerhaftigkeit veröffentlicht. Diese Grenzen reduzieren serielle Arbeit, ohne die Zulassung für Backup, Live-Zustand oder Rollback zu verändern.

In Omnitron-Repository-Builds, die `1ffcb13c` enthalten, gibt `local-stage` den Installationsbeleg zurück, sobald die versiegelte Runtime installiert ist. `local-sync` gibt den vorbereiteten Plan zur Prüfung zurück. Ein separater Prozess gibt das temporäre Build-Verzeichnis wieder frei. Behalten Sie bei der Inspektion der Bereinigung dasselbe `OMNITRON_DEV_CACHE` bei.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jeden registrierten Arbeitsbereich, den letzten Entfernungsversuch und etwaige Fehler anzuzeigen. Führen Sie nach einer Unterbrechung `pnpm exec xec update local-cleanup` aus, um fortzufahren. Der Worker prüft vor dem Entfernen die Identität des Verzeichnisses und die Build-Sperre. Die installierte Runtime und der Update-Beleg bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung erfolgt im Hinblick auf laufende Arbeiten schreibgeschützt. Ihr Plan benennt genau die lokal eigenen Backup-Versuche, die beim Anwenden des Updates abgebrochen werden dürfen. Wiederherstellungen, unbekannte Ergebnisse und Vorgänge ohne bestätigte lokale Eigentümerschaft blockieren weiterhin die Zulassung; sie werden niemals als erfolgreicher Abbruch gewertet.

Der Gesundheitszustand der vorbereiteten Anwendung bleibt bis zur abschließenden Verifizierung die Akzeptanzuntergrenze. Bei `apply` wird ein schlechterer Zustand vor der Zulassung oder vor Prozessänderungen abgelehnt; der geprüfte Plan wird nicht durch eine schwächere Ausgangsbasis ersetzt. Eine bloße Verbesserung behält den Digest bei. Andere Änderungen, einschließlich Anwendungsgeneration, Konfiguration, Rollen und Infrastruktur, erfordern weiterhin die bestehenden Prüfungen. Vorschauen für die Kaltstart-Infrastruktur validieren beibehaltene Gateway-Generationen aus Projekt-Checkouts und kennzeichnen Ablehnungen mit typisierten `issue`-Codes (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `peer-unverified`, `peer-unhealthy`), sodass ein nicht gesunder oder nicht verifizierter Peer-Dienst getrennt vom Gateway selbst gemeldet wird. Dadurch wird eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe [Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest bei. Beim Vergleich seiner Neustart-Absicht werden ausschließlich `loadedAt`-Zeitstempel von Projekten ausgeschlossen, sodass das erneute Laden identischer Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung, Release-Auswahlen sowie Owner-/Inventar-Identitäten bleiben gebunden.

Die endgültige Abnahme beobachtet Rollen, Anwendungen, Gesundheitszustand, Quell-Watcher, beibehaltene Startdefinitionen, die Console und native Container innerhalb eines gemeinsamen Zeitlimits von 15 Minuten. Eine explizit ausstehende Start- oder Bereitschaftsbeobachtung kann sich innerhalb dieses Budgets stabilisieren. Eine geänderte Absicht oder fremde Eigentümerschaft führt sofort zur Ablehnung. Ein verlorener Lesevorgang oder eine abgelaufene Beobachtung protokolliert `recovery-required`, ohne einen möglicherweise gesunden Kandidaten automatisch auszumustern. Prüfen Sie den Beleg und gleichen Sie den vollständigen aktiven Zustand ab, oder fordern Sie eine Wiederherstellung an; keiner der beiden Vorgänge wiederholt einen unklaren Start.

Eine mit `af43c7e3` erstellte CLI meldet das abgelaufene Budget in `details.timeoutMs`. Wenn ein Subsystem eine ausstehende Beobachtung gemeldet hat, nennt `details.lastObservation` dessen Phase, Grund und jede gemeldete PID. Derselbe Grund erscheint in `receipt.error`, wenn Sie das Update offline prüfen. Eine `console`-Beobachtung kann eine ausstehende Console-Veröffentlichung identifizieren. Eine `applications`-Beobachtung kann die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Beim Anwenden des geprüften Digests wird zunächst `draining` protokolliert. In Builds, die `d52ccdde` enthalten, weist ein Plan mit `consolePublication` den neuen nginx-Container zu, während die aktuelle Console und die Anwendungen noch aktiv bedienen. Seine native ID, der Port, die Konfiguration und der eingehängte Build müssen mit dem Plan übereinstimmen. Der Beleg zeichnet Beginn und Ende der Zuweisung in `consoleAllocation.target` auf. Sobald die alte Console ihre Adresse freigibt, startet der Controller genau diesen Container und liest seinen Build-Stempel über HTTP aus. Eine verlorene Docker-Antwort wird anhand der aufgezeichneten ID abgeglichen.

Auf einer macOS-Instanz mit `d52ccdde` kann launchd das Stoppen des Dienstes abschließen, während sein ursprünglicher nginx-Container noch den Namen und Port der Console besitzt. In diesem Fall meldet das Update `The canonical Console belongs to another allocation` und hält den Anwendungsstart an. Derselbe Fehler kann die Wiederherstellung auf diesem Build blockieren. Prüfen Sie die ursprüngliche ID in `plan.consolePublication.containerId`, den Zuweisungsbeleg und den über HTTP ausgelieferten Build, bevor Sie eine betreute Wiederherstellung einleiten. Bewahren Sie den vorhandenen Container und seine Konfiguration auf, bis die aktive Identität eindeutig festgestellt wurde.

Der mit `d1068168` erstellte Coordinator prüft nach dem überwachten Herunterfahren, welcher Container den öffentlichen Namen hält. Er gibt den geprüften Vorgänger anhand seiner vollständigen Docker-ID frei, bevor er den ausgewählten Controller startet. Verliert Docker die Antwort, beobachtet die Wiederherstellung diese ID anhand desselben Ausmusterungsbelegs. Ein anderer Container unter dem öffentlichen Namen blockiert den Vorgang. Bei einer erneuten Prüfung einer bereiten Zuweisung bleibt der Zeitpunkt erhalten, zu dem sie erstmals bereit wurde.

Bei der Zulassung pausiert der Controller neue Backups und kann die im Plan aufgeführten unvollendeten Versuche abbrechen. Ein Versuch, der bereits abgeschlossen wurde, wird beobachtet, ohne ihn erneut abzuspielen. Der Controller verlangt anschließend ein aktuelles Wiederherstellungszertifikat und eine unveränderte Neustart-Absicht, bevor er irgendeinen Prozess stoppt. Ein neuer Backup-Versuch oder eine geänderte aktive Revision erfordert eine neue Prüfung. Der aktive Controller kündigt für diesen Zulassungsvertrag `runtimeRestartAdmissionProtocol: 1` an.

Die Pause überdauert den Backend-Austausch: Der neue Controller liest denselben nativen Update-Beleg, bevor er Zeitpläne wiederherstellt und Backup-Effekte zulässt. Gespeicherte Zeitpläne werden fortgesetzt, nachdem `accepted`, `rolled-back` oder `aborted` persistiert wurde, selbst wenn die CLI-Antwort verloren ging. Während des Haltens prüft ein einzelner bereichsbezogener Observer den Beleg nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und überschreibt keine Zeitpläne des Betreibers. `omnitron backup schedules` meldet die Pause; sein JSON-Feld `admission` enthält den Update-Digest/die Update-Phase oder einen `unconfirmed`-Grund, falls der Nachweis fehlt oder ungültig ist.

Schlägt die Zulassung vor dem Herunterfahren fehl, hebt das Update seine eigene Pause auf und protokolliert `aborted`; Anwendungen laufen ohne Rollback-Neustart weiter. Eine verlorene Freigabebestätigung belässt `draining` im Beleg. Die Wiederherstellung dieser Phase gibt lediglich die Zulassung desselben Plans frei, ohne Anwendungen zu stoppen oder wiederherzustellen. `omnitron backend status` meldet weiterhin alle Aktivitäten und Wiederherstellungsblocker.

Das Rollback-Backend muss ebenfalls den geprüften Stack-Start unterstützen, es sei denn, jeder Stack verfügt bereits über exakt dieselbe gespeicherte Prüfung zur Infrastrukturerhaltung. Die Installation eines neuen Kandidaten fügt diese Fähigkeit der vorherigen Runtime nicht hinzu. Prüfen Sie bei einer älteren Installation zunächst einen reinen Backend-Übergang mit `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Nachdem dieser Übergang geprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor. Der reine Backend-Schritt bewahrt den Owner und die Anwendungen; der anschließende lokale Plan deckt deren Neustart ab und behält das aktualisierte Backend für ein Owner-Rollback bei. Siehe [Backend-Übergabe](./backend-handoff.md) für den Umfang und den Wiederherstellungsvertrag.

Programmatische Verifizierer importieren `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` oder `runtimeDigestRecord` aus `@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` gibt eine `assertUnchanged()`-Prüfung für einen verifizierten Dateisystem-Snapshot (`RuntimeArtifact`) zurück. Ein geänderter Snapshot macht den Nachweis ungültig; er ist keine dauerhafte Berechtigung zur Ausführung oder Aktivierung.

## Ein Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem Vorgang ab, den Sie verfolgen. Eine abgeschlossene Übertragung bestätigt lediglich die Zustellung. Prüfen Sie den Start und den Zustand jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie die fixierten Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Inspektion | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich der Umgebungswerte. Halten Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Wiederherstellungskopie verifizieren | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Knoten. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` nutzt den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erzeugt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Knoten gebunden ist. Ihr QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem fixierten Verifier und der Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie die Blocker, bevor Sie etwas stoppen. |

### Eine verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Prüfen Sie zunächst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich liest Quittungen aus. Eine fehlende Antwort allein gibt keinen Aufschluss darüber, ob der Empfänger bereits gehandelt hat.

- Für ein ausgewähltes Release **bestätigen Sie die laufenden Generationen** mit `omnitron stack confirm-start <project> <stack>`. Geben Sie das ursprüngliche `--release`, den `--manifest`-Digest und die `--node-id` an. Dies prüft die laufenden Anwendungen, ohne eine weitere Kopie zu starten.
- Für einen vollständigen Stopp **bestätigen Sie den ursprünglichen Vorgang** mit `omnitron stack confirm-stop <project> <stack>`. Gleichen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Für ein unterbrochenes lokales Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen, die nach dem Fehlschlagen einer Voraussetzung übersprungen wurden. Verifizieren Sie die vorgeschlagene Liste, bevor Sie `--review` angeben.

### Eine unterbrochene Installation untersuchen {#inspect-an-interrupted-installation}

Verwenden Sie bei einer unterbrochenen passiven Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspektor. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und verifizieren Sie die Host- und Neustart-Nachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder das lokale Gegenstück `omnitron service recover-stage-fence` verwenden.

`omnitron service recover-installation` prüft einen abgestürzten Installer und dessen Lease. Ziehen Sie nur das geprüfte Lease auf der registrierten Instanz zurück. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie dessen Quittung beim Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt `omnitron.config.ts` automatisch im aktuellen Arbeitsverzeichnis oder in einem übergeordneten Verzeichnis.

| Option | Auswirkung |
| --- | --- |
| `-c, --config <path>` | Expliziter Pfad zu `omnitron.config.ts` |
| `-p, --project <name>` | Initialer Projektname (Standard: automatische Erkennung aus dem CWD) |
| `-f, --foreground` | Daemon direkt am Terminal oder Supervisor ausführen |
| `--no-infra` | Bereitstellung der Docker-Infrastruktur überspringen |
| `--no-watch` | Dateiüberwachung daemon-weit deaktivieren |
| `--master` | Erster Start: als Master in einem Cluster konfigurieren |
| `--slave [host:port]` | Erster Start: als Slave konfigurieren; optionale Master-Adresse |
| `--webapp` / `--no-webapp` | Automatischen Start der Console-UI umschalten |

Der Start im Vordergrund übergibt die Kontrolle an den Daemon-Lebenszyklus, nicht an den Exit-Handler der CLI. Der Prozess stellt nach der Initialisierung weiterhin RPC bereit; Titan übernimmt das Herunterfahren. Wenn der Daemon bereits läuft, meldet ein weiteres `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon — fährt jedes verwaltete Projekt, jeden Stack und jeden Infrastruktur-Container dieser eigenständigen Installation geordnet herunter. Unterstützt das globale `--json` und endet mit einem Exit-Code ungleich null, wenn das Herunterfahren fehlschlägt oder der Daemon nicht erreichbar ist.

### `omnitron release preflight` {#omnitron-release-preflight}

Prüft die Verfügbarkeit von Build-Tools, die konfigurierte Builder-Kapazität, aktive und eingereihte Jobs sowie die Unterstützung für die Veröffentlichung im Shared Store. Unterstützt `--json` für CI- oder Pipeline-Gates.

### `omnitron release builds [project]` {#omnitron-release-builds}

Listet Build-Jobs des Controllers auf, optional eingeschränkt auf ein registriertes `[project]`. Unterstützt `--json` für Agenten- oder CI-Clients.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Liest einen einzelnen Build-Job anhand seiner ID aus, einschließlich seiner Gates, des Fortschritts und des letzten Fehlers. Übergeben Sie `--follow`, um Phasenübergänge zu verfolgen, bis der Job abgeschlossen ist; unterstützt `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Bricht einen eingereihten oder laufenden Build-Job anhand seiner ID ab, ohne Slots anderer Projekte zu beeinträchtigen. Unterstützt `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Liest die Deployment-Zulassungsentscheidung für einen lokalen oder entfernten Stack über dieselbe schreibgeschützte Methode wie der Deployment-Dialog der Console aus. Unterstützt `--json` und endet bei Ablehnung mit einem Exit-Code ungleich null.

| Option | Auswirkung |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: prüft einen Anwendungsneustart auf demselben Owner mit beibehaltenen Containern |
| `--prepared <digest>` | prüft eine exakt vorbereitete Ersatzquelle erneut |
| `--recovery-release <id>` | prüft ein Rückkehr-Release, das für Schreibvorgänge auf dem migrierten Schema qualifiziert ist |
| `--recovery-run <uuid>` | native Qualifizierungslauf-ID für das Recovery-Release |
| `--recovery-probe <commit>` | vollständiger Git-Commit der qualifizierten Anwendungs-Recovery-Probe |
| `--first-write` | untersucht überwachte Anwendungen und die First-Write-Zulassung für eine additive Migration |
| `--verify-run <uuid>` | liest eine native geschlossene physische Kopie während der First-Write-Inspektion erneut ein |

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon über seinen Socket antwortet. Exit-Code `0` bedeutet erreichbar; ein Wert ungleich null bedeutet, dass der Daemon gestoppt oder nicht erreichbar ist. Unterstützt `--json`.

### `omnitron kill` {#omnitron-kill}

Beendet den lokalen Daemon-Prozess zwangsweise, wenn `omnitron down` nicht reagiert. Führt kein geordnetes Draining der Anwendungen durch; prüfen Sie anschließend die laufenden Prozesse und Owner-Quittungen.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im Resident-Modus hält der Owner die Anwendungen am Laufen, während der unabhängige Guardian das Backend überwacht. Im Coupled-Modus verwaltet der Daemon auch die Anwendungsprozesse, sodass ein Ausfall des Daemons diese unterbrechen kann. OS-Überwachung und Anwendungsüberwachung haben getrennte Zuständigkeiten.

| Befehl | Auswirkung |
| --- | --- |
| `omnitron service install` | OS-Überwachung registrieren; der Resident-Modus erfordert ein gestopptes Backend und einen gestoppten Owner |
| `omnitron service install --prepare` | Unabhängige Owner-/Backend-Dienstdefinitionen vorbereiten, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vorbereiten |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Dienstkonto veröffentlicht seinen geprüften Überwachungsdatensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Installation und Start erfordern die exakte Prüfung. |
| `omnitron service uninstall` | Überwachten Daemon stoppen und den Dienst entfernen |
| `omnitron service status` | Zeigt an, ob das Betriebssystem überwacht und welchen Status es meldet |

Bei der Vorbereitung werden beide Rollen standardmäßig auf die ausgewählte versiegelte Runtime gesetzt. `--owner-runtime` wählt einen anderen bereits installierten, verifizierten Owner anhand seines vollständigen SHA-256 aus. Dessen native ausführbare Datei und deklarierte Fähigkeiten müssen den Anforderungen des ausgewählten Backends genügen. Installieren Sie nach dem geprüften Herunterfahren mit demselben Owner-Hash, dem ausgewählten Backend-Hash und dem Dienstbereich. Wiederholen Sie `service install --prepare` im gestoppten Zustand, um andere installierte Rollen zu prüfen. Der gespeicherte Plan muss weiterhin zu derselben Instanz, demselben Ausführungsverzeichnis, demselben Bereich und denselben nativen Diensten gehören; seine validierte private Umgebung bleibt exakt erhalten, einschließlich Geheimnissen, die in der aktuellen Shell fehlen. Ungültige gespeicherte Datensätze verweigern die Vorbereitung. Die Installation behält den strikten Rollenabgleich unter der Runtime-Operationssperre bei und erfordert gestoppte Prozesse sowie ruhende native Dienste; eine fehlende PID allein reicht nicht aus. Sie stoppt keine Dienste, wählt keinen Fallback aus und aktualisiert die Fähigkeiten eines alten Owners nicht automatisch. Reine Backend-Updates verwenden `backend upgrade` und behalten den aktuellen Owner bei.

| Plattform | Bereich (`--scope user\|system`) | Was geschrieben wird |
| --- | --- | --- |
| macOS | `user` (Standard für Master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` im Resident-Modus) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |
| Linux | `system` (Standard für Slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` im Resident-Modus) |

**Neustarts erfolgen nur bei Abstürzen**, sodass `up` und `down` ihre bisherige Bedeutung behalten. Ein geordnetes `omnitron down` endet mit Exit-Code 0 und bleibt gestoppt; ein Absturz oder ein `SIGKILL` endet irregulär und löst einen Neustart aus (`KeepAlive={SuccessfulExit:false}` unter launchd, `Restart=on-failure` unter systemd). Durch die Installation des Dienstes bleibt `down` weiterhin nutzbar.

Im Coupled-Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die auch `omnitron up` forkt — ein Daemon-Codepfad mit zwei Startern —, und dieser Einstiegspunkt hält eine Single-Instance-PID-Sperre, sodass beide sich niemals gleichzeitig binden können.

## Entwicklungs-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Quellanwendung vor dem Start deren bestehende esbuild-Kontexte. Eine reparierte Paketinstallation wird erneut aufgelöst, selbst wenn sich keine Quelldateien der Anwendung geändert haben. CLI und RPC melden nur dann Erfolg, wenn Anwendungen bestätigt online sind; prüfen Sie einen fehlgeschlagenen oder noch laufenden Start, bevor Sie es erneut versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | Bereitet den pnpm-Hook des Consumer-Workspace und die Distributions-Lockfile vor |
| `omnitron sdk dev [checkout]` | Wählt ein lokales SDK aus und überwacht es; `--stack <name>` aktiviert die Aktualisierung überwachter lokaler Anwendungen; `--reuse-only <digest>` verwendet einen verifizierten Build ohne erneutes Bauen wieder |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Erstellt das SDK, startet einen gestoppten lokalen Arbeitsbaum auf geprüfter Infrastruktur und setzt die Überwachung fort. Fügen Sie `--no-watch` für einen einzelnen Durchlauf hinzu. |
| `omnitron sdk status [--stack <name>]` | Überprüft Importe und zeigt die aktive Quelle an. Bei einem Stack werden dessen SDK-Ausgaben und aktuelle Owner-Generationen mit den aufgezeichneten Refresh-Belegen verglichen. Unterstützt globales `--json`. |
| `omnitron sdk prepare [checkout] --check` | Ermittelt, ob die nächste Entwicklungsauswahl einen Wiederherstellungs-Snapshot benötigt. Lassen Sie `--check` weg, um ihn beizubehalten, während Consumer Anfragen bedienen. |
| `omnitron sdk reconcile --stack <name> --check` | Prüft einen aufgezeichneten SDK-Start gegen den Owner. Lassen Sie `--check` weg, um einen bestätigten Start zu verifizieren. |
| `omnitron sdk adopt --stack <name> --check` | Prüft bei gestoppten Consumern die aktuellen Dateien. `--review <digest>` akzeptiert den geprüften Zustand und behält den früheren unsicheren Versuch im Verlauf. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Stellt einen geprüften, eingefrorenen Registry-SDK-Übergang mit expliziten Rollback-Artefakten wieder her oder bereitet ihn vor |
| `omnitron sdk vendored` | Stellt die committeten SDK-Archive wieder her und überprüft deren Lockfile-Integrität, installierte Dateien und transitive Pakete |
| `omnitron sdk recover [--stack <name>]` | Stellt beibehaltene SDK-Bytes und Abhängigkeitsbindungen ohne erneutes Bauen oder Installieren wieder her |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl ist maschinenlokal. Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl erstellt keinen Hintergrund-Watcher. Lassen Sie diesen Befehl laufen oder starten Sie ihn nach dem Beenden erneut.

`recover` erfordert einen beibehaltenen Übergang mit verifiziertem Dateieigentum und gestoppten Quellanwendungen. Mit `--stack` wird zusätzlich der benannte lokale Stack geprüft. Der Befehl verweigert das Überschreiben nicht zugehöriger Änderungen oder Ausgaben, deren Eigentum vor einem unterbrochenen Build oder einer unterbrochenen Installation nicht aufgezeichnet wurde. Die Wiederherstellung stellt Bytes und Bindungen wieder her; sie startet Anwendungen weder neu noch bescheinigt sie deren Betriebsbereitschaft. Prüfen Sie `sdk status` und den geprüften Stack-Zustand, bevor Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 überprüft `sdk status` außerdem die aktuellen Turbo-Build-Eingaben, den nativen Node-Producer und die Ausgabe-Digests. Ein aktueller Build wird nur dann gemeldet, wenn diese mit dem gespeicherten Build-Checkpoint übereinstimmen. Geänderte Quellen oder Abhängigkeiten, ein unvollständiger Build oder ein älterer Checkpoint erfordern einen Neubau über `sdk dev`; die Prüfung installiert, baut oder startet Anwendungen niemals neu.

Bei einem Stack, auf dem eine bestätigte Registry-SDK-Installation ausgeführt wird, überprüft `sdk status --stack` außerdem neue Anwendungsgenerationen, die durch eine Kette akzeptierter `local-sync`-Runtime-Updates erzeugt wurden (unter Verwendung der schreibgeschützten `registrySdk`-Baseline, die von `runtime update prepare` angehängt wird, wenn ein verknüpfter `registeredPath` auf sein physisches `root` aufgelöst wird und bedienende Generationen, Owner-ID, beibehaltene Stop-ID sowie Inventar über Vorbereitung, Zulassung, Wiederherstellung und Akzeptanz hinweg übereinstimmen). `registrySdk` dient ausschließlich als Baseline-Nachweis für `sdk status --stack` — es verändert niemals Installationsbelege und autorisiert weder SDK-Auswahl, Wiederherstellung, Abgleich noch Migration, und kann nicht durch einen abgebrochenen Plan, einen Rollback, ein einfaches Stop/Start, `preservationRenewal` oder einen geänderten Checkout ausgestellt werden. Während der SDK-Aufbewahrung melden Fortschrittszeilen abgeschlossene reguläre Dateien, symbolische Links und logische MiB höchstens einmal alle 2 Sekunden (sowie einmal bei `verify`).

Die SDK-Überwachung nutzt den Xec Loader zur Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; die Turbo-Eingaben entscheiden, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Eingaben in Turbo, einschließlich Generatoren und gemeinsam genutzter Konfigurationen. Nicht unterstützte oder unbegrenzte Watch-Roots erzeugen einen expliziten Fehler. Atomare Speichervorgänge werden erkannt, Änderungen zusammengefasst und während eines Builds vorgenommene Bearbeitungen im Anschluss verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine erneute Build-Schleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [Lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein Repository mit vielen benannten Stacks. Registrieren Sie das Repository einmal; Unterverzeichnis-Konfigurationen steuern Stacks zu diesem Owner bei. Informationen zu Zusammensetzung und sicherer Konsolidierung finden Sie unter [Projekte und Stacks](./projects.md).

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron project add <name> <path>` | Repository einmalig registrieren |
| `omnitron project configuration list <project>` | Eigene Konfigurationsquellen auflisten |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Alle Quell-Stacks importieren; das optionale `--registration` behält einen älteren Namespace bei |
| `omnitron project configuration detach <project> <name>` | Eine importierte Quelle als eigenständige Registrierung wiederherstellen, ohne Anwendungen neu zu starten |
| `omnitron project topology` (optionales Projekt, `--stack <name>`) | Konfigurierte Abhängigkeiten und Abdeckungswarnungen; unterstützt globales `--json` |
| `omnitron project list` (Alias `proj list`) | Registrierte Projekte auflisten |
| `omnitron project remove <name>` | Registrierung aufheben (löscht keine Dateien) |
| `omnitron project scan` | Anwendungs-Bootstraps scannen und deren Infrastrukturanforderungen melden |

Aliase: `omnitron proj` funktioniert genauso wie `omnitron project`.

## Stack-Verwaltung {#stack-management}

Ein *Stack* ist eine benannte Umgebung innerhalb eines Projekts (typische
Werte: `dev`, `staging`, `prod`). Stacks grenzen Deployments und
Infrastruktur auf eine Teilmenge der Anwendungen des Projekts ein.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron stack list [-p project]` (Alias `stacks list`) | Alle Stacks über alle Projekte hinweg (filtern mit `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Einen neuen Stack erstellen (`-t, --type local\|remote\|cluster`, Standard `local`; `-a, --apps` kommagetrennte Namen oder `all`, Standard `all`) |
| `omnitron stack delete <project> <stack>` | Einen Stack löschen |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status pro App innerhalb des Stacks (und optionales Warten auf die Bestätigung eines Remote-Deployments) |
| `omnitron stack progress <project> [stack]` | Neueste Remote-Transfer-Beobachtung pro Stack, Node und App, einschließlich der Operations-ID und einer etwaigen Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Voraussetzungsprüfungen und geplante Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Administratorvorschau oder -bestätigung von [erhaltenen Container-Beobachtungen](#revalidate-local). Belässt Anwendungen im vorgefundenen Zustand (gestoppt oder laufend). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Administratorvorschau oder -bestätigung eines [lokalen Gateway-Lua-Reloads](#reload-local-gateway) auf einem laufenden lokalen Working-Tree-Stack mit erhaltenen Containern (`--revalidate` prüft nach einem Docker-Neustart). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Eine lokale Gateway-Änderung nach einem Kaltstart prüfen, ohne Anwendungen zu starten.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Ein fehlendes Release aus dem konfigurierten Store abrufen, die Zielzulassung prüfen und Archive auf einem lokalen oder Remote-Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Den Stack starten. Ein explizites Release wird zur dauerhaften lokalen Auswahl. Spätere Starts verwenden es erneut. |
| `omnitron stack start <project> <stack> --working-tree` | Einen gestoppten lokalen Stack aus seiner registrierten Quelle starten und seine Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes bei einem bestätigten Cluster-Stopp fortsetzen. Teilweise und unbestätigte Ergebnisse werden mit einem Exit-Code ungleich null beendet. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Jedes Ziel mit `--dry-run` prüfen. Standardmäßig werden Anwendungen und Container gestoppt, während Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um Anwendungen zu stoppen und gleichzeitig Container sowie Eigentümerschaft zu erhalten. Verwenden Sie für die Ausführung denselben Modus und denselben Digest. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details anzeigen (Container, Ports) |

Ein reiner Anwendungs-Wartungsstopp deaktiviert außerdem die automatische
Anwendungsfortsetzung und erhält das ausgewählte Release. Ein Neustart des
Backends oder Owners startet ihn nicht erneut; verwenden Sie ein explizites
`stack start`. Beide Stopp-Modi teilen sich dieselben Berechtigungen, Prüfung,
Ausführungsabgrenzung und Quittungen pro Node. Ein älterer Remote-Node, der die
Beibehaltung nicht bestätigen kann, blockiert die Vorbereitung, anstatt einen
destruktiven Fallback zu erhalten. Siehe
[bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder fehlerfrei (healthy) sind, sich aber ihre
beobachtete Generation geändert hat, kann ein Administrator die Nachweise auf
dem laufenden Backend prüfen. Dies erfordert einen registrierten lokalen Stack,
der Eigentümer seiner Infrastruktur ist, eine beibehaltene Zuweisung und eine
bestehende Startfreigabe zur Infrastrukturerhaltung (`preserve`).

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

Wenn der Start eine eigene Prüfung benötigt, untersuchen Sie ihn mit
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Übergeben Sie zur Bestätigung den exakten `data.digest` an
`omnitron stack revalidate sample dev --review <digest>`. Dadurch werden die
Container erneut geprüft. Ein Ersatz-Container oder ein geänderter Owner, eine
geänderte Konfiguration oder eine geänderte Ingress-Bindung blockiert die
Bestätigung. Keiner der beiden Schritte startet Anwendungen, stellt Container
bereit, wählt ein Release aus oder führt Migrationen aus.

### Ein lokales Gateway-Lua-Modul neu laden {#reload-local-gateway}

Auf einem laufenden, eigenständig verwalteten lokalen Working-Tree-Stack mit
einem erhaltenen Gateway-Container kann ein Administrator eine einzelne
bestehende `lua/*.lua`-Datei (Modus `0644`), die zwischen zwei verschiedenen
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
noch auf die Monitor-Abgleichung wartet) zusammen mit einem 64-stelligen
SHA-256-`digest` zurück. Bestätigen Sie mit `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Der Reload testet die OpenResty-Konfiguration, speichert eine private
Intent-Quittung unter `~/.omnitron/gateway-reloads/<container-id>/checkout.json`,
sendet ein einzelnes `HUP`-Signal, wartet auf Ersatz-Worker unter demselben
Master und erneuert die gespeicherte Startfreigabe nur dann, wenn `launch` auf
`renew` steht. Geht die RPC-Bestätigung während der Bestätigung verloren,
beendet sich die CLI mit einem Exit-Code ungleich null sowie
`outcome: "unknown"` und versucht es nicht automatisch erneut; prüfen Sie den
Stack und die Vorschau erneut, bevor Sie eine weitere Aktion ausführen.

Verwenden Sie bei einem deaktivierten lokalen Stack `--retained-stop <uuid>` mit
dem aktuellen abgeschlossenen `--keep-infrastructure`-Stopp (ein kalter
Gateway-Stopp, bei dem kein aktiver Infrastruktur-Monitor läuft, setzt
`coldGateway: true` in `stack stop --keep-infrastructure --dry-run` und erfordert
eine unabhängige Bestandsbestätigung sowie ein explizites `--review <digest>`,
wobei `retainedGatewaySha256` protokolliert wird). `--revalidate` und
`--retained-stop` schließen sich gegenseitig aus, und `--retained-stop` muss
eine kleingeschriebene v4-UUID sein. Prüfen Sie jede erhaltene Container-ID,
Startzeit und jeden Lua-Hash. Behalten Sie beim Hinzufügen von
`--review <digest>` dieselben Commits und dieselbe Stopp-UUID bei. Vorschau und
Bestätigung melden `savedStart: null` und
`launch: "separate-review-required"`. Anwendungen bleiben gestoppt. Die
Gateway-Quittung autorisiert weder ein SDK noch ein Backup oder eine
Datenbankmigration.

### Neustart mit erhaltener Infrastruktur {#restart-with-preserved-infrastructure}

Prüfen Sie bei einem beibehaltenen Release den Erhaltungsstart vor der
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

Der Erhaltungsstart prüft die Release-Zulassung sowie die nativen
Infrastrukturnachweise erneut. Er überspringt Provisionierung, Setup,
Migrationen, statische Uploads und Umgebungsprovisionierung; bei einer
Abweichung wird der Start verweigert. Eine Änderung an der Runtime oder am
Installationspfad kann den früheren Digest ungültig machen und erfordert eine
erneute Prüfung.

`stack stop --keep-infrastructure` wählt dauerhaft die Erhaltungsrichtlinie
aus. Ein einfacher Start oder Autostart kann diese nicht stillschweigend durch
einen Abgleich (`reconcile`) ersetzen. Ein explizites
`--infrastructure reconcile` ist ein separat geprüfter Provisionierungs-,
Setup- und Migrationsvorgang. Siehe
[Infrastruktureigentümerschaft](./infrastructure.md#infrastructure-ownership) für
die Abgrenzung der Zuständigkeiten.

Vor einem ersten Start oder nach der Änderung einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint in der Console unter **Stacks → Diagnose**. Das JSON
enthält `checkedAt`, `durationMs`, `status`, strukturierte `checks` und eine
explizite `deferred`-Abdeckung. Exit-Code `0` bedeutet, dass die
Voraussetzungsprüfungen bestanden wurden, möglicherweise mit geplanten
Erstellungen/Downloads; `1` bedeutet, dass Blocker gefunden wurden; `2` bedeutet,
dass die Nachweise unvollständig sind oder die Anfrage fehlgeschlagen ist. Eine
erfolgreiche Voraussetzungsprüfung bescheinigt weder Datenbankmigrationen noch
den Anwendungsstart. Es werden weder Provisionierungen noch Migrationen
durchgeführt.

Lokale Docker-Prüfungen umfassen die deklarierte Container-Eigentümerschaft,
Spezifikationsänderungen, Zustand (Health), Image- und Named-Volume-Verfügbarkeit,
Bind-Mounts sowie Host-Port-Konflikte. Prüfungen auf Remote-Zielhosts bleiben
ausdrücklich unvollständig; `infra inspect` und `node check` liefern ergänzende
Nachweise. Die Projektkonfiguration ist die vom Daemon geladene Konfiguration;
laden Sie sie nach dem Bearbeiten von Projektkonfigurationsdateien neu.

### Einen gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was damit festgestellt wird |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portierbare Deployment-Deklarationen auf der qualifizierten Build-Maschine erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Die öffentliche Host-Konfiguration und die Unit-Digests für das Release und den Empfänger lesen. |
| `omnitron host-config attest <profile>` und `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration attestieren und eine kurzlebige passive Installation auf dem Linux-Empfänger autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Tickets des Empfängers installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Subadressen anhand von gesalzenen Fingerabdrücken, die von der Standardeingabe gelesen werden, gegen eine Wallet prüfen. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Release und Empfänger eines gestoppten Stacks prüfen. Das Übergeben des zurückgegebenen Digests an `--review` zeichnet diese Platzierung auf (bestätigt Starts mit `stack confirm-start --journal-run <ids...>`). |

Eine Platzierungsentscheidung legt das Ziel fest. Überprüfen Sie nach dem Start den Runtime-Zustand und die Anwendungsdaten. [Release-Lebenszyklus](./releases.md)

## App-Lebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellcode-Überwachung für eine Anwendung. Verwenden Sie `omnitron watch status <app>`, um deren Registrierung zu prüfen, `omnitron watch suspend <app>`, um sie bei laufendem Prozess anzuhalten, und `omnitron watch resume <app> <receipt>`, um diese Registrierung für zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren ein `[app]`-Argument. Ohne Angabe einer App wirken sie auf **alle** verwalteten Apps.

`start`, `stop` und `restart` geben ausschließlich Text aus und lehnen `--json` sowie `OMNITRON_OUTPUT=json` ab, bevor eine Aktion gestartet wird. Verwenden Sie `omnitron list --json` für eine strukturierte Abfrage des resultierenden Anwendungszustands.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron start [app]` | Eine benannte App über den laufenden Daemon starten. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Die ausgewählten Anwendungen stoppen. Übergeben Sie `--force`, um einen erzwungenen Stopp anzufordern. |
| `omnitron restart [app]` | Stopp + Start |
| `omnitron reload [app]` | Eine benannte überwachte Anwendung Kindprozess für Kindprozess neu laden. Klassische Anwendungen werden neu gestartet. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie `omnitron start project/test/api` oder `omnitron stop project/test/api`, um die Anfrage auf eine Prozessgruppe zu beschränken. Eine bestehende Anwendung nutzt ihre registrierte Startdefinition, auch nach einem Projekt-Reload. Bei einem Kurznamen, der von zwei Stacks geteilt wird, muss der Operator den vollständigen Namen auswählen. Fehlt ein registriertes Handle, akzeptieren start und restart eine Deklaration aus dem passenden Projekt und Stack. Wenn ein benannter Start den Daemon nicht erreichen kann, wird er mit einem Fehler beendet. Das Starten des Daemons mit `omnitron up` kann auch seine konfigurierten Stacks starten. Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen. Diese Vorgänge erfordern einen reaktionsfähigen Daemon. Überprüfen Sie nach der Meldung eines nicht verfügbaren Daemons oder einer abgebrochenen Verbindung stets den beobachteten Anwendungszustand mit `omnitron list --json`, anstatt blind einen erneuten Versuch zu starten. Verwenden Sie `omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen** dauerhaften Anwendungsausschluss in einem aktivierten Stack. Ein späterer Stack-Start oder eine Boot-Wiederherstellung kann diese Anwendung wieder starten. Betrachten Sie eine erfolgreiche Stopp-Quittung nicht als Zusicherung, dass ein Port oder eine Workload-Identität für einen Ersatz verfügbar bleibt. `stack stop` zeichnet eine dauerhafte Absicht für den **gesamten Stack** auf; es ist kein Ersatz dafür, eine einzelne Anwendung auszuschließen, während ihre Geschwisteranwendungen aktiv bleiben. Der [Scoped-Owner-Vertrag](./backend-handoff.md#owner-compatibility) stellt die zugrunde liegende Absicherung auf niedrigerer Ebene bereit, aber der öffentliche Lebenszyklus pro Anwendung legt diese Garantie noch nicht offen.

## Informationen {#information}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, danach eine pro Topologieprozess |
| `omnitron status` | Daemon-weite Übersicht (Apps, Uptime, Leader, Infrastruktur) |
| `omnitron config [--json]` | Die aufgelöste Ecosystem-Konfiguration ausgeben |
| `omnitron init [--force]` | Eine Starter-Konfiguration im aktuellen Verzeichnis schreiben. Das Überschreiben einer bestehenden Konfiguration erfordert eine Bestätigung oder ein explizites `--force`. |
| `omnitron init --existing --check` | Vorschau der Framework-Deklarationen und -Konfiguration für ein bestehendes Paket oder einen bestehenden Workspace anzeigen. |
| `omnitron init --existing` | Eine leere Anwendungs- und Stack-Konfiguration für die Registrierung schreiben. |

Das Abbrechen der Überschreibabfrage mit Strg+C erhält die bestehende Konfiguration und beendet den Vorgang mit Status `130`. Ein nicht-interaktives Ersetzen erfordert `--force`. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Fähigkeiten für einen neuen [Projekt-Starter](./projects.md#choose-a-project) aus. Für bestehende Workspaces folgen Sie der [Anleitung zur Registrierung](./projects.md#bring-an-existing-project).

**Die Kindzeilen von `omnitron list` lesen.** Jede eingerückte Zeile ist ein Eintrag der Prozesstopologie der App, und zwei ihrer Spalten drücken etwas aus, was eine einzelne Zahl nicht leisten kann.

Ein Pool-Eintrag — also einer, der `instances > 1` deklariert — führt mehrere Prozesse aus, und die Zeile gibt eine ihrer PIDs aus; daher zeigt sie auch die Anzahl der laufenden Worker an: `transform (worker) ×2`. Wenn diese Anzahl von der Deklaration in der Topologie abweicht, wird sie in Gelb als `×1/2` dargestellt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` und nicht `0`, wenn für diese Zeile keine Neustarts gezählt werden. Der Supervisor führt einen Neustart-Zähler pro Kindprozess, und ein Pool ist kein Kindprozess des Supervisors; für eine Pool-Zeile lautet die korrekte Aussage daher, dass dies nicht erfasst wird. `0` würde „nie neu gestartet“ und „nicht gezählt“ identisch aussehen lassen.

`UPTIME` ist die Laufzeit des Prozesses, dessen PID in der Zeile ausgegeben wird — nicht die der App. Ein Kindprozess, der vor einer Stunde unter einer seit einer Woche laufenden App neu gestartet wurde, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl verwendet dieselben begrenzten Kollektoren wie Console **System**. Ein benannter Node wird über das authentifizierte Mesh abgefragt. Die JSON-Ausgabe enthält das Ziel, den Erfassungszeitpunkt, die Vollständigkeit und den vollständigen Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Kollektoren. Exit-Code 1 weist auf einen nicht verfügbaren, veralteten oder unvollständigen Messwert oder auf eine zu weit vorgehende Host-Uhr hin. Das JSON enthält dennoch jede erfolgreiche Messung.

Ein Stack-Start gibt sein Ergebnis ebenfalls als JSON aus. `outcome: "confirmed"` erfordert einen laufenden Stack, alle gemeldeten Anwendungen im Status online sowie keine fehlende Infrastruktur und keine fehlenden Nodes. Eine Teilantwort enthält die betroffenen Ressourcen und setzt Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Überwachung {#monitoring}

Der Resident-Modus verwendet unabhängige Owner- und Backend-Guardian-Dienste. Siehe [Backend-Austausch](./backend-handoff.md#independent-os-supervision) für Vorbereitung, Absturzwiederherstellung, Systembereich und Grenzen bei Owner-Ausfällen.

### `omnitron logs [app]` {#omnitron-logs-app}

Logs fortlaufend anzeigen. Lassen Sie `[app]` weg, um das eigene Log des Daemons zu lesen.

| Option | Wirkung |
| ------ | ------- |
| `-f, --follow` | Neue Einträge streamen |
| `-n, --lines <N>` | Letzte N Einträge anzeigen (Standard `50`) |
| `-l, --level <lvl>` | Ein Mindestschweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsdefiniertes Level für eine exakte Übereinstimmung. |
| `-g, --grep <pattern>` | Nach regulärem Ausdruck in der Nachricht filtern |
| `--file` | Aus Logdateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--node <name-or-id>` | Replizierte Datensätze von einem registrierten Remote-Node lesen; fällt niemals auf lokale Dateien zurück |

Verwenden Sie für die Produktionsdiagnose das vollständige Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet denselben `OmnitronLogs.streamLogs`-Vertrag wie Console. `--node` und `--file` schließen einander aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe erfasst Quelle und Node; ein leeres Ergebnis beweist nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Interaktives Terminal-Dashboard, das den Live-Status pro Prozess, CPU, RSS-Speicher und Neustart-Zähler anzeigt. Drücken Sie `q` zum Beenden; lehnt `--json` ab.

### `omnitron health [app]` {#omnitron-health-app}

Kombinierter Daemon- und Anwendungs-Zustandsbericht aus `titan-health`-Indikatoren. Lassen Sie `[app]` für die vollständige Daemon-Zusammenfassung weg; unterstützt `--json` und beendet mit einem Rückgabewert ungleich null, wenn der Gesamtstatus beeinträchtigt oder fehlerhaft ist.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot der aktuellen CPU-, Speicher-, Latenz- und RPC-Zählerwerte sowie der Bestätigung des Metrikspeichers (`storage.status`). Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--local-postgres-waits` | Aggregierte Wartezeiten und Tabellenzähler mithilfe des lokalen Control-Plane-PostgreSQL-Profils untersuchen |

### `omnitron telemetry reset` {#telemetry-reset}

Administratoren können Metriken und Betriebslogs getrennt in der CLI oder Console zurücksetzen.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administratoren können eine Vorschau der Größe des ausgewählten Verlaufs mit `--dry-run` (dem Standard) anzeigen. `--scope` akzeptiert `metrics`, `logs` oder `both`. `--review` und `--receipt` erfordern eine v4-UUID in Kleinbuchstaben und können weder miteinander noch mit `--dry-run` kombiniert werden; doppelte `--scope`-, `--review`- oder `--receipt`-Flags sowie überzählige Positionsargumente werden abgelehnt. Ein Zurücksetzen löscht diesen Verlauf dauerhaft für alle Anwendungen in der PostgreSQL-Datenbank des Controllers (`public.metrics_samples` und/oder `public.logs`), einschließlich synchronisierter Kopien. Audit-Einträge, Sync-Quittungen, Logdateien, Backups und entfernte Datenbanken bleiben erhalten. In der Warteschlange befindliche oder neue Einträge können nach dem Zurücksetzen erscheinen.

Bestätigen Sie einmalig mit `--review <uuid>` in derselben Sitzung und demselben Scope innerhalb von zwei Minuten. Validierungsfehler vor dem Start melden `outcome: "not-started"`. Wenn die Bestätigungsantwort verloren geht, beendet sich die CLI mit Status `1` und gibt `{ scope, outcome: "unknown", receiptCommand }` zurück; prüfen Sie `--receipt <uuid>` mit demselben Scope, statt das Zurücksetzen zu wiederholen.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft den von der Anwendung gemeldeten Zustand, die deklarierte Bereitschaft sowie die HTTP/TCP-Erreichbarkeit. Ein laufender Prozess oder HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne Anwendungsnamen werden jede lokale Anwendung und die deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl der Text- als auch der JSON-Modus enden mit Status 1, wenn eine Prüfung beeinträchtigt oder fehlerhaft ist; die JSON-Ausgabe behält die einzelnen Prüfungen und deren Gründe bei.

### `omnitron discover` {#omnitron-discover}

Durchsuchen Sie lokale Docker-Container und registrierte SSH-Hosts über `OmnitronDiscovery.scanAll`, um von Omnitron verwaltete Prozesse und Container sichtbar zu machen, die noch nicht in der Registry erfasst sind. Nützlich bei der Übernahme einer bestehenden Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Passen Sie die Größe eines deklarierten Prozess-Pools in einer laufenden Bootstrap-Anwendung an. Der Prozessname ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht in der Größe geändert werden. Die Anzahl muss eine positive sichere Ganzzahl sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinem konfigurierten `maxInstances` (oder die deklarierte Größe, wenn kein Maximum konfiguriert ist). Ein automatischer Pool behält seine deklarierte Anfangsgröße als Minimum bei und verwendet sein konfiguriertes Maximum oder das Vierfache seiner Anfangsgröße, wenn dieses weggelassen wurde.

Dies ändert die Runtime-Zugehörigkeit bis zum Neustart. Es schreibt die Anwendungskonfiguration nicht um; ein Neustart stellt die deklarierte Größe wieder her, und die automatische Skalierung bleibt aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agents gibt `omnitron --json scale <app> <count> --process <name>` die Anfrage, die Beobachtung und `lifetime: "until-restart"` zurück. Wenn eine abgesendete Anfrage in ein Timeout läuft oder ihr Ergebnis unbekannt ist, prüfen Sie diesen Pool vor einem erneuten Versuch.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab, ohne die Anwendung zu verändern. Das alleinige Aktualisieren des Backends fügt diese Fähigkeit keinem laufenden Owner hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein Durchlauf über die gesamte Installation, der Probleme mitsamt den sie
identifizierenden Nachweisen sowie dem Befehl zu ihrer Behebung meldet.

Es liest die Datenbank direkt aus und nicht über den Daemon, da ein Daemon,
dessen Schema verloren gegangen ist, RPCs weiterhin problemlos beantwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus dem
er stammt, sodass diese Tabelle derselben Liste entspricht, die auch die
Ausgabe verwendet:

| Bereich | Was geprüft wird |
| ------- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell, ob er kürzlich neu gestartet wurde, ob er Metriken aggregiert |
| `app` | Verwaltete Apps und deren Subprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie antworten |
| `disk` | Freier Speicherplatz auf dem Instanz-Dateisystem sowie der Zustand von Linux-RAID oder NVMe. [Speicherwarnung untersuchen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, deren Zustand, ihre veröffentlichten Ports sowie vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen sowie Tabellengröße/Bloat bei `public.logs` und `public.metrics_samples` (einschließlich Alter der ältesten Zeile und Hinweis auf eine Vorschau mit `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Quelldateien, die neuer als ihre Build-Ausgabe sind, nie gebaute Quelldateien sowie ein Daemon, der älter ist als der Build, den er ausführt |
| `webapp` | Ob die Console ausgeliefert wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine Meldung, die die Fehler des Tages dominiert; Wiederholungen, die dominieren, ohne dass eine einzelne Meldung überwiegt; doppelt gespeicherte Zeilen; eine Operation, die unbegrenzt wiederholt wird |
| `alerts` | Aktivierte Alert-Regeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Speichermesswerte eingehen |
| `project` | Die Konfiguration jedes registrierten Projekts, direkt aus der Datei statt vom Daemon gelesen |
| `auth` | Welche RPC-Methoden ohne Zugangsdaten antworten und ob der Daemon von außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die von sich aus fehlgeschlagen ist, sodass eine Lücke niemals unbemerkt bleibt |

| Option | Wirkung |
| ------ | ------- |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |

Der Exit-Code ist `1`, wenn ein Befund den Schweregrad `error` hat, sodass der
Befehl als CI-Gate funktioniert.

**Was „keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht ausgeführt
werden kann, wird getrennt von einer Prüfung gemeldet, die ausgeführt wurde und
nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank zieht fünf Prüfungen mit sich und ein nicht
antwortender Daemon sieben. Ohne diesen Abschnitt sehen eine stille Prüflücke
und ein sauberes Ergebnis in der Ausgabe identisch aus, weisen einen Operator
jedoch in entgegengesetzte Richtungen.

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

`ok` bedeutet „nichts gefunden“; `complete` bedeutet „alles wurde geprüft“. Ein
Gate, das nur `ok` auswertet, kann eine gesunde Installation nicht von einer
ungeprüften unterscheiden.

Befunde tragen eine stabile `id` – `db.unreachable`, `app.port-unreachable`,
`infra.detached`, `build.stale-sources`, `auth.anonymous-surface`,
`logs.retry-loop`, `project.config-unloadable` und so weiter. Ein
`skipped`-Eintrag nennt die ID, unter der die Prüfung gemeldet hätte, oder
`prefix.*`, wenn eine Prüfung mehrere meldet.

`project.config-unloadable` sollte man kennen, bevor man darauf stößt: Der
Daemon verweigert den Start mit einer Konfiguration, die er nicht laden kann,
anstatt ohne Apps zu starten. Dieser Befund entspricht daher dem, was ein
fehlgeschlagenes `omnitron up` im Verzeichnis dieses Projekts gemeldet hätte.
Die Prüfung liest die Dateien direkt, statt den Daemon zu fragen, weil ein
Daemon, der eine vor Stunden geladene Konfiguration im Speicher hält, nicht
erkennen kann, dass die Datei seither bearbeitet wurde.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefendiagnose für eine App – bereitgestellte Services,
Speicheraufschlüsselung, ausstehende Anfragen.

| Option | Wirkung |
| ------ | ------- |
| `--graph` | Live-DI-Abhängigkeitsgraph anstelle von Speicher/Services rendern |
| `--format <mermaid|dot|json>` | Graph-Format (Standard: `mermaid`) |
| `--focus <token>` | Den Graphen auf ein Token und dessen Abschluss (Closure) beschränken |
| `--direction <ancestors|descendants|both>` | Richtung des Abschlusses (Standard: `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls als
Strings.

### `omnitron env <app>` {#omnitron-env-app}

Aufgelöste Umgebungsvariablen für eine Anwendung anzeigen (nach Zusammenführung
von Projekt-, Stack- und App-spezifischen Überschreibungen), wobei Secret-Werte
standardmäßig geschwärzt werden. Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--reveal` | Secret-Werte im Klartext anzeigen (nur `admin`; ruft `OmnitronDaemon.revealEnv` auf und protokolliert einen Eintrag im Audit-Trail) |

## Remote-Daemons {#remote-daemons}

Verwenden Sie für lokale und entfernte Knoten dieselben [Rollen- und Prozessprüfungen](#check-a-running-node).

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Einen Remote-Knoten registrieren (Standardport `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remote-Knoten auflisten |
| `omnitron remote status <alias>` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse inspizieren |

## Fleet-Operationen {#fleet-operations}

Aggregation über alle Remote-Knoten (und den lokalen Daemon).

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron fleet status` | Status über die gesamte Flotte |
| `omnitron fleet health` | Zustand über die gesamte Flotte |
| `omnitron fleet metrics` | Aggregierte Metriken über die gesamte Flotte |

Für ein registriertes Linux-System folgen Sie [Auslieferung und Übergang](./cluster.md#linux-system-delivery).
Zu Anwendungs-Assets siehe [Gateway-Staging und -Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader-Wahl) {#cluster-leader-election}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron cluster status` | Bestätigte Autorität, Grund, Lease-Aktualität, Epoche und empfängerbegrenzte Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Den aktuellen Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der
Daemon-Konfiguration.

## Secrets (im Ruhezustand verschlüsselt) {#secrets-encrypted-at-rest}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron secret set <key>` | Ein Secret über verdeckte Terminaleingabe oder stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite stdin-Eingabe für Automatisierung |
| `omnitron secret get <key>` | Ein entschlüsseltes Secret auslesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte verborgen) |
| `omnitron secret delete <key>` | Ein Secret löschen |
| `omnitron secret sync-probe-netrc <name> --key <key>` | `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` innerhalb von `0700`) aus einem Vault-JSON-Secret `{ "user", "password" }` atomar materialisieren oder rotieren – für [begrenzte JSON-RPC-Integritätsprüfungen](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` verbindet sich mit dem ausgewählten aktiven lokalen
Controller, führt einen Vault-Lesevorgang durch, validiert `<name>`
(`^[a-z0-9][a-z0-9_-]{0,62}$`) sowie druckbare ASCII-Zugangsdaten-Tokens (wobei
`"`, `#`, `\` und `:` in `user` abgelehnt werden), serialisiert konkurrierende
Schreibvorgänge über ein `0700`-Staging-Verzeichnis `.{name}.pending`, führt
`fsync` für die Datei und das übergeordnete Verzeichnis aus und benennt
`health.netrc` atomar an den Zielort um. Symlinks, Hardlinks, nicht verwaltete
Dateien, falsche Berechtigungsmodi/UIDs oder eine Größe > 4096 Bytes werden
abgelehnt; ein unterbrochener Schreibvorgang hinterlässt `.{name}.pending` und
blockiert neue Synchronisierungen, bis der Operator das Beenden geprüft und das
Staging-Verzeichnis bereinigt hat. Hängen Sie das übergeordnete Verzeichnis
schreibgeschützt in den Container ein, anstatt die Datei direkt per Bind-Mount
einzubinden.

Der Daemon speichert einen verschlüsselten Umschlag (Envelope) in seinem
SQLite-Statusspeicher; die frühere Datei `~/.omnitron/secrets.enc` dient als
Legacy-Migrationsquelle. Ein laufender Daemon besitzt die Schreibhoheit über den
Vault. Ein abgelehnter RPC-Schreibvorgang fällt niemals auf direkte
Dateiänderungen zurück.

Lassen Sie den Wert weg, um ihn ohne Echo im Terminal einzugeben, oder
übergeben Sie ihn aus einer sicheren Quelle über stdin. Die Eingabe ist auf
64 KiB begrenzt; ein abschließendes LF oder CRLF wird entfernt. Leere Eingaben
und widersprüchliche Quellen (positional/`--stdin`) werden abgelehnt.
Positionale Werte bleiben kompatibel, geben aber eine Warnung aus, da
Shell-Verlauf und Prozessargumente sie offenlegen können. `secret get` gibt den
Wert absichtlich aus; verwenden Sie den Befehl nur, wenn diese Ausgabe
beabsichtigt ist.

Hinterlegen Sie Referenzen in der Projektkonfiguration, zum Beispiel
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen
begrenzen, welche Anwendung den Wert erhält. Schreiben Sie keine Zugangsdaten
in Quelldateien, Frontend-Bundles oder Befehlsargumente. Die Verschlüsselung im
Ruhezustand entbindet nicht davon, die Vault-Passphrase, Status-Backups und das
Host-Konto zu schützen.

Beim Remote-Deployment werden aufgelöste Konfiguration und Migrationsumgebung
über den SSH-stdin-Kanal von Xec gesendet, anstatt Zugangsdaten in
Befehlsargumente einzubetten. Der bestehende Deployment-Lease grenzt diese
Operationen weiterhin ab. Die Knotenkonfiguration wird in privaten Dateien
(0600) materialisiert, sodass Anwendungen unabhängig vom Controller neu starten
können; ein Administrator dieses Hosts kann sie lesen. Die Migrationsausgabe
verwendet den gemeinsamen Diagnose-Redaktor, dennoch müssen Anwendungen selbst
vermeiden, Secret-Werte auszugeben. Fehlgeschlagene oder unterbrochene
Migrationen werden nicht automatisch wiederholt: Prüfen Sie deren Ledger, bevor
Sie entscheiden, ob sie erneut ausgeführt werden sollen.

## Deployment {#deployment}

### Projekt-Deployment — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` führt entweder eine registrierte einstufige
Deployment-Pipeline (geprüft gegen `OMNITRON_DEPLOYMENT_TARGET` – siehe
[Deployment-Beleg verifizieren](./releases.md#deployment-target)) oder einen
nativen, geprüften Austausch eines unveränderlichen Releases aus:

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
`omnitron stack start <project> <stack> --release <id>` bereitstellen oder
zurückrollen. Die Rückkehr zu einem früheren Release nutzt denselben geprüften
Workflow mit der vorherigen ID. Für einen lokalen Stack siehe
[Lokalen Stack anheften](./releases.md#pin-a-local-stack).

`omnitron deploy app` und `omnitron rollback` bleiben als bewusste Ablehnungen
erhalten: Sie beenden sich mit einem Exit-Code ungleich null, ohne Anwendungen
zu verändern, da ihr früherer App-bezogener Pfad weder eine angeforderte
Version installieren noch ein früheres Artefakt wiederherstellen konnte. Die
entsprechenden RPC-Mutationen lehnen ebenfalls bereits vor Datenbank- oder
Prozessänderungen ab.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Ein Anwendungsartefakt bauen, ohne es auszuliefern oder zu starten. Um ein
Release mit Quell-Commits, Manifesten und Gates zu bauen, verwenden Sie
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Tor-Hidden-Service-Onion-Adressen für jeden Tor-Container auf dieser Maschine
anzeigen oder auf ein einzelnes `[project]` und `[stack]` eingrenzen.
Unterstützt das globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Verwalten Sie Infrastruktur-Container (Postgres / Redis / MinIO /
benutzerdefiniert), die gemäß `omnitronConfig.infrastructure` der jeweiligen App bereitgestellt werden.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron infra up` | Alle Infrastruktur-Dienste bereitstellen und starten |
| `omnitron infra down` | Container im Besitz der aktuellen eigenständigen Konfiguration entfernen und deren Volumes beibehalten. Die veraltete Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host untersuchen oder einen registrierten Stack auflösen und dessen lokale Container oder Remote-Beobachtungen pro Node anzeigen. [Inventar lesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Protokolle für einen oder alle Infrastruktur-Dienste anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Mit `--stack` Migrationen über den registrierten Stack-Eigentümer (`OmnitronProject`) prüfen (`--dry-run`), ausführen (`--review` + `--request-id` nach dem Stoppen der Apps mit `--keep-infrastructure`) oder inspizieren (`--status`). Ohne `--stack` in einem eigenständigen Ökosystem die Workspace-Skripte `pnpm run migrate` in Abhängigkeitsreihenfolge ausführen. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Eigene Container unter Verwendung ihrer bestehenden Volumes neu erstellen. |

Direkte Änderungen an der Infrastruktur erfordern eine eigenständige Installation. Für Projekte, die benannte Stacks deklarieren, verwenden Sie den Projekt- und Stack-Lebenszyklus, um Container bereitzustellen oder zu entfernen. Ein eingebundener Node erfordert eine Zulassung über das Cluster-Lebenszyklus-Protokoll. Direkte Container-Operationen prüfen die Eigentümerschaft und verwenden vor dem Entfernen die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraphen offline validieren |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline show <id>` | Eine Definition und ihre aktuelle Revision inspizieren |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder ihre geprüfte Revision ersetzen, ohne gleichzeitige Bearbeitungen zu überschreiben |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Eine stabile, geprüfte Anfrage persistent speichern, ohne sie auszuführen |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Eine vorbereitete Anfrage einmalig beanspruchen und starten |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Einen geprüften Checkpoint fortsetzen, ohne bereits abgeschlossene Arbeit erneut auszuführen |
| `omnitron pipeline reconcile <runId>` | Remote-Startbelege inspizieren, ohne neue Arbeit zu versenden |
| `omnitron pipeline run <id> [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung einreichen |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Schritte, Versuche, Status, aufbewahrte Ausgaben und optionale Verifizierung des Shell-Belegs inspizieren |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und auf die eigene Ausführung warten |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine Quellersetzungen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe erzeugen beim Status-Befehl einen Exit-Code ungleich null. Siehe [Xec-Automatisierung](./automation.md) für Definitionen, Limits und Wiederherstellungsverhalten.

## Backups {#backups}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron backup create [database]` | Eine einzelne Datenbank sichern oder ohne Argument jede lokal bereitgestellte Stack-Datenbank |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Den aktuellen Objektinhalt eines Buckets erfassen |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Die Onion-Identität eines Stacks erfassen |
| `omnitron backup full` | Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Zustand auf diesem Host durchlaufen |
| `omnitron backup list` | Backups mit ID, Stack, Ziel und Bucket auflisten |
| `omnitron backup restore <id>` | Am protokollierten Ursprung wiederherstellen |
| `omnitron backup schedule <target> <cron>` | Einen Zeitplan für eine Datenbank, `all`-Datenbanken oder einen `full`-Durchlauf einrichten |
| `omnitron backup schedules` | Konfigurierte Zeitpläne, ihr letztes Ergebnis und den nächsten Lauf anzeigen |
| `omnitron backup unschedule <target>` | Einen Zeitplan entfernen |

Um eine lokale Datenbank von einem wiederkehrenden `all`- oder `full`-Durchlauf auszuschließen, konfigurieren Sie einen
[Ausschluss für geplante Datenbank-Backups](./configuration.md#scheduled-database-exclusions)
auf dem Daemon, dem der jeweilige Zeitplan gehört. `omnitron backup schedules` weist
Datenbanken aus, die nur für manuelle Backups verfügbar sind. Die JSON-Ausgabe enthält die geladenen
`scheduledDatabaseExclusions` sowie die `excludedDatabases` jedes Durchlaufs. Ein manuelles
`omnitron backup create catalog/dev/cache` erfasst die ausgewählte Datenbank weiterhin.

Geben Sie für Ressourcen-Backups Projekt und Stack explizit an. Infrastruktur, die
beibehalten wird, während schreibende Anwendungsprozesse gestoppt sind, bleibt adressierbar. Der Daemon überprüft
die Container-Zugehörigkeit und verwendet dessen unveränderliche ID. Der Archivindex protokolliert
Projekt, Stack und Bucket; eine Wiederherstellung lehnt einen nicht verfügbaren Ursprung ab, statt
einen anderen Stack zu wählen. Ältere Archive ohne Ursprungs-Metadaten erfordern genau
ein infrage kommendes lokales Ziel. Ältere Objektarchive verweisen auf den Bucket `storage`.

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

Ein `full`-Durchlauf meldet jedes Ziel unabhängig, einschließlich nicht deklarierter Bucket-Bestände
und Fehler. Er deckt bereitgestellte Ressourcen auf dem empfangenden Daemon ab;
er kontaktiert nicht automatisch entfernte Daemons. Der MinIO-Bucket-Bestand stammt
aus den deklarierten `buckets` des Stacks. Eine explizite Artefakterfassung kann einen anderen
Bucket auf demselben bereitgestellten Dienst benennen.

Objektinhalte werden mit begrenzter Parallelität durch die gemeinsame Backup-Pipeline gestreamt.
Jeder Vorgang besitzt ein privates Verzeichnis für Anmeldeinformationen; Anmeldeinformationen erscheinen nicht in
Host-Befehlsargumenten. Ein Snapshot wird erst nach der Übertragung und Archivvalidierung
veröffentlicht. Bestandsänderungen während des Kopiervorgangs, nicht unterstützte Objektnamen und Namen,
die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehlschlag.

Diese Objektarchive sichern die aktuellen Byte-Inhalte, nicht jedoch S3-Versionshistorien, Richtlinien,
Objekt-Metadaten oder Tags. Ein vollständiger Durchlauf ist kein atomarer Snapshot über mehrere Dienste hinweg.
Halten Sie schreibende Prozesse an (Quiesce), wenn Anwendungskonsistenz erforderlich ist. Eine Wiederherstellung überschreibt die
archivierten Schlüssel, lässt andere Schlüssel unberührt und setzt einen vorhandenen Bucket voraus. Falls die Wiederherstellung
unterbrochen wird, gleichen Sie das Ziel ab, bevor Sie schreibende Prozesse fortsetzen.

Datenbank-Dumps verwenden eine private Staging-Datei und eine einheitliche Frist für den lokalen Prozess,
die Kompression, Schreibvorgänge und Veröffentlichung. Das Standard-Zeitbudget für Datenbankübertragungen beträgt
30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon wie unter
[Richtlinie für Datenbank-Backups](./configuration.md#database-backup-policy) beschrieben. Das Ziel
wird exklusiv angelegt; eine vorhandene Datei wird niemals überschrieben. Dateiinhalt und
übergeordnetes Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Wenn Veröffentlichung
oder Indizierung nicht bestätigt werden können, bleibt eine vollständige Zieldatei erhalten und der Fehler
benennt die Datei sowie die Ungewissheit. Prüfen Sie diesen Pfad und den Backup-Index, bevor
Sie den Vorgang wiederholen.

Historische `.meta.json`-Einträge werden erst entfernt, nachdem der SQLite-Index
dieselbe Identität und dieselben Metadaten dauerhaft bestätigt hat. Ein Datenbankfehler, ein widersprüchlicher Datensatz oder
ein fehlgeschlagenes Löschen der Datei behält die Quelle für einen späteren Wiederholungsversuch bei. Dies schützt den Index;
es überprüft nicht, ob ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, eine unvollständige Erfassung und ein leerer Erfassungsdurchlauf liefern einen CLI-Exit-Status
ungleich null. Änderungen an Wiederherstellungen und Zeitplänen erfordern eine positive Bestätigung.
Lesebefehle unterscheiden fehlende Diagnosedaten von einem leeren Index und zeigen weiterhin
nicht abgedeckte Stacks an, wenn keine Backups oder Zeitpläne vorhanden sind. Ein zuvor fehlgeschlagener
geplanter Durchlauf bleibt als Warnung in einer ansonsten erfolgreichen Statusabfrage bestehen.

`omnitron backup schedules` meldet das wirksame Übertragungsbudget für Datenbanken neben
den Zeitplänen und deren letzten Ergebnissen; `--json` gibt dieselben Diagnosedaten zurück.
Ein abgelaufenes Budget gilt als fehlgeschlagener Vorgang, niemals als erfolgreiches Teil-Backup.
PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und brechen beim ersten SQL-Fehler
ab. Weder ein SQL-Fehler noch ein Timeout machen bereits auf das Ziel angewendete Anweisungen rückgängig:
Die Wiederherstellung erfolgt nicht in einer einzigen Transaktion. Halten Sie schreibende Prozesse gestoppt und
prüfen Sie das Ziel, bevor Sie entscheiden, ob Sie erneut wiederherstellen oder eine andere Wiederherstellungsmethode wählen.

Das Beenden eines lokalen Docker-Clients beweist nicht, dass sein Befehl im Container
gestoppt wurde. Die Pipeline meldet eine ungelöste Bereinigung, anstatt eine Beendigung zu behaupten.
Das Datenbank-Budget gilt für jeden PostgreSQL-Dump oder jede Wiederherstellung auf diesem Daemon;
S3-Übertragungen und Tor-Archive unterliegen eigenen Limits. Datenbankbezogene Überschreibungen und
eine verifizierte Beendigung von Exec-Prozessen im Container sind nicht implementiert.

### Einen Vorgang prüfen und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle stellen den bestehenden
Vorgangsvertrag `OmnitronBackups` bereit. Sie verwenden dieselben Quittungen (Receipts) wie der Controller;
es gibt keine separate CLI-Job-Registry.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollendete Backup- und Wiederherstellungsversuche auf. Mit einer vollständigen UUID
liest es diesen Versuch einschließlich seiner abgeschlossenen Historie. Die Prüfung erfolgt schreibgeschützt.
Abbruch und Abgleich erfordern Administratorrechte sowie exakt die Revision,
die geprüft wurde. Eine veraltete Revision schlägt fehl, ohne eine neuere abzurufen und
die Aktion zu wiederholen.

`reconcile` beobachtet dieselbe Ausführung; es wiederholt niemals einen Dump oder eine Wiederherstellung.
`cancel` fordert den Eigentümer auf, diesen Versuch zu stoppen, und wartet auf dessen zeitlich begrenzte Bestätigung.
Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass die gestoppte
Ausführung bestätigt wurde, nicht dass ein Archiv erstellt wurde. Ein unvollendetes oder unbekanntes
Ergebnis liefert einen Exit-Code ungleich null und `BACKUP_OUTCOME_UNCONFIRMED` mit der vollständigen
Quittung im JSON-Fehler. Ein nicht überprüfter Versuch behält seine Ressourcenreservierung. Keiner der beiden Befehle stuft
ein unvollständiges Archiv hoch oder erfindet eine Container-ID, wenn deren Erstellung nicht bestätigt wurde.

In einem mit `982499fb` erstellten Backend trägt eine abgelaufene Datenbankübertragung den
Code `BACKUP_DEADLINE_EXCEEDED`. Lesen Sie dessen `state`, bevor Sie handeln. Eine Quittung mit `failed`
bestätigt, dass die Ausführung beendet wurde. Eine Quittung mit `unknown` bedeutet, dass die Frist
abgelaufen ist und die Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft die
Quittung mit der Daemon-Diagnose samt Übertragungsphase und Archivgröße in Bytes.
Bei früheren Builds schlagen Sie den passenden geplanten Durchlauf oder Daemon-Fehler nach,
wenn eine Quittung nur `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup überprüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Abgleich des Executors das Ergebnis eines
Datenbank-Backups nicht feststellen kann, kann ein Administrator `omnitron backup acknowledge` verwenden,
um ein neues Backup zu erlauben, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl protokolliert den authentifizierten Akteur, den Grund, den Zeitstempel und die überprüfte
Revision in der ursprünglichen Quittung. Ihr Zustand bleibt `unknown`; es gibt weder einen
Abschlussnachweis noch ein zertifiziertes Archiv. Bestehende Archive und unaufgelöste Staging-Dateien
bleiben erhalten. Die alte Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf
die Datenbank beanspruchen, während Wiederherstellung und andere Eingriffe auf dieser Ressource blockiert bleiben,
bis der native Abgleich bestätigt, dass die alte Ausführung gestoppt wurde oder nicht mehr vorhanden ist.
Der Controller lehnt die Überprüfung ab, solange er den Versuch noch besitzt oder einen
Runtime-Handoff vorbereitet. `backup operations` zeigt überprüfte unbekannte Versuche weiterhin an.

Ein Exit-Status von null bestätigt nur, dass die Überprüfung festgeschrieben wurde. Nach einer unterbrochenen
Antwort prüfen Sie die ursprüngliche Quittung, statt die Entscheidung mit einer
neueren Revision zu wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen bei.

Bei einem Controller vor diesem RPC verwendet `--offline` dasselbe Vorgangsjournal.
Es erfordert, dass alle verwalteten Dienste über den normalen Lebenszyklus gestoppt wurden, ein sauberes
Herunterfahren des protokollierten Eigentümers samt nativem Prozessnachweis vorliegt und eine gewählte Runtime
verwendet wird, die Backup-Überprüfungen unterstützt. Der Befehl stoppt Dienste **nicht** selbst. Bereiten Sie
vor diesem Weg das Wartungsfenster und das Rollback vor; der normale Online-Befehl
erfordert auf einem fähigen Controller kein Herunterfahren.

Sobald eine Überprüfung protokolliert ist, lehnen Runtime-Auswahl, Backend-Austausch und Wiederherstellung
einen Controller ab, der deren Historie und Wiederherstellungsbeschränkung nicht bewahren kann.
Ein Rollback muss ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der
Ausführungseigentümer zu ihren vorherigen Versionen zurückkehren. Dies ist eine Zulassungsentscheidung,
keine Reparatur der fehlenden Ausführungsquittung.

Zeitpläne bleiben über Daemon-Neustarts hinweg erhalten; während der Daemon gestoppt ist, werden sie nicht ausgeführt.
Aktive Erfassungen, Wiederherstellungen und geplante Aufbewahrungsläufe blockieren einen Backend-Handoff. Die Vorbereitung
pausiert die Zeitplan-Zulassung, und ein abgebrochener Handoff aktiviert persistierte Zeitpläne wieder.

Omnitron 0.4.9 schützt zudem explizite `OmnitronBackups.deleteBackup`-Vorgänge
ab (Fencing). Das Entfernen von Archiven erfolgt asynchron, sodass das Löschen großer Dateien weder
RPC noch Heartbeats blockiert. Wiederherstellung und Löschung eines Archivs werden serialisiert; unabhängige
Archive bleiben unabhängig. Eine Löschung wird erst bestätigt, nachdem ihre Dateien und ihr
Indexeintrag entfernt wurden. Prüfen Sie bei einem Fehlschlag die gemeldete ID, bevor Sie es erneut versuchen:
Dateien können bereits fehlen, während der Index eine unvollendete Bereinigung festhält.
Das Auflisten schließt diese Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes-Pods auflisten |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Ein Deployment skalieren |

## Nodes (Infrastrukturmaschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische oder virtuelle Maschinen für Flottenoperationen und
Remote-Deployments. Anders als `remote daemons` sind Nodes SSH-Ziele,
auf denen ein Daemon laufen kann, aber nicht muss.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron node list` (Alias `ls`) | Registrierte Nodes und zuletzt beobachtete Konnektivität. `--json` gibt vollständige IDs in `data.nodes` zurück. |
| `omnitron node add ...` | Einen Node registrieren (siehe Flags unten) |
| `omnitron node update <id> ...` | Einen Node aktualisieren |
| `omnitron node remove <id>` (Alias `rm`) | Einen Node entfernen |
| `omnitron node check [id]` | Konnektivitätsprüfung (alle Nodes, falls nicht angegeben) |
| `omnitron node ssh-keys` | Verfügbare SSH-Schlüssel aus `~/.ssh/` auflisten |
| `omnitron node reconcile <node>` | Historische, nicht verifizierte Metriken prüfen; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Test-Vorfall](./observability.md#alert-drill) über einen registrierten Worker einreihen und verifizieren. Erfordert einen Administrator. |

Verwenden Sie `omnitron --json node list` für die Flottenautomatisierung. Jeder Node enthält seine vollständige ID, Endpoints, Runtime, Tags und den aktuellsten Status. Ein null-Status bedeutet, dass der Controller noch keine Beobachtung hat. Derselbe Befehl funktioniert auch mit älteren Controllern.

Browser- und CLI-Tooling, das rohe Node-Check-Ergebnisse auswertet, kann
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` sowie die Typen `OmnitronCheck` /
`OmnitronFinding` aus `@omnitron-dev/omnitron/node-check` importieren. Es klassifiziert
jede Beobachtung in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
sodass SSH-Timeouts oder fehlerhafte Ausgaben niemals fälschlicherweise als `not-installed` oder
`not-running` interpretiert werden.

Für die SSH-Schlüssel-Authentifizierung speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird für einen Inline-Schlüssel **Gespeicherten Schlüssel beibehalten** angezeigt. Das Ändern von Host, Port oder SSH-Konto eines Nodes erfordert eine explizite Wahl der Zugangsdaten. Bestehende Inline-Schlüssel werden beim Start in den Vault verschoben. Ist der Vault nicht verfügbar, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten und der Controller meldet die ausstehende Migration.

`node reconcile` ist schreibgeschützt, sofern nicht `--restore` angegeben wird. Es vergleicht
aufbewahrte Quell-Samples anhand des ursprünglichen Zeitstempels, des Werts und der normalisierten
Labels mit PostgreSQL. Übereinstimmende Samples werden wiederverwendet; fehlende Samples werden über
die dauerhafte Speichertransaktion von Titan wiederhergestellt. Die Quelle akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ist standardmäßig auf `1` gesetzt und akzeptiert `1..2000`; eine Seite enthält höchstens 256 Einträge
und 2 MiB. Die JSON-Ausgabe umfasst Zähler, nicht aufgelöste Quellzeilen und ein `continuation`-Objekt.
Setzen Sie dessen Felder `after`, `through` und `epoch` mit `--after`, `--through` und
`--epoch` fort. Nach einer fehlgeschlagenen Bestätigung versuchen Sie denselben Cursor erneut. Das Wiederholen einer
abgeschlossenen Reparatur erzeugt keine neuen Samples.

Die Quelle muss das Reconcile-Protokoll unterstützen. Ein älterer Node ohne
nicht verifizierte Einträge antwortet als No-Op. Für einen älteren Node mit Lücken bereiten Sie ein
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

Mit `--ssh-secret-stdin` zeigt ein interaktives Terminal eine maskierte Eingabeaufforderung: **Enter**
übermittelt das Passwort oder die Schlüssel-Passphrase, und **Strg+C** bricht ab, ohne den Node zu ändern.
Eine Pipe wird bis EOF gelesen; ein abschließendes LF/CRLF wird entfernt, während Leerzeichen erhalten bleiben.
Die Eingabe ist auf 64 KiB begrenzt. Secrets werden niemals als Befehlszeilenargumente übergeben.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Bei `node update` gehört das Secret zur registrierten Authentifizierungsmethode des Nodes, sofern
`--ssh-auth` diese nicht explizit ändert. So erhält ein bestehender, per Schlüssel authentifizierter Node eine
Schlüssel-Passphrase, ohne dass `--ssh-auth key` wiederholt werden muss.

## Webapp (Console-UI) {#webapp-console-ui}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron webapp build` | Das React- + Vite-Bundle bauen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt explizit den Container, der dieser Instanz gehört |
| `omnitron webapp stop` | Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Zustand und veröffentlichte Adresse des Containers auslesen |
| `omnitron webapp open` | Console öffnen und bei Bedarf temporär starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 bietet einen einheitlichen Console-Lebenszyklus für CLI und Daemon. Start verwendet
den lokalen Administrator-Socket des ausführenden Daemons sowie dessen konfigurierte Ports und
Veröffentlichungsrichtlinie. Status und Stop prüfen Docker unabhängig davon, sodass ein ausgefallenes
Backend das Stoppen seiner Console nicht verhindert. Ein aktives, geprüftes Runtime-Update
reserviert Console-Änderungen, bis dessen Quittung einen Endzustand erreicht.
Diese lokalen Lebenszyklus-Operationen nutzen natives macOS-/Linux-Locking.

Alle fünf Befehle unterstützen das globale `--json`. Die Build-Ausgabe enthält `distPath` und
`durationMs`; die Subprozess-Ausgabe des Builders wird erfasst. Start meldet die beobachteten Werte
`running`, `healthy`, `port`, `url` und `autoStart`; Stop meldet `stopped` und
`autoStart`. Ist `autoStart` null, bedeutet dies, dass keine gespeicherte Daemon-Konfiguration zum
Aktualisieren vorhanden war. Open wartet auf den System-Browser-Launcher und meldet `browserOpened`
sowie, ob die Console zuvor gestartet wurde.

Lebenszyklusfehler unterscheiden zwischen `outcome: "not-started"` (zum Beispiel, wenn der Daemon
nicht vorhanden ist), `"unknown"` (die Container-Operation ist fehlgeschlagen und hat möglicherweise teilweise
Änderungen vorgenommen) und `"applied"` (die Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt,
wie das Öffnen des System-Browsers, ist fehlgeschlagen). Ein „applied“-Ergebnis
ist kein Rollback. Prüfen Sie `omnitron --json webapp status`, bevor Sie es erneut versuchen.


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
| `2`  | Daemon nicht erreichbar, `JSON_OUTPUT_UNSUPPORTED`, `migrate verify`-Prüfsummenabweichung oder unvollständige `stack diagnose`- / `release status`-Nachweise |
| `3`  | Autorisierung fehlgeschlagen |
| `130` | Durch `Ctrl+C` (`SIGINT`) unterbrochen |

Kombiniert mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder
Agent-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — für beliebige skriptfähige Prüfungen
  an jq weiterleiten.
- **`omnitron logs my-app -f --grep error`** — Live-Ausgabe auf ein
  aktuell relevantes Muster eingrenzen.
- **`omnitron exec my-app users findById '"u_42"'`** — beachten Sie den
  in Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — zu prüfen, was bereits läuft,
  verhindert einen versehentlichen Doppelstart.
- **`omnitron --json`** in Agent-Workflows — parsen Sie niemals die
  formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` baut und verifiziert Artefakte aus Projekt- und Runtime-Commits.
Siehe [Releases und Verifizierung](./releases.md) für Befehle zu Build, Attestierung,
Artifact-Store-Transfer und Aufbewahrung.

Verwenden Sie `omnitron release status <project>`, um aktuelle Stack-Zustände, Node-Erreichbarkeit
und Anwendungsanzahlen neben den zuletzt protokollierten Deployments anzuzeigen.
`--json` enthält dieselben Nachweise. Exit-Code `2` signalisiert eine unvollständige Antwort,
einschließlich einer nicht gemeldeten aktuellen Release-Identität; dies darf nicht als
„nichts deployed“ interpretiert werden. `release list` und `show` beschreiben Controller-Artefakte
und die Audit-Historie und stellen keine Behauptung dar, dass diese Artefakte aktuell ausgeführt werden.

`omnitron release status <project> --inspect-installed` ergänzt eine explizite, schreibgeschützte
Prüfung der aufbewahrten Archive, des Bootstraps und des gemeldeten Framework-Builds jedes Stacks.
Dabei werden keine Anwendungen neu gestartet und keine Startnachweise verändert. Archiv-SHA-256
und Byte-Anzahl identifizieren jedes übereinstimmende Katalog-Release; Änderungen,
mehrdeutige Treffer und nicht verfügbare Node-Backends bleiben sichtbar. JSON speichert diese
Ergebnisse in `installed`, getrennt von verifizierten Startquittungen und der Audit-Historie.
Ein übereinstimmender Bootstrap ist eine Teilprüfung, kein Nachweis für sämtlichen installierten oder geladenen Code.
Die Operation steht Viewern zur Verfügung und ist durch Node-, Archiv- und Zeitlimits begrenzt.

## Weitere Betriebsbefehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Konto-Tool des Projekts auf einem Remote-Stack aus. `--username` legt ein Konto an und speichert das generierte Passwort im Vault; `--show` und `--census` zeigen den Bestand an. `--remove` erfordert die Konto-ID. Das Projekt stellt sein eigenes Rollenmodell und die Tool-Implementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Liest standardmäßig die Gateway-Wartungssperre aus. `on --minutes 15` setzt eine zeitlich begrenzte Sperre; `off` hebt sie auf. |
| `omnitron remote restart <alias> <app>` | Startet die angegebene Anwendung auf einem registrierten Remote-Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Konto auf. Identische Importe verwenden den unveränderlichen Katalogeintrag wieder. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` übermittelt den Plan, nachdem sich jeder Node qualifiziert hat. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Übermittlung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan und das Ergebnis jedes Servers aus. Verwenden Sie `--wait`, um den Fortschritt zu verfolgen. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Gleicht ein unsicheres Ergebnis mit den aktuellen Node-Nachweisen ab (verwenden Sie `--superseded-by`, wenn Sie gegen einen neueren versiegelten Commit abgleichen). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Bewahrt unveränderliche statische Asset-Pools über Releases hinweg auf einem Remote-Node oder lokal (`--local`) auf. Siehe [Unveränderliche statische Asset-Pools](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Lokaler Unix-Socket-Custodian-Workflow für die bilaterale Ed25519- + X25519-Freigabe bestehender Infrastruktur-Bindings. Siehe [Beibehaltene Infrastruktur-Bindings](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Prüft lokal installierte Agent-Studio-Provider-CLIs und die Adapter-Bereitschaft. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Verbindet einen lokalen Subscription-Adapter mit einem Projekt-Workspace oder Planungsraum. Siehe [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Erstellt und installiert Omnitron auf registrierten Nodes. Beginnen Sie mit `--dry-run`; `--keep` steuert die aufbewahrten Versionen. Ein nicht sauberer Arbeitsbaum erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Generiert ein Vault-Secret, ohne dessen Wert auszugeben. `--bytes` akzeptiert 16–1024 (Standard: 32); `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generiert ein gekoppeltes RPC-Passwort und einen bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Untersucht Remote-Host-Dienste, ohne sie zu verändern. Optionale wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel mit Zugangsdaten werden abgewiesen. |
| `omnitron audit` | Listet Änderungen an der Control Plane auf, neueste zuerst. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Fahren Sie eine Seite mit `--before-id <entry-id>` fort; kombinieren Sie die beiden Cursor-Optionen nicht. `--limit` akzeptiert 1–500 (Standard: 50). |

Modi zur Kontobereinigung gehören zum Tool des Projekts: `--leftovers` führt eine
Bestandsaufnahme durch, `--leftovers rehearse` zeigt eine Vorschau der Entfernung
in zurückgerollten Transaktionen an und `--leftovers apply` fordert eine
festgeschriebene Entfernung an. Prüfen Sie die Bestandsaufnahme und die
Projektrichtlinie, bevor Sie eine Bereinigung anwenden.

Fleet-Plan-Quittungen weisen die `backupOperations` jedes Ziels aus. Die CLI und
die Console zeigen deren IDs, Revisionen und Ressourcen an, bevor der Plan
angewendet wird. Abgeschlossene Archive bleiben verfügbar. Ein beendeter Versuch
erfordert keinen Abbruch; geänderte oder neue aktive Versuche erfordern eine
erneute Prüfung. Ein automatisches Rollback besitzt keine Berechtigung, nach der
Planung gestartete Backups abzubrechen.

## Fleet-Wiederherstellung und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` weist den ausgewählten Node an, eine
Bundle-Aktivierung anhand seiner Quittung wiederherzustellen. Verwenden Sie die
vom jeweiligen Vorgang erzeugte Quittung; eine Wiederherstellung ist weder ein
neues Release noch ein Befehl zum Deployen beliebiger Dateien.

`omnitron infra ingress` verwaltet vom Host verwalteten Ingress unabhängig von
Anwendungs-Stacks. Manifestgesteuerte Vorgänge nutzen `expectedGeneration` für
Compare-and-Swap-Prüfungen, sodass ein veralteter Plan keinen neueren
Eigentümerstatus überschreiben kann:

- `omnitron --json infra ingress configure <host.json>` — einmalige unveränderliche Host-Proxy-Einrichtung
- `omnitron --json infra ingress status` — konfigurierte und beobachtete Generationen, `ownerRevisions` und `recoveryPending` auslesen
- `omnitron --json infra ingress check <manifest.json>` — schreibgeschützte Zulassungsprüfung (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — unveränderliches Staging + echtes `nginx -t` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück)
- `omnitron --json infra ingress apply <manifest.json>` — atomare Symlink-Veröffentlichung + Loopback-Bestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`)
- `omnitron --json infra ingress remove <manifest.json>` — einen `(project, stack, app)`-Eigentümer entfernen
- `omnitron --json infra ingress restore <manifest.json>` — einen Eigentümer mithilfe von `fromGeneration`, `expectedGeneration` und `expectedOwnerRevision` zurücksetzen
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — eine initiale Sequence-1-Legacy-Origin-Übergabe zurücksetzen, bevor ein weiterer Mandant beitritt
- `omnitron --json infra ingress recover` — ein unterbrochenes Veröffentlichungs- oder Übernahme-Journal abgleichen

Siehe [Host-verwalteter öffentlicher Ingress](./infrastructure.md#host-owned-public-ingress) für Manifest-Schemas und Übernahmevoraussetzungen.

Für ein kontrolliertes Wartungsfenster behalten Sie die Domains,
TLS-Konfiguration und reservierten Ports des Eigentümers bei und verwenden
`[{ "path": "/", "deny": 503 }]` für die Locations jeder Route. Validieren und
wenden Sie dies an, bevor Sie zugehörige Dienste oder statische Mounts ändern.
HTTPS gibt `503`, `Retry-After: 60` und `Cache-Control: no-store` zurück; andere
Eigentümer behalten ihre Routen. Bewahren Sie die vorherige Generation und die
Wartungs-Eigentümerrevision für `infra ingress restore` auf. Geben Sie den
Datenverkehr erst frei, nachdem private Bereitschaftsprüfungen bestanden wurden.
Das Wiederherstellen des Ingress ändert das Routing, nicht Anwendungsprozesse
oder Daten. Der Wartungszustand bleibt über Daemon-Neustarts hinweg bis zu einer
expliziten Veröffentlichung oder Wiederherstellung bestehen.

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

Siehe [Console-Zugriff](./access.md) für Passworteingabe, Konto-Paginierung und atomare Rollenänderungen. Siehe [SSH-Arbeitsbereich](./terminal.md) für unabhängig verifizierte Host-Pins, Sitzungseigentümerschaft und das Trennen mit `Ctrl+]`.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signiert die geprüfte Registrierung auf dem Offline-Inbetriebnahme-Host. Geben Sie `--key-file` und `--output` an, um die öffentliche signierte Registrierung zu schreiben. [Eigentümer-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effektive RPC-Berechtigungen des laufenden Daemons |
| `omnitron access users` | Sicheres Kontoverzeichnis mit Fortsetzungs-Cursor |
| `omnitron access create` | Legt ein Konto mit einem über eine verdeckte Eingabeaufforderung oder stdin gelesenen Passwort an |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Sitzungswiderruf |
| `omnitron access revoke` | Widerruft die Sitzungen eines Kontos |
| `omnitron node ssh-key` | Prüft oder vertraut ausdrücklich einem Host-Fingerabdruck |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Listet Sitzungen auf, die diesem Aufrufer gehören |
| `omnitron terminal close` | Schließt ein eigenes Terminal |

## Datei-Arbeitsbereich {#file-workspace}

`omnitron files` nutzt denselben auditierten Dateidienst wie die Console. Zu den Befehlen gehören `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden eine beobachtete `--version`. Für ein einzelnes Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner aus; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Siehe [Datei-Arbeitsbereich](./files.md) für Flags, Beispiele, Eigentümerschaft, Grenzwerte und Wiederherstellung.

Das JSON für Stack-Stopp/Status enthält eine dauerhafte `stopOperation` mit
Bestätigung pro Node. Eine verlorene Antwort gilt als unbestätigt, und die CLI
wird mit einem Fehlercode beendet, bis jeder erforderliche Node den Stopp
bestätigt hat. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Wiederholungsversuche, bestehende Zuweisungs-Bindings und Upgrade-Voraussetzungen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was jede Komponente leistet
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich bewirken
- [Dienst-Referenz](./services-reference.md) — die RPC-Schnittstelle, auf die jeder
  CLI-Befehl abzielt
- [Console](./console.md) — das GUI-Äquivalent
