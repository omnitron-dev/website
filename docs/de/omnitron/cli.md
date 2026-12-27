---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Schlagen Sie Befehle nach Aufgabe nach, prüfen Sie, was eine Überprüfung autorisiert, und finden Sie den passenden Betriebsleitfaden."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "3e88acbe54d411c7"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist die zentrale Einzeldatei-Binary. Verwaltungsbefehle nutzen Netron RPC über `~/.omnitron/daemon.sock`. Lokale Build-, Konfigurations- und Migrationsbefehle werden im CLI-Prozess ausgeführt; Anwendungsmigrationen können auch ohne laufenden Daemon ausgeführt werden.

Verwenden Sie `omnitron <group> <command> --help`, um die Optionen in Ihrer Installation zu prüfen. Diese Seite entspricht der [Quellrevision im API-Index](../reference/api-index.mdx). Einige Befehle erfordern einen neueren Controller als den in einem veröffentlichten Paket enthaltenen.

## Laufenden Knoten prüfen {#check-a-running-node}

Beginnen Sie mit schreibgeschützten Prüfungen. Ersetzen Sie `edge` durch einen Namen aus der Liste.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Was Sie wissen möchten | Wo Sie nachsehen sollten |
| --- | --- |
| Welcher Code hat die Anfrage gesendet? | Die CLI-Version gehört zu dem Rechner, auf dem der Befehl ausgeführt wird – auch bei einer Remote-Anfrage. |
| Wurde der gesamte Knoten aktualisiert? | Vergleichen Sie das Paket und den Git-Commit in jeder Backend-, Owner- und Guardian-Zeile. Eine Backend-Übergabe kann die anderen Rollen auf einem früheren Build belassen. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung und die Owner-Epoche, bevor Sie den Prozesszustand interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse umfassen. Vergrößern Sie Ihr Terminal und lesen Sie die eingerückten Prozesszeilen für deren Namen, Zustände und PIDs. Ein Bindestrich bedeutet, dass für diese Zeile keine PID übermittelt wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` zur Bestätigung von Health und Release. Ein Online-Prozess kann dennoch auf eine Abhängigkeit warten. |

Ältere Peers lassen unter Umständen eine Version oder Kindprozesse weg. Behandeln Sie `not reported` als fehlenden Nachweis. Für die Automatisierung rufen Sie `omnitron --json remote status edge` ab und prüfen Sie die zurückgegebenen Rollen und Anwendungsgenerationen.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage und geben Sie die Namen aus `omnitron stack list` ein. Dieser Generator formatiert ausschließlich schreibgeschützte Befehle. Namen verbleiben in Ihrem Browser. Führen Sie den resultierenden Befehl selbst gegen den gewünschten Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie dann auf zwei gesunde Beobachtungen derselben Prozesse. Ändern Sie `reports` und `dev` in Ihr Projekt und Ihren Stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Zwischen den Beobachtungen kann ein Ersatzprozess online gehen. Die CLI prüft die Generation, die PID und den Neustart-Zähler jedes Prozesses sowie die Release-, Start- und Infrastrukturnachweise. Eine Änderung der Identität startet ein neues Beobachtungspaar. Ein Timeout lässt den Stack unberührt.

Wenn eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management), bevor Sie sich für einen Start entscheiden. Vergleichen Sie bei einer Remote-Übertragung den Vorgang mit dem [Deployment-Datensatz](#trace-a-deployment). Sie können auch [denselben Bereich in der Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Umgebungsvariable                | Auswirkung                                             |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Maschinenlesbares JSON; unterdrückt Spinner und Styling |
| `--version`                               | CLI-Version ausgeben                                   |
| `--help`                                  | Hilfe pro Befehl                                       |

Befehle, die `--json` unterstützen, geben ein einzelnes `{ "ok": true, "data": ... }` Ergebnis auf stdout zurück; Fehler verwenden `{ "ok": false, "error": ... }` auf stderr. Die maschinenlesbare Ausgabe ist ein expliziter Aktionsvertrag. Nicht unterstützte Befehle weisen das Flag **vor dem Laden oder Ausführen ihrer Aktion** mit Exit-Code `2`, Code `JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"` zurück; sie führen den Vorgang nicht erst aus und bemängeln dann dessen Ausgabe. Dies gilt auch für `OMNITRON_OUTPUT=json`, verschachtelte Befehle und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet `JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Sein Vorgang wurde möglicherweise abgeschlossen: Prüfen Sie den Zustand vor einem erneuten Versuch. Endliche Befehle validieren ihre Ausgabe und leeren stdout sowie stderr vor dem Beenden vollständig, sodass große Log-Exporte auch bei Weiterleitung über eine Pipe an einen anderen Prozess vollständig bleiben. Prüfen Sie sowohl das JSON-Ergebnis als auch den Exit-Status.

## Befehlsindex {#command-index}

