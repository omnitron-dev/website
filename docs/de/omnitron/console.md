---
sidebar_position: 11
id: "de/omnitron/console"
slug: "/de/docs/omnitron/console"
title: "Webkonsole"
description: "Finden Sie die richtige Anwendung, werten Sie Readiness und Metriken gemeinsam aus und vergleichen Sie eine Console-Ansicht mit einer schreibgeschützten CLI-Prüfung."
locale: "de"
canonicalId: "omnitron/console"
canonicalSha256: "1f83bd3986707b61"
---

# Webkonsole {#web-console}

Console hilft Ihnen dabei, zwei verschiedene Fragen zu beantworten. **Ist der Prozess online?**
Prüfen Sie dessen Instanz und Generation. **Kann er Traffic bedienen?** Untersuchen Sie die
Readiness-Checks der Anwendung und deren letzte Beobachtung.

Führen Sie auf einer von Ihnen betriebenen Installation zuerst `omnitron webapp status` aus. Wenn
Console läuft, öffnen Sie die URL aus diesem Bericht und melden Sie sich an. Die Kurzform
`omnitron webapp open` kann zudem eine temporäre Console starten, falls sie angehalten ist.
Verwenden Sie den Status-Befehl für eine schreibgeschützte Prüfung.

Dieser Leitfaden bezieht sich auf [Console 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42/apps/omnitron/webapp).
Console nutzt dieselben Netron-RPC-Services wie die CLI. Der ausgewählte Workspace
und Ihre Berechtigungen bestimmen, welche Daten und Aktionen verfügbar sind.

## Eine Warnung lesen {#read-a-warning}

Die Screenshots verwenden Beispieldaten aus einem Preview-Build von Console.
Vergleichen Sie Stack, Readiness und Metriken. Wählen Sie ein Bild aus, um es in voller Größe zu öffnen.

<ConsoleGuide hydrate="visible" locale="de" />

1. Vergleichen Sie unter **Sample → staging → Overview** die Bereiche **Process** und **Health**
   für `search`. Alle sieben Anwendungen sind online. Eine meldet eine Warnung.
2. Öffnen Sie **search → Overview**. Vier von fünf Checks sind bestanden. Die Index-Warteschlange
   meldet 42 wartende Dokumente, wobei das älteste vor 35 Sekunden eingereiht wurde.
3. Öffnen Sie **Metrics**. Seit dem Prozessstart haben drei Requests einen 5xx-Status
   zurückgegeben. Die Latenz-Kachel deckt 60 Sekunden ab und die Diagramme zeigen fünf
   Minuten. Anhand dieser Gesamtzahl allein lassen sich die Fehler zeitlich nicht einordnen.
4. Nutzen Sie **View logs** in der Anwendungsübersicht, um das Zeitintervall
   rund um die Warnung zu untersuchen. Prüfen Sie, ob sich die Warteschlange
   abbaut, bevor Sie einen Neustart in Betracht ziehen. Die Anzahl allein sagt nicht aus,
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
| **Overview** | Prozessstatus und Readiness sind getrennt. Ein Bericht aus einer anderen Generation kann diesen Start nicht verifizieren. | Lesen Sie zuerst Warnungen und Fehler. Falls der Bericht abgelaufen oder die Aktualisierung fehlgeschlagen ist, prüfen Sie den Zeitstempel, bevor Sie sich auf frühere Ergebnisse verlassen. |
| **Logs** | Der Log-Stream folgt dem lokalen Anwendungs-Handle. Er kann mehrere Starts umfassen. | Vergleichen Sie die Zeitstempel mit dem Start. Verwenden Sie **Pause**, um ein stabiles Zeitfenster zu lesen, und **Refresh logs**, um einmalig neu abzurufen. |
| **Metrics** | Der Gesamtwert gilt für das lokale Handle. Die CPU- und Speicherhistorie erfordert eine separate Berechtigung. | Wählen Sie **History** und dann **Data** für die aktuellen, durchschnittlichen und maximalen Werte. Ein Bindestrich bedeutet, dass kein aktueller Messwert vorliegt. Eine Null bedeutet eine gemessene Null. |

**View logs** verschiebt den Fokus auf den Tab „Logs“. Setzen Sie ein Lesezeichen auf die Anwendungs-URL
mit `?tab=logs` oder `?tab=metrics`. Suchtexte bleiben außerhalb der URL.
Ein Panel-Wechsel stoppt die Hintergrundabfragen des vorherigen Panels.

## Workspace- und Stack-Scope {#workspace-and-stack-scope}

**Omnitron** zeigt den Controller und seine lokalen Prozesse an. **Projects** öffnet die Registry. Wählen Sie ein Projekt aus, um mit dessen Stacks, Anwendungen und Deployments zu arbeiten. Seiten wie **Logs** und **Topology** stehen in beiden Workspaces zur Verfügung und zeigen das jeweils zugehörige Inventar.

Angenommen, die Projekte `reports` und `billing` betreiben beide eine Anwendung namens `api` in einem `dev`-Stack. Öffnen Sie in der System-**Overview** die Zeile `reports/dev/api`. Das Ziel lautet `/projects/reports/apps/dev/api`. Der Header kennzeichnet das Projekt und **Applications** ist in der Seitenleiste aktiv. Bei vorhandenem Inventarzugriff öffnet der übergeordnete Breadcrumb die Anwendungsliste. Ein geteilter Link, ein neuer Tab und ein Neuladen verweisen alle auf dieselbe Anwendung. Mit der Zurück-Schaltfläche des Browsers kehren Sie zu dem Workspace zurück, aus dem Sie gekommen sind.

Wählen Sie **All stacks**, um das vollständige Inventar eines Projekts anzuzeigen. Wählen Sie einen Stack, um die Listen einzugrenzen, zum Beispiel `/projects/reports/apps?stack=dev`. Stack-Details haben eine eigene Adresse, etwa `/projects/reports/stacks/dev`. Ein Release gehört zu seinem Build-Projekt und kann Beobachtungen aus mehreren Stacks aufweisen. Die Auswahl eines Stacks grenzt diese Beobachtungen ein und legt das anfängliche Deployment-Ziel fest.

Das Workspace-Badge zählt die Stacks des Projekts. Der Footer fasst den aktuellen Scope zusammen. Auf schmalen Bildschirmen zeigt der Header nur den Stack-Namen an. Öffnen Sie die Auswahl, um einen langen Namen vollständig zu lesen.

## Einheitliche Platzierung von Aktionen {#consistent-action-placement}

Horizontale Karten- und Zeilensteuerelemente platzieren Entfernungsaktionen am vorderen Rand, mit zusätzlichem
Abstand vor regulären Befehlen. Karten-Footer halten diese regulären Befehle
am hinteren Rand zusammen, und Gruppen brechen auf schmalen Bildschirmen um. Steuerelemente, die nur aus einem Symbol bestehen,
benennen ihre Aktion und Ressource für assistive Technologien.

Überlaufmenüs verwenden die gemeinsame Komponente `RowActions`: reguläre Befehle zuerst,
destruktive Befehle zuletzt hinter einer Trennlinie. Die Tastaturnavigation folgt dieser
Reihenfolge und Escape kehrt zum Auslöser zurück. Bestätigungsdialoge belassen „Abbrechen“
vor der expliziten destruktiven Bestätigung. Das Neuordnen von Steuerelementen entfernt niemals
Rollenprüfungen, Eigentumsbeschränkungen, deaktivierte Zustände oder Bestätigungsschritte.

## Ein einheitliches Tastaturmodell {#one-keyboard-model}

Console verwendet drei Fokusebenen: **Console → Workspace-Bereich → Steuerelement**.
Der sichtbare Fokusring markiert das aktive Steuerelement; die Dateiauswahl ist unabhängig vom
Cursor. Die Befehlspalette nutzt dieselbe autorisierte Navigation wie die Seitenleiste.
Tastaturbefehle lösen die bestehenden Aktionen aus und behalten Berechtigungsprüfungen,
Bestätigungsdialoge sowie deaktivierte Zustände bei.

| Bereich | Tasten | Aktion |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Verfügbare Seite oder Befehl suchen |
| Console | Ctrl/Cmd+/ | Tastaturübersicht öffnen |
| Bereiche | F6 / Shift+F6 | Vorwärts / rückwärts zwischen Navigation, Werkzeugen, Tabellen und Workspaces wechseln |
| Aktuelle Ansicht | `/`, R | Verfügbare Suche fokussieren; aktuelle Ansicht aktualisieren |
| Steuerelemente | Tab / Shift+Tab | Zwischen Steuerelementen wechseln; Pfeiltasten bedienen Tabs und Menüs |
| Tabellen | Up/Down, Home/End, Page Up/Down | Zeilen durchsuchen; Enter öffnet, Space wählt aus, Escape kehrt zum Viewport zurück |
| Dateiliste | Tab / Shift+Tab | Ein Panel bei seiner Dateiliste betreten; A/B wechseln, auch auf schmalen Bildschirmen |
| Dateien | Escape | Zwischen Dateiliste und ihren Steuerelementen wechseln |
| Dateiliste | Shift+Up/Down, Space, Ctrl/Cmd+A | Auswahl erweitern, Datei umschalten, geladene Einträge auswählen |
| Dateien | Enter, Left/Right, Alt+Left/Right | Öffnen, übergeordnetes/ausgewähltes Verzeichnis, Verzeichnisverlauf |
| Dateien | Ctrl/Cmd+L | Aktuellen Pfad bearbeiten |
| Dateien | F2, F4, F5, Delete | Umbenennen, öffnen/bearbeiten, in das andere Panel kopieren, in den Papierkorb verschieben |
| Logs | Home | Zu den neuesten angezeigten Logs springen |
| Topology | 0, 1 | Graph einpassen, lesbare Skalierung wiederherstellen |

Beim Betreten eines Dateipanels per Tab aus der Seitenleiste, per F6 oder durch programmatischen Fokus landet der Fokus auf
dessen Dateiliste, genau wie beim Auswählen einer Zeile mit dem Zeiger. Tab wechselt dann zwischen A und B.
Escape wechselt zu den Panel-Werkzeugen, in denen die gewohnte Tab-Navigation zur Verfügung steht; Escape
kehrt zur Liste zurück. Ein Klick auf ein Eingabefeld oder ein Auswahlfeld behält bewusst dessen
natives Verhalten bei. F6 wechselt zwischen Workspace-Bereichen, ausgenommen verschachtelte Breadcrumbs.
Es verlässt auch die SSH-Eingabe; in einem Editor-Dialog durchläuft es die Tabs, Werkzeuge
und das Dokument dieses Dialogs, niemals jedoch Steuerelemente im Hintergrund. Deren übrige Tastenkombinationen und Texteingaben bleiben bei dieser Oberfläche;
Console fängt weder getippte Befehle noch komponierten Text oder bereits behandelte Tastenereignisse ab.
Dialoge setzen Hintergrundbefehle aus. Ein beibehaltener, ausgeblendeter Files- oder SSH-Workspace
kann keine Tastenkombinationen für eine andere Seite ausführen.

Die Befehlspalette verwendet Prism `CommandPalette`; das gemeinsame Tabellen- und Suchverhalten
stammt aus Prism `TableViewport` und `SearchInput`. Neue Console-Bereiche sollten
diese Primitiven und `data-keyboard-region` für sinnvolle Bereiche nutzen. Bestehende
Such- und Aktualisierungsschaltflächen können `data-console-command` bereitstellen; spezialisierte Workspaces
registrieren Kontextaktionen über `useConsoleActions`, die nur im sichtbaren Zustand aktiviert sind.
Vermeiden Sie es, einen weiteren globalen Keydown-Listener zu installieren. Teilen Sie den Callback jedes Befehls
mit dem zugehörigen Zeiger-Steuerelement und prüfen Sie Berechtigungen an der RPC-Grenze erneut.

## Abhängigkeitsnachweise in der Topologie {#dependency-evidence-in-topology}

Topology kombiniert den gemessenen Prozess-/Container-Status mit konfigurierten Beziehungen.
`OmnitronProject.getTopology` verwendet dieselben Anwendungsdefinitionen, den Infrastruktur-Resolver,
die Umgebungsvariablen-Rangfolge und die Stack-Vault-Referenzen wie der Launch-Builder.
Schreibgeschützte Diagnosen nutzen erfasste Bootstrap-Metadaten und Konfigurationsdateien;
sie importieren niemals Anwendungs-Bootstraps und kompilieren keinen Anwendungsquellcode. Metadaten
bleiben über Backend-Übergaben hinweg erhalten. Ist keine erfasste Deklaration verfügbar,
werden Datei- und Umgebungsabhängigkeiten dennoch angezeigt und die Abdeckung als unvollständig markiert.
Es extrahiert Datenbank-, Redis-, S3- und deklarierte Service-Endpunkte sowie `dependsOn`.
Es ist keine separate Graph-Konfiguration erforderlich. Gemeinsam genutzte Services erhalten Verknüpfungen von
jedem Consumer; externe Endpunkte sind separate Knoten mit dem Status **configured / unknown**,
bis unabhängige Runtime-Nachweise vorliegen.
Ein lokaler Loopback-Endpunkt kann einem gemeinsam genutzten Container in einem anderen Projekt auf
demselben Daemon zugeordnet werden, wenn sein Service und der veröffentlichte Port eindeutig genau einen Provider identifizieren.
Entfernte Loopback-Adressen verbleiben auf ihrem physischen Knoten; mehrdeutige Treffer bleiben
konfigurierte Endpunkte. Die Systemansicht beschränkt anwendungsspezifische Abdeckungswarnungen auf
die von ihr angezeigten Anwendungen, während Projektansichten ihre Stack-Abdeckung beibehalten.

