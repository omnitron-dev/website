---
sidebar_position: 11
id: "de/omnitron/console"
slug: "/de/docs/omnitron/console"
title: "Webkonsole"
description: "Finden Sie die richtige Anwendung, werten Sie Readiness und Metriken gemeinsam aus und vergleichen Sie eine Console-Ansicht mit einer schreibgeschützten CLI-Prüfung."
locale: "de"
canonicalId: "omnitron/console"
canonicalSha256: "a8c1f10d2ba67e43"
---

# Webkonsole {#web-console}

Console hilft Ihnen, zwei unterschiedliche Fragen zu beantworten. **Ist der Prozess online?**
Prüfen Sie dessen Instanz und Generation. **Kann er Traffic bedienen?** Untersuchen Sie die
Readiness-Prüfungen der Anwendung und deren jeweils letzte Beobachtung.

Führen Sie auf einer von Ihnen betriebenen Installation zunächst `omnitron webapp status` aus. Wenn
Console läuft, öffnen Sie die URL aus diesem Bericht und melden Sie sich an. Die Kurzform
`omnitron webapp open` kann bei gestoppter Console auch eine temporäre Instanz starten.
Verwenden Sie den Statusbefehl für eine schreibgeschützte Prüfung.

Diese Anleitung orientiert sich an [Console 0.4.49](https://github.com/omnitron-dev/omni/tree/v0.4.49/apps/omnitron/webapp).
Sie nutzt dieselben Netron-RPC-Services wie die CLI. Der ausgewählte Workspace
und Ihre Berechtigungen bestimmen, welche Daten und Aktionen verfügbar sind.

## Eine Warnung auswerten {#read-a-warning}

Die Screenshots verwenden Beispieldaten aus einem Preview-Build von Console.
Vergleichen Sie Stack, Readiness und Metriken. Wählen Sie ein Bild aus, um es in voller Größe zu öffnen.

<ConsoleGuide hydrate="visible" locale="de" />

1. Vergleichen Sie unter **Sample → staging → Overview** die Angaben **Process** und **Health**
   für `search`. Alle sieben Anwendungen sind online. Eine meldet eine Warnung.
2. Öffnen Sie **search → Overview**. Vier von fünf Prüfungen sind bestanden. Die Index-Warteschlange
   meldet 42 wartende Dokumente, wobei das älteste vor 35 Sekunden eingereiht wurde.
3. Öffnen Sie **Metrics**. Seit dem Prozessstart haben drei Anfragen einen 5xx-Status zurückgegeben.
   Die Latenz-Kachel deckt 60 Sekunden ab und die Diagramme zeigen fünf
   Minuten. Anhand dieses Gesamtwerts allein lassen sich die Fehler zeitlich nicht einordnen.
4. Verwenden Sie **View logs** in der Anwendungsübersicht, um das Zeitfenster
   rund um die Warnung zu untersuchen. Prüfen Sie, ob die Warteschlange
   abgearbeitet wird, bevor Sie einen Neustart in Betracht ziehen. Die Anzahl allein sagt nicht aus,
   ob die Indexierung ins Stocken geraten ist.

Für eine zweite Ansicht desselben Stacks verwenden Sie den
[schreibgeschützten Befehls-Builder](./cli.md#inspect-one-stack) mit dem Projekt
`sample` und dem Stack `staging`. Falls einer der Namen von Ihrem aktuellen
Ziel abweicht, wechseln Sie zuerst den Workspace.

### Welchen Start lese ich gerade? {#which-launch}

Lesen Sie auf der lokalen Anwendungskarte **Runtime → Generation** zusammen mit dem
Controller-Handle und der Prozess-ID. Eine Anwendung kann ihren Namen über einen
Neustart hinweg behalten. Prüfen Sie diese drei Bereiche, bevor Sie eine Schlussfolgerung ziehen.

| Bereich | Was die Anzeige abdeckt | Nächste Schritte |
| --- | --- | --- |
| **Overview** | Prozesszustand und Readiness sind getrennt. Ein Bericht aus einer anderen Generation kann diesen Start nicht verifizieren. | Lesen Sie zuerst Warnungen und Fehler. Wenn der Bericht abgelaufen oder die Aktualisierung fehlgeschlagen ist, prüfen Sie den Zeitstempel, bevor Sie sich auf frühere Ergebnisse verlassen. |
| **Logs** | Das Log-Tail folgt dem lokalen Anwendungs-Handle. Es kann mehrere Starts umfassen. | Vergleichen Sie die Zeitstempel mit dem Startzeitpunkt. Nutzen Sie **Pause**, um ein stabiles Fenster zu lesen, und **Refresh logs** für einen einmaligen Abruf. |
| **Metrics** | Die Aggregation gilt für das lokale Handle. CPU- und Speicherverlauf erfordern eine separate Berechtigung. | Wählen Sie **History** und dann **Data** für den neuesten Wert, den Mittelwert und den Spitzenwert. Ein Bindestrich bedeutet, dass kein aktueller Messwert vorliegt. Eine Null bedeutet eine gemessene Null. |

**View logs** verschiebt den Fokus auf den Tab „Logs“. Setzen Sie ein Lesezeichen auf die Anwendungs-URL
mit `?tab=logs` oder `?tab=metrics`. Suchtext bleibt außerhalb der URL.
Ein Wechsel des Bereichs stoppt die Hintergrundabfragen des vorherigen Bereichs.

## Workspace- und Stack-Kontext {#workspace-and-stack-scope}

**Omnitron** zeigt den Controller und seine lokalen Prozesse. **Projects** öffnet die Registry. Wählen Sie ein Projekt, um mit seinen Stacks, Anwendungen und Deployments zu arbeiten. Seiten wie **Logs** und **Topology** stehen in beiden Workspaces zur Verfügung und zeigen den jeweiligen Bestand.

Angenommen, die Projekte `reports` und `billing` betreiben beide eine Anwendung namens `api` in einem `dev`-Stack. Öffnen Sie in der System-**Overview** die Zeile `reports/dev/api`. Das Ziel ist `/projects/reports/apps/dev/api`. Die Kopfzeile identifiziert das Projekt und in der Seitenleiste ist **Applications** aktiv. Bei entsprechendem Bestandszugriff öffnet das übergeordnete Breadcrumb-Element die Anwendungsliste. Ein geteilter Link, ein neuer Tab und ein Neuladen verweisen alle auf dieselbe Anwendung. Mit der Zurück-Schaltfläche des Browsers kehren Sie in den ursprünglichen Workspace zurück.

Wählen Sie **All stacks** für den vollständigen Bestand eines Projekts. Wählen Sie einen Stack, um die Listen einzugrenzen, beispielsweise `/projects/reports/apps?stack=dev`. Stack-Details haben eine eigene Adresse, etwa `/projects/reports/stacks/dev`. Ein Release gehört zu seinem Build-Projekt und kann Beobachtungen aus mehreren Stacks enthalten. Die Auswahl eines Stacks grenzt diese Beobachtungen ein und legt das anfängliche Deployment-Ziel fest.

Das Workspace-Badge zählt die Stacks des Projekts. Die Fußzeile fasst den aktuellen Kontext zusammen. Auf schmalen Bildschirmen zeigt die Kopfzeile nur den Stack-Namen an. Öffnen Sie die Auswahl, um einen langen Namen vollständig zu lesen.

## Konsistente Platzierung von Aktionen {#consistent-action-placement}

Horizontale Karten- und Zeilensteuerelemente platzieren Entfernungsaktionen am vorderen Rand, mit zusätzlichem
Abstand vor den regulären Befehlen. Karten-Fußzeilen halten diese regulären Befehle
am hinteren Rand zusammen, und Gruppen brechen auf schmalen Bildschirmen um. Reine Icon-Steuerelemente
benennen ihre Aktion und Ressource für assistive Technologien.

Überlaufmenüs verwenden die gemeinsame Komponente `RowActions`: reguläre Befehle zuerst,
destruktive Befehle zuletzt hinter einer Trennlinie. Die Tastaturnavigation folgt dieser
Reihenfolge, und Escape kehrt zum Auslöser zurück. Bestätigungsdialoge belassen „Abbrechen“
vor der expliziten destruktiven Bestätigung. Das Neuordnen von Steuerelementen entfernt niemals
Rollenprüfungen, Eigentumsbeschränkungen, deaktivierte Zustände oder Bestätigungsschritte.

## Ein einheitliches Tastaturmodell {#one-keyboard-model}

Console verwendet drei Fokusebenen: **Console → Workspace-Bereich → Steuerelement**.
Der sichtbare Fokusring markiert das aktive Steuerelement; die Dateiauswahl ist unabhängig vom
Cursor. Die Befehlspalette nutzt dieselbe autorisierte Navigation wie die Seitenleiste.
Tastaturbefehle rufen die vorhandenen Aktionen auf und wahren Berechtigungsprüfungen,
Bestätigungsdialoge sowie deaktivierte Zustände.

| Bereich | Tasten | Aktion |
| --- | --- | --- |
| Console | Strg/Cmd+K | Verfügbare Seite oder Befehl suchen |
| Console | Strg/Cmd+/ | Tastaturübersicht öffnen |
| Bereiche | F6 / Umschalt+F6 | Vorwärts / rückwärts zwischen Navigation, Werkzeugen, Tabellen und Workspaces wechseln |
| Aktuelle Ansicht | `/`, R | Verfügbare Suche fokussieren; aktuelle Ansicht aktualisieren |
| Steuerelemente | Tab / Umschalt+Tab | Zwischen Steuerelementen wechseln; Pfeiltasten bedienen Tabs und Menüs |
| Tabellen | Auf/Ab, Pos1/Ende, Bild auf/Bild ab | Zeilen durchsuchen; Eingabe öffnet, Leertaste wählt aus, Escape kehrt zum Viewport zurück |
| Dateiliste | Tab / Umschalt+Tab | Panel bei seiner Dateiliste betreten; zwischen A/B wechseln, auch auf schmalen Bildschirmen |
| Dateien | Escape | Zwischen der Dateiliste und ihren Steuerelementen wechseln |
| Dateiliste | Umschalt+Auf/Ab, Leertaste, Strg/Cmd+A | Auswahl erweitern, Datei umschalten, geladene Einträge auswählen |
| Dateien | Eingabe, Links/Rechts, Alt+Links/Rechts | Öffnen, übergeordnetes/ausgewähltes Verzeichnis, Verzeichnisverlauf |
| Dateien | Strg/Cmd+L | Aktuellen Pfad bearbeiten |
| Dateien | F2, F4, F5, Entf | Umbenennen, öffnen/bearbeiten, in das andere Panel kopieren, in den Papierkorb verschieben |
| Logs | Pos1 | Zu den neuesten angezeigten Logs springen |
| Topologie | 0, 1 | Graph einpassen, lesbaren Maßstab wiederherstellen |

Beim Betreten eines Dateipanels per Tab aus der Seitenleiste, per F6 oder per programmatischem Fokus landet der Fokus
auf der Dateiliste, genau wie beim Auswählen einer Zeile mit dem Mauszeiger. Tab wechselt dann zwischen A und B.
Escape wechselt in die Panel-Werkzeuge, wo die normale Tab-Navigation verfügbar ist; Escape
kehrt zur Liste zurück. Ein Klick auf ein Eingabe- oder Auswahlfeld behält bewusst sein
natives Verhalten bei. F6 wechselt zwischen Workspace-Bereichen, ausgenommen verschachtelte Breadcrumbs.
Damit wird auch die SSH-Eingabe verlassen; in einem Editor-Dialog durchläuft F6 die Tabs, Werkzeuge
und das Dokument dieses Dialogs, niemals jedoch Steuerelemente im Hintergrund. Die übrigen Tastenkürzel und Texteingaben bleiben bei der jeweiligen Oberfläche;
Console fängt weder getippte Befehle noch Textkompositionen oder bereits behandelte Tastenereignisse ab.
Dialoge setzen Hintergrundbefehle aus. Ein beibehaltener, ausgeblendeter Files- oder SSH-Workspace
kann keine Tastenkürzel für eine andere Seite ausführen.

Die Befehlspalette nutzt `CommandPalette` von Prism; das gemeinsame Tabellen- und Suchverhalten
stammt von `TableViewport` und `SearchInput` von Prism. Neue Console-Bereiche sollten
diese Grundbausteine sowie `data-keyboard-region` für sinnvolle Bereiche verwenden. Vorhandene
Such- und Aktualisierungsschaltflächen können `data-console-command` bereitstellen; spezialisierte Workspaces
registrieren Kontextaktionen über `useConsoleActions`, die nur im sichtbaren Zustand aktiviert sind.
Vermeiden Sie das Hinzufügen eines weiteren globalen keydown-Listeners. Teilen Sie den Callback jedes Befehls
mit seinem Zeiger-Steuerelement und prüfen Sie Berechtigungen an der RPC-Grenze erneut.

## Abhängigkeitsnachweise in der Topologie {#dependency-evidence-in-topology}

Die Topologie kombiniert gemessene Prozess- und Container-Status mit konfigurierten Beziehungen.
`OmnitronProject.getTopology` verwendet dieselben Anwendungsdefinitionen, denselben Infrastruktur-Resolver,
dieselbe Umgebungsrangfolge und dieselben Stack-Vault-Referenzen wie der Launch-Builder.
Schreibgeschützte Diagnosen nutzen erfasste Bootstrap-Metadaten und Konfigurationsdateien;
sie importieren niemals Anwendungs-Bootstraps und kompilieren keinen Anwendungsquellcode. Metadaten
bleiben über Backend-Übergaben hinweg erhalten. Liegt keine erfasste Deklaration vor,
werden Datei- und Umgebungsabhängigkeiten dennoch angezeigt und die Abdeckung als unvollständig markiert.
Extrahiert werden Datenbank-, Redis-, S3- und deklarierte Service-Endpunkte sowie `dependsOn`.
Eine separate Graph-Konfiguration ist nicht erforderlich. Gemeinsam genutzte Services erhalten Verbindungen von
jedem Consumer; externe Endpunkte sind separate Knoten mit dem Status **configured / unknown**,
bis ein unabhängiger Runtime-Nachweis vorliegt.
Ein lokaler Loopback-Endpunkt kann einem gemeinsam genutzten Container in einem anderen Projekt auf
demselben Daemon zugeordnet werden, wenn sein Service und der veröffentlichte Port genau einen Provider identifizieren.
Entfernte Loopback-Adressen verbleiben auf ihrem physischen Knoten; mehrdeutige Treffer bleiben
konfigurierte Endpunkte. Die Systemansicht beschränkt anwendungsspezifische Abdeckungswarnungen auf
die angezeigten Anwendungen, während Projektansichten ihre Stack-Abdeckung beibehalten.

Wählen Sie einen Knoten aus und öffnen Sie **Connections**, um Provider, Consumer und die
Konfigurationsschlüssel zu prüfen, die jede Beziehung herstellen. Pfeile zeigen vom Consumer zum
Provider; Eigentumsverbindungen sind mit **Provisioned for** beschriftet. Gestrichelte Abhängigkeitsverbindungen beschreiben
die Konfiguration, nicht den gemessenen Traffic. Benutzerinformationen, URL-Pfade, Query-Parameter, Hashes
und Zugangsdaten gelangen niemals in diese Topologieantwort. Fehlende Definitionen oder
nicht verfügbare Backend-Unterstützung erzeugen eine Meldung über unvollständige Daten statt eines
scheinbar vollständigen leeren Graphen.

Der System-Workspace kombiniert die Anwendungen und Container dieses Daemons mit Remote-Stack-Beobachtungen
über Projekte hinweg; ein Projekt-Workspace grenzt diesen Bestand ein. Dies ist kein Paket-Trace: Beliebige
Verbindungen, die erst im Anwendungscode hergestellt werden, werden nicht abgeleitet, und die aktuelle
Konfiguration kann von einem noch nicht neu gestarteten Prozess abweichen. Ein grüner
Container bestätigt seinen gemeldeten Zustand, nicht die Verbindung jedes Consumers zu ihm.

Die CLI liefert dieselben Nachweise:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Consumer- und Provider-Bahnen lassen Platz für Verbindungen und brechen auf schmalen Bildschirmen in eine Spalte
um. Das Auswählen eines Knotens hebt seine Verbindungen hervor; der Inspektor bietet außerdem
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
| Diagramme | Prism `Chart` / `useChart` (Lazy-Loading für ApexCharts) |
| Graphen | `@xyflow/react` v13 (Topologie, Abhängigkeitsgraphen) |
| State | `zustand`-Stores in `src/stores/` |
| Code-Splitting | Seitenweises `React.lazy()`; xterm wird mit SSH geladen; Prism-Komponenten verwenden explizite Subpfade |

## Dateisystemlayout {#filesystem-layout}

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
  - `pages/` — per Lazy-Loading geladene Console-Bereiche
  - `components/` — gemeinsame UI-Bausteine
  - `hooks/` — eigene React-Hooks
  - `netron/` — Netron-Client und typisierte Daemon-Service-Bindings
  - `auth/` — Sitzung, effektive Berechtigungen und Seitenzugriff
  - `stores/` — Zustand-State-Stores
  - `assets/` — Icons
  - `utils/`
  - `stubs/` — fs/path-Stubs für von Prism eingebundene Node-Builtins
:::

## Routenübersicht {#route-map}

Die Seitenleiste und die Befehlspalette verwenden dieselben Ziele, Berechtigungen und fünf Aufgabengruppen (**Workspace**, **Delivery**, **Observability**, **Infrastruktur** und **Administration**). Die Kopfzeile bietet eine beschriftete **Befehle**-Schaltfläche (`Ctrl/Cmd+K`) sowie ein **Konto**-Menü mit Ihrem Benutzernamen und Ihrer Rolle, expliziten Design-Optionen (**Hell**, **Dunkel**, **Systemdesign verwenden**), **Tastaturkürzel** und **Abmelden**. Der Daemon prüft jeden Lesezugriff und jede Aktion, sobald die Console sie aufruft. Nach der Anmeldung öffnen Sie eine Ressource über ihren Workspace und öffentlichen Namen. Ungültige oder nicht autorisierte Adressen zeigen einen Hinweis zur Nichtverfügbarkeit mit einem direkten Link zur ersten zugänglichen Startseite an, ohne abgelehnte Abfragen erneut auszuführen; gespeicherte Lesezeichen validieren vor der Navigation die Berechtigungen sowie vorhandene Stacks.

| Wo | Bereiche | Beispiel-URLs |
| --- | --- | --- |
| System | Projekte, Nodes, Backups, SSH-Workspace, Dateien, Traces, Alerts, Zugriff, Audit, System, Einstellungen und Owner-Wiederherstellung | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Anwendungen und Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Beides | Übersicht, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metriken, Topologie, Container und Dashboard Builder | `/` und `/projects/reports`, `/flows` und `/projects/reports/flows`, `/metrics` und `/projects/reports/metrics?stack=dev` |

Eine lokale Projektanwendung wird im Bereich **Anwendungen** ihres Projekts geöffnet. Ein Remote-Deployment öffnet den Stack, der es meldet. Ein eigenständiger Prozess gehört zum Controller und lässt sich über die **Übersicht** des Systems inspizieren. Die Berechtigung eines Kontos, einen Prozess zu inspizieren, und die Berechtigung, ihn zu starten oder zu stoppen, werden getrennt geprüft.

## Seite für Seite {#page-by-page}

### Übersicht {#dashboard}

Wählen Sie ein Projekt und einen Stack aus, um dessen Anwendungen anzuzeigen, einschließlich derer, die auf einem Remote-Node beobachtet wurden. Im System-Workspace umfasst das Inventar die Prozesse dieses Daemons, gruppiert nach registriertem Projekt in einklappbaren **Nach Projekt**-Zeilen (mit der Anzahl der Probleme pro Projekt und den Online-Gesamtzahlen sowie einer separaten Gruppe **Nicht zugewiesene Prozesse**) und einem **Liste**-Umschalter zum direkten Vergleich aller Anwendungen nach Ressourcenverbrauch. Bei der Rückkehr von einer Anwendungs-Detailseite werden Workspace, Zeile, Suche/Filter, Ansichtsmodus und eingeklappte Gruppen wiederhergestellt.
Die Zusammenfassung zählt Online-Anwendungen sowie laufende Stacks und summiert die für die Auswahl gemeldete CPU- und residente Speichernutzung.

Betrachten Sie **Prozess** und **Health** immer gemeinsam. Eine Anwendung kann online sein, während ihre Health-Probe fehlschlägt. **Health unbekannt** bedeutet, dass dem Controller keine Beobachtung vorliegt. Bestätigte Ausfälle und beeinträchtigte Anwendungen erscheinen zuerst. Verwenden Sie das Suchfeld für Anwendungen (**Anwendungen filtern**, Escape löscht den Inhalt bei beibehaltenem Fokus) zusammen mit **Handlungsbedarf**, um die Tabelle einzugrenzen. Gestoppte Anwendungen blenden Platzhalter-Nullwerte für CPU, Arbeitsspeicher, Uptime und Neustarts aus; **Ressourcenverteilung** erfasst ausschließlich Online-Anwendungen. Wenn die URL einen Stack auswählt, der im Projekt nicht mehr existiert, zeigt die Übersicht eine Warnung mit **Alle Stacks anzeigen** an. **Metriken** ist auch direkt aus dem System-Workspace verlinkt. Bei entsprechender Berechtigung öffnet ein lokaler Name die jeweilige Anwendung und ein Remote-Name den Stack, der sie gemeldet hat.

Klappen Sie **Ressourcenverteilung** aus, um die sechs höchsten CPU- oder Speicherwerte in der Auswahl zu vergleichen. Ab Console 0.4.13 teilen sich Titel und Pfeilsymbol eine gemeinsame Schaltfläche. Über die Tastatur lässt sie sich mit Tab fokussieren und mit Enter oder der Leertaste umschalten. Die Skala richtet sich nach dem höchsten Messwert. Die CPU-Auslastung kann 100 % überschreiten, wenn mehrere Kerne genutzt werden. Eine fehlgeschlagene Aktualisierung benennt die Quelle und behält die zuletzt verfügbaren Messwerte bei. Vor dem ersten erfolgreichen Inventar-Lesevorgang zeigt die Console den Fehler an und bietet **Erneut versuchen** an. Das periodische Polling pausiert in einem ausgeblendeten Tab.

### App-Liste & Detailansicht {#apps-list--detail}

Öffnen Sie **Anwendungen** in einem Projekt. Jede Zeile identifiziert ein Deployment sowie dessen Stack, Prozessstatus, beobachteten Health-Status, Instanzen, PID, Uptime, CPU und Arbeitsspeicher. Suchen Sie nach dem Anwendungs- oder Stack-Namen oder filtern Sie nach dem Prozessstatus. Durch Zurücksetzen dieser Filter wird das Inventar innerhalb des ausgewählten Stacks wiederhergestellt.

Bei einer lokalen Anwendung zeigt **Übersicht** die Prozessmesswerte, deklarierten Prozesspools, den Watch-Build-Status (**Watch aus**, **Watch unbestätigt**, Build-Versuch im Vergleich zur akzeptierten Generation sowie **Letztes fehlgeschlagenes Update hier beobachtet** nach einer Wiederherstellung) und die Health-Checks an. **Logs** zeigt die Log-Einträge sowie Level-Filter, öffnet direkt für die ausgewählte Runtime und behält bei der Rückkehr Ihre vorherigen Listenfilter bei. **Metriken** lädt beim Öffnen den Verlauf. Operatoren mit den entsprechenden Berechtigungen können eine gestoppte Anwendung starten, eine laufende neu starten oder stoppen sowie die Beobachtungen aktualisieren. Ein gemeinsamer tab-interner Schutz für ausstehende Befehle erstreckt sich über **Anwendungen**, die Anwendungsdetailansicht und **Topologie** (er hält eine Sperre pro Handle für laufende Operationen, sodass gleichzeitige Klicks auf einen Prozess keine Befehle duplizieren können, und erfordert eine neue Start-Generation – nicht allein eine Änderung der PID –, um **Neustart** zu bestätigen); Fehler bleiben auf dieses Projekt, diesen Stack und dieses Handle beschränkt. Läuft ein Befehl in ein Timeout oder verliert er seine RPC-Bestätigung, empfiehlt die Console, den Prozess vor einem erneuten Versuch zu prüfen, und aktualisiert das Inventar, statt einen Fehlschlag als gesichert zu melden. Remote-Lebenszyklusaktionen gehören zum Ziel-Stack.

### Stacks {#stacks}

**Stacks** zeigt Karten für den aktuellen Bereich an, einschließlich Runtime-Status, Online- und konfigurierter Anwendungen sowie der Node-Anzahl.

Öffnen Sie einen Stack, um seine Runtime zu inspizieren. Die Zusammenfassung zeigt die Bereitschaft, die Abdeckung (einschließlich `X/Y nodes observed` bei unvollständigem Anwendungsinventar), den Replikationszustand (mit dem Hinweis `Check replication on N node(s)`, wenn ein Node einen Schweregrad oder einen letzten Fehler meldet, selbst bei aktueller Warteschlange) sowie beobachtete Fehler oder Probleme bei der Zustandserhaltung (`Not ready`). **Runtime** listet Anwendungen und Infrastruktur zusammen mit einem Umschalter **Prozessdetails** auf, der Spalten für PID, Uptime und Einzelinstanzen eingeklappt hält, bis sie angefordert werden. **Releases & Verlauf** lädt Startnachweise und protokollierte Ergebnisse erst beim Öffnen nach und fragt den Release-Status nur ab, solange der Tab aktiv ist. **Konfiguration** zeigt die Deklaration und die Infrastrukturrichtlinie an. Für einen Operator mit zulässiger Änderungsberechtigung heißt dieser Tab **Konfiguration & Aktionen**. Start, Deployment und Stopp nutzen die regulären Prüf- und Autorisierungspfade.

Ein Stack mit einem bestätigten signierten Stopp bietet Operatoren **Installierte Anwendungen fortsetzen** an. Die Detailseite zeigt den Beleg jedes Ziels, die bestätigten Anwendungen und den Fehlergrund. Nach einer teilweisen Wiederherstellung oder bei einem Legacy-Beleg öffnet **Neuen Stopp prüfen…** das Inventar für eine erneute Prüfung. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).

**Diagnose** auf einer Stack-Karte oder deren Detailseite öffnet einen Bereitschaftsbericht auf Abruf. Sie ist vom Start getrennt: Sie provisioniert niemals Dienste, startet keine Apps, führt keine Container-Health-Befehle aus und wendet keine Migrationen an. Die Fortschrittsanzeige erscheint sofort; Ergebnisse enthalten einen Beobachtungszeitpunkt, einzelne Begründungen und nächste Schritte. **Handlungsbedarf** blendet verifizierte Prüfungen aus. Eine fehlgeschlagene Aktualisierung behält den vorherigen Bericht bei und markiert ihn als veraltet.

Der Bericht unterscheidet zwischen **Verifiziert**, **Geplante Änderung**, **Blockiert** und **Nicht verifiziert**. Ein fehlender PostgreSQL-Container kann eine geplante Neuerstellung sein; ein Name, der einem anderen Stack gehört, oder ein belegter Port ist ein Blocker. Fehlende Images erfordern einen Pull; fehlende benannte Volumes starten leer. Fehlende Bind-Mounts blockieren den Start, anstatt als nutzbares leeres Konfigurationsverzeichnis behandelt zu werden.

Die schreibgeschützte Diagnose verwendet gespeicherte Bootstrap-Deklarationen und die aktuelle statische App-Konfiguration. Fehlende oder geänderte Deklarationen bleiben unverifiziert. Administratoren können **Deklarationen aktualisieren…** verwenden, wodurch vertrauenswürdiger Projektcode explizit in isolierten Prozessen importiert wird, und die Diagnose anschließend wiederholen. Dies ist eine von der Ansicht des Berichts unabhängige Berechtigung.

Die erste Implementierung prüft lokale Docker-Voraussetzungen. Bei Remote-Stacks validiert sie Konfiguration und Platzierung, lässt die Voraussetzungen auf dem Ziel-Host jedoch ausdrücklich unverifiziert; sie verwendet niemals das Docker dieser Workstation als Nachweis für einen Remote-Node. Nutzen Sie die Node-Diagnose und `omnitron infra inspect project/stack` für die ergänzenden RPC- und Host-Service-Nachweise. Datenbank-Zugangsdaten, Schema, Migrationen und ein erfolgreicher Anwendungsstart liegen weiterhin außerhalb dieser Prüfung.

Stack- und Anwendungsverhältnisse bedeuten **laufende / konfigurierte** Stacks bzw. **online / konfigurierte Deployments**. Ein Projekt mit einem laufenden Remote-Stack und einem gestoppten lokalen Stack zeigt `1/2 stacks` an, und sechs in beiden Stacks deklarierte Apps zeigen `6/12 apps`. Wird nur der lokale Stack ausgewählt, ergeben sich `0/1` und `0/6`. Fußzeile und Dashboard lesen Stacks und Apps aus derselben Inventarantwort; verspätete Antworten können die Zähler eines anderen Workspace nicht überschreiben. Fehlgeschlagene Beobachtungen behalten ihre Zählwerte mit einer Veraltet-Markierung bei. Das Workspace-Menü zeigt für inaktive Projekte die Gesamtzahl konfigurierter Stacks an, statt einen unbeobachteten Status als live darzustellen.

Die Release-Karte eines lokalen Stacks kennzeichnet dessen dauerhafte Auswahl als **Release für nächsten Start**. Öffnen Sie **Release deployen…**, um ein Release zu prüfen. **Release vorbereiten** verifiziert dessen Dateien vor einem Wartungsfenster. Wenn die Deklarationen des Kandidaten fehlen oder veraltet sind, kann ein Administrator **Deklarationen aktualisieren…** für dieses Release und diesen Stack wählen. Der Dialog prüft die Zulassung nach der Erfassung erneut. **Stack inspizieren** öffnet das Ziel, wenn dessen aktuelle Prozesse gestoppt werden müssen.
Nach einem bestätigten Stopp startet **Deployen** den ausgewählten Code. Um doppelte Starts oder versehentliche Wiederholungen während eines laufenden Starts zu verhindern, kombiniert der Dialog für das Release-Deployment eine synchrone Dispatch-Referenz mit einem tab- und operatorbezogenen `sessionStorage`-Marker (`omnitron.submitted.*`) und zeigt einen laufenden Zeitmesser an (`role="timer"` mit `aria-live="off"`, der unsichere Phasen über `aria-valuetext` ankündigt). Gibt ein Start `outcome.state === 'unconfirmed'` zurück, zeichnet der Dialog eine `DeploymentObservation` auf, die an den 64-stelligen Hex-Wert `review.digest`, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` und `manifestSha256` gebunden ist, fragt alle 5 Sekunden den Stack-Status ab und bietet **Startstatus prüfen** an, um den laufenden Stack zu verifizieren, ohne den Start erneut zu senden. Post-Write-Recovery-Probe-Commits akzeptieren vollständige Git-OIDs in Kleinbuchstaben (40-stelliger SHA-1 oder 64-stelliger SHA-256), und sowohl der **Stack-Filter** in der Kopfzeile als auch die Recovery-Eingabefelder nutzen `rem`-skalierte Höhen und Abstände, damit Beschriftungen bei 200 % Browser-Textgröße nicht abgeschnitten werden. **Arbeitsverzeichnis verwenden…** erscheint bei gestoppten lokalen Stacks, die Starts aus dem Quellcode erlauben. Es startet den Stack aus seinem registrierten Verzeichnis und ändert die Auswahl für künftige Neustarts.

Aktivieren Sie unter **Stopp prüfen…** die Option **Infrastruktur beibehalten**, um nur die Anwendungen zu stoppen. Die Bestätigung lautet dann **Anwendungen stoppen**, und das Inventar kennzeichnet beibehaltene Ressourcen als **Behaltene Container**. Ist die Option deaktiviert, entfernt **Stack stoppen** die aufgeführten **Zu entfernenden Container**, nachdem die Anwendungen beendet wurden. Ein Wechsel des Modus verwirft die vorherige Prüfung und holt einen neuen Digest ein; die Bestätigung bleibt deaktiviert, solange die Ersatzprüfung geladen wird, unvollständig ist oder vom Controller nicht unterstützt wird. Ein Viewer kann dasselbe Inventar inspizieren, aber keinen der beiden Stopps ausführen. Beibehaltene Container bleiben auch dann in der Runtime-Diagnose sichtbar, wenn der Anwendungsstatus **Gestoppt** lautet. Keiner der Modi löscht das ausgewählte Release, und beide deaktivieren die automatische Anwendungsfortsetzung bis zu einem expliziten Start.

Die ausgewählte ID stellt eine Startabsicht dar. Der aktuelle Anwendungs-Health-Status und etwaige Release-Nachweise des Owners beschreiben die tatsächliche Ausführung. Ein Übertragungsprotokoll oder eine ausgewählte ID allein kann nicht belegen, dass jeder laufende Prozess dieses Release geladen hat. Siehe [Lokalen Stack fixieren](./releases.md#pin-a-local-stack) für die Grenzen von CLI und Datenwiederherstellung.

### Logs {#logs}

Der globale Viewer umfasst lokale und replizierte Anwendungs-Logs. Wählen Sie ein
exaktes Anwendungs-Handle und optional einen registrierten Remote-Node aus.
Standardmäßig bleibt das Daemon-Log ausgewählt; die Auswahl **Alle Apps** hebt
diesen Anwendungsfilter auf.

**Nodes → Diagnose → Auf diesem Node aktiv → Logs** übernimmt sowohl die
Anwendung als auch den Registry-Node nach `/logs?app=…&node=…`. Dies funktioniert
auch für Anwendungen, deren Produktionsprojekt nicht auf der lokalen Maschine
registriert ist. Dieselbe Diagnoseansicht zeigt das Integritätsurteil und die
einzelnen Prüfungen jeder Anwendung getrennt vom Prozessstatus: Ein laufender
Prozess kann dennoch eine fehlerhafte Mail-Queue aufweisen.

Die Diagnose meldet RPC-Transport, Authentifizierung, Heartbeat-Aktualität und Retry-Timing getrennt von Replikations-Backlog und Bestätigungen. Lesefehler behalten ihre Ursache bei, anstatt als leere Warteschlange oder ungeprüfter Node zu erscheinen. Historische Reparaturen zeigen separate Zähler für verifizierte bzw. wiederhergestellte Einträge; ein nicht lesbares Abgleichsjournal (Reconciliation-Journal) bleibt als Warnung erhalten. Dieselbe Auswertung steht über `omnitron node check <id>` zur Verfügung; siehe [Betriebsdiagnose](./diagnostics.md#rpc-connection-and-replication).

Die Diagnose trennt den Replikationskanal vom optionalen Telemetrie-Relay.
Jeder aktualisierte Node stellt seine Relay-Beobachtung bereit: Ein Controller kann
einen lokalen Datenbank-Aggregator melden; ein Worker meldet explizit
**nicht zutreffend** und verweist auf die dauerhafte Replikation. Ein fehlender
Endpunkt auf einem älteren Backend bleibt **nicht verfügbar**, ebenso wie
Authentifizierungs- und Verbindungsfehler. CLI und Konsole interpretieren denselben
Vertrag; fehlende Werte werden niemals als fiktiver fehlerfreier Zustand oder
verlustfreier Messwert dargestellt.

Der Live-Modus fragt `OmnitronLogs.streamLogs` zyklisch ab; Zeiträume und ältere
Seiten nutzen `queryLogs`. Beide wenden dieselben Node-, Anwendungs-, Level- und
Label-Filter an. Die Verlaufspaginierung friert sowohl die `from`- als auch die
`to`-Grenze ein und liest auf jeder Seite die Grenz-Zeile erneut; verschiebt sich
der Verlauf unter dem Cursor, fordert die Konsole Sie zum Aktualisieren auf,
anstatt Einträge zu überspringen oder zu duplizieren. Beim Zurücksetzen der Filter
bleiben die ausgewählten Projekt- und Stack-URL-Parameter erhalten. Anwendungs-,
Node- und Nachrichtensuche bleiben sichtbar. **Filter** klappt Labels, Level,
Zeiträume und den kopierbaren CLI-Befehl aus; der Zähler zeigt aktive erweiterte
Filtergruppen auch im eingeklappten Zustand an. Das Einklappen dieses Bereichs
setzt die Abfrage nicht zurück. Nachrichten belegen auf schmalen Bildschirmen eine
eigene Zeile und lassen sich mit der Eingabetaste, der Leertaste oder per
Zeigergerät aufklappen – einschließlich Einträgen ohne strukturierte Metadaten.
Text- und Schweregradfarben folgen dem aktiven hellen oder dunklen Design.
Die Suche gleicht den wörtlichen Nachrichtentext in gespeicherten Datensätzen ab. Der Level-Filter filtert in der Live- und der Verlaufsansicht exakt nach jedem ausgewählten Level. Wählen Sie `unknown`, um Nachrichten zu finden, deren Quelle keinen erkennbaren Schweregrad geliefert hat. Für dieselbe Auswahl auf einem Remote-Node verwenden Sie `omnitron logs <app> --node <node> --level unknown`. Ein hierarchischer CLI-Filter wie `--level warn` schließt auch höhere Schweregrade ein. Klappen Sie eine Zeile auf, um den Quell-Node und strukturierte Metadaten zu prüfen und – sofern eine `traceId` vorhanden ist – direkt zu diesem verteilten Trace in **Traces** zu springen, ohne Ihre Log-Filter zu verlieren.

Die Kopierfunktion stellt `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
für den ausgewählten Anwendungs-/Node-Bereich bereit. Such-, Level- und Zeitfilter
sind in diesem Basisbefehl nicht enthalten; `--grep` in der CLI ist ein regulärer
Ausdruck. Verwenden Sie **Filter zurücksetzen**, um aktive Log-Filter zu leeren,
ohne den ausgewählten Workspace zu verlieren.

Administratorinnen und Administratoren, deren Rolle `OmnitronTelemetry.previewReset`
und `OmnitronTelemetry.resetHistory` umfasst, sehen unter **Logs** außerdem
**Verlauf zurücksetzen**. Die Bestätigung nutzt den `ReviewDialog` von Prism mit
einer einzugebenden Bestätigungsphrase (`RESET LOGS` oder `RESET BOTH`) und bietet
**Audit-Eintrag prüfen**, falls die Bestätigungsantwort verloren geht – analog zu
[`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriken {#metrics}

**Metriken** nutzt Prism-Diagramme für CPU und residenten Arbeitsspeicher mit
Zeitfenstern von 5 Minuten, 15 Minuten und 1 Stunde. Die Buckets sind
Durchschnittswerte über 10 Sekunden, 30 Sekunden bzw. 1 Minute. Zeitbeschriftungen
verwenden die lokale Zeitzone des Browsers; Byte-Werte nutzen binäre Einheiten
(KiB, MiB, GiB). Die CPU-Auslastung ist nicht auf 100 % begrenzt.

Im System-Workspace fassen die Karten die Prozesse des Controllers zusammen. In
einem Projekt zählen sie die Anwendungen in den ausgewählten Stacks und greifen
dabei auf denselben Bestand wie **Anwendungen** zurück. Verläufe bewahren die Identität von Metrik, Anwendung und meldendem Node. Remote-Stack-Aliase werden aus Stack-Deployments und der Node-Registry aufgelöst; ein gleichnamiger Anwendungsname auf einer anderen Maschine wird nicht einbezogen. Anwendungs-Gesamtwerte sind der Standard; Linien für Kindprozesse sind optional zuschaltbar und dürfen nicht zu den Gesamtwerten des Elternprozesses addiert werden.

- Wählen Sie einen Datenreihen-Chip per Zeigergerät oder Tastatur aus, um ihn ein- oder auszublenden, und vergleichen Sie beschriftete CPU- und Speicherquellen direkt (einschließlich barrierefreier Kompaktwerte auf mobilen Viewports).
- **Daten** öffnet eine per Tastatur scrollbare Tabelle mit dem neuesten Wert,
  Mittelwert, Spitzenwert, der Stichprobenanzahl und dem Zeitpunkt der letzten
  Stichprobe. Mittelwert und Spitzenwert beschreiben die zurückgegebenen Buckets,
  keine rohen Extremwerte auf Ereignisebene.
- Fehlende Buckets unterbrechen die Linie. Ein leeres Zeitfenster und eine
  fehlgeschlagene Abfrage haben unterschiedliche Zustände; fehlgeschlagene
  Aktualisierungen behalten das vorherige Diagramm mit einer sichtbaren Warnung
  bei. Die Speicherdiagnose trennt außerdem die absichtliche Archivdrosselung bei
  Festplattenengpässen (`sampledOut`, in den Statusdetails ohne Warnung angezeigt)
  von Verlusten durch Pufferüberläufe (`droppedSamples`).
- **Live** steuert die 10-Sekunden-Abfrage. Eine manuelle Aktualisierung bleibt
  weiterhin verfügbar. Eine Änderung des Bereichs oder Zeitfensters lädt diese
  Auswahl einmalig, selbst wenn Live pausiert ist.
- Die Log-Erfassung erfolgt explizit daemonweit. Der optionale Bereich
  **Log-Speicher** zeigt kumulierte Zähler für alle Projekte, unabhängig vom
  ausgewählten Zeitfenster. Der zugehörige Speicher-Scan läuft nur im
  aufgeklappten Zustand und automatisch höchstens einmal pro Minute.
- Administratorinnen und Administratoren mit `OmnitronTelemetry.previewReset` und
  `OmnitronTelemetry.resetHistory` können unter **Metriken** die Option
  **Verlauf zurücksetzen** öffnen, um den Metrikverlauf des Controllers in der
  Vorschau anzuzeigen und zu kürzen (`RESET METRICS` oder `RESET BOTH` in
  `ReviewDialog`), wobei **Audit-Eintrag prüfen** verfügbar ist, falls der
  Antwortstatus unbekannt ist.

Verwenden Sie den [Dashboard Builder](#dashboard-builder) in beiden Workspaces,
um Panels zusammenzustellen. **Metriken** und **Dashboard Builder** teilen sich
einen einzigen Verlaufsleser, sodass das Ändern des Zeitraums Prozessbestand,
Log-Zähler oder Speicherstatus nicht erneut abruft.

### Topologie {#topology}

Die Aktion **Workspace** öffnet den [Ziel-Editor](./topology.md): versionierte
Entwürfe, Platzierungsvalidierung, das Panel **Replikat-Kapazität** (mit
**Replikate zum Entwurf hinzufügen**, wenn im Stack `capacity` deklariert ist),
Verbindungsnachweise und geprüfte Übernahme. Übernommene Ziele sind von der
Deployment- und Neustartkonfiguration getrennt; Runtime-Migrationen werden vom
Editor nicht ausgeführt.

`/topology` ist ein Deployment-Diagramm, das aus `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` und `OmnitronInfra.listContainers` erstellt
wird. Es zeigt die Maschinen, Anwendungen, bereitgestellten Services und das
Gateway des ausgewählten Stacks. Kanten stellen deklarierte
Service-Zugehörigkeiten bzw. -Abhängigkeiten dar, keinen beobachteten
Netzwerkverkehr. Ein unvollständiger Lesevorgang wird explizit gekennzeichnet.

Der Graph öffnet sich in einem gut lesbaren Maßstab (100 %, wenn eine Karte
passt), anstatt jedes Deployment in das Fenster hinein zu verkleinern. Kompakte
Prism-Karten zeigen Name, Zustand und zentrale Messwerte; Prozesslisten,
Image-Kennungen und die vollständige Konfiguration bleiben im Inspektor.
Abhängigkeitsgraphen nutzen Consumer-/Provider-Spuren mit einer klaren
Routing-Gasse; auf schmalen Bildschirmen werden sie einspaltig dargestellt.
Graphen ohne Abhängigkeitsnachweise verwenden ein kompaktes Raster. Der
Verbindungen-Inspektor erläutert den Nachweis für jede Verknüpfung.

Die Werkzeugleiste bietet Knotensuche, Graph- und Listenansicht, Zoom,
Positionssperre, Vollbild und Aktualisierung. **Graph einpassen** zeigt jeden
Knoten an. Klicken Sie auf den Prozentwert, um zu einem lesbaren Maßstab
zurückzukehren. Ziehen Sie die Arbeitsfläche zum Verschieben, nutzen Sie die
Pinch-Geste zum Zoomen oder halten Sie beim Scrollen Strg/Command gedrückt. Wenn
die Arbeitsfläche den Fokus hat, verschieben die Pfeiltasten den Ausschnitt,
`+` und `-` zoomen, `0` passt den Graphen ein und `1` stellt eine lesbare Ansicht
wieder her. Die Minimap besitzt einen Rand um ihren Viewport und erscheint,
sobald ausreichend Platz auf der Arbeitsfläche vorhanden ist – auch bei
geöffnetem Inspektor.

Ziehen Sie eine Karte, um sie neu zu positionieren. Eine fokussierte Karte lässt
sich mit den Pfeiltasten bewegen. Halten Sie die Umschalttaste gedrückt, um sie
weiter zu verschieben. **Knotenpositionen sperren** verhindert versehentliches
Verschieben. Positionierungen bleiben in diesem Browser für das ausgewählte
Projekt und den Stack über Abfragen und Neuladen hinweg erhalten.
**Knoten anordnen** löscht diese Positionierungen und stellt das responsive Layout
wieder her. Durch Suchen oder Auswählen eines Knotens wird dieser in einem
lesbaren Maßstab in den Sichtbereich gebracht. Das Verschieben einer Karte ändert
lediglich ihre Position auf der Karte.

Deklarierte Verknüpfungen nutzen eigene Ports und verlaufen um
dazwischenliegende Karten herum. Gemeinsame Abhängigkeiten nutzen separate Bahnen.
Verbindungen zwischen Karten in derselben Spalte nutzen den freien Platz daneben.
Breite Arbeitsflächen platzieren Deployment-Gruppen nebeneinander. Schmale
Bildschirme stellen eine einzelne Spalte dar. Wählen Sie einen Knoten aus, um
seine unmittelbaren Verknüpfungen hervorzuheben, oder wählen Sie
**Verknüpfungen fokussieren**, um sie zu isolieren. Öffnen Sie **Verbindungen**
für die erfassten Nachweise. Blockiert eine Karte einen Pfad, bleibt ihre
Beziehung in dieser Liste weiterhin verfügbar.

Die Auswahl eines Knotens öffnet einen Inspektor neben dem Graphen in breiten
Fenstern und ein modales Sheet in schmalen Fenstern. Prism-Tabs bieten die
verfügbaren Ansichten für Übersicht, Verbindungen, Konfiguration, Metriken und
Logs. Der CPU-/Speicherverlauf für lokale Apps stammt vom Metrik-Service, nicht
aus beim Öffnen des Drawers erfundenen Stichproben. Messwerte aktualisieren sich
mit dem Polling; ein Wechsel des Bereichs hebt die bisherige Auswahl auf. Eine
unbekannte Host-Kapazität wird nicht als Pegelanzeige (Gauge) gerendert. Lokale
Lebenszyklus-Steuerungen folgen den Konsolen-Berechtigungen; Remote-Anwendungen
werden weiterhin über ihren besitzenden Stack verwaltet.

### Container {#containers}

`/containers` im Omnitron-Workspace zeigt den Docker-Bestand dieses
Controllers, einschließlich Control-Plane- und nicht zugewiesener Container. In
einem Projekt zeigt **Alle Stacks** lokale Container im Besitz dieses Projekts
sowie Links zu seinen Remote-Stacks. Die Auswahl eines lokalen Stacks grenzt die
Tabelle auf dessen registrierte Besitz-Labels ein. **Lokal gesamt** zählt die
Zeilen in diesem Bereich.

Die Auswahl eines Remote- oder Cluster-Stacks zeigt schreibgeschützte
Infrastruktur gruppiert nach Node, mit denselben Beobachtungen wie auf der
Stack-Detailseite. Jede verfügbare Zeile zeigt den Service und Container mit
seinen gemeldeten Ports, Lebenszyklus, Integrität und Einrichtung. Ein Node kann
einen leeren Bestand melden. Ein nicht verfügbarer Bestand zeigt seine Abdeckung
sowie etwaige gemeldete Gründe an. Klappen Sie **Konfigurierte Services** auf, um
Deklarationen zu prüfen, deren Runtime-Zustand noch nicht beobachtet wurde.

Der direkte Aufruf lädt fehlende Stack-Standorte über den gemeinsamen
Projekt-Store. Unbekannte Standorte zeigen einen Ladezustand; fehlgeschlagene
Lesevorgänge erläutern den Fehler und bieten „Erneut versuchen“ an. Die Seite
behandelt nicht verfügbare Stack-Metadaten niemals als Beweis dafür, dass keine
Remote-Stacks existieren. Die Statusleiste steuert die fortlaufende
Aktualisierung, und gleichzeitige Leser teilen sich eine Anfrage.

Der Bestand zeigt den beobachteten Status, das Image, die Integrität,
veröffentlichte Ports und den Bereich an. **Nicht gemeldet** belegt keine
Integrität, und **Nicht bereit** prüft die neueste native Container-Probe
(`probeIssue`) unabhängig von der aggregierten Docker-Integrität. Öffnen Sie
**Speicherplatz prüfen**, um Host-Volume-Reserven, MinIO-Schreiblimits (mit
Schutzmechanismen gegen abgelaufene Snapshots, damit veraltete Schätzungen nicht
wiederverwendet werden können) sowie aktive oder pausierte
Storage-Batch-Reservierungen zu prüfen. Rufen Sie Logs direkt aus einer Zeile ab.
Starten, Stoppen, Entfernen und das Laden von Logs binden jede Änderung an die
exakte Docker-ID des geprüften Containers (`expectedContainerId`), zeigen den
Fortschritt am betroffenen Container an, gleichen unbestätigte Antworten über
Aktualisierungen hinweg ab und verhindern gleichzeitige doppelte Aktionen, sodass
ein veralteter Klick nicht auf einen neu erstellten Container wirken kann. Nach
einer Lebenszyklus-Anfrage aktualisiert die Konsole den beobachteten Bestand,
bevor sie eine weitere Aktion freigibt. Ein Timeout oder ein getrenntes RPC
bedeutet, dass die Bestätigung nicht verfügbar ist: Der Vorgang wurde
möglicherweise bereits abgeschlossen. Die Konsole zeigt diese Unsicherheit an und
wiederholt die Änderung niemals automatisch. Schlägt auch die Aktualisierung fehl,
behält die Tabelle den letzten Bestand mit einem separaten Lesefehler bei;
prüfen Sie den aktuellen Zustand, bevor Sie es erneut versuchen. Andere Fehler
behalten ihren gemeldeten Grund bei. Lebenszyklus-Aktionen beachten weiterhin
Rollen und Eigentümerschaft. Ein Indikator **Schreibgeschützt** erläutert
Cluster- oder Plattformeinschränkungen; fokussieren Sie ihn, um den Grund
einzusehen.

### Deployments {#deployments}

Öffnen Sie **Deployments** im System-Workspace, um Transfers und protokollierte Starts projektübergreifend anzuzeigen. Wählen Sie ein Projekt oder einen Stack, um die Tabelle einzugrenzen. Ein protokollierter Stack mit bekanntem Owner verlinkt auf den entsprechenden Stack des Projekts. Öffnen Sie **Stacks**, um den aktuellen Zustand zu prüfen, **Releases**, um ein Build auszuwählen, oder **Audit** für den vollständigen Ereignisverlauf.

Die Standardtabelle zeigt den zuletzt protokollierten Start pro Stack, einschließlich Quelle, Akteur und Release, sofern erfasst. Sie belegt jedoch nicht, was aktuell läuft. Die separate Legacy-App-Tabelle bewahrt ältere Einträge auf, deren angeforderte Versionslabels und Erfolgsstatus kein Artefakt-Deployment begründet haben. Ihr alter Mutationspfad ist sowohl im RPC als auch in der Console deaktiviert; nutzen Sie den Release-/Stack-Workflow für ein Deployment oder für die Rückkehr zu einem früheren Release.

Transfer-Beobachtungen folgen dem ausgewählten Projekt und Stack, einschließlich importierter Konfigurationen. Jede Zeile zeigt Node, App, letzte Phase und Diagnosemeldung. **Transfer details** legt die Operations-ID, den Beobachtungszeitpunkt und eine etwaige Release-ID offen. Eine veraltete oder unterbrochene Beobachtung weist darauf hin, dass der Abschluss unbekannt ist. Frühere Controller können nicht zugeordnete Beobachtungen zurückgeben, für die es eine eigene aufklappbare Liste gibt. Die Seite fordert nur die Ansichten an, für die der aktuelle Benutzer berechtigt ist. Die CLI stellt dieselben Beobachtungen über `omnitron stack progress` bereit.

### Alerts {#alerts}

Öffnen Sie **Alerts** in der globalen Navigation, um Alerts über alle Workspaces hinweg anzuzeigen. Wenn die Statusleiste die Anzahl aktiver Auslösungen anzeigt, wählen Sie diese aus, um direkt zu **Active Alerts** unter `/alerts#firing` zu gelangen. Dies funktioniert auch aus einem Projekt-Workspace heraus. Der Link in der Statusleiste erfordert die Berechtigung zum Lesen der Alert-Zusammenfassung, der aktiven Alerts und der Regeln.

Desktop- und Tonbenachrichtigungen nutzen die Leseberechtigung für aktive Alerts. Der erste erfolgreiche Lesevorgang erfasst, was bereits ausgelöst ist. Nachfolgende Alerts ab dem in **Settings** ausgewählten Schweregrad können Sie von jeder Seite aus benachrichtigen, einschließlich eines Hintergrund-Tabs. Der Entzug des Zugriffs oder das Abmelden verwirft ausstehende Lesevorgänge. Eine neu autorisierte Sitzung beginnt mit ihrer eigenen Liste aktiver Alerts.

Die Liste der aktiven Alerts zeigt bis zu 100 der zuletzt ausgelösten Alerts mit Schweregrad, Meldung und Auslösezeitpunkt an. Ein bestätigter Alert bleibt in der Liste, bis er behoben ist. Falls die Alerts vor dem Öffnen des Links verschwinden, zeigt der Abschnitt an, dass keine aktiven Alerts vorliegen. Das Bestätigen eines Alerts sowie das Bearbeiten seiner Regel erfordern jeweils die entsprechende Berechtigung; Regelaktualisierungen und -löschungen übergeben ein optimistisches `expectedRevision`, sodass gleichzeitige Bearbeitungen sauber fehlschlagen, statt einander stillschweigend zu überschreiben.

Ein einheitlicher **Notifications**-Drawer (aufgebaut mit Prisms `NotificationCenter`) fasst Alert- und Flow-Benachrichtigungen in einem Feed zusammen und synchronisiert private Lesebestätigungen pro Konto über Tabs hinweg mittels `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` und dem Push-Ereignis `daemon.inbox_changed`. Prüfungsdialoge nutzen Prisms `ReviewDialog`, sodass Überschriften und Bestätigungsaktionen beim Scrollen durch lange Bestandslisten sichtbar bleiben.

### Pipelines {#pipelines}

Öffnen Sie **Pipelines**, um Definitionen zu bearbeiten, und **Runs**, um die Schritte eines protokollierten Laufs zu prüfen. Der ausgewählte Workspace filtert Definitionen nach ihren aktuellen Zielen und Läufe nach den bei der Aufnahme gespeicherten Zielen; Sie können Läufe direkt durchsuchen und den ursprünglichen Automatisierungsnamen jedes Laufs zusammen mit seinem Zielbereich einsehen. Eine Definition mit Zielen in mehreren Stacks erscheint in jedem passenden Workspace. Ein Legacy-Beleg mit lediglich einem Projekt erscheint unter **All stacks** für dieses Projekt. Fehlgeschlagene Lesevorgänge auf späteren Seiten behalten das aktuelle `page` in `AdminDataTable` bei, sodass **Previous page** erreichbar bleibt.

**Cancel run** zeigt vor dem Abbruch einen Hinweis an, der Betreiber daran erinnert, dass ein Remote-Prozess nach dem Abbruch weiterlaufen kann und der Abbruch keine Remote-Änderungen rückgängig macht. Geht die RPC-Antwort auf den Abbruch verloren oder schlägt sie fehl, aktualisiert die Console die ursprüngliche Run-ID und Pipeline (ohne den Abbruch jemals automatisch zu wiederholen) und zeigt den beobachteten Status oder die Nichtverfügbarkeit zusammen mit einer Warnung an, die Remote-Ausführung auf dem Node zu überprüfen. Sowohl Zeilen im Laufverlauf (auch ohne Detailzugriff) als auch Laufdetails zeigen bei den Status `cancelling`, `cancelled` und `interrupted` eine Warnung zur Überprüfung der Remote-Ausführung an. Läufe, bei denen ein Schritt `remoteOutcome === 'unconfirmed'` meldet, werden in den Warnstatus herabgestuft, halten Build- und Deployment-Bestätigungsbelege zurück (und zeigen **Unconfirmed** in der Deployment-Aktivität an), schließen unbestätigte Build-Schritte vom zuletzt abgeschlossenen Build-Schritt aus und kennzeichnen Schrittergebnisse (`· Script exited`, `· Remote command exited` oder `· Remote command unconfirmed`). Nutzen Sie bei einem unterbrochenen Lauf **Inspect remote receipts**, um das Ziel zu prüfen, oder **Continue remaining steps**, um die geprüfte Ausführung fortzusetzen. Das Schließen des Laufdetail-Drawers stellt den Tastaturfokus auf den Viewport der Laufverlaufstabelle (oder das Suchfeld) wieder her, wenn das Hintergrund-Polling den Lauf aus einem aktiven Filter entfernt, und überspringt bei `prefers-reduced-motion: reduce` die Slide-Animation.

### Traces {#traces}

`/traces` ist der systemweite Distributed-Trace-Viewer, der auf `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` und `OmnitronTraces.getServiceMap` basiert. Die Navigation über die `traceId` eines Log-Eintrags öffnet und lädt passende Traces direkt in einer Abfrage, während der Navigationskontext erhalten bleibt. Die Trace-Liste fragt `queryTraces` alle 15 Sekunden ab (pausiert, solange der Trace-Detaildialog geöffnet ist, mit manueller Aktualisierung über die Symbolleisten-Schaltfläche oder `R`).

Filtern Sie die Liste aktueller Traces (bis zu 50 passende Traces, über `AdminDataTable` mit 10 Zeilen pro Seite paginiert) nach **Service**, **Operation** und **Min duration (ms)** oder setzen Sie alle Filter mit einem Klick zurück. Die Auswahl einer Trace-Zeile öffnet einen modalen **Trace details**-Dialog, der **`TraceTimeline`** rendert und für jeden Span den Service, die Operation, den relativen Zeitachsenbalken, die Dauer sowie den Status-Chip `ok` / `error` anzeigt. Oberhalb der Liste ist **Service map** standardmäßig hinter seinem Umschalter eingeklappt; im ausgeklappten Zustand führt es ein eigenes 15-Sekunden-Polling via `getServiceMap` aus und stellt Quelle-zu-Ziel-Aufrufzahlen, durchschnittliche Latenz sowie den Fehlerprozentsatz tabellarisch dar (hervorgehoben, sobald `row.errorRate > 0`).

### Nodes {#nodes}

`/nodes` — Inventar der Flotten-Nodes. Pro Node:
- Status, Hostname, Zeitstempel der letzten Sichtung.
- Uptime-Balken (90 Tage mit grünen/gelben/roten Segmenten — bereitgestellt durch `getUptimeBar`).
- Der zuletzt protokollierte Health-Check-Zeitpunkt wird zusammen mit dem Node-Status unabhängig von der langsameren Verlaufsaggregation aktualisiert. Bei einem nicht verfügbaren Verlaufslesevorgang bleibt der letzte Nachweis erhalten und es wird eine Warnung angezeigt.
- SSH-Konnektivitätstest.
- Aktionen pro Node: Drain, Entfernen, Bearbeiten.
- Das Bearbeiten von Host, SSH-Port, Benutzer oder Authentifizierungsmethode eines Nodes löscht jeden eingegebenen Entwurf für SSH-Anmeldedaten und blockiert **Save**, bis explizit ein aufgeführter Schlüssel oder ein Passwort für das neue Ziel ausgewählt wird; erkannte Schlüssel werden niemals automatisch ausgewählt. Das Umbenennen eines Nodes behält seine gespeicherten Anmeldedaten bei. Das Ersetzen eines verschlüsselten Schlüssels erfordert entweder eine neue Passphrase oder das explizite Aktivieren der Option zum Entfernen der gespeicherten Passphrase. Geht der Zugriff auf die Schlüsselerkennung verloren, werden nur die Felder für Schlüssel und Passphrase geleert.
- **Diagnose** meldet die Cluster-Beteiligung, fehlerhafte Node-Anwendungen (wobei veraltete Readiness-Checks ablaufen, statt alte Erfolge als aktuell darzustellen) sowie die von diesem Backend angekündigten Empfänger-Operationen; Filter für fehlerhafte Nodes behalten während der Untersuchung bereichsbezogener Diagnosen den Fokus. Fehlende Beteiligungsnachweise eines älteren Daemons werden als unbekannt angezeigt.

Unter **Nodes → Managed backend updates** wählen Administratoren das Build und die Server-Reihenfolge aus. **Stage from controller catalog** verteilt eine passende versiegelte Runtime auf jeden Server. Die Vorbereitung gibt sofort einen Link zurück und zeigt den Qualifizierungsfortschritt, einen laufenden Zeitmesser, **Current at preflight**-Chips sowie `preflightSelectionRevision` unter **Owner and rollback details** an. Prüfen Sie für jeden Server den Kandidaten, den Owner und das Rollback-Ziel, bevor Sie **Apply reviewed plan** wählen. Doppelte oder leere `?rollout=`-URL-Parameter werden mit einem **Latest rollout**-Reset abgelehnt; ein Tab-spezifischer `sessionStorage`- + In-Flight-Schutz blockiert doppelte Plan-/Apply-Klicks während des Abgleichs, verwirft veraltete oder regressive Belege (`discardSuperseded`), bietet die Steuerelemente **Check status** und **Follow request** an und aktualisiert die Node-Tabelle automatisch, sobald ein Rollout einen Endzustand erreicht. Betrachter können den Beleg erneut öffnen, um zu sehen, was abgeschlossen wurde und wo die Ausführung angehalten hat. Siehe [Flottenübergabe](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) für Artefakt-Staging, CLI-Befehle und Wiederherstellung.

### Backups {#backups}

Öffnen Sie **Infrastructure → Backups** (`/backups`, Systembereich), um Backup-Abdeckung, Archiveinträge und Operationsbelege ohne Mutationen einzusehen. Die Seite erfordert mindestens eine der Berechtigungen `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` oder `OmnitronBackups.listOperations`. Sowohl **Backups** (`/backups?tab=archives|operations`) als auch **Settings** (`/settings?tab=sessions|security|notifications`) unterstützen als Lesezeichen speicherbare `?tab=`-URLs, den Vor-/Zurück-Verlauf des Browsers sowie einen berechtigungsbewussten Fallback; **Settings** lädt aktive Sitzungen bei Bedarf. Jeder Tab wird beim Öffnen unabhängig geladen, verfügt über eine manuelle Schaltfläche **Refresh** und blendet vorherige Zeilen aus, wenn ein Lesevorgang fehlschlägt:

- **Coverage** (`getBackupStatus`): Warnungen zu Aufnahmepausen oder unbestätigten Operationen, konfigurierte Zeitpläne (nächster Lauf, Ergebnis des letzten Durchlaufs, Fehlschläge, übersprungene und ausgeschlossene Elemente), geplante Ausschlüsse sowie Abdeckung pro Stack.
- **Archives** (`listBackups`): nach Ursprung, Datenbank, Bucket oder Archiv-ID durchsuchbare Tabelle mit UTC-Datum und Größe, die explizit auf nicht erfasste Legacy-Ursprünge sowie den Objektkörper-Umfang hinweist.
- **Operations** (`listOperations`): ausstehende und geprüfte Backup-/Restore-Belege, einschließlich Operations-IDs und `Reviewed · outcome still unknown`-Status.

Angezeigte Archiveinträge und Zeitplannamen stammen aus dem Controller-Index; sie prüfen weder die Erreichbarkeit des Ziels noch belegen sie die Wiederherstellungsbereitschaft. Nutzen Sie [`omnitron backup`](./cli.md#backups) für Mutationen und die betriebliche Wiederherstellung.

### Projekte {#projects}

`/projects` ist die systemweite Projekt-Registry, die alle 15 Sekunden aktualisiert wird, solange der Tab sichtbar ist, und vom Workspace-Umschalter in der Kopfzeile gespiegelt wird. Sie können registrierte Projekte nach Namen oder Pfad durchsuchen; jede Karte zeigt den Anzeigenamen des Projekts und die Registry-Kennung, die Anzahl aktiver im Vergleich zu insgesamt registrierten Stacks (getrennt nach primären und importierten Konfigurationsquellen), den absoluten Verzeichnispfad, die aktivierten Stacks sowie das Alter der Registrierung. Durch Auswählen der Karte öffnen Sie den Workspace des jeweiligen Projekts. Bearbeitungen an der Registrierung schützen vor veralteten Überprüfungen, wenn sich Projektmetadaten gleichzeitig ändern.

Die verfügbaren Aktionen richten sich nach den `OmnitronProject`-Berechtigungen:

- **Projekt erstellen** (`reviewProjectCreation` und `createProject`) — erstellt das Grundgerüst eines geprüften Starter-Projekts.
- **Vorhandenes Projekt hinzufügen** (`addProject`) — registriert ein vorhandenes Repository-Verzeichnis mit einer Omnitron-Konfiguration (nach vorheriger Vorschau mit `omnitron init --existing --check`).
- **Stacks importieren** (`importConfiguration`) — bindet Stack-Konfigurationen aus Unterverzeichnissen in das ausgewählte Projekt ein.
- **Projekteinstellungen** (`updateProject`) — aktualisiert den registrierten Repository-Pfad und listet die eingebundenen Stack-Konfigurationen auf.
- **Registrierung entfernen** (`removeProject`) — hebt die Registrierung des Projekts auf, ohne Dateien oder vorgehaltene Ressourcen auf dem Datenträger zu löschen, und zeigt Blockierungsgründe (einschließlich `runningStacks > 0`) an, wenn das Entfernen blockiert ist.

### System {#system}

Öffnen Sie `/system`, um den Host zu inspizieren, auf dem ein Daemon läuft. **Host** wählt den verbundenen Daemon oder einen registrierten Mesh-Knoten aus, sofern Ihre Rolle Remote-Lesevorgänge zulässt. Der ausgewählte Knoten und der Detail-Tab sind in der URL enthalten. Jeder Messwert nennt den meldenden Host, den Erfassungszeitpunkt und die Dauer. **Live** fragt alle fünf Sekunden ab, solange der Tab sichtbar ist. Pausieren Sie die Aktualisierung, um Zahlen zu vergleichen, oder verwenden Sie **System-Snapshot aktualisieren** für eine einzelne Messung.

In Omnitron 0.4.15 öffnet **Speicher inspizieren** die Hardware-Messwerte, wenn der ausgewählte Host einen Fehler meldet. Auf dem Tab **Speicher** bleiben Hardware-Zustand und Dateisystemkapazität unabhängig voneinander sichtbar. Sie können sehen, wie viele Mirror-Mitglieder synchron sind, selbst wenn ein Dateisystem noch reichlich freien Speicherplatz hat. Siehe [Degradierten Mirror diagnostizieren](diagnostics.md#host-storage-health).

Der Controller fordert vom ausgewählten Knoten über das authentifizierte Mesh dessen eigenen Snapshot an. Beide Seiten müssen diesen Lesevorgang unterstützen. Lehnt ein älterer Knoten die Mesh-Anmeldedaten ab, nennt die Seite den Knoten und die zu prüfende Berechtigung. Ein Viewer kann einen Knoten auswählen. Die Knoten-Anmeldedaten dürfen nur für den eigenen Host antworten.

CPU-Auslastung, zugewiesener Arbeitsspeicher, der am stärksten ausgelastete Mount-Punkt und der Netzwerkdurchsatz teilen sich eine kompakte Zusammenfassung. **Übersicht** umfasst die Host- und Daemon-Uptime, den Prozessspeicher, den gemeldeten Build sowie eine aufklappbare Auslastung pro Kern. **Speicher** listet alle gemeldeten Mount-Punkte sortiert nach Auslastung mit ihren verfügbaren Bytes auf. **Netzwerk** listet die gemeldeten externen Schnittstellen mit beiden IP-Familien und der Link-Geschwindigkeit auf. Bei aktualisierten Peers aggregiert die Rate die aktiven externen Schnittstellen, sobald Messwerte vorliegen. Ältere Peers melden ihren ursprünglichen Netzwerk-Erfassungsumfang.

Ein unvollständiger Snapshot benennt jeden fehlenden Collector sowie den jeweiligen Grund. Ein nicht erreichbarer Peer behält seine letzte eigene Beobachtung mit einer Warnung bei. Beim Wechseln des Hosts wird der vorherige Messwert gelöscht. Ein Snapshot, der älter als 15 Sekunden ist, wird als veraltet markiert. Eine Remote-Uhr, die mehr als 15 Sekunden vorgeht, wird gesondert gemeldet. CLI und Agents können denselben Snapshot mit `omnitron --json system --node <id>` abrufen.

### Dashboard-Builder {#dashboard-builder}

Öffnen Sie `/dashboard-builder`, wählen Sie ein Dashboard aus und klicken Sie anschließend auf **Layout bearbeiten**. Über **Panel hinzufügen** können Sie Anwendungsanzahlen und Ressourcensummen, vorgehaltene CPU- oder Speicherverläufe, Ausfälle und Neustarts, die Controller-Runtime oder auslösende Alarme auswählen. Legen Sie Titel, Breite und optional den exakten Anwendungsnamen fest. Ein Anwendungs-Panel folgt dem ausgewählten Projekt und Stack. Controller-Panels kennzeichnen ihren Geltungsbereich explizit.

Nutzen Sie die Optionen eines Panels, um es zu bearbeiten, nach vorne oder hinten zu verschieben (einschließlich direkter Tastaturverschiebung mit Konfliktschutz bei gleichzeitigen Layout-Änderungen) oder zu entfernen. Diese Aktionen funktionieren auch über die Tastatur. Auf schmalen Bildschirmen ordnen sich die Karten einspaltig an. Die Aktion **Daten** eines Diagramms öffnet die exakt zugrunde liegenden Messwerte. Historische Diagramme verwenden vorgehaltene Messpunkte mit ihren ursprünglichen Zeitstempeln. Fehlende Messpunkte hinterlassen Lücken. Eine nicht verfügbare Quelle oder eine fehlende Berechtigung wird auf dem betroffenen Panel angezeigt. Eine fehlgeschlagene Alarmanfrage kann nicht zu einem Zählerstand von null werden.

Wenn **Live** pausiert ist, liest das Auswählen einer anderen Datenquelle oder eines anderen Verlaufsfensters die Daten einmalig ein. **Aktualisieren** fordert eine weitere Messung an.

**Dashboard-Optionen → Einstellungen** ändert den Namen, das Aktualisierungsintervall und das Verlaufsfenster. **Neues Dashboard** startet ein leeres Board. **Duplizieren** erstellt ein unabhängiges Layout. **Layout exportieren** und **Layout importieren** übertragen versioniertes JSON zwischen Browsern. Importe validieren das Layout und erstellen ein separates Dashboard. Layout-Änderungen werden in diesem Browser gespeichert. Falls der Speicher einen Schreibvorgang verweigert, exportieren Sie das Sitzungslayout vor dem Schließen. Das Dokument enthält Panel-Definitionen und Filter. Messwerte und Berechtigungen stammen von der empfangenden Console.

### Einstellungen {#settings}

`/settings` nutzt vier Prism-Tabs für das angemeldete Konto und browserlokale Benachrichtigungseinstellungen:

- **Allgemein** — zeigt das aktuelle Kontoprofil (Benutzername, Anzeigename, Rolle, Benutzer-ID) zusammen mit der Karte **Backend-Runtime** (`BackendRuntimeCard`) an.
- **Sicherheit** — Self-Service-Passwortänderung, die clientseitig mit `consolePasswordError` validiert wird, bevor `OmnitronAuth.changePassword` aufgerufen wird.
- **Sitzungen** — listet aktive Sitzungen aus `OmnitronAuth.getActiveSessions` auf, markiert die Sitzung `current`, widerruft einzelne nicht aktuelle Sitzungen über `OmnitronAuth.signOut` und stellt **Alle anderen widerrufen** bereit, wenn mehr als eine weitere Sitzung aktiv ist.
- **Benachrichtigungen** — browserlokale (`localStorage`) Schalter für Desktop-Benachrichtigungen (fordert beim Aktivieren die Browser-Berechtigung `Notification` an), akustische Alarme und den minimalen Schweregrad-Schwellenwert (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Die Designauswahl (**Hell**, **Dunkel**, **Systemdesign verwenden**) befindet sich im Menü **Konto** in der Kopfzeile und nicht in einem separaten Einstellungs-Tab.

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

Das Zugriffstoken wird im `sessionStorage` unter dem Schlüssel `omnitron_token` (über `SessionTokenStorage` von Prism) vorgehalten. Beim Abmelden wird es gelöscht und `OmnitronAuth.signOut({ sessionId })` aufgerufen. Die Methoden `signIn`, `validateToken`, `validateSession`, `refreshSession` und `signOut` deklarieren anonymen Transportzugriff. Sitzungs-IDs bleiben Bearer-Anmeldedaten; eine authentifizierte Abmeldung prüft zusätzlich die Eigentümerschaft.

## RBAC in der Benutzeroberfläche {#rbac-in-the-ui}

Die Webanwendung verwendet die drei menschlichen Rollen des Daemons (`viewer`, `operator`, `admin`) über `OmnitronAccess.describe()`. Die Antwort wird aus den aktiven RPC-Dekoratoren und Autorisierungsregeln aufgebaut. Es gibt keine unabhängig gepflegte Rollenmatrix im Browser.

| Bereich | Verhalten |
| --- | --- |
| Navigation und geschützte Seiten | Werden nur angezeigt, wenn die zugrunde liegende Lesemethode gewährt ist (`/audit` erfordert sowohl `OmnitronAudit.available` als auch `OmnitronAudit.list`; `/pipelines` auf Projektebene erfordert `OmnitronPipelines.listWorkspace`; `/backups` erfordert eine beliebige Leseberechtigung für `OmnitronBackups`) |
| Änderungssteuerelemente und Dialoge | Werden ausgeblendet, wenn die entsprechende RPC-Fähigkeit fehlt |
| Zugriff | Zeigt die Methodenberechtigungen des aktuellen Kontos an; Steuerelemente für Administratorkonten erfordern eigene Berechtigungen |
| SSH-Workspace | Nur für Administratoren, mit Live-Sitzungs- und Eigentümerschaftsprüfungen bei jedem Vorgang |
| Einstellungen | Einstellungen für das aktuelle Konto und die aktuelle Sitzung sowie Passwortänderungen |

`useAccess()` und `Can` verarbeiten typisierte `service.method`-Fähigkeiten; `AccessBoundary` nutzt den reinen Guard-Authentifizierungseinstieg von Prism. Eine fehlende oder fehlgeschlagene Überprüfung gewährt keinerlei Rechte. Der Daemon setzt jede Anfrage unabhängig durch. Siehe [Console-Zugriff](./access.md) für Einschränkungen und Erweiterungspunkte.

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

Kanäle werden gegen `ALL_EVENT_CHANNELS` validiert (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` usw. — unbekannte Namen liefern `400 Bad Request` zurück), und `unsubscribe()` nimmt keine Argumente entgegen, da es das Abonnement des aufrufenden Peers freigibt. Die Console nutzt zwei Transporte für eine gemeinsame Netron-API. Typisierte Aufrufe wie `OmnitronLogs.queryLogs` und `OmnitronNodes.getKernelRollout` verwenden den HTTP-Transport unter `/netron/` (wobei mehrdeutige Transportabbrüche mithilfe von `isLostRpcAcknowledgement` aus `@omnitron-dev/omnitron/dto/services` von bestätigten Fehlern unterschieden werden). Push-Ereignisse nutzen den WebSocket-Transport unter `/ws`. Der Browser authentifiziert seinen Netron-Peer und abonniert über `OmnitronEvents`.

Die Webanwendung abonniert über einen einzelnen `DaemonWsClient` (`src/netron/ws-client.ts`), der den gemeinsamen Echtzeit-Store speist. Die Statusleiste hält über die gesamte authentifizierte Console hinweg ein Abonnement aktiv, einschließlich des direkten Einstiegs in Zugriff, Dateien oder Terminal. Seitenabonnements teilen sich dieselbe Verbindung; das Verlassen einer Seite trennt die Statusleiste nicht.

**Live** bedeutet, dass sowohl die Authentifizierung als auch das Ereignisabonnement erfolgreich waren. **Polling** bedeutet, dass Push nicht verfügbar ist und begrenztes Polling Aktualisierungen liefert. Das Freigeben des letzten Consumers setzt den Verbindungsstatus sofort zurück; eine zuvor verbundene Seite kann keinen veralteten Live-Indikator zurücklassen. Abmeldung und widerrufene Sitzungen schließen ihre Abonnements. Diese Regeln gelten für jede autorisierte Rolle.

## Build- und Ausführungsmodi {#build--run-modes}

### Entwicklungsmodus {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Der RPC-Client verwendet eine relative `baseUrl`, sodass der Vite-Dev-Server den Daemon dafür proxyt (siehe `vite.config.ts`): `/netron/*` → `http://localhost:9801` (Daemon-HTTP) und `/ws` → der Netron-WebSocket-Transport des Daemons auf `:9802`. Der Daemon muss bereits laufen (`omnitron up`).

Der Dev-Server läuft bewusst auf `9810`, außerhalb von `9800`–`9803`. Früher forderte er `9802` an – den WebSocket-Port des Daemons –, sodass er nicht starten konnte, während der Daemon lief, mit dem er kommunizieren soll, und sein eigener `/ws`-Proxy auf sich selbst zurückverwies. Melden Sie sich mit demselben Konto an, das Sie auch für den Produktions-Build verwenden – die Migration `001_initial_schema` legt beim ersten Start des Daemons einen einzelnen `admin`-Benutzer mit dem Passwort `admin` an, und das Passwort muss vor einer externen Freigabe über Einstellungen → Sicherheit geändert werden. Der Start der Console fällt auf Loopback zurück, solange dieser initiale Benutzer noch verwendet wird. Ein Master verweigert die öffentliche TCP/HTTP/WebSocket-Registrierung, bis die Anmeldedatenprüfung bestätigt, dass der initiale Benutzer nicht mehr akzeptiert wird; eine nicht verfügbare Prüfung verweigert die Veröffentlichung ebenfalls.

### Produktions-Build {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Das kompilierte Bundle landet in `webapp/dist/`. Es wird **nicht** direkt vom Daemon ausgeliefert – `omnitron webapp start` startet einen `omnitron-nginx`-Container, der `dist/` einbindet, auf `:9800` bereitstellt und als Reverse-Proxy `/netron/*` an den HTTP-Listener des Daemons (`:9801`) sowie `/ws` an dessen WebSocket-Transport (`:9802`) weiterleitet.

Ein laufender nginx-Container kann dieses Verzeichnis direkt lesen. Verwenden Sie zur Validierung, während Console Datenverkehr bedient, den [isolierten Build](#publishing-console-updates) aus dem Wurzelverzeichnis des Omni-Repositorys. Das Ausgabeverzeichnis muss neu sein.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktivieren Sie Backend und Frontend gemeinsam, wenn eine Änderung RPC-Services hinzufügt. `OmnitronAccess` und `OmnitronTerminal` werden beim Start des Masters registriert; das bloße Kopieren von Browser-Assets kann sie nicht aktivieren. Planen Sie den Daemon-Neustart unter Berücksichtigung der überwachten Workloads, verifizieren Sie die neuen Services über die CLI und schalten Sie anschließend die ausgelieferten Assets um. Halten Sie das vorherige Frontend für einen Rollback bereit.

Erfassen Sie vor dem Neustart den Status jeder Anwendung sowie den Zustand der Kindprozesse und nicht nur die aggregierte Online-Anzahl. Prüfen Sie, ob native ausführbare Dateien noch vorhanden sind, ob der installierte Abhängigkeitsgraph die vorgesehene Titan-Instanz auflöst und ob die unveränderlichen Runtime-Prüfungen bestanden werden. Langlebige Prozesse können weiterhin gesund bleiben, nachdem ihre Abhängigkeiten auf der Festplatte mit einem Neustart inkompatibel geworden sind.

Bewahren Sie das vorherige Backend, Frontend, die Konfiguration, einen konsistenten Datenbank-Snapshot, Lockfiles und die tatsächlichen Abhängigkeitsartefakte auf. Eine Quellcode-Revision oder ein Hash-Manifest allein kann eine nicht archivierte, entwicklungsverknüpfte Runtime nicht rekonstruieren. Ersetzen Sie nicht den alten Integritäts-Hash eines Experiments, um neue Abhängigkeiten zuzulassen; registrieren Sie eine eigene Fortsetzung und behalten Sie die bisherigen Ergebnisse bei.

Prüfen Sie nach der Aktivierung die effektiven Berechtigungen mit `omnitron access show`, vergleichen Sie jeden zuvor laufenden Prozess mit der Baseline und kontrollieren Sie zusätzlich zum Prozessstatus auch den Anwendungszustand. Testen Sie Admin-, Operator- und Viewer-Ansichten, den Widerruf von Sitzungen sowie eine unabhängig verifizierte SSH-Verbindung. Vergewissern Sie sich, dass Änderungen an Vertrauensstellungen und Terminal-Lebenszyklusereignisse im Audit erscheinen. Entfernen Sie temporäre Testkonten und schließen Sie Test-Shells nach der Verifizierung.

### Webapp öffnen {#open-the-webapp}

| Befehl | Auswirkung |
| ------ | ---------- |
| `omnitron webapp build` | Kompiliert das Bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Startet den `omnitron-nginx`-Container für statische Dateien und Gateway (`-f`/`--force` erstellt ihn neu) |
| `omnitron webapp stop` | Stoppt und entfernt den nginx-Container |
| `omnitron webapp status` | Meldet, ob der Console-Container läuft / gesund ist |
| `omnitron webapp open` | Öffnet die laufende Webapp im Systembrowser (startet sie zuerst, falls gestoppt) |

Alle Console-Lebenszyklusbefehle unterstützen `--json` mit einem strukturierten Ergebnis ohne Fortschrittstexte. Eine fehlgeschlagene Folgeaktion nach erfolgreichem Start wird als `outcome: "applied"` gemeldet, statt zu implizieren, dass die Console wieder gestoppt wurde. Verwenden Sie `omnitron --json webapp status`, um den beobachteten Containerzustand zu inspizieren; siehe [CLI-Ausgabe und Lebenszyklusergebnisse](./cli.md#webapp-console-ui).


## Projektwechsler {#project-switcher}

Die Kopfzeile zeigt den durch die aktuelle URL benannten Workspace an. Nutzen Sie das Workspace-Menü, um ein Projekt erneut aufzurufen. Das Öffnen eines Links zu einem anderen Projekt führt Sie zum Eigentümer der Ressource, auch in einem neuen Tab. Die Zurück-Schaltfläche des Browsers kehrt zur vorherigen Adresse und deren Stack-Filter zurück.

## Leere und nicht verfügbare Daten {#empty--error-states}

Ein abgeschlossenes Inventar mit null Einträgen zeigt einen Leerzustand an. Ein anfänglicher Lesefehler zeigt die Fehlermeldung und eine Aktion zum erneuten Versuch an. Schlägt eine Aktualisierung nach einem früheren Erfolg fehl, kennzeichnen Seiten, die den letzten Messwert beibehalten, diesen als veraltet. Eine Zugriffsverweigerung leert geschützte Messwerte in der betroffenen Ansicht. Eine verspätete Antwort aus der vorherigen Ansicht kann sie nicht erneut befüllen. Prüfen Sie vor einem erneuten Versuch den aktuellen Workspace und die Berechtigung.

## Performance-Merkmale {#performance-characteristics}

- **Code-Splitting** – Jede Seite wird per `React.lazy` geladen.
- **HMR** – Vite + SWC; im Entwicklungsmodus sofort verfügbar.
- **Polling + Push** – Seiten fragen den Daemon in einem Intervall ab und der gemeinsame `zustand`-Realtime-Store wendet gepushte Ereignisse an; keine TanStack/React-Query-Cache-Schicht. `usePolledResource` und `usePollingEffect` binden das Polling in `useLayoutEffect` (und aktualisieren Callback-Refs erst nach abgeschlossenen Renders), sodass React `<Suspense>` Timer trennt und Hintergrund-Lesevorgänge pausiert, während eine Ansicht suspendiert oder ausgeblendet ist, und eingebundene Inventar-Reader während Abfragen in der Layout-Phase verfügbar bleiben.
- **WebSocket** für `OmnitronEvents`-Abonnenten – ein `DaemonWsClient`-Socket pro Tab.

## Neue Seite hinzufügen {#adding-a-new-page}

1. Legen Sie die Seite unter `src/pages/` ab und registrieren Sie ihre Lazy-Route in `src/routes/index.tsx`.
2. Deklarieren Sie den System- oder Projekt-Scope der Seite, die erforderlichen RPC-Berechtigungen und die Stack-Filter-Unterstützung in `src/routes/navigation.tsx`. Die Seitenleiste, die Befehlspalette und der Route-Guard lesen dieselbe Definition. Verwenden Sie für Links zu Ressourcen den gemeinsamen Workspace-URL-Builder.
3. Lesen Sie über den typisierten Netron-Service in `src/netron/client.ts`. Nutzen Sie das gemeinsame Inventar für Projektdaten und `usePolledResource` für unabhängig aktualisierte Messwerte.
4. Testen Sie den direkten Aufruf, Workspace-Wechsel und die am wenigsten privilegierte Rolle, die die Seite nutzen darf.

## Anti-Patterns {#anti-patterns}

- **Secrets in `localStorage` speichern.** Verwenden Sie dort nur das Auth-Token; für eigentliche Secrets ist `OmnitronSecrets` des Daemons der richtige Ort.
- **Polling statt Abonnieren.** Wenn `OmnitronEvents` die Änderung bereits aussendet, nutzen Sie dieses Event – das erspart dem Daemon viele RPC-Roundtrips.
- **`AuthGuard` umgehen.** Jede geschützte Route sollte unter dem `<AuthGuard>`-Wrapper liegen; Ad-hoc-Authentifizierungsprüfungen pro Seite driften auseinander.
- **Den Daemon direkt mit `fetch` aufrufen.** Verwenden Sie die typisierten Service-Proxys aus `src/netron/client.ts` – sie übertragen das Bearer-Token und liefern Ihnen End-to-End-Typen aus den Daemon-DTOs.

## SSH- und Rollenverwaltung {#ssh-and-role-administration}

Der [SSH-Workspace](./terminal.md) bietet unabhängige Terminal-Tabs, geteilte Ansichten, Suche, Einfügeprüfung und einen gemeinsamen CLI-/Backend-Lebenszyklus über Xec. Er wird per Lazy-Loading geladen und bleibt nach der ersten Verwendung über Navigationen hinweg eingebunden.

[Zugriff](./access.md) zeigt jeder menschlichen Rolle die Policy des laufenden Daemons an. Administratoren können Konten anlegen, Rollen ändern und Sitzungen widerrufen. Kontoänderungen und ihre Audit-Einträge werden gemeinsam festgeschrieben; Abfragen des Kontoverzeichnisses geben niemals Passwort-Hashes oder Secrets für den zweiten Faktor zurück.

## Kompakte Navigation und Scrollen {#compact-navigation-and-scrolling}

Seiten der Console verwenden einen einzigen Breadcrumb-Pfad zur Orientierung und Navigation. Eine ausgeblendete Überschrift der ersten Ebene und der Titel des Browser-Tabs behalten den Seitennamen für die Barrierefreiheit bei. Übergeordnete Breadcrumbs nutzen clientseitiges Routing, sodass beim Wechseln zwischen Bereichen eingehängte Workspaces und deren SSH-Sitzungen erhalten bleiben. Seitenaktionen verbleiben neben dem Pfad; Inhaltsüberschriften kennzeichnen weiterhin Karten und Unterabschnitte.

Der aktive Eintrag in der Seitenleiste kennzeichnet den Bereich, zu dem die geöffnete Ressource gehört. Übergeordnete Breadcrumbs verlinken auf Bestandsübersichten, die für den Operator lesbar sind. Die Zurück-Funktion des Browsers stellt die verweisende Seite mit ihrem ursprünglichen Workspace und Filter wieder her.

Die Anwendungshülle füllt den verfügbaren Viewport aus. Kopfzeile, Navigation und Statusleiste bleiben innerhalb des Fensters, während reguläre Seiten im Hauptbereich scrollen. SSH-Bereiche und die Topologie-Ansicht steuern ihr internes Scrollen selbst. Die Statusleiste blendet auf schmalen Bildschirmen schrittweise sekundäre Details aus, behält jedoch den Verbindungs- und Anwendungsstatus bei. Prism-Theme-Tokens liefern die Farben für Terminal-Hintergrund, Text, Cursor und Auswahl.


### Rückmeldung bei Operationen {#feedback-for-operations}

Von Benutzern ausgelöste Vorgänge reagieren sofort an der Stelle der Aktion. Der gemeinsame `OperationStatus` der Console zeigt den Operationsnamen, den relevanten Kontext und die verstrichene Wartezeit an; MUI-Ladeschaltflächen verhindern mehrfache Übermittlungen. Nach zehn Sekunden weist der Status ausdrücklich darauf hin, dass noch auf eine Bestätigung gewartet wird. Dies sind Warteindikatoren und keine Fortschrittsschätzungen. Screenreader erhalten den Operationsstatus, ohne dass jede Sekunde eine Sprachausgabe erfolgt; Präferenzen für reduzierte Bewegung werden berücksichtigt.

Dieses Feedback kommt beim Verbinden und Schließen von SSH-Sitzungen, beim Öffnen und Speichern von Dateien, bei Übertragungssteuerungen, Konto- und Rollenänderungen, Stack-Importen, beim Lesen/Planen/Ändern von Topologien, beim Speichern von Automatisierungsdefinitionen, bei der Release-Bereinigung sowie bei der manuellen Node-Aktualisierung zum Einsatz. Fehler verbleiben in dem Dialog oder Workspace, in dem die Operation angefordert wurde. Mutationen werden nicht automatisch wiederholt. Ein Request-Timeout darf nicht als Beleg dafür dargestellt werden, dass die entfernte Operation fehlgeschlagen ist oder abgebrochen wurde.

Während einer Hintergrundaktualisierung kann die aktuell autorisierte Ansicht den letzten erfolgreichen Wert beibehalten. Eine explizite Aktualisierung zeigt einen eigenen Wartezustand an. Übertragungen behalten den Byte- und Dateifortschritt des Daemons bei; ein Upload, der auf die Veröffentlichung wartet, gilt nicht allein deshalb als abgeschlossen, weil alle Bytes übertragen wurden.

Das Designprinzip für jede neue Aktion ist dasselbe: sofortige Rückmeldung, ein wahrheitsgemäßer Wartezustand, ein bestätigtes Ergebnis oder ein umsetzbarer Fehler sowie Details auf Abruf. Platzieren Sie das primäre Feedback direkt neben dem auslösenden Steuerelement und vermeiden Sie doppelte Banner und Dialoge. Ein unbekannter Abschluss ist ein eigenständiger Zustand – niemals ein Erfolg oder ein erfundener Prozentwert. Tastaturfokus und barrierefreie Statusansagen sind Teil der Aktion und kein zusätzlicher Interaktionsmodus.

CLI und Agents müssen dieselben Ergebniskategorien und Diagnose-IDs erhalten wie die Console. Im HTTP-RPC unterscheiden stabile numerische Fehlercodes zwischen verweigertem Zugriff (403), verlorener Identität (401), Konflikten (409) und nicht verfügbarer Autorität (503). Weder ein Lade-Spinner noch eine englische Fehlermeldung stellt einen verlässlichen Vertrag für Automatisierungen dar.

### Ein erweitertes Protokollereignis lesen {#reading-an-expanded-log-event}

Ein erweitertes Ereignis setzt die ausgewählte Zeile auf einer einzigen Fläche fort, mit einem schmalen Level-Akzent und ausgerichteten Kontextfeldern, die durch dünne Trennlinien voneinander abgegrenzt sind. Mehrzeilige Meldungen behalten Zeilenumbrüche bei, und lange Tokens werden innerhalb des Viewports umgebrochen. In schmalen Fenstern rückt die Meldung unter Zeitstempel, Anwendung und Level, und Metadatenfelder werden untereinander gestapelt.

Mit **Enter** oder der **Leertaste** auf der Zeile wird diese erweitert. **Escape** klappt das Ereignis wieder ein und setzt den Fokus zurück auf das Ausklappelement. Anwendungsfelder, Ereignis- und Erfassungszeiten, Quell-Stream, Trace und Labels bleiben lesbar, ohne dass eine JSON-Karte geöffnet werden muss. **Rohereignis** zeigt den vollständigen Originaldatensatz einschließlich Erfassungssequenz und Empfangsmetadaten an. **JSON kopieren** kopiert diesen Datensatz und meldet Fehler bei der Zwischenablage mit einem auswählbaren Text-Fallback.

### Tabellen, Filter und Overlays {#tables-filters-and-overlays}

Die gemeinsamen Prism-Komponenten `Table` und `AdminDataTable` begrenzen horizontales Scrollen auf den `TableViewport`. Fokussieren Sie einen benannten Tabellenbereich, um mit der Tastatur zu scrollen; Zeilen mit `onRowClick` reagieren ebenfalls auf Enter und Leertaste, ohne verschachtelte Links oder Schaltflächen abzufangen. Die Paginierung bleibt außerhalb der scrollenden Zeilen und ordnet sich neu an, wenn ihr Container schmal ist. `maxHeight` begrenzt die Zeilen, nicht die Paginierung. Die Console gibt breiten betrieblichen Tabellen eine lesbare Mindestbreite, anstatt ihre Spalten in das Fenster zu zwängen.

Das Audit ist ein ausschließlich für Administratoren zugänglicher Verlauf von Control-Plane-Aktionen über alle Projekte hinweg; die Workspace-Auswahl schränkt ihn nicht ein. Ressourcen-, Aktions- und Akteursfilter sind explizit angegeben. Jede Zeile zeigt einen kompakten Zeitstempel, die Aktion, das Ergebnis und den Akteur. Erweitern Sie eine Zeile per Klick, Enter oder Leertaste, um die genaue Zeit, die Ressource, den Ursprung und strukturierte Details über denselben Feld-Renderer wie bei Anwendungsprotokollen zu lesen. Escape klappt die Details wieder ein. Lange Bezeichner werden innerhalb der Zeile umgebrochen.

Akteurs-Badges bewahren die Unterscheidung zwischen **Lokaler Client** (`omnitron-local`, CLI oder MCP, die über den privaten Unix-Socket zugelassen wurden), **System** (eine eigene Aktion des Daemons), **Service** (ein anderer Control-Plane-Principal) und **Benutzer** (ein Console-Konto). Die vollständige gespeicherte Identität bleibt in den Details verfügbar; ein Badge erfindet keinen Benutzernamen und führt keine unterschiedlichen Principals zusammen.

**Ältere laden** friert die sichtbare Seite ein und folgt der ID des letzten Eintrags. Der Server sortiert gleiche Zeitstempel nach der ID und vergleicht Zeitstempel direkt in PostgreSQL, sodass die geringere Zeitstempelpräzision von JavaScript keine Datensätze überspringen kann. **Fortsetzen** oder **Aktualisieren** kehrt zur neuesten Seite zurück. Ein gelöschter Cursor erfordert eine Aktualisierung; ein nicht verfügbarer Verlauf wird nicht als leeres, intaktes Protokoll dargestellt. Strukturierte Details sind größenbegrenzt, und Zugangsdaten werden sowohl beim Schreiben als auch beim Lesen geschwärzt – einschließlich verschachtelter Arrays aus älteren Datensätzen. Historische `[object]`-Platzhalter können keine Informationen wiederherstellen, die nie gespeichert wurden.

Die Zugriffsverwaltung nutzt ein kompaktes Konto-Aktionsmenü, eine einklappbare Rollenreferenz und eine zurücksetzbare Berechtigungssuche mit einem expliziten Zustand für fehlende Treffer. Berechtigungen stammen weiterhin vom Daemon; die visuelle Neuanordnung ändert keine Richtlinien.

Formulare und Menüs erben die MUI-Überschreibungen von Prism. Dialoge füllen kleine Viewports mithilfe von `100dvh`; ihr Inhalt scrollt, während die Aktionsschaltflächen erreichbar bleiben. Lange Menübeschriftungen werden umgebrochen, Formularpaare stapeln sich in kleinen Fenstern, und sekundäre Kontoaktionen geben beim Schließen den Tastaturfokus an ihren Auslöser zurück. Öffnen Sie einen Bestätigungsdialog, um eine Operation zu überprüfen; das bloße Öffnen eines Menüs oder Formulars führt sie noch nicht aus.

Die Workspace-Auswahl verwendet dasselbe MUI-Menü und dieselben Prism-Abstände wie Zeilenaktionen, Select-Steuerelemente und Kontextmenüs. Menügruppen haben symmetrische Trennlinienabstände, und das Menü scrollt innerhalb des Viewports als ein einziger Tastaturbereich. Die Pfeiltasten bewegen den Fokus zwischen den Einträgen; Pos1/Ende springen an den Anfang bzw. das Ende. **Projekt hinzufügen** öffnet das vorhandene Registrierungsformular und wird nur mit `OmnitronProject.addProject` angeboten; das Öffnen des Formulars registriert noch nichts.

Führen Sie alle Console-Tests mit `pnpm --dir apps/omnitron/webapp test` aus. Dieser Befehl umfasst sowohl `test/webapp` als auch direkt zugeordnete Tests in `webapp/src` mit denselben Aliasen wie die Paket-Testsuite, einschließlich realer Verbindungspunkte von Topologie-Nodes.

Die Console übergibt das gemeinsame `omnitronTheme` von Prism an `PrismProvider`. Das Theme stellt die hellen und dunklen Oberflächen, die Komponentengeometrie sowie die Interaktionszustände bereit.

## Automatisierungs-Workspace {#automation-workspace}

Administratoren nutzen **Pipelines**, um Task-Abhängigkeiten zu bearbeiten, Ausführungsziele auszuwählen und vor dem Start eines Laufs die exakte Definition zu überprüfen. Öffnen Sie einen aufgezeichneten Lauf, um dessen Schritte und Ausgaben zu inspizieren. [Pipeline-Ausführung und -Wiederherstellung](./automation.md)

**Flows** verbindet Quellen, Entscheidungen und Ausgaben. Ein Administrator kann ein Beispielereignis testen und die vorgeschlagene Auswirkung prüfen, bevor der Graph im ausgewählten Workspace aktiviert wird. [Ereignis-Flow erstellen](./flows.md)

**Agent Studio** verbindet einen Operator über lokale Abonnement-Konnektoren mit einem Team. Im System-Workspace kann ein Interview einen Projekt-Starter empfehlen. In einem Projekt-Workspace gehört die Konversation zu diesem Projekt und kann auf einen einzelnen Stack beschränkt werden. Entwürfe, Anhänge und ausstehende Sendevorgänge bleiben auf ihre ursprüngliche Konversation isoliert, und doppelte Abfrage-Ziel-IDs werden abgelehnt. Der Operator prüft den Vorschlag. Dateierstellung und Deployment nutzen die Berechtigungen und den Prüfprozess der jeweiligen Services. [Agent Studio ausprobieren](./studio.md#try-agent-studio)

## Watch-Konfiguration {#watch-configuration}

Beim erneuten Aktivieren von Watch wird die zuletzt vom Daemon akzeptierte Boot- oder Reload-Konfiguration verwendet, einschließlich einer Konfiguration, die aus einem registrierten Projekt ausgewählt wurde. Es wird keine unzusammenhängende Konfiguration aus dem Arbeitsverzeichnis des Aufrufers neu ermittelt. Build-Watcher für registrierte Anwendungen erscheinen im selben Watch-Status wie klassische Datei-Watcher.

Das Einlesen von Definitionen, initiale Builds und Watch-Rebuilds lösen Compiler-Quelllabels und Diagnosen relativ zum Quelleinstiegspunkt auf. Sie hängen nicht vom Arbeitsverzeichnis des Controller-Prozesses ab. Der Quellcode von Workspace-Paketen wird unter derselben Auflösungsrichtlinie kompiliert; installierte Pakete behalten ihre Runtime-Abhängigkeitsidentität bei.


## Datei-Workspace {#file-workspace}

[Dateien](./files.md) bietet zwei unabhängige, in Tabs organisierte Node-Speicherorte, versionsgeprüfte Textbearbeitung und dauerhafte Node-übergreifende Kopiervorgänge. Prism-Tabs und Tabellen-Viewports teilen sich die Console-Hülle; CodeMirror wird erst geladen, wenn ein Dokument geöffnet wird. In schmalen Fenstern bleiben beide Bereiche hinter einem A/B-Umschalter erhalten. Der Standard-Export ist `/`, begrenzt durch Administratorberechtigungen und das OS-Konto des Daemons; die Node-Konfiguration kann Stammverzeichnisse einschränken, schreibgeschützt machen oder den Zugriff deaktivieren. Die Auswahl eines Verzeichnisses bietet explizite Modi für Archivdateien sowie Pack-and-Restore, wobei die Formate auf den ausgewählten Nodes geprüft werden. Der Übertragungsfortschritt unterscheidet zwischen Snapshots, Kodierung, Netzwerk-Bytes, Wiederherstellung und unvollständiger Veröffentlichung; bei Bereinigungsfehlern bleibt eine eigene Wiederholungsaktion verfügbar.


## Gemeinsame API-Verträge {#shared-api-contracts}

Console und CLI teilen sich die von `@omnitron-dev/omnitron/dto/services` exportierten Wire-Verträge zusammen mit isolierten internen Service-Startverträgen (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` in `shared/dto/internal-service.ts`). Backup-Abdeckung, Audit-Abfragen, Node-Zustand, Rollout-Fortschritt und Release-Build-Fortschritt sind in der gemeinsamen DTO-Schicht deklariert; die Daemon-Implementierungen verwenden dieselben Definitionen. Bestehende Service-Typexporte bleiben aus Kompatibilitätsgründen verfügbar. Die Typprüfung der Console lädt keine Daemon-, Datenbank-, Befehls-, Service- oder Runtime-Implementierungsmodule, und ein Compiler-Graph-Regressionstest verifiziert den gesamten aufgelösten Dateigraphen der Console mit demselben `@typescript/native`-Compiler, der auch von `build-console` aufgerufen wird.

## Console-Updates veröffentlichen {#publishing-console-updates}

In einem Source-Checkout führt `pnpm --filter @omnitron/console build` eine Typprüfung durch und baut vor der Veröffentlichung in ein temporäres Verzeichnis. `omnitron webapp build` verwendet denselben Pfad. Es lässt Vite niemals das Verzeichnis leeren, das nginx ausliefert.

Gehashte Assets werden aufgenommen, bevor das neue HTML atomar ersetzt wird, während das gemountete Verzeichnis an Ort und Stelle bleibt. Bestehende URLs können ihre Bytes nicht ändern. Der Publisher bewahrt mindestens drei Generationen und eine siebentägige Schonfrist auf; die Bereinigung entfernt nur Dateien, die im Veröffentlichungs-Ledger verzeichnet sind und deren Bytes unverändert sind. Unbeteiligte Dateien werden niemals gelöscht. Das Ledger und ein exklusives Writer-Lock liegen neben `dist`, außerhalb des Web-Roots. Ein abgebrochener Publisher hinterlässt ein Lock mit seiner PID zur Überprüfung; vergewissern Sie sich, dass der Prozess beendet ist, bevor Sie es entfernen.

Der Runtime-Freezer lehnt ein Paket ab, das ein `webapp`-Verzeichnis ohne `webapp/dist/index.html` enthält. Binden Sie die vollständig vorgebaute Console vor dem Einfrieren ein; ein bewusst Headless-Paket lässt `webapp` vollständig weg. Ändern Sie niemals eine versiegelte Runtime, um fehlende Assets hinzuzufügen: Bereiten Sie ein vollständiges Artefakt vor, verifizieren Sie es, aktivieren Sie es dann über den [Backend-Handoff](./backend-handoff.md)-Workflow und gleichen Sie den Console-Container mit `omnitron webapp start` ab.

Nur erfolgreiche Asset-Antworten werden gecacht: Inhaltsgehashte URLs sind unveränderlich; ungehashte Assets erfordern nach einer Stunde eine Revalidierung. Fehlgeschlagene Antworten, einschließlich fehlender Chunks (404), verwenden `Cache-Control: no-store`. Dies verhindert, dass eine vorübergehend fehlende Datei einen Browser nach der Wiederherstellung auf einer fehlgeschlagenen Route festhält. Browser, die solche Fehler aus älteren Versionen gecacht haben, erfordern möglicherweise ein erzwungenes Neuladen (Hard Reload).

Ein geöffneter Tab behält seinen geladenen Build bei. Die Console vergleicht ihre Build-ID mithilfe des [Prism-Update-Monitors](../frontend/prism/components.md#update-notices) mit der Version in `/console-version.json`. Zwei Hinweise bieten **Neu laden** aus unterschiedlichen Gründen an.

- **Console-Update verfügbar.** Der Server hat eine andere Build-ID gemeldet.
- **Diese Seite konnte nicht geladen werden.** Eine Ressource konnte nicht geladen werden. Prüfen Sie die Verbindung, bevor Sie davon ausgehen, dass ein neuer Build verfügbar ist.

Bei einer fehlgeschlagenen Route bleiben geöffnete Editoren und Terminals eingehängt. Speichern Sie Ihren Entwurf und prüfen Sie ausstehende Operationen, bevor Sie **Neu laden** wählen. Der Schutz vor ungesicherten Änderungen des Datei-Editors gilt auch für ein explizites Neuladen. Die Console aktualisiert die Seite nicht automatisch und wiederholt keinen Befehl.

Verwenden Sie im Omni-Quellverzeichnis `pnpm exec xec build-console --out-dir` mit einem neuen Zielverzeichnis, um einen Kandidaten zu prüfen, zu bundeln und zu stempeln. Um aus einem geprüften Checkout heraus zu veröffentlichen, führen Sie den folgenden Befehl aus. Er baut erneut und aktualisiert das `webapp/dist` dieses Checkouts.

```bash
pnpm exec xec build-console
```

Bewahren Sie den vorherigen geprüften Checkout, das Lock und die Assets für eine Wiederherstellung auf. Ein reines Console-Update startet weder den Daemon noch Anwendungen oder Experiment-Worker neu. Die Aktualisierung von Backend-Code bleibt ein separater [Daemon-Wartungsvorgang](./daemon.md#updating-a-source-runtime).

Die Console konfiguriert die von Prism verwendete Diagramm-Engine mit Linien-/Flächen- und Balken-Renderern, Legenden, Tastaturinteraktion, Werkzeugleiste, Exporten und Annotationen. Andere Prism-Konsumenten behalten ihre Standard-Engine bei. Fügen Sie bei Einführung eines neuen Diagrammtyps weitere Diagramm-Importe in `src/charts.ts` der Console hinzu. MUI/Emotion-Chunks bewahren die Initialisierungsreihenfolge der Quellen; testen Sie die gebaute App nach Änderungen an Chunking-Regeln im Browser und verlassen Sie sich nicht allein auf einen erfolgreichen Exit-Code des Bundlers.

Die Regressionssuite des Publishers umfasst unterbrochene HTML-Ersetzungen, Assets bereits geöffneter Tabs, Konflikte bei unveränderlichen URLs sowie begrenzte Aufbewahrung. Führen Sie sie mit `pnpm --filter @omnitron-dev/omnitron test:console-publication` aus.

### Historische Abdeckung in der Node-Diagnose {#historical-coverage-in-node-diagnostics}

Die Replikationsanzeige trennt eine gesunde aktuelle Warteschlange von der Abdeckung aus der Zeit vor Einführung dauerhafter Empfangsbestätigungen. Klappen Sie **Verlauf vor Empfangsbestätigungen · Abdeckung und Lücken** auf, um für jeden geprüften Quellbereich die geprüften/erwarteten Zeilen, vorhandenen und wiederhergestellten Datensätze, den Verifizierungszeitpunkt, die beibehaltene Präzision und den nicht verfügbaren früheren Verlauf einzusehen. Dies nutzt dieselben Nachweise wie `omnitron node check`; siehe das [Wiederherstellungsverfahren](./cluster.md#history-before-delivery-receipts).

Wenn eine geprüfte Wiederherstellung eine bekannte Lücke schließt, zeigt der ausklappbare Bereich deren Erläuterung, den Verifizierungszeitpunkt und eine separate Nachweisquelle an. Das ursprüngliche Audit bleibt verfügbar; eine erfolgreiche Anzeige der aktuellen Warteschlange löscht keine ungelöste Warnung.


### Live-Log-Tail und vollständiger Verlauf {#live-log-tail-and-complete-history}

Die Anwendungskarte startet mit bis zu 200 Log-Einträgen. Mit einem Cursor fragt der Live-Tail im Zwei-Sekunden-Intervall ein begrenztes Fenster von bis zu 50 passenden Ereignissen pro Abruf ab und hält bis zu 2.000 Zeilen im Browser vor. Ein ausgeschöpftes Fenster wird ausdrücklich markiert: Ein Laststoß (Burst) kann übersteigen, was der Tail anzeigt. Verwenden Sie einen historischen Zeitraum und Paginierung für den vollständigen gespeicherten Datenbankbestand, einschließlich verspätet eintreffender Ereignisse mit früheren Quell-Zeitstempeln. Die Erfassungs-/Journal- und Datenbank-Bestätigungsindikatoren beschreiben die dauerhafte Speicherung unabhängig von dieser begrenzten Anzeige. Ein gesunder Ingestions-Indikator bedeutet nicht, dass jede gespeicherte Zeile aktuell auf dem Bildschirm angezeigt wird.


### Releases und aktuelle Deployments {#releases-and-current-deployments}

Die Ansicht **Deployment-Status** unter Releases und Stack-Details kombiniert das bestehende Projektinventar mit der Deployment-Historie. Sie zeigt für jeden Stack die tatsächliche Anzahl laufender bzw. konfigurierter Anwendungen sowie die Erreichbarkeit der Nodes. Das zuletzt erfasste Deployment wird separat datiert und verlinkt. Die Anzahl der auf dem Controller gespeicherten Artefakte richtet sich nach dem ausgewählten Projektfilter. Das Bauen eines Artefakts startet keinen Stack. Administratorinnen und Administratoren können **Releases → Bereinigen** öffnen, um eine projektbezogene oder systemweite Bereinigung (unter Schutz aktiver Stack-Auswahlen) in der Vorschau zu prüfen und die Löschung mit dem geprüften SHA-256-`review`-Digest der Vorschau zu bestätigen. **Releases → Bauen** (`Project commit` und `Compare with`) sowie die Release-Vorbereitung des Issuers validieren vollständige klein geschriebene Git-OIDs (40-stelliges SHA-1 oder 64-stelliges SHA-256), verlangen übereinstimmende Git-Objektformate zwischen Projekt-Commit und Vergleichsbasis und halten Build- oder Deployment-Quittungen zurück, deren Schritte `remoteOutcome === 'unconfirmed'` melden.

**Verlauf: Test** ist eine neutrale historische Bezeichnung. **Git: kein Remote-Branch** beschreibt eine Beobachtung der Versionskontrolle zum Build-Zeitpunkt, kein lokales Deployment. Prozesse, die ihr aktuelles Release nicht attestieren, zeigen **Aktuelles Release nicht gemeldet**. Fehlgeschlagene Lesevorgänge und nicht erreichbare Nodes bleiben unbekannt. Inventar-Aktualisierungen verwenden den gemeinsamen Workspace-Store wieder; ein Projektwechsel verwirft verspätete Antworten des alten Workspace.

Verifizierte Startquittungen erscheinen getrennt von der Deployment-Historie, mit Abdeckung pro Node und konkreten Gründen für fehlende oder widersprüchliche Nachweise. **Installierte Dateien prüfen** startet einen expliziten schreibgeschützten Vergleich mit aufbewahrten Archiven. Die Aktion zeigt den Fortschritt an und hält ihr mit Zeitstempel versehenes Ergebnis getrennt von der Startidentität: Geänderte installierte Dateien, mehrdeutige Basis-Releases und nicht unterstützte Node-Backends werden nicht zu einem verifizierten laufenden Release. Übereinstimmende Einstiegspunkte werden als Teilprüfungen gekennzeichnet, nicht als vollständige Installationsintegrität.

`omnitron release status <project>` verwendet dasselbe Lesemodell; fügen Sie `--inspect-installed` für denselben On-Demand-Festplattenvergleich hinzu. Siehe [Releases und Verifizierung](./releases.md#understand-what-is-built-and-what-is-running) für die Nachweisgrenzen, das JSON-Format und Exit-Codes.

## Siehe auch {#see-also}

- [CLI](./cli.md) — dieselbe Bedienoberfläche im Terminal
- [Services-Referenz](./services-reference.md) — jeder RPC, den die
  Webapp konsumiert
- [Architektur](./architecture.md) — wo die Webapp angesiedelt ist
- [Prism](../frontend/prism/index.md) — stellt den von der Webapp
  verwendeten `@omnitron-dev/prism/netron`-RPC-Client sowie ausgewählte
  UI-Komponenten bereit (der Großteil der UI basiert auf MUI)
- [netron-browser](../frontend/netron/browser.md) — der zugrunde liegende
  Browser-RPC-Transport, auf dem der Netron-Client von Prism aufbaut
