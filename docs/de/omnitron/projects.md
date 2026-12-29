---
id: "de/omnitron/projects"
slug: "/de/docs/omnitron/projects"
title: "Projekte und Stacks"
description: "Erstellen oder registrieren Sie Xec- und Kysera-Projekte, führen Sie einmalige Befehle aus und überwachen Sie Anwendungen in benannten Umgebungen."
locale: "de"
canonicalId: "omnitron/projects"
canonicalSha256: "c4dade65c1ca4ebd"
---

# Projekte und Stacks {#projects-and-stacks}

Registrieren Sie ein Repository einmalig. Ein Projekt besitzt seine Anwendungen und internen Bibliotheken;
ein Stack wählt die Anwendungen, die Infrastruktur und das Placement für eine benannte Umgebung aus.
`local`, `test`, `stage` und `prod` sind gewöhnliche Stack-Namen und keine separaten Projekte.
Ein Stack kann auf einer einzelnen Maschine laufen oder sich über mehrere Nodes erstrecken und dabei Prozesse, Container
sowie explizit konfigurierte externe Dienste kombinieren.

| Abgrenzung | Besitzt | Impliziert nicht |
| --- | --- | --- |
| Projekt | Repository, Anwendungsdefinitionen, interne Bibliotheken, Stack-Konfigurationen | Einen einzelnen Server oder eine einzelne Umgebung |
| Stack | Anwendungsauswahl, Service-Overrides, Nodes, Deployment-Richtlinie | Ein neues Projekt oder eine Kopie des Quellcodes |
| Placement | Eine bestimmte Anwendung bzw. ein bestimmter Dienst auf einem physischen Node | Eigentümerschaft über den gesamten Stack |
| Service-Verbindung | Explizites Ziel und Zugangsdaten eines Consumers | Berechtigung zum Bereitstellen oder Stoppen des Providers |

Halten Sie gemeinsam genutzten internen Code in Workspace-Paketen. Beziehen Sie unabhängig versionierte Bibliotheken
aus der [Omnitron-Paket-Registry](../getting-started/package-registry.md) und legen Sie deren Versionen fest. Ein Entwicklungs-Checkout ist ein expliziter
lokaler Override und keine Produktionsabhängigkeit vom Dateisystem eines anderen Repositorys.

## Ein Projekt anhand seines Workloads auswählen {#choose-a-project}

Omnitron 0.4.15 bietet unter **Projekte → Projekt erstellen** unabhängige Auswahlmöglichkeiten für Automatisierung, Speicherung und Überwachung. Wählen Sie unten eine Aufgabe aus, um den entsprechenden CLI-Befehl anzuzeigen. Führen Sie jedes Beispiel in einem eigenen leeren Verzeichnis aus.