Wählen Sie einen Knoten aus und öffnen Sie **Connections**, um Provider, Consumer und die
Konfigurationsschlüssel zu prüfen, die jede Beziehung herstellen. Pfeile zeigen vom Consumer zum
Provider; Eigentumsverknüpfungen tragen die Beschriftung **Provisioned for**. Gestrichelte Abhängigkeitsverknüpfungen beschreiben
Konfiguration, keinen gemessenen Traffic. Benutzerinformationen, URL-Pfade, Query-Parameter, Hashes
und Zugangsdaten gelangen niemals in diese Topologie-Antwort. Fehlende Definitionen oder
nicht verfügbare Backend-Unterstützung erzeugen eine Meldung über unvollständige Daten statt eines
scheinbar vollständigen leeren Graphen.

Der System-Workspace kombiniert die Anwendungen und Container dieses Daemons mit entfernten
Stack-Beobachtungen über Projekte hinweg; ein Projekt-Workspace grenzt dieses Inventar ein. Dies ist kein
Packet-Trace: Beliebige Verbindungen, die ausschließlich im Anwendungscode hergestellt werden, werden nicht abgeleitet, und die aktuelle
Konfiguration kann von einem noch nicht neu gestarteten Prozess abweichen. Ein grüner
Container bestätigt dessen gemeldete Health, nicht jedoch die Verbindung jedes Consumers zu ihm.

Die CLI liefert dieselben Nachweise:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Consumer-/Provider-Bahnen lassen Platz für Verknüpfungen und brechen auf schmalen
Bildschirmen in eine einzelne Spalte um. Die Auswahl eines Knotens hebt seine Verbindungen hervor; der Inspector bietet zudem
eine textuelle Darstellung. Die Control Plane erscheint einmalig als System-Workspace,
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
| Diagramme | Prism `Chart` / `useChart` (lazy geladenes ApexCharts) |
| Graphen | `@xyflow/react` (Topologie, Abhängigkeitsgraphen) |
| State | `zustand`-Stores in `src/stores/` |
| Code-Splitting | Seitenweises `React.lazy()`; xterm wird mit SSH geladen; Prism-Komponenten nutzen explizite Subpfade |

## Dateisystem-Layout {#filesystem-layout}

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
  - `pages/` — Lazy geladene Console-Bereiche
  - `components/` — gemeinsame UI-Bausteine
  - `hooks/` — benutzerdefinierte React-Hooks
  - `netron/` — Netron-Client und typisierte Daemon-Service-Bindings
  - `auth/` — Sitzung, effektive Berechtigungen und Seitenzugriff
  - `stores/` — zustand-State-Stores
  - `assets/` — Icons
  - `utils/`
  - `stubs/` — fs-/path-Stubs für Node-Builtins, die von Prism eingebunden werden
:::

## Routenübersicht {#route-map}

Die Seitenleiste und die Befehlspalette verwenden dieselben Ziele, Berechtigungen und fünf Aufgabengruppen (**Workspace**, **Delivery**, **Observability**, **Infrastructure** und **Administration**). Die Kopfzeile bietet einen mit **Commands** beschrifteten Auslöser (`Ctrl/Cmd+K`) sowie ein **Account**-Menü, das Ihren Benutzernamen und Ihre Rolle, explizite Theme-Optionen (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts** und **Sign out** anzeigt. Der Daemon prüft jeden Lesezugriff und jede Aktion, sobald die Console sie aufruft. Nach der Anmeldung öffnen Sie eine Ressource über ihren Workspace und ihren öffentlichen Namen. Ungültige oder nicht autorisierte Adressen zeigen einen Hinweis zur Nichtverfügbarkeit mit einem direkten Link zur ersten zugänglichen Startseite an, ohne abgelehnte Abfragen erneut auszuführen; gespeicherte Lesezeichen validieren vor der Navigation die Berechtigungen und vorhandenen Stacks.

| Bereich | Abschnitte | Beispiel-URLs |
| --- | --- | --- |
| System | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings und Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Applications und Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Beide | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers und Dashboard Builder | `/` und `/projects/reports`, `/flows` und `/projects/reports/flows`, `/metrics` und `/projects/reports/metrics?stack=dev` |

Eine lokale Projektanwendung wird im Abschnitt **Applications** ihres Projekts geöffnet. Ein Remote-Deployment öffnet den Stack, der es meldet. Ein eigenständiger Prozess gehört zum Controller und kann in der System-Ansicht **Overview** inspiziert werden. Die Berechtigung eines Kontos zum Inspizieren eines Prozesses und seine Berechtigung zum Starten oder Stoppen werden getrennt geprüft.

## Seite für Seite {#page-by-page}

### Übersicht {#dashboard}

Wählen Sie ein Projekt und einen Stack aus, um die zugehörigen Anwendungen anzuzeigen, einschließlich derer, die auf einem Remote-Node beobachtet werden. Im System-Workspace umfasst das Inventar die Prozesse dieses Daemons. Die Zusammenfassung zählt aktive Anwendungen sowie laufende Stacks und summiert die für die Auswahl gemeldete CPU-Nutzung und den residenten Arbeitsspeicher.

Betrachten Sie **Process** und **Health** gemeinsam. Eine Anwendung kann online sein, während ihre Health-Probe fehlschlägt. **Health unknown** bedeutet, dass dem Controller keine Beobachtung vorliegt. Bestätigte Ausfälle und beeinträchtigte Anwendungen erscheinen zuerst. Verwenden Sie das Anwendungssuchfeld (**Filter applications**, Escape leert die Eingabe und behält den Fokus) zusammen mit **Needs attention**, um die Tabelle einzugrenzen. Gestoppte Anwendungen blenden Platzhalter-Nullwerte für CPU, Arbeitsspeicher, Uptime und Neustarts aus; **Resource distribution** erfasst ausschließlich aktive Anwendungen. Wenn die URL einen Stack auswählt, der im Projekt nicht mehr existiert, zeigt die Übersicht eine Warnung mit **View all stacks** an. **Metrics** ist auch direkt aus dem System-Workspace verlinkt. Bei entsprechender Berechtigung öffnet ein lokaler Name die jeweilige Anwendung und ein Remote-Name den Stack, der sie gemeldet hat.

Klappen Sie **Resource distribution** aus, um die sechs höchsten CPU- oder Arbeitsspeicherwerte in der Auswahl zu vergleichen. Ab Console 0.4.13 teilen sich der Titel und das Chevron-Symbol ein gemeinsames Umschaltelement. Per Tastatur lässt es sich mit Tab fokussieren und mit Enter oder der Leertaste umschalten. Die Skalierung richtet sich nach dem höchsten Messwert. Die CPU-Auslastung kann 100 % überschreiten, wenn mehrere Kerne genutzt werden. Eine fehlgeschlagene Aktualisierung benennt die Quelle und behält die zuletzt verfügbaren Messwerte bei. Vor dem ersten erfolgreichen Einlesen des Inventars zeigt die Console den Fehler an und bietet **Retry** an. Das periodische Polling pausiert, solange der Tab im Hintergrund liegt.

### App-Liste & Detailansicht {#apps-list--detail}

Öffnen Sie **Applications** in einem Projekt. Jede Zeile identifiziert ein Deployment sowie dessen Stack, Prozessstatus, beobachteten Zustand (Health), Instanzen, PID, Uptime, CPU und Arbeitsspeicher. Suchen Sie nach dem Anwendungs- oder Stack-Namen oder filtern Sie nach dem Prozessstatus. Durch das Zurücksetzen dieser Filter wird das Inventar innerhalb des ausgewählten Stacks wiederhergestellt.

Bei einer lokalen Anwendung zeigt **Overview** ihre Prozessmesswerte, deklarierten Prozess-Pools und Health Checks an. **Logs** zeigt ihre Protokolleinträge und Level-Filter, öffnet direkt für die ausgewählte Runtime und behält bei Ihrer Rückkehr Ihre vorherigen Listenfilter bei. **Metrics** lädt beim Öffnen den Verlauf. Operatoren mit den entsprechenden Berechtigungen können eine gestoppte Anwendung starten, eine laufende Anwendung neu starten oder stoppen oder die Beobachtungen aktualisieren. Jede Zeile validiert ihr qualifiziertes Anwendungs-Handle und hält eine synchrone In-Flight-Sperre pro Handle, sodass gleichzeitige Klicks auf einen Prozess keine doppelten Befehle auslösen können, während andere Zeilen reaktionsfähig bleiben; Fehler bleiben auf dieses Projekt, diesen Stack und dieses Handle beschränkt. Wenn ein Befehl in ein Timeout läuft oder seine RPC-Bestätigung verliert, empfiehlt die Console vor einem erneuten Versuch die Prüfung des Prozesses und aktualisiert das Inventar, statt einen Fehlschlag als gesichert zu melden. Remote-Lebenszyklusaktionen gehören zum Ziel-Stack.

### Stacks {#stacks}

**Stacks** zeigt Karten für den aktuellen Bereich an, einschließlich Runtime-Status, aktiver und konfigurierter Anwendungen sowie der Node-Anzahl.

Öffnen Sie einen Stack, um seine Runtime zu inspizieren. Die Zusammenfassung zeigt die Bereitschaft, die Abdeckung (einschließlich `X/Y nodes observed`, wenn das Anwendungsinventar unvollständig ist), den Replikationszustand (mit der Markierung `Check replication on N node(s)`, wenn ein Node einen Schweregrad oder einen letzten Fehler meldet, selbst bei aktueller Warteschlange) sowie alle beobachteten Fehler oder Probleme bei der Zustandserhaltung (`Not ready`). **Runtime** listet Anwendungen und Infrastruktur zusammen mit einem Umschalter **Process details** auf, der die Spalten für PID, Uptime und Einzelinstanzen eingeklappt hält, bis sie angefordert werden. **Releases & history** lädt Startnachweise und aufgezeichnete Ergebnisse beim Öffnen bei Bedarf nach (Lazy Loading) und fragt den Release-Status nur ab, solange dieser aktiv ist. **Configuration** zeigt die Deklaration und die Infrastrukturrichtlinie an. Für einen Operator mit einer zulässigen Änderungsberechtigung heißt dieser Tab **Configuration & actions**. Start, Deployment und Stopp nutzen die regulären Prüfungs- und Autorisierungspfade.

Ein Stack mit einem bestätigten signierten Stopp bietet Operatoren **Resume installed apps** an. Die Detailseite zeigt für jedes Ziel die Quittung, die bestätigten Anwendungen und den Fehlergrund an. Nach einer teilweisen Wiederherstellung oder bei einer Legacy-Quittung öffnet **Review new stop…** das Inventar für eine erneute Prüfung. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).

**Diagnose**, auf einer Stack-Karte oder deren Detailseite, öffnet einen On-Demand-Bereitschaftsbericht. Diese Funktion ist vom Startvorgang getrennt: Sie provisioniert niemals Dienste, startet keine Apps, führt keine Container-Health-Befehle aus und wendet keine Migrationen an. Die Fortschrittsanzeige erscheint sofort; die Ergebnisse enthalten einen Beobachtungszeitpunkt, einzelne Gründe und nächste Aktionen. **Needs attention** blendet verifizierte Prüfungen aus. Bei einer fehlgeschlagenen Aktualisierung bleibt der vorherige Bericht erhalten und wird als veraltet markiert.

Der Bericht unterscheidet zwischen **Verified**, **Planned change**, **Blocked** und **Not verified**. Ein fehlender PostgreSQL-Container kann eine geplante Erstellung sein; ein Name, der einem anderen Stack gehört, oder ein belegter Port ist ein Blocker. Fehlende Images erfordern einen Pull; fehlende benannte Volumes starten leer. Fehlende Bind-Mounts blockieren den Start, anstatt als nutzbares leeres Konfigurationsverzeichnis behandelt zu werden.

Die schreibgeschützte Diagnose verwendet gespeicherte Bootstrap-Deklarationen und die aktuelle statische App-Konfiguration. Fehlende oder geänderte Deklarationen bleiben unverifiziert. Administratoren können **Refresh declarations…** verwenden, wodurch vertrauenswürdiger Projektcode explizit in isolierten Prozessen importiert wird, und anschließend die Diagnose wiederholen. Dies ist eine von der Anzeige des Berichts unabhängige Berechtigung.

Die erste Implementierung prüft lokale Docker-Voraussetzungen. Bei Remote-Stacks validiert sie Konfiguration und Platzierung, lässt jedoch die Voraussetzungen auf dem Ziel-Host ausdrücklich unverifiziert; sie verwendet niemals das Docker dieser Workstation als Nachweis für einen Remote-Node. Nutzen Sie die Node-Diagnose und `omnitron infra inspect project/stack` für die ergänzenden RPC- und Host-Service-Nachweise. Datenbank-Zugangsdaten, Schema, Migrationen und ein erfolgreicher Anwendungsstart liegen außerhalb dieser Prüfung.

