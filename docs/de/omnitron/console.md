---
sidebar_position: 11
id: "de/omnitron/console"
slug: "/de/docs/omnitron/console"
title: "Web-Konsole"
description: "Finden Sie die richtige Anwendung, lesen Sie Readiness und Metriken gemeinsam aus und vergleichen Sie eine Console-Ansicht mit einer schreibgeschützten CLI-Prüfung."
locale: "de"
canonicalId: "omnitron/console"
canonicalSha256: "72416ecc39e01b49"
---

# Web-Konsole {#web-console}

Console hilft Ihnen bei der Beantwortung zweier unterschiedlicher Fragen. **Ist der Prozess online?**
Prüfen Sie seine Instanz und Generation. **Kann er Traffic verarbeiten?** Untersuchen Sie die
Readiness-Prüfungen der Anwendung und deren jeweils letzte Beobachtung.

Führen Sie auf einer von Ihnen betriebenen Installation zuerst `omnitron webapp status` aus.
Wenn Console läuft, öffnen Sie die URL aus diesem Bericht und melden Sie sich an. Die Kurzform
`omnitron webapp open` kann auch eine temporäre Console-Instanz starten, falls sie gestoppt ist.
Verwenden Sie den Status-Befehl für eine schreibgeschützte Prüfung.

