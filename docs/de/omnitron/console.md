---
sidebar_position: 11
id: "de/omnitron/console"
slug: "/de/docs/omnitron/console"
title: "Webkonsole"
description: "Die richtige Anwendung finden, Readiness und Metriken gemeinsam auswerten und eine Console-Ansicht mit einer schreibgeschützten CLI-Prüfung vergleichen."
locale: "de"
canonicalId: "omnitron/console"
canonicalSha256: "8f85991071dfe884"
---

# Webkonsole {#web-console}

Console hilft Ihnen dabei, zwei unterschiedliche Fragen zu beantworten. **Ist der Prozess online?**
Prüfen Sie dessen Instanz und Generation. **Kann die Anwendung Traffic verarbeiten?** Untersuchen Sie die
Readiness-Prüfungen der Anwendung und deren jüngste Beobachtung.

Führen Sie auf einer von Ihnen betriebenen Installation zuerst `omnitron webapp status` aus. Wenn
Console läuft, öffnen Sie die URL aus diesem Bericht und melden sich an. Mit der Kurzform
`omnitron webapp open` können Sie außerdem eine temporäre Console starten, falls sie angehalten ist.
Verwenden Sie den Status-Befehl für eine schreibgeschützte Prüfung.

Diese Anleitung folgt [Console 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46/apps/omnitron/webapp).
Sie nutzt dieselben Netron-RPC-Dienste wie die CLI. Der ausgewählte Workspace
und Ihre Berechtigungen bestimmen, welche Daten und Aktionen verfügbar sind.

## Eine Warnung auswerten {#read-a-warning}

Die Screenshots verwenden Beispieldaten aus einem Vorschau-Build von Console.
Vergleichen Sie Stack, Readiness und Metriken. Wählen Sie ein Bild aus, um es in voller Größe zu öffnen.

<ConsoleGuide hydrate="visible" locale="de" />

1. Vergleichen Sie unter **Sample → staging → Overview** die Bereiche **Process** und **Health**
   für `search`. Alle sieben Anwendungen sind online. Eine meldet eine Warnung.
2. Öffnen Sie **search → Overview**. Vier von fünf Prüfungen sind erfolgreich. Die Index-Warteschlange
   meldet 42 wartende Dokumente, wobei das älteste vor 35 Sekunden eingereiht wurde.
3. Öffnen Sie **Metrics**. Seit dem Prozessstart haben drei Anfragen einen 5xx-Status zurückgegeben.
   Die Latenz-Kachel deckt 60 Sekunden ab und die Diagramme zeigen fünf
   Minuten. Allein anhand dieser Gesamtzahl lässt sich der Zeitpunkt der Fehler nicht eingrenzen.
4. Nutzen Sie **View logs** in der Anwendungsübersicht, um das Zeitintervall
   rund um die Warnung zu untersuchen. Prüfen Sie, ob die Warteschlange
   abgearbeitet wird, bevor Sie einen Neustart in Betracht ziehen. Die Anzahl allein sagt noch nicht aus,
   ob die Indexierung ins Stocken geraten ist.