Die Verhältnisse für Stacks und Anwendungen bedeuten **laufende / konfigurierte** Stacks bzw. **aktive / konfigurierte Deployments**. Ein Projekt mit einem laufenden Remote-Stack und einem gestoppten lokalen Stack zeigt `1/2 stacks` an, und sechs in beiden Stacks deklarierte Apps zeigen `6/12 apps` an. Wenn nur der lokale Stack ausgewählt wird, ergeben sich `0/1` und `0/6`. Die Fußzeile und das Dashboard lesen Stacks und Apps aus derselben Inventarantwort; verspätete Antworten können die Zähler eines anderen Workspaces nicht überschreiben. Fehlgeschlagene Beobachtungen behalten ihre Zählerstände mit einer Veraltet-Markierung bei. Das Workspace-Menü zeigt für inaktive Projekte die Gesamtzahl der konfigurierten Stacks an, anstatt einen nicht beobachteten Status als Live-Zustand darzustellen.

Die Release-Karte eines lokalen Stacks kennzeichnet ihre dauerhafte Auswahl mit **Release for next start**. Öffnen Sie **Deploy release…**, um ein Release zu prüfen. **Prepare release** verifiziert die zugehörigen Dateien vor einem Wartungsfenster. Wenn die Deklarationen des Kandidaten fehlen oder veraltet sind, kann ein Administrator **Update declarations…** für dieses Release und diesen Stack wählen. Der Dialog prüft die Zulassung nach der Erfassung erneut. **Inspect stack** öffnet das Ziel, wenn dessen aktuelle Prozesse gestoppt werden müssen. Nach einem bestätigten Stopp startet **Deploy** den ausgewählten Code. **Use working tree…** erscheint bei gestoppten lokalen Stacks, die Starts aus dem Quellverzeichnis erlauben. Es startet den Stack aus seinem registrierten Verzeichnis und ändert die Auswahl für künftige Neustarts.

Aktivieren Sie unter **Review stop…** die Option **Keep infrastructure**, um nur die Anwendungen zu stoppen. Die Bestätigung ändert sich zu **Stop applications**, und das Inventar kennzeichnet beibehaltene Ressourcen als **Containers kept**. Ist die Option deaktiviert, entfernt **Stop stack** nach dem Beenden der Anwendungen die unter **Containers to remove** aufgeführten Container. Ein Wechsel des Modus verwirft die vorherige Prüfung und holt einen neuen Digest ein; die Bestätigung bleibt deaktiviert, solange die Ersatzprüfung geladen wird, unvollständig ist oder vom Controller nicht unterstützt wird. Ein Viewer kann dasselbe Inventar inspizieren, jedoch keinen der beiden Stoppvorgänge ausführen. Beibehaltene Container bleiben in der Runtime-Diagnose sichtbar, selbst wenn der Anwendungsstatus **Stopped** lautet. Keiner der beiden Modi setzt das ausgewählte Release zurück, und beide deaktivieren das automatische Fortsetzen von Anwendungen bis zu einem expliziten Start.

