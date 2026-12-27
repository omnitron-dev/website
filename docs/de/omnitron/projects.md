---
id: "de/omnitron/projects"
slug: "/de/docs/omnitron/projects"
title: "Projekte und Stacks"
description: "Erstellen oder registrieren Sie Xec- und Kysera-Projekte, führen Sie einmalige Befehle aus und überwachen Sie Anwendungen in benannten Umgebungen."
locale: "de"
canonicalId: "omnitron/projects"
canonicalSha256: "e3f00ddaa7514bb3"
---

# Projekte und Stacks {#projects-and-stacks}

Registrieren Sie ein Repository einmalig. Ein Projekt besitzt seine Anwendungen und internen Bibliotheken; ein Stack wählt die Anwendungen, Infrastruktur und Platzierung für eine benannte Umgebung aus. `local`, `test`, `stage` und `prod` sind gewöhnliche Stack-Namen und keine separaten Projekte. Ein Stack kann auf einer einzigen Maschine laufen oder sich über mehrere Nodes erstrecken und dabei Prozesse, Container sowie explizit konfigurierte externe Dienste kombinieren.

| Abgrenzung | Besitzt | Impliziert nicht |
| --- | --- | --- |
| Projekt | Repository, Anwendungsdefinitionen, interne Bibliotheken, Stack-Konfigurationen | Einen einzelnen Server oder eine einzelne Umgebung |
| Stack | Anwendungsauswahl, Service-Overrides, Nodes, Deployment-Richtlinie | Ein neues Projekt oder eine Kopie des Quellcodes |
| Platzierung | Eine bestimmte Anwendung bzw. einen bestimmten Dienst auf einem physischen Node | Eigentümerschaft über den gesamten Stack |
| Service-Verbindung | Das explizite Ziel und die Zugangsdaten eines Consumers | Berechtigung zum Bereitstellen oder Stoppen des Providers |

Halten Sie gemeinsam genutzten internen Code in Workspace-Paketen. Beziehen Sie unabhängig versionierte Bibliotheken aus der [Omnitron-Paketregistry](../getting-started/package-registry.md) und fixieren Sie deren Versionen. Ein Entwicklungs-Checkout ist ein expliziter lokaler Override und keine Produktionsabhängigkeit vom Dateisystem eines anderen Repositorys.

## Ein Projekt passend zur Workload auswählen {#choose-a-project}

Omnitron 0.4.15 bietet unter **Projekte → Projekt erstellen** unabhängige Auswahlmöglichkeiten für Automatisierung, Speicherung und Überwachung. Wählen Sie unten eine Aufgabe aus, um den entsprechenden CLI-Befehl anzuzeigen. Führen Sie jedes Beispiel in einem eigenen leeren Verzeichnis aus.

:::tabs{label="Eigenständiges Projekt auswählen"}
:::tab{label="Xec" value="xec"}
Verwenden Sie Xec für eine bedarfsgesteuerte Repository-Prüfung. Das Starter-Projekt hat eine einzige Runtime-Abhängigkeit: `@xec-sh/core`.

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

Der Befehl erstellt `starter_events` in `starter.sqlite`, fügt ein Ereignis über den Kysera-Executor ein und liest es anhand seiner ID wieder aus. Wählen Sie für eine bestehende PostgreSQL- oder MySQL-Datenbank bei der Erstellung `--database postgresql` bzw. `--database mysql` und geben Sie beim Ausführen des Befehls `PROJECT_OBSERVATIONS_DATABASE_URL` an. Verwenden Sie eine Datenbank, in der das Beispiel eine Tabelle anlegen und eine Zeile schreiben darf.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Kombinieren Sie beide für eine Aufgabe, die ein dauerhaftes Ergebnis hinterlassen muss, etwa das Protokollieren des Resultats einer lokalen Prüfung.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec prüft die Programme und ruft den Datenbefehl auf. Die Ausgabe enthält die gespeicherte Ereignis-ID. Jeder erneute Aufruf schreibt eine Zeile. Das Manifest enthält Xec, den Kysera-Executor, Kysely und den SQLite-Treiber. Fügen Sie Ihre Berichtsabfragen und einen Zeitplan hinzu, sobald die Workload dies erfordert.
:::
:::