Für eine zweite Ansicht desselben Stacks verwenden Sie den
[schreibgeschützten Befehls-Builder](./cli.md#inspect-one-stack) mit dem Projekt
`sample` und dem Stack `staging`. Falls einer der beiden Namen von Ihrem aktuellen
Ziel abweicht, wechseln Sie zuerst den Workspace.

### Welchen Start lese ich gerade? {#which-launch}

Lesen Sie in der lokalen Anwendungskarte **Runtime → Generation** zusammen mit dem
Controller-Handle und der Prozess-ID ab. Eine Anwendung kann ihren Namen über einen
Neustart hinweg behalten. Prüfen Sie diese drei Bereiche, bevor Sie Schlüsse ziehen.

| Bereich | Was der Messwert abdeckt | Nächste Schritte |
| --- | --- | --- |
| **Overview** | Prozessstatus und Readiness sind getrennt. Ein Bericht aus einer anderen Generation kann diesen Start nicht verifizieren. | Lesen Sie Warnungen und Fehler zuerst. Falls der Bericht abgelaufen oder die Aktualisierung fehlgeschlagen ist, prüfen Sie den Zeitstempel, bevor Sie sich auf frühere Ergebnisse verlassen. |
| **Logs** | Das Log-Tail folgt dem lokalen Anwendungs-Handle. Es kann sich über mehrere Starts erstrecken. | Vergleichen Sie die Zeitstempel mit dem Start. Verwenden Sie **Pause**, um ein stabiles Zeitfenster zu lesen, und **Refresh logs**, um einmalig neu abzurufen. |
| **Metrics** | Die Aggregation gilt für das lokale Handle. Für CPU- und Speicherhistorie ist eine separate Berechtigung erforderlich. | Wählen Sie **History** und dann **Data** für die aktuellen, durchschnittlichen und Spitzenwerte. Ein Bindestrich bedeutet, dass aktuell kein Messwert vorliegt. Eine Null bedeutet eine gemessene Null. |

**View logs** setzt den Fokus auf den Tab „Logs“. Setzen Sie ein Lesezeichen für die Anwendungs-URL
mit `?tab=logs` oder `?tab=metrics`. Suchtext bleibt außerhalb der URL.
Beim Wechsel des Bereichs werden die Hintergrundabrufe des vorherigen Bereichs gestoppt.

## Workspace- und Stack-Bereich {#workspace-and-stack-scope}

**Omnitron** zeigt den Controller und seine lokalen Prozesse an. **Projects** öffnet die Registry. Wählen Sie ein Projekt aus, um mit dessen Stacks, Anwendungen und Deployments zu arbeiten. Seiten wie **Logs** und **Topology** sind in beiden Workspaces verfügbar und zeigen das jeweilige Inventar an.

Nehmen wir zum Beispiel an, die Projekte `reports` und `billing` betreiben beide eine Anwendung namens `api` in einem `dev`-Stack. Öffnen Sie in der **Overview** des Systems die Zeile `reports/dev/api`. Das Ziel lautet `/projects/reports/apps/dev/api`. Die Kopfzeile identifiziert das Projekt und in der Seitenleiste ist **Applications** aktiv. Mit Inventarzugriff öffnet der übergeordnete Breadcrumb die Anwendungsliste. Ein geteilter Link, ein neuer Tab und ein Neuladen verweisen alle auf dieselbe Anwendung. Die Zurück-Schaltfläche des Browsers kehrt zu dem Workspace zurück, von dem Sie gekommen sind.

Wählen Sie **All stacks** für das vollständige Inventar eines Projekts. Wählen Sie einen Stack aus, um die Listen einzugrenzen, zum Beispiel `/projects/reports/apps?stack=dev`. Stack-Details haben eine eigene Adresse, etwa `/projects/reports/stacks/dev`. Ein Release gehört zu seinem Build-Projekt und kann Beobachtungen aus mehreren Stacks enthalten. Die Auswahl eines Stacks grenzt diese Beobachtungen ein und legt das anfängliche Deployment-Ziel fest.

Das Workspace-Badge zählt die Stacks des Projekts. Die Fußzeile fasst den aktuellen Bereich zusammen. Auf schmalen Bildschirmen zeigt die Kopfzeile nur den Stack-Namen an. Öffnen Sie die Auswahl, um einen langen Namen vollständig zu lesen.

## Konsistente Platzierung von Aktionen {#consistent-action-placement}

Horizontale Karten- und Zeilensteuerelemente platzieren das Entfernen am vorderen Rand, mit zusätzlichem
Abstand vor gewöhnlichen Befehlen. Kartenfußzeilen halten diese gewöhnlichen Befehle
am hinteren Rand zusammen, und Gruppen brechen auf schmalen Bildschirmen um. Reine Icon-Steuerelemente
benennen ihre Aktion und Ressource für Hilfstechnologien.

Überlaufmenüs verwenden die gemeinsame Komponente `RowActions`: gewöhnliche Befehle zuerst,
destruktive Befehle zuletzt hinter einer Trennlinie. Die Tastaturnavigation folgt dieser
Reihenfolge und Escape kehrt zum Auslöser zurück. Bestätigungsdialoge platzieren Abbrechen
vor der expliziten destruktiven Bestätigung. Das Neuanordnen von Steuerelementen entfernt niemals
Rollenprüfungen, Eigentümerbeschränkungen, deaktivierte Zustände oder Bestätigungsschritte.

## Ein einheitliches Tastaturmodell {#one-keyboard-model}

Console verwendet drei Fokusebenen: **Console → Workspace-Bereich → Steuerelement**.
Der sichtbare Fokusring markiert das aktive Steuerelement; die Dateiauswahl ist unabhängig vom
Cursor. Die Befehlspalette nutzt dieselbe autorisierte Navigation wie die Seitenleiste.
Tastaturbefehle rufen die bestehenden Aktionen auf und bewahren Berechtigungsprüfungen,
Bestätigungsdialoge und deaktivierte Zustände.

| Bereich | Tasten | Aktion |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Verfügbare Seite oder Befehl finden |
| Console | Ctrl/Cmd+/ | Tastaturübersicht öffnen |
| Bereiche | F6 / Shift+F6 | Vorwärts / rückwärts zwischen Navigation, Werkzeugen, Tabellen und Workspaces wechseln |
| Aktuelle Ansicht | `/`, R | Verfügbare Suche fokussieren; aktuelle Ansicht aktualisieren |
| Steuerelemente | Tab / Shift+Tab | Zwischen Steuerelementen wechseln; Pfeiltasten bedienen Tabs und Menüs |
| Tabellen | Hoch/Runter, Pos1/Ende, Bild auf/ab | Zeilen durchblättern; Enter öffnet, Leertaste wählt aus, Escape kehrt zum Viewport zurück |
| Dateiliste | Tab / Shift+Tab | Panel über seine Dateiliste betreten; zwischen A/B wechseln, auch auf schmalen Bildschirmen |
| Dateien | Escape | Zwischen der Dateiliste und ihren Steuerelementen wechseln |
| Dateiliste | Shift+Hoch/Runter, Leertaste, Ctrl/Cmd+A | Auswahl erweitern, Datei umschalten, geladene Einträge auswählen |
| Dateien | Enter, Links/Rechts, Alt+Links/Rechts | Öffnen, übergeordnetes/ausgewähltes Verzeichnis, Verzeichnisverlauf |
| Dateien | Ctrl/Cmd+L | Aktuellen Pfad bearbeiten |
| Dateien | F2, F4, F5, Entf | Umbenennen, öffnen/editieren, in das andere Panel kopieren, in den Papierkorb verschieben |
| Logs | Pos1 | Zu den neuesten angezeigten Logs springen |
| Topology | 0, 1 | Graph einpassen, lesbaren Maßstab wiederherstellen |

Wenn Sie ein Dateipanel per Tab aus der Seitenleiste, per F6 oder durch programmatischen Fokus betreten, landet der Fokus auf
dessen Dateiliste – genau wie beim Auswählen einer Zeile mit dem Mauszeiger. Tab wechselt dann zwischen A und B.
Escape öffnet die Panel-Werkzeuge, in denen die normale Tab-Navigation verfügbar ist; Escape
kehrt zur Liste zurück. Ein Klick auf ein Eingabe- oder Auswahlfeld behält bewusst sein
natives Verhalten bei. F6 wechselt zwischen Workspace-Bereichen und überspringt dabei verschachtelte Breadcrumbs.
Es verlässt auch die SSH-Eingabe; in einem Editor-Dialog wechselt es zyklisch zwischen den Tabs, Werkzeugen
und dem Dokument dieses Dialogs, niemals zu Steuerelementen im Hintergrund. Deren übrige Kürzel und Texteingaben verbleiben auf dieser Oberfläche;
Console fängt weder getippte Befehle noch komponierten Text oder bereits behandelte Tastaturereignisse ab.
Dialoge setzen Hintergrundbefehle aus. Ein beibehaltener, ausgeblendeter Files- oder SSH-Workspace
kann keine Tastenkürzel für eine andere Seite ausführen.

Die Befehlspalette verwendet Prism `CommandPalette`; das gemeinsame Tabellen- und Suchverhalten
stammt von Prism `TableViewport` und `SearchInput`. Neue Console-Bereiche sollten
diese Grundbausteine sowie `data-keyboard-region` für sinnvolle Bereiche verwenden. Bestehende
Such- und Aktualisierungsschaltflächen können `data-console-command` bereitstellen; spezialisierte Workspaces
registrieren Kontextaktionen mit `useConsoleActions`, die nur aktiviert sind, solange sie sichtbar sind.
Vermeiden Sie es, einen weiteren globalen Keydown-Listener zu installieren. Halten Sie den Callback jedes Befehls
mit seinem Zeiger-Steuerelement geteilt und prüfen Sie Berechtigungen an der RPC-Grenze erneut.

## Abhängigkeitsnachweise in Topology {#dependency-evidence-in-topology}

Topology kombiniert den gemessenen Prozess- bzw. Container-Status mit konfigurierten Beziehungen.
`OmnitronProject.getTopology` verwendet dieselben Anwendungsdefinitionen, den Infrastruktur-Resolver,
die Umgebungspriorität und die Stack-Vault-Referenzen wie der Launch-Builder.
Schreibgeschützte Diagnosen nutzen erfasste Bootstrap-Metadaten und Konfigurationsdateien;
sie importieren niemals Anwendungs-Bootstraps und kompilieren keinen Anwendungsquellcode. Metadaten
bleiben über Backend-Übergaben hinweg erhalten. Wenn keine erfasste Deklaration verfügbar ist,
werden Datei- und Umgebungsabhängigkeiten dennoch angezeigt und die Abdeckung als unvollständig markiert.
Es werden Datenbank-, Redis-, S3- und deklarierte Service-Endpunkte sowie `dependsOn` extrahiert.
Es ist keine separate Graph-Konfiguration erforderlich. Gemeinsam genutzte Dienste erhalten Verknüpfungen von
jedem Consumer; externe Endpunkte sind eigene Knoten mit dem Status **configured / unknown**,
bis unabhängige Runtime-Nachweise vorliegen.
Ein lokaler Loopback-Endpunkt kann einem gemeinsam genutzten Container in einem anderen Projekt auf
demselben Daemon zugeordnet werden, wenn sein Dienst und der veröffentlichte Port genau einen Provider eindeutig identifizieren.
Entfernte Loopback-Adressen verbleiben auf ihrem physischen Knoten; mehrdeutige Zuordnungen bleiben
konfigurierte Endpunkte. Die Systemansicht beschränkt anwendungsspezifische Abdeckungswarnungen auf
die von ihr angezeigten Anwendungen, während Projektansichten ihre Stack-Abdeckung beibehalten.

Wählen Sie einen Knoten aus und öffnen Sie **Connections**, um Provider, Consumer und die
Konfigurationsschlüssel zu untersuchen, die die jeweilige Beziehung herstellen. Pfeile zeigen vom Consumer zum
Provider; Eigentumsverknüpfungen sind mit **Provisioned for** beschriftet. Gestrichelte Abhängigkeitsverknüpfungen beschreiben
die Konfiguration, keinen gemessenen Traffic. Userinfo, URL-Pfade, Abfrageparameter, Hashes
und Zugangsdaten gelangen niemals in diese Topology-Antwort. Fehlende Definitionen oder
nicht unterstützte Backends erzeugen eine Meldung über unvollständige Daten statt eines
scheinbar vollständigen, leeren Graphen.

Der System-Workspace kombiniert die Anwendungen und Container dieses Daemons mit entfernten
Stack-Beobachtungen über Projekte hinweg; ein Projekt-Workspace grenzt dieses Inventar ein. Dies ist kein Paket-Trace: Beliebige
Verbindungen, die nur innerhalb des Anwendungscodes aufgebaut werden, werden nicht abgeleitet, und die aktuelle
Konfiguration kann von einem Prozess abweichen, der noch nicht neu gestartet wurde. Ein grüner
Container bestätigt dessen gemeldeten Gesundheitszustand, nicht jede Verbindung eines Consumers zu ihm.

Die CLI gibt dieselben Nachweise zurück:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Consumer- und Provider-Spuren lassen Platz für Verknüpfungen und ordnen sich auf schmalen Bildschirmen
einspaltig neu an. Das Auswählen eines Knotens hebt seine Verbindungen hervor; der Inspektor bietet zudem
eine textuelle Darstellung. Die Control Plane erscheint einmal als System-Workspace,
nicht als leeres Anwendungsprojekt. Die Paketidentität unterscheidet sie von einer Benutzeranwendung,
die zufällig `omnitron` heißt.

## Tech-Stack {#tech-stack}

| Schicht | Auswahl |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 mit `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| UI-Komponenten | `@mui/material` (Emotion), mit ausgewählten Komponenten aus `@omnitron-dev/prism` |
| RPC-Client | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) über HTTP + WebSocket |
| Diagramme | Prism `Chart` / `useChart` (Lazy-loaded ApexCharts) |
| Graphen | `@xyflow/react` v13 (Topology, Abhängigkeitsgraphen) |
| State | `zustand`-Stores in `src/stores/` |
| Code-Splitting | Seitenweises `React.lazy()`; xterm wird mit SSH geladen; Prism-Komponenten nutzen explizite Subpfade |

## Dateisystemlayout {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — statische Assets, unverändert ausgeliefert
- `src/`
  - `main.tsx` — Einstiegspunkt
  - `app.tsx` — <App/> Root
  - `routes/` — Router-Definition
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Lazy-geladene Console-Bereiche
  - `components/` — gemeinsame UI-Bausteine
  - `hooks/` — eigene React-Hooks
  - `netron/` — Netron-Client und typisierte Daemon-Dienstbindungen
  - `auth/` — Sitzung, effektive Berechtigungen und Seitenzugriff
  - `stores/` — zustand-State-Stores
  - `assets/` — Icons
  - `utils/`
  - `stubs/` — fs/path-Stubs für durch Prism eingebundene Node-Builtins
:::

## Routenübersicht {#route-map}

Die Seitenleiste und die Befehlspalette verwenden dieselben Ziele, Berechtigungen und fünf Aufgabengruppen (**Workspace**, **Delivery**, **Observability**, **Infrastructure** und **Administration**). Die Kopfzeile bietet einen beschrifteten **Commands**-Auslöser (`Ctrl/Cmd+K`) sowie ein **Account**-Menü mit Ihrem Benutzernamen und Ihrer Rolle, expliziten Design-Optionen (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts** und **Sign out**. Der Daemon prüft jeden Lesevorgang und jede Aktion, wenn die Console sie aufruft. Nach der Anmeldung öffnen Sie eine Ressource über ihren Workspace und ihren öffentlichen Namen. Ungültige oder nicht autorisierte Adressen zeigen einen Hinweis auf Nichtverfügbarkeit mit einem direkten Link zur ersten zugänglichen Startseite an, ohne abgelehnte Abfragen erneut auszuführen; gespeicherte Lesezeichen validieren Berechtigungen und vorhandene Stacks vor der Navigation.

| Bereich | Abschnitte | Beispiel-URLs |
| --- | --- | --- |
| System | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings und Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Applications und Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Beide | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers und Dashboard Builder | `/` und `/projects/reports`, `/flows` und `/projects/reports/flows`, `/metrics` und `/projects/reports/metrics?stack=dev` |

Eine lokale Projektanwendung wird im Bereich **Applications** ihres Projekts geöffnet. Ein Remote-Deployment öffnet den Stack, der es meldet. Ein eigenständiger Prozess gehört zum Controller und kann über die System-**Overview** inspiziert werden. Die Berechtigung eines Kontos zum Inspizieren eines Prozesses und seine Berechtigung zum Starten oder Stoppen werden getrennt geprüft.

## Seite für Seite {#page-by-page}

### Übersicht {#dashboard}

Wählen Sie ein Projekt und einen Stack aus, um dessen Anwendungen anzuzeigen, einschließlich derer, die auf einem Remote-Knoten beobachtet wurden. Im System-Workspace umfasst das Inventar die Prozesse dieses Daemons, gruppiert nach registriertem Projekt in einklappbaren **By project**-Zeilen (die Problemzahlen und Online-Gesamtwerte pro Projekt anzeigen, mit einer separaten Gruppe **Unassigned processes**) sowie einem **List**-Umschalter, um jede Anwendung direkt nach Ressourcenverbrauch zu vergleichen. Bei der Rückkehr von einer Anwendungsdetailseite werden Workspace, Zeile, Suche/Filter, Ansichtsmodus und eingeklappte Gruppen wiederhergestellt.
Die Zusammenfassung zählt Online-Anwendungen sowie laufende Stacks und summiert die für die Auswahl gemeldete CPU-Auslastung und den residenten Arbeitsspeicher.

Betrachten Sie **Process** und **Health** gemeinsam. Eine Anwendung kann online sein, während ihre Health-Probe fehlschlägt. **Health unknown** bedeutet, dass dem Controller keine Beobachtung vorliegt. Bestätigte Ausfälle und beeinträchtigte Anwendungen erscheinen zuerst. Verwenden Sie das Anwendungssuchfeld (**Filter applications**, Escape löscht die Eingabe unter Beibehaltung des Fokus) zusammen mit **Needs attention**, um die Tabelle einzugrenzen. Gestoppte Anwendungen blenden Platzhalter-Nullwerte für CPU, Arbeitsspeicher, Betriebszeit und Neustarts aus; **Resource distribution** deckt nur Online-Anwendungen ab. Wenn die URL einen Stack auswählt, der im Projekt nicht mehr existiert, zeigt Overview eine Warnung mit **View all stacks** an. **Metrics** ist ebenfalls direkt über den System-Workspace verlinkt. Bei entsprechender Berechtigung öffnet ein lokaler Name die jeweilige Anwendung und ein Remote-Name den Stack, der sie gemeldet hat.

Klappen Sie **Resource distribution** auf, um die sechs höchsten CPU- oder Speicherwerte in der Auswahl zu vergleichen. Ab Console 0.4.13 teilen sich Titel und Chevron denselben Umschalter. Tastaturnutzer können ihn mit Tab fokussieren und mit Enter oder der Leertaste umschalten. Die Skala richtet sich nach dem höchsten Messwert. Die CPU-Auslastung kann 100 % überschreiten, wenn mehrere Kerne genutzt werden. Eine fehlgeschlagene Aktualisierung benennt die Quelle und behält die zuletzt verfügbaren Messwerte bei. Vor dem ersten erfolgreichen Inventar-Lesevorgang zeigt die Console den Fehler an und bietet **Retry** an. Das periodische Polling pausiert in einem ausgeblendeten Tab.

### Anwendungsliste & Detailansicht {#apps-list--detail}

Öffnen Sie **Applications** in einem Projekt. Jede Zeile identifiziert ein Deployment sowie seinen Stack, Prozessstatus, beobachteten Zustand (Health), Instanzen, PID, Betriebszeit, CPU und Arbeitsspeicher. Suchen Sie nach dem Anwendungs- oder Stack-Namen oder filtern Sie nach dem Prozessstatus. Durch Zurücksetzen dieser Filter wird das Inventar innerhalb des ausgewählten Stacks wiederhergestellt.

Für eine lokale Anwendung zeigt **Overview** ihre Prozessmesswerte, deklarierte Prozesspools, den Watch-Build-Status (**Watch off**, **Watch unconfirmed**, Build-Versuch im Vergleich zur akzeptierten Generation sowie **Last failed update seen here** nach einer Wiederherstellung) und Health Checks an. **Logs** zeigt die Protokolleinträge und Level-Filter an, öffnet sich direkt für die ausgewählte Runtime und behält bei Ihrer Rückkehr Ihre vorherigen Listenfilter bei. **Metrics** lädt seinen Verlauf beim Öffnen. Operatoren mit den entsprechenden Berechtigungen können eine gestoppte Anwendung starten, eine laufende neu starten oder stoppen oder die Beobachtungen aktualisieren. Ein gemeinsamer Schutz für ausstehende Befehle innerhalb des Tabs erstreckt sich über **Applications**, die Anwendungsdetailansicht und **Topology** (er hält eine Sperre pro Handle für laufende Operationen, sodass gleichzeitige Klicks auf einen Prozess keine Befehle duplizieren können, und erfordert eine neue Startgeneration — nicht allein eine PID-Änderung —, um **Restart** zu bestätigen); Fehler bleiben auf dieses Projekt, diesen Stack und dieses Handle beschränkt. Wenn bei einem Befehl ein Timeout auftritt oder die RPC-Bestätigung verloren geht, empfiehlt die Console, den Prozess vor einem erneuten Versuch zu prüfen, und aktualisiert das Inventar, anstatt einen Fehlschlag als sicher zu melden. Remote-Lebenszyklusaktionen gehören zum Ziel-Stack.

### Stacks {#stacks}

**Stacks** zeigt Karten für den aktuellen Bereich an, einschließlich Runtime-Status, Online- und konfigurierten Anwendungen sowie Knotenanzahl.

Öffnen Sie einen Stack, um seine Runtime zu inspizieren. Die Zusammenfassung zeigt die Bereitschaft, die Abdeckung (einschließlich `X/Y nodes observed`, wenn das Anwendungsinventar unvollständig ist), den Replikationszustand (wobei `Check replication on N node(s)` markiert wird, wenn ein Knoten einen Schweregrad oder einen letzten Fehler meldet, selbst bei aktueller Warteschlange) sowie alle beobachteten Fehler oder Aufbewahrungsprobleme (`Not ready`). **Runtime** listet Anwendungen und Infrastruktur zusammen mit einem **Process details**-Umschalter auf, der Spalten für PID, Betriebszeit und Einzelinstanzen eingeklappt hält, bis sie angefordert werden. **Releases & history** lädt Startnachweise und aufgezeichnete Ergebnisse bei Bedarf (Lazy Loading) beim Öffnen und fragt den Release-Status nur ab, solange er aktiv ist. **Configuration** zeigt die Deklaration und die Infrastrukturrichtlinie an. Für einen Operator mit zulässiger Änderungsberechtigung heißt dieser Tab **Configuration & actions**. Start, Deployment und Stopp nutzen die regulären Prüf- und Autorisierungspfade.

Ein Stack mit einem bestätigten signierten Stopp bietet Operatoren **Resume installed apps** an. Die Detailseite zeigt die Quittung (Receipt) jedes Ziels, bestätigte Anwendungen und den Fehlergrund an. Nach einer teilweisen Wiederherstellung oder bei einer Legacy-Quittung öffnet **Review new stop…** das Inventar für eine erneute Prüfung. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).

**Diagnose** auf einer Stack-Karte oder ihrer Detailseite öffnet einen On-Demand-Bereitschaftsbericht. Er ist vom Start getrennt: Er stellt niemals Dienste bereit, startet keine Apps, führt keine Container-Health-Befehle aus und wendet keine Migrationen an. Die Fortschrittsanzeige erscheint sofort; die Ergebnisse enthalten einen Beobachtungszeitpunkt, individuelle Gründe und nächste Schritte. **Needs attention** blendet verifizierte Prüfungen aus. Eine fehlgeschlagene Aktualisierung behält den vorherigen Bericht bei und markiert ihn als veraltet.

Der Bericht unterscheidet zwischen **Verified**, **Planned change**, **Blocked** und **Not verified**. Ein fehlender PostgreSQL-Container kann eine geplante Erstellung sein; ein Name, der einem anderen Stack gehört, oder ein belegter Port ist ein Blocker. Fehlende Images erfordern einen Pull; fehlende benannte Volumes starten leer. Fehlende Bind-Mounts blockieren den Start, anstatt als nutzbares leeres Konfigurationsverzeichnis behandelt zu werden.

Die schreibgeschützte Diagnose verwendet gespeicherte Bootstrap-Deklarationen und die aktuelle statische App-Konfiguration. Fehlende oder geänderte Deklarationen bleiben unverifiziert. Administratoren können **Refresh declarations…** verwenden, was vertrauenswürdigen Projektcode explizit in isolierten Prozessen importiert, und anschließend die Diagnose wiederholen. Dies ist eine vom Anzeigen des Berichts unabhängige Berechtigung.

Die erste Implementierung prüft lokale Docker-Voraussetzungen. Bei Remote-Stacks validiert sie Konfiguration und Platzierung, lässt die Voraussetzungen auf dem Zielhost jedoch ausdrücklich unverifiziert; sie verwendet niemals das Docker dieser Workstation als Nachweis für einen Remote-Knoten. Nutzen Sie die Nodes-Diagnose und `omnitron infra inspect project/stack` für die ergänzenden RPC- und Host-Dienst-Nachweise. Datenbank-Zugangsdaten, Schema, Migrationen und ein erfolgreicher Anwendungsstart liegen außerhalb dieser Prüfung.

Stack- und Anwendungsverhältnisse bedeuten **laufende / konfigurierte Stacks** bzw. **Online- / konfigurierte Deployments**. Ein Projekt mit einem laufenden Remote-Stack und einem gestoppten lokalen Stack zeigt `1/2 stacks`, und sechs in beiden Stacks deklarierte Apps zeigen `6/12 apps`. Wird nur der lokale Stack ausgewählt, ergibt dies `0/1` und `0/6`. Fußzeile und Dashboard lesen Stacks und Apps aus derselben Inventarantwort; verspätete Antworten können die Zähler eines anderen Workspaces nicht überschreiben. Fehlgeschlagene Beobachtungen behalten ihre Zählwerte mit einer Veraltet-Markierung bei. Das Workspace-Menü zeigt bei inaktiven Projekten die Gesamtzahl der konfigurierten Stacks an, anstatt einen unbeobachteten Status als live darzustellen.

Die Release-Karte eines lokalen Stacks beschriftet ihre dauerhafte Auswahl mit **Release for next start**. Öffnen Sie **Deploy release…**, um ein Release zu prüfen. **Prepare release** verifiziert dessen Dateien vor einem Wartungsfenster. Wenn die Deklarationen des Kandidaten fehlen oder veraltet sind, kann ein Administrator **Update declarations…** für dieses Release und diesen Stack wählen. Der Dialog prüft die Zulassung (Admission) nach der Erfassung erneut. **Inspect stack** öffnet das Ziel, wenn dessen aktuelle Prozesse gestoppt werden müssen.
Nach einem bestätigten Stopp startet **Deploy** den ausgewählten Code. **Use working tree…** erscheint bei gestoppten lokalen Stacks, die Starts aus dem Quellcode erlauben. Es startet den Stack aus seinem registrierten Verzeichnis und ändert die Auswahl für zukünftige Neustarts.

Aktivieren Sie in **Review stop…** die Option **Keep infrastructure**, um nur die Anwendungen zu stoppen. Die Bestätigung ändert sich zu **Stop applications**, und das Inventar kennzeichnet beibehaltene Ressourcen als **Containers kept**. Ist die Option deaktiviert, entfernt **Stop stack** die aufgelisteten **Containers to remove**, nachdem die Anwendungen beendet wurden. Ein Wechsel des Modus verwirft die vorherige Prüfung und fordert einen neuen Digest an; die Bestätigung bleibt deaktiviert, während die Ersatzprüfung geladen wird, unvollständig ist oder vom Controller nicht unterstützt wird. Ein Betrachter (Viewer) kann dasselbe Inventar einsehen, aber keinen der beiden Stopps ausführen. Beibehaltene Container bleiben in der Runtime-Diagnose sichtbar, selbst wenn der Anwendungsstatus **Stopped** lautet. Keiner der beiden Modi löscht das ausgewählte Release, und beide deaktivieren die automatische Anwendungsfortsetzung bis zu einem expliziten Start.

Die ausgewählte ID stellt die Startabsicht dar. Der aktuelle Anwendungszustand und etwaige Release-Nachweise vom Owner beschreiben die tatsächliche Ausführung. Ein Übertragungsprotokoll oder eine ausgewählte ID allein kann nicht belegen, dass jeder laufende Prozess dieses Release geladen hat. Siehe [Einen lokalen Stack anheften](./releases.md#pin-a-local-stack) für die CLI- und Datenwiederherstellungsgrenzen.

### Logs {#logs}

Der globale Viewer umfasst lokale und replizierte Anwendungslogs. Wählen Sie ein exaktes Anwendungs-Handle und optional einen registrierten Remote-Knoten aus. Standardmäßig bleibt das Log des Daemons ausgewählt; die Auswahl von **Alle Apps** hebt diesen Anwendungsfilter auf.

**Knoten → Diagnose → Auf diesem Knoten aktiv → Logs** überträgt sowohl die Anwendung als auch den Registry-Knoten in `/logs?app=…&node=…`. Dies funktioniert auch für Anwendungen, deren Produktionsprojekt nicht auf dem lokalen Rechner registriert ist. Dieselbe Diagnose zeigt das Gesundheitsurteil und die einzelnen Prüfungen jeder Anwendung getrennt von ihrem Prozessstatus an: Ein Online-Prozess kann dennoch eine fehlerhafte Mail-Warteschlange aufweisen.

Die Diagnose meldet RPC-Transport, Authentifizierung, Heartbeat-Aktualität und Retry-Timing getrennt von Replikationsrückstand und Bestätigungen. Lesefehler behalten ihre Ursache bei, anstatt als leere Warteschlange oder ungeprüfter Knoten zu erscheinen. Historische Reparaturen zeigen getrennte Zähler für verifizierte und wiederhergestellte Einträge an; ein unlesbares Abgleichsjournal bleibt als Warnung bestehen. Dieselbe Interpretation steht über `omnitron node check <id>` zur Verfügung; siehe [Betriebsdiagnose](./diagnostics.md#rpc-connection-and-replication).

Die Diagnose trennt den Replikationskanal vom optionalen Telemetrie-Relay. Jeder aktualisierte Knoten legt seine Relay-Beobachtung offen: Ein Controller kann einen lokalen Datenbank-Aggregator melden; ein Worker meldet explizit **nicht zutreffend** und verweist auf die dauerhafte Replikation. Ein fehlender Endpunkt auf einem älteren Backend bleibt **nicht verfügbar**, ebenso wie Authentifizierungs- und Verbindungsfehler. CLI und Console interpretieren denselben Vertrag; eine Abwesenheit wird niemals zu einem erfundenen fehlerfreien oder verlustfreien Messwert.

Der Live-Modus fragt `OmnitronLogs.streamLogs` per Polling ab; Zeitbereiche und ältere Seiten nutzen `queryLogs`. Beide wenden dieselben Knoten-, Anwendungs-, Level- und Label-Filter an. Die Verlaufspaginierung friert sowohl die `from`- als auch die `to`-Grenze ein und liest die Grenz-Zeile auf jeder Seite erneut; verschiebt sich der Verlauf unter dem Cursor, fordert Console Sie zur Aktualisierung auf, statt Einträge zu überspringen oder zu duplizieren. Das Zurücksetzen der Filter behält die ausgewählten Projekt- und Stack-URL-Parameter bei. Die Anwendungs-, Knoten- und Nachrichtensuche bleibt sichtbar. **Filter** klappt Labels, Level, Zeitbereiche und den kopierbaren CLI-Befehl aus; der Zähler zeigt aktive erweiterte Filtergruppen auch im eingeklappten Zustand an. Das Einklappen dieses Bereichs setzt die Abfrage nicht zurück. Nachrichten nehmen auf schmalen Bildschirmen eine eigene Zeile ein und lassen sich mit Eingabetaste, Leertaste oder Zeigegerät erweitern – einschließlich Einträgen ohne strukturierte Metadaten. Text- und Schweregradfarben folgen dem aktiven hellen oder dunklen Design.
Die Suche gleicht wörtlichen Nachrichtentext in gespeicherten Datensätzen ab. Der Level-Filter stimmt in der Live- und der Verlaufsansicht exakt mit jedem ausgewählten Level überein. Wählen Sie `unknown`, um Nachrichten zu finden, deren Quelle keinen erkennbaren Schweregrad geliefert hat. Für dieselbe Auswahl auf einem Remote-Knoten verwenden Sie `omnitron logs <app> --node <node> --level unknown`. Ein abgestufter CLI-Filter wie `--level warn` schließt auch höhere Schweregrade ein. Erweitern Sie eine Zeile, um ihren Quellknoten und strukturierte Metadaten zu prüfen – und springen Sie bei vorhandener `traceId` direkt zu diesem verteilten Trace in **Traces**, ohne Ihre Log-Filter zu verlieren.

Das Kopierelement stellt `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` für den ausgewählten Anwendungs-/Knotenbereich bereit. Such-, Level- und Zeitfilter sind in diesem Basisbefehl nicht enthalten; `--grep` in der CLI ist ein regulärer Ausdruck. Verwenden Sie **Filter zurücksetzen**, um aktive Log-Filter zu löschen, ohne den ausgewählten Workspace zu verlieren.

Administratorinnen und Administratoren, deren Rolle `OmnitronTelemetry.previewReset` und `OmnitronTelemetry.resetHistory` umfasst, sehen unter **Logs** zusätzlich **Verlauf zurücksetzen**. Die Bestätigung verwendet `ReviewDialog` von Prism mit einer einzugebenden Bestätigungsphrase (`RESET LOGS` oder `RESET BOTH`) und bietet **Audit-Eintrag prüfen** an, falls die Bestätigungsantwort verloren geht – analog zu [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriken {#metrics}

**Metriken** verwendet Prism-Diagramme für CPU und residenten Arbeitsspeicher mit Zeitfenstern von 5 Minuten, 15 Minuten und 1 Stunde. Die Buckets entsprechen Durchschnittswerten über 10 Sekunden, 30 Sekunden bzw. 1 Minute. Zeitbeschriftungen verwenden die lokale Zeitzone des Browsers; Byte-Werte nutzen binäre Einheiten (KiB, MiB, GiB). Die CPU-Auslastung ist nicht auf 100 % begrenzt.

Im System-Workspace fassen die Karten die Prozesse des Controllers zusammen. In einem Projekt zählen sie die Anwendungen in den ausgewählten Stacks anhand desselben Inventars wie **Anwendungen**. Verläufe bewahren die Identität von Metrik, Anwendung und meldendem Knoten. Remote-Stack-Aliase werden aus Stack-Deployments und der Knoten-Registry aufgelöst; ein übereinstimmender Anwendungsname auf einem anderen Rechner wird nicht einbezogen. Anwendungsgesamtsummen sind der Standard; Linien für Kindprozesse sind optional zuschaltbar und dürfen nicht zu den Gesamtsummen des Elternprozesses addiert werden.

- Wählen Sie einen Reihen-Chip mit dem Zeigegerät oder der Tastatur aus, um ihn ein- oder auszublenden, und vergleichen Sie beschriftete CPU- und Speicherquellen direkt miteinander (einschließlich barrierefreier kompakter Messwerte auf mobilen Viewports).
- **Daten** öffnet eine per Tastatur scrollbare Tabelle mit dem neuesten Wert, Durchschnitt, Spitzenwert, der Stichprobenanzahl und dem letzten Stichprobenzeitpunkt. Durchschnitt und Spitzenwert beschreiben zurückgegebene Buckets, keine rohen Extrema auf Ereignisebene.
- Fehlende Buckets unterbrechen die Linie. Ein leeres Zeitfenster und eine fehlgeschlagene Abfrage haben unterschiedliche Zustände; fehlgeschlagene Aktualisierungen behalten das vorherige Diagramm mit einer sichtbaren Warnung bei. Die Speicherdiagnose trennt außerdem eine absichtliche Archivdrosselung unter Speicherplatzdruck (`sampledOut`, in den Statusdetails ohne Warnung angezeigt) von Verlusten durch Pufferüberlauf (`droppedSamples`).
- **Live** steuert das 10-Sekunden-Polling. Eine manuelle Aktualisierung bleibt verfügbar. Ein Wechsel des Bereichs oder Zeitfensters lädt diese Auswahl einmalig, selbst wenn Live pausiert ist.
- Die Log-Erfassung erfolgt explizit daemon-weit. Das optionale Panel **Log-Speicher** zeigt kumulierte Zähler für alle Projekte unabhängig vom ausgewählten Zeitfenster an. Der zugehörige Speicher-Scan läuft nur im aufgeklappten Zustand und automatisch höchstens einmal pro Minute.
- Administratorinnen und Administratoren mit `OmnitronTelemetry.previewReset` und `OmnitronTelemetry.resetHistory` können unter **Metriken** **Verlauf zurücksetzen** öffnen, um den Metrikverlauf des Controllers in der Vorschau anzuzeigen und zu kürzen (`RESET METRICS` oder `RESET BOTH` in `ReviewDialog`), wobei **Audit-Eintrag prüfen** verfügbar ist, falls die Antwort unbekannt ist.

Verwenden Sie den [Dashboard-Builder](#dashboard-builder) in einem der beiden Workspaces, um Panels zusammenzustellen. **Metriken** und **Dashboard-Builder** teilen sich einen einzigen Verlaufs-Reader, sodass eine Änderung des Zeitbereichs Prozessinventar, Log-Zähler oder Speicherstatus nicht erneut abruft.

### Topologie {#topology}

Die Aktion **Workspace** öffnet den [Ziel-Editor](./topology.md): versionierte Entwürfe, Platzierungsvalidierung, das Panel **Replikat-Kapazität** (mit **Replikate zum Entwurf hinzufügen**, wenn `capacity` für den Stack deklariert ist), Verbindungsnachweise und geprüfte Übernahme. Übernommene Ziele sind von der Deployment- und Neustart-Konfiguration getrennt; Runtime-Migrationen werden vom Editor nicht ausgeführt.

`/topology` ist ein Deployment-Diagramm, das aus `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` und `OmnitronInfra.listContainers` erstellt wird. Es zeigt die Maschinen, Anwendungen, bereitgestellten Services und das Gateway des ausgewählten Stacks. Kanten stellen deklarierte Service-Zugehörigkeiten und -Abhängigkeiten dar, keinen beobachteten Netzwerkverkehr. Ein unvollständiger Lesevorgang wird ausdrücklich gekennzeichnet.

Der Graph öffnet in einem lesbaren Maßstab (100 %, wenn eine Karte hineinpasst), anstatt jedes Deployment in das Fenster zu verkleinern. Kompakte Prism-Karten zeigen Name, Zustand und zentrale Messwerte; Prozesslisten, Image-Bezeichner und die vollständige Konfiguration bleiben im Inspektor. Abhängigkeitsgraphen verwenden Consumer-/Provider-Spuren mit einem klaren Routing-Kanal; auf schmalen Bildschirmen werden sie einspaltig dargestellt. Graphen ohne Abhängigkeitsnachweise nutzen ein kompaktes Raster. Der Verbindungen-Inspektor erläutert die Nachweise für jede Verknüpfung.

Die Symbolleiste bietet Knotensuche, Graph- und Listenansichten, Zoom, Platzierungssperre, Vollbild und Aktualisierung. **Graph einpassen** zeigt jeden Knoten an. Klicken Sie auf den Prozentwert, um zu einem lesbaren Maßstab zurückzukehren. Ziehen Sie die Arbeitsfläche zum Verschieben, nutzen Sie Pinch-to-Zoom oder halten Sie beim Scrollen Strg/Command zum Zoomen gedrückt. Wenn die Arbeitsfläche den Fokus hat, verschieben die Pfeiltasten die Ansicht, `+` und `-` zoomen, `0` passt den Graph ein und `1` stellt eine lesbare Ansicht wieder her. Die Minimap hat einen Abstand um ihren Viewport und erscheint, sobald die Arbeitsfläche genügend Platz bietet – auch bei geöffnetem Inspektor.

Ziehen Sie eine Karte, um sie neu zu positionieren. Eine fokussierte Karte lässt sich mit den Pfeiltasten bewegen. Halten Sie die Umschalttaste gedrückt, um sie weiter zu verschieben. **Knotenpositionen sperren** verhindert ein versehentliches Verschieben. Platzierungen bleiben für das ausgewählte Projekt und den ausgewählten Stack in diesem Browser über Polling und Neuladen hinweg erhalten. **Knoten anordnen** löscht diese Platzierungen und stellt das responsive Layout wieder her. Das Suchen oder Auswählen eines Knotens bringt ihn in einem lesbaren Maßstab in den Sichtbereich. Das Verschieben einer Karte ändert ausschließlich ihre Position auf der Karte.

Deklarierte Verknüpfungen nutzen eigene Ports und verlaufen um dazwischenliegende Karten herum. Gemeinsame Abhängigkeiten verwenden separate Bahnen. Verbindungen zwischen Karten in derselben Spalte nutzen den freien Raum daneben. Breite Arbeitsflächen ordnen Deployment-Gruppen nebeneinander an. Schmale Bildschirme stellen eine einzelne Spalte dar. Wählen Sie einen Knoten aus, um seine unmittelbaren Verknüpfungen hervorzuheben, oder wählen Sie **Verbindungen fokussieren**, um sie zu isolieren. Öffnen Sie **Verbindungen** für die erfassten Nachweise. Blockiert eine Karte eine Route, bleibt ihre Beziehung weiterhin in dieser Liste verfügbar.

Die Auswahl eines Knotens öffnet bei breiten Fenstern einen Inspektor neben dem Graph und bei schmalen Fenstern ein modales Sheet. Prism-Tabs bieten die verfügbaren Ansichten für Übersicht, Verbindungen, Konfiguration, Metriken und Logs. Der CPU-/Speicherverlauf für lokale Apps stammt vom Metrikdienst und nicht aus Stichproben, die beim Öffnen des Drawers erfunden werden. Messwerte aktualisieren sich per Polling; ein Bereichswechsel hebt die vorherige Auswahl auf. Eine unbekannte Host-Kapazität wird nicht als Anzeigeinstrument dargestellt. Lokale Lebenszyklus-Steuerelemente folgen den Console-Berechtigungen; Remote-Anwendungen werden weiterhin über ihren zugehörigen Stack verwaltet.

### Container {#containers}

`/containers` im Omnitron-Workspace zeigt das Docker-Inventar dieses Controllers an, einschließlich Control-Plane- und nicht zugewiesener Container. In einem Projekt zeigt **Alle Stacks** lokale Container im Besitz dieses Projekts sowie Links zu seinen Remote-Stacks an. Die Auswahl eines lokalen Stacks grenzt die Tabelle auf seine registrierten Eigentums-Labels ein. **Lokale Summe** zählt die Zeilen in diesem Bereich.

Die Auswahl eines Remote- oder Cluster-Stacks zeigt schreibgeschützte Infrastruktur gruppiert nach Knoten an, mit denselben Beobachtungen wie auf der Stack-Detailseite. Jede verfügbare Zeile zeigt den Service und Container samt gemeldeten Ports, Lebenszyklus, Zustand und Einrichtung. Ein Knoten kann ein leeres Inventar melden. Ein nicht verfügbares Inventar zeigt seine Abdeckung und jeden gemeldeten Grund an. Klappen Sie **Konfigurierte Services** aus, um Deklarationen zu prüfen, deren Runtime-Zustand noch nicht beobachtet wurde.

Ein direkter Aufruf lädt fehlende Stack-Standorte über den gemeinsamen Projekt-Store. Unbekannte Standorte zeigen einen Ladezustand an; fehlgeschlagene Lesevorgänge erläutern den Fehler und bieten die Option zum Wiederholen. Die Seite wertet nicht verfügbare Stack-Metadaten niemals als Beweis dafür, dass keine Remote-Stacks existieren. Die Statusleiste steuert die fortlaufende Aktualisierung, und gleichzeitige Leser teilen sich eine Anfrage.

Das Inventar zeigt den beobachteten Status, das Image, den Gesundheitszustand, veröffentlichte Ports und den Geltungsbereich an. **Nicht gemeldet** belegt keinen gesunden Zustand, und **Nicht bereit** prüft die neueste native Container-Probe (`probeIssue`) unabhängig vom aggregierten Docker-Zustand. Öffnen Sie **Speicherplatz prüfen**, um Reserven auf Host-Volumes, MinIO-Schreiblimits (mit Schutz vor abgelaufenen Snapshots, damit veraltete Schätzungen nicht wiederverwendet werden können) sowie aktive oder pausierte Speicher-Batch-Reservierungen zu prüfen. Sie können Logs direkt aus einer Zeile heraus untersuchen. Starten, Stoppen, Entfernen und das Laden von Logs binden jede Mutation an die exakte Docker-ID des geprüften Containers (`expectedContainerId`), zeigen den Fortschritt am betroffenen Container an, gleichen unbestätigte Antworten über Aktualisierungen hinweg ab und verhindern gleichzeitige doppelte Aktionen, sodass ein veralteter Klick nicht auf einen neu erstellten Container wirken kann. Nach einer Lebenszyklus-Anfrage aktualisiert Console das beobachtete Inventar, bevor eine weitere Aktion aktiviert wird. Eine Zeitüberschreitung oder ein getrennter RPC bedeutet, dass die Bestätigung nicht verfügbar ist: Der Vorgang wurde möglicherweise bereits abgeschlossen. Console zeigt diese Unsicherheit an und führt die Mutation niemals automatisch erneut aus. Schlägt die Aktualisierung ebenfalls fehl, behält die Tabelle das letzte Inventar mit einem separaten Lesefehler bei; prüfen Sie vor einem erneuten Versuch den aktuellen Zustand. Andere Fehler behalten ihren gemeldeten Grund bei. Lebenszyklus-Aktionen richten sich weiterhin nach Rollen und Eigentumsrechten. Ein Hinweis **Schreibgeschützt** erläutert Cluster- oder Plattformeinschränkungen; fokussieren Sie ihn, um den Grund einzusehen.

### Deployments {#deployments}

Öffnen Sie **Deployments** im System-Workspace, um Transfers und protokollierte Starts projektübergreifend anzuzeigen. Wählen Sie ein Projekt oder einen Stack aus, um die Tabelle einzugrenzen. Ein protokollierter Stack mit bekanntem Eigentümer verlinkt direkt auf den entsprechenden Stack des Projekts. Öffnen Sie **Stacks**, um den aktuellen Zustand zu prüfen, **Releases**, um einen Build auszuwählen, oder **Audit** für den vollständigen Ereignisverlauf.

Die Standardtabelle zeigt den zuletzt protokollierten Start pro Stack, einschließlich Quelle, Akteur und Release, sofern erfasst. Sie ist jedoch kein Nachweis dafür, was aktuell läuft. Die separate Legacy-App-Tabelle bewahrt ältere Datensätze auf, deren angeforderte Versionsbezeichnungen und Erfolgsstatus kein Artefakt-Deployment begründet haben. Der alte Mutationspfad ist sowohl im RPC als auch in der Console deaktiviert; verwenden Sie für das Deployment oder die Rückkehr zu einem früheren Release den Release-/Stack-Workflow.

Transfer-Beobachtungen folgen dem ausgewählten Projekt und Stack, einschließlich importierter Konfigurationen. Jede Zeile zeigt Node, App, letzte Phase und Diagnosemeldung an. **Transfer-Details** legt die Operations-ID, den Beobachtungszeitpunkt sowie eine etwaige Release-ID offen. Eine veraltete oder unterbrochene Beobachtung zeigt an, dass der Abschluss unbekannt ist. Ältere Controller können nicht zugeordnete Beobachtungen zurückgeben, für die es eine eigene aufklappbare Liste gibt. Die Seite fragt nur die für den aktuellen Benutzer zulässigen Ansichten ab. Die CLI stellt dieselben Beobachtungen über `omnitron stack progress` bereit.

### Alerts {#alerts}

Öffnen Sie **Alerts** in der globalen Navigation, um Alerts über alle Workspaces hinweg anzuzeigen. Wenn die Statusleiste die Anzahl aktiver Alarme anzeigt, klicken Sie darauf, um direkt zu **Aktive Alerts** unter `/alerts#firing` zu springen. Dies funktioniert auch aus einem Projekt-Workspace heraus. Der Link in der Statusleiste erfordert die Berechtigung zum Lesen der Alert-Zusammenfassung, der aktiven Alerts und der Regeln.

Desktop- und Tonbenachrichtigungen nutzen die Leseberechtigung für aktive Alerts. Der erste erfolgreiche Lesevorgang erfasst, was bereits ausgelöst wurde. Nachfolgende Alerts ab dem in **Einstellungen** gewählten Schweregrad können Sie von jeder Seite aus benachrichtigen, auch aus einem Hintergrund-Tab. Ein Entzug des Zugriffs oder eine Abmeldung verwirft ausstehende Lesevorgänge. Eine neu autorisierte Sitzung beginnt mit einer eigenen Liste aktiver Alerts.

Die Liste der aktiven Alerts zeigt bis zu 100 der zuletzt ausgelösten Alerts mit Schweregrad, Meldung und Auslösezeitpunkt an. Ein bestätigter Alert bleibt in der Liste, bis er behoben ist. Falls die Alerts vor dem Öffnen des Links behoben werden, weist der Bereich darauf hin, dass keine aktiven Alerts vorliegen. Das Bestätigen eines Alerts und das Bearbeiten seiner Regel erfordern jeweils die entsprechende Berechtigung; Regelaktualisierungen und -löschungen übergeben eine optimistische `expectedRevision`, sodass gleichzeitige Bearbeitungen sauber fehlschlagen, anstatt sich stillschweigend gegenseitig zu überschreiben.

Ein einheitlicher Bereich **Benachrichtigungen** (umgesetzt mit `NotificationCenter` von Prism) fasst Alert- und Flow-Benachrichtigungen in einem Feed zusammen und synchronisiert private kontobezogene Lesebestätigungen über Tabs hinweg mittels `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` und dem Push-Ereignis `daemon.inbox_changed`. Prüfungsdialoge verwenden `ReviewDialog` von Prism, sodass Überschriften und Bestätigungsaktionen beim Scrollen durch lange Bestandslisten sichtbar bleiben.

### Pipelines {#pipelines}

Öffnen Sie **Pipelines**, um Definitionen zu bearbeiten, und **Runs**, um die Schritte eines protokollierten Durchlaufs zu prüfen. Der ausgewählte Workspace filtert Definitionen nach ihren aktuellen Zielen und Durchläufe nach den bei der Annahme gespeicherten Zielen; Sie können Durchläufe direkt durchsuchen und den ursprünglichen Automatisierungsnamen jedes Durchlaufs zusammen mit seinem Zielbereich einsehen. Eine Definition mit Zielen in mehreren Stacks erscheint in jedem passenden Workspace. Ein Legacy-Beleg mit lediglich einer Projektzuordnung erscheint unter **Alle Stacks** für dieses Projekt. Bei einem unterbrochenen Durchlauf können Sie über **Remote-Belege prüfen** das Ziel überprüfen oder mit **Verbleibende Schritte fortsetzen** die geprüfte Arbeit wieder aufnehmen.

### Traces {#traces}

`/traces` ist der systemweite Distributed-Trace-Viewer auf Basis von `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` und `OmnitronTraces.getServiceMap`. Die Navigation über die `traceId` eines Log-Eintrags öffnet und lädt passende Traces direkt in einer einzigen Abfrage, während der Navigationskontext erhalten bleibt. Sowohl die Listen- als auch die Service-Map-RPCs laufen im 15-Sekunden-Intervall parallel über `Promise.allSettled` (mit manueller Aktualisierung über die Schaltfläche in der Symbolleiste oder `R`), sodass ein Fehler an einem Endpunkt eine Warnung auslöst, ohne die andere Ansicht zu leeren.

Filtern Sie die Liste aktueller Traces (bis zu 50 passende Traces, paginiert über `AdminDataTable`) nach **Service**, **Operation** und **Mindestdauer (ms)**, oder setzen Sie alle Filter mit einem Klick zurück. Beim Aufklappen einer Trace-Zeile öffnet sich die **SpanWaterfall**-Hierarchie mit Service, Operation, relativem Zeitbalken, Dauer und Status-Chip (`ok` / `error`) für jeden Span. Neben der Liste stellt **Service Map** die Aufrufanzahl von Quelle zu Ziel, die durchschnittliche Latenz und die Fehlerquote tabellarisch dar (hervorgehoben bei einer Fehlerquote über 5 %).

### Nodes {#nodes}

`/nodes` — Node-Bestand der Flotte. Pro Node:
- Status, Hostname, Zeitstempel der letzten Sichtung.
- Uptime-Leiste (90 Tage in grünen/gelben/roten Segmenten — gestützt durch `getUptimeBar`).
- Der Zeitstempel des zuletzt protokollierten Health-Checks aktualisiert sich zusammen mit dem Node-Status, unabhängig von der langsameren historischen Aggregation. Ist die Historie nicht abrufbar, bleibt der letzte Nachweis erhalten und es wird eine Warnung angezeigt.
- SSH-Konnektivitätstest.
- Aktionen pro Node: Drain (leeren), Entfernen, Bearbeiten.
- Das Bearbeiten von Host, SSH-Port, Benutzer oder Authentifizierungsmethode eines Nodes löscht jeden eingegebenen Entwurf von SSH-Zugangsdaten und blockiert **Speichern**, bis für das neue Ziel ausdrücklich ein aufgeführter Schlüssel oder ein Passwort ausgewählt wird; gefundene Schlüssel werden niemals automatisch ausgewählt. Beim Umbenennen eines Nodes bleiben die gespeicherten Zugangsdaten erhalten. Das Ersetzen eines verschlüsselten Schlüssels erfordert entweder eine neue Passphrase oder das explizite Aktivieren der Option zum Entfernen der gespeicherten Passphrase. Geht der Zugriff auf die Schlüsselerkennung verloren, werden nur die Schlüssel- und Passphrase-Felder geleert.
- **Diagnose** meldet die Cluster-Beteiligung, fehlerhafte Node-Anwendungen (wobei veraltete Readiness-Checks ablaufen, anstatt alte erfolgreiche Prüfungen als aktuell darzustellen) sowie die von diesem Backend angekündigten Empfänger-Operationen; Filter für fehlerhafte Nodes behalten während der Untersuchung bereichsbezogener Diagnosen den Fokus. Fehlende Beteiligungsnachweise eines älteren Daemons werden als unbekannt angezeigt.

Unter **Nodes → Verwaltete Backend-Updates** wählt ein Administrator den Build und die Server-Reihenfolge aus. **Aus Controller-Katalog bereitstellen** verteilt eine passende versiegelte Runtime an jeden Server. Die Vorbereitung liefert sofort einen Link zurück und zeigt den Qualifizierungsfortschritt an. Prüfen Sie für jeden Server den Kandidaten, den Eigentümer und das Rollback-Ziel, bevor Sie **Geprüften Plan anwenden** wählen. Betrachter können den Beleg erneut öffnen, um zu sehen, was abgeschlossen wurde und wo die Ausführung gestoppt hat. Informationen zum Artefakt-Staging, zu CLI-Befehlen und zur Wiederherstellung finden Sie unter [Flottenübergabe](./backend-handoff.md#upgrade-a-fleet-of-managed-backends).

### Backups {#backups}

Öffnen Sie **Infrastruktur → Backups** (`/backups`, Systembereich), um Backup-Abdeckung, Archivdatensätze und Operationsbelege einzusehen, ohne Mutationen auszuführen. Die Seite erfordert mindestens eine der Berechtigungen `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` oder `OmnitronBackups.listOperations`. Sowohl **Backups** (`/backups?tab=archives|operations`) als auch **Einstellungen** (`/settings?tab=sessions|security|notifications`) unterstützen als Lesezeichen speicherbare `?tab=`-URLs, den Vor-/Zurück-Verlauf des Browsers sowie ein berechtigungsbewusstes Fallback; **Einstellungen** lädt aktive Sitzungen bei Bedarf. Jeder Tab lädt beim Öffnen unabhängig, verfügt über eine manuelle Schaltfläche **Aktualisieren** und blendet vorherige Zeilen aus, falls ein Lesevorgang fehlschlägt:

- **Abdeckung** (`getBackupStatus`): Warnungen zu Aufnahmepausen oder unbestätigten Operationen, konfigurierte Zeitpläne (nächster Lauf, letztes Ergebnis, Fehler sowie übersprungene und ausgeschlossene Elemente), geplante Ausschlüsse und Abdeckung pro Stack.
- **Archive** (`listBackups`): durchsuchbare Tabelle nach Herkunft, Datenbank, Bucket oder Archiv-ID mit UTC-Datum und Größe, wobei nicht erfasste Legacy-Herkünfte sowie der Umfang des Objektinhalts ausdrücklich ausgewiesen werden.
- **Operationen** (`listOperations`): ausstehende und geprüfte Backup-/Restore-Belege, einschließlich Operations-IDs und `Reviewed · outcome still unknown`-Status.

Angezeigte Archivdatensätze und Zeitplannamen stammen aus dem Controller-Index; sie überprüfen weder die Erreichbarkeit des Ziels noch belegen sie die Wiederherstellungsbereitschaft. Verwenden Sie [`omnitron backup`](./cli.md#backups) für Mutationen und die betriebliche Wiederherstellung.

### Projekte {#projects}

`/projects` ist das systemweite Projektregister, das alle 15 Sekunden aktualisiert wird, solange der Tab sichtbar ist, und im Workspace-Umschalter der Kopfzeile gespiegelt wird. Durchsuchen Sie registrierte Projekte nach Namen oder Pfad; jede Karte zeigt den Anzeigenamen und die Register-ID des Projekts, die Anzahl aktiver im Vergleich zu insgesamt registrierten Stacks (getrennt nach primären und importierten Konfigurationsquellen), den absoluten Verzeichnispfad, die aktivierten Stacks und das Registrierungsalter an. Ein Klick auf die Karte öffnet den Workspace des jeweiligen Projekts. Änderungen an der Registrierung schützen vor veralteten Prüfungen, wenn sich Projektmetadaten gleichzeitig ändern.

Die verfügbaren Aktionen richten sich nach den `OmnitronProject`-Berechtigungen:

- **Projekt erstellen** (`reviewProjectCreation` und `createProject`) — erstellt das Grundgerüst für ein geprüftes Starter-Projekt.
- **Vorhandenes Projekt hinzufügen** (`addProject`) — registriert ein bestehendes Repository-Verzeichnis mit einer Omnitron-Konfiguration (nach einer Vorschau mit `omnitron init --existing --check`).
- **Stacks importieren** (`importConfiguration`) — bindet Stack-Konfigurationen aus Unterverzeichnissen in das ausgewählte Projekt ein.
- **Projekteinstellungen** (`updateProject`) — aktualisiert den registrierten Repository-Pfad und listet verknüpfte Stack-Konfigurationen auf.
- **Registrierung entfernen** (`removeProject`) — hebt die Registrierung des Projekts auf, ohne Dateien oder beibehaltene Ressourcen auf dem Datenträger zu löschen, und zeigt Blockierungsgründe (einschließlich `runningStacks > 0`) an, wenn das Entfernen blockiert ist.

### System {#system}

Öffnen Sie `/system`, um den Host zu inspizieren, auf dem ein Daemon läuft. Über **Host** wählen Sie den verbundenen Daemon oder einen registrierten Mesh-Knoten aus, sofern Ihre Rolle Remote-Lesezugriffe erlaubt. Der ausgewählte Knoten und der Detail-Tab sind in der URL hinterlegt. Jeder Messwert gibt den meldenden Host, den Erfassungszeitpunkt und die Erfassungsdauer an. **Live** fragt die Daten alle fünf Sekunden ab, solange der Tab sichtbar ist. Pausieren Sie den Live-Modus, um Zahlen zu vergleichen, oder nutzen Sie **System-Snapshot aktualisieren** für eine einzelne Messung.

Ab Omnitron 0.4.15 öffnet **Speicher prüfen** die Hardware-Messwerte, wenn der ausgewählte Host einen Fehler meldet. Auf dem Tab **Speicher** bleiben Hardwarezustand und Dateisystemkapazität unabhängig voneinander sichtbar. Sie können sehen, wie viele Mirror-Mitglieder synchron sind, selbst wenn ein Dateisystem noch reichlich freien Speicherplatz hat. Siehe [Einen degradierten Mirror diagnostizieren](diagnostics.md#host-storage-health).

Der Controller fragt den ausgewählten Knoten über das authentifizierte Mesh nach seinem eigenen Snapshot. Beide Seiten müssen diesen Lesevorgang unterstützen. Lehnt ein älterer Knoten die Mesh-Anmeldeinformationen ab, nennt die Seite den Knoten und die zu prüfende Berechtigung. Ein Viewer kann einen Knoten auswählen. Die Knoten-Anmeldeinformationen können nur für den eigenen Host antworten.

CPU-Last, reservierter Arbeitsspeicher (Committed Memory), der am stärksten ausgelastete Mount-Punkt und der Netzwerkdurchsatz teilen sich eine kompakte Zusammenfassung. **Übersicht** umfasst Host- und Daemon-Uptime, Prozessspeicher, den gemeldeten Build sowie eine ausklappbare Auslastung pro Kern. **Speicher** listet alle gemeldeten Mount-Punkte nach Auslastung samt den jeweils verfügbaren Bytes auf. **Netzwerk** listet die gemeldeten externen Schnittstellen mit beiden IP-Familien und der Verbindungsgeschwindigkeit auf. Bei aktualisierten Peers aggregiert die Rate die aktiven externen Schnittstellen, sobald Messwerte vorliegen. Ältere Peers melden ihren ursprünglichen Erfassungsbereich für das Netzwerk.

Ein unvollständiger Snapshot nennt jeden fehlenden Collector samt Begründung. Ein nicht erreichbarer Peer behält seine letzte eigene Messung mit einer Warnung bei. Ein Wechsel des Hosts löscht die vorherige Messung. Ein Snapshot, der älter als 15 Sekunden ist, wird als veraltet markiert. Eine Remote-Uhr, die mehr als 15 Sekunden vorausgeht, wird gesondert gemeldet. CLI und Agents können denselben Snapshot mit `omnitron --json system --node <id>` abrufen.

### Dashboard Builder {#dashboard-builder}

Öffnen Sie `/dashboard-builder`, wählen Sie ein Dashboard aus und klicken Sie auf **Layout bearbeiten**. Über **Panel hinzufügen** können Sie Anwendungsanzahlen und Ressourcensummen, gespeicherte CPU- oder Speicherverläufe, Ausfälle und Neustarts, die Controller-Runtime oder aktive Alarme auswählen. Legen Sie Titel, Breite und optional den exakten Anwendungsnamen fest. Ein Anwendungs-Panel folgt dem ausgewählten Projekt und Stack. Controller-Panels weisen ihren Geltungsbereich explizit aus.

Über die Optionen eines Panels können Sie es bearbeiten, nach vorne oder hinten verschieben (einschließlich direkter Tastaturverschiebungen mit Konfliktschutz gegen gleichzeitige Layout-Bearbeitungen) oder entfernen. Diese Aktionen funktionieren auch über die Tastatur. Auf schmalen Bildschirmen ordnen sich die Karten einspaltig an. Die Aktion **Daten** eines Diagramms öffnet die exakt zugrunde liegenden Messwerte. Historische Diagramme verwenden gespeicherte Samples mit ihren ursprünglichen Zeitstempeln. Fehlende Samples hinterlassen Lücken. Eine nicht verfügbare Quelle oder eine fehlende Berechtigung wird auf dem betroffenen Panel angezeigt. Eine fehlgeschlagene Alarmabfrage kann nicht zu einer Anzahl von Null werden.

Wenn **Live** pausiert ist, führt die Auswahl einer anderen Datenquelle oder eines anderen Verlaufsfensters zu einem einmaligen Lesevorgang. **Aktualisieren** fordert eine weitere Messung an.

**Dashboard-Optionen → Einstellungen** ändert Namen, Aktualisierungsintervall und Verlaufsfenster. **Neues Dashboard** startet ein leeres Board. **Duplizieren** erstellt ein unabhängiges Layout. **Layout exportieren** und **Layout importieren** übertragen versioniertes JSON zwischen Browsern. Beim Import wird das Layout validiert und ein separates Dashboard erstellt. Layout-Änderungen werden in diesem Browser gespeichert. Falls der Speicher einen Schreibvorgang ablehnt, exportieren Sie das Sitzungslayout vor dem Schließen. Das Dokument enthält Panel-Definitionen und Filter. Messwerte und Berechtigungen stammen von der empfangenden Console.

### Einstellungen {#settings}

`/settings` verwendet vier Prism-Tabs für das angemeldete Konto und browserlokale Benachrichtigungseinstellungen:

- **Allgemein** — zeigt das aktuelle Kontoprofil (Benutzername, Anzeigename, Rolle, Benutzer-ID) zusammen mit der Karte **Backend-Runtime** (`BackendRuntimeCard`) an.
- **Sicherheit** — Self-Service-Passwortänderung, die clientseitig mit `consolePasswordError` validiert wird, bevor `OmnitronAuth.changePassword` aufgerufen wird.
- **Sitzungen** — listet aktive Sitzungen aus `OmnitronAuth.getActiveSessions` auf, markiert die Sitzung `current`, widerruft einzelne andere Sitzungen über `OmnitronAuth.signOut` und bietet **Alle anderen widerrufen**, sobald mehr als eine andere Sitzung aktiv ist.
- **Benachrichtigungen** — browserlokale (`localStorage`) Umschalter für Desktop-Benachrichtigungen (fordert beim Aktivieren die `Notification`-Berechtigung des Browsers an), akustische Alarme und den minimalen Schweregrad-Schwellenwert (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Die Theme-Auswahl (**Hell**, **Dunkel**, **Systemtheme verwenden**) befindet sich im Menü **Konto** in der Kopfzeile statt in einem eigenen Einstellungs-Tab.

## Authentifizierungsablauf {#auth-flow}

```mermaid
sequenceDiagram
  participant U as User
  participant W as Webapp
  participant D as Daemon
  participant A as OmnitronAuth

  U->>W: visit /
  W->>W: AuthGuard checks token
  alt no token
    W->>U: redirect to /auth/sign-in
    U->>W: enter credentials
    W->>D: HTTP POST /netron/...
    D->>A: signIn(credentials)
    A-->>D: { token, sessionId, roles }
    D-->>W: response
    W->>W: store token<br/>redirect to /
  end
  W->>D: every subsequent call carries Authorization: Bearer ...
  D->>A: validateToken(token)
  A-->>D: claims | reject
```

Das Zugriffstoken wird im `sessionStorage` unter dem Schlüssel `omnitron_token` (über `SessionTokenStorage` von Prism) vorgehalten. Beim Abmelden wird es gelöscht und `OmnitronAuth.signOut({ sessionId })` aufgerufen. Die Methoden `signIn`, `validateToken`, `validateSession`, `refreshSession` und `signOut` deklarieren anonymen Transportzugriff. Sitzungs-IDs bleiben Bearer-Credentials; eine authentifizierte Abmeldung prüft zusätzlich die Eigentümerschaft.

## RBAC in der UI {#rbac-in-the-ui}

Die Webapp nutzt die drei menschlichen Rollen des Daemons (`viewer`, `operator`, `admin`) über `OmnitronAccess.describe()`. Die Antwort wird aus den aktiven RPC-Decorators und Autorisierungsregeln aufgebaut. Im Browser gibt es keine unabhängig gepflegte Rollenmatrix.

| Oberfläche | Verhalten |
| --- | --- |
| Navigation und geschützte Seiten | Werden nur angezeigt, wenn die zugrunde liegende Lesemethode gewährt ist (`/audit` erfordert sowohl `OmnitronAudit.available` als auch `OmnitronAudit.list`; Projekt-`/pipelines` erfordert `OmnitronPipelines.listWorkspace`; `/backups` erfordert eine beliebige `OmnitronBackups`-Leseberechtigung) |
| Änderungssteuerelemente und Dialoge | Werden ausgeblendet, wenn die entsprechende RPC-Capability fehlt |
| Zugriff | Zeigt die Methodenberechtigungen des aktuellen Kontos; Verwaltungssteuerelemente für Konten erfordern eigene Berechtigungen |
| SSH-Workspace | Nur für Administratoren, mit Live-Sitzungs- und Eigentümerschaftsprüfungen bei jeder Operation |
| Einstellungen | Einstellungen und Passwortänderungen für das aktuelle Konto bzw. die aktuelle Sitzung |

`useAccess()` und `Can` verarbeiten typisierte `service.method`-Capabilities; `AccessBoundary` nutzt den reinen Guard-Authentifizierungseinstieg von Prism. Eine fehlende oder fehlgeschlagene Überprüfung gewährt keinerlei Rechte. Der Daemon setzt jede Anfrage unabhängig durch. Siehe [Console-Zugriff](./access.md) für Grenzen und Erweiterungspunkte.

## Echtzeit-Ereignisfluss {#real-time-event-flow}

Die Webapp nutzt `OmnitronEvents` für Live-Aktualisierungen:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.started', 'app.health_changed', 'metrics.collected', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.health_changed', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe()
```

Kanäle werden gegen `ALL_EVENT_CHANNELS` validiert (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` usw. — unbekannte Namen liefern `400 Bad Request`), und `unsubscribe()` nimmt keine Argumente entgegen, da es das Abonnement des aufrufenden Peers freigibt. Die Console nutzt zwei Transporte für eine einzige Netron-API. Typisierte Aufrufe wie `OmnitronLogs.queryLogs` und `OmnitronNodes.getKernelRollout` verwenden den HTTP-Transport unter `/netron/` (wobei mehrdeutige Transportabbrüche mit `isLostRpcAcknowledgement` aus `@omnitron-dev/omnitron/dto/services` von bestätigten Fehlern unterschieden werden). Push-Ereignisse nutzen den WebSocket-Transport unter `/ws`. Der Browser authentifiziert seinen Netron-Peer und abonniert Ereignisse über `OmnitronEvents`.

Die Webapp abonniert über einen einzigen `DaemonWsClient` (`src/netron/ws-client.ts`), der den gemeinsamen Echtzeit-Store speist. Die Statusleiste hält während der gesamten authentifizierten Console-Nutzung ein Abonnement aktiv, einschließlich des direkten Einstiegs in Zugriff, Dateien oder Terminal. Seitenabonnements teilen sich dieselbe Verbindung; das Verlassen einer Seite trennt die Statusleiste nicht.

**Live** bedeutet, dass sowohl die Authentifizierung als auch das Ereignisabonnement erfolgreich waren. **Polling** bedeutet, dass Push nicht verfügbar ist und begrenztes Polling die Aktualisierungen liefert. Wird der letzte Consumer freigegeben, wird der Verbindungszustand sofort zurückgesetzt; eine zuvor verbundene Seite kann keinen veralteten Live-Indikator hinterlassen. Abmeldungen und widerrufene Sitzungen schließen ihre Abonnements. Diese Regeln gelten für jede autorisierte Rolle.

## Build- / Ausführungsmodi {#build--run-modes}

### Entwicklungsmodus {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Der RPC-Client verwendet eine relative `baseUrl`, sodass der Vite-Dev-Server Anfragen an den Daemon weiterleitet (siehe `vite.config.ts`): `/netron/*` → `http://localhost:9801` (Daemon-HTTP) und `/ws` → den Netron-WebSocket-Transport des Daemons auf `:9802`. Der Daemon muss bereits laufen (`omnitron up`).

Der Dev-Server läuft bewusst auf `9810`, außerhalb des Bereichs `9800`–`9803`. Früher forderte er `9802` an — den WebSocket-Port des Daemons —, sodass er nicht starten konnte, während der Daemon lief, mit dem er kommunizieren sollte, und sein eigener `/ws`-Proxy auf sich selbst zurückverwies. Melden Sie sich mit demselben Konto an, das Sie auch für den Produktions-Build verwenden — die Migration `001_initial_schema` legt beim ersten Start des Daemons einen einzelnen Benutzer `admin` mit dem Passwort `admin` an, und dieses Passwort muss vor einer externen Freigabe über Einstellungen → Sicherheit geändert werden. Solange dieses Initialpasswort aktiv ist, fällt der Start der Console auf Loopback zurück. Ein Master lehnt die öffentliche Registrierung über TCP/HTTP/WebSocket ab, bis die Anmeldeinformationsprüfung bestätigt, dass das Initialpasswort nicht mehr akzeptiert wird; eine nicht verfügbare Prüfung verhindert ebenfalls die Veröffentlichung.

### Produktions-Build {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Das kompilierte Bundle landet in `webapp/dist/`. Es wird **nicht** direkt vom Daemon ausgeliefert — `omnitron webapp start` startet einen `omnitron-nginx`-Container, der `dist/` einbindet, auf `:9800` ausliefert und `/netron/*` per Reverse-Proxy an den HTTP-Listener des Daemons (`:9801`) sowie `/ws` an dessen WebSocket-Transport (`:9802`) weiterleitet.

Ein laufender nginx-Container kann dieses Verzeichnis direkt lesen. Für die Validierung, während die Console Traffic bedient, verwenden Sie den [isolierten Build](#publishing-console-updates) aus dem Wurzelverzeichnis des Omni-Repositorys. Das Ausgabeverzeichnis muss neu sein.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktivieren Sie Backend und Frontend gemeinsam, wenn eine Änderung RPC-Dienste hinzufügt. `OmnitronAccess` und `OmnitronTerminal` werden beim Start des Masters registriert; das bloße Kopieren von Browser-Assets kann sie nicht aktivieren. Planen Sie den Daemon-Neustart unter Berücksichtigung der überwachten Workloads, verifizieren Sie die neuen Dienste über die CLI und tauschen Sie dann die ausgelieferten Assets aus. Halten Sie das vorherige Frontend für ein Rollback bereit.

Erfassen Sie vor dem Neustart den Status und den Kindprozesszustand jeder Anwendung, nicht nur die aggregierte Online-Anzahl. Prüfen Sie, ob native ausführbare Dateien noch vorhanden sind, ob der installierte Abhängigkeitsgraph die vorgesehene Titan-Instanz auflöst und ob die unveränderlichen Runtime-Prüfungen bestanden werden. Langlebige Prozesse können gesund bleiben, obwohl ihre Abhängigkeiten auf der Festplatte inzwischen mit einem Neustart inkompatibel sind.

Bewahren Sie das vorherige Backend, das Frontend, die Konfiguration, einen konsistenten Datenbank-Snapshot, Lockfiles sowie die tatsächlichen Abhängigkeitsartefakte auf. Eine Quellcode-Revision oder ein Hash-Manifest allein kann eine nicht archivierte, im Entwicklungsmodus verknüpfte Runtime nicht rekonstruieren. Ersetzen Sie nicht den alten Integritäts-Hash eines Experiments, um neue Abhängigkeiten zuzulassen; registrieren Sie eine eigene Fortsetzung und behalten Sie deren bisherige Ergebnisse bei.

Prüfen Sie nach der Aktivierung die effektiven Berechtigungen mit `omnitron access show`, vergleichen Sie jeden zuvor laufenden Prozess mit der Baseline und kontrollieren Sie zusätzlich zum Prozessstatus den Zustand (Health) der Anwendungen. Testen Sie die Ansichten für Admin, Operator und Viewer, den Sitzungswiderruf sowie eine unabhängig verifizierte SSH-Verbindung. Vergewissern Sie sich, dass Vertrauensänderungen und Terminal-Lebenszyklusereignisse im Audit erscheinen. Entfernen Sie temporäre Testkonten und schließen Sie Test-Shells nach der Verifizierung.

### Webapp öffnen {#open-the-webapp}

| Befehl | Wirkung |
| --- | --- |
| `omnitron webapp build` | Kompiliert das Bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Startet den Container `omnitron-nginx`, der statische Dateien + Gateway ausliefert (`-f`/`--force` erstellt ihn neu) |
| `omnitron webapp stop` | Stoppt und entfernt den nginx-Container |
| `omnitron webapp status` | Meldet, ob der Console-Container läuft bzw. gesund ist |
| `omnitron webapp open` | Öffnet die laufende Webapp im Systembrowser (startet sie zuerst, falls sie gestoppt ist) |

Alle Console-Lebenszyklusbefehle unterstützen `--json` mit einem einzigen strukturierten Ergebnis ohne Fortschrittstext. Ein fehlgeschlagener Folgeschritt nach erfolgreichem Start wird als `outcome: "applied"` gemeldet, anstatt nahezulegen, dass die Console wieder gestoppt wurde. Verwenden Sie `omnitron --json webapp status`, um den beobachteten Containerzustand zu inspizieren; siehe [CLI-Ausgabe und Lebenszyklusergebnisse](./cli.md#webapp-console-ui).

## Projektumschalter {#project-switcher}

Die Kopfzeile zeigt den durch die aktuelle URL benannten Arbeitsbereich (Workspace) an. Nutzen Sie das Workspace-Menü, um erneut zu einem Projekt zu wechseln. Wenn Sie einen Link zu einem anderen Projekt öffnen, gelangen Sie zum Eigentümer der Ressource – auch in einem neuen Tab. Die Zurück-Schaltfläche des Browsers kehrt zur vorherigen Adresse und deren Stack-Filter zurück.

## Leere und nicht verfügbare Daten {#empty--error-states}

Eine abgeschlossene Bestandsabfrage mit null Einträgen zeigt einen Leerzustand an. Ein anfänglicher Lesefehler zeigt den entsprechenden Fehler sowie eine Aktion zum erneuten Versuch an. Schlägt eine Aktualisierung nach einem früheren Erfolg fehl, kennzeichnen Seiten, die den letzten Messwert beibehalten, diesen als veraltet. Eine Zugriffsverweigerung löscht geschützte Messwerte in der betroffenen Ansicht. Eine verspätete Antwort aus der vorherigen Ansicht kann sie nicht wieder befüllen. Prüfen Sie vor einem erneuten Versuch den aktuellen Arbeitsbereich und die Berechtigung.

## Leistungsmerkmale {#performance-characteristics}

- **Code-Splitting** — jede Seite wird mit `React.lazy` geladen.
- **HMR** — Vite + SWC; sofortiges Nachladen in der Entwicklung.
- **Polling + Push** — Seiten fragen den Daemon intervallbasiert ab (Polling) und
  der gemeinsame `zustand`-Echtzeit-Store übernimmt gepushte Ereignisse; keine
  TanStack-/React-Query-Cache-Schicht. `usePolledResource` und
  `usePollingEffect` binden das Polling in `useLayoutEffect` (und aktualisieren Callback-Refs
  erst nach abgeschlossenen Renders), sodass React `<Suspense>` Timer trennt und
  Hintergrund-Lesevorgänge pausiert, während eine Ansicht pausiert oder ausgeblendet ist, und eingebundene
  Inventar-Reader während Layout-Phase-Polls verfügbar bleiben.
- **WebSocket** für `OmnitronEvents`-Abonnenten — ein
  `DaemonWsClient`-Socket pro Tab.

## Eine neue Seite hinzufügen {#adding-a-new-page}

1. Legen Sie die Seite unter `src/pages/` ab und registrieren Sie ihre Lazy-Route in `src/routes/index.tsx`.
2. Deklarieren Sie den System- oder Projekt-Scope der Seite, die erforderlichen RPC-Berechtigungen und die Stack-Filter-Unterstützung in `src/routes/navigation.tsx`. Seitenleiste, Befehlspalette und Route-Guard lesen dieselbe Definition. Verwenden Sie für Links zu Ressourcen den gemeinsamen Workspace-URL-Builder.
3. Lesen Sie Daten über den typisierten Netron-Service in `src/netron/client.ts`. Nutzen Sie für Projektdaten das gemeinsame Inventar und `usePolledResource` für unabhängig aktualisierte Messwerte.
4. Testen Sie den direkten Einstieg, Wechsel des Arbeitsbereichs und die am geringsten privilegierte Rolle, die die Seite nutzen kann.

## Anti-Patterns {#anti-patterns}

- **Secrets in `localStorage` speichern.** Verwenden Sie ausschließlich das Auth-Token;
  für echte Secrets ist `OmnitronSecrets` im Daemon der richtige
  Ort.
- **Polling statt Abonnieren.** Wenn `OmnitronEvents`
  die Änderung bereits aussendet, nutzen Sie dieses Ereignis — das erspart dem Daemon viele
  RPC-Roundtrips.
- **`AuthGuard` umgehen.** Jede geschützte Route sollte
  unter dem `<AuthGuard>`-Wrapper liegen; Ad-hoc-Authentifizierungsprüfungen pro Seite
  laufen auseinander.
- **Den Daemon direkt mit `fetch` aufrufen.** Verwenden Sie die typisierten
  Service-Proxys aus `src/netron/client.ts` — sie übermitteln das
  Bearer-Token und liefern Ihnen End-to-End-Typen aus den Daemon-DTOs.

## SSH- und Rollenverwaltung {#ssh-and-role-administration}

[Der SSH-Arbeitsbereich](./terminal.md) bietet unabhängige Terminal-Tabs, geteilte Ansicht, Suche, Einfügeprüfung sowie einen gemeinsamen CLI-/Backend-Lebenszyklus über Xec. Er wird per Lazy Loading geladen und bleibt nach der ersten Verwendung über Navigationswechsel hinweg eingebunden.

[Zugriff](./access.md) zeigt jeder menschlichen Rolle die Richtlinie des laufenden Daemons an. Administratoren können Konten anlegen, Rollen ändern und Sitzungen widerrufen. Kontoänderungen und ihre Audit-Zeilen werden gemeinsam festgeschrieben (committed); Abfragen des Kontoverzeichnisses geben niemals Passwort-Hashes oder Secrets für den zweiten Faktor zurück.

## Kompakte Navigation und Scrollen {#compact-navigation-and-scrolling}

Seiten der Console verwenden einen einzelnen Breadcrumb-Pfad zur Standortanzeige und Navigation. Eine ausgeblendete Überschrift der ersten Ebene und der Titel des Browser-Tabs behalten den Seitennamen für die Barrierefreiheit bei. Übergeordnete Breadcrumbs nutzen clientseitiges Routing, sodass beim Wechseln zwischen Bereichen eingebundene Arbeitsbereiche und deren SSH-Sitzungen erhalten bleiben. Seitenaktionen bleiben neben dem Pfad; Inhaltsüberschriften kennzeichnen weiterhin Karten und Unterabschnitte.

Der aktive Eintrag in der Seitenleiste kennzeichnet den Bereich, zu dem die geöffnete Ressource gehört. Übergeordnete Breadcrumbs verweisen auf Bestandsübersichten, die der Operator lesen darf. Die Zurück-Schaltfläche des Browsers stellt die verweisende Seite mit ihrem ursprünglichen Arbeitsbereich und Filter wieder her.

Die Anwendungs-Shell nutzt den verfügbaren Viewport aus. Kopfzeile, Navigation und Statusleiste bleiben innerhalb des Fensters, während reguläre Seiten im Hauptbereich scrollen. SSH-Bereiche und die Topologie-Zeichenfläche verwalten ihr internes Scrollen selbst. Die Statusleiste blendet auf schmalen Bildschirmen schrittweise sekundäre Details aus, behält dabei aber Verbindungs- und Anwendungszustand bei. Prism-Theme-Tokens liefern die Farben für Terminal-Hintergrund, Text, Cursor und Auswahl.


### Rückmeldung bei Operationen {#feedback-for-operations}

Vom Benutzer ausgelöste Vorgänge reagieren unmittelbar am Ort der Aktion. Der gemeinsame
`OperationStatus` der Console zeigt den Namen der Operation, den relevanten Kontext und die verstrichene Wartezeit an;
MUI-Lade-Schaltflächen verhindern wiederholte Übermittlungen. Nach zehn Sekunden gibt der
Status ausdrücklich an, dass noch auf eine Bestätigung gewartet wird. Dabei handelt es sich um Warteindikatoren,
nicht um Fortschrittsschätzungen. Screenreader erhalten den Operationsstatus,
ohne dass jede Sekunde eine Sprachausgabe erfolgt; Einstellungen für reduzierte Bewegung werden berücksichtigt.

SSH-Verbindungsaufbau/-trennung, das Öffnen und Speichern von Dateien, Übertragungssteuerungen, Konto- und
Rollenänderungen, Stack-Importe, Topologie-Lesevorgänge/-Pläne/-Änderungen, das Speichern von Automatisierungsdefinitionen,
Release-Bereinigungen und manuelle Node-Aktualisierungen nutzen diese Rückmeldung. Fehler verbleiben
im Dialog oder Arbeitsbereich, in dem die Operation angefordert wurde. Mutationen werden nicht
automatisch wiederholt. Ein Request-Timeout darf nicht als Beweis dafür dargestellt werden, dass die
entfernte Operation fehlgeschlagen ist oder abgebrochen wurde.

Während einer Hintergrundaktualisierung kann die aktuell autorisierte Ansicht den letzten
erfolgreichen Messwert beibehalten. Eine explizite Aktualisierung zeigt ihren eigenen Wartezustand. Übertragungen
behalten den Byte-/Dateifortschritt vom Daemon bei; ein Upload, der auf Veröffentlichung wartet,
impliziert nicht allein deshalb den Abschluss, weil alle Bytes übertragen wurden.

Der Design-Vertrag für jede neue Aktion ist derselbe: sofortige Empfangsbestätigung,
ein wahrheitsgetreuer Wartezustand, ein bestätigtes Ergebnis oder ein handlungsleitender Fehler sowie Details
auf Abruf. Platzieren Sie die primäre Rückmeldung neben dem auslösenden Steuerelement; vermeiden Sie doppelte
Banner und Dialoge. Ein unbekannter Abschluss ist ein eigenständiger Zustand, niemals ein Erfolg oder ein
erfundener Prozentwert. Tastaturfokus und barrierefreie Statusmeldungen sind
Bestandteil der Aktion und kein zusätzlicher Interaktionsmodus.

CLI und Agents müssen dieselben Ergebniskategorien und Diagnose-IDs erhalten wie die
Console. Im HTTP-RPC unterscheiden stabile numerische Fehler zwischen verweigertem Zugriff (403), verlorener
Identität (401), Konflikten (409) und nicht verfügbarer Autorität (503). Weder ein Spinner
noch eine englische Fehlermeldung sind ein Automatisierungsvertrag.

### Ein erweitertes Log-Ereignis lesen {#reading-an-expanded-log-event}

Ein erweitertes Ereignis setzt die ausgewählte Zeile auf einer gemeinsamen Fläche fort, mit einem schmalen Level-Akzent
und ausgerichtetem Kontext, getrennt durch dünne Trennlinien. Mehrzeilige Nachrichten behalten
Zeilenumbrüche bei und lange Tokens werden innerhalb des Viewports umgebrochen. Bei schmalen Fenstern
rutscht die Nachricht unter Zeit, Anwendung und Level, und Metadatenfelder werden gestapelt.

**Enter** oder **Leertaste** auf der Zeile erweitert sie. **Escape** klappt das Ereignis ein und
gibt den Fokus an das Aufklappelement zurück. Anwendungsfelder, Ereignis- und Erfassungszeiten,
Quell-Stream, Trace und Labels bleiben lesbar, ohne dass eine JSON-Karte geöffnet werden muss.
**Raw event** legt den vollständigen Originaldatensatz offen, einschließlich Erfassungssequenz
und Empfangsmetadaten. **Copy JSON** kopiert diesen Datensatz und meldet Fehler der Zwischenablage
mit einem Ausweichfeld für markierbaren Text.

### Tabellen, Filter und Overlays {#tables-filters-and-overlays}

Die gemeinsamen Prism-Komponenten `Table` und `AdminDataTable` kapseln horizontales Scrollen innerhalb von
`TableViewport`. Fokussieren Sie einen benannten Tabellenbereich, um mit der Tastatur zu scrollen; Zeilen mit
`onRowClick` akzeptieren ebenfalls Enter und Leertaste, ohne verschachtelte Links oder
Schaltflächen abzufangen. Die Paginierung bleibt außerhalb der scrollenden Zeilen und ordnet sich neu an, wenn ihr
Container schmal ist. `maxHeight` begrenzt die Zeilen, nicht die Paginierung. Die Console gibt
breiten Betriebstabellen eine lesbare Mindestbreite, anstatt ihre
Spalten in das Fenster zu quetschen.

Das Audit ist ein ausschließlich Administratoren zugänglicher Verlauf von Control-Plane-Aktionen über alle Projekte hinweg;
der Workspace-Selektor schränkt ihn nicht ein. Ressourcen-, Aktions- und Akteursfilter
sind explizit. Jede Zeile zeigt einen kompakten Zeitstempel, die Aktion, das Ergebnis und den Akteur.
Erweitern Sie sie per Klick, Enter oder Leertaste, um die genaue Zeit, Ressource, Herkunft und
strukturierte Details über denselben Feld-Renderer wie bei Anwendungslogs zu lesen. Escape
klappt die Details ein. Lange Kennungen werden innerhalb der Zeile umgebrochen.

Akteurs-Badges behalten die Unterscheidung zwischen **Local client** (`omnitron-local`,
CLI oder MCP, die über den privaten Unix-Socket zugelassen wurden), **System** (eigene Aktion
des Daemons), **Service** (ein weiterer Control-Plane-Principal) und **User** (ein Console-Konto) bei.
Die vollständige gespeicherte Identität bleibt in den Details verfügbar; ein Badge
erfindet keinen Benutzernamen und führt keine unterschiedlichen Principals zusammen.

**Load older** friert die sichtbare Seite ein und folgt der ID des letzten Eintrags. Der
Server sortiert zeitgleiche Zeitstempel nach ID und vergleicht Zeitstempel innerhalb von PostgreSQL,
sodass die geringere Zeitstempelpräzision von JavaScript keine Datensätze überspringen kann. **Resume** oder
**Refresh** kehrt zur neuesten Seite zurück. Ein gelöschter Cursor erfordert eine Aktualisierung;
ein nicht verfügbarer Verlauf wird nicht als leerer, intakter Prüfpfad dargestellt. Strukturierte
Details sind begrenzt und Zugangsdaten werden sowohl beim Schreiben als auch beim Lesen geschwärzt,
einschließlich verschachtelter Arrays aus älteren Datensätzen. Historische `[object]`-Platzhalter
können Informationen, die nie gespeichert wurden, nicht wiederherstellen.

Access verwendet ein kompaktes Konto-Aktionsmenü, eine einklappbare Rollenreferenz sowie eine
löschbare Berechtigungssuche mit einem expliziten Zustand für fehlende Treffer. Berechtigungen stammen weiterhin
vom Daemon; eine visuelle Neuanordnung ändert die Richtlinie nicht.

Formulare und Menüs erben die MUI-Überschreibungen von Prism. Dialoge füllen kleine Viewports mit
`100dvh` aus; ihr Inhalt scrollt, während Aktionsschaltflächen erreichbar bleiben. Lange Menübeschriftungen
werden umgebrochen, Formularpaare werden bei kleinen Fenstern gestapelt und sekundäre Kontoaktionen
geben beim Schließen den Tastaturfokus an ihren Auslöser zurück. Öffnen Sie einen Bestätigungsdialog,
um eine Operation zu prüfen; das bloße Öffnen eines Menüs oder Formulars führt sie nicht aus.

Die Workspace-Auswahl verwendet dasselbe MUI-Menü und dieselben Prism-Abstände wie Zeilenaktionen,
Select-Steuerelemente und Kontextmenüs. Menügruppen haben symmetrische Trennlinienabstände,
und das Menü scrollt innerhalb des Viewports als ein einziger Tastaturbereich. Pfeiltasten
wechseln zwischen Einträgen; Pos1/Ende erreichen Anfang und Ende. **Add project** öffnet das bestehende
Registrierungsformular und wird nur mit `OmnitronProject.addProject` angeboten; das Öffnen
des Formulars registriert noch nichts.

Führen Sie alle Console-Tests mit `pnpm --dir apps/omnitron/webapp test` aus. Dieser Befehl
umfasst sowohl `test/webapp`- als auch kolokierte `webapp/src`-Tests unter Verwendung derselben Aliase
wie die Paket-Suite, einschließlich realer Topologie-Node-Verbindungspunkte.

Die Console übergibt das gemeinsame `omnitronTheme` von Prism an `PrismProvider`. Das Theme liefert die hellen und dunklen Oberflächen, die Komponentengeometrie sowie die Interaktionszustände.

## Automatisierungs-Arbeitsbereich {#automation-workspace}

Administratoren verwenden **Pipelines**, um Task-Abhängigkeiten zu bearbeiten, Ausführungsziele auszuwählen und eine exakte Definition zu prüfen, bevor ein Lauf gestartet wird. Öffnen Sie einen aufgezeichneten Lauf, um dessen Schritte und Ausgaben zu inspizieren. [Pipeline-Ausführung und -Wiederherstellung](./automation.md)

**Flows** verbindet Quellen, Entscheidungen und Ausgaben. Ein Administrator kann ein Beispielereignis testen und einen vorgeschlagenen Effekt prüfen, bevor der Graph im ausgewählten Arbeitsbereich aktiviert wird. [Einen Event-Flow erstellen](./flows.md)

**Agent Studio** verbindet einen Operator über lokale Abonnement-Connectoren mit einem Team. Im System-Arbeitsbereich kann ein Interview einen Projekt-Starter empfehlen. In einem Projekt-Arbeitsbereich gehört die Konversation zu diesem Projekt und kann auf einen Stack beschränkt werden. Entwürfe, Anhänge und ausstehende Sendevorgänge bleiben auf ihre ursprüngliche Konversation isoliert, und doppelte Query-Target-IDs werden abgelehnt. Der Operator prüft den Vorschlag. Dateierstellung und Deployment nutzen die Berechtigungen und den Prüfprozess ihrer jeweiligen Services. [Agent Studio ausprobieren](./studio.md#try-agent-studio)

## Watch-Konfiguration {#watch-configuration}

Beim erneuten Aktivieren von Watch wird die zuletzt akzeptierte Boot- oder Reload-Konfiguration des Daemons verwendet, einschließlich einer aus einem registrierten Projekt ausgewählten Konfiguration. Es wird keine unbeteiligte Konfiguration aus dem Arbeitsverzeichnis des Aufrufers neu ermittelt. Build-Watcher für registrierte Anwendungen erscheinen im selben Watch-Status wie klassische Datei-Watcher.

Definitionslesevorgänge, initiale Builds und Watch-Rebuilds lösen Compiler-Quelllabels und Diagnosen relativ zum Quelleinstieg auf. Sie hängen nicht vom Arbeitsverzeichnis des Controller-Prozesses ab. Quellcode von Workspace-Paketen wird nach derselben Auflösungsrichtlinie kompiliert; installierte Pakete behalten ihre Runtime-Abhängigkeitsidentität bei.


## Datei-Arbeitsbereich {#file-workspace}

[Dateien](./files.md) bietet zwei unabhängige, in Tabs organisierte Node-Speicherorte, versionsgeprüfte Textbearbeitung und dauerhafte Node-übergreifende Kopien. Prism-Tabs und Tabellen-Viewports teilen sich die Console-Shell; CodeMirror wird erst geladen, wenn ein Dokument geöffnet wird. Schmale Fenster behalten beide Bereiche hinter einem A/B-Umschalter bei. Der Standard-Export ist `/`, begrenzt durch die Administratorautorisierung und das OS-Konto des Daemons; die Node-Konfiguration kann Stammverzeichnisse einschränken, sie schreibgeschützt machen oder den Zugriff deaktivieren. Die Auswahl eines Verzeichnisses stellt explizite Archivdatei- sowie Pack-and-Restore-Modi bereit, wobei die Formate auf den ausgewählten Nodes geprüft werden. Der Übertragungsfortschritt unterscheidet zwischen Snapshots, Kodierung, Netzwerkbytes, Wiederherstellung und unvollständiger Veröffentlichung; bei Bereinigungsfehlern bleibt eine eigene Aktion zum erneuten Versuch erhalten.


## Gemeinsame API-Verträge {#shared-api-contracts}

Console und CLI teilen sich die von `@omnitron-dev/omnitron/dto/services` exportierten Wire-Verträge. Backup-Abdeckung, Audit-Abfragen, Node-Zustand, Rollout-Fortschritt und Release-Build-Fortschritt sind in der gemeinsamen DTO-Schicht deklariert; die Daemon-Implementierungen nutzen dieselben Definitionen. Bestehende Service-Typexporte bleiben aus Kompatibilitätsgründen verfügbar. Das Typechecking der Console lädt keine Daemon-, Datenbank- oder Service-Implementierungen, und ein Compiler-Graph-Regressionstest erzwingt diese Grenze.

## Console-Updates veröffentlichen {#publishing-console-updates}

Aus einem Source-Checkout heraus führt `pnpm --filter @omnitron/console build` vor der Veröffentlichung ein Typechecking durch und baut in ein temporäres Verzeichnis. `omnitron webapp build` verwendet denselben Pfad. Dabei wird das von nginx ausgelieferte Verzeichnis niemals von Vite geleert.

Gehashte Assets werden aufgenommen, bevor das neue HTML atomar ersetzt wird, während das gemountete Verzeichnis an Ort und Stelle bleibt. Bestehende URLs können ihre Bytes nicht ändern. Der Publisher behält mindestens drei Generationen und eine siebentägige Schonfrist bei; die Bereinigung entfernt nur Dateien, die in seinem Publikations-Ledger erfasst sind und deren Bytes unverändert sind. Unbeteiligte Dateien werden niemals entfernt. Das Ledger und ein exklusiver Schreib-Lock liegen neben `dist` außerhalb des Web-Root. Ein abgebrochener Publisher hinterlässt einen Lock mit seiner PID zur Überprüfung; vergewissern Sie sich, dass der Prozess beendet wurde, bevor Sie ihn entfernen.

Der Runtime-Freezer lehnt ein Paket ab, das ein `webapp`-Verzeichnis ohne `webapp/dist/index.html` enthält. Binden Sie die vollständige vorab gebaute Console vor dem Einfrieren ein; ein absichtlich headless gehaltenes Paket lässt `webapp` vollständig weg. Ändern Sie niemals eine versiegelte Runtime, um fehlende Assets hinzuzufügen: Bereiten Sie ein vollständiges Artefakt vor, überprüfen Sie es, aktivieren Sie es anschließend über den Workflow [Backend-Übergabe](./backend-handoff.md) und gleichen Sie den Console-Container mit `omnitron webapp start` ab.

Nur erfolgreiche Asset-Antworten werden gecacht: Inhalts-gehashte URLs sind unveränderlich; ungehashte Assets erfordern nach einer Stunde eine Revalidierung. Fehlgeschlagene Antworten, einschließlich fehlender Chunks (404), verwenden `Cache-Control: no-store`. Dies verhindert, dass eine vorübergehend fehlende Datei einen Browser nach der Wiederherstellung auf einer fehlgeschlagenen Route festhält. Browser, die solche Fehler aus älteren Versionen gecacht haben, erfordern möglicherweise ein Hard Reload.

Ein geöffneter Tab behält seinen geladenen Build bei. Die Console vergleicht ihre Build-ID mithilfe des [Prism-Update-Monitors](../frontend/prism/components.md#update-notices) mit der Version in `/console-version.json`. Zwei Hinweise bieten aus unterschiedlichen Gründen **Neu laden** an.

- **Console-Update verfügbar.** Der Server hat eine andere Build-ID gemeldet.
- **Diese Seite konnte nicht geladen werden.** Eine Ressource konnte nicht geladen werden. Prüfen Sie die Verbindung, bevor Sie davon ausgehen, dass ein neuer Build verfügbar ist.

Eine fehlgeschlagene Route lässt geöffnete Editoren und Terminals eingehängt. Speichern Sie Ihren Entwurf und prüfen Sie ausstehende Vorgänge, bevor Sie **Neu laden** wählen. Die Schutzabfrage des Dateieditors bei ungesicherten Änderungen gilt auch für ein explizites Neuladen. Die Console aktualisiert die Seite nicht automatisch und wiederholt keinen Befehl.

Verwenden Sie im Omni-Quellstammverzeichnis `pnpm exec xec build-console --out-dir` mit einem neuen Zielpfad, um einen Kandidaten zu prüfen, zu bundlen und zu stempeln. Um aus einem geprüften Checkout heraus zu veröffentlichen, führen Sie den folgenden Befehl aus. Er baut erneut und aktualisiert `webapp/dist` dieses Checkouts.

```bash
pnpm exec xec build-console
```

Bewahren Sie den vorherigen geprüften Checkout, den Lock und die Assets für eine Wiederherstellung auf. Ein reines Console-Update startet weder den Daemon noch Anwendungen oder Experiment-Worker neu. Das Aktualisieren von Backend-Code bleibt ein separater [Daemon-Wartungsvorgang](./daemon.md#updating-a-source-runtime).

Die Console konfiguriert die von Prism verwendete Chart-Engine mit den Linien-/Flächen- und Balken-Renderern, Legenden, Tastaturinteraktion, Symbolleiste, Exporten und Annotationen. Andere Prism-Konsumenten behalten ihre Standard-Engine bei. Fügen Sie weitere Chart-Importe in `src/charts.ts` der Console hinzu, wenn Sie einen weiteren Chart-Typ einführen. MUI-/Emotion-Chunks bewahren die Quell-Initialisierungsreihenfolge; testen Sie die gebaute App nach Änderungen an Chunking-Regeln im Browser, nicht nur anhand eines erfolgreichen Bundler-Exit-Codes.

Die Publisher-Regressionssuite umfasst unterbrochene HTML-Ersetzung, bestehende Assets geöffneter Tabs, Konflikte unveränderlicher URLs und begrenzte Aufbewahrung. Führen Sie sie mit `pnpm --filter @omnitron-dev/omnitron test:console-publication` aus.

### Historische Abdeckung in der Node-Diagnose {#historical-coverage-in-node-diagnostics}

Die Replikationsanzeige trennt eine fehlerfreie aktuelle Warteschlange von der Abdeckung vor Einführung dauerhafter Empfangsbestätigungen. Erweitern Sie **Verlauf vor Empfangsbestätigungen · Abdeckung und Lücken** für jeden geprüften Quellbereich, geprüfte/erwartete Zeilen, vorhandene und wiederhergestellte Datensätze, Verifizierungszeitpunkt, beibehaltene Genauigkeit und nicht verfügbare frühere Historie. Dies verwendet dieselben Nachweise wie `omnitron node check`; siehe das [Wiederherstellungsverfahren](./cluster.md#history-before-delivery-receipts).

Wenn eine geprüfte Wiederherstellung eine bekannte Lücke schließt, zeigt der aufklappbare Bereich ihre Begründung, den Verifizierungszeitpunkt und eine separate Nachweisquelle. Das ursprüngliche Audit bleibt verfügbar; eine erfolgreiche Anzeige der aktuellen Warteschlange löscht keine ungelöste Warnung.


### Live-Log-Tail und vollständige Historie {#live-log-tail-and-complete-history}

Die Anwendungskarte startet mit bis zu 200 Log-Einträgen. Mit einem Cursor fragt der Live-Tail im Zwei-Sekunden-Intervall mit einem begrenzten Fenster von bis zu 50 passenden Ereignissen pro Abfrage ab und behält bis zu 2.000 Zeilen im Browser. Ein gefülltes Fenster wird explizit markiert: Ein Burst kann das übersteigen, was der Tail anzeigt. Verwenden Sie einen historischen Zeitraum und Paginierung für den vollständigen gespeicherten Datenbankbestand, einschließlich verspätet eintreffender Ereignisse mit früheren Quell-Zeitstempeln. Die Erfassungs-/Journal- und Datenbankbestätigungs-Indikatoren beschreiben die dauerhafte Speicherung unabhängig von dieser begrenzten Anzeige. Ein fehlerfreier Ingestions-Indikator bedeutet nicht, dass jede gespeicherte Zeile derzeit auf dem Bildschirm sichtbar ist.


### Releases und aktuelle Deployments {#releases-and-current-deployments}

Die Ansicht **Deployment-Status** unter Releases und Stack-Details kombiniert das bestehende Projektinventar mit der Deployment-Historie. Sie zeigt für jeden Stack die tatsächliche Anzahl laufender/konfigurierter Anwendungen sowie die Node-Erreichbarkeit an. Das zuletzt aufgezeichnete Deployment ist datiert und separat verlinkt. Die Anzahl der auf dem Controller gespeicherten Artefakte nutzt den ausgewählten Projektfilter. Das Bauen eines Artefakts startet keinen Stack. Administratoren können **Releases → Bereinigen** öffnen, um eine projektbezogene oder systemweite Bereinigung vorab anzuzeigen (wobei aktive Stack-Auswahlen geschützt bleiben) und die Löschung mit dem geprüften SHA-256-`review`-Digest der Vorschau zu bestätigen.

**Historie: test** ist ein neutrales historisches Label. **Git: kein Remote-Branch** beschreibt eine Beobachtung der Versionskontrolle zur Build-Zeit, kein lokales Deployment. Prozesse, die ihr aktuelles Release nicht attestieren, zeigen **Aktuelles Release nicht gemeldet** an. Fehlgeschlagene Lesevorgänge und nicht erreichbare Nodes bleiben unbekannt. Inventar-Aktualisierungen verwenden den gemeinsamen Workspace-Store wieder; ein Projektwechsel verwirft verspätete Antworten des alten Workspace.

Verifizierte Start-Nachweise erscheinen getrennt von der Deployment-Historie, mit Abdeckung pro Node und konkreten Gründen für fehlende oder widersprüchliche Nachweise. **Installierte Dateien prüfen** startet einen expliziten schreibgeschützten Vergleich mit aufbewahrten Archiven. Die Aktion zeigt den Fortschritt an und hält ihr mit Zeitstempel versehenes Ergebnis von der Startidentität getrennt: Geänderte installierte Dateien, mehrdeutige Basis-Releases und nicht unterstützte Node-Backends werden nicht zu einem verifizierten laufenden Release. Übereinstimmende Einstiegspunkte werden als Teilprüfungen gekennzeichnet, nicht als vollständige Installationsintegrität.

`omnitron release status <project>` verwendet dasselbe Lesemodell; fügen Sie `--inspect-installed` für denselben On-Demand-Datenträgervergleich hinzu. Siehe [Releases und Verifizierung](./releases.md#understand-what-is-built-and-what-is-running) für die Nachweisgrenzen, JSON und Exit-Codes.

## Siehe auch {#see-also}

- [CLI](./cli.md) — dieselbe Bedienoberfläche vom Terminal aus
- [Services-Referenz](./services-reference.md) — jeder RPC, den die Webapp nutzt
- [Architektur](./architecture.md) — wo die Webapp angesiedelt ist
- [Prism](../frontend/prism/index.md) — stellt den von der Webapp verwendeten `@omnitron-dev/prism/netron`-RPC-Client sowie ausgewählte UI-Komponenten bereit (der Großteil der UI basiert auf MUI)
- [netron-browser](../frontend/netron/browser.md) — der zugrunde liegende Browser-RPC-Transport, auf dem der Netron-Client von Prism aufbaut