:::tabs{label="Eigenständiges Projekt auswählen"}
:::tab{label="Xec" value="xec"}
Verwenden Sie Xec für eine On-Demand-Überprüfung des Repositorys. Das Starter-Projekt hat genau eine Runtime-Abhängigkeit: `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Der Befehl prüft die generierten Programme mit Node, gibt die Dateinamen aus und beendet sich. Erweitern Sie `starter-task.js` um die Aufgaben, die Ihre Prüfung ausführen soll.
:::
:::tab{label="Kysera" value="kysera"}
Verwenden Sie Kysera, wenn ein Skript Daten speichern und wieder abrufen muss. Mit SQLite können Sie den gesamten Ablauf direkt auf Ihrer Maschine ausprobieren.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Der Befehl erstellt `starter_events` in `starter.sqlite`, fügt ein Ereignis über den Kysera-Executor ein und liest es anhand seiner ID wieder aus. Wählen Sie für eine bestehende PostgreSQL- oder MySQL-Datenbank bei der Erstellung `--database postgresql` oder `--database mysql` und geben Sie beim Ausführen des Befehls `PROJECT_OBSERVATIONS_DATABASE_URL` an. Verwenden Sie eine Datenbank, in der das Beispiel eine Tabelle erstellen und eine Zeile schreiben darf.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Kombinieren Sie beide für eine Aufgabe, die ein dauerhaftes Ergebnis hinterlassen muss, etwa das Protokollieren des Resultats einer lokalen Prüfung.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec prüft die Programme und ruft den Datenbefehl auf. Die Ausgabe enthält die gespeicherte Ereignis-ID. Jeder erneute Aufruf schreibt eine Zeile. Das Manifest umfasst Xec, den Kysera-Executor, Kysely und den SQLite-Treiber. Fügen Sie Ihre Berichtsabfragen und einen Zeitplan hinzu, sobald der Workload dies erfordert.
:::
:::

Jedes Beispiel läuft bis zum Abschluss und deklariert null Stacks. Wenn ein Prozess dauerhaft online bleiben muss, wählen Sie `--service node` für einen einfachen Worker oder `--service titan` für den Anwendungslebenszyklus von Titan. Omnitron deklariert dann einen `dev`-Stack und beobachtet die Bereitschaft des Workers. Sie können beide Services mit denselben Automatisierungs- und Speicheroptionen kombinieren.

Um den Task über den Controller zu betreiben, generieren Sie dessen Definition im Projektverzeichnis mit `npm run --silent pipeline`. Die generierte README führt Sie durch das Prüfen, Speichern, Überprüfen und Starten genau dieser Definition. Ausführung und Ausgabe erscheinen unter **Pipelines** im System-Workspace. Die Überprüfung fixiert den Graphen und das Arbeitsverzeichnis. Die Ausführung verwendet den Quellcode und die Abhängigkeiten, die beim Start des Laufs dort vorhanden sind.

Das [Studio-Interview](./studio.md#try-agent-studio) bietet eine geführte Möglichkeit, dieselben Funktionen auszuwählen und deren Auswirkungen zu prüfen, bevor Dateien erstellt werden.

## Ein bestehendes Xec- oder Kysera-Projekt einbinden {#bring-an-existing-project}

Prüfen Sie in dem Repository oder Workspace-Mitglied, das Sie verwalten möchten, die erkannten Paketdeklarationen, generieren Sie die Konfiguration und registrieren Sie anschließend das Verzeichnis.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Die Vorschau liest Paketmanifeste sowie deklarierte npm-, Yarn- oder pnpm-Workspace-Mitglieder. Der Schreibvorgang fügt lediglich `omnitron.config.ts` mit leeren `apps` und `stacks` hinzu. Ihre bestehenden Skripte, Abhängigkeiten, die Lockfile und die Datenbank behalten ihren bisherigen Lebenszyklus. Wenn das Repository bereits über eine Konfiguration verfügt, überprüfen Sie diese und fahren direkt mit der Registrierung fort.

## Mit einer einzigen Konfiguration beginnen {#start-with-one-configuration}

Definieren Sie die Anwendungen einmalig in der Root-Datei `omnitron.config.ts` und beschreiben Sie Umgebungen
in deren `stacks`-Zuordnung. Registrieren Sie das Root-Verzeichnis und verwenden Sie anschließend überall dieselbe Projektidentität:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Siehe [Konfiguration](./configuration.md), [Infrastruktur-Overrides](./infrastructure.md#stack-level-overrides)
und [Release-Freigabe](./releases.md). Durch das Promoten eines Releases wird kein weiteres Projekt erstellt.

## Konfigurationen in einem großen Repository zusammensetzen {#compose-configurations-in-a-large-repository}

Ein unabhängig gepflegtes Konfigurationsverzeichnis innerhalb desselben Repositorys kann
Stacks zu seinem Eigentümer beitragen. Es bleibt eine Konfigurationsquelle und wird kein weiterer
Workspace im Projektmenü. Jeder Quell-Stack erhält einen expliziten, eindeutigen Namen im
besitzenden Projekt:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Die Console stellt denselben Vorgang über **Projekte → Stacks importieren** bereit. Das Verzeichnis
muss innerhalb des registrierten Repositorys aufgelöst werden; Symlinks dürfen diese Grenze nicht überschreiten.
Ordnen Sie alle konfigurierten und von Benutzern erstellten Quell-Stacks zu. Eine Namenskollision wird abgelehnt.
Die Konfiguration ist ausführbarer Projektcode: Der Import ist ein Administratorvorgang.

Ein neues `project add` für ein Verzeichnis, das bereits einem registrierten Projekt gehört, wird abgelehnt
und verweist auf den Import seiner Stacks. Die Projekteinstellungen zeigen Konfigurationsquellen an;
die Navigation bleibt **Projekt → Stack**.

## Eine ältere Registrierung ohne Unterbrechung der Anwendungen konsolidieren {#consolidate-an-older-registration-without-interrupting-applications}

Wenn ein Unterverzeichnis des Repositorys zuvor als `sample-research` registriert wurde, hängen Sie
seine bestehende Runtime-Identität explizit an:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Dies entfernt atomar das separate Katalogprojekt und weist dessen Konfiguration
`sample` zu. Es stoppt, startet neu oder benennt keine Prozesse um. Autostart-Einstellungen, Secrets,
Checkpoints, Log-/Metrik-Identitäten und bestehende Experiment-Registrierungen behalten ihre
ursprünglichen Namespaces. CLI-Stack-Operationen lösen öffentliche Namen in diese Namespaces auf.
`omnitron logs sample/research/api` löst dieselbe Anwendung auf wie unter ihrem früheren Namen.
Low-Level-Prozessdiagnosen zeigen möglicherweise weiterhin den beibehaltenen Runtime-Namen an.

Projektweite Logs und Metriken schließen eigene Konfigurationsquellen ein; die Auswahl eines einzelnen
Stacks grenzt sie auf diese Quelle ein. Die Console stellt eine gespeicherte Auswahl der früheren
Registrierung innerhalb des besitzenden Projekts wieder her. Die Infrastrukturkarte verwendet dieselbe Eigentümerschaft.

Der RPC erfordert `expectedRevision`; CLI und Console übergeben die gelesene Katalog-Revision.
Eine konkurrierende Änderung lehnt den Vorgang ab, statt ihn zu überschreiben. Konfigurationseigentümerschaft
und das Entfernen der früheren Projektzeile werden gemeinsam in SQLite mit FULL-synchroner
Dauerhaftigkeit festgeschrieben. Wiederherstellung und Datenbank-Backup-Auflistung umfassen jede Quelle.

Um ausschließlich die Änderung der Eigentümerschaft rückgängig zu machen, ohne neuere Historie zurückzusetzen:

```bash
omnitron project configuration detach sample research
```

Dies stellt die frühere eigenständige Registrierung wieder her und bewahrt deren Runtime-Zustand.
Stellen Sie keine alte vollständige Daemon-Datenbank über neuere Telemetriedaten hinweg wieder her, um einen Import rückgängig zu machen.
Ein Eigentümer mit importierten Konfigurationen kann erst entfernt werden, wenn diese getrennt wurden.

## Einen Dienst über Projektgrenzen hinweg wiederverwenden {#reuse-a-service-across-project-boundaries}

Ein konsumierendes Projekt importiert weder die Konfiguration des Providers noch teilt es dessen Lebenszyklus.
Deklarieren Sie ein externes Ziel über `serviceOverrides.external` eines Stacks; binden Sie
Consumer-Zugangsdaten über die Secret-Funktionen des Projekts ein. Der Provider bleibt
für sein Deployment, seine Daten und seine Verfügbarkeit verantwortlich. Das Stoppen des Consumers darf
diesen Provider nicht stoppen und seine Daten nicht entfernen. Verwenden Sie separate Zugangsdaten mit minimalen Berechtigungen für
jeden konsumierenden Stack, zusammen mit einer expliziten API-/Protokollversion und Kompatibilitätsrichtlinie.

Derzeit sind diese Verbindungen explizite Endpunkte. Ein externer Override deaktiviert die lokale
Bereitstellung dieses Dienstes; die Topologie meldet Konfigurationsnachweise, keinen Nachweis
für Live-Datenverkehr oder Health. Projektübergreifende Vertragserkennung, automatische Provider-Auswahl
und Consumer-bewusstes Rollout sind zukünftige Fähigkeiten der Control Plane und keine
Berechtigungen, die durch einen Endpunkt oder einen gemeinsamen Anzeigenamen impliziert werden.

Siehe den [Topologie-Arbeitsbereich](./topology.md) und den
[Vertrag der resilienten Control Plane](./resilient-control-plane.md) für die Unterscheidung
zwischen gewünschtem Placement, beobachtetem Zustand und freigegebener Ausführung.


## Den Start eines eigenständigen Stacks verifizieren {#verify-a-standalone-stack-start}

Um einen lokalen Stack auf überprüftem Code zu halten, während sich der Entwickler-Checkout ändert,
können Sie ein [lokales Release vorbereiten und auswählen](./releases.md#pin-a-local-stack). Erfassen Sie die
Auswahl für jeden Stack. Seine Arbeitsverzeichnisse und persistenten Daten bleiben
an das registrierte Projekt gebunden.
Ein Checkout-Pfad ist kein Nachweis für den Entwicklungsmodus: Prüfen Sie die Release-Identität
der laufenden Anwendung. Siehe [Entwicklungsmodus und ein ausgewähltes Release](./releases.md#development-mode-and-a-selected-release)
für die aktuelle stackweite Auswahlgrenze und das HMR-Verhalten.

Bevor Sie einen lokalen Stack starten, öffnen Sie **Stacks → Diagnose** oder führen Sie
`omnitron stack diagnose sample local` aus. Diese schreibgeschützte Prüfung zeigt, wer jeden Dienst
verwaltet und welche Voraussetzungen verifiziert werden können, während die Anwendungen gestoppt sind.

Wenn Sie den Stack starten möchten, führen Sie `omnitron --json stack start sample local` aus.
Prüfen Sie den Exit-Code, `data.outcome` sowie die Zähler `data.online` und `data.total`.
Ein partieller Start liefert Exit-Code 1. Wenn die Verbindung abbricht, lesen Sie den aktuellen
Zustand aus, bevor Sie einen weiteren Start absenden.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Öffnen Sie den Bereich **Anwendungen** des Stacks in der Console oder lesen Sie die **Apps**-Zeilen
im CLI-Status. **Prozess** und **Health** sind getrennte Spalten: Bei Online-Prozessen
können Domänenprüfungen fehlgeschlagen sein. Die Stack-Health-Zusammenfassung weist Warnungen,
Fehler und fehlende Beobachtungen aus; die Detailansicht behält Anwendung und Node bei.
**Startvoraussetzungen** prüft Konfiguration und Bereitstellung, ohne etwas zu starten.
Siehe [Prozess- und Health-Messwerte](./diagnostics.md#process-health-and-start-prerequisites).

Eigenständige Deployments nutzen den gewöhnlichen Start-Workflow. Auf einem eingebundenen HA-Cluster
kann ein Operator bei der Wiederherstellung einer zuvor gestoppten Installation
[dessen verifiziertes Release wieder aufnehmen](#resume-installed-applications).

## Bestätigte Stack-Stopps {#confirmed-stack-stops}

Wählen Sie in der Console auf einer Stack-Karte oder deren Detailseite **Stopp prüfen…**. Dasselbe schreibgeschützte Inventar steht Betrachtern über `omnitron --json stack stop <project> <stack> --dry-run` zur Verfügung. Jede Zeile identifiziert den Node, die Runtime-Registrierung, die Anwendungen und die Container. Ein nicht verfügbarer Owner oder eine fehlende Quellbindung wird mit dem entsprechenden Grund angezeigt und verhindert die Bestätigung. Das Öffnen oder Schließen der Prüfung ändert weder die automatische Wiederaufnahme noch wird dadurch ein Stopp-Vorgang ausgelöst.

Wählen Sie, ob **Anwendungen und Infrastruktur** (Standardeinstellung) oder **nur Anwendungen** gestoppt werden sollen, wobei die Container des Stacks erhalten bleiben. Für Letzteres verwenden Sie `--keep-infrastructure` sowohl bei der Prüfung als auch bei der Ausführung:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operatoren können das geprüfte Inventar in der Console bestätigen. Für die Automatisierung übergeben Sie den zurückgegebenen `data.digest` mit `--review <digest>` an denselben Befehl. Lokale Administratoren, die einen kalten Runtime-Übergang vorbereiten, können außerdem `--for-runtime <artifact>` (behält kalte Infrastruktur bei und hält Backups vor) sowie `--backup-window-minutes <1-60>` (Standardwert `15`) übergeben. Der Digest bindet sowohl den gewählten Modus als auch das Anwendungs-/Ressourceninventar. Eine Änderung des Modus, der Prozessgeneration, der Zuweisung oder der Ressourcenliste erfordert eine erneute Prüfung. Ein Exit-Status ungleich null und ein Null-Digest bedeuten, dass die vollständigen Auswirkungen nicht verifiziert werden konnten. Nach einem unklaren Netzwerkabbruch prüfen Sie den bestätigten Zustand mit `omnitron stack confirm-stop` / `stack confirm-start` (siehe [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` erstellt auf **jedem beteiligten Node einen auf Eigentümerschaft geprüften Plan, bevor ein Stopp gesendet wird**. Jeder Node erfasst in seinem privaten SQLite-Journal eine Vorgangs-ID, die aktuellen Anwendungsgenerationen und unveränderliche Docker-Container-IDs. Pläne verfallen vor der Ausführung nach zehn Minuten. Die Vorbereitung stoppt weder Anwendungen noch entfernt sie Container.

