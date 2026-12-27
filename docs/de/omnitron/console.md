---
sidebar_position: 11
id: "de/omnitron/console"
slug: "/de/docs/omnitron/console"
title: "Webkonsole"
description: "Finden Sie die richtige Anwendung, werten Sie Readiness und Metriken gemeinsam aus und vergleichen Sie eine Console-Ansicht mit einer schreibgeschützten CLI-Prüfung."
locale: "de"
canonicalId: "omnitron/console"
canonicalSha256: "a61177c13680448f"
---

# Webkonsole {#web-console}

Console hilft Ihnen, zwei verschiedene Fragen zu beantworten. **Ist der Prozess online?**
Prüfen Sie dessen Instanz und Generation. **Kann er Traffic verarbeiten?** Untersuchen Sie die
Readiness-Prüfungen der Anwendung und deren aktuellste Beobachtung.

Führen Sie auf einer von Ihnen betriebenen Installation zuerst `omnitron webapp status` aus. Wenn
Console läuft, öffnen Sie die URL aus diesem Bericht und melden Sie sich an. Die Kurzform
`omnitron webapp open` kann auch eine temporäre Console starten, falls sie gestoppt ist.
Verwenden Sie den Status-Befehl für eine schreibgeschützte Prüfung.

Dieser Leitfaden orientiert sich an der [0.4.39 Console](https://github.com/omnitron-dev/omni/tree/v0.4.39/apps/omnitron/webapp).
Sie nutzt dieselben Netron-RPC-Dienste wie die CLI. Der ausgewählte Workspace
und Ihre Berechtigungen bestimmen, welche Daten und Aktionen verfügbar sind.

## Eine Warnung lesen {#read-a-warning}

Die Screenshots verwenden Beispieldaten aus einem Preview-Build von Console.
Vergleichen Sie Stack, Readiness und Metriken. Wählen Sie ein Bild aus, um es in voller Größe zu öffnen.

<ConsoleGuide hydrate="visible" locale="de" />

1. Vergleichen Sie in **Sample → staging → Overview** **Process** und **Health**
   für `search`. Alle sieben Anwendungen sind online. Eine meldet eine Warnung.
2. Öffnen Sie **search → Overview**. Vier von fünf Prüfungen sind erfolgreich. Die Index-Warteschlange
   meldet 42 wartende Dokumente, wobei das älteste vor 35 Sekunden eingereiht wurde.
3. Öffnen Sie **Metrics**. Drei Anfragen haben seit dem Prozessstart 5xx zurückgegeben.
   Die Latenz-Kachel deckt 60 Sekunden ab und die Diagramme zeigen fünf Minuten.
   Allein anhand dieses Gesamtwerts lässt sich der Zeitpunkt der Fehler nicht eingrenzen.
4. Verwenden Sie **View logs** in der Anwendungsübersicht, um das Zeitintervall
   rund um die Warnung zu untersuchen. Prüfen Sie, ob die Warteschlange
   abgearbeitet wird, bevor Sie einen Neustart in Betracht ziehen. Die Anzahl allein sagt Ihnen nicht,
   ob die Indexierung ins Stocken geraten ist.

Für eine zweite Ansicht desselben Stacks verwenden Sie den
[schreibgeschützten Befehls-Builder](./cli.md#inspect-one-stack) mit dem Projekt
`sample` und dem Stack `staging`. Falls einer der beiden Namen von Ihrem aktuellen
Ziel abweicht, wechseln Sie zuerst den Workspace.

### Welchen Start lese ich gerade? {#which-launch}

Lesen Sie in der lokalen Anwendungskarte **Runtime → Generation** zusammen mit dem
Controller-Handle und der Prozess-ID. Eine Anwendung kann ihren Namen über einen
Neustart hinweg behalten. Prüfen Sie diese drei Bereiche, bevor Sie eine Schlussfolgerung ziehen.

| Bereich | Was die Anzeige abdeckt | Was als Nächstes zu tun ist |
| --- | --- | --- |
| **Overview** | Prozessstatus und Readiness sind getrennt. Ein Bericht aus einer anderen Generation kann diesen Start nicht verifizieren. | Lesen Sie zuerst Warnungen und Fehler. Falls der Bericht abgelaufen oder die Aktualisierung fehlgeschlagen ist, prüfen Sie den Zeitstempel, bevor Sie sich auf frühere Ergebnisse verlassen. |
| **Logs** | Das Tail folgt dem lokalen Anwendungs-Handle. Es kann mehrere Starts umfassen. | Vergleichen Sie die Zeitangaben mit dem Start. Verwenden Sie **Pause**, um ein stabiles Zeitfenster zu lesen, und **Refresh logs**, um einmalig abzurufen. |
| **Metrics** | Die Aggregation gilt für das lokale Handle. CPU- und Speicherverlauf erfordern eine separate Berechtigung. | Wählen Sie **History** und dann **Data** für den aktuellsten Wert, den Durchschnitt und den Spitzenwert. Ein Bindestrich bedeutet keinen aktuellen Messwert. Eine Null bedeutet eine gemessene Null. |

**View logs** verschiebt den Fokus auf den Tab „Logs“. Setzen Sie ein Lesezeichen für die Anwendungs-URL
mit `?tab=logs` oder `?tab=metrics`. Der Suchtext bleibt außerhalb der URL.
Ein Wechsel des Bereichs stoppt die Hintergrund-Lesevorgänge des vorherigen Bereichs.

## Geltungsbereich von Workspace und Stack {#workspace-and-stack-scope}

**Omnitron** zeigt den Controller und seine lokalen Prozesse. **Projects** öffnet die Registry. Wählen Sie ein Projekt aus, um mit dessen Stacks, Anwendungen und Deployments zu arbeiten. Seiten wie **Logs** und **Topology** sind in beiden Workspaces verfügbar und zeigen das entsprechende Inventar.

Angenommen, die Projekte `reports` und `billing` führen beide eine Anwendung namens `api` in einem `dev`-Stack aus. Öffnen Sie in der System-**Overview** die Zeile `reports/dev/api`. Das Ziel ist `/projects/reports/apps/dev/api`. Der Header identifiziert das Projekt und **Applications** ist in der Seitenleiste aktiv. Mit Inventarzugriff öffnet der übergeordnete Breadcrumb die Anwendungsliste. Ein geteilter Link, ein neuer Tab und ein Neuladen verweisen alle auf dieselbe Anwendung. Mit der Zurück-Schaltfläche des Browsers kehren Sie zu dem Workspace zurück, von dem Sie gekommen sind.

Wählen Sie **All stacks** für das vollständige Inventar eines Projekts. Wählen Sie einen Stack, um die Listen einzugrenzen, zum Beispiel `/projects/reports/apps?stack=dev`. Stack-Details haben eine eigene Adresse, wie etwa `/projects/reports/stacks/dev`. Ein Release gehört zu seinem Build-Projekt und kann Beobachtungen aus mehreren Stacks enthalten. Die Auswahl eines Stacks grenzt diese Beobachtungen ein und legt das anfängliche Deployment-Ziel fest.

Das Workspace-Badge zählt die Stacks des Projekts. Der Footer fasst den aktuellen Geltungsbereich zusammen. Auf schmalen Bildschirmen zeigt der Header nur den Stack-Namen. Öffnen Sie die Auswahl, um einen langen Namen vollständig zu lesen.

## Konsistente Platzierung von Aktionen {#consistent-action-placement}

Horizontale Karten- und Zeilensteuerelemente platzieren das Entfernen am vorderen Rand, mit zusätzlichem
Abstand vor gewöhnlichen Befehlen. Karten-Footer halten diese gewöhnlichen Befehle
am hinteren Rand zusammen, und Gruppen brechen auf schmalen Bildschirmen um. Reine
Symbol-Steuerelemente kennzeichnen ihre Aktion und Ressource für unterstützende Technologien.

Überlaufmenüs verwenden die gemeinsame Komponente `RowActions`: gewöhnliche Befehle zuerst,
destruktive Befehle zuletzt hinter einer Trennlinie. Die Tastaturnavigation folgt dieser
Reihenfolge und Escape kehrt zum Auslöser zurück. Bestätigungsdialoge behalten Abbrechen
vor der expliziten destruktiven Bestätigung. Das Neuanordnen von Steuerelementen entfernt niemals
Rollenprüfungen, Eigentumsbeschränkungen, deaktivierte Zustände oder Bestätigungsschritte.

## Einheitliches Tastaturmodell {#one-keyboard-model}

Console verwendet drei Fokusebenen: **Console → Workspace-Bereich → Steuerelement**.
Der sichtbare Fokusring markiert das aktive Steuerelement; die Dateiauswahl ist unabhängig vom
Cursor. Die Befehlspalette nutzt dieselbe autorisierte Navigation wie die Seitenleiste.
Tastaturbefehle rufen die vorhandenen Aktionen auf und bewahren Berechtigungsprüfungen,
Bestätigungsdialoge und deaktivierte Zustände.

| Bereich | Tasten | Aktion |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Verfügbare Seite oder Befehl finden |
| Console | Ctrl/Cmd+/ | Tastaturübersicht öffnen |
| Bereiche | F6 / Shift+F6 | Vorwärts / rückwärts zwischen Navigation, Werkzeugen, Tabellen und Workspaces wechseln |
| Aktuelle Ansicht | `/`, R | Verfügbare Suche fokussieren; aktuelle Ansicht aktualisieren |
| Steuerelemente | Tab / Shift+Tab | Zwischen Steuerelementen wechseln; Pfeiltasten bedienen Tabs und Menüs |
| Tabellen | Up/Down, Home/End, Page Up/Down | Zeilen durchblättern; Enter öffnet, Space wählt aus, Escape kehrt zum Viewport zurück |
| Dateiliste | Tab / Shift+Tab | Einen Bereich in seiner Dateiliste betreten; zwischen A/B wechseln, auch auf schmalen Bildschirmen |
| Dateien | Escape | Zwischen der Dateiliste und ihren Steuerelementen wechseln |
| Dateiliste | Shift+Up/Down, Space, Ctrl/Cmd+A | Auswahl erweitern, eine Datei umschalten, geladene Einträge auswählen |
| Dateien | Enter, Left/Right, Alt+Left/Right | Öffnen, übergeordnetes/ausgewähltes Verzeichnis, Verzeichnisverlauf |
| Dateien | Ctrl/Cmd+L | Aktuellen Pfad bearbeiten |
| Dateien | F2, F4, F5, Delete | Umbenennen, öffnen/bearbeiten, in den anderen Bereich kopieren, in den Papierkorb verschieben |
| Logs | Home | Zu den neuesten angezeigten Logs springen |
| Topology | 0, 1 | Graphen einpassen, lesbaren Maßstab wiederherstellen |

Wenn Sie einen Dateibereich per Tab aus der Seitenleiste, per F6 oder per programmatischem Fokus betreten, landet der Fokus auf
seiner Dateiliste, genau wie beim Auswählen einer Zeile mit dem Zeiger. Tab wechselt dann zwischen A und B.
Escape öffnet die Bereichswerkzeuge, in denen die gewöhnliche Tab-Navigation verfügbar ist; Escape
kehrt zur Liste zurück. Ein Klick auf ein Eingabefeld oder ein Auswahlfeld behält absichtlich sein
natives Verhalten bei. F6 wechselt zwischen Workspace-Bereichen, ausgenommen verschachtelte Breadcrumbs.
Es verlässt auch die SSH-Eingabe; in einem Editor-Dialog durchläuft es die Tabs, Werkzeuge
und das Dokument dieses Dialogs, niemals Hintergrundsteuerelemente. Deren übrige Tastenkürzel und Texteingaben verbleiben bei dieser Oberfläche;
Console fängt keine getippten Befehle, komponierten Text oder behandelten Tastenereignisse ab.
Dialoge setzen Hintergrundbefehle aus. Ein beibehaltener, ausgeblendeter Files- oder SSH-Workspace
kann keine Tastenkürzel für eine andere Seite ausführen.

Die Befehlspalette verwendet Prism `CommandPalette`; das gemeinsame Tabellen- und Suchverhalten
stammt von Prism `TableViewport` und `SearchInput`. Neue Console-Abschnitte sollten
diese Grundbausteine und `data-keyboard-region` für sinnvolle Bereiche verwenden. Vorhandene
Such-/Aktualisierungsschaltflächen können `data-console-command` bereitstellen; spezialisierte Workspaces
registrieren Kontextaktionen mit `useConsoleActions`, die nur im sichtbaren Zustand aktiviert sind.
Vermeiden Sie das Registrieren eines weiteren globalen Keydown-Listeners. Halten Sie den Callback jedes Befehls
mit seinem Zeiger-Steuerelement geteilt und prüfen Sie Berechtigungen an der RPC-Grenze erneut.

## Abhängigkeitsnachweise in der Topologie {#dependency-evidence-in-topology}

Topology kombiniert den gemessenen Prozess-/Container-Status mit konfigurierten Beziehungen.
`OmnitronProject.getTopology` verwendet dieselben Anwendungsdefinitionen, den Infrastruktur-Resolver,
die Umgebungsvorrangregeln und die Stack-Vault-Referenzen wie der Launch-Builder.
Schreibgeschützte Diagnosen verwenden erfasste Bootstrap-Metadaten und Konfigurationsdateien;
sie importieren niemals Anwendungs-Bootstraps und kompilieren keinen Anwendungsquellcode. Metadaten
bleiben über Backend-Übergaben hinweg erhalten. Wenn keine erfasste Deklaration verfügbar ist,
werden Datei-/Umgebungsabhängigkeiten weiterhin angezeigt und die Abdeckung als unvollständig markiert.
Sie extrahiert Datenbank-, Redis-, S3- und deklarierte Dienstendpunkte sowie `dependsOn`.
Eine separate Graphkonfiguration ist nicht erforderlich. Gemeinsam genutzte Dienste erhalten Verbindungen von
jedem Consumer; externe Endpunkte sind separate Knoten mit dem Status **configured / unknown**,
bis unabhängige Runtime-Nachweise vorliegen.
Ein lokal gebundener Loopback-Endpunkt kann einem gemeinsam genutzten Container in einem anderen Projekt auf demselben
Daemon zugeordnet werden, wenn sein Dienst und sein veröffentlichter Port genau einen Provider identifizieren.
Entfernte Loopback-Adressen verbleiben auf ihrem physischen Knoten; mehrdeutige Zuordnungen bleiben
konfigurierte Endpunkte. Die Systemansicht beschränkt anwendungsspezifische Abdeckungswarnungen auf
die angezeigten Anwendungen, während Projektansichten ihre Stack-Abdeckung beibehalten.

Wählen Sie einen Knoten aus und öffnen Sie **Connections**, um Provider, Consumer und die
Konfigurationsschlüssel zu untersuchen, die jede Beziehung herstellen. Pfeile zeigen vom Consumer zum
Provider; Eigentumsverbindungen sind mit **Provisioned for** beschriftet. Gestrichelte Abhängigkeitsverbindungen beschreiben
die Konfiguration, keinen gemessenen Traffic. Userinfo, URL-Pfade, Abfrageparameter, Hashes
und Zugangsdaten gelangen niemals in diese Topologie-Antwort. Fehlende Definitionen oder eine
nicht verfügbare Backend-Unterstützung erzeugen eine Meldung über unvollständige Daten statt eines
scheinbar vollständigen leeren Graphen.

Der System-Workspace kombiniert die Anwendungen und Container dieses Daemons mit entfernten
Stack-Beobachtungen über Projekte hinweg; ein Projekt-Workspace grenzt dieses Inventar ein. Dies ist kein Paket-Trace: Beliebige
Verbindungen, die nur innerhalb des Anwendungscodes erstellt werden, werden nicht abgeleitet, und die aktuelle
Konfiguration kann von einem Prozess abweichen, der noch nicht neu gestartet wurde. Ein grüner
Container bestätigt seinen gemeldeten Zustand, nicht die Verbindung jedes Consumers zu ihm.

Die CLI liefert dieselben Nachweise:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Consumer-/Provider-Bahnen lassen Platz für Verbindungen und brechen auf schmalen Bildschirmen in eine Spalte um.
Die Auswahl eines Knotens hebt seine Verbindungen hervor; der Inspektor bietet zudem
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
| Diagramme | Prism `Chart` / `useChart` (lazy-loaded ApexCharts) |
| Graphen | `@xyflow/react` (Topologie, Abhängigkeitsgraphen) |
| State | `zustand`-Stores in `src/stores/` |
| Code-Splitting | Pro Seite `React.lazy()`; xterm wird mit SSH geladen; Prism-Komponenten verwenden explizite Subpfade |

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
  - `pages/` — Lazy-geladene Console-Abschnitte
  - `components/` — gemeinsame UI-Bausteine
  - `hooks/` — benutzerdefinierte React-Hooks
  - `netron/` — Netron-Client und typisierte Daemon-Dienstbindungen
  - `auth/` — Sitzung, effektive Berechtigungen und Seitenzugriff
  - `stores/` — zustand-State-Stores
  - `assets/` — Symbole
  - `utils/`
  - `stubs/` — fs-/path-Stubs für Node-Builtins, die von Prism eingebunden werden
:::

## Routenübersicht {#route-map}

Die Seitenleiste und die Befehlspalette verwenden dieselben Ziele und Berechtigungen. Der Daemon prüft jeden Lesevorgang und jede Aktion, sobald die Console sie aufruft. Nach der Anmeldung öffnen Sie eine Ressource über ihren Workspace und ihren öffentlichen Namen.

| Wo | Bereiche | Beispiel-URLs |
| --- | --- | --- |
| System | Projekte, Nodes, SSH-Workspace, Dateien, Traces, Alerts, Zugriff, Audit, System und Einstellungen | `/projects`, `/nodes`, `/audit` |
| Projekt | Anwendungen und Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Beides | Übersicht, Agent Studio, Releases, Deployments, Pipelines, Logs, Metriken, Topologie, Container und Dashboard Builder | `/` und `/projects/reports`, `/metrics` und `/projects/reports/metrics?stack=dev` |

Eine lokale Projektanwendung wird im Bereich **Anwendungen** ihres Projekts geöffnet. Ein Remote-Deployment öffnet den Stack, der es meldet. Ein eigenständiger Prozess gehört zum Controller und lässt sich über die **Übersicht** des Systems inspizieren. Die Berechtigung eines Kontos, einen Prozess zu inspizieren, und die Berechtigung, ihn zu starten oder zu stoppen, werden getrennt geprüft.

## Seite für Seite {#page-by-page}

### Übersicht {#dashboard}

Wählen Sie ein Projekt und einen Stack aus, um dessen Anwendungen anzuzeigen, einschließlich derer, die auf einem Remote-Node beobachtet wurden. Im System-Workspace umfasst das Inventar die Prozesse dieses Daemons. Die Zusammenfassung zählt aktive Anwendungen sowie laufende Stacks und summiert die für die Auswahl gemeldete CPU-Nutzung und den residenten Arbeitsspeicher.

Betrachten Sie **Prozess** und **Health** gemeinsam. Eine Anwendung kann aktiv sein, während ihre Health-Probe fehlschlägt. **Health unbekannt** bedeutet, dass dem Controller keine Beobachtung vorliegt. Bestätigte Fehler und beeinträchtigte Anwendungen erscheinen zuerst. **Handlungsbedarf** filtert auf genau diese Zeilen. Die vollständige Tabelle enthält zudem Laufzeit und Neustarts. Bei entsprechender Berechtigung öffnet ein lokaler Name die jeweilige Anwendung und ein Remote-Name den Stack, der sie gemeldet hat.

Klappen Sie **Ressourcenverteilung** auf, um die sechs höchsten CPU- oder Speicherwerte in der Auswahl zu vergleichen. Ab Console 0.4.13 teilen sich Titel und Pfeilsymbol eine gemeinsame Schaltfläche. Bei Tastaturbedienung lässt sie sich mit der Tab-Taste fokussieren und mit Eingabe- oder Leertaste umschalten. Die Skala richtet sich nach dem größten Messwert. Die CPU-Auslastung kann über 100 % liegen, wenn mehrere Kerne genutzt werden. Eine fehlgeschlagene Aktualisierung benennt die Quelle und behält die zuletzt verfügbaren Messwerte bei. Vor dem ersten erfolgreichen Einlesen des Inventars zeigt die Console den Fehler an und bietet **Erneut versuchen** an. Das periodische Polling pausiert, solange der Tab im Hintergrund liegt.

### Anwendungsliste & Detailansicht {#apps-list--detail}

Öffnen Sie **Anwendungen** in einem Projekt. Jede Zeile identifiziert ein Deployment samt Stack, Prozessstatus, beobachtetem Health-Zustand, Instanzen, PID, Laufzeit, CPU und Arbeitsspeicher. Suchen Sie nach dem Anwendungs- oder Stack-Namen oder filtern Sie nach dem Prozessstatus. Durch Zurücksetzen dieser Filter wird das Inventar innerhalb des ausgewählten Stacks wiederhergestellt.

Bei einer lokalen Anwendung zeigt **Übersicht** die Prozessmesswerte und Health-Checks an. **Logs** zeigt die Log-Einträge und Level-Filter. **Metriken** lädt den Verlauf beim Öffnen. Operatoren mit den entsprechenden Berechtigungen können eine gestoppte Anwendung starten, eine laufende neu starten oder stoppen sowie die Beobachtungen aktualisieren. Remote-Lebenszyklusaktionen gehören zum jeweiligen Ziel-Stack.

### Stacks {#stacks}

**Stacks** zeigt Karten für den aktuellen Bereich an, einschließlich Runtime-Status, aktiver und konfigurierter Anwendungen sowie Node-Anzahl.

Öffnen Sie einen Stack, um dessen Runtime zu inspizieren. Die Zusammenfassung zeigt Einsatzbereitschaft, Abdeckung und alle beobachteten Fehlerursachen. **Runtime** listet Anwendungen und Infrastruktur gemeinsam auf. **Releases & Verlauf** lädt beim Öffnen Startnachweise und protokollierte Ergebnisse. **Konfiguration** zeigt die Deklaration und die Infrastrukturrichtlinie an. Für Operatoren mit zulässiger Änderungsberechtigung heißt dieser Tab **Konfiguration & Aktionen**. Start, Deployment und Stopp durchlaufen die regulären Prüf- und Autorisierungspfade.

Ein Stack mit einem bestätigten signierten Stopp bietet Operatoren **Installierte Apps fortsetzen** an. Die Detailseite zeigt den Beleg jedes Ziels, bestätigte Anwendungen und die Fehlerursache. Nach einer teilweisen Wiederherstellung oder bei einem älteren Beleg öffnet **Neuen Stopp prüfen…** das Inventar für eine erneute Prüfung. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).

**Diagnose** auf einer Stack-Karte oder ihrer Detailseite öffnet einen On-Demand-Bereitschaftsbericht. Sie ist vom Startvorgang getrennt: Sie stellt niemals Dienste bereit, startet keine Apps, führt keine Container-Health-Befehle aus und wendet keine Migrationen an. Die Fortschrittsanzeige erscheint sofort; Ergebnisse enthalten einen Beobachtungszeitpunkt, einzelne Begründungen und nächste Schritte. **Handlungsbedarf** blendet verifizierte Prüfungen aus. Eine fehlgeschlagene Aktualisierung behält den vorherigen Bericht bei und markiert ihn als veraltet.

Der Bericht unterscheidet zwischen **Verifiziert**, **Geplante Änderung**, **Blockiert** und **Nicht verifiziert**. Ein fehlender PostgreSQL-Container kann eine geplante Neuerstellung sein; ein Name, der einem anderen Stack gehört, oder ein belegter Port ist ein Blocker. Fehlende Images erfordern einen Pull; fehlende benannte Volumes starten leer. Fehlende Bind-Mounts blockieren den Start, anstatt als nutzbares leeres Konfigurationsverzeichnis behandelt zu werden.

Die schreibgeschützte Diagnose verwendet gespeicherte Bootstrap-Deklarationen und die aktuelle statische App-Konfiguration. Fehlende oder geänderte Deklarationen bleiben unverifiziert. Administratoren können **Deklarationen aktualisieren…** verwenden, wodurch vertrauenswürdiger Projektcode explizit in isolierten Prozessen importiert wird, und anschließend die Diagnose wiederholen. Dies ist eine vom Anzeigen des Berichts unabhängige Berechtigung.

Die erste Implementierung prüft lokale Docker-Voraussetzungen. Bei Remote-Stacks validiert sie Konfiguration und Platzierung, lässt die Voraussetzungen auf dem Ziel-Host jedoch ausdrücklich unverifiziert; sie verwendet niemals das Docker dieser Workstation als Nachweis für einen Remote-Node. Nutzen Sie die Node-Diagnose und `omnitron infra inspect project/stack` für die ergänzenden RPC- und Host-Service-Nachweise. Datenbankzugangsdaten, Schema, Migrationen und ein erfolgreicher Anwendungsstart liegen weiterhin außerhalb dieser Prüfung.

Stack- und Anwendungsverhältnisse bedeuten **laufend / konfiguriert** bzw. **aktive / konfigurierte Deployments**. Ein Projekt mit einem laufenden Remote-Stack und einem gestoppten lokalen Stack zeigt `1/2 stacks`, und sechs in beiden Stacks deklarierte Apps zeigen `6/12 apps`. Wird nur der lokale Stack ausgewählt, ergeben sich `0/1` und `0/6`. Die Fußzeile und das Dashboard lesen Stacks und Apps aus derselben Inventarantwort; verspätete Antworten können die Zähler eines anderen Workspaces nicht überschreiben. Fehlgeschlagene Beobachtungen behalten ihre Zählerstände mit einer Veraltet-Markierung bei. Das Workspace-Menü zeigt für inaktive Projekte die Gesamtzahl konfigurierter Stacks an, statt einen unbeobachteten Status als Live-Zustand darzustellen.

Die Release-Karte eines lokalen Stacks kennzeichnet dessen dauerhafte Auswahl mit **Ausgewählt**. Öffnen Sie **Release deployen…**, um ein Release zu prüfen. **Release vorbereiten** verifiziert dessen Dateien vor einem Wartungsfenster. Falls die Deklarationen des Kandidaten fehlen oder veraltet sind, können Administratoren **Deklarationen aktualisieren…** für dieses Release und diesen Stack wählen. Der Dialog prüft die Zulassung nach der Erfassung erneut. **Stack inspizieren** öffnet das Ziel, wenn die aktuellen Prozesse gestoppt werden müssen. Nach einem bestätigten Stopp startet **Deployen** den ausgewählten Code. **Working Tree verwenden…** erscheint bei gestoppten lokalen Stacks, die Starts aus dem Quellverzeichnis erlauben. Es startet den Stack aus seinem registrierten Verzeichnis und ändert die Auswahl für zukünftige Neustarts.

Aktivieren Sie in **Stopp prüfen…** die Option **Infrastruktur behalten**, um nur die Anwendungen zu stoppen. Die Bestätigung ändert sich zu **Anwendungen stoppen**, und das Inventar kennzeichnet beibehaltene Ressourcen als **Behaltene Container**. Ist die Option deaktiviert, entfernt **Stack stoppen** nach dem Beenden der Anwendungen die aufgeführten **Zu entfernenden Container**. Ein Moduswechsel verwirft die vorherige Prüfung und holt einen neuen Digest ein; die Bestätigung bleibt deaktiviert, solange die Ersatzprüfung noch lädt, unvollständig ist oder vom Controller nicht unterstützt wird. Betrachter können dasselbe Inventar inspizieren, aber keinen der beiden Stopps ausführen. Beibehaltene Container bleiben in der Runtime-Diagnose sichtbar, selbst wenn der Anwendungsstatus **Gestoppt** lautet. Keiner der beiden Modi löscht das ausgewählte Release, und beide deaktivieren die automatische Wiederaufnahme von Anwendungen bis zu einem expliziten Start.

Die ausgewählte ID beschreibt die Startabsicht. Der aktuelle Health-Zustand der Anwendung sowie sämtliche Release-Nachweise des Owners beschreiben die tatsächliche Ausführung. Ein Übertragungsprotokoll oder eine ausgewählte ID allein kann nicht belegen, dass jeder laufende Prozess dieses Release geladen hat. Siehe [Lokalen Stack anheften](./releases.md#pin-a-local-stack) für die CLI und die Grenzen der Datenwiederherstellung.

### Logs {#logs}

Der globale Log-Viewer umfasst lokale und replizierte Anwendungs-Logs. Wählen Sie genau ein Anwendungs-Handle sowie optional einen registrierten Remote-Node aus. Standardmäßig bleibt das Log des Daemons ausgewählt; die Auswahl von **Alle Apps** hebt diesen Anwendungsfilter auf.

**Nodes → Diagnose → Auf diesem Node aktiv → Logs** übernimmt sowohl die Anwendung als auch den Registry-Node in `/logs?app=…&node=…`. Das funktioniert auch für Anwendungen, deren Produktionsprojekt nicht auf dem lokalen Rechner registriert ist. Dieselbe Diagnose zeigt für jede Anwendung das Health-Ergebnis und einzelne Prüfungen getrennt vom Prozessstatus an: Ein aktiver Prozess kann dennoch eine fehlerhafte Mail-Queue aufweisen.

Die Diagnose meldet RPC-Transport, Authentifizierung, Heartbeat-Aktualität und Wiederholungszeiten getrennt von Replikationsrückstand und Bestätigungen. Lesefehler behalten ihre Ursache bei, statt als leere Queue oder ungeprüfter Node zu erscheinen. Historische Reparaturen zeigen getrennte Zähler für verifizierte und wiederhergestellte Einträge; ein nicht lesbares Abgleichsjournal bleibt eine Warnung. Dieselbe Auswertung steht über `omnitron node check <id>` zur Verfügung; siehe [Betriebsdiagnose](./diagnostics.md#rpc-connection-and-replication).

Die Diagnose trennt den Replikationskanal vom optionalen Telemetrie-Relay. Jeder aktualisierte Node legt seine Relay-Beobachtung offen: Ein Controller kann einen lokalen Datenbank-Aggregator melden; ein Worker meldet ausdrücklich **nicht zutreffend** und verweist auf die dauerhafte Replikation. Ein fehlender Endpunkt auf einem älteren Backend bleibt **nicht verfügbar**, ebenso wie Authentifizierungs- und Verbindungsfehler. CLI und Console interpretieren denselben Vertrag; ein Fehlen wird niemals in einen erfundenen gesunden Zustand oder einen Null-Verlust-Messwert umgedeutet.

Der Live-Modus fragt `OmnitronLogs.streamLogs` ab; Zeitbereiche und ältere Seiten verwenden `queryLogs`. Beide wenden dieselben Node-, Anwendungs-, Level- und Label-Filter an. Anwendungs-, Node- und Nachrichtensuche bleiben sichtbar. **Filter** klappt Labels, Level, Zeitbereiche und den kopierbaren CLI-Befehl aus; der Zähler zeigt auch im eingeklappten Zustand die Anzahl aktiver erweiterter Filtergruppen an. Das Einklappen dieses Bereichs setzt die Abfrage nicht zurück. Auf schmalen Bildschirmen belegen Nachrichten eine eigene Zeile und lassen sich per Eingabetaste, Leertaste oder Zeigegerät aufklappen – auch Einträge ohne strukturierte Metadaten. Text- und Schweregradfarben folgen dem aktiven hellen oder dunklen Design. Die Suche gleicht wörtlichen Nachrichtentext in gespeicherten Datensätzen ab. Der Level-Filter passt in Live- und Verlaufsansichten exakt auf jedes ausgewählte Level. Wählen Sie `unknown`, um Nachrichten zu finden, deren Quelle keinen erkennbaren Schweregrad geliefert hat. Für dieselbe Auswahl auf einem Remote-Node verwenden Sie `omnitron logs <app> --node <node> --level unknown`. Ein gestaffelter CLI-Filter wie `--level warn` schließt auch höhere Schweregrade ein. Klappen Sie eine Zeile auf, um deren Quell-Node und strukturierte Metadaten zu untersuchen.

Die Kopierfunktion stellt `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` für den ausgewählten Anwendungs-/Node-Bereich bereit. Such-, Level- und Zeitfilter sind in diesem Basisbefehl nicht enthalten; `--grep` in der CLI ist ein regulärer Ausdruck.

### Metriken {#metrics}

**Metriken** nutzt Prism-Diagramme für CPU und residenten Arbeitsspeicher mit Zeitfenstern von 5 Minuten, 15 Minuten und 1 Stunde. Die Buckets entsprechen jeweils 10-Sekunden-, 30-Sekunden- und 1-Minuten-Durchschnittswerten. Zeitbeschriftungen verwenden die lokale Zeitzone des Browsers; Byte-Werte nutzen binäre Einheiten (KiB, MiB, GiB). Die CPU-Auslastung ist nicht auf 100 % begrenzt.

Im System-Arbeitsbereich fassen die Karten die Prozesse des Controllers zusammen. In einem Projekt zählen sie die Anwendungen in den ausgewählten Stacks und verwenden dabei dasselbe Inventar wie **Anwendungen**. Verläufe behalten die Identität von Metrik, Anwendung und meldender Node bei. Remote-Stack-Aliase werden aus Stack-Deployments und der Node-Registry aufgelöst; ein übereinstimmender Anwendungsname auf einer anderen Maschine wird nicht einbezogen. Anwendungssummen sind der Standard; Kindprozess-Linien sind optional (Opt-in) und dürfen nicht zu den Summen der übergeordneten Anwendung addiert werden.

- Wählen Sie einen Serien-Chip mit dem Mauszeiger oder der Tastatur aus, um ihn ein- oder auszublenden.
- **Daten** öffnet eine per Tastatur scrollbare Tabelle mit dem neuesten Wert, dem Mittelwert, dem Spitzenwert, der Anzahl der Messpunkte und dem Zeitpunkt des letzten Messpunkts. Mittelwert und Spitzenwert beziehen sich auf die zurückgegebenen Buckets, nicht auf Extremwerte auf Rohereignis-Ebene.
- Fehlende Buckets unterbrechen die Linie. Ein leeres Zeitfenster und eine fehlgeschlagene Abfrage haben unterschiedliche Zustände; fehlgeschlagene Aktualisierungen behalten den vorherigen Graphen mit einer sichtbaren Warnung bei.
- **Live** steuert das 10-Sekunden-Polling. Eine manuelle Aktualisierung bleibt weiterhin verfügbar. Beim Ändern des Geltungsbereichs oder Zeitfensters wird diese Auswahl einmalig geladen, auch wenn Live pausiert ist.
- Die Log-Erfassung erfolgt explizit daemon-weit. Das optionale Panel **Log-Speicher** zeigt kumulative Zähler für alle Projekte, unabhängig vom gewählten Zeitfenster. Der zugehörige Store-Scan läuft nur, solange das Panel aufgeklappt ist, und automatisch höchstens einmal pro Minute.

Verwenden Sie den [Dashboard-Builder](#dashboard-builder) in einem der beiden Arbeitsbereiche, um Panels zusammenzustellen. Dessen CPU- und Speicherdiagramme greifen auf dieselben gespeicherten Beobachtungen zurück wie die Seite **Metriken** des Projekts.

### Topologie {#topology}

Die Aktion **Arbeitsbereich** öffnet den [Target-Editor](./topology.md): versionierte Entwürfe, Platzierungsvalidierung, Verbindungsnachweise und geprüfte Abnahme. Akzeptierte Targets sind von der Deployment- und Neustartkonfiguration getrennt; Runtime-Migrationen werden vom Editor nicht ausgeführt.

`/topology` ist ein Deployment-Diagramm, das aus `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` und `OmnitronInfra.listContainers` erstellt wird. Es zeigt die Maschinen, Anwendungen, bereitgestellten Services und das Gateway des ausgewählten Stacks. Kanten stellen deklarierte Service-Zuständigkeiten und -Abhängigkeiten dar, keinen beobachteten Netzwerkverkehr. Ein unvollständiger Lesevorgang wird ausdrücklich gekennzeichnet.

Der Graph wird in einem gut lesbaren Maßstab geöffnet (100 %, wenn eine Karte hineinpasst), anstatt jedes Deployment in das Fenster zu verkleinern. Kompakte Prism-Karten zeigen einen Namen, den Zustand und die wichtigsten Messwerte; Prozesslisten, Image-Kennungen und die vollständige Konfiguration bleiben im Inspektor. Abhängigkeitsgraphen verwenden Consumer-/Provider-Spuren mit einem übersichtlichen Routing-Zwischenraum; auf schmalen Bildschirmen werden sie einspaltig dargestellt. Graphen ohne Abhängigkeitsnachweise verwenden ein kompaktes Raster. Der Verbindungsinspektor erläutert die Nachweise für jede Verknüpfung.

Die Symbolleiste bietet Node-Suche, Graph- und Listenansichten, Zoom, Platzierungssperre, Vollbild und Aktualisierung. **Graph einpassen** zeigt jede Node an. Klicken Sie auf den Prozentwert, um zu einem gut lesbaren Maßstab zurückzukehren. Ziehen Sie die Zeichenfläche zum Verschieben, ziehen Sie mit zwei Fingern zum Zoomen oder halten Sie Strg/Command gedrückt, während Sie zum Zoomen scrollen. Wenn die Zeichenfläche den Fokus hat, verschieben die Pfeiltasten die Ansicht, `+` und `-` zoomen, `0` passt den Graphen ein und `1` stellt eine gut lesbare Ansicht wieder her. Die Minimap hat einen Innenabstand um ihren Darstellungsbereich und erscheint, sobald die Zeichenfläche genügend Platz bietet – auch wenn ein Inspektor geöffnet ist.

Ziehen Sie eine Karte, um sie neu zu positionieren. Eine fokussierte Karte lässt sich mit den Pfeiltasten bewegen. Halten Sie die Umschalttaste gedrückt, um sie weiter zu verschieben. **Node-Positionen sperren** verhindert ein versehentliches Verschieben. Platzierungen bleiben in diesem Browser für das ausgewählte Projekt und den ausgewählten Stack über Polling und Neuladen hinweg erhalten. **Nodes anordnen** löscht diese Platzierungen und stellt das responsive Layout wieder her. Das Suchen oder Auswählen einer Node bringt sie in einem gut lesbaren Maßstab ins Blickfeld. Das Verschieben einer Karte ändert nur ihre Position auf der Übersichtskarte.

Deklarierte Verknüpfungen verwenden eindeutige Ports und verlaufen um dazwischenliegende Karten herum. Gemeinsame Abhängigkeiten nutzen separate Spuren. Verbindungen zwischen Karten in derselben Spalte nutzen den freien Raum daneben. Breite Zeichenflächen ordnen Deployment-Gruppen nebeneinander an. Schmale Bildschirme stellen eine einzelne Spalte dar. Wählen Sie eine Node aus, um ihre direkten Verknüpfungen hervorzuheben, oder wählen Sie **Links fokussieren**, um sie zu isolieren. Öffnen Sie **Verbindungen** für die aufgezeichneten Nachweise. Falls eine Karte eine Route blockiert, bleibt ihre Beziehung in dieser Liste verfügbar.

Das Auswählen einer Node öffnet bei breiten Fenstern einen Inspektor neben dem Graphen und bei schmalen Fenstern ein modales Sheet. Prism-Tabs bieten die verfügbare Übersicht sowie Verbindungen, Konfiguration, Metriken und Logs. Der CPU-/Speicherverlauf für lokale Apps stammt vom Metrik-Service und nicht aus Messwerten, die erst beim Öffnen des Drawers erzeugt werden. Messwerte aktualisieren sich mit dem Polling; eine Änderung des Geltungsbereichs hebt die vorherige Auswahl auf. Eine unbekannte Host-Kapazität wird nicht als Gauge dargestellt. Lokale Lifecycle-Steuerungen richten sich nach den Console-Berechtigungen; Remote-Anwendungen werden weiterhin über ihren besitzenden Stack verwaltet.

### Container {#containers}

`/containers` im Omnitron-Arbeitsbereich zeigt das Docker-Inventar dieses Controllers einschließlich Control-Plane- und nicht zugewiesenen Containern. In einem Projekt zeigt **Alle Stacks** lokale Container im Besitz dieses Projekts sowie Links zu dessen Remote-Stacks. Die Auswahl eines lokalen Stacks grenzt die Tabelle auf dessen registrierte Eigentums-Labels ein. **Lokale Summe** zählt die Zeilen in diesem Geltungsbereich.

Die Auswahl eines Remote- oder Cluster-Stacks zeigt schreibgeschützte Infrastruktur nach Node gruppiert mit denselben Beobachtungen wie auf der Stack-Detailseite. Jede verfügbare Zeile zeigt den Service und Container mit seinen gemeldeten Ports, seinem Lifecycle, seinem Health-Status und seinem Setup. Eine Node kann ein leeres Inventar melden. Ein nicht verfügbares Inventar zeigt seine Abdeckung und jeden gemeldeten Grund an. Klappen Sie **Konfigurierte Services** auf, um Deklarationen zu prüfen, deren Runtime-Zustand noch nicht beobachtet wurde.

Beim direkten Aufruf werden fehlende Stack-Standorte über den gemeinsamen Projekt-Store geladen. Unbekannte Standorte zeigen einen Ladezustand an; fehlgeschlagene Lesevorgänge erläutern den Fehler und bieten **Erneut versuchen** an. Die Seite behandelt nicht verfügbare Stack-Metadaten niemals als Beweis dafür, dass keine Remote-Stacks existieren. Die Statusleiste übernimmt die fortlaufende Aktualisierung, und gleichzeitige Leser teilen sich eine gemeinsame Anfrage.

Das Inventar zeigt den beobachteten Status, das Image, den Health-Status, veröffentlichte Ports und den Geltungsbereich. **Nicht gemeldet** belegt keinen gesunden Zustand. Prüfen Sie Logs direkt aus einer Zeile heraus. Starten, Stoppen, Entfernen und das Laden von Logs zeigen den Fortschritt am betroffenen Container an und verhindern gleichzeitige doppelte Aktionen. Nach einer Lifecycle-Anfrage aktualisiert die Console das beobachtete Inventar, bevor sie eine weitere Aktion freigibt. Ein Timeout oder ein getrennter RPC bedeutet, dass die Bestätigung nicht verfügbar ist: Die Operation könnte bereits abgeschlossen sein. Die Console weist auf diese Unsicherheit hin und wiederholt die Mutation niemals automatisch. Wenn auch die Aktualisierung fehlschlägt, behält die Tabelle das letzte Inventar mit einem separaten Lesefehler bei; prüfen Sie den aktuellen Zustand, bevor Sie es erneut versuchen. Andere Fehler behalten ihren gemeldeten Grund bei. Lifecycle-Aktionen unterliegen weiterhin Rollen und Eigentümerschaft. Ein Indikator **Schreibgeschützt** erläutert Cluster- oder Plattformeinschränkungen; fokussieren Sie ihn, um den Grund einzusehen.

### Deployments {#deployments}

Öffnen Sie **Deployments** im System-Arbeitsbereich, um Transfers und aufgezeichnete Starts projektübergreifend zu sehen. Wählen Sie ein Projekt oder einen Stack aus, um die Tabelle einzugrenzen. Ein aufgezeichneter Stack mit einem bekannten Eigentümer verlinkt auf den Stack dieses Projekts. Öffnen Sie **Stacks**, um den aktuellen Zustand zu prüfen, **Releases**, um einen Build auszuwählen, oder **Audit** für den vollständigen Ereignisverlauf.

Die Standardtabelle zeigt den zuletzt aufgezeichneten Start pro Stack einschließlich Quelle, Akteur und Release, sofern aufgezeichnet. Sie beweist nicht, was aktuell läuft. Die separate Legacy-App-Tabelle bewahrt ältere Einträge auf, deren angeforderte Versions-Labels und Erfolgsstatus kein Artefakt-Deployment nachgewiesen haben. Ihr alter Mutationspfad ist sowohl im RPC als auch in der Console deaktiviert; verwenden Sie den Release-/Stack-Workflow für ein Deployment oder für die Rückkehr zu einem früheren Release.

Transfer-Beobachtungen folgen dem ausgewählten Projekt und Stack einschließlich importierter Konfigurationen. Jede Zeile zeigt die Node, die App, die letzte Phase und die Diagnosemeldung. **Transferdetails** legt die Operations-ID, den Beobachtungszeitpunkt und eine etwaige Release-ID offen. Eine veraltete oder unterbrochene Beobachtung zeigt an, dass der Abschluss unbekannt ist. Frühere Controller können nicht zugeordnete Beobachtungen zurückgeben, die über eine eigene aufklappbare Liste verfügen. Die Seite fordert nur die Ansichten an, die für den aktuellen Benutzer zulässig sind. Die CLI stellt dieselben Beobachtungen über `omnitron stack progress` bereit.

### Alerts {#alerts}

Öffnen Sie **Alerts** in der globalen Navigation, um Alerts über alle Arbeitsbereiche hinweg anzuzeigen. Wenn die Statusleiste einen Zähler für aktive Alarme anzeigt, wählen Sie ihn aus, um direkt zu **Aktive Alerts** unter `/alerts#firing` zu gelangen. Dies funktioniert auch aus einem Projekt-Arbeitsbereich heraus. Der Link in der Statusleiste erfordert die Berechtigung zum Lesen der Alert-Zusammenfassung, der aktiven Alerts und der Regeln.

Desktop- und Tonbenachrichtigungen nutzen die Leseberechtigung für aktive Alerts. Der erste erfolgreiche Lesevorgang zeichnet auf, was bereits ausgelöst ist. Nachfolgende Alerts mit dem in den **Einstellungen** gewählten Schweregrad oder darüber können Sie von jeder Seite aus benachrichtigen, einschließlich eines Tabs im Hintergrund. Das Entziehen des Zugriffs oder das Abmelden verwirft ausstehende Lesevorgänge. Eine neu autorisierte Sitzung beginnt mit ihrer eigenen Liste aktiver Alerts.

Die aktive Liste zeigt bis zu 100 der zuletzt ausgelösten Alerts mit ihrem Schweregrad, ihrer Meldung und dem Auslösezeitpunkt. Ein bestätigter Alert bleibt in der Liste, bis er behoben ist. Falls die Alerts vor dem Öffnen des Links geklärt werden, zeigt der Abschnitt an, dass keine aktiven Alerts vorliegen. Das Bestätigen eines Alerts und das Bearbeiten seiner Regel erfordern jeweils die entsprechende Berechtigung.

### Pipelines {#pipelines}

Öffnen Sie **Pipelines**, um Definitionen zu bearbeiten, und **Runs**, um die Schritte eines aufgezeichneten Durchlaufs zu prüfen. Seit 0.4.13 filtert der ausgewählte Arbeitsbereich Definitionen nach ihren aktuellen Targets und Runs nach den bei der Abnahme gespeicherten Targets. Eine Definition mit Targets in mehreren Stacks erscheint in jedem passenden Arbeitsbereich. Ein Legacy-Beleg mit nur einem Projekt erscheint unter **Alle Stacks** für dieses Projekt. In einem unterbrochenen Durchlauf können Sie über **Remote-Belege prüfen** das Target überprüfen oder über **Verbleibende Schritte fortsetzen** die geprüfte Arbeit wieder aufnehmen.

### Traces {#traces}

`/traces` – Viewer für verteilte Traces. Trace-Liste mit Filtern, Einzel-Trace-Wasserfall und Service-Map-Ansicht. Unterstützt durch `OmnitronTraces`.

### Nodes {#nodes}

`/nodes` – Flotten-Node-Inventar. Pro Node:
- Status, Hostname, Zeitstempel der letzten Sichtung.
- Uptime-Leiste (90 Tage mit grünen/gelben/roten Segmenten – unterstützt durch `getUptimeBar`).
- Der zuletzt aufgezeichnete Health-Check-Zeitpunkt aktualisiert sich mit dem Node-Status, unabhängig von der langsameren historischen Aggregation. Ein nicht verfügbarer Verlaufs-Lesevorgang behält den letzten Nachweis bei und zeigt eine Warnung an.
- SSH-Konnektivitätstest.
- Aktionen pro Node: Entleeren (Drain), Entfernen, Bearbeiten.
- **Diagnose** meldet die Cluster-Beteiligung und die von diesem Backend angekündigten Empfänger-Operationen. Fehlende Beteiligungsnachweise eines älteren Daemons werden als unbekannt angezeigt.

Unter **Nodes → Verwaltete Backend-Updates** wählt ein Administrator den Build und die Server-Reihenfolge aus. **Aus Controller-Katalog bereitstellen** verteilt eine passende versiegelte Runtime an jeden Server. Die Vorbereitung liefert sofort einen Link zurück und zeigt den Qualifizierungsfortschritt an. Prüfen Sie für jeden Server den Kandidaten, den Eigentümer und das Rollback-Ziel, bevor Sie **Geprüften Plan anwenden** auswählen. Betrachter können den Beleg erneut öffnen, um zu sehen, was abgeschlossen wurde und wo die Ausführung gestoppt hat. Siehe [Flotten-Übergabe](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) für Artefakt-Staging, CLI-Befehle und Wiederherstellung.

### Projekte {#projects}

`/projects` – Liste der registrierten Projekte. Projekte hinzufügen, scannen oder entfernen. Der Umschalter in der Kopfzeile listet diese Projekte auf.

### System {#system}

Öffnen Sie `/system`, um den Host zu inspizieren, auf dem ein Daemon läuft. **Host** wählt den verbundenen Daemon oder einen registrierten Mesh-Node aus, sofern Ihre Rolle Remote-Lesezugriffe erlaubt. Der ausgewählte Node und der Detail-Tab stehen in der URL. Jeder Messwert gibt den meldenden Host, den Erfassungszeitpunkt und die Dauer an. **Live** fragt alle fünf Sekunden ab, solange der Tab sichtbar ist. Pausieren Sie die Aktualisierung, um Werte zu vergleichen, oder nutzen Sie **Refresh system snapshot** für eine einzelne Abfrage.

Ab Omnitron 0.4.15 öffnet **Inspect storage** die Hardware-Messwerte, wenn der ausgewählte Host einen Fehler meldet. Auf dem Tab **Storage** bleiben Hardware-Zustand und Dateisystemkapazität unabhängig voneinander sichtbar. Sie können sehen, wie viele Mirror-Mitglieder synchron sind, selbst wenn ein Dateisystem noch reichlich freien Speicherplatz hat. Siehe [Einen degradierten Mirror diagnostizieren](diagnostics.md#host-storage-health).

Der Controller fordert vom ausgewählten Node über das authentifizierte Mesh dessen eigenen Snapshot an. Beide Seiten müssen diesen Lesezugriff unterstützen. Lehnt ein älterer Node die Mesh-Anmeldeinformationen ab, nennt die Seite den Node sowie die zu prüfende Berechtigung. Ein Viewer kann einen Node auswählen. Das Node-Credential darf ausschließlich für seinen eigenen Host antworten.

CPU-Auslastung, reservierter Arbeitsspeicher, der am stärksten ausgelastete Mount und der Netzwerkdurchsatz teilen sich eine kompakte Zusammenfassung. **Overview** enthält die Uptime von Host und Daemon, den Prozessspeicher, den gemeldeten Build sowie die ausklappbare Auslastung pro Kern. **Storage** listet alle gemeldeten Mounts nach Auslastung mitsamt ihren verfügbaren Bytes auf. **Network** führt die gemeldeten externen Schnittstellen mit beiden IP-Familien und der Verbindungsgeschwindigkeit auf. Bei aktualisierten Peers aggregiert die Datenrate aktive externe Schnittstellen, sobald Messwerte vorliegen. Ältere Peers melden ihren ursprünglichen Umfang der Netzwerkerfassung.

Ein unvollständiger Snapshot benennt jeden fehlenden Collector und den jeweiligen Grund. Ein nicht erreichbarer Peer behält seine eigene letzte Beobachtung mit einer Warnung bei. Ein Host-Wechsel löscht den vorherigen Messwert. Ein Snapshot, der älter als 15 Sekunden ist, wird als veraltet markiert. Eine Remote-Uhr, die mehr als 15 Sekunden vorausgeht, wird gesondert gemeldet. CLI und Agents können denselben Snapshot mit `omnitron --json system --node <id>` abrufen.

### Dashboard Builder {#dashboard-builder}

Öffnen Sie `/dashboard-builder`, wählen Sie ein Dashboard aus und klicken Sie dann auf **Edit layout**. Über **Add panel** können Sie Anwendungsanzahlen und Ressourcensummen, gespeicherte CPU- oder Speicherverläufe, Fehler und Neustarts, die Controller-Runtime oder ausgelöste Alerts auswählen. Legen Sie Titel, Breite und optional den exakten Anwendungsnamen fest. Ein Anwendungs-Panel folgt dem ausgewählten Projekt und Stack. Controller-Panels weisen ihren Geltungsbereich explizit aus.

Nutzen Sie die Optionen eines Panels, um es zu bearbeiten, nach vorne oder hinten zu verschieben oder zu entfernen. Diese Aktionen funktionieren auch über die Tastatur. Auf schmalen Bildschirmen ordnen sich die Karten einspaltig an. Die Aktion **Data** eines Diagramms öffnet die exakten zugrunde liegenden Messwerte. Verlaufsdiagramme verwenden gespeicherte Stichproben mit ihren ursprünglichen Zeitstempeln. Fehlende Stichproben hinterlassen Lücken. Eine nicht verfügbare Quelle oder eine fehlende Berechtigung wird auf dem betroffenen Panel angezeigt. Eine fehlgeschlagene Alert-Abfrage kann nicht zu einer Anzahl von null führen.

Bei pausiertem **Live**-Modus liest die Auswahl einer anderen Datenquelle oder eines anderen Verlaufszeitfensters die Daten einmalig ein. **Refresh** fordert eine weitere Abfrage an.

**Dashboard options → Settings** ändert den Namen, das Aktualisierungsintervall und das Verlaufszeitfenster. **New dashboard** startet ein leeres Board. **Duplicate** erstellt ein unabhängiges Layout. **Export layout** und **Import layout** übertragen versioniertes JSON zwischen Browsern. Importe validieren das Layout und legen ein separates Dashboard an. Layout-Änderungen werden in diesem Browser gespeichert. Falls der Speicher einen Schreibvorgang ablehnt, exportieren Sie das Sitzungs-Layout vor dem Schließen. Das Dokument enthält Panel-Definitionen und Filter. Messwerte und Berechtigungen stammen von der empfangenden Console.

### Einstellungen {#settings}

`/settings` – aktuelles Konto, Passwortänderung, Systemeinstellungen.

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

Das Access-Token wird in `sessionStorage` unter dem Schlüssel `omnitron_token` (über `SessionTokenStorage` von Prism) vorgehalten. Beim Abmelden wird es gelöscht und `OmnitronAuth.signOut({ sessionId })` aufgerufen. Die Methoden `signIn`, `validateToken`, `validateSession`, `refreshSession` und `signOut` deklarieren einen anonymen Transportzugriff. Session-IDs bleiben Bearer-Credentials; eine authentifizierte Abmeldung prüft zusätzlich die Eigentümerschaft.

## RBAC in der UI {#rbac-in-the-ui}

Die Webapp nutzt die drei menschlichen Rollen des Daemons (`viewer`, `operator`, `admin`) über `OmnitronAccess.describe()`. Die Antwort wird aus den aktiven RPC-Dekoratoren und Autorisierungsregeln erzeugt. Im Browser existiert keine unabhängig gepflegte Rollenmatrix.

| Oberfläche | Verhalten |
| --- | --- |
| Navigation und geschützte Seiten | Werden nur angezeigt, wenn die zugrunde liegende Lesemethode gewährt ist |
| Bedienelemente und Dialoge für Änderungen | Werden ausgeblendet, wenn die entsprechende RPC-Capability fehlt |
| Zugriff | Zeigt die Methodenberechtigungen des aktuellen Kontos; Steuerelemente für Administratorkonten erfordern eigene Berechtigungen |
| SSH-Workspace | Nur für Administratoren, mit Live-Sitzungs- und Eigentümerschaftsprüfungen bei jeder Operation |
| Einstellungen | Einstellungen für das aktuelle Konto bzw. die aktuelle Sitzung sowie Passwortänderungen |

`useAccess()` und `Can` nutzen typisierte `service.method`-Capabilities; `AccessBoundary` verwendet den reinen Guard-Auth-Einstieg von Prism. Eine fehlende oder fehlgeschlagene Überprüfung gewährt keinerlei Rechte. Der Daemon setzt jede Anfrage unabhängig durch. Siehe [Console-Zugriff](./access.md) für Grenzen und Erweiterungspunkte.

## Echtzeit-Ereignisfluss {#real-time-event-flow}

Die Webapp verwendet `OmnitronEvents` für Live-Updates:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.status', 'metric.tick', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.status', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe(subscriberId)
```

Die Console nutzt zwei Transporte für eine einzige Netron-API. Typisierte Aufrufe wie `OmnitronLogs.queryLogs` und `OmnitronNodes.getKernelRollout` verwenden den HTTP-Transport unter `/netron/`. Push-Ereignisse nutzen den WebSocket-Transport unter `/ws`. Der Browser authentifiziert seinen Netron-Peer und abonniert Ereignisse über `OmnitronEvents`.

Die Webapp abonniert über einen einzelnen `DaemonWsClient`
(`src/netron/ws-client.ts`), der den gemeinsamen Echtzeit-Store speist.
Die Statusleiste hält während der gesamten authentifizierten Console-Nutzung
ein Abonnement aufrecht, einschließlich des Direkteinstiegs in Access, Files oder Terminal.
Seitenabonnements teilen sich dieselbe Verbindung; das Verlassen einer Seite trennt die Statusleiste nicht.

**Live** bedeutet, dass sowohl die Authentifizierung als auch das Ereignis-Abonnement erfolgreich waren.
**Polling** bedeutet, dass Push nicht verfügbar ist und begrenztes Polling die Aktualisierungen liefert.
Das Freigeben des letzten Consumers setzt den Verbindungsstatus sofort zurück; eine zuvor
verbundene Seite kann keinen veralteten Live-Indikator zurücklassen. Eine Abmeldung sowie widerrufene
Sitzungen schließen ihre Abonnements. Diese Regeln gelten für jede autorisierte Rolle.

## Build- und Ausführungsmodi {#build--run-modes}

### Dev-Modus {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Der RPC-Client verwendet eine relative `baseUrl`, sodass der Vite-Dev-Server
die Anfragen an den Daemon weiterleitet (siehe `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (Daemon-HTTP) und `/ws` → der Netron-WebSocket-Transport
des Daemons auf `:9802`. Der Daemon muss bereits
laufen (`omnitron up`).

Der Dev-Server läuft bewusst auf `9810`, außerhalb von `9800`–`9803`.
Früher beanspruchte er `9802` – den WebSocket-Port des Daemons –, weshalb er
nicht starten konnte, während der Daemon lief, mit dem er kommunizieren sollte,
und sein eigener `/ws`-Proxy auf sich selbst zurückverwies. Melden Sie sich mit demselben Konto an, das Sie auch für den
Production-Build verwenden – die Migration `001_initial_schema` legt beim ersten Daemon-Start einen einzelnen
Benutzer `admin` mit dem Passwort `admin` an, und das
Passwort muss vor einer externen Bereitstellung über Settings → Security geändert werden. Der Console-Start fällt auf Loopback zurück, solange dieser initiale Benutzer unverändert genutzt wird. Ein Master verweigert die öffentliche TCP/HTTP/WebSocket-Registrierung, bis die Credential-Prüfung bestätigt, dass die initialen Zugangsdaten nicht mehr akzeptiert werden; auch eine nicht verfügbare Prüfung verhindert die Veröffentlichung.

### Production-Build {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Das kompilierte Bundle landet in `webapp/dist/`. Es wird **nicht** direkt
vom Daemon ausgeliefert – `omnitron webapp start` startet einen
`omnitron-nginx`-Container, der `dist/` einbindet, es auf
`:9800` bereitstellt und `/netron/*` an den HTTP-Listener des Daemons
(`:9801`) sowie `/ws` an dessen WebSocket-Transport (`:9802`) per Reverse-Proxy weiterleitet.

Ein laufender nginx-Container kann dieses Verzeichnis direkt lesen. Für die Validierung,
während die Console Datenverkehr bedient, verwenden Sie den [isolierten Build](#publishing-console-updates)
aus dem Wurzelverzeichnis des Omni-Repositorys. Das Ausgabeverzeichnis muss neu sein.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktivieren Sie Backend und Frontend gemeinsam, wenn eine Änderung neue RPC-Services hinzufügt.
`OmnitronAccess` und `OmnitronTerminal` werden beim Start des Masters registriert;
das bloße Kopieren von Browser-Assets kann sie nicht aktivieren. Planen Sie den Daemon-Neustart um
überwachte Workloads herum, prüfen Sie die neuen Services über die CLI und schalten Sie erst danach die
ausgelieferten Assets um. Halten Sie das vorherige Frontend für einen Rollback bereit.

Erfassen Sie vor dem Neustart den Status jeder Anwendung sowie den Zustand ihrer Kindprozesse,
nicht nur die aggregierte Online-Anzahl. Prüfen Sie, ob native ausführbare Dateien noch vorhanden sind,
ob der installierte Abhängigkeitsgraph die vorgesehene Titan-Instanz auflöst und
ob unveränderliche Runtime-Prüfungen erfolgreich sind. Langlebige Prozesse können weiterhin gesund bleiben,
selbst nachdem ihre Abhängigkeiten auf der Festplatte mit einem Neustart inkompatibel geworden sind.

Bewahren Sie das vorherige Backend, Frontend, die Konfiguration, einen konsistenten Datenbank-Snapshot,
Lockfiles sowie die tatsächlichen Abhängigkeits-Artefakte auf. Eine Quellcode-Revision oder ein
Hash-Manifest allein kann eine nicht archivierte, verknüpfte Entwicklungs-Runtime nicht rekonstruieren.
Ersetzen Sie nicht den alten Integritäts-Hash eines Experiments, um neue Abhängigkeiten zuzulassen;
registrieren Sie stattdessen eine eigenständige Fortsetzung und behalten Sie die bisherigen Ergebnisse bei.

Prüfen Sie nach der Aktivierung die effektiven Berechtigungen mit `omnitron access show`,
vergleichen Sie jeden zuvor laufenden Prozess mit der Baseline und kontrollieren Sie neben dem Prozessstatus
auch die Anwendungsgesundheit. Testen Sie die Admin-, Operator- und Viewer-Ansichten,
den Sitzungswiderruf sowie eine unabhängig verifizierte SSH-Verbindung. Vergewissern Sie sich, dass
Trust-Änderungen und Terminal-Lebenszyklusereignisse im Audit erscheinen. Entfernen Sie temporäre
Testkonten und schließen Sie Test-Shells nach der Überprüfung.

### Webapp öffnen {#open-the-webapp}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron webapp build` | Kompiliert das Bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Startet den `omnitron-nginx`-Container für statische Dateien und Gateway (`-f`/`--force` erstellt ihn neu) |
| `omnitron webapp stop` | Stoppt und entfernt den nginx-Container |
| `omnitron webapp status` | Meldet, ob der Console-Container läuft bzw. gesund ist |
| `omnitron webapp open` | Öffnet die laufende Webapp im Systembrowser (startet sie zuerst, falls gestoppt) |

Alle Console-Lebenszyklusbefehle unterstützen `--json` mit einem einzigen strukturierten Ergebnis
ohne Fortschrittstexte. Eine fehlgeschlagene Folgeaktion nach erfolgreichem Start wird als
`outcome: "applied"` gemeldet, statt zu implizieren, dass die Console wieder gestoppt wurde.
Verwenden Sie `omnitron --json webapp status`, um den beobachteten Container-Zustand zu prüfen;
siehe [CLI-Ausgabe und Lebenszyklus-Ergebnisse](./cli.md#webapp-console-ui).


## Projektumschalter {#project-switcher}

Die Kopfzeile zeigt den in der aktuellen URL benannten Workspace an. Nutzen Sie das Workspace-Menü, um ein Projekt erneut aufzurufen. Das Öffnen eines Links zu einem anderen Projekt führt Sie zum Eigentümer der Ressource, auch in einem neuen Tab. Die Zurück-Schaltfläche des Browsers kehrt zur vorherigen Adresse und deren Stack-Filter zurück.

## Leere und nicht verfügbare Daten {#empty--error-states}

Ein abgeschlossenes Inventar mit null Einträgen zeigt einen Leerzustand an. Ein initialer
Lesefehler zeigt die Fehlermeldung und eine Aktion zum erneuten Versuch an. Schlägt eine Aktualisierung nach einem
früheren Erfolg fehl, kennzeichnen Seiten, die den letzten Messwert beibehalten, diesen als veraltet.
Eine Zugriffsverweigerung löscht geschützte Messwerte in der betroffenen Ansicht. Eine verspätete Antwort
der vorherigen Ansicht kann sie nicht erneut befüllen. Prüfen Sie den aktuellen Workspace
und Ihre Berechtigung, bevor Sie es erneut versuchen.

## Leistungsmerkmale {#performance-characteristics}

- **Code-Splitting** – jede Seite wird mit `React.lazy` geladen.
- **HMR** – Vite + SWC; sofortiges Update im Dev-Modus.
- **Polling + Push** – Seiten fragen den Daemon intervallbasiert ab und
  der gemeinsame `zustand`-Echtzeit-Store wendet Push-Ereignisse an; keine
  TanStack-/React-Query-Cache-Schicht.
- **WebSocket** für `OmnitronEvents`-Abonnenten – ein
  `DaemonWsClient`-Socket pro Tab.

## Eine neue Seite hinzufügen {#adding-a-new-page}

1. Legen Sie die Seite unter `src/pages/` ab und registrieren Sie ihre Lazy-Route in `src/routes/index.tsx`.
2. Deklarieren Sie den System- oder Projekt-Scope der Seite, die erforderlichen RPC-Berechtigungen sowie die Stack-Filter-Unterstützung in `src/routes/navigation.tsx`. Seitenleiste, Befehlspalette und Route-Guard lesen dieselbe Definition. Verwenden Sie für Links auf Ressourcen den gemeinsamen Workspace-URL-Builder.
3. Lesen Sie Daten über den typisierten Netron-Service in `src/netron/client.ts`. Nutzen Sie das gemeinsame Inventar für Projektdaten wieder und verwenden Sie `usePolledResource` für unabhängig aktualisierte Messwerte.
4. Testen Sie den direkten Aufruf, Workspace-Wechsel sowie die am wenigsten privilegierte Rolle, die die Seite nutzen darf.

## Anti-Patterns {#anti-patterns}

- **Secrets in `localStorage` speichern.** Verwenden Sie ausschließlich das Auth-Token;
  für eigentliche Secrets ist `OmnitronSecrets` des Daemons der richtige
  Ort.
- **Polling statt Subscribing.** Wenn `OmnitronEvents`
  die Änderung bereits aussendet, nutzen Sie es — das erspart dem Daemon viele
  RPC-Roundtrips.
- **`AuthGuard` umgehen.** Jede geschützte Route sollte innerhalb
  des `<AuthGuard>`-Wrappers liegen; Ad-hoc-Authentifizierungsprüfungen pro Seite
  driften mit der Zeit auseinander.
- **Den Daemon direkt mit `fetch` aufrufen.** Verwenden Sie die typisierten
  Service-Proxys aus `src/netron/client.ts` — sie übertragen das
  Bearer-Token und liefern Ihnen durchgängige Typen aus den Daemon-DTOs.

## SSH- und Rollenverwaltung {#ssh-and-role-administration}

[SSH-Workspace](./terminal.md) bietet unabhängige Terminal-Tabs, geteilte Ansichten, Suche, Einfügeprüfung sowie einen gemeinsamen CLI-/Backend-Lebenszyklus über Xec. Er wird per Lazy-Loading geladen und bleibt nach der ersten Nutzung über Navigationswechsel hinweg gemountet.

[Zugriff](./access.md) zeigt jeder menschlichen Rolle die Policy des laufenden Daemons an. Administratoren können Konten anlegen, Rollen ändern und Sitzungen widerrufen. Kontoänderungen und ihre Audit-Zeilen werden gemeinsam festgeschrieben; Abfragen des Kontoverzeichnisses geben niemals Passwort-Hashes oder Secrets für den zweiten Faktor zurück.

## Kompakte Navigation und Scrollen {#compact-navigation-and-scrolling}

Console-Seiten verwenden einen einzigen Breadcrumb-Pfad für Standortanzeige und Navigation. Eine ausgeblendete Überschrift der ersten Ebene und der Titel des Browser-Tabs behalten den Seitennamen für die Barrierefreiheit bei. Übergeordnete Breadcrumbs nutzen clientseitiges Routing, sodass beim Navigieren zwischen Bereichen gemountete Workspaces und ihre SSH-Sitzungen erhalten bleiben. Seitenaktionen verbleiben neben dem Pfad; Inhaltsüberschriften kennzeichnen weiterhin Karten und Unterabschnitte.

Der aktive Eintrag in der Seitenleiste kennzeichnet den Bereich, zu dem die geöffnete Ressource gehört. Übergeordnete Breadcrumbs verlinken auf Inventare, die der Operator lesen darf. „Zurück“ im Browser stellt die verweisende Seite mit ihrem ursprünglichen Workspace und Filter wieder her.

Die Anwendungs-Shell nutzt den verfügbaren Viewport aus. Kopfzeile, Navigation und Statusleiste bleiben innerhalb des Fensters fixiert, während gewöhnliche Seiten im Hauptbereich scrollen. SSH-Bereiche und die Topologie-Zeichenfläche verwalten ihr internes Scrollen selbst. Die Statusleiste blendet auf schmalen Bildschirmen schrittweise sekundäre Details aus, behält jedoch Verbindungs- und Anwendungszustand bei. Prism-Theme-Tokens liefern die Farben für Terminal-Hintergrund, Text, Cursor und Auswahl.


### Feedback für Operationen {#feedback-for-operations}

Vom Benutzer ausgelöste Vorgänge reagieren unmittelbar am Ort der Aktion. Das gemeinsame
`OperationStatus` der Console zeigt den Operationsnamen, den relevanten Kontext und die verstrichene Wartezeit
an; MUI-Loading-Buttons verhindern mehrfaches Absenden. Nach zehn Sekunden weist der Status ausdrücklich darauf hin,
dass noch auf eine Bestätigung gewartet wird. Dabei handelt es sich um Warteindikatoren, nicht um Fortschrittsschätzungen.
Screenreader erhalten den Operationsstatus, ohne dass jede Sekunde eine gesprochene Aktualisierung erfolgt; Präferenzen für reduzierte Bewegung werden respektiert.

Das Öffnen und Schließen von SSH-Verbindungen, Öffnen und Speichern von Dateien, Übertragungssteuerungen, Konto- und
Rollenänderungen, Stack-Importe, Topologie-Lesevorgänge/-Pläne/-Änderungen, das Speichern von Automatisierungsdefinitionen,
Release-Bereinigungen sowie die manuelle Node-Aktualisierung verwenden dieses Feedback. Fehler verbleiben
in dem Dialog oder Workspace, in dem die Operation angefordert wurde. Mutationen werden nicht
automatisch wiederholt. Ein Request-Timeout darf nicht als Beweis dafür dargestellt werden, dass die
Remote-Operation fehlgeschlagen ist oder abgebrochen wurde.

Während einer Hintergrundaktualisierung kann die aktuelle autorisierte Ansicht den letzten
erfolgreichen Messwert beibehalten. Eine explizite Aktualisierung zeigt ihren eigenen Wartezustand an. Übertragungen
übernehmen den Byte-/Dateifortschritt vom Daemon; ein Upload, der auf die Veröffentlichung wartet,
bedeutet noch keinen Abschluss, nur weil alle Bytes übertragen wurden.

Der Design-Vertrag für jede neue Aktion ist identisch: sofortige Rückmeldung,
ein wahrheitsgemäßer Wartezustand, ein bestätigtes Ergebnis oder ein handlungsorientierter Fehler sowie Details
auf Abruf. Belassen Sie das primäre Feedback neben dem auslösenden Steuerelement; vermeiden Sie doppelte
Banner und Dialoge. Ein unbekannter Abschluss ist ein eigenständiger Zustand, niemals ein Erfolg oder ein
erfundener Prozentwert. Tastaturfokus und barrierefreie Statusansagen sind
Teil der Aktion, kein zusätzlicher Interaktionsmodus.

CLI und Agents müssen dieselben Ergebniskategorien und Diagnose-IDs erhalten wie die
Console. In HTTP-RPC unterscheiden stabile numerische Fehler zwischen verweigertem Zugriff (403), verlorener
Identität (401), Konflikten (409) und nicht verfügbarer Autorität (503). Weder ein Lade-Spinner
noch eine englische Fehlermeldung stellt einen Automatisierungsvertrag dar.

### Ein aufgeklapptes Log-Ereignis lesen {#reading-an-expanded-log-event}

Ein aufgeklapptes Ereignis setzt die ausgewählte Zeile auf einer gemeinsamen Fläche fort, mit einem schmalen Level-Akzent
und ausgerichtetem Kontext, getrennt durch dünne Trennlinien. Mehrzeilige Nachrichten behalten
Zeilenumbrüche bei und lange Tokens werden innerhalb des Viewports umgebrochen. In schmalen Fenstern rückt die
Nachricht unter Zeitstempel, Anwendung und Level, und Metadatenfelder werden gestapelt.

**Eingabe** oder **Leertaste** auf der Zeile klappt das Ereignis auf. **Escape** klappt das Ereignis wieder zu und
setzt den Fokus zurück auf das Aufklapp-Element. Anwendungsfelder, Ereignis- und Erfassungszeiten,
Quell-Stream, Trace und Labels bleiben lesbar, ohne dass eine JSON-Karte geöffnet werden muss.
**Raw event** zeigt den vollständigen Originaldatensatz einschließlich Erfassungssequenz
und Empfangsmetadaten an. **Copy JSON** kopiert diesen Datensatz und meldet Fehler der Zwischenablage
mit einem Fallback auf auswählbaren Text.

### Tabellen, Filter und Overlays {#tables-filters-and-overlays}

Die gemeinsamen Prism-Komponenten `Table` und `AdminDataTable` halten horizontales Scrollen innerhalb von
`TableViewport` gekapselt. Fokussieren Sie einen benannten Tabellenbereich, um mit der Tastatur zu scrollen; Zeilen mit
`onRowClick` akzeptieren ebenfalls Eingabe und Leertaste, ohne verschachtelte Links oder
Schaltflächen abzufangen. Die Paginierung bleibt außerhalb der scrollenden Zeilen und ordnet sich neu an, wenn ihr
Container schmal ist. `maxHeight` begrenzt die Zeilen, nicht die Paginierung. Die Console gibt
breiten betrieblichen Tabellen eine lesbare Mindestbreite, anstatt ihre
Spalten in das Fenster zu zwängen.

Audit ist eine nur für Administratoren zugängliche Historie der Control-Plane-Aktionen über alle Projekte hinweg;
der Workspace-Umschalter schränkt sie nicht ein. Filter für Ressource, Aktion und Akteur
sind explizit. Jede Zeile zeigt einen kompakten Zeitstempel, Aktion, Ergebnis und Akteur.
Klappen Sie sie per Klick, Eingabe oder Leertaste auf, um den genauen Zeitpunkt, die Ressource, den Ursprung und
strukturierte Details über denselben Feld-Renderer wie bei Anwendungs-Logs zu lesen. Escape
klappt die Details wieder zu. Lange Kennungen werden innerhalb der Zeile umgebrochen.

Akteur-Badges behalten die Unterscheidung zwischen **Local client** (`omnitron-local`,
CLI oder MCP über den privaten Unix-Socket zugelassen), **System** (eigene Aktion des
Daemons), **Service** (ein anderer Control-Plane-Principal) und **User** (ein Console-Konto)
bei. Die vollständige gespeicherte Identität bleibt in den Details verfügbar; ein Badge
erfindet keinen Benutzernamen und führt keine unterschiedlichen Principals zusammen.

**Load older** friert die sichtbare Seite ein und folgt der ID des letzten Eintrags. Der
Server ordnet zeitgleiche Einträge nach ID und vergleicht Zeitstempel innerhalb von PostgreSQL,
sodass die geringere Zeitstempel-Genauigkeit von JavaScript keine Datensätze überspringen kann. **Resume** oder
**Refresh** kehrt zur neuesten Seite zurück. Ein gelöschter Cursor erfordert eine Aktualisierung;
eine nicht verfügbare Historie wird nicht als leeres, intaktes Protokoll dargestellt. Strukturierte
Details sind begrenzt und Zugangsdaten werden sowohl beim Schreiben als auch beim Lesen geschwärzt,
einschließlich verschachtelter Arrays aus älteren Datensätzen. Historische `[object]`-Platzhalter
können keine Informationen wiederherstellen, die nie gespeichert wurden.

Access verwendet ein kompaktes Konto-Aktionsmenü, eine einklappbare Rollenreferenz sowie eine
löschbare Berechtigungssuche mit einem expliziten Zustand für fehlende Treffer. Berechtigungen stammen weiterhin
vom Daemon; eine visuelle Neuanordnung ändert nichts an der Policy.

Formulare und Menüs erben die MUI-Überschreibungen von Prism. Dialoge füllen kleine Viewports mithilfe von
`100dvh`; ihr Inhalt scrollt, während Aktionsschaltflächen erreichbar bleiben. Lange
Menübeschriftungen brechen um, Formularpaare stapeln sich in kleinen Fenstern, und sekundäre Kontoaktionen
geben beim Schließen den Tastaturfokus an ihren Auslöser zurück. Öffnen Sie einen Bestätigungsdialog,
um eine Operation zu prüfen; das bloße Öffnen eines Menüs oder Formulars führt sie noch nicht aus.

Die Workspace-Auswahl verwendet dasselbe MUI-Menü und dieselben Prism-Abstände wie Zeilenaktionen,
Select-Steuerelemente und Kontextmenüs. Menügruppen haben symmetrische Trennlinienabstände,
und das Menü scrollt innerhalb des Viewports als ein einziger Tastaturbereich. Die Pfeiltasten
bewegen zwischen den Einträgen; Pos1/Ende springen zum Anfang bzw. Ende. **Add project** öffnet das bestehende
Registrierungsformular und wird nur bei vorhandenem `OmnitronProject.addProject` angeboten; das Öffnen
des Formulars registriert noch nichts.

Führen Sie alle Console-Tests mit `pnpm --dir apps/omnitron/webapp test` aus. Dieser Befehl
umfasst sowohl `test/webapp` als auch kolokalisierte `webapp/src`-Tests unter Verwendung derselben Aliase
wie die Paket-Suite, einschließlich realer Verbindungspunkte von Topologie-Nodes.

Die Console übergibt das gemeinsame `omnitronTheme` von Prism an `PrismProvider`. Das Theme liefert die hellen und dunklen Oberflächen, die Komponentengeometrie und die Interaktionszustände.

## Automatisierungs-Workspace {#automation-workspace}

Administratoren verwenden **Pipelines**, um Task-Abhängigkeiten zu bearbeiten, Ausführungsziele auszuwählen und eine exakte Definition zu prüfen, bevor sie einen Lauf starten. Öffnen Sie einen aufgezeichneten Lauf, um seine Schritte und Ausgaben zu inspizieren. [Pipeline-Ausführung und -Wiederherstellung](./automation.md)

**Flows** verbindet Quellen, Entscheidungen und Ausgaben. Ein Administrator kann ein Beispielereignis testen und die vorgeschlagene Auswirkung prüfen, bevor der Graph im ausgewählten Workspace aktiviert wird. [Einen Event-Flow erstellen](./flows.md)

**Agent Studio** verbindet einen Operator über lokale Subscription-Konnektoren mit einem Team. Im System-Workspace kann ein Interview einen Projekt-Starter empfehlen. In einem Projekt-Workspace gehört die Konversation zu diesem Projekt und kann auf einen Stack beschränkt werden. Der Operator prüft den Vorschlag. Dateierstellung und Deployment nutzen die Berechtigungen und den Prüfprozess ihrer jeweiligen Services. [Agent Studio ausprobieren](./studio.md#try-agent-studio)

## Watch-Konfiguration {#watch-configuration}

Das erneute Aktivieren von Watch verwendet die zuletzt akzeptierte Boot- oder Reload-Konfiguration des Daemons, einschließlich einer Konfiguration, die aus einem registrierten Projekt ausgewählt wurde. Es sucht nicht erneut nach einer unzusammenhängenden Konfiguration im Arbeitsverzeichnis des Aufrufers. Build-Watcher für registrierte Anwendungen erscheinen im selben Watch-Status wie klassische Datei-Watcher.

Das Einlesen von Definitionen, initiale Builds und Watch-Rebuilds lösen Compiler-Quelllabels
und Diagnosen relativ zum Quelleinstiegspunkt auf. Sie hängen nicht vom
Arbeitsverzeichnis des Controller-Prozesses ab. Der Quellcode von Workspace-Paketen wird
unter derselben Auflösungsrichtlinie kompiliert; installierte Pakete behalten ihre Runtime-Abhängigkeitsidentität.


## Datei-Workspace {#file-workspace}

[Dateien](./files.md) bietet zwei unabhängige Node-Speicherorte in Tabs, versionsgeprüfte Textbearbeitung und dauerhafte Node-übergreifende Kopiervorgänge. Prism-Tabs und Tabellen-Viewports teilen sich die Console-Shell; CodeMirror wird erst geladen, wenn ein Dokument geöffnet wird. Schmale Fenster behalten beide Bereiche hinter einem A/B-Umschalter bei. Der Standard-Export ist `/`, begrenzt durch Administratorautorisierung und das OS-Konto des Daemons; die Node-Konfiguration kann Stammverzeichnisse einschränken, schreibgeschützt machen oder den Zugriff deaktivieren. Die Auswahl eines Verzeichnisses bietet explizite Modi für Archivdateien sowie Packen-und-Wiederherstellen, wobei die Formate auf den gewählten Nodes geprüft werden. Der Übertragungsfortschritt unterscheidet zwischen Snapshots, Kodierung, Netzwerk-Bytes, Wiederherstellung und unvollständiger Veröffentlichung; bei Bereinigungsfehlern steht eine eigene Wiederholungsaktion zur Verfügung.


## Gemeinsame API-Verträge {#shared-api-contracts}

Console und CLI teilen sich die von `@omnitron-dev/omnitron/dto/services` exportierten Wire-Verträge. Backup-Abdeckung, Audit-Abfragen, Node-Zustand, Rollout-Fortschritt und Release-Build-Fortschritt werden in der gemeinsamen DTO-Schicht deklariert; die Daemon-Implementierungen verwenden dieselben Definitionen. Bestehende Service-Typexporte bleiben aus Kompatibilitätsgründen verfügbar. Das Typechecking der Console lädt keine Daemon-, Datenbank- oder Service-Implementierungen, und ein Compiler-Graph-Regressionstest erzwingt diese Grenze.

## Console-Updates veröffentlichen {#publishing-console-updates}

In einem Quellcode-Checkout führt `pnpm --filter @omnitron/console build` vor der Veröffentlichung eine Typprüfung durch und erstellt das Build in einem temporären Verzeichnis. `omnitron webapp build` verwendet denselben Pfad. Dabei lässt es Vite niemals das Verzeichnis leeren, das nginx gerade ausliefert.

Assets mit Hash werden aufgenommen, bevor das neue HTML atomar ersetzt wird, während das gemountete Verzeichnis an Ort und Stelle bleibt. Bestehende URLs können ihre Bytes nicht ändern. Der Publisher behält mindestens drei Generationen und eine siebentägige Schonfrist; bei der Bereinigung werden nur Dateien entfernt, die im Publikations-Ledger erfasst sind und deren Bytes unverändert geblieben sind. Unbeteiligte Dateien werden niemals gelöscht. Das Ledger und ein exklusiver Schreib-Lock liegen neben `dist`, außerhalb des Web-Roots. Ein abgebrochener Publisher hinterlässt einen Lock mit seiner PID zur Überprüfung; vergewissern Sie sich, dass der Prozess beendet wurde, bevor Sie ihn entfernen.

Der Runtime-Freezer lehnt ein Paket ab, das ein `webapp`-Verzeichnis ohne `webapp/dist/index.html` enthält. Binden Sie vor dem Einfrieren die vollständige vorab erstellte Console ein; ein bewusst Headless-betriebenes Paket lässt `webapp` vollständig weg. Ändern Sie niemals eine versiegelte Runtime, um fehlende Assets hinzuzufügen: Bereiten Sie ein vollständiges Artefakt vor, überprüfen Sie es, aktivieren Sie es anschließend über den Workflow [Backend-Übergabe](./backend-handoff.md) und gleichen Sie den Console-Container mit `omnitron webapp start` ab.

Nur erfolgreiche Asset-Antworten werden gecacht: URLs mit Content-Hash sind unveränderlich; Assets ohne Hash erfordern nach einer Stunde eine Revalidierung. Fehlgeschlagene Antworten, einschließlich fehlender Chunks (404), verwenden `Cache-Control: no-store`. Dies verhindert, dass eine vorübergehend fehlende Datei einen Browser nach der Wiederherstellung auf einer fehlgeschlagenen Route festhält. Browser, die solche Fehler aus älteren Versionen gecacht haben, erfordern möglicherweise ein erzwungenes Neuladen (Hard Reload).

Ein geöffneter Tab behält seinen geladenen Build bei. Console vergleicht seine Build-ID mithilfe des [Prism-Update-Monitors](../frontend/prism/components.md#update-notices) mit der Version in `/console-version.json`. Zwei Hinweise bieten aus unterschiedlichen Gründen **Neu laden** an.

- **Console-Update verfügbar.** Der Server hat eine andere Build-ID gemeldet.
- **Diese Seite konnte nicht geladen werden.** Eine Ressource konnte nicht geladen werden. Prüfen Sie die Verbindung, bevor Sie davon ausgehen, dass ein neuer Build verfügbar ist.

Bei einer fehlgeschlagenen Route bleiben geöffnete Editoren und Terminals eingehängt. Speichern Sie Ihren Entwurf und prüfen Sie ausstehende Vorgänge, bevor Sie **Neu laden** wählen. Der Schutz vor ungespeicherten Änderungen des Dateieditors gilt auch für ein explizites Neuladen. Console aktualisiert die Seite nicht automatisch und wiederholt auch keinen Befehl.

Verwenden Sie vom Omni-Quellverzeichnis aus `pnpm exec xec build-console --out-dir` mit einem neuen Zielverzeichnis, um einen Kandidaten zu prüfen, zu bundeln und mit einem Zeitstempel zu versehen. Um aus einem geprüften Checkout heraus zu veröffentlichen, führen Sie den folgenden Befehl aus. Er erstellt den Build erneut und aktualisiert `webapp/dist` dieses Checkouts.

```bash
pnpm exec xec build-console
```

Bewahren Sie den vorherigen geprüften Checkout, den Lock und die Assets für eine Wiederherstellung auf. Ein reines Console-Update startet weder den Daemon noch Anwendungen oder Experiment-Worker neu. Das Aktualisieren von Backend-Code bleibt ein separater [Daemon-Wartungsvorgang](./daemon.md#updating-a-source-runtime).

Console konfiguriert die von Prism verwendete Chart-Engine mit den Linien-/Flächen- und Balken-Renderern, Legenden, Tastaturinteraktion, Symbolleiste, Exporten und Annotationen. Andere Prism-Konsumenten behalten ihre Standard-Engine bei. Fügen Sie weitere Chart-Importe in `src/charts.ts` von Console hinzu, wenn Sie einen anderen Chart-Typ einführen. MUI-/Emotion-Chunks bewahren die Initialisierungsreihenfolge der Quellen; testen Sie die erstellte App nach Änderungen an den Chunking-Regeln in einem Browser und verlassen Sie sich nicht allein auf einen erfolgreichen Exit-Code des Bundlers.

Die Regressionstest-Suite des Publishers deckt unterbrochene HTML-Ersetzungen, bestehende Assets geöffneter Tabs, Konflikte unveränderlicher URLs und die begrenzte Aufbewahrung ab. Führen Sie sie mit `pnpm --filter @omnitron-dev/omnitron test:console-publication` aus.

### Historische Abdeckung in der Node-Diagnose {#historical-coverage-in-node-diagnostics}

Die Replikationsanzeige trennt eine gesunde aktuelle Warteschlange von der Abdeckung vor der Einführung dauerhafter Empfangsbelege. Klappen Sie **Verlauf vor Belegen · Abdeckung und Lücken** für jeden geprüften Quellbereich, geprüfte/erwartete Zeilen, vorhandene und wiederhergestellte Datensätze, Prüfzeitpunkt, beibehaltene Präzision und nicht verfügbare frühere Historie auf. Dies nutzt dieselben Nachweise wie `omnitron node check`; siehe das [Wiederherstellungsverfahren](./cluster.md#history-before-delivery-receipts).

Wenn eine geprüfte Wiederherstellung eine bekannte Lücke schließt, zeigt die Detailansicht deren Begründung, den Prüfzeitpunkt und die separate Nachweisquelle an. Das ursprüngliche Audit bleibt verfügbar; eine ungelöste Warnung wird durch eine erfolgreiche Messung der aktuellen Warteschlange nicht aufgehoben.


### Live-Log-Tail und vollständiger Verlauf {#live-log-tail-and-complete-history}

Die Anwendungskarte startet mit bis zu 200 Logeinträgen. Mit einem Cursor fragt der Live-Tail im Zwei-Sekunden-Takt mit einem begrenzten Fenster von bis zu 50 passenden Ereignissen pro Abfrage ab und hält bis zu 2.000 Zeilen im Browser vor. Ein gefülltes Fenster wird ausdrücklich markiert: Ein Burst kann mehr Ereignisse umfassen, als der Tail anzeigt. Verwenden Sie einen historischen Zeitraum und Seitennummerierung für den vollständigen gespeicherten Datenbankbestand, einschließlich verspätet eintreffender Ereignisse mit früheren Quellzeitstempeln. Die Indikatoren für Erfassung/Journal und Datenbankbestätigung beschreiben die dauerhafte Speicherung unabhängig von dieser begrenzten Anzeige. Ein gesunder Ingestion-Indikator bedeutet nicht, dass jede gespeicherte Zeile derzeit auf dem Bildschirm sichtbar ist.


### Releases und aktuelle Deployments {#releases-and-current-deployments}

Die Ansicht **Deployment-Status** unter „Releases“ und in den Stack-Details kombiniert den bestehenden Projektbestand mit dem Deployment-Verlauf. Sie zeigt die tatsächliche Anzahl laufender/konfigurierter Anwendungen jedes Stacks sowie die Erreichbarkeit der Nodes. Das zuletzt aufgezeichnete Deployment ist separat datiert und verlinkt. Die Anzahl der im Controller gespeicherten Artefakte verwendet den ausgewählten Projektfilter. Das Erstellen eines Artefakts startet keinen Stack.

**Verlauf: test** ist eine neutrale Verlaufsbezeichnung. **Git: kein Remote-Branch** beschreibt eine Beobachtung der Versionskontrolle zum Build-Zeitpunkt und kein lokales Deployment. Prozesse, die ihr aktuelles Release nicht attestieren, zeigen **Aktuelles Release nicht gemeldet**. Fehlgeschlagene Lesevorgänge und nicht erreichbare Nodes bleiben unbekannt. Bestandsaktualisierungen verwenden den gemeinsamen Workspace-Store erneut; ein Projektwechsel verwirft verspätete Antworten des alten Workspace.

Verifizierte Startbelege erscheinen getrennt vom Deployment-Verlauf, mit Abdeckung pro Node und konkreten Gründen für fehlende oder widersprüchliche Nachweise. **Installierte Dateien prüfen** startet einen expliziten schreibgeschützten Vergleich mit aufbewahrten Archiven. Die Aktion zeigt den Fortschritt an und hält ihr mit Zeitstempel versehenes Ergebnis getrennt von der Startidentität: Geänderte installierte Dateien, mehrdeutige Basis-Releases und nicht unterstützte Node-Backends werden nicht zu einem verifizierten laufenden Release. Übereinstimmende Einstiegspunkte werden als Teilprüfungen gekennzeichnet, nicht als vollständige Installationsintegrität.

`omnitron release status <project>` nutzt dasselbe Lesemodell; fügen Sie `--inspect-installed` für denselben On-Demand-Vergleich auf der Festplatte hinzu. Siehe [Releases und Verifizierung](./releases.md#understand-what-is-built-and-what-is-running) für Nachweisgrenzen, JSON und Exit-Codes.

## Siehe auch {#see-also}

- [CLI](./cli.md) — dieselbe Bedienoberfläche im Terminal
- [Services-Referenz](./services-reference.md) — jeder RPC, den die Webapp nutzt
- [Architektur](./architecture.md) — wo die Webapp angesiedelt ist
- [Prism](../frontend/prism/index.md) — stellt den von der Webapp genutzten RPC-Client `@omnitron-dev/prism/netron` sowie ausgewählte UI-Komponenten bereit (der Großteil der UI basiert auf MUI)
- [netron-browser](../frontend/netron/browser.md) — der zugrunde liegende Browser-RPC-Transport, auf dem der netron-Client von Prism aufbaut
