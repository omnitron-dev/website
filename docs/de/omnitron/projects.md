---
id: "de/omnitron/projects"
slug: "/de/docs/omnitron/projects"
title: "Projekte und Stacks"
description: "Erstellen oder registrieren Sie Xec- und Kysera-Projekte, führen Sie einmalige Befehle aus und überwachen Sie Anwendungen in benannten Umgebungen."
locale: "de"
canonicalId: "omnitron/projects"
canonicalSha256: "771661463b5c590e"
---

# Projekte und Stacks {#projects-and-stacks}

Registrieren Sie ein Repository einmalig. Ein Projekt besitzt seine Anwendungen und internen Bibliotheken;
ein Stack wählt die Anwendungen, die Infrastruktur und die Platzierung für eine benannte Umgebung aus.
`local`, `test`, `stage` und `prod` sind gewöhnliche Stack-Namen, keine separaten Projekte.
Ein Stack kann auf einer Maschine laufen oder sich über mehrere Nodes erstrecken und dabei Prozesse, Container
sowie explizit konfigurierte externe Services kombinieren.

| Abgrenzung | Besitzt | Impliziert nicht |
| --- | --- | --- |
| Projekt | Repository, Anwendungsdefinitionen, interne Bibliotheken, Stack-Konfigurationen | Einen einzelnen Server oder eine einzelne Umgebung |
| Stack | Anwendungsauswahl, Service-Overrides, Nodes, Deployment-Richtlinie | Ein neues Projekt oder eine Kopie des Quellcodes |
| Platzierung | Eine bestimmte Anwendung bzw. einen bestimmten Service auf einem physischen Node | Eigentümerschaft über den gesamten Stack |
| Service-Verbindung | Explizites Ziel und Zugangsdaten eines Consumers | Berechtigung zum Bereitstellen oder Stoppen des Providers |

Halten Sie gemeinsam genutzten internen Code in Workspace-Paketen. Beziehen Sie unabhängig versionierte Bibliotheken
aus der [Omnitron-Paketregistry](../getting-started/package-registry.md) und fixieren Sie deren Versionen. Ein Entwicklungs-Checkout ist ein expliziter
lokaler Override, keine Produktionsabhängigkeit vom Dateisystem eines anderen Repositories.

## Ein Projekt anhand seiner Workload auswählen {#choose-a-project}

Omnitron 0.4.15 bietet unter **Projects → Create project** unabhängige Optionen für Automatisierung, Speicherung und Überwachung. Wählen Sie unten einen Job aus, um den entsprechenden CLI-Befehl anzuzeigen. Führen Sie jedes Beispiel in einem eigenen leeren Verzeichnis aus.

:::tabs{label="Eigenständiges Projekt auswählen"}
:::tab{label="Xec" value="xec"}
Verwenden Sie Xec für eine On-Demand-Repository-Prüfung. Der Starter hat eine einzige Runtime-Abhängigkeit, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Der Befehl prüft die generierten Programme mit Node, gibt die Dateinamen aus und beendet sich. Erweitern Sie `starter-task.js` um die Aufgaben, die Ihre Prüfung ausführen soll.
:::
:::tab{label="Kysera" value="kysera"}
Verwenden Sie Kysera, wenn ein Skript Daten speichern und abrufen muss. Mit SQLite können Sie den gesamten Ablauf direkt auf Ihrer Maschine ausprobieren.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Der Befehl erstellt `starter_events` in `starter.sqlite`, fügt ein Event über den Kysera-Executor ein und liest es anhand seiner ID wieder aus. Für eine bestehende PostgreSQL- oder MySQL-Datenbank wählen Sie bei der Erstellung `--database postgresql` oder `--database mysql` und geben Sie beim Ausführen des Befehls `PROJECT_OBSERVATIONS_DATABASE_URL` an. Verwenden Sie eine Datenbank, in der das Beispiel eine Tabelle anlegen und eine Zeile schreiben darf.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Kombinieren Sie beide für einen Job, der ein dauerhaftes Ergebnis hinterlassen muss, etwa das Protokollieren des Ergebnisses einer lokalen Prüfung.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec prüft die Programme und ruft den Datenbefehl auf. Die Ausgabe enthält die gespeicherte Event-ID. Jeder erneute Aufruf schreibt eine Zeile. Das Manifest umfasst Xec, den Kysera-Executor, Kysely und den SQLite-Treiber. Fügen Sie Ihre Berichtsabfragen und den Zeitplan hinzu, sobald die Workload dies erfordert.
:::
:::