Sobald der Vorgang zugelassen wurde, deaktiviert der Controller dauerhaft die automatische Stack-Wiederaufnahme. Der Prozess-Owner persistiert eine separate Execution Fence, bevor irgendetwas beendet wird. Diese Fence weist auch Watcher-Neustarts, Skalierungen und automatische Wiederherstellungsstarts zurück. Ein expliziter neuer Stack-Start darf sie erst aufheben, nachdem der vorherige Stopp bestätigt wurde.

Im Standardmodus werden Anwendungen vor ihrer Infrastruktur beendet. Die Infrastruktur-Reconciliation und bereits zugelassene Bereitstellungen laufen geordnet aus (Drain), bevor die Container ordnungsgemäß entfernt werden. Docker-Volumes bleiben erhalten. Eine fehlgeschlagene Prozessbeendigung verhindert das Entfernen der Infrastruktur auf diesem Node.

Mit `--keep-infrastructure` verhalten sich die Beendigung der Anwendungen und deren Execution Fence identisch, jedoch bleiben die vorhandenen Container, die Infrastruktur-Eigentümerschaft und das Remote-Zielinventar bestehen. Das ausgewählte Release bleibt unverändert. Die automatische Anwendungs-Wiederaufnahme ist in beiden Modi deaktiviert: Das Beibehalten der Container aktiviert Anwendungen nach einem Backend- oder Owner-Neustart nicht erneut. Verwenden Sie einen expliziten Stack-Start, sobald die Wartung abgeschlossen ist. Ein gestoppter Anwendungs-Stack kann daher über laufende Infrastruktur verfügen; prüfen Sie `stack runtime` und die Infrastrukturdiagnose getrennt. Andere Stacks und Node-RPC-Verbindungen bleiben verfügbar.

