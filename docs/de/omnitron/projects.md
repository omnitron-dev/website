---
id: "de/omnitron/projects"
slug: "/de/docs/omnitron/projects"
title: "Projekte und Stacks"
description: "Erstellen oder registrieren Sie Xec- und Kysera-Projekte, führen Sie Einmal-Befehle aus und überwachen Sie Anwendungen in benannten Umgebungen."
locale: "de"
canonicalId: "omnitron/projects"
canonicalSha256: "437292505b634d78"
---

# Projekte und Stacks {#projects-and-stacks}

Registrieren Sie ein Repository einmalig. Ein Projekt besitzt seine Anwendungen und internen Bibliotheken; ein Stack wählt die Anwendungen, Infrastruktur und das Placement für eine benannte Umgebung aus. `local`, `test`, `stage` und `prod` sind gewöhnliche Stack-Namen, keine separaten Projekte. Ein Stack kann auf einem einzelnen Rechner laufen oder sich über mehrere Nodes erstrecken und dabei Prozesse, Container sowie explizit konfigurierte externe Services kombinieren.

| Abgrenzung | Besitzt | Impliziert nicht |
| --- | --- | --- |
| Projekt | Repository, Anwendungsdefinitionen, interne Bibliotheken, Stack-Konfigurationen | Einen einzelnen Server oder eine einzelne Umgebung |
| Stack | Anwendungsauswahl, Service-Überschreibungen, Nodes, Deployment-Richtlinie | Ein neues Projekt oder eine Kopie des Quellcodes |
| Placement | Eine bestimmte Anwendung bzw. einen bestimmten Service auf einem physischen Node | Eigentümerschaft am gesamten Stack |
| Service-Verbindung | Explizites Ziel und Zugangsdaten eines Consumers | Berechtigung zum Deployen oder Stoppen des Providers |

Halten Sie gemeinsam genutzten internen Code in Workspace-Paketen. Beziehen Sie unabhängig versionierte Bibliotheken aus der [Omnitron-Paket-Registry](../getting-started/package-registry.md) und fixieren Sie deren Versionen. Ein Entwicklungs-Checkout ist eine explizite lokale Überschreibung und keine Produktionsabhängigkeit vom Dateisystem eines anderen Repositorys.

## Ein Projekt anhand seiner Workload wählen {#choose-a-project}

Omnitron 0.4.15 bietet unter **Projekte → Projekt erstellen** unabhängige Auswahlmöglichkeiten für Automatisierung, Datenspeicherung und Überwachung. Wählen Sie unten eine Aufgabe aus, um den entsprechenden CLI-Befehl anzuzeigen. Führen Sie jedes Beispiel in einem eigenen leeren Verzeichnis aus.

:::tabs{label="Eigenständiges Projekt wählen"}
:::tab{label="Xec" value="xec"}
Verwenden Sie Xec für eine On-Demand-Prüfung eines Repositorys. Der Starter hat nur eine einzige Runtime-Abhängigkeit, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Der Befehl prüft die generierten Programme mit Node, gibt die Dateinamen aus und beendet sich. Erweitern Sie `starter-task.js` um die Aufgaben, die Ihre Prüfung ausführen soll.
:::
:::tab{label="Kysera" value="kysera"}
Verwenden Sie Kysera, wenn ein Skript Daten speichern und wieder abrufen muss. Mit SQLite können Sie den gesamten Ablauf direkt auf Ihrem Rechner testen.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Der Befehl legt `starter_events` in `starter.sqlite` an, fügt über den Kysera-Executor ein Ereignis ein und liest es anhand seiner ID wieder aus. Für eine bestehende PostgreSQL- oder MySQL-Datenbank wählen Sie bei der Erstellung `--database postgresql` oder `--database mysql` und übergeben Sie beim Ausführen des Befehls `PROJECT_OBSERVATIONS_DATABASE_URL`. Verwenden Sie eine Datenbank, in der das Beispiel eine Tabelle anlegen und eine Zeile schreiben darf.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Kombinieren Sie beide für einen Job, der ein dauerhaftes Ergebnis hinterlassen muss, etwa zur Protokollierung des Resultats einer lokalen Prüfung.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec prüft die Programme und ruft den Datenbefehl auf. Die Ausgabe enthält die gespeicherte Ereignis-ID. Jeder erneute Aufruf schreibt eine Zeile. Das Manifest umfasst Xec, den Kysera-Executor, Kysely und den SQLite-Treiber. Fügen Sie Ihre Berichtsabfragen und Ihren Zeitplan hinzu, sobald die Workload es erfordert.
:::
:::