Dieser Leitfaden orientiert sich an [Console 0.4.41](https://github.com/omnitron-dev/omni/tree/v0.4.41/apps/omnitron/webapp).
Die Anwendung nutzt dieselben Netron-RPC-Dienste wie die CLI. Der ausgewählte Workspace
und Ihre Berechtigungen bestimmen, welche Daten und Aktionen verfügbar sind.

## Eine Warnung auslesen {#read-a-warning}

Die Screenshots verwenden Beispieldaten aus einem Preview-Build von Console.
Vergleichen Sie den Stack, die Readiness und die Metriken. Wählen Sie ein Bild aus, um es in voller Größe zu öffnen.

<ConsoleGuide hydrate="visible" locale="de" />

1. Vergleichen Sie unter **Sample → staging → Overview** die Bereiche **Process** und **Health**
   für `search`. Alle sieben Anwendungen sind online. Eine meldet eine Warnung.
2. Öffnen Sie **search → Overview**. Vier von fünf Prüfungen sind erfolgreich. Die Index-Warteschlange
   meldet 42 wartende Dokumente, wobei das älteste vor 35 Sekunden eingereiht wurde.
3. Öffnen Sie **Metrics**. Drei Anfragen haben seit dem Prozessstart einen 5xx-Status zurückgegeben.
   Die Latenz-Kachel deckt 60 Sekunden ab und die Diagramme zeigen fünf Minuten.
   Allein anhand dieser Gesamtzahl lassen sich die Fehler zeitlich nicht einordnen.
4. Nutzen Sie **View logs** in der Anwendungsübersicht, um den Zeitraum
   rund um die Warnung zu untersuchen. Prüfen Sie, ob sich die Warteschlange
   leert, bevor Sie einen Neustart in Betracht ziehen. Die Anzahl allein sagt Ihnen nicht,
   ob die Indexierung ins Stocken geraten ist.

Für eine zweite Ansicht desselben Stacks verwenden Sie den
[schreibgeschützten Befehls-Builder](./cli.md#inspect-one-stack) mit dem Projekt
`sample` und dem Stack `staging`. Falls einer der beiden Namen von Ihrem aktuellen
Ziel abweicht, wechseln Sie zuerst den Workspace.

### Welchen Start lese ich gerade? {#which-launch}

Lesen Sie in der lokalen Anwendungskarte **Runtime → Generation** zusammen mit dem
Controller-Handle und der Prozess-ID aus. Eine Anwendung kann ihren Namen über einen
Neustart hinweg behalten. Prüfen Sie diese drei Bereiche, bevor Sie eine Schlussfolgerung ziehen.

| Bereich | Was der Messwert abdeckt | Nächste Schritte |
| --- | --- | --- |
| **Overview** | Prozesszustand und Readiness sind getrennt. Ein Bericht aus einer anderen Generation kann diesen Start nicht verifizieren. | Lesen Sie Warnungen und Fehler zuerst. Wenn der Bericht abgelaufen ist oder die Aktualisierung fehlgeschlagen ist, prüfen Sie den Zeitstempel, bevor Sie sich auf frühere Ergebnisse verlassen. |
| **Logs** | Der Tail folgt dem lokalen Anwendungs-Handle. Er kann sich über mehrere Starts erstrecken. | Vergleichen Sie die Zeitstempel mit dem Startzeitpunkt. Verwenden Sie **Pause**, um ein stabiles Zeitfenster zu lesen, und **Refresh logs**, um einmalig abzurufen. |
| **Metrics** | Die Aggregation gilt für das lokale Handle. Der CPU- und Speicherverlauf erfordert eine separate Berechtigung. | Wählen Sie **History** und dann **Data** für die aktuellen, durchschnittlichen und Spitzenwerte. Ein Gedankenstrich bedeutet, dass kein aktueller Messwert vorliegt. Eine Null bedeutet eine gemessene Null. |

**View logs** verschiebt den Fokus auf den Tab „Logs“. Setzen Sie ein Lesezeichen für die Anwendungs-URL
mit `?tab=logs` oder `?tab=metrics`. Suchtext wird nicht in der URL gespeichert.
Ein Bereichswechsel stoppt die Hintergrund-Lesevorgänge des vorherigen Bereichs.

## Workspace- und Stack-Bereich {#workspace-and-stack-scope}

**Omnitron** zeigt den Controller und seine lokalen Prozesse. **Projects** öffnet die Registry. Wählen Sie ein Projekt aus, um mit dessen Stacks, Anwendungen und Deployments zu arbeiten. Seiten wie **Logs** und **Topology** stehen in beiden Workspaces zur Verfügung und zeigen den jeweiligen Bestand.

Angenommen, die Projekte `reports` und `billing` betreiben beide eine Anwendung namens `api` in einem `dev`-Stack. Öffnen Sie in der System-**Overview** die Zeile `reports/dev/api`. Das Ziel ist `/projects/reports/apps/dev/api`. Die Kopfzeile identifiziert das Projekt und **Applications** ist in der Seitenleiste aktiv. Bei vorhandenem Bestandszugriff öffnet das übergeordnete Breadcrumb-Element die Anwendungsliste. Ein geteilter Link, ein neuer Tab und ein Neuladen verweisen alle auf dieselbe Anwendung. Mit „Zurück“ im Browser kehren Sie zu dem Workspace zurück, von dem Sie gekommen sind.

Wählen Sie **All stacks**, um den gesamten Bestand eines Projekts anzuzeigen. Wählen Sie einen Stack aus, um die Listen einzugrenzen, zum Beispiel `/projects/reports/apps?stack=dev`. Stack-Details haben eine eigene Adresse, etwa `/projects/reports/stacks/dev`. Ein Release gehört zu seinem Build-Projekt und kann Beobachtungen aus mehreren Stacks enthalten. Die Auswahl eines Stacks grenzt diese Beobachtungen ein und legt das initiale Deployment-Ziel fest.

Das Workspace-Badge zählt die Stacks des Projekts. Die Fußzeile fasst den aktuellen Bereich zusammen. Auf schmalen Bildschirmen zeigt die Kopfzeile nur den Stack-Namen an. Öffnen Sie die Auswahl, um einen langen Namen vollständig zu lesen.

## Konsistente Platzierung von Aktionen {#consistent-action-placement}

Horizontale Karten- und Zeilensteuerelemente platzieren Entfernungsaktionen am vorderen Rand, mit zusätzlichem
Abstand vor regulären Befehlen. Kartenfußzeilen halten diese regulären Befehle
am hinteren Rand zusammen, und Gruppen brechen auf schmalen Bildschirmen um. Reine Symbol-Steuerelemente
geben ihre Aktion und Ressource für assistive Technologien an.

Überlaufmenüs verwenden die gemeinsame Komponente `RowActions`: reguläre Befehle zuerst,
destruktive Befehle zuletzt hinter einer Trennlinie. Die Tastaturnavigation folgt dieser
Reihenfolge und Escape kehrt zum Auslöser zurück. Bestätigungsdialoge behalten „Abbrechen“
vor der expliziten destruktiven Bestätigung. Das Neuanordnen von Steuerelementen entfernt niemals
Rollenprüfungen, Eigentümerbeschränkungen, deaktivierte Zustände oder Bestätigungsschritte.

## Ein einheitliches Tastaturmodell {#one-keyboard-model}

Console verwendet drei Fokusebenen: **Console → Workspace-Bereich → Steuerelement**.
Der sichtbare Fokusring markiert das aktive Steuerelement; die Dateiauswahl ist unabhängig vom
Cursor. Die Befehlspalette nutzt dieselbe autorisierte Navigation wie die Seitenleiste.
Tastaturbefehle rufen die vorhandenen Aktionen auf und wahren Berechtigungsprüfungen,
Bestätigungsdialoge sowie deaktivierte Zustände.

| Bereich | Tasten | Aktion |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Eine verfügbare Seite oder einen Befehl suchen |
| Console | Ctrl/Cmd+/ | Die Tastaturübersicht öffnen |
| Bereiche | F6 / Shift+F6 | Vorwärts / rückwärts zwischen Navigation, Werkzeugen, Tabellen und Workspaces wechseln |
| Aktuelle Ansicht | `/`, R | Die verfügbare Suche fokussieren; die aktuelle Ansicht aktualisieren |
| Steuerelemente | Tab / Shift+Tab | Zwischen Steuerelementen wechseln; Pfeiltasten bedienen Tabs und Menüs |
| Tabellen | Up/Down, Home/End, Page Up/Down | Zeilen durchsuchen; Enter öffnet, Space wählt aus, Escape kehrt zum Viewport zurück |
| Dateiliste | Tab / Shift+Tab | Einen Bereich bei seiner Dateiliste betreten; zwischen A/B wechseln, auch auf schmalen Bildschirmen |
| Dateien | Escape | Zwischen der Dateiliste und ihren Steuerelementen wechseln |
| Dateiliste | Shift+Up/Down, Space, Ctrl/Cmd+A | Auswahl erweitern, eine Datei umschalten, geladene Einträge auswählen |
| Dateien | Enter, Left/Right, Alt+Left/Right | Öffnen, übergeordnetes/ausgewähltes Verzeichnis, Verzeichnisverlauf |
| Dateien | Ctrl/Cmd+L | Den aktuellen Pfad bearbeiten |
| Dateien | F2, F4, F5, Delete | Umbenennen, öffnen/bearbeiten, in den anderen Bereich kopieren, in den Papierkorb verschieben |
| Logs | Home | Zu den neuesten angezeigten Logs springen |
| Topologie | 0, 1 | Den Graphen einpassen, lesbaren Maßstab wiederherstellen |

Beim Betreten eines Dateibereichs per Tab aus der Seitenleiste, per F6 oder durch programmatischen Fokus landet der Fokus auf
der Dateiliste, genau wie beim Auswählen einer Zeile mit dem Mauszeiger. Tab wechselt anschließend zwischen A und B.
Escape wechselt zu den Bereichswerkzeugen, wo die reguläre Tab-Navigation verfügbar ist; Escape
kehrt zur Liste zurück. Ein Klick auf ein Eingabe- oder Auswahlfeld behält bewusst sein
natives Verhalten bei. F6 wechselt zwischen Workspace-Bereichen, wobei verschachtelte Breadcrumbs ausgeschlossen sind.
Zudem verlässt F6 die SSH-Eingabe; in einem Editor-Dialog durchläuft es die Tabs, Werkzeuge
und das Dokument dieses Dialogs, niemals jedoch Hintergrund-Steuerelemente. Deren übrige Tastenkombinationen und Texteingaben verbleiben in dieser Oberfläche;
Console fängt getippte Befehle, komponierten Text oder bereits behandelte Tastenereignisse nicht ab.
Dialoge setzen Hintergrundbefehle aus. Ein beibehaltener, ausgeblendeter Files- oder SSH-Workspace
kann keine Tastenkombinationen für eine andere Seite ausführen.

Die Befehlspalette verwendet Prism `CommandPalette`; das gemeinsame Tabellen- und Suchverhalten
stammt aus Prism `TableViewport` und `SearchInput`. Neue Console-Abschnitte sollten
diese Bausteine sowie `data-keyboard-region` für sinnvolle Bereiche nutzen. Vorhandene
Such-/Aktualisierungs-Buttons können `data-console-command` bereitstellen; spezialisierte Workspaces
registrieren Kontextaktionen mit `useConsoleActions`, die nur aktiviert sind, solange sie sichtbar sind.
Vermeiden Sie die Installation eines weiteren globalen Keydown-Listeners. Teilen Sie den Callback jedes Befehls
mit dem zugehörigen Zeiger-Steuerelement und prüfen Sie Berechtigungen an der RPC-Grenze erneut.

## Abhängigkeitsnachweise in der Topologie {#dependency-evidence-in-topology}

Die Topologie kombiniert gemessene Prozess-/Container-Zustände mit konfigurierten Beziehungen.
`OmnitronProject.getTopology` verwendet dieselben Anwendungsdefinitionen, denselben Infrastruktur-Resolver,
dieselbe Umgebungs-Rangfolge und dieselben Stack-Vault-Referenzen wie der Launch-Builder.
Schreibgeschützte Diagnosen verwenden erfasste Bootstrap-Metadaten und Konfigurationsdateien;
sie importieren niemals Anwendungs-Bootstraps und kompilieren keinen Anwendungsquellcode. Metadaten
bleiben über Backend-Übergaben hinweg erhalten. Wenn keine erfasste Deklaration verfügbar ist,
werden Datei-/Umgebungsabhängigkeiten dennoch angezeigt und die Abdeckung als unvollständig markiert.
Es werden Datenbank-, Redis-, S3- und deklarierte Dienst-Endpunkte sowie `dependsOn` extrahiert.
Eine separate Graph-Konfiguration ist nicht erforderlich. Gemeinsam genutzte Dienste erhalten Verknüpfungen von
jedem Consumer; externe Endpunkte sind separate Knoten mit dem Status **configured / unknown**,
bis unabhängige Runtime-Nachweise vorliegen.
Ein lokaler Loopback-Endpunkt kann einem gemeinsam genutzten Container in einem anderen Projekt auf
demselben Daemon zugeordnet werden, wenn sein Dienst und der veröffentlichte Port genau einen Provider eindeutig identifizieren.
Entfernte Loopback-Adressen verbleiben auf ihrem physischen Knoten; mehrdeutige Treffer bleiben
konfigurierte Endpunkte. Die Systemansicht beschränkt anwendungsspezifische Abdeckungswarnungen auf
die angezeigten Anwendungen, während Projektansichten ihre Stack-Abdeckung beibehalten.

Wählen Sie einen Knoten aus und öffnen Sie **Connections**, um Provider, Consumer und die
Konfigurationsschlüssel zu prüfen, die jede Beziehung herstellen. Pfeile zeigen vom Consumer zum
Provider; Eigentumsverknüpfungen tragen die Beschriftung **Provisioned for**. Gestrichelte Abhängigkeitsverknüpfungen beschreiben
Konfiguration, keinen gemessenen Traffic. Benutzerinformationen, URL-Pfade, Abfrageparameter, Hashes
und Zugangsdaten gelangen niemals in diese Topologie-Antwort. Fehlende Definitionen oder
nicht verfügbare Backend-Unterstützung erzeugen eine Meldung über unvollständige Daten statt eines
scheinbar vollständigen leeren Graphen.

Der System-Workspace kombiniert die Anwendungen und Container dieses Daemons mit entfernten
Stack-Beobachtungen über Projekte hinweg; ein Projekt-Workspace grenzt diesen Bestand ein. Dies ist kein Paket-Trace: Beliebige
Verbindungen, die erst im Anwendungscode erstellt werden, werden nicht abgeleitet, und die aktuelle
Konfiguration kann von einem noch nicht neu gestarteten Prozess abweichen. Ein grüner
Container bestätigt seinen gemeldeten Zustand, nicht jedoch die Verbindung jedes Consumers zu ihm.

Die CLI liefert dieselben Nachweise:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Consumer-/Provider-Spuren lassen Platz für Verknüpfungen und brechen auf schmalen Bildschirmen auf eine Spalte um.
Die Auswahl eines Knotens hebt dessen Verbindungen hervor; der Inspektor bietet außerdem
eine textuelle Darstellung. Die Control Plane erscheint einmalig als System-Workspace,
nicht als leeres Anwendungsprojekt. Die Paketidentität unterscheidet sie von einer Benutzeranwendung,
die zufällig `omnitron` heißt.

## Tech-Stack {#tech-stack}

| Ebene | Auswahl |
| ----- | ------- |
| Framework | React 19 |
| Build | Vite 8 mit `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| UI-Komponenten | `@mui/material` (Emotion), mit ausgewählten Komponenten aus `@omnitron-dev/prism` |
| RPC-Client | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) über HTTP + WebSocket |
| Diagramme | Prism `Chart` / `useChart` (per Lazy-Loading geladene ApexCharts) |
| Graphen | `@xyflow/react` (Topologie, Abhängigkeitsgraphen) |
| State | `zustand`-Stores in `src/stores/` |
| Code-Splitting | Seitenweises `React.lazy()`; xterm wird mit SSH geladen; Prism-Komponenten nutzen explizite Subpfade |

## Dateisystem-Aufbau {#filesystem-layout}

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
  - `pages/` — per Lazy-Loading geladene Console-Abschnitte
  - `components/` — gemeinsame UI-Bausteine
  - `hooks/` — benutzerdefinierte React-Hooks
  - `netron/` — Netron-Client und typisierte Daemon-Dienst-Bindings
  - `auth/` — Sitzung, effektive Berechtigungen und Seitenzugriff
  - `stores/` — zustand-State-Stores
  - `assets/` — Symbole
  - `utils/`
  - `stubs/` — fs/path-Stubs für von Prism eingebundene Node-Builtins
:::

## Routenübersicht {#route-map}

Die Seitenleiste und die Befehlspalette verwenden dieselben Ziele, Berechtigungen und fünf Aufgabengruppen (**Workspace**, **Delivery**, **Observability**, **Infrastructure** und **Administration**). Die Kopfzeile bietet einen beschrifteten Auslöser für **Befehle** (`Ctrl/Cmd+K`) sowie ein Menü **Konto**, das Ihren Benutzernamen und Ihre Rolle, explizite Theme-Optionen (**Hell**, **Dunkel**, **Systemtheme verwenden**), **Tastaturkürzel** und **Abmelden** anzeigt. Der Daemon prüft jeden Lesevorgang und jede Aktion, sobald die Console sie aufruft. Nach der Anmeldung öffnen Sie eine Ressource über ihren Workspace und ihren öffentlichen Namen. Ungültige oder nicht autorisierte Adressen zeigen einen Hinweis zur Nichtverfügbarkeit mit einem direkten Link zur ersten zugänglichen Startseite an, ohne abgelehnte Abfragen erneut auszuführen; gespeicherte Lesezeichen validieren vor der Navigation die Berechtigungen und vorhandenen Stacks.

| Bereich | Abschnitte | Beispiel-URLs |
| --- | --- | --- |
| System | Projekte, Nodes, Backups, SSH-Workspace, Dateien, Traces, Alerts, Zugriff, Audit, System und Einstellungen | `/projects`, `/nodes`, `/backups`, `/audit` |
| Projekt | Anwendungen und Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Beides | Übersicht, Agent Studio, Releases, Deployments, Pipelines, Logs, Metriken, Topologie, Container und Dashboard Builder | `/` und `/projects/reports`, `/metrics` und `/projects/reports/metrics?stack=dev` |

Eine lokale Projektanwendung öffnet sich im Abschnitt **Anwendungen** ihres Projekts. Ein Remote-Deployment öffnet den Stack, der es meldet. Ein eigenständiger Prozess gehört zum Controller und kann über die System-**Übersicht** inspiziert werden. Die Berechtigung eines Kontos, einen Prozess zu inspizieren, und seine Berechtigung, ihn zu starten oder zu stoppen, werden getrennt geprüft.

## Seite für Seite {#page-by-page}

### Übersicht {#dashboard}

Wählen Sie ein Projekt und einen Stack aus, um dessen Anwendungen anzuzeigen, einschließlich jener, die auf einem Remote-Node beobachtet wurden. Im System-Workspace umfasst das Inventar die Prozesse dieses Daemons. Die Zusammenfassung zählt die aktiven Anwendungen sowie laufenden Stacks und summiert die für die Auswahl gemeldete CPU-Auslastung und den residenten Arbeitsspeicher.

Betrachten Sie **Prozess** und **Zustand** gemeinsam. Eine Anwendung kann online sein, während ihre Health-Probe fehlschlägt. **Zustand unbekannt** bedeutet, dass dem Controller keine Beobachtung vorliegt. Bestätigte Fehler und beeinträchtigte Anwendungen erscheinen zuerst. Verwenden Sie das Anwendungssuchfeld (**Anwendungen filtern**, Escape leert das Feld, während der Fokus erhalten bleibt) zusammen mit **Benötigt Aufmerksamkeit**, um die Tabelle einzugrenzen. Gestoppte Anwendungen blenden Platzhalter-Nullwerte für CPU, Arbeitsspeicher, Uptime und Neustarts aus; **Ressourcenverteilung** erfasst nur aktive Anwendungen. Wenn die URL einen Stack auswählt, der im Projekt nicht mehr existiert, zeigt die Übersicht eine Warnung mit **Alle Stacks anzeigen** an. **Metriken** ist auch direkt vom System-Workspace aus verlinkt. Bei entsprechender Berechtigung öffnet ein lokaler Name die jeweilige Anwendung und ein Remote-Name den Stack, der sie gemeldet hat.

Klappen Sie **Ressourcenverteilung** auf, um die sechs höchsten CPU- oder Arbeitsspeicherwerte in der Auswahl zu vergleichen. Ab Console 0.4.13 teilen sich Titel und Pfeilsymbol eine gemeinsame Umschaltfläche. Tastaturnutzer können sie mit Tab fokussieren und mit Enter oder der Leertaste umschalten. Die Skala richtet sich nach dem größten Messwert. Die CPU-Auslastung kann 100 % überschreiten, wenn mehrere Kerne genutzt werden. Eine fehlgeschlagene Aktualisierung benennt die Quelle und behält die zuletzt verfügbaren Messwerte bei. Vor dem ersten erfolgreichen Einlesen des Inventars zeigt die Console den Fehler an und bietet **Erneut versuchen** an. Das periodische Polling pausiert in einem ausgeblendeten Tab.

### App-Liste & Detailansicht {#apps-list--detail}

Öffnen Sie **Anwendungen** in einem Projekt. Jede Zeile identifiziert ein Deployment sowie dessen Stack, Prozessstatus, beobachteten Zustand, Instanzen, PID, Uptime, CPU und Arbeitsspeicher. Suchen Sie nach Anwendungs- oder Stack-Namen oder filtern Sie nach dem Prozessstatus. Durch das Zurücksetzen dieser Filter wird das Inventar innerhalb des ausgewählten Stacks wiederhergestellt.

Bei einer lokalen Anwendung zeigt **Übersicht** deren Prozessmesswerte, deklarierte Prozess-Pools und Health Checks an. **Logs** zeigt die zugehörigen Logeinträge und Level-Filter, öffnet direkt für die ausgewählte Runtime und behält bei Ihrer Rückkehr Ihre vorherigen Listenfilter bei. **Metriken** lädt beim Öffnen den Verlauf. Operatoren mit den entsprechenden Berechtigungen können eine gestoppte Anwendung starten, eine laufende neu starten oder stoppen sowie die Beobachtungen aktualisieren. Jede Zeile validiert ihr qualifiziertes Anwendungs-Handle und hält eine synchrone In-Flight-Sperre pro Handle, sodass gleichzeitige Klicks auf einen Prozess keine Befehle duplizieren können, während andere Zeilen reaktionsfähig bleiben; Fehler bleiben auf das jeweilige Projekt, den Stack und das Handle begrenzt. Wenn bei einem Befehl eine Zeitüberschreitung auftritt oder die RPC-Bestätigung verloren geht, empfiehlt die Console, den Prozess vor einem erneuten Versuch zu prüfen, und aktualisiert das Inventar, anstatt einen Fehlschlag als sicher zu melden. Remote-Lifecycle-Aktionen gehören zum Ziel-Stack.

### Stacks {#stacks}

**Stacks** zeigt Karten für den aktuellen Bereich an, einschließlich Runtime-Status, aktiver und konfigurierter Anwendungen sowie der Node-Anzahl.

Öffnen Sie einen Stack, um seine Runtime zu inspizieren. Die Zusammenfassung zeigt die Bereitschaft, die Abdeckung (einschließlich `X/Y nodes observed`, wenn das Anwendungsinventar unvollständig ist), den Replikationszustand (mit dem Hinweis `Check replication on N node(s)`, wenn ein Node einen Schweregrad oder einen letzten Fehler meldet, selbst bei aktueller Warteschlange) sowie alle beobachteten Fehler oder Aufbewahrungsprobleme (`Not ready`). **Runtime** listet Anwendungen und Infrastruktur zusammen mit einem Umschalter **Prozessdetails** auf, der die Spalten für PID, Uptime und Einzelinstanzen eingeklappt hält, bis sie angefordert werden. **Releases & Verlauf** lädt Startnachweise und protokollierte Ergebnisse erst beim Öffnen und fragt den Release-Status nur ab, solange der Tab aktiv ist. **Konfiguration** zeigt die Deklaration und die Infrastruktur-Richtlinie an. Für einen Operator mit berechtigter Änderungsbefugnis heißt dieser Tab **Konfiguration & Aktionen**. Starten, Deployen und Stoppen nutzen die regulären Prüf- und Autorisierungspfade.

Ein Stack mit einem bestätigten signierten Stopp bietet Operatoren **Installierte Apps fortsetzen** an. Die Detailseite zeigt die Quittung jedes Ziels, die bestätigten Anwendungen und den Fehlergrund. Nach einer teilweisen Wiederherstellung oder einer älteren Quittung öffnet **Neuen Stopp prüfen…** das Inventar für eine erneute Überprüfung. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).

**Diagnose** auf einer Stack-Karte oder deren Detailseite öffnet einen On-Demand-Bereitschaftsbericht. Diese Funktion ist vom Startvorgang getrennt: Sie stellt niemals Dienste bereit, startet keine Apps, führt keine Container-Health-Befehle aus und wendet keine Migrationen an. Die Fortschrittsanzeige erscheint sofort; Ergebnisse enthalten einen Beobachtungszeitpunkt, einzelne Gründe und nächste Aktionen. **Benötigt Aufmerksamkeit** blendet verifizierte Prüfungen aus. Eine fehlgeschlagene Aktualisierung behält den vorherigen Bericht bei und markiert ihn als veraltet.

Der Bericht unterscheidet zwischen **Verifiziert**, **Geplante Änderung**, **Blockiert** und **Nicht verifiziert**. Ein fehlender PostgreSQL-Container kann eine geplante Erstellung sein; ein Name, der einem anderen Stack gehört, oder ein belegter Port ist ein Blocker. Fehlende Images erfordern einen Pull; fehlende benannte Volumes starten leer. Fehlende Bind-Mounts blockieren den Start, anstatt als nutzbares leeres Konfigurationsverzeichnis behandelt zu werden.

Die schreibgeschützte Diagnose verwendet gespeicherte Bootstrap-Deklarationen und die aktuelle statische App-Konfiguration. Fehlende oder geänderte Deklarationen bleiben unverifiziert. Administratoren können **Deklarationen aktualisieren…** verwenden, wodurch vertrauenswürdiger Projektcode explizit in isolierten Prozessen importiert wird, und anschließend die Diagnose wiederholen. Dies ist eine von der Berichts-Ansicht unabhängige Berechtigung.

Die erste Implementierung prüft lokale Docker-Voraussetzungen. Bei Remote-Stacks validiert sie Konfiguration und Platzierung, lässt aber die Voraussetzungen auf dem Ziel-Host ausdrücklich unverifiziert; sie verwendet niemals das Docker dieser Workstation als Nachweis für einen Remote-Node. Nutzen Sie die Node-Diagnose und `omnitron infra inspect project/stack` für die ergänzenden RPC- und Host-Service-Nachweise. Datenbank-Zugangsdaten, Schema, Migrationen und ein erfolgreicher Anwendungsstart liegen außerhalb dieser Prüfung.

Stack- und Anwendungsquoten bedeuten **laufend / konfiguriert** bzw. **online / konfigurierte Deployments**. Ein Projekt mit einem laufenden Remote-Stack und einem gestoppten lokalen Stack zeigt `1/2 stacks`, und sechs in beiden Stacks deklarierte Apps zeigen `6/12 apps`. Die Auswahl nur des lokalen Stacks ergibt `0/1` und `0/6`. Die Fußzeile und das Dashboard lesen Stacks und Apps aus derselben Inventarantwort; verspätete Antworten können nicht die Zähler eines anderen Workspaces überschreiben. Fehlgeschlagene Beobachtungen behalten ihre Zählerstände mit einer Veraltet-Markierung bei. Das Workspace-Menü zeigt für inaktive Projekte die Gesamtzahl der konfigurierten Stacks an, anstatt einen nicht beobachteten Status als live darzustellen.

Die Release-Karte eines lokalen Stacks kennzeichnet ihre dauerhafte Auswahl als **Release für nächsten Start**. Öffnen Sie **Release deployen…**, um ein Release zu prüfen. **Release vorbereiten** verifiziert dessen Dateien vor einem Wartungsfenster. Wenn die Deklarationen des Kandidaten fehlen oder veraltet sind, kann ein Administrator **Deklarationen aktualisieren…** für dieses Release und diesen Stack auswählen. Der Dialog prüft die Zulassung nach der Erfassung erneut. **Stack inspizieren** öffnet das Ziel, wenn dessen aktuelle Prozesse gestoppt werden müssen. Nach einem bestätigten Stopp startet **Deployen** den ausgewählten Code. **Arbeitsverzeichnis verwenden…** erscheint bei gestoppten lokalen Stacks, die Quellcode-Starts zulassen. Es startet den Stack aus seinem registrierten Verzeichnis und ändert die Auswahl für zukünftige Neustarts.

Aktivieren Sie unter **Stopp prüfen…** die Option **Infrastruktur behalten**, um nur die Anwendungen zu stoppen. Die Bestätigung ändert sich zu **Anwendungen stoppen**, und das Inventar kennzeichnet beibehaltene Ressourcen als **Behaltene Container**. Ist die Option deaktiviert, entfernt **Stack stoppen** die aufgeführten **Zu entfernenden Container** nach dem Beenden der Anwendungen. Ein Wechsel des Modus verwirft die vorherige Prüfung und holt einen neuen Digest ein; die Bestätigung bleibt deaktiviert, solange die Ersatzprüfung lädt, unvollständig ist oder vom Controller nicht unterstützt wird. Ein Betrachter kann dasselbe Inventar inspizieren, aber keinen der beiden Stopps ausführen. Beibehaltene Container bleiben in der Runtime-Diagnose sichtbar, selbst wenn der Anwendungsstatus **Gestoppt** lautet. Keiner der beiden Modi löscht das ausgewählte Release, und beide deaktivieren die automatische Fortsetzung der Anwendungen bis zu einem expliziten Start.

Die ausgewählte ID drückt die Startabsicht aus. Der aktuelle Anwendungszustand sowie etwaige Release-Nachweise des Owners beschreiben die tatsächliche Ausführung. Ein Übertragungsprotokoll oder eine ausgewählte ID allein kann nicht belegen, dass jeder laufende Prozess dieses Release geladen hat. Siehe [Einen lokalen Stack fixieren](./releases.md#pin-a-local-stack) für die CLI- und Datenwiederherstellungsgrenzen.

### Logs {#logs}

Der globale Viewer umfasst lokale und replizierte Anwendungslogs. Wählen Sie ein genaues
Anwendungs-Handle und optional einen registrierten Remote-Node aus. Standardmäßig bleibt
das Daemon-Log ausgewählt; die Auswahl von **All Apps** entfernt diesen Anwendungsfilter.

**Nodes → Diagnostics → Running on this node → Logs** übernimmt sowohl die Anwendung
als auch den Registry-Node nach `/logs?app=…&node=…`. Dies funktioniert auch für Anwendungen,
deren Produktionsprojekt nicht auf dem lokalen Rechner registriert ist. Dieselbe Diagnose
zeigt die Health-Bewertung und die einzelnen Prüfungen jeder Anwendung getrennt von ihrem
Prozessstatus an: Ein Online-Prozess kann dennoch eine fehlerhafte Mail-Queue aufweisen.

Die Diagnose meldet RPC-Transport, Authentifizierung, Heartbeat-Aktualität und Retry-Timing getrennt vom Replikations-Backlog und den Bestätigungen (Acknowledgements). Lesefehler behalten ihre Ursache bei, anstatt als leere Warteschlange oder als ungeprüfter Node zu erscheinen. Historische Reparaturen zeigen getrennte Zähler für verifizierte und wiederhergestellte Einträge an; ein unlesbares Abgleichsjournal (Reconciliation Journal) bleibt eine Warnung. Dieselbe Interpretation ist über `omnitron node check <id>` verfügbar; siehe [Betriebsdiagnose](./diagnostics.md#rpc-connection-and-replication).

Die Diagnose trennt den Replikationskanal vom optionalen Telemetrie-Relay.
Jeder aktualisierte Node stellt seine Relay-Beobachtung bereit: Ein Controller kann einen lokalen
Datenbank-Aggregator melden; ein Worker meldet explizit **not applicable** und verweist auf die
dauerhafte Replikation. Ein fehlender Endpunkt auf einem älteren Backend bleibt **unavailable**,
ebenso wie Authentifizierungs- und Verbindungsfehler. CLI und Console interpretieren denselben
Vertrag; das Fehlen von Daten wird niemals als erfundener gesunder Zustand oder verlustfreier Messwert dargestellt.

Der Live-Modus fragt `OmnitronLogs.streamLogs` per Polling ab; Zeitbereiche und ältere Seiten verwenden
`queryLogs`. Beide wenden dieselben Node-, Anwendungs-, Level- und Label-Filter an.
Die Verlaufs-Paginierung friert sowohl die `from`- als auch die `to`-Grenze ein und liest die Grenz-Zeile
auf jeder Seite erneut ein; verschiebt sich der Verlauf unter dem Cursor, fordert Console
Sie zur Aktualisierung auf, statt Einträge zu überspringen oder doppelt anzuzeigen. Beim Zurücksetzen der Filter
bleiben die ausgewählten Projekt- und Stack-URL-Parameter erhalten. Anwendungs-, Node- und Nachrichtensuche bleiben sichtbar. **Filters** klappt Labels,
Level, Zeitbereiche und den kopierbaren CLI-Befehl aus; der Zähler zeigt aktive erweiterte
Filtergruppen auch im eingeklappten Zustand an. Das Einklappen dieses Panels setzt die Abfrage nicht zurück.
Nachrichten belegen auf schmalen Bildschirmen eine eigene Zeile und lassen sich mit Enter, Leertaste oder
Zeigegerät aufklappen, einschließlich Einträgen ohne strukturierte Metadaten. Text- und Schweregradfarben
folgen dem aktiven hellen oder dunklen Design.
Die Suche gleicht wörtlichen Nachrichtentext in gespeicherten Datensätzen ab. Der Level-Filter stimmt in der Live- und der Verlaufsansicht exakt mit jedem ausgewählten Level überein. Wählen Sie `unknown`, um Nachrichten zu finden, deren Quelle keinen erkennbaren Schweregrad geliefert hat. Für dieselbe Auswahl auf einem Remote-Node verwenden Sie `omnitron logs <app> --node <node> --level unknown`. Ein abgestufter CLI-Filter wie `--level warn` schließt auch höhere Schweregrade ein. Klappen Sie eine Zeile auf, um den Quell-Node und strukturierte Metadaten zu prüfen und – sofern eine `traceId` vorhanden ist – direkt zu diesem verteilten Trace in **Traces** zu springen, ohne Ihre Log-Filter zu verlieren.

Die Kopierfunktion stellt `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
für den ausgewählten Anwendungs-/Node-Bereich bereit. Such-, Level- und Zeitfilter sind in diesem
Basisbefehl nicht enthalten; `--grep` in der CLI ist ein regulärer Ausdruck.

### Metriken {#metrics}

**Metrics** verwendet Prism-Diagramme für CPU und residenten Arbeitsspeicher (Resident Memory) mit 5-Minuten-,
15-Minuten- und 1-Stunden-Zeitfenstern. Die Buckets entsprechen jeweils 10-Sekunden-, 30-Sekunden- und 1-Minuten-Durchschnittswerten. Zeitbeschriftungen verwenden die lokale Zeitzone des Browsers; Byte-Werte
verwenden binäre Einheiten (KiB, MiB, GiB). Die CPU-Auslastung ist nicht bei 100 % gedeckelt.

Im System-Workspace fassen die Karten die Prozesse des Controllers zusammen. In einem Projekt zählen sie die Anwendungen in den ausgewählten Stacks und nutzen dabei dasselbe Inventar wie **Applications**. Verläufe bewahren die Identität von Metrik, Anwendung und
meldender Node-Instanz. Remote-Stack-Aliase werden aus Stack-Deployments
und der Node-Registry aufgelöst; ein übereinstimmender Anwendungsname auf einem anderen Rechner wird nicht
einbezogen. Anwendungs-Gesamtwerte sind der Standard; Linien für Kindprozesse sind optional zuschaltbar (Opt-in) und
dürfen nicht zu den Gesamtwerten des Elternprozesses addiert werden.

- Wählen Sie einen Datenreihen-Chip per Zeigegerät oder Tastatur aus, um ihn ein- oder auszublenden, und vergleichen Sie beschriftete CPU- und Speicherquellen direkt (einschließlich barrierefreier Kompaktwerte auf mobilen Viewports).
- **Data** öffnet eine per Tastatur scrollbare Tabelle mit dem letzten Wert, Mittelwert, Spitzenwert, der Stichprobenanzahl
  und dem letzten Stichprobenzeitpunkt. Mittelwert und Spitzenwert beschreiben zurückgegebene Buckets, keine
  Roh-Extrema auf Ereignisebene.
- Fehlende Buckets unterbrechen die Linie. Ein leeres Zeitfenster und eine fehlgeschlagene Abfrage haben unterschiedliche
  Zustände; fehlgeschlagene Aktualisierungen behalten das vorherige Diagramm mit einer sichtbaren Warnung bei.
- **Live** steuert das 10-Sekunden-Polling. Eine manuelle Aktualisierung bleibt verfügbar. Ein Wechsel
  des Bereichs oder Zeitfensters lädt diese Auswahl einmalig, selbst wenn Live pausiert ist.
- Die Log-Erfassung erfolgt explizit daemon-weit. Das optionale Panel **Log store** zeigt
  kumulative Zähler für alle Projekte, unabhängig vom ausgewählten Zeitfenster.
  Der Store-Scan läuft nur im ausgeklappten Zustand und automatisch höchstens einmal pro Minute.

Verwenden Sie den [Dashboard Builder](#dashboard-builder) in einem der beiden Workspaces, um Panels zusammenzustellen.
Seine CPU- und Speicherdiagramme nutzen dieselben gespeicherten Beobachtungen wie die **Metrics**-Seite des Projekts.

### Topologie {#topology}

Die Aktion **Workspace** öffnet den [Ziel-Editor](./topology.md): versionierte Entwürfe,
Platzierungsvalidierung, Verbindungsnachweise und geprüfte Freigabe (Acceptance). Akzeptierte Ziele
sind von der Deployment- und Neustart-Konfiguration getrennt; Runtime-Migrationen werden vom
Editor nicht ausgeführt.

`/topology` ist ein Deployment-Diagramm, das aus `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` und `OmnitronInfra.listContainers` erstellt wird. Es zeigt die
Maschinen, Anwendungen, bereitgestellten Dienste und das Gateway des ausgewählten Stacks.
Kanten stellen deklarierte Dienst-Zugehörigkeiten bzw. -Abhängigkeiten dar, keinen beobachteten Netzwerkverkehr.
Ein unvollständiger Lesevorgang wird explizit gekennzeichnet.

Der Graph öffnet in einem gut lesbaren Maßstab (100 %, wenn eine Karte passt), statt
jedes Deployment auf Fenstergröße zu verkleinern. Kompakte Prism-Karten zeigen Name,
Zustand und zentrale Messwerte; Prozesslisten, Image-Bezeichner und die vollständige Konfiguration
verbleiben im Inspector. Abhängigkeitsgraphen nutzen Consumer-/Provider-Bahnen mit einem klaren Routing-Abstand;
auf schmalen Bildschirmen werden sie einspaltig dargestellt. Graphen ohne Abhängigkeitsnachweise
verwenden ein kompaktes Raster. Der Connections-Inspector erläutert den Nachweis für jede Verknüpfung.

Die Symbolleiste bietet Node-Suche, Graph- und Listenansicht, Zoom, Platzierungssperre,
Vollbild und Aktualisierung. **Fit graph** zeigt jeden Node an. Klicken Sie auf den Prozentwert, um
zu einem gut lesbaren Maßstab zurückzukehren. Ziehen Sie die Arbeitsfläche zum Verschieben, nutzen Sie eine Pinch-Geste zum Zoomen oder halten Sie
Strg/Command beim Scrollen gedrückt, um zu zoomen. Wenn die Arbeitsfläche den Fokus hat, verschieben die Pfeiltasten die Ansicht,
`+` und `-` zoomen, `0` passt den Graphen ein und `1` stellt eine gut lesbare Ansicht wieder her.
Die Minimap hat einen Randabstand um ihren Viewport und erscheint, wenn die Arbeitsfläche
ausreichend Platz bietet – auch bei geöffnetem Inspector.

Ziehen Sie eine Karte, um sie neu zu positionieren. Eine fokussierte Karte lässt sich mit den Pfeiltasten bewegen. Halten Sie
Umschalttaste (Shift) gedrückt, um sie weiter zu bewegen. **Lock node positions** verhindert ein versehentliches Verschieben.
Platzierungen bleiben in diesem Browser über Polling-Zyklen und Neuladen hinweg für das ausgewählte
Projekt und den ausgewählten Stack erhalten. **Arrange nodes** löscht diese Platzierungen und stellt das
responsive Layout wieder her. Durch Suchen oder Auswählen eines Nodes wird dieser in einem gut
lesbaren Maßstab ins Blickfeld gerückt. Das Verschieben einer Karte ändert nur ihre Position auf der Karte.

Deklarierte Verknüpfungen nutzen eigene Ports und verlaufen um dazwischenliegende Karten herum. Gemeinsame
Abhängigkeiten nutzen getrennte Bahnen. Verbindungen zwischen Karten in derselben Spalte
nutzen den freien Platz daneben. Breite Arbeitsflächen platzieren Deployment-Gruppen nebeneinander.
Schmale Bildschirme stellen eine Spalte dar. Wählen Sie einen Node aus, um seine unmittelbaren Verknüpfungen hervorzuheben, oder wählen Sie **Focus links**,
um sie zu isolieren. Öffnen Sie **Connections**, um die erfassten Nachweise einzusehen. Wenn eine Karte
eine Route verdeckt, bleibt ihre Beziehung in dieser Liste verfügbar.

Die Auswahl eines Nodes öffnet auf breiten Fenstern einen Inspector neben dem Graphen und auf schmalen Fenstern
ein modales Sheet. Prism-Tabs bieten die verfügbaren Ansichten für Übersicht, Verbindungen, Konfiguration, Metriken
und Logs. Der CPU-/Speicherverlauf lokaler Apps stammt vom Metrik-Dienst und nicht
aus Stichproben, die beim Öffnen des Drawers erzeugt wurden. Messwerte aktualisieren sich per Polling; ein Wechsel
des Bereichs hebt die bisherige Auswahl auf. Eine unbekannte Host-Kapazität wird nicht als Anzeigeinstrument (Gauge) dargestellt.
Lokale Lifecycle-Steuerungen folgen den Console-Berechtigungen; Remote-Anwendungen werden weiterhin
über ihren zugehörigen Stack verwaltet.

### Container {#containers}

`/containers` im Omnitron-Workspace zeigt das Docker-Inventar dieses Controllers,
einschließlich Control-Plane- und nicht zugewiesenen Containern. In einem Projekt zeigt
**All stacks** lokale Container dieses Projekts an und verlinkt auf dessen
Remote-Stacks. Die Auswahl eines lokalen Stacks grenzt die Tabelle auf dessen registrierte
Eigentümer-Labels ein. **Local total** zählt die Zeilen in diesem Bereich.

Die Auswahl eines Remote- oder Cluster-Stacks zeigt schreibgeschützte Infrastruktur gruppiert nach
Node, mit denselben Beobachtungen wie die Stack-Detailseite. Jede verfügbare Zeile
zeigt Dienst und Container samt gemeldeten Ports, Lifecycle, Health-Status und
Einrichtung. Ein Node kann ein leeres Inventar melden. Ein nicht verfügbares Inventar zeigt seine
Abdeckung sowie einen etwaigen gemeldeten Grund an. Klappen Sie **Configured services** auf, um
Deklarationen zu prüfen, deren Runtime-Zustand noch nicht beobachtet wurde.

Der Direkteinstieg lädt fehlende Stack-Standorte über den gemeinsam genutzten Projekt-Store.
Unbekannte Standorte zeigen einen Ladezustand an; fehlgeschlagene Lesevorgänge erläutern den Fehler und bieten
einen erneuten Versuch (Retry) an. Die Seite behandelt nicht verfügbare Stack-Metadaten niemals als Beweis dafür, dass keine Remote-Stacks
existieren. Die Statusleiste übernimmt die fortlaufende Aktualisierung, und gleichzeitige Leser teilen sich
eine Anfrage.

Das Inventar zeigt den beobachteten Status, das Image, den Health-Status, veröffentlichte Ports und den Bereich.
**Not reported** begründet keinen gesunden Zustand. Logs lassen sich direkt aus einer Zeile heraus prüfen. Starten, Stoppen,
Entfernen und das Laden von Logs binden jede Änderung an die exakte Docker-ID des geprüften Containers
(`expectedContainerId`), zeigen den Fortschritt am betroffenen Container an und
verhindern gleichzeitige doppelte Aktionen, damit ein veralteter Klick nicht auf einen neu erstellten
Container wirkt. Nach einer Lifecycle-Anfrage aktualisiert Console das
beobachtete Inventar, bevor eine weitere Aktion aktiviert wird. Ein Timeout oder eine getrennte RPC-Verbindung
bedeutet, dass die Bestätigung nicht verfügbar ist: Der Vorgang wurde möglicherweise bereits abgeschlossen.
Console zeigt diese Unsicherheit an und wiederholt die Änderung niemals automatisch. Schlägt
auch die Aktualisierung fehl, behält die Tabelle das letzte Inventar mit einem separaten Lesefehler bei;
prüfen Sie den aktuellen Zustand, bevor Sie es erneut versuchen. Andere Fehler behalten ihren
gemeldeten Grund bei. Lifecycle-Aktionen unterliegen weiterhin Rollen und Eigentümerschaft. Eine **Read only**-Anzeige
erläutert Cluster- oder Plattformbeschränkungen; fokussieren Sie sie, um den Grund einzusehen.

### Deployments {#deployments}

Öffnen Sie **Deployments** im System-Workspace, um Transfers und aufgezeichnete Starts projektübergreifend einzusehen. Wählen Sie ein Projekt oder einen Stack aus, um die Tabelle einzugrenzen. Ein aufgezeichneter Stack mit bekanntem Eigentümer verlinkt auf den Stack dieses Projekts. Öffnen Sie **Stacks**, um dessen aktuellen Zustand zu prüfen, **Releases**, um einen Build auszuwählen, oder **Audit** für den vollständigen Ereignisverlauf.

Die Standardtabelle zeigt den zuletzt aufgezeichneten Start pro Stack, einschließlich Quelle,
Akteur und Release, sofern erfasst. Sie beweist nicht, was aktuell läuft.
Die separate Legacy-App-Tabelle bewahrt ältere Datensätze auf, deren angeforderte Versionslabels
und Erfolgsstatus kein Artefakt-Deployment belegt haben. Ihr alter
Mutationspfad ist sowohl in RPC als auch in Console deaktiviert; nutzen Sie den Release-/Stack-Workflow
für ein Deployment oder die Rückkehr zu einem vorherigen Release.

Transferbeobachtungen folgen dem ausgewählten Projekt und Stack, einschließlich importierter
Konfigurationen. Jede Zeile zeigt Node, App, letzte Phase und Diagnosemeldung.
**Transfer details** zeigt die Vorgangs-ID, den Beobachtungszeitpunkt und eine etwaige Release-ID.
Eine veraltete oder unterbrochene Beobachtung weist darauf hin, dass der Abschluss unbekannt ist.
Frühere Controller können nicht zugeordnete Beobachtungen zurückgeben, für die es eine separate
aufklappbare Liste gibt. Die Seite fragt nur die Ansichten ab, die für den aktuellen Benutzer zulässig sind.
Die CLI stellt dieselben Beobachtungen über `omnitron stack progress` bereit.

### Alerts {#alerts}

Öffnen Sie **Alerts** in der globalen Navigation, um Alerts über alle Workspaces hinweg anzuzeigen. Wenn die Statusleiste eine Anzahl ausgelöster Alerts anzeigt, wählen Sie diese aus, um direkt zu **Aktive Alerts** unter `/alerts#firing` zu gelangen. Dies funktioniert auch aus einem Projekt-Workspace heraus. Der Link in der Statusleiste erfordert die Berechtigung zum Lesen der Alert-Zusammenfassung, der aktiven Alerts und der Regeln.

Desktop- und Tonbenachrichtigungen nutzen die Leseberechtigung für aktive Alerts. Der erste erfolgreiche Lesevorgang erfasst, was bereits ausgelöst wurde. Nachfolgende Alerts mit dem in den **Einstellungen** ausgewählten oder einem höheren Schweregrad können Sie von jeder Seite aus benachrichtigen, einschließlich eines Hintergrund-Tabs. Das Entziehen des Zugriffs oder das Abmelden verwirft ausstehende Lesevorgänge. Eine neu autorisierte Sitzung beginnt mit ihrer eigenen Liste aktiver Alerts.

Die Liste aktiver Alerts zeigt bis zu 100 der zuletzt ausgelösten Alerts mit Schweregrad, Meldung und Auslösezeitpunkt an. Ein bestätigter Alert verbleibt in der Liste, bis er behoben ist. Falls die Alerts vor dem Öffnen des Links behoben werden, zeigt der Bereich an, dass keine aktiven Alerts vorhanden sind. Das Bestätigen eines Alerts und das Bearbeiten seiner Regel erfordern jeweils die entsprechende Berechtigung; Regelaktualisierungen und -löschungen übergeben eine optimistische `expectedRevision`, sodass gleichzeitige Bearbeitungen sauber fehlschlagen, anstatt sich stillschweigend gegenseitig zu überschreiben.

Ein einheitliches **Benachrichtigungen**-Drawer-Panel (erstellt mit `NotificationCenter` von Prism) kombiniert Alert- und Flow-Benachrichtigungen in einem einzigen Feed und synchronisiert private Lesebestätigungen pro Konto über Tabs hinweg mittels `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` und des Push-Events `daemon.inbox_changed`. Prüfungsdialoge verwenden `ReviewDialog` von Prism, sodass Überschriften und Bestätigungsaktionen auch beim Scrollen durch lange Bestandslisten sichtbar bleiben.

### Pipelines {#pipelines}

Öffnen Sie **Pipelines**, um Definitionen zu bearbeiten, und **Läufe**, um die Schritte eines aufgezeichneten Laufs zu inspizieren. Der ausgewählte Workspace filtert Definitionen nach ihren aktuellen Zielen und Läufe nach den bei der Aufnahme gespeicherten Zielen; Sie können Läufe direkt durchsuchen und den ursprünglichen Automatisierungsnamen jedes Laufs zusammen mit seinem Zielbereich einsehen. Eine Definition mit Zielen in mehreren Stacks erscheint in jedem passenden Workspace. Ein Legacy-Beleg, der nur ein Projekt enthält, erscheint unter **Alle Stacks** für dieses Projekt. Verwenden Sie bei einem unterbrochenen Lauf **Remote-Belege prüfen**, um das Ziel zu überprüfen, oder **Verbleibende Schritte fortsetzen**, um die geprüfte Arbeit wiederaufzunehmen.

### Traces {#traces}

`/traces` ist der systemweite Viewer für verteilte Traces auf Basis von `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` und `OmnitronTraces.getServiceMap`. Die Navigation über die `traceId` eines Protokolleintrags öffnet und lädt passende Traces direkt in einer einzigen Abfrage, wobei der Navigationskontext erhalten bleibt. Sowohl die Listen- als auch die Service-Map-RPCs laufen parallel über `Promise.allSettled` in einem 15-Sekunden-Abfrageintervall (mit manueller Aktualisierung über die Symbolleisten-Schaltfläche oder `R`), sodass ein Fehler bei einem Endpunkt eine Warnung anzeigt, ohne die andere Ansicht zu leeren.

Filtern Sie die aktuelle Trace-Liste (bis zu 50 passende Traces, paginiert über `AdminDataTable`) nach **Service**, **Operation** und **Mindestdauer (ms)** oder setzen Sie alle Filter mit einem Klick zurück. Durch Erweitern einer Trace-Zeile öffnet sich die **SpanWaterfall**-Hierarchie, die für jeden Span den Service, die Operation, den relativen Zeitachsenbalken, die Dauer und das Status-Chip `ok` / `error` anzeigt. Neben der Liste stellt **Service Map** die Aufrufzahlen von Quelle zu Ziel, die durchschnittliche Latenz und den Fehlerprozentsatz tabellarisch dar (hervorgehoben, wenn die Fehlerrate 5 % überschreitet).

### Nodes {#nodes}

`/nodes` — Node-Inventar der Flotte. Pro Node:
- Status, Hostname, Zeitstempel der letzten Sichtbarkeit.
- Betriebszeit-Leiste (90 Tage mit grünen/gelben/roten Segmenten — gestützt durch `getUptimeBar`).
- Der Zeitstempel des zuletzt aufgezeichneten Health-Checks wird zusammen mit dem Node-Status aktualisiert, unabhängig von der langsameren Verlaufsaggregation. Wenn der Verlaufsabruf nicht verfügbar ist, bleibt der letzte Nachweis erhalten und es wird eine Warnung angezeigt.
- SSH-Konnektivitätstest.
- Aktionen pro Node: Drain (Entleeren), Entfernen, Bearbeiten.
- Das Bearbeiten von Host, SSH-Port, Benutzer oder Authentifizierungsmethode eines Nodes löscht jeden eingegebenen Entwurf von SSH-Anmeldedaten und blockiert **Speichern**, bis ein aufgelisteter Schlüssel oder ein Passwort explizit für das neue Ziel ausgewählt wurde; erkannte Schlüssel werden niemals automatisch ausgewählt. Das Umbenennen eines Nodes behält seine gespeicherten Anmeldedaten bei. Das Ersetzen eines verschlüsselten Schlüssels erfordert entweder eine neue Passphrase oder das explizite Aktivieren der Option zum Entfernen der gespeicherten Passphrase. Geht der Zugriff auf die Schlüsselerkennung verloren, werden nur die Schlüssel- und Passphrase-Felder geleert.
- **Diagnose** meldet die Cluster-Teilnahme, fehlerhafte Node-Anwendungen (wobei veraltete Readiness-Checks ablaufen, anstatt alte bestandene Prüfungen als aktuell darzustellen) sowie die von diesem Backend angekündigten Empfänger-Operationen; Filter für fehlerhafte Nodes behalten bei der Untersuchung bereichsbezogener Diagnosen den Fokus. Fehlende Teilnahmenachweise eines älteren Daemons werden als unbekannt angezeigt.

Unter **Nodes → Verwaltete Backend-Updates** wählt ein Administrator den Build und die Server-Reihenfolge aus. **Aus Controller-Katalog bereitstellen** verteilt eine passende versiegelte Runtime an jeden Server. Die Vorbereitung gibt sofort einen Link zurück und zeigt den Qualifizierungsfortschritt an. Überprüfen Sie den Kandidaten, den Eigentümer und das Rollback-Ziel jedes Servers, bevor Sie **Geprüften Plan anwenden** wählen. Betrachter können den Beleg erneut öffnen, um zu sehen, was abgeschlossen wurde und wo die Ausführung gestoppt hat. Informationen zum Artefakt-Staging, zu CLI-Befehlen und zur Wiederherstellung finden Sie unter [Flotten-Übergabe](./backend-handoff.md#upgrade-a-fleet-of-managed-backends).

### Backups {#backups}

Öffnen Sie **Infrastruktur → Backups** (`/backups`, Systembereich), um Backup-Abdeckung, Archiveinträge und Vorgangsbelege einzusehen, ohne Änderungen auszuführen. Die Seite erfordert mindestens eine der Berechtigungen `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` oder `OmnitronBackups.listOperations`. Jeder Tab wird beim Öffnen unabhängig geladen, verfügt über eine manuelle Schaltfläche **Aktualisieren** und blendet vorherige Zeilen aus, falls ein Lesevorgang fehlschlägt:

- **Abdeckung** (`getBackupStatus`): Warnungen bei Aufnahmepausen oder unbestätigten Vorgängen, konfigurierte Zeitpläne (nächster Lauf, Ergebnis des letzten Durchlaufs, Fehlschläge, übersprungene und ausgeschlossene Elemente), geplante Ausschlüsse und Abdeckung pro Stack.
- **Archive** (`listBackups`): nach Herkunft, Datenbank, Bucket oder Archiv-ID durchsuchbare Tabelle mit UTC-Datum und Größe, die explizit auf nicht aufgezeichnete Legacy-Herkünfte und den Objektinhalt-Umfang hinweist.
- **Vorgänge** (`listOperations`): ausstehende und geprüfte Backup-/Wiederherstellungsbelege einschließlich Vorgangs-IDs und `Reviewed · outcome still unknown`-Zuständen.

Angezeigte Archiveinträge und Zeitplannamen stammen aus dem Controller-Index; sie bestätigen weder die Erreichbarkeit des Ziels noch beweisen sie die Wiederherstellungsbereitschaft. Verwenden Sie [`omnitron backup`](./cli.md#backups) für Änderungen und die betriebliche Wiederherstellung.

### Projekte {#projects}

`/projects` ist die systemweite Projektregistrierung, die alle 15 Sekunden aktualisiert wird, solange der Tab sichtbar ist, und vom Workspace-Umschalter in der Kopfzeile gespiegelt wird. Durchsuchen Sie registrierte Projekte nach Namen oder Pfad; jede Karte zeigt den Anzeigenamen und die Registrierungs-ID des Projekts, die Anzahl aktiver im Vergleich zu insgesamt registrierten Stacks (unter Trennung primärer und importierter Konfigurationsquellen), den absoluten Verzeichnispfad, die aktivierten Stacks und das Registrierungsalter an; durch Auswählen der Karte wird der Workspace dieses Projekts geöffnet. Bearbeitungen der Registrierung schützen vor veralteten Prüfungen, wenn sich Projektmetadaten gleichzeitig ändern.

Die verfügbaren Aktionen richten sich nach den `OmnitronProject`-Berechtigungen:

- **Projekt erstellen** (`reviewProjectCreation` und `createProject`) — erstellt das Grundgerüst eines geprüften Starter-Projekts.
- **Vorhandenes Projekt hinzufügen** (`addProject`) — registriert ein vorhandenes Repository-Verzeichnis mit einer Omnitron-Konfiguration (nach vorheriger Vorschau mit `omnitron init --existing --check`).
- **Stacks importieren** (`importConfiguration`) — fügt Stack-Konfigurationen aus Unterverzeichnissen zum ausgewählten Projekt hinzu.
- **Projekteinstellungen** (`updateProject`) — aktualisiert den registrierten Repository-Pfad und listet angehängte Stack-Konfigurationen auf.
- **Projekt entfernen** (`removeProject`) — hebt die Registrierung des Projekts auf, ohne Dateien auf der Festplatte zu löschen. Das Entfernen bleibt deaktiviert, solange `runningStacks > 0` gilt, bis alle laufenden Stacks in diesem Projekt gestoppt sind.

### System {#system}

Öffnen Sie `/system`, um den Host zu inspizieren, auf dem ein Daemon ausgeführt wird. **Host** wählt den verbundenen Daemon oder einen registrierten Mesh-Node aus, sofern Ihre Rolle Remote-Lesevorgänge zulässt. Der ausgewählte Node und der Detail-Tab sind in der URL enthalten. Jeder Messwert nennt den meldenden Host, den Erfassungszeitpunkt und die Dauer. **Live** fragt alle fünf Sekunden ab, solange der Tab sichtbar ist. Pausieren Sie die Aktualisierung, um Zahlen zu vergleichen, oder verwenden Sie **System-Snapshot aktualisieren** für eine einzelne Messung.

In Omnitron 0.4.15 öffnet **Speicher inspizieren** die Hardware-Messwerte, wenn der ausgewählte Host einen Fehler meldet. Auf dem Tab **Speicher** bleiben Hardware-Zustand und Dateisystemkapazität unabhängig voneinander sichtbar. Sie können sehen, wie viele Spiegelungsmitglieder synchronisiert sind, selbst wenn ein Dateisystem reichlich freien Speicherplatz aufweist. Siehe [Einen beeinträchtigten Spiegel diagnostizieren](diagnostics.md#host-storage-health).

Der Controller fordert über das authentifizierte Mesh beim ausgewählten Node dessen eigenen Snapshot an. Beide Seiten müssen diesen Lesevorgang unterstützen. Wenn ein älterer Node die Mesh-Anmeldedaten ablehnt, nennt die Seite den Node und die zu prüfende Berechtigung. Ein Betrachter kann einen Node auswählen. Die Node-Anmeldedaten können nur für den eigenen Host antworten.

CPU-Auslastung, zugesicherter Arbeitsspeicher, der am stärksten ausgelastete Mountpunkt und der Netzwerkdurchsatz teilen sich eine kompakte Zusammenfassung. **Übersicht** enthält Host- und Daemon-Betriebszeit, Prozessspeicher, den gemeldeten Build und eine erweiterbare Auslastung pro Kern. **Speicher** listet alle gemeldeten Mountpunkte nach Auslastung mit ihren verfügbaren Bytes auf. **Netzwerk** listet die gemeldeten externen Schnittstellen mit beiden IP-Familien und Verbindungsgeschwindigkeit auf. Bei aktualisierten Peers aggregiert die Rate aktive externe Schnittstellen, sobald Stichproben verfügbar sind. Ältere Peers melden ihren ursprünglichen Netzwerk-Erfassungsbereich.

Ein unvollständiger Snapshot benennt jeden fehlenden Collector und den Grund dafür. Ein nicht erreichbarer Peer behält seine eigene letzte Messung mit einer Warnung bei. Beim Wechseln des Hosts wird der vorherige Messwert gelöscht. Ein Snapshot, der älter als 15 Sekunden ist, wird als veraltet markiert. Eine Remote-Uhr, die mehr als 15 Sekunden vorausgeht, wird separat gemeldet. CLI und Agents können denselben Snapshot mit `omnitron --json system --node <id>` abrufen.

### Dashboard Builder {#dashboard-builder}

Öffnen Sie `/dashboard-builder`, wählen Sie ein Dashboard aus und klicken Sie auf **Edit layout**. Über **Add panel** können Sie Anwendungsanzahlen und Ressourcensummen, gespeicherte CPU- oder Speicherverläufe, Fehler und Neustarts, die Controller-Runtime oder aktive Alarme auswählen. Legen Sie Titel, Breite und optional den exakten Anwendungsnamen fest. Ein Anwendungs-Panel folgt dem ausgewählten Projekt und Stack. Controller-Panels weisen ihren Geltungsbereich explizit aus.

Über die Optionen eines Panels können Sie es bearbeiten, nach vorne oder hinten verschieben (einschließlich direkter Tastatursteuerung mit Konfliktschutz gegen gleichzeitige Layout-Änderungen) oder entfernen. Diese Aktionen lassen sich über die Tastatur bedienen. Auf schmalen Bildschirmen ordnen sich die Karten einspaltig an. Die Aktion **Data** eines Diagramms öffnet die zugrunde liegenden exakten Messwerte. Verlaufsdiagramme verwenden gespeicherte Stichproben mit ihren ursprünglichen Zeitstempeln. Fehlende Stichproben hinterlassen Lücken. Eine nicht verfügbare Quelle oder eine fehlende Berechtigung wird auf dem betroffenen Panel angezeigt. Eine fehlgeschlagene Alarmanfrage kann nicht zu einem Zählerstand von null führen.

Wenn **Live** pausiert ist, wird beim Auswählen einer anderen Datenquelle oder eines anderen Verlaufsfensters einmalig gelesen. **Refresh** fordert eine weitere Messung an.

Unter **Dashboard options → Settings** ändern Sie Name, Aktualisierungsintervall und Verlaufsfenster. **New dashboard** startet ein leeres Board. **Duplicate** erstellt ein unabhängiges Layout. **Export layout** und **Import layout** übertragen versioniertes JSON zwischen Browsern. Beim Import wird das Layout validiert und ein separates Dashboard angelegt. Layout-Änderungen werden in diesem Browser gespeichert. Falls der Speicher einen Schreibvorgang ablehnt, exportieren Sie das Sitzungs-Layout vor dem Schließen. Das Dokument enthält Panel-Definitionen und Filter. Messwerte und Berechtigungen stammen aus der empfangenden Console.

### Einstellungen {#settings}

`/settings` nutzt vier Prism-Tabs für das angemeldete Konto und browserlokale Benachrichtigungseinstellungen:

- **General** — zeigt das aktuelle Kontoprofil (Benutzername, Anzeigename, Rolle, Benutzer-ID) zusammen mit der Karte **Backend runtime** (`BackendRuntimeCard`).
- **Security** — Self-Service-Passwortänderung, die clientseitig mit `consolePasswordError` validiert wird, bevor `OmnitronAuth.changePassword` aufgerufen wird.
- **Sessions** — listet aktive Sitzungen aus `OmnitronAuth.getActiveSessions` auf, markiert die `current`-Sitzung, widerruft einzelne andere Sitzungen über `OmnitronAuth.signOut` und bietet **Revoke All Others**, wenn mehr als eine weitere Sitzung aktiv ist.
- **Notifications** — browserlokale (`localStorage`) Umschalter für Desktop-Benachrichtigungen (fordert beim Aktivieren die Browser-Berechtigung `Notification` an), akustische Alarme und den minimalen Schweregrad (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Die Theme-Auswahl (**Light**, **Dark**, **Use system theme**) befindet sich im **Account**-Menü der Kopfzeile und nicht in einem separaten Einstellungs-Tab.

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

Das Zugriffstoken wird im `sessionStorage` unter dem Schlüssel `omnitron_token` gespeichert (über `SessionTokenStorage` von Prism). Beim Abmelden wird es gelöscht und `OmnitronAuth.signOut({ sessionId })` aufgerufen. Die Methoden `signIn`, `validateToken`, `validateSession`, `refreshSession` und `signOut` deklarieren anonymen Transportzugriff. Sitzungs-IDs bleiben Bearer-Zugangsdaten; eine authentifizierte Abmeldung prüft zusätzlich die Eigentümerschaft.

## RBAC in der UI {#rbac-in-the-ui}

Die Webapp nutzt die drei menschlichen Rollen des Daemons (`viewer`, `operator`, `admin`) über `OmnitronAccess.describe()`. Die Antwort wird aus den aktiven RPC-Dekoratoren und Autorisierungsregeln erstellt. Im Browser gibt es keine unabhängig gepflegte Rollenmatrix.

| Oberfläche | Verhalten |
| --- | --- |
| Navigation und geschützte Seiten | Werden nur angezeigt, wenn die zugrunde liegende Lesemethode gewährt ist (`/audit` erfordert sowohl `OmnitronAudit.available` als auch `OmnitronAudit.list`; projektbezogenes `/pipelines` erfordert `OmnitronPipelines.listWorkspace`; `/backups` erfordert eine beliebige `OmnitronBackups`-Leseberechtigung) |
| Steuerelemente und Dialoge für Änderungen | Werden ausgeblendet, wenn die entsprechende RPC-Berechtigung fehlt |
| Access | Zeigt die Methodenberechtigungen des aktuellen Kontos; Administrator-Kontosteuerelemente erfordern eigene Berechtigungen |
| SSH-Arbeitsbereich | Nur für Administratoren, mit Live-Sitzungs- und Eigentümerschaftsprüfungen bei jeder Operation |
| Einstellungen | Einstellungen des aktuellen Kontos bzw. der Sitzung sowie Passwortänderungen |

`useAccess()` und `Can` verarbeiten typisierte `service.method`-Berechtigungen; `AccessBoundary` nutzt den reinen Guard-Authentifizierungseinstieg von Prism. Eine fehlende oder fehlgeschlagene Überprüfung gewährt keinerlei Rechte. Der Daemon setzt jede Anfrage unabhängig durch. Siehe [Console-Zugriff](./access.md) für Grenzen und Erweiterungspunkte.

## Echtzeit-Ereignisfluss {#real-time-event-flow}

Die Webapp nutzt `OmnitronEvents` für Live-Updates:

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

Die Console nutzt zwei Transporte für eine einzige Netron-API. Typisierte Aufrufe wie `OmnitronLogs.queryLogs` und `OmnitronNodes.getKernelRollout` verwenden den HTTP-Transport unter `/netron/`. Push-Ereignisse nutzen den WebSocket-Transport unter `/ws`. Der Browser authentifiziert seinen Netron-Peer und abonniert über `OmnitronEvents`.

Die Webapp abonniert über einen einzelnen `DaemonWsClient` (`src/netron/ws-client.ts`), der den gemeinsamen Echtzeit-Store speist. Die Statusleiste hält ein Abonnement während der gesamten authentifizierten Console-Sitzung aufrecht, einschließlich des Direkteinstiegs in Access, Files oder Terminal. Seitenabonnements teilen sich dieselbe Verbindung; das Verlassen einer Seite trennt die Statusleiste nicht.

**Live** bedeutet, dass sowohl die Authentifizierung als auch das Ereignisabonnement erfolgreich waren. **Polling** bedeutet, dass Push nicht verfügbar ist und begrenztes Polling die Aktualisierungen liefert. Das Freigeben des letzten Consumers setzt den Verbindungsstatus sofort zurück; eine zuvor verbundene Seite kann keinen veralteten Live-Indikator zurücklassen. Abmeldung und widerrufene Sitzungen schließen ihre Abonnements. Diese Regeln gelten für jede autorisierte Rolle.

## Build- und Ausführungsmodi {#build--run-modes}

### Entwicklungsmodus {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Der RPC-Client verwendet eine relative `baseUrl`, sodass der Vite-Dev-Server die Anfragen an den Daemon weiterleitet (siehe `vite.config.ts`): `/netron/*` → `http://localhost:9801` (Daemon-HTTP) und `/ws` → der Netron-WebSocket-Transport des Daemons auf `:9802`. Der Daemon muss bereits laufen (`omnitron up`).

Der Dev-Server läuft bewusst auf `9810`, außerhalb von `9800`–`9803`. Früher forderte er `9802` an — den WebSocket-Port des Daemons —, sodass er nicht starten konnte, während der Daemon lief, mit dem er kommunizieren sollte, und sein eigener `/ws`-Proxy zeigte auf sich selbst zurück. Melden Sie sich mit demselben Konto an, das Sie auch beim Produktions-Build verwenden — die Migration `001_initial_schema` legt beim ersten Daemon-Start einen einzelnen Benutzer `admin` mit dem Passwort `admin` an, und das Passwort muss vor einer externen Freigabe über Settings → Security geändert werden. Der Console-Start fällt auf Loopback zurück, solange diese Initial-Zugangsdaten noch aktiv sind. Ein Master verweigert die öffentliche TCP/HTTP/WebSocket-Registrierung, bis die Zugangsdatenprüfung bestätigt, dass das Standardpasswort nicht mehr akzeptiert wird; eine nicht verfügbare Prüfung verweigert die Veröffentlichung ebenfalls.

### Produktions-Build {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Das kompilierte Bundle landet in `webapp/dist/`. Es wird **nicht** direkt vom Daemon ausgeliefert — `omnitron webapp start` startet einen `omnitron-nginx`-Container, der `dist/` einbindet, auf `:9800` ausliefert und `/netron/*` per Reverse-Proxy an den HTTP-Listener des Daemons (`:9801`) sowie `/ws` an dessen WebSocket-Transport (`:9802`) weiterleitet.

Ein laufender nginx-Container kann dieses Verzeichnis direkt lesen. Für die Validierung, während die Console bereits Traffic bedient, verwenden Sie den [isolierten Build](#publishing-console-updates) aus dem Stammverzeichnis des Omni-Repositorys. Das Ausgabeverzeichnis muss neu sein.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktivieren Sie Backend und Frontend gemeinsam, wenn eine Änderung neue RPC-Services hinzufügt. `OmnitronAccess` und `OmnitronTerminal` werden beim Start des Masters registriert; das bloße Kopieren von Browser-Assets kann sie nicht aktivieren. Planen Sie den Daemon-Neustart um überwachte Workloads herum, überprüfen Sie die neuen Services über die CLI und wechseln Sie dann die ausgelieferten Assets. Halten Sie das vorherige Frontend für ein Rollback bereit.

Erfassen Sie vor dem Neustart den Status jeder Anwendung und den Zustand der Kindprozesse, nicht nur die aggregierte Online-Anzahl. Prüfen Sie, ob native ausführbare Dateien noch vorhanden sind, ob der installierte Abhängigkeitsgraph die vorgesehene Titan-Instanz auflöst und ob unveränderliche Runtime-Prüfungen bestehen. Langlebige Prozesse können weiterhin gesund bleiben, nachdem ihre Abhängigkeiten auf der Festplatte mit einem Neustart inkompatibel geworden sind.

Bewahren Sie das vorherige Backend, Frontend, die Konfiguration, einen konsistenten Datenbank-Snapshot, Lockfiles und die tatsächlichen Abhängigkeitsartefakte auf. Eine Quellcode-Revision oder ein Hash-Manifest allein kann eine nicht archivierte, entwicklungsverknüpfte Runtime nicht rekonstruieren. Ersetzen Sie nicht den alten Integritäts-Hash eines Experiments, um neue Abhängigkeiten zuzulassen; registrieren Sie eine eigene Fortsetzung und behalten Sie die bisherigen Ergebnisse bei.

Überprüfen Sie nach der Aktivierung die effektiven Berechtigungen mit `omnitron access show`, vergleichen Sie jeden zuvor laufenden Prozess mit der Baseline und prüfen Sie zusätzlich zum Prozessstatus den Gesundheitszustand der Anwendungen. Testen Sie Admin-, Operator- und Viewer-Ansichten, den Sitzungswiderruf sowie eine unabhängig verifizierte SSH-Verbindung. Vergewissern Sie sich, dass Vertrauensänderungen und Terminal-Lebenszyklusereignisse im Audit erscheinen. Entfernen Sie temporäre Testkonten und schließen Sie Test-Shells nach der Verifizierung.

### Webapp öffnen {#open-the-webapp}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron webapp build` | Bundle kompilieren (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | `omnitron-nginx`-Container für statische Dateien und Gateway starten (`-f`/`--force` erstellt ihn neu) |
| `omnitron webapp stop` | nginx-Container stoppen und entfernen |
| `omnitron webapp status` | Melden, ob der Console-Container läuft / gesund ist |
| `omnitron webapp open` | Laufende Webapp im Systembrowser öffnen (startet sie zuerst, falls gestoppt) |

Alle Console-Lebenszyklusbefehle unterstützen `--json` mit einem einzelnen strukturierten Ergebnis und ohne Fortschrittstexte. Eine fehlgeschlagene Folgeaktion nach erfolgreichem Start wird als `outcome: "applied"` gemeldet, anstatt zu suggerieren, die Console sei wieder gestoppt worden. Verwenden Sie `omnitron --json webapp status`, um den beobachteten Containerstatus zu prüfen; siehe [CLI-Ausgabe und Lebenszyklusergebnisse](./cli.md#webapp-console-ui).


## Projektumschalter {#project-switcher}

Die Kopfzeile zeigt den durch die aktuelle URL benannten Workspace an. Nutzen Sie das Workspace-Menü, um erneut zu einem Projekt zu wechseln. Das Öffnen eines Links zu einem anderen Projekt führt Sie zum Eigentümer der Ressource, auch in einem neuen Tab. Die Zurück-Schaltfläche des Browsers kehrt zur vorherigen Adresse und deren Stack-Filter zurück.

## Leere und nicht verfügbare Daten {#empty--error-states}

Ein abgeschlossenes Inventar mit null Einträgen zeigt einen Leerzustand an. Ein anfänglicher Lesefehler zeigt seinen Fehler und eine Aktion für einen erneuten Versuch an. Wenn eine Aktualisierung nach einem früheren Erfolg fehlschlägt, kennzeichnen Seiten, die den letzten Messwert behalten, diesen als veraltet. Eine Zugriffsverweigerung löscht geschützte Messwerte in der betroffenen Ansicht. Eine verspätete Antwort aus der vorherigen Ansicht kann sie nicht erneut befüllen. Prüfen Sie vor einem erneuten Versuch den aktuellen Workspace und die Berechtigung.

## Performance-Eigenschaften {#performance-characteristics}

- **Code-Splitting** — jede Seite ist über `React.lazy` eingebunden.
- **HMR** — Vite + SWC; im Entwicklungsmodus verzögerungsfrei.
- **Polling + Push** — Seiten fragen den Daemon intervallbasiert ab und der gemeinsame `zustand`-Echtzeit-Store wendet Push-Ereignisse an; keine TanStack-/React-Query-Cache-Schicht.
- **WebSocket** für `OmnitronEvents`-Abonnenten — ein `DaemonWsClient`-Socket pro Tab.

## Neue Seite hinzufügen {#adding-a-new-page}

1. Legen Sie die Seite unter `src/pages/` ab und registrieren Sie ihre Lazy-Route in `src/routes/index.tsx`.
2. Deklarieren Sie den System- oder Projekt-Scope der Seite, die erforderlichen RPC-Berechtigungen und die Stack-Filter-Unterstützung in `src/routes/navigation.tsx`. Seitenleiste, Befehlspalette und Route-Guard lesen dieselbe Definition. Verwenden Sie für Links zu Ressourcen den gemeinsamen Workspace-URL-Builder.
3. Lesen Sie Daten über den typisierten Netron-Service in `src/netron/client.ts`. Verwenden Sie das gemeinsame Inventar für Projektdaten und `usePolledResource` für unabhängig aktualisierte Messwerte weiter.
4. Testen Sie den Direkteinstieg, Workspace-Wechsel und die Rolle mit den geringsten Rechten, die die Seite nutzen darf.

## Anti-Patterns {#anti-patterns}

- **Secrets im `localStorage` speichern.** Verwenden Sie dort nur das Auth-Token; für eigentliche Secrets ist `OmnitronSecrets` im Daemon der richtige Ort.
- **Polling statt Abonnieren.** Wenn `OmnitronEvents` die Änderung bereits aussendet, nutzen Sie es — das erspart dem Daemon viele RPC-Roundtrips.
- **`AuthGuard` umgehen.** Jede geschützte Route sollte unter dem `<AuthGuard>`-Wrapper liegen; Ad-hoc-Authentifizierungsprüfungen pro Seite laufen auseinander.
- **Den Daemon direkt mit `fetch` aufrufen.** Verwenden Sie die typisierten Service-Proxys aus `src/netron/client.ts` — sie übermitteln das Bearer-Token und bieten Ihnen durchgängige Typen aus den Daemon-DTOs.

## SSH- und Rollenverwaltung {#ssh-and-role-administration}

[SSH-Arbeitsbereich](./terminal.md) bietet unabhängige Terminal-Tabs, eine geteilte Ansicht, Suche, Einfügeprüfung und einen gemeinsamen CLI-/Backend-Lebenszyklus über Xec. Er wird per Lazy Loading geladen und bleibt nach der ersten Verwendung beim Navigieren gemountet.

[Zugriff](./access.md) zeigt jeder menschlichen Rolle die Richtlinie des laufenden Daemons an. Administratoren können Konten anlegen, Rollen ändern und Sitzungen widerrufen. Kontoänderungen und ihre Audit-Einträge werden gemeinsam festgeschrieben; Abfragen des Kontoverzeichnisses geben niemals Passwort-Hashes oder Zweitfaktor-Secrets zurück.

## Kompakte Navigation und Scrollverhalten {#compact-navigation-and-scrolling}

Die Seiten der Console verwenden einen einzigen Breadcrumb-Pfad zur Orientierung und Navigation. Eine ausgeblendete Überschrift der ersten Ebene und der Titel des Browser-Tabs behalten den Seitennamen für die Barrierefreiheit bei. Übergeordnete Breadcrumbs nutzen clientseitiges Routing, sodass beim Wechseln zwischen Bereichen gemountete Arbeitsbereiche und ihre SSH-Sitzungen erhalten bleiben. Seitenaktionen verbleiben neben dem Pfad; Inhaltsüberschriften kennzeichnen weiterhin Karten und Unterabschnitte.

Der aktive Eintrag in der Seitenleiste kennzeichnet den Bereich, zu dem die geöffnete Ressource gehört. Übergeordnete Breadcrumbs verlinken auf Bestandsübersichten, die der Operator lesen darf. Die Zurück-Schaltfläche des Browsers stellt die verweisende Seite mit ihrem ursprünglichen Arbeitsbereich und Filter wieder her.

Die Anwendungs-Shell füllt den verfügbaren Viewport aus. Header, Navigation und Statusleiste bleiben innerhalb des Fensters, während gewöhnliche Seiten im Hauptbereich scrollen. SSH-Bereiche und die Topologie-Zeichenfläche verwalten ihr internes Scrollen selbst. Auf schmalen Bildschirmen blendet die Statusleiste sekundäre Details schrittweise aus, behält jedoch den Verbindungs- und Anwendungszustand bei. Prism-Theme-Tokens liefern die Farben für Terminal-Hintergrund, Text, Cursor und Auswahl.


### Rückmeldung bei Operationen {#feedback-for-operations}

Durch Benutzer ausgelöste Vorgänge reagieren unmittelbar am Ort der Aktion. Die gemeinsame Komponente `OperationStatus` der Console zeigt den Operationsnamen, den relevanten Kontext und die verstrichene Wartezeit an; MUI-Loading-Buttons verhindern wiederholtes Absenden. Nach zehn Sekunden weist der Status ausdrücklich darauf hin, dass weiterhin auf eine Bestätigung gewartet wird. Dabei handelt es sich um Warteindikatoren, nicht um Fortschrittsschätzungen. Screenreader erhalten den Operationsstatus ohne sekündliche Sprachaktualisierung; Einstellungen für reduzierte Bewegung werden berücksichtigt.

SSH-Verbindungen/-Schließungen, das Öffnen und Speichern von Dateien, Übertragungssteuerungen, Konto- und Rollenänderungen, Stack-Importe, Topologie-Lesevorgänge/-Pläne/-Änderungen, das Speichern von Automatisierungsdefinitionen, die Release-Bereinigung sowie die manuelle Knotenaktualisierung nutzen diese Rückmeldung. Fehler verbleiben in dem Dialog oder Arbeitsbereich, in dem die Operation angefordert wurde. Schreiboperationen werden nicht automatisch wiederholt. Eine Zeitüberschreitung der Anfrage darf nicht als Beweis dafür dargestellt werden, dass die entfernte Operation fehlgeschlagen ist oder abgebrochen wurde.

Während einer Hintergrundaktualisierung kann die aktuelle autorisierte Ansicht den letzten erfolgreichen Stand beibehalten. Eine explizite Aktualisierung zeigt ihren eigenen Wartezustand an. Übertragungen übernehmen den Byte-/Dateifortschritt vom Daemon; ein Upload, der auf seine Veröffentlichung wartet, bedeutet nicht allein deshalb den Abschluss, weil alle Bytes übertragen wurden.

Der Designvertrag für jede neue Aktion ist derselbe: sofortige Empfangsbestätigung, ein wahrheitsgemäßer Wartezustand, ein bestätigtes Ergebnis oder eine handlungsorientierte Fehlermeldung sowie Details bei Bedarf. Halten Sie die primäre Rückmeldung neben dem auslösenden Steuerelement und vermeiden Sie doppelte Banner und Dialoge. Ein unbekannter Abschluss ist ein eigenständiger Zustand – niemals ein Erfolg oder ein frei erfundener Prozentsatz. Tastaturfokus und barrierefreie Statusansagen sind Teil der Aktion und kein zusätzlicher Interaktionsmodus.

CLI und Agenten müssen dieselben Ergebniskategorien und Diagnose-IDs erhalten wie die Console. In HTTP RPC unterscheiden stabile numerische Fehlercodes zwischen verweigertem Zugriff (403), verlorener Identität (401), Konflikten (409) und nicht verfügbarer Autorität (503). Weder ein Ladespinner noch eine englische Fehlerzeichenkette stellt einen Automatisierungsvertrag dar.

### Ein aufgeklapptes Protokollereignis lesen {#reading-an-expanded-log-event}

Ein aufgeklapptes Ereignis führt die ausgewählte Zeile auf einer gemeinsamen Fläche fort, mit einem schmalen Akzentstreifen für den Schweregrad und ausgerichtetem Kontext, getrennt durch dünne Trennlinien. Mehrzeilige Nachrichten behalten Zeilenumbrüche bei und lange Tokens werden innerhalb des Viewports umgebrochen. In schmalen Fenstern rückt die Nachricht unter Zeitstempel, Anwendung und Schweregrad, und Metadatenfelder werden untereinander gestapelt.

**Enter** oder **Leertaste** auf der Zeile klappt sie auf. **Escape** klappt das Ereignis wieder zu und setzt den Fokus zurück auf das Aufklappelement. Anwendungsfelder, Ereignis- und Erfassungszeiten, Quell-Stream, Trace und Labels bleiben lesbar, ohne dass eine JSON-Karte geöffnet werden muss. **Rohereignis** legt den vollständigen Originaldatensatz einschließlich Erfassungssequenz und Empfangsmetadaten offen. **JSON kopieren** kopiert diesen Datensatz und meldet Fehler bei der Zwischenablage mit einer Ausweichmöglichkeit über markierbaren Text.

### Tabellen, Filter und Overlays {#tables-filters-and-overlays}

Die gemeinsamen Prism-Komponenten `Table` und `AdminDataTable` kapseln horizontales Scrollen innerhalb von `TableViewport`. Fokussieren Sie einen benannten Tabellenbereich, um mit der Tastatur zu scrollen; Zeilen mit `onRowClick` akzeptieren ebenfalls Enter und die Leertaste, ohne verschachtelte Links oder Schaltflächen abzufangen. Die Seitennummerierung bleibt außerhalb der scrollenden Zeilen und ordnet sich neu an, wenn ihr Container schmal ist. `maxHeight` begrenzt die Zeilen, nicht die Seitennummerierung. Die Console gibt breiten Betriebstabellen eine lesbare Mindestbreite, anstatt deren Spalten in das Fenster zu quetschen.

Audit ist ein nur für Administratoren zugänglicher Verlauf von Control-Plane-Aktionen über alle Projekte hinweg; die Arbeitsbereichsauswahl schränkt ihn nicht ein. Filter für Ressource, Aktion und Akteur sind explizit. Jede Zeile zeigt einen kompakten Zeitstempel, die Aktion, das Ergebnis und den Akteur. Klappen Sie die Zeile per Klick, Enter oder Leertaste auf, um den genauen Zeitpunkt, die Ressource, die Herkunft und strukturierte Details über denselben Feld-Renderer wie bei den Anwendungsprotokollen zu lesen. Escape klappt die Details wieder zu. Lange Kennungen werden innerhalb der Zeile umgebrochen.

Akteur-Badges behalten die Unterscheidung zwischen **Lokaler Client** (`omnitron-local`, CLI oder MCP, die über den privaten Unix-Socket zugelassen wurden), **System** (eine eigene Aktion des Daemons), **Service** (ein anderer Control-Plane-Principal) und **Benutzer** (ein Console-Konto) bei. Die vollständige gespeicherte Identität bleibt in den Details verfügbar; ein Badge erfindet keinen Benutzernamen und führt keine unterschiedlichen Principals zusammen.

**Ältere laden** friert die sichtbare Seite ein und folgt der ID des letzten Eintrags. Der Server sortiert gleiche Zeitstempel nach der ID und vergleicht Zeitstempel innerhalb von PostgreSQL, sodass die geringere Zeitstempel-Genauigkeit von JavaScript keine Datensätze überspringen kann. **Fortsetzen** oder **Aktualisieren** kehrt zur neuesten Seite zurück. Ein gelöschter Cursor erfordert eine Aktualisierung; ein nicht verfügbarer Verlauf wird nicht als leerer, intakter Audit-Pfad dargestellt. Strukturierte Details sind begrenzt, und Zugangsdaten werden sowohl beim Schreiben als auch beim Lesen geschwärzt, einschließlich verschachtelter Arrays aus älteren Datensätzen. Historische `[object]`-Platzhalter können Informationen, die nie gespeichert wurden, nicht wiederherstellen.

Zugriff verwendet ein kompaktes Menü für Kontoaktionen, eine einklappbare Rollenreferenz und eine löschbare Berechtigungssuche mit einem expliziten Zustand für fehlende Treffer. Berechtigungen stammen weiterhin vom Daemon; eine visuelle Neuordnung ändert die Richtlinie nicht.

Formulare und Menüs erben die MUI-Überschreibungen von Prism. Dialoge füllen kleine Viewports mit `100dvh` aus; ihr Inhalt scrollt, während die Aktionsschaltflächen erreichbar bleiben. Lange Menübeschriftungen werden umgebrochen, Formularpaare werden auf kleinen Fenstern untereinander gestapelt und sekundäre Kontoaktionen geben beim Schließen den Tastaturfokus an ihren Auslöser zurück. Öffnen Sie einen Bestätigungsdialog, um eine Operation zu prüfen; das bloße Öffnen eines Menüs oder Formulars führt sie nicht aus.

Die Arbeitsbereichsauswahl verwendet dasselbe MUI-Menü und dieselben Prism-Abstände wie Zeilenaktionen, Select-Steuerelemente und Kontextmenüs. Menügruppen haben symmetrische Abstände um Trennlinien, und das Menü scrollt innerhalb des Viewports als ein einziger Tastaturbereich. Die Pfeiltasten bewegen zwischen den Einträgen; Pos1/Ende erreichen den Anfang beziehungsweise das Ende. **Projekt hinzufügen** öffnet das vorhandene Registrierungsformular und wird nur mit `OmnitronProject.addProject` angeboten; das Öffnen des Formulars registriert noch nichts.

Führen Sie alle Console-Tests mit `pnpm --dir apps/omnitron/webapp test` aus. Dieser Befehl umfasst sowohl `test/webapp` als auch kolokierte `webapp/src`-Tests unter Verwendung derselben Aliase wie die Paket-Suite, einschließlich echter Topologie-Knoten-Verbindungspunkte.

Die Console übergibt das gemeinsame `omnitronTheme` aus Prism an `PrismProvider`. Das Theme liefert die hellen und dunklen Oberflächen, die Komponentengeometrie sowie die Interaktionszustände.

## Automatisierungsarbeitsbereich {#automation-workspace}

Administratoren nutzen **Pipelines**, um Task-Abhängigkeiten zu bearbeiten, Ausführungsziele auszuwählen und eine exakte Definition vor dem Start eines Laufs zu prüfen. Öffnen Sie einen aufgezeichneten Lauf, um seine Schritte und Ausgaben zu inspizieren. [Pipeline-Ausführung und -Wiederherstellung](./automation.md)

**Flows** verbindet Quellen, Entscheidungen und Ausgaben. Ein Administrator kann ein Beispielereignis testen und eine vorgeschlagene Auswirkung prüfen, bevor der Graph im ausgewählten Arbeitsbereich aktiviert wird. [Einen Event-Flow erstellen](./flows.md)

**Agent Studio** verbindet einen Operator über lokale Subscription-Connectors mit einem Team. Im Systemarbeitsbereich kann ein Interview einen Projekt-Starter empfehlen. In einem Projektarbeitsbereich gehört die Konversation zu diesem Projekt und kann auf einen einzelnen Stack beschränkt werden. Der Operator prüft den Vorschlag. Dateierstellung und Deployment nutzen die Berechtigungen und den Prüfprozess der jeweiligen Dienste. [Agent Studio ausprobieren](./studio.md#try-agent-studio)

## Watch-Konfiguration {#watch-configuration}

Das erneute Aktivieren von Watch verwendet die zuletzt vom Daemon akzeptierte Start- oder Reload-Konfiguration, einschließlich einer Konfiguration, die aus einem registrierten Projekt ausgewählt wurde. Dabei wird keine unzusammenhängende Konfiguration aus dem Arbeitsverzeichnis des Aufrufers neu ermittelt. Build-Watcher für registrierte Anwendungen erscheinen im selben Watch-Status wie klassische Datei-Watcher.

Das Einlesen von Definitionen, initiale Builds und Watch-Rebuilds lösen Compiler-Quelllabels und Diagnosen relativ zum Quelleinstieg auf. Sie hängen nicht vom Arbeitsverzeichnis des Controller-Prozesses ab. Der Quellcode von Workspace-Paketen wird nach derselben Auflösungsrichtlinie kompiliert; installierte Pakete behalten ihre Runtime-Abhängigkeitsidentität bei.


## Dateiarbeitsbereich {#file-workspace}

[Dateien](./files.md) bietet zwei unabhängige, in Tabs organisierte Knotenorte, versionsgeprüfte Textbearbeitung und dauerhafte knotenübergreifende Kopiervorgänge. Prism-Tabs und Tabellen-Viewports teilen sich die Console-Shell; CodeMirror wird erst geladen, wenn ein Dokument geöffnet wird. Schmale Fenster behalten beide Bereiche hinter einem A/B-Umschalter bei. Der Standardexport ist `/`, begrenzt durch die Administratorautorisierung und das Betriebssystemkonto des Daemons; die Knotenkonfiguration kann Stammverzeichnisse einschränken, schreibgeschützt machen oder den Zugriff deaktivieren. Die Auswahl eines Verzeichnisses stellt explizite Modi für Archivdateien sowie zum Packen und Wiederherstellen bereit, deren Formate auf den gewählten Knoten geprüft werden. Der Übertragungsfortschritt unterscheidet zwischen Snapshots, Kodierung, Netzwerkbytes, Wiederherstellung und unvollständiger Veröffentlichung; bei Bereinigungsfehlern bleibt eine eigene Wiederholungsaktion verfügbar.


## Gemeinsame API-Verträge {#shared-api-contracts}

Console und CLI teilen sich die von `@omnitron-dev/omnitron/dto/services` exportierten Wire-Verträge. Backup-Abdeckung, Audit-Abfragen, Knotengesundheit, Rollout-Fortschritt und Release-Build-Fortschritt sind in der gemeinsamen DTO-Schicht deklariert; die Daemon-Implementierungen verwenden dieselben Definitionen. Bestehende Service-Typexporte bleiben aus Kompatibilitätsgründen verfügbar. Die Typprüfung der Console lädt keine Daemon-, Datenbank- oder Service-Implementierungen, und ein Compiler-Graph-Regressionstest erzwingt diese Grenze.

## Console-Updates veröffentlichen {#publishing-console-updates}

In einem Quellcode-Checkout führt `pnpm --filter @omnitron/console build` zunächst einen Typecheck durch und erstellt den Build vor der Veröffentlichung in einem temporären Verzeichnis. `omnitron webapp build` nutzt denselben Pfad. Dabei lässt es niemals zu, dass Vite das von nginx ausgelieferte Verzeichnis leert.

Assets mit Hash werden aufgenommen, bevor das neue HTML atomar ersetzt wird, während das gemountete Verzeichnis an Ort und Stelle bleibt. Bestehende URLs können ihre Bytes nicht verändern. Der Publisher bewahrt mindestens drei Generationen sowie eine siebentägige Schonfrist auf; die Bereinigung entfernt nur Dateien, die in seinem Publikations-Ledger verzeichnet sind und deren Bytes unverändert sind. Unbeteiligte Dateien werden niemals gelöscht. Das Ledger und ein exklusives Writer-Lock liegen neben `dist`, außerhalb des Web-Roots. Ein abgebrochener Publisher hinterlässt ein Lock mit seiner PID zur Überprüfung; vergewissern Sie sich, dass der Prozess beendet ist, bevor Sie es entfernen.

Der Runtime-Freezer lehnt ein Paket ab, das ein `webapp`-Verzeichnis ohne `webapp/dist/index.html` enthält. Binden Sie die vollständige vorab erstellte Console vor dem Einfrieren ein; ein bewusst Headless-Paket lässt `webapp` vollständig weg. Ändern Sie niemals eine versiegelte Runtime, um fehlende Assets hinzuzufügen: Bereiten Sie ein vollständiges Artefakt vor, überprüfen Sie es, aktivieren Sie es anschließend über den Workflow [Backend-Übergabe](./backend-handoff.md) und gleichen Sie den Console-Container mit `omnitron webapp start` ab.

Nur erfolgreiche Asset-Antworten werden zwischengespeichert: URLs mit Inhalts-Hash sind unveränderlich; Assets ohne Hash erfordern nach einer Stunde eine Revalidierung. Fehlgeschlagene Antworten, einschließlich fehlender Chunks (404), verwenden `Cache-Control: no-store`. Dies verhindert, dass eine vorübergehend fehlende Datei einen Browser auch nach der Wiederherstellung auf einer fehlgeschlagenen Route festhält. Browser, die solche Fehler aus älteren Versionen zwischengespeichert haben, erfordern möglicherweise ein erzwungenes Neuladen (Hard Reload).

Ein geöffneter Tab behält seinen geladenen Build. Console vergleicht seine Build-ID mithilfe des [Prism-Update-Monitors](../frontend/prism/components.md#update-notices) mit der Version in `/console-version.json`. Zwei Hinweise bieten aus unterschiedlichen Gründen **Reload** an.

- **Console update available.** Der Server hat eine andere Build-ID gemeldet.
- **This page could not load.** Eine Ressource konnte nicht geladen werden. Prüfen Sie die Verbindung, bevor Sie davon ausgehen, dass ein neuer Build verfügbar ist.

Bei einer fehlgeschlagenen Route bleiben geöffnete Editoren und Terminals eingehängt. Speichern Sie Ihren Entwurf und prüfen Sie ausstehende Vorgänge, bevor Sie **Reload** wählen. Der Schutz vor ungespeicherten Änderungen des Dateieditors gilt auch für ein explizites Neuladen. Console aktualisiert die Seite nicht automatisch und wiederholt auch keinen Befehl.

Verwenden Sie im Omni-Quellstammverzeichnis `pnpm exec xec build-console --out-dir` mit einem neuen Zielverzeichnis, um einen Kandidaten zu prüfen, zu bundeln und mit einem Zeitstempel zu versehen. Um aus einem geprüften Checkout zu veröffentlichen, führen Sie den folgenden Befehl aus. Er erstellt den Build erneut und aktualisiert das Verzeichnis `webapp/dist` dieses Checkouts.

```bash
pnpm exec xec build-console
```

Bewahren Sie den vorherigen geprüften Checkout, das Lock und die Assets für die Wiederherstellung auf. Ein reines Console-Update startet weder den Daemon noch Anwendungen oder Experiment-Worker neu. Die Aktualisierung von Backend-Code bleibt ein separater [Daemon-Wartungsvorgang](./daemon.md#updating-a-source-runtime).

Console konfiguriert die von Prism verwendete Diagramm-Engine mit den Linien-/Flächen- und Balken-Renderern, Legenden, Tastaturinteraktion, Werkzeugleiste, Exporten und Annotationen. Andere Prism-Konsumenten behalten ihre Standard-Engine bei. Fügen Sie weitere Diagramm-Importe in `src/charts.ts` von Console hinzu, wenn Sie einen anderen Diagrammtyp einführen. MUI/Emotion-Chunks behalten die Initialisierungsreihenfolge der Quellen bei; testen Sie die erstellte Anwendung nach Änderungen an den Chunking-Regeln in einem Browser und verlassen Sie sich nicht allein auf einen erfolgreichen Exit-Code des Bundlers.

Die Regressions-Suite des Publishers deckt eine unterbrochene HTML-Ersetzung, Assets in bestehenden geöffneten Tabs, Konflikte mit unveränderlichen URLs sowie eine begrenzte Aufbewahrung ab. Führen Sie sie mit `pnpm --filter @omnitron-dev/omnitron test:console-publication` aus.

### Historische Abdeckung in der Node-Diagnose {#historical-coverage-in-node-diagnostics}

Die Replikationsanzeige trennt eine fehlerfreie aktuelle Warteschlange von der Abdeckung aus der Zeit, bevor dauerhafte Empfangsbestätigungen (Receipts) existierten. Klappen Sie **History before receipts · coverage and gaps** auf, um für jeden geprüften Quellbereich die geprüften/erwarteten Zeilen, vorhandene und wiederhergestellte Datensätze, den Prüfzeitpunkt, die beibehaltene Genauigkeit sowie nicht verfügbare frühere Verlaufsdaten einzusehen. Dies verwendet dieselben Nachweise wie `omnitron node check`; siehe das [Wiederherstellungsverfahren](./cluster.md#history-before-delivery-receipts).

Wenn eine geprüfte Wiederherstellung eine bekannte Lücke schließt, zeigt der aufklappbare Bereich deren Begründung, den Prüfzeitpunkt und die separate Nachweisquelle an. Das ursprüngliche Audit bleibt erhalten; keine ungelöste Warnung wird durch eine fehlerfreie Anzeige der aktuellen Warteschlange gelöscht.


### Live-Log-Tail und vollständiger Verlauf {#live-log-tail-and-complete-history}

Die Anwendungskarte startet mit bis zu 200 Log-Einträgen. Mit einem Cursor fragt der Live-Tail im Zwei-Sekunden-Intervall mit einem begrenzten Fenster von bis zu 50 passenden Ereignissen pro Abfrage ab und hält bis zu 2.000 Zeilen im Browser vor. Ein vollständig gefülltes Fenster wird explizit markiert: Eine Lastspitze kann das überschreiten, was der Tail anzeigt. Verwenden Sie einen historischen Zeitraum und eine Paginierung für den vollständigen gespeicherten Datenbankbestand, einschließlich verspätet eintreffender Ereignisse mit früheren Quell-Zeitstempeln. Die Erfassungs-/Journal- und Datenbank-Bestätigungsindikatoren beschreiben die dauerhafte Speicherung unabhängig von dieser begrenzten Anzeige. Ein fehlerfreier Ingestion-Indikator bedeutet nicht, dass aktuell jede gespeicherte Zeile auf dem Bildschirm sichtbar ist.


### Releases und aktuelle Deployments {#releases-and-current-deployments}

Die Ansicht **Deployment state** unter „Releases“ und in den Stack-Details kombiniert das bestehende Projektinventar mit der Deployment-Historie. Sie zeigt für jeden Stack die tatsächliche Anzahl laufender/konfigurierter Anwendungen sowie die Erreichbarkeit der Nodes an. Das zuletzt aufgezeichnete Deployment ist separat datiert und verlinkt. Die Anzahl der auf dem Controller gespeicherten Artefakte berücksichtigt den ausgewählten Projektfilter. Das Erstellen eines Artefakts startet keinen Stack.

**History: test** ist eine neutrale Verlaufsbezeichnung. **Git: no remote branch** beschreibt eine Beobachtung aus der Versionskontrolle zum Build-Zeitpunkt, kein lokales Deployment. Prozesse, die ihr aktuelles Release nicht attestieren, zeigen **Current release not reported** an. Fehlgeschlagene Lesevorgänge und nicht erreichbare Nodes bleiben unbekannt. Inventar-Aktualisierungen verwenden den gemeinsamen Workspace-Store wieder; ein Projektwechsel verwirft verspätete Antworten des alten Workspace.

Verifizierte Startbestätigungen (Launch Receipts) erscheinen getrennt von der Deployment-Historie, mit Abdeckung pro Node und konkreten Gründen für fehlende oder widersprüchliche Nachweise. **Inspect installed files** startet einen expliziten schreibgeschützten Vergleich mit aufbewahrten Archiven. Die Aktion zeigt den Fortschritt an und hält ihr mit einem Zeitstempel versehenes Ergebnis getrennt von der Startidentität: Geänderte installierte Dateien, mehrdeutige Basis-Releases und nicht unterstützte Node-Backends werden nicht zu einem verifizierten laufenden Release. Übereinstimmende Einstiegspunkte werden als Teilprüfungen gekennzeichnet, nicht als vollständige Installationsintegrität.

`omnitron release status <project>` verwendet dasselbe Lesemodell; fügen Sie `--inspect-installed` für denselben bedarfsgesteuerten Festplattenvergleich hinzu. Siehe [Releases und Verifizierung](./releases.md#understand-what-is-built-and-what-is-running) für die Nachweisgrenzen, das JSON-Format und die Exit-Codes.

## Siehe auch {#see-also}

- [CLI](./cli.md) — dieselbe Bedienoberfläche im Terminal
- [Services-Referenz](./services-reference.md) — jeder RPC, den die Webapp nutzt
- [Architektur](./architecture.md) — wo die Webapp angesiedelt ist
- [Prism](../frontend/prism/index.md) — stellt den von der Webapp genutzten RPC-Client `@omnitron-dev/prism/netron` sowie ausgewählte UI-Komponenten bereit (der Großteil der UI basiert auf MUI)
- [netron-browser](../frontend/netron/browser.md) — der zugrunde liegende Browser-RPC-Transport, auf dem der Netron-Client von Prism aufbaut