Der Node gibt erst dann eine dauerhafte Quittung (Receipt) zurück, nachdem die Prozessbeendigung, zurückgezogene RPC-Dienste und das angeforderte Infrastruktur-Ergebnis bestätigt wurden: das Fehlen der Container bei einem vollständigen Stopp oder dieselben beibehaltenen Container-IDs bei einem reinen Anwendungsstopp. Ein verändertes Inventar beibehaltener Container lässt den Vorgang unbestätigt. Ein erneuter Versuch mit derselben Vorgangs-ID gleicht die Quittung ab; eine alte Quittung kann keine spätere Anwendungsgeneration bestätigen. Ein Timeout oder ein Verbindungsverlust bleibt **unbestätigt**. Dies bedeutet nicht, dass die Anwendungen gestoppt wurden, und löst keinen Fallback aus, der Prozesse allein anhand von App-Name, Port oder Verzeichnis beendet.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Die Antwort enthält `stopOperation`: deren Identität, Phase, festgeschriebene Absicht (Committed Intent), Ergebnisse pro Node und Diagnosegründe. Die Console verwendet denselben persistierten Zustand, auch nach einem Neuladen der Seite oder des Backends. Ein fehlgeschlagener Stopp behält die für die Reconciliation erforderlichen Ressourcen bei; schließen Sie ihn ab, bevor Sie ein neues Deployment starten. Jeder Benutzerstopp protokolliert Erfolg oder Fehlschlag im Audit-Trail.