Jedes Beispiel läuft bis zum Abschluss durch und deklariert null Stacks. Wenn ein Prozess online bleiben muss, wählen Sie `--service node` für einen einfachen Worker oder `--service titan` für den Anwendungslebenszyklus von Titan. Omnitron deklariert dann einen `dev`-Stack und überwacht die Bereitschaft des Workers. Sie können beide Services mit denselben Automatisierungs- und Speicheroptionen kombinieren.

Um den Task über den Controller zu betreiben, generieren Sie seine Definition im Projektverzeichnis mit `npm run --silent pipeline`. Die generierte README führt Sie durch das Prüfen, Speichern, Überprüfen und Starten genau dieser Definition. Der zugehörige Lauf und seine Ausgabe erscheinen unter **Pipelines** im System-Workspace. Die Überprüfung fixiert den Graphen und das Arbeitsverzeichnis. Die Ausführung verwendet den dort vorhandenen Quellcode sowie die dort vorhandenen Abhängigkeiten zum Zeitpunkt des Laufstarts.

Das [Studio-Interview](./studio.md#try-agent-studio) bietet eine geführte Möglichkeit, dieselben Fähigkeiten auszuwählen und deren Auswirkungen vor dem Erstellen von Dateien zu prüfen.

## Ein bestehendes Xec- oder Kysera-Projekt einbinden {#bring-an-existing-project}

Prüfen Sie ausgehend von dem Repository oder Workspace-Mitglied, das Sie verwalten möchten, die erkannten Paketdeklarationen, generieren Sie die Konfiguration und registrieren Sie anschließend das Verzeichnis.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Die Vorschau liest Paketmanifeste sowie deklarierte npm-, Yarn- oder pnpm-Workspace-Mitglieder. Beim Schreiben wird lediglich `omnitron.config.ts` mit leeren `apps` und `stacks` hinzugefügt. Ihre bestehenden Skripte, Abhängigkeiten, Ihr Lockfile und Ihre Datenbank behalten ihren aktuellen Lebenszyklus bei. Falls das Repository bereits eine Konfiguration besitzt, prüfen Sie diese und fahren Sie direkt mit der Registrierung fort.

## Mit einer Konfiguration starten {#start-with-one-configuration}

Definieren Sie die Anwendungen einmalig in der Root-Datei `omnitron.config.ts` und beschreiben Sie Umgebungen
in deren `stacks`-Map. Registrieren Sie das Root-Verzeichnis und verwenden Sie anschließend überall dieselbe Projektidentität:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Siehe [Konfiguration](./configuration.md), [Infrastruktur-Overrides](./infrastructure.md#stack-level-overrides)
und [Release-Zulassung](./releases.md). Das Promoten eines Releases erstellt kein weiteres Projekt.

## Konfigurationen in einem großen Repository zusammensetzen {#compose-configurations-in-a-large-repository}

Ein eigenständig gepflegtes Konfigurationsverzeichnis innerhalb desselben Repositories kann
Stacks zu seinem Eigentümer beitragen. Es bleibt eine Konfigurationsquelle und wird kein weiterer
Workspace im Projektmenü. Jeder Quell-Stack erhält einen expliziten, eindeutigen Namen im
besitzenden Projekt:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console stellt denselben Vorgang über **Projects → Import stacks** bereit. Das Verzeichnis
muss innerhalb des registrierten Repositories aufgelöst werden; Symlinks dürfen diese Grenze nicht überschreiten.
Ordnen Sie alle konfigurierten und benutzererstellten Quell-Stacks zu. Eine Namenskollision wird abgelehnt.
Die Konfiguration ist ausführbarer Projektcode: Der Import ist eine Administratoroperation.

Ein neues `project add` für ein Verzeichnis, das bereits einem registrierten Projekt gehört, wird
mit dem Hinweis abgelehnt, dessen Stacks zu importieren. Die Projekteinstellungen zeigen Konfigurationsquellen an;
die Navigation bleibt **Projekt → Stack**.

## Eine ältere Registrierung ohne Unterbrechung der Anwendungen konsolidieren {#consolidate-an-older-registration-without-interrupting-applications}

Wenn ein Unterverzeichnis eines Repositories zuvor als `sample-research` registriert wurde, hängen Sie
dessen bestehende Runtime-Identität explizit an:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Dadurch wird das separate Katalogprojekt atomar entfernt und seine Konfiguration
`sample` zugewiesen. Prozesse werden dabei weder gestoppt noch neu gestartet oder umbenannt. Auto-Start-Einstellungen, Secrets,
Checkpoints, Log-/Metrik-Identitäten und bestehende Experimentregistrierungen behalten ihre
ursprünglichen Namespaces bei. Stack-Operationen der CLI lösen öffentliche Namen auf diese Namespaces auf.
`omnitron logs sample/research/api` löst dieselbe Anwendung auf wie ihr früherer Name.
Low-Level-Prozessdiagnosen zeigen möglicherweise weiterhin den beibehaltenen Runtime-Namen an.

Projektweite Logs und Metriken umfassen eigene Konfigurationsquellen; die Auswahl eines einzelnen
Stacks grenzt sie auf diese Quelle ein. Console stellt eine gespeicherte Auswahl der früheren
Registrierung innerhalb des besitzenden Projekts wieder her. Die Infrastrukturkarte verwendet dieselbe Eigentümerschaft.

Der RPC erfordert `expectedRevision`; CLI und Console übermitteln die von ihnen gelesene
Katalogrevision. Eine gleichzeitige Änderung lehnt den Vorgang ab, statt ihn zu überschreiben. Konfigurationseigentümerschaft
und das Entfernen der früheren Projektzeile werden gemeinsam in SQLite mit `FULL`
synchronous Durability festgeschrieben. Wiederherstellung und Datenbank-Backup-Auflistung umfassen jede Quelle.

Um nur die Änderung der Eigentümerschaft rückgängig zu machen, ohne neuere Historie zurückzusetzen:

```bash
omnitron project configuration detach sample research
```

Dadurch wird die frühere eigenständige Registrierung wiederhergestellt und ihr Runtime-Zustand bewahrt.
Stellen Sie keine alte vollständige Daemon-Datenbank über neuere Telemetrie wieder her, um einen Import rückgängig zu machen.
Ein Eigentümer mit importierten Konfigurationen kann erst entfernt werden, wenn diese getrennt wurden.

## Einen Service über Projektgrenzen hinweg wiederverwenden {#reuse-a-service-across-project-boundaries}

Ein konsumierendes Projekt importiert weder die Konfiguration des Providers noch teilt es dessen Lebenszyklus.
Deklarieren Sie ein externes Ziel mithilfe von `serviceOverrides.external` eines Stacks; binden Sie
Consumer-Zugangsdaten über die Secret-Funktionen des Projekts ein. Der Provider bleibt
für sein Deployment, seine Daten und seine Verfügbarkeit verantwortlich. Das Stoppen des Consumers darf
diesen Provider nicht stoppen und seine Daten nicht entfernen. Verwenden Sie separate Zugangsdaten mit minimalen Rechten für
jeden konsumierenden Stack, zusammen mit einer expliziten API-/Protokollversion und Kompatibilitätsrichtlinie.

Derzeit sind diese Verbindungen explizite Endpunkte. Ein externer Override deaktiviert die lokale
Bereitstellung dieses Services; die Topologie meldet Konfigurationsnachweise, keinen Nachweis
für Live-Traffic oder Health. Projektübergreifende Contract-Erkennung, automatische Provider-Auswahl
und Consumer-bewusstes Rollout sind zukünftige Fähigkeiten der Control Plane, keine
Berechtigungen, die durch einen Endpunkt oder einen gemeinsamen Anzeigenamen impliziert werden.

Siehe den [Topologie-Arbeitsbereich](./topology.md) und den
[Vertrag für eine resiliente Control Plane](./resilient-control-plane.md) zur Unterscheidung
zwischen gewünschter Platzierung, beobachtetem Zustand und zugelassener Ausführung.


## Start eines eigenständigen Stacks verifizieren {#verify-a-standalone-stack-start}

Um einen lokalen Stack auf überprüftem Code zu halten, während sich der Entwickler-Checkout ändert,
können Sie [ein lokales Release vorbereiten und auswählen](./releases.md#pin-a-local-stack). Halten Sie die
Auswahl für jeden Stack fest. Seine Arbeitsverzeichnisse und persistenten Daten bleiben
mit dem registrierten Projekt verknüpft.
Ein Checkout-Pfad ist kein Nachweis für den Entwicklungsmodus: Prüfen Sie die
Release-Identität der laufenden Anwendung. Siehe [Entwicklungsmodus und ein ausgewähltes Release](./releases.md#development-mode-and-a-selected-release)
zur aktuellen stackweiten Auswahlgrenze und zum HMR-Verhalten.

Öffnen Sie vor dem Start eines lokalen Stacks **Stacks → Diagnose** oder führen Sie
`omnitron stack diagnose sample local` aus. Diese schreibgeschützte Prüfung zeigt, wer
jeden Service verwaltet und welche Voraussetzungen verifiziert werden können, während die Anwendungen gestoppt sind.

Wenn Sie den Stack starten möchten, führen Sie `omnitron --json stack start sample local` aus.
Prüfen Sie den Exit-Code, `data.outcome` sowie die Zähler `data.online` und `data.total`.
Ein Teilstart gibt den Exit-Code 1 zurück. Wenn die Verbindung abbricht, lesen Sie den aktuellen
Zustand aus, bevor Sie einen weiteren Start absenden.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Öffnen Sie den Bereich **Applications** des Stacks in Console oder lesen Sie die **Apps**-Zeilen
im CLI-Status. **Process** und **Health** sind getrennte Spalten: Online-Prozesse
können fehlgeschlagene Domain-Prüfungen aufweisen. Die Stack-Health-Zusammenfassung nennt Warnungen,
Fehler und fehlende Beobachtungen; die Detailansicht behält Anwendung und Node bei.
**Start prerequisites** prüft Konfiguration und Bereitstellung, ohne etwas zu starten.
Siehe [Prozess- und Health-Werte](./diagnostics.md#process-health-and-start-prerequisites).

Eigenständige Deployments nutzen den regulären Start-Workflow. In einem eingebundenen HA-Cluster
kann ein Operator bei der Wiederherstellung einer zuvor gestoppten Installation
[dessen verifiziertes Release fortsetzen](#resume-installed-applications).

## Bestätigte Stack-Stopps {#confirmed-stack-stops}

Wählen Sie in der Console auf einer Stack-Karte oder deren Detailseite **Stopp prüfen…**. Dasselbe schreibgeschützte Inventar steht Betrachtern mit `omnitron --json stack stop <project> <stack> --dry-run` zur Verfügung. Jede Zeile identifiziert den Node, die Runtime-Registrierung, die Anwendungen und die Container. Ein nicht verfügbarer Owner oder ein fehlendes Source-Binding wird samt Grund angezeigt und verhindert die Bestätigung. Das Öffnen oder Schließen der Prüfung ändert die automatische Wiederaufnahme nicht und erstellt auch keinen Stopp-Vorgang.

Wählen Sie, ob **Anwendungen und Infrastruktur** (Standardeinstellung) oder **nur Anwendungen** gestoppt werden sollen, wobei die Container des Stacks erhalten bleiben. Verwenden Sie für Letzteres `--keep-infrastructure` sowohl bei der Prüfung als auch bei der Ausführung:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operatoren können das geprüfte Inventar in der Console bestätigen. Für die Automatisierung übergeben Sie den zurückgegebenen `data.digest` mit `--review <digest>` an denselben Befehl. Lokale Administratoren, die einen kalten Runtime-Übergang vorbereiten, können außerdem `--for-runtime <artifact>` (wobei kalte Infrastruktur beibehalten und Backups vorgehalten werden) sowie `--backup-window-minutes <1-60>` (Standard `15`) übergeben. Der Digest bindet sowohl den gewählten Modus als auch das Anwendungs-/Ressourceninventar. Eine Änderung des Modus, der Prozessgeneration, der Allokation oder der Ressourcenliste erfordert eine erneute Prüfung. Ein Exit-Status ungleich null und ein Null-Digest bedeuten, dass die vollständigen Auswirkungen nicht verifiziert werden konnten. Prüfen Sie nach einem unklaren Netzwerkabbruch den allgemeinen, lokalen oder `--keep-infrastructure`-Stoppstatus mit `omnitron stack status <project> <stack>` (überprüfen Sie dabei `stopOperation`). Bestätigen Sie bei Remote-**Vollstopps** (ohne `--keep-infrastructure`) den Status mit `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`; bei ausgewählten unveränderlichen Releases auf registrierten Empfängern bestätigen Sie Starts mit `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` (siehe [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` erstellt auf **jedem beteiligten Node einen auf Ownership geprüften Plan, bevor ein Stopp gesendet wird**. Jeder Node protokolliert in seinem privaten SQLite-Journal eine Vorgangs-ID, die aktuellen Anwendungsgenerationen und unveränderliche Docker-Container-IDs. Pläne verfallen nach zehn Minuten vor der Ausführung. Die Vorbereitung stoppt keine Anwendungen und entfernt keine Container.

Sobald der Vorgang zugelassen wurde, deaktiviert der Controller die automatische Stack-Wiederaufnahme dauerhaft. Der Prozess-Owner persistiert eine separate Execution Fence, bevor irgendetwas beendet wird. Diese Fence weist auch Watcher-Neustarts, Skalierungen und automatische Recovery-Starts zurück. Erst ein expliziter neuer Stack-Start darf sie aufheben, nachdem der vorangegangene Stopp bestätigt wurde.

Im Standardmodus werden Anwendungen vor ihrer Infrastruktur beendet. Infrastruktur-Reconciliation und bereits zugelassene Bereitstellungen werden geleert, bevor die Container ordnungsgemäß entfernt werden. Docker-Volumes bleiben erhalten. Ein fehlgeschlagenes Beenden eines Prozesses verhindert das Entfernen der Infrastruktur auf diesem Node.

Mit `--keep-infrastructure` bleiben die Prozessbeendigung und die Execution Fence gleich, jedoch bleiben die vorhandenen Container, die Infrastruktur-Ownership und das Remote-Zielinventar erhalten. Das ausgewählte Release bleibt unverändert. Die automatische Anwendungs-Wiederaufnahme ist in beiden Modi deaktiviert: Das Beibehalten der Container aktiviert die Anwendungen nach einem Backend- oder Owner-Neustart nicht wieder. Verwenden Sie nach Abschluss der Wartung einen expliziten Stack-Start. Ein gestoppter Anwendungs-Stack kann daher über eine laufende Infrastruktur verfügen; prüfen Sie `stack runtime` und die Infrastrukturdiagnose separat. Andere Stacks und Node-RPC-Verbindungen bleiben verfügbar.

Der Node gibt erst dann eine dauerhafte Quittung zurück, wenn die Prozessbeendigung, die zurückgezogenen RPC-Dienste und das angeforderte Infrastruktur-Ergebnis bestätigt wurden: das Fehlen der Container bei einem vollständigen Stopp oder dieselben beibehaltenen Container-IDs bei einem reinen Anwendungsstopp. Ein verändertes beibehaltenes Container-Inventar lässt den Vorgang unbestätigt. Ein erneuter Versuch mit derselben Vorgangs-ID gleicht die zugehörige Quittung ab; eine alte Quittung kann keine spätere Anwendungsgeneration bestätigen. Eine Zeitüberschreitung oder eine verlorene Verbindung bleibt **unbestätigt**. Das bedeutet nicht, dass die Anwendungen gestoppt wurden, und löst keinen Fallback aus, der Prozesse bloß anhand des App-Namens, Ports oder Verzeichnisses beendet.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Die Antwort enthält `stopOperation`: die Vorgangs-ID, Phase, den festgeschriebenen Intent, die Ergebnisse pro Node sowie Diagnosegründe. Die Console verwendet denselben persistierten Zustand, auch nach einem Neuladen der Seite oder des Backends. Ein fehlgeschlagener Stopp behält die für die Reconciliation erforderlichen Ressourcen bei; schließen Sie ihn ab, bevor Sie ein neues Deployment starten. Jeder Benutzerstopp protokolliert Erfolg oder Fehlschlag im Audit-Trail.

### Installierte Anwendungen wiederaufnehmen {#resume-installed-applications}

Nachdem ein Operator einen signierten Stopp bestätigt hat, kann der gewählte Controller dieselben installierten Anwendungen auf ihren ursprünglichen Nodes wiederaufnehmen. Verwenden Sie **Installierte Apps wiederaufnehmen** in der Console oder führen Sie Folgendes aus:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Jeder Node muss weiterhin an den Quell-Stack gebunden sein und die gestoppten Prozessgenerationen sowie die verifizierten Release-Artefakte behalten. Der Stopp muss den genauen Vorgang jedes Nodes identifizieren und darf keine Container entfernt haben. Ein geändertes Placement, eine fehlende Owner-Fähigkeit, eine ältere Quittung ohne Node-Vorgangs-ID oder eine fehlende Installation verhindert die Wiederherstellung. Prüfen Sie einen neuen Stopp, um eine ältere Quittung zu ersetzen. Nutzen Sie ein Deployment, wenn eine Anwendung ein anderes Release oder eine andere Konfiguration benötigt.

Der Prozess-Owner bindet bei einem verifizierten Start die Anwendungsgeneration, die Startkonfiguration, das Manifest, das Archiv und den installierten Verzeichnisbaum. Ein Backend-Upgrade allein kann diesen Nachweis für einen alten Owner nicht rekonstruieren. Klassische Node-Anwendungen müssen ihre Bereitschaft innerhalb von 30 Sekunden über IPC bestätigen (zum Beispiel `process.send?.("ready")`).

Die Vorbereitung prüft jeden Node vor dem ersten Start. Jeder Owner nimmt seine Anwendungen in Abhängigkeitsreihenfolge wieder auf. Ein Node bestätigt den Erfolg erst, nachdem er alle Anwendungen als online beobachtet hat. Das Ergebnis identifiziert den Vorgang, die einzelnen Nodes, die beobachteten Anwendungen, den Zeitpunkt und den Fehlergrund. Eine verlorene Bestätigung löst das Auslesen der dauerhaften Quittung des Nodes aus. Der Controller stoppt das Dispatching beim ersten unsicheren Ziel. Die CLI gibt bei einem teilweisen oder unbestätigten Ergebnis einen Exit-Code ungleich null zurück.

Verwenden Sie den Stack-Status, um die persistierte `resumeOperation` nach einem Verbindungsabbruch zu prüfen. Eine Beobachtung beschreibt die Anwendungen zu genau diesem Zeitpunkt. Prüfen Sie für den aktuellen Zustand die Live-Placements und Anwendungsdiagnosen des Stacks. Untersuchen Sie nach einem Teilstart die betroffenen Nodes und prüfen und vervollständigen Sie anschließend einen neuen Stopp vor einem weiteren Wiederherstellungsversuch. Die Wiederherstellung belässt die zuvor deaktivierte automatische Startrichtlinie unverändert.

### Bestehende Allokationen und Rollout {#existing-allocations-and-rollout}

Generierte Node-Konfigurationen enthalten `managedOrigin: { project, stack }` und `infrastructureOwnership: 'controller'`. Der Quell-Stack ist Eigentümer der Bereitstellung und Migrationen; die generierte lokale Allokation verwendet explizit aufgelöste Verbindungen und startet Anwendungen, ohne einen weiteren Infrastruktur-Stack zu erfinden. Siehe [Infrastruktur-Ownership](./infrastructure.md#infrastructure-ownership). Sowohl der Stopp durch den Remote-Controller als auch ein direkter Stopp dieses generierten lokalen Stacks verwenden dasselbe quellgebundene Protokoll einschließlich seiner Infrastruktur. Die Veröffentlichung bewahrt die Bindung und verweigert das Überschreiben einer Allokation, die einem anderen Stack gehört. Eine bestehende ungebundene Allokation erfordert eine explizite, nachweisgeprüfte Migration; ein neuer Controller rät niemals die Ownership anhand des Projektnamens. Alte Owner und Nodes ohne dieses Protokoll müssen aktualisiert werden, bevor ein bestätigter Remote-Stopp verfügbar ist. Ein Empfänger muss für einen reinen Anwendungsstopp explizit `keepInfrastructure: true` in seinem Inventar/Plan und seiner Quittung bestätigen. Ein Legacy-Empfänger, der das Feld ignoriert, wird bereits während der Vorbereitung abgelehnt, bevor ein Node gestoppt wird; der Controller ersetzt dies niemals stillschweigend durch einen vollständigen Stopp. Dies ist eine Aktivierungsvoraussetzung und kein automatischer Kompatibilitätsmodus.

Der Legacy-Namespace `project/deployed/app` unterstützt weiterhin einen Quell-Stack pro Projekt auf einem Node. Gleichzeitige Quell-Stacks auf demselben Node benötigen das kanonische Allokationsmodell aus [G09](./release-readiness.md); Kollisionen werden bis dahin abgelehnt. Deployment-Ziele werden dauerhaft aufgezeichnet, bevor Remote-Arbeiten beginnen. Der Stopp führt dieses Journal mit der aktuellen Deklaration zusammen und behält entfernte Ziele über Controller-Neustarts hinweg bei; Verpflichtungen werden erst nach jeder Quittung und einer passenden Journal-Revision bereinigt. Selbst eine Änderung von einer Remote- zu einer lokalen Deklaration löscht keine Remote-Verpflichtungen. Deployments, die vor der Einführung dieses Journals durchgeführt wurden, erfordern ein auditiertes Anfangsinventar; nicht verfügbare historische Quellen bleiben explizite Lücken. Das Docker-Inventar muss auf jedem beteiligten Node lesbar sein; ein nicht verfügbarer Docker-Daemon wird nicht als leeres Inventar interpretiert. Bei Remote-Stacks auf Linux-User-Manager-Hosts heftet `omnitron stack maintenance --user-hold` strikt an das ausgewählte Remote-Release und den registrierten Empfänger des Stacks (siehe [Linux-Systemauslieferung](./cluster.md#linux-system-delivery)), und bestätigte Remote-Deployments im privaten Standard-Store des Controllers legen nicht mehr referenzierte veraltete Anwendungsarchive automatisch still, sobald zwei Nachfolger bestätigt wurden, während das Rollback erhalten bleibt (siehe [Archiv-Stilllegung nach Bestätigung](./releases.md#post-confirmation-archive-retirement)). Diese Grenzen halten das vollständige Lifecycle-Gate offen, bis die Allokationsmigration und die Flottenabnahme bestanden sind.