Jedes Beispiel läuft vollständig durch und deklariert null Stacks. Wenn ein Prozess dauerhaft online bleiben muss, wählen Sie `--service node` für einen einfachen Worker oder `--service titan` für den Anwendungslebenszyklus von Titan. Omnitron deklariert dann einen `dev`-Stack und überwacht die Bereitschaft des Workers. Sie können beide Services mit denselben Automatisierungs- und Speicheroptionen kombinieren.

Um die Aufgabe über den Controller zu betreiben, generieren Sie deren Definition im Projektverzeichnis mit `npm run --silent pipeline`. Die generierte README-Datei führt Sie durch das Prüfen, Speichern, Überprüfen (Review) und Starten genau dieser Definition. Der Lauf und seine Ausgabe erscheinen unter **Pipelines** im System-Workspace. Das Review fixiert den Graphen und das Arbeitsverzeichnis. Bei der Ausführung werden der Quellcode und die Abhängigkeiten verwendet, die zu Beginn des Laufs dort vorhanden sind.

Das [Studio-Interview](./studio.md#try-agent-studio) bietet eine geführte Möglichkeit, dieselben Funktionen auszuwählen und deren Auswirkungen zu prüfen, bevor Dateien erstellt werden.

## Ein bestehendes Xec- oder Kysera-Projekt einbinden {#bring-an-existing-project}

Prüfen Sie in dem Repository oder Workspace-Mitglied, das Sie verwalten möchten, die erkannten Paketdeklarationen, generieren Sie die Konfiguration und registrieren Sie anschließend das Verzeichnis.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Die Vorschau liest Paketmanifeste sowie deklarierte npm-, Yarn- oder pnpm-Workspace-Mitglieder. Beim Schreibvorgang wird lediglich `omnitron.config.ts` mit leeren `apps` und `stacks` hinzugefügt. Ihre bestehenden Skripte, Abhängigkeiten, Ihr Lockfile und Ihre Datenbank behalten ihren aktuellen Lebenszyklus. Falls das Repository bereits eine Konfiguration besitzt, prüfen Sie diese und fahren direkt mit der Registrierung fort.

## Mit einer einzigen Konfiguration starten {#start-with-one-configuration}

Definieren Sie die Anwendungen einmalig in der Root-Datei `omnitron.config.ts` und beschreiben Sie die Umgebungen in deren `stacks`-Map. Registrieren Sie das Root-Verzeichnis und verwenden Sie anschließend überall dieselbe Projektidentität:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Siehe [Konfiguration](./configuration.md), [Infrastruktur-Overrides](./infrastructure.md#stack-level-overrides) und [Release-Zulassung](./releases.md). Durch das Promoten eines Releases wird kein weiteres Projekt erstellt.

## Konfigurationen in einem großen Repository zusammensetzen {#compose-configurations-in-a-large-repository}

Ein unabhängig gepflegtes Konfigurationsverzeichnis innerhalb desselben Repositorys kann Stacks zu seinem Eigentümerprojekt beitragen. Es bleibt eine Konfigurationsquelle und wird kein weiterer Workspace im Projektmenü. Jeder Quell-Stack erhält im besitzenden Projekt einen expliziten, eindeutigen Namen:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Die Console stellt denselben Vorgang unter **Projekte → Stacks importieren** bereit. Das Verzeichnis muss innerhalb des registrierten Repositorys aufgelöst werden; Symlinks dürfen diese Grenze nicht überschreiten. Ordnen Sie alle konfigurierten und vom Benutzer erstellten Quell-Stacks zu. Eine Namenskollision wird abgelehnt. Die Konfiguration ist ausführbarer Projektcode: Der Import ist eine Administratoroperation.

Ein neuer `project add`-Aufruf für ein Verzeichnis, das bereits zu einem registrierten Projekt gehört, wird mit dem Hinweis abgelehnt, stattdessen dessen Stacks zu importieren. Die Projekteinstellungen zeigen Konfigurationsquellen an; die Navigation bleibt **Projekt → Stack**.

## Eine ältere Registrierung ohne Unterbrechung der Anwendungen konsolidieren {#consolidate-an-older-registration-without-interrupting-applications}

Wenn ein Unterverzeichnis des Repositorys zuvor als `sample-research` registriert war, hängen Sie dessen bestehende Runtime-Identität explizit an:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Dies entfernt atomar das separate Katalogprojekt und weist dessen Konfiguration `sample` zu. Prozesse werden dadurch weder gestoppt, neu gestartet noch umbenannt. Autostart-Einstellungen, Secrets, Checkpoints, Log-/Metrik-Identitäten sowie bestehende Experiment-Registrierungen behalten ihre ursprünglichen Namespaces. CLI-Stack-Operationen lösen öffentliche Namen in diese Namespaces auf. `omnitron logs sample/research/api` löst dieselbe Anwendung auf wie unter ihrem früheren Namen. Low-Level-Prozessdiagnosen zeigen möglicherweise weiterhin den beibehaltenen Runtime-Namen an.

Projektweite Logs und Metriken umfassen eigene Konfigurationsquellen; durch die Auswahl eines Stacks werden sie auf diese Quelle eingegrenzt. Die Console stellt eine gespeicherte Auswahl der früheren Registrierung innerhalb des besitzenden Projekts wieder her. Die Infrastrukturkarte verwendet dieselbe Eigentümerschaft.

Der RPC erfordert `expectedRevision`; CLI und Console übermitteln die von ihnen gelesene Katalogrevision. Bei einer gleichzeitigen Änderung wird der Vorgang abgelehnt, anstatt ihn zu überschreiben. Die Eigentümerschaft der Konfiguration und das Entfernen des früheren Projekteintrags werden gemeinsam in SQLite mit synchroner FULL-Dauerhaftigkeit festgeschrieben. Wiederherstellung und Datenbank-Backup-Aufzählung schließen jede Quelle ein.

Um lediglich die Änderung der Eigentümerschaft rückgängig zu machen, ohne neuere Historie zurückzusetzen:

```bash
omnitron project configuration detach sample research
```

Dadurch wird die frühere eigenständige Registrierung wiederhergestellt und ihr Runtime-Zustand bleibt erhalten. Stellen Sie keine alte vollständige Daemon-Datenbank über neuere Telemetriedaten wieder her, um einen Import rückgängig zu machen. Ein Eigentümerprojekt mit importierten Konfigurationen kann erst entfernt werden, nachdem diese getrennt wurden.

## Einen Dienst über Projektgrenzen hinweg wiederverwenden {#reuse-a-service-across-project-boundaries}

Ein konsumierendes Projekt importiert weder die Konfiguration des Providers noch teilt es dessen Lebenszyklus. Deklarieren Sie ein externes Ziel über `serviceOverrides.external` eines Stacks und binden Sie die Zugangsdaten des Consumers über die Secret-Funktionen des Projekts ein. Der Provider bleibt für sein Deployment, seine Daten und seine Verfügbarkeit verantwortlich. Das Stoppen des Consumers darf weder den Provider stoppen noch dessen Daten entfernen. Verwenden Sie für jeden konsumierenden Stack separate Zugangsdaten nach dem Prinzip der minimalen Rechte (Least Privilege) mit einer expliziten API-/Protokollversion und Kompatibilitätsrichtlinie.

Derzeit sind diese Verbindungen explizite Endpunkte. Ein externer Override deaktiviert die lokale Bereitstellung dieses Dienstes; die Topologie meldet Konfigurationsnachweise, keinen Beweis für Live-Datenverkehr oder Zustand. Projektübergreifende Vertragsfindung (Contract Discovery), automatische Provider-Auswahl und Consumer-bewusste Rollouts sind zukünftige Control-Plane-Funktionen und keine Berechtigungen, die sich aus einem Endpunkt oder einem gemeinsamen Anzeigenamen ergeben.

Siehe den [Topologie-Workspace](./topology.md) und den [Vertrag für eine resiliente Control Plane](./resilient-control-plane.md) für die Unterscheidung zwischen gewünschter Platzierung, beobachtetem Zustand und zugelassener Ausführung.

## Einen eigenständigen Stack-Start verifizieren {#verify-a-standalone-stack-start}

Um einen lokalen Stack auf überprüftem Code zu halten, während sich der Entwickler-Checkout ändert, [bereiten Sie ein lokales Release vor und wählen es aus](./releases.md#pin-a-local-stack). Halten Sie die Auswahl für jeden Stack fest. Dessen Arbeitsverzeichnisse und persistente Daten bleiben an das registrierte Projekt gebunden. Ein Checkout-Pfad ist kein Beweis für den Entwicklungsmodus: Prüfen Sie die Release-Identität der laufenden Anwendung. Siehe [Entwicklungsmodus und ein ausgewähltes Release](./releases.md#development-mode-and-a-selected-release) für die aktuelle stack-weite Auswahlgrenze und das HMR-Verhalten.

Öffnen Sie vor dem Start eines lokalen Stacks **Stacks → Diagnose** oder führen Sie `omnitron stack diagnose sample local` aus. Diese schreibgeschützte Prüfung zeigt, wer jeden Dienst verwaltet und welche Voraussetzungen überprüft werden können, solange die Anwendungen gestoppt sind.

Wenn Sie den Stack starten möchten, führen Sie `omnitron --json stack start sample local` aus. Prüfen Sie den Exit-Code, `data.outcome` sowie die Zähler `data.online` und `data.total`. Ein Teilstart gibt den Exit-Code 1 zurück. Falls die Verbindung abbricht, lesen Sie den aktuellen Zustand aus, bevor Sie einen weiteren Start absenden.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Öffnen Sie in der Console den Bereich **Anwendungen** des Stacks oder lesen Sie im CLI-Status die **Apps**-Zeilen. **Prozess** und **Health** sind getrennte Spalten: Prozesse, die online sind, können fehlgeschlagene Domänenprüfungen aufweisen. Die Zusammenfassung des Stack-Zustands weist Warnungen, Fehler und fehlende Beobachtungen aus; die Detailansicht behält Anwendung und Node bei. **Startvoraussetzungen** prüft Konfiguration und Bereitstellung, ohne etwas zu starten. Siehe [Prozess- und Zustandsanzeigen](./diagnostics.md#process-health-and-start-prerequisites).

Eigenständige Deployments nutzen den regulären Start-Workflow. Auf einem eingebundenen HA-Cluster kann ein Operator, der eine zuvor gestoppte Installation wiederherstellt, [deren verifiziertes Release fortsetzen](#resume-installed-applications).

## Bestätigte Stack-Stopps {#confirmed-stack-stops}

Wählen Sie in Console auf einer Stack-Karte oder deren Detailseite **Review stop…**. Dasselbe
schreibgeschützte Inventar steht Viewern über
`omnitron --json stack stop <project> <stack> --dry-run` zur Verfügung. Jede Zeile identifiziert den Node, die Runtime-Registrierung,
die Anwendungen und die Container. Ein nicht verfügbarer Owner oder eine fehlende Quellbindung
wird mit dem jeweiligen Grund angezeigt und verhindert die Bestätigung. Das Öffnen oder Schließen der Prüfung
ändert weder die automatische Wiederaufnahme noch erstellt es einen Stopp-Vorgang.

Wählen Sie, ob **Anwendungen und Infrastruktur** (Standard) oder
**nur Anwendungen** gestoppt werden sollen, wobei die Container des Stacks erhalten bleiben. Verwenden Sie für Letzteres
`--keep-infrastructure` sowohl bei der Prüfung als auch bei der Ausführung:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operatoren können das geprüfte Inventar in Console bestätigen. Für die Automatisierung übergeben Sie
den zurückgegebenen Wert `data.digest` demselben Befehl mit `--review <digest>`.
Der Digest bindet sowohl den gewählten Modus als auch das Anwendungs-/Ressourceninventar.
Jede Änderung am Modus, an der Prozessgeneration, an der Allokation oder an der Ressourcenliste erfordert eine erneute Prüfung.
Ein Exit-Status ungleich null und ein Null-Digest bedeuten, dass die vollständigen Auswirkungen nicht verifiziert werden konnten.

`omnitron stack stop <project> <stack>` erstellt einen auf Eigentümerschaft geprüften Plan auf
**jedem beteiligten Node, bevor ein Stopp gesendet wird**. Jeder Node zeichnet eine Vorgangs-ID
in seinem privaten SQLite-Journal, die aktuellen Anwendungsgenerationen sowie
unveränderliche Docker-Container-IDs auf. Pläne verfallen vor der Ausführung nach zehn Minuten.
Die Vorbereitung stoppt weder Anwendungen noch entfernt sie Container.

Nach der Zulassung deaktiviert der Controller die automatische Stack-Wiederaufnahme dauerhaft. Der Prozess-Owner
persistiert eine separate Execution Fence, bevor irgendetwas beendet wird. Diese Fence
lehnt auch Watcher-Neustarts, Skalierungen und automatische Wiederherstellungsstarts ab. Ein expliziter
neuer Stack-Start darf sie erst aufheben, nachdem der vorherige Stopp bestätigt wurde.

Im Standardmodus werden Anwendungen vor ihrer Infrastruktur beendet.
Die Infrastruktur-Abgleichung und bereits zugelassenes Provisioning werden abgeschlossen, bevor
die Container geordnet entfernt werden. Docker-Volumes bleiben erhalten. Ein fehlgeschlagenes Beenden eines Prozesses
verhindert das Entfernen der Infrastruktur auf diesem Node.

Mit `--keep-infrastructure` sind die Beendigung der Anwendungen und deren Execution Fence
identisch, aber die vorhandenen Container, die Infrastruktur-Eigentümerschaft und das Remote-Zielinventar
bleiben bestehen. Das ausgewählte Release bleibt unverändert. Die automatische Wiederaufnahme von Anwendungen
ist in beiden Modi deaktiviert: Das Beibehalten der Container aktiviert Anwendungen nach einem Backend- oder
Owner-Neustart nicht wieder. Verwenden Sie einen expliziten Stack-Start, wenn die Wartung
abgeschlossen ist. Ein gestoppter Anwendungs-Stack kann daher über eine laufende Infrastruktur verfügen;
prüfen Sie `stack runtime` und die Infrastruktur-Diagnose getrennt. Andere Stacks
und Node-RPC-Verbindungen bleiben verfügbar.

Der Node gibt erst dann eine dauerhafte Quittung zurück, wenn die Prozessbeendigung, zurückgezogene RPC-Dienste
und das angeforderte Infrastruktur-Ergebnis bestätigt wurden: das Fehlen der Container
bei einem vollständigen Stopp oder dieselben beibehaltenen Container-IDs bei einem Stopp nur für Anwendungen.
Ein verändertes Inventar der beibehaltenen Container lässt den Vorgang unbestätigt. Ein erneuter Versuch mit derselben Vorgangs-ID
gleicht deren Quittung ab; eine alte Quittung kann keine spätere Anwendungsgeneration
bestätigen. Eine Zeitüberschreitung oder eine unterbrochene Verbindung bleibt **unbestätigt**. Dies bedeutet nicht,
dass die Anwendungen gestoppt wurden, und es löst keinen Fallback aus, der Prozesse anhand eines
bloßen App-Namens, Ports oder Verzeichnisses beendet.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Die Antwort enthält `stopOperation`: deren ID, Phase, festgeschriebene Absicht,
Ergebnisse pro Node und Diagnosegründe. Console verwendet denselben persistierten Zustand,
auch nach einem Neuladen der Seite oder des Backends. Ein fehlgeschlagener Stopp behält die für den Abgleich erforderlichen
Ressourcen bei; schließen Sie ihn ab, bevor Sie ein neues Deployment starten. Jeder durch Benutzer ausgelöste Stopp
protokolliert Erfolg oder Misserfolg im Audit-Trail.

### Installierte Anwendungen wiederaufnehmen {#resume-installed-applications}

Nachdem ein Operator einen signierten Stopp bestätigt hat, kann der gewählte Controller dieselben installierten Anwendungen auf ihren ursprünglichen Nodes wiederaufnehmen. Verwenden Sie **Resume installed apps** in Console oder führen Sie Folgendes aus:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Jeder Node muss weiterhin an den Quell-Stack gebunden sein und die gestoppten Prozessgenerationen sowie die verifizierten Release-Artefakte vorhalten. Der Stopp muss den exakten Vorgang jedes Nodes identifizieren und darf keine Container entfernt haben. Eine geänderte Platzierung, eine fehlende Owner-Fähigkeit, eine ältere Quittung ohne Node-Vorgangs-ID oder eine fehlende Installation verhindert die Wiederherstellung. Prüfen Sie einen neuen Stopp, um eine ältere Quittung zu ersetzen. Verwenden Sie ein Deployment, wenn eine Anwendung ein anderes Release oder eine andere Konfiguration benötigt.

Der Prozess-Owner bindet die Anwendungsgeneration, die Startkonfiguration, das Manifest, das Archiv und den installierten Verzeichnisbaum beim verifizierten Start. Ein Backend-Upgrade allein kann diesen Nachweis für einen alten Owner nicht rekonstruieren. Klassische Node-Anwendungen müssen ihre Bereitschaft innerhalb von 30 Sekunden über IPC bestätigen (zum Beispiel mit `process.send?.("ready")`).

Die Vorbereitung prüft jeden Node vor dem ersten Start. Jeder Owner nimmt seine Anwendungen in Abhängigkeitsreihenfolge wieder auf. Ein Node bestätigt den Erfolg erst, nachdem er beobachtet hat, dass alle Anwendungen online sind. Das Ergebnis identifiziert den Vorgang, die einzelnen Nodes, die beobachteten Anwendungen, den Zeitpunkt und den Fehlergrund. Eine verlorene Bestätigung löst das Auslesen der dauerhaften Quittung des Nodes aus. Der Controller stoppt das Dispatching beim ersten unsicheren Ziel. Die CLI gibt bei einem teilweisen oder unbestätigten Ergebnis einen Exit-Code ungleich null zurück.

Verwenden Sie den Stack-Status, um das persistierte `resumeOperation` nach einer Verbindungsunterbrechung zu prüfen. Eine Beobachtung beschreibt die Anwendungen genau zu diesem Zeitpunkt. Prüfen Sie für den aktuellen Zustand die Live-Platzierungen und Anwendungsdiagnosen des Stacks. Prüfen Sie nach einem Teilstart die betroffenen Nodes und prüfen und schließen Sie anschließend einen neuen Stopp ab, bevor Sie einen weiteren Wiederherstellungsversuch unternehmen. Die Wiederherstellung belässt die zuvor deaktivierte Richtlinie für den automatischen Start in Kraft.

### Bestehende Allokationen und Rollout {#existing-allocations-and-rollout}

Generierte Node-Konfigurationen enthalten `managedOrigin: { project, stack }` und
`infrastructureOwnership: 'controller'`. Der Quell-Stack ist Eigentümer des Provisionings und
der Migrationen; die generierte lokale Allokation verwendet explizite aufgelöste Verbindungen und
startet Anwendungen, ohne einen weiteren Infrastruktur-Stack zu erfinden. Siehe
[Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership). Sowohl
der Remote-Controller-Stopp als auch ein direkter Stopp dieses generierten lokalen Stacks nutzen
dasselbe quellgebundene Protokoll, einschließlich der zugehörigen Infrastruktur. Die Veröffentlichung bewahrt
die Bindung und lehnt es ab, eine Allokation zu überschreiben, die einem anderen Stack gehört.
Eine bestehende ungebundene Allokation erfordert eine explizite, nachweisgeprüfte Migration;
ein neuer Controller rät die Eigentümerschaft niemals anhand des Projektnamens. Alte Owner und
Nodes, denen dieses Protokoll fehlt, müssen aktualisiert werden, bevor ein bestätigter Remote-Stopp
verfügbar ist. Ein Empfänger muss für einen Stopp nur für Anwendungen `keepInfrastructure: true` explizit in seinem
Inventar/Plan sowie in seiner Quittung bestätigen. Ein Legacy-Empfänger, der
dieses Feld ignoriert, wird bereits während der Vorbereitung abgelehnt, bevor irgendein Node gestoppt wird; der
Controller ersetzt dies niemals stillschweigend durch einen vollständigen Stopp. Dies ist eine
Aktivierungsvoraussetzung und kein automatischer Kompatibilitätsmodus.

Der Legacy-Namespace `project/deployed/app` unterstützt weiterhin einen Quell-Stack pro
Projekt auf einem Node. Gleichzeitige Quell-Stacks auf demselben Node benötigen das kanonische
Allokationsmodell in [G09](./release-readiness.md); Kollisionen werden bis dahin abgelehnt.
Deployment-Ziele werden dauerhaft aufgezeichnet, bevor Remote-Arbeiten beginnen. Der Stopp führt
dieses Journal mit der aktuellen Deklaration zusammen und behält entfernte Ziele über
Controller-Neustarts hinweg bei; Verpflichtungen werden erst nach jeder Quittung und einer übereinstimmenden
Journal-Revision gelöscht. Selbst eine Änderung von einer Remote- zu einer lokalen Deklaration löscht
Remote-Verpflichtungen nicht. Deployments, die vor der Einführung dieses Journals erfolgten, erfordern ein auditiertes
Anfangsinventar; nicht verfügbare historische Quellen bleiben explizite Lücken.
Das Docker-Inventar muss auf jedem beteiligten Node lesbar sein; ein nicht verfügbarer
Docker-Daemon wird nicht als leeres Inventar interpretiert. Diese Grenzen halten das
vollständige Lebenszyklus-Gate offen, bis die Allokationsmigration und die Flottenabnahme bestanden sind.
