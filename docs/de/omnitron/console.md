---
sidebar_position: 11
id: "de/omnitron/console"
slug: "/de/docs/omnitron/console"
title: "Web-Konsole"
description: "Finden Sie die richtige Anwendung, werten Sie Readiness und Metriken gemeinsam aus und vergleichen Sie eine Konsolen-Ansicht mit einer schreibgeschützten CLI-Prüfung."
locale: "de"
canonicalId: "omnitron/console"
canonicalSha256: "8266a06527f4155c"
---

# Web-Konsole {#web-console}

Console hilft Ihnen, zwei verschiedene Fragen zu beantworten. **Ist der Prozess online?**
Prüfen Sie dessen Instanz und Generation. **Kann er Traffic verarbeiten?** Untersuchen Sie
die Readiness-Prüfungen der Anwendung und deren aktuellste Beobachtung.

Führen Sie auf einer von Ihnen betriebenen Installation zuerst `omnitron webapp status` aus.
Wenn Console läuft, öffnen Sie die URL aus diesem Bericht und melden Sie sich an. Die Kurzform
`omnitron webapp open` kann bei gestoppter Console auch eine temporäre Console starten.
Verwenden Sie den Statusbefehl für eine schreibgeschützte Prüfung.

Dieser Leitfaden bezieht sich auf die [Console in Version 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp).
Sie nutzt dieselben Netron-RPC-Services wie die CLI. Der ausgewählte Workspace
und Ihre Berechtigungen bestimmen, welche Daten und Aktionen verfügbar sind.

## Eine Warnung auswerten {#read-a-warning}

Die Screenshots verwenden Beispieldaten aus einem Preview-Build von Console.
Vergleichen Sie Stack, Readiness und Metriken. Wählen Sie ein Bild aus, um es in voller Größe zu öffnen.

<ConsoleGuide hydrate="visible" locale="de" />

1. Vergleichen Sie unter **Sample → staging → Overview** die Bereiche **Process** und **Health**
   für `search`. Alle sieben Anwendungen sind online. Eine meldet eine Warnung.
2. Öffnen Sie **search → Overview**. Vier von fünf Prüfungen sind erfolgreich. Die Index-Warteschlange
   meldet 42 wartende Dokumente, wobei das älteste vor 35 Sekunden eingereiht wurde.
3. Öffnen Sie **Metrics**. Drei Anfragen haben seit dem Prozessstart den Status 5xx
   zurückgegeben. Die Latenz-Kachel deckt 60 Sekunden ab und die Diagramme zeigen fünf
   Minuten. Anhand dieser Gesamtzahl allein lässt sich der Zeitpunkt der Fehler nicht eingrenzen.
4. Verwenden Sie **View logs** in der Anwendungsübersicht, um das Zeitfenster
   rund um die Warnung zu untersuchen. Prüfen Sie, ob sich die Warteschlange
   leert, bevor Sie einen Neustart in Betracht ziehen. Die Anzahl allein sagt noch nicht aus,
   ob die Indexierung ins Stocken geraten ist.

