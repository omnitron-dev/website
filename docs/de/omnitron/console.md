---
sidebar_position: 11
id: "de/omnitron/console"
slug: "/de/docs/omnitron/console"
title: "Web-Konsole"
description: "Finden Sie die richtige Anwendung, werten Sie Readiness und Metriken gemeinsam aus und vergleichen Sie eine Console-Ansicht mit einer schreibgeschützten CLI-Prüfung."
locale: "de"
canonicalId: "omnitron/console"
canonicalSha256: "2c4ba039f41c1cdb"
---

# Web-Konsole {#web-console}

Console hilft Ihnen, zwei unterschiedliche Fragen zu beantworten. **Ist der Prozess online?**
Prüfen Sie dessen Instanz und Generation. **Kann er Traffic verarbeiten?** Untersuchen Sie die
Readiness-Prüfungen der Anwendung und deren aktuellste Beobachtung.

Führen Sie auf einer Installation, die Sie betreiben, zuerst `omnitron webapp status` aus. Wenn
Console läuft, öffnen Sie die URL aus diesem Bericht und melden Sie sich an. Die Kurzform
`omnitron webapp open` kann zudem eine temporäre Console starten, falls sie gestoppt ist.
Verwenden Sie den Statusbefehl für eine schreibgeschützte Prüfung.