Jedes Beispiel läuft bis zum Abschluss durch und deklariert null Stacks. Wenn ein Prozess dauerhaft online bleiben muss, wählen Sie `--service node` für einen einfachen Worker oder `--service titan` für den Anwendungslebenszyklus von Titan. Omnitron deklariert dann einen `dev`-Stack und überwacht die Bereitschaft des Workers. Sie können beide Services mit denselben Optionen für Automatisierung und Datenspeicherung kombinieren.

Um den Task über den Controller zu betreiben, generieren Sie seine Definition im Projektverzeichnis mit `npm run --silent pipeline`. Die generierte README führt Sie durch das Prüfen, Speichern, Überprüfen und Starten genau dieser Definition. Ausführung und Ausgabe erscheinen im System-Workspace unter **Pipelines**. Die Überprüfung fixiert den Graphen und das Arbeitsverzeichnis. Die Ausführung verwendet den Quellcode und die Abhängigkeiten, die dort zum Startzeitpunkt des Laufs vorliegen.

Das [Studio-Interview](./studio.md#try-agent-studio) bietet eine geführte Möglichkeit, dieselben Fähigkeiten auszuwählen und deren Auswirkungen zu prüfen, bevor Dateien erstellt werden.

## Ein bestehendes Xec- oder Kysera-Projekt einbinden {#bring-an-existing-project}

Prüfen Sie in dem Repository oder Workspace-Mitglied, das Sie verwalten möchten, die erkannten Paketdeklarationen, generieren Sie die Konfiguration und registrieren Sie anschließend das Verzeichnis.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Die Vorschau liest Paket-Manifeste sowie deklarierte npm-, Yarn- oder pnpm-Workspace-Mitglieder. Der Schreibvorgang fügt lediglich `omnitron.config.ts` mit leeren `apps` und `stacks` hinzu. Ihre bestehenden Skripte, Abhängigkeiten, Ihr Lockfile und Ihre Datenbank behalten ihren bisherigen Lebenszyklus. Falls das Repository bereits über eine Konfiguration verfügt, überprüfen Sie diese und fahren Sie direkt mit der Registrierung fort.

## Mit einer einzigen Konfiguration starten {#start-with-one-configuration}

Definieren Sie die Anwendungen einmalig in der Root-Datei `omnitron.config.ts` und beschreiben Sie Umgebungen in deren `stacks`-Map. Registrieren Sie das Root-Verzeichnis und verwenden Sie anschließend überall dieselbe Projektidentität:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Siehe [Konfiguration](./configuration.md), [Infrastruktur-Überschreibungen](./infrastructure.md#stack-level-overrides) und [Release-Zulassung](./releases.md). Das Hochstufen eines Releases erstellt kein weiteres Projekt.

## Konfigurationen in einem großen Repository zusammensetzen {#compose-configurations-in-a-large-repository}

Ein unabhängig gepflegtes Konfigurationsverzeichnis innerhalb desselben Repositorys kann Stacks zu seinem Eigentümer beitragen. Es bleibt eine Konfigurationsquelle und wird kein weiterer Arbeitsbereich im Projektmenü. Jeder Quell-Stack erhält einen expliziten, eindeutigen Namen im besitzenden Projekt:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console stellt denselben Vorgang über **Projekte → Stacks importieren** bereit. Das Verzeichnis muss innerhalb des registrierten Repositorys aufgelöst werden; Symlinks dürfen diese Grenze nicht überschreiten. Ordnen Sie alle konfigurierten und benutzererstellten Quell-Stacks zu. Eine Namenskollision wird abgelehnt. Die Konfiguration ist ausführbarer Projektcode: Der Import ist ein Administratorvorgang.

Ein neuer `project add`-Aufruf für ein Verzeichnis, das bereits zu einem registrierten Projekt gehört, wird mit dem Hinweis abgelehnt, dessen Stacks zu importieren. Die Projekteinstellungen zeigen Konfigurationsquellen an; die Navigation bleibt **Projekt → Stack**.

## Eine ältere Registrierung ohne Unterbrechung der Anwendungen konsolidieren {#consolidate-an-older-registration-without-interrupting-applications}

Wenn ein Unterverzeichnis des Repositorys zuvor als `sample-research` registriert wurde, hängen Sie seine bestehende Runtime-Identität explizit an:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Dies entfernt atomar das separate Katalogprojekt und weist seine Konfiguration `sample` zu. Prozesse werden dadurch weder gestoppt noch neu gestartet oder umbenannt. Autostart-Einstellungen, Secrets, Checkpoints, Log-/Metrik-Identitäten und bestehende Experiment-Registrierungen behalten ihre ursprünglichen Namespaces. CLI-Stack-Operationen lösen öffentliche Namen auf diese Namespaces auf. `omnitron logs sample/research/api` löst dieselbe Anwendung auf wie ihr früherer Name. Low-Level-Prozessdiagnosen zeigen möglicherweise weiterhin den beibehaltenen Runtime-Namen an.

Projektweite Logs und Metriken umfassen eigene Konfigurationsquellen; durch Auswahl eines einzelnen Stacks werden sie auf diese Quelle eingegrenzt. Console stellt eine gespeicherte Auswahl der früheren Registrierung innerhalb des besitzenden Projekts wieder her. Die Infrastrukturkarte verwendet dieselbe Eigentümerschaft.

Der RPC erfordert `expectedRevision`; CLI und Console liefern die gelesene Katalogrevision mit. Eine nebenläufige Änderung lehnt den Vorgang ab, anstatt sie zu überschreiben. Konfigurationseigentümerschaft und das Entfernen der früheren Projektzeile werden gemeinsam in SQLite mit FULL-synchroner Dauerhaftigkeit festgeschrieben. Wiederherstellung und Datenbank-Backup-Aufzählung schließen jede Quelle ein.

Um nur die Änderung der Eigentümerschaft rückgängig zu machen, ohne neuere Historie zurückzusetzen:

```bash
omnitron project configuration detach sample research
```

Dies stellt die frühere eigenständige Registrierung wieder her und bewahrt deren Runtime-Zustand. Stellen Sie keine alte vollständige Daemon-Datenbank über neuere Telemetrie hinweg wieder her, um einen Import rückgängig zu machen. Ein Eigentümer mit importierten Konfigurationen kann erst entfernt werden, wenn diese getrennt wurden.

## Einen Service über Projektgrenzen hinweg wiederverwenden {#reuse-a-service-across-project-boundaries}

Ein konsumierendes Projekt importiert weder die Konfiguration des Providers noch teilt es dessen Lebenszyklus. Deklarieren Sie ein externes Ziel über `serviceOverrides.external` eines Stacks; binden Sie Consumer-Zugangsdaten über die Secret-Funktionen des Projekts ein. Der Provider bleibt für sein Deployment, seine Daten und seine Verfügbarkeit verantwortlich. Das Stoppen des Consumers darf diesen Provider nicht stoppen und seine Daten nicht entfernen. Verwenden Sie für jeden konsumierenden Stack separate Zugangsdaten mit minimalen Rechten sowie eine explizite API-/Protokollversion und Kompatibilitätsrichtlinie.

Derzeit sind diese Verbindungen explizite Endpunkte. Eine externe Überschreibung deaktiviert die lokale Provisionierung dieses Services; die Topologie meldet Konfigurationsnachweise, keinen Nachweis für Live-Datenverkehr oder Health. Projektübergreifende Vertragserkennung, automatische Provider-Auswahl und Consumer-bewusstes Rollout sind zukünftige Control-Plane-Funktionen und keine Berechtigungen, die durch einen Endpunkt oder einen gemeinsamen Anzeigenamen impliziert werden.

Siehe den [Topologie-Arbeitsbereich](./topology.md) und den [Vertrag für eine resiliente Control Plane](./resilient-control-plane.md) für die Unterscheidung zwischen gewünschtem Placement, beobachtetem Zustand und zugelassener Ausführung.

## Den Start eines eigenständigen Stacks verifizieren {#verify-a-standalone-stack-start}

Um einen lokalen Stack auf überprüftem Code zu halten, während sich der Entwickler-Checkout ändert, können Sie [ein lokales Release vorbereiten und auswählen](./releases.md#pin-a-local-stack). Halten Sie die Auswahl für jeden Stack fest. Dessen Arbeitsverzeichnisse und persistente Daten bleiben mit dem registrierten Projekt verknüpft. Ein Checkout-Pfad ist kein Nachweis für den Entwicklungsmodus: Prüfen Sie die Release-Identität der laufenden Anwendung. Siehe [Entwicklungsmodus und ein ausgewähltes Release](./releases.md#development-mode-and-a-selected-release) für die aktuelle stackweite Auswahlgrenze und das HMR-Verhalten.

Öffnen Sie vor dem Start eines lokalen Stacks **Stacks → Diagnose** oder führen Sie `omnitron stack diagnose sample local` aus. Diese schreibgeschützte Prüfung zeigt, wer jeden Service verwaltet und welche Voraussetzungen verifiziert werden können, während die Anwendungen gestoppt sind.

Wenn Sie den Stack starten möchten, führen Sie `omnitron --json stack start sample local` aus. Prüfen Sie den Exit-Code, `data.outcome` sowie die Zähler `data.online` und `data.total`. Ein Teilstart liefert Exit-Code 1. Bricht die Verbindung ab, lesen Sie den aktuellen Zustand aus, bevor Sie einen weiteren Start absenden.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Öffnen Sie den Bereich **Anwendungen** des Stacks in Console oder lesen Sie die Zeilen unter **Apps** im CLI-Status. **Process** und **Health** sind getrennte Spalten: Online-Prozesse können fehlgeschlagene Domänenprüfungen aufweisen. Die Stack-Health-Zusammenfassung weist Warnungen, Fehler und fehlende Beobachtungen aus; die Detailansicht behält Anwendung und Node bei. **Startvoraussetzungen** prüft Konfiguration und Provisionierung, ohne etwas zu starten. Siehe [Prozess- und Health-Messwerte](./diagnostics.md#process-health-and-start-prerequisites).

Eigenständige Deployments verwenden den regulären Start-Workflow. Auf einem eingebundenen HA-Cluster kann ein Operator bei der Wiederherstellung einer zuvor gestoppten Installation [ihr verifiziertes Release wieder aufnehmen](#resume-installed-applications).

## Bestätigte Stack-Stopps {#confirmed-stack-stops}

Wählen Sie in der Console auf einer Stack-Karte oder deren Detailseite **Stopp prüfen…**. Dasselbe schreibgeschützte Inventar steht Viewern über `omnitron --json stack stop <project> <stack> --dry-run` zur Verfügung. Jede Zeile identifiziert den Node, die Runtime-Registrierung, die Anwendungen und die Container. Ein nicht verfügbarer Owner oder eine fehlende Quellbindung wird mit dem jeweiligen Grund angezeigt und verhindert die Bestätigung. Das Öffnen oder Schließen der Prüfung ändert die automatische Wiederaufnahme nicht und erstellt auch keine Stopp-Operation.

Wählen Sie aus, ob **Anwendungen und Infrastruktur** (Standard) oder **nur Anwendungen** gestoppt werden sollen, wobei die Container des Stacks erhalten bleiben. Verwenden Sie für Letzteres `--keep-infrastructure` sowohl bei der Prüfung als auch bei der Ausführung:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operatoren können das geprüfte Inventar in der Console bestätigen. Für die Automatisierung übergeben Sie den zurückgegebenen `data.digest` mit `--review <digest>` an denselben Befehl. Lokale Administratoren, die einen Cold-Runtime-Übergang vorbereiten, können außerdem `--for-runtime <artifact>` (wobei kalte Infrastruktur erhalten bleibt und Backups vorgehalten werden) sowie `--backup-window-minutes <1-60>` (Standard `15`) übergeben. Der Digest bindet sowohl den gewählten Modus als auch das Anwendungs- und Ressourceninventar. Eine Änderung von Modus, Prozessgeneration, Allokation oder Ressourcenliste erfordert eine erneute Prüfung. Ein Exit-Status ungleich null und ein Null-Digest bedeuten, dass die vollständigen Auswirkungen nicht verifiziert werden konnten. Prüfen Sie nach einem unklaren Netzwerkabbruch den allgemeinen, lokalen oder `--keep-infrastructure`-Stoppstatus mit `omnitron stack status <project> <stack>` (überprüfen Sie dabei `stopOperation`). Bestätigen Sie bei Remote-**Vollstopps** (ohne `--keep-infrastructure`) den Status mit `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`; bestätigen Sie bei ausgewählten unveränderlichen Releases auf registrierten Empfängern die Starts mit `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` (siehe [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` erstellt auf **jedem beteiligten Node, bevor ein Stopp gesendet wird**, einen auf Eigentümerschaft geprüften Plan. Jeder Node zeichnet eine Operations-ID in seinem privaten SQLite-Journal, die aktuellen Anwendungsgenerationen sowie unveränderliche Docker-Container-IDs auf. Pläne verfallen vor der Ausführung nach zehn Minuten. Die Vorbereitung stoppt weder Anwendungen noch entfernt sie Container.

Nach der Zulassung deaktiviert der Controller dauerhaft die automatische Wiederaufnahme des Stacks. Der Prozess-Owner persistiert einen separaten Execution-Fence, bevor irgendetwas beendet wird. Dieser Fence weist auch Watcher-Neustarts, Skalierungen und automatische Wiederherstellungsstarts ab. Ein expliziter neuer Stack-Start darf ihn erst aufheben, nachdem der vorherige Stopp bestätigt wurde.

Im Standardmodus werden Anwendungen vor ihrer Infrastruktur beendet. Die Infrastruktur-Reconciliation und bereits zugelassene Bereitstellungen laufen geordnet aus, bevor Container sauber entfernt werden. Docker-Volumes bleiben erhalten. Schlägt das Beenden eines Prozesses fehl, verhindert dies das Entfernen der Infrastruktur auf diesem Node.

Mit `--keep-infrastructure` sind die Beendigung der Anwendungen und deren Execution-Fence identisch, jedoch bleiben die vorhandenen Container, die Infrastruktur-Eigentümerschaft und das Remote-Zielinventar bestehen. Das ausgewählte Release bleibt unverändert. Die automatische Wiederaufnahme von Anwendungen ist in beiden Modi deaktiviert: Das Beibehalten von Containern aktiviert Anwendungen nach einem Backend- oder Owner-Neustart nicht wieder. Verwenden Sie nach Abschluss der Wartung einen expliziten Stack-Start. Ein gestoppter Anwendungs-Stack kann daher über laufende Infrastruktur verfügen; prüfen Sie `stack runtime` und die Infrastrukturdiagnose getrennt. Andere Stacks und Node-RPC-Verbindungen bleiben verfügbar.

Der Node gibt erst dann eine dauerhafte Quittung zurück, wenn die Prozessbeendigung, zurückgezogene RPC-Dienste und das angeforderte Infrastrukturergebnis bestätigt sind: das Fehlen der Container bei einem vollständigen Stopp oder dieselben beibehaltenen Container-IDs bei einem reinen Anwendungsstopp. Ein verändertes Inventar beibehaltener Container lässt die Operation unbestätigt. Ein erneuter Versuch mit derselben Operations-ID gleicht deren Quittung ab; eine alte Quittung kann keine spätere Anwendungsgeneration bestätigen. Ein Timeout oder eine verlorene Verbindung bleibt **unbestätigt**. Dies bedeutet nicht, dass die Anwendungen gestoppt wurden, und löst keinen Fallback aus, der Prozesse lediglich anhand des App-Namens, Ports oder Verzeichnisses beendet.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Die Antwort enthält `stopOperation`: deren Identität, Phase, festgeschriebene Absicht, Ergebnisse pro Node und Diagnosegründe. Die Console verwendet denselben persistierten Zustand, auch nach dem Neuladen der Seite oder des Backends. Ein fehlgeschlagener Stopp behält die für die Reconciliation benötigten Ressourcen bei; schließen Sie ihn ab, bevor Sie ein neues Deployment starten. Jeder Benutzer-Stopp protokolliert Erfolg oder Fehlschlag im Audit-Trail.

### Installierte Anwendungen fortsetzen {#resume-installed-applications}

Nachdem ein Operator einen signierten Stopp bestätigt hat, kann der gewählte Controller dieselben installierten Anwendungen auf ihren ursprünglichen Nodes fortsetzen. Wählen Sie in der Console **Installierte Apps fortsetzen** oder führen Sie Folgendes aus:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Jeder Node muss weiterhin an den Quell-Stack gebunden sein und die gestoppten Prozessgenerationen sowie verifizierten Release-Artefakte vorhalten. Der Stopp muss die genaue Operation jedes Nodes identifizieren und darf keine Container entfernt haben. Eine geänderte Platzierung, fehlende Owner-Fähigkeit, eine ältere Quittung ohne Node-Operations-ID oder eine fehlende Installation verhindern die Wiederherstellung. Prüfen Sie einen neuen Stopp, um eine ältere Quittung zu ersetzen. Verwenden Sie ein Deployment, wenn eine Anwendung ein anderes Release oder eine andere Konfiguration benötigt.

Der Prozess-Owner bindet die Anwendungsgeneration, die Startkonfiguration, das Manifest, das Archiv und den installierten Verzeichnisbaum beim verifizierten Start. Ein Backend-Upgrade allein kann diesen Nachweis für einen alten Owner nicht rekonstruieren. Klassische Node-Anwendungen müssen ihre Bereitschaft innerhalb von 30 Sekunden über IPC bestätigen (zum Beispiel `process.send?.("ready")`).

Die Vorbereitung prüft jeden Node vor dem ersten Start. Jeder Owner setzt seine Anwendungen in Abhängigkeitsreihenfolge fort. Ein Node bestätigt den Erfolg erst, nachdem er alle Anwendungen online beobachtet hat. Das Ergebnis identifiziert die Operation, die einzelnen Nodes, die beobachteten Anwendungen, den Zeitpunkt und den Fehlergrund. Eine verlorene Bestätigung löst das Auslesen der dauerhaften Quittung des Nodes aus. Der Controller bricht die Verteilung beim ersten unsicheren Ziel ab. Die CLI gibt bei einem teilweisen oder unbestätigten Ergebnis einen Exit-Code ungleich null zurück.

Verwenden Sie den Stack-Status, um die persistierte `resumeOperation` nach einem Verbindungsabbruch zu prüfen. Eine Beobachtung beschreibt die Anwendungen zu genau diesem Zeitpunkt. Prüfen Sie für den aktuellen Zustand die Live-Platzierungen und die Anwendungsdiagnose des Stacks. Untersuchen Sie nach einem teilweisen Start die betroffenen Nodes und prüfen und schließen Sie anschließend einen neuen Stopp ab, bevor Sie einen weiteren Wiederherstellungsversuch unternehmen. Die Wiederherstellung belässt die zuvor deaktivierte Richtlinie für den automatischen Start unverändert.

### Bestehende Allokationen und Rollout {#existing-allocations-and-rollout}

Generierte Node-Konfigurationen tragen `managedOrigin: { project, stack }` und `infrastructureOwnership: 'controller'`. Der Quell-Stack ist für Bereitstellung und Migrationen verantwortlich; die generierte lokale Allokation verwendet explizite, aufgelöste Verbindungen und startet Anwendungen, ohne einen weiteren Infrastruktur-Stack zu erfinden. Siehe [Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership). Sowohl ein Remote-Controller-Stopp als auch ein direkter Stopp dieses generierten lokalen Stacks verwenden dasselbe quellgebundene Protokoll einschließlich seiner Infrastruktur. Die Veröffentlichung erhält die Bindung und verweigert das Überschreiben einer Allokation, die einem anderen Stack gehört. Eine bestehende ungebundene Allokation erfordert eine explizite, nachweisgeprüfte Migration; ein neuer Controller errät die Eigentümerschaft niemals aus dem Projektnamen. Alte Owner und Nodes ohne dieses Protokoll müssen aktualisiert werden, bevor ein bestätigter Remote-Stopp verfügbar ist. Ein Empfänger muss `keepInfrastructure: true` für einen reinen Anwendungsstopp explizit in seinem Inventar/Plan sowie in der Quittung bestätigen. Ein Legacy-Empfänger, der das Feld ignoriert, wird bereits während der Vorbereitung abgelehnt, bevor irgendein Node gestoppt wird; der Controller ersetzt dies niemals stillschweigend durch einen vollständigen Stopp. Dies ist eine Aktivierungsvoraussetzung und kein automatischer Kompatibilitätsmodus.

Der Legacy-Namespace `project/deployed/app` unterstützt weiterhin einen Quell-Stack pro Projekt auf einem Node. Gleichzeitige Quell-Stacks auf demselben Node erfordern das kanonische Allokationsmodell in [G09](./release-readiness.md); Kollisionen werden bis dahin abgewiesen. Deployment-Ziele werden dauerhaft aufgezeichnet, bevor Remote-Arbeit beginnt. Ein Stopp führt dieses Journal mit der aktuellen Deklaration zusammen und behält entfernte Ziele über Controller-Neustarts hinweg bei; Verpflichtungen werden erst nach Vorliegen aller Quittungen und einer passenden Journal-Revision bereinigt. Selbst eine Änderung von einer Remote- zu einer lokalen Deklaration löscht keine Remote-Verpflichtungen. Deployments, die vor Einführung dieses Journals erstellt wurden, erfordern ein auditiertes Anfangsinventar; nicht verfügbare historische Quellen bleiben explizite Lücken. Das Docker-Inventar muss auf jedem beteiligten Node lesbar sein; ein nicht verfügbarer Docker-Daemon wird nicht als leeres Inventar interpretiert. Diese Grenzen halten das vollständige Lifecycle-Gate offen, bis Allokationsmigration und Flottenabnahme bestanden sind.