### Installierte Anwendungen fortsetzen {#resume-installed-applications}

Nachdem ein Operator einen signierten Stopp bestätigt hat, kann der gewählte Controller dieselben installierten Anwendungen auf ihren ursprünglichen Nodes fortsetzen. Wählen Sie in der Console **Installierte Apps fortsetzen** oder führen Sie folgenden Befehl aus:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Jeder Node muss weiterhin an den Quell-Stack gebunden sein sowie die gestoppten Prozessgenerationen und verifizierten Release-Artefakte vorhalten. Der Stopp muss den genauen Vorgang jedes Nodes identifizieren und darf keine Container entfernt haben. Ein geändertes Placement, eine fehlende Owner-Fähigkeit, eine ältere Quittung ohne Node-Vorgangs-ID oder eine fehlende Installation verhindert die Wiederherstellung. Prüfen Sie einen neuen Stopp, um eine ältere Quittung zu ersetzen. Verwenden Sie ein Deployment, wenn eine Anwendung ein anderes Release oder eine andere Konfiguration benötigt.

Der Prozess-Owner bindet beim verifizierten Start die Anwendungsgeneration, die Startkonfiguration, das Manifest, das Archiv und den installierten Verzeichnisbaum. Ein Backend-Upgrade allein kann diesen Nachweis für einen alten Owner nicht rekonstruieren. Klassische Node-Anwendungen müssen ihre Bereitschaft innerhalb von 30 Sekunden über IPC bestätigen (zum Beispiel mit `process.send?.("ready")`).