Dieser Leitfaden orientiert sich an der [Console 0.4.51](https://github.com/omnitron-dev/omni/tree/v0.4.51/apps/omnitron/webapp).
Sie verwendet dieselben Netron-RPC-Dienste wie die CLI. Der ausgewählte Workspace
und Ihre Berechtigungen bestimmen, welche Daten und Aktionen verfügbar sind.

## Eine Warnung auslesen {#read-a-warning}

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
4. Nutzen Sie **View logs** in der Anwendungsübersicht, um das Zeitintervall
   rund um die Warnung zu untersuchen. Prüfen Sie, ob sich die Warteschlange
   leert, bevor Sie einen Neustart in Betracht ziehen. Die Anzahl allein sagt noch nicht aus,
   ob die Indexierung ins Stocken geraten ist.

Für eine zweite Ansicht desselben Stacks verwenden Sie den
[schreibgeschützten Befehls-Builder](./cli.md#inspect-one-stack) mit dem Projekt
`sample` und dem Stack `staging`. Falls einer der Namen von Ihrem aktuellen
Ziel abweicht, wechseln Sie zuerst den Workspace.

### Welchen Start lese ich gerade? {#which-launch}

Lesen Sie in der lokalen Anwendungskarte **Runtime → Generation** zusammen mit dem
Controller-Handle und der Prozess-ID ab. Eine Anwendung kann ihren Namen über einen
Neustart hinweg behalten. Prüfen Sie diese drei Bereiche, bevor Sie eine Schlussfolgerung ziehen.

| Bereich | Was die Anzeige abdeckt | Nächste Schritte |
| --- | --- | --- |
| **Overview** | Prozessstatus und Readiness sind getrennt. Ein Bericht aus einer anderen Generation kann diesen Start nicht verifizieren. | Lesen Sie Warnungen und Fehler zuerst. Wenn der Bericht abgelaufen oder die Aktualisierung fehlgeschlagen ist, prüfen Sie den Zeitstempel, bevor Sie sich auf frühere Ergebnisse verlassen. |
| **Logs** | Das Tail folgt dem lokalen Anwendungshandle. Es kann mehrere Starts umfassen. | Vergleichen Sie die Zeitangaben mit dem Start. Verwenden Sie **Pause**, um ein stabiles Zeitfenster zu lesen, und **Refresh logs**, um einmalig abzurufen. |
| **Metrics** | Die Aggregation gilt für das lokale Handle. CPU- und Speicherhistorie erfordern eine gesonderte Berechtigung. | Wählen Sie **History** und dann **Data** für die neuesten, durchschnittlichen und maximalen Werte. Ein Bindestrich bedeutet, dass aktuell kein Messwert vorliegt. Eine Null bedeutet eine gemessene Null. |

**View logs** setzt den Fokus auf den Tab „Logs“. Setzen Sie ein Lesezeichen für die Anwendungs-URL
mit `?tab=logs` oder `?tab=metrics`. Suchtext bleibt außerhalb der URL.
Das Wechseln der Bereiche stoppt die Hintergrundabrufe des vorherigen Bereichs.

## Workspace- und Stack-Umfang {#workspace-and-stack-scope}

**Omnitron** zeigt den Controller und seine lokalen Prozesse an. **Projects** öffnet die Registry. Wählen Sie ein Projekt aus, um mit dessen Stacks, Anwendungen und Deployments zu arbeiten. Seiten wie **Logs** und **Topology** stehen in beiden Workspaces zur Verfügung und zeigen das entsprechende Inventar an.

Angenommen, die Projekte `reports` und `billing` betreiben beide eine Anwendung namens `api` in einem `dev`-Stack. Öffnen Sie in der System-**Overview** die Zeile `reports/dev/api`. Das Ziel ist `/projects/reports/apps/dev/api`. Der Header identifiziert das Projekt und **Applications** ist in der Seitenleiste aktiv. Mit Inventarzugriff öffnet der übergeordnete Breadcrumb die Anwendungsliste. Ein geteilter Link, ein neuer Tab und ein Neuladen verweisen alle auf dieselbe Anwendung. Die Zurück-Schaltfläche des Browsers führt zu dem Workspace zurück, von dem Sie gekommen sind.

Wählen Sie **All stacks** für das vollständige Inventar eines Projekts. Wählen Sie einen Stack aus, um die Listen einzugrenzen, zum Beispiel `/projects/reports/apps?stack=dev`. Stack-Details haben eine eigene Adresse, etwa `/projects/reports/stacks/dev`. Ein Release gehört zu seinem Build-Projekt und kann Beobachtungen aus mehreren Stacks enthalten. Die Auswahl eines Stacks grenzt diese Beobachtungen ein und legt das anfängliche Deployment-Ziel fest.

Das Workspace-Badge zählt die Stacks des Projekts. Die Fußzeile fasst den aktuellen Umfang zusammen. Auf schmalen Bildschirmen zeigt der Header nur den Stack-Namen an. Öffnen Sie den Selektor, um einen langen Namen vollständig zu lesen.

## Konsistente Platzierung von Aktionen {#consistent-action-placement}

Horizontale Karten- und Zeilensteuerelemente platzieren das Entfernen am vorderen Rand, mit zusätzlichem
Abstand vor regulären Befehlen. Kartenfußzeilen halten diese regulären Befehle
am hinteren Rand zusammen, und Gruppen brechen auf schmalen Bildschirmen um. Reine Icon-Steuerelemente
kennzeichnen ihre Aktion und Ressource für unterstützende Technologien.

Überlaufmenüs verwenden die gemeinsame Komponente `RowActions`: reguläre Befehle zuerst,
destruktive Befehle zuletzt hinter einer Trennlinie. Die Tastaturnavigation folgt dieser
Reihenfolge und Escape kehrt zum Auslöser zurück. Bestätigungsdialoge belassen Abbrechen
vor der expliziten destruktiven Bestätigung. Das Neuanordnen von Steuerelementen entfernt niemals
Rollenprüfungen, Eigentümerbeschränkungen, deaktivierte Zustände oder Bestätigungsschritte.

## Einheitliches Tastaturmodell {#one-keyboard-model}

Console verwendet drei Fokusebenen: **Console → Workspace-Bereich → Steuerelement**.
Der sichtbare Fokusring markiert das aktive Steuerelement; die Dateiauswahl ist unabhängig vom
Cursor. Die Befehlspalette nutzt dieselbe autorisierte Navigation wie die Seitenleiste.
Tastaturbefehle rufen die vorhandenen Aktionen auf und wahren Berechtigungsprüfungen,
Bestätigungsdialoge sowie deaktivierte Zustände.

| Bereich | Tasten | Aktion |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Verfügbare Seite oder Befehl suchen |
| Console | Ctrl/Cmd+/ | Tastaturübersicht öffnen |
| Bereiche | F6 / Shift+F6 | Vorwärts / rückwärts zwischen Navigation, Werkzeugen, Tabellen und Workspaces wechseln |
| Aktuelle Ansicht | `/`, R | Verfügbare Suche fokussieren; aktuelle Ansicht aktualisieren |
| Steuerelemente | Tab / Shift+Tab | Zwischen Steuerelementen wechseln; Pfeiltasten bedienen Tabs und Menüs |
| Tabellen | Up/Down, Home/End, Page Up/Down | Zeilen durchsuchen; Enter öffnet, Space wählt aus, Escape kehrt zum Viewport zurück |
| Dateiliste | Tab / Shift+Tab | Ein Panel in seiner Dateiliste betreten; A/B wechseln, auch auf schmalen Bildschirmen |
| Dateien | Escape | Zwischen der Dateiliste und ihren Steuerelementen wechseln |
| Dateiliste | Shift+Up/Down, Space, Ctrl/Cmd+A | Auswahl erweitern, Datei umschalten, geladene Einträge auswählen |
| Dateien | Enter, Left/Right, Alt+Left/Right | Öffnen, übergeordnetes/ausgewähltes Verzeichnis, Verzeichnisverlauf |
| Dateien | Ctrl/Cmd+L | Aktuellen Pfad bearbeiten |
| Dateien | F2, F4, F5, Delete | Umbenennen, öffnen/bearbeiten, ins andere Panel kopieren, in den Papierkorb verschieben |
| Logs | Home | Zu den neuesten angezeigten Logs springen |
| Topologie | 0, 1 | Graphen einpassen, lesbaren Maßstab wiederherstellen |

Wenn Sie ein Dateipanel per Tab aus der Seitenleiste, per F6 oder per programmatischem Fokus betreten, landet der Fokus auf
seiner Dateiliste, genau wie beim Auswählen einer Zeile mit dem Zeiger. Tab wechselt dann zwischen A und B.
Escape wechselt in die Panel-Werkzeuge, wo die normale Tab-Navigation verfügbar ist; Escape
kehrt zur Liste zurück. Ein Klick auf ein Eingabefeld oder einen Selektor behält bewusst sein
natives Verhalten bei. F6 wechselt zwischen Workspace-Bereichen, ausgenommen verschachtelte Breadcrumbs.
Es verlässt auch die SSH-Eingabe; in einem Editor-Dialog durchläuft es die Tabs, Werkzeuge
und das Dokument dieses Dialogs, niemals Hintergrundsteuerelemente. Deren weitere Tastenkürzel und Texteingaben bleiben bei dieser Oberfläche;
Console fängt weder getippte Befehle noch komponierten Text oder behandelte Tastenereignisse ab.
Dialoge setzen Hintergrundbefehle aus. Ein beibehaltener, ausgeblendeter Files- oder SSH-Workspace
kann keine Tastenkürzel für eine andere Seite ausführen.

Die Befehlspalette verwendet Prism `CommandPalette`; gemeinsames Tabellen- und Suchverhalten
stammt von Prism `TableViewport` und `SearchInput`. Neue Console-Abschnitte sollten diese
Primitive sowie `data-keyboard-region` für aussagekräftige Bereiche verwenden. Vorhandene
Such-/Aktualisierungsschaltflächen können `data-console-command` bereitstellen; spezialisierte Workspaces
registrieren Kontextaktionen mit `useConsoleActions`, die nur im sichtbaren Zustand aktiviert sind.
Vermeiden Sie das Registrieren eines weiteren globalen Keydown-Listeners. Halten Sie den Callback jedes Befehls
mit seinem Zeiger-Steuerelement geteilt und prüfen Sie Berechtigungen an der RPC-Grenze erneut.

## Abhängigkeitsnachweise in der Topologie {#dependency-evidence-in-topology}

Die Topologie kombiniert gemessenen Prozess-/Containerstatus mit konfigurierten Beziehungen.
`OmnitronProject.getTopology` verwendet dieselben Anwendungsdefinitionen, denselben Infrastruktur-Resolver,
dieselbe Umgebungspriorität und dieselben Stack-Vault-Referenzen wie der Launch-Builder.
Schreibgeschützte Diagnosen verwenden erfasste Bootstrap-Metadaten und Konfigurationsdateien;
sie importieren niemals Anwendungs-Bootstraps und kompilieren keinen Anwendungsquelltext. Metadaten
bleiben über Backend-Übergaben hinweg erhalten. Wenn keine erfasste Deklaration verfügbar ist,
werden Datei-/Umgebungsabhängigkeiten dennoch angezeigt und die Abdeckung als unvollständig markiert.
Es extrahiert Datenbank-, Redis-, S3- und deklarierte Service-Endpunkte sowie `dependsOn`.
Eine separate Graphenkonfiguration ist nicht erforderlich. Gemeinsame Dienste erhalten Verknüpfungen von
jedem Consumer; externe Endpunkte sind eigene Knoten mit dem Status **configured / unknown**,
bis unabhängige Runtime-Nachweise vorliegen.
Ein lokaler Loopback-Endpunkt kann einem gemeinsamen Container in einem anderen Projekt auf demselben
Daemon zugeordnet werden, wenn sein Dienst und sein veröffentlichter Port genau einen Provider identifizieren.
Entfernte Loopback-Adressen verbleiben auf ihrem physischen Knoten; mehrdeutige Zuordnungen bleiben
konfigurierte Endpunkte. Die Systemansicht beschränkt anwendungsspezifische Abdeckungswarnungen auf
die angezeigten Anwendungen, während Projektansichten ihre Stack-Abdeckung beibehalten.

Wählen Sie einen Knoten aus und öffnen Sie **Connections**, um Provider, Consumer und die
Konfigurationsschlüssel zu prüfen, die jede Beziehung herstellen. Pfeile zeigen vom Consumer zum
Provider; Eigentumsverknüpfungen tragen die Beschriftung **Provisioned for**. Gestrichelte Abhängigkeitsverknüpfungen beschreiben
Konfiguration, nicht gemessenen Traffic. Userinfo, URL-Pfade, Abfrageparameter, Hashes
und Zugangsdaten gelangen niemals in diese Topologie-Antwort. Fehlende Definitionen oder
nicht verfügbare Backend-Unterstützung führen zu einer Meldung über unvollständige Daten statt zu einem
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

Consumer-/Provider-Bahnen lassen Platz für Verknüpfungen und ordnen sich auf schmalen Bildschirmen
einspaltig an. Die Auswahl eines Knotens hebt seine Verbindungen hervor; der Inspektor bietet zudem
eine textuelle Darstellung. Die Control Plane erscheint einmal als System-Workspace,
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
| Diagramme | Prism `Chart` / `useChart` (Lazy-Loading von ApexCharts) |
| Graphen | `@xyflow/react` v13 (Topologie, Abhängigkeitsgraphen) |
| State | `zustand`-Stores in `src/stores/` |
| Code-Splitting | Seitenweises `React.lazy()`; xterm wird mit SSH geladen; Prism-Komponenten nutzen explizite Subpaths |

## Dateisystem-Layout {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — statische Assets, unverändert ausgeliefert
- `src/`
  - `main.tsx` — Einstiegspunkt
  - `app.tsx` — <App/>-Root
  - `routes/` — Router-Definition
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — per Lazy-Loading geladene Console-Abschnitte
  - `components/` — gemeinsame UI-Bausteine
  - `hooks/` — benutzerdefinierte React-Hooks
  - `netron/` — Netron-Client und typisierte Daemon-Service-Bindings
  - `auth/` — Sitzung, effektive Berechtigungen und Seitenzugriff
  - `stores/` — zustand-State-Stores
  - `assets/` — Icons
  - `utils/`
  - `stubs/` — fs/path-Stubs für von Prism eingebundene Node-Builtins
:::

## Routenübersicht {#route-map}

Die Seitenleiste und die Befehlspalette verwenden dieselben Ziele, Berechtigungen und fünf Aufgabengruppen (**Workspace**, **Delivery**, **Observability**, **Infrastruktur** und **Administration**). Die Kopfzeile bietet einen beschrifteten Auslöser **Befehle** (`Ctrl/Cmd+K`) sowie ein **Konto**-Menü mit Ihrem Benutzernamen und Ihrer Rolle, expliziten Design-Optionen (**Hell**, **Dunkel**, **Systemdesign verwenden**), **Tastaturkürzel** und **Abmelden**. Der Daemon prüft jeden Lesezugriff und jede Aktion, sobald die Konsole sie aufruft. Nach der Anmeldung öffnen Sie eine Ressource über ihren Arbeitsbereich und ihren öffentlichen Namen. Bei ungültigen oder nicht autorisierten Adressen erscheint ein Hinweis zur Nichtverfügbarkeit mit einem direkten Link zur ersten zugänglichen Startseite, ohne abgelehnte Abfragen erneut auszuführen; gespeicherte Lesezeichen prüfen vor der Navigation die Berechtigungen und vorhandenen Stacks.

| Bereich | Abschnitte | Beispiel-URLs |
| --- | --- | --- |
| System | Projekte, Nodes, Backups, SSH-Arbeitsbereich, Dateien, Traces, Alerts, Zugriff, Audit, System, Einstellungen und Owner-Wiederherstellung | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Anwendungen und Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Beide | Übersicht, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metriken, Topologie, Container und Dashboard Builder | `/` und `/projects/reports`, `/flows` und `/projects/reports/flows`, `/metrics` und `/projects/reports/metrics?stack=dev` |

Eine lokale Projektanwendung öffnet sich im Bereich **Anwendungen** ihres Projekts. Ein Remote-Deployment öffnet den Stack, der es meldet. Ein eigenständiger Prozess gehört zum Controller und lässt sich über die System-**Übersicht** inspizieren. Die Berechtigung eines Kontos zum Inspizieren eines Prozesses und die Berechtigung zum Starten oder Stoppen werden getrennt geprüft.

## Seite für Seite {#page-by-page}

### Übersicht {#dashboard}

Wählen Sie ein Projekt und einen Stack aus, um dessen Anwendungen anzuzeigen, einschließlich derer, die auf einem Remote-Node beobachtet wurden. Im System-Arbeitsbereich umfasst das Inventar die Prozesse dieses Daemons, gruppiert nach registriertem Projekt in einklappbaren Zeilen unter **Nach Projekt** (mit Problemzählern pro Projekt und Online-Gesamtwerten sowie einer separaten Gruppe **Nicht zugewiesene Prozesse**) und einem Umschalter **Liste**, um alle Anwendungen nebeneinander nach Ressourcenverbrauch zu vergleichen. Beim Zurückkehren von einer Anwendungsdetailseite werden Arbeitsbereich, Zeile, Suche/Filter, Ansichtsmodus und eingeklappte Gruppen wiederhergestellt.
Die Zusammenfassung zählt Online-Anwendungen sowie laufende Stacks und summiert die für die Auswahl gemeldete CPU-Auslastung und den residenten Arbeitsspeicher.

Betrachten Sie **Prozess** und **Zustand** gemeinsam. Eine Anwendung kann online sein, während ihr Health-Probe fehlschlägt. **Zustand unbekannt** bedeutet, dass der Controller keine Beobachtung vorliegen hat. Bestätigte Ausfälle und beeinträchtigte Anwendungen erscheinen zuerst. Verwenden Sie das Anwendungssuchfeld (**Anwendungen filtern**, Escape leert das Feld unter Beibehaltung des Fokus) zusammen mit **Erfordert Aufmerksamkeit**, um die Tabelle einzugrenzen. Gestoppte Anwendungen blenden Platzhalter-Nullwerte für CPU, Arbeitsspeicher, Laufzeit und Neustarts aus; **Ressourcenverteilung** deckt ausschließlich Online-Anwendungen ab. Wählt die URL einen Stack aus, der im Projekt nicht mehr existiert, zeigt die Übersicht eine Warnung mit **Alle Stacks anzeigen** an. **Metriken** ist auch direkt aus dem System-Arbeitsbereich verlinkt. Bei entsprechender Berechtigung öffnet ein lokaler Name die betreffende Anwendung und ein Remote-Name den Stack, der sie gemeldet hat.

Klappen Sie **Ressourcenverteilung** auf, um die sechs höchsten CPU- oder Speicherwerte in der Auswahl zu vergleichen. Ab Console 0.4.13 teilen sich Titel und Pfeilsymbol eine gemeinsame Schaltfläche. Tastaturnutzer können sie mit Tab fokussieren und mit Enter oder Leertaste umschalten. Die Skala richtet sich nach dem höchsten Messwert. Die CPU-Auslastung kann 100 % überschreiten, wenn mehrere Kerne genutzt werden. Eine fehlgeschlagene Aktualisierung benennt die Quelle und behält die zuletzt verfügbaren Messwerte bei. Vor dem ersten erfolgreichen Inventar-Lesevorgang zeigt die Konsole den Fehler an und bietet **Erneut versuchen** an. Das periodische Polling pausiert in einem verborgenen Tab.

### Anwendungsliste & -details {#apps-list--detail}

Öffnen Sie **Anwendungen** in einem Projekt. Jede Zeile identifiziert ein Deployment sowie dessen Stack, Prozessstatus, beobachteten Zustand, Instanzen, PID, Laufzeit, CPU und Arbeitsspeicher. Suchen Sie nach Anwendungs- oder Stack-Namen oder filtern Sie nach Prozessstatus. Das Zurücksetzen dieser Filter stellt das Inventar innerhalb des ausgewählten Stacks wieder her.

Bei einer lokalen Anwendung zeigt **Übersicht** die Prozessmesswerte, deklarierten Prozess-Pools, den Watch-Build-Status (**Watch aus**, **Watch unbestätigt**, Build-Versuch im Vergleich zur akzeptierten Generation sowie **Letztes hier beobachtetes fehlgeschlagenes Update** nach einer Wiederherstellung) und Health-Checks. **Logs** zeigt die Log-Einträge und Level-Filter, öffnet direkt für die ausgewählte Runtime und behält Ihre vorherigen Listenfilter beim Zurückkehren bei. **Metriken** lädt den Verlauf beim Öffnen. Operatoren mit den entsprechenden Berechtigungen können eine gestoppte Anwendung starten, eine laufende neu starten oder stoppen sowie die Beobachtungen aktualisieren. Ein gemeinsamer tab-interner Schutz für ausstehende Befehle erstreckt sich über **Anwendungen**, die Anwendungsdetails und **Topologie** (er hält eine In-Flight-Sperre pro Handle, sodass gleichzeitige Klicks auf einen Prozess Befehle nicht duplizieren können, und erfordert eine neue Start-Generation — nicht nur eine geänderte PID — zur Bestätigung von **Neustart**); Fehler bleiben auf das jeweilige Projekt, den Stack und das Handle begrenzt. Läuft ein Befehl in ein Timeout oder verliert er seine RPC-Bestätigung, rät die Konsole dazu, den Prozess vor einem erneuten Versuch zu prüfen, und aktualisiert das Inventar, statt einen Fehlschlag als sicher zu melden. Remote-Lebenszyklusaktionen gehören zum Ziel-Stack.

### Stacks {#stacks}

**Stacks** zeigt Karten für den aktuellen Bereich an, einschließlich Runtime-Status, Online- und konfigurierten Anwendungen sowie Node-Anzahl.

Öffnen Sie einen Stack, um seine Runtime zu inspizieren. Die Zusammenfassung zeigt Bereitschaft, Abdeckung (einschließlich `X/Y nodes observed` bei unvollständigem Anwendungsinventar), Replikationszustand (mit dem Hinweis `Check replication on N node(s)`, wenn ein Node einen Schweregrad oder einen letzten Fehler meldet, selbst bei aktueller Warteschlange) sowie alle beobachteten Fehler oder Aufbewahrungsprobleme (`Not ready`). **Runtime** listet Anwendungen und Infrastruktur zusammen mit dem Umschalter **Prozessdetails** auf, der Spalten für PID, Laufzeit und Einzelinstanz bis zur Anforderung eingeklappt hält. **Releases & Verlauf** lädt Startnachweise und aufgezeichnete Ergebnisse bei Bedarf beim Öffnen und fragt den Release-Status nur ab, solange der Tab aktiv ist. **Konfiguration** zeigt die Deklaration und die Infrastrukturrichtlinie. Für einen Operator mit zulässiger Änderungsberechtigung heißt dieser Tab **Konfiguration & Aktionen**. Start, Deployment und Stopp nutzen die regulären Prüf- und Autorisierungspfade.

Ein Stack mit einem bestätigten signierten Stopp bietet Operatoren **Installierte Apps fortsetzen** an. Die Detailseite zeigt die Quittung jedes Ziels, die bestätigten Anwendungen und den Fehlergrund. Nach einer teilweisen Wiederherstellung oder bei einer Legacy-Quittung öffnet **Neuen Stopp prüfen…** das Inventar für eine erneute Prüfung. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).

**Diagnose**, verfügbar auf einer Stack-Karte oder deren Detailseite, öffnet einen Bereitschaftsbericht auf Abruf. Sie ist vom Start getrennt: Sie stellt niemals Dienste bereit, startet keine Apps, führt keine Container-Health-Befehle aus und wendet keine Migrationen an. Die Fortschrittsanzeige erscheint sofort; die Ergebnisse enthalten einen Beobachtungszeitpunkt, einzelne Gründe und nächste Schritte. **Erfordert Aufmerksamkeit** blendet verifizierte Prüfungen aus. Eine fehlgeschlagene Aktualisierung behält den vorherigen Bericht bei und markiert ihn als veraltet.

Der Bericht unterscheidet zwischen **Verifiziert**, **Geplante Änderung**, **Blockiert** und **Nicht verifiziert**. Ein fehlender PostgreSQL-Container kann eine geplante Erstellung sein; ein Name, der einem anderen Stack gehört, oder ein belegter Port ist ein Blocker. Fehlende Images erfordern einen Pull; fehlende benannte Volumes starten leer. Fehlende Bind-Mounts blockieren den Start, statt als nutzbares leeres Konfigurationsverzeichnis behandelt zu werden.

Die schreibgeschützte Diagnose verwendet gespeicherte Bootstrap-Deklarationen und die aktuelle statische App-Konfiguration. Fehlende oder geänderte Deklarationen bleiben unverifiziert. Administratoren können **Deklarationen aktualisieren…** verwenden, wodurch vertrauenswürdiger Projektcode explizit in isolierten Prozessen importiert wird, und anschließend die Diagnose wiederholen. Dies ist eine eigenständige Berechtigung, unabhängig vom Ansehen des Berichts.

Die erste Implementierung prüft lokale Docker-Voraussetzungen. Bei Remote-Stacks validiert sie Konfiguration und Platzierung, lässt aber die Voraussetzungen auf dem Ziel-Host ausdrücklich unverifiziert; sie verwendet niemals das Docker dieser Workstation als Nachweis für einen Remote-Node. Verwenden Sie die Node-Diagnose und `omnitron infra inspect project/stack` für die ergänzenden RPC- und Host-Service-Nachweise. Datenbank-Zugangsdaten, Schema, Migrationen und ein erfolgreicher Anwendungsstart liegen außerhalb dieser Prüfung.

Stack- und Anwendungsverhältnisse bedeuten **laufend / konfiguriert** bzw. **online / konfigurierte Deployments**. Ein Projekt mit einem laufenden Remote-Stack und einem gestoppten lokalen Stack zeigt `1/2 stacks`, und sechs in beiden Stacks deklarierte Apps zeigen `6/12 apps`. Die Auswahl nur des lokalen Stacks ergibt `0/1` und `0/6`. Die Fußzeile und das Dashboard lesen Stacks und Apps aus derselben Inventarantwort; verspätete Antworten können die Zähler eines anderen Arbeitsbereichs nicht überschreiben. Fehlgeschlagene Beobachtungen behalten ihre Zählerwerte mit einer Veraltet-Markierung bei. Das Arbeitsbereich-Menü zeigt für inaktive Projekte die Gesamtzahl der konfigurierten Stacks an, anstatt einen unbeobachteten Status als live darzustellen.

Die Release-Karte eines lokalen Stacks kennzeichnet ihre dauerhafte Auswahl mit **Release für nächsten Start**. Öffnen Sie **Release deployen…**, um ein Release zu prüfen. **Release vorbereiten** verifiziert dessen Dateien vor einem Wartungsfenster. Falls die Deklarationen des Kandidaten fehlen oder veraltet sind, kann ein Administrator **Deklarationen aktualisieren…** für dieses Release und diesen Stack wählen. Der Dialog prüft die Zulassung nach der Erfassung erneut. **Stack inspizieren** öffnet das Ziel, wenn dessen aktuelle Prozesse gestoppt werden müssen.
Nach einem bestätigten Stopp startet **Deployen** den ausgewählten Code. Um doppelte Starts oder versehentliche Wiederholungen während eines laufenden Starts zu verhindern, kombiniert der Dialog für das Release-Deployment eine synchrone Dispatch-Referenz mit einer pro Tab und Operator gespeicherten `sessionStorage`-Markierung (`omnitron.submitted.*`) und zeigt einen Live-Timer für die verstrichene Zeit an (`role="timer"` mit `aria-live="off"`, wobei unsichere Phasen über `aria-valuetext` angesagt werden). Gibt ein Start `outcome.state === 'unconfirmed'` zurück, zeichnet der Dialog eine `DeploymentObservation` auf, die an den 64-stelligen Hex-Wert `review.digest`, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` und `manifestSha256` gebunden ist, fragt alle 5 Sekunden den Stack-Status ab und bietet **Startstatus prüfen** an, um den laufenden Stack zu verifizieren, ohne den Start erneut zu senden. Recovery-Probe-Commits nach Schreibvorgängen akzeptieren vollständige kleingeschriebene Git-OIDs (40-stelliges SHA-1 oder 64-stelliges SHA-256), und sowohl der **Stack-Filter** in der Kopfzeile als auch die Eingabefelder für die Wiederherstellung verwenden `rem`-skalierte Höhen und Abstände, sodass Beschriftungen bei 200 % Browser-Textgröße unbeschnitten bleiben. **Arbeitsverzeichnis verwenden…** erscheint bei gestoppten lokalen Stacks, die Quellcode-Starts zulassen. Es startet den Stack aus seinem registrierten Verzeichnis und ändert die Auswahl für zukünftige Neustarts.

Aktivieren Sie unter **Stopp prüfen…** die Option **Infrastruktur beibehalten**, um nur die Anwendungen zu stoppen. Die Bestätigung wird zu **Anwendungen stoppen**, und das Inventar kennzeichnet beibehaltene Ressourcen als **Beibehaltene Container**. Ist die Option deaktiviert, entfernt **Stack stoppen** die aufgeführten **Zu entfernenden Container** nach dem Beenden der Anwendungen. Das Umschalten des Modus verwirft die vorherige Prüfung und holt einen neuen Digest ein; die Bestätigung bleibt deaktiviert, solange die Ersatzprüfung lädt, unvollständig ist oder vom Controller nicht unterstützt wird. Ein Viewer kann dasselbe Inventar inspizieren, aber keinen der beiden Stopps ausführen. Beibehaltene Container bleiben in der Runtime-Diagnose sichtbar, selbst wenn der Anwendungsstatus **Gestoppt** lautet. Keiner der beiden Modi löscht das ausgewählte Release, und beide deaktivieren die automatische Wiederaufnahme der Anwendungen bis zu einem expliziten Start.

Die ausgewählte ID drückt die Startabsicht aus. Der aktuelle Anwendungszustand und etwaige Release-Nachweise des Owners beschreiben die tatsächliche Ausführung. Ein Übertragungsprotokoll oder eine ausgewählte ID allein kann nicht belegen, dass jeder laufende Prozess dieses Release geladen hat. Siehe [Lokalen Stack anheften](./releases.md#pin-a-local-stack) für die CLI- und Datenwiederherstellungsgrenzen.

### Logs {#logs}

Der globale Viewer umfasst lokale und replizierte Anwendungslogs. Wählen Sie genau ein Anwendungs-Handle sowie optional einen registrierten Remote-Node aus. Standardmäßig bleibt das Log des Daemons ausgewählt; die Auswahl von **Alle Apps** hebt diesen Anwendungsfilter auf.

**Nodes → Diagnose → Auf diesem Node aktiv → Logs** übernimmt sowohl die Anwendung als auch den Registry-Node in `/logs?app=…&node=…`. Dies funktioniert auch für Anwendungen, deren Produktionsprojekt nicht auf dem lokalen Rechner registriert ist. Dieselbe Diagnose zeigt die Integritätsbewertung (Health Verdict) und die einzelnen Prüfungen jeder Anwendung getrennt von ihrem Prozessstatus an: Ein Prozess im Status „Online“ kann dennoch eine fehlerhafte Mail-Warteschlange aufweisen.

Die Diagnose meldet RPC-Transport, Authentifizierung, Heartbeat-Aktualität und Retry-Timing getrennt von Replikationsrückstand und Bestätigungen. Lesefehler behalten ihre Ursache bei, anstatt als leere Warteschlange oder als ungeprüfter Node zu erscheinen. Historische Reparaturen zeigen getrennte Zähler für verifizierte und wiederhergestellte Einträge an; ein nicht lesbares Abgleichsjournal bleibt eine Warnung. Dieselbe Interpretation ist über `omnitron node check <id>` verfügbar; siehe [Betriebsdiagnose](./diagnostics.md#rpc-connection-and-replication).

Die Diagnose trennt den Replikationskanal vom optionalen Telemetrie-Relay. Jeder aktualisierte Node legt seine Relay-Beobachtung offen: Ein Controller kann einen lokalen Datenbank-Aggregator melden; ein Worker meldet explizit **nicht zutreffend** und verweist auf die dauerhafte Replikation. Ein fehlender Endpunkt bei einem älteren Backend bleibt **nicht verfügbar**, ebenso wie Authentifizierungs- und Verbindungsfehler. CLI und Console interpretieren denselben Vertrag; ein Fehlen wird niemals zu einem erfundenen fehlerfreien Wert oder zu einem Wert ohne Verluste umgedeutet.

Der Live-Modus fragt `OmnitronLogs.streamLogs` per Polling ab; Zeitbereiche und ältere Seiten verwenden `queryLogs`. Beide wenden dieselben Node-, Anwendungs-, Level- und Label-Filter an. Die Verlaufspaginierung friert sowohl die `from`- als auch die `to`-Grenze ein und liest die Grenz-Zeile auf jeder Seite erneut ein; verschiebt sich der Verlauf unter dem Cursor, fordert Console Sie zur Aktualisierung auf, statt Einträge zu überspringen oder zu duplizieren. Beim Zurücksetzen der Filter bleiben die ausgewählten Projekt- und Stack-URL-Parameter erhalten. Anwendungs-, Node- und Nachrichtensuche bleiben sichtbar. **Filter** klappt Labels, Level, Zeitbereiche und den kopierbaren CLI-Befehl aus; der Zähler zeigt aktive erweiterte Filtergruppen auch im eingeklappten Zustand an. Das Einklappen dieses Bereichs setzt die Abfrage nicht zurück. Nachrichten stehen auf schmalen Bildschirmen in einer eigenen Zeile und lassen sich mit Enter, Leertaste oder Zeigegerät erweitern – einschließlich Einträgen ohne strukturierte Metadaten. Text- und Schweregradfarben folgen dem aktiven hellen oder dunklen Design.
Die Suche gleicht wörtlichen Nachrichtentext in gespeicherten Datensätzen ab. Der Level-Filter stimmt in Live- und Verlaufsansichten exakt mit jedem ausgewählten Level überein. Wählen Sie `unknown`, um Nachrichten zu finden, deren Quelle keinen erkennbaren Schweregrad geliefert hat. Verwenden Sie für dieselbe Auswahl auf einem Remote-Node `omnitron logs <app> --node <node> --level unknown`. Ein gestufter CLI-Filter wie `--level warn` schließt auch höhere Schweregrade ein. Erweitern Sie eine Zeile, um den Quell-Node und strukturierte Metadaten einzusehen und – sofern eine `traceId` vorhanden ist – direkt zu diesem verteilten Trace in **Traces** zu springen, ohne Ihre Log-Filter zu verlieren.

Die Kopierfunktion stellt `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` für den ausgewählten Anwendungs-/Node-Bereich bereit. Such-, Level- und Zeitfilter sind in diesem Basisbefehl nicht enthalten; `--grep` in der CLI ist ein regulärer Ausdruck. Verwenden Sie **Filter zurücksetzen**, um aktive Log-Filter zu löschen, ohne den ausgewählten Workspace zu verlieren.

Administratorinnen und Administratoren, deren Rolle `OmnitronTelemetry.previewReset` und `OmnitronTelemetry.resetHistory` umfasst, sehen unter **Logs** außerdem **Verlauf zurücksetzen**. Die Bestätigung verwendet Prisms `ReviewDialog` mit einer einzugebenden Bestätigungsphrase (`RESET LOGS` oder `RESET BOTH`) und bietet **Audit-Datensatz prüfen** an, falls die Bestätigungsantwort verloren geht – entsprechend [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriken {#metrics}

**Metriken** verwendet Prism-Diagramme für CPU und residenten Arbeitsspeicher mit Zeitfenstern von 5 Minuten, 15 Minuten und 1 Stunde. Die Buckets entsprechen Durchschnittswerten über 10 Sekunden, 30 Sekunden bzw. 1 Minute. Zeitbeschriftungen verwenden die lokale Zeitzone des Browsers; Byte-Werte nutzen binäre Einheiten (KiB, MiB, GiB). Die CPU-Auslastung ist nicht bei 100 % gedeckelt.

Im System-Workspace fassen die Karten die Prozesse des Controllers zusammen. In einem Projekt zählen sie die Anwendungen in den ausgewählten Stacks und greifen dabei auf dasselbe Inventar wie **Anwendungen** zurück. Verläufe bewahren die Identität von Metrik, Anwendung und meldendem Node. Remote-Stack-Aliase werden über Stack-Deployments und die Node-Registry aufgelöst; ein übereinstimmender Anwendungsname auf einem anderen Rechner wird nicht einbezogen. Anwendungssummen sind der Standard; Linien für Kindprozesse müssen explizit zugeschaltet werden und dürfen nicht zu den Summen des Elternprozesses addiert werden.

- Wählen Sie einen Reihen-Chip per Zeigegerät oder Tastatur aus, um ihn ein- oder auszublenden, und vergleichen Sie beschriftete CPU- und Speicherquellen direkt (einschließlich barrierefreier kompakter Messwerte auf mobilen Viewports).
- **Daten** öffnet eine per Tastatur scrollbare Tabelle mit dem neuesten Wert, dem Mittelwert, dem Spitzenwert, der Anzahl der Messpunkte und dem Zeitpunkt des letzten Messpunkts. Mittel- und Spitzenwert beschreiben die zurückgegebenen Buckets, keine rohen Extremwerte auf Ereignisebene.
- Fehlende Buckets unterbrechen die Linie. Ein leeres Zeitfenster und eine fehlgeschlagene Abfrage haben unterschiedliche Zustände; fehlgeschlagene Aktualisierungen behalten das vorherige Diagramm mit einer sichtbaren Warnung bei. Die Speicherdiagnose trennt außerdem eine absichtliche Archivdrosselung bei Festplattenknappheit (`sampledOut`, in den Statusdetails ohne Warnung angezeigt) von Verlusten durch Pufferüberlauf (`droppedSamples`).
- **Live** steuert das 10-Sekunden-Polling. Eine manuelle Aktualisierung bleibt weiterhin verfügbar. Eine Änderung des Bereichs oder Zeitfensters lädt diese Auswahl einmalig, selbst wenn Live pausiert ist.
- Die Log-Erfassung erfolgt ausdrücklich daemonweit. Das optionale Panel **Log-Speicher** zeigt kumulative Zähler für alle Projekte an, unabhängig vom gewählten Zeitfenster. Der zugehörige Speicher-Scan läuft nur im ausgeklappten Zustand, automatisch höchstens einmal pro Minute.
- Administratorinnen und Administratoren mit `OmnitronTelemetry.previewReset` und `OmnitronTelemetry.resetHistory` können unter **Metriken** auf **Verlauf zurücksetzen** zugreifen, um eine Vorschau anzuzeigen und den Metrikverlauf des Controllers zu kürzen (`RESET METRICS` oder `RESET BOTH` in `ReviewDialog`), wobei **Audit-Datensatz prüfen** verfügbar ist, falls die Antwort unbekannt ist.

Verwenden Sie den [Dashboard Builder](#dashboard-builder) in beiden Workspaces, um Panels zusammenzustellen. **Metriken** und **Dashboard Builder** teilen sich einen einzigen Verlaufs-Reader, sodass eine Änderung des Zeitbereichs weder das Prozessinventar noch Log-Zähler oder den Speicherstatus erneut abruft.

### Topologie {#topology}

Die Aktion **Workspace** öffnet den [Target-Editor](./topology.md): versionierte Entwürfe, Platzierungsvalidierung, das Panel **Replikat-Kapazität** (mit **Replikate zum Entwurf hinzufügen**, wenn für den Stack `capacity` deklariert ist), Verbindungsnachweise und geprüfte Abnahme. Akzeptierte Targets sind von Deployment- und Neustart-Konfigurationen getrennt; Runtime-Migrationen werden vom Editor nicht ausgeführt.

`/topology` ist ein Deployment-Diagramm, das aus `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` und `OmnitronInfra.listContainers` erstellt wird. Es zeigt die Maschinen, Anwendungen, bereitgestellten Dienste und das Gateway des ausgewählten Stacks. Kanten stellen deklarierte Dienst-Zuständigkeiten bzw. -Abhängigkeiten dar, keinen beobachteten Netzwerkverkehr. Ein unvollständiger Lesevorgang wird ausdrücklich gekennzeichnet.

Der Graph öffnet sich in einem gut lesbaren Maßstab (100 %, wenn eine Karte hineinpasst), anstatt jedes Deployment in das Fenster zu verkleinern. Kompakte Prism-Karten zeigen Name, Zustand und zentrale Messwerte an; Prozesslisten, Image-Bezeichner und die vollständige Konfiguration bleiben im Inspektor. Abhängigkeitsgraphen nutzen Consumer-/Provider-Spuren mit einem übersichtlichen Routing-Zwischenraum; auf schmalen Bildschirmen werden sie einspaltig dargestellt. Graphen ohne Abhängigkeitsnachweise verwenden ein kompaktes Raster. Der Inspektor für Verbindungen erläutert den Nachweis für jede Verknüpfung.

Die Werkzeugleiste bietet Node-Suche, Graph- und Listenansicht, Zoom, Positionssperre, Vollbild und Aktualisierung. **Graph einpassen** zeigt jeden Node an. Klicken Sie auf den Prozentwert, um zu einem gut lesbaren Maßstab zurückzukehren. Ziehen Sie die Zeichenfläche zum Verschieben, nutzen Sie die Pinch-Geste zum Zoomen oder halten Sie Strg/Command beim Scrollen gedrückt. Wenn die Zeichenfläche den Fokus hat, verschieben die Pfeiltasten die Ansicht, `+` und `-` zoomen, `0` passt den Graphen ein und `1` stellt eine gut lesbare Ansicht wieder her. Die Minimap verfügt über einen Randabstand um ihren Viewport und erscheint, sobald die Zeichenfläche genügend Platz bietet – auch bei geöffnetem Inspektor.

Ziehen Sie eine Karte, um sie neu zu positionieren. Eine fokussierte Karte lässt sich mit den Pfeiltasten bewegen. Halten Sie die Umschalttaste gedrückt, um sie weiter zu verschieben. **Node-Positionen sperren** verhindert versehentliches Verschieben. Platzierungen bleiben für das ausgewählte Projekt und den ausgewählten Stack in diesem Browser über Polling-Zyklen und Neuladevorgänge hinweg erhalten. **Nodes anordnen** löscht diese Platzierungen und stellt das responsive Layout wieder her. Das Suchen oder Auswählen eines Nodes rückt ihn in gut lesbarem Maßstab ins Sichtfeld. Das Verschieben einer Karte ändert ausschließlich ihre Position auf der Karte.

Deklarierte Verknüpfungen nutzen eigene Ports und werden um dazwischenliegende Karten herumgeführt. Gemeinsame Abhängigkeiten verwenden separate Bahnen. Verbindungen zwischen Karten derselben Spalte nutzen den freien Platz daneben. Breite Zeichenflächen platzieren Deployment-Gruppen nebeneinander. Schmale Bildschirme stellen eine einzelne Spalte dar. Wählen Sie einen Node aus, um seine unmittelbaren Verknüpfungen hervorzuheben, oder wählen Sie **Verknüpfungen fokussieren**, um sie zu isolieren. Öffnen Sie **Verbindungen** für die aufgezeichneten Nachweise. Falls eine Karte eine Route verdeckt, bleibt ihre Beziehung in dieser Liste verfügbar.

Durch Auswahl eines Nodes öffnet sich auf breiten Fenstern ein Inspektor neben dem Graphen und auf schmalen Fenstern ein modales Sheet. Prism-Tabs bieten die verfügbare Übersicht sowie Verbindungen, Konfiguration, Metriken und Logs. Der CPU-/Speicherverlauf für lokale Apps stammt vom Metrikdienst, nicht aus Messwerten, die beim Öffnen des Drawers generiert werden. Messwerte aktualisieren sich per Polling; ein Wechsel des Bereichs hebt die alte Auswahl auf. Eine unbekannte Host-Kapazität wird nicht als Anzeigeinstrument dargestellt. Lokale Lebenszyklus-Steuerelemente folgen den Console-Berechtigungen; Remote-Anwendungen werden weiterhin über ihren zugehörigen Stack verwaltet.

### Container {#containers}

`/containers` im Omnitron-Workspace zeigt das Docker-Inventar dieses Controllers einschließlich Control-Plane- und nicht zugewiesenen Containern. In einem Projekt zeigt **Alle Stacks** lokale Container im Besitz dieses Projekts und verlinkt auf seine Remote-Stacks. Die Auswahl eines lokalen Stacks grenzt die Tabelle auf dessen registrierte Besitz-Labels ein. **Lokal gesamt** zählt die Zeilen in diesem Bereich.

Die Auswahl eines Remote- oder Cluster-Stacks zeigt schreibgeschützte Infrastruktur nach Node gruppiert an – mit denselben Beobachtungen wie auf der Stack-Detailseite. Jede verfügbare Zeile zeigt Dienst und Container samt gemeldeten Ports, Lebenszyklus, Integrität (Health) und Einrichtung. Ein Node kann ein leeres Inventar melden. Ein nicht verfügbares Inventar zeigt seine Abdeckung und jeden gemeldeten Grund an. Klappen Sie **Konfigurierte Dienste** aus, um Deklarationen zu prüfen, deren Runtime-Zustand noch nicht beobachtet wurde.

Ein direkter Aufruf lädt fehlende Stack-Standorte über den gemeinsamen Projekt-Store. Unbekannte Standorte zeigen einen Ladezustand an; fehlgeschlagene Lesevorgänge erläutern den Fehler und bieten die Option „Erneut versuchen“ an. Die Seite behandelt nicht verfügbare Stack-Metadaten niemals als Beweis dafür, dass keine Remote-Stacks existieren. Die Statusleiste steuert die fortlaufende Aktualisierung, und gleichzeitige Lesevorgänge teilen sich eine einzelne Anfrage.

Das Inventar zeigt den beobachteten Status, das Image, die Integrität, veröffentlichte Ports und den Bereich an. **Nicht gemeldet** bestätigt keine Fehlerfreiheit, und **Nicht bereit** untersucht die neueste native Container-Probe (`probeIssue`) unabhängig vom aggregierten Docker-Health-Status. Öffnen Sie **Speicherplatz prüfen**, um Reserven auf Host-Volumes, MinIO-Schreiblimits (mit Schutz gegen abgelaufene Snapshots, sodass veraltete Schätzungen nicht wiederverwendet werden können) sowie aktive oder pausierte Speicher-Batch-Reservierungen zu prüfen. Logs lassen sich direkt aus einer Zeile einsehen. Starten, Stoppen, Entfernen und das Laden von Logs binden jede Mutation an die exakte Docker-ID des geprüften Containers (`expectedContainerId`), zeigen den Fortschritt am betroffenen Container an, gleichen unbestätigte Antworten über Aktualisierungen hinweg ab und verhindern gleichzeitige doppelte Aktionen, damit ein veralteter Klick nicht auf einen neu erstellten Container wirken kann. Nach einer Lebenszyklus-Anfrage aktualisiert Console das beobachtete Inventar, bevor eine weitere Aktion aktiviert wird. Ein Timeout oder ein getrennter RPC bedeutet, dass die Bestätigung nicht verfügbar ist: Der Vorgang wurde möglicherweise bereits abgeschlossen. Console zeigt diese Unsicherheit an und wiederholt die Mutation niemals automatisch. Schlägt auch die Aktualisierung fehl, behält die Tabelle das letzte Inventar mit einem separaten Lesefehler bei; prüfen Sie den aktuellen Zustand, bevor Sie es erneut versuchen. Andere Fehler behalten ihren gemeldeten Grund bei. Lebenszyklus-Aktionen richten sich weiterhin nach Rollen und Besitzverhältnissen. Ein Hinweis **Schreibgeschützt** erläutert Cluster- oder Plattformbeschränkungen; fokussieren Sie ihn, um den Grund einzusehen.

### Deployments {#deployments}

Öffnen Sie **Deployments** im System-Workspace, um Übertragungen und protokollierte Starts projektübergreifend anzuzeigen. Wählen Sie ein Projekt oder einen Stack aus, um die Tabelle einzugrenzen. Ein protokollierter Stack mit bekanntem Owner verweist auf den Stack des jeweiligen Projekts. Öffnen Sie **Stacks**, um den aktuellen Status zu prüfen, **Releases**, um einen Build auszuwählen, oder **Audit** für die vollständige Ereignishistorie.

Die Standardtabelle zeigt den jeweils letzten protokollierten Start pro Stack an,
einschließlich Quelle, Akteur und Release, sofern protokolliert. Sie belegt nicht,
was aktuell läuft. Die separate Legacy-App-Tabelle bewahrt ältere Einträge auf,
deren angeforderte Versionsbezeichnungen und Erfolgsstatus kein Artifact-Deployment
begründet haben. Ihr alter Mutationspfad ist sowohl im RPC als auch in der Console
deaktiviert; verwenden Sie für ein Deployment oder die Rückkehr zu einem früheren
Release den Release-/Stack-Workflow.

Übertragungsbeobachtungen folgen dem ausgewählten Projekt und Stack, einschließlich
importierter Konfigurationen. Jede Zeile zeigt Node, App, letzte Phase und
Diagnosemeldung. **Transfer details** zeigt die Operations-ID, den
Beobachtungszeitpunkt und eine etwaige Release-ID an. Bei einer veralteten oder
unterbrochenen Beobachtung wird angezeigt, dass der Abschluss unbekannt ist.
Ältere Controller können nicht zugeordnete Beobachtungen zurückgeben, für die es
eine separate aufklappbare Liste gibt. Die Seite fordert nur die Ansichten an,
für die der aktuelle Benutzer berechtigt ist. Die CLI stellt dieselben
Beobachtungen über `omnitron stack progress` bereit.

### Alerts {#alerts}

Öffnen Sie **Alerts** in der globalen Navigation, um Alerts über alle Workspaces
hinweg anzuzeigen. Wenn die Statusleiste die Anzahl aktiver Alerts anzeigt, wählen
Sie diese aus, um direkt zu **Active Alerts** unter `/alerts#firing` zu gelangen.
Dies funktioniert auch aus einem Projekt-Workspace heraus. Der Link in der
Statusleiste erfordert die Berechtigung zum Lesen der Alert-Zusammenfassung, der
aktiven Alerts und der Regeln.

Desktop- und Tonbenachrichtigungen nutzen die Leseberechtigung für aktive Alerts.
Der erste erfolgreiche Lesevorgang erfasst, was bereits aktiv ausgelöst ist.
Nachfolgende Alerts ab dem in **Settings** gewählten Schweregrad können Sie von
jeder Seite aus benachrichtigen, auch aus einem Hintergrund-Tab. Der Entzug des
Zugriffs oder die Abmeldung verwirft ausstehende Lesevorgänge. Eine neu
autorisierte Sitzung beginnt mit ihrer eigenen Liste aktiver Alerts.

Die Liste der aktiven Alerts zeigt bis zu 100 der neuesten ausgelösten Alerts mit
Schweregrad, Meldung und Auslösezeitpunkt an. Ein bestätigter (acknowledged) Alert
bleibt in der Liste, bis er behoben ist. Wenn sich die Alerts auflösen, bevor Sie
den Link öffnen, zeigt der Bereich an, dass keine aktiven Alerts vorliegen. Das
Bestätigen eines Alerts und das Bearbeiten seiner Regel erfordern jeweils die
entsprechende Berechtigung; Aktualisierungen und Löschungen von Regeln übergeben
ein optimistisches `expectedRevision`, sodass gleichzeitige Änderungen sauber
fehlschlagen, anstatt sich stillschweigend gegenseitig zu überschreiben.

Ein einheitlicher **Notifications**-Drawer (aufgebaut mit `NotificationCenter` von
Prism) fasst Alert- und Flow-Benachrichtigungen in einem Feed zusammen und
synchronisiert private, kontospezifische Lesebestätigungen über Tabs hinweg mithilfe
von `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`
und dem Push-Ereignis `daemon.inbox_changed`. Prüfungsdialoge verwenden
`ReviewDialog` von Prism, sodass Überschriften und Bestätigungsaktionen beim
Scrollen langer Bestandslisten sichtbar bleiben.

### Pipelines {#pipelines}

Öffnen Sie **Pipelines**, um Definitionen zu bearbeiten, und **Runs**, um die Schritte eines protokollierten Laufs zu prüfen. Der ausgewählte Workspace filtert Definitionen nach ihren aktuellen Zielen und Läufe nach den bei der Aufnahme gespeicherten Zielen; Sie können Läufe direkt durchsuchen und den ursprünglichen Automationsnamen jedes Laufs neben seinem Zielbereich einsehen. Eine Definition mit Zielen in mehreren Stacks erscheint in jedem passenden Workspace. Ein Legacy-Beleg mit nur einem Projekt erscheint unter **All stacks** für dieses Projekt. Fehlgeschlagene Lesevorgänge auf späteren Seiten behalten die aktuelle `page` in `AdminDataTable` bei, sodass **Previous page** erreichbar bleibt.

**Cancel run** zeigt vor dem Abbruch einen Hinweis an, der Operatoren daran erinnert, dass ein Remote-Prozess nach dem Abbruch weiterlaufen kann und ein Abbruch keine Remote-Änderungen rückgängig macht. Wenn die RPC-Antwort für den Abbruch verloren geht oder fehlschlägt, lädt die Console die ursprüngliche Run-ID und Pipeline neu (ohne den Abbruch jemals automatisch zu wiederholen) und zeigt den beobachteten Status oder die Nichtverfügbarkeit zusammen mit einer Warnung an, die Remote-Arbeit auf dem Node zu überprüfen. Sowohl Zeilen in der Laufhistorie (auch ohne Detailzugriff) als auch Laufdetails zeigen bei Läufen mit dem Status `cancelling`, `cancelled` und `interrupted` eine Warnung zur Überprüfung der Remote-Arbeit an. Läufe, bei denen ein beliebiger Schritt `remoteOutcome === 'unconfirmed'` meldet, werden auf den Warnstatus herabgestuft, halten Build- und Deployment-Bestätigungsbelege zurück (und zeigen **Unconfirmed** in der Deployment-Aktivität an), schließen unbestätigte Build-Schritte vom letzten abgeschlossenen Build-Schritt aus und kennzeichnen die Schrittergebnisse (`· Script exited`, `· Remote command exited` oder `· Remote command unconfirmed`). Bei einem unterbrochenen Lauf können Sie mit **Inspect remote receipts** das Ziel prüfen oder mit **Continue remaining steps** die geprüften Arbeiten fortsetzen. Das Schließen des Laufdetail-Drawers stellt den Tastaturfokus auf den Viewport der Laufhistorien-Tabelle (oder das Suchfeld) wieder her, wenn Hintergrund-Polling den Lauf aus einem aktiven Filter entfernt, und überspringt die Slide-Animation bei `prefers-reduced-motion: reduce`.

### Traces {#traces}

`/traces` ist der systemweite Viewer für verteiltes Tracing, der auf
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` und
`OmnitronTraces.getServiceMap` basiert. Die Navigation über die `traceId` eines
Log-Eintrags öffnet und lädt passende Traces direkt in einer einzigen Abfrage,
wobei der Navigationskontext erhalten bleibt. Die Trace-Liste fragt `queryTraces`
alle 15 Sekunden per Polling ab (pausiert, solange der Trace-Detaildialog geöffnet
ist; eine manuelle Aktualisierung ist über die Symbolleistenschaltfläche oder `R`
möglich).

Filtern Sie die Liste aktueller Traces (bis zu 50 passende Traces, mit
`AdminDataTable` auf 10 Zeilen pro Seite paginiert) nach **Service**, **Operation**
und **Min duration (ms)**, oder setzen Sie alle Filter mit einem Klick zurück. Die
Auswahl einer Trace-Zeile öffnet den modalen Dialog **Trace details**, der
**`TraceTimeline`** rendert und für jeden Span den Service, die Operation, den
relativen Zeitachsenbalken, die Dauer sowie den Status-Chip `ok` / `error`
anzeigt. Über der Liste ist **Service map** standardmäßig hinter dem Umschalter
eingeklappt; im ausgeklappten Zustand führt sie ein eigenes 15-Sekunden-Polling
über `getServiceMap` aus und tabelliert Quell-zu-Ziel-Aufrufzahlen,
durchschnittliche Latenz und Fehlerprozentsatz (hervorgehoben, sobald
`row.errorRate > 0`).

### Nodes {#nodes}

`/nodes` — Flotten-Node-Inventar. Pro Node:
- Status, Hostname, Zeitstempel der letzten Sichtung.
- Uptime-Leiste (90 Tage in grünen/gelben/roten Segmenten — gestützt durch
  `getUptimeBar`).
- Der Zeitstempel des zuletzt protokollierten Health-Checks aktualisiert sich zusammen mit dem Node-Status, unabhängig von der langsameren historischen Aggregation. Ist die Historie nicht lesbar, bleibt der letzte Nachweis erhalten und es wird eine Warnung angezeigt.
- SSH-Konnektivitätstest.
- Aktionen pro Node: Drain, Entfernen, Bearbeiten.
- Das Bearbeiten von Host, SSH-Port, Benutzer oder Authentifizierungsmethode eines Nodes löscht jeden eingegebenen SSH-Anmeldeentwurf und blockiert **Save**, bis explizit ein aufgelisteter Schlüssel oder ein Passwort für das neue Ziel ausgewählt wurde; gefundene Schlüssel werden niemals automatisch ausgewählt. Das Umbenennen eines Nodes behält die gespeicherten Anmeldeinformationen bei. Das Ersetzen eines verschlüsselten Schlüssels erfordert entweder eine neue Passphrase oder das explizite Aktivieren der Option zum Entfernen der gespeicherten Passphrase. Geht der Zugriff auf die Schlüsselerkennung verloren, werden nur die Felder für Schlüssel und Passphrase geleert.
- **Diagnose** meldet die Cluster-Beteiligung, fehlerhafte Node-Anwendungen (wobei veraltete Readiness-Checks ablaufen, anstatt alte bestandene Prüfungen als aktuell darzustellen) sowie die von diesem Backend angekündigten Empfänger-Operationen; Filter für fehlerhafte Nodes behalten den Fokus bei, während bereichsbezogene Diagnosen untersucht werden. Fehlende Beteiligungsnachweise eines älteren Daemons werden als unbekannt angezeigt.

- **Install Omnitron** (`InitialInstallDialog`, `OmnitronNodes.installInitialNode` / `getInitialNodeInstall`): Wird `admin`-Benutzern auf nicht-lokalen, getrennten Linux-x86-64-Nodes ohne aktives Omnitron angezeigt (und wechselt zu **Installation status**, während eine Anfrage läuft). Das Öffnen des Dialogs liest den vorhandenen `InitialNodeInstall`-Datensatz des Controllers passiv aus, ohne etwas zu verändern; die Bestätigung von **Install** sendet ausschließlich die registrierte `nodeId` und eine clientseitig generierte UUIDv4-Anfrage-ID (niemals Pfade, Befehle, Konten oder URLs) und installiert keine Anwendungen. Der Controller wählt die veröffentlichte Linux-x64-`v24.10.0`-Distribution seines eigenen sauberen Commits (`xec publish-initial-runtime`), prüft Pakete/Konto/Festplatte/systemd, installiert und verifiziert `Owner PID`, `Guardian PID` und `Backend PID` samt verwalteten Updates und aktiviert den Systemstart beim Booten. Der Dialog verfolgt die aktive Anfrage im Tab-bezogenen `sessionStorage` (erfordert einen sicheren Kontext), fragt alle 2 Sekunden die Phasen (`inspecting` → `preparing` → `transferring` → `installing` → `registering` → `starting` → `verifying` → `ready` / `blocked`) ab, bietet **Retry** nur bei einer Ablehnung vor der Vorbereitung mit `retryable: true` an, enthält einklappbare **Installation details** (`Node`, `Request`, `Commit`, `Artifact SHA-256`, `Updated`), behält die aktive Installation beim Schließen bei (beim erneuten Öffnen wird der ursprüngliche Controller-Datensatz gelesen), bietet **Check status** bei Warnungen/Blockierungen an und aktualisiert das Node-Verzeichnis nach Abschluss automatisch.

Unter **Nodes → Managed backend updates** wählt ein Administrator den Build und
die Serverreihenfolge aus. **Stage from controller catalog** verteilt eine passende
versiegelte Runtime an jeden Server. Die Vorbereitung liefert sofort einen Link
zurück und zeigt den Qualifizierungsfortschritt, einen laufenden Timer für die
verstrichene Zeit, **Current at preflight**-Chips sowie `preflightSelectionRevision`
unter **Owner and rollback details**. Prüfen Sie für jeden Server den Kandidaten,
den Owner und das Rollback-Ziel, bevor Sie **Apply reviewed plan** wählen. Schmale
Layouts umbrechen lange Rollout- und Zielstatus-Chips (`multilineChipSx`),
platzieren **Check status** vor **Latest rollout** und setzen den Tastaturfokus
auf die Überschrift **Managed backend updates**, bevor **Apply reviewed plan** oder
**Reconcile node status** beim Absenden deaktiviert wird oder verschwindet (um zu
verhindern, dass eine gedrückt gehaltene Enter-Taste ein benachbartes Steuerelement
auslöst). Wiederholte oder leere `?rollout=`-URL-Parameter werden mit einem
Zurücksetzen von **Latest rollout** abgelehnt; ein Tab-bezogener `sessionStorage`-
und In-Flight-Schutz blockiert doppelte Plan-/Apply-Klicks während des Abgleichs,
verwirft veraltete oder rückschrittliche Belege (`discardSuperseded`), stellt die
Steuerelemente **Check status** und **Follow request** bereit und aktualisiert die
Node-Tabelle automatisch, sobald ein Rollout einen Endzustand erreicht. Betrachter
können den Beleg erneut öffnen, um zu sehen, was abgeschlossen wurde und wo die
Ausführung gestoppt ist. Informationen zum Artifact-Staging, zu CLI-Befehlen und
zur Wiederherstellung finden Sie unter
[Flottenübergabe](./backend-handoff.md#upgrade-a-fleet-of-managed-backends).

### Backups {#backups}

Öffnen Sie **Infrastructure → Backups** (`/backups`, Systembereich), um die
Backup-Abdeckung, Archiveinträge und Vorgangsbelege ohne schreibende
Operationen zu prüfen. Die Seite erfordert mindestens eine der Berechtigungen
`OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` oder
`OmnitronBackups.listOperations`. Sowohl **Backups**
(`/backups?tab=archives|operations`) als auch **Settings**
(`/settings?tab=sessions|security|notifications`) unterstützen als Lesezeichen
speicherbare `?tab=`-URLs, den Vor-/Zurück-Verlauf des Browsers sowie einen
berechtigungsbewussten Fallback; **Settings** lädt aktive Sitzungen bei Bedarf.
Jeder Tab wird beim Öffnen unabhängig mit einer manuellen Schaltfläche
**Refresh** geladen und blendet vorherige Zeilen aus, wenn ein Lesevorgang
fehlschlägt:

- **Coverage** (`getBackupStatus`): Warnungen zu Aufnahmepausen oder
  unbestätigten Vorgängen, konfigurierte Zeitpläne (nächste Ausführung,
  Ergebnis des letzten Durchlaufs, Fehler, übersprungene und ausgeschlossene
  Elemente), geplante Ausschlüsse sowie Abdeckung pro Stack.
- **Archives** (`listBackups`): durchsuchbare Tabelle nach Herkunft, Datenbank,
  Bucket oder Archiv-ID mit UTC-Datum und Größe, wobei nicht protokollierte
  Legacy-Herkünfte und der Umfang von Objekt-Bodies ausdrücklich ausgewiesen
  werden.
- **Operations** (`listOperations`): ausstehende und geprüfte
  Backup-/Wiederherstellungsbelege, einschließlich Vorgangs-IDs und Zuständen
  wie `Reviewed · outcome still unknown`.

Die angezeigten Archiveinträge und Zeitplannamen stammen aus dem
Controller-Index; sie überprüfen weder die Erreichbarkeit des Ziels noch
belegen sie die Wiederherstellungsbereitschaft. Verwenden Sie für Änderungen
und die operative Wiederherstellung [`omnitron backup`](./cli.md#backups).

### Projekte {#projects}

`/projects` ist das systemweite Projektregister, das alle 15 Sekunden
aktualisiert wird, solange der Tab sichtbar ist, und vom
Workspace-Umschalter in der Kopfzeile gespiegelt wird. Durchsuchen Sie
registrierte Projekte nach Name oder Pfad; jede Karte zeigt den Anzeigenamen
und die Registerkennung des Projekts, die Anzahl aktiver im Vergleich zu
insgesamt registrierten Stacks (unter Trennung primärer und importierter
Konfigurationsquellen), den absoluten Verzeichnispfad, aktivierte Stacks sowie
das Registrierungsalter an; die Auswahl der Karte öffnet den Workspace dieses
Projekts. Änderungen an der Registrierung schützen vor veralteten
Prüfergebnissen, wenn Projektmetadaten gleichzeitig geändert werden.

Die verfügbaren Aktionen richten sich nach den `OmnitronProject`-Berechtigungen:

- **Create project** (`reviewProjectCreation` und `createProject`) — erstellt
  das Grundgerüst eines geprüften Starterprojekts.
- **Add existing project** (`addProject`) — registriert ein vorhandenes
  Repository-Verzeichnis mit einer Omnitron-Konfiguration (nach einer Vorschau
  mit `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — bindet Stack-Konfigurationen aus
  Unterverzeichnissen in das ausgewählte Projekt ein.
- **Project settings** (`updateProject`) — aktualisiert den registrierten
  Repository-Pfad und listet eingebundene Stack-Konfigurationen auf.
- **Remove registration** (`removeProject`) — hebt die Projektregistrierung auf,
  ohne Dateien oder aufbewahrte Ressourcen auf dem Datenträger zu löschen, und
  zeigt Hinderungsgründe (einschließlich `runningStacks > 0`), wenn das
  Entfernen blockiert ist.

### System {#system}

Öffnen Sie `/system`, um den Host zu untersuchen, auf dem ein Daemon läuft. Mit **Host** wählen Sie den verbundenen Daemon oder einen registrierten Mesh-Knoten aus, sofern Ihre Rolle Remote-Lesezugriffe erlaubt. Der ausgewählte Knoten und der Detail-Tab sind in der URL enthalten. Jeder Messwert nennt den meldenden Host, den Erfassungszeitpunkt und die Dauer. **Live** fragt alle fünf Sekunden ab, solange der Tab sichtbar ist. Pausieren Sie die Aktualisierung, um Werte zu vergleichen, oder verwenden Sie **Refresh system snapshot** für eine einzelne Messung.

In Omnitron 0.4.15 öffnet **Inspect storage** die Hardware-Messwerte, sobald der ausgewählte Host einen Fehler meldet. Auf dem Tab **Storage** bleiben Hardware-Zustand und Dateisystemkapazität unabhängig voneinander sichtbar. Sie sehen selbst dann, wie viele Mirror-Mitglieder synchron sind, wenn ein Dateisystem noch reichlich freien Speicherplatz aufweist. Siehe [Degradierten Mirror diagnostizieren](diagnostics.md#host-storage-health).

Der Controller fordert vom ausgewählten Knoten über das authentifizierte Mesh dessen eigenen Snapshot an. Beide Seiten müssen diesen Lesevorgang unterstützen. Wenn ein älterer Knoten die Mesh-Anmeldeinformationen ablehnt, nennt die Seite den Knoten und die zu prüfende Berechtigung. Ein Viewer kann einen Knoten auswählen. Die Knoten-Anmeldeinformationen dürfen jedoch nur für den jeweils eigenen Host antworten.

CPU-Auslastung, reservierter Arbeitsspeicher, der am stärksten ausgelastete Mount-Punkt und der Netzwerkdurchsatz teilen sich eine kompakte Zusammenfassung. **Overview** umfasst die Laufzeit von Host und Daemon, den Prozessspeicher, den gemeldeten Build sowie eine aufklappbare Auslastung pro Kern. **Storage** listet alle gemeldeten Mount-Punkte nach Auslastung mit ihren verfügbaren Bytes auf. **Network** listet die gemeldeten externen Schnittstellen mit beiden IP-Familien und der Verbindungsgeschwindigkeit auf. Bei aktualisierten Peers aggregiert die Rate aktive externe Schnittstellen, sobald Messwerte vorliegen. Ältere Peers melden ihren ursprünglichen Umfang der Netzwerk-Abtastung.

Ein unvollständiger Snapshot benennt jeden fehlenden Collector sowie dessen Grund. Ein nicht erreichbarer Peer behält seine letzte eigene Messung samt Warnung bei. Ein Wechsel des Hosts verwirft den vorherigen Messwert. Ein Snapshot, der älter als 15 Sekunden ist, wird als veraltet markiert. Eine Remote-Uhr, die mehr als 15 Sekunden vorgeht, wird gesondert gemeldet. CLI und Agents erhalten denselben Snapshot mit `omnitron --json system --node <id>`.

### Dashboard-Builder {#dashboard-builder}

Öffnen Sie `/dashboard-builder`, wählen Sie ein Dashboard aus und klicken Sie anschließend auf **Edit layout**. Über **Add panel** können Sie Anwendungsanzahlen und Ressourcensummen, den aufbewahrten CPU- oder Speicherverlauf, Fehlschläge und Neustarts, die Controller-Runtime oder auslösende Alarme auswählen. Legen Sie Titel, Breite und optional den exakten Anwendungsnamen fest. Ein Anwendungs-Panel folgt dem ausgewählten Projekt und Stack. Controller-Panels weisen ihren Geltungsbereich ausdrücklich aus.

Verwenden Sie die Optionen eines Panels, um es zu bearbeiten, weiter nach
vorne oder hinten zu verschieben (einschließlich direkter Tastaturverschiebung
mit Konfliktschutz gegen gleichzeitige Layout-Bearbeitungen) oder zu entfernen.
Diese Aktionen funktionieren vollständig über die Tastatur. Auf schmalen
Bildschirmen ordnen sich die Karten einspaltig an. Die Aktion **Data** eines
Diagramms öffnet die exakten zugrunde liegenden Messwerte. Verlaufsdiagramme
verwenden aufbewahrte Messpunkte mit ihren ursprünglichen Zeitstempeln.
Fehlende Messpunkte hinterlassen Lücken. Eine nicht verfügbare Quelle oder
fehlende Berechtigung wird auf dem betroffenen Panel angezeigt. Eine
fehlgeschlagene Alarmabfrage darf sich nicht in einen Zählerstand von null
verwandeln.

Wenn **Live** pausiert ist, führt die Auswahl einer anderen Datenquelle oder
eines anderen Verlaufsfensters zu einem einmaligen Lesevorgang. **Refresh**
fordert eine weitere Messung an.

**Dashboard options → Settings** ändert Namen, Aktualisierungsintervall und Verlaufsfenster. **New dashboard** startet ein leeres Board. **Duplicate** erzeugt ein unabhängiges Layout. **Export layout** und **Import layout** übertragen versioniertes JSON zwischen Browsern. Importe validieren das Layout und legen ein separates Dashboard an. Layout-Änderungen werden in diesem Browser gespeichert. Falls der Speicher einen Schreibvorgang ablehnt, exportieren Sie das Sitzungs-Layout vor dem Schließen. Das Dokument enthält Panel-Definitionen und Filter. Messwerte und Berechtigungen stammen aus der empfangenden Console.

### Einstellungen {#settings}

`/settings` nutzt vier Prism-Tabs für das angemeldete Konto sowie
browserlokale Benachrichtigungseinstellungen:

- **General** — zeigt das aktuelle Kontoprofil (Benutzername, Anzeigename,
  Rolle, Benutzer-ID) zusammen mit der Karte **Backend runtime**
  (`BackendRuntimeCard`).
- **Security** — Self-Service-Passwortänderung, die clientseitig mit
  `consolePasswordError` validiert wird, bevor `OmnitronAuth.changePassword`
  aufgerufen wird.
- **Sessions** — listet aktive Sitzungen aus `OmnitronAuth.getActiveSessions`
  auf, kennzeichnet die `current`-Sitzung, widerruft einzelne andere Sitzungen
  über `OmnitronAuth.signOut` und stellt **Revoke All Others** bereit, wenn
  mehr als eine weitere Sitzung aktiv ist.
- **Notifications** — browserlokale (`localStorage`) Schalter für
  Desktop-Benachrichtigungen (fordert beim Aktivieren die
  `Notification`-Berechtigung des Browsers an), akustische Alarme und den
  minimalen Schweregrad-Schwellenwert (`ALERT_SEVERITIES`: `info`, `warning`,
  `critical`).

Die Designauswahl (**Light**, **Dark**, **Use system theme**) befindet sich im
Menü **Account** in der Kopfzeile und nicht in einem eigenen Einstellungs-Tab.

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

Das Zugriffstoken wird in `sessionStorage` unter dem Schlüssel
`omnitron_token` (über `SessionTokenStorage` von Prism) vorgehalten. Beim
Abmelden wird es gelöscht und `OmnitronAuth.signOut({ sessionId })` aufgerufen.
Die Methoden `signIn`, `validateToken`, `validateSession`, `refreshSession` und
`signOut` deklarieren einen anonymen Transportzugriff. Sitzungs-IDs bleiben
Bearer-Anmeldeinformationen; eine authentifizierte Abmeldung prüft zusätzlich
die Eigentümerschaft.

## RBAC in der Benutzeroberfläche {#rbac-in-the-ui}

Die Web-App nutzt die drei menschlichen Rollen des Daemons (`viewer`, `operator`, `admin`) über `OmnitronAccess.describe()`. Die Antwort wird aus den aktiven RPC-Dekoratoren und Autorisierungsregeln aufgebaut. Im Browser gibt es keine eigenständig gepflegte Rollenmatrix.

| Bereich | Verhalten |
| --- | --- |
| Navigation und geschützte Seiten | Werden nur angezeigt, wenn die zugrunde liegende Lesemethode gewährt ist (`/audit` erfordert sowohl `OmnitronAudit.available` als auch `OmnitronAudit.list`; das projektbezogene `/pipelines` erfordert `OmnitronPipelines.listWorkspace`; `/backups` erfordert eine beliebige `OmnitronBackups`-Leseberechtigung) |
| Steuerelemente und Dialoge für Änderungen | Werden ausgeblendet, wenn die entsprechende RPC-Capability fehlt |
| Access | Zeigt die Methodenberechtigungen des aktuellen Kontos an; Steuerelemente für Administratorkonten erfordern eigene Berechtigungen |
| SSH-Workspace | Nur für Administratoren, mit Live-Sitzungs- und Eigentümerschaftsprüfungen bei jedem Vorgang |
| Settings | Einstellungen für das aktuelle Konto bzw. die aktuelle Sitzung sowie Passwortänderungen |

`useAccess()` und `Can` verarbeiten typisierte `service.method`-Capabilities; `AccessBoundary` verwendet den reinen Guard-Authentifizierungseinstieg von Prism. Eine fehlende oder fehlgeschlagene Überprüfung gewährt keinerlei Rechte. Der Daemon setzt jede Anfrage unabhängig durch. Siehe [Console-Zugriff](./access.md) für Grenzen und Erweiterungspunkte.

## Echtzeit-Ereignisfluss {#real-time-event-flow}

Die Web-App verwendet `OmnitronEvents` für Live-Aktualisierungen:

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

Kanäle werden gegen `ALL_EVENT_CHANNELS` validiert (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` usw. — unbekannte Namen liefern `400 Bad Request`), und `unsubscribe()` erwartet keine Argumente, da es das Abonnement des aufrufenden Peers freigibt. Die Console nutzt zwei Transporte für eine gemeinsame Netron-API. Typisierte Aufrufe wie `OmnitronLogs.queryLogs` und `OmnitronNodes.getKernelRollout` verwenden den HTTP-Transport unter `/netron/` (wobei mehrdeutige Transportabbrüche mit `isLostRpcAcknowledgement` aus `@omnitron-dev/omnitron/dto/services` von bestätigten Fehlschlägen unterschieden werden). Push-Ereignisse nutzen den WebSocket-Transport unter `/ws`. Der Browser authentifiziert seinen Netron-Peer und abonniert über `OmnitronEvents`.

Die Web-App abonniert über einen einzelnen `DaemonWsClient`
(`src/netron/ws-client.ts`), der den gemeinsamen Realtime-Store speist.
Die Statusleiste hält während der gesamten authentifizierten Console ein
Abonnement aufrecht, einschließlich des Direkteinstiegs in Access, Files oder
Terminal. Seitenabonnements teilen sich dieselbe Verbindung; das Verlassen
einer Seite trennt die Statusleiste nicht.

**Live** bedeutet, dass sowohl Authentifizierung als auch Ereignisabonnement
erfolgreich waren. **Polling** bedeutet, dass Push nicht verfügbar ist und
begrenztes Polling Aktualisierungen liefert. Das Freigeben des letzten
Verbrauchers setzt den Verbindungszustand sofort zurück; eine zuvor
verbundene Seite kann keinen veralteten Live-Indikator zurücklassen. Abmeldung
und widerrufene Sitzungen schließen ihre Abonnements. Diese Regeln gelten für
jede autorisierte Rolle.

## Build- und Ausführungsmodi {#build--run-modes}

### Entwicklungsmodus {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Der RPC-Client verwendet eine relative `baseUrl`, sodass der Vite-Dev-Server
Anfragen für ihn an den Daemon weiterleitet (siehe `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (Daemon-HTTP) und `/ws` → den Netron-WebSocket-Transport
des Daemons auf `:9802`. Der Daemon muss bereits laufen (`omnitron up`).

Der Dev-Server läuft bewusst auf Port `9810`, außerhalb von `9800`–`9803`.
Früher belegte er `9802` – den WebSocket-Port des Daemons –, sodass er nicht
starten konnte, während der Daemon lief, mit dem er kommunizieren sollte, und
sein eigener `/ws`-Proxy auf sich selbst zurückverwies. Melden Sie sich mit
demselben Konto an, das Sie auch für den Produktions-Build verwenden – die
Migration `001_initial_schema` legt beim ersten Daemon-Start einen einzelnen
`admin`-Benutzer mit dem Passwort `admin` an, und dieses Passwort muss vor
einer externen Freigabe über Einstellungen → Sicherheit geändert werden. Der
Start der Console fällt auf Loopback zurück, solange dieser initiale Seed
verwendet wird. Ein Master lehnt die öffentliche TCP-/HTTP-/WebSocket-Registrierung
ab, bis die Zugangsdatenprüfung bestätigt, dass der Seed nicht mehr akzeptiert
wird; eine nicht verfügbare Prüfung lehnt die Veröffentlichung ebenfalls ab.

### Produktions-Build {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Das kompilierte Bundle landet in `webapp/dist/`. Es wird **nicht** direkt vom
Daemon ausgeliefert – `omnitron webapp start` startet einen `omnitron-nginx`-Container,
der `dist/` einbindet (mountet), auf `:9800` ausliefert und als Reverse-Proxy
`/netron/*` an den HTTP-Listener des Daemons (`:9801`) sowie `/ws` an dessen
WebSocket-Transport (`:9802`) weiterleitet.

Ein laufender nginx-Container kann dieses Verzeichnis direkt lesen. Für eine
Validierung, während die Console Traffic bedient, verwenden Sie den
[isolierten Build](#publishing-console-updates) aus dem Stammverzeichnis des
Omni-Repositories. Das Ausgabeverzeichnis muss neu sein.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktivieren Sie Backend und Frontend gemeinsam, wenn eine Änderung RPC-Services
hinzufügt. `OmnitronAccess` und `OmnitronTerminal` werden beim Start des Masters
registriert; das bloße Kopieren von Browser-Assets kann sie nicht aktivieren.
Planen Sie den Neustart des Daemons rund um überwachte Workloads, überprüfen Sie
die neuen Services über die CLI und schalten Sie erst dann die ausgelieferten
Assets um. Halten Sie das vorherige Frontend für ein Rollback bereit.

Erfassen Sie vor dem Neustart den Status jeder Anwendung sowie den Zustand der
Kindprozesse, nicht nur die aggregierte Online-Anzahl. Prüfen Sie, ob native
ausführbare Dateien noch vorhanden sind, ob der installierte Abhängigkeitsgraph
die vorgesehene Titan-Instanz auflöst und ob unveränderliche Runtime-Prüfungen
bestehen. Langlebige Prozesse können gesund bleiben, nachdem ihre Abhängigkeiten
auf dem Datenträger für einen Neustart inkompatibel geworden sind.

Bewahren Sie das vorherige Backend, das Frontend, die Konfiguration, einen
konsistenten Datenbank-Snapshot, Lockfiles sowie die tatsächlichen
Abhängigkeits-Artefakte auf. Eine Quell-Revision oder ein Hash-Manifest allein
kann eine nicht archivierte, im Entwicklungsmodus verlinkte Runtime nicht
rekonstruieren. Ersetzen Sie nicht den alten Integritäts-Hash eines Experiments,
um neue Abhängigkeiten zuzulassen; registrieren Sie eine eigene Fortsetzung und
behalten Sie die vorherigen Ergebnisse bei.

Überprüfen Sie nach der Aktivierung die effektiven Berechtigungen mit
`omnitron access show`, vergleichen Sie jeden zuvor laufenden Prozess mit der
Baseline und prüfen Sie zusätzlich zum Prozessstatus den Zustand (Health) der
Anwendungen. Testen Sie Admin-, Operator- und Viewer-Ansichten, den Entzug von
Sitzungen sowie eine unabhängig verifizierte SSH-Verbindung. Vergewissern Sie
sich, dass Trust-Änderungen und Terminal-Lifecycle-Events im Audit erscheinen.
Entfernen Sie temporäre Testkonten und schließen Sie Test-Shells nach der
Überprüfung.

### Webapp öffnen {#open-the-webapp}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron webapp build` | Bundle kompilieren (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Den `omnitron-nginx`-Container starten, der statische Dateien und das Gateway bereitstellt (`-f`/`--force` erstellt ihn neu) |
| `omnitron webapp stop` | Den nginx-Container stoppen und entfernen |
| `omnitron webapp status` | Melden, ob der Console-Container läuft bzw. gesund (healthy) ist |
| `omnitron webapp open` | Die laufende Webapp im Systembrowser öffnen (startet sie zuerst, falls gestoppt) |

Alle Console-Lifecycle-Befehle unterstützen `--json` mit genau einem
strukturierten Ergebnis und ohne Fortschritts-Fließtext. Ein fehlgeschlagener
Folgeschritt nach erfolgreichem Start wird als `outcome: "applied"` gemeldet,
statt zu implizieren, die Console sei wieder gestoppt worden. Verwenden Sie
`omnitron --json webapp status`, um den beobachteten Container-Zustand zu
inspizieren; siehe [CLI-Ausgabe und Lifecycle-Ergebnisse](./cli.md#webapp-console-ui).


## Projektumschalter {#project-switcher}

Der Header zeigt den durch die aktuelle URL benannten Workspace an. Nutzen Sie
das Workspace-Menü, um ein Projekt erneut aufzurufen. Das Öffnen eines Links zu
einem anderen Projekt führt Sie zum Eigentümer der Ressource, auch in einem
neuen Tab. Die Zurück-Schaltfläche des Browsers kehrt zur vorherigen Adresse
und deren Stack-Filter zurück.

## Leere und nicht verfügbare Daten {#empty--error-states}

Ein abgeschlossenes Inventory mit null Einträgen zeigt einen Leerzustand an. Ein
initialer Lesefehler zeigt den Fehler sowie eine Aktion zum erneuten Versuch an.
Schlägt eine Aktualisierung nach einem früheren Erfolg fehl, kennzeichnen
Seiten, die die letzte Beobachtung beibehalten, diese als veraltet (stale). Eine
Zugriffsverweigerung löscht geschützte Messwerte in der betroffenen Ansicht. Eine
verspätete Antwort aus der vorherigen Ansicht kann diese nicht erneut befüllen.
Prüfen Sie vor einem erneuten Versuch den aktuellen Workspace und die
Berechtigung.

## Performance-Merkmale {#performance-characteristics}

- **Code-Splitting** — jede Seite wird über `React.lazy` nachgeladen.
- **HMR** — Vite + SWC; im Entwicklungsmodus sofort wirksam.
- **Polling + Push** — Seiten fragen den Daemon in einem Intervall ab und
  der gemeinsame `zustand`-Realtime-Store wendet per Push empfangene Events an;
  keine TanStack-/React-Query-Cache-Schicht. `usePolledResource` und
  `usePollingEffect` binden das Polling in `useLayoutEffect` (und aktualisieren
  Callback-Refs erst nach abgeschlossenen Renders), sodass React `<Suspense>`
  Timer trennt und Hintergrund-Lesevorgänge pausiert, während eine Ansicht
  pausiert (suspended) oder ausgeblendet ist, und eingehängte Inventory-Reader
  während Polls in der Layout-Phase verfügbar bleiben.
- **WebSocket** für `OmnitronEvents`-Subscriber — ein `DaemonWsClient`-Socket
  pro Tab.

## Neue Seite hinzufügen {#adding-a-new-page}

1. Legen Sie die Seite unter `src/pages/` ab und registrieren Sie ihre Lazy-Route in `src/routes/index.tsx`.
2. Deklarieren Sie den System- oder Projekt-Scope der Seite, die erforderlichen RPC-Berechtigungen und die Unterstützung für Stack-Filter in `src/routes/navigation.tsx`. Die Seitenleiste, die Befehlspalette und der Route-Guard lesen dieselbe Definition. Verwenden Sie den gemeinsamen Workspace-URL-Builder für Links zu Ressourcen.
3. Lesen Sie über den typisierten Netron-Service in `src/netron/client.ts`. Nutzen Sie das gemeinsame Inventory für Projektdaten und `usePolledResource` für unabhängig aktualisierte Messwerte.
4. Testen Sie den direkten Einstieg, Workspace-Wechsel und die am geringsten privilegierte Rolle, die die Seite nutzen kann.

## Anti-Patterns {#anti-patterns}

- **Secrets in `localStorage` speichern.** Verwenden Sie dort ausschließlich das
  Auth-Token; für echte Secrets ist `OmnitronSecrets` des Daemons der richtige
  Ort.
- **Polling statt Subscribing.** Wenn `OmnitronEvents` die Änderung bereits
  aussendet, nutzen Sie es – das erspart dem Daemon viele RPC-Roundtrips.
- **`AuthGuard` umgehen.** Jede geschützte Route sollte unter dem
  `<AuthGuard>`-Wrapper liegen; Ad-hoc-Auth-Prüfungen pro Seite driften
  auseinander.
- **Den Daemon direkt mit `fetch` aufrufen.** Verwenden Sie die typisierten
  Service-Proxys aus `src/netron/client.ts` – sie tragen das Bearer-Token mit
  und liefern Ihnen End-to-End-Typen aus den Daemon-DTOs.

## SSH- und Rollenverwaltung {#ssh-and-role-administration}

Der [SSH-Workspace](./terminal.md) bietet unabhängige Terminal-Tabs, geteilte
Ansichten (Split View), Suche, Einfügeprüfung (Paste Review) sowie einen
gemeinsamen CLI-/Backend-Lifecycle über Xec. Er wird per Lazy-Loading geladen
und bleibt nach der ersten Verwendung über Navigationen hinweg eingehängt
(mounted).

[Zugriff](./access.md) zeigt jeder menschlichen Rolle die Policy des laufenden
Daemons an. Administratoren können Konten anlegen, Rollen ändern und Sitzungen
widerrufen. Kontoänderungen und ihre Audit-Einträge werden gemeinsam festgeschrieben
(Commit); Abfragen des Kontoverzeichnisses geben niemals Passwort-Hashes oder
Zweitfaktor-Secrets zurück.

## Kompakte Navigation und Scrollen {#compact-navigation-and-scrolling}

Konsolenseiten verwenden einen einzelnen Breadcrumb-Pfad zur Orientierung und Navigation. Eine ausgeblendete Überschrift der ersten Ebene und der Titel des Browser-Tabs behalten den Seitennamen für die Barrierefreiheit bei. Übergeordnete Breadcrumbs nutzen clientseitiges Routing, sodass beim Wechseln zwischen Bereichen eingehängte Workspaces und ihre SSH-Sitzungen erhalten bleiben. Seitenaktionen verbleiben neben dem Pfad; Inhaltsüberschriften kennzeichnen weiterhin Karten und Unterabschnitte.

Der aktive Eintrag in der Seitenleiste kennzeichnet den Bereich, zu dem die geöffnete Ressource gehört. Übergeordnete Breadcrumbs verlinken auf Bestandsübersichten, die der Operator lesen kann. Die Zurück-Schaltfläche des Browsers stellt die verweisende Seite mit ihrem ursprünglichen Workspace und Filter wieder her.

Die Anwendungshülle füllt den verfügbaren Viewport aus. Kopfzeile, Navigation und Statusleiste bleiben innerhalb des Fensters, während reguläre Seiten im Hauptbereich scrollen. SSH-Bereiche und die Topologie-Zeichenfläche verwalten ihr internes Scrollen selbst. Auf schmalen Bildschirmen blendet die Statusleiste sekundäre Details schrittweise aus, behält jedoch den Verbindungs- und Anwendungszustand bei. Prism-Theme-Tokens liefern die Farben für Terminalhintergrund, Text, Cursor und Auswahl.


### Rückmeldung bei Vorgängen {#feedback-for-operations}

Von Benutzern ausgelöste Vorgänge reagieren unmittelbar am Ort der Aktion. Die gemeinsam
genutzte Komponente `OperationStatus` der Konsole zeigt den Namen des Vorgangs, den
relevanten Kontext und die verstrichene Wartezeit an; MUI-Ladeschaltflächen verhindern
mehrfache Übermittlungen. Nach zehn Sekunden weist der Status ausdrücklich darauf hin,
dass noch auf eine Bestätigung gewartet wird. Dabei handelt es sich um Warteindikatoren,
nicht um Fortschrittsschätzungen. Screenreader erhalten den Vorgangsstatus ohne sekündliche
Sprachaktualisierung; Einstellungen für reduzierte Bewegung werden berücksichtigt.

SSH-Verbindungsaufbau/-Trennung, Öffnen und Speichern von Dateien, Übertragungssteuerungen,
Konto- und Rollenänderungen, Stack-Importe, Topologie-Lesevorgänge/-Planungen/-Änderungen,
das Speichern von Automatisierungsdefinitionen, Release-Bereinigungen und das manuelle
Aktualisieren von Nodes nutzen diese Rückmeldung. Fehler verbleiben in dem Dialog oder
Workspace, in dem der Vorgang angefordert wurde. Mutationen werden nicht automatisch
wiederholt. Ein Anfrage-Timeout darf nicht als Beleg dafür dargestellt werden, dass der
entfernte Vorgang fehlgeschlagen ist oder abgebrochen wurde.

Während einer Hintergrundaktualisierung kann die aktuelle autorisierte Ansicht den zuletzt
erfolgreich gelesenen Stand beibehalten. Eine explizite Aktualisierung zeigt ihren eigenen
Wartezustand an. Übertragungen behalten den Byte-/Dateifortschritt vom Daemon bei; ein
Upload, der auf seine Veröffentlichung wartet, bedeutet noch keinen Abschluss, nur weil
alle Bytes übertragen wurden.

Der Designvertrag ist für jede neue Aktion derselbe: sofortige Bestätigung, ein
wahrheitsgemäßer Wartezustand, ein bestätigtes Ergebnis oder ein handlungsleitender Fehler
sowie Details bei Bedarf. Halten Sie die primäre Rückmeldung neben dem auslösenden
Steuerelement und vermeiden Sie doppelte Banner und Dialoge. Ein unbekannter Abschluss ist
ein eigener Zustand, niemals ein Erfolg oder ein erfundener Prozentsatz. Tastaturfokus und
barrierefreie Statusansagen sind Bestandteil der Aktion, kein zusätzlicher Interaktionsmodus.

CLI und Agenten müssen dieselben Ergebniskategorien und Diagnose-IDs wie die Konsole
erhalten. In HTTP RPC unterscheiden stabile numerische Fehlercodes zwischen verweigertem
Zugriff (403), verlorener Identität (401), Konflikten (409) und nicht verfügbarer
Autorität (503). Weder ein Lade-Spinner noch eine englische Fehlermeldung stellt einen
Automatisierungsvertrag dar.

### Ein aufgeklapptes Protokollereignis lesen {#reading-an-expanded-log-event}

Ein aufgeklapptes Ereignis setzt die ausgewählte Zeile auf derselben Fläche fort, mit
einer schmalen Akzentlinie für das Log-Level und ausgerichtetem Kontext, getrennt durch
dünne Trennlinien. Mehrzeilige Nachrichten behalten Zeilenumbrüche bei, und lange Tokens
werden innerhalb des Viewports umgebrochen. Bei schmalen Fenstern rückt die Nachricht
unter Zeitstempel, Anwendung und Level, und Metadatenfelder werden gestapelt.

Mit **Enter** oder der **Leertaste** auf der Zeile wird diese aufgeklappt. **Escape**
klappt das Ereignis wieder zu und setzt den Fokus zurück auf das Aufklappelement.
Anwendungsfelder, Ereignis- und Erfassungszeiten, Quell-Stream, Trace und Labels bleiben
lesbar, ohne eine JSON-Karte öffnen zu müssen. **Raw event** zeigt den vollständigen
Originaldatensatz einschließlich Erfassungssequenz und Empfangsmetadaten an. **Copy JSON**
kopiert diesen Datensatz und meldet Fehler bei der Zwischenablage mit einem Fallback auf
auswählbaren Text.

### Tabellen, Filter und Overlays {#tables-filters-and-overlays}

Die gemeinsam genutzten Prism-Komponenten `Table` und `AdminDataTable` kapseln das
horizontale Scrollen innerhalb von `TableViewport`. Fokussieren Sie einen benannten
Tabellenbereich, um mit der Tastatur zu scrollen; Zeilen mit `onRowClick` akzeptieren
ebenfalls die Eingabe- und Leertaste, ohne verschachtelte Links oder Schaltflächen
abzufangen. Die Paginierung bleibt außerhalb der scrollenden Zeilen und ordnet sich neu
an, wenn ihr Container schmal ist. `maxHeight` begrenzt die Zeilen, nicht die Paginierung.
Die Konsole weist breiten Betriebstabellen eine lesbare Mindestbreite zu, anstatt deren
Spalten in das Fenster zu quetschen.

Das Audit-Protokoll ist ein nur für Administratoren zugänglicher Verlauf von
Control-Plane-Aktionen über alle Projekte hinweg; die Workspace-Auswahl schränkt ihn
nicht ein. Ressourcen-, Aktions- und Akteursfilter sind explizit. Jede Zeile zeigt einen
kompakten Zeitstempel, die Aktion, das Ergebnis und den Akteur an. Klappen Sie sie per
Klick, Eingabe- oder Leertaste auf, um den genauen Zeitpunkt, die Ressource, den Ursprung
und strukturierte Details über denselben Feld-Renderer wie bei Anwendungsprotokollen zu
lesen. Mit Escape werden die Details wieder zugeklappt. Lange Bezeichner werden innerhalb
der Zeile umgebrochen.

Akteurs-Badges behalten die Unterscheidung zwischen **Local client** (`omnitron-local`,
CLI oder MCP, die über den privaten Unix-Socket zugelassen wurden), **System** (eigene
Aktion des Daemons), **Service** (ein anderer Control-Plane-Principal) und **User** (ein
Konsolenkonto) bei. Die vollständige gespeicherte Identität bleibt in den Details
verfügbar; ein Badge erfindet keinen Benutzernamen und führt keine unterschiedlichen
Principals zusammen.

**Load older** friert die sichtbare Seite ein und folgt der ID des letzten Eintrags. Der
Server sortiert identische Zeitstempel nach der ID und vergleicht Zeitstempel direkt in
PostgreSQL, sodass die geringere Zeitstempelpräzision von JavaScript keine Datensätze
überspringen kann. **Resume** oder **Refresh** kehrt zur neuesten Seite zurück. Ein
gelöschter Cursor erfordert eine Aktualisierung; ein nicht verfügbarer Verlauf wird nicht
als leeres, fehlerfreies Protokoll dargestellt. Strukturierte Details sind begrenzt und
Zugangsdaten werden sowohl beim Schreiben als auch beim Lesen geschwärzt, einschließlich
verschachtelter Arrays aus älteren Datensätzen. Historische `[object]`-Platzhalter können
Informationen, die nie gespeichert wurden, nicht wiederherstellen.

Der Zugriffsbereich verwendet ein kompaktes Kontoaktionsmenü, eine einklappbare
Rollenreferenz und eine löschbare Berechtigungssuche mit einem expliziten Zustand für
fehlende Treffer. Berechtigungen stammen weiterhin vom Daemon; eine visuelle Neuanordnung
ändert nichts an der Richtlinie.

Formulare und Menüs erben die MUI-Überschreibungen von Prism. Dialoge füllen kleine
Viewports mit `100dvh` aus; ihr Inhalt scrollt, während Aktionsschaltflächen erreichbar
bleiben. Lange Menübeschriftungen werden umgebrochen, Formularpaare stapeln sich auf
kleinen Fenstern, und sekundäre Kontoaktionen geben den Tastaturfokus beim Schließen an
ihren Auslöser zurück. Öffnen Sie einen Bestätigungsdialog, um einen Vorgang zu
überprüfen; das bloße Öffnen eines Menüs oder Formulars führt ihn nicht aus.

Die Workspace-Auswahl verwendet dasselbe MUI-Menü und dieselben Prism-Abstände wie
Zeilenaktionen, Select-Steuerelemente und Kontextmenüs. Menügruppen haben symmetrische
Trennlinienabstände, und das Menü scrollt innerhalb des Viewports als ein einzelner
Tastaturbereich. Pfeiltasten wechseln zwischen den Einträgen; Pos1/Ende springen an den
Anfang bzw. das Ende. **Add project** öffnet das vorhandene Registrierungsformular und wird
nur bei vorhandenem `OmnitronProject.addProject` angeboten; das Öffnen des Formulars
registriert noch nichts.

Führen Sie alle Konsolentests mit `pnpm --dir apps/omnitron/webapp test` aus. Dieser
Befehl umfasst sowohl `test/webapp` als auch direkt in `webapp/src` liegende Tests unter
Verwendung derselben Aliase wie die Paket-Suite, einschließlich realer Verbindungspunkte
von Topologie-Nodes.

Die Konsole übergibt das gemeinsam genutzte `omnitronTheme` von Prism an `PrismProvider`. Das Theme liefert die hellen und dunklen Oberflächen, Komponentengeometrien und Interaktionszustände.

## Automatisierungs-Workspace {#automation-workspace}

Administratoren verwenden **Pipelines**, um Task-Abhängigkeiten zu bearbeiten, Ausführungsziele auszuwählen und eine exakte Definition vor dem Start eines Laufs zu prüfen. Öffnen Sie einen aufgezeichneten Lauf, um dessen Schritte und Ausgaben zu inspizieren. [Pipeline-Ausführung und -Wiederherstellung](./automation.md)

**Flows** verbindet Quellen, Entscheidungen und Ausgaben. Ein Administrator kann ein Beispielereignis testen und eine vorgeschlagene Auswirkung prüfen, bevor der Graph im ausgewählten Workspace aktiviert wird. [Einen Ereignis-Flow erstellen](./flows.md)

**Agent Studio** verbindet einen Operator über lokale Subscription-Connectoren mit einem Team. Im System-Workspace kann ein Interview einen Projekt-Starter empfehlen. In einem Projekt-Workspace gehört die Konversation zu diesem Projekt und kann auf einen einzelnen Stack beschränkt werden. Entwürfe, Anhänge und ausstehende Sendevorgänge bleiben auf ihre ursprüngliche Konversation isoliert, und doppelte Abfrageziel-IDs werden abgewiesen. Der Operator prüft den Vorschlag. Dateierstellung und Deployment nutzen die Berechtigungen und Prüfprozesse ihrer jeweiligen Dienste. [Agent Studio ausprobieren](./studio.md#try-agent-studio)

## Watch-Konfiguration {#watch-configuration}

Beim erneuten Aktivieren der Überwachung wird die zuletzt vom Daemon akzeptierte Boot- oder Reload-Konfiguration verwendet, einschließlich einer aus einem registrierten Projekt ausgewählten Konfiguration. Es wird keine fremde Konfiguration aus dem Arbeitsverzeichnis des Aufrufers neu ermittelt. Build-Watcher für registrierte Anwendungen erscheinen im selben Watch-Status wie klassische Datei-Watcher.

Das Lesen von Definitionen, initiale Builds und Watch-Rebuilds lösen Compiler-Quelllabels
und Diagnosen relativ zum Quelleinstieg auf. Sie hängen nicht vom Arbeitsverzeichnis des
Controller-Prozesses ab. Quellcode von Workspace-Paketen wird nach derselben
Auflösungsrichtlinie kompiliert; installierte Pakete behalten ihre
Runtime-Abhängigkeitsidentität.


## Datei-Workspace {#file-workspace}

[Dateien](./files.md) bietet zwei unabhängige Node-Speicherorte in Tabs, versionsgeprüfte Textbearbeitung und dauerhafte Kopiervorgänge zwischen Nodes. Prism-Tabs und Tabellen-Viewports teilen sich die Konsolenhülle; CodeMirror wird erst geladen, wenn ein Dokument geöffnet wird. Schmale Fenster behalten beide Bereiche hinter einem A/B-Umschalter bei. Die Standardfreigabe ist `/`, begrenzt durch die Administratorautorisierung und das OS-Konto des Daemons; die Node-Konfiguration kann Wurzelverzeichnisse einschränken, schreibgeschützt machen oder den Zugriff deaktivieren. Bei Auswahl eines Verzeichnisses stehen explizite Modi zum Archivieren als Datei sowie zum Packen und Wiederherstellen bereit, wobei die unterstützten Formate auf den gewählten Nodes geprüft werden. Der Übertragungsfortschritt unterscheidet zwischen Snapshots, Kodierung, Netzwerkbytes, Wiederherstellung und unvollständiger Veröffentlichung; bei Bereinigungsfehlern bleibt eine eigene Wiederholungsaktion verfügbar.


## Gemeinsame API-Verträge {#shared-api-contracts}

Konsole und CLI teilen sich die von `@omnitron-dev/omnitron/dto/services` exportierten Wire-Verträge zusammen mit isolierten internen Dienststartverträgen (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` in `shared/dto/internal-service.ts`). Backup-Abdeckung, Audit-Abfragen, Node-Zustand, Rollout-Fortschritt und Release-Build-Fortschritt sind in der gemeinsamen DTO-Schicht deklariert; die Daemon-Implementierungen verwenden dieselben Definitionen. Bestehende Diensttyp-Exporte bleiben aus Kompatibilitätsgründen verfügbar. Die Typprüfung der Konsole lädt keine Daemon-, Datenbank-, Befehls-, Dienst- oder Runtime-Implementierungsmodule, und ein Compiler-Graph-Regressionstest überprüft den vollständig aufgelösten Dateigraphen der Konsole mit demselben `@typescript/native`-Compiler, der auch von `build-console` aufgerufen wird.

## Console-Updates veröffentlichen {#publishing-console-updates}

Aus einem Source-Checkout heraus führt `pnpm --filter @omnitron/console build` eine Typprüfung durch und erstellt den Build vor der Veröffentlichung in ein temporäres Verzeichnis. `omnitron webapp build` verwendet denselben Pfad. Vite leert dabei niemals das Verzeichnis, das nginx ausliefert.

Gehashte Assets werden aufgenommen, bevor das neue HTML atomar ersetzt wird, während das eingehängte Verzeichnis bestehen bleibt. Bestehende URLs können ihre Bytes nicht ändern. Der Publisher behält mindestens drei Generationen sowie eine siebentägige Aufbewahrungsfrist bei; die Bereinigung entfernt ausschließlich Dateien, die in seinem Publikations-Ledger verzeichnet sind und deren Bytes unverändert sind. Unbeteiligte Dateien werden niemals gelöscht. Das Ledger und ein exklusiver Schreib-Lock liegen neben `dist` außerhalb des Web-Roots. Ein abgebrochener Publisher hinterlässt einen Lock mit seiner PID zur Überprüfung; vergewissern Sie sich, dass der Prozess beendet ist, bevor Sie ihn entfernen.

Der Runtime-Freezer lehnt ein Paket ab, das ein `webapp`-Verzeichnis ohne `webapp/dist/index.html` enthält. Binden Sie die vollständig vorab erstellte Console vor dem Einfrieren ein; ein bewusst Headless-betriebenes Paket lässt `webapp` vollständig weg. Ändern Sie niemals eine versiegelte Runtime, um fehlende Assets hinzuzufügen: Bereiten Sie ein vollständiges Artefakt vor, überprüfen Sie es, aktivieren Sie es anschließend über den Workflow für die [Backend-Übergabe](./backend-handoff.md) und gleichen Sie den Console-Container mit `omnitron webapp start` ab.

Nur erfolgreiche Asset-Antworten werden zwischengespeichert: Inhaltsgehashte URLs sind unveränderlich; ungehashte Assets erfordern nach einer Stunde eine Revalidierung. Fehlgeschlagene Antworten, einschließlich fehlender Chunks (404), verwenden `Cache-Control: no-store`. Dies verhindert, dass eine vorübergehend fehlende Datei einen Browser nach der Wiederherstellung auf einer fehlgeschlagenen Route festhält. Browser, die solche Fehler aus älteren Versionen zwischengespeichert haben, erfordern möglicherweise ein erzwungenes Neuladen (Hard Reload).

Ein geöffneter Tab behält seinen geladenen Build bei. Console vergleicht seine Build-ID mit der Version in `/console-version.json` mithilfe des [Prism-Update-Monitors](../frontend/prism/components.md#update-notices). Zwei Hinweise bieten aus unterschiedlichen Gründen **Neu laden** an.

- **Console-Update verfügbar.** Der Server hat eine andere Build-ID gemeldet.
- **Diese Seite konnte nicht geladen werden.** Eine Ressource konnte nicht geladen werden. Prüfen Sie die Verbindung, bevor Sie davon ausgehen, dass ein neuer Build verfügbar ist.

Bei einer fehlgeschlagenen Route bleiben geöffnete Editoren und Terminals eingehängt. Speichern Sie Ihren Entwurf und prüfen Sie ausstehende Vorgänge, bevor Sie **Neu laden** wählen. Der Schutz vor ungesicherten Änderungen des Dateieditors gilt auch für ein explizites Neuladen. Console aktualisiert die Seite nicht automatisch und wiederholt auch keinen Befehl.

Verwenden Sie im Omni-Quellverzeichnis `pnpm exec xec build-console --out-dir` mit einem neuen Zielverzeichnis, um einen Kandidaten zu prüfen, zu bündeln und zu stempeln. Um aus einem geprüften Checkout heraus zu veröffentlichen, führen Sie den folgenden Befehl aus. Er erstellt den Build erneut und aktualisiert `webapp/dist` dieses Checkouts.

```bash
pnpm exec xec build-console
```

Bewahren Sie den vorherigen geprüften Checkout, den Lock und die Assets für eine Wiederherstellung auf. Ein reines Console-Update startet weder den Daemon noch Anwendungen oder Experiment-Worker neu. Die Aktualisierung von Backend-Code bleibt ein separater [Daemon-Wartungsvorgang](./daemon.md#updating-a-source-runtime).

Console konfiguriert die von Prism verwendete Chart-Engine mit den Linien-/Flächen- und Balken-Renderern, Legenden, Tastaturinteraktion, Symbolleiste, Exporten und Annotationen. Andere Prism-Konsumenten behalten ihre Standard-Engine bei. Fügen Sie in `src/charts.ts` von Console weitere Chart-Importe hinzu, wenn Sie einen anderen Chart-Typ einführen. MUI-/Emotion-Chunks bewahren die ursprüngliche Initialisierungsreihenfolge; testen Sie die gebaute App nach Änderungen an den Chunking-Regeln im Browser und verlassen Sie sich nicht nur auf einen erfolgreichen Exit-Code des Bundlers.

Die Publisher-Regressionssuite umfasst unterbrochene HTML-Ersetzungen, bestehende Assets geöffneter Tabs, Konflikte bei unveränderlichen URLs sowie begrenzte Aufbewahrung. Führen Sie sie mit `pnpm --filter @omnitron-dev/omnitron test:console-publication` aus.

### Historische Abdeckung in der Node-Diagnose {#historical-coverage-in-node-diagnostics}

Die Replikationsanzeige trennt eine gesunde aktuelle Warteschlange von der Abdeckung aus der Zeit vor der Einführung dauerhafter Empfangsbestätigungen. Klappen Sie **Verlauf vor Empfangsbestätigungen · Abdeckung und Lücken** aus, um jeden geprüften Quellbereich, geprüfte/erwartete Zeilen, vorhandene und wiederhergestellte Datensätze, den Prüfzeitpunkt, die beibehaltene Genauigkeit sowie nicht verfügbare frühere Historie einzusehen. Dies verwendet dieselben Nachweise wie `omnitron node check`; siehe das [Wiederherstellungsverfahren](./cluster.md#history-before-delivery-receipts).

Wenn eine geprüfte Wiederherstellung eine bekannte Lücke schließt, zeigt der aufklappbare Bereich die zugehörige Erklärung, den Prüfzeitpunkt und eine separate Nachweisquelle an. Das ursprüngliche Audit bleibt verfügbar; eine ungelöste Warnung wird durch eine erfolgreiche aktuelle Warteschlangenanzeige nicht gelöscht.

### Live-Log-Tail und vollständiger Verlauf {#live-log-tail-and-complete-history}

Die Anwendungskarte startet mit bis zu 200 Log-Einträgen. Mit einem Cursor fragt der Live-Tail im Zwei-Sekunden-Takt mit einem begrenzten Fenster von bis zu 50 passenden Ereignissen pro Abfrage ab und hält bis zu 2.000 Zeilen im Browser vor. Ein vollständig gefülltes Fenster wird ausdrücklich markiert: Ein Laststoß kann mehr Ereignisse erzeugen, als der Tail anzeigt. Verwenden Sie einen historischen Zeitraum und Seitennummerierung für den vollständigen gespeicherten Datenbankbestand, einschließlich spät eintreffender Ereignisse mit früheren Quell-Zeitstempeln. Die Indikatoren für Erfassung/Journal und Datenbankbestätigung beschreiben die dauerhafte Speicherung unabhängig von dieser begrenzten Anzeige. Ein gesunder Ingestion-Indikator bedeutet nicht, dass jede gespeicherte Zeile aktuell auf dem Bildschirm sichtbar ist.

### Releases und aktuelle Deployments {#releases-and-current-deployments}

Die Ansicht **Deployment-Status** unter „Releases“ und in den Stack-Details kombiniert das bestehende Projektinventar mit der Deployment-Historie. Sie zeigt für jeden Stack die tatsächlich laufende im Verhältnis zur konfigurierten Anwendungsanzahl sowie die Erreichbarkeit der Nodes. Das zuletzt aufgezeichnete Deployment wird separat datiert und verlinkt. Die Anzahl der auf dem Controller gespeicherten Artefakte richtet sich nach dem ausgewählten Projektfilter. Das Bauen eines Artefakts startet keinen Stack. Administratoren können **Releases → Bereinigen** öffnen, um eine projektbezogene oder systemweite Bereinigung in der Vorschau anzuzeigen (wobei aktive Stack-Auswahlen geschützt bleiben) und das Löschen mit dem geprüften SHA-256-`review`-Digest der Vorschau zu bestätigen. **Releases → Build** (`Project commit` und `Compare with`) sowie die Release-Vorbereitung des Issuers validieren vollständige Git-OIDs in Kleinbuchstaben (40-stellige SHA-1- oder 64-stellige SHA-256-Hashes), verlangen übereinstimmende Git-Objektformate zwischen Projekt-Commit und Vergleichsbasis und halten Build- oder Deployment-Quittungen zurück, deren Schritte `remoteOutcome === 'unconfirmed'` melden.

**Verlauf: Test** ist eine neutrale historische Kennzeichnung. **Git: kein Remote-Branch** beschreibt eine Beobachtung der Versionskontrolle zum Build-Zeitpunkt, kein lokales Deployment. Prozesse, die ihr aktuelles Release nicht attestieren, zeigen **Aktuelles Release nicht gemeldet**. Fehlgeschlagene Lesevorgänge und nicht erreichbare Nodes bleiben unbekannt. Inventaraktualisierungen verwenden den gemeinsamen Workspace-Store wieder; ein Projektwechsel verwirft verspätete Antworten des alten Workspace.

Verifizierte Startquittungen erscheinen getrennt von der Deployment-Historie, mit Abdeckung pro Node sowie konkreten Gründen für fehlende oder widersprüchliche Nachweise. **Installierte Dateien prüfen** startet einen expliziten schreibgeschützten Vergleich mit aufbewahrten Archiven. Die Aktion zeigt den Fortschritt an und hält ihr mit einem Zeitstempel versehenes Ergebnis getrennt von der Startidentität: Geänderte installierte Dateien, mehrdeutige Basis-Releases und nicht unterstützte Node-Backends werden nicht als verifiziertes laufendes Release eingestuft. Übereinstimmende Einstiegspunkte werden als Teilprüfungen gekennzeichnet, nicht als vollständige Installationsintegrität.

`omnitron release status <project>` verwendet dasselbe Lesemodell; fügen Sie `--inspect-installed` für denselben bedarfsweisen Festplattenvergleich hinzu. Siehe [Releases und Verifizierung](./releases.md#understand-what-is-built-and-what-is-running) für die Nachweisgrenzen, das JSON-Format und die Exit-Codes.

## Siehe auch {#see-also}

- [CLI](./cli.md) — dieselbe Bedienoberfläche über das Terminal
- [Service-Referenz](./services-reference.md) — jeder RPC, den die
  Webapp nutzt
- [Architektur](./architecture.md) — wo die Webapp angesiedelt ist
- [Prism](../frontend/prism/index.md) — stellt den von der Webapp
  verwendeten `@omnitron-dev/prism/netron`-RPC-Client sowie
  ausgewählte UI-Komponenten bereit (der Großteil der UI basiert auf MUI)
- [netron-browser](../frontend/netron/browser.md) — der zugrunde liegende
  Browser-RPC-Transport, auf dem der Netron-Client von Prism aufbaut