| Gruppe | Befehle |
| ----- | -------- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Ersetzung** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Controller-Builds** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Release-Freigabe** | `stack check-release <project> <stack> <id>` |
| **Entwicklungs-SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topologie** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **App-Lebenszyklus** | `start`, `stop`, `restart`, `reload` |
| **Informationen** | `list` (Alias `ls`), `status`, `config`, `init` |
| **Monitoring** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Skalierung** | `scale` |
| **Diagnose** | `doctor`, `inspect`, `exec`, `env` |
| **Datenbankschema** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Flotte** | `fleet status`, `fleet health`, `fleet metrics`, [Linux-Systembereitstellung](./cluster.md#linux-system-delivery), [Gateway-Staging](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Deployment** | `deploy app`, `deploy build`, `rollback` |
| **Infrastruktur** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Pipelines** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Backup** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Knoten** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Zugriff** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Wissensdatenbank** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topologie-Arbeitsbereich {#topology-workspace}

`omnitron topology refresh <project> [stack]` erfasst explizit Bootstrap-Abhängigkeitsdeklarationen im privaten SQLite, ohne Anwendungen zu starten. Der Befehl erfordert Admin-Rechte, verwendet begrenzte separate Leseprozesse und gibt Fehler pro Anwendung zurück, während die letzten erfolgreichen Metadaten erhalten bleiben. Lesezugriffe auf den Graphen bleiben für Betrachter verfügbar. Führen Sie nach Anwendungs- oder Abhängigkeits-Rebuilds eine Aktualisierung durch; prüfen Sie Quell- und Erfassungszeiten sowie Abdeckungswarnungen mit `project topology` oder `topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um die Deklarationen eines vorbereiteten Kandidaten für einen eigenständig verwalteten lokalen Stack auszulesen. Der Administrator kann sie erfassen, während das vorherige Release noch läuft. Siehe [lokale Release-Vorbereitung](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte und beobachtete Platzierung aus. `export` schreibt portables JSON; `draft <project> <stack> <file>` speichert einen revisionsgeschützten Entwurf; `plan` validiert ihn; `apply <project> <stack> <plan-id>` akzeptiert dieses Ziel. Die Annahme ändert weder die ausführbare Konfiguration noch führt sie eine Migration aus. Siehe [Topologie-Überprüfung, Berechtigungen und Grenzen](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig `omnitron.migrations.ts`. `--config` wählt eine Konfiguration aus; `--daemon` wählt explizit die Daemon-Datenbank aus. `up --dry-run` zeigt eine Vorschau, `up --to NAME` wählt ein Präfix aus und `down --steps N` macht ein Suffix rückgängig. `verify` beendet sich mit Exit-Code 2, wenn die Integrität unbekannt ist oder nicht übereinstimmt. Direktes `up` und `down` erfordern eine Standalone-Installation. Für eine Schemaänderung an einem geclusterten Controller verwenden Sie den überprüften Backend-Schema-Workflow. Siehe [Migrationskonfiguration und Wiederherstellung](./migrations.md).

## Backend-Austausch {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon die residente Ausführung unterstützt. `backend upgrade <sealed-dist> --check` validiert einen Kandidaten sowie das Rollback-Artefakt. Ohne `--check` wird ausschließlich ein Backend im Resident-Modus ersetzt. `backend abort <checkpoint>` bricht die Vorbereitung vor der Außerdienststellung ab; `backend recover <checkpoint>` verweigert die Verdrängung eines nicht zugehörigen aktiven Backends, kann jedoch einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde. Übergeben Sie `--check` (`omnitron --json backend recover <checkpoint> --check`) für eine schreibgeschützte Prüfung einer unterbrochenen Aktivierung, solange die öffentliche Backend-API nicht verfügbar ist; `--check` erteilt niemals die Kontrolle, schreibt keine Belege und startet kein Backend. Bei einer verwalteten macOS-Benutzerinstallation, deren wiederhergestellte vorbereitete Quelle ein Bereitschaftszertifikat veröffentlicht hat und anschließend unter einem `unconfirmed`-Hold beendet wurde, führen Sie `omnitron --json backend recover --certified-source --check` aus, um den zertifizierten Datensatz zu prüfen, und `omnitron --json backend recover --certified-source --review <sha256>`, um die Fortsetzung mit demselben Release zu autorisieren, ohne dies mit einem Checkpoint-Argument oder anderen Recovery-Flags zu kombinieren. Die Übergabe von `--review` zusammen mit einem positionalen Checkpoint wird abgelehnt, damit eine Prüfung nicht versehentlich eine Wiederherstellung auslöst.

`omnitron backend install <sealed-runtime>` kopiert ein verifiziertes Release ohne Aktivierung in den dauerhaften Speicher. `omnitron backend installation --json` meldet die Startauswahl sowie eine unvollendete Aktivierung. `omnitron backend select <sha256>` wählt ein installiertes Release nur aus, solange das Backend und der Execution-Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dies schreibt die Auswahl nach Erreichen der Bereitschaft fest und bewahrt den Rollback-Stand auf. Der stabile Launcher befindet sich unter `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI und behält gleichzeitig den separaten Management-Bootstrap für die Wiederherstellung bei. Falls ein vorheriges Update den Launcher auf einem älteren Release belassen hat, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dies verifiziert die ausgewählte installierte Runtime und aktualisiert den Launcher atomar unter dem Installations-Lock. Dabei wird weder ein anderes Backend ausgewählt noch werden Dienste oder Anwendungen neu gestartet, und eine unvollendete Aktivierung wird abgelehnt. Routinemäßige Hilfe- und Versionsaufrufe lesen die private Auswahl, ohne die vollständige Zulassungsprüfung des Backend-Artefakts zu wiederholen; Backend-Starts und -Übergänge verifizieren weiterhin die komplette versiegelte Runtime.

Bevor Sie einen Neustart des Owners einplanen, installieren Sie den Kandidaten und führen Sie anschließend dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check
```

Das Ergebnis benennt das aktuelle und das vorgeschlagene Release sowie den Migrationsumfang. Sie können diese Prüfung durchführen, während Anwendungen online sind. Bei der Auswahl werden die Prüfungen unter dem Installations-Lock wiederholt, nachdem Backend und Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht seine vollständige SQLite-Migrationsregistrierung in beiden Releases. Controller, eingebundene Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Registrierungen. Geänderte Worker-Migrationen erfordern einen separaten Datenübergang. Eine erfolgreiche Cold-Selection-Prüfung belegt noch keine Kompatibilität mit dem laufenden Owner. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Die Prüfung für einen Warm-Backend-Übergang erfordert `backendHandoffReviewProtocol: 1` auf dem Controller und dem Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften Controller, den Konfigurations-Digest und die exakten Backup-Versuche. Die Anwendung kann über ihre Journal-Revisionen nur genau diese eigenen Versuche abbrechen. Der Kandidat validiert weiterhin den eingefrorenen Checkpoint vor der Außerdienststellung; die Prüfung veröffentlicht kein Wiederherstellungszertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang. Ein eigenständiges Upgrade führt in demselben Befehl eine frische Zulassungsprüfung durch; ein separates `--check` ist eine Inspektion, keine dauerhafte Freigabe. Fleet- und Local-Sync-Pläne behalten ihre geprüfte Autorisierung über Aufrufe hinweg bei.

Für unterstützte unabhängige Dienste zeichnet `omnitron backend guardian prepare <sealed-runtime>` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan>` wendet ihn an oder setzt ihn fort, während Execution-Owner und Anwendungsprozesse erhalten bleiben. Das bestehende Backend-Release wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank aus und speichert einen Plan für explizit geprüfte kompatible Erweiterungen. `omnitron backend schema apply <plan>` wendet ihn unter dem gemeinsamen Migrations-Lock an oder setzt ihn fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie die exakte Datenbankhistorie. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder Rollback zwischen seinen beiden versiegelten Releases. Legacy-Brücken, geänderte Definitionen, fremde Datenbanken und lokale Node-Schemaübergänge werden abgelehnt.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine Cold-Selection nach einer bereits angewendeten Master-Erweiterung zu. Der Befehl prüft den privaten veröffentlichten Beleg, die ursprünglichen versiegelten Releases, die tatsächliche Datenbank und die vollständige Migrationshistorie. Ein späterer Kandidat muss exakt denselben Master- und Node-Migrationsbaum aufweisen wie das Ziel des Plans. Der Befehl inspiziert die Datenbank lediglich; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Die eigentliche Auswahl erfordert weiterhin ein gestopptes Backend und einen gestoppten Owner. `--check` führt zudem die reguläre Infrastrukturprüfung durch und kann die Zulassung verweigern, solange ein anderer Vorgang noch ungelöst ist.

Verwenden Sie für `backend upgrade --check` die CLI des Kandidaten. Sie prüft die deklarierten Lifecycle-Verträge des Owners vor dem Entleeren oder Delegieren; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, sofern das Backend diese meldet.

### Wiederherstellung nach dem Absturz eines Execution-Owners {#recover-after-an-execution-owner-crash}

Ein unsauberes Beenden des Owners kann Anwendungsprozesse aktiv zurücklassen. Ein neuer Owner kann deren native Prozess-Handles nicht übernehmen, und ein regulärer Start verweigert einen unsauberen Beleg aus demselben Boot-Vorgang. Sichern Sie die Absturzbelege und bereiten Sie ein node-spezifisches Entleeren sowie einen Rollback vor, bevor Sie überlebende Anwendungen stoppen.

Unter macOS mit launchd oder unter Linux mit systemd-Systemdiensten versiegelt `omnitron backend owner-reconcile prepare <worker-pids>` einen privaten Wiederherstellungsplan. Geben Sie jede vor dem Absturz erfasste Anwendungs-, Worker- und Kindprozess-PID als kommagetrennte Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslebensdauern, den Host-Boot, konfigurierte Dienste, das Controller-Journal und den unsauberen Owner-Beleg. Linux zeichnet zudem die konfigurierten cgroups auf; macOS erfasst die launchd-Domäne, die native Boot-Session, beobachtete Kindprozesse und deren beibehaltene Prozessgruppen. Der Befehl schreibt ausschließlich private Plan-/Siegeldatensätze; er öffnet kein SQLite, stoppt keine Dienste und sendet keine Signale an Anwendungen. Geänderte oder ältere unversiegelte Pläne erfordern eine erneute Vorbereitung.

Nach dem separat genehmigten Drain erfordert `omnitron backend owner-reconcile acknowledge <absolute-plan>`, dass die alten Owner-Identitäten beendet sind, beide konfigurierten Dienste gestoppt wurden, die beobachteten Eigentümergruppen leer sind, jede erfasste Lebensdauer beendet ist und keine Execution-Sockets mehr im Kernel vorhanden sind. Unbekannte oder unvollständige Beobachtungen sowie Änderungen an Konfiguration, Journal, Boot-Session oder Plan verweigern die Wiederherstellung. Nur ein nachweislich verwaister Owner-Socket darf entfernt werden. Der ursprüngliche unsaubere Beleg wird archiviert; er wird niemals geändert, um ein sauberes Herunterfahren vorzutäuschen.

Unter macOS deckt dieser Nachweis die übergebenen Identitäten, beobachteten Kindprozesse und beibehaltenen Prozessgruppen ab. Gewöhnliche launchd-Benutzer verfügen über keine zu cgroups gleichwertige Eingrenzung: Ein bereits abgekoppelter und neu zugeordneter Prozess, der in dieser Kohorte nie erfasst wurde, lässt sich nicht zuverlässig ermitteln. Beziehen Sie unabhängig erfasste Kindprozesse ein und auditieren Sie den Drain; werten Sie eine leere Prozessnamensuche nicht als Nachweis. Native Beobachtungen über `ps`, `launchctl`, `sysctl` und `lsof` müssen allesamt erfolgreich sein.

Die macOS-Boot-Grenze verwendet `kern.bootsessionuuid`, das gemeinsam mit der Prüfung der Prozesslebensdauer genutzt wird. Historischer `kern.boottime`-Text kann abweichen, während derselbe Kernel weiterläuft; ein geänderter Zeitstempel beweist niemals einen Neustart. Ein unsauberer Legacy-Beleg erfordert einen expliziten Abgleich, selbst wenn sich sein Text unterscheidet. Ein neuer Plan bindet die aktuelle UUID und bewahrt gleichzeitig den vollständigen ursprünglichen Beleg sowie dessen Hash auf. Alte Pläne, die auf Boot-Zeit-Text basieren, müssen erneut vorbereitet werden. Wirklich saubere Legacy-Belege bleiben für einen normalen Start berechtigt. Veraltete oder fehlerhaft formatierte Log-Writer-Identitäten bleiben unbestätigt, solange ihre PID lebt; Diagnosen erläutern die Unsicherheit, und die Wiederherstellung wird erst fortgesetzt, nachdem das native Prozessende festgestellt wurde.

Ein kompatibler Ersatz-Owner verbraucht die Bestätigung einmalig unter einem Kernel-Lock, bevor Anwendungen gestartet werden. Linux verwendet `flock`; macOS verwendet sein natives `lockf`. Node behält den gesperrten Dateideskriptor bei, nachdem der Helper beendet wurde; der Tod des Prozesses gibt ihn frei, ohne eine Lock-Datei zu löschen oder einer veralteten PID zu vertrauen. Ein dauerhafter Verbrauchsdatensatz verhindert zudem ein Replay, wenn die abschließende Veröffentlichung der Bestätigung fehlschlägt. Diese privaten Datensätze schützen vor versehentlichen Race-Conditions und einer unterbrochenen Wiederherstellung; sie sind keine Attestierungen gegen einen anderen Prozess mit derselben Dateisystem-UID.

Ein fehlgeschlagener Start erfordert einen neuen Plan und neue native Nachweise. Eine ältere Runtime ohne diesen Wiederherstellungsvertrag kann erst wiederhergestellt werden, nachdem ein Ersatz ein wirklich sauberes Herunterfahren abgeschlossen hat. Versprechen Sie nach einem weiteren Owner-Absturz keinen bedingungslosen Rollback auf alte Binärdateien. Eine automatische Übernahme verwaister Prozesse ist nicht implementiert.

Siehe [Anforderungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` ist für die Verifizierung nativer Artefakte zuständig. `omnitron runtime update`
steuert einen überprüften Übergang der lokalen Supervision, der Console und der aufgezeichneten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifiziert die versiegelten Dateien, Links, Ausführungsbits und Host-Kompatibilität, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Installiert den verifizierten Kandidaten und zeichnet die aktuelle Installation, Stack-Auswahl, Infrastruktur und den Wiederherstellungsplan auf |
| `omnitron runtime update apply <digest>` | Prüft genau diesen SHA-256-Plan erneut und wendet ihn einmalig an |
| `omnitron runtime update status [digest]` | Liest die dauerhafte Quittung offline aus. Die Angabe eines Digests prüft zudem den installierten Kandidaten. |
| `omnitron runtime update reconcile <digest>` | Akzeptiert einen vollständig beobachteten, aktiv laufenden Kandidaten, ohne einen Vorgang zu stoppen, zu starten oder erneut abzuspielen |
| `omnitron runtime update recover <digest>` | Hebt eine unterbrochene Zulassung (Admission) vor dem Herunterfahren auf oder stellt nach einem Prozessübergang die vorherige Installation wieder her und prüft sie |

Um den Fortschritt während eines lokalen Updates zu verfolgen, führen Sie `omnitron runtime update status` aus.
Agenten können `omnitron --json runtime update status --journal` verwenden,
um die Quittung selbst dann auszulesen, wenn der Daemon beendet oder der Kandidat nicht verfügbar ist.
`receipt.phaseEnteredAt` zeichnet den Zeitpunkt auf, zu dem der Updater jede Phase erstmals betreten hat.
Für einen verifizierten ausführbaren Pfad fragen Sie `omnitron --json runtime update status <digest>` ab.

Führen Sie Xec aus einem sauberen Omnitron-Checkout aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Überprüfen Sie den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Einschränkungen bei der Wiederherstellung, bevor
Sie ihn anwenden. `pnpm exec xec update local-sync --review <digest>` führt den
Übergang durch und startet die aufgelisteten Anwendungen unter Umständen neu. Prüfen Sie nach einer unterbrochenen Antwort
`pnpm exec xec update local-sync --status`; wiederholen Sie
keinen unsicheren Vorgang. Wenn der Kandidat den überprüften Zustand bereits bereitstellt,
verwenden Sie `pnpm exec xec update local-sync --review <digest> --reconcile`.
Die Wiederherstellung erfolgt über `pnpm exec xec update local-sync --review <digest> --rollback`.
Das Cache-Verzeichnis muss für den aktuellen Benutzer privat sein. Xec verwendet eine verifizierte
Runtime für denselben Commit und denselben nativen Node-Producer erneut; ein geänderter Checkout erfordert
eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es außerdem den abgeschlossenen
lokalen Release-Build für genau diesen Commit, diese Plattform, diese Architektur und diese Node-Version.
Die Bytes werden vor der Verwendung lokal verifiziert, ohne einen weiteren Build, eine Archivkopie oder eine
CI-Anfrage. Ein ungültiges ausgewähltes Artefakt führt zum Fehlschlagen der Verifizierung, anstatt stillschweigend
auf einen anderen Build zurückzufallen. Die Vorbereitung aktiviert die Runtime noch nicht.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen Dateisystem-Nachweis
ihres verifizierten Ziels bei. Bei der Wiederverwendung werden Identität, Berechtigungen,
Eigentümerschaft und Änderungszeit jedes Eintrags geprüft, ohne dieselben Inhalte erneut zu lesen. Eine geänderte Datei,
ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig; das Wiederherstellen der alten Bytes kann ihn nicht wiederbeleben.
Ein neuer Prozess oder eine separate Kopie verifiziert unabhängig. Ein serialisierter Pfad und
SHA-256 berechtigen niemals dazu, die Verifizierung zu überspringen.

Beim Paketieren werden bis zu vier unabhängige Pakete gemeinsam kopiert. Bei der Installation werden
bis zu 16 reguläre Dateien gemeinsam auf den Datenträger geschrieben (Flush), gefolgt von Verzeichnissen nach ihren untergeordneten Einträgen. Jede
Phase wartet auf ihre zugelassene I/O, bevor ein Fehler zurückgegeben wird, und die Installation
wird erst nach erfolgreicher Verifizierung und Dauerhaftigkeit veröffentlicht. Diese Begrenzungen reduzieren die
serielle Arbeit, ohne die Backup-, Live-State- oder Rollback-Zulassung zu verändern.

In Omnitron-Repository-Builds, die `1ffcb13c` enthalten, gibt `local-stage` die
Installationsquittung zurück, sobald die versiegelte Runtime installiert ist. `local-sync`
gibt den vorbereiteten Plan zur Überprüfung zurück. Ein separater Prozess gibt das temporäre
Build-Verzeichnis wieder frei. Behalten Sie bei der Überprüfung der Bereinigung dasselbe `OMNITRON_DEV_CACHE` bei.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jeden registrierten
Workspace, seinen letzten Entfernungsversuch und etwaige Fehler anzuzeigen. Führen Sie nach einer Unterbrechung `pnpm exec xec update local-cleanup` aus, um fortzufahren. Der Worker prüft vor dem Entfernen die Identität des Verzeichnisses
und die Build-Sperre. Die installierte Runtime und die Update-Quittung
bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung ist im Hinblick auf laufende Arbeiten schreibgeschützt. Ihr Plan benennt genau die
lokal eigenen Backup-Versuche, die beim Anwenden des Updates abgebrochen werden dürfen. Wiederherstellungen (Restores),
unbekannte Ergebnisse und Vorgänge ohne bestätigte lokale Eigentümerschaft blockieren weiterhin
die Zulassung; sie werden niemals als erfolgreicher Abbruch gewertet.

Der Health-Status der vorbereiteten Anwendung bleibt bis zur abschließenden
Verifizierung die Mindestvoraussetzung für die Akzeptanz. Bei `apply` wird ein schlechterer Health-Status vor der Zulassung oder vor Prozessänderungen
abgelehnt; der überprüfte Plan wird nicht durch eine schwächere Baseline ersetzt. Eine reine Verbesserung
behält den Digest bei. Andere Änderungen, einschließlich Anwendungsgeneration,
Konfiguration, Rollen und Infrastruktur, erfordern weiterhin die bestehenden Prüfungen.
Dies macht eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe
[Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest bei. Beim Vergleich seiner
Neustart-Absicht (Restart Intent) werden nur `loadedAt`-Zeitstempel des Projekts ausgeschlossen, sodass das erneute Laden identischer
Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung,
Release-Auswahl sowie Owner-/Inventar-Identitäten bleiben gebunden.

Die abschließende Akzeptanz beobachtet Rollen, Anwendungen, Health-Status, Source-Watches, beibehaltene
Startdefinitionen, die Console und native Container innerhalb einer gemeinsamen 15-Minuten-Frist.
Eine explizit ausstehende Start- oder Bereitschaftsbeobachtung kann sich innerhalb dieses
Budgets stabilisieren. Eine geänderte Absicht oder fremde Eigentümerschaft führt sofort zur Ablehnung. Ein verlorener Lesevorgang oder eine
abgelaufene Beobachtung zeichnet `recovery-required` auf, ohne einen möglicherweise
gesunden Kandidaten automatisch außer Betrieb zu nehmen. Prüfen Sie die Quittung und gleichen Sie den vollständigen
Betriebszustand ab, oder fordern Sie eine Wiederherstellung an; keiner der beiden Vorgänge wiederholt einen unsicheren Start.

Eine mit `af43c7e3` erstellte CLI meldet das abgelaufene Budget in `details.timeoutMs`.
Wenn ein Subsystem eine ausstehende Beobachtung geliefert hat, identifiziert `details.lastObservation`
dessen Phase, Grund und jede gemeldete PID. Derselbe Grund erscheint in
`receipt.error`, wenn Sie das Update offline untersuchen. Eine `console`-Beobachtung
kann auf eine ausstehende Console-Veröffentlichung hinweisen. Eine `applications`-Beobachtung kann
die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Beim Anwenden des überprüften Digests wird zunächst `draining` aufgezeichnet. In Builds mit
`d52ccdde` weist ein Plan mit `consolePublication` den neuen nginx-Container zu,
während die aktuelle Console und die Anwendungen noch aktiv bedienen. Seine native ID, sein Port, seine
Konfiguration und sein gemounteter Build müssen mit dem Plan übereinstimmen. Die Quittung zeichnet in `consoleAllocation.target` auf, wann
die Zuweisung begonnen und geendet hat. Sobald die alte
Console ihre Adresse freigibt, startet der Controller denselben Container und liest
seinen Build-Stempel über HTTP aus. Eine verlorene Docker-Antwort wird anhand der aufgezeichneten ID abgeglichen.

Auf einer macOS-Instanz mit `d52ccdde` kann launchd das Stoppen des Dienstes abschließen,
während sein ursprünglicher nginx-Container weiterhin den Console-Namen und -Port besitzt. In
diesem Fall meldet das Update `The canonical Console belongs to another
allocation` und hält den Anwendungsstart an. Derselbe Fehler kann die Wiederherstellung
auf diesem Build blockieren. Prüfen Sie die ursprüngliche ID in `plan.consolePublication.containerId`,
die Zuweisungsquittung und den über HTTP bereitgestellten Build, bevor Sie eine
vom Operator unterstützte Wiederherstellung planen. Bewahren Sie den bestehenden Container und seine Konfiguration auf,
bis die aktive Identität festgestellt wurde.

Der mit `d1068168` erstellte Koordinator verifiziert nach dem überwachten Herunterfahren, welcher Container den
öffentlichen Namen hält. Er gibt den überprüften Vorgänger
anhand seiner vollständigen Docker-ID frei, bevor er den ausgewählten Controller startet. Wenn Docker die
Antwort verliert, beobachtet die Wiederherstellung diese ID mithilfe derselben Ausmusterungsquittung. Ein
anderer Container unter dem öffentlichen Namen blockiert den Vorgang. Bei einer erneuten Prüfung einer bereiten
Zuweisung bleibt der Zeitpunkt erhalten, zu dem sie erstmals bereit wurde.

Bei der Zulassung pausiert der Controller neue Backups und kann die unvollendeten
Versuche abbrechen, die im Plan aufgeführt sind. Ein Versuch, der bereits abgeschlossen ist, wird beobachtet, ohne
ihn erneut abzuspielen. Der Controller
verlangt anschließend ein aktuelles Wiederherstellungszertifikat und eine unveränderte Neustart-Absicht,
bevor ein Prozess gestoppt wird. Ein neuer Backup-Versuch oder eine geänderte aktive Revision
erfordert eine neue Überprüfung. Der aktive Controller kündigt für diesen Zulassungsvertrag
`runtimeRestartAdmissionProtocol: 1` an.

Die Pause überdauert den Backend-Austausch: Der neue Controller liest dieselbe native
Update-Quittung, bevor er Zeitpläne wiederherstellt und Backup-Effekte zulässt. Gespeicherte
Zeitpläne werden fortgesetzt, nachdem `accepted`, `rolled-back` oder `aborted` persistiert wurde, selbst
wenn die CLI-Antwort verloren ging. Während des Haltens prüft ein einzelner bereichsbezogener Observer die
Quittung nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und überschreibt niemals die
Zeitpläne des Operators. `omnitron backup schedules` meldet die Pause; sein JSON-Feld
`admission` enthält den Update-Digest/-Phase oder einen `unconfirmed`-Grund, falls
der Nachweis fehlt oder ungültig ist.

Schlägt die Zulassung vor dem Herunterfahren fehl, gibt das Update seine eigene Pause frei und zeichnet
`aborted` auf; Anwendungen laufen ohne Rollback-Neustart weiter. Eine verlorene Freigabebestätigung
belässt `draining` in der Quittung. Die Wiederherstellung dieser Phase
gibt lediglich die Zulassung desselben Plans frei, ohne Anwendungen zu stoppen oder wiederherzustellen.
`omnitron backend status` meldet weiterhin alle Aktivitäten und Wiederherstellungsblocker.

Das Rollback-Backend muss ebenfalls den überprüften Stack-Boot unterstützen, es sei denn, jeder Stack
verfügt bereits über genau die gespeicherte Überprüfung zur Infrastrukturerhaltung. Die Installation eines neuen
Kandidaten fügt diese Fähigkeit nicht zur vorherigen Runtime hinzu. Prüfen Sie bei einer älteren
Installation zunächst einen reinen Backend-Übergang mit
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Nachdem dieser Übergang überprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor.
Der reine Backend-Schritt bewahrt den Owner und die Anwendungen; der nachfolgende lokale
Plan deckt deren Neustart ab und behält das aktualisierte Backend für den Owner-Rollback bei.
Siehe [Backend-Handoff](./backend-handoff.md) für dessen Umfang und Wiederherstellungsvertrag.

Programmatische Verifizierer importieren `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` oder
`runtimeDigestRecord` aus `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` gibt eine `assertUnchanged()`-Prüfung für einen verifizierten
Dateisystem-Snapshot (`RuntimeArtifact`) zurück. Ein geänderter Snapshot macht den
Nachweis ungültig; er stellt keine dauerhafte Berechtigung zur Ausführung oder Aktivierung dar.

## Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem Vorgang ab, den Sie verfolgen. Eine abgeschlossene Übertragung bestätigt nur die Zustellung. Prüfen Sie den Start und den Zustand (Health) jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie gepinnte Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Inspektion | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich der Umgebungswerte. Halten Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Wiederherstellungskopie verifizieren | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Nodes. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` verwendet den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erzeugt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Node gebunden ist. Ihr QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem gepinnten Verifier und der Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie eventuelle Blocker, bevor Sie etwas stoppen. |

### Verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Prüfen Sie zunächst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich (Reconciliation) liest Quittungen aus. Eine fehlende Antwort allein sagt nicht aus, ob der Empfänger bereits gehandelt hat.

- Für ein ausgewähltes Release **bestätigen Sie die laufenden Generationen** mit `omnitron stack confirm-start <project> <stack>`. Geben Sie das ursprüngliche `--release`, den `--manifest`-Digest und `--node-id` an. Dies prüft die laufenden Anwendungen, ohne eine weitere Kopie zu starten.
- Für einen vollständigen Stopp **bestätigen Sie den ursprünglichen Vorgang** mit `omnitron stack confirm-stop <project> <stack>`. Gleichen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Bei einem unterbrochenen lokalen Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen, die nach dem Fehlschlagen einer Voraussetzung übersprungen wurden. Prüfen Sie die vorgeschlagene Liste, bevor Sie `--review` angeben.

### Unterbrochene Installation prüfen {#inspect-an-interrupted-installation}

Verwenden Sie bei einer unterbrochenen passiven Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspector. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und prüfen Sie den Host sowie die Neustart-Nachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder das lokale Gegenstück `omnitron service recover-stage-fence` verwenden.

`omnitron service recover-installation` prüft einen abgebrochenen Installer und dessen Lease. Ziehen Sie nur die geprüfte Lease auf der registrierten Instanz zurück. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie dessen Quittung zusammen mit dem Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt `omnitron.config.ts` automatisch im aktuellen Arbeitsverzeichnis oder in einem übergeordneten Verzeichnis.

| Option                       | Wirkung                                               |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Expliziter Pfad zu `omnitron.config.ts`               |
| `-p, --project <name>`       | Initialer Projektname (Standard: automatische Erkennung aus dem CWD) |
| `-f, --foreground`           | Daemon direkt im Terminal oder unter einem Supervisor ausführen |
| `--no-infra`                 | Docker-Infrastrukturbereitstellung überspringen       |
| `--no-watch`                 | Dateiüberwachung (File-Watching) daemonweit deaktivieren |
| `--master`                   | Erster Start: Als Master in einem Cluster konfigurieren |
| `--slave [host:port]`        | Erster Start: Als Slave konfigurieren; optionale Master-Adresse |
| `--webapp` / `--no-webapp`   | Automatischen Start der Console-UI umschalten         |

Der Start im Vordergrund übergibt die Steuerung an den Daemon-Lebenszyklus, nicht an den Exit-Handler der CLI. Der Prozess stellt nach der Initialisierung weiterhin RPC bereit; Titan übernimmt das Herunterfahren. Läuft der Daemon bereits, meldet ein weiteres `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon – beendet geordnet jedes verwaltete Projekt, jeden Stack und jeden Infrastruktur-Container dieser Standalone-Installation. Unterstützt das globale `--json` und beendet sich mit einem Rückgabecode ungleich null, wenn das Herunterfahren fehlschlägt oder der Daemon nicht erreichbar ist.

### `omnitron release preflight` {#omnitron-release-preflight}

Prüft die Verfügbarkeit von Build-Tools, die konfigurierte Builder-Kapazität, aktive sowie eingereihte Jobs und die Unterstützung für die Veröffentlichung in einen Shared-Store. Unterstützt `--json` für CI- oder Pipeline-Gates.

### `omnitron release builds [project]` {#omnitron-release-builds}

Listet Controller-Build-Jobs auf, optional eingeschränkt auf ein registriertes `[project]`. Unterstützt `--json` für Agenten- oder CI-Clients.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Liest einen einzelnen Build-Job anhand seiner ID aus, einschließlich seiner Gates, des Fortschritts und des letzten Fehlers. Übergeben Sie `--follow`, um Phasenübergänge bis zum Abschluss des Jobs zu verfolgen; unterstützt `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Bricht einen eingereihten oder laufenden Build-Job anhand seiner ID ab, ohne Slots anderer Projekte zu beeinträchtigen. Unterstützt `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Liest die Zulassungsentscheidung für ein Deployment auf einem lokalen oder entfernten Stack mithilfe derselben schreibgeschützten Methode wie der Deployment-Dialog der Console aus. Unterstützt `--json` und beendet sich bei Ablehnung mit einem Rückgabecode ungleich null.

| Option | Wirkung |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: Prüft einen Anwendungsneustart bei demselben Owner und beibehaltenen Containern |
| `--prepared <digest>` | Prüft eine exakte vorbereitete Ersatzquelle erneut |
| `--recovery-release <id>` | Prüft ein Rückkehr-Release, das für Schreibvorgänge auf dem migrierten Schema qualifiziert ist |
| `--recovery-run <uuid>` | Native Qualifizierungslauf-ID für das Wiederherstellungs-Release |
| `--recovery-probe <commit>` | Vollständiger Git-Commit der qualifizierten Anwendungs-Wiederherstellungsprobe |
| `--first-write` | Prüft überwachte Anwendungen und die Zulassung für den ersten Schreibvorgang bei einer additiven Migration |
| `--verify-run <uuid>` | Liest eine native geschlossene physische Kopie während der First-Write-Prüfung erneut ein |

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon auf seinem Socket antwortet. Exit-Code `0` bedeutet erreichbar; ein Wert ungleich null bedeutet, dass der Daemon gestoppt oder nicht erreichbar ist. Unterstützt `--json`.

### `omnitron kill` {#omnitron-kill}

Beendet den lokalen Daemon-Prozess zwangsweise, wenn `omnitron down` nicht reagiert. Führt kein geordnetes Draining von Anwendungen durch; prüfen Sie anschließend die laufenden Prozesse und Owner-Quittungen.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im Resident-Modus hält der Owner die Anwendungen am Laufen, während der unabhängige Guardian das Backend überwacht. Im gekoppelten Modus (Coupled Mode) verwaltet der Daemon auch die Anwendungsprozesse, sodass ein Ausfall des Daemons diese unterbrechen kann. OS-Supervision und Anwendungs-Supervision haben getrennte Verantwortlichkeiten.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron service install` | OS-Supervision registrieren; im Resident-Modus müssen Backend und Owner gestoppt sein |
| `omnitron service install --prepare` | Unabhängige Owner-/Backend-Dienstdefinitionen vorbereiten, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vorbereiten |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Servicekonto veröffentlicht seinen geprüften Supervision-Datensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Installieren und Starten erfordern die exakte Prüfung. |
| `omnitron service uninstall` | Den überwachten Daemon stoppen und den Dienst entfernen |
| `omnitron service status` | Prüft, ob das OS den Dienst überwacht und welchen Status es meldet |

Bei der Vorbereitung werden beide Rollen standardmäßig auf die ausgewählte versiegelte Runtime gesetzt. `--owner-runtime` wählt einen anderen bereits installierten, verifizierten Owner anhand seines vollständigen SHA-256 aus. Dessen native ausführbare Datei und deklarierte Capabilities müssen den Anforderungen des ausgewählten Backends genügen. Installieren Sie nach dem geprüften Herunterfahren mit demselben Owner-Hash, dem ausgewählten Backend-Hash und demselben Service-Scope. Wiederholen Sie `service install --prepare` im gestoppten Zustand, um andere installierte Rollen zu prüfen. Der gespeicherte Plan muss weiterhin zu derselben Instanz, demselben Ausführungsverzeichnis, demselben Scope und denselben nativen Diensten gehören; seine validierte private Umgebung bleibt exakt erhalten, einschließlich Secrets, die in der aktuellen Shell fehlen. Ungültige gespeicherte Datensätze verweigern die Vorbereitung. Die Installation erzwingt einen strikten Rollenabgleich unter dem Runtime-Operations-Lock und erfordert gestoppte Prozesse sowie ruhende native Dienste; eine fehlende PID allein reicht nicht aus. Sie stoppt keine Dienste, wählt keinen Fallback aus und aktualisiert die Capabilities eines alten Owners nicht automatisch. Reine Backend-Updates verwenden `backend upgrade` und behalten den aktuellen Owner bei.

| Plattform | Was geschrieben wird |
| -------- | --------------- |
| macOS | LaunchAgent unter `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | systemd-User-Unit unter `~/.config/systemd/user/omnitron-daemon.service` |

**Neustarts erfolgen nur bei Abstürzen (crash-only)**, sodass `up` und `down` ihre ursprüngliche Bedeutung behalten. Ein geordnetes `omnitron down` beendet sich mit Exit-Code 0 und bleibt gestoppt; ein Absturz oder ein `SIGKILL` beendet sich irregulär und führt zu einem automatischen Neustart (`KeepAlive={SuccessfulExit:false}` unter launchd, `Restart=on-failure` unter systemd). Die Installation des Dienstes nimmt Ihnen `down` nicht weg.

Im gekoppelten Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die auch `omnitron up` per Fork startet – ein Daemon-Codepfad mit zwei Startern –, und dieser Einstiegspunkt hält einen Single-Instance-PID-Guard, sodass niemals beide gleichzeitig binden können.

## Development-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Quellanwendung deren vorhandene esbuild-Kontexte vor dem Start. Eine reparierte Paketinstallation wird erneut aufgelöst, selbst wenn sich die Quelldateien der Anwendung nicht geändert haben. CLI und RPC melden nur dann Erfolg, wenn Anwendungen bestätigt online sind; prüfen Sie einen fehlgeschlagenen oder noch laufenden Start, bevor Sie es erneut versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | Den pnpm-Hook und das Distributions-Lockfile für den Consumer-Workspace vorbereiten |
| `omnitron sdk dev [checkout]` | Ein lokales SDK auswählen und überwachen; `--stack <name>` aktiviert die Aktualisierung überwachter lokaler Anwendungen |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Das SDK erstellen, einen gestoppten lokalen Arbeitsbaum auf geprüfter Infrastruktur starten und die Überwachung fortsetzen. Fügen Sie `--no-watch` für einen einmaligen Durchlauf hinzu. |
| `omnitron sdk status [--stack <name>]` | Importe überprüfen und die aktive Quelle anzeigen. Für einen Stack werden dessen SDK-Ausgaben und aktuelle Owner-Generationen mit den aufgezeichneten Aktualisierungsbelegen verglichen. Unterstützt globales `--json`. |
| `omnitron sdk prepare [checkout] --check` | Prüfen, ob die nächste Entwicklungsauswahl einen Wiederherstellungs-Snapshot benötigt. Lassen Sie `--check` weg, um diesen aufzubewahren, während Consumer Anfragen bedienen. |
| `omnitron sdk reconcile --stack <name> --check` | Einen aufgezeichneten SDK-Start gegen den Owner prüfen. Lassen Sie `--check` weg, um einen quittierten Start zu bestätigen. |
| `omnitron sdk adopt --stack <name> --check` | Bei gestoppten Consumern die aktuellen Dateien prüfen. `--review <digest>` akzeptiert den geprüften Zustand und behält den früheren unsicheren Versuch in der Historie. |
| `omnitron sdk registry` | Die eingefrorene Registry-Installation wiederherstellen |
| `omnitron sdk vendored` | Die committeten SDK-Archive wiederherstellen und deren Lockfile-Integrität, installierte Dateien sowie transitive Pakete überprüfen |
| `omnitron sdk recover [--stack <name>]` | Aufbewahrte SDK-Bytes und Abhängigkeits-Bindings ohne erneutes Bauen oder Installieren wiederherstellen |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl ist maschinenlokal. Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl erstellt keinen Hintergrund-Watcher. Lassen Sie diesen Befehl laufen oder setzen Sie ihn nach dem Beenden wieder fort.

`recover` erfordert einen aufbewahrten Übergang mit verifizierter Dateieigentümerschaft und gestoppten Quellanwendungen. Mit `--stack` wird zudem der benannte lokale Stack geprüft. Es wird verweigert, fremde Änderungen oder Ausgaben zu überschreiben, deren Eigentümerschaft vor einem unterbrochenen Build oder einer unterbrochenen Installation nicht aufgezeichnet wurde. Die Wiederherstellung stellt Bytes und Bindings wieder her; sie startet Anwendungen nicht neu und bescheinigt auch nicht deren Betriebsbereitschaft. Prüfen Sie `sdk status` und den geprüften Stack-Zustand, bevor Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 überprüft `sdk status` außerdem die aktuellen Turbo-Build-Eingaben, den nativen Node-Producer und die Ausgabe-Digests. Ein aktueller Build wird nur dann gemeldet, wenn diese mit dem gespeicherten Build-Checkpoint übereinstimmen. Geänderte Quellen oder Abhängigkeiten, ein unvollständiger Build oder ein älterer Checkpoint erfordern einen Neuaufbau über `sdk dev`; die Prüfung installiert, baut oder startet Anwendungen niemals neu.

Die SDK-Überwachung nutzt Xec Loader zur Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; Turbo-Eingaben entscheiden, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Eingaben in Turbo, einschließlich Generatoren und gemeinsamer Konfiguration. Nicht unterstützte oder unbegrenzte Watch-Roots erzeugen einen expliziten Fehler. Atomare Speichervorgänge werden erkannt, Änderungen zusammengefasst und während eines Builds vorgenommene Bearbeitungen im Anschluss verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine Rebuild-Schleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein Repository mit vielen benannten Stacks. Registrieren Sie das Repository einmalig; Unterverzeichnis-Konfigurationen steuern diesem Owner Stacks bei. Siehe [Projekte und Stacks](./projects.md) für Zusammensetzung und sichere Konsolidierung.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron project add <name> <path>` | Ein Repository einmalig registrieren |
| `omnitron project configuration list <project>` | Zugehörige Konfigurationsquellen auflisten |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Jeden Quell-Stack importieren; das optionale Flag `--registration` bewahrt einen älteren Namespace |
| `omnitron project configuration detach <project> <name>` | Eine importierte Quelle als eigenständige Registrierung wiederherstellen, ohne Anwendungen neu zu starten |
| `omnitron project topology` (optionales Projekt, `--stack <name>`) | Konfigurierte Abhängigkeiten und Abdeckungswarnungen; unterstützt globales `--json` |
| `omnitron project list` (Alias `proj list`) | Registrierte Projekte auflisten |
| `omnitron project remove <name>` | Registrierung aufheben (löscht keine Dateien) |
| `omnitron project scan` | App-Bootstraps scannen und deren Infrastrukturanforderungen melden |

Aliase: `omnitron proj` funktioniert genauso wie `omnitron project`.

## Stack-Verwaltung {#stack-management}

Ein *Stack* ist eine benannte Umgebung innerhalb eines Projekts (typische Werte: `dev`, `staging`, `prod`). Stacks grenzen Deployments und Infrastruktur auf eine Teilmenge der Apps des Projekts ein.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron stack list [-p project]` (Alias `stacks list`) | Alle Stacks über alle Projekte hinweg (filtern mit `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Einen neuen Stack erstellen (`-t, --type local\|remote\|cluster`, Standard `local`; `-a, --apps` kommagetrennte Namen oder `all`, Standard `all`) |
| `omnitron stack delete <project> <stack>` | Einen Stack löschen |
| `omnitron stack status <project> <stack>` | Status pro App innerhalb des Stacks |
| `omnitron stack progress <project> [stack]` | Neueste Remote-Transfer-Beobachtung pro Stack, Node und App, einschließlich ihrer Operations-ID und einer etwaigen Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Voraussetzungsprüfungen und geplante Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Administrator-Vorschau oder Bestätigung von [erhaltenen Container-Beobachtungen](#revalidate-local). Belässt Anwendungen im vorgefundenen Zustand (gestoppt oder laufend). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Administrator-Vorschau oder Bestätigung eines [lokalen Gateway-Lua-Reloads](#reload-local-gateway) auf einem laufenden lokalen Working-Tree-Stack mit erhaltenen Containern. |
| `omnitron stack prepare-release <project> <stack> <release>` | Ein fehlendes Release aus dem konfigurierten Store abrufen, die Ziel-Zulassung prüfen und Archive auf einem lokalen Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>]` | Den Stack starten. Ein explizites Release wird zur dauerhaften lokalen Auswahl. Spätere Starts verwenden es erneut. |
| `omnitron stack start <project> <stack> --working-tree` | Einen gestoppten lokalen Stack aus seinem registrierten Quellcode starten und seine Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes in einem bestätigten Cluster-Stopp wiederaufnehmen. Teilweise und unbestätigte Ergebnisse werden mit einem Exit-Code ungleich null beendet. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Jedes Ziel mit `--dry-run` prüfen. Standardmäßig werden Anwendungen und Container gestoppt, während Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um Anwendungen zu stoppen und dabei Container sowie Eigentümerschaft zu erhalten. Verwenden Sie denselben Modus und Digest für die Ausführung. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details anzeigen (Container, Ports) |

Ein reiner Wartungsstopp der Anwendungen deaktiviert zudem die automatische
Wiederaufnahme von Anwendungen und erhält das ausgewählte Release. Ein Neustart
des Backends oder Owners startet es nicht erneut; verwenden Sie ein explizites
`stack start`. Beide Stopp-Modi teilen sich dieselben Berechtigungen, Prüfung,
Execution Fence und Quittungen pro Node. Ein älterer Remote-Node, der die
Beibehaltung nicht bestätigen kann, blockiert die Vorbereitung, anstatt einen
destruktiven Fallback zu erhalten. Siehe [Bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder fehlerfrei (healthy) sind, sich aber ihre
beobachtete Generation geändert hat, kann ein Administrator die Nachweise auf
dem laufenden Backend prüfen. Dies erfordert einen registrierten lokalen Stack,
der seine Infrastruktur besitzt, eine beibehaltene Zuweisung und eine
bestehende Preserve-Startfreigabe.

```bash
omnitron --json stack revalidate sample dev
```

Vergleichen Sie Projekt, Stack, Container-IDs und Änderungen in der Vorschau.
Prüfen Sie `data.launch`, bevor Sie entscheiden, ob Sie bestätigen.

| Was hat sich geändert? | `data.launch` | Wirkung der Bestätigung |
| --- | --- | --- |
| Die Freigabe stimmt weiterhin überein | `unchanged` | Die gespeicherte Startfreigabe bleibt aktuell. |
| Nur die native Beobachtung weicht ab | `renew` | Omnitron erneuert die Freigabe mithilfe dieser Beobachtung. |
| Der vorherige Start lässt sich aus den neuen Nachweisen nicht reproduzieren | `separate-review-required` | Das Monitoring erhält die neue Beobachtung. Der gespeicherte Start bleibt unverändert. |

Falls der Start eine eigene Prüfung erfordert, inspizieren Sie ihn mit
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Zur Bestätigung übergeben Sie den exakten `data.digest` an
`omnitron stack revalidate sample dev --review <digest>`. Dadurch werden die
Container erneut inspiziert. Ein Ersatzcontainer oder ein geänderter Owner, eine
geänderte Konfiguration oder eine geänderte Ingress-Bindung blockiert die
Bestätigung. Keiner der beiden Schritte startet Anwendungen, provisioniert
Container, wählt ein Release aus oder führt Migrationen aus.

### Ein lokales Gateway-Lua-Modul neu laden {#reload-local-gateway}

Auf einem laufenden, unabhängig besessenen lokalen Working-Tree-Stack mit einem
erhaltenen Gateway-Container kann ein Administrator eine einzelne vorhandene
`lua/*.lua`-Datei (Modus `0644`), die zwischen zwei unterschiedlichen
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

Reload testet die OpenResty-Konfiguration, zeichnet eine private Intent-Quittung
unter `~/.omnitron/gateway-reloads/<container-id>/checkout.json` auf, sendet ein
einzelnes `HUP`-Signal, wartet auf Ersatz-Worker unter demselben Master und
erneuert die gespeicherte Startfreigabe nur, wenn `launch` den Wert `renew` hat.
Geht die RPC-Bestätigung während der Bestätigung verloren, beendet sich die CLI
mit einem Exit-Code ungleich null und `outcome: "unknown"` und wiederholt den
Vorgang nicht automatisch; prüfen Sie den Stack und die Vorschau erneut, bevor
Sie eine weitere Aktion ausführen.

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
Infrastruktur-Nachweise erneut. Er überspringt Provisionierung, Setup,
Migrationen, statische Uploads und Umgebungs-Provisionierung; eine Abweichung
lehnt den Start ab. Eine Änderung der Runtime oder des Installationspfads kann
den früheren Digest ungültig machen und eine erneute Prüfung erfordern.

`stack stop --keep-infrastructure` wählt dauerhaft die Erhaltungsrichtlinie
aus. Ein einfacher Start oder Autostart kann diese nicht stillschweigend durch
einen Abgleich (Reconciliation) ersetzen. Ein explizites
`--infrastructure reconcile` ist eine separat geprüfte Provisionierungs-,
Setup- und Migrationsoperation. Siehe [Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership)
für die Abgrenzung der Zuständigkeiten.

Vor einem ersten Start oder nach der Änderung einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint unter **Stacks → Diagnose** in der Console. JSON
enthält `checkedAt`, `durationMs`, `status`, strukturierte `checks` und
explizite `deferred`-Abdeckung. Exit-Code `0` bedeutet, dass die
Voraussetzungsprüfungen bestanden wurden, möglicherweise mit geplanten
Erstellungen/Downloads; `1` bedeutet, dass Blocker gefunden wurden; `2` bedeutet,
dass Nachweise unvollständig sind oder die Anfrage fehlgeschlagen ist. Eine
erfolgreiche Voraussetzungsprüfung bescheinigt weder Datenbankmigrationen noch
den Anwendungsstart. Es wird keine Provisionierung oder Migration durchgeführt.

Lokale Docker-Prüfungen umfassen deklarierte Container-Eigentümerschaft,
Spezifikationsänderungen, Zustand (Health), Verfügbarkeit von Images und
benannten Volumes, Bind-Mounts sowie Host-Port-Konflikte.
Remote-Zielhost-Prüfungen bleiben ausdrücklich unvollständig; `infra inspect` und
`node check` liefern ergänzende Nachweise. Die Projektkonfiguration ist die vom
Daemon geladene Konfiguration; laden Sie sie nach dem Bearbeiten von
Projektkonfigurationsdateien neu.

### Einen gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was dadurch festgelegt wird |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portable Deployment-Deklarationen auf der qualifizierten Build-Maschine erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Die öffentliche Host-Konfiguration und Unit-Digests für das Release und den Empfänger lesen. |
| `omnitron host-config attest <profile>` und `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration attestieren und eine kurzlebige passive Installation auf dem Linux-Empfänger autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Tickets des Empfängers installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Subadressen anhand von gesalzenen Fingerabdrücken, die von der Standardeingabe gelesen werden, gegen ein Wallet prüfen. |
| `omnitron stack select-placement <project> <stack>` | Release und Empfänger eines gestoppten Stacks prüfen. Die Übergabe des zurückgegebenen Digests an `--review` zeichnet diese Platzierung auf. |

Eine Platzierungsentscheidung legt das Ziel fest. Überprüfen Sie nach dem Start den Zustand der Runtime sowie die Anwendungsdaten. [Release-Lebenszyklus](./releases.md)

## App-Lebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellcode-Beobachtung für eine Anwendung. Verwenden Sie `omnitron watch status <app>`, um ihre Registrierung zu prüfen, `omnitron watch suspend <app>`, um sie anzuhalten, während der Prozess läuft, und `omnitron watch resume <app> <receipt>`, um diese Registrierung für zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren ein `[app]`-Argument. Ohne Angabe einer App wirken sie auf **alle** verwalteten Apps.

`start`, `stop` und `restart` verwenden in 0.4.9 eine Textausgabe. Sie lehnen
`--json` und `OMNITRON_OUTPUT=json` ab, bevor eine Aktion gestartet wird.
Verwenden Sie `omnitron list --json` für eine strukturierte Beobachtung des
resultierenden Anwendungszustands.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron start [app]` | Eine benannte App über den laufenden Daemon starten. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Die ausgewählten Anwendungen stoppen. Übergeben Sie `--force`, um einen erzwungenen Stopp anzufordern. |
| `omnitron restart [app]` | Stopp + Start |
| `omnitron reload [app]` | Eine benannte überwachte Anwendung Child für Child neu laden. Klassische Anwendungen werden neu gestartet. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie `omnitron start project/test/api` oder `omnitron stop project/test/api`, um die Anfrage auf eine Prozessgruppe zu beschränken. Eine bestehende Anwendung verwendet ihre registrierte Startdefinition, auch nach einem Neuladen des Projekts. Bei einem Kurznamen, den sich zwei Stacks teilen, muss der Operator den vollständigen Namen wählen. Wenn ein registrierter Handle fehlt, akzeptieren Start und Neustart eine Deklaration aus dem zugehörigen Projekt und Stack. Wenn ein benannter Start den Daemon nicht erreichen kann, wird er mit einem Fehler beendet. Das Starten des Daemons mit `omnitron up` kann auch seine konfigurierten Stacks starten. Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen. Diese Operationen erfordern einen reaktionsfähigen Daemon. Start und Stopp melden einen Verbindungsfehler mit einem Exit-Code ungleich null. In 0.4.9 kann ein Neustart nach der Meldung eines nicht verfügbaren Daemons den Exit-Code 0 zurückgeben; überprüfen Sie den beobachteten Anwendungszustand, anstatt sich allein auf diesen Exit-Code zu verlassen. Bricht die Verbindung nach dem Senden der Anfrage ab, prüfen Sie `omnitron list`, bevor Sie es erneut versuchen. Verwenden Sie `omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen**
dauerhaften Anwendungsausschluss in einem aktivierten Stack. Ein späterer
Stack-Start oder eine Boot-Wiederherstellung kann diese Anwendung wieder starten.
Verwenden Sie eine erfolgreiche Stopp-Quittung nicht als Zusicherung, dass ein
Port oder eine Workload-Identität für einen Ersatz verfügbar bleibt.
`stack stop` zeichnet einen dauerhaften Intent für den **gesamten Stack** auf;
es ist kein Ersatz dafür, eine Anwendung auszuschließen, während ihre
Geschwister-Anwendungen aktiv bleiben. Der
[Scoped-Owner-Vertrag](./backend-handoff.md#owner-compatibility) stellt den
Low-Level-Fence bereit, aber der öffentliche Lebenszyklus pro Anwendung macht
diese Garantie noch nicht verfügbar.

## Informationen {#information}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, danach jeweils eine pro Topologieprozess |
| `omnitron status` | Daemon-weite Übersicht (Apps, Uptime, Leader, Infrastruktur) |
| `omnitron config [--json]` | Aufgelöste Ecosystem-Konfiguration ausgeben |
| `omnitron init [--force]` | Ein Starter-Projekt im aktuellen Verzeichnis erstellen. Das Überschreiben einer bestehenden Konfiguration erfordert eine Bestätigung oder ausdrückliches `--force`. |
| `omnitron init --existing --check` | Vorschau der Framework-Deklarationen und der Konfiguration für ein bestehendes Paket oder einen bestehenden Workspace. |
| `omnitron init --existing` | Eine leere Anwendungs- und Stack-Konfiguration für die Registrierung schreiben. |

Das Abbrechen der Überschreibabfrage mit Strg+C erhält die bestehende Konfiguration und beendet den Vorgang mit Status `130`. Für ein nicht-interaktives Ersetzen ist `--force` erforderlich. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Fähigkeiten für ein neues [Starter-Projekt](./projects.md#choose-a-project) aus. Für bestehende Workspaces folgen Sie der [Anleitung zur Registrierung](./projects.md#bring-an-existing-project).

**Die untergeordneten Zeilen von `omnitron list` lesen.** Jede eingerückte Zeile ist ein Eintrag in der Prozesstopologie der App, und zwei ihrer Spalten drücken etwas aus, das eine einzelne Zahl nicht leisten kann.

Ein Pool-Eintrag — also einer, der `instances > 1` deklariert — führt mehrere Prozesse aus, und die Zeile gibt eine ihrer PIDs sowie die aktuelle Anzahl laufender Worker aus: `transform (worker) ×2`. Wenn diese Anzahl von der in der Topologie deklarierten Vorgabe abweicht, wird dies gelb als `×1/2` dargestellt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` und nicht `0`, wenn die Neustarts dieser Zeile nicht gezählt werden. Der Supervisor führt einen Neustartzähler pro Kindprozess, und ein Pool ist kein Kindprozess des Supervisors; bei einer Pool-Zeile lautet die ehrliche Angabe daher, dass dies nicht erfasst wird. `0` würde dazu führen, dass „nie neu gestartet“ und „nicht gezählt“ identisch aussehen.

`UPTIME` ist die Laufzeit des Prozesses, dessen PID in der Zeile ausgegeben wird — nicht die der App. Ein Kindprozess, der vor einer Stunde unter einer App neu gestartet wurde, die seit einer Woche läuft, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl verwendet dieselben begrenzten Kollektoren wie Console **System**. Ein benannter Node wird über das authentifizierte Mesh abgefragt. Die JSON-Ausgabe enthält das Ziel, den Erfassungszeitpunkt, die Vollständigkeit und den gesamten Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Kollektoren. Der Exit-Code 1 weist auf einen nicht verfügbaren, veralteten oder unvollständigen Messwert oder auf eine zu weit vorgehende Host-Uhr hin. Das JSON enthält dennoch jede erfolgreiche Messung.

Ein Stack-Start gibt sein Ergebnis ebenfalls im JSON-Format aus. `outcome: "confirmed"` setzt einen laufenden Stack, alle gemeldeten Anwendungen im Online-Status sowie keine fehlende Infrastruktur und keine fehlenden Nodes voraus. Eine Teilantwort enthält die betroffenen Ressourcen und setzt den Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Monitoring {#monitoring}

Der residente Modus verwendet unabhängige Owner- und Backend-Guardian-Dienste. Einzelheiten zu Vorbereitung, Absturzwiederherstellung, Systembereich und den Grenzen bei Owner-Ausfällen finden Sie unter [Backend-Austausch](./backend-handoff.md#independent-os-supervision).

### `omnitron logs [app]` {#omnitron-logs-app}

Logs fortlaufend verfolgen (Tail). Lassen Sie `[app]` weg, um das eigene Log des Daemons zu lesen.

| Option | Wirkung |
| ------ | ------ |
| `-f, --follow` | Neue Einträge streamen |
| `-n, --lines <N>` | Die letzten N Einträge anzeigen (Standard: `50`) |
| `-l, --level <lvl>` | Ein Mindestschweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsdefiniertes Level für eine exakte Übereinstimmung. |
| `-g, --grep <pattern>` | Nach regulärem Ausdruck für Nachrichten filtern |
| `--file` | Aus Logdateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--node <name-or-id>` | Replizierte Datensätze von einem registrierten Remote-Node lesen; fällt niemals auf lokale Dateien zurück |

Verwenden Sie für die Produktionsdiagnose das vollständige Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet denselben `OmnitronLogs.streamLogs`-Vertrag wie Console. `--node` und `--file` schließen einander aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe erfasst Quelle und Node; ein leeres Ergebnis belegt nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Interaktives Terminal-Dashboard zur Live-Anzeige von Status pro Prozess, CPU, RSS-Speicher und Neustartanzahl. Drücken Sie `q` zum Beenden; lehnt `--json` ab.

### `omnitron health [app]` {#omnitron-health-app}

Zusammengesetzter Zustandsbericht für Daemon und Anwendungen aus `titan-health`-Indikatoren. Lassen Sie `[app]` für die vollständige Daemon-Zusammenfassung weg; unterstützt `--json` und beendet sich mit einem Exit-Code ungleich null, wenn der Gesamtstatus beeinträchtigt (degraded) oder fehlerhaft (unhealthy) ist.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot der aktuellen CPU-, Speicher-, Latenz- und RPC-Zählerwerte sowie der Bestätigung des Metrikspeichers (`storage.status`). Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--local-postgres-waits` | Aggregierte Wartezeiten und Tabellenzähler mithilfe des lokalen Control-Plane-PostgreSQL-Profils untersuchen |

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft den von der Anwendung gemeldeten Gesundheitszustand, die deklarierte Bereitschaft (Readiness) und die HTTP/TCP-Verfügbarkeit. Ein laufender Prozess oder HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne Anwendungsnamen werden alle lokalen Anwendungen sowie die deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl der für Menschen lesbare Modus als auch der JSON-Modus werden mit Status 1 beendet, wenn eine Prüfung beeinträchtigt oder fehlerhaft ist; die JSON-Ausgabe behält die einzelnen Prüfungen und deren Gründe bei.

### `omnitron discover` {#omnitron-discover}

Durchsucht lokale Docker-Container und registrierte SSH-Hosts über `OmnitronDiscovery.scanAll`, um von Omnitron verwaltete Prozesse und Container sichtbar zu machen, die noch nicht in der Registry erfasst sind. Nützlich bei der Übernahme einer bestehenden Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Passt die Größe eines deklarierten Prozesspools in einer laufenden Bootstrap-Anwendung an. Der Prozessname ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht in der Größe angepasst werden. Die Anzahl muss eine positive sichere Ganzzahl sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinem konfigurierten `maxInstances` (bzw. der deklarierten Größe, wenn kein Maximum konfiguriert ist). Ein automatischer Pool behält seine deklarierte Anfangsgröße als Minimum bei und verwendet sein konfiguriertes Maximum oder das Vierfache seiner Anfangsgröße, wenn kein Maximum angegeben ist.

Dies ändert die Zugehörigkeit zur Laufzeit bis zum nächsten Neustart. Die Anwendungskonfiguration wird dabei nicht umgeschrieben; ein Neustart stellt die deklarierte Größe wieder her, und die automatische Skalierung bleibt aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agenten gibt `omnitron --json scale <app> <count> --process <name>` die Anfrage, die Beobachtung und `lifetime: "until-restart"` zurück. Wenn bei einer gesendeten Anfrage ein Timeout auftritt oder ihr Ergebnis unbekannt ist, prüfen Sie diesen Pool vor einem erneuten Versuch.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab, ohne die Anwendung zu verändern. Ein alleiniges Update des Backends fügt einem laufenden Owner diese Fähigkeit nicht hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein vollständiger Durchlauf über die gesamte Installation, der Probleme samt der sie identifizierenden Belege und dem Befehl zu ihrer Behebung meldet.

Der Befehl liest direkt aus der Datenbank statt über den Daemon, da ein Daemon, dessen Schema verloren gegangen ist, RPCs durchaus noch einwandfrei beantwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus dem er stammt, sodass diese Tabelle derselben Liste entspricht, die auch die Ausgabe verwendet:

| Bereich | Was untersucht wird |
| ---- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell, ob er kürzlich neu gestartet wurde, ob er Metriken aggregiert |
| `app` | Verwaltete Apps und ihre Unterprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie antworten |
| `disk` | Freier Speicherplatz auf dem Instanz-Dateisystem sowie der Zustand von Linux-RAID oder NVMe. [Speicherwarnung untersuchen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, deren Zustand, deren veröffentlichte Ports sowie vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen und Tabellen, die eher aufgebläht (bloated) als bloß groß sind |
| `build` | Quellen, die neuer als ihr Build-Output sind, nie gebaute Quellen und ein Daemon, der älter ist als der von ihm ausgeführte Build |
| `webapp` | Ob die Console ausgeliefert wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine Nachricht, die die Fehler des Tages dominiert; Wiederholungen, die dominieren, ohne dass eine einzelne Nachricht heraussticht; doppelt gespeicherte Zeilen; ein Vorgang, der endlos wiederholt wird |
| `alerts` | Aktivierte Alarmregeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Speichermesswerte eintreffen |
| `project` | Die Konfiguration jedes registrierten Projekts, direkt aus der Datei statt über den Daemon gelesen |
| `auth` | Welche RPC-Methoden ohne Zugangsdaten antworten und ob der Daemon außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die von sich aus fehlgeschlagen ist, sodass eine Lücke niemals unbemerkt bleibt |

| Option | Wirkung |
| ------ | ------ |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |

Der Exit-Code ist `1`, wenn ein Befund den Schweregrad `error` hat, sodass sich der Befehl als CI-Gate eignet.

**Was „keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht ausgeführt werden kann, wird getrennt von einer Prüfung gemeldet, die ausgeführt wurde und nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank reißt fünf Prüfungen mit sich, und ein nicht antwortender Daemon sieben. Ohne diesen Abschnitt sehen eine stille Lücke und ein sauberes Ergebnis in der Ausgabe identisch aus, obwohl sie den Betreiber in entgegengesetzte Richtungen weisen.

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

`ok` bedeutet „es wurde nichts gefunden“; `complete` bedeutet „alles wurde überprüft“. Ein Gate, das nur `ok` liest, kann eine gesunde Installation nicht von einer ungeprüften unterscheiden.

Befunde tragen eine stabile `id` — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` und so weiter. Ein `skipped`-Eintrag nennt die ID, unter der die Prüfung ihren Befund gemeldet hätte, oder `prefix.*`, wenn eine Prüfung mehrere meldet.

`project.config-unloadable` sollte man kennen, bevor man darauf stößt: Der Daemon verweigert den Start mit einer nicht ladbaren Konfiguration, anstatt ohne Apps zu starten; dieser Befund entspricht also dem, was Ihnen ein fehlgeschlagenes `omnitron up` in diesem Projektverzeichnis mitgeteilt hätte. Die Prüfung liest die Dateien direkt, statt den Daemon zu fragen, da ein Daemon mit einer vor Stunden geladenen Konfiguration nicht wissen kann, ob die Datei seither bearbeitet wurde.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefgehende Diagnose für eine App — bereitgestellte Dienste, Speicheraufschlüsselung, ausstehende Anfragen.

| Option | Wirkung |
| ------ | ------ |
| `--graph` | Live-DI-Abhängigkeitsgraphen statt Speicher und Diensten rendern |
| `--format <mermaid|dot|json>` | Graphenformat (Standard: `mermaid`) |
| `--focus <token>` | Den Graphen auf ein Token und dessen Hülle (Closure) beschränken |
| `--direction <ancestors|descendants|both>` | Richtung der Hülle (Standard: `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls als Zeichenketten.

### `omnitron env <app>` {#omnitron-env-app}

Aufgelöste Umgebungsvariablen für eine Anwendung anzeigen (nach Zusammenführung der Projekt-, Stack- und App-spezifischen Überschreibungen), wobei Secret-Werte standardmäßig geschwärzt sind. Unterstützt `--json`.

| Option | Wirkung |
| --- | --- |
| `--reveal` | Secret-Werte im Klartext anzeigen (nur `admin`; ruft `OmnitronDaemon.revealEnv` auf und protokolliert einen Eintrag im Audit-Trail) |

## Remote-Daemons {#remote-daemons}

Verwenden Sie dieselben [Rollen- und Prozessprüfungen](#check-a-running-node) für lokale und Remote-Nodes.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Einen Remote-Host registrieren (Standardport `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remote-Hosts auflisten |
| `omnitron remote status <alias>` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse inspizieren |

## Flottenoperationen {#fleet-operations}

Aggregiert Daten über alle Remotes (und den lokalen Daemon) hinweg.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron fleet status` | Status der gesamten Flotte |
| `omnitron fleet health` | Funktionszustand der gesamten Flotte |
| `omnitron fleet metrics` | Aggregierte Metriken der gesamten Flotte |

Für ein registriertes Linux-System folgen Sie den Anweisungen unter [Auslieferung und Übergang](./cluster.md#linux-system-delivery).
Für Anwendungs-Assets siehe [Gateway-Staging und -Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader Election) {#cluster-leader-election}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron cluster status` | Bestätigte Autorität, Grund, Lease-Aktualität, Epoche und empfängergeschützte (recipient-fenced) Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Das aktuelle Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der
Daemon-Konfiguration.

## Secrets (im Ruhezustand verschlüsselt) {#secrets-encrypted-at-rest}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron secret set <key>` | Ein Secret über eine verdeckte Terminaleingabe oder stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite stdin-Eingabe für die Automatisierung |
| `omnitron secret get <key>` | Ein entschlüsseltes Secret auslesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte ausgeblendet) |
| `omnitron secret delete <key>` | Ein Secret löschen |

Der Daemon speichert einen verschlüsselten Umschlag (Envelope) in seinem SQLite-State-Store; die frühere Datei
`~/.omnitron/secrets.enc` dient als Legacy-Migrationsquelle. Ein laufender Daemon besitzt
die Schreibrechte für den Vault. Ein abgelehnter RPC-Schreibvorgang fällt niemals darauf zurück, dessen Dateien direkt zu ändern.

Lassen Sie den Wert weg, um ihn ohne Echo im Terminal einzugeben, oder übergeben Sie ihn aus einer sicheren
Quelle über stdin. Die Eingabe ist auf 64 KiB begrenzt; ein abschließendes LF oder CRLF wird entfernt.
Leere Eingaben sowie widersprüchliche Positionsargument- und `--stdin`-Quellen werden abgewiesen. Positionale
Werte bleiben kompatibel, geben jedoch eine Warnung aus, da Shell-Verlauf und Prozessargumente
sie offenlegen können. `secret get` gibt den Wert absichtlich aus; verwenden Sie den Befehl
nur, wenn diese Ausgabe auch beabsichtigt ist.

Hinterlegen Sie Referenzen in der Projektkonfiguration, zum Beispiel
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen schränken ein,
welche Anwendung den Wert erhält. Schreiben Sie keine Zugangsdaten in Quelldateien,
Frontend-Bundles oder Befehlsargumente. Die Verschlüsselung im Ruhezustand entbindet nicht von der
Notwendigkeit, die Vault-Passphrase, State-Backups und das Host-Konto zu schützen.

Das Remote-Deployment sendet die aufgelöste Konfiguration und Migrationsumgebung über
den SSH-stdin-Kanal von Xec, statt Zugangsdaten in Befehlsargumente einzubetten.
Das bestehende Deployment-Lease schützt (fenced) diese Operationen weiterhin. Die Node-Konfiguration
wird in privaten Dateien (0600) materialisiert, sodass Anwendungen unabhängig vom
Controller neu starten können; ein Administrator dieses Hosts kann sie lesen. Die Migrationsausgabe
nutzt den gemeinsamen Diagnose-Redactor, dennoch müssen Anwendungen selbst vermeiden,
Secret-Werte auszugeben. Fehlgeschlagene oder unterbrochene Migrationen werden nicht automatisch
wiederholt: Prüfen Sie deren Ledger, bevor Sie entscheiden, ob Sie sie erneut ausführen.

## Deployment {#deployment}

### Stack-Deployment und Rollback {#stack-deployment-and-rollback}

Stellen Sie ein gebautes Release mit `omnitron stack start <project> <stack> --release <id>` bereit.
Die Rückkehr zu einem früheren Release nutzt denselben Workflow mit der geprüften vorherigen
ID. Admission, zutreffende Transferprüfungen und Readiness gelten weiterhin. Für einen lokalen Stack finden Sie unter [Lokalen Stack anheften](./releases.md#pin-a-local-stack) Hinweise zu Vorbereitung, kontrolliertem Wechsel und Rollback.

`omnitron deploy app` und `omnitron rollback` bleiben als abgelehnte Befehle erhalten: Sie beenden sich
mit einem Exit-Code ungleich null, ohne Anwendungen zu verändern. Ihr früherer App-bezogener Pfad konnte
aktuellen Code neu starten, aber weder eine angeforderte Version installieren noch ein früheres
Artefakt wiederherstellen. Die entsprechenden RPC-Mutationen lehnen ebenfalls vor Datenbank- oder
Prozessänderungen ab. Durch die Akzeptanz eines Strategie-Labels in einem historischen Datensatz wird kein
Rolling-, Blue-Green- oder Canary-Rollout impliziert.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Erstellt ein Anwendungsartefakt, ohne es auszuliefern oder zu starten. Um ein Release
mit Source-Commits, Manifesten und Gates zu erstellen, verwenden Sie `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Zeigt die Tor-Hidden-Service-Onion-Adressen für jeden Tor-Container auf dieser Maschine an
oder grenzt die Ausgabe auf ein einzelnes `[project]` und `[stack]` ein. Unterstützt das globale `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infrastruktur {#infrastructure}

Verwaltet Infrastruktur-Container (Postgres / Redis / MinIO /
benutzerdefiniert), die gemäß `omnitronConfig.infrastructure` der jeweiligen App bereitgestellt werden.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron infra up` | Alle Infrastrukturdienste bereitstellen und starten |
| `omnitron infra down` | Container entfernen, die zur aktuellen Standalone-Konfiguration gehören, und deren Volumes beibehalten. Die Legacy-Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host untersuchen oder einen registrierten Stack auflösen und seine lokalen Container oder Remote-Beobachtungen pro Node anzeigen. [Inventar lesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Logs für einen oder alle Infrastrukturdienste anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder einmalig SQL ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Mit `--stack` können Migrationen über den registrierten Stack-Eigentümer (`OmnitronProject`) geprüft (`--dry-run`), ausgeführt (`--review` + `--request-id` nach dem Stoppen der Apps mit `--keep-infrastructure`) oder inspiziert (`--status`) werden. Ohne `--stack` in einem Standalone-Ökosystem werden Workspace-Skripte `pnpm run migrate` in Abhängigkeitsreihenfolge ausgeführt. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Zugehörige Container unter Verwendung ihrer bestehenden Volumes neu erstellen. |

Direkte Infrastruktur-Mutationen erfordern eine Standalone-Installation. Bei Projekten, die benannte Stacks deklarieren, verwenden Sie den Projekt- und Stack-Lifecycle, um Container bereitzustellen oder zu entfernen. Ein aufgenommener (enrolled) Node erfordert eine Admission über das Cluster-Lifecycle-Protokoll. Direkte Container-Operationen überprüfen die Eigentümerschaft und verwenden vor dem Entfernen die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraphen offline validieren. |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder deren geprüfte Revision ersetzen, ohne gleichzeitige Änderungen zu überschreiben |
| `omnitron pipeline run <id> [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung einreichen |
| `omnitron pipeline status <runId> [--json] [--output]` | Schritte, Versuche, Status und optional aufbewahrte Ausgaben einsehen |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und die zugehörige (owned) Ausführung abwarten |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine Quellcode-Ersetzungen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe erzeugen beim Status-Befehl einen Exit-Code ungleich null. Siehe [Xec-Automatisierung](./automation.md) für Definitionen, Limits und Wiederherstellungsverhalten.

## Backups {#backups}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron backup create [database]` | Eine Datenbank sichern oder ohne Argument jede lokal bereitgestellte Stack-Datenbank |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Den aktuellen Objektinhalt eines Buckets erfassen |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Die Onion-Identität eines Stacks erfassen |
| `omnitron backup full` | Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Status auf diesem Host durchlaufen |
| `omnitron backup list` | Backups mit ihrer ID, ihrem Stack, ihrem Ziel und ihrem Bucket auflisten |
| `omnitron backup restore <id>` | Auf den aufgezeichneten Ursprung wiederherstellen |
| `omnitron backup schedule <target> <cron>` | Eine Datenbank, `all` Datenbanken oder einen `full`-Durchlauf planen |
| `omnitron backup schedules` | Konfigurierte Zeitpläne, ihr letztes Ergebnis und die nächste Ausführung anzeigen |
| `omnitron backup unschedule <target>` | Einen Zeitplan entfernen |

Um eine einzelne lokale Datenbank aus einem wiederkehrenden `all`- oder `full`-Durchlauf auszulassen, konfigurieren Sie einen
[geplanten Datenbankausschluss](./configuration.md#scheduled-database-exclusions)
auf dem Daemon, dem der Zeitplan gehört. `omnitron backup schedules` kennzeichnet
Datenbanken, die nur für manuelle Backups verfügbar sind. Die JSON-Ausgabe enthält die geladenen
`scheduledDatabaseExclusions` sowie die `excludedDatabases` jedes Durchlaufs. Ein manuelles
`omnitron backup create catalog/dev/cache` erfasst die ausgewählte Datenbank weiterhin.

Verwenden Sie für Ressourcenbackups explizit Projekt und Stack. Infrastruktur, die
beibehalten wird, während Anwendungsschreiber gestoppt sind, bleibt adressierbar. Der Daemon prüft
die Container-Zugehörigkeit und verwendet dessen unveränderliche ID. Der Archivindex zeichnet
Projekt, Stack und Bucket auf; eine Wiederherstellung lehnt einen nicht verfügbaren Ursprung ab, statt
einen anderen Stack zu wählen. Legacy-Archive ohne Ursprungsmetadaten erfordern genau
ein geeignetes lokales Ziel. Legacy-Objektarchive verweisen auf den Bucket `storage`.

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

Ein `full`-Durchlauf meldet jedes Ziel unabhängig, einschließlich nicht deklarierter Bucket-Bestände
und Fehlschläge. Er deckt bereitgestellte Ressourcen auf dem empfangenden Daemon ab;
entfernte Daemons werden nicht automatisch kontaktiert. Der MinIO-Bucket-Bestand stammt
aus den deklarierten `buckets` des Stacks. Eine explizite Artefakterfassung kann einen anderen
Bucket auf demselben bereitgestellten Dienst benennen.

Objektinhalte werden mit begrenzter Parallelität durch die gemeinsame Backup-Pipeline gestreamt.
Jeder Vorgang besitzt ein privates Anmeldedatenverzeichnis; Anmeldedaten erscheinen nicht in
Host-Befehlsargumenten. Ein Snapshot wird erst nach Übertragung und Archivvalidierung
veröffentlicht. Bestandsänderungen während des Kopiervorgangs, nicht unterstützte Objektnamen sowie Namen,
die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehler.

Diese Objektarchive bewahren die aktuellen Bytes, nicht jedoch S3-Versionshistorie, Richtlinien,
Objektmetadaten oder Tags. Ein vollständiger Durchlauf ist kein atomarer Snapshot über Dienste hinweg.
Halten Sie Schreibzugriffe an, wenn Anwendungskonsistenz erforderlich ist. Eine Wiederherstellung überschreibt die
archivierten Schlüssel, lässt andere Schlüssel unverändert und erfordert einen vorhandenen Bucket. Falls die Wiederherstellung
unterbrochen wird, gleichen Sie das Ziel ab, bevor Sie Schreibzugriffe wieder aufnehmen.

Datenbank-Dumps verwenden eine private Staging-Datei und eine einzige Frist für den lokalen Prozess,
die Komprimierung, Dateischreibvorgänge und die Veröffentlichung. Das Standard-Übertragungsbudget für Datenbanken beträgt
30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon wie in der
[Richtlinie für Datenbankbackups](./configuration.md#database-backup-policy) beschrieben. Das Ziel
wird exklusiv angelegt; eine vorhandene Datei wird niemals überschrieben. Dateiinhalte und
das übergeordnete Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Falls Veröffentlichung
oder Indexierung nicht bestätigt werden können, bleibt ein vollständiges Ziel erhalten und der Fehler
nennt die Datei sowie die Unklarheit. Prüfen Sie diesen Pfad und den Backup-Index, bevor
Sie den Vorgang wiederholen.

Historische `.meta.json`-Datensätze werden erst entfernt, nachdem der SQLite-Index dieselbe
Identität und dieselben Metadaten dauerhaft bestätigt hat. Ein Datenbankfehler, ein widersprüchlicher Datensatz oder
eine fehlgeschlagene Dateientfernung belässt die Quelle für einen späteren Wiederholungsversuch. Dies schützt den Index;
es verifiziert nicht, dass ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, eine unvollständige Erfassung und ein leerer Erfassungsdurchlauf liefern einen CLI-Exit-Status
ungleich null. Wiederherstellungen und Zeitplanänderungen erfordern eine positive Bestätigung.
Lesebefehle unterscheiden fehlende Diagnosedaten von einem leeren Index und zeigen dennoch
nicht abgedeckte Stacks an, wenn keine Backups oder Zeitpläne existieren. Ein zuvor fehlgeschlagener
geplanter Durchlauf bleibt in einer ansonsten erfolgreichen Statusabfrage als Warnung erhalten.

`omnitron backup schedules` meldet das effektive Übertragungsbudget für Datenbanken neben
den Zeitplänen und ihren letzten Ergebnissen; `--json` liefert dieselben Diagnosedaten.
Ein abgelaufenes Budget ist ein fehlgeschlagener Vorgang, niemals ein erfolgreiches Teilbackup.
PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und stoppen beim ersten SQL-Fehler.
Weder ein SQL-Fehler noch ein Timeout macht bereits auf das Ziel angewandte Anweisungen
rückgängig: Die Wiederherstellung ist keine einzelne Transaktion. Halten Sie Schreibzugriffe gestoppt und
prüfen Sie das Ziel, bevor Sie entscheiden, ob Sie erneut wiederherstellen oder auf andere Weise
wiederherstellen.

Dass sich ein lokaler Docker-Client beendet, beweist nicht, dass sein Befehl im Container
gestoppt wurde. Die Pipeline meldet eine ungelöste Bereinigung, statt eine Beendigung zu behaupten.
Das Datenbankbudget gilt für jeden PostgreSQL-Dump oder jede PostgreSQL-Wiederherstellung auf diesem Daemon;
S3-Übertragungen und Tor-Archive haben separate Limits. Datenbankbezogene Überschreibungen und
eine verifizierte Beendigung von Exec-Vorgängen im Container sind nicht implementiert.

### Einen Vorgang prüfen und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle legen den bestehenden
`OmnitronBackups`-Vorgangsvertrag offen. Sie verwenden dieselben Quittungen wie der Controller;
es gibt keine separate CLI-Job-Registry.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollendete Backup- und Wiederherstellungsversuche auf. Mit einer vollständigen UUID
liest es diesen Versuch einschließlich seiner abschließenden Historie. Die Prüfung ist schreibgeschützt.
Abbruch und Abgleich erfordern einen Administrator sowie genau die Revision,
die geprüft wurde. Eine veraltete Revision schlägt fehl, ohne eine neuere abzurufen und
die Aktion zu wiederholen.

`reconcile` beobachtet dieselbe Ausführung; es wiederholt niemals einen Dump oder eine Wiederherstellung.
`cancel` bittet den Eigentümer, diesen Versuch zu stoppen, und wartet auf dessen zeitlich begrenzte Bestätigung.
Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass die gestoppte
Ausführung bestätigt wurde, nicht, dass ein Archiv erstellt wurde. Ein unvollendetes oder unbekanntes
Ergebnis liefert einen Exit-Code ungleich null und `BACKUP_OUTCOME_UNCONFIRMED` mit der vollständigen
Quittung im JSON-Fehler. Ein nicht geprüfter Versuch behält seine Ressourcenbeanspruchung. Keiner der beiden Befehle stuft
ein unvollständiges Archiv hoch oder erfindet eine Container-ID, wenn deren Erstellung nicht bestätigt wurde.

In einem Backend, das mit `982499fb` gebaut wurde, trägt eine abgelaufene Datenbankübertragung den
Code `BACKUP_DEADLINE_EXCEEDED`. Lesen Sie ihren `state`, bevor Sie handeln. Eine `failed`-Quittung
bestätigt, dass die Ausführung beendet wurde. Eine `unknown`-Quittung bedeutet, dass die Frist
abgelaufen ist und die Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft die
Quittung mit der Daemon-Diagnose samt Übertragungsphase und Archiv-Byteanzahl.
Schauen Sie bei früheren Builds im passenden geplanten Durchlauf oder Daemon-Fehler nach,
wenn eine Quittung nur `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup überprüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Executor-Abgleich das Ergebnis eines
Datenbankbackups nicht ermitteln kann, kann ein Administrator `omnitron backup acknowledge` verwenden,
um ein neues Backup zuzulassen, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl zeichnet den authentifizierten Akteur, den Grund, den Zeitstempel und die geprüfte
Revision in der ursprünglichen Quittung auf. Ihr Status bleibt `unknown`; es gibt keinen
Abschlussnachweis und kein zertifiziertes Archiv. Vorhandene Archive und ungelöste Staging-Dateien
bleiben erhalten. Die alte Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf
die Datenbank beanspruchen, während Wiederherstellung und andere Auswirkungen auf diese Ressource blockiert bleiben,
bis der native Abgleich bestätigt, dass die alte Ausführung gestoppt wurde oder nicht vorhanden ist.
Der Controller lehnt die Überprüfung ab, solange er den Versuch noch besitzt oder eine
Runtime-Übergabe vorbereitet. `backup operations` zeigt überprüfte unbekannte Versuche weiterhin an.

Ein Exit-Status null bestätigt nur, dass die Überprüfung festgeschrieben wurde. Prüfen Sie nach einer unterbrochenen
Antwort die ursprüngliche Quittung, statt die Entscheidung mit einer
neueren Revision zu wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen bei.

Bei einem Controller vor diesem RPC verwendet `--offline` dasselbe Vorgangsjournal.
Es erfordert, dass alle verwalteten Dienste über den normalen Lebenszyklus gestoppt sind, einen
sauberen Shutdown des aufgezeichneten Eigentümers samt nativem Prozessnachweis sowie eine ausgewählte Runtime,
die die Backup-Überprüfung unterstützt. Der Befehl stoppt Dienste **nicht** selbst. Bereiten Sie
Wartungsfenster und Rollback vor diesem Pfad vor; der normale Online-Befehl
erfordert bei einem fähigen Controller keinen Shutdown.

Sobald eine Überprüfung aufgezeichnet ist, lehnen Runtime-Auswahl, Backend-Ersetzung und Wiederherstellung
einen Controller ab, der deren Historie und Wiederherstellungsbeschränkung nicht bewahren kann.
Ein Rollback muss ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der
Ausführungseigentümer auf ihre vorherigen Versionen zurückkehren. Dies ist eine Zulassungsentscheidung,
keine Reparatur der fehlenden Ausführungsquittung.

Zeitpläne bleiben über Daemon-Neustarts hinweg erhalten; sie laufen nicht, während der Daemon gestoppt ist.
Aktive Erfassung, Wiederherstellung und geplante Aufbewahrung blockieren die Backend-Übergabe. Die Vorbereitung
pausiert die Zeitplanzulassung, und eine abgebrochene Übergabe aktiviert persistierte Zeitpläne erneut.

Omnitron 0.4.9 sichert außerdem explizite `OmnitronBackups.deleteBackup`-Vorgänge ab.
Die Archiventfernung erfolgt asynchron, sodass das Löschen großer Dateien weder
RPC noch Heartbeats aufhält. Wiederherstellung und Löschung eines Archivs werden serialisiert; unabhängige
Archive bleiben unabhängig. Eine Löschung wird erst bestätigt, nachdem ihre Dateien und
ihr Indexeintrag entfernt wurden. Prüfen Sie im Fehlerfall vor einem erneuten Versuch die gemeldete ID:
Dateien sind möglicherweise bereits nicht mehr vorhanden, während der Index die unvollendete Bereinigung bewahrt.
Das Auflisten schließt diese Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes-Pods auflisten |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Ein Deployment skalieren |

## Nodes (Infrastrukturmaschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische oder virtuelle Maschinen für Fleet-Operationen und
Remote-Deployments. Im Unterschied zu `remote daemons` sind Nodes SSH-Ziele,
auf denen ein Daemon laufen kann, aber nicht muss.

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron node list` (Alias `ls`) | Registrierte Nodes und zuletzt beobachtete Konnektivität. `--json` gibt vollständige IDs in `data.nodes` zurück. |
| `omnitron node add ...` | Einen Node registrieren (siehe Flags unten) |
| `omnitron node update <id> ...` | Einen Node aktualisieren |
| `omnitron node remove <id>` (Alias `rm`) | Einen Node entfernen |
| `omnitron node check [id]` | Konnektivitätsprüfung (alle Nodes, falls nicht angegeben) |
| `omnitron node ssh-keys` | Verfügbare SSH-Schlüssel aus `~/.ssh/` auflisten |
| `omnitron node reconcile <node>` | Historische, nicht verifizierte Metriken prüfen; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Testvorfall](./observability.md#alert-drill) von einem eingebundenen Worker einreihen und verifizieren. Erfordert einen Administrator. |

Verwenden Sie `omnitron --json node list` für die Fleet-Automatisierung. Jeder Node enthält seine vollständige ID, Endpunkte, Runtime, Tags und den aktuellsten Status. Ein `null`-Status bedeutet, dass der Controller noch keine Beobachtung hat. Derselbe Befehl funktioniert auch mit älteren Controllern.

Browser- und CLI-Tooling, das rohe Node-Check-Ergebnisse interpretiert, kann
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` sowie die Typen `OmnitronCheck` /
`OmnitronFinding` aus `@omnitron-dev/omnitron/node-check` importieren. Es klassifiziert
jede Beobachtung in `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
sodass SSH-Timeouts oder fehlerhafte Ausgaben niemals fälschlicherweise als `not-installed`
oder `not-running` interpretiert werden.

Für die SSH-Schlüsselauthentifizierung speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird für einen Inline-Schlüssel **Keep stored key** angezeigt. Das Ändern von Host, Port oder SSH-Konto eines Nodes erfordert eine explizite Auswahl der Zugangsdaten. Bestehende Inline-Schlüssel werden beim Start in den Vault verschoben. Ist der Vault nicht verfügbar, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten und der Controller meldet die ausstehende Migration.

`node reconcile` arbeitet schreibgeschützt, sofern nicht `--restore` angegeben wird. Es vergleicht vorgehaltene
Quell-Samples anhand des ursprünglichen Zeitstempels, Werts und der normalisierten Labels mit PostgreSQL.
Übereinstimmende Samples werden wiederverwendet; fehlende Samples werden über die dauerhafte
Speichertransaktion von Titan wiederhergestellt. Die Quelle akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ist standardmäßig `1` und akzeptiert `1..2000`; eine Seite enthält höchstens 256 Einträge
und 2 MiB. Die JSON-Ausgabe enthält Zählerstände, unaufgelöste Quellzeilen und ein `continuation`-Objekt.
Setzen Sie dessen `after`, `through` und `epoch` mit `--after`, `--through` und `--epoch` fort.
Nach einer fehlgeschlagenen Bestätigung versuchen Sie es mit demselben Cursor erneut. Das Wiederholen
einer abgeschlossenen Reparatur erzeugt keine neuen Samples.

Die Quelle muss das Abgleichsprotokoll (Reconciliation Protocol) unterstützen. Ein älterer Node ohne
nicht verifizierte Einträge antwortet als No-Op. Bereiten Sie für einen älteren Node mit Lücken ein
kompatibles Update oder einen geprüften Wartungs-Worker vor; der Befehl führt keinen SSH-Code
stillschweigend aus. Siehe [Historischer Abgleich](./cluster.md#reconcile-historical-metric-receipts).

### Flags für `omnitron node add` {#omnitron-node-add-flags}

| Flag | Erforderlich | Standardwert |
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

Bei `--ssh-secret-stdin` zeigt ein interaktives Terminal eine maskierte Eingabeaufforderung: **Enter**
übermittelt das Passwort oder die Schlüssel-Passphrase, und **Ctrl+C** bricht ab, ohne den Node zu ändern.
Eine Pipe wird bis zum EOF gelesen; ein abschließendes LF/CRLF wird entfernt, während Leerzeichen erhalten bleiben.
Die Eingabe ist auf 64 KiB begrenzt. Secrets sind niemals Befehlszeilenargumente.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Bei `node update` gehört das Secret zur registrierten Authentifizierungsmethode des Nodes, sofern
`--ssh-auth` diese nicht ausdrücklich ändert. Ein bestehender, per Schlüssel authentifizierter Node erhält somit eine Schlüssel-Passphrase,
ohne dass `--ssh-auth key` wiederholt werden muss.

## Webapp (Console-UI) {#webapp-console-ui}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron webapp build` | Das React + Vite-Bundle bauen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt ausdrücklich den zu dieser Instanz gehörenden Container |
| `omnitron webapp stop` | Die Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Status und veröffentlichte Adresse des Containers auslesen |
| `omnitron webapp open` | Console öffnen und sie bei Bedarf vorübergehend starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 bietet einen einheitlichen Console-Lebenszyklus für CLI und Daemon. Start verwendet
den lokalen Administrator-Socket des aktiven Daemons sowie dessen konfigurierte Ports und
Veröffentlichungsrichtlinie. Status und Stop prüfen Docker unabhängig davon, sodass ein ausgefallenes
Backend das Stoppen seiner Console nicht verhindert. Ein aktives, geprüftes Runtime-Update
reserviert Console-Änderungen, bis dessen Quittung einen Endzustand erreicht.
Diese lokalen Lebenszyklus-Operationen nutzen natives macOS/Linux-Locking.

Alle fünf Befehle unterstützen das globale `--json`. Die Build-Ausgabe enthält `distPath` und
`durationMs`; die Subprozess-Ausgabe des Builders wird erfasst. Start meldet die beobachteten Werte
`running`, `healthy`, `port`, `url` und `autoStart`; Stop meldet `stopped` und
`autoStart`. Ein `null`-Wert bei `autoStart` bedeutet, dass keine gespeicherte Daemon-Konfiguration
zum Aktualisieren vorlag. Open wartet auf den System-Browser-Launcher und meldet `browserOpened`
sowie, ob die Console zuvor gestartet wurde.

Lebenszyklusfehler unterscheiden zwischen `outcome: "not-started"` (zum Beispiel, wenn der Daemon
nicht vorhanden ist), `"unknown"` (die Container-Operation ist fehlgeschlagen und hat möglicherweise teilweise
Änderungen vorgenommen) und `"applied"` (die Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt,
wie das Öffnen des System-Browsers, ist fehlgeschlagen). Ein Ergebnis vom Typ `applied`
ist kein Rollback. Prüfen Sie `omnitron --json webapp status`, bevor Sie es erneut versuchen.


## Wissensdatenbank (MCP) {#knowledge-base-mcp}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron kb mcp` | MCP-Stdio-Server für KI-Assistenten starten |
| `omnitron kb index [--full] [--watch]` | Wissensdatenbank neu indizieren |
| `omnitron kb status` | Zustand und Statistiken des KB-Index |
| `omnitron kb query <question>` | Eine Abfrage gegen die KB testen |

## Exit-Codes {#exit-codes}

| Code | Bedeutung |
| ---- | ------- |
| `0`  | Erfolg |
| `1`  | Allgemeiner Fehler (RPC-Fehler, Konfigurationsfehler usw.) |
| `2`  | Daemon nicht erreichbar |
| `3`  | Autorisierung fehlgeschlagen |

Kombiniert mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder
Agent-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — für jede skriptbare Prüfung an `jq` weiterleiten.
- **`omnitron logs my-app -f --grep error`** — Live-Verfolgung auf ein häufiges Muster eingrenzen.
- **`omnitron exec my-app users findById '"u_42"'`** — beachten Sie den in Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — zu prüfen, was bereits läuft, verhindert einen versehentlichen Doppelstart.
- **`omnitron --json`** in Agent-Workflows — parsen Sie niemals die formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` baut und verifiziert Artefakte aus Projekt- und Runtime-Commits.
Siehe [Releases und Verifizierung](./releases.md) für Befehle zu Build, Attestierung,
Artifact-Store-Transfer und Aufbewahrung.

Verwenden Sie `omnitron release status <project>`, um aktuelle Stack-Zustände, Node-Erreichbarkeit
und Anwendungsanzahlen neben ihren zuletzt aufgezeichneten Deployments anzuzeigen.
`--json` liefert dieselben Nachweise. Exit-Code `2` signalisiert eine unvollständige Antwort,
einschließlich einer nicht gemeldeten aktuellen Release-Identität; dies darf nicht als
„nichts deployed“ interpretiert werden. `release list` und `show` beschreiben Controller-Artefakte
und die Audit-Historie, machen aber keine Aussage darüber, ob diese Artefakte aktuell laufen.

`omnitron release status <project> --inspect-installed` ergänzt eine explizite, schreibgeschützte
Prüfung der vorgehaltenen Archive, des Bootstraps und des gemeldeten Framework-Builds jedes Stacks.
Es startet keine Anwendungen neu und verändert deren Startnachweise nicht. Archiv-SHA-256
und Byte-Anzahl identifizieren jedes passende Katalog-Release; Modifikationen,
mehrdeutige Treffer und nicht verfügbare Node-Backends bleiben sichtbar. JSON legt diese
Ergebnisse in `installed` ab, getrennt von verifizierten Startquittungen und der Audit-Historie.
Ein übereinstimmender Bootstrap ist eine Teilprüfung, kein Beweis für den gesamten installierten oder geladenen Code.
Die Operation steht Viewern zur Verfügung und ist durch Node-, Archiv- und Zeitlimits begrenzt.

## Weitere Betriebsbefehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Konto-Tool des Projekts auf einem Remote-Stack aus. `--username` erstellt ein Konto und speichert das generierte Passwort im Vault; `--show` und `--census` inspizieren es. `--remove` erfordert die Konto-ID. Das Projekt stellt sein Rollenmodell und seine Tool-Implementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Liest standardmäßig die Gateway-Wartungssperre aus. `on --minutes 15` setzt eine zeitlich begrenzte Sperre; `off` hebt sie auf. |
| `omnitron remote restart <alias> <app>` | Startet die benannte Anwendung auf einem registrierten Remote-Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Konto auf. Identische Importe verwenden den unveränderlichen Katalogeintrag wieder. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` übermittelt den Plan, nachdem jeder Node qualifiziert wurde. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Übermittlung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan und das Ergebnis jedes Servers aus. Verwenden Sie `--wait`, um den Vorgang zu verfolgen. |
| `omnitron fleet rollout reconcile <id>` | Prüft ein unsicheres Ergebnis gegen aktuelle Node-Nachweise. |
| `omnitron fleet upgrade [nodes...]` | Baut und installiert Omnitron auf registrierten Nodes. Beginnen Sie mit `--dry-run`; `--keep` steuert die Anzahl vorgehaltener Versionen. Ein unsauberer Arbeitsbaum erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Generiert ein Vault-Secret, ohne dessen Wert auszugeben. `--bytes` akzeptiert 16–1024, Standard 32; `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Generiert ein gepaartes RPC-Passwort samt bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspiziert Remote-Host-Dienste, ohne sie zu verändern. Optionale wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel für Zugangsdaten werden abgelehnt. |
| `omnitron audit` | Listet Änderungen der Control-Plane auf, die neuesten zuerst. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Setzen Sie eine Seite mit `--before-id <entry-id>` fort; kombinieren Sie die beiden Cursor-Optionen nicht. `--limit` akzeptiert 1–500, Standard 50. |

Die Modi zur Kontobereinigung gehören zum Tool des Projekts: `--leftovers` führt eine
Bestandsaufnahme (Census) durch, `--leftovers rehearse` zeigt eine Vorschau der Entfernung in zurückgerollten Transaktionen,
und `--leftovers apply` fordert eine festgeschriebene Entfernung an. Prüfen Sie die Bestandsaufnahme und die
Projektrichtlinie, bevor Sie die Bereinigung anwenden.

Quittungen von Fleet-Plänen legen für jedes Ziel die `backupOperations` offen. Die CLI und Console
zeigen deren IDs, Revisionen und Ressourcen an, bevor der Plan angewendet wird. Abgeschlossene
Archive bleiben verfügbar. Ein beendeter Versuch erfordert keinen Abbruch; geänderte oder
neue aktive Versuche erfordern eine erneute Prüfung. Ein automatisches Rollback besitzt keine Berechtigung,
Backups abzubrechen, die nach der Planung gestartet wurden.

## Fleet-Wiederherstellung und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` fordert den ausgewählten Node auf, eine
Bundle-Aktivierung anhand ihres Receipts wiederherzustellen. Verwenden Sie das
von dem jeweiligen Vorgang erzeugte Receipt; eine Wiederherstellung ist weder ein
neues Release noch ein Befehl zum Bereitstellen beliebiger Dateien.

`omnitron infra ingress` verwaltet Host-eigenen Ingress unabhängig von
Anwendungs-Stacks. `status` liest die konfigurierte und die beobachtete
Generation aus; `recover` stellt eine unterbrochene Veröffentlichung wieder her.
Manifest-gesteuerte Vorgänge nutzen die erwartete Generation für
Compare-and-Swap-Prüfungen, sodass ein veralteter Plan keinen neueren
Owner-Zustand überschreiben kann. Konsultieren Sie `omnitron infra ingress --help`
für die verfügbaren Vorgänge und geben Sie das JSON-Manifest an, das zu dem
vorgesehenen Host und Owner gehört.

Für ein kontrolliertes Wartungsfenster behalten Sie die Domains, TLS-Einstellungen
und reservierten Ports des Owners bei und verwenden `[{ "path": "/", "deny": 503 }]`
für die Locations jeder Route. Validieren und wenden Sie diese Änderung an, bevor
Sie die zugehörigen Services oder statischen Mounts ändern. HTTPS gibt `503`,
`Retry-After: 60` und `Cache-Control: no-store` zurück; andere Owner behalten
ihre Routen. Bewahren Sie die vorherige Generation und die Maintenance-Owner-Revision
für `infra ingress restore` auf. Öffnen Sie den Datenverkehr erst, nachdem private
Readiness-Prüfungen bestanden wurden. Das Wiederherstellen des Ingress ändert das
Routing, nicht jedoch Anwendungsprozesse oder Daten. Der Wartungsmodus bleibt über
Daemon-Neustarts hinweg bestehen, bis eine explizite Veröffentlichung oder
Wiederherstellung erfolgt.

## Console-Zugriff und interaktives SSH {#console-access-and-interactive-ssh}

`omnitron access` und `omnitron terminal` verwenden dieselben Services und Richtlinien wie Console.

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

Siehe [Console-Zugriff](./access.md) für die Passworteingabe, Kontopaginierung und atomare Rollenänderungen. Siehe [SSH-Arbeitsbereich](./terminal.md) für unabhängig verifizierte Host-Pins, Sitzungseigentümerschaft und die Trennung mit `Ctrl+]`.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Das geprüfte Enrollment auf dem Offline-Inbetriebnahme-Host signieren. Geben Sie `--key-file` und `--output` an, um das öffentlich signierte Enrollment zu schreiben. [Owner-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effektive RPC-Berechtigungen vom laufenden Daemon |
| `omnitron access users` | Sicheres Kontoverzeichnis mit Fortsetzungs-Cursor |
| `omnitron access create` | Ein Konto mit einem Passwort erstellen, das über eine verdeckte Eingabeaufforderung oder stdin eingelesen wird |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Sitzungswiderruf |
| `omnitron access revoke` | Sitzungen eines Kontos widerrufen |
| `omnitron node ssh-key` | Einen Host-Fingerprint prüfen oder explizit als vertrauenswürdig einstufen |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Sitzungen auflisten, die diesem Aufrufer gehören |
| `omnitron terminal close` | Ein eigenes Terminal schließen |

## Datei-Arbeitsbereich {#file-workspace}

`omnitron files` nutzt gemeinsam den auditierten Console-Dateidienst. Zu den Befehlen gehören `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden eine beobachtete `--version`. Für ein einzelnes Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Siehe [Datei-Arbeitsbereich](./files.md) für Flags, Beispiele, Eigentümerschaft, Limits und Wiederherstellung.

Das JSON für Stack-Stopp/-Status enthält ein dauerhaftes `stopOperation` mit
Node-weiser Bestätigung. Eine verlorene Antwort gilt als unbestätigt, und die CLI
beendet sich mit einem Fehler, bis jeder erforderliche Node den Stopp bestätigt.
Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops) für
Wiederholungsversuche, bestehende Allocation-Bindings und Upgrade-Voraussetzungen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was jede Komponente tut
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich tun
- [Services-Referenz](./services-reference.md) — die RPC-Oberfläche, die jeder
  CLI-Befehl anspricht
- [Console](./console.md) — das GUI-Äquivalent
