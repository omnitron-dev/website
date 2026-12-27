---
sidebar_position: 3
id: "de/omnitron/cli"
slug: "/de/docs/omnitron/cli"
title: "CLI-Referenz"
description: "Schlagen Sie Befehle nach Aufgabe nach, prüfen Sie, was ein Review autorisiert, und finden Sie den passenden Operator-Leitfaden."
locale: "de"
canonicalId: "omnitron/cli"
canonicalSha256: "3c996c27c565c637"
---

# CLI-Referenz {#cli-reference}

`omnitron <command>` ist das zentrale Binary. Verwaltungsbefehle nutzen Netron-RPC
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

| Was Sie wissen möchten | Wo Sie nachsehen sollten |
| --- | --- |
| Welcher Code hat die Anfrage ausgelöst? | Die CLI-Version gehört zu dem Rechner, auf dem der Befehl ausgeführt wird – auch bei einer Remote-Anfrage. |
| Wurde der gesamte Node aktualisiert? | Vergleichen Sie das Paket und den Git-Commit in jeder Backend-, Owner- und Guardian-Zeile. Ein Backend-Handoff kann die anderen Rollen auf einem älteren Build belassen. |
| Ist die Beobachtung aktuell? | Prüfen Sie **Owner RPC**, das Alter der Beobachtung und die Owner-Epoche, bevor Sie den Prozesszustand interpretieren. |
| Warum hat eine laufende App keine PID? | Eine Gruppe kann mehrere Prozesse enthalten. Verbreitern Sie Ihr Terminal und lesen Sie die eingerückten Prozesszeilen für deren Namen, Zustände und PIDs. Ein Gedankenstrich bedeutet, dass für diese Zeile keine PID übermittelt wurde. |
| Ist die App bereit, Anfragen zu bedienen? | Verwenden Sie `omnitron stack status <project> <stack>` für die Health- und Release-Bestätigung. Ein Online-Prozess kann dennoch auf eine Abhängigkeit warten. |

Ältere Peers können eine Version oder Kindprozesse weglassen. Behandeln Sie `not reported` als fehlenden Nachweis. Fordern Sie für die Automatisierung `omnitron --json remote status edge` an und prüfen Sie die zurückgegebenen Rollen und Anwendungsgenerationen.

## Einen Stack inspizieren {#inspect-one-stack}

Wählen Sie eine Frage aus und geben Sie die Namen aus `omnitron stack list` ein. Dieser
Builder formatiert ausschließlich schreibgeschützte Befehle. Namen bleiben in Ihrem Browser.
Führen Sie den resultierenden Befehl selbst gegen den vorgesehenen Controller aus.

<StackInspection hydrate="visible" locale="de" />

Beginnen Sie beispielsweise mit einem Snapshot und warten Sie dann auf zwei gesunde Beobachtungen
derselben Prozesse. Ändern Sie `reports` und `dev` in Ihr Projekt und Ihren Stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Warum zweimal warten?** Zwischen den Beobachtungen kann ein Ersatzprozess online gehen.
Die CLI prüft Generation, PID und Neustartanzahl jedes Prozesses sowie
Release-, Start- und Infrastrukturnachweise. Ein Identitätswechsel
startet ein neues Beobachtungspaar. Ein Timeout lässt den Stack unberührt.