Die ausgewählte ID beschreibt die Startabsicht. Der aktuelle Anwendungszustand und etwaige Release-Nachweise des Owners beschreiben die tatsächliche Ausführung. Ein Übertragungsprotokoll oder eine ausgewählte ID allein kann nicht belegen, dass jeder laufende Prozess dieses Release geladen hat. Siehe [Lokalen Stack anheften](./releases.md#pin-a-local-stack) für die Grenzen auf CLI-Ebene und bei der Datenwiederherstellung.

### Logs {#logs}

Die globale Ansicht umfasst lokale und replizierte Anwendungs-Logs. Wählen Sie ein exaktes Anwendungs-Handle und optional einen registrierten Remote-Node aus. Standardmäßig wird weiterhin das Daemon-Log angezeigt; mit **All Apps** entfernen Sie diesen Anwendungsfilter.

**Nodes → Diagnostics → Running on this node → Logs** übernimmt sowohl die Anwendung als auch den Registry-Node in `/logs?app=…&node=…`. Das funktioniert auch für Anwendungen, deren Produktionsprojekt nicht auf dem lokalen Rechner registriert ist. Dieselbe Diagnose zeigt das Health-Urteil und die einzelnen Prüfungen jeder Anwendung getrennt von ihrem Prozessstatus an: Ein Prozess im Status „Online“ kann dennoch eine fehlerhafte Mail-Queue haben.

Die Diagnose meldet RPC-Transport, Authentifizierung, Heartbeat-Aktualität und Retry-Timing getrennt von Replikations-Backlog und Bestätigungen. Lesefehler behalten ihre Ursache bei, statt als leere Queue oder ungeprüfter Node zu erscheinen. Historische Reparaturen weisen separate Zähler für verifizierte und wiederhergestellte Einträge aus; ein nicht lesbares Abgleichsjournal bleibt eine Warnung. Dieselbe Interpretation steht über `omnitron node check <id>` zur Verfügung; siehe [Betriebsdiagnose](./diagnostics.md#rpc-connection-and-replication).

Die Diagnose trennt den Replikationskanal vom optionalen Telemetrie-Relay. Jeder aktualisierte Node stellt seine Relay-Beobachtung bereit: Ein Controller kann einen lokalen Datenbank-Aggregator melden; ein Worker meldet explizit **not applicable** und verweist auf die dauerhafte Replikation. Ein fehlender Endpunkt bei einem älteren Backend bleibt **unavailable**, ebenso wie Authentifizierungs- und Verbindungsfehler. CLI und Console interpretieren denselben Vertrag; fehlende Werte werden niemals als erfundener gesunder Zustand oder verlustfreie Messung dargestellt.

Der Live-Modus fragt `OmnitronLogs.streamLogs` ab; Zeiträume und ältere Seiten verwenden `queryLogs`. Beide wenden dieselben Node-, Anwendungs-, Level- und Label-Filter an. Die Verlaufspaginierung friert sowohl die `from`- als auch die `to`-Grenze ein und liest die Grenz-Zeile auf jeder Seite erneut ein; verschiebt sich der Verlauf unter dem Cursor, fordert Console Sie zur Aktualisierung auf, statt Einträge zu überspringen oder zu duplizieren. Beim Zurücksetzen der Filter bleiben die ausgewählten Projekt- und Stack-URL-Parameter erhalten. Anwendungs-, Node- und Nachrichtensuche bleiben sichtbar. **Filters** klappt Labels, Levels, Zeiträume und den kopierbaren CLI-Befehl auf; der Zähler zeigt aktive erweiterte Filtergruppen auch im eingeklappten Zustand an. Das Einklappen dieses Bereichs setzt die Abfrage nicht zurück. Auf schmalen Bildschirmen belegen Nachrichten eine eigene Zeile und lassen sich mit Enter, Leertaste oder per Zeiger ausklappen, einschließlich Einträgen ohne strukturierte Metadaten. Text- und Schweregradfarben folgen dem aktiven hellen oder dunklen Theme.
Die Suche vergleicht den literalen Nachrichtentext in den gespeicherten Datensätzen. Der Level-Filter trifft in der Live- und der Verlaufsansicht exakt jedes ausgewählte Level. Wählen Sie `unknown`, um Nachrichten zu finden, deren Quelle keinen erkennbaren Schweregrad geliefert hat. Für dieselbe Auswahl auf einem Remote-Node verwenden Sie `omnitron logs <app> --node <node> --level unknown`. Ein abgestufter CLI-Filter wie `--level warn` schließt auch höhere Schweregrade ein. Klappen Sie eine Zeile auf, um den Quell-Node und strukturierte Metadaten zu prüfen und — sofern eine `traceId` vorhanden ist — direkt zu diesem verteilten Trace in **Traces** zu springen, ohne Ihre Log-Filter zu verlieren.

Die Kopierfunktion stellt `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` für den ausgewählten Anwendungs-/Node-Bereich bereit. Such-, Level- und Zeitfilter sind in diesem Basisbefehl nicht enthalten; `--grep` in der CLI ist ein regulärer Ausdruck.

### Metriken {#metrics}

**Metrics** nutzt Prism-Diagramme für CPU und residenten Arbeitsspeicher mit Zeitfenstern von 5 Minuten, 15 Minuten und 1 Stunde. Die Buckets entsprechen Durchschnittswerten über 10 Sekunden, 30 Sekunden bzw. 1 Minute. Zeitangaben verwenden die lokale Zeitzone des Browsers; Byte-Werte nutzen binäre Einheiten (KiB, MiB, GiB). Die CPU-Auslastung ist nicht bei 100 % gedeckelt.

Im System-Workspace fassen die Karten die Prozesse des Controllers zusammen. In einem Projekt zählen sie die Anwendungen in den ausgewählten Stacks anhand desselben Inventars wie **Applications**. Verläufe bewahren die Identität von Metrik, Anwendung und meldendem Node. Remote-Stack-Aliase werden aus Stack-Deployments und der Node-Registry aufgelöst; ein übereinstimmender Anwendungsname auf einem anderen Rechner wird nicht einbezogen. Anwendungssummen sind der Standard; Linien für Kindprozesse müssen explizit aktiviert werden und dürfen nicht zu den Gesamtwerten des übergeordneten Prozesses addiert werden.

- Wählen Sie einen Serien-Chip per Zeiger oder Tastatur aus, um ihn ein- oder auszublenden, und vergleichen Sie beschriftete CPU- und Speicherquellen direkt miteinander (einschließlich barrierefreier kompakter Messwerte auf mobilen Viewports).
- **Data** öffnet eine per Tastatur scrollbare Tabelle mit dem aktuellsten Wert, Mittelwert, Spitzenwert, der Anzahl der Messpunkte und dem Zeitpunkt der letzten Messung. Mittel- und Spitzenwerte beziehen sich auf zurückgegebene Buckets, nicht auf rohe Extremwerte auf Ereignisebene.
- Fehlende Buckets unterbrechen die Linie. Ein leeres Zeitfenster und eine fehlgeschlagene Abfrage haben unterschiedliche Zustände; bei fehlgeschlagenen Aktualisierungen bleibt der vorherige Graph mit einer sichtbaren Warnung erhalten.
- **Live** steuert das 10-Sekunden-Polling. Eine manuelle Aktualisierung bleibt verfügbar. Ein Wechsel des Bereichs oder Zeitfensters lädt diese Auswahl einmalig, selbst wenn Live pausiert ist.
- Die Log-Erfassung erfolgt explizit daemonweit. Das optionale Panel **Log store** zeigt kumulative Zähler für alle Projekte, unabhängig vom gewählten Zeitfenster. Der zugehörige Store-Scan läuft nur im ausgeklappten Zustand und automatisch höchstens einmal pro Minute.

Verwenden Sie den [Dashboard Builder](#dashboard-builder) in einem der beiden Workspaces, um Panels zusammenzustellen. Seine CPU- und Speicherdiagramme nutzen dieselben gespeicherten Beobachtungen wie die Seite **Metrics** des Projekts.

### Topologie {#topology}

Die Aktion **Workspace** öffnet den [Ziel-Editor](./topology.md): versionierte Entwürfe, Platzierungsvalidierung, Verbindungsnachweise und geprüfte Übernahme. Akzeptierte Ziele sind von der Deployment- und Neustartkonfiguration getrennt; Runtime-Migrationen werden vom Editor nicht ausgeführt.

`/topology` ist ein Deployment-Diagramm, das aus `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` und `OmnitronInfra.listContainers` erstellt wird. Es zeigt die Maschinen, Anwendungen, bereitgestellten Dienste und das Gateway des ausgewählten Stacks. Kanten stellen deklarierte Dienst-Zuständigkeiten bzw. -Abhängigkeiten dar, keinen beobachteten Netzwerkverkehr. Ein unvollständiger Lesevorgang wird explizit gekennzeichnet.

Der Graph öffnet sich in einem gut lesbaren Maßstab (100 %, wenn eine Karte passt), statt jedes Deployment in das Fenster zu verkleinern. Kompakte Prism-Karten zeigen Name, Zustand und wichtige Messwerte; Prozesslisten, Image-Kennungen und die vollständige Konfiguration bleiben im Inspektor. Abhängigkeitsgraphen nutzen Consumer-/Provider-Spuren mit einem klaren Routing-Kanal; auf schmalen Bildschirmen werden sie einspaltig dargestellt. Graphen ohne Abhängigkeitsnachweise verwenden ein kompaktes Raster. Der Connections-Inspektor erläutert den Nachweis für jede Verknüpfung.

Die Symbolleiste bietet Node-Suche, Graph- und Listenansichten, Zoom, Platzierungssperre, Vollbild und Aktualisierung. **Fit graph** zeigt jeden Node an. Klicken Sie auf den Prozentwert, um zu einem lesbaren Maßstab zurückzukehren. Ziehen Sie die Zeichenfläche zum Verschieben, nutzen Sie Pinch-to-Zoom oder halten Sie beim Scrollen Strg/Command gedrückt, um zu zoomen. Wenn die Zeichenfläche den Fokus hat, verschieben die Pfeiltasten den Ausschnitt, `+` und `-` zoomen, `0` passt den Graphen ein und `1` stellt eine lesbare Ansicht wieder her. Die Minimap hat einen Abstand um ihren Viewport und erscheint, sobald die Zeichenfläche genügend Platz bietet — auch bei geöffnetem Inspektor.

Ziehen Sie eine Karte, um sie neu zu positionieren. Eine fokussierte Karte lässt sich mit den Pfeiltasten bewegen. Halten Sie Shift gedrückt, um sie weiter zu verschieben. **Lock node positions** verhindert versehentliches Verschieben. Platzierungen bleiben für das ausgewählte Projekt und den gewählten Stack in diesem Browser über Polling und Neuladen hinweg erhalten. **Arrange nodes** löscht diese Platzierungen und stellt das responsive Layout wieder her. Durch Suchen oder Auswählen eines Nodes wird dieser in einem lesbaren Maßstab in den sichtbaren Bereich geholt. Das Verschieben einer Karte ändert ausschließlich ihre Position auf der Karte.

Deklarierte Verknüpfungen nutzen eigene Ports und verlaufen um dazwischenliegende Karten herum. Gemeinsame Abhängigkeiten verwenden separate Bahnen. Verbindungen zwischen Karten derselben Spalte nutzen den freien Raum daneben. Breite Zeichenflächen platzieren Deployment-Gruppen nebeneinander. Schmale Bildschirme stellen eine einzelne Spalte dar. Wählen Sie einen Node aus, um seine direkten Verknüpfungen hervorzuheben, oder wählen Sie **Focus links**, um sie zu isolieren. Öffnen Sie **Connections**, um die erfassten Nachweise einzusehen. Falls eine Karte eine Route verdeckt, bleibt ihre Beziehung in dieser Liste verfügbar.

Durch Auswählen eines Nodes öffnet sich auf breiten Fenstern ein Inspektor neben dem Graphen und auf schmalen Fenstern ein modales Sheet. Prism-Tabs bieten die verfügbaren Ansichten für Übersicht, Verbindungen, Konfiguration, Metriken und Logs. Der CPU-/Speicherverlauf für lokale Apps stammt vom Metrikdienst und nicht aus Messwerten, die erst beim Öffnen des Drawers erzeugt werden. Messwerte aktualisieren sich mit dem Polling; ein Wechsel des Bereichs hebt die vorherige Auswahl auf. Eine unbekannte Host-Kapazität wird nicht als Anzeige dargestellt. Lokale Lifecycle-Steuerelemente folgen den Console-Berechtigungen; Remote-Anwendungen werden weiterhin über ihren besitzenden Stack verwaltet.

### Container {#containers}

`/containers` im Omnitron-Workspace zeigt das Docker-Inventar dieses Controllers an, einschließlich Control-Plane- und nicht zugewiesener Container. In einem Projekt zeigt **All stacks** lokale Container im Besitz dieses Projekts sowie Links zu seinen Remote-Stacks. Die Auswahl eines lokalen Stacks grenzt die Tabelle auf dessen registrierte Eigentümer-Labels ein. **Local total** zählt die Zeilen in diesem Bereich.

Die Auswahl eines Remote- oder Cluster-Stacks zeigt schreibgeschützte Infrastruktur nach Node gruppiert an, mit denselben Beobachtungen wie die Stack-Detailseite. Jede verfügbare Zeile zeigt den Dienst und den Container mitsamt den gemeldeten Ports, Lifecycle, Health und Setup. Ein Node kann ein leeres Inventar melden. Ein nicht verfügbares Inventar zeigt seine Abdeckung und jeden gemeldeten Grund an. Klappen Sie **Configured services** auf, um Deklarationen zu prüfen, deren Runtime-Zustand noch nicht beobachtet wurde.

Beim direkten Aufruf werden fehlende Stack-Standorte über den gemeinsamen Projekt-Store geladen. Unbekannte Standorte zeigen einen Ladezustand; fehlgeschlagene Lesevorgänge erläutern den Fehler und bieten ein erneutes Versuchen an. Die Seite wertet nicht verfügbare Stack-Metadaten niemals als Beleg dafür, dass keine Remote-Stacks existieren. Die Statusleiste übernimmt die fortlaufende Aktualisierung, und gleichzeitige Lesezugriffe teilen sich eine gemeinsame Anfrage.

Das Inventar zeigt den beobachteten Status, das Image, Health, veröffentlichte Ports und den Bereich an. **Not reported** belegt keinen gesunden Zustand. Logs lassen sich direkt aus einer Zeile heraus einsehen. Starten, Stoppen, Entfernen und das Laden von Logs binden jede Änderung an die exakte Docker-ID des geprüften Containers (`expectedContainerId`), zeigen den Fortschritt am betroffenen Container an und verhindern gleichzeitige doppelte Aktionen, sodass ein veralteter Klick nicht auf einen neu erstellten Container wirken kann. Nach einer Lifecycle-Anfrage aktualisiert Console das beobachtete Inventar, bevor eine weitere Aktion freigegeben wird. Ein Timeout oder ein getrennter RPC bedeutet, dass die Bestätigung nicht verfügbar ist: Der Vorgang könnte bereits abgeschlossen sein. Console weist auf diese Unsicherheit hin und wiederholt die Änderung niemals automatisch. Schlägt auch die Aktualisierung fehl, behält die Tabelle das letzte Inventar mit einem separaten Lesefehler bei; prüfen Sie den aktuellen Zustand, bevor Sie es erneut versuchen. Andere Fehler behalten ihren gemeldeten Grund bei. Lifecycle-Aktionen unterliegen weiterhin Rollen und Eigentümerschaft. Ein **Read only**-Indikator erläutert Cluster- oder Plattformbeschränkungen; fokussieren Sie ihn, um den Grund anzuzeigen.

### Deployments {#deployments}

Öffnen Sie **Deployments** im System-Workspace, um Transfers und aufgezeichnete Starts projektübergreifend einzusehen. Wählen Sie ein Projekt oder einen Stack aus, um die Tabelle einzugrenzen. Ein aufgezeichneter Stack mit bekanntem Eigentümer verlinkt auf den Stack des jeweiligen Projekts. Öffnen Sie **Stacks**, um seinen aktuellen Zustand zu prüfen, **Releases**, um einen Build auszuwählen, oder **Audit** für den vollständigen Ereignisverlauf.

Die Standardtabelle zeigt den jeweils letzten aufgezeichneten Start pro Stack einschließlich Quelle, Akteur und Release, sofern erfasst. Dies ist kein Beleg dafür, was aktuell läuft. Die separate Legacy-App-Tabelle bewahrt ältere Einträge auf, deren angeforderte Versions-Labels und Erfolgsstatus kein Artefakt-Deployment nachgewiesen haben. Ihr alter Änderungspfad ist sowohl im RPC als auch in Console deaktiviert; verwenden Sie den Release-/Stack-Workflow für das Deployment oder die Rückkehr zu einem früheren Release.

Transferbeobachtungen folgen dem ausgewählten Projekt und Stack, einschließlich importierter Konfigurationen. Jede Zeile zeigt Node, App, letzte Phase und Diagnosemeldung. **Transfer details** legt die Operations-ID, den Beobachtungszeitpunkt und eine etwaige Release-ID offen. Eine veraltete oder unterbrochene Beobachtung weist darauf hin, dass der Abschluss unbekannt ist. Frühere Controller können nicht zugeordnete Beobachtungen zurückgeben, für die es eine separate ausklappbare Liste gibt. Die Seite fordert nur die Ansichten an, die für den aktuellen Benutzer zulässig sind. Die CLI stellt dieselben Beobachtungen über `omnitron stack progress` bereit.

### Alerts {#alerts}

Öffnen Sie **Alerts** in der globalen Navigation, um Alerts über alle
Workspaces hinweg anzuzeigen. Wenn die Statusleiste eine Anzahl ausgelöster
Alerts anzeigt, wählen Sie diese aus, um direkt zu **Aktive Alerts** unter
`/alerts#firing` zu gelangen. Dies funktioniert auch aus einem
Projekt-Workspace heraus. Der Link in der Statusleiste erfordert die
Berechtigung zum Lesen der Alert-Zusammenfassung, der aktiven Alerts und der
Regeln.

Desktop- und Tonbenachrichtigungen verwenden die Leseberechtigung für aktive
Alerts. Der erste erfolgreiche Lesevorgang erfasst, was bereits ausgelöst ist.
Nachfolgende Alerts ab dem in den **Einstellungen** gewählten Schweregrad
können Sie von jeder Seite aus benachrichtigen, einschließlich eines
Hintergrund-Tabs. Ein Entzug des Zugriffs oder eine Abmeldung verwirft
ausstehende Lesevorgänge. Eine neu autorisierte Sitzung beginnt mit einer
eigenen Liste aktiver Alerts.

Die Liste der aktiven Alerts zeigt bis zu 100 der neuesten ausgelösten Alerts
mit ihrem Schweregrad, ihrer Meldung und dem Auslösezeitpunkt an. Ein
bestätigter Alert bleibt in der Liste, bis er behoben ist. Falls die Alerts
verschwinden, bevor Sie den Link öffnen, zeigt der Abschnitt an, dass keine
aktiven Alerts vorliegen. Das Bestätigen eines Alerts und das Bearbeiten seiner
Regel erfordern jeweils die entsprechende Berechtigung; Regelaktualisierungen
und -löschungen übergeben ein optimistisches `expectedRevision`, sodass
gleichzeitige Änderungen sauber fehlschlagen, anstatt sich stillschweigend
gegenseitig zu überschreiben.

Ein einheitlicher **Benachrichtigungen**-Drawer (erstellt mit `NotificationCenter`
von Prism) fasst Alert- und Flow-Benachrichtigungen in einem Feed zusammen und
synchronisiert private Lesebestätigungen pro Konto über Tabs hinweg mithilfe von
`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`
sowie dem Push-Ereignis `daemon.inbox_changed`. Prüfungsdialoge verwenden
`ReviewDialog` von Prism, sodass Überschriften und Bestätigungsaktionen beim
Scrollen durch lange Bestandslisten sichtbar bleiben.

### Pipelines {#pipelines}

Öffnen Sie **Pipelines**, um Definitionen zu bearbeiten, und **Runs**, um die Schritte eines aufgezeichneten Durchlaufs zu untersuchen. Der ausgewählte Workspace filtert Definitionen nach ihren aktuellen Zielen und Durchläufe nach den bei der Aufnahme gespeicherten Zielen; Sie können Durchläufe direkt durchsuchen und den ursprünglichen Automatisierungsnamen jedes Durchlaufs zusammen mit seinem Zielbereich einsehen. Eine Definition mit Zielen in mehreren Stacks erscheint in jedem passenden Workspace. Ein älterer Beleg, der nur ein Projekt enthält, erscheint unter **Alle Stacks** für dieses Projekt. Verwenden Sie bei einem unterbrochenen Durchlauf **Remote-Belege prüfen**, um das Ziel zu überprüfen, oder **Verbleibende Schritte fortsetzen**, um die geprüfte Arbeit wieder aufzunehmen.

### Traces {#traces}

`/traces` ist der systemweite Distributed-Trace-Viewer, der auf
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` und
`OmnitronTraces.getServiceMap` basiert. Die Navigation über die `traceId`
eines Protokolleintrags öffnet und lädt passende Traces direkt in einer
einzigen Abfrage, wobei der Navigationskontext erhalten bleibt. Sowohl die
Listen- als auch die Service-Map-RPCs laufen parallel über `Promise.allSettled`
in einem 15-Sekunden-Abfrageintervall (mit manueller Aktualisierung über die
Symbolleisten-Schaltfläche oder `R`), sodass ein Fehler in einem Endpunkt eine
Warnung anzeigt, ohne die andere Ansicht zu leeren.

Filtern Sie die Liste der aktuellen Traces (bis zu 50 passende Traces,
seitenweise dargestellt über `AdminDataTable`) nach **Service**, **Operation**
und **Mindestdauer (ms)** oder setzen Sie alle Filter mit einem Klick zurück.
Durch Erweitern einer Trace-Zeile wird die **SpanWaterfall**-Hierarchie
geöffnet, die für jeden Span Dienst, Operation, relativen Zeitachsenbalken,
Dauer und den Status-Chip `ok` / `error` anzeigt. Neben der Liste tabelliert
**Service Map** die Aufrufzahlen von Quelle zu Ziel, die durchschnittliche Latenz
und den Fehlerprozentsatz (hervorgehoben, wenn die Fehlerrate 5 % übersteigt).

### Nodes {#nodes}

`/nodes` — Flotten-Node-Inventar. Pro Node:
- Status, Hostname, Zeitstempel des letzten Kontakts.
- Betriebszeitbalken (90 Tage mit grünen/gelben/roten Segmenten — gestützt durch
  `getUptimeBar`).
- Der Zeitstempel des zuletzt aufgezeichneten Health-Checks wird zusammen mit dem Node-Status unabhängig von der langsameren historischen Aggregation aktualisiert. Wenn der Verlauf nicht gelesen werden kann, bleibt der letzte Nachweis erhalten und es wird eine Warnung angezeigt.
- SSH-Verbindungstest.
- Aktionen pro Node: Drain (Entleeren), Entfernen, Bearbeiten.
- Das Bearbeiten von Host, SSH-Port, Benutzer oder Authentifizierungsmethode eines Nodes löscht jeden eingegebenen Entwurf für SSH-Anmeldedaten und blockiert **Speichern**, bis ein aufgelisteter Schlüssel oder ein Passwort ausdrücklich für das neue Ziel ausgewählt wird; erkannte Schlüssel werden niemals automatisch ausgewählt. Beim Umbenennen eines Nodes bleiben die gespeicherten Anmeldedaten erhalten. Das Ersetzen eines verschlüsselten Schlüssels erfordert entweder eine neue Passphrase oder das ausdrückliche Aktivieren der Option zum Entfernen der gespeicherten Passphrase. Geht der Zugriff auf die Schlüsselerkennung verloren, werden nur die Felder für Schlüssel und Passphrase geleert.
- **Diagnose** meldet die Cluster-Teilnahme, fehlerhafte Node-Anwendungen (wobei veraltete Bereitschaftsprüfungen ablaufen, statt alte erfolgreiche Prüfungen als aktuell darzustellen) sowie die von diesem Backend angekündigten Empfänger-Operationen; Filter für fehlerhafte Nodes behalten den Fokus bei der Untersuchung bereichsbezogener Diagnosen. Fehlende Teilnahmenachweise eines älteren Daemons werden als unbekannt angezeigt.

Unter **Nodes → Verwaltete Backend-Updates** wählt ein Administrator das Build
und die Serverreihenfolge aus. **Aus Controller-Katalog bereitstellen** verteilt
eine passende versiegelte Runtime an jeden Server. Die Vorbereitung gibt sofort
einen Link zurück und zeigt den Qualifizierungsfortschritt an. Prüfen Sie für
jeden Server den Kandidaten, den Eigentümer und das Rollback-Ziel, bevor Sie
**Geprüften Plan anwenden** auswählen. Betrachter können den Beleg erneut
öffnen, um zu sehen, was abgeschlossen wurde und wo die Ausführung gestoppt
hat. Siehe [Flotten-Übergabe](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
für Artefakt-Staging, CLI-Befehle und Wiederherstellung.

### Backups {#backups}

Öffnen Sie **Infrastruktur → Backups** (`/backups`, Systembereich), um
Backup-Abdeckung, Archiveinträge und Vorgangsbelege einzusehen, ohne Änderungen
auszuführen. Die Seite erfordert mindestens eine der Berechtigungen
`OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` oder
`OmnitronBackups.listOperations`. Jeder Tab wird beim Öffnen unabhängig mit
einer manuellen Schaltfläche **Aktualisieren** geladen und blendet vorherige
Zeilen aus, wenn ein Lesevorgang fehlschlägt:

- **Abdeckung** (`getBackupStatus`): Warnungen zu Aufnahmepausen oder
  unbestätigten Vorgängen, konfigurierte Zeitpläne (nächster Durchlauf,
  Ergebnis des letzten Durchlaufs, Fehlschläge, übersprungene und
  ausgeschlossene Elemente), geplante Ausschlüsse und Abdeckung pro Stack.
- **Archive** (`listBackups`): durchsuchbare Tabelle nach Ursprung, Datenbank,
  Bucket oder Archiv-ID mit UTC-Datum und Größe, wobei ältere nicht erfasste
  Ursprünge und der Objektinhalt-Bereich ausdrücklich vermerkt werden.
- **Vorgänge** (`listOperations`): ausstehende und geprüfte Backup-/Wiederherstellungsbelege,
  einschließlich Vorgangs-IDs und Statusmeldungen wie `Reviewed · outcome still unknown`.

Angezeigte Archiveinträge und Zeitplannamen stammen aus dem Controller-Index;
sie überprüfen weder die Erreichbarkeit des Ziels noch weisen sie die
Wiederherstellungsbereitschaft nach. Verwenden Sie [`omnitron backup`](./cli.md#backups)
für Änderungen und die betriebliche Wiederherstellung.

### Projekte {#projects}

`/projects` ist das systemweite Projektregister, das alle 15 Sekunden
aktualisiert wird, solange der Tab sichtbar ist, und im Workspace-Umschalter
der Kopfzeile gespiegelt wird. Durchsuchen Sie registrierte Projekte nach Namen
oder Pfad; jede Karte zeigt den Anzeigenamen und die Registerkennung des
Projekts, die Anzahl aktiver im Vergleich zu insgesamt registrierten Stacks
(getrennt nach primären und importierten Konfigurationsquellen), den absoluten
Verzeichnispfad, aktivierte Stacks und das Registrierungsalter; durch Auswahl
der Karte wird der Workspace dieses Projekts geöffnet. Änderungen an der
Registrierung schützen vor veralteten Prüfungen, wenn sich Projekt-Metadaten
gleichzeitig ändern.

Verfügbare Aktionen richten sich nach den `OmnitronProject`-Berechtigungen:

- **Projekt erstellen** (`reviewProjectCreation` und `createProject`) — erstellt
  das Grundgerüst eines geprüften Starter-Projekts.
- **Vorhandenes Projekt hinzufügen** (`addProject`) — registriert ein
  vorhandenes Repository-Verzeichnis mit einer Omnitron-Konfiguration (nach
  einer Vorschau mit `omnitron init --existing --check`).
- **Stacks importieren** (`importConfiguration`) — bindet Stack-Konfigurationen
  aus Unterverzeichnissen in das ausgewählte Projekt ein.
- **Projekteinstellungen** (`updateProject`) — aktualisiert den registrierten
  Repository-Pfad und listet angehängte Stack-Konfigurationen auf.
- **Projekt entfernen** (`removeProject`) — hebt die Registrierung des Projekts
  auf, ohne Dateien auf der Festplatte zu löschen. Das Entfernen bleibt bei
  `runningStacks > 0` deaktiviert, bis alle laufenden Stacks in diesem Projekt
  gestoppt sind.

### System {#system}

Öffnen Sie `/system`, um den Host zu untersuchen, auf dem ein Daemon läuft. **Host** wählt den verbundenen Daemon oder einen registrierten Mesh-Node aus, sofern Ihre Rolle Remote-Lesezugriffe erlaubt. Der ausgewählte Node und der Detail-Tab stehen in der URL. Jeder Messwert nennt den meldenden Host, den Erfassungszeitpunkt und die Dauer. **Live** fragt alle fünf Sekunden ab, solange der Tab sichtbar ist. Pausieren Sie die Abfrage, um Zahlen zu vergleichen, oder verwenden Sie **System-Snapshot aktualisieren** für eine einzelne Messung.

In Omnitron 0.4.15 öffnet **Speicher prüfen** die Hardware-Messwerte, wenn der ausgewählte Host einen Fehler meldet. Auf dem Tab **Speicher** bleiben Hardware-Status und Dateisystemkapazität unabhängig voneinander sichtbar. Sie können sehen, wie viele Spiegelungsmitglieder synchron sind, selbst wenn ein Dateisystem über ausreichend freien Speicherplatz verfügt. Siehe [Degradierten Spiegel diagnostizieren](diagnostics.md#host-storage-health).

Der Controller fordert vom ausgewählten Node über das authentifizierte Mesh dessen eigenen Snapshot an. Beide Seiten müssen diesen Lesevorgang unterstützen. Wenn ein älterer Node die Mesh-Anmeldeinformation ablehnt, nennt die Seite den Node und die zu prüfende Berechtigung. Ein Betrachter kann einen Node auswählen. Die Node-Anmeldeinformation kann nur für ihren eigenen Host antworten.

CPU-Last, zugesicherter Arbeitsspeicher, der am stärksten ausgelastete Einhängepunkt und der Netzwerkdurchsatz teilen sich eine kompakte Zusammenfassung. **Übersicht** enthält die Betriebszeit von Host und Daemon, den Prozessspeicher, das gemeldete Build sowie eine aufklappbare Auslastung pro Kern. **Speicher** listet alle gemeldeten Einhängepunkte nach Auslastung zusammen mit ihren verfügbaren Bytes auf. **Netzwerk** listet die gemeldeten externen Schnittstellen mit beiden IP-Familien und der Verbindungsgeschwindigkeit auf. Auf aktualisierten Peers aggregiert die Rate aktive externe Schnittstellen, sobald Messwerte vorliegen. Ältere Peers melden ihren ursprünglichen Netzwerk-Abtastbereich.

Ein unvollständiger Snapshot benennt jeden fehlenden Collector und den jeweiligen Grund. Ein nicht erreichbarer Peer behält seine eigene letzte Beobachtung mit einer Warnung bei. Ein Host-Wechsel löscht den vorherigen Messwert. Ein Snapshot, der älter als 15 Sekunden ist, wird als veraltet markiert. Eine Remote-Uhr, die mehr als 15 Sekunden vorgeht, wird gesondert gemeldet. CLI und Agenten können denselben Snapshot mit `omnitron --json system --node <id>` abrufen.

### Dashboard-Builder {#dashboard-builder}

Öffnen Sie `/dashboard-builder`, wählen Sie ein Dashboard aus und klicken Sie auf **Layout bearbeiten**. Über **Panel hinzufügen** können Sie Anwendungsanzahlen und Ressourcensummen, gespeicherte CPU- oder Speicherverläufe, Ausfälle und Neustarts, die Controller-Runtime oder aktive Alerts auswählen. Legen Sie Titel, Breite und optional den exakten Anwendungsnamen fest. Ein Anwendungs-Panel folgt dem ausgewählten Projekt und Stack. Controller-Panels weisen ihren Geltungsbereich explizit aus.

Über die Optionen eines Panels können Sie es bearbeiten, nach vorne oder hinten verschieben (einschließlich direkter Tastaturverschiebung mit Konfliktschutz gegen gleichzeitige Layout-Änderungen) oder entfernen. Diese Aktionen lassen sich auch über die Tastatur bedienen. Karten werden auf schmalen Bildschirmen in einer einzelnen Spalte neu angeordnet. Die Aktion **Daten** eines Diagramms öffnet die exakt zugrunde liegenden Messwerte. Verlaufsdiagramme verwenden gespeicherte Stichproben mit ihren ursprünglichen Zeitstempeln. Fehlende Stichproben hinterlassen Lücken. Eine nicht verfügbare Quelle oder eine fehlende Berechtigung wird auf dem betroffenen Panel angezeigt. Eine fehlgeschlagene Alert-Anfrage kann nicht zu einer Nullzählung werden.

Wenn **Live** pausiert ist, wird beim Auswählen einer anderen Datenquelle oder eines anderen Verlaufsfensters einmalig gelesen. **Aktualisieren** fordert einen weiteren Messwert an.

**Dashboard-Optionen → Einstellungen** ändert den Namen, das Aktualisierungsintervall und das Verlaufsfenster. **Neues Dashboard** startet ein leeres Board. **Duplizieren** erstellt ein unabhängiges Layout. **Layout exportieren** und **Layout importieren** übertragen versioniertes JSON zwischen Browsern. Importe validieren das Layout und legen ein separates Dashboard an. Layout-Änderungen werden in diesem Browser gespeichert. Falls der Speicher einen Schreibvorgang verweigert, exportieren Sie das Sitzungslayout vor dem Schließen. Das Dokument enthält Panel-Definitionen und Filter. Messwerte und Berechtigungen stammen von der empfangenden Console.

### Einstellungen {#settings}

`/settings` verwendet vier Prism-Tabs für das angemeldete Konto und browserlokale Alert-Einstellungen:

- **Allgemein** — zeigt das aktuelle Kontoprofil (Benutzername, Anzeigename, Rolle, Benutzer-ID) zusammen mit der Karte **Backend-Runtime** (`BackendRuntimeCard`).
- **Sicherheit** — Self-Service-Passwortänderung, die vor dem Aufruf von `OmnitronAuth.changePassword` clientseitig mit `consolePasswordError` validiert wird.
- **Sitzungen** — listet aktive Sitzungen aus `OmnitronAuth.getActiveSessions` auf, markiert die `current`-Sitzung, widerruft einzelne andere Sitzungen über `OmnitronAuth.signOut` und bietet **Alle anderen widerrufen**, wenn mehr als eine weitere Sitzung aktiv ist.
- **Benachrichtigungen** — browserlokale (`localStorage`) Schalter für Desktop-Benachrichtigungen (fordert beim Aktivieren die `Notification`-Berechtigung des Browsers an), akustische Alerts und den minimalen Schweregrad-Schwellenwert (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Die Theme-Auswahl (**Hell**, **Dunkel**, **Systemtheme verwenden**) befindet sich im Menü **Konto** in der Kopfzeile und nicht in einem eigenen Tab unter Einstellungen.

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

Das Zugriffstoken wird im `sessionStorage` unter dem Schlüssel `omnitron_token` gespeichert (über `SessionTokenStorage` von Prism). Beim Abmelden wird es gelöscht und `OmnitronAuth.signOut({ sessionId })` aufgerufen. Die Methoden `signIn`, `validateToken`, `validateSession`, `refreshSession` und `signOut` deklarieren anonymen Transportzugriff. Sitzungs-IDs bleiben Bearer-Anmeldeinformationen; eine authentifizierte Abmeldung prüft zusätzlich die Eigentümerschaft.

## RBAC in der Benutzeroberfläche {#rbac-in-the-ui}

Die Webapp nutzt die drei Benutzerrollen des Daemons (`viewer`, `operator`, `admin`) über `OmnitronAccess.describe()`. Die Antwort wird aus den aktiven RPC-Dekoratoren und Autorisierungsregeln erstellt. Im Browser gibt es keine unabhängig gepflegte Rollenmatrix.

| Bereich | Verhalten |
| --- | --- |
| Navigation und geschützte Seiten | Werden nur angezeigt, wenn die zugrunde liegende Lesemethode gewährt ist (`/audit` erfordert sowohl `OmnitronAudit.available` als auch `OmnitronAudit.list`; Projekt-`/pipelines` erfordert `OmnitronPipelines.listWorkspace`; `/backups` erfordert eine beliebige `OmnitronBackups`-Leseberechtigung) |
| Änderungssteuerelemente und Dialoge | Werden ausgeblendet, wenn die entsprechende RPC-Fähigkeit fehlt |
| Zugriff (Access) | Zeigt die Methodenberechtigungen des aktuellen Kontos; Administrator-Kontosteuerungen erfordern eigene Berechtigungen |
| SSH-Arbeitsbereich | Nur für Administratoren, mit Live-Sitzungs- und Eigentümerschaftsprüfungen bei jedem Vorgang |
| Einstellungen | Einstellungen des aktuellen Kontos bzw. der aktuellen Sitzung sowie Passwortänderungen |

`useAccess()` und `Can` verwenden typisierte `service.method`-Fähigkeiten; `AccessBoundary` nutzt den reinen Guard-Authentifizierungseinstieg von Prism. Eine fehlende oder fehlgeschlagene Überprüfung gewährt keinerlei Rechte. Der Daemon setzt jede Anfrage unabhängig durch. Siehe [Console-Zugriff](./access.md) für Einschränkungen und Erweiterungspunkte.

## Echtzeit-Ereignisfluss {#real-time-event-flow}

Die Webapp nutzt `OmnitronEvents` für Live-Aktualisierungen:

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

Die Console verwendet zwei Transporte für eine Netron-API. Typisierte Aufrufe wie `OmnitronLogs.queryLogs` und `OmnitronNodes.getKernelRollout` nutzen den HTTP-Transport unter `/netron/`. Push-Ereignisse nutzen den WebSocket-Transport unter `/ws`. Der Browser authentifiziert seinen Netron-Peer und abonniert über `OmnitronEvents`.

Die Webapp abonniert über einen einzelnen `DaemonWsClient` (`src/netron/ws-client.ts`), der den gemeinsamen Echtzeit-Store speist. Die Statusleiste hält während der gesamten authentifizierten Console-Sitzung ein Abonnement aufrecht, einschließlich des direkten Einstiegs in Access, Files oder Terminal. Seitenabonnements teilen sich dieselbe Verbindung; das Verlassen einer Seite trennt die Statusleiste nicht.

**Live** bedeutet, dass sowohl die Authentifizierung als auch das Ereignisabonnement erfolgreich waren. **Polling** bedeutet, dass Push nicht verfügbar ist und begrenztes Polling Aktualisierungen liefert. Das Freigeben des letzten Konsumenten setzt den Verbindungszustand sofort zurück; eine zuvor verbundene Seite kann keine veraltete Live-Anzeige hinterlassen. Abmeldung und widerrufene Sitzungen schließen ihre Abonnements. Diese Regeln gelten für jede autorisierte Rolle.

## Build- und Ausführungsmodi {#build--run-modes}

### Entwicklungsmodus {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Der RPC-Client verwendet eine relative `baseUrl`, sodass der Vite-Dev-Server den Daemon dafür proxyt (siehe `vite.config.ts`): `/netron/*` → `http://localhost:9801` (Daemon-HTTP) und `/ws` → der Netron-WebSocket-Transport des Daemons auf `:9802`. Der Daemon muss bereits laufen (`omnitron up`).

Der Dev-Server läuft bewusst auf `9810`, außerhalb von `9800`–`9803`. Früher forderte er `9802` an — den WebSocket-Port des Daemons —, sodass er nicht starten konnte, während der Daemon lief, mit dem er kommunizieren soll, und sein eigener `/ws`-Proxy auf sich selbst zurückverwies. Melden Sie sich mit demselben Konto an, das Sie auch für den Produktions-Build verwenden — die Migration `001_initial_schema` legt beim ersten Daemon-Start einen einzelnen `admin`-Benutzer mit dem Passwort `admin` an, und dieses Passwort muss vor einer externen Freigabe über Einstellungen → Sicherheit geändert werden. Solange diese Startkonfiguration aktiv ist, fällt der Start der Console auf Loopback zurück. Ein Master verweigert eine öffentliche TCP-/HTTP-/WebSocket-Registrierung, bis die Anmeldeinformationsprüfung bestätigt, dass das Standardpasswort nicht mehr akzeptiert wird; eine nicht verfügbare Prüfung verweigert die Veröffentlichung ebenfalls.

### Produktions-Build {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Das kompilierte Bundle landet in `webapp/dist/`. Es wird **nicht** direkt vom Daemon ausgeliefert — `omnitron webapp start` startet einen `omnitron-nginx`-Container, der `dist/` einbindet, auf `:9800` bereitstellt und als Reverse-Proxy `/netron/*` an den HTTP-Listener des Daemons (`:9801`) sowie `/ws` an dessen WebSocket-Transport (`:9802`) weiterleitet.

Ein laufender nginx-Container kann dieses Verzeichnis direkt lesen. Für die Validierung, während die Console Datenverkehr bedient, verwenden Sie den [isolierten Build](#publishing-console-updates) aus dem Stammverzeichnis des Omni-Repositorys. Das Ausgabeverzeichnis muss neu sein.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktivieren Sie Backend und Frontend gemeinsam, wenn eine Änderung RPC-Dienste hinzufügt. `OmnitronAccess` und `OmnitronTerminal` werden beim Start des Masters registriert; das Kopieren von Browser-Assets kann sie nicht aktivieren. Planen Sie den Daemon-Neustart um überwachte Workloads herum, prüfen Sie die neuen Dienste über die CLI und schalten Sie dann die ausgelieferten Assets um. Halten Sie das vorherige Frontend für ein Rollback bereit.

Erfassen Sie vor dem Neustart den Status und den Kindprozess-Zustand jeder Anwendung, nicht nur die aggregierte Online-Anzahl. Prüfen Sie, ob native ausführbare Dateien noch vorhanden sind, ob der installierte Abhängigkeitsgraph die vorgesehene Titan-Instanz auflöst und ob unveränderliche Runtime-Prüfungen bestanden werden. Langlebige Prozesse können gesund bleiben, nachdem ihre Abhängigkeiten auf der Festplatte mit einem Neustart inkompatibel geworden sind.

Bewahren Sie das vorherige Backend, Frontend, die Konfiguration, einen konsistenten Datenbank-Snapshot, Lockfiles sowie die tatsächlichen Abhängigkeitsartefakte auf. Eine Quellrevision oder ein Hash-Manifest allein kann eine nicht archivierte, entwicklungsverknüpfte Runtime nicht rekonstruieren. Ersetzen Sie nicht den alten Integritäts-Hash eines Experiments, um neue Abhängigkeiten zuzulassen; registrieren Sie eine eigene Fortsetzung und behalten Sie deren vorherige Ergebnisse bei.

Prüfen Sie nach der Aktivierung die effektiven Berechtigungen mit `omnitron access show`, vergleichen Sie jeden zuvor laufenden Prozess mit der Baseline und prüfen Sie zusätzlich zum Prozessstatus den Anwendungszustand (Health). Testen Sie Admin-, Operator- und Viewer-Ansichten, den Sitzungswiderruf sowie eine unabhängig verifizierte SSH-Verbindung. Vergewissern Sie sich, dass Vertrauensänderungen und Terminal-Lebenszyklusereignisse im Audit erscheinen. Entfernen Sie nach der Verifizierung temporäre Testkonten und schließen Sie Test-Shells.

### Webapp öffnen {#open-the-webapp}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron webapp build` | Kompiliert das Bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Startet den `omnitron-nginx`-Container für statische Dateien und Gateway (`-f`/`--force` erstellt ihn neu) |
| `omnitron webapp stop` | Stoppt und entfernt den nginx-Container |
| `omnitron webapp status` | Meldet, ob der Console-Container läuft bzw. gesund ist |
| `omnitron webapp open` | Öffnet die laufende Webapp im Systembrowser (startet sie zuerst, falls gestoppt) |

Alle Console-Lebenszyklus-Befehle unterstützen `--json` mit genau einem strukturierten Ergebnis ohne Fortschrittstext. Ein fehlgeschlagener Folgeschritt nach erfolgreichem Start wird als `outcome: "applied"` gemeldet, anstatt zu implizieren, die Console sei wieder gestoppt worden. Verwenden Sie `omnitron --json webapp status`, um den beobachteten Container-Zustand zu prüfen; siehe [CLI-Ausgabe und Lebenszyklus-Ergebnisse](./cli.md#webapp-console-ui).

## Projektwechsler {#project-switcher}

Die Kopfzeile zeigt den durch die aktuelle URL benannten Arbeitsbereich an. Nutzen Sie das Arbeitsbereichsmenü, um erneut zu einem Projekt zu wechseln. Das Öffnen eines Links zu einem anderen Projekt führt Sie zum Eigentümer der Ressource, auch in einem neuen Tab. Die Zurück-Schaltfläche des Browsers kehrt zur vorherigen Adresse und deren Stack-Filter zurück.

## Leere und nicht verfügbare Daten {#empty--error-states}

Ein abgeschlossener Bestand mit null Einträgen zeigt einen Leerzustand an. Ein initialer Lesefehler zeigt seinen Fehler sowie eine Aktion zum erneuten Versuchen an. Schlägt eine Aktualisierung nach einem früheren Erfolg fehl, kennzeichnen Seiten, die den letzten Messwert behalten, diesen als veraltet. Eine Zugriffsverweigerung leert geschützte Messwerte in der betroffenen Ansicht. Eine verspätete Antwort der vorherigen Ansicht kann sie nicht erneut befüllen. Prüfen Sie den aktuellen Arbeitsbereich und die Berechtigung, bevor Sie es erneut versuchen.

## Leistungsmerkmale {#performance-characteristics}

- **Code-Splitting** — jede Seite wird über `React.lazy` geladen.
- **HMR** — Vite + SWC; sofortiges Nachladen in der Entwicklung.
- **Polling + Push** — Seiten fragen den Daemon in einem Intervall ab, und der gemeinsame `zustand`-Echtzeit-Store wendet gepushte Ereignisse an; keine TanStack-/React-Query-Cache-Schicht.
- **WebSocket** für `OmnitronEvents`-Abonnenten — ein `DaemonWsClient`-Socket pro Tab.

## Neue Seite hinzufügen {#adding-a-new-page}

1. Legen Sie die Seite unter `src/pages/` ab und registrieren Sie ihre Lazy-Route in `src/routes/index.tsx`.
2. Deklarieren Sie den System- oder Projekt-Scope der Seite, die erforderlichen RPC-Berechtigungen und die Stack-Filter-Unterstützung in `src/routes/navigation.tsx`. Die Seitenleiste, die Befehlspalette und der Route-Guard lesen dieselbe Definition. Verwenden Sie den gemeinsamen Arbeitsbereichs-URL-Builder für Links zu Ressourcen.
3. Lesen Sie über den typisierten Netron-Dienst in `src/netron/client.ts`. Verwenden Sie das gemeinsame Inventar für Projektdaten und `usePolledResource` für unabhängig aktualisierte Messwerte wieder.
4. Testen Sie den direkten Einstieg, Arbeitsbereichswechsel sowie die Rolle mit den geringsten Rechten, die die Seite nutzen darf.

## Anti-Patterns {#anti-patterns}

- **Geheimnisse in `localStorage` speichern.** Verwenden Sie dort nur das Authentifizierungstoken; für echte Geheimnisse ist `OmnitronSecrets` des Daemons der richtige Ort.
- **Polling statt Abonnieren.** Wenn `OmnitronEvents` die Änderung bereits aussendet, nutzen Sie es — das erspart dem Daemon viele RPC-Roundtrips.
- **Umgehen von `AuthGuard`.** Jede geschützte Route sollte innerhalb des `<AuthGuard>`-Wrappers liegen; Ad-hoc-Authentifizierungsprüfungen pro Seite driften auseinander.
- **Den Daemon direkt mit `fetch` aufrufen.** Verwenden Sie die typisierten Service-Proxys aus `src/netron/client.ts` — sie übertragen das Bearer-Token und liefern Ihnen End-to-End-Typen aus den Daemon-DTOs.

## SSH- und Rollenverwaltung {#ssh-and-role-administration}

[SSH-Arbeitsbereich](./terminal.md) bietet unabhängige Terminal-Tabs, eine geteilte Ansicht, eine Suche, eine Einfügeprüfung sowie einen gemeinsamen CLI-/Backend-Lebenszyklus über Xec. Er wird per Lazy Loading geladen und bleibt nach der ersten Verwendung über Navigationswechsel hinweg eingehängt.

[Zugriff](./access.md) zeigt jeder menschlichen Rolle die Richtlinie des laufenden Daemons an. Administratoren können Konten anlegen, Rollen ändern und Sitzungen widerrufen. Kontoänderungen und die zugehörigen Audit-Zeilen werden gemeinsam festgeschrieben; Abfragen des Kontoverzeichnisses geben niemals Passwort-Hashes oder Secrets für den zweiten Faktor zurück.

## Kompakte Navigation und Scrollen {#compact-navigation-and-scrolling}

Console-Seiten verwenden eine einzelne Breadcrumb-Leiste zur Orientierung und Navigation. Eine ausgeblendete Überschrift der ersten Ebene sowie der Titel des Browser-Tabs behalten den Seitennamen für die Barrierefreiheit bei. Übergeordnete Breadcrumbs nutzen clientseitiges Routing, sodass beim Navigieren zwischen Bereichen eingehängte Arbeitsbereiche und deren SSH-Sitzungen erhalten bleiben. Seitenaktionen verbleiben neben der Leiste; Inhaltsüberschriften kennzeichnen weiterhin Karten und Unterabschnitte.

Der aktive Eintrag in der Seitenleiste kennzeichnet den Bereich, zu dem die geöffnete Ressource gehört. Übergeordnete Breadcrumbs verlinken auf Bestandsübersichten, die der Operator lesen kann. Die Zurück-Schaltfläche des Browsers stellt die verweisende Seite mit ihrem ursprünglichen Arbeitsbereich und Filter wieder her.

Die Anwendungshülle füllt den verfügbaren Viewport aus. Kopfzeile, Navigation und Statusleiste bleiben innerhalb des Fensters, während reguläre Seiten im Hauptbereich scrollen. SSH-Bereiche und die Topologie-Zeichenfläche verwalten ihr eigenes internes Scrollen. Auf schmalen Bildschirmen blendet die Statusleiste sekundäre Details schrittweise aus, behält jedoch Verbindungs- und Anwendungszustand bei. Prism-Theme-Tokens liefern die Farben für Terminalhintergrund, Text, Cursor und Auswahl.


### Rückmeldung bei Vorgängen {#feedback-for-operations}

Von Benutzern ausgelöste Vorgänge reagieren unmittelbar am Ort der Aktion. Das gemeinsam genutzte `OperationStatus` der Console zeigt den Namen des Vorgangs, den relevanten Kontext und die verstrichene Wartezeit an; MUI-Lade-Buttons verhindern mehrfache Übermittlungen. Nach zehn Sekunden weist der Status ausdrücklich darauf hin, dass noch auf eine Bestätigung gewartet wird. Dabei handelt es sich um Warteindikatoren, nicht um Fortschrittsschätzungen. Screenreader erhalten den Vorgangsstatus ohne sekündliche Sprachausgabe; Einstellungen für reduzierte Bewegung werden berücksichtigt.

SSH-Verbindungsaufbau und -trennung, das Öffnen und Speichern von Dateien, Übertragungssteuerungen, Konto- und Rollenänderungen, Stack-Importe, Topologie-Lesevorgänge/-Pläne/-Änderungen, das Speichern von Automatisierungsdefinitionen, die Release-Bereinigung sowie manuelle Node-Aktualisierungen verwenden diese Rückmeldung. Fehler verbleiben in dem Dialog oder Arbeitsbereich, in dem der Vorgang angefordert wurde. Mutationen werden nicht automatisch wiederholt. Ein Request-Timeout darf nicht als Beleg dafür dargestellt werden, dass der Remote-Vorgang fehlgeschlagen ist oder abgebrochen wurde.

Während einer Hintergrundaktualisierung kann die aktuelle autorisierte Ansicht den letzten erfolgreichen Stand beibehalten. Eine explizite Aktualisierung zeigt einen eigenen Wartezustand an. Übertragungen übernehmen den Byte-/Dateifortschritt vom Daemon; ein Upload, der auf seine Veröffentlichung wartet, bedeutet nicht allein deshalb einen Abschluss, weil alle Bytes übertragen wurden.

Der Designvertrag ist für jede neue Aktion derselbe: sofortige Rückmeldung, ein wahrheitsgemäßer Wartezustand, ein bestätigtes Ergebnis oder ein handlungsleitender Fehler sowie Details auf Abruf. Halten Sie die primäre Rückmeldung direkt beim auslösenden Steuerelement und vermeiden Sie doppelte Banner und Dialoge. Ein unbekannter Abschluss ist ein eigenständiger Zustand, niemals ein Erfolg oder eine erfundene Prozentangabe. Tastaturfokus und barrierefreie Statusansagen sind Teil der Aktion und kein zusätzlicher Interaktionsmodus.

CLI und Agenten müssen dieselben Ergebniskategorien und Diagnose-IDs erhalten wie die Console. In HTTP-RPC unterscheiden stabile numerische Fehlercodes zwischen verweigertem Zugriff (403), verlorener Identität (401), Konflikten (409) und nicht verfügbarer Autorität (503). Weder ein Ladekreis noch eine englische Fehlermeldung sind ein Automatisierungsvertrag.

### Ein erweitertes Log-Ereignis lesen {#reading-an-expanded-log-event}

Ein erweitertes Ereignis setzt die ausgewählte Zeile auf derselben Fläche fort, mit einem schmalen Level-Akzent und sauber ausgerichtetem Kontext, getrennt durch dünne Trennlinien. Mehrzeilige Meldungen behalten Zeilenumbrüche bei und lange Tokens werden innerhalb des Viewports umgebrochen. In schmalen Fenstern rückt die Meldung unter Zeitstempel, Anwendung und Level, und Metadatenfelder werden gestapelt.

**Enter** oder die **Leertaste** auf der Zeile erweitert das Ereignis. **Escape** klappt das Ereignis wieder ein und setzt den Fokus zurück auf das Aufklappelement. Anwendungsfelder, Ereignis- und Erfassungszeiten, Quell-Stream, Trace und Labels bleiben lesbar, ohne eine JSON-Karte öffnen zu müssen. **Rohereignis** zeigt den vollständigen Originaldatensatz einschließlich Erfassungssequenz und Empfangsmetadaten an. **JSON kopieren** kopiert diesen Datensatz und meldet Fehler der Zwischenablage mit einer markierbaren Text-Ausweichansicht.

### Tabellen, Filter und Overlays {#tables-filters-and-overlays}

Die gemeinsam genutzten Prism-Komponenten `Table` und `AdminDataTable` kapseln horizontales Scrollen innerhalb von `TableViewport`. Fokussieren Sie einen benannten Tabellenbereich, um mit der Tastatur zu scrollen; Zeilen mit `onRowClick` akzeptieren ebenfalls Enter und die Leertaste, ohne verschachtelte Links oder Schaltflächen abzufangen. Die Paginierung bleibt außerhalb der scrollenden Zeilen und ordnet sich neu an, wenn ihr Container schmal ist. `maxHeight` begrenzt die Zeilen, nicht die Paginierung. Die Console gibt breiten Betriebstabellen eine lesbare Mindestbreite, anstatt ihre Spalten in das Fenster zu quetschen.

Audit ist ein ausschließlich für Administratoren zugänglicher Verlauf von Control-Plane-Aktionen über Projekte hinweg; die Arbeitsbereichsauswahl schränkt ihn nicht ein. Ressourcen-, Aktions- und Akteursfilter sind explizit. Jede Zeile zeigt einen kompakten Zeitstempel, die Aktion, das Ergebnis und den Akteur. Erweitern Sie eine Zeile per Klick, Enter oder Leertaste, um die genaue Zeit, Ressource, Herkunft und strukturierte Details über denselben Feld-Renderer wie bei Anwendungslogs zu lesen. Escape klappt die Details wieder ein. Lange Bezeichner werden innerhalb der Zeile umgebrochen.

Akteurs-Badges bewahren die Unterscheidung zwischen **Lokaler Client** (`omnitron-local`, CLI oder MCP, zugelassen über den privaten Unix-Socket), **System** (eigene Aktion des Daemons), **Dienst** (ein anderer Control-Plane-Principal) und **Benutzer** (ein Console-Konto). Die vollständige gespeicherte Identität bleibt in den Details verfügbar; ein Badge erfindet keinen Benutzernamen und führt keine unterschiedlichen Principals zusammen.

**Ältere laden** friert die sichtbare Seite ein und folgt der ID des letzten Eintrags. Der Server sortiert gleiche Zeitstempel nach der ID und vergleicht Zeitstempel innerhalb von PostgreSQL, sodass die geringere Zeitstempelpräzision von JavaScript keine Datensätze überspringen kann. **Fortsetzen** oder **Aktualisieren** kehrt zur neuesten Seite zurück. Ein gelöschter Cursor erfordert eine Aktualisierung; ein nicht verfügbarer Verlauf wird nicht als leerer, fehlerfreier Audit-Trail dargestellt. Strukturierte Details sind begrenzt und Zugangsdaten werden sowohl beim Schreiben als auch beim Lesen geschwärzt, einschließlich verschachtelter Arrays aus älteren Datensätzen. Historische `[object]`-Platzhalter können keine Informationen wiederherstellen, die nie gespeichert wurden.

Zugriff verwendet ein kompaktes Kontoaktionsmenü, eine einklappbare Rollenreferenz und eine löschbare Berechtigungssuche mit explizitem Zustand für fehlende Treffer. Berechtigungen stammen weiterhin vom Daemon; eine visuelle Neuanordnung ändert die Richtlinie nicht.

Formulare und Menüs erben die MUI-Überschreibungen von Prism. Dialoge füllen kleine Viewports mit `100dvh` aus; ihr Inhalt scrollt, während Aktionsschaltflächen erreichbar bleiben. Lange Menübeschriftungen brechen um, Formularpaare werden auf kleinen Fenstern gestapelt und sekundäre Kontoaktionen geben den Tastaturfokus beim Schließen an ihren Auslöser zurück. Öffnen Sie einen Bestätigungsdialog, um einen Vorgang zu prüfen; das bloße Öffnen eines Menüs oder Formulars führt ihn nicht aus.

Die Arbeitsbereichsauswahl nutzt dasselbe MUI-Menü und dieselben Prism-Abstände wie Zeilenaktionen, Select-Steuerelemente und Kontextmenüs. Menügruppen haben symmetrische Trennlinienabstände, und das Menü scrollt innerhalb des Viewports als ein einzelner Tastaturbereich. Pfeiltasten wechseln zwischen den Einträgen; Pos1/Ende springen an Anfang bzw. Ende. **Projekt hinzufügen** öffnet das vorhandene Registrierungsformular und wird nur mit `OmnitronProject.addProject` angeboten; das Öffnen des Formulars registriert noch nichts.

Führen Sie alle Console-Tests mit `pnpm --dir apps/omnitron/webapp test` aus. Dieser Befehl umfasst sowohl `test/webapp` als auch kolokalisierte `webapp/src`-Tests mit denselben Aliasen wie die Paket-Suite, einschließlich realer Verbindungspunkte von Topologie-Nodes.

Die Console übergibt das gemeinsam genutzte `omnitronTheme` von Prism an `PrismProvider`. Das Theme liefert die hellen und dunklen Oberflächen, die Komponentengeometrie und die Interaktionszustände.

## Automatisierungs-Arbeitsbereich {#automation-workspace}

Administratoren verwenden **Pipelines**, um Task-Abhängigkeiten zu bearbeiten, Ausführungsziele auszuwählen und vor dem Start eines Laufs eine exakte Definition zu prüfen. Öffnen Sie einen aufgezeichneten Lauf, um dessen Schritte und Ausgaben zu inspizieren. [Pipeline-Ausführung und -Wiederherstellung](./automation.md)

**Flows** verbindet Quellen, Entscheidungen und Ausgaben. Ein Administrator kann ein Beispielereignis testen und eine vorgeschlagene Auswirkung prüfen, bevor der Graph im ausgewählten Arbeitsbereich aktiviert wird. [Ereignis-Flow erstellen](./flows.md)

**Agent Studio** verbindet einen Operator über lokale Subscription-Konnektoren mit einem Team. Im System-Arbeitsbereich kann ein Interview einen Projekt-Starter empfehlen. In einem Projekt-Arbeitsbereich gehört die Konversation zu diesem Projekt und kann auf einen Stack beschränkt werden. Der Operator prüft den Vorschlag. Dateierstellung und Deployment nutzen die Berechtigungen und den Prüfprozess der jeweiligen Dienste. [Agent Studio ausprobieren](./studio.md#try-agent-studio)

## Watch-Konfiguration {#watch-configuration}

Beim erneuten Aktivieren von Watch wird die zuletzt akzeptierte Boot- oder Reload-Konfiguration des Daemons verwendet, einschließlich einer Konfiguration, die aus einem registrierten Projekt ausgewählt wurde. Es wird keine unzusammenhängende Konfiguration aus dem Arbeitsverzeichnis des Aufrufers neu ermittelt. Build-Watcher für registrierte Anwendungen erscheinen im selben Watch-Status wie klassische Datei-Watcher.

Das Lesen von Definitionen, initiale Builds und Watch-Rebuilds lösen Compiler-Quelllabels und Diagnosen relativ zum Quelleintrag auf. Sie hängen nicht vom Arbeitsverzeichnis des Controller-Prozesses ab. Quellcode von Workspace-Paketen wird nach derselben Auflösungsrichtlinie kompiliert; installierte Pakete behalten ihre Runtime-Abhängigkeitsidentität.


## Datei-Arbeitsbereich {#file-workspace}

[Dateien](./files.md) bietet zwei unabhängige, in Tabs organisierte Node-Speicherorte, versionsgeprüfte Textbearbeitung und dauerhafte Node-übergreifende Kopien. Prism-Tabs und Tabellen-Viewports teilen sich die Console-Shell; CodeMirror wird erst geladen, wenn ein Dokument geöffnet wird. Schmale Fenster behalten beide Bereiche hinter einem A/B-Umschalter bei. Der Standard-Export ist `/`, begrenzt durch die Administrator-Autorisierung und das OS-Konto des Daemons; die Node-Konfiguration kann Stammverzeichnisse einschränken, schreibschützen oder den Zugriff deaktivieren. Bei Auswahl eines Verzeichnisses stehen explizite Archivdatei- sowie Pack-and-Restore-Modi zur Verfügung, wobei die Formate auf den ausgewählten Nodes geprüft werden. Der Übertragungsfortschritt unterscheidet zwischen Snapshots, Kodierung, Netzwerk-Bytes, Wiederherstellung und unvollständiger Veröffentlichung; bei Bereinigungsfehlern bleibt eine dedizierte Aktion zum erneuten Versuch erhalten.


## Gemeinsame API-Verträge {#shared-api-contracts}

Console und CLI teilen sich die von `@omnitron-dev/omnitron/dto/services` exportierten Wire-Verträge. Backup-Abdeckung, Audit-Abfragen, Node-Zustand, Rollout-Fortschritt und Release-Build-Fortschritt sind in der gemeinsamen DTO-Schicht deklariert; die Daemon-Implementierungen verwenden dieselben Definitionen. Bestehende Service-Typ-Exporte bleiben aus Kompatibilitätsgründen verfügbar. Das Typechecking der Console lädt keine Daemon-, Datenbank- oder Service-Implementierungen, und ein Compiler-Graph-Regressionstest erzwingt diese Grenze.

## Console-Updates veröffentlichen {#publishing-console-updates}

Aus einem Quellcode-Checkout heraus führt `pnpm --filter @omnitron/console build`
vor dem Veröffentlichen eine Typprüfung durch und erstellt den Build in einem
temporären Verzeichnis. `omnitron webapp build` verwendet denselben Pfad. Dabei
wird niemals zugelassen, dass Vite das von nginx ausgelieferte Verzeichnis leert.

Assets mit Hash werden aufgenommen, bevor das neue HTML atomar ersetzt wird,
während das eingehängte Verzeichnis bestehen bleibt. Bestehende URLs können
ihre Bytes nicht ändern. Der Publisher bewahrt mindestens drei Generationen und
eine siebentägige Aufbewahrungsfrist auf; die Bereinigung entfernt nur Dateien,
die im Veröffentlichungsregister („Publication Ledger“) verzeichnet sind und
deren Bytes unverändert geblieben sind. Unbeteiligte Dateien werden niemals
gelöscht. Das Register und ein exklusiver Schreib-Lock liegen neben `dist`,
außerhalb des Web-Roots. Ein abgebrochener Publisher hinterlässt einen Lock mit
seiner PID zur Überprüfung; stellen Sie sicher, dass der Prozess beendet wurde,
bevor Sie ihn entfernen.

Der Runtime-Freezer lehnt ein Paket ab, das ein `webapp`-Verzeichnis ohne
`webapp/dist/index.html` enthält. Binden Sie die vollständige vorab gebaute
Console vor dem Einfrieren ein; ein bewusst Headless-betriebenes Paket lässt
`webapp` vollständig weg. Verändern Sie niemals eine versiegelte Runtime, um
fehlende Assets hinzuzufügen: Erstellen Sie ein vollständiges Artefakt,
verifizieren Sie es, aktivieren Sie es dann über den
[Backend-Handoff](./backend-handoff.md)-Workflow und gleichen Sie den
Console-Container mit `omnitron webapp start` ab.

Nur erfolgreiche Asset-Antworten werden zwischengespeichert: URLs mit
Inhalts-Hash sind unveränderlich; Assets ohne Hash erfordern nach einer Stunde
eine Revalidierung. Fehlgeschlagene Antworten, einschließlich fehlender Chunks
(404), verwenden `Cache-Control: no-store`. Dies verhindert, dass eine
vorübergehend fehlende Datei einen Browser nach der Wiederherstellung auf einer
fehlgeschlagenen Route festhält. Browser, die solche Fehler aus älteren
Versionen zwischengespeichert haben, erfordern möglicherweise ein erzwungenes
Neuladen (Hard Reload).

Ein geöffneter Tab behält seinen geladenen Build bei. Console vergleicht seine
Build-ID mithilfe des
[Prism-Update-Monitors](../frontend/prism/components.md#update-notices) mit der
Version in `/console-version.json`. Zwei Hinweise bieten aus unterschiedlichen
Gründen **Neu laden** an:

- **Console-Update verfügbar.** Der Server hat eine andere Build-ID gemeldet.
- **Diese Seite konnte nicht geladen werden.** Eine Ressource konnte nicht
  geladen werden. Prüfen Sie die Verbindung, bevor Sie davon ausgehen, dass ein
  neuer Build verfügbar ist.

Eine fehlgeschlagene Route lässt geöffnete Editoren und Terminals eingehängt.
Speichern Sie Ihren Entwurf und prüfen Sie ausstehende Vorgänge, bevor Sie
**Neu laden** wählen. Der Schutz vor ungesicherten Änderungen des Dateieditors
gilt auch für ein explizites Neuladen. Console aktualisiert die Seite nicht
automatisch und wiederholt keinen Befehl.

Verwenden Sie im Omni-Quellcode-Stammverzeichnis
`pnpm exec xec build-console --out-dir` mit einem neuen Zielverzeichnis, um einen
Kandidaten zu prüfen, zu bündeln und zu kennzeichnen. Um aus einem geprüften
Checkout zu veröffentlichen, führen Sie den folgenden Befehl aus. Er erstellt den
Build erneut und aktualisiert `webapp/dist` dieses Checkouts.

```bash
pnpm exec xec build-console
```

Bewahren Sie den vorherigen geprüften Checkout, den Lock und die Assets für eine
Wiederherstellung auf. Ein reines Console-Update startet weder den Daemon noch
Anwendungen oder Experiment-Worker neu. Die Aktualisierung von Backend-Code
bleibt ein separater
[Daemon-Wartungsvorgang](./daemon.md#updating-a-source-runtime).

Console konfiguriert die von Prism verwendete Diagramm-Engine mit den
Linien-/Flächen- und Balken-Renderern, Legenden, Tastaturinteraktion,
Symbolleiste, Exporten und Annotationen. Andere Prism-Konsumenten behalten ihre
Standard-Engine bei. Fügen Sie weitere Diagramm-Importe in `src/charts.ts` von
Console hinzu, wenn Sie einen anderen Diagrammtyp einführen. MUI/Emotion-Chunks
bewahren die Quell-Initialisierungsreihenfolge; testen Sie die gebaute App nach
Änderungen an den Chunking-Regeln im Browser und verlassen Sie sich nicht
allein auf einen erfolgreichen Exit-Code des Bundlers.

Die Publisher-Regressionstest-Suite deckt unterbrochene HTML-Ersetzungen,
bestehende Assets geöffneter Tabs, Konflikte bei unveränderlichen URLs und
begrenzte Aufbewahrung ab. Führen Sie sie mit
`pnpm --filter @omnitron-dev/omnitron test:console-publication` aus.

### Historische Abdeckung in der Node-Diagnose {#historical-coverage-in-node-diagnostics}

Die Replikationsanzeige trennt eine fehlerfreie aktuelle Warteschlange von der
Abdeckung aus der Zeit vor dauerhaften Empfangsbestätigungen. Klappen Sie
**Verlauf vor Empfangsbestätigungen · Abdeckung und Lücken** aus, um jeden
geprüften Quellbereich, geprüfte/erwartete Zeilen, vorhandene und
wiederhergestellte Datensätze, Verifizierungszeitpunkt, beibehaltene Präzision
sowie nicht verfügbaren früheren Verlauf einzusehen. Dies nutzt dieselben
Nachweise wie `omnitron node check`; siehe das
[Wiederherstellungsverfahren](./cluster.md#history-before-delivery-receipts).

Wenn eine geprüfte Wiederherstellung eine bekannte Lücke schließt, zeigt der
aufklappbare Bereich deren Erklärung, den Verifizierungszeitpunkt und die
separate Nachweisquelle an. Das ursprüngliche Audit bleibt verfügbar; eine
ungelöste Warnung wird durch eine fehlerfreie aktuelle Warteschlangenanzeige
nicht gelöscht.


### Live-Log-Tail und vollständiger Verlauf {#live-log-tail-and-complete-history}

Die Anwendungskarte startet mit bis zu 200 Logeinträgen. Mit einem Cursor fragt
der Live-Tail im Zwei-Sekunden-Takt ein begrenztes Fenster von bis zu 50
passenden Ereignissen pro Abfrage ab und hält bis zu 2.000 Zeilen im Browser
vor. Ein vollständig gefülltes Fenster wird explizit markiert: Ein Laststoß
kann das übersteigen, was der Tail anzeigt. Verwenden Sie einen historischen
Zeitraum und Paginierung für den vollständigen gespeicherten Datenbankbestand,
einschließlich verspätet eintreffender Ereignisse mit früheren
Quell-Zeitstempeln. Die Erfassungs-/Journal- und
Datenbank-Bestätigungsindikatoren beschreiben die dauerhafte Speicherung
unabhängig von dieser begrenzten Anzeige. Ein gesunder Ingestion-Indikator
bedeutet nicht, dass aktuell jede gespeicherte Zeile auf dem Bildschirm
angezeigt wird.


### Releases und aktuelle Deployments {#releases-and-current-deployments}

Die Ansicht **Deployment-Status** unter Releases und Stack-Details kombiniert
das vorhandene Projektinventar mit dem Deployment-Verlauf. Sie zeigt für jeden
Stack die tatsächliche Anzahl laufender/konfigurierter Anwendungen sowie die
Erreichbarkeit der Nodes an. Das zuletzt aufgezeichnete Deployment ist separat
datiert und verlinkt. Die Anzahl der auf dem Controller gespeicherten Artefakte
richtet sich nach dem ausgewählten Projektfilter. Das Erstellen eines Artefakts
startet keinen Stack.

**Verlauf: Test** ist eine neutrale historische Kennzeichnung. **Git: kein
Remote-Branch** beschreibt eine Beobachtung aus der Versionskontrolle zur
Build-Zeit, kein lokales Deployment. Prozesse, die ihr aktuelles Release nicht
bestätigen, zeigen **Aktuelles Release nicht gemeldet** an. Fehlgeschlagene
Lesevorgänge und nicht erreichbare Nodes bleiben unbekannt.
Inventar-Aktualisierungen verwenden den gemeinsamen Workspace-Store wieder; ein
Projektwechsel verwirft verspätete Antworten des alten Workspace.

Verifizierte Start-Nachweise erscheinen getrennt vom Deployment-Verlauf, mit
Abdeckung pro Node und konkreten Gründen für fehlende oder widersprüchliche
Nachweise. **Installierte Dateien prüfen** startet einen expliziten
schreibgeschützten Vergleich mit aufbewahrten Archiven. Die Aktion zeigt den
Fortschritt an und hält ihr mit Zeitstempel versehenes Ergebnis von der
Start-Identität getrennt: Geänderte installierte Dateien, mehrdeutige
Basis-Releases und nicht unterstützte Node-Backends werden nicht zu einem
verifizierten laufenden Release. Übereinstimmende Einstiegspunkte werden als
Teilprüfungen gekennzeichnet, nicht als vollständige Installationsintegrität.

`omnitron release status <project>` nutzt dasselbe Lesemodell; fügen Sie
`--inspect-installed` für denselben bedarfsweisen Datenträgervergleich hinzu.
Siehe
[Releases und Verifizierung](./releases.md#understand-what-is-built-and-what-is-running)
für die Nachweisgrenzen, das JSON-Format und die Exit-Codes.

## Siehe auch {#see-also}

- [CLI](./cli.md) — dieselbe Bedienoberfläche über das Terminal
- [Services-Referenz](./services-reference.md) — jeder RPC, den die Webapp
  nutzt
- [Architektur](./architecture.md) — wo die Webapp angesiedelt ist
- [Prism](../frontend/prism/index.md) — stellt den von der Webapp verwendeten
  `@omnitron-dev/prism/netron`-RPC-Client sowie ausgewählte UI-Komponenten
  bereit (der Großteil der UI basiert auf MUI)
- [netron-browser](../frontend/netron/browser.md) — der zugrunde liegende
  Browser-RPC-Transport, auf dem der netron-Client von Prism aufbaut
