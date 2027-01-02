---
sidebar_position: 11
id: "de/omnitron/console"
slug: "/de/docs/omnitron/console"
title: "Webkonsole"
description: "Die richtige Anwendung finden, Readiness und Metriken gemeinsam auswerten und eine Console-Ansicht mit einer schreibgeschützten CLI-Prüfung vergleichen."
locale: "de"
canonicalId: "omnitron/console"
canonicalSha256: "28c47afd7cadf1e6"
---

# Webkonsole {#web-console}

Console hilft Ihnen, zwei unterschiedliche Fragen zu beantworten. **Ist der Prozess online?**
Prüfen Sie dessen Instanz und Generation. **Kann er Traffic verarbeiten?** Untersuchen Sie die
Readiness-Prüfungen der Anwendung und deren aktuellste Beobachtung.

Führen Sie auf einer von Ihnen betriebenen Installation zuerst `omnitron webapp status` aus. Wenn
Console läuft, öffnen Sie die URL aus diesem Bericht und melden Sie sich an. Der Kurzbefehl
`omnitron webapp open` kann auch eine temporäre Console starten, falls sie gestoppt ist.
Verwenden Sie den Status-Befehl für eine schreibgeschützte Prüfung.

Dieser Leitfaden orientiert sich an [Console 0.4.47](https://github.com/omnitron-dev/omni/tree/v0.4.47/apps/omnitron/webapp).
Sie nutzt dieselben Netron-RPC-Services wie die CLI. Der ausgewählte Workspace
und Ihre Berechtigungen bestimmen, welche Daten und Aktionen verfügbar sind.

## Eine Warnung auswerten {#read-a-warning}

Die Screenshots verwenden Beispieldaten aus einem Preview-Build von Console.
Vergleichen Sie Stack, Readiness und Metriken. Wählen Sie ein Bild aus, um es in voller Größe zu öffnen.

<ConsoleGuide hydrate="visible" locale="de" />

1. Vergleichen Sie unter **Sample → staging → Übersicht** die Bereiche **Prozess** und **Zustand**
   für `search`. Alle sieben Anwendungen sind online. Eine meldet eine Warnung.
2. Öffnen Sie **search → Übersicht**. Vier von fünf Prüfungen sind bestanden. Die Index-Warteschlange
   meldet 42 wartende Dokumente, wobei das älteste vor 35 Sekunden eingereiht wurde.
3. Öffnen Sie **Metriken**. Drei Anfragen haben seit dem Prozessstart 5xx zurückgegeben.
   Die Latenz-Kachel deckt 60 Sekunden ab und die Diagramme zeigen fünf
   Minuten. Allein aus dieser Gesamtzahl lässt sich der Zeitpunkt der Fehler nicht bestimmen.
4. Verwenden Sie **Logs anzeigen** in der Anwendungsübersicht, um das Zeitintervall
   rund um die Warnung zu untersuchen. Prüfen Sie, ob sich die Warteschlange
   leert, bevor Sie einen Neustart in Betracht ziehen. Die Anzahl allein verrät nicht,
   ob die Indexierung ins Stocken geraten ist.

Für eine zweite Sicht auf denselben Stack nutzen Sie den
[schreibgeschützten Befehls-Builder](./cli.md#inspect-one-stack) mit dem Projekt
`sample` und dem Stack `staging`. Falls einer der beiden Namen von Ihrem aktuellen
Ziel abweicht, wechseln Sie zuerst den Workspace.

### Welchen Start lese ich gerade? {#which-launch}

Lesen Sie in der lokalen Anwendungskarte **Runtime → Generation** zusammen mit dem
Controller-Handle und der Prozess-ID. Eine Anwendung kann ihren Namen über einen
Neustart hinweg behalten. Prüfen Sie diese drei Bereiche, bevor Sie eine Schlussfolgerung ziehen.

| Bereich | Was die Anzeige abdeckt | Was als Nächstes zu tun ist |
| --- | --- | --- |
| **Übersicht** | Prozesszustand und Readiness sind getrennt. Ein Bericht aus einer anderen Generation kann diesen Start nicht verifizieren. | Lesen Sie Warnungen und Fehler zuerst. Wenn der Bericht abgelaufen oder die Aktualisierung fehlgeschlagen ist, prüfen Sie den Zeitstempel, bevor Sie sich auf frühere Ergebnisse verlassen. |
| **Logs** | Der Tail folgt dem lokalen Anwendungs-Handle. Er kann mehrere Starts umspannen. | Vergleichen Sie die Zeitangaben mit dem Start. Nutzen Sie **Pause**, um ein stabiles Zeitfenster zu lesen, und **Logs aktualisieren**, um einmalig abzurufen. |
| **Metriken** | Die Aggregation gilt für das lokale Handle. Die CPU- und Speicherhistorie erfordert eine separate Berechtigung. | Wählen Sie **Verlauf** und dann **Daten** für die aktuellsten, durchschnittlichen und Spitzenwerte. Ein Bindestrich bedeutet keinen aktuellen Messwert. Eine Null bedeutet eine gemessene Null. |

**Logs anzeigen** verschiebt den Fokus auf den Tab „Logs“. Setzen Sie ein Lesezeichen auf die Anwendungs-URL
mit `?tab=logs` oder `?tab=metrics`. Suchtext bleibt außerhalb der URL.
Das Wechseln des Bereichs stoppt die Hintergrund-Lesevorgänge des vorherigen Bereichs.

## Geltungsbereich von Workspace und Stack {#workspace-and-stack-scope}

**Omnitron** zeigt den Controller und seine lokalen Prozesse. **Projekte** öffnet die Registry. Wählen Sie ein Projekt aus, um mit seinen Stacks, Anwendungen und Deployments zu arbeiten. Seiten wie **Logs** und **Topologie** sind in beiden Workspaces verfügbar und zeigen das entsprechende Inventar.

Angenommen, die Projekte `reports` und `billing` betreiben beide eine Anwendung namens `api` in einem `dev`-Stack. Öffnen Sie in der System-**Übersicht** die Zeile `reports/dev/api`. Das Ziel lautet `/projects/reports/apps/dev/api`. Der Header kennzeichnet das Projekt und **Anwendungen** ist in der Seitenleiste aktiv. Mit Inventarzugriff öffnet das übergeordnete Breadcrumb die Anwendungsliste. Ein geteilter Link, ein neuer Tab und ein Neuladen verweisen alle auf dieselbe Anwendung. Mit „Zurück“ im Browser kehren Sie zu dem Workspace zurück, aus dem Sie gekommen sind.

Wählen Sie **Alle Stacks** für das vollständige Inventar eines Projekts. Wählen Sie einen Stack, um die Listen einzugrenzen, zum Beispiel `/projects/reports/apps?stack=dev`. Stack-Details haben eine eigene Adresse, etwa `/projects/reports/stacks/dev`. Ein Release gehört zu seinem Build-Projekt und kann Beobachtungen aus mehreren Stacks enthalten. Die Auswahl eines Stacks grenzt diese Beobachtungen ein und legt das anfängliche Deployment-Ziel fest.

Das Workspace-Badge zählt die Stacks des Projekts. Die Fußzeile fasst den aktuellen Geltungsbereich zusammen. Auf schmalen Bildschirmen zeigt der Header nur den Stack-Namen. Öffnen Sie die Auswahl, um einen langen Namen vollständig zu lesen.

## Konsistente Platzierung von Aktionen {#consistent-action-placement}

Horizontale Karten- und Zeilensteuerelemente platzieren das Entfernen am vorderen Rand, mit zusätzlichem
Abstand vor regulären Befehlen. Karten-Fußzeilen halten diese regulären Befehle
am hinteren Rand zusammen, und Gruppen brechen auf schmalen Bildschirmen um. Reine Symbol-Steuerelemente
kennzeichnen ihre Aktion und Ressource für unterstützende Technologien.

Überlaufmenüs verwenden die gemeinsame `RowActions`-Komponente: reguläre Befehle zuerst,
destruktive Befehle zuletzt hinter einer Trennlinie. Die Tastaturnavigation folgt dieser
Reihenfolge und Escape kehrt zum Auslöser zurück. Bestätigungsdialoge belassen „Abbrechen“
vor der expliziten destruktiven Bestätigung. Das Neuanordnen von Steuerelementen entfernt niemals
Rollenprüfungen, Eigentumsbeschränkungen, deaktivierte Zustände oder Bestätigungsschritte.

## Einheitliches Tastaturmodell {#one-keyboard-model}

Console nutzt drei Fokusebenen: **Console → Workspace-Bereich → Steuerelement**.
Der sichtbare Fokusring markiert das aktive Steuerelement; die Dateiauswahl ist unabhängig vom
Cursor. Die Befehlspalette verwendet dieselbe autorisierte Navigation wie die Seitenleiste.
Tastaturbefehle rufen die vorhandenen Aktionen auf und bewahren Berechtigungsprüfungen,
Bestätigungsdialoge und deaktivierte Zustände.

| Bereich | Tasten | Aktion |
| --- | --- | --- |
| Console | Strg/Cmd+K | Verfügbare Seite oder Befehl suchen |
| Console | Strg/Cmd+/ | Tastaturübersicht öffnen |
| Bereiche | F6 / Umschalt+F6 | Vorwärts / rückwärts zwischen Navigation, Werkzeugen, Tabellen und Workspaces wechseln |
| Aktuelle Ansicht | `/`, R | Verfügbare Suche fokussieren; aktuelle Ansicht aktualisieren |
| Steuerelemente | Tab / Umschalt+Tab | Zwischen Steuerelementen wechseln; Pfeiltasten bedienen Tabs und Menüs |
| Tabellen | Hoch/Runter, Pos1/Ende, Bild auf/ab | Zeilen durchblättern; Eingabe öffnet, Leertaste wählt aus, Escape kehrt zum Viewport zurück |
| Dateiliste | Tab / Umschalt+Tab | Bereich an seiner Dateiliste betreten; zwischen A/B wechseln, auch auf schmalen Bildschirmen |
| Dateien | Escape | Zwischen der Dateiliste und ihren Steuerelementen wechseln |
| Dateiliste | Umschalt+Hoch/Runter, Leertaste, Strg/Cmd+A | Auswahl erweitern, Datei umschalten, geladene Einträge auswählen |
| Dateien | Eingabe, Links/Rechts, Alt+Links/Rechts | Öffnen, übergeordnetes/ausgewähltes Verzeichnis, Verzeichnisverlauf |
| Dateien | Strg/Cmd+L | Aktuellen Pfad bearbeiten |
| Dateien | F2, F4, F5, Entf | Umbenennen, öffnen/bearbeiten, in den anderen Bereich kopieren, in den Papierkorb verschieben |
| Logs | Pos1 | Zu den neuesten angezeigten Logs springen |
| Topologie | 0, 1 | Graph einpassen, lesbare Skalierung wiederherstellen |

Wenn Sie einen Dateibereich per Tab aus der Seitenleiste, über F6 oder programmatischen Fokus betreten, landet der Fokus auf
dessen Dateiliste, genau wie beim Auswählen einer Zeile mit dem Zeiger. Tab wechselt dann zwischen A/B.
Escape öffnet die Bereichswerkzeuge, in denen die gewohnte Tab-Navigation verfügbar ist; Escape
kehrt zur Liste zurück. Ein Klick auf ein Eingabefeld oder eine Auswahl behält gezielt deren
natives Verhalten bei. F6 wechselt zwischen Workspace-Bereichen, ausgenommen verschachtelte Breadcrumbs.
Es verlässt auch die SSH-Eingabe; in einem Editor-Dialog durchläuft es die Tabs, Werkzeuge
und das Dokument dieses Dialogs, niemals Hintergrundsteuerelemente. Ihre übrigen Tastenkombinationen und Texteingaben bleiben bei dieser Oberfläche;
Console fängt weder getippte Befehle noch Textkompositionen oder bereits verarbeitete Tastenereignisse ab.
Dialoge setzen Hintergrundbefehle aus. Ein beibehaltener, ausgeblendeter Dateien- oder SSH-Workspace
kann keine Tastenkombinationen für eine andere Seite ausführen.

Die Befehlspalette verwendet Prism `CommandPalette`; das gemeinsame Tabellen- und Suchverhalten
stammt von Prism `TableViewport` und `SearchInput`. Neue Console-Abschnitte sollten diese
Primitive und `data-keyboard-region` für sinnvolle Bereiche verwenden. Vorhandene
Such-/Aktualisierungsschaltflächen können `data-console-command` bereitstellen; spezialisierte Workspaces
registrieren Kontextaktionen mit `useConsoleActions`, die nur im sichtbaren Zustand aktiv sind.
Vermeiden Sie das Hinzufügen eines weiteren globalen Keydown-Listeners. Halten Sie den Callback jedes Befehls
mit seinem Zeiger-Steuerelement geteilt und prüfen Sie Berechtigungen an der RPC-Grenze erneut.

## Abhängigkeitsnachweise in der Topologie {#dependency-evidence-in-topology}

Topologie kombiniert gemessenen Prozess-/Container-Status mit konfigurierten Beziehungen.
`OmnitronProject.getTopology` verwendet dieselben Anwendungsdefinitionen, denselben Infrastruktur-Resolver,
dieselbe Umgebungspriorität und dieselben Stack-Vault-Referenzen wie der Launch-Builder.
Schreibgeschützte Diagnosen nutzen erfasste Bootstrap-Metadaten und Konfigurationsdateien;
sie importieren niemals Anwendungs-Bootstraps und kompilieren keinen Anwendungsquellcode. Metadaten
bleiben über Backend-Übergaben hinweg erhalten. Wenn keine erfasste Deklaration verfügbar ist,
werden Datei-/Umgebungsabhängigkeiten dennoch angezeigt und die Abdeckung als unvollständig markiert.
Sie extrahiert Datenbank-, Redis-, S3- und deklarierte Service-Endpunkte sowie `dependsOn`.
Eine separate Graph-Konfiguration ist nicht erforderlich. Geteilte Services erhalten Verbindungen von
jedem Consumer; externe Endpunkte sind separate Knoten mit dem Status **konfiguriert / unbekannt**,
bis unabhängige Laufzeitnachweise vorliegen.
Ein lokaler Loopback-Endpunkt kann einem geteilten Container in einem anderen Projekt auf demselben
Daemon zugeordnet werden, wenn sein Service und veröffentlichter Port genau einen Provider identifizieren.
Entfernte Loopback-Adressen bleiben auf ihrem physischen Knoten; mehrdeutige Treffer bleiben
konfigurierte Endpunkte. Die Systemansicht beschränkt anwendungsspezifische Abdeckungswarnungen auf
die angezeigten Anwendungen, während Projektansichten ihre Stack-Abdeckung beibehalten.

Wählen Sie einen Knoten aus und öffnen Sie **Verbindungen**, um Provider, Consumer und die
Konfigurationsschlüssel zu prüfen, die jede Beziehung herstellen. Pfeile zeigen vom Consumer zum
Provider; Eigentumsverbindungen tragen die Bezeichnung **Bereitgestellt für**. Gestrichelte Abhängigkeitsverbindungen beschreiben
Konfiguration, keinen gemessenen Traffic. Userinfo, URL-Pfade, Abfrageparameter, Hashes
und Zugangsdaten gelangen niemals in diese Topologie-Antwort. Fehlende Definitionen oder
nicht verfügbare Backend-Unterstützung erzeugen eine Meldung über unvollständige Daten statt eines
scheinbar vollständigen leeren Graphen.

Der System-Workspace kombiniert die Anwendungen und Container dieses Daemons mit entfernten
Stack-Beobachtungen über Projekte hinweg; ein Projekt-Workspace grenzt dieses Inventar ein. Dies ist kein Packet-Trace: Beliebige
Verbindungen, die nur innerhalb des Anwendungscodes erstellt werden, werden nicht abgeleitet, und die aktuelle
Konfiguration kann von einem Prozess abweichen, der noch nicht neu gestartet wurde. Ein grüner
Container bestätigt seinen gemeldeten Zustand, nicht die Verbindung jedes Consumers zu ihm.

Die CLI liefert dieselben Nachweise:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Consumer-/Provider-Bahnen lassen Platz für Verbindungen und brechen auf schmalen
Bildschirmen in eine Spalte um. Das Auswählen eines Knotens hebt seine Verbindungen hervor; der Inspektor bietet zudem
eine textuelle Darstellung. Die Control Plane erscheint einmal als System-Workspace,
nicht als leeres Anwendungsprojekt. Die Paketidentität unterscheidet sie von einer Benutzeranwendung,
die zufällig `omnitron` heißt.

## Tech-Stack {#tech-stack}

| Ebene | Auswahl |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 mit `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| UI-Komponenten | `@mui/material` (Emotion), mit ausgewählten Komponenten aus `@omnitron-dev/prism` |
| RPC-Client | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) über HTTP + WebSocket |
| Diagramme | Prism `Chart` / `useChart` (lazy geladene ApexCharts) |
| Graphen | `@xyflow/react` v13 (Topologie, Abhängigkeitsgraphen) |
| State | `zustand`-Stores in `src/stores/` |
| Code-Splitting | Seitenweises `React.lazy()`; xterm wird bei SSH geladen; Prism-Komponenten verwenden explizite Subpaths |

## Dateisystem-Layout {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — unverändert ausgelieferte statische Assets
- `src/`
  - `main.tsx` — Einstiegspunkt
  - `app.tsx` — <App/>-Wurzelkomponente
  - `routes/` — Router-Definition
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Lazy-geladene Console-Abschnitte
  - `components/` — gemeinsame UI-Bausteine
  - `hooks/` — benutzerdefinierte React-Hooks
  - `netron/` — Netron-Client und typisierte Daemon-Service-Bindings
  - `auth/` — Sitzung, effektive Berechtigungen und Seitenzugriff
  - `stores/` — zustand-State-Stores
  - `assets/` — Icons
  - `utils/`
  - `stubs/` — fs/path-Stubs für Node-Builtins, die von Prism eingebunden werden
:::

## Routenübersicht {#route-map}

Die Seitenleiste und die Befehlspalette verwenden dieselben Ziele, Berechtigungen und fünf Aufgabengruppen (**Arbeitsbereich**, **Auslieferung**, **Observability**, **Infrastruktur** und **Administration**). Die Kopfzeile bietet eine beschriftete Schaltfläche **Befehle** (`Ctrl/Cmd+K`) sowie ein Menü **Konto**, das Ihren Benutzernamen und Ihre Rolle, explizite Design-Optionen (**Hell**, **Dunkel**, **Systemdesign verwenden**), **Tastenkombinationen** und **Abmelden** anzeigt. Der Daemon prüft jeden Lesezugriff und jede Aktion, sobald die Console diese aufruft. Nach der Anmeldung öffnen Sie eine Ressource über ihren Arbeitsbereich und ihren öffentlichen Namen. Ungültige oder nicht autorisierte Adressen zeigen einen Hinweis auf Nichtverfügbarkeit mit einem direkten Link zur ersten zugänglichen Startseite an, ohne abgelehnte Abfragen erneut auszuführen; gespeicherte Lesezeichen validieren vor der Navigation die Berechtigungen sowie vorhandene Stacks.

| Bereich | Abschnitte | Beispiel-URLs |
| --- | --- | --- |
| System | Projekte, Nodes, Backups, SSH-Arbeitsbereich, Dateien, Traces, Alarme, Zugriff, Audit, System, Einstellungen und Owner-Wiederherstellung | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Anwendungen und Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Beide | Übersicht, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metriken, Topologie, Container und Dashboard Builder | `/` und `/projects/reports`, `/flows` und `/projects/reports/flows`, `/metrics` und `/projects/reports/metrics?stack=dev` |

Eine lokale Projektanwendung wird im Abschnitt **Anwendungen** ihres Projekts geöffnet. Ein Remote-Deployment öffnet den Stack, der es meldet. Ein eigenständiger Prozess gehört zum Controller und lässt sich über die System-**Übersicht** inspizieren. Die Berechtigung eines Kontos zum Inspizieren eines Prozesses und die Berechtigung zum Starten oder Stoppen werden getrennt geprüft.

## Seiten im Überblick {#page-by-page}

### Übersicht {#dashboard}

Wählen Sie ein Projekt und einen Stack aus, um dessen Anwendungen anzuzeigen, einschließlich derer, die auf einem Remote-Node beobachtet wurden. Im System-Arbeitsbereich umfasst das Inventar die Prozesse dieses Daemons, gruppiert nach registriertem Projekt in einklappbaren Zeilen unter **Nach Projekt** (mit Problemzählern und Online-Summen pro Projekt sowie einer separaten Gruppe **Nicht zugewiesene Prozesse**) und einem Umschalter **Liste**, um jede Anwendung direkt nach Ressourcenverbrauch zu vergleichen. Bei der Rückkehr von einer Anwendungsdetailseite werden Arbeitsbereich, Zeile, Suche/Filter, Ansichtsmodus und eingeklappte Gruppen wiederhergestellt.
Die Zusammenfassung zählt Online-Anwendungen sowie laufende Stacks und summiert die für die Auswahl gemeldete CPU- und Arbeitsspeichernutzung (Resident Memory).

Betrachten Sie **Prozess** und **Zustand** gemeinsam. Eine Anwendung kann online sein, während ihre Zustandsprüfung fehlschlägt. **Zustand unbekannt** bedeutet, dass dem Controller keine Beobachtung vorliegt. Bestätigte Fehler und beeinträchtigte Anwendungen erscheinen zuerst. Verwenden Sie das Suchfeld für Anwendungen (**Anwendungen filtern** – Escape leert das Feld, behält aber den Fokus bei) zusammen mit **Handlungsbedarf**, um die Tabelle einzugrenzen. Gestoppte Anwendungen blenden Platzhalter-Nullwerte für CPU, Arbeitsspeicher, Laufzeit und Neustarts aus; **Ressourcenverteilung** deckt ausschließlich Online-Anwendungen ab. Wenn die URL einen Stack auswählt, der im Projekt nicht mehr existiert, zeigt die Übersicht eine Warnung mit **Alle Stacks anzeigen** an. **Metriken** ist auch direkt über den System-Arbeitsbereich verlinkt. Bei entsprechender Berechtigung öffnet ein lokaler Name die betreffende Anwendung und ein Remote-Name den Stack, der sie gemeldet hat.

Klappen Sie **Ressourcenverteilung** auf, um die sechs größten CPU- oder Speicherwerte in der Auswahl zu vergleichen. Ab Console 0.4.13 teilen sich Titel und Pfeilsymbol eine gemeinsame Schaltfläche. Tastaturnutzer können sie mit Tab fokussieren und mit Enter oder der Leertaste umschalten. Die Skala richtet sich nach dem höchsten Messwert. Die CPU-Auslastung kann 100 % überschreiten, wenn mehrere Kerne genutzt werden. Eine fehlgeschlagene Aktualisierung nennt die Quelle und behält die zuletzt verfügbaren Messwerte bei. Vor dem ersten erfolgreichen Inventar-Abruf zeigt die Console den Fehler an und bietet **Erneut versuchen** an. Das periodische Polling pausiert in einem inaktiven Tab.

### Anwendungsliste & Details {#apps-list--detail}

Öffnen Sie **Anwendungen** in einem Projekt. Jede Zeile identifiziert ein Deployment mit seinem Stack, Prozessstatus, beobachteten Zustand, Instanzen, PID, Laufzeit, CPU und Arbeitsspeicher. Suchen Sie nach dem Anwendungs- oder Stack-Namen oder filtern Sie nach dem Prozessstatus. Durch Zurücksetzen dieser Filter wird das Inventar innerhalb des ausgewählten Stacks wiederhergestellt.

Bei einer lokalen Anwendung zeigt **Übersicht** deren Prozessmesswerte, deklarierte Prozess-Pools, den Watch-Build-Status (**Watch aus**, **Watch unbestätigt**, Build-Versuch gegenüber akzeptierter Generation sowie **Letzte hier erkannte fehlgeschlagene Aktualisierung** nach einer Wiederherstellung) und Zustandsprüfungen an. **Logs** zeigt die Log-Einträge und Level-Filter, öffnet direkt für die ausgewählte Runtime und behält bei der Rückkehr Ihre vorherigen Listenfilter bei. **Metriken** lädt beim Öffnen den Verlauf. Operatoren mit den entsprechenden Berechtigungen können eine gestoppte Anwendung starten, eine laufende Anwendung neu starten oder stoppen oder die Beobachtungen aktualisieren. Ein gemeinsamer tab-interner Schutz für ausstehende Befehle erstreckt sich über **Anwendungen**, die Anwendungsdetails und **Topologie** (er hält eine In-Flight-Sperre pro Handle, sodass gleichzeitige Klicks auf einen Prozess keine doppelten Befehle auslösen können, und erfordert eine neue Start-Generation – nicht allein eine geänderte PID –, um **Neustart** zu bestätigen); Fehler bleiben auf das jeweilige Projekt, den Stack und das Handle begrenzt. Läuft ein Befehl in ein Timeout oder geht seine RPC-Bestätigung verloren, rät die Console dazu, den Prozess vor einem erneuten Versuch zu prüfen, und aktualisiert das Inventar, statt den Fehlschlag als sicher zu melden. Remote-Lebenszyklusaktionen gehören zum jeweiligen Ziel-Stack.

### Stacks {#stacks}

**Stacks** zeigt Karten für den aktuellen Bereich an, einschließlich Runtime-Status, Online- und konfigurierter Anwendungen sowie der Node-Anzahl.

Öffnen Sie einen Stack, um seine Runtime zu inspizieren. Die Zusammenfassung zeigt die Bereitschaft, die Abdeckung (einschließlich `X/Y nodes observed` bei unvollständigem Anwendungsinventar), den Replikationszustand (mit dem Hinweis `Check replication on N node(s)`, wenn ein Node trotz aktueller Warteschlange einen Schweregrad oder einen letzten Fehler meldet) sowie alle beobachteten Fehler- oder Aufbewahrungsprobleme (`Not ready`). **Runtime** listet Anwendungen und Infrastruktur zusammen mit einem Umschalter **Prozessdetails** auf, der die Spalten für PID, Laufzeit und Einzelinstanzen eingeklappt hält, bis sie angefordert werden. **Releases & Verlauf** lädt Startnachweise und aufgezeichnete Ergebnisse erst beim Öffnen nach und fragt den Release-Status nur ab, solange der Tab aktiv ist. **Konfiguration** zeigt die Deklaration und die Infrastrukturrichtlinie. Für Operatoren mit zulässiger Änderungsberechtigung heißt dieser Tab **Konfiguration & Aktionen**. Start, Deployment und Stopp nutzen die regulären Prüf- und Autorisierungspfade.

Ein Stack mit einem bestätigten signierten Stopp bietet Operatoren **Installierte Apps fortsetzen** an. Die Detailseite zeigt die Quittung jedes Ziels, bestätigte Anwendungen und den Fehlergrund. Nach einer teilweisen Wiederherstellung oder einer älteren Quittung öffnet **Neuen Stopp prüfen…** das Inventar für eine erneute Prüfung. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).

**Diagnose** auf einer Stack-Karte oder deren Detailseite öffnet einen On-Demand-Bereitschaftsbericht. Sie ist vom Start getrennt: Sie stellt niemals Dienste bereit, startet keine Apps, führt keine Container-Health-Befehle aus und wendet keine Migrationen an. Die Fortschrittsanzeige erscheint sofort; Ergebnisse enthalten einen Beobachtungszeitpunkt, einzelne Begründungen und nächste Schritte. **Handlungsbedarf** blendet verifizierte Prüfungen aus. Eine fehlgeschlagene Aktualisierung behält den vorherigen Bericht bei und markiert ihn als veraltet.

Der Bericht unterscheidet zwischen **Verifiziert**, **Geplante Änderung**, **Blockiert** und **Nicht verifiziert**. Ein fehlender PostgreSQL-Container kann eine geplante Erstellung sein; ein Name, der einem anderen Stack gehört, oder ein belegter Port ist ein Blocker. Fehlende Images erfordern einen Pull; fehlende benannte Volumes starten leer. Fehlende Bind-Mounts blockieren den Start, anstatt als nutzbares leeres Konfigurationsverzeichnis behandelt zu werden.

Die schreibgeschützte Diagnose verwendet gespeicherte Bootstrap-Deklarationen und die aktuelle statische App-Konfiguration. Fehlende oder geänderte Deklarationen bleiben unverifiziert. Administratoren können **Deklarationen aktualisieren…** verwenden, wodurch vertrauenswürdiger Projektcode explizit in isolierten Prozessen importiert wird, und anschließend die Diagnose wiederholen. Dies ist eine von der Ansicht des Berichts unabhängige Berechtigung.

Die erste Implementierung prüft lokale Docker-Voraussetzungen. Bei Remote-Stacks validiert sie Konfiguration und Platzierung, lässt die Voraussetzungen auf dem Zielhost jedoch ausdrücklich unverifiziert; sie verwendet niemals das Docker dieser Workstation als Nachweis für einen Remote-Node. Verwenden Sie die Node-Diagnose und `omnitron infra inspect project/stack` für die ergänzenden RPC- und Host-Service-Nachweise. Datenbankzugangsdaten, Schema, Migrationen und ein erfolgreicher Anwendungsstart liegen außerhalb dieser Prüfung.

Stack- und Anwendungsverhältnisse bedeuten **laufende / konfigurierte** Stacks bzw. **online / konfigurierte Deployments**. Ein Projekt mit einem laufenden Remote-Stack und einem gestoppten lokalen Stack zeigt `1/2 stacks`, und sechs in beiden Stacks deklarierte Apps zeigen `6/12 apps`. Die Auswahl nur des lokalen Stacks ergibt `0/1` und `0/6`. Die Fußzeile und das Dashboard lesen Stacks und Apps aus derselben Inventarantwort; verspätete Antworten können die Zähler eines anderen Arbeitsbereichs nicht überschreiben. Fehlgeschlagene Beobachtungen behalten ihre Zähler mit einer Veraltet-Markierung bei. Das Arbeitsbereichsmenü zeigt bei inaktiven Projekten die konfigurierte Gesamtanzahl an Stacks an, statt einen unbeobachteten Status als live darzustellen.

Die Release-Karte eines lokalen Stacks kennzeichnet dessen dauerhafte Auswahl mit **Release für nächsten Start**. Öffnen Sie **Release bereitstellen…**, um ein Release zu prüfen. **Release vorbereiten** verifiziert dessen Dateien vor einem Wartungsfenster. Falls die Deklarationen des Kandidaten fehlen oder veraltet sind, kann ein Administrator **Deklarationen aktualisieren…** für dieses Release und diesen Stack wählen. Der Dialog prüft die Zulassung nach der Erfassung erneut. **Stack inspizieren** öffnet das Ziel, wenn dessen laufende Prozesse gestoppt werden müssen.
Nach einem bestätigten Stopp startet **Bereitstellen** den ausgewählten Code. Um doppelte Starts oder versehentliche Wiederholungsversuche während eines laufenden Starts zu verhindern, kombiniert der Release-Deployment-Dialog eine synchrone Dispatch-Ref mit einem tab- und operatorbezogenen `sessionStorage`-Marker (`omnitron.submitted.*`) und zeigt einen laufenden Verstreichzeit-Timer (`role="timer"` mit `aria-live="off"`, wobei unklare Phasen über `aria-valuetext` angekündigt werden). Liefert ein Start `outcome.state === 'unconfirmed'` zurück, erfasst der Dialog eine `DeploymentObservation`, die an den 64-stelligen Hex-Wert `review.digest`, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` und `manifestSha256` gebunden ist, fragt den Stack-Status alle 5 Sekunden ab und bietet **Startstatus prüfen** an, um den laufenden Stack zu verifizieren, ohne den Start erneut zu senden. **Arbeitsverzeichnis verwenden…** erscheint bei gestoppten lokalen Stacks, die Starts aus dem Quellverzeichnis zulassen. Es startet den Stack aus seinem registrierten Verzeichnis und ändert die Auswahl für künftige Neustarts.

Aktivieren Sie unter **Stopp prüfen…** die Option **Infrastruktur behalten**, um nur die Anwendungen zu stoppen. Die Bestätigung lautet dann **Anwendungen stoppen**, und das Inventar kennzeichnet beibehaltene Ressourcen als **Behaltene Container**. Ist die Option deaktiviert, entfernt **Stack stoppen** die aufgeführten **Zu entfernenden Container**, nachdem die Anwendungen beendet wurden. Ein Moduswechsel verwirft die vorherige Prüfung und holt einen neuen Digest ein; die Bestätigung bleibt deaktiviert, solange die Ersatzprüfung lädt, unvollständig ist oder vom Controller nicht unterstützt wird. Ein Betrachter kann dasselbe Inventar einsehen, aber keinen der beiden Stopps ausführen. Beibehaltene Container bleiben in der Runtime-Diagnose sichtbar, selbst wenn der Anwendungsstatus **Gestoppt** lautet. Keiner der beiden Modi löscht das ausgewählte Release, und beide deaktivieren die automatische Anwendungsfortsetzung bis zu einem expliziten Start.

Die ausgewählte ID drückt die Startabsicht aus. Der aktuelle Anwendungszustand sowie etwaige Release-Nachweise des Owners beschreiben die tatsächliche Ausführung. Ein Übertragungsprotokoll oder eine ausgewählte ID allein kann nicht belegen, dass jeder laufende Prozess dieses Release geladen hat. Siehe [Einen lokalen Stack anheften](./releases.md#pin-a-local-stack) für die CLI- und Datenwiederherstellungsgrenzen.

### Logs {#logs}

Der globale Viewer umfasst lokale und replizierte Anwendungs-Logs. Wählen Sie ein genaues Anwendungs-Handle und optional einen registrierten Remote-Node aus. Standardmäßig bleibt das Log des Daemons ausgewählt; die Auswahl von **All Apps** hebt diesen Anwendungsfilter auf.

**Nodes → Diagnostics → Running on this node → Logs** übernimmt sowohl die Anwendung als auch den Registry-Node in `/logs?app=…&node=…`. Dies funktioniert auch für Anwendungen, deren Produktionsprojekt nicht auf dem lokalen Rechner registriert ist. Dieselbe Diagnose zeigt das Health-Urteil und die einzelnen Checks jeder Anwendung getrennt von ihrem Prozessstatus an: Ein laufender Online-Prozess kann dennoch eine fehlerhafte Mail-Queue aufweisen.

Die Diagnose meldet RPC-Transport, Authentifizierung, Heartbeat-Aktualität und Retry-Timing getrennt vom Replikations-Backlog und den Bestätigungen (Acknowledgements). Lesefehler behalten ihre jeweilige Ursache bei, statt als leere Queue oder ungeprüfter Node zu erscheinen. Historische Reparaturen weisen separate Zähler für verifizierte und wiederhergestellte Einträge aus; ein nicht lesbares Abgleichsjournal (Reconciliation Journal) bleibt eine Warnung. Dieselbe Interpretation steht über `omnitron node check <id>` zur Verfügung; siehe [Betriebsdiagnose](./diagnostics.md#rpc-connection-and-replication).

Die Diagnose trennt den Replikationskanal vom optionalen Telemetrie-Relay. Jeder aktualisierte Node stellt seine Relay-Beobachtung bereit: Ein Controller kann einen lokalen Datenbank-Aggregator melden; ein Worker meldet explizit **not applicable** und verweist auf die dauerhafte Replikation. Ein fehlender Endpunkt auf einem älteren Backend bleibt **unavailable**, ebenso wie Authentifizierungs- und Verbindungsfehler. CLI und Console interpretieren denselben Vertrag; fehlende Daten werden niemals als künstlicher fehlerfreier Zustand oder verlustfreie Messung dargestellt.

Der Live-Modus pollt `OmnitronLogs.streamLogs`; Zeitbereiche und ältere Seiten verwenden `queryLogs`. Beide wenden dieselben Node-, Anwendungs-, Level- und Label-Filter an. Die Historien-Paginierung friert sowohl die `from`- als auch die `to`-Grenze ein und liest die Grenzzeile auf jeder Seite erneut ein; verschiebt sich die Historie unter dem Cursor, fordert die Console Sie zur Aktualisierung auf, anstatt Einträge zu überspringen oder zu duplizieren. Beim Zurücksetzen der Filter bleiben die ausgewählten Projekt- und Stack-URL-Parameter erhalten. Anwendung, Node und Nachrichtensuche bleiben sichtbar. **Filters** klappt Labels, Level, Zeitbereiche und den kopierbaren CLI-Befehl aus; der Zähler zeigt aktive erweiterte Filtergruppen auch im eingeklappten Zustand an. Das Einklappen dieses Panels setzt die Abfrage nicht zurück. Auf schmalen Bildschirmen beanspruchen Nachrichten eine eigene Zeile und lassen sich mit Enter, der Leertaste oder einem Zeigegerät erweitern – einschließlich Einträgen ohne strukturierte Metadaten. Text- und Schweregradfarben folgen dem aktiven hellen oder dunklen Theme.
Die Suche findet literalen Nachrichtentext in gespeicherten Datensätzen. Der Level-Filter gleicht jedes ausgewählte Level sowohl in der Live- als auch in der historischen Ansicht exakt ab. Wählen Sie `unknown`, um Nachrichten zu finden, deren Quelle keinen erkennbaren Schweregrad geliefert hat. Für dieselbe Auswahl auf einem Remote-Node verwenden Sie `omnitron logs <app> --node <node> --level unknown`. Ein rangbasierter CLI-Filter wie `--level warn` schließt auch höhere Schweregrade ein. Klappen Sie eine Zeile auf, um ihren Quell-Node sowie strukturierte Metadaten zu prüfen und – sofern eine `traceId` vorhanden ist – direkt zu diesem verteilten Trace in **Traces** zu springen, ohne Ihre Log-Filter zu verlieren.

Die Kopierfunktion stellt `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` für den ausgewählten Anwendungs-/Node-Bereich bereit. Such-, Level- und Zeitfilter sind in diesem Basisbefehl nicht enthalten; `--grep` in der CLI erwartet einen regulären Ausdruck. Verwenden Sie **Clear filters**, um aktive Log-Filter zu löschen, ohne den ausgewählten Workspace zu verlieren.

Administratoren, deren Rolle `OmnitronTelemetry.previewReset` und `OmnitronTelemetry.resetHistory` umfasst, sehen unter **Logs** außerdem **Reset history**. Die Bestätigung nutzt den `ReviewDialog` von Prism mit einer einzugebenden Bestätigungsphrase (`RESET LOGS` oder `RESET BOTH`) und bietet **Check audit record** an, falls die Bestätigungsantwort verloren geht – analog zu [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriken {#metrics}

**Metrics** verwendet Prism-Diagramme für CPU und Resident Memory mit Zeitfenstern von 5 Minuten, 15 Minuten und 1 Stunde. Die Buckets entsprechen Durchschnittswerten über jeweils 10 Sekunden, 30 Sekunden und 1 Minute. Zeitangaben nutzen die lokale Zeitzone des Browsers; Byte-Werte verwenden binäre Einheiten (KiB, MiB, GiB). Die CPU-Auslastung ist nicht auf 100 % begrenzt.

Im System-Workspace fassen die Karten die Prozesse des Controllers zusammen. In einem Projekt zählen sie die Anwendungen in den ausgewählten Stacks und nutzen dabei dasselbe Inventar wie **Applications**. Historien behalten die Identität von Metrik, Anwendung und meldendem Node bei. Remote-Stack-Aliase werden über Stack-Deployments und die Node-Registry aufgelöst; ein übereinstimmender Anwendungsname auf einem anderen Rechner wird nicht einbezogen. Anwendungssummen sind der Standard; Linien für Kindprozesse müssen explizit aktiviert werden (Opt-in) und dürfen nicht zu den Gesamtsummen der übergeordneten Prozesse addiert werden.

- Wählen Sie einen Serien-Chip per Zeigegerät oder Tastatur aus, um ihn ein- oder auszublenden, und vergleichen Sie beschriftete CPU- und Speicherquellen direkt (einschließlich barrierefreier kompakter Messwerte auf mobilen Viewports).
- **Data** öffnet eine per Tastatur scrollbare Tabelle mit dem neuesten Wert, dem Mittelwert, dem Spitzenwert, der Anzahl der Messpunkte und dem Zeitpunkt des letzten Messpunkts. Mittel- und Spitzenwert beziehen sich auf die zurückgegebenen Buckets, nicht auf rohe Extremwerte auf Ereignisebene.
- Fehlende Buckets unterbrechen die Linie. Ein leeres Zeitfenster und eine fehlgeschlagene Abfrage haben unterschiedliche Zustände; fehlgeschlagene Aktualisierungen behalten das vorherige Diagramm mit einer sichtbaren Warnung bei. Die Speicherdiagnose trennt außerdem die absichtliche Archiv-Drosselung bei knappem Speicherplatz (`sampledOut`, in den Statusdetails ohne Warnung angezeigt) von Verlusten durch Pufferüberlauf (`droppedSamples`).
- **Live** steuert das 10-Sekunden-Polling. Eine manuelle Aktualisierung bleibt verfügbar. Beim Ändern des Bereichs (Scope) oder Zeitfensters wird diese Auswahl einmalig geladen, selbst wenn Live pausiert ist.
- Die Log-Erfassung ist explizit daemon-weit. Das optionale Panel **Log store** zeigt kumulierte Zähler für alle Projekte unabhängig vom ausgewählten Zeitfenster an. Sein Store-Scan läuft nur im aufgeklappten Zustand und automatisch höchstens einmal pro Minute.
- Administratoren mit `OmnitronTelemetry.previewReset` und `OmnitronTelemetry.resetHistory` können unter **Metrics** die Option **Reset history** öffnen, um eine Vorschau anzuzeigen und die Metrik-Historie des Controllers zu leeren (`RESET METRICS` oder `RESET BOTH` im `ReviewDialog`), wobei **Check audit record** verfügbar bleibt, falls die Antwort unbekannt ist.

Verwenden Sie den [Dashboard Builder](#dashboard-builder) in einem der beiden Workspaces, um Panels zusammenzustellen. **Metrics** und **Dashboard Builder** teilen sich einen gemeinsamen Historien-Reader, sodass eine Änderung des Zeitbereichs Prozessinventar, Log-Zähler oder Speicherstatus nicht erneut abruft.

### Topologie {#topology}

Die Aktion **Workspace** öffnet den [Ziel-Editor](./topology.md): versionierte Entwürfe, Platzierungsvalidierung, das Panel **Replica capacity** (mit **Add replicas to draft**, wenn für den Stack `capacity` deklariert ist), Verbindungsnachweise und geprüfte Übernahme. Übernommene Ziele sind von der Deployment- und Neustart-Konfiguration getrennt; Runtime-Migrationen werden vom Editor nicht ausgeführt.

`/topology` ist ein Deployment-Diagramm, das aus `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` und `OmnitronInfra.listContainers` erstellt wird. Es zeigt die Maschinen, Anwendungen, bereitgestellten Services und das Gateway des ausgewählten Stacks. Kanten stellen deklarierte Service-Zugehörigkeiten bzw. -Abhängigkeiten dar, keinen beobachteten Netzwerkverkehr. Ein unvollständiger Lesevorgang wird explizit gekennzeichnet.

Der Graph öffnet sich in einem gut lesbaren Maßstab (100 %, wenn eine Karte hineinpasst), anstatt jedes Deployment in das Fenster zu schrumpfen. Kompakte Prism-Karten zeigen Name, Zustand und wichtige Messwerte an; Prozesslisten, Image-Bezeichner und die vollständige Konfiguration verbleiben im Inspektor. Abhängigkeitsgraphen verwenden Consumer-/Provider-Spuren mit einem übersichtlichen Routing-Kanal; auf schmalen Bildschirmen werden sie einspaltig dargestellt. Graphen ohne Abhängigkeitsnachweise nutzen ein kompaktes Raster. Der Connections-Inspektor erläutert den Nachweis für jede Verknüpfung.

Die Symbolleiste bietet Node-Suche, Graph- und Listenansicht, Zoom, Platzierungssperre, Vollbild und Aktualisierung. **Fit graph** zeigt jeden Node an. Klicken Sie auf die Prozentangabe, um zu einem lesbaren Maßstab zurückzukehren. Ziehen Sie die Arbeitsfläche zum Schwenken, nutzen Sie Pinch-to-Zoom oder halten Sie Strg/Command beim Scrollen gedrückt, um zu zoomen. Wenn die Arbeitsfläche den Fokus hat, schwenken die Pfeiltasten, `+` und `-` zoomen, `0` passt den Graphen ein und `1` stellt eine lesbare Ansicht wieder her. Die Minimap besitzt einen Abstand um ihren Viewport und erscheint, sobald die Arbeitsfläche genügend Platz bietet – auch bei geöffnetem Inspektor.

Ziehen Sie eine Karte, um sie neu zu positionieren. Eine fokussierte Karte lässt sich mit den Pfeiltasten bewegen. Halten Sie die Umschalttaste gedrückt, um sie in größeren Schritten zu verschieben. **Lock node positions** verhindert ein versehentliches Verschieben. Platzierungen bleiben in diesem Browser für das ausgewählte Projekt und den ausgewählten Stack über Polling und Neuladen hinweg erhalten. **Arrange nodes** löscht diese Platzierungen und stellt das responsive Layout wieder her. Durch Suchen oder Auswählen eines Nodes wird dieser in einem lesbaren Maßstab in den sichtbaren Bereich gerückt. Das Verschieben einer Karte ändert lediglich ihre Position auf der Karte.

Deklarierte Verknüpfungen verwenden eigene Ports und werden um dazwischenliegende Karten herumgeführt. Gemeinsame Abhängigkeiten nutzen separate Bahnen. Verbindungen zwischen Karten in derselben Spalte nutzen den freien Raum daneben. Breite Arbeitsflächen platzieren Deployment-Gruppen nebeneinander. Schmale Bildschirme stellen eine Spalte dar. Wählen Sie einen Node aus, um seine unmittelbaren Verknüpfungen hervorzuheben, oder wählen Sie **Focus links**, um sie zu isolieren. Öffnen Sie **Connections** für die erfassten Nachweise. Falls eine Karte eine Route verdeckt, bleibt ihre Beziehung in dieser Liste verfügbar.

Durch Auswahl eines Nodes öffnet sich auf breiten Fenstern ein Inspektor neben dem Graphen und auf schmalen Fenstern ein modales Sheet. Prism-Tabs bieten die verfügbaren Ansichten für Übersicht, Verbindungen, Konfiguration, Metriken und Logs. Die CPU-/Speicherhistorie für lokale Apps stammt vom Metrik-Dienst und nicht aus Messpunkten, die beim Öffnen des Drawers künstlich erzeugt werden. Messwerte werden mit dem Polling aktualisiert; ein Wechsel des Scopes hebt die alte Auswahl auf. Unbekannte Host-Kapazität wird nicht als Anzeigeinstrument (Gauge) dargestellt. Lokale Lifecycle-Steuerelemente richten sich nach den Console-Berechtigungen; Remote-Anwendungen werden weiterhin über ihren besitzenden Stack verwaltet.

### Container {#containers}

`/containers` im Omnitron-Workspace zeigt das Docker-Inventar dieses Controllers einschließlich Control-Plane- und nicht zugewiesener Container. In einem Projekt zeigt **All stacks** lokale Container im Besitz dieses Projekts sowie Links zu seinen Remote-Stacks an. Die Auswahl eines lokalen Stacks grenzt die Tabelle auf dessen registrierte Eigentümer-Labels ein. **Local total** zählt die Zeilen in diesem Scope.

Bei Auswahl eines Remote- oder Cluster-Stacks wird schreibgeschützte Infrastruktur gruppiert nach Node angezeigt, mit denselben Beobachtungen wie auf der Stack-Detailseite. Jede verfügbare Zeile zeigt den Service und Container mit seinen gemeldeten Ports, seinem Lifecycle, Health-Status und Setup an. Ein Node kann ein leeres Inventar melden. Ein nicht verfügbares Inventar zeigt seine Abdeckung sowie einen eventuell gemeldeten Grund an. Klappen Sie **Configured services** auf, um Deklarationen zu prüfen, deren Runtime-Zustand noch nicht beobachtet wurde.

Beim direkten Aufruf werden fehlende Stack-Standorte über den gemeinsamen Projekt-Store geladen. Unbekannte Standorte zeigen einen Ladezustand an; fehlgeschlagene Lesevorgänge erläutern den Fehler und bieten Retry an. Die Seite wertet nicht verfügbare Stack-Metadaten niemals als Beleg dafür, dass keine Remote-Stacks existieren. Die Statusleiste steuert die fortlaufende Aktualisierung, und gleichzeitige Leser teilen sich eine Anfrage.

Das Inventar zeigt den beobachteten Status, das Image, den Health-Status, veröffentlichte Ports und den Scope an. **Not reported** belegt keine Funktionsfähigkeit, und **Not ready** prüft die neueste native Container-Probe (`probeIssue`) unabhängig vom aggregierten Docker-Health-Status. Öffnen Sie **Check space**, um Reserven auf Host-Volumes, MinIO-Schreiblimits (mit Schutzmechanismen gegen abgelaufene Snapshots, sodass veraltete Schätzungen nicht wiederverwendet werden können) sowie aktive oder pausierte Storage-Batch-Reservierungen zu prüfen. Sie können Logs direkt aus einer Zeile heraus einsehen. Starten, Stoppen, Entfernen und das Laden von Logs binden jede Mutation an die exakte Docker-ID (`expectedContainerId`) des geprüften Containers, zeigen den Fortschritt am betroffenen Container an, gleichen unbestätigte Antworten über Aktualisierungen hinweg ab und verhindern gleichzeitige doppelte Aktionen, sodass ein veralteter Klick nicht auf einen neu erstellten Container wirken kann. Nach einer Lifecycle-Anfrage aktualisiert die Console das beobachtete Inventar, bevor eine weitere Aktion aktiviert wird. Ein Timeout oder eine getrennte RPC-Verbindung bedeutet, dass die Bestätigung nicht verfügbar ist: Der Vorgang wurde möglicherweise bereits abgeschlossen. Die Console weist auf diese Unsicherheit hin und wiederholt die Mutation niemals automatisch. Schlägt auch die Aktualisierung fehl, behält die Tabelle das letzte Inventar mit einem separaten Lesefehler bei; prüfen Sie den aktuellen Zustand, bevor Sie es erneut versuchen. Andere Fehler behalten ihren gemeldeten Grund bei. Lifecycle-Aktionen unterliegen weiterhin Rollen und Eigentümerschaft. Ein **Read only**-Indikator erläutert Cluster- oder Plattformbeschränkungen; fokussieren Sie ihn, um den Grund einzusehen.

### Deployments {#deployments}

Öffnen Sie **Deployments** im System-Arbeitsbereich, um Übertragungen und protokollierte Starts projektübergreifend anzuzeigen. Wählen Sie ein Projekt oder einen Stack aus, um die Tabelle einzugrenzen. Ein protokollierter Stack mit bekanntem Eigentümer verweist auf den Stack des jeweiligen Projekts. Öffnen Sie **Stacks**, um seinen aktuellen Zustand zu prüfen, **Releases**, um einen Build auszuwählen, oder **Audit** für die vollständige Ereignishistorie.

Die Standardtabelle zeigt den jeweils zuletzt protokollierten Start pro Stack an, einschließlich Quelle, Akteur und Release, sofern protokolliert. Dies beweist nicht, was aktuell läuft. Die separate Legacy-App-Tabelle bewahrt ältere Datensätze auf, deren angeforderte Versionsbezeichnungen und Erfolgsstatus kein Artefakt-Deployment begründet haben. Ihr alter Mutationspfad ist sowohl im RPC als auch in der Console deaktiviert; nutzen Sie für ein Deployment oder die Rückkehr zu einem vorherigen Release den Release-/Stack-Workflow.

Übertragungsbeobachtungen folgen dem ausgewählten Projekt und Stack, einschließlich importierter Konfigurationen. Jede Zeile zeigt den Node, die App, die letzte Phase und die Diagnosemeldung. **Transfer details** zeigt die Operations-ID, den Beobachtungszeitpunkt und eine etwaige Release-ID an. Eine veraltete oder unterbrochene Beobachtung weist darauf hin, dass der Abschluss unbekannt ist. Frühere Controller können nicht zugeordnete Beobachtungen zurückgeben, für die eine separate aufklappbare Liste vorhanden ist. Die Seite fragt nur die für den aktuellen Benutzer zulässigen Ansichten ab. Die CLI stellt dieselben Beobachtungen über `omnitron stack progress` bereit.

### Alerts {#alerts}

Öffnen Sie **Alerts** in der globalen Navigation, um Alerts über alle Arbeitsbereiche hinweg anzuzeigen. Wenn die Statusleiste eine Anzahl auslösender Alerts anzeigt, wählen Sie diese aus, um direkt zu **Active Alerts** unter `/alerts#firing` zu gelangen. Dies funktioniert auch aus einem Projekt-Arbeitsbereich heraus. Der Link in der Statusleiste erfordert die Berechtigung zum Lesen der Alert-Zusammenfassung, der aktiven Alerts und der Regeln.

Desktop- und Tonbenachrichtigungen verwenden die Leseberechtigung für aktive Alerts. Der erste erfolgreiche Lesevorgang erfasst, was bereits auslöst. Nachfolgende Alerts, die mindestens den in **Settings** ausgewählten Schweregrad erreichen, können Sie auf jeder Seite benachrichtigen, einschließlich in einem Hintergrund-Tab. Durch das Entziehen des Zugriffs oder das Abmelden werden ausstehende Lesevorgänge verworfen. Eine neu autorisierte Sitzung beginnt mit ihrer eigenen Liste aktiver Alerts.

Die Liste der aktiven Alerts zeigt bis zu 100 der zuletzt ausgelösten Alerts mit ihrem Schweregrad, ihrer Meldung und dem Auslösezeitpunkt an. Ein bestätigter Alert verbleibt in der Liste, bis er behoben ist. Falls die Alerts vor dem Öffnen des Links behoben wurden, zeigt der Abschnitt an, dass keine aktiven Alerts vorliegen. Das Bestätigen eines Alerts und das Bearbeiten seiner Regel erfordern jeweils die entsprechende Berechtigung; Regelaktualisierungen und -löschungen übergeben ein optimistisches `expectedRevision`, sodass gleichzeitige Bearbeitungen sauber fehlschlagen, anstatt einander stillschweigend zu überschreiben.

Ein einheitlicher Bereich **Notifications** (erstellt mit `NotificationCenter` von Prism) fasst Alert- und Flow-Benachrichtigungen in einem Feed zusammen und synchronisiert private, kontobezogene Lesebestätigungen über Tabs hinweg mittels `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` und dem Push-Ereignis `daemon.inbox_changed`. Überprüfungsdialoge verwenden `ReviewDialog` von Prism, sodass Überschriften und Bestätigungsaktionen beim Scrollen durch lange Bestandslisten sichtbar bleiben.

### Pipelines {#pipelines}

Öffnen Sie **Pipelines**, um Definitionen zu bearbeiten, und **Runs**, um die Schritte eines protokollierten Laufs zu prüfen. Der ausgewählte Arbeitsbereich filtert Definitionen nach ihren aktuellen Zielen und Läufe nach den bei der Zulassung gespeicherten Zielen; Sie können Läufe direkt durchsuchen und den ursprünglichen Automatisierungsnamen jedes Laufs neben seinem Zielbereich einsehen. Eine Definition mit Zielen in mehreren Stacks erscheint in jedem passenden Arbeitsbereich. Ein Legacy-Beleg mit nur einem Projekt erscheint unter **All stacks** für dieses Projekt. Fehlgeschlagene Lesevorgänge auf späteren Seiten behalten die aktuelle `page` in `AdminDataTable` bei, sodass **Previous page** erreichbar bleibt. Verwenden Sie bei einem unterbrochenen Lauf **Inspect remote receipts**, um das Ziel zu prüfen, oder **Continue remaining steps**, um die überprüfte Arbeit fortzusetzen.

### Traces {#traces}

`/traces` ist der systemweit gültige verteilte Trace-Viewer, der von `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` und `OmnitronTraces.getServiceMap` unterstützt wird. Die Navigation über die `traceId` eines Logeintrags öffnet und lädt passende Traces direkt in einer einzigen Abfrage, während der Navigationskontext erhalten bleibt. Die Trace-Liste fragt `queryTraces` alle 15 Sekunden ab (pausiert, solange der Dialog für Trace-Details geöffnet ist; eine manuelle Aktualisierung ist über die Symbolleisten-Schaltfläche oder `R` möglich).

Filtern Sie die Liste aktueller Traces (bis zu 50 passende Traces, mit 10 Zeilen pro Seite über `AdminDataTable` paginiert) nach **Service**, **Operation** und **Min duration (ms)**, oder setzen Sie alle Filter mit einem Klick zurück. Durch Auswählen einer Trace-Zeile öffnet sich ein modaler Dialog **Trace details**, der **`TraceTimeline`** rendert und für jeden Span den Service, die Operation, den relativen Zeitachsenbalken, die Dauer sowie den Status-Chip `ok` / `error` anzeigt. Oberhalb der Liste ist **Service map** standardmäßig hinter seinem Umschalter eingeklappt; im aufgeklappten Zustand führt sie eine eigene 15-Sekunden-Abfrage über `getServiceMap` aus und stellt Quell-zu-Ziel-Aufrufzahlen, durchschnittliche Latenz und Fehlerprozentsatz tabellarisch dar (hervorgehoben, sobald `row.errorRate > 0`).

### Nodes {#nodes}

`/nodes` — Bestandsliste der Flotten-Nodes. Pro Node:
- Status, Hostname, Zeitstempel des letzten Kontakts.
- Betriebszeitbalken (90 Tage in grünen/gelben/roten Segmenten — unterstützt durch `getUptimeBar`).
- Der zuletzt protokollierte Health-Check-Zeitpunkt wird zusammen mit dem Node-Status aktualisiert, unabhängig von der langsameren historischen Aggregation. Ein nicht verfügbarer Verlaufsabruf behält den letzten Nachweis bei und zeigt eine Warnung an.
- SSH-Konnektivitätstest.
- Aktionen pro Node: Drain (Entleeren), Entfernen, Bearbeiten.
- Das Bearbeiten von Host, SSH-Port, Benutzer oder Authentifizierungsmethode eines Nodes löscht jeden eingegebenen SSH-Anmeldedaten-Entwurf und blockiert **Save**, bis für das neue Ziel ausdrücklich ein aufgeführter Schlüssel oder ein Passwort ausgewählt wird; erkannte Schlüssel werden niemals automatisch ausgewählt. Beim Umbenennen eines Nodes bleiben die gespeicherten Anmeldedaten erhalten. Das Ersetzen eines verschlüsselten Schlüssels erfordert entweder eine neue Passphrase oder das explizite Aktivieren der Option zum Entfernen der gespeicherten Passphrase. Bei Verlust des Zugriffs auf die Schlüsselerkennung werden nur die Felder für Schlüssel und Passphrase geleert.
- **Diagnose** meldet die Cluster-Teilnahme, fehlerhafte Node-Anwendungen (wobei veraltete Readiness-Prüfungen ablaufen, statt alte Erfolge als aktuell darzustellen) sowie die von diesem Backend angekündigten Empfänger-Operationen; Filter für fehlerhafte Nodes behalten während der Untersuchung bereichsbezogener Diagnosen den Fokus. Fehlende Teilnahmenachweise eines älteren Daemons werden als unbekannt angezeigt.

In **Nodes → Managed backend updates** wählt ein Administrator den Build und die Server-Reihenfolge aus. **Stage from controller catalog** verteilt eine passende versiegelte Runtime auf jeden Server. Die Vorbereitung gibt sofort einen Link zurück und zeigt den Qualifizierungsfortschritt, einen Live-Timer für die verstrichene Zeit, **Current at preflight**-Chips sowie `preflightSelectionRevision` unter **Owner and rollback details** an. Prüfen Sie für jeden Server den Kandidaten, den Eigentümer und das Rollback-Ziel, bevor Sie **Apply reviewed plan** wählen. Wiederholte oder leere `?rollout=`-URL-Parameter werden mit einem **Latest rollout**-Reset zurückgewiesen; eine `sessionStorage`- und In-Flight-Sperre pro Tab blockiert doppelte Plan-/Apply-Klicks während der Abstimmung, verwirft veraltete oder rückläufige Belege (`discardSuperseded`), bietet die Steuerelemente **Check status** und **Follow request** an und aktualisiert die Node-Tabelle automatisch, sobald ein Rollout einen Endzustand erreicht. Betrachter können den Beleg erneut öffnen, um zu sehen, was abgeschlossen wurde und wo die Ausführung gestoppt hat. Informationen zum Bereitstellen von Artefakten, zu CLI-Befehlen und zur Wiederherstellung finden Sie unter [Flottenübergabe](./backend-handoff.md#upgrade-a-fleet-of-managed-backends).

### Backups {#backups}

Öffnen Sie **Infrastructure → Backups** (`/backups`, Systembereich), um Backup-Abdeckung, Archivdatensätze und Operationsbelege einzusehen, ohne Mutationen auszuführen. Die Seite erfordert mindestens eine der Berechtigungen `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` oder `OmnitronBackups.listOperations`. Sowohl **Backups** (`/backups?tab=archives|operations`) als auch **Settings** (`/settings?tab=sessions|security|notifications`) unterstützen als Lesezeichen speicherbare `?tab=`-URLs, die Vor-/Zurück-Historie des Browsers sowie ein berechtigungsbewusstes Fallback; **Settings** lädt aktive Sitzungen bei Bedarf. Jeder Tab wird beim Öffnen unabhängig geladen, verfügt über eine manuelle Schaltfläche **Refresh** und blendet vorherige Zeilen aus, falls ein Lesevorgang fehlschlägt:

- **Coverage** (`getBackupStatus`): Warnungen zu Zulassungspausen oder unbestätigten Operationen, konfigurierte Zeitpläne (nächster Lauf, Ergebnis des letzten Durchlaufs, Fehler sowie übersprungene und ausgeschlossene Anzahlen), geplante Ausschlüsse und Abdeckung pro Stack.
- **Archives** (`listBackups`): durchsuchbare Tabelle nach Ursprung, Datenbank, Bucket oder Archiv-ID mit UTC-Datum und Größe, die ausdrücklich auf ältere nicht protokollierte Ursprünge und den Umfang des Objektinhalts hinweist.
- **Operations** (`listOperations`): ausstehende und geprüfte Backup-/Wiederherstellungsbelege, einschließlich Operations-IDs und Zuständen vom Typ `Reviewed · outcome still unknown`.

Angezeigte Archivdatensätze und Zeitplannamen stammen aus dem Controller-Index; sie überprüfen weder die Erreichbarkeit des Ziels noch beweisen sie die Wiederherstellungsbereitschaft. Verwenden Sie [`omnitron backup`](./cli.md#backups) für Mutationen und die betriebliche Wiederherstellung.

### Projekte {#projects}

`/projects` ist die systemweit gültige Projekt-Registry, die alle 15 Sekunden aktualisiert wird, solange der Tab sichtbar ist, und vom Arbeitsbereichs-Umschalter in der Kopfzeile gespiegelt wird. Durchsuchen Sie registrierte Projekte nach Namen oder Pfad; jede Karte zeigt den Anzeigenamen und die Registry-Kennung des Projekts, die Anzahl aktiver im Vergleich zu insgesamt registrierten Stacks (unter Trennung primärer und importierter Konfigurationsquellen), den absoluten Verzeichnispfad, aktivierte Stacks sowie das Registrierungsalter an; durch Auswählen der Karte wird der Arbeitsbereich dieses Projekts geöffnet. Bearbeitungen der Registrierung schützen vor veralteten Überprüfungen, wenn sich Projektmetadaten gleichzeitig ändern.

Verfügbare Aktionen richten sich nach den `OmnitronProject`-Berechtigungen:

- **Create project** (`reviewProjectCreation` und `createProject`) — erzeugt das Grundgerüst eines geprüften Starter-Projekts.
- **Add existing project** (`addProject`) — registriert ein vorhandenes Repository-Verzeichnis mit einer Omnitron-Konfiguration (nach vorheriger Vorschau mit `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — bindet Stack-Konfigurationen aus Unterverzeichnissen in das ausgewählte Projekt ein.
- **Project settings** (`updateProject`) — aktualisiert den registrierten Repository-Pfad und listet eingebundene Stack-Konfigurationen auf.
- **Remove registration** (`removeProject`) — hebt die Registrierung des Projekts auf, ohne Dateien oder aufbewahrte Ressourcen auf dem Datenträger zu löschen, und zeigt blockierende Gründe (einschließlich `runningStacks > 0`) an, wenn das Entfernen blockiert ist.

### System {#system}

Öffnen Sie `/system`, um den Host zu untersuchen, auf dem ein Daemon läuft. **Host** wählt den verbundenen Daemon oder einen registrierten Mesh-Knoten aus, sofern Ihre Rolle Remote-Lesezugriffe erlaubt. Der ausgewählte Knoten und der Detail-Tab sind in der URL hinterlegt. Jeder Messwert identifiziert den meldenden Host, den Erfassungszeitpunkt und die Erfassungsdauer. **Live** fragt alle fünf Sekunden ab, solange der Tab sichtbar ist. Pausieren Sie die Aktualisierung, um Werte zu vergleichen, oder nutzen Sie **Refresh system snapshot** für eine einmalige Abfrage.

In Omnitron 0.4.15 öffnet **Inspect storage** die Hardware-Messwerte, wenn der ausgewählte Host einen Fehler meldet. Auf dem Tab **Storage** bleiben Hardware-Zustand und Dateisystemkapazität unabhängig voneinander sichtbar. Sie können sehen, wie viele Spiegel-Mitglieder synchron sind, selbst wenn ein Dateisystem noch reichlich freien Speicherplatz hat. Siehe [Einen degradierten Spiegel diagnostizieren](diagnostics.md#host-storage-health).

Der Controller fragt den ausgewählten Knoten über das authentifizierte Mesh nach dessen eigenem Snapshot. Beide Seiten müssen diesen Lesevorgang unterstützen. Lehnt ein älterer Knoten die Mesh-Anmeldeinformationen ab, nennt die Seite den Knoten und die zu prüfende Berechtigung. Ein Viewer kann einen Knoten auswählen. Die Anmeldeinformationen des Knotens können nur für den jeweils eigenen Host antworten.

CPU-Last, belegter Arbeitsspeicher, der am stärksten ausgelastete Mountpoint und der Netzwerkdurchsatz teilen sich eine kompakte Zusammenfassung. **Overview** umfasst die Uptime von Host und Daemon, den Prozessspeicher, den gemeldeten Build sowie eine ausklappbare Lastanzeige pro Kern. **Storage** listet alle gemeldeten Mountpoints nach Auslastung samt verfügbaren Bytes auf. **Network** listet die gemeldeten externen Schnittstellen mit beiden IP-Familien und der Verbindungsgeschwindigkeit auf. Bei aktualisierten Peers aggregiert die Rate aktive externe Schnittstellen, sobald Messproben vorliegen. Ältere Peers melden ihren ursprünglichen Netzwerkerfassungsbereich.

Ein unvollständiger Snapshot benennt jeden fehlenden Collector samt Grund. Ein nicht erreichbarer Peer behält seine letzte eigene Beobachtung mit einer Warnung bei. Beim Wechsel des Hosts werden die vorherigen Messwerte verworfen. Ein Snapshot, der älter als 15 Sekunden ist, wird als veraltet markiert. Eine Remote-Uhr, die mehr als 15 Sekunden vorgeht, wird gesondert gemeldet. CLI und Agents können denselben Snapshot über `omnitron --json system --node <id>` abrufen.

### Dashboard-Builder {#dashboard-builder}

Öffnen Sie `/dashboard-builder`, wählen Sie ein Dashboard aus und klicken Sie auf **Edit layout**. Über **Add panel** können Sie Anwendungszahlen und Ressourcensummen, gespeicherte CPU- oder Speicherverläufe, Fehler und Neustarts, die Controller-Runtime oder aktive Alerts auswählen. Legen Sie Titel, Breite und optional den exakten Anwendungsnamen fest. Ein Anwendungs-Panel folgt dem ausgewählten Projekt und Stack. Controller-Panels weisen ihren Geltungsbereich explizit aus.

Über die Optionen eines Panels können Sie es bearbeiten, nach vorne oder hinten verschieben (einschließlich direkter Tastaturverschiebung mit Konfliktschutz gegen gleichzeitige Layout-Bearbeitungen) oder entfernen. Diese Aktionen funktionieren vollständig über die Tastatur. Auf schmalen Bildschirmen brechen Karten in eine einzelne Spalte um. Die Aktion **Data** eines Diagramms öffnet die exakten zugrunde liegenden Messwerte. Historische Diagramme verwenden gespeicherte Stichproben mit ihren ursprünglichen Zeitstempeln. Fehlende Stichproben hinterlassen Lücken. Eine nicht verfügbare Quelle oder eine fehlende Berechtigung wird auf dem betroffenen Panel angezeigt. Eine fehlgeschlagene Alert-Anfrage darf nicht in einen Zählwert von null umgewandelt werden.

Wenn **Live** pausiert ist, führt die Auswahl einer anderen Datenquelle oder eines anderen Verlaufsfensters zu einem einmaligen Lesevorgang. **Refresh** fordert eine weitere Abfrage an.

**Dashboard options → Settings** ändert den Namen, das Aktualisierungsintervall und das Verlaufsfenster. **New dashboard** beginnt mit einem leeren Board. **Duplicate** erstellt ein unabhängiges Layout. **Export layout** und **Import layout** übertragen versioniertes JSON zwischen Browsern. Beim Import wird das Layout validiert und ein separates Dashboard angelegt. Layout-Änderungen werden in diesem Browser gespeichert. Falls der Speicher einen Schreibvorgang verweigert, exportieren Sie das Sitzungslayout vor dem Schließen. Das Dokument enthält Panel-Definitionen und Filter. Messwerte und Berechtigungen stammen aus der empfangenden Console.

### Einstellungen {#settings}

`/settings` nutzt vier Prism-Tabs für das angemeldete Konto und browserlokale Alert-Einstellungen:

- **General** – zeigt das aktuelle Kontoprofil (Benutzername, Anzeigename, Rolle, Benutzer-ID) neben der Karte **Backend runtime** (`BackendRuntimeCard`).
- **Security** – Passwortänderung im Self-Service, die clientseitig mit `consolePasswordError` validiert wird, bevor `OmnitronAuth.changePassword` aufgerufen wird.
- **Sessions** – listet aktive Sitzungen aus `OmnitronAuth.getActiveSessions` auf, markiert die `current`-Sitzung, widerruft einzelne nicht-aktuelle Sitzungen über `OmnitronAuth.signOut` und bietet **Revoke All Others**, sobald mehr als eine weitere Sitzung aktiv ist.
- **Notifications** – browserlokale (`localStorage`) Schalter für Desktop-Benachrichtigungen (fordert beim Aktivieren die `Notification`-Berechtigung des Browsers an), akustische Warnungen und den minimalen Schweregrad-Schwellenwert (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Die Designauswahl (**Light**, **Dark**, **Use system theme**) befindet sich im **Account**-Menü der Kopfzeile und nicht in einem eigenen Tab unter Einstellungen.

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

Das Access-Token wird in `sessionStorage` unter dem Schlüssel `omnitron_token` gespeichert (über `SessionTokenStorage` von Prism). Beim Abmelden wird es gelöscht und `OmnitronAuth.signOut({ sessionId })` aufgerufen. Die Methoden `signIn`, `validateToken`, `validateSession`, `refreshSession` und `signOut` deklarieren anonymen Transportzugriff. Sitzungs-IDs bleiben Bearer-Anmeldeinformationen; eine authentifizierte Abmeldung prüft zusätzlich die Eigentümerschaft.

## RBAC in der Benutzeroberfläche {#rbac-in-the-ui}

Die Webanwendung verwendet die drei menschlichen Rollen des Daemons (`viewer`, `operator`, `admin`) über `OmnitronAccess.describe()`. Die Antwort wird aus den aktiven RPC-Dekoratoren und Autorisierungsregeln erzeugt. Im Browser wird keine eigenständige Rollenmatrix gepflegt.

| Bereich | Verhalten |
| --- | --- |
| Navigation und geschützte Seiten | Werden nur angezeigt, wenn die zugrunde liegende Lesemethode gewährt ist (`/audit` erfordert sowohl `OmnitronAudit.available` als auch `OmnitronAudit.list`; projektbezogene `/pipelines` erfordern `OmnitronPipelines.listWorkspace`; `/backups` erfordert eine beliebige Leseberechtigung für `OmnitronBackups`) |
| Steuerelemente und Dialoge für Mutationen | Werden ausgeblendet, wenn die entsprechende RPC-Fähigkeit fehlt |
| Access | Zeigt die Methodenberechtigungen des aktuellen Kontos; Administrator-Steuerelemente für Konten erfordern eigene Berechtigungen |
| SSH-Workspace | Nur für Administratoren, mit Live-Sitzungs- und Eigentümerprüfungen bei jeder Operation |
| Settings | Einstellungen des aktuellen Kontos bzw. der Sitzung und Passwortänderungen |

`useAccess()` und `Can` verarbeiten typisierte `service.method`-Berechtigungen; `AccessBoundary` verwendet den reinen Guard-Auth-Einstieg von Prism. Eine fehlende oder fehlgeschlagene Prüfung gewährt keinerlei Rechte. Der Daemon setzt jede Anfrage unabhängig davon durch. Siehe [Console-Zugriff](./access.md) für Grenzen und Erweiterungspunkte.

## Echtzeit-Ereignisfluss {#real-time-event-flow}

Die Webanwendung verwendet `OmnitronEvents` für Live-Aktualisierungen:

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

Kanäle werden gegen `ALL_EVENT_CHANNELS` validiert (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` usw. – unbekannte Namen liefern `400 Bad Request`), und `unsubscribe()` erwartet keine Argumente, da es das Abonnement des aufrufenden Peers freigibt. Die Console nutzt zwei Transporte für eine gemeinsame Netron-API. Typisierte Aufrufe wie `OmnitronLogs.queryLogs` und `OmnitronNodes.getKernelRollout` verwenden den HTTP-Transport unter `/netron/` (wobei mehrdeutige Transportabbrüche über `isLostRpcAcknowledgement` aus `@omnitron-dev/omnitron/dto/services` von bestätigten Fehlern unterschieden werden). Push-Ereignisse nutzen den WebSocket-Transport unter `/ws`. Der Browser authentifiziert seinen Netron-Peer und abonniert über `OmnitronEvents`.

Die Webanwendung abonniert über einen einzelnen `DaemonWsClient` (`src/netron/ws-client.ts`), der den gemeinsamen Echtzeit-Store speist. Die Statusleiste hält über die gesamte authentifizierte Console hinweg ein Abonnement aufrecht, einschließlich des direkten Einstiegs in Access, Files oder Terminal. Seiten-Abonnements teilen sich dieselbe Verbindung; das Verlassen einer Seite trennt die Statusleiste nicht.

**Live** bedeutet, dass sowohl die Authentifizierung als auch das Ereignis-Abonnement erfolgreich waren. **Polling** bedeutet, dass Push nicht verfügbar ist und begrenztes Polling Aktualisierungen liefert. Wird der letzte Consumer freigegeben, wird der Verbindungszustand sofort zurückgesetzt; eine zuvor verbundene Seite kann keine veraltete Live-Anzeige hinterlassen. Abmeldungen und widerrufene Sitzungen schließen ihre Abonnements. Diese Regeln gelten für jede autorisierte Rolle.

## Build- und Ausführungsmodi {#build--run-modes}

### Entwicklungsmodus {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Der RPC-Client verwendet eine relative `baseUrl`, sodass der Vite-Dev-Server die Anfragen an den Daemon weiterleitet (siehe `vite.config.ts`): `/netron/*` → `http://localhost:9801` (Daemon-HTTP) und `/ws` → der Netron-WebSocket-Transport des Daemons auf `:9802`. Der Daemon muss bereits laufen (`omnitron up`).

Der Dev-Server läuft bewusst auf `9810`, außerhalb von `9800`–`9803`. Früher forderte er `9802` an – den WebSocket-Port des Daemons –, sodass er nicht starten konnte, während der Daemon lief, mit dem er kommunizieren sollte, und sein eigener `/ws`-Proxy auf sich selbst zurückverwies. Melden Sie sich mit demselben Konto an, das Sie auch für den Produktions-Build verwenden – die Migration `001_initial_schema` legt beim ersten Daemon-Start einen einzelnen Benutzer `admin` mit dem Passwort `admin` an, und das Passwort muss vor einer externen Freigabe über Settings → Security geändert werden. Der Start der Console fällt auf Loopback zurück, solange dieser Initialzugang noch aktiv ist. Ein Master verweigert die öffentliche TCP/HTTP/WebSocket-Registrierung, bis die Anmeldeinformationsprüfung bestätigt, dass der Initialzugang nicht mehr akzeptiert wird; eine nicht verfügbare Prüfung verhindert die Veröffentlichung ebenfalls.

### Produktions-Build {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Das kompilierte Bundle landet in `webapp/dist/`. Es wird **nicht** direkt vom Daemon ausgeliefert – `omnitron webapp start` startet einen `omnitron-nginx`-Container, der `dist/` einhängt, über `:9800` bereitstellt und `/netron/*` an den HTTP-Listener des Daemons (`:9801`) sowie `/ws` an dessen WebSocket-Transport (`:9802`) per Reverse-Proxy weiterleitet.

Ein laufender nginx-Container kann dieses Verzeichnis direkt lesen. Für eine Validierung, während die Console regulären Datenverkehr bedient, verwenden Sie den [isolierten Build](#publishing-console-updates) aus dem Wurzelverzeichnis des Omni-Repositorys. Das Ausgabeverzeichnis muss neu sein.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktivieren Sie Backend und Frontend gemeinsam, wenn eine Änderung neue RPC-Dienste hinzufügt. `OmnitronAccess` und `OmnitronTerminal` werden beim Start des Masters registriert; das bloße Kopieren von Browser-Assets kann sie nicht aktivieren. Planen Sie den Daemon-Neustart um überwachte Workloads herum, prüfen Sie die neuen Dienste über die CLI und schalten Sie anschließend die ausgelieferten Assets um. Halten Sie das vorherige Frontend für einen Rollback bereit.

Erfassen Sie vor dem Neustart den Status jeder Anwendung und den Zustand ihrer Kindprozesse, nicht nur die aggregierte Online-Anzahl. Prüfen Sie, ob native ausführbare Dateien weiterhin existieren, ob der installierte Abhängigkeitsgraph auf die vorgesehene Titan-Instanz auflöst und ob die Prüfungen der unveränderlichen Runtime erfolgreich sind. Langlebige Prozesse können gesund bleiben, nachdem ihre Abhängigkeiten auf der Festplatte mit einem Neustart inkompatibel geworden sind.

Bewahren Sie das vorherige Backend, Frontend, die Konfiguration, einen konsistenten Datenbank-Snapshot, Lockfiles sowie die tatsächlichen Abhängigkeitsartefakte auf. Eine Quellcode-Revision oder ein Hash-Manifest allein kann eine nicht archivierte, entwicklungsgelinkte Runtime nicht rekonstruieren. Ersetzen Sie nicht den alten Integritäts-Hash eines Experiments, um neue Abhängigkeiten zuzulassen; registrieren Sie eine eigene Fortsetzung und behalten Sie die bisherigen Ergebnisse bei.

Prüfen Sie nach der Aktivierung die effektiven Berechtigungen mit `omnitron access show`, vergleichen Sie jeden zuvor laufenden Prozess mit dem Ausgangszustand und kontrollieren Sie neben dem Prozessstatus auch die Anwendungsgesundheit. Testen Sie die Ansichten für Admin, Operator und Viewer, den Sitzungswiderruf sowie eine unabhängig verifizierte SSH-Verbindung. Vergewissern Sie sich, dass Vertrauensänderungen und Terminal-Lifecycle-Ereignisse im Audit erscheinen. Entfernen Sie temporäre Testkonten und schließen Sie Test-Shells nach der Überprüfung.

### Webanwendung öffnen {#open-the-webapp}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron webapp build` | Bundle kompilieren (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Container `omnitron-nginx` für statische Dateien und Gateway starten (`-f`/`--force` erstellt ihn neu) |
| `omnitron webapp stop` | nginx-Container stoppen und entfernen |
| `omnitron webapp status` | Melden, ob der Console-Container läuft bzw. gesund ist |
| `omnitron webapp open` | Laufende Webanwendung im Systembrowser öffnen (startet sie bei Bedarf zuerst) |

Alle Console-Lifecycle-Befehle unterstützen `--json` mit einem strukturierten Ergebnis ohne Fortschrittstexte. Eine fehlgeschlagene Folgeaktion nach erfolgreichem Start wird als `outcome: "applied"` gemeldet, anstatt zu suggerieren, die Console sei wieder gestoppt worden. Verwenden Sie `omnitron --json webapp status`, um den beobachteten Container-Zustand zu prüfen; siehe [CLI-Ausgabe und Lifecycle-Ergebnisse](./cli.md#webapp-console-ui).

## Projektumschalter {#project-switcher}

Der Header zeigt den durch die aktuelle URL benannten Workspace an. Nutzen Sie das Workspace-Menü, um ein Projekt erneut aufzurufen. Das Öffnen eines Links zu einem anderen Projekt führt Sie zum Eigentümer der Ressource, auch in einem neuen Tab. Die Zurück-Schaltfläche des Browsers kehrt zur vorherigen Adresse und ihrem Stack-Filter zurück.

## Leere und nicht verfügbare Daten {#empty--error-states}

Ein abgeschlossenes Inventar mit null Einträgen zeigt einen Leerzustand an. Ein anfänglicher Lesefehler zeigt die Fehlermeldung und eine Aktion zum erneuten Versuch an. Wenn eine Aktualisierung nach einem früheren Erfolg fehlschlägt, kennzeichnen Seiten, die die letzte Beobachtung beibehalten, diese als veraltet. Eine Zugriffsverweigerung leert geschützte Messwerte in der betroffenen Ansicht. Eine verspätete Antwort aus der vorherigen Ansicht kann sie nicht erneut füllen. Prüfen Sie den aktuellen Workspace und die Berechtigung, bevor Sie es erneut versuchen.

## Leistungsmerkmale {#performance-characteristics}

- **Code-Splitting** — jede Seite wird mit `React.lazy` geladen.
- **HMR** — Vite + SWC; im Entwicklungsmodus sofort verfügbar.
- **Polling + Push** — Seiten fragen den Daemon in einem Intervall ab und der gemeinsame `zustand`-Realtime-Store wendet gepushte Ereignisse an; es gibt keine TanStack-/React-Query-Cache-Schicht. `usePolledResource` und `usePollingEffect` binden das Polling in `useLayoutEffect` (und aktualisieren Callback-Refs erst nach abgeschlossenen Rendervorgängen), sodass React `<Suspense>` Timer trennt und Hintergrund-Lesevorgänge pausiert, während eine Ansicht pausiert oder ausgeblendet ist, und eingehängte Inventar-Reader während Abfragen in der Layout-Phase verfügbar bleiben.
- **WebSocket** für Abonnenten von `OmnitronEvents` — ein `DaemonWsClient`-Socket pro Tab.

## Eine neue Seite hinzufügen {#adding-a-new-page}

1. Legen Sie die Seite unter `src/pages/` ab und registrieren Sie ihre Lazy-Route in `src/routes/index.tsx`.
2. Deklarieren Sie den System- oder Projekt-Scope der Seite, die erforderlichen RPC-Berechtigungen und die Unterstützung von Stack-Filtern in `src/routes/navigation.tsx`. Die Seitenleiste, die Befehlspalette und der Route-Guard lesen dieselbe Definition. Verwenden Sie für Links zu Ressourcen den gemeinsamen Workspace-URL-Builder.
3. Lesen Sie über den typisierten Netron-Service in `src/netron/client.ts`. Verwenden Sie für Projektdaten das gemeinsame Inventar und für unabhängig aktualisierte Messwerte `usePolledResource` wieder.
4. Testen Sie den Direkteinstieg, Workspace-Wechsel und die am wenigsten privilegierte Rolle, die die Seite nutzen darf.

## Anti-Patterns {#anti-patterns}

- **Secrets in `localStorage` speichern.** Verwenden Sie dort nur das Auth-Token; für echte Secrets ist `OmnitronSecrets` des Daemons der richtige Ort.
- **Polling statt Abonnieren.** Wenn `OmnitronEvents` die Änderung bereits ausgibt, nutzen Sie es — das erspart dem Daemon viele RPC-Roundtrips.
- **`AuthGuard` umgehen.** Jede geschützte Route sollte unter dem `<AuthGuard>`-Wrapper liegen; Ad-hoc-Auth-Prüfungen pro Seite driften auseinander.
- **Den Daemon direkt mit `fetch` aufrufen.** Verwenden Sie die typisierten Service-Proxys aus `src/netron/client.ts` — sie übertragen das Bearer-Token und liefern Ihnen End-to-End-Typen aus den Daemon-DTOs.

## SSH- und Rollenverwaltung {#ssh-and-role-administration}

[SSH-Workspace](./terminal.md) bietet unabhängige Terminal-Tabs, geteilte Ansicht, Suche, Einfüge-Überprüfung sowie einen gemeinsamen CLI-/Backend-Lebenszyklus über Xec. Er wird per Lazy Loading geladen und bleibt nach der ersten Verwendung über Navigationen hinweg eingehängt.

[Zugriff](./access.md) zeigt jeder menschlichen Rolle die Policy des laufenden Daemons an. Administratoren können Konten anlegen, Rollen ändern und Sitzungen widerrufen. Kontoänderungen und ihre Audit-Zeilen werden gemeinsam festgeschrieben; Abfragen des Kontoverzeichnisses geben niemals Passwort-Hashes oder Secrets für den zweiten Faktor zurück.

## Kompakte Navigation und Scrollen {#compact-navigation-and-scrolling}

Console-Seiten verwenden eine einzelne Breadcrumb-Leiste zur Orientierung und Navigation. Eine ausgeblendete Überschrift der ersten Ebene und der Titel des Browser-Tabs behalten den Seitennamen für die Barrierefreiheit bei. Übergeordnete Breadcrumbs nutzen clientseitiges Routing, sodass beim Navigieren zwischen Bereichen eingehängte Workspaces und ihre SSH-Sitzungen erhalten bleiben. Seitenaktionen bleiben neben der Breadcrumb-Leiste; Inhaltsüberschriften kennzeichnen weiterhin Karten und Unterabschnitte.

Der aktive Eintrag in der Seitenleiste kennzeichnet den Bereich, dem die geöffnete Ressource gehört. Übergeordnete Breadcrumbs verlinken auf Inventare, die der Operator lesen kann. Die Zurück-Schaltfläche des Browsers stellt die verweisende Seite mit ihrem ursprünglichen Workspace und Filter wieder her.

Die Anwendungshülle füllt den verfügbaren Viewport aus. Ihr Header, ihre Navigation und ihre Statusleiste bleiben innerhalb des Fensters, während gewöhnliche Seiten im Hauptbereich scrollen. SSH-Bereiche und die Topologie-Zeichenfläche verwalten ihr eigenes internes Scrollen. Die Statusleiste blendet auf schmalen Bildschirmen schrittweise sekundäre Details aus, behält jedoch Verbindungs- und Anwendungsstatus bei. Prism-Theme-Tokens liefern die Farben für Terminal-Hintergrund, Text, Cursor und Auswahl.


### Rückmeldung für Operationen {#feedback-for-operations}

Von Benutzern ausgelöste Vorgänge reagieren sofort an ihrem Aktionspunkt. Das gemeinsame `OperationStatus` der Console zeigt den Operationsnamen, den relevanten Kontext und die verstrichene Wartezeit an; MUI-Loading-Buttons verhindern wiederholte Übermittlungen. Nach zehn Sekunden weist der Status ausdrücklich darauf hin, dass noch auf eine Bestätigung gewartet wird. Dies sind Warteanzeigen, keine Fortschrittsschätzungen. Screenreader erhalten den Operationsstatus ohne sekündliche Sprachansage; Einstellungen für reduzierte Bewegung werden respektiert.

SSH-Verbindung/-Schließung, das Öffnen und Speichern von Dateien, Übertragungssteuerungen, Konto- und Rollenänderungen, Stack-Importe, Topologie-Lesevorgänge/-Pläne/-Änderungen, das Speichern von Automatisierungsdefinitionen, Release-Bereinigung und manuelle Node-Aktualisierung nutzen diese Rückmeldung. Fehler verbleiben in dem Dialog oder Workspace, in dem die Operation angefordert wurde. Mutationen werden nicht automatisch wiederholt. Ein Request-Timeout darf nicht als Beleg dafür dargestellt werden, dass die Remote-Operation fehlgeschlagen ist oder abgebrochen wurde.

Während einer Hintergrundaktualisierung kann die aktuelle autorisierte Ansicht den letzten erfolgreichen Messwert beibehalten. Eine explizite Aktualisierung zeigt ihren eigenen Wartezustand an. Übertragungen behalten den Byte-/Dateifortschritt vom Daemon bei; ein Upload, der auf die Veröffentlichung wartet, impliziert nicht allein deshalb einen Abschluss, weil alle Bytes übertragen wurden.

Der Designvertrag für jede neue Aktion ist derselbe: sofortige Bestätigung der Entgegennahme, ein wahrheitsgemäßer Wartezustand, ein bestätigtes Ergebnis oder ein handlungsleitender Fehler sowie Details auf Abruf. Halten Sie die primäre Rückmeldung neben dem auslösenden Steuerelement; vermeiden Sie doppelte Banner und Dialoge. Ein unbekannter Abschluss ist ein eigenständiger Zustand, niemals ein Erfolg oder ein erfundener Prozentwert. Tastaturfokus und barrierefreie Statusankündigungen sind Teil der Aktion, kein zusätzlicher Interaktionsmodus.

CLI und Agenten müssen dieselben Ergebniskategorien und Diagnose-IDs wie die Console erhalten. In HTTP-RPC unterscheiden stabile numerische Fehler zwischen verweigertem Zugriff (403), verlorener Identität (401), Konflikten (409) und nicht verfügbarer Autorität (503). Weder ein Spinner noch eine englische Fehlermeldung ist ein Automatisierungsvertrag.

### Ein erweitertes Log-Ereignis lesen {#reading-an-expanded-log-event}

Ein erweitertes Ereignis setzt die ausgewählte Zeile auf einer gemeinsamen Fläche fort, mit einem schmalen Level-Akzent und ausgerichtetem Kontext, getrennt durch dünne Trennlinien. Mehrzeilige Nachrichten behalten Zeilenumbrüche bei und lange Tokens werden innerhalb des Viewports umgebrochen. In schmalen Fenstern wandert die Nachricht unter ihre Zeit-, Anwendungs- und Level-Angaben, und Metadatenfelder werden gestapelt.

**Enter** oder **Leertaste** auf der Zeile erweitert sie. **Escape** klappt das Ereignis ein und setzt den Fokus auf das Ausklappelement zurück. Anwendungsfelder, Ereignis- und Erfassungszeiten, Quell-Stream, Trace und Labels bleiben lesbar, ohne eine JSON-Karte öffnen zu müssen. **Raw event** legt den vollständigen Originaldatensatz offen, einschließlich Erfassungssequenz und Empfangsmetadaten. **Copy JSON** kopiert diesen Datensatz und meldet Fehler beim Zugriff auf die Zwischenablage mit einem Fallback aus auswählbarem Text.

### Tabellen, Filter und Overlays {#tables-filters-and-overlays}

Die gemeinsamen Prism-Komponenten `Table` und `AdminDataTable` fassen horizontales Scrollen innerhalb von `TableViewport` zusammen. Fokussieren Sie einen benannten Tabellenbereich, um mit der Tastatur zu scrollen; Zeilen mit `onRowClick` akzeptieren ebenfalls Enter und Leertaste, ohne verschachtelte Links oder Buttons abzufangen. Die Paginierung bleibt außerhalb der scrollenden Zeilen und ordnet sich neu an, wenn ihr Container schmal ist. `maxHeight` begrenzt die Zeilen, nicht die Paginierung. Die Console gibt breiten operativen Tabellen eine lesbare Mindestbreite, statt ihre Spalten in das Fenster zu quetschen.

Audit ist ein nur für Administratoren zugänglicher Verlauf von Control-Plane-Aktionen über Projekte hinweg; die Workspace-Auswahl schränkt ihn nicht ein. Ressourcen-, Aktions- und Akteursfilter sind explizit. Jede Zeile zeigt einen kompakten Zeitstempel, eine Aktion, ein Ergebnis und einen Akteur. Erweitern Sie sie per Klick, Enter oder Leertaste, um die genaue Zeit, Ressource, Herkunft und strukturierte Details über denselben Feld-Renderer wie bei Anwendungs-Logs zu lesen. Escape klappt die Details wieder ein. Lange Bezeichner werden innerhalb der Zeile umgebrochen.

Akteurs-Badges bewahren die Unterscheidung zwischen **Local client** (`omnitron-local`, CLI oder MCP, zugelassen über den privaten Unix-Socket), **System** (eigene Aktion des Daemons), **Service** (ein anderer Control-Plane-Principal) und **User** (ein Console-Konto). Die vollständige gespeicherte Identität bleibt in den Details verfügbar; ein Badge erfindet keinen Benutzernamen und führt keine unterschiedlichen Principals zusammen.

**Load older** friert die sichtbare Seite ein und folgt der ID des letzten Eintrags. Der Server sortiert Gleichstände bei Zeitstempeln nach ID und vergleicht Zeitstempel innerhalb von PostgreSQL, sodass die geringere Zeitstempelpräzision von JavaScript keine Datensätze überspringen kann. **Resume** oder **Refresh** kehrt zur neuesten Seite zurück. Ein gelöschter Cursor erfordert eine Aktualisierung; ein nicht verfügbarer Verlauf wird nicht als leerer, gesunder Pfad dargestellt. Strukturierte Details sind begrenzt und Zugangsdaten werden sowohl beim Schreiben als auch beim Lesen geschwärzt, einschließlich verschachtelter Arrays aus älteren Datensätzen. Historische `[object]`-Platzhalter können Informationen, die nie gespeichert wurden, nicht wiederherstellen.

Access verwendet ein kompaktes Kontoaktionsmenü, eine einklappbare Rollenreferenz und eine löschbare Berechtigungssuche mit einem expliziten Zustand für fehlende Treffer. Berechtigungen stammen weiterhin vom Daemon; die visuelle Neuanordnung ändert die Policy nicht.

Formulare und Menüs erben die MUI-Überschreibungen von Prism. Dialoge füllen kleine Viewports mittels `100dvh` aus; ihr Inhalt scrollt, während Aktionsbuttons erreichbar bleiben. Lange Menübezeichnungen werden umgebrochen, Formularpaare werden in kleinen Fenstern gestapelt, und sekundäre Kontoaktionen geben den Tastaturfokus beim Schließen an ihren Auslöser zurück. Öffnen Sie einen Bestätigungsdialog, um eine Operation zu prüfen; das bloße Öffnen eines Menüs oder Formulars führt sie nicht aus.

Die Workspace-Auswahl verwendet dasselbe MUI-Menü und dieselben Prism-Abstände wie Zeilenaktionen, Select-Steuerelemente und Kontextmenüs. Menügruppen haben symmetrische Trennlinienabstände, und das Menü scrollt innerhalb des Viewports als ein einziger Tastaturbereich. Pfeiltasten bewegen sich zwischen Einträgen; Pos1/Ende erreichen die jeweiligen Enden. **Add project** öffnet das bestehende Registrierungsformular und wird nur mit `OmnitronProject.addProject` angeboten; das Öffnen des Formulars registriert noch nichts.

Führen Sie alle Console-Tests mit `pnpm --dir apps/omnitron/webapp test` aus. Dieser Befehl umfasst sowohl `test/webapp` als auch kolokierte `webapp/src`-Tests unter Verwendung derselben Aliase wie die Paket-Suite, einschließlich realer Verbindungspunkte von Topologie-Nodes.

Die Console übergibt das gemeinsame `omnitronTheme` von Prism an `PrismProvider`. Das Theme liefert die hellen und dunklen Oberflächen, die Komponentengeometrie und die Interaktionszustände.

## Automatisierungs-Workspace {#automation-workspace}

Administratoren verwenden **Pipelines**, um Task-Abhängigkeiten zu bearbeiten, Ausführungsziele auszuwählen und vor dem Start eines Laufs eine exakte Definition zu prüfen. Öffnen Sie einen aufgezeichneten Lauf, um seine Schritte und Ausgaben zu inspizieren. [Pipeline-Ausführung und -Wiederherstellung](./automation.md)

**Flows** verbindet Quellen, Entscheidungen und Ausgaben. Ein Administrator kann ein Beispielereignis testen und eine vorgeschlagene Wirkung prüfen, bevor er den Graphen im ausgewählten Workspace aktiviert. [Einen Event-Flow erstellen](./flows.md)

**Agent Studio** verbindet einen Operator über lokale Abo-Konnektoren mit einem Team. Im System-Workspace kann ein Interview eine Projektvorlage empfehlen. In einem Projekt-Workspace gehört die Konversation zu diesem Projekt und kann auf einen Stack beschränkt werden. Entwürfe, Anhänge und ausstehende Sendevorgänge bleiben auf ihre ursprüngliche Konversation isoliert, und doppelte Abfrageziel-IDs werden abgelehnt. Der Operator prüft den Vorschlag. Dateierstellung und Deployment nutzen die Berechtigungen und den Prüfprozess ihrer jeweiligen Services. [Agent Studio ausprobieren](./studio.md#try-agent-studio)

## Watch-Konfiguration {#watch-configuration}

Beim erneuten Aktivieren von Watch wird die zuletzt vom Daemon akzeptierte Boot- oder Reload-Konfiguration verwendet, einschließlich einer aus einem registrierten Projekt ausgewählten Konfiguration. Es wird keine unbeteiligte Konfiguration aus dem Arbeitsverzeichnis des Aufrufers neu ermittelt. Build-Watcher für registrierte Anwendungen erscheinen im selben Watch-Status wie klassische Datei-Watcher.

Definitionslesevorgänge, initiale Builds und Watch-Rebuilds lösen Compiler-Quelllabels und Diagnosen relativ zum Quelleinstieg auf. Sie hängen nicht vom Arbeitsverzeichnis des Controller-Prozesses ab. Der Quellcode von Workspace-Paketen wird unter derselben Auflösungsrichtlinie kompiliert; installierte Pakete behalten ihre Runtime-Abhängigkeitsidentität bei.


## Datei-Arbeitsbereich {#file-workspace}

[Dateien](./files.md) bietet zwei unabhängige Node-Speicherorte mit Tabs, versionsgeprüfte Textbearbeitung und dauerhafte Node-übergreifende Kopien. Prism-Tabs und Tabellen-Viewports teilen sich die Console-Shell; CodeMirror wird erst geladen, wenn ein Dokument geöffnet wird. Schmale Fenster behalten beide Bereiche hinter einem A/B-Umschalter bei. Der Standardexport ist `/`, begrenzt durch die Administrator-Autorisierung und das OS-Konto des Daemons; die Node-Konfiguration kann Stammverzeichnisse einschränken, sie schreibgeschützt machen oder den Zugriff deaktivieren. Die Auswahl eines Verzeichnisses stellt explizite Archivdatei- sowie Pack-and-Restore-Modi bereit, wobei die Formate auf den gewählten Nodes geprüft werden. Der Übertragungsfortschritt unterscheidet zwischen Snapshots, Kodierung, Netzwerk-Bytes, Wiederherstellung und unvollständiger Veröffentlichung; bei Bereinigungsfehlern bleibt eine eigene Wiederholungsaktion verfügbar.


## Gemeinsame API-Verträge {#shared-api-contracts}

Console und CLI teilen sich die von `@omnitron-dev/omnitron/dto/services` exportierten Wire-Verträge. Backup-Abdeckung, Audit-Abfragen, Node-Zustand, Rollout-Fortschritt und Release-Build-Fortschritt sind in der gemeinsamen DTO-Schicht deklariert; die Daemon-Implementierungen nutzen dieselben Definitionen. Bestehende Service-Typexporte bleiben aus Kompatibilitätsgründen verfügbar. Das Typechecking der Console lädt keine Daemon-, Datenbank- oder Service-Implementierungen, und ein Compiler-Graph-Regressionstest erzwingt diese Abgrenzung.

## Console-Updates veröffentlichen {#publishing-console-updates}

In einem Quellcode-Checkout führt `pnpm --filter @omnitron/console build` vor der Veröffentlichung ein Typechecking und einen Build in ein temporäres Verzeichnis durch. `omnitron webapp build` nutzt denselben Pfad. Dabei leert Vite niemals das Verzeichnis, das von nginx ausgeliefert wird.

Gehashte Assets werden aufgenommen, bevor das neue HTML atomar ersetzt wird, während das gemountete Verzeichnis an Ort und Stelle bleibt. Bestehende URLs können ihre Bytes nicht ändern. Der Publisher bewahrt mindestens drei Generationen und eine siebentägige Schonfrist auf; die Bereinigung entfernt nur Dateien, die in seinem Publikations-Ledger verzeichnet sind und deren Bytes unverändert sind. Unbeteiligte Dateien werden niemals entfernt. Das Ledger und ein exklusiver Writer-Lock liegen neben `dist`, außerhalb des Web-Roots. Ein abgebrochener Publisher hinterlässt einen Lock mit seiner PID zur Inspektion; stellen Sie sicher, dass der Prozess beendet ist, bevor Sie ihn entfernen.

Der Runtime-Freezer lehnt ein Paket ab, das ein `webapp`-Verzeichnis ohne `webapp/dist/index.html` enthält. Binden Sie die vollständige vorab gebaute Console vor dem Einfrieren ein; ein bewusst Headless-Paket lässt `webapp` vollständig weg. Verändern Sie niemals eine versiegelte Runtime, um fehlende Assets hinzuzufügen: Bereiten Sie ein vollständiges Artefakt vor, verifizieren Sie es, aktivieren Sie es anschließend über den [Backend-Handoff](./backend-handoff.md)-Workflow und gleichen Sie den Console-Container mit `omnitron webapp start` ab.

Nur erfolgreiche Asset-Antworten werden zwischengespeichert: inhaltsgehashte URLs sind unveränderlich; ungehashte Assets erfordern nach einer Stunde eine Revalidierung. Fehlgeschlagene Antworten, einschließlich fehlender Chunks (404), verwenden `Cache-Control: no-store`. Dies verhindert, dass eine vorübergehend fehlende Datei einen Browser nach der Wiederherstellung auf einer fehlgeschlagenen Route festhält. Browser, die solche Fehler aus älteren Versionen zwischengespeichert haben, erfordern möglicherweise ein erzwungenes Neuladen.

Ein geöffneter Tab behält seinen geladenen Build bei. Die Console vergleicht ihre Build-ID über den [Prism-Update-Monitor](../frontend/prism/components.md#update-notices) mit der Version in `/console-version.json`. Zwei Hinweise bieten aus unterschiedlichen Gründen **Neu laden** an.

- **Console-Update verfügbar.** Der Server hat eine andere Build-ID gemeldet.
- **Diese Seite konnte nicht geladen werden.** Eine Ressource konnte nicht geladen werden. Prüfen Sie die Verbindung, bevor Sie davon ausgehen, dass ein neuer Build verfügbar ist.

Eine fehlgeschlagene Route belässt geöffnete Editoren und Terminals eingehängt. Speichern Sie Ihren Entwurf und prüfen Sie ausstehende Vorgänge, bevor Sie **Neu laden** wählen. Der Schutz vor ungespeicherten Änderungen des Datei-Editors greift auch bei einem expliziten Neuladen. Die Console aktualisiert die Seite nicht automatisch und wiederholt keinen Befehl.

Verwenden Sie im Omni-Quellstammverzeichnis `pnpm exec xec build-console --out-dir` mit einem neuen Zielverzeichnis, um einen Kandidaten zu prüfen, zu bündeln und zu stempeln. Um aus einem geprüften Checkout zu veröffentlichen, führen Sie den folgenden Befehl aus. Er baut erneut und aktualisiert `webapp/dist` dieses Checkouts.

```bash
pnpm exec xec build-console
```

Bewahren Sie den vorherigen geprüften Checkout, den Lock und die Assets für eine Wiederherstellung auf. Ein reines Console-Update startet weder den Daemon noch Anwendungen oder Experiment-Worker neu. Die Aktualisierung von Backend-Code bleibt ein separater [Daemon-Wartungsvorgang](./daemon.md#updating-a-source-runtime).

Console konfiguriert die von Prism verwendete Chart-Engine mit den Linien-/Flächen- und Balken-Renderern, Legenden, Tastaturinteraktion, Symbolleiste, Exporten und Annotationen. Andere Prism-Konsumenten behalten ihre Standard-Engine bei. Fügen Sie weitere Chart-Importe in `src/charts.ts` der Console hinzu, wenn Sie einen weiteren Chart-Typ einführen. MUI/Emotion-Chunks bewahren die Initialisierungsreihenfolge des Quellcodes; testen Sie die gebaute App nach Änderungen an den Chunking-Regeln in einem Browser und verlassen Sie sich nicht nur auf einen erfolgreichen Exit-Code des Bundlers.

Die Publisher-Regressionstest-Suite umfasst unterbrochene HTML-Ersetzungen, bestehende Assets geöffneter Tabs, Konflikte unveränderlicher URLs und begrenzte Aufbewahrung. Führen Sie sie mit `pnpm --filter @omnitron-dev/omnitron test:console-publication` aus.

### Historische Abdeckung in der Node-Diagnose {#historical-coverage-in-node-diagnostics}

Die Replikationsanzeige trennt eine fehlerfreie aktuelle Warteschlange von der Abdeckung vor Einführung dauerhafter Empfangsbestätigungen. Klappen Sie **Verlauf vor Empfangsbestätigungen · Abdeckung und Lücken** für jeden auditierten Quellbereich, geprüfte/erwartete Zeilen, vorhandene und wiederhergestellte Datensätze, Verifizierungszeitpunkt, beibehaltene Präzision und nicht verfügbare frühere Historie auf. Dies nutzt dieselben Nachweise wie `omnitron node check`; siehe das [Wiederherstellungsverfahren](./cluster.md#history-before-delivery-receipts).

Wenn eine geprüfte Wiederherstellung eine bekannte Lücke schließt, zeigt die Detailansicht deren Erklärung, den Verifizierungszeitpunkt und die separate Nachweisquelle an. Das ursprüngliche Audit bleibt verfügbar; eine ungelöste Warnung wird durch eine erfolgreiche aktuelle Warteschlangenanzeige nicht gelöscht.


### Live-Log-Tail und vollständiger Verlauf {#live-log-tail-and-complete-history}

Die Anwendungskarte startet mit bis zu 200 Log-Einträgen. Mit einem Cursor fragt der Live-Tail im Zwei-Sekunden-Intervall mit einem begrenzten Fenster von bis zu 50 passenden Ereignissen pro Abfrage ab und hält bis zu 2.000 Zeilen im Browser vor. Ein gefülltes Fenster wird explizit markiert: Ein Burst kann das übersteigen, was der Tail anzeigt. Verwenden Sie einen historischen Zeitraum und Paginierung für den vollständigen gespeicherten Datenbankbestand, einschließlich verspätet eintreffender Ereignisse mit früheren Quell-Zeitstempeln. Die Indikatoren für Capture/Journal und Datenbankbestätigung beschreiben die dauerhafte Speicherung unabhängig von dieser begrenzten Anzeige. Ein fehlerfreier Ingestion-Indikator bedeutet nicht, dass jede gespeicherte Zeile aktuell auf dem Bildschirm sichtbar ist.


### Releases und aktuelle Deployments {#releases-and-current-deployments}

Die Ansicht **Deployment-Status** unter „Releases“ und in den Stack-Details kombiniert das bestehende Projektinventar mit dem Deployment-Verlauf. Sie zeigt für jeden Stack die tatsächliche Anzahl laufender/konfigurierter Anwendungen sowie die Erreichbarkeit der Nodes an. Das zuletzt aufgezeichnete Deployment wird separat datiert und verlinkt. Die Anzahl der im Controller gespeicherten Artefakte richtet sich nach dem ausgewählten Projektfilter. Das Bauen eines Artefakts startet keinen Stack. Administratoren können **Releases → Bereinigen** öffnen, um eine projektbezogene oder systemweite Bereinigung (unter Schutz aktiver Stack-Auswahlen) in der Vorschau zu prüfen und die Löschung mit dem geprüften SHA-256-Digest `review` der Vorschau zu bestätigen.

**Verlauf: test** ist ein neutrales historisches Label. **Git: kein Remote-Branch** beschreibt eine Beobachtung der Versionskontrolle zum Build-Zeitpunkt, kein lokales Deployment. Prozesse, die ihr aktuelles Release nicht attestieren, zeigen **Aktuelles Release nicht gemeldet** an. Fehlgeschlagene Lesevorgänge und nicht erreichbare Nodes bleiben unbekannt. Inventaraktualisierungen nutzen den gemeinsamen Workspace-Store wieder; ein Projektwechsel verwirft verspätete Antworten aus dem alten Workspace.

Verifizierte Startnachweise erscheinen getrennt vom Deployment-Verlauf, mit Abdeckung pro Node und konkreten Gründen für fehlende oder widersprüchliche Nachweise. **Installierte Dateien inspizieren** startet einen expliziten schreibgeschützten Vergleich mit aufbewahrten Archiven. Die Aktion zeigt den Fortschritt an und hält ihr mit Zeitstempel versehenes Ergebnis getrennt von der Startidentität: Geänderte installierte Dateien, mehrdeutige Basis-Releases und nicht unterstützte Node-Backends werden nicht zu einem verifizierten laufenden Release. Übereinstimmende Einstiegspunkte werden als Teilprüfungen gekennzeichnet, nicht als vollständige Installationsintegrität.

`omnitron release status <project>` verwendet dasselbe Lesemodell; fügen Sie `--inspect-installed` für denselben On-Demand-Festplattenvergleich hinzu. Siehe [Releases und Verifizierung](./releases.md#understand-what-is-built-and-what-is-running) für die Nachweisgrenzen, JSON und Exit-Codes.

## Siehe auch {#see-also}

- [CLI](./cli.md) — dieselbe Bedienoberfläche vom Terminal aus
- [Services-Referenz](./services-reference.md) — jeder RPC, den die Webapp nutzt
- [Architektur](./architecture.md) — wo die Webapp angesiedelt ist
- [Prism](../frontend/prism/index.md) — stellt den von der Webapp verwendeten RPC-Client `@omnitron-dev/prism/netron` sowie ausgewählte UI-Komponenten bereit (der Großteil der UI basiert auf MUI)
- [netron-browser](../frontend/netron/browser.md) — der zugrunde liegende Browser-RPC-Transport, auf dem der Netron-Client von Prism aufbaut
