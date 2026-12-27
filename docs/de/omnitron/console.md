---
sidebar_position: 11
id: "de/omnitron/console"
slug: "/de/docs/omnitron/console"
title: "Webkonsole"
description: "Finden Sie die richtige Anwendung, werten Sie Readiness und Metriken gemeinsam aus und vergleichen Sie eine Console-Ansicht mit einer schreibgeschützten CLI-Prüfung."
locale: "de"
canonicalId: "omnitron/console"
canonicalSha256: "4e9cc27616ecb443"
---

# Webkonsole {#web-console}

Console hilft Ihnen bei der Beantwortung zweier unterschiedlicher Fragen. **Ist der Prozess online?**
Prüfen Sie seine Instanz und Generation. **Kann er Traffic bedienen?** Untersuchen Sie die
Readiness-Checks der Anwendung und deren jüngste Beobachtung.

Führen Sie auf einer von Ihnen betriebenen Installation zuerst `omnitron webapp status` aus. Wenn
Console läuft, öffnen Sie die URL aus diesem Bericht und melden Sie sich an. Der Kurzbefehl
`omnitron webapp open` kann zudem eine temporäre Console starten, falls diese gestoppt ist.
Verwenden Sie den Status-Befehl für eine schreibgeschützte Prüfung.

Dieser Leitfaden folgt der [Console 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp).
Sie nutzt dieselben Netron-RPC-Dienste wie die CLI. Der ausgewählte Workspace
und Ihre Berechtigungen bestimmen, welche Daten und Aktionen verfügbar sind.

## Eine Warnung auswerten {#read-a-warning}

Die Screenshots verwenden Beispieldaten aus einem Preview-Build von Console.
Vergleichen Sie Stack, Readiness und Metriken. Wählen Sie ein Bild aus, um es in voller Größe zu öffnen.

<ConsoleGuide hydrate="visible" locale="de" />

1. Vergleichen Sie unter **Sample → staging → Overview** die Bereiche **Process** und **Health**
   für `search`. Alle sieben Anwendungen sind online. Eine meldet eine Warnung.
2. Öffnen Sie **search → Overview**. Vier von fünf Prüfungen sind bestanden. Die Index-Warteschlange
   meldet 42 wartende Dokumente, wobei das älteste vor 35 Sekunden eingereiht wurde.
3. Öffnen Sie **Metrics**. Seit dem Prozessstart haben drei Anfragen 5xx
   zurückgegeben. Die Latenz-Kachel deckt 60 Sekunden ab und die Diagramme zeigen fünf
   Minuten. Anhand dieser Gesamtzahl allein lässt sich der Zeitpunkt der Fehler nicht eingrenzen.
4. Nutzen Sie **View logs** in der Anwendungsübersicht, um das Zeitintervall
   rund um die Warnung zu untersuchen. Prüfen Sie, ob sich die Warteschlange
   abbaut, bevor Sie einen Neustart in Betracht ziehen. Die Anzahl allein sagt noch nicht aus,
   ob die Indexierung ins Stocken geraten ist.