Für eine zweite Ansicht desselben Stacks verwenden Sie den
[schreibgeschützten Befehlsgenerator](./cli.md#inspect-one-stack) mit dem Projekt
`sample` und dem Stack `staging`. Falls einer der beiden Namen von Ihrem aktuellen
Ziel abweicht, wechseln Sie zuerst den Workspace.

### Welchen Start lese ich gerade? {#which-launch}

Lesen Sie in der lokalen Anwendungskarte **Runtime → Generation** zusammen mit dem
Controller-Handle und der Prozess-ID ab. Eine Anwendung kann ihren Namen über einen
Neustart hinweg behalten. Prüfen Sie diese drei Bereiche, bevor Sie eine Schlussfolgerung ziehen.

| Bereich | Was die Anzeige abdeckt | Nächste Schritte |
| --- | --- | --- |
| **Overview** | Prozesszustand und Readiness sind getrennt. Ein Bericht aus einer anderen Generation kann diesen Start nicht verifizieren. | Lesen Sie Warnungen und Fehler zuerst. Wenn der Bericht abgelaufen ist oder die Aktualisierung fehlgeschlagen ist, prüfen Sie den Zeitstempel, bevor Sie sich auf frühere Ergebnisse verlassen. |
| **Logs** | Das Tail-Protokoll folgt dem lokalen Anwendungs-Handle. Es kann mehrere Starts umfassen. | Vergleichen Sie die Zeitstempel mit dem Startzeitpunkt. Nutzen Sie **Pause**, um ein stabiles Zeitfenster zu lesen, und **Refresh logs**, um einmalig abzurufen. |
| **Metrics** | Die Aggregation gilt für das lokale Handle. CPU- und Speicherverlauf erfordern eine separate Berechtigung. | Wählen Sie **History** und dann **Data** für die neuesten Werte, Mittelwerte und Spitzenwerte. Ein Bindestrich bedeutet, dass aktuell kein Messwert vorliegt. Eine Null steht für eine gemessene Null. |

**View logs** verschiebt den Fokus auf den Tab „Logs“. Sie können die Anwendungs-URL
mit `?tab=logs` oder `?tab=metrics` als Lesezeichen speichern. Suchtext wird nicht in die URL übernommen.
Ein Wechsel des Bereichs stoppt die Hintergrundabfragen des vorherigen Bereichs.

## Workspace- und Stack-Geltungsbereich {#workspace-and-stack-scope}

**Omnitron** zeigt den Controller und seine lokalen Prozesse an. **Projects** öffnet die Registry. Wählen Sie ein Projekt aus, um mit dessen Stacks, Anwendungen und Deployments zu arbeiten. Seiten wie **Logs** und **Topology** stehen in beiden Workspaces zur Verfügung und zeigen das jeweilige Inventar.

Angenommen, die Projekte `reports` und `billing` betreiben beide eine Anwendung namens `api` in einem `dev`-Stack. Öffnen Sie in der System-**Overview** die Zeile `reports/dev/api`. Das Ziel lautet `/projects/reports/apps/dev/api`. Die Kopfzeile kennzeichnet das Projekt, und **Applications** ist in der Seitenleiste aktiv. Bei vorhandenem Inventarzugriff öffnet das übergeordnete Breadcrumb-Element die Anwendungsliste. Ein geteilter Link, ein neuer Tab und ein Neuladen der Seite verweisen alle auf dieselbe Anwendung. Mit der Zurück-Schaltfläche des Browsers gelangen Sie wieder in den ursprünglichen Workspace.

Wählen Sie **All stacks** für das vollständige Inventar eines Projekts. Wählen Sie einen Stack, um die Listen einzugrenzen, zum Beispiel `/projects/reports/apps?stack=dev`. Stack-Details haben eine eigene Adresse, etwa `/projects/reports/stacks/dev`. Ein Release gehört zu seinem Build-Projekt und kann Beobachtungen aus mehreren Stacks enthalten. Die Auswahl eines Stacks grenzt diese Beobachtungen ein und legt das anfängliche Deployment-Ziel fest.

Das Workspace-Badge zählt die Stacks des Projekts. Die Fußzeile fasst den aktuellen Geltungsbereich zusammen. Auf schmalen Bildschirmen zeigt die Kopfzeile nur den Stack-Namen an. Öffnen Sie die Auswahl, um einen langen Namen vollständig zu lesen.

## Konsistente Platzierung von Aktionen {#consistent-action-placement}

Horizontale Karten- und Zeilen-Steuerelemente platzieren Entfernungsaktionen am vorderen Rand, mit zusätzlichem
Abstand vor regulären Befehlen. Karten-Fußzeilen halten diese regulären Befehle
am hinteren Rand zusammen, und Gruppen brechen auf schmalen Bildschirmen um. Reine Symbol-Steuerelemente
benennen ihre Aktion und Ressource für assistive Technologien.

Überlaufmenüs verwenden die gemeinsame Komponente `RowActions`: reguläre Befehle zuerst,
destruktive Befehle zuletzt hinter einer Trennlinie. Die Tastaturnavigation folgt dieser
Reihenfolge, und mit Escape kehren Sie zum Auslöser zurück. Bestätigungsdialoge belassen „Abbrechen“
vor der expliziten destruktiven Bestätigung. Das Neuanordnen von Steuerelementen hebt niemals
Rollenprüfungen, Eigentumsbeschränkungen, deaktivierte Zustände oder Bestätigungsschritte auf.

## Ein einheitliches Tastaturmodell {#one-keyboard-model}

Console verwendet drei Fokusebenen: **Console → Workspace-Bereich → Steuerelement**.
Der sichtbare Fokusring markiert das aktive Steuerelement; die Dateiauswahl ist unabhängig vom
Cursor. Die Befehlspalette nutzt dieselbe autorisierte Navigation wie die Seitenleiste.
Tastaturbefehle rufen die vorhandenen Aktionen auf und bewahren Berechtigungsprüfungen,
Bestätigungsdialoge sowie deaktivierte Zustände.

| Geltungsbereich | Tasten | Aktion |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Verfügbare Seite oder Befehl suchen |
| Console | Ctrl/Cmd+/ | Tastaturübersicht öffnen |
| Bereiche | F6 / Shift+F6 | Vorwärts / rückwärts zwischen Navigation, Werkzeugen, Tabellen und Workspaces wechseln |
| Aktuelle Ansicht | `/`, R | Verfügbare Suche fokussieren; aktuelle Ansicht aktualisieren |
| Steuerelemente | Tab / Shift+Tab | Zwischen Steuerelementen wechseln; Pfeiltasten bedienen Tabs und Menüs |
| Tabellen | Up/Down, Home/End, Page Up/Down | Durch Zeilen navigieren; Enter öffnet, Leertaste wählt aus, Escape kehrt zum Viewport zurück |
| Dateiliste | Tab / Shift+Tab | Einen Bereich in dessen Dateiliste betreten; zwischen A/B wechseln, auch auf schmalen Bildschirmen |
| Dateien | Escape | Zwischen der Dateiliste und ihren Steuerelementen wechseln |
| Dateiliste | Shift+Up/Down, Space, Ctrl/Cmd+A | Auswahl erweitern, Datei umschalten, geladene Einträge auswählen |
| Dateien | Enter, Left/Right, Alt+Left/Right | Öffnen, übergeordnetes/ausgewähltes Verzeichnis, Verzeichnisverlauf |
| Dateien | Ctrl/Cmd+L | Aktuellen Pfad bearbeiten |
| Dateien | F2, F4, F5, Delete | Umbenennen, öffnen/bearbeiten, in den anderen Bereich kopieren, in den Papierkorb verschieben |
| Logs | Home | Zu den neuesten angezeigten Logs springen |
| Topology | 0, 1 | Graphen einpassen, lesbaren Maßstab wiederherstellen |

Wenn Sie ein Dateipanel per Tab aus der Seitenleiste, per F6 oder durch programmatischen Fokus betreten, landet der Fokus direkt auf
dessen Dateiliste, genau wie beim Auswählen einer Zeile mit dem Mauszeiger. Tab wechselt dann zwischen A und B.
Escape wechselt in die Panel-Werkzeuge, in denen die reguläre Tab-Navigation zur Verfügung steht; ein erneutes Escape
kehrt zur Liste zurück. Ein Klick auf ein Eingabe- oder Auswahlfeld behält bewusst dessen
natives Verhalten bei. F6 wechselt zwischen Workspace-Bereichen und überspringt verschachtelte Breadcrumbs.
Damit verlassen Sie auch die SSH-Eingabe; in einem Editor-Dialog durchläuft F6 die Tabs, Werkzeuge
und das Dokument dieses Dialogs, niemals jedoch Steuerelemente im Hintergrund. Deren übrige Tastenkürzel und Texteingaben bleiben auf dieser Oberfläche;
Console fängt weder getippte Befehle noch Textkompositionen oder bereits verarbeitete Tastenereignisse ab.
Dialoge setzen Hintergrundbefehle aus. Ein beibehaltener, ausgeblendeter Files- oder SSH-Workspace
kann keine Tastenkürzel für eine andere Seite ausführen.

Die Befehlspalette nutzt `CommandPalette` aus Prism; das gemeinsame Tabellen- und Suchverhalten
stammt von `TableViewport` und `SearchInput` aus Prism. Neue Console-Bereiche sollten
diese Basiskomponenten sowie `data-keyboard-region` für sinnvolle Bereiche verwenden. Vorhandene
Such- und Aktualisierungsschaltflächen können `data-console-command` bereitstellen; spezialisierte Workspaces
registrieren Kontextaktionen mit `useConsoleActions`, die nur aktiviert sind, solange sie sichtbar sind.
Vermeiden Sie es, einen weiteren globalen Keydown-Listener zu installieren. Teilen Sie den Callback jedes Befehls
mit dem zugehörigen Zeiger-Steuerelement und prüfen Sie Berechtigungen an der RPC-Grenze erneut.

## Abhängigkeitsnachweise in der Topologie {#dependency-evidence-in-topology}

Die Topologie kombiniert gemessene Prozess- und Container-Zustände mit konfigurierten Beziehungen.
`OmnitronProject.getTopology` verwendet dieselben Anwendungsdefinitionen, denselben Infrastruktur-Resolver,
dieselbe Umgebungs-Priorisierung und dieselben Stack-Vault-Referenzen wie der Launch-Builder.
Schreibgeschützte Diagnosen verwenden erfasste Bootstrap-Metadaten und Konfigurationsdateien;
sie importieren niemals Anwendungs-Bootstraps und kompilieren keinen Anwendungsquellcode. Metadaten
bleiben über Backend-Übergaben hinweg erhalten. Wenn keine erfasste Deklaration vorliegt,
werden Datei- und Umgebungsabhängigkeiten dennoch angezeigt und die Abdeckung als unvollständig markiert.
Es werden Datenbank-, Redis-, S3- und deklarierte Service-Endpunkte sowie `dependsOn` extrahiert.
Eine separate Graph-Konfiguration ist nicht erforderlich. Gemeinsam genutzte Services erhalten Verknüpfungen von
jedem Consumer; externe Endpunkte sind separate Knoten mit dem Status **configured / unknown**,
bis unabhängige Runtime-Nachweise vorliegen.
Ein lokaler Loopback-Endpunkt kann einem gemeinsam genutzten Container in einem anderen Projekt auf
demselben Daemon zugeordnet werden, wenn sein Service und der veröffentlichte Port genau einen Provider eindeutig identifizieren.
Entfernte Loopback-Adressen verbleiben auf ihrem physischen Knoten; mehrdeutige Treffer bleiben
konfigurierte Endpunkte. Die Systemansicht beschränkt anwendungsspezifische Abdeckungswarnungen auf
die angezeigten Anwendungen, während Projektansichten ihre Stack-Abdeckung beibehalten.

Wählen Sie einen Knoten aus und öffnen Sie **Connections**, um Provider, Consumer und die
Konfigurationsschlüssel zu prüfen, die jede Beziehung begründen. Pfeile zeigen vom Consumer zum
Provider; Eigentumsverknüpfungen tragen die Beschriftung **Provisioned for**. Gestrichelte Abhängigkeitsverknüpfungen beschreiben
Konfiguration, keinen gemessenen Traffic. Benutzerinformationen, URL-Pfade, Abfrageparameter, Hashes
und Zugangsdaten gelangen niemals in diese Topologie-Antwort. Fehlende Definitionen oder
nicht verfügbare Backend-Unterstützung erzeugen eine Meldung über unvollständige Daten statt eines
scheinbar vollständigen leeren Graphen.

Der System-Workspace kombiniert die Anwendungen und Container dieses Daemons mit entfernten
Stack-Beobachtungen über Projekte hinweg; ein Projekt-Workspace grenzt dieses Inventar ein. Dies ist kein Paket-Trace: Beliebige
Verbindungen, die ausschließlich innerhalb des Anwendungscodes aufgebaut werden, werden nicht abgeleitet, und die aktuelle
Konfiguration kann von einem Prozess abweichen, der noch nicht neu gestartet wurde. Ein grüner
Container bestätigt seinen gemeldeten Zustand, nicht jedoch die Verbindung jedes Consumers zu ihm.

Die CLI liefert dieselben Nachweise:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Consumer- und Provider-Bahnen lassen Platz für Verknüpfungen und ordnen sich auf schmalen
Bildschirmen einspaltig an. Die Auswahl eines Knotens hebt seine Verbindungen hervor; der Inspektor bietet zudem
eine textuelle Darstellung. Die Control Plane erscheint einmal als System-Workspace,
nicht als leeres Anwendungsprojekt. Die Paketidentität unterscheidet sie von einer Benutzeranwendung,
die zufällig den Namen `omnitron` trägt.

## Tech-Stack {#tech-stack}

| Ebene | Auswahl |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 mit `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| UI-Komponenten | `@mui/material` (Emotion), mit ausgewählten Komponenten aus `@omnitron-dev/prism` |
| RPC-Client | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) über HTTP + WebSocket |
| Diagramme | Prism `Chart` / `useChart` (Lazy-Loading von ApexCharts) |
| Graphen | `@xyflow/react` (Topologie, Abhängigkeitsgraphen) |
| Zustand | `zustand`-Stores in `src/stores/` |
| Code-Splitting | Seitenweises `React.lazy()`; xterm wird mit SSH geladen; Prism-Komponenten verwenden explizite Subpfade |

## Dateisystem-Aufbau {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — statische Assets, unverändert ausgeliefert
- `src/`
  - `main.tsx` — Einstiegspunkt
  - `app.tsx` — <App/>-Root-Komponente
  - `routes/` — Router-Definition
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — per Lazy-Loading geladene Console-Bereiche
  - `components/` — gemeinsam genutzte UI-Bausteine
  - `hooks/` — benutzerdefinierte React-Hooks
  - `netron/` — Netron-Client und typisierte Daemon-Service-Bindings
  - `auth/` — Sitzung, effektive Berechtigungen und Seitenzugriff
  - `stores/` — Zustand-State-Stores
  - `assets/` — Icons
  - `utils/`
  - `stubs/` — fs/path-Stubs für durch Prism eingebundene Node-Builtins
:::

## Routenübersicht {#route-map}

Die Seitenleiste und die Befehlspalette verwenden dieselben Ziele, Berechtigungen und fünf Aufgabengruppen (**Workspace**, **Delivery**, **Observability**, **Infrastruktur** und **Administration**). Die Kopfzeile bietet einen beschrifteten Auslöser für **Befehle** (`Ctrl/Cmd+K`) sowie ein **Konto**-Menü mit Ihrem Benutzernamen und Ihrer Rolle, expliziten Design-Optionen (**Hell**, **Dunkel**, **Systemdesign verwenden**), **Tastenkombinationen** und **Abmelden**. Der Daemon prüft jeden Lesevorgang und jede Aktion, sobald die Console diese aufruft. Nach der Anmeldung öffnen Sie eine Ressource über ihren Workspace und ihren öffentlichen Namen. Ungültige oder nicht autorisierte Adressen zeigen einen Hinweis auf Nichtverfügbarkeit mit einem direkten Link zur ersten zugänglichen Startseite an, ohne abgelehnte Abfragen erneut auszuführen; gespeicherte Lesezeichen validieren Berechtigungen und vorhandene Stacks vor der Navigation.

| Bereich | Abschnitte | Beispiel-URLs |
| --- | --- | --- |
| System | Projekte, Nodes, Backups, SSH-Workspace, Dateien, Traces, Alerts, Zugriff, Audit, System und Einstellungen | `/projects`, `/nodes`, `/backups`, `/audit` |
| Projekt | Anwendungen und Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Beide | Übersicht, Agent Studio, Releases, Deployments, Pipelines, Logs, Metriken, Topologie, Container und Dashboard-Builder | `/` und `/projects/reports`, `/metrics` und `/projects/reports/metrics?stack=dev` |

Eine lokale Projektanwendung öffnet sich im Bereich **Anwendungen** ihres Projekts. Ein Remote-Deployment öffnet den Stack, der es meldet. Ein eigenständiger Prozess gehört zum Controller und kann über die System-**Übersicht** inspiziert werden. Die Berechtigung eines Kontos zum Inspizieren eines Prozesses und die Berechtigung zum Starten oder Stoppen werden getrennt geprüft.

## Seite für Seite {#page-by-page}

### Übersicht {#dashboard}

Wählen Sie ein Projekt und einen Stack aus, um dessen Anwendungen anzuzeigen, einschließlich derer, die auf einem Remote-Node beobachtet wurden. Im System-Workspace umfasst das Inventar die Prozesse dieses Daemons. Die Zusammenfassung zählt die Anwendungen im Status Online sowie die laufenden Stacks und summiert die für die Auswahl gemeldete CPU-Nutzung und den residenten Arbeitsspeicher.

Betrachten Sie **Prozess** und **Health** gemeinsam. Eine Anwendung kann online sein, während ihre Health-Probe fehlschlägt. **Health unbekannt** bedeutet, dass dem Controller keine Beobachtung vorliegt. Bestätigte Ausfälle und beeinträchtigte Anwendungen erscheinen zuerst. Verwenden Sie das Anwendungssuchfeld (**Anwendungen filtern**; Escape leert das Feld unter Beibehaltung des Fokus) zusammen mit **Erfordert Aufmerksamkeit**, um die Tabelle einzugrenzen. Gestoppte Anwendungen blenden Platzhalter-Nullwerte für CPU, Arbeitsspeicher, Betriebszeit und Neustarts aus; **Ressourcenverteilung** erfasst nur Anwendungen im Status Online. Wenn die URL einen Stack auswählt, der im Projekt nicht mehr existiert, zeigt die Übersicht eine Warnung mit **Alle Stacks anzeigen** an. **Metriken** sind ebenfalls direkt über den System-Workspace verlinkt. Bei entsprechender Berechtigung öffnet ein lokaler Name die jeweilige Anwendung und ein Remote-Name den Stack, der sie gemeldet hat.

Klappen Sie **Ressourcenverteilung** auf, um die sechs höchsten CPU- oder Arbeitsspeicherwerte in der Auswahl zu vergleichen. Ab Console 0.4.13 teilen sich Titel und Chevron-Symbol eine gemeinsame Umschaltfläche. Tastaturnutzer können sie mit Tab fokussieren und mit Eingabetaste oder Leertaste umschalten. Die Skala richtet sich nach dem höchsten Messwert. Die CPU-Auslastung kann 100 % überschreiten, wenn mehrere Kerne genutzt werden. Eine fehlgeschlagene Aktualisierung benennt die Quelle und behält die zuletzt verfügbaren Messwerte bei. Vor dem ersten erfolgreichen Einlesen des Inventars zeigt die Console den Fehler an und bietet **Erneut versuchen** an. Das periodische Polling pausiert, wenn der Tab ausgeblendet ist.

### Anwendungsliste & -Details {#apps-list--detail}

Öffnen Sie **Anwendungen** in einem Projekt. Jede Zeile identifiziert ein Deployment mit seinem Stack, Prozessstatus, beobachteten Health-Zustand, Instanzen, PID, Betriebszeit, CPU und Arbeitsspeicher. Suchen Sie nach Anwendungs- oder Stack-Namen oder filtern Sie nach dem Prozessstatus. Durch das Zurücksetzen dieser Filter wird das Inventar innerhalb des ausgewählten Stacks wiederhergestellt.

Für eine lokale Anwendung zeigt **Übersicht** die Prozessmesswerte und Health-Checks an. **Logs** zeigt die Log-Einträge und Level-Filter. **Metriken** lädt den Verlauf beim Öffnen. Operatoren mit den entsprechenden Berechtigungen können eine gestoppte Anwendung starten, eine laufende Anwendung neu starten oder stoppen sowie die Beobachtungen aktualisieren. Jede Zeile validiert ihren qualifizierten Anwendungs-Handle und hält eine synchrone In-Flight-Sperre pro Handle, sodass gleichzeitige Klicks auf einen Prozess keine Befehle duplizieren können, während andere Zeilen reaktionsfähig bleiben; Fehler bleiben auf das jeweilige Projekt, den Stack und den Handle begrenzt. Wenn bei einem Befehl ein Timeout auftritt oder die RPC-Bestätigung verloren geht, rät die Console dazu, den Prozess vor einem erneuten Versuch zu überprüfen, und aktualisiert das Inventar, statt einen Fehlschlag als gesichert zu melden. Remote-Lebenszyklusaktionen gehören zum Ziel-Stack.

### Stacks {#stacks}

**Stacks** zeigt Karten für den aktuellen Bereich an, einschließlich Runtime-Status, Online- und konfigurierter Anwendungen sowie Node-Anzahl.

Öffnen Sie einen Stack, um seine Runtime zu inspizieren. Die Zusammenfassung zeigt Bereitschaft, Abdeckung (einschließlich `X/Y nodes observed` bei unvollständigem Anwendungsinventar), Replikationszustand (mit dem Hinweis `Check replication on N node(s)`, wenn ein Node einen Schweregrad oder einen letzten Fehler meldet, selbst bei aktueller Warteschlange) sowie alle beobachteten Fehler- oder Zustandserhaltungsprobleme (`Not ready`). **Runtime** listet Anwendungen und Infrastruktur zusammen mit einem Schalter **Prozessdetails** auf, der die Spalten für PID, Betriebszeit und Einzelinstanzen eingeklappt lässt, bis sie angefordert werden. **Releases & Verlauf** lädt Startnachweise und protokollierte Ergebnisse beim Öffnen erst bei Bedarf nach und fragt den Release-Status nur ab, solange dieser aktiv ist. **Konfiguration** zeigt die Deklaration und die Infrastrukturrichtlinie an. Für einen Operator mit zulässiger Änderungsberechtigung heißt dieser Tab **Konfiguration & Aktionen**. Start, Deployment und Stopp nutzen die regulären Prüfungs- und Autorisierungspfade.

Ein Stack mit einem bestätigten signierten Stopp bietet Operatoren die Option **Installierte Apps fortsetzen**. Die Detailseite zeigt den Beleg jedes Ziels, die bestätigten Anwendungen und den Fehlergrund an. Nach einer teilweisen Wiederherstellung oder bei einem Legacy-Beleg öffnet **Neuen Stopp prüfen…** das Inventar für eine erneute Prüfung. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).

**Diagnose**, auf einer Stack-Karte oder deren Detailseite, öffnet einen On-Demand-Bereitschaftsbericht. Sie ist vom Start getrennt: Sie stellt niemals Dienste bereit, startet keine Apps, führt keine Container-Health-Befehle aus und wendet keine Migrationen an. Die Fortschrittsanzeige erscheint sofort; die Ergebnisse enthalten einen Beobachtungszeitpunkt, einzelne Gründe und nächste Aktionen. **Erfordert Aufmerksamkeit** blendet verifizierte Prüfungen aus. Eine fehlgeschlagene Aktualisierung behält den vorherigen Bericht bei und markiert ihn als veraltet.

Der Bericht unterscheidet zwischen **Verifiziert**, **Geplante Änderung**, **Blockiert** und **Nicht verifiziert**. Ein fehlender PostgreSQL-Container kann eine geplante Erstellung sein; ein Name, der einem anderen Stack gehört, oder ein belegter Port ist ein Blocker. Fehlende Images erfordern einen Pull; fehlende benannte Volumes starten leer. Fehlende Bind-Mounts blockieren den Start, anstatt als nutzbares leeres Konfigurationsverzeichnis behandelt zu werden.

Die schreibgeschützte Diagnose verwendet gespeicherte Bootstrap-Deklarationen und die aktuelle statische App-Konfiguration. Fehlende oder geänderte Deklarationen bleiben nicht verifiziert. Administratoren können **Deklarationen aktualisieren…** verwenden, wodurch vertrauenswürdiger Projektcode explizit in isolierten Prozessen importiert wird, und die Diagnose anschließend wiederholen. Dies ist eine von der Einsicht in den Bericht unabhängige Berechtigung.

Die erste Implementierung prüft lokale Docker-Voraussetzungen. Bei Remote-Stacks validiert sie Konfiguration und Platzierung, belässt die Voraussetzungen auf dem Ziel-Host jedoch explizit als nicht verifiziert; sie verwendet niemals das Docker dieser Workstation als Nachweis für einen Remote-Node. Verwenden Sie die Nodes-Diagnose und `omnitron infra inspect project/stack` für die ergänzenden RPC- und Host-Service-Nachweise. Datenbankzugangsdaten, Schema, Migrationen und ein erfolgreicher Anwendungsstart liegen außerhalb dieser Prüfung.

Stack- und Anwendungsverhältnisse bedeuten **laufend / konfiguriert** bzw. **online / konfigurierte Deployments**. Ein Projekt mit einem laufenden Remote-Stack und einem gestoppten lokalen Stack zeigt `1/2 stacks` an, und sechs in beiden Stacks deklarierte Apps zeigen `6/12 apps` an. Die Auswahl nur des lokalen Stacks ergibt `0/1` und `0/6`. Fußzeile und Dashboard lesen Stacks und Apps aus derselben Inventarantwort; verspätete Antworten können die Zähler eines anderen Workspace nicht überschreiben. Fehlgeschlagene Beobachtungen behalten ihre Zählwerte mit einer Veraltet-Markierung bei. Das Workspace-Menü zeigt die Gesamtzahl konfigurierter Stacks für inaktive Projekte an, anstatt einen nicht beobachteten Status als live darzustellen.

Die Release-Karte eines lokalen Stacks kennzeichnet ihre dauerhafte Auswahl mit **Release für nächsten Start**. Öffnen Sie **Release deployen…**, um ein Release zu prüfen. **Release vorbereiten** verifiziert dessen Dateien vor einem Wartungsfenster. Wenn die Deklarationen des Kandidaten fehlen oder veraltet sind, kann ein Administrator **Deklarationen aktualisieren…** für dieses Release und diesen Stack wählen. Der Dialog prüft die Zulassung nach der Erfassung erneut. **Stack inspizieren** öffnet das Ziel, wenn dessen aktuelle Prozesse gestoppt werden müssen. Nach einem bestätigten Stopp startet **Deployen** den ausgewählten Code. **Working Tree verwenden…** erscheint bei gestoppten lokalen Stacks, die Quellcode-Starts zulassen. Es startet den Stack aus seinem registrierten Verzeichnis und ändert die Auswahl für zukünftige Neustarts.

Aktivieren Sie unter **Stopp prüfen…** die Option **Infrastruktur beibehalten**, um nur die Anwendungen zu stoppen. Die Bestätigung ändert sich zu **Anwendungen stoppen**, und das Inventar kennzeichnet beibehaltene Ressourcen als **Beibehaltene Container**. Ist die Option deaktiviert, entfernt **Stack stoppen** die aufgeführten **Zu entfernenden Container** nach Beendigung der Anwendungen. Ein Wechsel des Modus verwirft die vorherige Prüfung und ruft einen neuen Digest ab; die Bestätigung bleibt deaktiviert, solange die Ersatzprüfung geladen wird, unvollständig ist oder vom Controller nicht unterstützt wird. Ein Betrachter kann dasselbe Inventar einsehen, aber keinen der beiden Stopps ausführen. Beibehaltene Container bleiben in der Runtime-Diagnose sichtbar, selbst wenn der Anwendungsstatus **Gestoppt** lautet. Keiner der beiden Modi löscht das ausgewählte Release, und beide deaktivieren die automatische Wiederaufnahme von Anwendungen bis zu einem expliziten Start.

Die ausgewählte ID ist eine Startabsicht. Der aktuelle Anwendungs-Health-Zustand und eventuelle Release-Nachweise des Owners beschreiben die tatsächliche Ausführung. Ein Transferdatensatz oder eine ausgewählte ID allein kann nicht belegen, dass jeder laufende Prozess dieses Release geladen hat. Siehe [Einen lokalen Stack anheften](./releases.md#pin-a-local-stack) für die CLI- und Datenwiederherstellungsgrenzen.

### Logs {#logs}

Der globale Viewer umfasst lokale und replizierte Anwendungs-Logs. Wählen Sie ein genaues Anwendungs-Handle und optional einen registrierten Remote-Node aus. Standardmäßig bleibt das Log des Daemons ausgewählt; durch Auswahl von **Alle Apps** wird dieser Anwendungsfilter entfernt.

**Nodes → Diagnose → Auf diesem Node aktiv → Logs** überträgt sowohl die Anwendung als auch den Registry-Node in `/logs?app=…&node=…`. Dies funktioniert auch für Anwendungen, deren Produktionsprojekt nicht auf dem lokalen Rechner registriert ist. Dieselbe Diagnose zeigt die Health-Bewertung und einzelne Prüfungen jeder Anwendung getrennt von ihrem Prozessstatus an: Ein Online-Prozess kann dennoch eine fehlerhafte Mail-Warteschlange aufweisen.

Die Diagnose meldet RPC-Transport, Authentifizierung, Aktualität des Heartbeats und Retry-Timing getrennt von Replikationsrückstand und Bestätigungen. Lesefehler behalten ihre Ursache bei, anstatt als leere Warteschlange oder als ungeprüfter Node zu erscheinen. Historische Reparaturen zeigen getrennte Zähler für verifizierte und wiederhergestellte Einträge an; ein unlesbares Abgleichsjournal bleibt als Warnung bestehen. Dieselbe Interpretation steht über `omnitron node check <id>` zur Verfügung; siehe [Betriebsdiagnose](./diagnostics.md#rpc-connection-and-replication).

Die Diagnose trennt den Replikationskanal vom optionalen Telemetrie-Relay. Jeder aktualisierte Node legt seine Relay-Beobachtung offen: Ein Controller kann einen lokalen Datenbank-Aggregator melden; ein Worker meldet explizit **nicht zutreffend** und verweist auf die dauerhafte Replikation. Ein fehlender Endpunkt auf einem älteren Backend bleibt **nicht verfügbar**, ebenso wie Authentifizierungs- und Verbindungsfehler. CLI und Console interpretieren denselben Vertrag; ein Fehlen wird niemals zu einem erfundenen gesunden Messwert oder einem Verlustwert von null.

Der Live-Modus fragt `OmnitronLogs.streamLogs` ab; Zeitbereiche und ältere Seiten verwenden `queryLogs`. Beide wenden dieselben Node-, Anwendungs-, Level- und Label-Filter an. Die Verlaufspaginierung friert sowohl die `from`- als auch die `to`-Grenze ein und liest die Grenzzeile auf jeder Seite erneut; verschiebt sich der Verlauf unter dem Cursor, fordert Console Sie zur Aktualisierung auf, anstatt Einträge zu überspringen oder zu duplizieren. Beim Zurücksetzen der Filter bleiben die ausgewählten Projekt- und Stack-URL-Parameter erhalten. Die Anwendungs-, Node- und Nachrichtensuche bleibt sichtbar. **Filter** klappt Labels, Level, Zeitbereiche und den kopierbaren CLI-Befehl aus; der zugehörige Zähler zeigt aktive erweiterte Filtergruppen auch im eingeklappten Zustand an. Das Einklappen dieses Panels setzt die Abfrage nicht zurück. Nachrichten belegen auf schmalen Bildschirmen eine eigene Zeile und lassen sich mit Enter, Leertaste oder einem Zeigegerät erweitern, einschließlich Einträgen ohne strukturierte Metadaten. Text- und Schweregradfarben folgen dem aktiven hellen oder dunklen Theme.
Die Suche gleicht den wörtlichen Nachrichtentext in gespeicherten Datensätzen ab. Der Level-Filter stimmt in der Live- und der Verlaufsansicht exakt mit jedem ausgewählten Level überein. Wählen Sie `unknown`, um Nachrichten zu finden, deren Quelle keinen erkennbaren Schweregrad geliefert hat. Verwenden Sie für dieselbe Auswahl auf einem Remote-Node `omnitron logs <app> --node <node> --level unknown`. Ein abgestufter CLI-Filter wie `--level warn` schließt auch höhere Schweregrade ein. Erweitern Sie eine Zeile, um den Quell-Node und die strukturierten Metadaten zu prüfen.

Die Kopierfunktion stellt `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` für den ausgewählten Anwendungs-/Node-Bereich bereit. Such-, Level- und Zeitfilter sind in diesem Basisbefehl nicht enthalten; CLI `--grep` ist ein regulärer Ausdruck.

### Metriken {#metrics}

**Metriken** nutzt Prism-Diagramme für CPU und residenten Arbeitsspeicher mit Zeitfenstern von 5 Minuten, 15 Minuten und 1 Stunde. Die Buckets sind jeweils 10-Sekunden-, 30-Sekunden- und 1-Minuten-Durchschnittswerte. Zeitbeschriftungen verwenden die lokale Zeitzone des Browsers; Bytewerte verwenden binäre Einheiten (KiB, MiB, GiB). Die CPU-Auslastung ist nicht auf 100 % begrenzt.

Im System-Workspace fassen die Karten die Prozesse des Controllers zusammen. In einem Projekt zählen sie die Anwendungen in den ausgewählten Stacks und verwenden dabei dasselbe Inventar wie **Anwendungen**. Verläufe bewahren die Identität von Metrik, Anwendung und meldendem Node. Remote-Stack-Aliase werden über Stack-Deployments und die Node-Registry aufgelöst; ein übereinstimmender Anwendungsname auf einem anderen Rechner wird nicht einbezogen. Anwendungssummen sind der Standard; Linien für Kindprozesse sind optional zuschaltbar und dürfen nicht zu den Summen des Elternprozesses addiert werden.

- Wählen Sie einen Reihen-Chip mit dem Zeigegerät oder der Tastatur aus, um ihn ein- oder auszublenden.
- **Daten** öffnet eine per Tastatur scrollbare Tabelle mit dem neuesten Wert, dem Mittelwert, dem Spitzenwert, der Anzahl der Messpunkte und dem Zeitpunkt des letzten Messpunkts. Mittelwert und Spitzenwert beschreiben die zurückgegebenen Buckets, keine rohen Extremwerte auf Ereignisebene.
- Fehlende Buckets unterbrechen die Linie. Ein leeres Zeitfenster und eine fehlgeschlagene Abfrage haben unterschiedliche Zustände; fehlgeschlagene Aktualisierungen behalten das vorherige Diagramm mit einer sichtbaren Warnung bei.
- **Live** steuert das 10-Sekunden-Polling. Eine manuelle Aktualisierung bleibt weiterhin verfügbar. Eine Änderung des Bereichs oder Zeitfensters lädt diese Auswahl einmalig, selbst wenn Live pausiert ist.
- Die Log-Erfassung erfolgt ausdrücklich daemonweit. Das optionale Panel **Log-Speicher** zeigt kumulative Zähler für alle Projekte an, unabhängig vom ausgewählten Zeitfenster. Der zugehörige Speicher-Scan läuft nur im ausgeklappten Zustand und automatisch höchstens einmal pro Minute.

Verwenden Sie den [Dashboard-Builder](#dashboard-builder) in einem der beiden Workspaces, um Panels zusammenzustellen. Seine CPU- und Speicherdiagramme nutzen dieselben gespeicherten Beobachtungen wie die Seite **Metriken** des Projekts.

### Topologie {#topology}

Die Aktion **Workspace** öffnet den [Ziel-Editor](./topology.md): versionierte Entwürfe, Platzierungsvalidierung, Verbindungsnachweise und geprüfte Abnahme. Akzeptierte Ziele sind von der Deployment- und Neustart-Konfiguration getrennt; Runtime-Migrationen werden vom Editor nicht ausgeführt.

`/topology` ist ein Deployment-Diagramm, das aus `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` und `OmnitronInfra.listContainers` erstellt wird. Es zeigt die Maschinen, Anwendungen, bereitgestellten Dienste und das Gateway des ausgewählten Stacks. Kanten stellen deklarierte Dienst-Zuständigkeiten bzw. -Abhängigkeiten dar, keinen beobachteten Netzwerkverkehr. Ein unvollständiger Lesevorgang wird ausdrücklich gekennzeichnet.

Der Graph wird in einem lesbaren Maßstab geöffnet (100 %, wenn eine Karte hineinpasst), anstatt jedes Deployment in das Fenster zu verkleinern. Kompakte Prism-Karten zeigen Name, Zustand und wichtige Messwerte; Prozesslisten, Image-Bezeichner und die vollständige Konfiguration bleiben im Inspektor. Abhängigkeitsgraphen verwenden Consumer-/Provider-Spuren mit einem klaren Routing-Zwischenraum; auf schmalen Bildschirmen werden sie einspaltig dargestellt. Graphen ohne Abhängigkeitsnachweise verwenden ein kompaktes Raster. Der Inspektor für Verbindungen erläutert die Nachweise für jede Verknüpfung.

Die Symbolleiste bietet Node-Suche, Graph- und Listenansicht, Zoom, Positionssperre, Vollbild und Aktualisierung. **Graph einpassen** zeigt jeden Node an. Klicken Sie auf den Prozentwert, um zu einem lesbaren Maßstab zurückzukehren. Ziehen Sie die Zeichenfläche zum Verschieben, nutzen Sie Pinch-to-Zoom oder halten Sie Strg/Befehl beim Scrollen gedrückt, um zu zoomen. Wenn die Zeichenfläche den Fokus hat, verschieben die Pfeiltasten die Ansicht, `+` und `-` zoomen, `0` passt den Graph ein und `1` stellt eine lesbare Ansicht wieder her. Die Minimap besitzt einen Abstand um ihren Viewport und erscheint, sobald die Zeichenfläche genügend Platz bietet, einschließlich bei geöffnetem Inspektor.

Ziehen Sie eine Karte, um sie neu zu positionieren. Eine fokussierte Karte bewegt sich mit den Pfeiltasten. Halten Sie die Umschalttaste gedrückt, um sie weiter zu bewegen. **Node-Positionen sperren** verhindert versehentliches Verschieben. Platzierungen bleiben für das ausgewählte Projekt und den ausgewählten Stack in diesem Browser über Polling und Neuladen hinweg erhalten. **Nodes anordnen** löscht diese Platzierungen und stellt das responsive Layout wieder her. Das Suchen oder Auswählen eines Nodes bringt ihn in einem lesbaren Maßstab in den sichtbaren Bereich. Das Verschieben einer Karte ändert nur ihre Position auf der Karte.

Deklarierte Verknüpfungen nutzen eigene Ports und werden um dazwischenliegende Karten herumgeführt. Gemeinsame Abhängigkeiten verwenden separate Bahnen. Verbindungen zwischen Karten in derselben Spalte nutzen den freien Raum daneben. Breite Zeichenflächen platzieren Deployment-Gruppen nebeneinander. Schmale Bildschirme stellen eine Spalte dar. Wählen Sie einen Node aus, um seine unmittelbaren Verknüpfungen hervorzuheben, oder wählen Sie **Verbindungen fokussieren**, um sie zu isolieren. Öffnen Sie **Verbindungen**, um die aufgezeichneten Nachweise einzusehen. Blockiert eine Karte einen Pfad, bleibt ihre Beziehung in dieser Liste verfügbar.

Durch Auswählen eines Nodes öffnet sich auf breiten Fenstern ein Inspektor neben dem Graph und auf schmalen Fenstern ein modales Sheet. Prism-Tabs bieten die verfügbare Übersicht sowie Verbindungen, Konfiguration, Metriken und Logs. Der CPU-/Speicherverlauf für lokale Apps stammt vom Metrikdienst und nicht aus beim Öffnen des Drawers erfundenen Messwerten. Messwerte aktualisieren sich beim Polling; ein Bereichswechsel löscht die alte Auswahl. Eine unbekannte Host-Kapazität wird nicht als Anzeigeinstrument dargestellt. Lokale Lebenszyklus-Steuerungen richten sich nach den Console-Berechtigungen; Remote-Anwendungen werden weiterhin über ihren zugehörigen Stack verwaltet.

### Container {#containers}

`/containers` im Omnitron-Workspace zeigt das Docker-Inventar dieses Controllers einschließlich Control-Plane- und nicht zugewiesener Container an. In einem Projekt zeigt **Alle Stacks** lokale Container im Besitz dieses Projekts und verlinkt auf dessen Remote-Stacks. Die Auswahl eines lokalen Stacks grenzt die Tabelle auf dessen registrierte Eigentums-Labels ein. **Lokal gesamt** zählt die Zeilen in diesem Bereich.

Bei Auswahl eines Remote- oder Cluster-Stacks wird schreibgeschützte Infrastruktur nach Node gruppiert angezeigt, mit denselben Beobachtungen wie auf der Stack-Detailseite. Jede verfügbare Zeile zeigt den Dienst und den Container samt gemeldeten Ports, Lebenszyklus, Health und Einrichtung. Ein Node kann ein leeres Inventar melden. Ein nicht verfügbares Inventar zeigt seine Abdeckung und jeden gemeldeten Grund an. Erweitern Sie **Konfigurierte Dienste**, um Deklarationen zu prüfen, deren Runtime-Zustand noch nicht beobachtet wurde.

Ein direkter Aufruf lädt fehlende Stack-Standorte über den gemeinsamen Projekt-Store. Unbekannte Standorte zeigen einen Ladezustand; fehlgeschlagene Lesevorgänge erläutern den Fehler und bieten die Option „Erneut versuchen“ an. Die Seite betrachtet nicht verfügbare Stack-Metadaten niemals als Beweis dafür, dass keine Remote-Stacks existieren. Die Statusleiste übernimmt die fortlaufende Aktualisierung, und gleichzeitige Leser teilen sich eine Anfrage.

Das Inventar zeigt den beobachteten Status, das Image, Health, veröffentlichte Ports und den Bereich an. **Nicht gemeldet** belegt keinen gesunden Zustand. Logs lassen sich direkt aus einer Zeile heraus prüfen. Starten, Stoppen, Entfernen und das Laden von Logs zeigen den Fortschritt am betroffenen Container an und verhindern gleichzeitige doppelte Aktionen. Nach einer Lebenszyklus-Anfrage aktualisiert Console das beobachtete Inventar, bevor eine weitere Aktion aktiviert wird. Ein Timeout oder eine getrennte RPC-Verbindung bedeutet, dass die Bestätigung nicht verfügbar ist: Der Vorgang wurde möglicherweise bereits abgeschlossen. Console zeigt diese Unsicherheit an und wiederholt die Mutation niemals automatisch. Schlägt die Aktualisierung ebenfalls fehl, behält die Tabelle das letzte Inventar mit einem separaten Lesefehler bei; prüfen Sie den aktuellen Zustand, bevor Sie es erneut versuchen. Andere Fehler behalten ihren gemeldeten Grund bei. Lebenszyklus-Aktionen folgen weiterhin Rollen und Eigentümerschaft. Ein Indikator **Schreibgeschützt** erläutert Cluster- oder Plattformeinschränkungen; fokussieren Sie ihn, um den Grund einzusehen.

### Deployments {#deployments}

Öffnen Sie **Deployments** im System-Workspace, um Transfers und protokollierte Starts projektübergreifend einzusehen. Wählen Sie ein Projekt oder einen Stack aus, um die Tabelle einzugrenzen. Ein protokollierter Stack mit bekanntem Eigentümer verlinkt auf den Stack dieses Projekts. Öffnen Sie **Stacks**, um seinen aktuellen Zustand zu prüfen, **Releases**, um einen Build auszuwählen, oder **Audit** für den vollständigen Ereignisverlauf.

Die Standardtabelle zeigt den jeweils letzten protokollierten Start pro Stack einschließlich Quelle, Akteur und Release, sofern aufgezeichnet. Dies beweist nicht, was aktuell läuft. Die separate Legacy-App-Tabelle bewahrt ältere Datensätze auf, deren angeforderte Versions-Labels und Erfolgsstatus kein Artefakt-Deployment begründet haben. Ihr alter Mutationspfad ist sowohl in RPC als auch in Console deaktiviert; nutzen Sie den Release-/Stack-Workflow für das Deployment oder die Rückkehr zu einem früheren Release.

Transferbeobachtungen folgen dem ausgewählten Projekt und Stack, einschließlich importierter Konfigurationen. Jede Zeile zeigt Node, App, letzte Phase und Diagnosemeldung. **Transferdetails** legt die Operations-ID, den Beobachtungszeitpunkt und eine etwaige Release-ID offen. Eine veraltete oder unterbrochene Beobachtung weist darauf hin, dass der Abschluss unbekannt ist. Frühere Controller können nicht zugeordnete Beobachtungen zurückgeben, für die es eine separate ausklappbare Liste gibt. Die Seite fordert nur die Ansichten an, die für den aktuellen Benutzer zulässig sind. Die CLI stellt dieselben Beobachtungen über `omnitron stack progress` bereit.

### Alerts {#alerts}

Öffnen Sie **Alerts** in der globalen Navigation, um Alerts über alle Workspaces hinweg anzuzeigen. Wenn die Statusleiste einen Zähler für ausgelöste Alerts anzeigt, wählen Sie ihn aus, um direkt zu **Aktive Alerts** unter `/alerts#firing` zu gelangen. Dies funktioniert auch aus einem Projekt-Workspace heraus. Der Link in der Statusleiste erfordert die Berechtigung zum Lesen der Alert-Zusammenfassung, der aktiven Alerts und der Regeln.

Desktop- und akustische Benachrichtigungen nutzen die Leseberechtigung für aktive Alerts. Der erste erfolgreiche Lesevorgang erfasst, was bereits ausgelöst ist. Nachfolgende Alerts mit dem in den **Einstellungen** gewählten oder einem höheren Schweregrad können Sie auf jeder Seite benachrichtigen – auch in einem Hintergrund-Tab. Durch den Entzug des Zugriffs oder das Abmelden werden ausstehende Lesevorgänge verworfen. Eine neu autorisierte Sitzung beginnt mit einer eigenen Liste aktiver Alerts.

Die Liste aktiver Alerts zeigt bis zu 100 der zuletzt ausgelösten Alerts mit Schweregrad, Meldung und Auslösezeitpunkt. Ein bestätigter Alert bleibt in der Liste, bis er behoben ist. Wenn die Alerts vor dem Öffnen des Links behoben werden, zeigt der Bereich an, dass keine aktiven Alerts vorliegen. Das Bestätigen eines Alerts und das Bearbeiten der zugehörigen Regel erfordern jeweils die entsprechende Berechtigung.

### Pipelines {#pipelines}

Öffnen Sie **Pipelines**, um Definitionen zu bearbeiten, und **Runs**, um die Schritte eines aufgezeichneten Durchlaufs zu prüfen. Seit 0.4.13 filtert der ausgewählte Workspace Definitionen nach ihren aktuellen Zielen und Durchläufe nach den bei der Aufnahme gespeicherten Zielen. Eine Definition mit Zielen in mehreren Stacks erscheint in jedem passenden Workspace. Ein Legacy-Beleg, der nur ein Projekt enthält, erscheint unter **Alle Stacks** für dieses Projekt. Verwenden Sie bei einem unterbrochenen Durchlauf **Remote-Belege prüfen**, um das Ziel zu überprüfen, oder **Verbleibende Schritte fortsetzen**, um die geprüfte Arbeit fortzuführen.

### Traces {#traces}

`/traces` ist der systemweite Distributed-Trace-Viewer auf Basis von `OmnitronTraces.queryTraces` und `OmnitronTraces.getServiceMap`. Beide RPCs laufen parallel über `Promise.allSettled` in einem 15-Sekunden-Abfrageintervall (mit manueller Aktualisierung über die Symbolleisten-Schaltfläche oder `R`), sodass ein Fehler in einem Endpunkt eine Warnung anzeigt, ohne die andere Ansicht zu leeren.

Filtern Sie die Liste der letzten Traces (bis zu 50 passende Traces, paginiert über `AdminDataTable`) nach **Service**, **Operation** und **Min. Dauer (ms)**, oder setzen Sie alle Filter mit einem Klick zurück. Durch das Aufklappen einer Trace-Zeile öffnet sich die **SpanWaterfall**-Hierarchie mit Service, Operation, relativem Zeitachsenbalken, Dauer und dem Status-Chip `ok` / `error` für jeden Span. Neben der Liste tabelliert **Service Map** die Aufrufanzahl von Quelle zu Ziel, die durchschnittliche Latenz sowie den Fehlerprozentsatz (hervorgehoben, wenn die Fehlerrate 5 % übersteigt).

### Nodes {#nodes}

`/nodes` – das Inventar der Flotten-Nodes. Pro Node:
- Status, Hostname, Zeitstempel der letzten Sichtung.
- Betriebszeit-Leiste (90 Tage in grünen/gelben/roten Segmenten – gestützt durch `getUptimeBar`).
- Der zuletzt aufgezeichnete Health-Check-Zeitpunkt wird gemeinsam mit dem Node-Status aktualisiert, unabhängig von der langsameren historischen Aggregation. Ein nicht verfügbarer Verlaufsabruf behält den letzten Nachweis bei und zeigt eine Warnung an.
- SSH-Konnektivitätstest.
- Aktionen pro Node: Drain (Entleeren), Entfernen, Bearbeiten.
- Das Bearbeiten von Host, SSH-Port, Benutzer oder Authentifizierungsmethode eines Nodes löscht jeden eingegebenen Entwurf für SSH-Zugangsdaten und blockiert **Speichern**, bis ein aufgeführter Schlüssel oder ein Passwort explizit für das neue Ziel ausgewählt wird; erkannte Schlüssel werden niemals automatisch ausgewählt. Beim Umbenennen eines Nodes bleiben die gespeicherten Zugangsdaten erhalten. Das Ersetzen eines verschlüsselten Schlüssels erfordert entweder eine neue Passphrase oder das explizite Aktivieren der Option zum Entfernen der gespeicherten Passphrase. Geht der Zugriff auf die Schlüsselerkennung verloren, werden nur die Felder für Schlüssel und Passphrase geleert.
- **Diagnose** meldet die Cluster-Teilnahme sowie die von diesem Backend angekündigten Empfängeroperationen. Fehlende Teilnahmenachweise eines älteren Daemons werden als unbekannt angezeigt.

Unter **Nodes → Verwaltete Backend-Updates** wählt ein Administrator den Build und die Server-Reihenfolge aus. **Aus Controller-Katalog bereitstellen** verteilt eine passende versiegelte Runtime an jeden Server. Die Vorbereitung liefert sofort einen Link zurück und zeigt den Qualifizierungsfortschritt an. Prüfen Sie für jeden Server den Kandidaten, den Eigentümer und das Rollback-Ziel, bevor Sie **Geprüften Plan anwenden** auswählen. Betrachter können den Beleg erneut öffnen, um zu sehen, was abgeschlossen wurde und wo die Ausführung gestoppt hat. Informationen zum Staging von Artefakten, zu CLI-Befehlen und zur Wiederherstellung finden Sie unter [Flottenübergabe](./backend-handoff.md#upgrade-a-fleet-of-managed-backends).

### Backups {#backups}

Öffnen Sie **Infrastruktur → Backups** (`/backups`, Systembereich), um Backup-Abdeckung, Archivdatensätze und Operationsbelege einzusehen, ohne Änderungen auszuführen. Die Seite erfordert mindestens eine der Berechtigungen `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` oder `OmnitronBackups.listOperations`. Jeder Tab lädt beim Öffnen unabhängig, verfügt über eine Schaltfläche **Aktualisieren** zum manuellen Neuladen und blendet vorherige Zeilen aus, falls ein Lesevorgang fehlschlägt:

- **Abdeckung** (`getBackupStatus`): Warnungen zu Aufnahmepausen oder unbestätigten Operationen, konfigurierte Zeitpläne (nächste Ausführung, Ergebnis des letzten Durchlaufs, Fehler sowie übersprungene und ausgeschlossene Elemente), geplante Ausschlüsse und Abdeckung pro Stack.
- **Archive** (`listBackups`): nach Ursprung, Datenbank, Bucket oder Archiv-ID durchsuchbare Tabelle mit UTC-Datum und Größe, die ausdrücklich auf nicht erfasste Legacy-Ursprünge sowie den Objektinhalt-Umfang hinweist.
- **Operationen** (`listOperations`): ausstehende und geprüfte Backup-/Wiederherstellungsbelege, einschließlich Operations-IDs und Status `Reviewed · outcome still unknown`.

Angezeigte Archivdatensätze und Zeitplannamen stammen aus dem Controller-Index; sie überprüfen weder die Erreichbarkeit des Ziels noch belegen sie die Wiederherstellungsbereitschaft. Verwenden Sie [`omnitron backup`](./cli.md#backups) für Änderungen und die operative Wiederherstellung.

### Projekte {#projects}

`/projects` ist das systemweite Projektregister, das alle 15 Sekunden aktualisiert wird, solange der Tab sichtbar ist, und vom Workspace-Umschalter in der Kopfzeile gespiegelt wird. Jede Karte zeigt den Anzeigenamen und die Register-Kennung des Projekts, die Anzahl aktiver gegenüber insgesamt registrierten Stacks (unter Trennung primärer und importierter Konfigurationsquellen), den absoluten Verzeichnispfad, aktivierte Stacks und das Registrierungsalter; durch Auswahl der Karte wird der Workspace dieses Projekts geöffnet.

Die verfügbaren Aktionen richten sich nach den `OmnitronProject`-Berechtigungen:

- **Projekt erstellen** (`reviewProjectCreation` und `createProject`) – generiert das Grundgerüst für ein geprüftes Starter-Projekt.
- **Vorhandenes Projekt hinzufügen** (`addProject`) – registriert ein vorhandenes Repository-Verzeichnis mit einer Omnitron-Konfiguration (nach vorheriger Vorschau mit `omnitron init --existing --check`).
- **Stacks importieren** (`importConfiguration`) – bindet Stack-Konfigurationen aus Unterverzeichnissen in das ausgewählte Projekt ein.
- **Projekteinstellungen** (`updateProject`) – aktualisiert den registrierten Repository-Pfad und listet eingebundene Stack-Konfigurationen auf.
- **Projekt entfernen** (`removeProject`) – hebt die Registrierung des Projekts auf, ohne Dateien auf dem Datenträger zu löschen. Das Entfernen bleibt bei `runningStacks > 0` deaktiviert, bis alle laufenden Stacks in diesem Projekt gestoppt sind.

### System {#system}

Öffnen Sie `/system`, um den Host zu untersuchen, auf dem ein Daemon läuft. **Host** wählt den verbundenen Daemon oder einen registrierten Mesh-Node aus, sofern Ihre Rolle Remote-Lesevorgänge erlaubt. Der ausgewählte Node und der Detail-Tab sind in der URL enthalten. Jeder Messwert nennt den meldenden Host, den Erfassungszeitpunkt und die Dauer. **Live** fragt alle fünf Sekunden ab, solange der Tab sichtbar ist. Pausieren Sie die Abfrage, um Zahlen zu vergleichen, oder verwenden Sie **System-Snapshot aktualisieren** für eine einzelne Messung.

In Omnitron 0.4.15 öffnet **Speicher prüfen** die Hardware-Messwerte, wenn der ausgewählte Host einen Fehler meldet. Auf dem Tab **Speicher** bleiben Hardware-Status und Dateisystemkapazität unabhängig voneinander sichtbar. Sie können sehen, wie viele Mirror-Mitglieder synchron sind, selbst wenn ein Dateisystem über reichlich freien Speicherplatz verfügt. Siehe [Einen herabgestuften Mirror diagnostizieren](diagnostics.md#host-storage-health).

Der Controller fordert vom ausgewählten Node über das authentifizierte Mesh dessen eigenen Snapshot an. Beide Seiten müssen diesen Lesevorgang unterstützen. Lehnt ein älterer Node die Mesh-Anmeldeinformationen ab, nennt die Seite den Node und die zu prüfende Berechtigung. Ein Betrachter kann einen Node auswählen. Die Node-Anmeldeinformationen können nur für den eigenen Host antworten.

CPU-Last, zugewiesener Speicher, der am stärksten ausgelastete Mount-Punkt und der Netzwerkdurchsatz teilen sich eine kompakte Zusammenfassung. **Übersicht** enthält die Betriebszeit von Host und Daemon, Prozessspeicher, den gemeldeten Build und eine aufklappbare Auslastung pro Kern. **Speicher** listet alle gemeldeten Mount-Punkte nach Auslastung zusammen mit ihren verfügbaren Bytes auf. **Netzwerk** listet die gemeldeten externen Schnittstellen mit beiden IP-Familien und der Verbindungsgeschwindigkeit auf. Auf aktualisierten Peers aggregiert die Rate aktive externe Schnittstellen, sobald Messproben vorliegen. Ältere Peers melden ihren ursprünglichen Erfassungsbereich für das Netzwerk.

Ein unvollständiger Snapshot benennt jeden fehlenden Collector samt Begründung. Ein nicht erreichbarer Peer behält seine eigene letzte Messung mit einer Warnung bei. Beim Wechseln des Hosts wird der vorherige Messwert gelöscht. Ein Snapshot, der älter als 15 Sekunden ist, wird als veraltet markiert. Eine Remote-Uhr, die mehr als 15 Sekunden vorgeht, wird gesondert gemeldet. CLI und Agenten können denselben Snapshot über `omnitron --json system --node <id>` abrufen.

### Dashboard-Builder {#dashboard-builder}

Öffnen Sie `/dashboard-builder`, wählen Sie ein Dashboard aus und klicken Sie anschließend auf **Layout bearbeiten**. Über **Panel hinzufügen** können Sie Anwendungszahlen und Ressourcensummen, gespeicherte CPU- oder Speicherverläufe, Fehler und Neustarts, die Controller-Runtime oder ausgelöste Alerts auswählen. Legen Sie Titel, Breite und optional den exakten Anwendungsnamen fest. Ein Anwendungs-Panel folgt dem ausgewählten Projekt und Stack. Controller-Panels weisen ihren Geltungsbereich explizit aus.

Nutzen Sie die Optionen eines Panels, um es zu bearbeiten, nach vorne oder hinten zu verschieben oder zu entfernen. Diese Aktionen lassen sich auch über die Tastatur bedienen. Auf schmalen Bildschirmen ordnen sich Karten einspaltig an. Die Aktion **Daten** eines Diagramms öffnet die exakt zugrunde liegenden Messwerte. Verlaufsdiagramme verwenden gespeicherte Messproben mit ihren ursprünglichen Zeitstempeln. Fehlende Messproben hinterlassen Lücken. Eine nicht verfügbare Quelle oder fehlende Berechtigung wird auf dem betroffenen Panel angezeigt. Eine fehlgeschlagene Alert-Anfrage kann nicht zu einem Zählerstand von null führen.

Wenn **Live** pausiert ist, führt die Auswahl einer anderen Datenquelle oder eines anderen Verlaufsfensters zu einem einmaligen Lesevorgang. **Aktualisieren** fordert eine weitere Messung an.

**Dashboard-Optionen → Einstellungen** ändert Namen, Aktualisierungsintervall und Verlaufsfenster. **Neues Dashboard** startet ein leeres Board. **Duplizieren** erzeugt ein unabhängiges Layout. **Layout exportieren** und **Layout importieren** übertragen versioniertes JSON zwischen Browsern. Importe validieren das Layout und legen ein separates Dashboard an. Layout-Bearbeitungen werden in diesem Browser gespeichert. Falls der Browserspeicher einen Schreibvorgang verweigert, exportieren Sie das Sitzungslayout vor dem Schließen. Das Dokument enthält Panel-Definitionen und Filter. Messwerte und Berechtigungen stammen aus der empfangenden Console.

### Einstellungen {#settings}

`/settings` verwendet vier Prism-Tabs für das angemeldete Konto und browserlokale Alert-Einstellungen:

- **Allgemein** – zeigt das aktuelle Kontoprofil (Benutzername, Anzeigename, Rolle, Benutzer-ID) neben der Karte **Backend-Runtime** (`BackendRuntimeCard`).
- **Sicherheit** – Self-Service-Passwortänderung, die vor dem Aufruf von `OmnitronAuth.changePassword` clientseitig mit `consolePasswordError` validiert wird.
- **Sitzungen** – listet aktive Sitzungen aus `OmnitronAuth.getActiveSessions` auf, markiert die `current`-Sitzung, widerruft einzelne andere Sitzungen über `OmnitronAuth.signOut` und stellt **Alle anderen widerrufen** bereit, sobald mehr als eine weitere Sitzung aktiv ist.
- **Benachrichtigungen** – browserlokale (`localStorage`) Schalter für Desktop-Benachrichtigungen (fordert beim Aktivieren die `Notification`-Berechtigung des Browsers an), akustische Warnungen sowie den minimalen Schweregrad-Schwellenwert (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Die Designauswahl (**Hell**, **Dunkel**, **Systemdesign verwenden**) befindet sich im Menü **Konto** in der Kopfzeile und nicht in einem eigenen Tab unter Einstellungen.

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

Das Zugriffstoken wird im `sessionStorage` unter dem Schlüssel `omnitron_token` gehalten (über Prisms `SessionTokenStorage`). Bei der Abmeldung wird es gelöscht und `OmnitronAuth.signOut({ sessionId })` aufgerufen. Die Methoden `signIn`, `validateToken`, `validateSession`, `refreshSession` und `signOut` deklarieren anonymen Transportzugriff. Sitzungs-IDs bleiben Bearer-Zugangsdaten; eine authentifizierte Abmeldung prüft zusätzlich die Eigentümerschaft.

## RBAC in der Benutzeroberfläche {#rbac-in-the-ui}

Die Webapp nutzt die drei menschlichen Rollen des Daemons (`viewer`, `operator`, `admin`) über `OmnitronAccess.describe()`. Die Antwort wird aus den aktiven RPC-Dekoratoren und Autorisierungsregeln erstellt. Im Browser gibt es keine unabhängig gepflegte Rollenmatrix.

| Bereich | Verhalten |
| --- | --- |
| Navigation und geschützte Seiten | Werden nur angezeigt, wenn die zugrunde liegende Lesemethode gewährt ist (`/audit` erfordert sowohl `OmnitronAudit.available` als auch `OmnitronAudit.list`; Projekt-`/pipelines` erfordert `OmnitronPipelines.listWorkspace`; `/backups` erfordert eine beliebige Leseberechtigung für `OmnitronBackups`) |
| Änderungssteuerelemente und Dialoge | Werden ausgeblendet, wenn die entsprechende RPC-Fähigkeit fehlt |
| Zugriff (Access) | Zeigt die Methodenberechtigungen des aktuellen Kontos an; Steuerelemente für Administratorkonten erfordern eigene Berechtigungen |
| SSH-Arbeitsbereich | Nur für Administratoren, mit Live-Sitzungs- und Eigentümerprüfungen bei jedem Vorgang |
| Einstellungen | Einstellungen des aktuellen Kontos/der aktuellen Sitzung und Passwortänderungen |

`useAccess()` und `Can` nutzen typisierte `service.method`-Fähigkeiten; `AccessBoundary` verwendet den reinen Guard-Auth-Einstieg von Prism. Eine fehlende oder fehlgeschlagene Überprüfung gewährt keine Rechte. Der Daemon erzwingt jede Anfrage unabhängig. Siehe [Console-Zugriff](./access.md) für Grenzen und Erweiterungspunkte.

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

Die Console nutzt zwei Transporte für eine einzige Netron-API. Typisierte Aufrufe wie `OmnitronLogs.queryLogs` und `OmnitronNodes.getKernelRollout` verwenden den HTTP-Transport unter `/netron/`. Push-Ereignisse nutzen den WebSocket-Transport unter `/ws`. Der Browser authentifiziert seinen Netron-Peer und abonniert über `OmnitronEvents`.

Die Webapp abonniert über einen einzigen `DaemonWsClient`
(`src/netron/ws-client.ts`), der den gemeinsamen Echtzeit-Store speist.
Die Statusleiste hält während der gesamten authentifizierten Console-Nutzung ein Abonnement aufrecht,
einschließlich beim direkten Einstieg in Access, Files oder Terminal. Seiten-Abonnements teilen
sich dieselbe Verbindung; das Verlassen einer Seite trennt die Statusleiste nicht.

**Live** bedeutet, dass sowohl die Authentifizierung als auch das Ereignis-Abonnement erfolgreich waren.
**Polling** bedeutet, dass Push nicht verfügbar ist und begrenztes Polling Aktualisierungen liefert.
Das Freigeben des letzten Consumers setzt den Verbindungszustand sofort zurück; eine zuvor
verbundene Seite kann keine veraltete Live-Anzeige zurücklassen. Abmeldung und widerrufene
Sitzungen schließen ihre Abonnements. Diese Regeln gelten für jede autorisierte Rolle.

## Build- und Ausführungsmodi {#build--run-modes}

### Dev-Modus {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Der RPC-Client verwendet eine relative `baseUrl`, sodass der Vite-Dev-Server
den Daemon für ihn proxyt (siehe `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (Daemon-HTTP) und `/ws` → der
Netron-WebSocket-Transport des Daemons auf `:9802`. Der Daemon muss bereits
laufen (`omnitron up`).

Der Dev-Server läuft bewusst auf `9810`, außerhalb von `9800`–`9803`.
Früher forderte er `9802` an — den WebSocket-Port des Daemons —, sodass er
nicht starten konnte, während der Daemon lief, mit dem er kommunizieren sollte,
und sein eigener `/ws`-Proxy auf sich selbst zurückverwies. Melden Sie sich mit demselben Konto an, das Sie auch für den
Production-Build verwenden — die Migration `001_initial_schema` legt beim ersten Start des Daemons einen einzelnen
`admin`-Benutzer mit dem Passwort `admin` an, und das
Passwort muss vor einer externen Exposition über Einstellungen → Sicherheit geändert werden. Der Console-Start fällt auf Loopback zurück, solange dieser Seed noch verwendet wird. Ein Master verweigert die öffentliche TCP/HTTP/WebSocket-Registrierung, bis die Anmeldeinformationsprüfung bestätigt, dass der Seed nicht mehr akzeptiert wird; eine nicht verfügbare Prüfung verweigert die Veröffentlichung ebenfalls.

### Production-Build {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Das kompilierte Bundle landet in `webapp/dist/`. Es wird **nicht** direkt
vom Daemon ausgeliefert — `omnitron webapp start` startet einen
`omnitron-nginx`-Container, der `dist/` einbindet, es auf
`:9800` bereitstellt und `/netron/*` per Reverse-Proxy an den HTTP-Listener
des Daemons (`:9801`) sowie `/ws` an dessen WebSocket-Transport (`:9802`) weiterleitet.

Ein laufender nginx-Container kann dieses Verzeichnis direkt lesen. Für die Validierung,
während die Console Traffic bedient, verwenden Sie den [isolierten Build](#publishing-console-updates)
aus dem Omni-Repository-Root. Das Ausgabeverzeichnis muss neu sein.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktivieren Sie Backend und Frontend gemeinsam, wenn eine Änderung RPC-Services hinzufügt.
`OmnitronAccess` und `OmnitronTerminal` werden beim Master-Start registriert;
das Kopieren von Browser-Assets kann sie nicht aktivieren. Planen Sie den Daemon-Neustart rund um
überwachte Workloads, prüfen Sie die neuen Services über die CLI und schalten Sie dann die
ausgelieferten Assets um. Halten Sie das vorherige Frontend für ein Rollback bereit.

Erfassen Sie vor dem Neustart den Status und den Kindprozess-Zustand jeder Anwendung,
nicht nur die aggregierte Online-Anzahl. Prüfen Sie, ob native ausführbare Dateien noch existieren,
ob der installierte Abhängigkeitsgraph die vorgesehene Titan-Instanz auflöst und
ob unveränderliche Runtime-Prüfungen bestehen. Langlebige Prozesse können gesund bleiben,
nachdem ihre Abhängigkeiten auf der Festplatte mit einem Neustart inkompatibel geworden sind.

Bewahren Sie das vorherige Backend, das Frontend, die Konfiguration, einen konsistenten
Datenbank-Snapshot, Lockfiles und die tatsächlichen Abhängigkeitsartefakte auf. Eine Quellrevision oder ein
Hash-Manifest allein kann eine nicht archivierte, über Development-Links verknüpfte Runtime nicht rekonstruieren.
Ersetzen Sie nicht den alten Integritäts-Hash eines Experiments, um neue Abhängigkeiten zuzulassen;
registrieren Sie eine eigenständige Fortsetzung und behalten Sie die bisherigen Ergebnisse bei.

Überprüfen Sie nach der Aktivierung die effektiven Berechtigungen mit `omnitron access show`,
vergleichen Sie jeden zuvor laufenden Prozess mit der Baseline und prüfen Sie zusätzlich zum Prozessstatus die
Anwendungsgesundheit. Testen Sie Admin-, Operator- und Viewer-Ansichten,
Sitzungswiderruf sowie eine unabhängig verifizierte SSH-Verbindung. Vergewissern Sie sich, dass
Vertrauensänderungen und Terminal-Lifecycle-Ereignisse im Audit erscheinen. Entfernen Sie temporäre
Testkonten und schließen Sie Test-Shells nach der Verifizierung.

### Webapp öffnen {#open-the-webapp}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron webapp build` | Bundle kompilieren (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Den `omnitron-nginx`-Container starten, der statische Dateien + Gateway bereitstellt (`-f`/`--force` erstellt ihn neu) |
| `omnitron webapp stop` | Den nginx-Container stoppen und entfernen |
| `omnitron webapp status` | Melden, ob der Console-Container läuft / gesund ist |
| `omnitron webapp open` | Die laufende Webapp im Systembrowser öffnen (startet sie zuerst, falls gestoppt) |

Alle Console-Lifecycle-Befehle unterstützen `--json` mit einem strukturierten Ergebnis und
ohne Fortschrittstext. Ein fehlgeschlagener Folgeschritt nach erfolgreichem Start wird als
`outcome: "applied"` gemeldet, anstatt zu implizieren, dass die Console wieder gestoppt wurde.
Verwenden Sie `omnitron --json webapp status`, um den beobachteten Container-Zustand zu prüfen;
siehe [CLI-Ausgabe und Lifecycle-Ergebnisse](./cli.md#webapp-console-ui).


## Projektumschalter {#project-switcher}

Der Header zeigt den durch die aktuelle URL benannten Workspace an. Nutzen Sie das Workspace-Menü, um ein Projekt erneut aufzurufen. Das Öffnen eines Links zu einem anderen Projekt führt Sie zum Eigentümer der Ressource, auch in einem neuen Tab. Die Browser-Zurück-Taste kehrt zur vorherigen Adresse und deren Stack-Filter zurück.

## Leere und nicht verfügbare Daten {#empty--error-states}

Ein abgeschlossenes Inventar mit null Einträgen zeigt einen Leerzustand an. Ein initialer Lesefehler
zeigt die Fehlermeldung und eine Aktion zum erneuten Versuch an. Wenn eine Aktualisierung nach einem
früheren Erfolg fehlschlägt, kennzeichnen Seiten, die den letzten Messwert beibehalten, diesen als veraltet.
Eine Zugriffsverweigerung löscht geschützte Messwerte in der betroffenen Ansicht. Eine verspätete Antwort
aus der vorherigen Ansicht kann sie nicht wieder befüllen. Prüfen Sie den aktuellen Workspace
und die Berechtigung, bevor Sie es erneut versuchen.

## Performance-Merkmale {#performance-characteristics}

- **Code-Splitting** — jede Seite wird per `React.lazy` geladen.
- **HMR** — Vite + SWC; verzögerungsfrei im Dev-Modus.
- **Polling + Push** — Seiten fragen den Daemon in einem Intervall ab und
  der gemeinsame `zustand`-Echtzeit-Store wendet gepushte Ereignisse an; keine
  TanStack/React Query Cache-Schicht.
- **WebSocket** für `OmnitronEvents`-Abonnenten — ein
  `DaemonWsClient`-Socket pro Tab.

## Eine neue Seite hinzufügen {#adding-a-new-page}

1. Legen Sie die Seite unter `src/pages/` ab und registrieren Sie ihre Lazy-Route in `src/routes/index.tsx`.
2. Deklarieren Sie den System- oder Projekt-Scope der Seite, die erforderlichen RPC-Berechtigungen und die Unterstützung für Stack-Filter in `src/routes/navigation.tsx`. Die Seitenleiste, die Befehlspalette und der Route-Guard lesen dieselbe Definition. Verwenden Sie den gemeinsamen Workspace-URL-Builder für Links zu Ressourcen.
3. Lesen Sie über den typisierten Netron-Service in `src/netron/client.ts`. Verwenden Sie das gemeinsame Inventar für Projektdaten und `usePolledResource` für unabhängig aktualisierte Messwerte weiter.
4. Testen Sie den Direkteinstieg, Workspace-Wechsel und die am wenigsten privilegierte Rolle, die die Seite nutzen darf.

## Anti-Patterns {#anti-patterns}

- **Secrets in `localStorage` speichern.** Verwenden Sie dort nur das Auth-Token;
  für echte Secrets ist `OmnitronSecrets` des Daemons der richtige
  Ort.
- **Polling statt Abonnieren.** Wenn `OmnitronEvents`
  die Änderung bereits aussendet, nutzen Sie es — das erspart dem Daemon viele
  RPC-Roundtrips.
- **`AuthGuard` umgehen.** Jede geschützte Route sollte
  unter dem `<AuthGuard>`-Wrapper liegen; Ad-hoc-Auth-Prüfungen pro Seite
  laufen auseinander.
- **Den Daemon direkt mit `fetch` aufrufen.** Verwenden Sie die typisierten
  Service-Proxys aus `src/netron/client.ts` — sie übermitteln das
  Bearer-Token und liefern Ihnen End-to-End-Typen aus den Daemon-DTOs.

## SSH- und Rollenverwaltung {#ssh-and-role-administration}

Der [SSH-Arbeitsbereich](./terminal.md) bietet unabhängige Terminal-Tabs, geteilte Ansichten, Suche, Prüfung beim Einfügen (Paste Review) und einen gemeinsamen CLI-/Backend-Lifecycle über Xec. Er wird verzögert (lazy) geladen und bleibt nach der ersten Nutzung über Navigationen hinweg eingehängt.

[Zugriff](./access.md) zeigt jeder menschlichen Rolle die Richtlinie des laufenden Daemons an. Administratoren können Konten anlegen, Rollen ändern und Sitzungen widerrufen. Kontoänderungen und ihre Audit-Zeilen werden gemeinsam festgeschrieben (committed); Abfragen des Kontoverzeichnisses geben niemals Passwort-Hashes oder Zweitfaktor-Secrets zurück.

## Kompakte Navigation und Scrollen {#compact-navigation-and-scrolling}

Console-Seiten verwenden einen einzigen Breadcrumb-Pfad für Standort und Navigation. Eine ausgeblendete Überschrift der ersten Ebene und der Titel des Browser-Tabs behalten den Seitennamen für die Barrierefreiheit bei. Übergeordnete Breadcrumbs nutzen clientseitiges Routing, sodass beim Wechseln zwischen Bereichen eingehängte Workspaces und deren SSH-Sitzungen erhalten bleiben. Seitenaktionen verbleiben neben dem Pfad; Inhaltsüberschriften kennzeichnen weiterhin Karten und Unterabschnitte.

Der aktive Eintrag in der Seitenleiste kennzeichnet den Bereich, zu dem die geöffnete Ressource gehört. Übergeordnete Breadcrumbs verlinken auf Bestandsübersichten, die der Operator lesen kann. Die Zurück-Schaltfläche des Browsers stellt die verweisende Seite mit ihrem ursprünglichen Workspace und Filter wieder her.

Die Anwendungsshell füllt den verfügbaren Viewport aus. Header, Navigation und Statusleiste bleiben innerhalb des Fensters, während gewöhnliche Seiten im Hauptbereich scrollen. SSH-Bereiche und die Topologie-Canvas verfügen über ein eigenes internes Scrollverhalten. Auf schmalen Bildschirmen blendet die Statusleiste sekundäre Details schrittweise aus, behält jedoch Verbindungs- und Anwendungsstatus bei. Prism-Theme-Tokens liefern die Farben für Terminal-Hintergrund, Text, Cursor und Auswahl.


### Rückmeldung bei Operationen {#feedback-for-operations}

Von Benutzern ausgelöste Aktionen reagieren sofort am Ort des Geschehens. Das gemeinsam genutzte `OperationStatus` der Console zeigt den Namen der Operation, den relevanten Kontext und die verstrichene Wartezeit an; MUI-Lade-Buttons verhindern wiederholtes Absenden. Nach zehn Sekunden weist der Status ausdrücklich darauf hin, dass weiterhin auf Bestätigung gewartet wird. Dabei handelt es sich um Warteindikatoren, nicht um Fortschrittsschätzungen. Screenreader erhalten den Operationsstatus ohne sekündliche Sprachansagen; Einstellungen für reduzierte Bewegung werden berücksichtigt.

SSH-Verbindungsauf- und -abbau, Öffnen und Speichern von Dateien, Übertragungssteuerungen, Konto- und Rollenänderungen, Stack-Importe, Topologie-Lesevorgänge, -Pläne und -Änderungen, das Speichern von Automatisierungsdefinitionen, Release-Bereinigungen sowie manuelle Node-Aktualisierungen nutzen diese Rückmeldung. Fehler verbleiben in dem Dialog oder Workspace, in dem die Operation angefordert wurde. Mutationen werden nicht automatisch wiederholt. Eine Zeitüberschreitung der Anfrage darf nicht als Beweis dafür dargestellt werden, dass die entfernte Operation fehlgeschlagen ist oder abgebrochen wurde.

Während einer Aktualisierung im Hintergrund kann die aktuelle autorisierte Ansicht den zuletzt erfolgreich gelesenen Stand beibehalten. Eine explizite Aktualisierung zeigt einen eigenen Wartezustand an. Übertragungen übernehmen den Byte-/Dateifortschritt vom Daemon; ein Upload, der noch auf die Veröffentlichung wartet, bedeutet nicht allein deshalb den Abschluss, weil bereits alle Bytes übertragen wurden.

Der Design-Vertrag für jede neue Aktion ist derselbe: sofortige Bestätigung, ein wahrheitsgemäßer Wartezustand, ein bestätigtes Ergebnis oder ein handlungsleitender Fehler sowie Details bei Bedarf. Platzieren Sie primäres Feedback direkt neben dem auslösenden Steuerelement und vermeiden Sie doppelte Banner und Dialoge. Ein unbekannter Abschluss ist ein eigenständiger Zustand – niemals ein Erfolg oder ein erfundener Prozentsatz. Tastaturfokus und barrierefreie Statusankündigungen sind Teil der Aktion und kein zusätzlicher Interaktionsmodus.

CLI und Agents müssen dieselben Ergebniskategorien und Diagnose-IDs erhalten wie die Console. Im HTTP-RPC unterscheiden stabile numerische Fehlercodes zwischen verweigertem Zugriff (403), verlorener Identität (401), Konflikten (409) und nicht verfügbarer Autorität (503). Weder ein Lade-Spinner noch eine englische Fehlermeldung stellen einen Automatisierungsvertrag dar.

### Ein erweitertes Log-Ereignis lesen {#reading-an-expanded-log-event}

Ein erweitertes Ereignis setzt die ausgewählte Zeile auf einer gemeinsamen Oberfläche fort, mit einem schmalen Level-Akzent und ausgerichtetem Kontext, getrennt durch dünne Trennlinien. Mehrzeilige Nachrichten behalten Zeilenumbrüche bei, und lange Tokens werden innerhalb des Viewports umgebrochen. In schmalen Fenstern rückt die Nachricht unter Zeitstempel, Anwendung und Level, und Metadatenfelder werden gestapelt.

**Eingabetaste** oder **Leertaste** auf der Zeile erweitert diese. **Escape** klappt das Ereignis wieder ein und setzt den Fokus zurück auf das Aufklappelement. Anwendungsfelder, Ereignis- und Erfassungszeiten, Quell-Stream, Trace und Labels bleiben lesbar, ohne dass eine JSON-Karte geöffnet werden muss. **Rohereignis** legt den vollständigen Originaldatensatz einschließlich Erfassungssequenz und Empfangsmetadaten offen. **JSON kopieren** kopiert diesen Datensatz und meldet Fehler bei der Zwischenablage über einen Fallback mit auswählbarem Text.

### Tabellen, Filter und Overlays {#tables-filters-and-overlays}

Die gemeinsam genutzten Prism-Komponenten `Table` und `AdminDataTable` kapseln horizontales Scrollen innerhalb von `TableViewport`. Fokussieren Sie einen benannten Tabellenbereich, um mit der Tastatur zu scrollen; Zeilen mit `onRowClick` akzeptieren ebenfalls die Eingabe- und Leertaste, ohne verschachtelte Links oder Schaltflächen abzufangen. Die Paginierung bleibt außerhalb der scrollenden Zeilen und ordnet sich neu an, wenn ihr Container schmal ist. `maxHeight` begrenzt die Zeilen, nicht die Paginierung. Die Console gibt breiten betrieblichen Tabellen eine lesbare Mindestbreite, anstatt deren Spalten in das Fenster zu zwängen.

Audit ist ein ausschließlich für Administratoren zugänglicher Verlauf von Control-Plane-Aktionen über alle Projekte hinweg; die Workspace-Auswahl schränkt ihn nicht ein. Ressourcen-, Aktions- und Akteursfilter sind explizit. Jede Zeile zeigt einen kompakten Zeitstempel, die Aktion, das Ergebnis und den Akteur. Erweitern Sie eine Zeile per Klick, Eingabe- oder Leertaste, um den genauen Zeitpunkt, die Ressource, den Ursprung sowie strukturierte Details über denselben Feld-Renderer wie bei Anwendungs-Logs anzuzeigen. Mit Escape werden die Details wieder eingeklappt. Lange Bezeichner werden innerhalb der Zeile umgebrochen.

Akteur-Badges bewahren die Unterscheidung zwischen **Lokaler Client** (`omnitron-local`, CLI oder MCP, die über den privaten Unix-Socket zugelassen wurden), **System** (eigene Aktion des Daemons), **Service** (ein anderer Control-Plane-Principal) und **Benutzer** (ein Console-Konto). Die vollständige gespeicherte Identität bleibt in den Details verfügbar; ein Badge erfindet keinen Benutzernamen und führt keine unterschiedlichen Principals zusammen.

**Ältere laden** friert die sichtbare Seite ein und folgt der ID des letzten Eintrags. Der Server sortiert gleiche Zeitstempel nach der ID und vergleicht Zeitstempel direkt in PostgreSQL, sodass die geringere Zeitstempelpräzision von JavaScript keine Datensätze überspringen kann. **Fortsetzen** oder **Aktualisieren** kehrt zur neuesten Seite zurück. Ein gelöschter Cursor erfordert eine Aktualisierung; ein nicht verfügbarer Verlauf wird nicht als leerer, intakter Audit-Pfad dargestellt. Strukturierte Details sind begrenzt und Zugangsdaten werden sowohl beim Schreiben als auch beim Lesen geschwärzt, einschließlich verschachtelter Arrays aus älteren Datensätzen. Historische `[object]`-Platzhalter können keine Informationen wiederherstellen, die nie gespeichert wurden.

Die Zugriffsverwaltung nutzt ein kompaktes Menü für Kontoaktionen, eine einklappbare Rollenreferenz sowie eine löschbare Berechtigungssuche mit explizitem Zustand für fehlende Treffer. Berechtigungen stammen weiterhin vom Daemon; eine visuelle Neuanordnung ändert nichts an der Policy.

Formulare und Menüs erben die MUI-Überschreibungen von Prism. Dialoge füllen kleine Viewports mithilfe von `100dvh` aus; ihr Inhalt scrollt, während die Aktionsschaltflächen erreichbar bleiben. Lange Menübeschriftungen werden umgebrochen, Formularpaare stapeln sich auf kleinen Fenstern, und sekundäre Kontoaktionen geben den Tastaturfokus beim Schließen an ihren Auslöser zurück. Öffnen Sie einen Bestätigungsdialog, um eine Operation zu prüfen; das bloße Öffnen eines Menüs oder Formulars führt sie noch nicht aus.

Die Workspace-Auswahl verwendet dasselbe MUI-Menü und dieselben Prism-Abstände wie Zeilenaktionen, Select-Steuerelemente und Kontextmenüs. Menügruppen haben symmetrische Abstände zu Trennlinien, und das Menü scrollt innerhalb des Viewports als ein einziger Tastaturbereich. Pfeiltasten bewegen zwischen den Einträgen; Pos1/Ende erreichen die jeweiligen Enden. **Projekt hinzufügen** öffnet das bestehende Registrierungsformular und wird nur bei vorhandenem `OmnitronProject.addProject` angeboten; das Öffnen des Formulars registriert noch nichts.

Führen Sie alle Console-Tests mit `pnpm --dir apps/omnitron/webapp test` aus. Dieser Befehl umfasst sowohl `test/webapp` als auch kolozierte Tests unter `webapp/src` mit denselben Aliasen wie die Paket-Suite, einschließlich realer Verbindungspunkte von Topologie-Nodes.

Die Console übergibt das gemeinsam genutzte `omnitronTheme` von Prism an `PrismProvider`. Das Theme liefert die hellen und dunklen Oberflächen, die Komponentengeometrie und die Interaktionszustände.

## Automatisierungs-Workspace {#automation-workspace}

Administratoren verwenden **Pipelines**, um Task-Abhängigkeiten zu bearbeiten, Ausführungsziele auszuwählen und eine exakte Definition vor dem Start eines Laufs zu prüfen. Öffnen Sie einen aufgezeichneten Lauf, um dessen Schritte und Ausgaben zu inspizieren. [Pipeline-Ausführung und -Wiederherstellung](./automation.md)

**Flows** verbindet Quellen, Entscheidungen und Ausgaben. Ein Administrator kann ein Beispielereignis testen und die vorgeschlagene Auswirkung prüfen, bevor der Graph im ausgewählten Workspace aktiviert wird. [Einen Event-Flow erstellen](./flows.md)

**Agent Studio** verbindet einen Operator über lokale Subscription-Konnektoren mit einem Team. Im System-Workspace kann ein Interview einen Projekt-Starter empfehlen. In einem Projekt-Workspace gehört die Konversation zu diesem Projekt und kann auf einen Stack beschränkt werden. Der Operator prüft den Vorschlag. Dateierstellung und Deployment nutzen die Berechtigungen und den Prüfprozess der jeweiligen Dienste. [Agent Studio ausprobieren](./studio.md#try-agent-studio)

## Watch-Konfiguration {#watch-configuration}

Beim erneuten Aktivieren von Watch wird die zuletzt vom Daemon akzeptierte Boot- oder Reload-Konfiguration verwendet, einschließlich einer Konfiguration, die aus einem registrierten Projekt ausgewählt wurde. Es wird keine fremde Konfiguration aus dem Arbeitsverzeichnis des Aufrufers neu ermittelt. Build-Watcher für registrierte Anwendungen erscheinen im selben Watch-Status wie klassische Datei-Watcher.

Das Lesen von Definitionen, initiale Builds und Watch-Rebuilds lösen Compiler-Quelllabels und Diagnosen relativ zum Quelleintrag auf. Sie hängen nicht vom Arbeitsverzeichnis des Controller-Prozesses ab. Der Quellcode von Workspace-Paketen wird unter derselben Auflösungsrichtlinie kompiliert; installierte Pakete behalten ihre Runtime-Abhängigkeitsidentität bei.


## Datei-Workspace {#file-workspace}

[Dateien](./files.md) bietet zwei unabhängige, in Tabs organisierte Node-Speicherorte, versionsgeprüfte Textbearbeitung und dauerhafte Kopiervorgänge zwischen Nodes. Prism-Tabs und Tabellen-Viewports teilen sich die Console-Shell; CodeMirror wird erst geladen, wenn ein Dokument geöffnet wird. Auf schmalen Fenstern bleiben beide Bereiche über einen A/B-Umschalter zugänglich. Der Standard-Export ist `/`, begrenzt durch die Administrator-Autorisierung und das OS-Konto des Daemons; die Node-Konfiguration kann Stammverzeichnisse einschränken, schreibgeschützt machen oder den Zugriff deaktivieren. Die Auswahl eines Verzeichnisses stellt explizite Modi zum Archivieren sowie zum Packen und Wiederherstellen bereit, wobei die unterstützten Formate auf den gewählten Nodes geprüft werden. Der Übertragungsfortschritt unterscheidet zwischen Snapshots, Kodierung, Netzwerk-Bytes, Wiederherstellung und unvollständiger Veröffentlichung; bei Bereinigungsfehlern bleibt eine eigene Wiederholungsaktion verfügbar.


## Gemeinsame API-Verträge {#shared-api-contracts}

Console und CLI teilen sich die von `@omnitron-dev/omnitron/dto/services` exportierten Wire-Verträge. Backup-Abdeckung, Audit-Abfragen, Node-Zustand, Rollout-Fortschritt und Release-Build-Fortschritt sind in der gemeinsamen DTO-Schicht deklariert; die Daemon-Implementierungen verwenden dieselben Definitionen. Bestehende Service-Typ-Exporte bleiben aus Kompatibilitätsgründen verfügbar. Die Typprüfung der Console lädt keine Daemon-, Datenbank- oder Service-Implementierungen, und ein Compiler-Graph-Regressionstest erzwingt diese Grenze.

## Console-Updates veröffentlichen {#publishing-console-updates}

Aus einem Source-Checkout führt `pnpm --filter @omnitron/console build` eine Typprüfung durch und erstellt den Build vor der Veröffentlichung in einem temporären Verzeichnis. `omnitron webapp build` nutzt denselben Pfad. Dabei lässt es niemals zu, dass Vite das von nginx bereitgestellte Verzeichnis leert.

Gehashte Assets werden aufgenommen, bevor das neue HTML atomar ersetzt wird, während das eingehängte Verzeichnis an Ort und Stelle bleibt. Bestehende URLs können ihre Bytes nicht ändern. Der Publisher behält mindestens drei Generationen sowie eine siebentägige Aufbewahrungsfrist bei; bei der Bereinigung werden nur Dateien entfernt, die in seinem Publikations-Ledger verzeichnet sind und deren Bytes unverändert sind. Unabhängige Dateien werden niemals gelöscht. Das Ledger und ein exklusiver Schreib-Lock liegen neben `dist` außerhalb des Web-Roots. Ein abgebrochener Publisher hinterlässt einen Lock mit seiner PID zur Überprüfung; vergewissern Sie sich, dass der Prozess beendet wurde, bevor Sie ihn entfernen.

Der Runtime-Freezer lehnt ein Paket ab, das ein `webapp`-Verzeichnis ohne `webapp/dist/index.html` enthält. Binden Sie die vollständig vorab erstellte Console vor dem Einfrieren ein; ein absichtlich headless ausgelegtes Paket lässt `webapp` vollständig weg. Verändern Sie niemals eine versiegelte Runtime, um fehlende Assets hinzuzufügen: Bereiten Sie ein vollständiges Artefakt vor, prüfen Sie es, aktivieren Sie es anschließend über den Workflow zur [Backend-Übergabe](./backend-handoff.md) und gleichen Sie den Console-Container mit `omnitron webapp start` ab.

Nur erfolgreiche Asset-Antworten werden zwischengespeichert: inhaltsgehashte URLs sind unveränderlich (immutable); ungehashte Assets erfordern nach einer Stunde eine Revalidierung. Fehlgeschlagene Antworten, einschließlich fehlender Chunks (404), verwenden `Cache-Control: no-store`. Dies verhindert, dass eine vorübergehend fehlende Datei einen Browser nach der Wiederherstellung auf einer fehlgeschlagenen Route festhält. Browser, die solche Fehler aus älteren Versionen zwischengespeichert haben, erfordern möglicherweise ein erzwungenes Neuladen (Hard Reload).

Ein geöffneter Tab behält seinen geladenen Build bei. Die Console vergleicht ihre Build-ID mithilfe des [Prism-Update-Monitors](../frontend/prism/components.md#update-notices) mit der Version in `/console-version.json`. Zwei Hinweise bieten aus unterschiedlichen Gründen **Neu laden** an.

- **Console-Update verfügbar.** Der Server hat eine andere Build-ID gemeldet.
- **Diese Seite konnte nicht geladen werden.** Eine Ressource konnte nicht geladen werden. Prüfen Sie die Verbindung, bevor Sie davon ausgehen, dass ein neuer Build verfügbar ist.

Eine fehlgeschlagene Route lässt geöffnete Editoren und Terminals eingehängt. Speichern Sie Ihren Entwurf und prüfen Sie ausstehende Vorgänge, bevor Sie **Neu laden** wählen. Der Schutz vor ungespeicherten Änderungen des Datei-Editors gilt auch für ein explizites Neuladen. Die Console aktualisiert die Seite nicht automatisch und wiederholt auch keinen Befehl eigenständig.

Verwenden Sie vom Omni-Source-Root aus `pnpm exec xec build-console --out-dir` mit einem neuen Zielverzeichnis, um einen Kandidaten zu prüfen, zu bündeln und zu kennzeichnen. Um aus einem geprüften Checkout zu veröffentlichen, führen Sie den folgenden Befehl aus. Er erstellt den Build erneut und aktualisiert `webapp/dist` dieses Checkouts.

```bash
pnpm exec xec build-console
```

Bewahren Sie den vorherigen geprüften Checkout, den Lock und die Assets für eine Wiederherstellung auf. Ein reines Console-Update startet weder den Daemon noch Anwendungen oder Experiment-Worker neu. Das Aktualisieren von Backend-Code bleibt ein separater [Daemon-Wartungsvorgang](./daemon.md#updating-a-source-runtime).

Die Console konfiguriert die von Prism verwendete Diagramm-Engine mit den Linien-/Flächen- und Balken-Renderern, Legenden, Tastaturinteraktion, Symbolleiste, Exporten und Annotationen. Andere Prism-Konsumenten behalten ihre Standard-Engine bei. Fügen Sie weitere Diagramm-Importe in `src/charts.ts` der Console hinzu, wenn Sie einen weiteren Diagrammtyp einführen. MUI/Emotion-Chunks bewahren die Quell-Initialisierungsreihenfolge; testen Sie die erstellte App nach einer Änderung der Chunking-Regeln im Browser, nicht nur anhand eines erfolgreichen Bundler-Exit-Codes.

Die Regressionssuite des Publishers umfasst unterbrochene HTML-Ersetzungen, Assets bestehender geöffneter Tabs, Konflikte unveränderlicher URLs und begrenzte Aufbewahrung. Führen Sie sie mit `pnpm --filter @omnitron-dev/omnitron test:console-publication` aus.

### Historische Abdeckung in der Knotendiagnose {#historical-coverage-in-node-diagnostics}

Die Replikationsanzeige trennt eine fehlerfreie aktuelle Warteschlange von der Abdeckung vor Einführung dauerhafter Zustellungsbelege. Klappen Sie **Verlauf vor Belegen · Abdeckung und Lücken** auf, um für jeden auditierten Quellbereich geprüfte/erwartete Zeilen, vorhandene und wiederhergestellte Datensätze, Verifizierungszeitpunkt, beibehaltene Genauigkeit und nicht verfügbare frühere Historie einzusehen. Dies verwendet dieselben Nachweise wie `omnitron node check`; siehe das [Wiederherstellungsverfahren](./cluster.md#history-before-delivery-receipts).

Wenn eine geprüfte Wiederherstellung eine bekannte Lücke schließt, zeigt die Aufschlüsselung ihre Erklärung, den Verifizierungszeitpunkt und die separate Nachweisquelle an. Das ursprüngliche Audit bleibt verfügbar; eine ungelöste Warnung wird durch eine erfolgreiche Messung der aktuellen Warteschlange nicht aufgehoben.


### Live-Log-Tail und vollständiger Verlauf {#live-log-tail-and-complete-history}

Die Anwendungskarte startet mit bis zu 200 Log-Einträgen. Mit einem Cursor fragt der Live-Tail im Zwei-Sekunden-Intervall mit einem begrenzten Fenster von bis zu 50 passenden Ereignissen pro Abfrage ab und behält bis zu 2.000 Zeilen im Browser. Ein vollständig gefülltes Fenster wird explizit markiert: Ein Burst kann das übersteigen, was der Tail anzeigt. Verwenden Sie einen historischen Zeitraum und eine Paginierung für den vollständigen gespeicherten Datenbankbestand, einschließlich spät eintreffender Ereignisse mit früheren Quell-Zeitstempeln. Die Erfassungs-/Journal- und Datenbank-Bestätigungsindikatoren beschreiben die dauerhafte Speicherung unabhängig von dieser begrenzten Anzeige. Ein fehlerfreier Ingestion-Indikator ist keine Zusicherung dafür, dass jede gespeicherte Zeile aktuell auf dem Bildschirm zu sehen ist.


### Releases und aktuelle Deployments {#releases-and-current-deployments}

Die Ansicht **Deployment-Status** unter Releases und Stack-Details kombiniert das vorhandene Projektinventar mit dem Deployment-Verlauf. Sie zeigt die tatsächlich laufende/konfigurierte Anwendungsanzahl jedes Stacks sowie die Knotenerreichbarkeit. Das zuletzt aufgezeichnete Deployment wird separat datiert und verlinkt. Die Anzahl der vom Controller gespeicherten Artefakte verwendet den ausgewählten Projektfilter. Das Erstellen eines Artefakts startet keinen Stack.

**Verlauf: test** ist eine neutrale Verlaufsbezeichnung. **Git: kein Remote-Branch** beschreibt eine Beobachtung der Versionskontrolle zur Build-Zeit und kein lokales Deployment. Prozesse, die ihr aktuelles Release nicht bezeugen, zeigen **Aktuelles Release nicht gemeldet**. Fehlgeschlagene Lesevorgänge und nicht erreichbare Knoten bleiben unbekannt. Inventar-Aktualisierungen verwenden den gemeinsamen Workspace-Store wieder; ein Projektwechsel verwirft verspätete Antworten aus dem alten Workspace.

Verifizierte Startbelege erscheinen getrennt vom Deployment-Verlauf, mit Abdeckung pro Knoten und konkreten Gründen für fehlende oder widersprüchliche Nachweise. **Installierte Dateien prüfen** startet einen expliziten schreibgeschützten Vergleich mit aufbewahrten Archiven. Die Aktion zeigt den Fortschritt an und hält ihr mit Zeitstempel versehenes Ergebnis getrennt von der Start-Identität: Veränderte installierte Dateien, mehrdeutige Basis-Releases und nicht unterstützte Knoten-Backends werden nicht zu einem verifizierten laufenden Release. Übereinstimmende Einstiegspunkte werden als Teilprüfungen gekennzeichnet, nicht als vollständige Installationsintegrität.

`omnitron release status <project>` nutzt dasselbe Lesemodell; fügen Sie `--inspect-installed` für denselben bedarfsgesteuerten Festplattenvergleich hinzu. Siehe [Releases und Verifizierung](./releases.md#understand-what-is-built-and-what-is-running) für die Nachweisgrenzen, JSON und Exit-Codes.

## Siehe auch {#see-also}

- [CLI](./cli.md) — dieselbe Bedienoberfläche über das Terminal
- [Dienst-Referenz](./services-reference.md) — jeder RPC, den die Webapp nutzt
- [Architektur](./architecture.md) — wo die Webapp angesiedelt ist
- [Prism](../frontend/prism/index.md) — stellt den von der Webapp verwendeten `@omnitron-dev/prism/netron`-RPC-Client sowie ausgewählte UI-Komponenten bereit (der Großteil der UI basiert auf MUI)
- [netron-browser](../frontend/netron/browser.md) — der zugrunde liegende Browser-RPC-Transport, auf dem der netron-Client von Prism aufbaut