Wenn eine Voraussetzung fehlt, [prüfen Sie die geplanten Änderungen](#stack-management),
bevor Sie sich für einen Start entscheiden. Bei einer Remote-Übertragung vergleichen Sie den Vorgang
mit dem [Deployment-Eintrag](#trace-a-deployment). Sie können denselben Bereich auch
[in der Console prüfen](./console.md#workspace-and-stack-scope).

## Globale Optionen {#global-options}

| Option / Env                              | Wirkung                                                |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Maschinenlesbares JSON; unterdrückt Spinner und Styling |
| `--version`                               | CLI-Version ausgeben                                   |
| `--help`                                  | Hilfe pro Befehl                                       |

Befehle, die `--json` unterstützen, geben ein einzelnes `{ "ok": true, "data": ... }`-Ergebnis
auf stdout zurück; Fehler verwenden `{ "ok": false, "error": ... }` auf stderr. Die Maschinenausgabe
ist ein expliziter Aktionsvertrag. Nicht unterstützte Befehle lehnen das Flag **vor dem
Laden oder Ausführen ihrer Aktion** mit Exit-Code `2`, dem Code
`JSON_OUTPUT_UNSUPPORTED` und `outcome: "not-started"` ab; sie führen die Operation
nicht aus, um sich anschließend über deren Ausgabe zu beschweren. Dies gilt auch für
`OMNITRON_OUTPUT=json`, verschachtelte Befehle und Aliase.

Ein deklarierter JSON-Befehl, der ohne Ergebnis zurückkehrt, meldet
`JSON_OUTPUT_CONTRACT_VIOLATION` und `outcome: "unknown"`. Seine Operation wurde möglicherweise
abgeschlossen: Prüfen Sie den Zustand, bevor Sie es erneut versuchen. Endliche Befehle validieren ihre Ausgabe
und leeren stdout und stderr vor dem Beenden, sodass große Log-Exporte vollständig bleiben,
wenn sie in einen anderen Prozess gepiped werden. Prüfen Sie sowohl das JSON-Ergebnis als auch den Exit-Status.

## Befehlsindex {#command-index}

| Gruppe | Befehle |
| ----- | -------- |
| **Daemon-Lebenszyklus** | `up`, `down`, `ping`, `kill` |
| **Backend-Installation und -Austausch** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Controller-Builds** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Release-Zulassung** | `stack check-release <project> <stack> <id>` |
| **Entwicklungs-SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projekt** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topologie** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **App-Lebenszyklus** | `start`, `stop`, `restart`, `reload` |
| **Informationen** | `list` (Alias `ls`), `status`, `config`, `init` |
| **Monitoring** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Skalierung** | `scale` |
| **Diagnose** | `doctor`, `inspect`, `exec`, `env` |
| **Datenbankschema** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remote** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, [Linux-Systemauslieferung](./cluster.md#linux-system-delivery), [Gateway-Staging](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Deployment** | `deploy app`, `deploy build`, `rollback` |
| **Infrastruktur** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Pipelines** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Backup** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodes** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Zugriff** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Wissensdatenbank** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topologie-Arbeitsbereich {#topology-workspace}

`omnitron topology refresh <project> [stack]` erfasst explizit Bootstrap-Abhängigkeitsdeklarationen
in privatem SQLite, ohne Anwendungen zu starten. Der Befehl erfordert Admin-Rechte,
verwendet begrenzte separate Leseprozesse und gibt Fehler pro Anwendung zurück, während
die letzten erfolgreichen Metadaten erhalten bleiben. Graph-Lesezugriffe bleiben für Viewer verfügbar.
Führen Sie nach Anwendungs- oder Abhängigkeits-Rebuilds ein Refresh durch; prüfen Sie Quell-/Erfassungszeiten und
Abdeckungswarnungen mit `project topology` oder `topology show`.

Verwenden Sie `omnitron topology refresh <project> <stack> --release <id>`, um die
Deklarationen eines vorbereiteten Kandidaten für einen eigenständig verwalteten lokalen Stack auszulesen.
Der Administrator kann sie erfassen, während das vorherige Release läuft. Siehe
[Lokale Release-Vorbereitung](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` liest die konfigurierte, gewünschte und beobachtete
Platzierung aus. `export` schreibt portables JSON; `draft <project> <stack> <file>` speichert einen
revisionsgeschützten Entwurf; `plan` validiert ihn; `apply <project> <stack> <plan-id>`
akzeptiert dieses Ziel. Die Akzeptanz ändert weder die ausführbare Konfiguration noch führt sie eine
Migration aus. Siehe [Topologie-Review, Berechtigungen und Limits](./topology.md).

## Datenbankmigrationen {#database-migrations}

`omnitron migrate [status|verify|up|down]` verwendet standardmäßig `omnitron.migrations.ts`.
`--config` wählt eine Konfiguration; `--daemon` wählt explizit die
Daemon-Datenbank. `up --dry-run` erzeugt eine Vorschau, `up --to NAME` wählt ein Präfix und
`down --steps N` rollt ein Suffix zurück. `verify` beendet sich mit Code 2, wenn die Integrität
unbekannt oder nicht übereinstimmend ist. Direkte `up`- und `down`-Aufrufe erfordern eine Standalone-Installation. Für eine Schemaänderung eines geclusterten Controllers verwenden Sie den geprüften Backend-Schema-Workflow. Siehe [Migrationskonfiguration und -wiederherstellung](./migrations.md).

## Backend-Austausch {#backend-replacement}

`backend status --json` meldet, ob der laufende Daemon residente
Ausführung unterstützt. `backend upgrade <sealed-dist> --check` validiert ein Kandidaten- und ein
Rollback-Artefakt. Ohne `--check` ersetzt der Befehl nur ein Backend im Resident-Modus.
`backend abort <checkpoint>` bricht die Vorbereitung vor der Außerdienststellung ab;
`backend recover <checkpoint>` verweigert das Verdrängen eines nicht zugehörigen aktiven Backends; es kann einen verifizierten Nachfolger abgleichen, wenn die Veröffentlichung der Startauswahl unterbrochen wurde.

`omnitron backend install <sealed-runtime>` kopiert ein verifiziertes Release ohne Aktivierung in den permanenten Speicher. `omnitron backend installation --json` meldet die jeweilige Startauswahl sowie eine unvollständige Aktivierung. `omnitron backend select <sha256>` wählt ein installiertes Release nur aus, solange Backend und Execution-Owner gestoppt sind. Laufende Installationen verwenden `backend upgrade`; dies übernimmt die Auswahl nach Erreichen der Betriebsbereitschaft und bewahrt das Rollback. Der stabile Launcher befindet sich unter `$OMNITRON_HOME/runtime/bin/omnitron`.

Der Launcher folgt der ausgewählten CLI und behält gleichzeitig den separaten Verwaltungs-Bootstrap für die Wiederherstellung bei. Falls ein vorheriges Update den Launcher auf einem älteren Release belassen hat, führen Sie `omnitron backend launcher --json` mit der aktuellen CLI aus. Dadurch wird die ausgewählte installierte Runtime verifiziert und der Launcher unter der Installationssperre atomar aktualisiert. Dabei wird weder ein anderes Backend ausgewählt noch werden Dienste oder Anwendungen neu gestartet, und eine unvollständige Aktivierung wird abgelehnt. Routinemäßige Hilfe- und Versionsaufrufe lesen die private Auswahl, ohne die vollständige Backend-Artefaktzulassung zu wiederholen; Backend-Starts und -Übergänge verifizieren weiterhin die vollständige versiegelte Runtime.

Installieren Sie den Kandidaten, bevor Sie einen Neustart des Owners planen, und führen Sie anschließend dessen CLI gegen die Instanz aus.

```sh
omnitron --json backend select <installed-sha256> --check
```

Das Ergebnis weist das aktuelle und das vorgeschlagene Release sowie den Migrationsumfang aus. Sie können diese Prüfung ausführen, während Anwendungen online sind. Bei der Auswahl werden die Prüfungen unter der Installationssperre wiederholt, nachdem Backend und Owner gestoppt wurden. Ein unabhängig überwachter Worker mit deaktivierter Cluster-Koordination vergleicht seine vollständige SQLite-Migrationsregistrierung in beiden Releases. Controller, eingebundene Worker und Installationen ohne nachgewiesene verwaltete Rolle vergleichen beide Registrierungen. Geänderte Worker-Migrationen erfordern einen separaten Datenübergang. Eine erfolgreiche Kalt-Auswahlprüfung belegt keine Kompatibilität mit einem laufenden Owner. Verwenden Sie für diese Entscheidung `backend upgrade --check`.

Die Prüfung eines laufenden Backends im Warm-Zustand erfordert `backendHandoffReviewProtocol: 1` auf dem Controller
und dem Guardian. `backend upgrade <sealed-dist> --check --json` meldet den geprüften
Controller, den Konfigurations-Digest und die genauen Backup-Versuche. Bei der Anwendung können
nur diese eigenen Versuche über ihre Journal-Revisionen abgebrochen werden. Der Kandidat
validiert vor der Außerdienststellung weiterhin den eingefrorenen Checkpoint; die Prüfung veröffentlicht kein
Wiederherstellungszertifikat. Unbekannte Ergebnisse und neue Backup-Versuche blockieren den Übergang.
Ein eigenständiges Upgrade führt in diesem Befehl eine neue Zulassung durch; ein separates `--check`
ist eine Inspektion, keine dauerhafte Freigabe. Fleet- und Local-Sync-Pläne behalten ihre
geprüfte Autorität über Aufrufe hinweg.

Für unterstützte unabhängige Dienste zeichnet `omnitron backend guardian prepare <sealed-runtime>` einen privaten Übergangsplan auf. `omnitron backend guardian apply <plan>` wendet diesen an oder setzt ihn fort, während der Execution-Owner und die Anwendungsprozesse erhalten bleiben. Das bestehende Backend-Release wird unter dem aktualisierten Guardian wiederhergestellt.

`omnitron backend schema prepare <sealed-runtime>` liest die Master-Datenbank und speichert einen Plan für explizit geprüfte kompatible Erweiterungen. `omnitron backend schema apply <plan>` wendet diesen unter der gemeinsamen Migrationssperre an oder setzt ihn fort. Nach einem Rollback bindet `prepare <sealed-runtime> --from-plan <applied-plan>` dieselbe bereits angewendete Erweiterung an einen korrigierten Kandidaten und prüft dabei die ursprünglichen Runtimes sowie die genaue Datenbankhistorie. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` erfordert genau diesen angewendeten Plan für ein Upgrade oder Rollback zwischen seinen beiden versiegelten Releases. Legacy-Brücken, geänderte Definitionen, fremde Datenbanken und lokale Knoten-Schemaübergänge werden abgelehnt.

**Ab Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` lässt eine Kaltauswahl nach einer bereits angewendeten Master-Erweiterung zu. Der Befehl prüft den privat veröffentlichten Beleg, die ursprünglichen versiegelten Releases, die tatsächliche Datenbank und die vollständige Migrationshistorie. Ein späterer Kandidat muss exakt denselben Master- und Knoten-Migrationsbaum wie das Ziel des Plans aufweisen. Der Befehl inspiziert die Datenbank nur; er wendet weder Migrationen an noch genehmigt er eine neue Erweiterung. Die eigentliche Auswahl erfordert weiterhin ein gestopptes Backend und einen gestoppten Owner. `--check` führt zudem die reguläre Infrastrukturprüfung durch und kann die Ausführung ablehnen, solange ein anderer Vorgang noch ungelöst ist.

Verwenden Sie für `backend upgrade --check` die CLI des Kandidaten. Sie prüft die deklarierten Lebenszyklusverträge des Owners vor dem Leeren (Draining) oder Delegieren; ein inkompatibler Owner erfordert einen geplanten Owner-Übergang. `backend status --json` enthält `execution.ownerCapabilities`, sofern das Backend diese meldet.

### Wiederherstellung nach einem Absturz des Execution-Owners {#recover-after-an-execution-owner-crash}

Ein unsauberes Beenden des Owners kann Anwendungsprozesse aktiv zurücklassen. Ein neuer Owner kann
deren native Prozess-Handles nicht übernehmen, und der reguläre Start verweigert einen unsauberen
Beleg aus demselben Boot-Vorgang. Sichern Sie die Absturznachweise und bereiten Sie einen knotenspezifischen
Drain sowie ein Rollback vor, bevor Sie verbleibende Anwendungen stoppen.

Unter macOS mit launchd oder unter Linux mit systemd-Systemdiensten versiegelt
`omnitron backend owner-reconcile prepare <worker-pids>` einen privaten
Wiederherstellungsplan. Geben Sie jede
vor dem Absturz aufgezeichnete Anwendungs-, Worker- und Nachfolgeprozess-PID als kommagetrennte
Liste an, einschließlich Nicht-Node-Prozessen. Der Plan bindet Prozesslebensdauern, den Host-Boot,
konfigurierte Dienste, das Controller-Journal und den unsauberen Owner-Beleg. Linux
erfasst zudem die konfigurierten cgroups; macOS erfasst die launchd-Domain, die native Boot-Session,
beobachtete Nachfolgeprozesse und deren beibehaltene Prozessgruppen. Der Befehl
schreibt nur private Plan-/Siegeldatensätze; er öffnet kein SQLite, stoppt keine Dienste und
sendet keine Signale an Anwendungen. Geänderte oder ältere unversiegelte Pläne erfordern eine erneute Vorbereitung.

Nach dem separat genehmigten Drain erfordert `omnitron backend owner-reconcile acknowledge
<absolute-plan>`, dass die alten Owner-Identitäten beendet sind, beide konfigurierten
Dienste gestoppt wurden, beobachtete Besitzergruppen leer sind, jede aufgezeichnete Lebensdauer abgelaufen ist
und Ausführungs-Sockets nicht mehr im Kernel vorhanden sind. Unbekannte oder unvollständige Beobachtungen,
eine geänderte Konfiguration, ein geändertes Journal, eine geänderte Boot-Session oder ein geänderter Plan führen zur Ablehnung der Wiederherstellung. Nur ein nachweislich
verwaister Owner-Socket darf entfernt werden. Der ursprüngliche unsaubere Beleg wird archiviert; er wird
niemals geändert, um ein sauberes Herunterfahren vorzutäuschen.

Unter macOS deckt dieser Nachweis die angegebenen Identitäten, beobachteten Nachfolgeprozesse und
beibehaltenen Prozessgruppen ab. Reguläre launchd-Benutzer verfügen über keine zu cgroups äquivalente
Kapselung: Ein bereits abgekoppelter und neu zugeordneter Prozess, der nie in dieser
Kohorte erfasst wurde, lässt sich nicht zuverlässig ermitteln. Beziehen Sie unabhängig aufgezeichnete Nachfolgeprozesse ein
und überprüfen Sie den Drain; werten Sie eine leere Prozessnamensuche nicht als Nachweis.
Die nativen Beobachtungen mittels `ps`, `launchctl`, `sysctl` und `lsof` müssen allesamt erfolgreich sein.

Die macOS-Boot-Grenze verwendet `kern.bootsessionuuid`, gemeinsam genutzt mit der Prüfung der
Prozesslebensdauer. Historischer `kern.boottime`-Text kann abweichen, während derselbe Kernel
weiterläuft; ein geänderter Zeitstempel beweist niemals einen Neustart. Ein unsauberer Legacy-Beleg erfordert
einen expliziten Abgleich, selbst wenn sich sein Text unterscheidet. Ein neuer Plan bindet die aktuelle
UUID und bewahrt dabei den vollständigen ursprünglichen Beleg sowie dessen Hash. Alte Pläne auf Basis
von Boot-Zeit-Text müssen erneut vorbereitet werden. Echt saubere Legacy-Belege bleiben
für den normalen Start zulässig. Veraltete oder fehlerhafte Log-Writer-Identitäten bleiben
unbestätigt, solange ihre PID aktiv ist; Diagnosen erläutern die Unsicherheit, und die
Wiederherstellung wird erst fortgesetzt, nachdem das native Prozessende festgestellt wurde.

Ein kompatibler Ersatz-Owner verbraucht die Bestätigung einmalig unter einer Kernel-Sperre,
bevor Anwendungen gestartet werden. Linux verwendet `flock`; macOS verwendet sein natives
`lockf`. Node behält den gesperrten Dateideskriptor nach Beendigung des Hilfsprozesses bei; der Tod des Prozesses
gibt ihn frei, ohne eine Sperrdatei zu löschen oder einer veralteten PID zu vertrauen. Ein dauerhafter
Verbrauchsdatensatz verhindert zudem eine Wiederholung, wenn die endgültige Veröffentlichung der Bestätigung fehlschlägt.
Diese privaten Datensätze schützen vor versehentlichen Race-Conditions und unterbrochener Wiederherstellung;
sie sind keine Nachweise gegenüber einem anderen Prozess mit derselben Dateisystem-UID.

Ein fehlgeschlagener Start erfordert einen neuen Plan und neue native Nachweise. Eine ältere Runtime
ohne diesen Wiederherstellungsvertrag kann erst wiederhergestellt werden, nachdem ein Ersatz
ein echt sauberes Herunterfahren abgeschlossen hat. Versprechen Sie nach einem weiteren Owner-Absturz kein bedingungsloses
Rollback auf eine alte Binärdatei. Eine automatische Übernahme verwaister Prozesse ist nicht
implementiert.

Siehe [Anforderungen, erster Übergang und Wiederherstellung](./backend-handoff.md).

## Lokale Runtime-Updates {#local-runtime-updates}

`omnitron runtime` ist für die Verifizierung nativer Artefakte zuständig. `omnitron runtime update`
steuert einen überprüften Übergang der lokalen Supervision, der Console und der erfassten Stacks.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron runtime verify <directory>` | Prüft die versiegelten Dateien, Links, Ausführungsrechte und Host-Kompatibilität, ohne den Kandidaten auszuführen |
| `omnitron runtime update prepare <runtime>` | Installiert den verifizierten Kandidaten und zeichnet die aktuelle Installation, Stack-Auswahlen, Infrastruktur und den Wiederherstellungsplan auf |
| `omnitron runtime update apply <digest>` | Prüft diesen exakten SHA-256-Plan erneut und wendet ihn einmalig an |
| `omnitron runtime update status [digest]` | Liest den dauerhaften Beleg (Receipt) offline aus. Die Angabe eines Digests prüft zudem den installierten Kandidaten. |
| `omnitron runtime update reconcile <digest>` | Akzeptiert einen vollständig beobachteten, laufenden Kandidaten, ohne einen Vorgang zu stoppen, zu starten oder erneut abzuspielen |
| `omnitron runtime update recover <digest>` | Hebt eine unterbrochene Zulassung (Admission) vor dem Herunterfahren auf oder stellt die vorherige Installation nach einem Prozessübergang wieder her und prüft sie |

Um den Fortschritt während eines lokalen Updates einzusehen, führen Sie `omnitron runtime update status` aus.
Agents können `omnitron --json runtime update status --journal` verwenden,
um den Beleg selbst dann auszulesen, wenn der Daemon beendet oder der Kandidat nicht verfügbar ist.
`receipt.phaseEnteredAt` zeichnet auf, wann der Updater die jeweilige Phase erstmals betreten hat.
Für einen verifizierten Pfad zu einer ausführbaren Datei fordern Sie `omnitron --json runtime update status <digest>` an.

Führen Sie Xec aus einem sauberen Omnitron-Checkout aus, um das Update vorzubereiten.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Prüfen Sie den zurückgegebenen Umfang, die Bereitschaftsbedingungen und die Einschränkungen bei der Wiederherstellung,
bevor Sie das Update anwenden. `pnpm exec xec update local-sync --review <digest>` führt den
Übergang durch und kann die aufgelisteten Anwendungen neu starten. Prüfen Sie
`pnpm exec xec update local-sync --status` nach einer unterbrochenen Antwort; wiederholen Sie
keinen unsicheren Vorgang. Wenn der Kandidat den überprüften Zustand bereits bereitstellt,
verwenden Sie `pnpm exec xec update local-sync --review <digest> --reconcile`.
Für die Wiederherstellung verwenden Sie `pnpm exec xec update local-sync --review <digest> --rollback`.
Das Cache-Verzeichnis muss für den aktuellen Benutzer privat sein. Xec verwendet eine verifizierte
Runtime für denselben Commit und denselben nativen Node-Producer erneut; ein geänderter Checkout erfordert
eine neue Vorbereitung. Im Entwicklungs-Checkout erkennt es außerdem den abgeschlossenen
lokalen Release-Build für genau diesen Commit, diese Plattform, diese Architektur und diese Node-Version.
Die Bytes werden vor der Verwendung lokal verifiziert – ohne weiteren Build, ohne Archivkopie und ohne
CI-Anfrage. Ein ungültiges ausgewähltes Artefakt lässt die Verifizierung fehlschlagen, anstatt stillschweigend
auf einen anderen Build zurückzufallen. Die Vorbereitung aktiviert die Runtime nicht.

**Ab Omnitron 0.4.13:** Die Host-Vorbereitung behält den prozesslokalen Dateisystem-Nachweis
ihres verifizierten Ziels bei. Bei der Wiederverwendung werden Identität, Berechtigungen,
Eigentümerschaft und Änderungszeit jedes Eintrags geprüft, ohne dieselben Inhalte erneut zu lesen. Eine geänderte Datei,
ein geänderter Link oder ein geändertes Manifest macht diesen Nachweis ungültig; das Wiederherstellen der alten Bytes kann ihn nicht wiederbeleben.
Ein neuer Prozess oder eine separate Kopie verifiziert unabhängig. Ein serialisierter Pfad und
SHA-256 berechtigen niemals dazu, die Verifizierung zu überspringen.

Die Paketierung kopiert bis zu vier unabhängige Pakete gemeinsam. Die Installation schreibt (flusht)
bis zu 16 reguläre Dateien gemeinsam und danach Verzeichnisse im Anschluss an ihre untergeordneten Einträge. Jede
Phase wartet auf ihre zugelassene I/O, bevor sie einen Fehler zurückgibt, und die Installation
veröffentlicht erst, nachdem Verifizierung und Dauerhaftigkeit erfolgreich waren. Diese Obergrenzen reduzieren
serielle Arbeit, ohne die Zulassung für Backups, Live-Zustand oder Rollback zu verändern.

In Omnitron-Repository-Builds mit `1ffcb13c` gibt `local-stage` den
Installationsbeleg zurück, sobald die versiegelte Runtime installiert ist. `local-sync`
gibt den vorbereiteten Plan zur Überprüfung zurück. Ein separater Prozess gibt das temporäre
Build-Verzeichnis wieder frei. Behalten Sie bei der Prüfung der Bereinigung dasselbe `OMNITRON_DEV_CACHE` bei.

Führen Sie `pnpm exec xec update local-cleanup --status` aus, um jeden registrierten
Workspace, seinen letzten Entfernungsversuch und etwaige Fehler anzuzeigen. Nach einer Unterbrechung führen Sie
`pnpm exec xec update local-cleanup` aus, um fortzufahren. Der Worker prüft die Identität des Verzeichnisses
und das Build-Lock vor dem Entfernen. Die installierte Runtime und der Update-Beleg
bleiben während der gesamten Bereinigung verfügbar.

Die Vorbereitung erfolgt im Hinblick auf laufende Arbeit schreibgeschützt. Ihr Plan benennt genau die
lokal gehaltenen Backup-Versuche, die beim Anwenden des Updates abgebrochen werden können. Wiederherstellungen (Restores),
unbekannte Ergebnisse und Vorgänge ohne bestätigte lokale Eigentümerschaft blockieren weiterhin
die Zulassung; sie werden niemals als erfolgreicher Abbruch gewertet.

Die Health der vorbereiteten Anwendung bleibt bis zur abschließenden Verifizierung die Akzeptanz-Untergrenze.
Bei `apply` wird eine schlechtere Health vor der Zulassung oder vor Prozessänderungen
abgelehnt; der überprüfte Plan wird nicht durch eine schwächere Ausgangsbasis ersetzt. Eine reine Verbesserung
behält den Digest bei. Andere Änderungen, einschließlich Anwendungsgeneration,
Konfiguration, Rollen und Infrastruktur, erfordern weiterhin die bestehenden Prüfungen.
Dies macht eine Worker-Rotation nicht mit einem früheren Plan kompatibel. Siehe
[Implementierungs- und Aktivierungsgrenzen](./backend-handoff.md#choose-the-update-mechanism).

Der private Neustart-Snapshot behält seinen vollständigen Integritäts-Digest bei. Beim Vergleich seiner
Neustart-Absicht werden ausschließlich `loadedAt`-Zeitstempel von Projekten ausgenommen, sodass das erneute Laden identischer
Definitionen einen Plan nicht ungültig macht. Konfiguration, Startreihenfolge, Umgebung,
Release-Auswahlen sowie Owner-/Inventar-Identitäten bleiben gebunden.

Die abschließende Akzeptanz beobachtet Rollen, Anwendungen, Health, Source-Watches, beibehaltene
Startdefinitionen, Console und native Container unter einer einzigen 15-Minuten-Frist.
Eine explizit ausstehende Start- oder Bereitschaftsbeobachtung kann sich innerhalb dieses
Budgets stabilisieren. Eine geänderte Absicht oder fremde Eigentümerschaft lehnt sofort ab. Ein verlorener Lesevorgang oder eine
abgelaufene Beobachtung zeichnet `recovery-required` auf, ohne einen möglicherweise gesunden Kandidaten automatisch zurückzuziehen.
Prüfen Sie den Beleg und gleichen Sie den vollständigen laufenden Zustand ab, oder fordern Sie eine Wiederherstellung an; keiner der beiden Vorgänge wiederholt einen unsicheren Start.

Eine mit `af43c7e3` gebaute CLI meldet das abgelaufene Budget in `details.timeoutMs`.
Wenn ein Subsystem eine ausstehende Beobachtung gemeldet hat, nennt `details.lastObservation`
deren Phase, den Grund sowie jede gemeldete PID. Derselbe Grund erscheint in
`receipt.error`, wenn Sie das Update offline prüfen. Eine `console`-Beobachtung
kann eine ausstehende Console-Veröffentlichung identifizieren. Eine `applications`-Beobachtung kann
die Anwendung benennen, die auf eine neue Prozessgeneration wartet.

Das Anwenden des überprüften Digests zeichnet zunächst `draining` auf. In Builds mit
`d52ccdde` weist ein Plan mit `consolePublication` den neuen nginx-Container zu,
während die aktuelle Console und die Anwendungen noch laufen. Seine native ID, sein Port,
seine Konfiguration und der gemountete Build müssen mit dem Plan übereinstimmen. Der Beleg zeichnet in
`consoleAllocation.target` auf, wann die Zuweisung begonnen und beendet wurde. Sobald die alte
Console ihre Adresse freigibt, startet der Controller denselben Container und liest
dessen Build-Stempel über HTTP aus. Eine verlorene Docker-Antwort wird anhand der aufgezeichneten ID abgeglichen.

Auf einer macOS-Instanz mit `d52ccdde` kann launchd das Beenden des Dienstes abschließen,
während sein ursprünglicher nginx-Container noch den Namen und Port der Console besitzt. In
diesem Fall meldet das Update `The canonical Console belongs to another
allocation` und hält den Anwendungsstart an. Derselbe Fehler kann auf diesem Build die Wiederherstellung
blockieren. Prüfen Sie die ursprüngliche ID in `plan.consolePublication.containerId`,
den Zuweisungsbeleg und den über HTTP ausgelieferten Build, bevor Sie eine
Operator-gestützte Wiederherstellung ansetzen. Bewahren Sie den bestehenden Container und seine Konfiguration auf,
bis die aktive Identität eindeutig festgestellt wurde.

Der mit `d1068168` gebaute Koordinator verifiziert nach dem überwachten Herunterfahren, welcher Container
den öffentlichen Namen hält. Er gibt den überprüften Vorgänger anhand seiner vollständigen
Docker-ID frei, bevor er den ausgewählten Controller startet. Falls Docker die
Antwort verliert, beobachtet die Wiederherstellung diese ID anhand desselben Ausmusterungsbelegs. Ein
anderer Container unter dem öffentlichen Namen blockiert den Vorgang. Die erneute Prüfung einer bereiten
Zuweisung behält den Zeitpunkt bei, zu dem sie erstmals bereit wurde.

Bei der Zulassung pausiert der Controller neue Backups und kann die im Plan aufgeführten
unvollendeten Versuche abbrechen. Ein bereits abgeschlossener Versuch wird beobachtet, ohne
ihn erneut abzuspielen. Der Controller
fordert dann ein frisches Wiederherstellungszertifikat und eine unveränderte Neustart-Absicht an,
bevor er irgendeinen Prozess stoppt. Ein neuer Backup-Versuch oder eine geänderte aktive Revision
erfordert eine erneute Überprüfung. Der aktive Controller kündigt
`runtimeRestartAdmissionProtocol: 1` für diesen Zulassungsvertrag an.

Die Pause überdauert den Austausch des Backends: Der neue Controller liest denselben nativen
Update-Beleg, bevor er Zeitpläne wiederherstellt und Backup-Effekte zulässt. Gespeicherte
Zeitpläne laufen wieder an, nachdem `accepted`, `rolled-back` oder `aborted` persistiert wurde – selbst
wenn die CLI-Antwort verloren ging. Während des Haltens prüft ein einzelner bereichsbezogener Observer den
Beleg nach einer Sekunde erneut. Er löscht niemals unbekannte Backup-Ansprüche und überschreibt niemals die
Zeitpläne des Operators. `omnitron backup schedules` meldet die Pause; sein JSON-Feld
`admission` enthält den Update-Digest bzw. die Update-Phase oder einen `unconfirmed`-Grund, falls
der Nachweis fehlt oder ungültig ist.

Schlägt die Zulassung vor dem Herunterfahren fehl, hebt das Update seine eigene Pause auf und zeichnet
`aborted` auf; Anwendungen laufen ohne Rollback-Neustart weiter. Eine verlorene Bestätigung der
Freigabe belässt `draining` im Beleg. Die Wiederherstellung dieser Phase hebt lediglich die
Zulassung desselben Plans auf, ohne Anwendungen zu stoppen oder wiederherzustellen.
`omnitron backend status` meldet weiterhin alle Aktivitäten und Wiederherstellungsblocker.

Das Rollback-Backend muss ebenfalls einen überprüften Stack-Boot unterstützen, es sei denn, jeder Stack
verfügt bereits über genau die gespeicherte Überprüfung zur Infrastrukturerhaltung. Die Installation eines neuen
Kandidaten fügt diese Fähigkeit der vorherigen Runtime nicht hinzu. Prüfen Sie bei einer älteren
Installation zunächst einen reinen Backend-Übergang mit
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Nachdem dieser Übergang überprüft und aktiviert wurde, bereiten Sie `local-sync` erneut vor.
Der reine Backend-Schritt bewahrt den Owner und die Anwendungen; der anschließende lokale
Plan deckt deren Neustart ab und behält das aktualisierte Backend für ein Owner-Rollback bei.
Siehe [Backend-Übergabe](./backend-handoff.md) zu dessen Umfang und Wiederherstellungsvertrag.

Programmatische Prüfer importieren `verifyRuntimeArtifact` oder `inspectRuntimeArtifact`
aus `@omnitron-dev/omnitron/runtime-artifact`. Letzteres gibt eine
`assertUnchanged()`-Prüfung für einen verifizierten Dateisystem-Snapshot zurück. Ein geänderter Snapshot
macht den Nachweis ungültig; er stellt keine dauerhafte Berechtigung zur Ausführung oder Aktivierung dar.

## Ein Deployment nachverfolgen {#trace-a-deployment}

Öffnen Sie **Projects → Deployments** und wählen Sie den Ziel-Stack aus. Gleichen Sie die Release-ID und den Empfänger mit dem Vorgang ab, den Sie verfolgen. Eine abgeschlossene Übertragung bestätigt lediglich die Zustellung. Prüfen Sie den Start und den Health-Status jeder Generation, bevor Sie das Fenster schließen.

| Phase | Befehl und Nachweis |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` schreibt eine Pipeline-Definition für den gewählten Aussteller sowie die gepinnten Projekt- und Framework-Commits. Prüfen Sie die Ausgabedatei vor dem Speichern. |
| Prüfen | `omnitron pipeline show <id>` liest eine gespeicherte Definition einschließlich Umgebungswerten aus. Halten Sie die Ausgabe vertraulich. Verwenden Sie `omnitron pipeline status <runId>` für eine Ausführung. |
| Recovery-Kopie verifizieren | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifiziert die gestoppte PostgreSQL- und MinIO-Kopie auf den registrierten Nodes. |
| Migration proben | `omnitron stack prepare-rehearsal <project> <stack> <release>` verwendet den physischen Verifizierungslauf. Anschließend führt `omnitron stack rehearse-migrations <project> <stack> <release>` die geprüfte App-Registry auf dieser privaten Kopie aus. |
| Rückkehr nach Schreibvorgängen testen | `omnitron stack plan-recovery <project> <stack> <release>` erzeugt eine Definition, die an das Rückkehr-Release, den Probe-Commit und den QA-Node gebunden ist. Ihr QA-Schritt führt `omnitron pipeline qualify-recovery` mit dem gepinnten Verifizierer und der gepinnten Eingabe aus. |
| Zulassung prüfen | `omnitron stack check-release <project> <stack> <release>` meldet, ob das Ziel dieses Release akzeptiert. Prüfen Sie eventuelle Blocker, bevor Sie etwas stoppen. |

### Eine verlorene Antwort wiederherstellen {#recover-a-lost-reply}

Prüfen Sie zunächst den ursprünglichen Lauf mit `omnitron pipeline reconcile <runId>`. Der Abgleich liest die Quittungen (Receipts) aus. Eine fehlende Antwort allein gibt keinen Aufschluss darüber, ob der Empfänger bereits gehandelt hat.

- Für ein ausgewähltes Release **bestätigen Sie die laufenden Generationen** mit `omnitron stack confirm-start <project> <stack>`. Geben Sie das ursprüngliche `--release`, den `--manifest`-Digest und die `--node-id` an. Dies prüft die laufenden Anwendungen, ohne eine weitere Kopie zu starten.
- Für einen vollständigen Stopp **bestätigen Sie den ursprünglichen Vorgang** mit `omnitron stack confirm-stop <project> <stack>`. Gleichen Sie `--operation`, `--source-node` und `--source-host` mit dem geprüften Stopp ab.
- Bei einem unterbrochenen lokalen Update zeigt `omnitron runtime update resume-apps <digest> <project> <stack>` eine Vorschau der Anwendungen an, die nach dem Fehlschlagen einer Voraussetzung übersprungen wurden. Prüfen Sie die vorgeschlagene Liste, bevor Sie `--review` übergeben.

### Eine unterbrochene Installation prüfen {#inspect-an-interrupted-installation}

Verwenden Sie bei einer unterbrochenen passiven Phase `omnitron fleet rollout inspect-stage-fence <node>` mit einem qualifizierten Inspektor. Der entsprechende Linux-Administratorbefehl lautet `omnitron service inspect-stage-fence`. Bewahren Sie die Beobachtung auf und verifizieren Sie die Host- und Neustart-Nachweise, bevor Sie `omnitron fleet rollout recover-stage-fence` oder das lokale Gegenstück `omnitron service recover-stage-fence` verwenden.

`omnitron service recover-installation` prüft einen ausgefallenen Installer und dessen Lease. Ziehen Sie nur das geprüfte Lease auf der registrierten Instanz zurück. Der interne Schritt `omnitron fleet retain-bundles` gehört zum verwalteten Workflow. Bewahren Sie dessen Quittung zusammen mit dem Lauf auf.

## Daemon-Lebenszyklus {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Startet den Daemon im Hintergrund. Erkennt `omnitron.config.ts` automatisch im aktuellen Arbeitsverzeichnis oder in einem übergeordneten Verzeichnis.

| Option | Wirkung |
| --- | --- |
| `-c, --config <path>` | Expliziter Pfad zu `omnitron.config.ts` |
| `-p, --project <name>` | Initialer Projektname (Standard: automatische Erkennung aus dem CWD) |
| `-f, --foreground` | Daemon an das Terminal oder den Supervisor gebunden ausführen |
| `--no-infra` | Bereitstellung der Docker-Infrastruktur überspringen |
| `--no-watch` | File-Watching daemon-weit deaktivieren |
| `--master` | Erstausführung: Als Master in einem Cluster konfigurieren |
| `--slave [host:port]` | Erstausführung: Als Slave konfigurieren; optionale Master-Adresse |
| `--webapp` / `--no-webapp` | Automatischen Start der Console-UI umschalten |

Der Start im Vordergrund übergibt die Kontrolle an den Daemon-Lebenszyklus und nicht an den Exit-Handler der CLI. Der Prozess bedient nach der Initialisierung weiterhin RPC-Anfragen; Titan übernimmt das Herunterfahren. Läuft der Daemon bereits, meldet ein erneutes `up --foreground` diesen Zustand und kehrt zurück, ohne einen zweiten Controller zu starten.

### `omnitron down` {#omnitron-down}

Stoppt den Daemon — fährt jedes Projekt, jeden Stack und jeden Infrastruktur-Container geordnet herunter.

### `omnitron release preflight` {#omnitron-release-preflight}

Prüft die Verfügbarkeit von Werkzeugen, die konfigurierte Builder-Kapazität, aktive und eingereihte Jobs sowie die Unterstützung für die Veröffentlichung im Shared-Store. Verwenden Sie `--json` in einer Pipeline.

### `omnitron release builds` {#omnitron-release-builds}

Listet Controller-Jobs auf, optional eingeschränkt auf ein einzelnes Projekt. Verwenden Sie `--json` in einem Agenten oder CI-Client.

### `omnitron release job` {#omnitron-release-job}

Liest einen einzelnen Job anhand seiner ID aus. Verwenden Sie `--follow`, um die Phasen bis zum Abschluss zu verfolgen.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Bricht den angegebenen eingereihten oder laufenden Job ab. Andere Projekte behalten ihre Slots.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Prüft die Zulassung für ein angegebenes Projekt, einen Stack und eine Release-ID. Dies verwendet dieselbe schreibgeschützte Methode wie der Deployment-Dialog der Console. Bei Ablehnung ist der Exit-Status ungleich null.

### `omnitron ping` {#omnitron-ping}

Prüft, ob der Daemon aktiv ist. Exit-Code `0` = aktiv, ungleich null = nicht aktiv.

### `omnitron kill` {#omnitron-kill}

Beendet den Daemon-Prozess zwangsweise. Verwenden Sie diesen Befehl nur, wenn `down` nicht reagiert.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registriert die Prozesse der Plattform beim Betriebssystem. Im Resident-Modus hält der Owner die Anwendungen am Laufen, während der unabhängige Guardian das Backend überwacht. Im gekoppelten Modus (Coupled-Modus) besitzt der Daemon auch die Anwendungsprozesse, sodass sein Ausfall diese unterbrechen kann. OS-Überwachung und Anwendungsüberwachung haben getrennte Zuständigkeiten.

| Befehl | Wirkung |
| --- | --- |
| `omnitron service install` | OS-Überwachung registrieren; der Resident-Modus erfordert ein gestopptes Backend und einen gestoppten Owner |
| `omnitron service install --prepare` | Unabhängige Owner-/Backend-Dienstdefinitionen vorbereiten, ohne Prozesse zu stoppen |
| `omnitron service install --prepare --owner-runtime <sha256>` | Eine installierte Owner-Version getrennt vom ausgewählten Guardian/Backend vorbereiten |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Das dedizierte Linux-Dienstkonto veröffentlicht seinen geprüften Überwachungsdatensatz und behält den Vorgänger bei. |
| `omnitron service system-pair <action>` | Der Host-Administrator prüft, installiert oder startet das dedizierte systemd-Paar. Installation und Start erfordern die exakte Prüfung. |
| `omnitron service uninstall` | Den überwachten Daemon stoppen und den Dienst entfernen |
| `omnitron service status` | Prüfen, ob das OS überwacht und welchen Status es meldet |

Bei der Vorbereitung werden standardmäßig beide Rollen auf die ausgewählte versiegelte Runtime gesetzt. `--owner-runtime` wählt einen anderen bereits installierten, verifizierten Owner anhand seines vollständigen SHA-256-Hashs aus. Dessen native ausführbare Datei und deklarierte Fähigkeiten müssen die Anforderungen des ausgewählten Backends erfüllen. Führen Sie die Installation nach dem geprüften Herunterfahren mit demselben Owner-Hash, ausgewählten Backend-Hash und Dienst-Scope durch. Wiederholen Sie `service install --prepare` im gestoppten Zustand, um verschiedene installierte Rollen zu prüfen. Der gespeicherte Plan muss weiterhin zu derselben Instanz, demselben Ausführungsverzeichnis, demselben Scope und denselben nativen Diensten gehören; seine validierte private Umgebung bleibt exakt erhalten, einschließlich Secrets, die in der aktuellen Shell fehlen. Ungültige gespeicherte Datensätze verweigern die Vorbereitung. Die Installation erzwingt unter der Runtime-Operationssperre einen strikten Rollenabgleich und erfordert gestoppte Prozesse sowie ruhende native Dienste; eine fehlende PID allein reicht nicht aus. Sie stoppt keine Dienste, wählt keinen Fallback aus und aktualisiert die Fähigkeiten eines alten Owners nicht automatisch. Reine Backend-Updates verwenden `backend upgrade` und behalten den aktuellen Owner bei.

| Plattform | Was geschrieben wird |
| --- | --- |
| macOS | LaunchAgent unter `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | systemd-Benutzer-Unit unter `~/.config/systemd/user/omnitron-daemon.service` |

**Neustarts erfolgen nur bei Abstürzen (Crash-only)**, sodass `up` und `down` ihre bisherige Bedeutung behalten. Ein geordnetes `omnitron down` beendet sich mit Exit-Code 0 und bleibt gestoppt; ein Absturz oder ein `SIGKILL` endet unplanmäßig und führt zu einem automatischen Neustart (`KeepAlive={SuccessfulExit:false}` unter launchd, `Restart=on-failure` unter systemd). Durch die Installation des Dienstes verlieren Sie `down` nicht.

Im gekoppelten Modus führt der Supervisor dieselbe `daemon-entry.js` aus, die auch `omnitron up` forkt — ein Daemon-Codepfad mit zwei Startern —, und dieser Einstiegspunkt hält eine Einzelinstanz-PID-Sperre, sodass niemals beide gleichzeitig binden können.

## Entwicklungs-SDK {#development-sdk}

Ab Omnitron 0.4.9 aktualisiert das Starten oder Neustarten einer Quellanwendung
vor dem Start deren bestehende esbuild-Kontexte. Eine reparierte Paketinstallation
wird erneut aufgelöst, selbst wenn sich die Quelldateien der Anwendung nicht
geändert haben. CLI und RPC melden Erfolg nur für bestätigte Online-Anwendungen;
prüfen Sie einen fehlgeschlagenen oder laufenden Start, bevor Sie es erneut
versuchen.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron sdk init` | Bereitet den pnpm-Hook und die Distributions-Lockfile des Consumer-Workspaces vor |
| `omnitron sdk dev [checkout]` | Wählt ein lokales SDK aus und überwacht es; `--stack <name>` aktiviert das Aktualisieren überwachter lokaler Anwendungen |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Erstellt das SDK, startet einen gestoppten lokalen Arbeitsbaum auf einer geprüften Infrastruktur und setzt die Überwachung fort. Fügen Sie `--no-watch` für einen einzelnen Durchlauf hinzu. |
| `omnitron sdk status [--stack <name>]` | Prüft Importe und zeigt die aktive Quelle an. Vergleicht bei einem Stack dessen SDK-Ausgaben und aktuelle Owner-Generationen mit den aufgezeichneten Aktualisierungsbelegen. Unterstützt globales `--json`. |
| `omnitron sdk prepare [checkout] --check` | Ermittelt, ob die nächste Entwicklungsauswahl einen Wiederherstellungs-Snapshot benötigt. Lassen Sie `--check` weg, um ihn beizubehalten, während Consumer aktiv sind. |
| `omnitron sdk reconcile --stack <name> --check` | Prüft einen aufgezeichneten SDK-Start gegen den Owner. Lassen Sie `--check` weg, um einen quittierten Start zu bestätigen. |
| `omnitron sdk adopt --stack <name> --check` | Prüft bei gestoppten Consumern die aktuellen Dateien. `--review <digest>` akzeptiert den geprüften Zustand und behält den früheren unsicheren Versuch in der Historie. |
| `omnitron sdk registry` | Stellt die eingefrorene Registry-Installation wieder her |
| `omnitron sdk vendored` | Stellt die committeten SDK-Archive wieder her und prüft deren Lockfile-Integrität, installierte Dateien sowie transitive Pakete |
| `omnitron sdk recover [--stack <name>]` | Stellt aufbewahrte SDK-Bytes und Abhängigkeitsbindungen ohne Neuaufbau oder Neuinstallation wieder her |

Jeder Befehl akzeptiert `--project-dir <path>`. Die Entwicklerauswahl ist maschinenlokal.
Der Watcher läuft im Vordergrund von `sdk dev`; das Speichern der Auswahl erstellt
keinen Hintergrund-Watcher. Lassen Sie diesen Befehl laufen oder setzen Sie ihn
nach dem Beenden fort.

`recover` erfordert einen beibehaltenen Übergang mit verifizierter Dateieigentümerschaft
und gestoppten Quellanwendungen. Mit `--stack` prüft es zudem den benannten lokalen Stack.
Es verweigert das Überschreiben unbeteiligter Änderungen oder Ausgaben, deren
Eigentümerschaft vor einem unterbrochenen Build oder einer unterbrochenen Installation
nicht aufgezeichnet wurde. Die Wiederherstellung stellt Bytes und Bindungen wieder her;
sie startet weder Anwendungen neu noch bescheinigt sie deren Betriebsbereitschaft.
Prüfen Sie `sdk status` und den überprüften Stack-Zustand, bevor Sie die Arbeit fortsetzen.

Ab Omnitron 0.4.9 überprüft `sdk status` außerdem die aktuellen Turbo-Build-Eingaben,
den nativen Node-Producer sowie die Ausgabe-Digests. Ein Build wird nur dann als
aktuell gemeldet, wenn diese mit dem gespeicherten Build-Checkpoint übereinstimmen.
Geänderte Quellen oder Abhängigkeiten, ein unvollständiger Build oder ein älterer
Checkpoint erfordern einen Neuaufbau durch `sdk dev`; die Prüfung installiert, baut
oder startet Anwendungen niemals neu.

Die SDK-Überwachung nutzt Xec Loader zur Dateisystembeobachtung. Ab Omnitron 0.4.9 folgen die überwachten Verzeichnisse und gemeinsam genutzten Dateien dem Turbo-Task-Graphen; Turbo-Eingaben entscheiden, ob eine Änderung einen Build erfordert. Deklarieren Sie Build-Eingaben in Turbo, einschließlich Generatoren und gemeinsam genutzter Konfiguration. Nicht unterstützte oder unbegrenzte Überwachungswurzeln erzeugen einen expliziten Fehler. Atomare Speichervorgänge werden erkannt, Änderungen zusammengefasst und während eines Builds vorgenommene Bearbeitungen anschließend verarbeitet. Generierte Ausgaben und installierte Abhängigkeiten lösen keine Rebuild-Schleife aus. Ein Abbruch schließt die Watcher und wartet, bis der aktive Build abgeschlossen ist.
Siehe [Lokale SDK-Entwicklung und Registry-Deployments](./releases.md#local-sdk-development-and-registry-deployments).

## Projektverwaltung {#project-management}

Ein *Projekt* ist ein Repository mit vielen benannten Stacks. Registrieren Sie das
Repository einmalig; Unterverzeichnis-Konfigurationen tragen Stacks zu diesem
Owner bei. Siehe [Projekte und Stacks](./projects.md) für Zusammensetzung und
sichere Konsolidierung.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron project add <name> <path>` | Ein Repository einmalig registrieren |
| `omnitron project configuration list <project>` | Zugehörige Konfigurationsquellen auflisten |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Jeden Quell-Stack importieren; das optionale `--registration` behält einen älteren Namespace bei |
| `omnitron project configuration detach <project> <name>` | Eine importierte Quelle als eigenständige Registrierung wiederherstellen, ohne Anwendungen neu zu starten |
| `omnitron project topology` (optionales Projekt, `--stack <name>`) | Konfigurierte Abhängigkeiten und Abdeckungswarnungen; unterstützt globales `--json` |
| `omnitron project list` (Alias `proj list`) | Registrierte Projekte auflisten |
| `omnitron project remove <name>` | Registrierung aufheben (löscht keine Dateien) |
| `omnitron project scan` | App-Bootstraps scannen und deren Infrastrukturanforderungen melden |

Aliase: `omnitron proj` funktioniert genauso wie `omnitron project`.

## Stack-Verwaltung {#stack-management}

Ein *Stack* ist eine benannte Umgebung innerhalb eines Projekts (typische
Werte: `dev`, `staging`, `prod`). Stacks grenzen Deployments und Infrastruktur
auf eine Teilmenge der Apps des Projekts ein.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron stack list [-p project]` (Alias `stacks list`) | Alle Stacks über alle Projekte hinweg (filtern mit `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Neuen Stack erstellen (`-t, --type local\|remote\|cluster`, Standard `local`; `-a, --apps` kommagetrennte Namen oder `all`, Standard `all`) |
| `omnitron stack delete <project> <stack>` | Einen Stack entfernen |
| `omnitron stack status <project> <stack>` | Status pro App innerhalb des Stacks |
| `omnitron stack progress <project> [stack]` | Letzte Remote-Übertragungsbeobachtung pro Stack, Node und App, einschließlich der Operations-ID und einer etwaigen Release-ID |
| `omnitron stack diagnose <project> <stack>` | Schreibgeschützte Voraussetzungsprüfungen und geplante Änderungen vor dem Start |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Administrator-Vorschau oder -Bestätigung von [beibehaltenen Container-Beobachtungen](#revalidate-local). Belässt Anwendungen wie vorgefunden gestoppt oder laufend. |
| `omnitron stack prepare-release <project> <stack> <release>` | Ein fehlendes Release aus dem konfigurierten Store abrufen, die Zielzulassung prüfen und Archive auf einem lokalen Stack bereitstellen |
| `omnitron stack start <project> <stack> [--release <id>]` | Den Stack starten. Ein explizites Release wird zur dauerhaften lokalen Auswahl. Spätere Starts verwenden es erneut. |
| `omnitron stack start <project> <stack> --working-tree` | Einen gestoppten lokalen Stack aus seiner registrierten Quelle starten und seine Release-Auswahl löschen. Reine Release-Stacks lehnen diese Option ab. |
| `omnitron stack resume <project> <stack>` | Das beibehaltene Release auf den Nodes bei einem bestätigten Cluster-Stopp fortsetzen. Teilweise und unbestätigte Ergebnisse beenden sich mit einem Exit-Code ungleich null. Prüfen Sie jeden Node in der `--json`-Ausgabe. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Jedes Ziel mit `--dry-run` prüfen. Standardmäßig werden Anwendungen und Container gestoppt, während Volumes erhalten bleiben. Fügen Sie `--keep-infrastructure` hinzu, um Anwendungen zu stoppen und gleichzeitig Container und Eigentümerschaft zu erhalten. Verwenden Sie denselben Modus und Digest für die Ausführung. |
| `omnitron stack runtime <project> <stack>` | Runtime-Details anzeigen (Container, Ports) |

Ein reiner Anwendungs-Wartungsstopp deaktiviert zudem die automatische Wiederaufnahme
von Anwendungen und bewahrt das ausgewählte Release. Ein Neustart des Backends oder
Owners startet es nicht erneut; verwenden Sie ein explizites `stack start`. Beide
Stopp-Modi teilen sich dieselben Berechtigungen, Prüfung, Ausführungsbarriere und
Belege pro Node. Ein älterer Remote-Node, der die Beibehaltung nicht bestätigen
kann, blockiert die Vorbereitung, anstatt einen destruktiven Fallback zu erhalten.
Siehe [Bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops).

### Nach einem lokalen Docker-Neustart {#revalidate-local}

Wenn dieselben Container wieder gesund sind, sich jedoch ihre beobachtete
Generation geändert hat, kann ein Administrator die Nachweise auf dem laufenden
Backend prüfen. Dies erfordert einen registrierten lokalen Stack, dem seine
Infrastruktur gehört, eine beibehaltene Zuweisung und eine bestehende
Startfreigabe für die Beibehaltung.

```bash
omnitron --json stack revalidate sample dev
```

Vergleichen Sie das Projekt, den Stack, die Container-IDs und die Änderungen in der Vorschau.
Prüfen Sie `data.launch`, bevor Sie entscheiden, ob Sie bestätigen.

| Was hat sich geändert? | `data.launch` | Auswirkung der Bestätigung |
| --- | --- | --- |
| Die Freigabe stimmt weiterhin überein | `unchanged` | Die gespeicherte Startfreigabe bleibt aktuell. |
| Nur die native Beobachtung weicht ab | `renew` | Omnitron erneuert die Freigabe anhand dieser Beobachtung. |
| Der vorherige Start lässt sich aus den neuen Nachweisen nicht reproduzieren | `separate-review-required` | Das Monitoring erhält die neue Beobachtung. Der gespeicherte Start bleibt unverändert. |

Falls der Start eine eigene Prüfung benötigt, untersuchen Sie ihn mit
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Zur Bestätigung übergeben Sie den exakten `data.digest` an
`omnitron stack revalidate sample dev --review <digest>`. Dadurch werden die
Container erneut geprüft. Ein Ersatzcontainer oder ein geänderter Owner, eine
geänderte Konfiguration oder ein geändertes Ingress-Binding blockiert die Bestätigung.
Keiner der beiden Schritte startet Anwendungen, stellt Container bereit, wählt ein
Release aus oder führt Migrationen aus.

### Neustart mit beibehaltener Infrastruktur {#restart-with-preserved-infrastructure}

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

Der Erhaltungsstart prüft die Release-Zulassung sowie die nativen Infrastrukturnachweise
erneut. Er überspringt Provisionierung, Setup, Migrationen, statische Uploads und
Umgebungsbereitstellung; bei einer Abweichung wird der Start verweigert. Eine Änderung
an der Runtime oder am Installationspfad kann den früheren Digest ungültig machen und
erfordert eine erneute Prüfung.

`stack stop --keep-infrastructure` wählt dauerhaft die Erhaltungsrichtlinie aus.
Ein einfacher Start oder Autostart kann sie nicht stillschweigend durch einen
Abgleich ersetzen. Ein explizites `--infrastructure reconcile` ist ein separat
geprüfter Provisionierungs-, Setup- und Migrationsvorgang. Siehe
[Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership) zur
Zuständigkeitsgrenze.

Vor einem ersten Start oder nach der Änderung einer Umgebung:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Derselbe Bericht erscheint in der Console unter **Stacks → Diagnose**. Das JSON enthält
`checkedAt`, `durationMs`, `status`, strukturierte `checks` und eine explizite
`deferred`-Abdeckung. Exit-Code `0` bedeutet, dass die Voraussetzungsprüfungen
bestanden wurden, möglicherweise mit geplanter Erstellung oder geplanten Downloads; `1`
bedeutet, dass Blocker gefunden wurden; `2` bedeutet, dass Nachweise unvollständig sind
oder die Anfrage fehlgeschlagen ist. Eine erfolgreiche Voraussetzungsprüfung bescheinigt
weder Datenbankmigrationen noch den Anwendungsstart. Es wird keine Provisionierung oder
Migration durchgeführt.

Lokale Docker-Prüfungen umfassen die deklarierte Container-Eigentümerschaft,
Spezifikationsänderungen, Gesundheit, Verfügbarkeit von Images und benannten Volumes,
Bind-Mounts sowie Host-Port-Konflikte. Prüfungen auf Remote-Zielhosts bleiben explizit
unvollständig; `infra inspect` und `node check` liefern ergänzende Nachweise. Die
Projektkonfiguration entspricht der geladenen Konfiguration des Daemons; laden Sie sie
nach dem Bearbeiten von Projektkonfigurationsdateien neu.

### Einen gestoppten Stack auf einen geprüften Node verschieben {#move-a-stopped-stack}

| Befehl | Was er feststellt |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Portierbare Deployment-Deklarationen auf der qualifizierten Build-Maschine erfassen. |
| `omnitron stack review-host-bindings <project> <stack>` | Öffentliche Host-Konfiguration und Unit-Digests für das Release und den Empfänger auslesen. |
| `omnitron host-config attest <profile>` und `omnitron host-config receive <ticket>` | Eine installierte private Konfiguration beglaubigen und eine kurzlebige passive Installation auf dem Linux-Empfänger autorisieren. |
| `omnitron stack install-host-configs <project> <stack>` | Die geprüften Host-Konfigurationen mithilfe des Empfänger-Tickets installieren. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Ausgegebene Monero-Mainnet-Subadressen anhand von gesalzenen Fingerabdrücken, die von der Standardeingabe gelesen werden, gegen eine Wallet prüfen. |
| `omnitron stack select-placement <project> <stack>` | Release und Empfänger eines gestoppten Stacks prüfen. Das Übergeben des zurückgegebenen Digests an `--review` zeichnet diese Platzierung auf. |

Eine Platzierungsentscheidung legt das Ziel fest. Überprüfen Sie nach dem Start den Runtime-Zustand und die Anwendungsdaten. [Release-Lebenszyklus](./releases.md)

## App-Lebenszyklus {#app-lifecycle}

`omnitron watch` steuert die Quellüberwachung für eine Anwendung. Verwenden Sie `omnitron watch status <app>`, um deren Registrierung zu prüfen, `omnitron watch suspend <app>`, um sie anzuhalten, während der Prozess läuft, und `omnitron watch resume <app> <receipt>`, um diese Registrierung für zukünftige Änderungen wiederherzustellen.

Diese Befehle akzeptieren ein `[app]`-Argument. Ohne Angabe einer Anwendung wirken sie auf **alle** verwalteten Apps.

`start`, `stop` und `restart` verwenden in 0.4.9 die Textausgabe. Sie lehnen `--json` und
`OMNITRON_OUTPUT=json` ab, bevor eine Aktion gestartet wird. Verwenden Sie `omnitron list --json`
für eine strukturierte Beobachtung des resultierenden Anwendungszustands.

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron start [app]` | Startet eine benannte App über den laufenden Daemon. Ein flottenweiter Start kann auch einen gestoppten Daemon starten. |
| `omnitron stop [app] [-f]` | Stoppt die ausgewählten Anwendungen. Übergeben Sie `--force`, um ein erzwungenes Stoppen anzufordern. |
| `omnitron restart [app]` | Stopp + Start |
| `omnitron reload [app]` | Lädt eine benannte überwachte Anwendung Kindprozess für Kindprozess neu. Klassische Anwendungen werden neu gestartet. Der aktuelle Sammelbefehl löst einen vollständigen Neustart aus. |

Verwenden Sie einen vollständigen Anwendungsnamen wie `omnitron start project/test/api` oder `omnitron stop project/test/api`, um die Anfrage auf eine Prozessgruppe zu beschränken. Eine bestehende Anwendung verwendet ihre registrierte Startdefinition, auch nach einem Neuladen des Projekts. Bei einem Kurznamen, den sich zwei Stacks teilen, muss der Operator den vollständigen Namen auswählen. Wenn ein registriertes Handle fehlt, akzeptieren Start und Neustart eine Deklaration aus dem passenden Projekt und Stack. Wenn ein benannter Start den Daemon nicht erreichen kann, wird er mit einem Fehler beendet. Das Starten des Daemons mit `omnitron up` kann ebenfalls seine konfigurierten Stacks starten. Verwenden Sie `omnitron stop all`, um jede verwaltete Anwendung anzusprechen. Diese Operationen erfordern einen reaktionsfähigen Daemon. Start und Stopp melden einen Verbindungsfehler mit einem Exit-Code ungleich null. In 0.4.9 kann ein Neustart nach der Meldung eines nicht verfügbaren Daemons den Exit-Code 0 zurückgeben; überprüfen Sie den beobachteten Anwendungszustand, anstatt sich allein auf diesen Exit-Code zu verlassen. Wenn die Verbindung nach dem Senden der Anfrage abbricht, prüfen Sie `omnitron list`, bevor Sie es erneut versuchen. Verwenden Sie `omnitron down` für ein explizites Herunterfahren des Daemons.

Ein benanntes `stop` steuert die aktuelle Prozessgruppe; es speichert **keinen**
dauerhaften Anwendungsausschluss in einem aktivierten Stack. Ein späterer Stack-Start oder eine Boot-Wiederherstellung
kann diese Anwendung wieder starten. Verwenden Sie eine erfolgreiche Stopp-Quittung nicht als
Garantie dafür, dass ein Port oder eine Workload-Identität für einen Ersatz verfügbar bleibt.
`stack stop` erfasst die dauerhafte Absicht für den **gesamten Stack**; es ist kein Ersatz
für den Ausschluss einer einzelnen Anwendung, während deren Geschwisterprozesse aktiv bleiben. Der
[Scoped-Owner-Vertrag](./backend-handoff.md#owner-compatibility) stellt die
zugrunde liegende Abgrenzung bereit, aber der öffentliche anwendungsbezogene Lebenszyklus legt diese
Garantie noch nicht offen.

## Informationen {#information}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron list` (Alias `ls`) | Eine Zeile pro App, dann eine pro Topologieprozess |
| `omnitron status` | Daemon-weite Übersicht (Apps, Uptime, Leader, Infrastruktur) |
| `omnitron config [--json]` | Gibt die aufgelöste Ecosystem-Konfiguration aus |
| `omnitron init [--force]` | Schreibt eine Starter-Konfiguration in das aktuelle Verzeichnis. Das Überschreiben einer bestehenden Konfiguration erfordert eine Bestätigung oder ein explizites `--force`. |
| `omnitron init --existing --check` | Zeigt eine Vorschau der Framework-Deklarationen und der Konfiguration für ein bestehendes Paket oder einen Workspace. |
| `omnitron init --existing` | Schreibt eine leere Anwendungs- und Stack-Konfiguration für die Registrierung. |

Das Abbrechen der Überschreibungsabfrage mit Ctrl+C behält die bestehende Konfiguration bei und beendet den Vorgang mit Status `130`. Ein nicht-interaktives Ersetzen erfordert `--force`. Ab Omnitron 0.4.15 wählen `--automation`, `--database` und `--service` unabhängige Fähigkeiten für ein neues [Starter-Projekt](./projects.md#choose-a-project) aus. Für bestehende Workspaces folgen Sie der [Anleitung zur Registrierung](./projects.md#bring-an-existing-project).

**Die Kindzeilen von `omnitron list` lesen.** Jede eingerückte Zeile ist
ein Eintrag der Prozesstopologie der App, und zwei ihrer Spalten sagen
etwas aus, was eine einzelne Zahl nicht ausdrücken kann.

Ein Pool-Eintrag — also einer, der `instances > 1` deklariert — führt mehrere
Prozesse aus, und die Zeile gibt eine ihrer PIDs aus, daher zeigt sie auch
ihre aktuelle Worker-Anzahl an: `transform (worker) ×2`. Wenn diese Anzahl
von der in der Topologie deklarierten abweicht, wird sie als `×1/2` in
Gelb dargestellt; `doctor` meldet dieselbe Abweichung als Befund.

`RST` zeigt `-` an, nicht `0`, wenn die Neustarts dieser Zeile nicht gezählt werden.
Der Supervisor führt einen Neustartzähler pro Kindprozess, und ein Pool ist kein
Supervisor-Kindprozess, daher lautet die ehrliche Antwort für eine Pool-Zeile, dass sie
nicht erfasst wird. `0` würde „nie neu gestartet“ und „nicht gezählt“
gleich aussehen lassen.

`UPTIME` ist die Laufzeit des Prozesses, dessen PID in der Zeile ausgegeben wird —
nicht die der App. Ein Kindprozess, der vor einer Stunde unter einer App neu gestartet wurde,
die seit einer Woche läuft, zeigt eine Stunde an.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Der Befehl verwendet dieselben begrenzten Kollektoren wie Console **System**. Ein benannter Node wird über das authentifizierte Mesh abgefragt. JSON enthält das Ziel, den Erfassungszeitpunkt, die Vollständigkeit und den vollständigen Snapshot. Prüfen Sie `snapshot.unanswered` auf Fehler einzelner Kollektoren. Exit-Code 1 weist auf einen nicht verfügbaren, veralteten oder unvollständigen Messwert oder auf eine zu weit vorgehende Host-Uhr hin. Das JSON enthält dennoch jede erfolgreiche Messung.

Ein Stack-Start gibt sein Ergebnis ebenfalls im JSON-Format aus. `outcome: "confirmed"` erfordert einen laufenden Stack, dass jede gemeldete Anwendung online ist und keine Infrastruktur oder Nodes fehlen. Eine Teilantwort enthält die betroffenen Ressourcen und setzt Exit-Code 1. Ein Transport-Timeout lässt das Ergebnis unbestätigt. Prüfen Sie den Stack und den Deployment-Verlauf, bevor Sie die Anfrage wiederholen.

## Monitoring {#monitoring}

Der Resident-Modus verwendet unabhängige Owner- und Backend-Guardian-Dienste. Siehe [Backend-Austausch](./backend-handoff.md#independent-os-supervision) für Vorbereitung, Absturzwiederherstellung, Systembereich und Grenzen bei Owner-Ausfällen.

### `omnitron logs [app]` {#omnitron-logs-app}

Protokolle fortlaufend anzeigen. Lassen Sie `[app]` weg, um das eigene Protokoll des Daemons zu lesen.

| Option | Wirkung |
| ------ | ------- |
| `-f, --follow` | Neue Einträge streamen |
| `-n, --lines <N>` | Letzte N Einträge anzeigen (Standard `50`) |
| `-l, --level <lvl>` | Ein Mindestschweregrad für `trace`, `debug`, `info`, `warn`, `error` oder `fatal`. Verwenden Sie `unknown` oder ein anwendungsdefiniertes Level für eine exakte Übereinstimmung. |
| `-g, --grep <pattern>` | Nach Nachrichten-Regex filtern |
| `--file` | Aus Protokolldateien lesen (automatischer Fallback, wenn der Daemon offline ist) |
| `--node <name-or-id>` | Replizierte Datensätze von einem registrierten Remote-Node lesen; greift niemals auf lokale Dateien zurück |

Verwenden Sie für die Produktionsdiagnose das vollständige Anwendungs-Handle:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` löst einen Node-Namen oder ein eindeutiges ID-Präfix über die Registry auf und verwendet
denselben `OmnitronLogs.streamLogs`-Vertrag wie Console. `--node` und `--file`
schließen sich gegenseitig aus. Lassen Sie `--node` für die lokale Maschine weg. Die JSON-Ausgabe erfasst
die Quelle und den Node; ein leeres Ergebnis beweist nicht, dass keine Anfrage stattgefunden hat.

### `omnitron monit` {#omnitron-monit}

Live-TUI-Dashboard — Terminal-App, die CPU / RSS / Neustartzähler pro Prozess
in Echtzeit anzeigt. Beenden mit `q`.

### `omnitron health [app]` {#omnitron-health-app}

Zusammengesetzter Zustandsbericht aus `titan-health`-Indikatoren.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Momentaufnahme der aktuellen CPU-, Speicher-, Latenz- und RPC-Zähler.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Prüft den von der Anwendung gemeldeten Zustand, die deklarierte Bereitschaft und die HTTP/TCP-Verfügbarkeit.
Ein laufender Prozess oder HTTP 200 kann eine fehlgeschlagene Anwendungsprüfung nicht überschreiben. Ohne
App-Namen werden jede lokale Anwendung und die deklarierte Stack-Infrastruktur einbezogen.

Verwenden Sie `omnitron --json health-check [app]` für denselben strukturierten Bericht. Sowohl der
Text- als auch der JSON-Modus werden mit Status 1 beendet, wenn eine Prüfung beeinträchtigt oder fehlerhaft ist;
die JSON-Ausgabe behält die einzelnen Prüfungen und ihre Gründe bei.

### `omnitron discover` {#omnitron-discover}

Durchsucht Docker + SSH auf bekannten Hosts nach von Omnitron verwalteten Prozessen,
die noch nicht in der Registry enthalten sind. Nützlich bei der Migration in einer bestehenden
Flotte.

## Skalierung {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Ändert die Größe eines deklarierten Prozess-Pools in einer laufenden Bootstrap-Anwendung. Der Prozessname
ist erforderlich; klassische Anwendungen und Singleton-Prozesse können nicht in der Größe geändert werden.
Die Anzahl muss eine positive sichere Ganzzahl sein. Ein fester Pool akzeptiert Werte von 1 bis zu seinem
konfigurierten `maxInstances` (die deklarierte Größe, wenn kein Maximum konfiguriert ist).
Ein automatischer Pool behält seine deklarierte Anfangsgröße als Minimum bei und verwendet sein
konfiguriertes Maximum oder das Vierfache seiner Anfangsgröße, wenn kein Maximum angegeben ist.

Dies ändert die Runtime-Zugehörigkeit bis zum Neustart. Es schreibt die Anwendungskonfiguration
nicht um; ein Neustart stellt die deklarierte Größe wieder her, und die automatische Skalierung bleibt
aktiv. Das Ergebnis meldet die beobachtete Anzahl des ausgewählten Pools. Für Agenten
gibt `omnitron --json scale <app> <count> --process <name>` die Anfrage,
Beobachtung und `lifetime: "until-restart"` zurück. Wenn bei einer gesendeten Anfrage ein Timeout auftritt oder
ihr Ergebnis unbekannt ist, prüfen Sie diesen Pool vor einem erneuten Versuch.

Der Owner muss `processPoolResize@1` ankündigen. Ein älterer Owner lehnt die Anfrage ab,
ohne die Anwendung zu verändern. Allein das Aktualisieren des Backends fügt diese
Fähigkeit einem laufenden Owner nicht hinzu.

## Diagnose {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Ein Durchlauf über die gesamte Installation, der Probleme samt den
Belegen, die sie identifizieren, sowie dem Befehl zu ihrer Behebung meldet.

Er liest die Datenbank direkt aus statt über den Daemon,
da ein Daemon, dessen Schema verloren gegangen ist, RPCs
weiterhin problemlos beantwortet.

**Was geprüft wird.** Die `id` jedes Befunds beginnt mit dem Bereich, aus dem
er stammt; diese Tabelle entspricht daher genau der Liste, die auch die Ausgabe verwendet:

| Bereich | Was geprüft wird |
| ---- | ---------------- |
| `daemon` | Ob er antwortet, wie schnell, ob er kürzlich neu gestartet wurde und ob er Metriken aggregiert |
| `app` | Verwaltete Apps und ihre Subprozesse sowie die von ihnen beanspruchten Ports im Vergleich zu den Ports, auf denen sie antworten |
| `disk` | Freier Speicherplatz auf dem Dateisystem der Instanz sowie Linux-RAID- oder NVMe-Zustand. [Speicherwarnung untersuchen](./diagnostics.md#host-storage-health). |
| `infra` | Infrastruktur-Container, ihr Zustand, ihre veröffentlichten Ports sowie vom Stack getrennte Container |
| `db` | Erreichbarkeit, die vom Daemon benötigten Tabellen, ausstehende Migrationen und eine Tabelle, die aufgebläht statt bloß groß ist |
| `build` | Quelltexte, die neuer als ihr Build-Output sind, noch nie gebaute Quelltexte sowie ein Daemon, der älter ist als der Build, den er ausführt |
| `webapp` | Ob die Konsole ausgeliefert wird und ob ihr Proxy den Daemon erreicht |
| `logs` | Eine einzelne Meldung, die die Fehler des Tages dominiert; Wiederholungen, die dominieren, ohne dass eine einzelne Meldung dominiert; doppelt gespeicherte Zeilen; ein Vorgang, der unbegrenzt wiederholt wird |
| `alerts` | Aktivierte Alarmregeln, deren Ausdruck niemals auslösen kann |
| `metrics` | Ob überhaupt CPU- oder Speicher-Messwerte eintreffen |
| `project` | Die Konfiguration jedes registrierten Projekts, direkt aus der Datei statt vom Daemon gelesen |
| `auth` | Welche RPC-Methoden ohne Zugangsdaten antworten und ob der Daemon außerhalb dieses Hosts erreichbar ist |
| `doctor` | Eine Prüfung, die aus eigenem Grund fehlgeschlagen ist, damit eine Lücke niemals unbemerkt bleibt |

| Option | Auswirkung |
| ------ | ------ |
| `--json` | Maschinenlesbare Ausgabe (siehe unten) |

Der Exit-Code ist `1`, sobald ein Befund den Schweregrad `error` hat, sodass
sich der Befehl als CI-Gate eignet.

**Was „keine Probleme gefunden“ bedeutet.** Eine Prüfung, die nicht ausgeführt
werden kann, wird getrennt von einer Prüfung gemeldet, die gelaufen ist und nichts gefunden hat:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Eine nicht erreichbare Datenbank zieht fünf Prüfungen mit sich, und ein
nicht antwortender Daemon sieben. Ohne diesen Abschnitt sehen eine
stille Lücke und ein sauberes Ergebnis in der Ausgabe identisch aus, weisen aber
für den Betrieb in entgegengesetzte Richtungen.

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
geprüft“. Ein Gate, das nur `ok` auswertet, kann eine intakte
Installation nicht von einer ungeprüften unterscheiden.

Befunde tragen eine stabile `id` — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` und so weiter. Ein `skipped`-Eintrag nennt die
ID, unter der seine Prüfung gemeldet hätte, oder `prefix.*`, wenn eine Prüfung
mehrere meldet.

`project.config-unloadable` sollte man kennen, bevor man darauf stößt:
Der Daemon verweigert den Start mit einer Konfiguration, die er nicht laden kann,
anstatt ohne Apps zu starten – dieser Befund entspricht also dem, was Ihnen ein fehlgeschlagenes
`omnitron up` im Verzeichnis dieses Projekts gemeldet hätte. Die
Prüfung liest die Dateien direkt aus, statt den Daemon zu fragen, weil ein
Daemon, der eine vor Stunden geladene Konfiguration im Speicher hält, nicht erkennen kann,
dass die Datei seither bearbeitet wurde.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Tiefgehende Diagnose für eine App — bereitgestellte Dienste,
Speicheraufschlüsselung, ausstehende Anfragen.

| Option | Auswirkung |
| ------ | ------ |
| `--graph` | Live-DI-Abhängigkeitsgraph statt Speicher/Diensten rendern |
| `--format <mermaid|dot|json>` | Graph-Format (Standard `mermaid`) |
| `--focus <token>` | Den Graph auf ein Token + dessen Abschluss (Closure) beschränken |
| `--direction <ancestors|descendants|both>` | Richtung des Abschlusses (Standard `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Eine RPC-Methode auf einer verwalteten App aufrufen:

```bash
omnitron exec api users findById u_42
```

Argumente werden als JSON geparst, wenn sie wie JSON aussehen, andernfalls
als Strings.

### `omnitron env <app>` {#omnitron-env-app}

Aufgelöste Umgebungsvariablen für eine App anzeigen (nach Zusammenführung
der Projekt-, Stack- und App-spezifischen Überschreibungen).

## Entfernte Daemons {#remote-daemons}

Verwenden Sie dieselben [Rollen- und Prozessprüfungen](#check-a-running-node) für lokale und entfernte Nodes.

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Ein Remote registrieren (Standard-Port `9700`) |
| `omnitron remote remove <alias>` | Registrierung aufheben |
| `omnitron remote list` | Registrierte Remotes auflisten |
| `omnitron remote status <alias>` | Laufende Rollen, Owner-Beobachtungen und Anwendungsprozesse inspizieren |

## Flottenoperationen {#fleet-operations}

Über alle Remotes (und den lokalen Daemon) aggregieren.

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron fleet status` | Status über die gesamte Flotte |
| `omnitron fleet health` | Zustand über die gesamte Flotte |
| `omnitron fleet metrics` | Aggregierte Metriken über die gesamte Flotte |

Für ein registriertes Linux-System folgen Sie [Auslieferung und Übergang](./cluster.md#linux-system-delivery).
Für Anwendungs-Assets siehe [Gateway-Staging und -Veröffentlichung](./releases.md#prepare-gateway).

## Cluster (Leader-Wahl) {#cluster-leader-election}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron cluster status` | Bestätigte Autorität, Grund, Lease-Aktualität, Epoche und empfängergeschützte Operationen. Unterstützt `--json` |
| `omnitron cluster step-down` | Das aktuelle Lease als Administrator freigeben |

Cluster-Operationen erfordern `cluster.enabled: true` in der
Daemon-Konfiguration.

## Secrets (verschlüsselt im Ruhezustand) {#secrets-encrypted-at-rest}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron secret set <key>` | Ein Secret über verborgene Terminaleingabe oder stdin speichern |
| `omnitron secret set <key> --stdin` | Explizite stdin-Eingabe für Automatisierung |
| `omnitron secret get <key>` | Ein entschlüsseltes Secret auslesen |
| `omnitron secret list` | Alle Schlüssel auflisten (Werte verborgen) |
| `omnitron secret delete <key>` | Ein Secret löschen |

Der Daemon speichert einen verschlüsselten Umschlag in seinem SQLite-State-Store; das frühere
`~/.omnitron/secrets.enc` dient als Legacy-Migrationsquelle. Ein laufender Daemon besitzt die
Schreibhoheit über den Vault. Ein abgelehnter RPC-Schreibvorgang fällt niemals darauf zurück, seine Dateien direkt zu ändern.

Lassen Sie den Wert weg, um ihn ohne Echo im Terminal einzugeben, oder speisen Sie ihn aus einer sicheren
Quelle über stdin ein. Die Eingabe ist auf 64 KiB begrenzt; ein abschließendes LF oder CRLF wird entfernt.
Leere Eingaben sowie widersprüchliche Quellen (positional und `--stdin`) werden abgelehnt. Positionale
Werte bleiben kompatibel, geben jedoch eine Warnung aus, da Shell-Verlauf und Prozessargumente
sie offenlegen können. `secret get` gibt den Wert bewusst aus; verwenden Sie den Befehl
nur, wenn diese Ausgabe beabsichtigt ist.

Halten Sie Referenzen in der Projektkonfiguration fest, zum Beispiel
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referenzen schränken ein,
welche Anwendung den Wert erhält. Hinterlegen Sie keine Zugangsdaten in Quelldateien,
Frontend-Bundles oder Befehlsargumenten. Verschlüsselung im Ruhezustand entbindet nicht davon,
die Vault-Passphrase, State-Backups und das Host-Konto zu schützen.

Das Remote-Deployment sendet aufgelöste Konfiguration und Migrationsumgebung über
den SSH-stdin-Kanal von Xec, anstatt Zugangsdaten in Befehlsargumente einzubetten.
Das bestehende Deployment-Lease schützt diese Operationen weiterhin. Die Node-Konfiguration
wird in privaten Dateien (0600) materialisiert, sodass Anwendungen unabhängig
vom Controller neu starten können; ein Administrator dieses Hosts kann sie lesen. Die Migrationsausgabe
nutzt den gemeinsamen Diagnose-Redactor, Anwendungen müssen jedoch weiterhin vermeiden, selbst
Secret-Werte auszugeben. Fehlgeschlagene oder unterbrochene Migrationen werden nicht automatisch
wiederholt: Prüfen Sie ihr Ledger, bevor Sie entscheiden, ob Sie sie erneut ausführen.

## Deployment {#deployment}

### Stack-Deployment und Rollback {#stack-deployment-and-rollback}

Stellen Sie ein erstelltes Release mit `omnitron stack start <project> <stack> --release <id>` bereit.
Die Rückkehr zu einem früheren Release nutzt denselben Ablauf mit der geprüften vorherigen
ID. Admission, anwendbare Transferprüfungen und Readiness gelten weiterhin. Für einen lokalen Stack finden Sie unter [Einen lokalen Stack anheften](./releases.md#pin-a-local-stack) Hinweise zu Vorbereitung, kontrolliertem Wechsel und Rollback.

`omnitron deploy app` und `omnitron rollback` sind beibehaltene Ablehnungsbefehle: Sie beenden sich
mit einem Exit-Code ungleich null, ohne Anwendungen zu verändern. Ihr früherer App-bezogener Pfad konnte aktuellen
Code neu starten, aber weder eine angeforderte Version installieren noch ein früheres
Artefakt wiederherstellen. Die entsprechenden RPC-Mutationen lehnen ebenfalls ab, bevor Datenbank- oder Prozessänderungen
stattfinden. Durch die Akzeptanz eines Strategie-Labels in einem historischen Datensatz wird kein Rolling-, Blue-Green- oder Canary-Rollout impliziert.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Erstellt ein Anwendungsartefakt, ohne es auszuliefern oder zu starten. Um ein Release
mit Source-Commits, Manifesten und Gates zu erstellen, verwenden Sie `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Zeigt die Tor-Hidden-Service-Onion-Adressen für den laufenden
Stack an. Top-Level-Befehl; keine Flags.

## Infrastruktur {#infrastructure}

Verwalten Sie Infrastruktur-Container (Postgres / Redis / MinIO /
benutzerdefiniert), die gemäß `omnitronConfig.infrastructure` jeder App bereitgestellt werden.

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron infra up` | Alle Infra-Dienste bereitstellen und starten |
| `omnitron infra down` | Von der aktuellen Standalone-Konfiguration verwaltete Container entfernen und deren Volumes beibehalten. Die veraltete Option `--volumes` wird abgelehnt. |
| `omnitron infra status [--stack <project>/<stack>]` (Alias `infra ps`) | Diesen Host inspizieren oder einen registrierten Stack auflösen und seine lokalen Container bzw. Remote-Beobachtungen pro Node anzeigen. [Inventar lesen](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Logs für einen oder alle Infra-Dienste anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--dry-run]` | In einem Standalone-Ökosystem die ausgewählten Anwendungen auf Paket-Migrationsskripte auflösen und jedes Paket einmal in Abhängigkeitsreihenfolge ausführen. Vorschau der Pakete mit `--dry-run`. Ein fehlschlagendes Skript stoppt die Sequenz und identifiziert die zugehörige Anwendung. |
| `omnitron infra reset --yes` | Verwaltete Container unter Verwendung ihrer bestehenden Volumes neu erstellen. |

Direkte Infrastruktur-Mutationen erfordern eine Standalone-Installation. Verwenden Sie bei Projekten, die benannte Stacks deklarieren, den Projekt- und Stack-Lebenszyklus, um Container bereitzustellen oder zu entfernen. Ein eingebundener Node erfordert eine Zulassung (Admission) über das Cluster-Lifecycle-Protokoll. Direkte Container-Operationen prüfen die Eigentümerschaft und verwenden vor dem Entfernen die beobachtete Docker-ID.

## Pipelines (Xec-Automatisierung) {#pipelines-xec-automation}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron pipeline check <file>` | Eine JSON-Definition und ihren Abhängigkeitsgraph offline validieren. |
| `omnitron pipeline list` | Alle Pipelines auflisten |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Eine JSON-Definition erstellen oder ihre geprüfte Revision ersetzen, ohne gleichzeitige Änderungen zu überschreiben |
| `omnitron pipeline run <id> [--params-file <file>]` | Die aktuelle Revision lesen und zur Ausführung einreichen |
| `omnitron pipeline status <runId> [--json] [--output]` | Schritte, Versuche, Status und optional gespeicherte Ausgaben inspizieren |
| `omnitron pipeline cancel <runId>` | Abbruch anfordern und die verwaltete Ausführung abwarten |

Alle Pipeline-RPC-Methoden erfordern `admin`. Parameter sind Daten, keine Quellcode-Ersetzungen. Fehlgeschlagene, abgebrochene und unterbrochene Läufe erzeugen beim Statusbefehl einen Exit-Code ungleich null. Siehe [Xec-Automatisierung](./automation.md) für Definitionen, Grenzen und Wiederherstellungsverhalten.

## Backups {#backups}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron backup create [database]` | Sichert eine einzelne Datenbank oder ohne Argument jede lokal bereitgestellte Stack-Datenbank |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Erfasst den aktuellen Objektinhalt eines Buckets |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Erfasst die Onion-Identität eines Stacks |
| `omnitron backup full` | Durchläuft Stack-Datenbanken, deklarierte MinIO-Buckets, Tor-Schlüssel und den Daemon-Status auf diesem Host |
| `omnitron backup list` | Listet Backups mit ihrer ID, ihrem Stack, Ziel und Bucket auf |
| `omnitron backup restore <id>` | Stellt den Zustand am erfassten Ursprung wieder her |
| `omnitron backup schedule <target> <cron>` | Plant eine Datenbank, `all` (alle Datenbanken) oder einen `full`-Durchlauf |
| `omnitron backup schedules` | Zeigt konfigurierte Zeitpläne, ihr letztes Ergebnis und den nächsten Lauf an |
| `omnitron backup unschedule <target>` | Entfernt einen Zeitplan |

Um eine lokale Datenbank von einem wiederkehrenden `all`- oder `full`-Durchlauf auszunehmen, konfigurieren Sie einen
[Ausschluss für geplante Datenbank-Backups](./configuration.md#scheduled-database-exclusions)
auf dem Daemon, dem der Zeitplan gehört. `omnitron backup schedules` kennzeichnet
Datenbanken, die nur für manuelle Backups verfügbar sind. Die JSON-Ausgabe enthält die geladenen
`scheduledDatabaseExclusions` sowie die `excludedDatabases` jedes Durchlaufs. Ein manuelles
`omnitron backup create catalog/dev/cache` erfasst die ausgewählte Datenbank weiterhin.

Geben Sie für Ressourcen-Backups das Projekt und den Stack explizit an. Infrastruktur, die
beibehalten wird, während Anwendungsschreibprozesse gestoppt sind, bleibt adressierbar. Der Daemon prüft
die Container-Zugehörigkeit und verwendet dessen unveränderliche ID. Der Archivindex erfasst
Projekt, Stack und Bucket; eine Wiederherstellung lehnt einen nicht verfügbaren Ursprung ab, anstatt
einen anderen Stack zu wählen. Ältere Archive ohne Ursprungsmetadaten erfordern genau
ein infrage kommendes lokales Ziel. Ältere Objektarchive beziehen sich auf den Bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Erstellung und Wiederherstellung erfordern Administratorrechte. CLI- und Console-Clients teilen sich den
`OmnitronBackups`-Netron-Vertrag; `createArtifactBackup` akzeptiert
`{ project, stack, kind: 'storage-objects', bucket }` oder
`{ project, stack, kind: 'tor-keys' }`.

Ein `full`-Durchlauf meldet jedes Ziel unabhängig, einschließlich nicht deklarierter Bucket-Bestände
und Fehler. Er deckt bereitgestellte Ressourcen auf dem empfangenden Daemon ab;
entfernte Daemons werden nicht automatisch kontaktiert. Der MinIO-Bucket-Bestand stammt
aus den im Stack deklarierten `buckets`. Eine explizite Artefakterfassung kann einen anderen
Bucket auf demselben bereitgestellten Dienst benennen.

Objektinhalte werden mit begrenzter Parallelität über die gemeinsame Backup-Pipeline gestreamt.
Jeder Vorgang besitzt ein privates Verzeichnis für Zugangsdaten; Zugangsdaten erscheinen nicht in
Host-Befehlsargumenten. Ein Snapshot wird erst nach Übertragung und Archivvalidierung
veröffentlicht. Bestandsänderungen während des Kopiervorgangs, nicht unterstützte Objektnamen und Namen,
die auf einem portablen Dateisystem kollidieren, führen zu einem expliziten Fehler.

Diese Objektarchive bewahren die aktuellen Bytes, jedoch keine S3-Versionshistorie, Richtlinien,
Objektmetadaten oder Tags. Ein vollständiger Durchlauf ist kein atomarer Snapshot über mehrere Dienste hinweg.
Versetzen Sie Schreibprozesse in den Ruhezustand, wenn Anwendungskonsistenz erforderlich ist. Eine Wiederherstellung überschreibt die
archivierten Keys, lässt andere Keys unberührt und setzt einen vorhandenen Bucket voraus. Wird die Wiederherstellung
unterbrochen, gleichen Sie das Ziel ab, bevor Sie Schreibprozesse wieder aufnehmen.

Datenbank-Dumps verwenden eine private Staging-Datei und ein einheitliches Zeitlimit für den lokalen Prozess,
die Komprimierung, Dateischreibvorgänge und die Veröffentlichung. Das Standard-Zeitbudget für Datenbankübertragungen beträgt
30 Minuten pro Dump oder Wiederherstellung. Konfigurieren Sie es auf jedem Daemon wie in der
[Richtlinie für Datenbank-Backups](./configuration.md#database-backup-policy) beschrieben. Das Ziel
wird exklusiv erstellt; eine vorhandene Datei wird niemals überschrieben. Dateiinhalt und
das übergeordnete Verzeichnis werden synchronisiert, bevor eine erfolgreiche Veröffentlichung bestätigt wird. Kann die Veröffentlichung
oder Indexierung nicht bestätigt werden, bleibt ein vollständiges Ziel erhalten und der Fehler
nennt die Datei sowie die bestehende Unklarheit. Prüfen Sie diesen Pfad und den Backup-Index, bevor
Sie den Vorgang wiederholen.

Historische `.meta.json`-Einträge werden erst entfernt, nachdem der SQLite-Index dieselbe
Identität und dieselben Metadaten dauerhaft bestätigt hat. Ein Datenbankfehler, ein widersprüchlicher Eintrag oder
eine fehlgeschlagene Dateientfernung behält die Quelle für einen späteren Wiederholungsversuch bei. Dies schützt den Index;
es überprüft nicht, ob ein Archiv die Daten seiner Anwendung wiederherstellen kann.

Fehlgeschlagene Anfragen, eine teilweise Erfassung und ein leerer Erfassungsdurchlauf liefern einen CLI-Exit-Code
ungleich null zurück. Wiederherstellungen und Änderungen an Zeitplänen erfordern eine positive Bestätigung.
Lesebefehle unterscheiden fehlende Diagnosedaten von einem leeren Index und zeigen auch dann
nicht abgedeckte Stacks an, wenn keine Backups oder Zeitpläne vorhanden sind. Ein zuvor fehlgeschlagener
geplanter Durchlauf bleibt in einer ansonsten erfolgreichen Statusabfrage als Warnung bestehen.

`omnitron backup schedules` meldet neben den Zeitplänen und ihren letzten Ergebnissen auch das effektive
Zeitbudget für Datenbankübertragungen; `--json` gibt dieselben Diagnosedaten zurück.
Ein abgelaufenes Budget gilt als fehlgeschlagener Vorgang, niemals als erfolgreiches Teil-Backup.
PostgreSQL-Wiederherstellungen ignorieren persönliche `psql`-Startdateien und stoppen beim ersten SQL-Fehler.
Weder ein SQL-Fehler noch eine Zeitüberschreitung macht bereits auf das Ziel angewendete Anweisungen rückgängig:
Die Wiederherstellung erfolgt nicht in einer einzelnen Transaktion. Lassen Sie Schreibprozesse gestoppt und
prüfen Sie das Ziel, bevor Sie entscheiden, ob Sie erneut wiederherstellen oder auf andere Weise retten.

Das Beenden eines lokalen Docker-Clients beweist nicht, dass sein Befehl im Container
gestoppt wurde. Die Pipeline meldet eine offene Bereinigung, anstatt eine Beendigung zu behaupten.
Das Datenbankbudget gilt für jeden PostgreSQL-Dump und jede PostgreSQL-Wiederherstellung auf diesem Daemon;
S3-Übertragungen und Tor-Archive haben eigene Grenzwerte. Datenbankbezogene Überschreibungen und eine
verifizierte Beendigung von Exec-Prozessen im Container sind nicht implementiert.

### Einen Vorgang prüfen und abgleichen {#backup-operation-recovery}

**Verfügbar ab Omnitron 0.4.13.** Diese Befehle machen den bestehenden
`OmnitronBackups`-Vorgangsvertrag zugänglich. Sie verwenden dieselben Belege wie der Controller;
es gibt keine separate CLI-Job-Registrierung.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` listet unvollendete Backup- und Wiederherstellungsversuche auf. Mit einer vollständigen UUID
liest der Befehl diesen Versuch einschließlich seines abschließenden Verlaufs aus. Die Prüfung ist schreibgeschützt.
Abbruch und Abgleich erfordern Administratorrechte sowie genau die Revision,
die geprüft wurde. Eine veraltete Revision schlägt fehl, ohne eine neuere abzurufen und
die Aktion zu wiederholen.

`reconcile` beobachtet dieselbe Ausführung; es wiederholt niemals einen Dump oder eine Wiederherstellung.
`cancel` fordert den Eigentümer auf, diesen Versuch zu stoppen, und wartet auf dessen zeitlich begrenzte Bestätigung.
Ein erfolgreicher Abgleich kann ein **fehlgeschlagenes** Backup zurückgeben: Das bedeutet, dass die gestoppte
Ausführung bestätigt wurde, nicht dass ein Archiv erstellt wurde. Ein unvollendetes oder unbekanntes
Ergebnis liefert einen Exit-Code ungleich null und `BACKUP_OUTCOME_UNCONFIRMED`, mit dem vollständigen
Beleg im JSON-Fehler. Ein ungeprüfter Versuch behält seine Ressourcenbeanspruchung. Keiner der beiden Befehle stuft
ein unvollständiges Archiv hoch oder erfindet eine Container-ID, wenn deren Erstellung nicht bestätigt wurde.

In einem mit `982499fb` gebauten Backend trägt eine abgelaufene Datenbankübertragung den
Code `BACKUP_DEADLINE_EXCEEDED`. Lesen Sie den `state`, bevor Sie handeln. Ein Beleg mit `failed`
bestätigt, dass die Ausführung beendet wurde. Ein Beleg mit `unknown` bedeutet, dass die Frist
abgelaufen ist und die Ausführung noch abgeglichen werden muss. Die Vorgangs-UUID verknüpft den
Beleg mit der Daemon-Diagnose samt Übertragungsphase und Archivgröße in Bytes.
Schlagen Sie bei früheren Builds den zugehörigen geplanten Durchlauf oder Daemon-Fehler nach,
wenn ein Beleg nur `BACKUP_FAILED` meldet.

### Ein unbekanntes Backup überprüfen {#backup-unknown-review}

**Verfügbar ab Omnitron 0.4.13.** Wenn der Executor-Abgleich das Ergebnis eines
Datenbank-Backups nicht feststellen kann, kann ein Administrator `omnitron backup acknowledge`
verwenden, um ein neues Backup zuzulassen, ohne zu behaupten, dass das alte erfolgreich war, fehlgeschlagen ist oder gestoppt wurde:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Der Befehl protokolliert den authentifizierten Akteur, den Grund, den Zeitstempel und die geprüfte
Revision im ursprünglichen Beleg. Dessen Zustand bleibt `unknown`; es gibt weder einen
Abschlussnachweis noch ein zertifiziertes Archiv. Vorhandene Archive und offene Staging-Dateien
bleiben unberührt. Die alte Vorgangs-ID kann nicht erneut ausgeführt werden. Eine **neue** Backup-ID darf
die Datenbank beanspruchen, während Wiederherstellung und andere Auswirkungen auf diese Ressource blockiert bleiben,
bis ein nativer Abgleich bestätigt, dass die alte Ausführung gestoppt wurde oder nicht mehr vorhanden ist.
Der Controller lehnt die Überprüfung ab, solange er den Versuch noch besitzt oder einen
Runtime-Handover vorbereitet. `backup operations` zeigt überprüfte unbekannte Versuche weiterhin an.

Ein Exit-Code von null bestätigt nur, dass die Überprüfung festgeschrieben wurde. Prüfen Sie nach einer unterbrochenen
Antwort den ursprünglichen Beleg, anstatt die Entscheidung mit einer neueren
Revision zu wiederholen. Abbruch und Abgleich behalten ihre eigenen Ergebnisprüfungen bei.

Bei einem Controller vor Einführung dieses RPC verwendet `--offline` dasselbe Vorgangsjournal.
Dies setzt voraus, dass alle verwalteten Dienste über den regulären Lebenszyklus gestoppt wurden,
der erfasste Eigentümer sauber heruntergefahren wurde sowie native Prozessnachweise vorliegen und eine
Runtime ausgewählt ist, die Backup-Überprüfungen unterstützt. Der Befehl stoppt Dienste **nicht** selbst. Bereiten Sie
vor diesem Pfad das Wartungsfenster und das Rollback vor; der reguläre Online-Befehl
erfordert bei einem unterstützenden Controller keinen Shutdown.

Sobald eine Überprüfung protokolliert ist, verweigern Runtime-Auswahl, Backend-Austausch und Wiederherstellung
jeden Controller, der deren Verlauf und Wiederherstellungsbeschränkung nicht bewahren kann.
Ein Rollback muss ein kompatibles Backend beibehalten, selbst wenn Anwendungs-Releases oder der
Ausführungseigentümer zu ihren vorherigen Versionen zurückkehren. Dies ist eine Zulassungsentscheidung,
keine Reparatur des fehlenden Ausführungsbelegs.

Zeitpläne bleiben über Daemon-Neustarts hinweg erhalten; sie laufen nicht, während der Daemon gestoppt ist.
Aktive Erfassungen, Wiederherstellungen und geplante Aufbewahrungsbereinigungen blockieren eine Backend-Übergabe. Die Vorbereitung
pausiert die Zulassung neuer Zeitpläne, und eine abgebrochene Übergabe aktiviert gespeicherte Zeitpläne wieder.

Omnitron 0.4.9 grenzt außerdem explizite `OmnitronBackups.deleteBackup`-Vorgänge
ab. Das Entfernen von Archiven erfolgt asynchron, sodass das Löschen großer Dateien weder
RPC noch Heartbeats blockiert. Wiederherstellung und Löschung eines Archivs werden serialisiert; unabhängige
Archive bleiben unabhängig. Eine Löschung wird erst bestätigt, nachdem sowohl die Dateien als auch
der Indexeintrag entfernt wurden. Prüfen Sie im Fehlerfall die gemeldete ID vor einem erneuten Versuch:
Dateien können bereits fehlen, während der Index noch eine unvollständige Bereinigung festhält.
Das Auflisten schließt eine solche Löschung niemals implizit ab.

## Kubernetes {#kubernetes}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Listet Kubernetes-Pods auf |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Skaliert ein Deployment |

## Nodes (Infrastrukturmaschinen) {#nodes-infrastructure-machines}

Registrieren Sie physische oder virtuelle Maschinen für Fleet-Operationen und
Remote-Deployments. Anders als `remote daemons` sind Nodes SSH-Ziele, auf
denen möglicherweise ein Daemon läuft oder auch nicht.

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron node list` (Alias `ls`) | Registrierte Nodes und zuletzt beobachtete Konnektivität. `--json` gibt vollständige IDs in `data.nodes` zurück. |
| `omnitron node add ...` | Node registrieren (siehe Flags unten) |
| `omnitron node update <id> ...` | Node aktualisieren |
| `omnitron node remove <id>` (Alias `rm`) | Node entfernen |
| `omnitron node check [id]` | Konnektivitätsprüfung (alle Nodes, falls weggelassen) |
| `omnitron node ssh-keys` | Verfügbare SSH-Schlüssel aus `~/.ssh/` auflisten |
| `omnitron node reconcile <node>` | Historische, nicht verifizierte Metriken prüfen; nur für Administratoren |
| `omnitron node alert-drill <node> [--reconnect]` | Einen [markierten Test-Vorfall](./observability.md#alert-drill) von einem registrierten Worker in die Warteschlange stellen und verifizieren. Erfordert einen Administrator. |

Verwenden Sie `omnitron --json node list` für die Fleet-Automatisierung. Jeder Node enthält seine vollständige ID, Endpunkte, Runtime, Tags sowie den aktuellsten Status. Ein Statuswert von null bedeutet, dass dem Controller noch keine Beobachtung vorliegt. Derselbe Befehl funktioniert auch mit älteren Controllern.

Für die SSH-Schlüsselauthentifizierung speichert die Node-Registry eine Dateireferenz oder einen verschlüsselten privaten Schlüssel. Beim Lesen oder Bearbeiten eines Nodes wird für einen Inline-Schlüssel **Gespeicherten Schlüssel beibehalten** angezeigt. Das Ändern von Host, Port oder SSH-Konto eines Nodes erfordert eine explizite Wahl der Zugangsdaten. Bestehende Inline-Schlüssel werden beim Start in den Vault verschoben. Ist der Vault nicht verfügbar, bleiben die ursprünglichen Zugangsdaten zur Wiederherstellung erhalten und der Controller meldet die ausstehende Migration.

`node reconcile` arbeitet schreibgeschützt, sofern nicht `--restore` angegeben wird.
Der Befehl vergleicht aufbewahrte Quell-Samples anhand des ursprünglichen
Zeitstempels, des Werts und der normalisierten Labels mit PostgreSQL.
Übereinstimmende Samples werden wiederverwendet; fehlende Samples werden über
die dauerhafte Speichertransaktion von Titan wiederhergestellt. Die Quelle
akzeptiert den Nachweis erst nach diesem Commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` ist standardmäßig auf `1` gesetzt und akzeptiert `1..2000`; eine
Seite enthält höchstens 256 Einträge und 2 MiB. Die JSON-Ausgabe enthält
Zähler, ungelöste Quellzeilen sowie ein `continuation`-Objekt. Setzen Sie
dessen Werte `after`, `through` und `epoch` mit `--after`, `--through` und
`--epoch` fort. Nach einer fehlgeschlagenen Bestätigung wiederholen Sie
denselben Cursor. Das erneute Ausführen einer abgeschlossenen Reparatur erzeugt
keine neuen Samples.

Die Quelle muss das Reconcile-Protokoll unterstützen. Ein älterer Node ohne nicht
verifizierte Einträge antwortet als No-Op. Bereiten Sie für einen älteren Node
mit Lücken ein kompatibles Update oder einen geprüften Wartungs-Worker vor; der
Befehl führt keinen SSH-Code stillschweigend aus. Siehe
[Historische Abstimmung](./cluster.md#reconcile-historical-metric-receipts).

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

Mit `--ssh-secret-stdin` zeigt ein interaktives Terminal eine maskierte
Eingabeaufforderung an: **Eingabetaste** übermittelt das Passwort bzw. die
Passphrase des Schlüssels, und **Strg+C** bricht ab, ohne den Node zu
verändern. Eine Pipe wird bis EOF gelesen; ein abschließendes LF/CRLF wird
entfernt, während Leerzeichen erhalten bleiben. Die Eingabe ist auf 64 KiB
begrenzt. Secrets sind niemals Befehlszeilenargumente.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Bei `node update` gehört das Secret zur registrierten Authentifizierungsmethode
des Nodes, sofern `--ssh-auth` diese nicht ausdrücklich ändert. Ein bestehender
Node mit Schlüsselauthentifizierung erhält daher eine Schlüssel-Passphrase, ohne
dass `--ssh-auth key` wiederholt werden muss.

## Webapp (Console-UI) {#webapp-console-ui}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron webapp build` | React- + Vite-Bundle bauen |
| `omnitron webapp start [-f]` | Console starten und Autostart aktivieren; `-f, --force` ersetzt explizit den zu dieser Instanz gehörenden Container |
| `omnitron webapp stop` | Console dieser Instanz stoppen und Autostart deaktivieren |
| `omnitron webapp status` | Zustand und veröffentlichte Adresse des Containers auslesen |
| `omnitron webapp open` | Console öffnen und sie bei Bedarf temporär starten, ohne den Autostart zu ändern |

Omnitron 0.4.13 bietet einen einheitlichen Console-Lebenszyklus für CLI und
Daemon. Start verwendet den lokalen Administrator-Socket des laufenden Daemons
sowie dessen konfigurierte Ports und Veröffentlichungsrichtlinie. Status und Stop
prüfen Docker unabhängig davon, sodass ein ausgefallenes Backend das Stoppen
der zugehörigen Console nicht verhindert. Ein aktives, geprüftes Runtime-Update
sperrt Änderungen an der Console, bis dessen Quittung einen Endzustand erreicht.
Diese lokalen Lebenszyklus-Operationen nutzen natives macOS-/Linux-Locking.

Alle fünf Befehle unterstützen das globale Flag `--json`. Die Build-Ausgabe
enthält `distPath` und `durationMs`; die Subprozess-Ausgabe des Builders wird
erfasst. Start meldet die beobachteten Werte `running`, `healthy`, `port`, `url`
und `autoStart`; Stop meldet `stopped` und `autoStart`. Ein Wert von null für
`autoStart` bedeutet, dass keine gespeicherte Daemon-Konfiguration zur
Aktualisierung vorlag. Open wartet auf den System-Browser-Starter und meldet
`browserOpened` sowie, ob die Console zuvor gestartet wurde.

Lebenszyklusfehler unterscheiden zwischen `outcome: "not-started"` (z. B. wenn
der Daemon fehlt), `"unknown"` (die Container-Operation ist fehlgeschlagen und
hat möglicherweise Teiländerungen vorgenommen) und `"applied"` (die
Console-Aktion wurde abgeschlossen, aber ein nachfolgender Schritt, wie das
Öffnen des Systembrowsers, ist fehlgeschlagen). Ein Ergebnis mit `applied` ist
kein Rollback. Prüfen Sie `omnitron --json webapp status`, bevor Sie einen
erneuten Versuch starten.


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
| `1`  | Allgemeiner Fehler (RPC-Fehler, Konfigurationsfehler usw.) |
| `2`  | Daemon nicht erreichbar |
| `3`  | Autorisierung fehlgeschlagen |

In Kombination mit der `--json`-Ausgabe reicht dies aus, um jede CI- oder
Agent-Pipeline zu steuern.

## Tipps {#tips}

- **`omnitron --json status | jq ...`** — leiten Sie die Ausgabe für beliebige
  skriptbasierte Prüfungen an jq weiter.
- **`omnitron logs my-app -f --grep error`** — Live-Verfolgung gezielt auf ein
  relevantes Muster eingrenzen.
- **`omnitron exec my-app users findById '"u_42"'`** — beachten Sie den in
  Anführungszeichen gesetzten JSON-String für das Argument.
- **`omnitron status` vor `up`** — die Prüfung, was bereits läuft, verhindert
  versehentliche Doppelstarts.
- **`omnitron --json`** in Agent-Workflows — parsen Sie niemals die
  formatierte Ausgabe; sie ist nicht stabil.

## Releases {#releases}

`omnitron release` baut und verifiziert Artefakte aus Projekt- und
Runtime-Commits. Siehe [Releases und Verifizierung](./releases.md) für Befehle
rund um Build, Attestierung, Artifact-Store-Transfer und Aufbewahrung.

Verwenden Sie `omnitron release status <project>`, um aktuelle Stack-Zustände,
die Erreichbarkeit von Nodes und Anwendungszahlen neben ihren zuletzt
protokollierten Deployments anzuzeigen. `--json` liefert dieselben Nachweise.
Exit-Code `2` signalisiert eine unvollständige Antwort, einschließlich einer
nicht gemeldeten aktuellen Release-Identität; dies darf nicht als „nichts
bereitgestellt“ interpretiert werden. `release list` und `show` beschreiben
Controller-Artefakte und die Audit-Historie, treffen aber keine Aussage
darüber, dass diese Artefakte aktuell laufen.

`omnitron release status <project> --inspect-installed` ergänzt eine explizite
schreibgeschützte Prüfung der aufbewahrten Archive, des Bootstraps und des
gemeldeten Framework-Builds jedes Stacks. Dabei werden weder Anwendungen neu
gestartet noch deren Startnachweise verändert. Archiv-SHA-256 und Byte-Anzahl
identifizieren jedes passende Katalog-Release; Modifikationen, mehrdeutige
Treffer und nicht verfügbare Node-Backends bleiben sichtbar. Im JSON werden diese
Ergebnisse in `installed` getrennt von verifizierten Startquittungen und der
Audit-Historie abgelegt. Ein übereinstimmender Bootstrap ist eine Teilprüfung
und kein Beweis für den gesamten installierten oder geladenen Code. Die
Operation steht Betrachtern (Viewers) zur Verfügung und ist durch Node-,
Archiv- und Zeitlimits begrenzt.

## Weitere Betriebsbefehle {#additional-operational-commands}

| Befehl | Verhalten und wichtige Optionen |
| --- | --- |
| `omnitron stack account <project> <stack>` | Führt das Konto-Tool des Projekts auf einem Remote-Stack aus. `--username` legt ein Konto an und speichert das generierte Passwort im Vault; `--show` und `--census` prüfen es. `--remove` erfordert die Konto-ID. Das Projekt stellt sein Rollenmodell und die Tool-Implementierung bereit. |
| `omnitron stack maintenance <project> <stack> [action]` | Liest standardmäßig die Gateway-Wartungssperre aus. `on --minutes 15` setzt eine zeitlich begrenzte Sperre; `off` hebt sie auf. |
| `omnitron remote restart <alias> <app>` | Startet die angegebene Anwendung auf einem registrierten Remote-Daemon neu. |
| `omnitron fleet rollout import <runtimes...>` | Nimmt versiegelte Linux-Builds unter dem Controller-Konto auf. Identische Importe verwenden den unveränderlichen Katalogeintrag wieder. |
| `omnitron fleet rollout builds` | Listet Katalog-Commits, Architekturen, Node-Versionen und Digests auf. Unterstützt `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Speichert einen Batch und startet die Qualifizierung. `--stage` verteilt passende Katalog-Builds. `--apply` übermittelt den Plan, nachdem sich jeder Node qualifiziert hat. `--wait` verfolgt die Qualifizierung oder Aktivierung. Verwenden Sie `--request-id <uuid>` für eine idempotente Übermittlung. |
| `omnitron fleet rollout apply <id>` | Startet das geprüfte verwaltete Backend-Update in der geplanten Reihenfolge. |
| `omnitron fleet rollout status [id]` | Liest den gespeicherten Plan und das Ergebnis jedes Servers aus. Verwenden Sie `--wait`, um den Verlauf zu verfolgen. |
| `omnitron fleet rollout reconcile <id>` | Überprüft ein unklares Ergebnis anhand der aktuellen Node-Nachweise. |
| `omnitron fleet upgrade [nodes...]` | Baut und installiert Omnitron auf registrierten Nodes. Beginnen Sie mit `--dry-run`; `--keep` steuert die aufbewahrten Versionen. Ein nicht sauberer Working Tree erfordert `--allow-dirty`. |
| `omnitron secret generate <key>` | Erzeugt ein Vault-Secret, ohne dessen Wert auszugeben. `--bytes` akzeptiert 16–1024, Standard ist 32; `--encoding` akzeptiert base64, base64url oder hex. |
| `omnitron secret copy <from> <to>` | Kopiert einen Wert zwischen Vault-Schlüsseln, ohne ihn auszugeben. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Erzeugt ein zusammengehöriges RPC-Passwort und einen bitcoind-Authentifizierungswert. Erfordert `--user-key` und `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Untersucht Dienste auf Remote-Hosts, ohne sie zu verändern. Optionale, wiederholbare Selektoren: `--unit`, `--path`, `--snap`, `--config`. Konfigurationsschlüssel für Zugangsdaten werden abgewiesen. |
| `omnitron audit` | Listet Änderungen an der Control Plane auf, neueste zuerst. Filtern Sie mit `--action`, `--resource`, `--actor` und `--before`. Setzen Sie eine Seite mit `--before-id <entry-id>` fort; kombinieren Sie die beiden Cursor-Optionen nicht. `--limit` akzeptiert 1–500, Standard ist 50. |

Modi zur Kontobereinigung gehören zum Tool des Projekts: `--leftovers` führt
eine Bestandsaufnahme durch, `--leftovers rehearse` zeigt eine Vorschau der
Entfernung in zurückgerollten Transaktionen an und `--leftovers apply` fordert
eine festgeschriebene Entfernung an. Prüfen Sie die Bestandsaufnahme und die
Projektrichtlinie, bevor Sie die Bereinigung anwenden.

Quittungen von Fleet-Plänen weisen für jedes Ziel `backupOperations` aus. CLI
und Console zeigen deren IDs, Revisionen und Ressourcen an, bevor der Plan
angewendet wird. Abgeschlossene Archive bleiben verfügbar. Ein beendeter
Versuch erfordert keinen Abbruch; geänderte oder neue aktive Versuche erfordern
eine erneute Prüfung. Ein automatisches Rollback besitzt keine Berechtigung,
Backups abzubrechen, die nach der Planung gestartet wurden.

## Fleet-Wiederherstellung und Host-Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` fordert den ausgewählten Node auf, eine
Bundle-Aktivierung anhand seines Belegs wiederherzustellen. Verwenden Sie den von der jeweiligen
Operation erzeugten Beleg; eine Wiederherstellung ist kein neues Release und kein Befehl zum Bereitstellen beliebiger Dateien.

`omnitron infra ingress` verwaltet den vom Host verwalteten Ingress unabhängig von
Application-Stacks. `status` liest die konfigurierte und beobachtete Generation aus; `recover` stellt eine
unterbrochene Veröffentlichung wieder her. Manifest-gesteuerte Operationen verwenden die erwartete Generation
für Compare-and-Swap-Prüfungen, sodass ein veralteter Plan keinen neueren Owner-Status überschreiben kann.
Konsultieren Sie `omnitron infra ingress --help` für die verfügbaren Operationen und übergeben Sie
das JSON-Manifest, das zum vorgesehenen Host und Owner gehört.

Für ein kontrolliertes Wartungsfenster behalten Sie die Domains, TLS und
reservierten Ports des Owners bei und verwenden Sie `[{ "path": "/", "deny": 503 }]` für die Locations jeder Route.
Validieren und wenden Sie dies an, bevor Sie dessen Services oder statische Mounts ändern. HTTPS gibt
`503`, `Retry-After: 60` und `Cache-Control: no-store` zurück; andere Owner behalten ihre
Routen. Bewahren Sie die vorherige Generation und die Wartungs-Owner-Revision für
`infra ingress restore` auf. Öffnen Sie den Datenverkehr erst, nachdem private Readiness-Checks bestanden wurden.
Das Wiederherstellen von Ingress ändert das Routing, nicht Anwendungsprozesse oder Daten. Der Wartungsmodus
bleibt über Daemon-Neustarts hinweg bestehen, bis eine explizite Veröffentlichung oder Wiederherstellung erfolgt.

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

Siehe [Console-Zugriff](./access.md) für Passworteingabe, Konto-Paginierung und atomare Rollenänderungen. Siehe [SSH-Workspace](./terminal.md) für unabhängig verifizierte Host-Pins, Sitzungs-Ownership und das Trennen mit `Ctrl+]`.

| Befehl | Ergebnis |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Signieren Sie das geprüfte Enrollment auf dem Offline-Commissioning-Host. Geben Sie `--key-file` und `--output` an, um das öffentliche signierte Enrollment zu schreiben. [Owner-Wiederherstellung](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Effektive RPC-Berechtigungen vom laufenden Daemon |
| `omnitron access users` | Sicheres Kontoverzeichnis mit Continuation-Cursor |
| `omnitron access create` | Konto mit einem über eine verborgene Eingabeaufforderung oder stdin gelesenen Passwort erstellen |
| `omnitron access role` | Compare-and-Swap-Rollenänderung und Sitzungswiderruf |
| `omnitron access revoke` | Sitzungen eines Kontos widerrufen |
| `omnitron node ssh-key` | Host-Fingerprint prüfen oder explizit als vertrauenswürdig einstufen |
| `omnitron node ssh` | Interaktive Shell über Xec |
| `omnitron terminal list` | Sitzungen auflisten, die diesem Aufrufer gehören |
| `omnitron terminal close` | Ein eigenes Terminal schließen |

## Datei-Workspace {#file-workspace}

`omnitron files` nutzt denselben auditierten Console-Dateidienst. Zu den Befehlen gehören `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` und `upload-abort`. Alle unterstützen `--json`; geprüfte Mutationen verwenden ein beobachtetes `--version`. Für ein einzelnes Verzeichnis wählt `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` explizit eine Archivdatei oder einen wiederhergestellten Ordner; `archive-formats --node <source> --to-node <destination>` prüft das Node-Paar. Siehe [Datei-Workspace](./files.md) für Flags, Beispiele, Ownership, Limits und Wiederherstellung.

Das Stack-Stop/Status-JSON enthält eine dauerhafte `stopOperation` mit Bestätigung pro Node.
Eine verlorene Antwort gilt als unbestätigt, und die CLI wird mit einem Fehlercode beendet, bis jeder erforderliche Node
den Stopp bestätigt. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Wiederholungsversuche, bestehende Allocation-Bindings und Upgrade-Voraussetzungen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was jede Komponente tut
- [Daemon](./daemon.md) — was `up` / `down` tatsächlich tun
- [Service-Referenz](./services-reference.md) — die RPC-Schnittstelle, die jeder
  CLI-Befehl anspricht
- [Console](./console.md) — das GUI-Äquivalent