Die Vorbereitung prüft jeden Node vor dem ersten Start. Jeder Owner setzt seine Anwendungen in Abhängigkeitsreihenfolge fort. Ein Node bestätigt den Erfolg erst, nachdem er alle Anwendungen als online beobachtet hat. Das Ergebnis identifiziert den Vorgang, die einzelnen Nodes, die beobachteten Anwendungen, den Zeitpunkt und den Fehlergrund. Eine verlorene Bestätigung löst das Auslesen der dauerhaften Quittung des Nodes aus. Der Controller stoppt das Dispatching beim ersten unsicheren Ziel. Die CLI gibt bei einem teilweisen oder unbestätigten Ergebnis einen Exit-Code ungleich null zurück.

Verwenden Sie den Stack-Status, um die persistierte `resumeOperation` nach einer Verbindungsunterbrechung zu untersuchen. Eine Beobachtung beschreibt die Anwendungen zu diesem konkreten Zeitpunkt. Für den aktuellen Gesundheitszustand prüfen Sie die Live-Placements und die Anwendungsdiagnose des Stacks. Untersuchen Sie nach einem Teilstart die betroffenen Nodes und prüfen und vervollständigen Sie anschließend einen neuen Stopp vor einem weiteren Wiederherstellungsversuch. Die Wiederherstellung belässt die zuvor deaktivierte automatische Startrichtlinie unverändert.

### Bestehende Zuweisungen und Rollout {#existing-allocations-and-rollout}

Generierte Node-Konfigurationen tragen `managedOrigin: { project, stack }` und `infrastructureOwnership: 'controller'`. Der Quell-Stack ist Eigentümer von Provisionierung und Migrationen; die generierte lokale Zuweisung verwendet explizite aufgelöste Verbindungen und startet Anwendungen, ohne einen weiteren Infrastruktur-Stack zu erfinden. Siehe [Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership). Sowohl ein Remote-Controller-Stopp als auch ein direkter Stopp dieses generierten lokalen Stacks verwenden dasselbe quellgebundene Protokoll einschließlich seiner Infrastruktur. Die Veröffentlichung bewahrt die Bindung und verweigert das Überschreiben einer Zuweisung, die einem anderen Stack gehört. Eine bestehende ungebundene Zuweisung erfordert eine explizite, nachweisgeprüfte Migration; ein neuer Controller rät niemals die Eigentümerschaft anhand des Projektnamens. Alte Owner und Nodes ohne dieses Protokoll müssen aktualisiert werden, bevor der bestätigte Remote-Stopp verfügbar ist. Ein Empfänger muss `keepInfrastructure: true` bei einem reinen Anwendungsstopp explizit in seinem Inventar/Plan und in seiner Quittung bestätigen. Ein Legacy-Empfänger, der das Feld ignoriert, wird bereits während der Vorbereitung abgelehnt, bevor irgendein Node gestoppt wird; der Controller ersetzt dies niemals stillschweigend durch einen vollständigen Stopp. Dies ist eine Aktivierungsvoraussetzung, kein automatischer Kompatibilitätsmodus.

Der Legacy-Namespace `project/deployed/app` unterstützt weiterhin einen Quell-Stack pro Projekt auf einem Node. Gleichzeitige Quell-Stacks auf demselben Node benötigen das kanonische Zuweisungsmodell in [G09](./release-readiness.md); bis dahin werden Kollisionen abgelehnt. Deployment-Ziele werden dauerhaft aufgezeichnet, bevor Remote-Arbeit beginnt. Ein Stopp führt dieses Journal mit der aktuellen Deklaration zusammen und behält entfernte Ziele über Controller-Neustarts hinweg bei; Verpflichtungen werden erst nach Vorliegen jeder Quittung und einer übereinstimmenden Journal-Revision gelöscht. Selbst eine Änderung von einer Remote- zu einer lokalen Deklaration löscht keine Remote-Verpflichtungen. Deployments, die vor Einführung dieses Journals erfolgten, erfordern ein auditiertes Anfangsinventar; nicht verfügbare historische Quellen bleiben explizite Lücken. Das Docker-Inventar muss auf jedem beteiligten Node lesbar sein; ein nicht verfügbarer Docker-Daemon wird nicht als leeres Inventar interpretiert. Diese Abgrenzungen halten das Gate für den vollständigen Lebenszyklus offen, bis Zuweisungsmigration und Flottenabnahme bestanden sind.