Für eine zweite Ansicht desselben Stacks verwenden Sie den
[schreibgeschützten Befehls-Builder](./cli.md#inspect-one-stack) mit dem Projekt
`sample` und dem Stack `staging`. Falls einer der beiden Namen von Ihrem aktuellen
Ziel abweicht, wechseln Sie zuerst den Workspace.

### Welchen Start lese ich gerade? {#which-launch}

Lesen Sie in der lokalen Anwendungskarte **Runtime → Generation** zusammen mit dem
Controller-Handle und der Prozess-ID ab. Eine Anwendung kann ihren Namen über einen
Neustart hinweg behalten. Prüfen Sie diese drei Panels, bevor Sie Schlüsse ziehen.

| Panel | Was der Messwert abdeckt | Nächste Schritte |
| --- | --- | --- |
| **Overview** | Prozesszustand und Readiness sind getrennt. Ein Bericht aus einer anderen Generation kann diesen Start nicht verifizieren. | Lesen Sie zuerst Warnungen und Fehler. Falls der Bericht abgelaufen oder die Aktualisierung fehlgeschlagen ist, prüfen Sie den Zeitstempel, bevor Sie sich auf frühere Ergebnisse verlassen. |
| **Logs** | Das Tail folgt dem lokalen Anwendungs-Handle. Es kann mehrere Starts umfassen. | Vergleichen Sie die Zeitstempel mit dem Start. Verwenden Sie **Pause**, um ein stabiles Fenster zu lesen, und **Refresh logs**, um einmalig abzurufen. |
| **Metrics** | Das Aggregat gilt für das lokale Handle. CPU- und Speicherverlauf erfordern eine separate Berechtigung. | Wählen Sie **History** und dann **Data** für die neuesten, durchschnittlichen und Spitzenwerte. Ein Gedankenstrich bedeutet, dass kein aktueller Messwert vorliegt. Eine Null bedeutet eine gemessene Null. |

**View logs** verschiebt den Fokus auf den Tab „Logs“. Sie können die Anwendungs-URL
mit `?tab=logs` oder `?tab=metrics` als Lesezeichen speichern. Suchtext bleibt außerhalb der URL.
Ein Wechsel zwischen Panels stoppt die Hintergrundabfragen des vorherigen Panels.

## Workspace- und Stack-Bereich {#workspace-and-stack-scope}

**Omnitron** zeigt den Controller und seine lokalen Prozesse. **Projects** öffnet die Registry. Wählen Sie ein Projekt aus, um mit dessen Stacks, Anwendungen und Deployments zu arbeiten. Seiten wie **Logs** und **Topology** stehen in beiden Workspaces zur Verfügung und zeigen das jeweils entsprechende Inventar.

Angenommen, die Projekte `reports` und `billing` betreiben beide eine Anwendung namens `api` in einem `dev`-Stack. Öffnen Sie in der System-**Overview** die Zeile `reports/dev/api`. Das Ziel lautet `/projects/reports/apps/dev/api`. Die Kopfzeile nennt das Projekt und **Applications** ist in der Seitenleiste aktiv. Bei vorhandenem Inventarzugriff öffnet das übergeordnete Breadcrumb-Element die Anwendungsliste. Ein geteilter Link, ein neuer Tab und ein Neuladen der Seite verweisen alle auf dieselbe Anwendung. „Zurück“ im Browser führt in den Workspace zurück, aus dem Sie gekommen sind.

Wählen Sie **All stacks** für das vollständige Inventar eines Projekts. Wählen Sie einen Stack, um die Listen einzugrenzen, zum Beispiel `/projects/reports/apps?stack=dev`. Stack-Details haben eine eigene Adresse, etwa `/projects/reports/stacks/dev`. Ein Release gehört zu seinem Build-Projekt und kann Beobachtungen aus mehreren Stacks aufweisen. Die Auswahl eines Stacks grenzt diese Beobachtungen ein und legt das anfängliche Deployment-Ziel fest.

Das Workspace-Badge zählt die Stacks des Projekts. Die Fußzeile fasst den aktuellen Bereich zusammen. Auf schmalen Bildschirmen zeigt die Kopfzeile nur den Stack-Namen an. Öffnen Sie die Auswahl, um einen langen Namen vollständig zu lesen.

## Einheitliche Platzierung von Aktionen {#consistent-action-placement}

Horizontale Karten- und Zeilensteuerelemente platzieren Entfernungsaktionen am vorderen Rand, mit zusätzlichem
Abstand vor regulären Befehlen. Kartenfußzeilen halten diese regulären Befehle
am hinteren Rand zusammen, und Gruppen brechen auf schmalen Bildschirmen um. Reine Symbol-Steuerelemente
benennen ihre Aktion und Ressource für unterstützende Technologien.

Überlaufmenüs nutzen die gemeinsame Komponente `RowActions`: reguläre Befehle zuerst,
destruktive Befehle zuletzt hinter einem Trennstrich. Die Tastaturnavigation folgt dieser
Reihenfolge und Escape kehrt zum Auslöser zurück. Bestätigungsdialoge belassen „Abbrechen“
vor der expliziten destruktiven Bestätigung. Das Umsortieren von Steuerelementen entfernt niemals
Rollenprüfungen, Eigentumsbeschränkungen, deaktivierte Zustände oder Bestätigungsschritte.

## Ein einheitliches Tastaturmodell {#one-keyboard-model}

Console verwendet drei Fokusebenen: **Console → Workspace-Bereich → Steuerelement**.
Der sichtbare Fokusring markiert das aktive Steuerelement; die Dateiauswahl ist unabhängig vom
Cursor. Die Befehlspalette nutzt dieselbe autorisierte Navigation wie die Seitenleiste.
Tastaturbefehle rufen die vorhandenen Aktionen auf und bewahren Berechtigungsprüfungen,
Bestätigungsdialoge sowie deaktivierte Zustände.

| Bereich | Tasten | Aktion |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Verfügbare Seite oder Befehl suchen |
| Console | Ctrl/Cmd+/ | Tastaturübersicht öffnen |
| Bereiche | F6 / Shift+F6 | Vorwärts / rückwärts zwischen Navigation, Werkzeugen, Tabellen und Workspaces wechseln |
| Aktuelle Ansicht | `/`, R | Verfügbare Suche fokussieren; aktuelle Ansicht aktualisieren |
| Steuerelemente | Tab / Shift+Tab | Zwischen Steuerelementen wechseln; Pfeiltasten bedienen Tabs und Menüs |
| Tabellen | Up/Down, Home/End, Page Up/Down | Zeilen durchsuchen; Enter öffnet, Leertaste wählt aus, Escape kehrt zum Viewport zurück |
| Dateiliste | Tab / Shift+Tab | Panel direkt in der Dateiliste betreten; A/B wechseln, auch auf schmalen Bildschirmen |
| Dateien | Escape | Zwischen der Dateiliste und ihren Steuerelementen wechseln |
| Dateiliste | Shift+Up/Down, Space, Ctrl/Cmd+A | Auswahl erweitern, Datei umschalten, geladene Einträge auswählen |
| Dateien | Enter, Left/Right, Alt+Left/Right | Öffnen, übergeordnetes/ausgewähltes Verzeichnis, Verzeichnisverlauf |
| Dateien | Ctrl/Cmd+L | Aktuellen Pfad bearbeiten |
| Dateien | F2, F4, F5, Delete | Umbenennen, öffnen/bearbeiten, ins andere Panel kopieren, in den Papierkorb verschieben |
| Logs | Home | Zu den neuesten angezeigten Logs springen |
| Topologie | 0, 1 | Graph einpassen, lesbare Skalierung wiederherstellen |

Das Betreten eines Dateipanels per Tab aus der Seitenleiste, per F6 oder per programmatischem Fokus landet auf
seiner Dateiliste, genau wie das Auswählen einer Zeile mit dem Zeiger. Tab wechselt anschließend zwischen A und B.
Escape öffnet die Panel-Werkzeuge, in denen die reguläre Tab-Navigation zur Verfügung steht; Escape
kehrt zur Liste zurück. Ein Klick auf ein Eingabefeld oder eine Auswahl behält bewusst deren
natives Verhalten bei. F6 wechselt zwischen Workspace-Bereichen, ausgenommen verschachtelte Breadcrumbs.
Es verlässt außerdem die SSH-Eingabe; in einem Editor-Dialog durchläuft es die Tabs, Werkzeuge
und das Dokument dieses Dialogs, niemals Hintergrundsteuerelemente. Deren sonstige Tastenkürzel und Texteingaben bleiben bei dieser Oberfläche;
Console fängt weder getippte Befehle noch komponierten Text oder bereits behandelte Tastenereignisse ab.
Dialoge setzen Hintergrundbefehle aus. Ein beibehaltener, ausgeblendeter Files- oder SSH-Workspace
kann keine Tastenkürzel für eine andere Seite ausführen.

Die Befehlspalette verwendet Prism `CommandPalette`; das gemeinsame Tabellen- und Suchverhalten
stammt von Prism `TableViewport` und `SearchInput`. Neue Console-Bereiche sollten diese
Bausteine sowie `data-keyboard-region` für sinnvolle Bereiche nutzen. Bestehende
Such-/Aktualisierungsschaltflächen können `data-console-command` bereitstellen; spezialisierte Workspaces
registrieren Kontextaktionen mit `useConsoleActions`, die nur im sichtbaren Zustand aktiviert sind.
Vermeiden Sie das Hinzufügen eines weiteren globalen Keydown-Listeners. Halten Sie den Callback jedes Befehls
mit seinem Zeiger-Steuerelement geteilt und prüfen Sie Berechtigungen an der RPC-Grenze erneut.

## Abhängigkeitsnachweise in der Topologie {#dependency-evidence-in-topology}

Die Topologie kombiniert den gemessenen Prozess-/Containerstatus mit konfigurierten Beziehungen.
`OmnitronProject.getTopology` nutzt dieselben Anwendungsdefinitionen, denselben Infrastruktur-Resolver,
dieselbe Umgebungs-Rangfolge und dieselben Stack-Vault-Referenzen wie der Launch-Builder.
Schreibgeschützte Diagnosen verwenden erfasste Bootstrap-Metadaten und Konfigurationsdateien;
sie importieren niemals Anwendungs-Bootstraps und kompilieren keinen Anwendungsquelltext. Metadaten
bleiben über Backend-Übergaben hinweg erhalten. Steht keine erfasste Deklaration zur Verfügung, werden
Datei-/Umgebungsabhängigkeiten dennoch angezeigt und die Abdeckung als unvollständig markiert.
Sie extrahiert Datenbank-, Redis-, S3- und deklarierte Dienst-Endpunkte sowie `dependsOn`.
Es ist keine separate Graph-Konfiguration erforderlich. Geteilte Dienste erhalten Verknüpfungen von
jedem Consumer; externe Endpunkte sind separate Knoten mit dem Status **configured / unknown**,
bis unabhängige Runtime-Nachweise vorliegen.
Ein lokaler Loopback-Endpunkt kann einem geteilten Container in einem anderen Projekt auf
demselben Daemon zugeordnet werden, wenn sein Dienst und veröffentlichter Port genau einen Provider identifizieren.
Entfernte Loopback-Adressen verbleiben auf ihrem physischen Knoten; mehrdeutige Zuordnungen bleiben
konfigurierte Endpunkte. Die Systemansicht beschränkt anwendungsspezifische Abdeckungswarnungen auf
die angezeigten Anwendungen, während Projektansichten ihre Stack-Abdeckung beibehalten.

Wählen Sie einen Knoten und öffnen Sie **Connections**, um Provider, Consumer und die
Konfigurationsschlüssel zu untersuchen, die jede Beziehung begründen. Pfeile zeigen vom Consumer zum
Provider; Besitzverknüpfungen tragen die Bezeichnung **Provisioned for**. Gestrichelte Abhängigkeitsverknüpfungen beschreiben
die Konfiguration, keinen gemessenen Traffic. Userinfo, URL-Pfade, Query-Parameter, Hashes
und Zugangsdaten gelangen niemals in diese Topologie-Antwort. Fehlende Definitionen oder
nicht verfügbare Backend-Unterstützung erzeugen eine Meldung über unvollständige Daten statt eines
scheinbar vollständigen leeren Graphen.

Der System-Workspace kombiniert die Anwendungen und Container dieses Daemons mit entfernten
Stack-Beobachtungen über Projekte hinweg; ein Projekt-Workspace grenzt dieses Inventar ein. Dies ist kein Paket-Trace: beliebige
Verbindungen, die erst im Anwendungscode entstehen, werden nicht abgeleitet, und die aktuelle
Konfiguration kann von einem Prozess abweichen, der noch nicht neu gestartet wurde. Ein grüner
Container bestätigt seinen gemeldeten Zustand, nicht die Verbindung jedes Consumers zu ihm.

Die CLI liefert dieselben Nachweise:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Consumer-/Provider-Bahnen lassen Platz für Verknüpfungen und brechen auf schmalen Bildschirmen auf eine Spalte um.
Die Auswahl eines Knotens hebt seine Verbindungen hervor; der Inspektor bietet zudem
eine textuelle Darstellung. Die Control Plane erscheint einmalig als System-Workspace,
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
| Diagramme | Prism `Chart` / `useChart` (Lazy-Loading von ApexCharts) |
| Graphen | `@xyflow/react` (Topologie, Abhängigkeitsgraphen) |
| State | `zustand`-Stores in `src/stores/` |
| Code-Splitting | Seitenweises `React.lazy()`; xterm lädt mit SSH; Prism-Komponenten nutzen explizite Subpfade |

## Dateisystemstruktur {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — unverändert ausgelieferte statische Assets
- `src/`
  - `main.tsx` — Einstiegspunkt
  - `app.tsx` — <App/>-Root
  - `routes/` — Router-Definition
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — per Lazy-Loading geladene Console-Bereiche
  - `components/` — gemeinsame UI-Bausteine
  - `hooks/` — benutzerdefinierte React-Hooks
  - `netron/` — Netron-Client und typisierte Daemon-Service-Bindings
  - `auth/` — Sitzung, effektive Berechtigungen und Seitenzugriff
  - `stores/` — zustand-State-Stores
  - `assets/` — Icons
  - `utils/`
  - `stubs/` — fs-/path-Stubs für von Prism eingebundene Node-Builtins
:::

## Routenübersicht {#route-map}

Die Seitenleiste und die Befehlspalette verwenden dieselben Ziele, Berechtigungen und fünf Aufgabengruppen (**Workspace**, **Delivery**, **Observability**, **Infrastructure** und **Administration**). Die Kopfzeile bietet einen beschrifteten **Commands**-Auslöser (`Ctrl/Cmd+K`) sowie ein **Account**-Menü, das Ihren Benutzernamen und Ihre Rolle, explizite Theme-Optionen (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts** und **Sign out** anzeigt. Der Daemon prüft jeden Lesevorgang und jede Aktion, sobald die Konsole sie aufruft. Nach der Anmeldung öffnen Sie eine Ressource über ihren Workspace und ihren öffentlichen Namen. Ungültige oder nicht autorisierte Adressen zeigen einen Hinweis auf die Nichtverfügbarkeit mit einem direkten Link zur ersten zugänglichen Startseite an, ohne abgelehnte Abfragen erneut auszuführen; gespeicherte Lesezeichen validieren Berechtigungen und vorhandene Stacks vor der Navigation.

| Bereich | Abschnitte | Beispiel-URLs |
| --- | --- | --- |
| System | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System und Settings | `/projects`, `/nodes`, `/backups`, `/audit` |
| Projekt | Applications und Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Beides | Overview, Agent Studio, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers und Dashboard Builder | `/` und `/projects/reports`, `/metrics` und `/projects/reports/metrics?stack=dev` |

Eine lokale Projektanwendung öffnet sich im Bereich **Applications** ihres Projekts. Ein Remote-Deployment öffnet den Stack, der es meldet. Ein eigenständiger Prozess gehört zum Controller und kann über die System-**Overview** eingesehen werden. Die Berechtigung eines Kontos zum Einsehen eines Prozesses und die Berechtigung zum Starten oder Stoppen werden getrennt geprüft.

## Seite für Seite {#page-by-page}

### Übersicht {#dashboard}

Wählen Sie ein Projekt und einen Stack aus, um dessen Anwendungen anzuzeigen, einschließlich derer, die auf einem Remote-Node beobachtet werden. Im System-Workspace umfasst das Inventar die Prozesse dieses Daemons. Die Zusammenfassung zählt aktive Anwendungen sowie laufende Stacks und summiert die für die Auswahl gemeldete CPU- und residente Speicherauslastung.

Betrachten Sie **Process** und **Health** gemeinsam. Eine Anwendung kann online sein, während ihr Health-Check fehlschlägt. **Health unknown** bedeutet, dass dem Controller keine Beobachtung vorliegt. Bestätigte Ausfälle und beeinträchtigte Anwendungen erscheinen zuerst. Verwenden Sie das Anwendungssuchfeld (**Filter applications**; Escape leert das Feld, behält aber den Fokus bei) zusammen mit **Needs attention**, um die Tabelle einzugrenzen. Gestoppte Anwendungen blenden Platzhalter-Nullwerte für CPU, Speicher, Uptime und Neustarts aus; **Resource distribution** berücksichtigt nur aktive Anwendungen. Wenn die URL einen Stack auswählt, der im Projekt nicht mehr existiert, zeigt Overview eine Warnung mit **View all stacks** an. **Metrics** ist auch direkt über den System-Workspace verlinkt. Bei entsprechender Berechtigung öffnet ein lokaler Name die jeweilige Anwendung und ein Remote-Name den Stack, der sie gemeldet hat.

Klappen Sie **Resource distribution** auf, um die sechs höchsten CPU- oder Speicherwerte in der Auswahl zu vergleichen. Ab Console 0.4.13 teilen sich Titel und Chevron-Symbol ein gemeinsames Bedienelement. Tastaturnutzer können es mit Tab fokussieren und mit Enter oder der Leertaste umschalten. Die Skala richtet sich nach dem höchsten Messwert. Die CPU-Auslastung kann 100 % überschreiten, wenn mehrere Kerne genutzt werden. Eine fehlgeschlagene Aktualisierung benennt die Quelle und behält die zuletzt verfügbaren Messwerte bei. Vor dem ersten erfolgreichen Inventar-Lesevorgang zeigt die Konsole den Fehler an und bietet **Retry** an. Das periodische Polling pausiert in einem ausgeblendeten Tab.

### App-Liste & -Details {#apps-list--detail}

Öffnen Sie **Applications** in einem Projekt. Jede Zeile identifiziert ein Deployment sowie dessen Stack, Prozessstatus, beobachteten Health-Zustand, Instanzen, PID, Uptime, CPU und Speicher. Suchen Sie nach dem Anwendungs- oder Stack-Namen oder filtern Sie nach dem Prozessstatus. Durch das Zurücksetzen dieser Filter wird das Inventar innerhalb des ausgewählten Stacks wiederhergestellt.

Für eine lokale Anwendung zeigt **Overview** ihre Prozessmesswerte und Health-Checks an. **Logs** zeigt ihre Protokolleinträge und Level-Filter an. **Metrics** lädt beim Öffnen den Verlauf. Operatoren mit den entsprechenden Berechtigungen können eine gestoppte Anwendung starten, eine laufende neu starten oder stoppen oder die Beobachtungen aktualisieren. Jede Zeile validiert ihr qualifiziertes Anwendungs-Handle und hält eine synchrone In-Flight-Sperre pro Handle, sodass gleichzeitige Klicks auf einen Prozess keine doppelten Befehle auslösen können, während andere Zeilen reaktionsfähig bleiben; Fehler bleiben auf dieses Projekt, diesen Stack und dieses Handle begrenzt. Läuft ein Befehl in ein Timeout oder geht seine RPC-Bestätigung verloren, rät die Konsole dazu, den Prozess vor einem erneuten Versuch zu prüfen, und aktualisiert das Inventar, anstatt einen Fehlschlag als gesichert zu melden. Remote-Lebenszyklusaktionen gehören zum Ziel-Stack.

### Stacks {#stacks}

**Stacks** zeigt Karten für den aktuellen Bereich an, einschließlich Runtime-Status, aktiver und konfigurierter Anwendungen sowie der Node-Anzahl.

Öffnen Sie einen Stack, um seine Runtime zu inspizieren. Die Zusammenfassung zeigt die Bereitschaft, die Abdeckung (einschließlich `X/Y nodes observed`, wenn das Anwendungsinventar unvollständig ist), den Replikationszustand (wobei `Check replication on N node(s)` markiert wird, wenn ein Node einen Schweregrad oder einen letzten Fehler meldet, selbst bei aktueller Warteschlange) sowie alle beobachteten Fehler oder Aufbewahrungsprobleme (`Not ready`). **Runtime** listet Anwendungen und Infrastruktur zusammen mit einem Umschalter **Process details** auf, der die Spalten für PID, Uptime und Einzelinstanz bis zur Anforderung eingeklappt hält. **Releases & history** lädt Startnachweise und aufgezeichnete Ergebnisse erst beim Öffnen nach und fragt den Release-Status nur ab, solange dieser aktiv ist. **Configuration** zeigt die Deklaration und die Infrastruktur-Richtlinie an. Für einen Operator mit zulässiger Änderungsberechtigung heißt dieser Tab **Configuration & actions**. Start, Deployment und Stop nutzen die regulären Prüf- und Autorisierungspfade.

Ein Stack mit einem bestätigten signierten Stopp bietet Operatoren **Resume installed apps** an. Die Detailseite zeigt den Beleg jedes Ziels, die bestätigten Anwendungen und den Fehlergrund an. Nach einer teilweisen Wiederherstellung oder einem älteren Beleg öffnet **Review new stop…** das Inventar für eine erneute Prüfung. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).

**Diagnose** auf einer Stack-Karte oder deren Detailseite öffnet einen On-Demand-Bereitschaftsbericht. Er ist vom Startvorgang getrennt: Er stellt niemals Dienste bereit, startet keine Apps, führt keine Container-Health-Befehle aus und wendet keine Migrationen an. Die Fortschrittsanzeige erscheint sofort; Ergebnisse enthalten einen Beobachtungszeitpunkt, einzelne Begründungen und nächste Aktionen. **Needs attention** blendet verifizierte Prüfungen aus. Eine fehlgeschlagene Aktualisierung behält den vorherigen Bericht bei und markiert ihn als veraltet.

Der Bericht unterscheidet zwischen **Verified**, **Planned change**, **Blocked** und **Not verified**. Ein fehlender PostgreSQL-Container kann eine geplante Erstellung sein; ein Name, der einem anderen Stack gehört, oder ein belegter Port ist ein Blocker. Fehlende Images erfordern einen Pull; fehlende benannte Volumes starten leer. Fehlende Bind-Mounts blockieren den Start, anstatt als nutzbares leeres Konfigurationsverzeichnis behandelt zu werden.

Die schreibgeschützte Diagnose verwendet gespeicherte Bootstrap-Deklarationen und die aktuelle statische App-Konfiguration. Fehlende oder geänderte Deklarationen bleiben unverifiziert. Administratoren können **Refresh declarations…** verwenden, wodurch vertrauenswürdiger Projektcode explizit in isolierten Prozessen importiert wird, und anschließend die Diagnose wiederholen. Dies ist eine von der Einsicht in den Bericht unabhängige Berechtigung.

Die erste Implementierung prüft lokale Docker-Voraussetzungen. Bei Remote-Stacks validiert sie Konfiguration und Platzierung, lässt aber die Voraussetzungen auf dem Ziel-Host ausdrücklich unverifiziert; sie verwendet niemals das Docker dieser Workstation als Nachweis für einen Remote-Node. Nutzen Sie die Node-Diagnose und `omnitron infra inspect project/stack` für die ergänzenden RPC- und Host-Service-Nachweise. Datenbank-Zugangsdaten, Schema, Migrationen und ein erfolgreicher Anwendungsstart liegen außerhalb dieser Prüfung.

Stack- und Anwendungsverhältnisse bedeuten **laufende / konfigurierte Stacks** bzw. **aktive / konfigurierte Deployments**. Ein Projekt mit einem laufenden Remote-Stack und einem gestoppten lokalen Stack zeigt `1/2 stacks`, und sechs in beiden Stacks deklarierte Apps zeigen `6/12 apps`. Wird nur der lokale Stack ausgewählt, ergibt sich `0/1` und `0/6`. Fußzeile und Dashboard lesen Stacks und Apps aus derselben Inventarantwort; verspätete Antworten können nicht die Zähler eines anderen Workspace überschreiben. Fehlgeschlagene Beobachtungen behalten ihre Zählwerte mit einer Veraltet-Markierung bei. Das Workspace-Menü zeigt die Gesamtzahl konfigurierter Stacks für inaktive Projekte an, anstatt einen unbeobachteten Status als Live-Status darzustellen.

Die Release-Karte eines lokalen Stacks kennzeichnet ihre dauerhafte Auswahl als **Release for next start**. Öffnen Sie **Deploy release…**, um ein Release zu prüfen. **Prepare release** überprüft dessen Dateien vor einem Wartungsfenster. Wenn die Deklarationen des Kandidaten fehlen oder veraltet sind, kann ein Administrator **Update declarations…** für dieses Release und diesen Stack wählen. Der Dialog prüft die Zulassung nach der Erfassung erneut. **Inspect stack** öffnet das Ziel, wenn dessen aktuelle Prozesse gestoppt werden müssen. Nach einem bestätigten Stopp startet **Deploy** den ausgewählten Code. **Use working tree…** erscheint bei gestoppten lokalen Stacks, die Quellcode-Starts erlauben. Es startet den Stack aus seinem registrierten Verzeichnis und ändert die Auswahl für künftige Neustarts.

Aktivieren Sie unter **Review stop…** die Option **Keep infrastructure**, um nur die Anwendungen zu stoppen. Die Bestätigung ändert sich zu **Stop applications**, und das Inventar kennzeichnet beibehaltene Ressourcen als **Containers kept**. Ist die Option deaktiviert, entfernt **Stop stack** die aufgelisteten **Containers to remove**, nachdem die Anwendungen beendet wurden. Ein Wechsel des Modus verwirft die vorherige Prüfung und holt einen neuen Digest ein; die Bestätigung bleibt deaktiviert, solange die Ersatzprüfung lädt, unvollständig ist oder vom Controller nicht unterstützt wird. Ein Betrachter (Viewer) kann dasselbe Inventar einsehen, aber keinen der beiden Stopps ausführen. Beibehaltene Container bleiben in der Runtime-Diagnose sichtbar, selbst wenn der Anwendungsstatus **Stopped** lautet. Keiner der beiden Modi löscht das ausgewählte Release, und beide deaktivieren die automatische Wiederaufnahme von Anwendungen bis zu einem expliziten Start.

Die ausgewählte ID stellt die Startabsicht dar. Der aktuelle Anwendungszustand (Health) und etwaige Release-Nachweise vom Owner beschreiben die tatsächliche Ausführung. Ein Übertragungsdatensatz oder eine ausgewählte ID allein können nicht belegen, dass jeder laufende Prozess dieses Release geladen hat. Siehe [Einen lokalen Stack anheften](./releases.md#pin-a-local-stack) für die Grenzen von CLI und Datenwiederherstellung.

### Logs {#logs}

Die globale Ansicht umfasst lokale und replizierte Anwendungslogs. Wählen Sie ein exaktes
Anwendungs-Handle und optional einen registrierten Remote-Node aus. Standardmäßig bleibt
das Log des Daemons ausgewählt; durch Auswahl von **Alle Apps** wird dieser Anwendungsfilter entfernt.

**Nodes → Diagnose → Auf diesem Node aktiv → Logs** übernimmt sowohl die Anwendung
als auch den Registry-Node in `/logs?app=…&node=…`. Dies funktioniert auch für Anwendungen, deren
Produktionsprojekt nicht auf dem lokalen Rechner registriert ist. Dieselbe Diagnose
zeigt das Health-Urteil und einzelne Prüfungen jeder Anwendung getrennt von ihrem
Prozessstatus an: Ein online befindlicher Prozess kann dennoch eine fehlerhafte Mail-Warteschlange haben.

Die Diagnose meldet RPC-Transport, Authentifizierung, Heartbeat-Aktualität und Wiederholungszeiten getrennt von Replikationsrückstand und Bestätigungen. Lesefehler behalten ihre Ursache bei, statt als leere Warteschlange oder ungeprüfter Node zu erscheinen. Historische Reparaturen zeigen getrennte Zähler für verifizierte bzw. wiederhergestellte Einträge; ein unlesbares Abgleichsjournal bleibt eine Warnung. Dieselbe Interpretation steht über `omnitron node check <id>` zur Verfügung; siehe [Betriebsdiagnose](./diagnostics.md#rpc-connection-and-replication).

Die Diagnose trennt den Replikationskanal vom optionalen Telemetrie-Relay.
Jeder aktualisierte Node stellt seine Relay-Beobachtung bereit: Ein Controller kann einen lokalen
Datenbank-Aggregator melden; ein Worker meldet explizit **nicht zutreffend** und verweist auf die
dauerhafte Replikation. Ein fehlender Endpunkt auf einem älteren Backend bleibt **nicht verfügbar**,
ebenso wie Authentifizierungs- und Verbindungsfehler. CLI und Console interpretieren denselben
Vertrag; fehlende Daten werden niemals als erfundener fehlerfreier oder verlustfreier Messwert dargestellt.

Der Live-Modus fragt `OmnitronLogs.streamLogs` per Polling ab; Zeitbereiche und ältere Seiten verwenden
`queryLogs`. Beide wenden dieselben Filter für Node, Anwendung, Level und Label an.
Die Verlaufspaginierung friert sowohl die `from`- als auch die `to`-Grenze ein und liest die Grenz-Zeile
auf jeder Seite erneut ein; verschiebt sich der Verlauf unter dem Cursor, fordert die Console Sie
zum Aktualisieren auf, anstatt Einträge zu überspringen oder zu duplizieren. Das Zurücksetzen der Filter
behält die ausgewählten URL-Parameter für Projekt und Stack bei. Anwendungs-, Node- und Nachrichtensuche bleiben sichtbar. **Filter** blendet Labels,
Levels, Zeitbereiche und den kopierbaren CLI-Befehl ein; der zugehörige Zähler zeigt aktive erweiterte
Filtergruppen auch im eingeklappten Zustand an. Das Einklappen dieses Bereichs setzt die Abfrage nicht zurück.
Nachrichten belegen auf schmalen Bildschirmen eine eigene Zeile und lassen sich mit Enter, Leertaste oder
Zeigegerät erweitern, einschließlich Einträgen ohne strukturierte Metadaten. Text- und Schweregradfarben
folgen dem aktiven hellen oder dunklen Design.
Die Suche gleicht wörtlichen Nachrichtentext in gespeicherten Datensätzen ab. Der Level-Filter gleicht jedes ausgewählte Level in Live- und Verlaufsansichten exakt ab. Wählen Sie `unknown`, um Nachrichten zu finden, deren Quelle keinen erkennbaren Schweregrad geliefert hat. Verwenden Sie für dieselbe Auswahl auf einem Remote-Node `omnitron logs <app> --node <node> --level unknown`. Ein abgestufter CLI-Filter wie `--level warn` schließt auch höhere Schweregrade ein. Erweitern Sie eine Zeile, um ihren Quell-Node und strukturierte Metadaten zu prüfen.

Die Kopierfunktion stellt `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
für den ausgewählten Anwendungs-/Node-Bereich bereit. Such-, Level- und Zeitfilter sind
in diesem Basisbefehl nicht enthalten; `--grep` in der CLI ist ein regulärer Ausdruck.

### Metriken {#metrics}

**Metriken** nutzt Prism-Diagramme für CPU und Resident Memory mit Zeitfenstern von 5 Minuten,
15 Minuten und 1 Stunde. Die Intervalle entsprechen 10-Sekunden-, 30-Sekunden- bzw. 1-Minuten-Durchschnittswerten.
Zeitbeschriftungen verwenden die lokale Zeitzone des Browsers; Byte-Werte
nutzen binäre Einheiten (KiB, MiB, GiB). Die CPU-Auslastung ist nicht auf 100 % gedeckelt.

Im System-Workspace fassen die Karten die Prozesse des Controllers zusammen. In einem Projekt zählen sie die Anwendungen in den ausgewählten Stacks und verwenden dabei denselben Bestand wie **Anwendungen**. Verläufe bewahren die Identität von Metrik, Anwendung und
meldendem Node. Remote-Stack-Aliase werden über Stack-Deployments
und die Node-Registry aufgelöst; ein übereinstimmender Anwendungsname auf einem anderen Rechner wird nicht
einbezogen. Anwendungssummen sind der Standard; Kindprozess-Linien sind optional zuschaltbar und
dürfen nicht zu den Summen des übergeordneten Prozesses addiert werden.

- Wählen Sie einen Datenreihen-Chip per Zeigegerät oder Tastatur aus, um ihn ein- oder auszublenden.
- **Daten** öffnet eine per Tastatur scrollbare Tabelle mit dem neuesten Wert, Mittelwert, Spitzenwert, der
  Anzahl der Messpunkte und dem Zeitpunkt des letzten Messpunkts. Mittelwert und Spitzenwert beschreiben zurückgegebene Intervalle, keine rohen
  Extremwerte auf Ereignisebene.
- Fehlende Intervalle unterbrechen die Linie. Ein leeres Zeitfenster und eine fehlgeschlagene Abfrage haben unterschiedliche
  Zustände; fehlgeschlagene Aktualisierungen behalten das vorherige Diagramm mit einer sichtbaren Warnung bei.
- **Live** steuert das 10-Sekunden-Polling. Eine manuelle Aktualisierung bleibt verfügbar. Ein Wechsel von
  Bereich oder Zeitfenster lädt diese Auswahl einmalig, selbst wenn Live pausiert ist.
- Die Log-Erfassung erfolgt ausdrücklich Daemon-weit. Das optionale Panel **Log-Speicher** zeigt
  kumulative Zähler für alle Projekte, unabhängig vom ausgewählten Zeitfenster.
  Sein Speicher-Scan läuft nur im aufgeklappten Zustand, automatisch höchstens einmal pro Minute.

Verwenden Sie den [Dashboard-Builder](#dashboard-builder) in einem der beiden Workspaces, um Panels zusammenzustellen.
Seine CPU- und Speicherdiagramme greifen auf dieselben aufbewahrten Beobachtungen zurück wie die Seite **Metriken** des Projekts.

### Topologie {#topology}

Die Aktion **Workspace** öffnet den [Ziel-Editor](./topology.md): versionierte Entwürfe,
Platzierungsvalidierung, Verbindungsnachweise und geprüfte Abnahme. Abgenommene Ziele
sind von der Deployment- und Neustartkonfiguration getrennt; Runtime-Migrationen werden
vom Editor nicht ausgeführt.

`/topology` ist ein Deployment-Diagramm, das aus `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` und `OmnitronInfra.listContainers` erstellt wird. Es zeigt die
Rechner, Anwendungen, bereitgestellten Dienste und das Gateway des ausgewählten Stacks.
Kanten stellen deklarierte Dienst-Zuständigkeiten bzw. -Abhängigkeiten dar, keinen beobachteten
Netzwerkverkehr. Ein unvollständiger Lesevorgang wird ausdrücklich gekennzeichnet.

Der Graph öffnet sich in einem gut lesbaren Maßstab (100 %, wenn eine Karte hineinpasst), anstatt
jedes Deployment in das Fenster zu verkleinern. Kompakte Prism-Karten zeigen Name,
Zustand und zentrale Messwerte; Prozesslisten, Image-Bezeichner und die vollständige Konfiguration
bleiben im Inspektor. Abhängigkeitsgraphen nutzen Consumer-/Provider-Spuren mit einem klaren Routing-Korridor;
auf schmalen Bildschirmen werden sie einspaltig dargestellt. Graphen ohne Abhängigkeitsnachweise
verwenden ein kompaktes Raster. Der Verbindungs-Inspektor erläutert den Nachweis für jede Verknüpfung.

Die Symbolleiste bietet Node-Suche, Graph- und Listenansichten, Zoom, Platzierungssperre,
Vollbild und Aktualisierung. **Graph einpassen** zeigt jeden Node. Klicken Sie auf die Prozentangabe, um
zu einem gut lesbaren Maßstab zurückzukehren. Ziehen Sie die Zeichenfläche zum Verschieben, nutzen Sie die Pinch-Geste zum Zoomen oder halten Sie
Strg/Command beim Scrollen gedrückt, um zu zoomen. Wenn die Zeichenfläche den Fokus hat, verschieben die Pfeiltasten die Ansicht,
`+` und `-` zoomen, `0` passt den Graph ein und `1` stellt eine gut lesbare Ansicht wieder her.
Die Minimap besitzt einen inneren Rand um ihren Viewport und erscheint, wenn die Zeichenfläche
ausreichend Platz bietet, auch bei geöffnetem Inspektor.

Ziehen Sie eine Karte, um sie neu zu positionieren. Eine fokussierte Karte bewegt sich mit den Pfeiltasten. Halten Sie
die Umschalttaste gedrückt, um sie weiter zu bewegen. **Node-Positionen sperren** verhindert versehentliches Verschieben.
Platzierungen bleiben über Polling und Neuladen hinweg in diesem Browser für das ausgewählte
Projekt und den ausgewählten Stack erhalten. **Nodes anordnen** löscht diese Platzierungen und stellt das
responsive Layout wieder her. Das Suchen oder Auswählen eines Nodes bringt ihn in einem gut
lesbaren Maßstab in den sichtbaren Bereich. Das Verschieben einer Karte ändert nur ihre Position auf der Zeichenfläche.

Deklarierte Links verwenden eigene Ports und werden um dazwischenliegende Karten herumgeführt. Gemeinsame
Abhängigkeiten nutzen getrennte Bahnen. Verbindungen zwischen Karten in derselben Spalte
nutzen den freien Raum daneben. Breite Zeichenflächen ordnen Deployment-Gruppen nebeneinander an.
Schmale Bildschirme stellen eine Spalte dar. Wählen Sie einen Node aus, um seine unmittelbaren Links hervorzuheben, oder wählen Sie **Links fokussieren**,
um sie zu isolieren. Öffnen Sie **Verbindungen**, um die aufgezeichneten Nachweise einzusehen. Falls eine Karte
einen Pfad blockiert, bleibt ihre Beziehung in dieser Liste verfügbar.

Das Auswählen eines Nodes öffnet einen Inspektor neben dem Graph auf breiten Fenstern und ein modales
Sheet auf schmalen Fenstern. Prism-Tabs bieten die verfügbaren Ansichten für Übersicht, Verbindungen, Konfiguration, Metriken
und Logs. Der CPU-/Speicherverlauf für lokale Apps stammt vom Metrik-Dienst und nicht
aus Messwerten, die beim Öffnen des Drawers erfunden wurden. Messwerte aktualisieren sich per Polling; ein Wechsel des
Bereichs hebt die alte Auswahl auf. Eine unbekannte Host-Kapazität wird nicht als Gauge gerendert.
Lokale Lifecycle-Steuerelemente folgen den Console-Berechtigungen; Remote-Anwendungen werden weiterhin
über ihren besitzenden Stack verwaltet.

### Container {#containers}

`/containers` im Omnitron-Workspace zeigt den Docker-Bestand dieses Controllers,
einschließlich Control-Plane- und nicht zugewiesener Container. In einem Projekt
zeigt **Alle Stacks** lokale Container im Besitz dieses Projekts und verlinkt auf dessen
Remote-Stacks. Eine lokale Stack-Auswahl grenzt die Tabelle auf seine registrierten
Eigentümer-Labels ein. **Lokal gesamt** zählt die Zeilen in diesem Bereich.

Die Auswahl eines Remote- oder Cluster-Stacks zeigt schreibgeschützte Infrastruktur gruppiert nach
Node, mit denselben Beobachtungen wie auf der Stack-Detailseite. Jede verfügbare Zeile
zeigt den Dienst und Container mit seinen gemeldeten Ports, Lifecycle, Health und
Setup. Ein Node kann einen leeren Bestand melden. Ein nicht verfügbarer Bestand zeigt seine
Abdeckung und jeden gemeldeten Grund. Klappen Sie **Konfigurierte Dienste** auf, um
Deklarationen zu prüfen, deren Runtime-Zustand noch nicht beobachtet wurde.

Ein direkter Aufruf lädt fehlende Stack-Standorte über den gemeinsamen Projekt-Store nach.
Unbekannte Standorte zeigen einen Ladezustand; fehlgeschlagene Lesevorgänge erläutern den Fehler und bieten
„Erneut versuchen“ an. Die Seite behandelt nicht verfügbare Stack-Metadaten niemals als Beleg dafür, dass keine Remote-Stacks
existieren. Die Statusleiste steuert die fortlaufende Aktualisierung, und gleichzeitige Leser teilen sich
eine Anfrage.

Der Bestand zeigt beobachteten Status, Image, Health, veröffentlichte Ports und Bereich.
**Nicht gemeldet** belegt keinen fehlerfreien Zustand. Prüfen Sie Logs direkt aus einer Zeile heraus. Starten, Stoppen,
Entfernen und das Laden von Logs zeigen den Fortschritt am betroffenen Container an und verhindern
gleichzeitige doppelte Aktionen. Nach einer Lifecycle-Anfrage aktualisiert die Console den
beobachteten Bestand, bevor eine weitere Aktion aktiviert wird. Ein Timeout oder ein getrenntes RPC
bedeutet, dass die Bestätigung nicht verfügbar ist: Der Vorgang wurde möglicherweise bereits abgeschlossen.
Die Console zeigt diese Ungewissheit an und wiederholt die Mutation niemals automatisch. Falls
die Aktualisierung ebenfalls fehlschlägt, behält die Tabelle den letzten Bestand mit einem separaten Lesefehler bei;
prüfen Sie den aktuellen Zustand, bevor Sie es erneut versuchen. Andere Fehler behalten ihren
gemeldeten Grund bei. Lifecycle-Aktionen unterliegen weiterhin Rollen und Eigentümerschaft. Ein Hinweis **Schreibgeschützt**
erläutert Cluster- oder Plattformbeschränkungen; fokussieren Sie ihn, um den Grund einzusehen.

### Deployments {#deployments}

Öffnen Sie **Deployments** im System-Workspace, um Transfers und aufgezeichnete Starts projektübergreifend zu sehen. Wählen Sie ein Projekt oder einen Stack aus, um die Tabelle einzugrenzen. Ein aufgezeichneter Stack mit bekanntem Eigentümer verlinkt auf den Stack dieses Projekts. Öffnen Sie **Stacks**, um seinen aktuellen Zustand zu prüfen, **Releases**, um einen Build auszuwählen, oder **Audit** für den vollständigen Ereignisverlauf.

Die Standardtabelle zeigt den neuesten aufgezeichneten Start pro Stack, einschließlich
Quelle, Akteur und Release, sofern aufgezeichnet. Sie belegt nicht, was aktuell läuft.
Die separate Legacy-App-Tabelle bewahrt ältere Datensätze, deren angeforderte Versionslabels
und Erfolgsstatus kein Artefakt-Deployment nachgewiesen haben. Ihr alter
Mutationspfad ist sowohl im RPC als auch in der Console deaktiviert; nutzen Sie den Release-/Stack-Workflow
für Deployments oder die Rückkehr zu einem früheren Release.

Transferbeobachtungen folgen dem ausgewählten Projekt und Stack, einschließlich importierter
Konfigurationen. Jede Zeile zeigt Node, App, letzte Phase und Diagnosemeldung.
**Transferdetails** legt die Vorgangs-ID, die Beobachtungszeit und eine etwaige Release-ID offen.
Eine veraltete oder unterbrochene Beobachtung zeigt an, dass der Abschluss unbekannt ist.
Frühere Controller können nicht zugeordnete Beobachtungen zurückgeben, die über eine separate
aufklappbare Liste verfügen. Die Seite fragt nur die Ansichten ab, die für den aktuellen Benutzer zulässig sind.
Die CLI stellt dieselben Beobachtungen über `omnitron stack progress` bereit.

### Alerts {#alerts}

Öffnen Sie **Alerts** in der globalen Navigation, um Alerts über alle Workspaces hinweg anzuzeigen.
Wenn die Statusleiste die Anzahl ausgelöster Alerts anzeigt, wählen Sie sie aus, um direkt zu **Aktive Alerts** unter `/alerts#firing` zu wechseln. Dies funktioniert auch aus einem Projekt-Workspace heraus. Der Link in der Statusleiste erfordert die Berechtigung zum Lesen der Alert-Zusammenfassung, der aktiven Alerts und der Regeln.

Desktop- und Tonbenachrichtigungen nutzen die Leseberechtigung für aktive Alerts. Der erste erfolgreiche Lesevorgang erfasst, welche Alerts bereits ausgelöst sind. Nachfolgende Alerts mit dem unter **Einstellungen** ausgewählten Schweregrad oder höher können Sie auf jeder Seite benachrichtigen – auch in einem Hintergrund-Tab. Durch Entziehen des Zugriffs oder Abmelden werden ausstehende Lesevorgänge verworfen. Eine neu autorisierte Session beginnt mit ihrer eigenen Liste aktiver Alerts.

Die Liste aktiver Alerts zeigt bis zu 100 der zuletzt ausgelösten Alerts mit Schweregrad, Meldung und Auslösezeitpunkt an. Ein bestätigter Alert bleibt in der Liste, bis er behoben ist. Falls die Alerts vor dem Öffnen des Links behoben wurden, zeigt der Abschnitt an, dass keine aktiven Alerts vorliegen. Das Bestätigen eines Alerts und das Bearbeiten seiner Regel erfordern jeweils die entsprechende Berechtigung.

### Pipelines {#pipelines}

Öffnen Sie **Pipelines**, um Definitionen zu bearbeiten, und **Runs**, um die Schritte eines aufgezeichneten Durchlaufs zu untersuchen. Seit Version 0.4.13 filtert der ausgewählte Workspace Definitionen nach ihren aktuellen Zielen und Durchläufe nach den bei der Zulassung gespeicherten Zielen. Eine Definition mit Zielen in mehreren Stacks erscheint in jedem passenden Workspace. Ein Legacy-Beleg mit nur einem Projekt erscheint unter **Alle Stacks** für dieses Projekt. Verwenden Sie bei einem unterbrochenen Durchlauf **Remote-Belege prüfen**, um das Ziel zu überprüfen, oder **Verbleibende Schritte fortsetzen**, um die geprüfte Arbeit wiederaufzunehmen.

### Traces {#traces}

`/traces` — Viewer für verteilte Traces. Trace-Liste mit Filtern,
Einzel-Trace-Wasserfallansicht und Service-Map-Ansicht. Basierend auf
`OmnitronTraces`.

### Nodes {#nodes}

`/nodes` — Flotten-Node-Inventar. Pro Node:
- Status, Hostname, Zeitstempel der letzten Sichtung.
- Uptime-Leiste (90 Tage mit grünen/gelben/roten Segmenten — basierend auf
  `getUptimeBar`).
- Der Zeitstempel des zuletzt aufgezeichneten Health-Checks wird zusammen mit dem Node-Status aktualisiert, unabhängig von der langsameren historischen Aggregation. Bei einem nicht verfügbaren Verlaufs-Lesevorgang bleibt der letzte Nachweis erhalten und es wird eine Warnung angezeigt.
- SSH-Konnektivitätstest.
- Aktionen pro Node: Drain, Entfernen, Bearbeiten.
- Das Bearbeiten von Host, SSH-Port, Benutzer oder Authentifizierungsmethode eines Nodes löscht jeden eingegebenen SSH-Zugangsdatenentwurf und blockiert **Speichern**, bis explizit ein aufgeführter Schlüssel oder ein Passwort für das neue Ziel ausgewählt wird; erkannte Schlüssel werden niemals automatisch ausgewählt. Beim Umbenennen eines Nodes bleiben die gespeicherten Zugangsdaten erhalten. Das Ersetzen eines verschlüsselten Schlüssels erfordert entweder eine neue Passphrase oder das explizite Aktivieren der Option zum Entfernen der gespeicherten Passphrase. Geht der Zugriff auf die Schlüsselerkennung verloren, werden nur die Schlüssel- und Passphrase-Felder geleert.
- **Diagnose** meldet die Cluster-Teilnahme sowie die von diesem Backend angekündigten Empfänger-Operationen. Fehlende Teilnahmenachweise eines älteren Daemons werden als unbekannt angezeigt.

Unter **Nodes → Verwaltete Backend-Updates** wählt ein Administrator das Build und
die Server-Reihenfolge aus. **Aus Controller-Katalog bereitstellen** verteilt eine passende versiegelte Runtime
auf jeden Server. Die Vorbereitung gibt sofort einen Link zurück und zeigt den Qualifizierungsfortschritt
an. Prüfen Sie für jeden Server den Kandidaten, den Eigentümer und das Rollback-Ziel, bevor Sie
**Geprüften Plan anwenden** auswählen. Betrachter können den Beleg erneut öffnen, um zu sehen, was abgeschlossen wurde und
wo die Ausführung gestoppt ist. Informationen zu Artefakt-Staging, CLI-Befehlen und Wiederherstellung finden Sie unter [Flotten-Übergabe](./backend-handoff.md#upgrade-a-fleet-of-managed-backends).

### Backups {#backups}

Öffnen Sie **Infrastruktur → Backups** (`/backups`, System-Scope), um Backup-Abdeckung,
Archiveinträge und Operationsbelege einzusehen, ohne Änderungen auszuführen. Die
Seite erfordert mindestens eine der Methoden `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` oder `OmnitronBackups.listOperations`. Jeder Tab wird
beim Öffnen unabhängig mit einer manuellen Schaltfläche **Aktualisieren** geladen und blendet vorherige Zeilen aus,
wenn ein Lesevorgang fehlschlägt:

- **Abdeckung** (`getBackupStatus`): Warnungen zu Zulassungspausen oder unbestätigten Operationen,
  konfigurierte Zeitpläne (nächster Lauf, Ergebnis des letzten Durchlaufs, Fehler sowie übersprungene
  und ausgeschlossene Elemente), geplante Ausschlüsse und Abdeckung pro Stack.
- **Archive** (`listBackups`): nach Herkunft, Datenbank, Bucket oder
  Archiv-ID durchsuchbare Tabelle mit UTC-Datum und Größe, die explizit auf nicht aufgezeichnete Legacy-Herkünfte
  und den Object-Body-Scope hinweist.
- **Operationen** (`listOperations`): ausstehende und geprüfte Backup-/Restore-Belege,
  einschließlich Operations-IDs und `Reviewed · outcome still unknown`-Status.

Angezeigte Archiveinträge und Zeitplannamen stammen aus dem Controller-Index; sie
überprüfen weder die Erreichbarkeit des Ziels noch belegen sie die Wiederherstellungsbereitschaft. Verwenden Sie
[`omnitron backup`](./cli.md#backups) für Änderungen und die operative Wiederherstellung.

### Projekte {#projects}

`/projects` — Liste registrierter Projekte. Projekte hinzufügen / scannen / entfernen.
Der Umschalter in der Kopfzeile listet diese Projekte auf.

### System {#system}

Öffnen Sie `/system`, um den Host zu untersuchen, auf dem ein Daemon läuft. Über **Host** wählen Sie den verbundenen Daemon oder einen registrierten Mesh-Node aus, sofern Ihre Rolle Remote-Lesezugriffe erlaubt. Der ausgewählte Node und der Detail-Tab sind in der URL enthalten. Jeder Messwert nennt den meldenden Host, den Erfassungszeitpunkt und die Dauer. **Live** fragt alle fünf Sekunden ab, solange der Tab sichtbar ist. Pausieren Sie die Aktualisierung, um Werte zu vergleichen, oder verwenden Sie **System-Snapshot aktualisieren** für eine einzelne Messung.

In Omnitron 0.4.15 öffnet **Speicher untersuchen** die Hardware-Messwerte, wenn der ausgewählte Host einen Fehler meldet. Auf dem Tab **Speicher** bleiben Hardware-Zustand und Dateisystemkapazität unabhängig voneinander sichtbar. Sie können sehen, wie viele Mirror-Mitglieder synchron sind, selbst wenn ein Dateisystem noch reichlich freien Speicherplatz aufweist. Siehe [Einen beeinträchtigten Mirror diagnostizieren](diagnostics.md#host-storage-health).

Der Controller fragt den ausgewählten Node über das authentifizierte Mesh nach dessen eigenem Snapshot. Beide Seiten müssen diesen Lesezugriff unterstützen. Lehnt ein älterer Node die Mesh-Anmeldeinformationen ab, nennt die Seite den Node und die zu prüfende Berechtigung. Ein Betrachter kann einen Node auswählen. Die Node-Anmeldeinformationen können nur für den eigenen Host antworten.

CPU-Auslastung, zugesicherter Arbeitsspeicher, der am stärksten ausgelastete Mountpunkt und der Netzwerkdurchsatz teilen sich eine kompakte Zusammenfassung. **Übersicht** enthält Host- und Daemon-Uptime, Prozessspeicher, das gemeldete Build sowie eine aufklappbare Auslastung pro Kern. **Speicher** listet alle gemeldeten Mountpunkte nach Auslastung mit ihren verfügbaren Bytes auf. **Netzwerk** listet die gemeldeten externen Schnittstellen mit beiden IP-Familien und der Verbindungsgeschwindigkeit auf. Bei aktualisierten Peers aggregiert die Rate aktive externe Schnittstellen, sobald Messwerte vorliegen. Ältere Peers melden ihren ursprünglichen Netzwerk-Erfassungsbereich.

Ein unvollständiger Snapshot nennt jeden fehlenden Collector und den jeweiligen Grund. Ein nicht erreichbarer Peer behält seine letzte eigene Messung samt einer Warnung bei. Beim Wechseln des Hosts wird der vorherige Messwert gelöscht. Ein Snapshot, der älter als 15 Sekunden ist, wird als veraltet markiert. Eine um mehr als 15 Sekunden vorgehende Remote-Uhr wird gesondert gemeldet. CLI und Agents können denselben Snapshot mit `omnitron --json system --node <id>` abrufen.

### Dashboard-Builder {#dashboard-builder}

Öffnen Sie `/dashboard-builder`, wählen Sie ein Dashboard aus und klicken Sie auf **Layout bearbeiten**. Über **Panel hinzufügen** können Sie Anwendungsanzahlen und Ressourcensummen, gespeicherte CPU- oder Speicherverläufe, Ausfälle und Neustarts, die Controller-Runtime oder ausgelöste Alerts auswählen. Legen Sie Titel, Breite und optional den exakten Anwendungsnamen fest. Ein Anwendungs-Panel folgt dem ausgewählten Projekt und Stack. Controller-Panels geben ihren Scope explizit an.

Verwenden Sie die Optionen eines Panels, um es zu bearbeiten, nach vorne oder hinten zu verschieben oder zu entfernen. Diese Aktionen lassen sich über die Tastatur bedienen. Auf schmalen Bildschirmen ordnen sich die Karten einspaltig an. Die Aktion **Daten** eines Diagramms öffnet die exakt zugrunde liegenden Messwerte. Verlaufsdiagramme verwenden gespeicherte Messpunkte mit ihren ursprünglichen Zeitstempeln. Fehlende Messpunkte hinterlassen Lücken. Eine nicht verfügbare Quelle oder eine fehlende Berechtigung wird auf dem betroffenen Panel angezeigt. Eine fehlgeschlagene Alert-Abfrage kann niemals zu einem Zählerstand von null führen.

Wenn **Live** pausiert ist, führt die Auswahl einer anderen Datenquelle oder eines anderen Verlaufsfensters zu einem einmaligen Lesevorgang. **Aktualisieren** fordert eine weitere Messung an.

**Dashboard-Optionen → Einstellungen** ändert den Namen, das Aktualisierungsintervall und das Verlaufsfenster. **Neues Dashboard** startet ein leeres Board. **Duplizieren** erstellt ein unabhängiges Layout. **Layout exportieren** und **Layout importieren** übertragen versioniertes JSON zwischen Browsern. Importe validieren das Layout und erstellen ein separates Dashboard. Layout-Bearbeitungen werden in diesem Browser gespeichert. Falls der Speicher einen Schreibvorgang ablehnt, exportieren Sie das Session-Layout vor dem Schließen. Das Dokument enthält Panel-Definitionen und Filter. Messwerte und Berechtigungen stammen aus der empfangenden Console.

### Einstellungen {#settings}

`/settings` — aktuelles Konto, Passwort ändern, Systemeinstellungen.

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

Das Access-Token wird in `sessionStorage` unter dem Schlüssel
`omnitron_token` (über Prisms `SessionTokenStorage`) gehalten. Beim Abmelden
wird es gelöscht und `OmnitronAuth.signOut({ sessionId })` aufgerufen. Die Methoden
`signIn`, `validateToken`, `validateSession`, `refreshSession` und `signOut` deklarieren einen anonymen Transportzugriff. Session-IDs bleiben Bearer-Zugangsdaten; eine authentifizierte Abmeldung prüft zusätzlich die Eigentümerschaft.

## RBAC in der UI {#rbac-in-the-ui}

Die Webanwendung nutzt die drei menschlichen Rollen des Daemons (`viewer`, `operator`, `admin`) über `OmnitronAccess.describe()`. Die Antwort wird aus den aktiven RPC-Dekoratoren und Autorisierungsregeln erstellt. Im Browser gibt es keine eigenständig gepflegte Rollenmatrix.

| Oberfläche | Verhalten |
| --- | --- |
| Navigation und geschützte Seiten | Werden nur angezeigt, wenn die zugrunde liegende Lesemethode gewährt ist (`/audit` erfordert sowohl `OmnitronAudit.available` als auch `OmnitronAudit.list`; Projekt-`/pipelines` erfordert `OmnitronPipelines.listWorkspace`; `/backups` erfordert eine beliebige Leseberechtigung für `OmnitronBackups`) |
| Änderungssteuerelemente und Dialoge | Werden ausgeblendet, wenn die entsprechende RPC-Capability fehlt |
| Zugriff | Zeigt die Methodenberechtigungen des aktuellen Kontos an; Steuerelemente für Administratorkonten erfordern eigene Berechtigungen |
| SSH-Workspace | Nur für Administratoren, mit Live-Session- und Eigentümerschaftsprüfungen bei jeder Operation |
| Einstellungen | Einstellungen des aktuellen Kontos/der aktuellen Session sowie Passwortänderungen |

`useAccess()` und `Can` konsumieren typisierte `service.method`-Capabilities; `AccessBoundary` nutzt den Guard-only-Auth-Einstieg von Prism. Eine fehlende oder fehlgeschlagene Verifizierung gewährt keine Rechte. Der Daemon setzt jede Anfrage unabhängig durch. Hinweise zu Einschränkungen und Erweiterungspunkten finden Sie unter [Console-Zugriff](./access.md).

## Echtzeit-Ereignisfluss {#real-time-event-flow}

Die Webanwendung verwendet `OmnitronEvents` für Live-Updates:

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

Die Webanwendung abonniert über einen einzigen `DaemonWsClient`
(`src/netron/ws-client.ts`), der den gemeinsamen Realtime-Store speist.
Die Statusleiste hält während der gesamten authentifizierten Console ein Abonnement aufrecht,
einschließlich beim direkten Einstieg in Access, Files oder Terminal. Seitenabonnements teilen
dieselbe Verbindung; das Verlassen einer Seite trennt die Statusleiste nicht.

**Live** bedeutet, dass sowohl die Authentifizierung als auch das Ereignisabonnement erfolgreich waren.
**Polling** bedeutet, dass Push nicht verfügbar ist und begrenztes Polling Updates liefert.
Beim Freigeben des letzten Consumers wird der Verbindungsstatus sofort zurückgesetzt; eine zuvor
verbundene Seite kann keinen veralteten Live-Indikator zurücklassen. Abmeldungen und widerrufene
Sessions schließen ihre Abonnements. Diese Regeln gelten für jede autorisierte Rolle.

## Build- und Ausführungsmodi {#build--run-modes}

### Dev-Modus {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Der RPC-Client verwendet eine relative `baseUrl`, sodass der Vite-Dev-Server
Anfragen für ihn an den Daemon weiterleitet (siehe `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (Daemon-HTTP) und `/ws` → der Netron-WebSocket-Transport
des Daemons auf `:9802`. Der Daemon muss bereits laufen (`omnitron up`).

Der Dev-Server läuft bewusst auf `9810`, außerhalb des Bereichs `9800`–`9803`.
Früher forderte er `9802` an – den WebSocket-Port des Daemons –, sodass er
nicht starten konnte, während der Daemon lief, mit dem er kommunizieren sollte,
und sein eigener `/ws`-Proxy auf sich selbst zurückverwies. Melden Sie sich mit demselben Konto an, das Sie auch für den
Production-Build verwenden – die Migration `001_initial_schema` legt beim ersten Daemon-Start einen einzelnen
`admin`-Benutzer mit dem Passwort `admin` an, und das
Passwort muss vor einer externen Freigabe über Settings → Security geändert werden. Solange diese Standard-Zugangsdaten aktiv sind, fällt der Start der Console auf Loopback zurück. Ein Master verweigert die öffentliche TCP/HTTP/WebSocket-Registrierung, bis die Anmeldeinformationsprüfung bestätigt, dass die Standard-Zugangsdaten nicht mehr akzeptiert werden; auch bei einer nicht verfügbaren Prüfung wird die Veröffentlichung verweigert.

### Production-Build {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Das kompilierte Bundle landet in `webapp/dist/`. Es wird **nicht** direkt
vom Daemon ausgeliefert – `omnitron webapp start` startet einen
`omnitron-nginx`-Container, der `dist/` einbindet, es auf
`:9800` bereitstellt und `/netron/*` per Reverse-Proxy an den HTTP-Listener
des Daemons (`:9801`) sowie `/ws` an dessen WebSocket-Transport (`:9802`) weiterleitet.

Ein laufender nginx-Container kann dieses Verzeichnis direkt lesen. Für die Validierung,
während die Console Traffic bedient, verwenden Sie den [isolierten Build](#publishing-console-updates)
aus dem Stammverzeichnis des Omni-Repositorys. Das Ausgabeverzeichnis muss neu sein.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktivieren Sie Backend und Frontend gemeinsam, wenn eine Änderung RPC-Dienste hinzufügt.
`OmnitronAccess` und `OmnitronTerminal` werden beim Start des Masters registriert;
das bloße Kopieren von Browser-Assets kann sie nicht aktivieren. Planen Sie den Daemon-Neustart unter Berücksichtigung
überwachter Workloads, verifizieren Sie die neuen Dienste über die CLI und wechseln Sie dann die
ausgelieferten Assets. Halten Sie das vorherige Frontend für einen Rollback bereit.

Erfassen Sie vor dem Neustart den Status jeder Anwendung und den Zustand ihrer Kindprozesse,
nicht nur die aggregierte Anzahl laufender Instanzen. Prüfen Sie, ob native ausführbare Dateien noch vorhanden sind,
ob der installierte Abhängigkeitsgraph die vorgesehene Titan-Instanz auflöst und
ob unveränderliche Runtime-Prüfungen bestanden werden. Langlebige Prozesse können weiterhin fehlerfrei laufen,
selbst nachdem ihre Abhängigkeiten auf dem Datenträger mit einem Neustart inkompatibel geworden sind.

Bewahren Sie das vorherige Backend, Frontend, die Konfiguration, einen konsistenten Datenbank-Snapshot,
Lockfiles und die tatsächlichen Abhängigkeitsartefakte auf. Eine Quellcode-Revision oder ein
Hash-Manifest allein kann eine nicht archivierte, über Entwicklungslinks eingebundene Runtime nicht rekonstruieren.
Ersetzen Sie nicht den alten Integritäts-Hash eines Experiments, um neue Abhängigkeiten zuzulassen;
registrieren Sie eine eigene Fortsetzung und behalten Sie deren bisherige Ergebnisse bei.

Prüfen Sie nach der Aktivierung die effektiven Berechtigungen mit `omnitron access show`,
vergleichen Sie jeden zuvor laufenden Prozess mit der Baseline und kontrollieren Sie neben dem Prozessstatus
auch den Anwendungszustand. Testen Sie die Ansichten für Admin, Operator und Viewer,
den Widerruf von Sitzungen sowie eine unabhängig verifizierte SSH-Verbindung. Vergewissern Sie sich, dass
Änderungen an Vertrauensstellungen und Terminal-Lebenszyklusereignisse im Audit erscheinen. Entfernen Sie temporäre
Testkonten und schließen Sie Test-Shells nach der Verifizierung.

### Webapp öffnen {#open-the-webapp}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron webapp build` | Bundle kompilieren (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Den `omnitron-nginx`-Container starten, der statische Dateien + Gateway bereitstellt (`-f`/`--force` erstellt ihn neu) |
| `omnitron webapp stop` | Den nginx-Container stoppen und entfernen |
| `omnitron webapp status` | Melden, ob der Console-Container läuft / gesund ist |
| `omnitron webapp open` | Die laufende Webapp im Systembrowser öffnen (startet sie zuerst, falls gestoppt) |

Alle Console-Lebenszyklusbefehle unterstützen `--json` mit einem strukturierten Ergebnis und
ohne Fortschrittstexte. Eine fehlgeschlagene Folgeaktion nach erfolgreichem Start wird als
`outcome: "applied"` gemeldet, anstatt zu implizieren, dass die Console wieder gestoppt wurde.
Verwenden Sie `omnitron --json webapp status`, um den beobachteten Container-Zustand zu prüfen;
siehe [CLI-Ausgabe und Lebenszyklus-Ergebnisse](./cli.md#webapp-console-ui).


## Projektumschalter {#project-switcher}

Die Kopfzeile zeigt den durch die aktuelle URL benannten Workspace an. Nutzen Sie das Workspace-Menü, um ein Projekt erneut aufzurufen. Wenn Sie einen Link zu einem anderen Projekt öffnen, gelangen Sie zum Eigentümer der Ressource – auch in einem neuen Tab. Die Zurück-Schaltfläche des Browsers kehrt zur vorherigen Adresse und deren Stack-Filter zurück.

## Leere und nicht verfügbare Daten {#empty--error-states}

Eine abgeschlossene Bestandsabfrage ohne Einträge zeigt einen Leerzustand an. Ein initialer
Lesefehler zeigt den Fehler und eine Aktion zum erneuten Versuch an. Schlägt eine Aktualisierung nach einem
vorherigen Erfolg fehl, kennzeichnen Seiten, die den letzten Messwert beibehalten, diesen als veraltet.
Eine Zugriffsverweigerung leert geschützte Messwerte in der betroffenen Ansicht. Eine verspätete Antwort
aus der vorherigen Ansicht kann sie nicht erneut befüllen. Prüfen Sie den aktuellen Workspace
und die Berechtigung, bevor Sie es erneut versuchen.

## Leistungsmerkmale {#performance-characteristics}

- **Code-Splitting** — jede Seite wird per `React.lazy` geladen.
- **HMR** — Vite + SWC; im Dev-Modus sofort wirksam.
- **Polling + Push** — Seiten fragen den Daemon intervallbasiert ab und
  der gemeinsame `zustand`-Realtime-Store wendet gepushte Ereignisse an; keine
  TanStack/React-Query-Cache-Schicht.
- **WebSocket** für `OmnitronEvents`-Abonnenten — ein
  `DaemonWsClient`-Socket pro Tab.

## Neue Seite hinzufügen {#adding-a-new-page}

1. Legen Sie die Seite unter `src/pages/` ab und registrieren Sie ihre Lazy-Route in `src/routes/index.tsx`.
2. Deklarieren Sie den System- oder Projektbereich der Seite, die erforderlichen RPC-Berechtigungen und die Unterstützung für Stack-Filter in `src/routes/navigation.tsx`. Die Seitenleiste, die Befehlspalette und der Route-Guard lesen dieselbe Definition. Verwenden Sie für Links zu Ressourcen den gemeinsamen Workspace-URL-Builder.
3. Lesen Sie Daten über den typisierten Netron-Dienst in `src/netron/client.ts`. Nutzen Sie den gemeinsamen Bestand für Projektdaten und `usePolledResource` für unabhängig aktualisierte Messwerte.
4. Testen Sie den direkten Aufruf, Workspace-Wechsel und die am geringsten privilegierte Rolle, die die Seite nutzen darf.

## Anti-Patterns {#anti-patterns}

- **Secrets in `localStorage` speichern.** Verwenden Sie dort ausschließlich das Auth-Token;
  für echte Secrets ist `OmnitronSecrets` des Daemons der richtige
  Ort.
- **Polling statt Abonnieren.** Wenn `OmnitronEvents`
  die Änderung bereits aussendet, nutzen Sie dieses Ereignis — das erspart dem Daemon viele
  RPC-Roundtrips.
- **`AuthGuard` umgehen.** Jede geschützte Route sollte
  unterhalb des `<AuthGuard>`-Wrappers liegen; Ad-hoc-Authentifizierungsprüfungen pro Seite
  laufen auseinander.
- **Den Daemon direkt mit `fetch` aufrufen.** Verwenden Sie die typisierten
  Service-Proxys aus `src/netron/client.ts` — sie übermitteln das
  Bearer-Token und bieten Ihnen durchgängige Typen aus den Daemon-DTOs.

## SSH- und Rollenverwaltung {#ssh-and-role-administration}

Der [SSH-Workspace](./terminal.md) bietet unabhängige Terminal-Tabs, geteilte Ansichten, Suche, Einfügeprüfung sowie einen gemeinsamen CLI-/Backend-Lebenszyklus über Xec. Er wird per Lazy-Loading geladen und bleibt nach der ersten Verwendung über Navigationswechsel hinweg eingehängt.

[Access](./access.md) zeigt jeder menschlichen Rolle die Richtlinie des laufenden Daemons an. Administratoren können Konten anlegen, Rollen ändern und Sitzungen widerrufen. Kontoänderungen und die zugehörigen Audit-Zeilen werden gemeinsam festgeschrieben; Abfragen des Kontoverzeichnisses geben niemals Passwort-Hashes oder Secrets für den zweiten Faktor zurück.

## Kompakte Navigation und Scrollen {#compact-navigation-and-scrolling}

Die Seiten der Console nutzen einen einzigen Breadcrumb-Pfad zur Orientierung und Navigation. Eine ausgeblendete Überschrift der ersten Ebene sowie der Titel des Browser-Tabs behalten den Seitennamen für die Barrierefreiheit bei. Übergeordnete Breadcrumbs verwenden Client-seitiges Routing, sodass beim Wechseln zwischen Bereichen eingehängte Workspaces und deren SSH-Sitzungen erhalten bleiben. Seitenaktionen verbleiben neben dem Pfad; Inhaltsüberschriften kennzeichnen weiterhin Karten und Unterabschnitte.

Der aktive Eintrag in der Seitenleiste kennzeichnet den Bereich, zu dem die geöffnete Ressource gehört. Übergeordnete Breadcrumbs verlinken auf Bestandsübersichten, auf die der Operator Leserechte hat. Die Zurück-Schaltfläche des Browsers stellt die verweisende Seite mit ihrem ursprünglichen Workspace und Filter wieder her.

Die Anwendungsoberfläche nutzt den gesamten verfügbaren Viewport. Kopfzeile, Navigation und Statusleiste bleiben im Fenster verankert, während reguläre Seiten im Hauptbereich scrollen. SSH-Bereiche und die Topologie-Zeichenfläche verwalten ihr internes Scrollen eigenständig. Die Statusleiste blendet auf schmalen Bildschirmen schrittweise sekundäre Details aus, behält jedoch Verbindungs- und Anwendungszustand bei. Prism-Theme-Tokens stellen die Farben für Terminal-Hintergrund, Text, Cursor und Auswahl bereit.


### Rückmeldung zu Vorgängen {#feedback-for-operations}

Vom Benutzer ausgelöste Vorgänge geben unmittelbar an der jeweiligen Aktionsstelle Rückmeldung. Der gemeinsame `OperationStatus` der Console zeigt den Vorgangsnamen, den relevanten Kontext sowie die verstrichene Wartezeit an; MUI-Ladebuttons verhindern wiederholtes Absenden. Nach zehn Sekunden weist der Status ausdrücklich darauf hin, dass weiterhin auf eine Bestätigung gewartet wird. Dabei handelt es sich um Warteindikatoren, nicht um Fortschrittsschätzungen. Screenreader erhalten den Vorgangsstatus ohne sekundliche Sprachansagen; Einstellungen für reduzierte Bewegung werden respektiert.

Aufbau und Beenden von SSH-Verbindungen, Öffnen und Speichern von Dateien, Übertragungssteuerungen, Konto- und Rollenänderungen, Stack-Importe, Lesen, Planen und Ändern von Topologien, Speichern von Automatisierungsdefinitionen, Bereinigen von Releases sowie manuelles Aktualisieren von Nodes nutzen diese Rückmeldung. Fehler verbleiben in dem Dialog oder Workspace, in dem der Vorgang angefordert wurde. Mutationen werden nicht automatisch wiederholt. Ein Request-Timeout darf nicht als Nachweis dafür dargestellt werden, dass der entfernte Vorgang fehlgeschlagen ist oder abgebrochen wurde.

Während einer Hintergrundaktualisierung kann die aktuelle autorisierte Ansicht den letzten erfolgreichen Stand beibehalten. Eine explizite Aktualisierung zeigt einen eigenen Wartezustand an. Übertragungen übernehmen den Byte- und Dateifortschritt vom Daemon; ein Upload, der auf seine Veröffentlichung wartet, signalisiert keinen Abschluss, nur weil alle Bytes übertragen wurden.

Der Designvertrag für jede neue Aktion ist derselbe: unmittelbare Empfangsbestätigung, ein wahrheitsgemäßer Wartezustand, ein bestätigtes Ergebnis oder ein umsetzbarer Fehlerhinweis sowie Details auf Abruf. Platzieren Sie die primäre Rückmeldung direkt neben dem auslösenden Steuerelement und vermeiden Sie doppelte Banner und Dialoge. Ein unbekannter Abschluss ist ein eigenständiger Zustand – niemals ein Erfolg oder ein erfundener Prozentwert. Tastaturfokus und barrierefreie Statusmeldungen sind fester Bestandteil der Aktion und kein zusätzlicher Interaktionsmodus.

CLI und Agenten müssen dieselben Ergebniskategorien und Diagnose-IDs erhalten wie die Console. Im HTTP-RPC unterscheiden stabile numerische Fehlercodes zwischen verweigertem Zugriff (403), verlorener Identität (401), Konflikten (409) und nicht verfügbarer Autorität (503). Weder ein Lade-Spinner noch eine englischsprachige Fehlermeldung stellt einen Automatisierungsvertrag dar.

### Ein erweitertes Protokollereignis lesen {#reading-an-expanded-log-event}

Ein erweitertes Ereignis setzt die ausgewählte Zeile auf einer gemeinsamen Fläche fort, mit einer schmalen Level-Akzentuierung und ausgerichteten Kontextinformationen, die durch dünne Trennlinien gegliedert sind. Mehrzeilige Meldungen behalten Zeilenumbrüche bei und lange Tokens werden innerhalb des Viewports umgebrochen. In schmalen Fenstern rückt die Meldung unter Zeitstempel, Anwendung und Level, und Metadatenfelder werden gestapelt.

Mit **Enter** oder **Space** auf der Zeile wird das Ereignis erweitert. **Escape** klappt das Ereignis wieder ein und gibt den Fokus an das Aufklappelement zurück. Anwendungsfelder, Ereignis- und Erfassungszeiten, Quell-Stream, Trace und Labels bleiben lesbar, ohne eine JSON-Ansicht zu öffnen. **Raw event** zeigt den vollständigen Originaldatensatz einschließlich Erfassungssequenz und Empfangsmetadaten. **Copy JSON** kopiert diesen Datensatz und meldet Fehler beim Zugriff auf die Zwischenablage mit einem Fallback auf markierbaren Text.

### Tabellen, Filter und Overlays {#tables-filters-and-overlays}

Die gemeinsamen Prism-Komponenten `Table` und `AdminDataTable` kapseln horizontales Scrollen innerhalb von `TableViewport`. Fokussieren Sie einen benannten Tabellenbereich, um mit der Tastatur zu scrollen; Zeilen mit `onRowClick` akzeptieren ebenfalls Enter und Space, ohne verschachtelte Links oder Schaltflächen abzufangen. Die Paginierung bleibt außerhalb der scrollenden Zeilen und ordnet sich neu an, wenn ihr Container schmal ist. `maxHeight` begrenzt die Zeilen, nicht die Paginierung. Die Console weist breiten Betriebstabellen eine lesbare Mindestbreite zu, anstatt deren Spalten in das Fenster zu quetschen.

Das Audit ist eine ausschließlich Administratoren vorbehaltene Historie von Control-Plane-Aktionen über alle Projekte hinweg; der Workspace-Umschalter schränkt sie nicht ein. Filter für Ressource, Aktion und Akteur sind explizit ausgeführt. Jede Zeile zeigt einen kompakten Zeitstempel, Aktion, Ergebnis und Akteur. Erweitern Sie eine Zeile per Klick, Enter oder Space, um genaue Uhrzeit, Ressource, Herkunft und strukturierte Details über denselben Feld-Renderer wie bei Anwendungsprotokollen zu lesen. Escape klappt die Details wieder ein. Lange Bezeichner werden innerhalb der Zeile umgebrochen.

Akteur-Badges wahren die Unterscheidung zwischen **Local client** (`omnitron-local`, CLI oder MCP, die über den privaten Unix-Socket zugelassen wurden), **System** (eigene Aktion des Daemons), **Service** (ein weiterer Control-Plane-Principal) und **User** (ein Console-Konto). Die vollständige gespeicherte Identität bleibt in den Details einsehbar; ein Badge erfindet keinen Benutzernamen und führt keine unterschiedlichen Principals zusammen.

**Load older** friert die sichtbare Seite ein und folgt der ID des letzten Eintrags. Der Server sortiert zeitgleiche Einträge nach ID und vergleicht Zeitstempel direkt in PostgreSQL, sodass die geringere Zeitstempelpräzision von JavaScript keine Datensätze überspringen kann. **Resume** oder **Refresh** kehrt zur neuesten Seite zurück. Ein gelöschter Cursor erfordert eine Aktualisierung; eine nicht verfügbare Historie wird nicht als leere, fehlerfreie Protokollspur dargestellt. Strukturierte Details sind in der Größe begrenzt und Zugangsdaten werden sowohl beim Schreiben als auch beim Lesen geschwärzt, einschließlich verschachtelter Arrays aus älteren Datensätzen. Historische `[object]`-Platzhalter können keine Informationen wiederherstellen, die nie gespeichert wurden.

Die Zugriffsverwaltung nutzt ein kompaktes Menü für Kontoaktionen, eine einklappbare Rollenreferenz sowie eine zurücksetzbare Berechtigungssuche mit explizitem Zustand für fehlende Treffer. Berechtigungen stammen weiterhin vom Daemon; eine visuelle Neuanordnung ändert die Richtlinien nicht.

Formulare und Menüs erben die MUI-Überschreibungen von Prism. Dialoge füllen kleine Viewports mit `100dvh` aus; ihr Inhalt scrollt, während Aktionsschaltflächen erreichbar bleiben. Lange Menübeschriftungen brechen um, Formularpaare werden in kleinen Fenstern gestapelt und sekundäre Kontoaktionen geben beim Schließen den Tastaturfokus an ihren Auslöser zurück. Öffnen Sie einen Bestätigungsdialog, um einen Vorgang zu prüfen; das bloße Öffnen eines Menüs oder Formulars führt ihn nicht aus.

Die Workspace-Auswahl verwendet dasselbe MUI-Menü und die gleichen Prism-Abstände wie Zeilenaktionen, Select-Steuerelemente und Kontextmenüs. Menügruppen besitzen symmetrische Trennlinienabstände, und das Menü scrollt innerhalb des Viewports als ein einzelner Tastaturbereich. Pfeiltasten wechseln zwischen den Einträgen; Home/End springen an die jeweiligen Enden. **Add project** öffnet das bestehende Registrierungsformular und wird nur mit `OmnitronProject.addProject` angeboten; das Öffnen des Formulars registriert noch nichts.

Führen Sie alle Console-Tests mit `pnpm --dir apps/omnitron/webapp test` aus. Dieser Befehl umfasst sowohl `test/webapp` als auch kolokierte `webapp/src`-Tests mit denselben Aliasen wie die Paket-Suite, einschließlich realer Verbindungspunkte von Topologie-Nodes.

Die Console übergibt das gemeinsame `omnitronTheme` aus Prism an `PrismProvider`. Das Theme stellt die hellen und dunklen Oberflächen, die Komponentengeometrie sowie die Interaktionszustände bereit.

## Automatisierungs-Workspace {#automation-workspace}

Administratoren nutzen **Pipelines**, um Task-Abhängigkeiten zu bearbeiten, Ausführungsziele auszuwählen und eine exakte Definition zu prüfen, bevor ein Lauf gestartet wird. Öffnen Sie einen aufgezeichneten Lauf, um dessen Schritte und Ausgaben zu inspizieren. [Pipeline-Ausführung und -Wiederherstellung](./automation.md)

**Flows** verbindet Quellen, Entscheidungen und Ausgaben. Ein Administrator kann ein Beispielereignis testen und die vorgeschlagene Auswirkung prüfen, bevor der Graph im ausgewählten Workspace aktiviert wird. [Einen Event-Flow erstellen](./flows.md)

**Agent Studio** verbindet einen Operator über lokale Subscription-Konnektoren mit einem Team. Im System-Workspace kann ein Interview einen Projekt-Starter empfehlen. In einem Projekt-Workspace gehört die Konversation zu diesem Projekt und kann auf einen einzelnen Stack beschränkt werden. Der Operator prüft den Vorschlag. Dateierstellung und Deployment nutzen die Berechtigungen und Prüfprozesse der jeweiligen Dienste. [Agent Studio ausprobieren](./studio.md#try-agent-studio)

## Watch-Konfiguration {#watch-configuration}

Das erneute Aktivieren des Watch-Modus verwendet die zuletzt akzeptierte Boot- oder Reload-Konfiguration des Daemons, einschließlich einer Konfiguration, die aus einem registrierten Projekt ausgewählt wurde. Dabei wird keine unzusammenhängende Konfiguration aus dem Arbeitsverzeichnis des Aufrufers neu ermittelt. Build-Watcher für registrierte Anwendungen erscheinen im selben Watch-Status wie klassische Datei-Watcher.

Das Lesen von Definitionen, Initial-Builds und Watch-Rebuilds lösen Compiler-Quelllabels und Diagnosen relativ zum Quelleinstiegspunkt auf. Sie hängen nicht vom Arbeitsverzeichnis des Controller-Prozesses ab. Quellcode von Workspace-Paketen wird nach derselben Auflösungsrichtlinie kompiliert; installierte Pakete behalten ihre Runtime-Abhängigkeitsidentität.


## Datei-Workspace {#file-workspace}

[Dateien](./files.md) bietet zwei unabhängige, in Tabs organisierte Node-Speicherorte, versionsgeprüfte Textbearbeitung und dauerhafte Kopiervorgänge über Nodes hinweg. Prism-Tabs und Tabellen-Viewports teilen sich die Console-Shell; CodeMirror wird erst geladen, wenn ein Dokument geöffnet wird. Schmale Fenster behalten beide Bereiche hinter einem A/B-Umschalter bei. Der Standardexport ist `/`, begrenzt durch Administratorautorisierung und das OS-Konto des Daemons; die Node-Konfiguration kann Stammverzeichnisse einschränken, schreibgeschützt schalten oder den Zugriff deaktivieren. Bei Auswahl eines einzelnen Verzeichnisses stehen explizite Modi für Archivdateien sowie Packen und Wiederherstellen zur Verfügung, deren Formate auf den gewählten Nodes geprüft werden. Der Übertragungsfortschritt unterscheidet zwischen Snapshots, Kodierung, Netzwerkbytes, Wiederherstellung und unvollständiger Veröffentlichung; bei fehlgeschlagener Bereinigung bleibt eine eigene Wiederholungsaktion erhalten.


## Gemeinsame API-Verträge {#shared-api-contracts}

Console und CLI teilen sich die von `@omnitron-dev/omnitron/dto/services` exportierten Wire-Verträge. Backup-Abdeckung, Audit-Abfragen, Node-Zustand, Rollout-Fortschritt und Release-Build-Fortschritt sind in der gemeinsamen DTO-Schicht deklariert; die Daemon-Implementierungen nutzen dieselben Definitionen. Bestehende Service-Typexporte bleiben aus Kompatibilitätsgründen verfügbar. Die Typprüfung der Console lädt keine Daemon-, Datenbank- oder Service-Implementierungen, und ein Regressionstest des Compiler-Graphen erzwingt diese Abgrenzung.

## Console-Updates veröffentlichen {#publishing-console-updates}

Aus einem Quellcode-Checkout heraus führt `pnpm --filter @omnitron/console build`
eine Typprüfung durch und erstellt den Build vor der Veröffentlichung in ein
temporäres Verzeichnis. `omnitron webapp build` nutzt denselben Pfad. Dabei lässt
es niemals zu, dass Vite das von nginx ausgelieferte Verzeichnis leert.

Gehashte Assets werden bereitgestellt, bevor das neue HTML atomar ersetzt wird,
während das eingehängte Verzeichnis an Ort und Stelle bleibt. Bestehende URLs
können ihre Bytes nicht ändern. Der Publisher bewahrt mindestens drei
Generationen sowie eine siebentägige Karenzzeit auf; die Bereinigung entfernt
ausschließlich Dateien, die in seinem Publikations-Ledger verzeichnet sind und
deren Bytes unverändert sind. Unbeteiligte Dateien werden niemals gelöscht. Das
Ledger und ein exklusiver Schreib-Lock liegen neben `dist` außerhalb des
Web-Roots. Ein abgebrochener Publisher hinterlässt einen Lock mit seiner PID zur
Überprüfung; vergewissern Sie sich, dass der Prozess beendet wurde, bevor Sie
ihn entfernen.

Der Runtime-Freezer weist ein Paket zurück, das ein `webapp`-Verzeichnis ohne
`webapp/dist/index.html` enthält. Fügen Sie die vollständige vorab gebaute
Console vor dem Einfrieren hinzu; ein bewusst Headless-Paket lässt `webapp`
vollständig weg. Ändern Sie niemals eine versiegelte Runtime, um fehlende
Assets nachzutragen: Bereiten Sie ein vollständiges Artefakt vor, verifizieren
Sie es, aktivieren Sie es dann über den
[Backend-Übergabe-Workflow](./backend-handoff.md) und gleichen Sie den
Console-Container mit `omnitron webapp start` ab.

Nur erfolgreiche Asset-Antworten werden gecacht: inhaltsgehashte URLs sind
unveränderlich; ungehashte Assets erfordern nach einer Stunde eine
Revalidierung. Fehlgeschlagene Antworten, einschließlich fehlender Chunks (404),
verwenden `Cache-Control: no-store`. Dies verhindert, dass eine vorübergehend
fehlende Datei einen Browser nach der Wiederherstellung auf einer
fehlgeschlagenen Route festhält. Browser, die solche Fehler aus älteren
Versionen gecacht haben, erfordern möglicherweise ein Hard-Reload.

Ein geöffneter Tab behält seinen geladenen Build. Console vergleicht seine
Build-ID mithilfe des
[Prism-Update-Monitors](../frontend/prism/components.md#update-notices) mit der
Version in `/console-version.json`. Zwei Hinweise bieten aus unterschiedlichen
Gründen **Neu laden** an.

- **Console-Update verfügbar.** Der Server hat eine andere Build-ID gemeldet.
- **Diese Seite konnte nicht geladen werden.** Eine Ressource konnte nicht
  geladen werden. Prüfen Sie die Verbindung, bevor Sie davon ausgehen, dass ein
  neuer Build verfügbar ist.

Eine fehlgeschlagene Route lässt geöffnete Editoren und Terminals eingehängt.
Speichern Sie Ihren Entwurf und prüfen Sie ausstehende Vorgänge, bevor Sie
**Neu laden** wählen. Der Schutz vor ungesicherten Änderungen des Dateieditors
gilt auch für ein explizites Neuladen. Console aktualisiert die Seite nicht
automatisch und wiederholt keinen Befehl.

Verwenden Sie vom Omni-Quellcode-Stammverzeichnis aus
`pnpm exec xec build-console --out-dir` mit einem neuen Zielverzeichnis, um
einen Kandidaten zu prüfen, zu bündeln und zu stempeln. Um aus einem geprüften
Checkout heraus zu veröffentlichen, führen Sie den folgenden Befehl aus. Er
erstellt den Build erneut und aktualisiert `webapp/dist` dieses Checkouts.

```bash
pnpm exec xec build-console
```

Bewahren Sie den vorherigen geprüften Checkout, den Lock und die Assets für die
Wiederherstellung auf. Ein reines Console-Update startet weder den Daemon noch
Anwendungen oder Experiment-Worker neu. Das Aktualisieren von Backend-Code
bleibt ein separater
[Daemon-Wartungsvorgang](./daemon.md#updating-a-source-runtime).

Console konfiguriert die von Prism verwendete Diagramm-Engine mit
Linien-/Flächen- und Balken-Renderern, Legenden, Tastaturinteraktion,
Symbolleiste, Exporten und Annotationen. Andere Prism-Konsumenten behalten ihre
Standard-Engine bei. Fügen Sie weitere Diagramm-Importe in `src/charts.ts` der
Console hinzu, wenn Sie einen anderen Diagrammtyp einführen. MUI/Emotion-Chunks
bewahren die Initialisierungsreihenfolge des Quellcodes; testen Sie die gebaute
App nach Änderungen an den Chunking-Regeln im Browser und verlassen Sie sich
nicht allein auf einen erfolgreichen Exit-Code des Bundlers.

Die Regressionstest-Suite des Publishers umfasst unterbrochene
HTML-Ersetzungen, Assets bereits geöffneter Tabs, Konflikte bei
unveränderlichen URLs sowie begrenzte Aufbewahrung. Führen Sie sie mit
`pnpm --filter @omnitron-dev/omnitron test:console-publication` aus.

### Historische Abdeckung in der Node-Diagnose {#historical-coverage-in-node-diagnostics}

Die Replikationsanzeige trennt eine gesunde aktuelle Warteschlange von der
Abdeckung aus der Zeit vor dauerhaften Empfangsbestätigungen. Klappen Sie
**Verlauf vor Empfangsbestätigungen · Abdeckung und Lücken** auf, um für jeden
auditierten Quellbereich geprüfte/erwartete Zeilen, vorhandene und
wiederhergestellte Datensätze, Verifizierungszeitpunkt, beibehaltene Präzision
sowie nicht verfügbare frühere Historie einzusehen. Dies nutzt dieselben
Nachweise wie `omnitron node check`; siehe das
[Wiederherstellungsverfahren](./cluster.md#history-before-delivery-receipts).

Wenn eine geprüfte Wiederherstellung eine bekannte Lücke schließt, zeigt der
aufklappbare Bereich die zugehörige Erklärung, den Verifizierungszeitpunkt und
eine separate Nachweisquelle an. Das ursprüngliche Audit bleibt weiterhin
verfügbar; keine ungelöste Warnung wird durch eine erfolgreiche aktuelle
Warteschlangenprüfung gelöscht.


### Live-Log-Tail und vollständiger Verlauf {#live-log-tail-and-complete-history}

Die Anwendungskarte startet mit bis zu 200 Log-Einträgen. Mit einem Cursor fragt
der Live-Tail im Zwei-Sekunden-Intervall ein begrenztes Fenster von bis zu 50
passenden Ereignissen pro Abfrage ab und behält bis zu 2.000 Zeilen im Browser.
Ein gefülltes Fenster wird ausdrücklich markiert: Ein Laststoß kann das
übersteigen, was der Tail anzeigt. Verwenden Sie einen historischen Zeitraum
und Paginierung für den vollständigen gespeicherten Datenbankbestand,
einschließlich verspätet eintreffender Ereignisse mit früheren
Quell-Zeitstempeln. Die Indikatoren für Erfassung/Journal und
Datenbankbestätigung beschreiben die dauerhafte Speicherung unabhängig von
dieser begrenzten Anzeige. Ein gesunder Ingestion-Indikator bedeutet nicht, dass
aktuell jede gespeicherte Zeile auf dem Bildschirm sichtbar ist.


### Releases und aktuelle Deployments {#releases-and-current-deployments}

Die Ansicht **Deployment-Status** unter Releases und Stack-Details kombiniert
das bestehende Projektinventar mit der Deployment-Historie. Sie zeigt für jeden
Stack die tatsächliche Anzahl laufender/konfigurierter Anwendungen sowie die
Erreichbarkeit der Nodes. Das zuletzt protokollierte Deployment wird separat
datiert und verlinkt. Die vom Controller gespeicherte Artefaktanzahl verwendet
den ausgewählten Projektfilter. Das Bauen eines Artefakts startet keinen Stack.

**Verlauf: test** ist eine neutrale historische Kennzeichnung.
**Git: kein Remote-Branch** beschreibt eine Beobachtung der Versionskontrolle
zum Build-Zeitpunkt, kein lokales Deployment. Prozesse, die ihr aktuelles
Release nicht attestieren, zeigen **Aktuelles Release nicht gemeldet**.
Fehlgeschlagene Lesevorgänge und nicht erreichbare Nodes bleiben unbekannt.
Inventaraktualisierungen verwenden den gemeinsamen Workspace-Store wieder; ein
Projektwechsel verwirft verspätete Antworten des alten Workspace.

Verifizierte Start-Quittungen erscheinen getrennt von der Deployment-Historie,
mit Abdeckung pro Node und konkreten Gründen für fehlende oder widersprüchliche
Nachweise. **Installierte Dateien prüfen** startet einen expliziten
schreibgeschützten Vergleich mit aufbewahrten Archiven. Die Aktion zeigt den
Fortschritt an und trennt ihr mit einem Zeitstempel versehenes Ergebnis von der
Start-Identität: Geänderte installierte Dateien, mehrdeutige Basis-Releases und
nicht unterstützte Node-Backends werden nicht zu einem verifizierten laufenden
Release. Übereinstimmende Einstiegspunkte werden als Teilprüfungen
gekennzeichnet, nicht als vollständige Installationsintegrität.

`omnitron release status <project>` verwendet dasselbe Lesemodell; fügen Sie
`--inspect-installed` für denselben On-Demand-Festplattenvergleich hinzu. Siehe
[Releases und Verifizierung](./releases.md#understand-what-is-built-and-what-is-running)
für die Nachweisgrenzen, das JSON-Format und die Exit-Codes.

## Siehe auch {#see-also}

- [CLI](./cli.md) — dieselbe Bedienoberfläche über das Terminal
- [Services-Referenz](./services-reference.md) — jeder RPC, den die Webapp nutzt
- [Architektur](./architecture.md) — wo die Webapp angesiedelt ist
- [Prism](../frontend/prism/index.md) — stellt den `@omnitron-dev/prism/netron`-RPC-Client
  bereit, den die Webapp verwendet, sowie ausgewählte UI-Komponenten (der
  Großteil der UI basiert auf MUI)
- [netron-browser](../frontend/netron/browser.md) — der zugrunde liegende
  Browser-RPC-Transport, auf dem der Netron-Client von Prism aufbaut
