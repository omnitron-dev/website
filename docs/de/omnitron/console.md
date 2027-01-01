---
sidebar_position: 11
id: "de/omnitron/console"
slug: "/de/docs/omnitron/console"
title: "Webkonsole"
description: "Finden Sie die richtige Anwendung, werten Sie Readiness und Metriken gemeinsam aus und vergleichen Sie eine Console-Ansicht mit einer schreibgeschützten CLI-Prüfung."
locale: "de"
canonicalId: "omnitron/console"
canonicalSha256: "cac1d7ae68945a92"
---

# Webkonsole {#web-console}

Console hilft Ihnen, zwei verschiedene Fragen zu beantworten. **Ist der Prozess online?**
Prüfen Sie seine Instanz und Generation. **Kann er Traffic verarbeiten?** Überprüfen Sie
die Readiness-Checks der Anwendung und deren jeweils letzte Beobachtung.

Führen Sie auf einer von Ihnen betriebenen Installation zuerst `omnitron webapp status` aus. Wenn
Console läuft, öffnen Sie die URL aus diesem Bericht und melden Sie sich an. Der Kurzbefehl
`omnitron webapp open` kann ebenfalls eine temporäre Console starten, falls sie gestoppt ist.
Verwenden Sie den Status-Befehl für eine schreibgeschützte Prüfung.

Dieser Leitfaden orientiert sich an der [Console 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45/apps/omnitron/webapp).
Sie verwendet dieselben Netron-RPC-Services wie die CLI. Der ausgewählte Workspace
und Ihre Berechtigungen bestimmen, welche Daten und Aktionen verfügbar sind.

## Eine Warnung auswerten {#read-a-warning}

Die Screenshots verwenden Beispieldaten aus einem Preview-Build von Console.
Vergleichen Sie Stack, Readiness und Metriken. Wählen Sie ein Bild aus, um es in voller Größe zu öffnen.

<ConsoleGuide hydrate="visible" locale="de" />

1. Vergleichen Sie unter **Sample → staging → Overview** die Bereiche **Process** und **Health**
   für `search`. Alle sieben Anwendungen sind online. Eine meldet eine Warnung.
2. Öffnen Sie **search → Overview**. Vier von fünf Prüfungen sind erfolgreich. Die Index-Warteschlange
   meldet 42 wartende Dokumente, wobei das älteste vor 35 Sekunden eingereiht wurde.
3. Öffnen Sie **Metrics**. Drei Anfragen haben seit dem Prozessstart einen 5xx-Status zurückgegeben.
   Die Latenz-Kachel deckt 60 Sekunden ab und die Diagramme zeigen fünf Minuten.
   Allein anhand dieses Gesamtwerts lassen sich die Fehler zeitlich nicht einordnen.
4. Verwenden Sie **View logs** in der Anwendungsübersicht, um das Zeitintervall
   rund um die Warnung zu untersuchen. Prüfen Sie, ob die Warteschlange
   abgearbeitet wird, bevor Sie einen Neustart in Betracht ziehen. Die Anzahl allein sagt nicht aus,
   ob die Indizierung ins Stocken geraten ist.

Für eine zweite Ansicht desselben Stacks verwenden Sie den
[schreibgeschützten Befehlsgenerator](./cli.md#inspect-one-stack) mit dem Projekt
`sample` und dem Stack `staging`. Falls einer der beiden Namen von Ihrem aktuellen
Ziel abweicht, wechseln Sie zuerst den Workspace.

### Welchen Start lese ich gerade? {#which-launch}

Lesen Sie in der lokalen Anwendungskarte **Runtime → Generation** zusammen mit dem
Controller-Handle und der Prozess-ID ab. Eine Anwendung kann ihren Namen über einen
Neustart hinweg behalten. Prüfen Sie diese drei Panels, bevor Sie eine Schlussfolgerung ziehen.

| Panel | Was der Messwert abdeckt | Nächste Schritte |
| --- | --- | --- |
| **Overview** | Prozesszustand und Readiness sind getrennt. Ein Bericht aus einer anderen Generation kann diesen Start nicht verifizieren. | Lesen Sie zuerst Warnungen und Fehler. Falls der Bericht abgelaufen oder die Aktualisierung fehlgeschlagen ist, prüfen Sie den Zeitstempel, bevor Sie sich auf frühere Ergebnisse verlassen. |
| **Logs** | Das Log-Tail folgt dem lokalen Anwendungs-Handle. Es kann mehrere Starts umfassen. | Vergleichen Sie die Zeitstempel mit dem Startzeitpunkt. Verwenden Sie **Pause**, um ein stabiles Zeitfenster zu lesen, und **Refresh logs** für einen einmaligen Abruf. |
| **Metrics** | Die Aggregation gilt für das lokale Handle. Die CPU- und Speicherhistorie erfordert eine separate Berechtigung. | Wählen Sie **History** und dann **Data** für die aktuellen, durchschnittlichen und Spitzenwerte. Ein Bindestrich bedeutet, dass kein aktueller Messwert vorliegt. Eine Null steht für eine gemessene Null. |

**View logs** verschiebt den Fokus auf den Tab „Logs“. Speichern Sie die Anwendungs-URL
mit `?tab=logs` oder `?tab=metrics` als Lesezeichen. Der Suchtext bleibt außerhalb der URL.
Beim Wechsel des Panels werden die Hintergrund-Lesevorgänge des vorherigen Panels gestoppt.

## Workspace- und Stack-Bereich {#workspace-and-stack-scope}

**Omnitron** zeigt den Controller und seine lokalen Prozesse. **Projects** öffnet die Registry. Wählen Sie ein Projekt aus, um mit dessen Stacks, Anwendungen und Deployments zu arbeiten. Seiten wie **Logs** und **Topology** sind in beiden Workspaces verfügbar und zeigen das entsprechende Inventar an.

Angenommen, die Projekte `reports` und `billing` betreiben beide eine Anwendung namens `api` in einem `dev`-Stack. Öffnen Sie in der System-**Overview** die Zeile `reports/dev/api`. Das Ziel ist `/projects/reports/apps/dev/api`. Die Kopfzeile kennzeichnet das Projekt, und **Applications** ist in der Seitenleiste aktiv. Bei vorhandenem Inventarzugriff öffnet das übergeordnete Breadcrumb-Element die Anwendungsliste. Ein geteilter Link, ein neuer Tab und ein Neuladen der Seite verweisen alle auf dieselbe Anwendung. Mit der Zurück-Schaltfläche des Browsers kehren Sie zu dem Workspace zurück, von dem Sie gekommen sind.

Wählen Sie **All stacks** für das vollständige Inventar eines Projekts. Wählen Sie einen Stack, um die Listen einzugrenzen, zum Beispiel `/projects/reports/apps?stack=dev`. Stack-Details haben eine eigene Adresse, etwa `/projects/reports/stacks/dev`. Ein Release gehört zu seinem Build-Projekt und kann Beobachtungen aus mehreren Stacks enthalten. Die Auswahl eines Stacks grenzt diese Beobachtungen ein und legt das anfängliche Deployment-Ziel fest.

Das Workspace-Badge zählt die Stacks des Projekts. Die Fußzeile fasst den aktuellen Bereich zusammen. Auf schmalen Bildschirmen zeigt die Kopfzeile nur den Stack-Namen an. Öffnen Sie das Auswahlmenü, um einen langen Namen vollständig zu lesen.

## Konsistente Platzierung von Aktionen {#consistent-action-placement}

Bei horizontalen Karten- und Zeilensteuerelementen befindet sich das Entfernen am vorderen Rand, mit zusätzlichem
Abstand vor den regulären Befehlen. Kartenfußzeilen halten diese regulären Befehle
am hinteren Rand zusammen, und Gruppen brechen auf schmalen Bildschirmen um. Steuerelemente, die nur aus einem Symbol bestehen,
geben ihre Aktion und Ressource für assistive Technologien an.

Überlaufmenüs verwenden die gemeinsame Komponente `RowActions`: reguläre Befehle zuerst,
destruktive Befehle zuletzt hinter einem Trenner. Die Tastaturnavigation folgt dieser
Reihenfolge und mit Escape kehren Sie zum Auslöser zurück. Bestätigungsdialoge platzieren Abbrechen
vor der expliziten destruktiven Bestätigung. Eine Neuanordnung von Steuerelementen hebt niemals
Rollenprüfungen, Eigentümerbeschränkungen, deaktivierte Zustände oder Bestätigungsschritte auf.

## Ein einheitliches Tastaturmodell {#one-keyboard-model}

Console verwendet drei Fokusebenen: **Console → Workspace-Bereich → Steuerelement**.
Der sichtbare Fokusring markiert das aktive Steuerelement; die Dateiauswahl ist unabhängig vom
Cursor. Die Befehlspalette nutzt dieselbe autorisierte Navigation wie die Seitenleiste.
Tastaturbefehle lösen die vorhandenen Aktionen aus und wahren Berechtigungsprüfungen,
Bestätigungsdialoge sowie deaktivierte Zustände.

| Bereich | Tasten | Aktion |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Verfügbare Seite oder Befehl suchen |
| Console | Ctrl/Cmd+/ | Tastaturübersicht öffnen |
| Bereiche | F6 / Shift+F6 | Vorwärts / rückwärts zwischen Navigation, Werkzeugen, Tabellen und Workspaces wechseln |
| Aktuelle Ansicht | `/`, R | Verfügbare Suche fokussieren; aktuelle Ansicht aktualisieren |
| Steuerelemente | Tab / Shift+Tab | Zwischen Steuerelementen wechseln; Pfeiltasten bedienen Tabs und Menüs |
| Tabellen | Up/Down, Home/End, Page Up/Down | Zeilen durchsuchen; Enter öffnet, Leertaste wählt aus, Escape kehrt zum Viewport zurück |
| Dateiliste | Tab / Shift+Tab | Ein Panel bei seiner Dateiliste betreten; zwischen A/B wechseln, auch auf schmalen Bildschirmen |
| Dateien | Escape | Zwischen der Dateiliste und ihren Steuerelementen wechseln |
| Dateiliste | Shift+Up/Down, Space, Ctrl/Cmd+A | Auswahl erweitern, Datei umschalten, geladene Einträge auswählen |
| Dateien | Enter, Left/Right, Alt+Left/Right | Öffnen, übergeordnetes/ausgewähltes Verzeichnis, Verzeichnisverlauf |
| Dateien | Ctrl/Cmd+L | Aktuellen Pfad bearbeiten |
| Dateien | F2, F4, F5, Delete | Umbenennen, öffnen/bearbeiten, in das andere Panel kopieren, in den Papierkorb verschieben |
| Logs | Home | Zu den neuesten angezeigten Logs springen |
| Topology | 0, 1 | Graph einpassen, lesbare Skalierung wiederherstellen |

Wenn Sie ein Dateipanel per Tab aus der Seitenleiste, mit F6 oder durch programmatischen Fokus betreten, landet der Fokus auf
dessen Dateiliste – genau wie beim Auswählen einer Zeile mit dem Mauszeiger. Tab wechselt dann zwischen A und B.
Escape wechselt in die Panel-Werkzeuge, wo die reguläre Tab-Navigation zur Verfügung steht; ein erneutes Escape
kehrt zur Liste zurück. Ein Klick auf ein Eingabefeld oder ein Auswahlmenü behält bewusst dessen
natives Verhalten bei. F6 bewegt den Fokus zwischen Workspace-Bereichen, ausgenommen verschachtelte Breadcrumbs.
Es verlässt außerdem die SSH-Eingabe; in einem Editor-Dialog durchläuft es die Tabs, Werkzeuge
und das Dokument dieses Dialogs, niemals jedoch Steuerelemente im Hintergrund. Deren übrige Tastenkürzel und Texteingaben bleiben in dieser Oberfläche;
Console fängt weder getippte Befehle noch komponierten Text (IME) oder bereits verarbeitete Tastenereignisse ab.
Dialoge setzen Hintergrundbefehle aus. Ein im Speicher gehaltener, ausgeblendeter Files- oder SSH-Workspace
kann keine Tastenkürzel für eine andere Seite ausführen.

Die Befehlspalette verwendet `CommandPalette` von Prism; gemeinsames Tabellen- und Suchverhalten
stammt von `TableViewport` und `SearchInput` von Prism. Neue Console-Bereiche sollten
diese Grundbausteine sowie `data-keyboard-region` für sinnvolle Bereiche verwenden. Vorhandene
Suchen-/Aktualisieren-Schaltflächen können `data-console-command` bereitstellen; spezialisierte Workspaces
registrieren Kontextaktionen mit `useConsoleActions`, die nur im sichtbaren Zustand aktiv sind.
Vermeiden Sie das Registrieren eines weiteren globalen keydown-Listeners. Teilen Sie den Callback jedes Befehls
mit seinem Zeiger-Steuerelement und prüfen Sie Berechtigungen an der RPC-Grenze erneut.

## Abhängigkeitsnachweise in der Topologie {#dependency-evidence-in-topology}

Die Topologie kombiniert gemessene Prozess-/Container-Status mit konfigurierten Beziehungen.
`OmnitronProject.getTopology` verwendet dieselben Anwendungsdefinitionen, denselben Infrastructure-Resolver,
dieselbe Umgebungsvariablen-Rangfolge und dieselben Stack-Vault-Referenzen wie der Launch-Builder.
Schreibgeschützte Diagnosen nutzen erfasste Bootstrap-Metadaten und Konfigurationsdateien;
sie importieren niemals Anwendungs-Bootstraps und kompilieren keinen Anwendungsquellcode. Metadaten
bleiben über Backend-Übergaben hinweg erhalten. Wenn keine erfasste Deklaration vorliegt,
werden Datei-/Umgebungsabhängigkeiten dennoch angezeigt und die Abdeckung als unvollständig markiert.
Es werden Datenbank-, Redis-, S3- und deklarierte Service-Endpunkte sowie `dependsOn` extrahiert.
Eine separate Graph-Konfiguration ist nicht erforderlich. Gemeinsam genutzte Services erhalten Verknüpfungen von
jedem Consumer; externe Endpunkte sind separate Knoten mit dem Status **configured / unknown**,
bis unabhängige Runtime-Nachweise vorliegen.
Ein lokaler Loopback-Endpunkt kann einem gemeinsam genutzten Container in einem anderen Projekt auf demselben
Daemon zugeordnet werden, wenn sein Service und der veröffentlichte Port genau einen Provider eindeutig identifizieren.
Entfernte Loopback-Adressen verbleiben auf ihrem physischen Knoten; mehrdeutige Treffer bleiben
konfigurierte Endpunkte. Die Systemansicht beschränkt anwendungsspezifische Abdeckungswarnungen auf
die von ihr angezeigten Anwendungen, während Projektansichten ihre Stack-Abdeckung beibehalten.

Wählen Sie einen Knoten aus und öffnen Sie **Connections**, um Provider, Consumer und die
Konfigurationsschlüssel zu prüfen, die jede Beziehung herstellen. Pfeile zeigen vom Consumer zum
Provider; Eigentumsverknüpfungen tragen die Beschriftung **Provisioned for**. Gestrichelte Abhängigkeitsverknüpfungen beschreiben
die Konfiguration, keinen gemessenen Traffic. Userinfo, URL-Pfade, Query-Parameter, Hashes
und Zugangsdaten gelangen niemals in diese Topologie-Antwort. Fehlende Definitionen oder
nicht verfügbare Backend-Unterstützung erzeugen eine Meldung über unvollständige Daten statt eines
scheinbar vollständigen leeren Graphen.

Der System-Workspace kombiniert die Anwendungen und Container dieses Daemons mit entfernten
Stack-Beobachtungen über Projekte hinweg; ein Projekt-Workspace grenzt dieses Inventar ein. Dies ist kein Paket-Trace: beliebige
Verbindungen, die ausschließlich im Anwendungscode hergestellt werden, werden nicht abgeleitet, und die aktuelle
Konfiguration kann von einem noch nicht neu gestarteten Prozess abweichen. Ein grüner
Container bestätigt seinen gemeldeten Health-Status, nicht jedoch die Verbindung jedes einzelnen Consumers zu ihm.

Die CLI liefert dieselben Nachweise:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Consumer-/Provider-Spuren lassen Platz für Verknüpfungen und brechen auf schmalen Bildschirmen auf eine Spalte um.
Das Auswählen eines Knotens hebt seine Verbindungen hervor; der Inspector bietet zudem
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
| Diagramme | Prism `Chart` / `useChart` (lazy-loaded ApexCharts) |
| Graphen | `@xyflow/react` v13 (Topologie, Abhängigkeitsgraphen) |
| State | `zustand`-Stores in `src/stores/` |
| Code-Splitting | Seitenweises `React.lazy()`; xterm wird mit SSH geladen; Prism-Komponenten verwenden explizite Subpfade |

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
  - `pages/` — Lazy-geladene Console-Bereiche
  - `components/` — gemeinsam genutzte UI-Bausteine
  - `hooks/` — eigene React-Hooks
  - `netron/` — Netron-Client und typisierte Daemon-Service-Bindings
  - `auth/` — Sitzung, effektive Berechtigungen und Seitenzugriff
  - `stores/` — Zustand-State-Stores
  - `assets/` — Symbole
  - `utils/`
  - `stubs/` — fs/path-Stubs für von Prism eingebundene Node-Builtins
:::

## Routenübersicht {#route-map}

Die Seitenleiste und die Befehlspalette verwenden dieselben Ziele, Berechtigungen und fünf
Aufgabengruppen (**Arbeitsbereich**, **Auslieferung**, **Observability**, **Infrastruktur**
und **Administration**). Die Kopfzeile bietet einen beschrifteten **Befehle**-Auslöser
(`Ctrl/Cmd+K`) sowie ein **Konto**-Menü mit Ihrem Benutzernamen und Ihrer Rolle, expliziten
Design-Optionen (**Hell**, **Dunkel**, **Systemdesign verwenden**), **Tastenkombinationen**
und **Abmelden**. Der Daemon prüft jeden Lesezugriff und jede Aktion, sobald die Console sie aufruft.
Nach der Anmeldung öffnen Sie eine Ressource über ihren Arbeitsbereich und ihren öffentlichen Namen.
Ungültige oder nicht autorisierte Adressen zeigen einen Hinweis auf die Nichtverfügbarkeit mit einem
direkten Link zur ersten zugänglichen Startseite an, ohne abgelehnte Abfragen erneut auszuführen;
gespeicherte Lesezeichen prüfen Berechtigungen und vorhandene Stacks vor der Navigation.

| Bereich | Abschnitte | Beispiel-URLs |
| --- | --- | --- |
| System | Projekte, Nodes, Backups, SSH-Arbeitsbereich, Dateien, Traces, Warnungen, Zugriff, Audit, System, Einstellungen und Owner-Wiederherstellung | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Anwendungen und Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Beide | Übersicht, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metriken, Topologie, Container und Dashboard Builder | `/` und `/projects/reports`, `/flows` und `/projects/reports/flows`, `/metrics` und `/projects/reports/metrics?stack=dev` |

Eine lokale Projektanwendung wird im Bereich **Anwendungen** ihres Projekts geöffnet. Ein Remote-Deployment öffnet den Stack, der es meldet. Ein eigenständiger Prozess gehört zum Controller und kann über die System-**Übersicht** inspiziert werden. Die Berechtigung eines Kontos zum Inspizieren eines Prozesses und seine Berechtigung zum Starten oder Stoppen werden getrennt geprüft.

## Seite für Seite {#page-by-page}

### Übersicht {#dashboard}

Wählen Sie ein Projekt und einen Stack aus, um die zugehörigen Anwendungen anzuzeigen, einschließlich derer, die auf einem
Remote-Node beobachtet wurden. Im System-Arbeitsbereich umfasst das Inventar die Prozesse dieses Daemons,
gruppiert nach registriertem Projekt in einklappbaren **Nach Projekt**-Zeilen (mit Angabe der Problemzahlen
und Online-Gesamtwerte pro Projekt sowie einer separaten Gruppe **Nicht zugewiesene Prozesse**) und einem
**Liste**-Umschalter zum direkten Vergleich aller Anwendungen anhand ihrer Ressourcennutzung. Bei der Rückkehr
von einer Anwendungsdetailseite werden Arbeitsbereich, Zeile, Suche/Filter, Ansichtsmodus
und eingeklappte Gruppen wiederhergestellt.
Die Zusammenfassung zählt Online-Anwendungen sowie laufende Stacks und summiert die für die Auswahl gemeldete CPU- und Resident-Memory-Nutzung.

Betrachten Sie **Prozess** und **Health** gemeinsam. Eine Anwendung kann online sein, während ihre
Health-Probe fehlschlägt. **Health unbekannt** bedeutet, dass dem Controller keine Beobachtung vorliegt.
Bestätigte Fehler und beeinträchtigte Anwendungen erscheinen zuerst. Verwenden Sie das Anwendungssuchfeld
(**Anwendungen filtern**, Escape leert das Feld unter Beibehaltung des Fokus)
zusammen mit **Erfordert Aufmerksamkeit**, um die Tabelle einzugrenzen. Gestoppte Anwendungen blenden
Platzhalter-Nullwerte für CPU, Arbeitsspeicher, Betriebszeit und Neustarts aus; **Ressourcenverteilung**
deckt ausschließlich Online-Anwendungen ab. Wenn die URL einen Stack auswählt, der im Projekt nicht mehr existiert,
zeigt die Übersicht eine Warnung mit **Alle Stacks anzeigen**. **Metriken**
ist auch direkt aus dem System-Arbeitsbereich verlinkt. Bei entsprechender Berechtigung öffnet ein
lokaler Name die betreffende Anwendung und ein Remote-Name den Stack, der sie gemeldet hat.

Klappen Sie **Ressourcenverteilung** auf, um die sechs höchsten CPU- oder Arbeitsspeicherwerte
in der Auswahl zu vergleichen. Ab Console 0.4.13 teilen sich Titel und Chevron einen gemeinsamen Umschalter. Tastaturnutzer können ihn mit Tab fokussieren und mit Enter oder der Leertaste umschalten. Die Skala richtet sich nach dem höchsten Messwert. Die CPU-Auslastung kann 100 % überschreiten, wenn
mehrere Kerne genutzt werden. Eine fehlgeschlagene Aktualisierung benennt die Quelle und behält die
zuletzt verfügbaren Messwerte bei. Vor dem ersten erfolgreichen Einlesen des Inventars zeigt die Console
den Fehler an und bietet **Erneut versuchen**. Das periodische Polling pausiert in einem ausgeblendeten Tab.

### App-Liste & -Details {#apps-list--detail}

Öffnen Sie **Anwendungen** in einem Projekt. Jede Zeile identifiziert ein Deployment sowie dessen Stack, Prozessstatus, beobachtete Health, Instanzen, PID, Betriebszeit, CPU und Arbeitsspeicher. Suchen Sie nach dem Anwendungs- oder Stack-Namen oder filtern Sie nach dem Prozessstatus. Durch Zurücksetzen dieser Filter wird das Inventar innerhalb des ausgewählten Stacks wiederhergestellt.

Für eine lokale Anwendung zeigt **Übersicht** die Prozessmesswerte, deklarierten Prozess-Pools, den Watch-Build-Status (**Watch aus**, **Watch unbestätigt**, Build-Versuch im Vergleich zur akzeptierten Generation sowie **Letztes hier beobachtetes fehlgeschlagenes Update** nach einer Wiederherstellung) und Health-Checks. **Logs** zeigt die Log-Einträge und Level-Filter, öffnet sich direkt für die ausgewählte Runtime und behält bei der Rückkehr Ihre vorherigen Listenfilter bei. **Metriken** lädt beim Öffnen die Historie. Operatoren mit den entsprechenden Berechtigungen können eine gestoppte Anwendung starten, eine laufende neu starten oder stoppen oder die Beobachtungen aktualisieren. Ein gemeinsamer In-Tab-Schutz für ausstehende Befehle erstreckt sich über **Anwendungen**, die Anwendungsdetails und **Topologie** (er hält eine In-Flight-Sperre pro Handle, sodass gleichzeitige Klicks auf einen Prozess keine doppelten Befehle auslösen können, und erfordert eine neue Start-Generation — nicht nur eine PID-Änderung — zur Bestätigung von **Neustart**); Fehler bleiben auf dieses Projekt, diesen Stack und dieses Handle beschränkt. Wenn ein Befehl das Zeitlimit überschreitet oder seine RPC-Bestätigung verliert, empfiehlt die Console, den Prozess vor einem erneuten Versuch zu prüfen, und aktualisiert das Inventar, statt einen Fehlschlag als sicher zu melden. Remote-Lifecycle-Aktionen gehören zum Ziel-Stack.

### Stacks {#stacks}

**Stacks** zeigt Karten für den aktuellen Bereich an, einschließlich Runtime-Status, Online-
und konfigurierten Anwendungen sowie der Node-Anzahl.

Öffnen Sie einen Stack, um seine Runtime zu inspizieren. Die Zusammenfassung zeigt die Bereitschaft, die Abdeckung
(einschließlich `X/Y nodes observed`, wenn das Anwendungsinventar unvollständig ist),
den Replikationszustand (wobei `Check replication on N node(s)` markiert wird, wenn ein Node
einen Schweregrad oder einen letzten Fehler meldet, selbst bei aktueller Warteschlange) sowie alle beobachteten
Fehler oder Probleme bei der Zustandserhaltung (`Not ready`). **Runtime** listet Anwendungen und
Infrastruktur zusammen mit einem Umschalter **Prozessdetails** auf, der die Spalten für PID, Betriebszeit
und Einzelinstanz eingeklappt hält, bis sie angefordert werden. **Releases & Verlauf**
lädt Startnachweise und aufgezeichnete Ergebnisse beim Öffnen verzögert (Lazy Loading) und fragt den Release-Status
nur ab, solange der Tab aktiv ist. **Konfiguration** zeigt die Deklaration und die Infrastruktur-Richtlinie.
Für Operatoren mit Berechtigung für Änderungen heißt dieser Tab **Konfiguration & Aktionen**.
Starten, Deployen und Stoppen nutzen die regulären Prüf- und Autorisierungspfade.

Ein Stack mit einem bestätigten signierten Stopp bietet Operatoren **Installierte Apps fortsetzen** an. Die Detailseite zeigt die Quittung jedes Ziels, bestätigte Anwendungen und den Fehlergrund. Nach einer teilweisen Wiederherstellung oder einer älteren Quittung öffnet **Neuen Stopp prüfen…** das Inventar für eine erneute Prüfung. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).

**Diagnose** auf einer Stack-Karte oder deren Detailseite öffnet einen On-Demand-Bereitschaftsbericht.
Sie ist vom Start getrennt: Sie provisioniert niemals Dienste, startet keine Apps,
führt keine Container-Health-Befehle aus und wendet keine Migrationen an. Die Fortschrittsanzeige
erscheint sofort; Ergebnisse enthalten einen Beobachtungszeitpunkt, einzelne Begründungen und
nächste Aktionen. **Erfordert Aufmerksamkeit** blendet verifizierte Prüfungen aus. Eine fehlgeschlagene Aktualisierung behält
den vorherigen Bericht bei und markiert ihn als veraltet.

Der Bericht unterscheidet zwischen **Verifiziert**, **Geplante Änderung**, **Blockiert** und
**Nicht verifiziert**. Ein fehlender PostgreSQL-Container kann eine geplante Erstellung sein;
ein Name, der einem anderen Stack gehört, oder ein belegter Port ist ein Blocker. Fehlende Images
erfordern einen Pull; fehlende benannte Volumes starten leer. Fehlende Bind Mounts blockieren
den Start, anstatt als nutzbares leeres Konfigurationsverzeichnis behandelt zu werden.

Die schreibgeschützte Diagnose verwendet gespeicherte Bootstrap-Deklarationen und die aktuelle statische App-Konfiguration.
Fehlende oder geänderte Deklarationen bleiben unverifiziert. Administratoren
können **Deklarationen aktualisieren…** verwenden, wodurch vertrauenswürdiger Projektcode explizit
in isolierten Prozessen importiert wird, und die Diagnose anschließend wiederholen. Dies ist eine
vom Anzeigen des Berichts unabhängige Berechtigung.

Die erste Implementierung prüft lokale Docker-Voraussetzungen. Bei Remote-Stacks
validiert sie Konfiguration und Platzierung, lässt die Voraussetzungen auf dem Zielhost jedoch explizit
unverifiziert; sie verwendet niemals das Docker dieser Workstation als Nachweis für
einen Remote-Node. Nutzen Sie die Node-Diagnose und `omnitron infra inspect project/stack`
für die ergänzenden RPC- und Host-Service-Nachweise. Datenbank-Zugangsdaten,
Schema, Migrationen und ein erfolgreicher Anwendungsstart liegen außerhalb dieser Prüfung.

Stack- und Anwendungsverhältnisse bedeuten **laufende / konfigurierte Stacks** bzw. **Online- /
konfigurierte Deployments**. Ein Projekt mit einem laufenden Remote-Stack
und einem gestoppten lokalen Stack zeigt `1/2 stacks`, und sechs in beiden
Stacks deklarierte Apps zeigen `6/12 apps`. Wird nur der lokale Stack ausgewählt, ergeben sich `0/1` und `0/6`.
Fußzeile und Dashboard lesen Stacks und Apps aus derselben Inventarantwort;
verspätete Antworten können die Zählwerte eines anderen Arbeitsbereichs nicht überschreiben. Fehlgeschlagene Beobachtungen
behalten ihre Zählwerte mit einer Veraltet-Markierung bei. Das Arbeitsbereichsmenü zeigt bei inaktiven Projekten die Gesamtanzahl konfigurierter
Stacks, statt einen unbeobachteten Status als live darzustellen.

Die Release-Karte eines lokalen Stacks kennzeichnet ihre dauerhafte Auswahl mit **Release für nächsten Start**. Öffnen Sie **Release deployen…**, um ein Release zu prüfen. **Release vorbereiten** verifiziert dessen Dateien vor einem
Wartungsfenster. Falls die Deklarationen des Kandidaten fehlen oder veraltet sind, kann ein
Administrator **Deklarationen aktualisieren…** für dieses Release und diesen Stack wählen.
Der Dialog prüft die Zulassung nach der Erfassung erneut. **Stack inspizieren** öffnet das
Ziel, wenn dessen aktuelle Prozesse gestoppt werden müssen.
Nach einem bestätigten Stopp startet **Deployen** den ausgewählten Code. **Working Tree verwenden…**
erscheint bei gestoppten lokalen Stacks, die Starts aus dem Quellcode zulassen. Es startet den Stack
aus seinem registrierten Verzeichnis und ändert die Auswahl für künftige Neustarts.

Aktivieren Sie unter **Stopp prüfen…** die Option **Infrastruktur behalten**, um nur die
Anwendungen zu stoppen. Die Bestätigung lautet dann **Anwendungen stoppen**, und das Inventar
kennzeichnet beibehaltene Ressourcen als **Behaltene Container**. Ist die Option deaktiviert,
entfernt **Stack stoppen** die aufgeführten **Zu entfernenden Container** nach dem Beenden der Anwendungen.
Ein Wechsel des Modus verwirft die vorherige Prüfung und holt einen neuen Digest ein; die Bestätigung
bleibt deaktiviert, solange die Ersatzprüfung lädt, unvollständig ist oder vom Controller nicht unterstützt wird.
Ein Betrachter (Viewer) kann dasselbe Inventar inspizieren, aber keinen der beiden Stopps ausführen.
Beibehaltene Container bleiben in der Runtime-Diagnose sichtbar, selbst wenn der Anwendungsstatus
**Gestoppt** lautet. Keiner der beiden Modi löscht das ausgewählte Release, und beide deaktivieren
die automatische Wiederaufnahme von Anwendungen bis zu einem expliziten Start.

Die ausgewählte ID ist eine Startabsicht. Die aktuelle Anwendungs-Health und etwaige Release-Nachweise
des Owners beschreiben die tatsächliche Ausführung. Ein Übertragungsdatensatz oder eine
ausgewählte ID allein können nicht belegen, dass jeder laufende Prozess dieses Release geladen hat.
Siehe [Einen lokalen Stack fixieren](./releases.md#pin-a-local-stack) für die CLI- und
Datenwiederherstellungsgrenzen.

### Logs {#logs}

Der globale Viewer umfasst lokale und replizierte Anwendungslogs. Wählen Sie ein
exaktes Anwendungs-Handle und optional einen registrierten Remote-Node aus.
Standardmäßig bleibt das Daemon-Log ausgewählt; mit **All Apps** entfernen Sie
diesen Anwendungsfilter.

**Nodes → Diagnostics → Running on this node → Logs** übernimmt sowohl die
Anwendung als auch den Registry-Node in `/logs?app=…&node=…`. Dies funktioniert
auch für Anwendungen, deren Produktionsprojekt nicht auf dem lokalen Rechner
registriert ist. Dieselbe Diagnose zeigt die Health-Bewertung und die einzelnen
Prüfungen jeder Anwendung getrennt von ihrem Prozessstatus an: Ein Online-Prozess
kann dennoch eine fehlerhafte Mail-Queue aufweisen.

Die Diagnose meldet RPC-Transport, Authentifizierung, Heartbeat-Aktualität und Retry-Timing getrennt vom Replikations-Backlog und den Bestätigungen (Acknowledgements). Lesefehler behalten ihre Ursache bei, anstatt als leere Warteschlange oder als ungeprüfter Node zu erscheinen. Historische Reparaturen zeigen getrennte Zähler für verifizierte und wiederhergestellte Einträge an; ein nicht lesbares Abgleichsjournal (Reconciliation Journal) bleibt eine Warnung. Dieselbe Auswertung steht über `omnitron node check <id>` zur Verfügung; siehe [Betriebsdiagnose](./diagnostics.md#rpc-connection-and-replication).

Die Diagnose trennt den Replikationskanal vom optionalen Telemetrie-Relay. Jeder
aktualisierte Node legt seine Relay-Beobachtung offen: Ein Controller kann einen
lokalen Datenbank-Aggregator melden; ein Worker meldet explizit **not applicable**
und verweist auf die dauerhafte Replikation. Ein fehlender Endpunkt bei einem
älteren Backend bleibt **unavailable**, ebenso wie Authentifizierungs- und
Verbindungsfehler. CLI und Console interpretieren denselben Vertrag; ein fehlender
Wert wird niemals zu einem erfundenen fehlerfreien Zustand oder einem Messwert
ohne Datenverlust umgedeutet.

Der Live-Modus fragt `OmnitronLogs.streamLogs` per Polling ab; Zeitbereiche und
ältere Seiten verwenden `queryLogs`. Beide wenden dieselben Node-, Anwendungs-,
Level- und Label-Filter an. Die Verlaufs-Paginierung friert sowohl die `from`- als
auch die `to`-Grenze ein und liest die Grenz-Zeile auf jeder Seite erneut;
verschiebt sich der Verlauf unter dem Cursor, fordert die Console Sie zum
Aktualisieren auf, anstatt Einträge zu überspringen oder zu duplizieren. Beim
Zurücksetzen der Filter bleiben die ausgewählten Projekt- und
Stack-URL-Parameter erhalten. Anwendungs-, Node- und Nachrichtensuche bleiben
sichtbar. **Filters** klappt Labels, Level, Zeitbereiche und den kopierbaren
CLI-Befehl aus; der Zähler zeigt aktive erweiterte Filtergruppen auch im
eingeklappten Zustand an. Das Einklappen dieses Bereichs setzt die Abfrage nicht
zurück. Auf schmalen Bildschirmen beanspruchen Nachrichten eine eigene Zeile und
lassen sich mit Eingabe, Leertaste oder per Zeigegerät erweitern –
einschließlich Einträgen ohne strukturierte Metadaten. Text- und
Schweregradfarben folgen dem aktiven hellen oder dunklen Theme.
Die Suche vergleicht literalen Nachrichtentext in gespeicherten Datensätzen. Der Level-Filter gleicht jedes ausgewählte Level in der Live- und der Verlaufsansicht exakt ab. Wählen Sie `unknown`, um Nachrichten zu finden, deren Quelle keinen erkennbaren Schweregrad geliefert hat. Für dieselbe Auswahl auf einem Remote-Node verwenden Sie `omnitron logs <app> --node <node> --level unknown`. Ein abgestufter CLI-Filter wie `--level warn` schließt auch höhere Schweregrade ein. Erweitern Sie eine Zeile, um den Quell-Node und strukturierte Metadaten einzusehen, und – sofern eine `traceId` vorhanden ist – direkt zu diesem verteilten Trace in **Traces** zu springen, ohne Ihre Log-Filter zu verlieren.

Die Kopierfunktion stellt `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
für den ausgewählten Anwendungs-/Node-Bereich bereit. Such-, Level- und
Zeitfilter sind in diesem Basisbefehl nicht enthalten; `--grep` in der CLI ist
ein regulärer Ausdruck. Verwenden Sie **Clear filters**, um aktive Log-Filter zu
leeren, ohne den ausgewählten Workspace zu verlieren.

Administratoren, deren Rolle `OmnitronTelemetry.previewReset` und
`OmnitronTelemetry.resetHistory` umfasst, sehen unter **Logs** außerdem
**Reset history**. Die Bestätigung verwendet den `ReviewDialog` von Prism mit
einer einzugebenden Bestätigungsphrase (`RESET LOGS` oder `RESET BOTH`) und
bietet **Check audit record** an, falls die Bestätigungsantwort verloren geht –
analog zu [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriken {#metrics}

**Metrics** nutzt Prism-Diagramme für CPU und residenten Arbeitsspeicher mit
Zeitfenstern von 5 Minuten, 15 Minuten und 1 Stunde. Die Buckets bilden jeweils
10-Sekunden-, 30-Sekunden- und 1-Minuten-Durchschnittswerte. Zeitbeschriftungen
verwenden die lokale Zeitzone des Browsers; Byte-Werte nutzen binäre Einheiten
(KiB, MiB, GiB). Die CPU-Auslastung ist nicht bei 100 % gedeckelt.

Im System-Workspace fassen die Karten die Prozesse des Controllers zusammen. In
einem Projekt zählen sie die Anwendungen in den ausgewählten Stacks und nutzen
dabei dasselbe Inventar wie **Applications**. Verläufe bewahren Metrik-,
Anwendungs- und meldende Node-Identität. Remote-Stack-Aliase werden aus
Stack-Deployments und der Node-Registry aufgelöst; ein gleichnamiger
Anwendungsname auf einer anderen Maschine wird nicht einbezogen.
Anwendungsgesamtsummen sind der Standard; Linien für Kindprozesse sind optional
zuschaltbar (Opt-in) und dürfen nicht zu den Gesamtwerten des Elternprozesses
addiert werden.

- Wählen Sie einen Reihen-Chip per Zeigegerät oder Tastatur aus, um ihn ein- oder auszublenden, und vergleichen Sie beschriftete CPU- und Speicherquellen direkt miteinander (einschließlich barrierefreier kompakter Messwerte auf mobilen Viewports).
- **Data** öffnet eine per Tastatur scrollbare Tabelle mit dem neuesten Wert,
  Mittelwert, Spitzenwert, der Anzahl der Messpunkte und dem Zeitpunkt des
  letzten Messpunkts. Mittelwert und Spitzenwert beziehen sich auf die
  zurückgegebenen Buckets, nicht auf rohe Extremwerte auf Ereignisebene.
- Fehlende Buckets unterbrechen die Linie. Ein leeres Zeitfenster und eine
  fehlgeschlagene Abfrage haben unterschiedliche Zustände; fehlgeschlagene
  Aktualisierungen behalten das vorherige Diagramm mit einer sichtbaren Warnung
  bei.
- **Live** steuert das 10-Sekunden-Polling. Eine manuelle Aktualisierung bleibt
  weiterhin verfügbar. Beim Ändern von Bereich oder Zeitfenster wird die
  jeweilige Auswahl einmalig geladen, selbst wenn Live pausiert ist.
- Die Log-Erfassung (Ingestion) ist ausdrücklich daemon-weit. Das optionale
  Panel **Log store** zeigt kumulative Zähler für alle Projekte unabhängig vom
  gewählten Zeitfenster. Der zugehörige Store-Scan läuft nur im ausgeklappten
  Zustand und automatisch höchstens einmal pro Minute.
- Administratoren mit `OmnitronTelemetry.previewReset` und
  `OmnitronTelemetry.resetHistory` können unter **Metrics** **Reset history**
  öffnen, um den Metrikverlauf des Controllers in der Vorschau zu prüfen und zu
  kürzen (`RESET METRICS` oder `RESET BOTH` im `ReviewDialog`), wobei
  **Check audit record** zur Verfügung steht, falls der Status der Antwort
  unbekannt ist.

Nutzen Sie den [Dashboard Builder](#dashboard-builder) in beiden Workspaces, um
Panels zusammenzustellen. **Metrics** und **Dashboard Builder** teilen sich
einen einzigen History-Reader, sodass eine Änderung des Zeitbereichs
Prozessinventar, Log-Zähler oder Speicherstatus nicht erneut abruft.

### Topologie {#topology}

Die Aktion **Workspace** öffnet den [Ziel-Editor](./topology.md): versionierte
Entwürfe, Platzierungsvalidierung, das Panel **Replica capacity** (mit
**Add replicas to draft**, wenn für den Stack `capacity` deklariert ist),
Verbindungsnachweise und geprüfte Übernahme. Übernommene Zielzustände sind von
der Deployment- und Neustart-Konfiguration getrennt; Runtime-Migrationen werden
vom Editor nicht ausgeführt.

`/topology` ist ein Deployment-Diagramm, das aus `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` und `OmnitronInfra.listContainers` erstellt
wird. Es zeigt die Maschinen, Anwendungen, provisionierten Dienste und das
Gateway des ausgewählten Stacks. Kanten stellen deklarierte
Dienst-Zugehörigkeiten bzw. -Abhängigkeiten dar, keinen beobachteten
Netzwerkverkehr. Ein unvollständiger Lesevorgang wird explizit gekennzeichnet.

Der Graph öffnet sich in einem gut lesbaren Maßstab (100 %, wenn eine Karte
hineinpasst), anstatt jedes Deployment in das Fenster zu quetschen. Kompakte
Prism-Karten zeigen Name, Zustand und wichtige Messwerte; Prozesslisten,
Image-Kennungen und die vollständige Konfiguration bleiben im Inspektor.
Abhängigkeitsgraphen verwenden Consumer-/Provider-Spuren mit einem
übersichtlichen Routing-Kanal; auf schmalen Bildschirmen werden sie einspaltig
dargestellt. Graphen ohne Abhängigkeitsnachweise verwenden ein kompaktes Raster.
Der Verbindungsinspektor (Connections) erläutert den Nachweis für jede
Verknüpfung.

Die Symbolleiste bietet Node-Suche, Graph- und Listenansichten, Zoom,
Platzierungssperre, Vollbild und Aktualisierung. **Fit graph** zeigt jeden Node
an. Klicken Sie auf den Prozentwert, um zu einem lesbaren Maßstab
zurückzukehren. Ziehen Sie die Zeichenfläche zum Verschieben, nutzen Sie die
Pinch-Geste zum Zoomen oder halten Sie Strg/Command beim Scrollen gedrückt.
Wenn die Zeichenfläche den Fokus hat, verschieben die Pfeiltasten den
Ausschnitt, `+` und `-` zoomen, `0` passt den Graphen ein und `1` stellt eine
lesbare Ansicht wieder her. Die Minimap besitzt einen Abstand um ihren Viewport
und erscheint, sobald die Zeichenfläche genügend Platz bietet – auch bei
geöffnetem Inspektor.

Ziehen Sie eine Karte, um sie neu zu positionieren. Eine fokussierte Karte
lässt sich mit den Pfeiltasten bewegen. Halten Sie die Umschalttaste gedrückt,
um sie weiter zu verschieben. **Lock node positions** verhindert versehentliches
Verschieben. Platzierungen bleiben in diesem Browser für das ausgewählte
Projekt und den ausgewählten Stack über Polling und Neuladen hinweg erhalten.
**Arrange nodes** löscht diese Platzierungen und stellt das responsive Layout
wieder her. Durch Suchen oder Auswählen eines Nodes wird dieser in einem
lesbaren Maßstab in den sichtbaren Bereich gebracht. Das Verschieben einer Karte
ändert ausschließlich deren Position in der Ansicht.

Deklarierte Verknüpfungen nutzen eindeutige Ports und werden um
dazwischenliegende Karten herumgeführt. Gemeinsame Abhängigkeiten verwenden
separate Bahnen. Verbindungen zwischen Karten in derselben Spalte nutzen den
freien Raum daneben. Breite Zeichenflächen ordnen Deployment-Gruppen
nebeneinander an. Schmale Bildschirme stellen eine Spalte dar. Wählen Sie einen
Node aus, um seine direkten Verknüpfungen hervorzuheben, oder wählen Sie
**Focus links**, um sie zu isolieren. Öffnen Sie **Connections** für die
erfassten Nachweise. Falls eine Karte eine Route blockiert, bleibt ihre
Beziehung in dieser Liste verfügbar.

Durch Auswählen eines Nodes öffnet sich auf breiten Fenstern ein Inspektor
neben dem Graphen und auf schmalen Fenstern ein modales Sheet. Prism-Tabs
bieten die verfügbare Übersicht, Verbindungen, Konfiguration, Metriken und
Logs. Der CPU-/Speicherverlauf für lokale Apps stammt vom Metrikdienst und
nicht aus Messwerten, die beim Öffnen des Drawers erfunden werden. Messwerte
werden per Polling aktualisiert; ein Wechsel des Bereichs hebt die bisherige
Auswahl auf. Eine unbekannte Host-Kapazität wird nicht als Anzeigeinstrument
(Gauge) gerendert. Lokale Lebenszyklus-Steuerungen folgen den Berechtigungen der
Console; Remote-Anwendungen werden weiterhin über ihren besitzenden Stack
verwaltet.

### Container {#containers}

`/containers` im Omnitron-Workspace zeigt das Docker-Inventar dieses
Controllers einschließlich Control-Plane- und nicht zugewiesener Container. In
einem Projekt zeigt **All stacks** lokale Container an, die diesem Projekt
gehören, und verlinkt auf dessen Remote-Stacks. Die Auswahl eines lokalen Stacks
grenzt die Tabelle auf dessen registrierte Eigentümer-Labels ein.
**Local total** zählt die Zeilen in diesem Bereich.

Die Auswahl eines Remote- oder Cluster-Stacks zeigt schreibgeschützte
Infrastruktur nach Node gruppiert an – mit denselben Beobachtungen wie auf der
Stack-Detailseite. Jede verfügbare Zeile zeigt den Dienst und den Container samt
gemeldeten Ports, Lebenszyklus, Health-Zustand und Einrichtung. Ein Node kann
ein leeres Inventar melden. Ein nicht verfügbares Inventar zeigt seine Abdeckung
und jeden gemeldeten Grund an. Klappen Sie **Configured services** auf, um
Deklarationen zu prüfen, deren Runtime-Zustand noch nicht beobachtet wurde.

Der direkte Aufruf lädt fehlende Stack-Standorte über den gemeinsamen
Projekt-Store. Unbekannte Standorte zeigen einen Ladezustand an;
fehlgeschlagene Lesevorgänge erläutern die Fehlerursache und bieten „Retry“
(Erneut versuchen) an. Die Seite behandelt nicht verfügbare Stack-Metadaten
niemals als Beweis dafür, dass keine Remote-Stacks existieren. Die Statusleiste
steuert die fortlaufende Aktualisierung, und gleichzeitige Leser teilen sich
eine einzige Anfrage.

Das Inventar zeigt den beobachteten Status, das Image, den Health-Zustand,
veröffentlichte Ports und den Geltungsbereich. **Not reported** bestätigt keinen
gesunden Zustand, und **Not ready** prüft die neueste native Container-Probe
(`probeIssue`) unabhängig vom aggregierten Docker-Health-Status. Öffnen Sie
**Check space**, um Host-Volume-Reserven, MinIO-Schreiblimits (mit Schutz vor
abgelaufenen Snapshots, damit veraltete Schätzungen nicht wiederverwendet werden
können) sowie aktive oder pausierte Storage-Batch-Reservierungen zu prüfen. Logs
lassen sich direkt aus einer Zeile heraus einsehen. Starten, Stoppen, Entfernen
und das Laden von Logs binden jede Mutation an die exakte Docker-ID des
geprüften Containers (`expectedContainerId`), zeigen den Fortschritt am
betroffenen Container an, gleichen unbestätigte Antworten über Aktualisierungen
hinweg ab und verhindern gleichzeitige Doppelaktionen, sodass ein veralteter
Klick nicht auf einen neu erstellten Container wirken kann. Nach einer
Lebenszyklus-Anfrage aktualisiert die Console das beobachtete Inventar, bevor
eine weitere Aktion freigegeben wird. Ein Timeout oder ein getrennter RPC
bedeutet, dass die Bestätigung nicht verfügbar ist: Der Vorgang könnte bereits
abgeschlossen sein. Die Console weist auf diese Unsicherheit hin und wiederholt
die Mutation niemals automatisch. Schlägt auch die Aktualisierung fehl, behält
die Tabelle das letzte Inventar zusammen mit einem separaten Lesefehler bei;
prüfen Sie vor einem erneuten Versuch den aktuellen Zustand. Andere Fehler
behalten ihren gemeldeten Grund bei. Lebenszyklus-Aktionen unterliegen weiterhin
Rollen und Eigentümerschaft. Ein Indikator **Read only** erläutert Cluster- oder
Plattform-Einschränkungen; fokussieren Sie ihn, um den Grund anzuzeigen.

### Deployments {#deployments}

Öffnen Sie **Deployments** im System-Workspace, um Transfers und protokollierte Starts projektübergreifend einzusehen. Wählen Sie ein Projekt oder einen Stack aus, um die Tabelle einzugrenzen. Ein protokollierter Stack mit bekanntem Eigentümer verlinkt auf den Stack des jeweiligen Projekts. Öffnen Sie **Stacks**, um den aktuellen Zustand zu prüfen, **Releases**, um einen Build auszuwählen, oder **Audit** für die vollständige Ereignishistorie.

Die Standardtabelle zeigt den jeweils letzten protokollierten Start pro Stack, einschließlich Quelle, Akteur und Release, sofern protokolliert. Sie belegt jedoch nicht, was aktuell ausgeführt wird. Die separate Legacy-App-Tabelle bewahrt ältere Einträge auf, deren angeforderte Versionsbezeichnungen und Erfolgsstatus kein Artefakt-Deployment begründet haben. Ihr alter Mutationspfad ist sowohl im RPC als auch in der Console deaktiviert; verwenden Sie für ein Deployment oder die Rückkehr zu einem vorherigen Release den Release-/Stack-Workflow.

Transferbeobachtungen folgen dem ausgewählten Projekt und Stack, einschließlich importierter Konfigurationen. Jede Zeile zeigt den Node, die App, die letzte Phase und die Diagnosemeldung. **Transfer details** gibt die Operations-ID, den Beobachtungszeitpunkt und eine etwaige Release-ID aus. Eine veraltete oder unterbrochene Beobachtung weist darauf hin, dass der Abschluss unbekannt ist. Ältere Controller können nicht zugeordnete Beobachtungen zurückgeben, für die eine separate aufklappbare Liste bereitsteht. Die Seite fragt nur die Ansichten ab, die für den aktuellen Benutzer zulässig sind. Die CLI stellt dieselben Beobachtungen über `omnitron stack progress` bereit.

### Alerts {#alerts}

Öffnen Sie **Alerts** in der globalen Navigation, um Alerts über alle Workspaces hinweg anzuzeigen. Wenn die Statusleiste eine Anzahl ausgelöster Alerts anzeigt, wählen Sie diese aus, um direkt zu **Active Alerts** unter `/alerts#firing` zu gelangen. Dies funktioniert auch aus einem Projekt-Workspace heraus. Der Link in der Statusleiste setzt die Berechtigung zum Lesen der Alert-Zusammenfassung, der aktiven Alerts und der Regeln voraus.

Desktop- und Tonbenachrichtigungen nutzen die Leseberechtigung für aktive Alerts. Der erste erfolgreiche Lesevorgang erfasst, welche Alerts bereits ausgelöst sind. Nachfolgende Alerts mit mindestens dem in **Settings** ausgewählten Schweregrad können Sie von jeder Seite aus benachrichtigen, einschließlich eines Hintergrund-Tabs. Das Entziehen des Zugriffs oder das Abmelden verwirft ausstehende Lesevorgänge. Eine neu autorisierte Sitzung beginnt mit ihrer eigenen Liste aktiver Alerts.

Die aktive Liste zeigt bis zu 100 der zuletzt ausgelösten Alerts mit Schweregrad, Meldung und Auslösezeitpunkt an. Ein bestätigter Alert bleibt in der Liste, bis er behoben ist. Wenn sich die Alerts vor dem Öffnen des Links erledigen, zeigt der Abschnitt an, dass keine aktiven Alerts vorliegen. Das Bestätigen eines Alerts und das Bearbeiten seiner Regel erfordern jeweils die entsprechende Berechtigung; Aktualisierungen und Löschungen von Regeln übergeben eine optimistische `expectedRevision`, sodass gleichzeitige Bearbeitungen sauber fehlschlagen, statt einander stillschweigend zu überschreiben.

Ein einheitlicher **Notifications**-Drawer (aufgebaut mit `NotificationCenter` von Prism) fasst Alert- und Flow-Benachrichtigungen in einem Feed zusammen und synchronisiert private Lesebestätigungen pro Konto über Tabs hinweg mittels `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` und dem Push-Ereignis `daemon.inbox_changed`. Prüfungsdialoge verwenden `ReviewDialog` von Prism, sodass Überschriften und Bestätigungsaktionen beim Scrollen durch lange Bestandslisten sichtbar bleiben.

### Pipelines {#pipelines}

Öffnen Sie **Pipelines**, um Definitionen zu bearbeiten, und **Runs**, um die Schritte eines protokollierten Laufs zu prüfen. Der ausgewählte Workspace filtert Definitionen nach ihren aktuellen Zielen und Läufe nach den bei der Aufnahme gespeicherten Zielen; Sie können Läufe direkt durchsuchen und den ursprünglichen Automatisierungsnamen jedes Laufs zusammen mit seinem Zielbereich einsehen. Eine Definition mit Zielen in mehreren Stacks erscheint in jedem passenden Workspace. Ein Legacy-Beleg mit lediglich einem Projekt erscheint unter **All stacks** für dieses Projekt. Bei einem unterbrochenen Lauf können Sie über **Inspect remote receipts** das Ziel überprüfen oder über **Continue remaining steps** die geprüften Arbeiten fortsetzen.

### Traces {#traces}

`/traces` ist der systemweite Viewer für verteilte Traces auf Basis von `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` und `OmnitronTraces.getServiceMap`. Das Navigieren über die `traceId` eines Logeintrags öffnet und lädt passende Traces direkt in einer einzigen Abfrage, wobei der Navigationskontext erhalten bleibt. Sowohl Listen- als auch Service-Map-RPCs laufen parallel über `Promise.allSettled` in einem 15-Sekunden-Abfrageintervall (mit manueller Aktualisierung über die Symbolleisten-Schaltfläche oder `R`), sodass ein Fehler in einem Endpunkt eine Warnung ausgibt, ohne die andere Ansicht zu leeren.

Filtern Sie die Liste aktueller Traces (bis zu 50 passende Traces, paginiert über `AdminDataTable`) nach **Service**, **Operation** und **Min duration (ms)** oder setzen Sie alle Filter mit einem Klick zurück. Durch Aufklappen einer Trace-Zeile öffnet sich die **SpanWaterfall**-Hierarchie, die für jeden Span den Service, die Operation, den relativen Zeitachsenbalken, die Dauer sowie den Status-Chip `ok` / `error` anzeigt. Neben der Liste tabelliert **Service Map** die Aufrufanzahl von Quelle zu Ziel, die durchschnittliche Latenz und den Fehlerprozentsatz (hervorgehoben, wenn die Fehlerrate 5 % übersteigt).

### Nodes {#nodes}

`/nodes` — Bestandsübersicht der Fleet-Nodes. Pro Node:
- Status, Hostname, Zeitstempel der letzten Sichtung.
- Uptime-Balken (90 Tage aus grünen/gelben/roten Segmenten — gestützt auf `getUptimeBar`).
- Der Zeitpunkt des zuletzt protokollierten Health-Checks aktualisiert sich zusammen mit dem Node-Status, unabhängig von der langsameren historischen Aggregation. Ein nicht verfügbarer Verlaufsabruf behält den letzten Nachweis bei und zeigt eine Warnung an.
- SSH-Konnektivitätstest.
- Aktionen pro Node: Drain, Entfernen, Bearbeiten.
- Das Bearbeiten von Host, SSH-Port, Benutzer oder Authentifizierungsmethode eines Nodes löscht alle eingegebenen Entwürfe für SSH-Zugangsdaten und blockiert **Save**, bis für das neue Ziel explizit ein aufgeführter Schlüssel oder ein Passwort ausgewählt wurde; erkannte Schlüssel werden niemals automatisch ausgewählt. Das Umbenennen eines Nodes behält die gespeicherten Zugangsdaten bei. Das Ersetzen eines verschlüsselten Schlüssels erfordert entweder eine neue Passphrase oder das explizite Aktivieren der Option zum Entfernen der gespeicherten Passphrase. Geht der Zugriff auf die Schlüsselerkennung verloren, werden nur die Felder für Schlüssel und Passphrase geleert.
- **Diagnose** meldet die Cluster-Beteiligung, fehlerhafte Node-Anwendungen (wobei veraltete Readiness-Checks ablaufen, anstatt alte Erfolge als aktuell darzustellen) sowie die von diesem Backend angekündigten Empfänger-Operationen; Filter für fehlerhafte Nodes behalten den Fokus bei der Untersuchung bereichsbezogener Diagnosen bei. Fehlende Beteiligungsnachweise eines älteren Daemons werden als unbekannt angezeigt.

Unter **Nodes → Managed backend updates** wählt ein Administrator den Build und die Server-Reihenfolge aus. **Stage from controller catalog** verteilt eine passende versiegelte Runtime auf jeden Server. Die Vorbereitung gibt sofort einen Link zurück und zeigt den Qualifizierungsfortschritt an. Prüfen Sie Kandidat, Eigentümer und Rollback-Ziel jedes Servers, bevor Sie **Apply reviewed plan** wählen. Betrachter können den Beleg erneut öffnen, um zu sehen, was abgeschlossen wurde und wo die Ausführung gestoppt ist. Siehe [Fleet-Übergabe](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) für Artefakt-Staging, CLI-Befehle und Wiederherstellung.

### Backups {#backups}

Öffnen Sie **Infrastructure → Backups** (`/backups`, Systembereich), um Backup-Abdeckung, Archiveinträge und Operationsbelege einzusehen, ohne Mutationen auszuführen. Die Seite erfordert mindestens eine der Berechtigungen `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` oder `OmnitronBackups.listOperations`. Sowohl **Backups** (`/backups?tab=archives|operations`) als auch **Settings** (`/settings?tab=sessions|security|notifications`) unterstützen als Lesezeichen speicherbare `?tab=`-URLs, den Vor-/Zurück-Verlauf des Browsers sowie ein berechtigungsbewusstes Fallback; **Settings** lädt aktive Sitzungen bei Bedarf. Jeder Tab lädt beim Öffnen unabhängig mit einer manuellen **Refresh**-Schaltfläche und blendet vorherige Zeilen aus, falls ein Lesevorgang fehlschlägt:

- **Coverage** (`getBackupStatus`): Warnungen zu Aufnahmepausen oder unbestätigten Operationen, konfigurierte Zeitpläne (nächster Lauf, Ergebnis des letzten Durchlaufs, Fehler, übersprungene und ausgeschlossene Zähler), geplante Ausschlüsse und Abdeckung pro Stack.
- **Archives** (`listBackups`): durchsuchbare Tabelle nach Ursprung, Datenbank, Bucket oder Archiv-ID mit UTC-Datum und Größe, die explizit auf ältere nicht protokollierte Ursprünge und den Umfang des Objektinhalts hinweist.
- **Operations** (`listOperations`): ausstehende und geprüfte Backup-/Restore-Belege, einschließlich Operations-IDs und Zuständen wie `Reviewed · outcome still unknown`.

Angezeigte Archiveinträge und Zeitplannamen stammen aus dem Controller-Index; sie überprüfen weder die Erreichbarkeit des Ziels noch belegen sie die Wiederherstellungsbereitschaft. Verwenden Sie [`omnitron backup`](./cli.md#backups) für Mutationen und betriebliche Wiederherstellung.

### Projekte {#projects}

`/projects` ist das systemweite Projektregister, das alle 15 Sekunden aktualisiert wird, solange der Tab sichtbar ist, und vom Workspace-Umschalter in der Kopfzeile gespiegelt wird. Durchsuchen Sie registrierte Projekte nach Namen oder Pfad; jede Karte zeigt den Anzeigenamen und den Register-Bezeichner des Projekts, die Anzahl aktiver im Vergleich zu insgesamt registrierten Stacks (unter Trennung primärer und importierter Konfigurationsquellen), den absoluten Verzeichnispfad, aktivierte Stacks und das Registrierungsalter; das Auswählen der Karte öffnet den Workspace dieses Projekts. Änderungen an der Registrierung schützen vor veralteten Prüfungen, wenn sich Projektmetadaten gleichzeitig ändern.

Verfügbare Aktionen richten sich nach den `OmnitronProject`-Berechtigungen:

- **Create project** (`reviewProjectCreation` und `createProject`) — erstellt das Grundgerüst für ein geprüftes Starterprojekt.
- **Add existing project** (`addProject`) — registriert ein vorhandenes Repository-Verzeichnis, das eine Omnitron-Konfiguration enthält (nach vorheriger Prüfung mit `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — bindet Stack-Konfigurationen aus Unterverzeichnissen in das ausgewählte Projekt ein.
- **Project settings** (`updateProject`) — aktualisiert den registrierten Repository-Pfad und listet angehängte Stack-Konfigurationen auf.
- **Remove registration** (`removeProject`) — hebt die Registrierung des Projekts auf, ohne Dateien oder beibehaltene Ressourcen auf dem Datenträger zu löschen, und zeigt Blockierungsgründe (einschließlich `runningStacks > 0`) an, wenn das Entfernen blockiert ist.

### System {#system}

Öffnen Sie `/system`, um den Host zu inspizieren, auf dem ein Daemon läuft. **Host** wählt den verbundenen Daemon oder einen registrierten Mesh-Node aus, sofern Ihre Rolle Remote-Lesevorgänge zulässt. Der ausgewählte Node und der Detail-Tab stehen in der URL. Jeder Messwert weist den meldenden Host, den Erfassungszeitpunkt und die Dauer aus. **Live** fragt alle fünf Sekunden ab, solange der Tab sichtbar ist. Pausieren Sie den Modus, um Werte zu vergleichen, oder verwenden Sie **Refresh system snapshot** für eine einzelne Erfassung.

In Omnitron 0.4.15 öffnet **Inspect storage** die Hardware-Messwerte, wenn der ausgewählte Host einen Fehler meldet. Auf dem Tab **Storage** bleiben Hardware-Zustand und Dateisystemkapazität unabhängig voneinander sichtbar. Sie können sehen, wie viele Mirror-Mitglieder synchron sind, selbst wenn ein Dateisystem noch über reichlich freien Speicherplatz verfügt. Siehe [Einen degradierten Mirror diagnostizieren](diagnostics.md#host-storage-health).

Der Controller fragt den ausgewählten Node über das authentifizierte Mesh nach dessen eigenem Snapshot. Beide Seiten müssen diesen Lesevorgang unterstützen. Wenn ein älterer Node die Mesh-Anmeldeinformationen ablehnt, nennt die Seite den Node und die zu prüfende Berechtigung. Ein Viewer kann einen Node auswählen. Die Node-Anmeldeinformationen können nur für den eigenen Host antworten.

CPU-Auslastung, reservierter Arbeitsspeicher, der am stärksten ausgelastete Mount und der Netzwerkdurchsatz teilen sich eine kompakte Zusammenfassung. **Overview** enthält Host- und Daemon-Uptime, Prozessspeicher, den gemeldeten Build sowie eine ausklappbare Auslastung pro Kern. **Storage** listet alle gemeldeten Mounts nach Auslastung mit ihren verfügbaren Bytes auf. **Network** führt die gemeldeten externen Schnittstellen mit beiden IP-Familien und der Verbindungsgeschwindigkeit auf. Bei aktualisierten Peers aggregiert die Rate aktive externe Schnittstellen, sobald Messwerte vorliegen. Ältere Peers melden ihren ursprünglichen Netzwerk-Erfassungsumfang.

Ein unvollständiger Snapshot benennt jeden fehlenden Collector sowie den Grund. Ein nicht erreichbarer Peer behält seine eigene letzte Beobachtung mit einer Warnung. Beim Wechseln des Hosts wird der vorherige Messwert gelöscht. Ein Snapshot, der älter als 15 Sekunden ist, wird als veraltet markiert. Eine Remote-Uhr, die mehr als 15 Sekunden vorgeht, wird gesondert gemeldet. CLI und Agents können denselben Snapshot mit `omnitron --json system --node <id>` abrufen.

### Dashboard-Builder {#dashboard-builder}

Öffnen Sie `/dashboard-builder`, wählen Sie ein Dashboard aus und klicken Sie anschließend auf **Edit layout**. Über **Add panel** können Sie Anwendungsanzahlen und Ressourcensummen, gespeicherte CPU- oder Speicherverläufe, Ausfälle und Neustarts, die Controller-Runtime oder auslösende Alarme auswählen. Legen Sie Titel, Breite und optional den exakten Anwendungsnamen fest. Ein Anwendungs-Panel folgt dem ausgewählten Projekt und Stack. Controller-Panels weisen ihren Geltungsbereich explizit aus.

Verwenden Sie die Optionen eines Panels, um es zu bearbeiten, nach vorne oder hinten zu verschieben (einschließlich direkter Tastaturverschiebung mit Konfliktschutz bei gleichzeitigen Layout-Änderungen) oder zu entfernen. Diese Aktionen funktionieren über die Tastatur. Auf schmalen Bildschirmen brechen Karten auf eine einzelne Spalte um. Die Aktion **Data** eines Diagramms öffnet die exakten zugrunde liegenden Messwerte. Verlaufsdiagramme verwenden gespeicherte Stichproben mit ihren ursprünglichen Zeitstempeln. Fehlende Stichproben hinterlassen Lücken. Eine nicht verfügbare Quelle oder eine fehlende Berechtigung wird auf dem betroffenen Panel angezeigt. Eine fehlgeschlagene Alarmanfrage kann nicht zu einer Zählung von null werden.

Wenn **Live** pausiert ist, liest die Auswahl einer anderen Datenquelle oder eines anderen Verlaufsfensters die Daten einmalig ein. **Refresh** fordert eine weitere Erfassung an.

**Dashboard options → Settings** ändert den Namen, das Aktualisierungsintervall und das Verlaufsfenster. **New dashboard** startet ein leeres Board. **Duplicate** erstellt ein unabhängiges Layout. **Export layout** und **Import layout** übertragen versioniertes JSON zwischen Browsern. Importe validieren das Layout und erstellen ein separates Dashboard. Layout-Änderungen werden in diesem Browser gespeichert. Falls der Speicher einen Schreibvorgang ablehnt, exportieren Sie das Sitzungslayout vor dem Schließen. Das Dokument enthält Panel-Definitionen und Filter. Messwerte und Berechtigungen stammen von der empfangenden Console.

### Einstellungen {#settings}

`/settings` nutzt vier Prism-Tabs für das angemeldete Konto und browserlokale
Benachrichtigungseinstellungen:

- **General** — zeigt das aktuelle Kontoprofil (Benutzername, Anzeigename,
  Rolle, Benutzer-ID) zusammen mit der Karte **Backend runtime** (`BackendRuntimeCard`).
- **Security** — Self-Service-Passwortänderung mit clientseitiger Validierung durch
  `consolePasswordError`, bevor `OmnitronAuth.changePassword` aufgerufen wird.
- **Sessions** — listet aktive Sitzungen aus `OmnitronAuth.getActiveSessions` auf,
  markiert die `current`-Sitzung, widerruft einzelne nicht-aktuelle Sitzungen über
  `OmnitronAuth.signOut` und bietet **Revoke All Others**, wenn mehr als eine
  weitere Sitzung aktiv ist.
- **Notifications** — browserlokale (`localStorage`) Umschalter für Desktop-Benachrichtigungen
  (fragt beim Aktivieren die Browser-Berechtigung `Notification` an), akustische
  Warnungen und den minimalen Schweregrad-Schwellenwert (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

Die Theme-Auswahl (**Light**, **Dark**, **Use system theme**) befindet sich im
**Account**-Menü der Kopfzeile und nicht in einem eigenen Einstellungs-Tab.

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
`omnitron_token` (über `SessionTokenStorage` von Prism) gespeichert. Bei der Abmeldung
wird es gelöscht und `OmnitronAuth.signOut({ sessionId })` aufgerufen. Die Methoden
`signIn`, `validateToken`, `validateSession`, `refreshSession` und `signOut` deklarieren anonymen Transportzugriff. Sitzungs-IDs bleiben Bearer-Anmeldeinformationen; eine authentifizierte Abmeldung prüft zusätzlich die Inhaberschaft.

## RBAC in der Benutzeroberfläche {#rbac-in-the-ui}

Die Web-App verwendet die drei menschlichen Rollen des Daemons (`viewer`, `operator`, `admin`) über `OmnitronAccess.describe()`. Die Antwort wird aus den aktiven RPC-Dekoratoren und Autorisierungsregeln erstellt. Es gibt keine unabhängig gepflegte Rollenmatrix im Browser.

| Bereich | Verhalten |
| --- | --- |
| Navigation und geschützte Seiten | Werden nur angezeigt, wenn die zugrunde liegende Lesemethode gewährt ist (`/audit` erfordert sowohl `OmnitronAudit.available` als auch `OmnitronAudit.list`; Projekt-`/pipelines` erfordert `OmnitronPipelines.listWorkspace`; `/backups` erfordert eine beliebige `OmnitronBackups`-Leseberechtigung) |
| Änderungssteuerelemente und Dialoge | Werden ausgeblendet, wenn die entsprechende RPC-Fähigkeit fehlt |
| Access | Zeigt die Methodenberechtigungen des aktuellen Kontos an; Administrator-Kontosteuerelemente erfordern eigene Berechtigungen |
| SSH-Arbeitsbereich | Nur für Administratoren, mit Live-Sitzungs- und Inhaberschaftsprüfungen bei jeder Operation |
| Settings | Aktuelle Konto-/Sitzungseinstellungen und Passwortänderungen |

`useAccess()` und `Can` nutzen typisierte `service.method`-Fähigkeiten; `AccessBoundary` verwendet den reinen Guard-Auth-Einstieg von Prism. Eine fehlende oder fehlgeschlagene Verifizierung gewährt keinerlei Rechte. Der Daemon setzt jede Anfrage unabhängig durch. Siehe [Console-Zugriff](./access.md) für Grenzen und Erweiterungspunkte.

## Echtzeit-Ereignisfluss {#real-time-event-flow}

Die Web-App nutzt `OmnitronEvents` für Live-Aktualisierungen:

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

Kanäle werden gegen `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` usw. — unbekannte Namen liefern `400 Bad Request`) validiert, und `unsubscribe()` akzeptiert keine Argumente, da es das Abonnement des aufrufenden Peers freigibt. Die Console nutzt zwei Transporte für eine Netron-API. Typisierte Aufrufe wie `OmnitronLogs.queryLogs` und `OmnitronNodes.getKernelRollout` verwenden den HTTP-Transport unter `/netron/` (wobei mehrdeutige Transportabbrüche mit `isLostRpcAcknowledgement` aus `@omnitron-dev/omnitron/dto/services` von bestätigten Fehlern unterschieden werden). Push-Ereignisse nutzen den WebSocket-Transport unter `/ws`. Der Browser authentifiziert seinen Netron-Peer und abonniert über `OmnitronEvents`.

Die Web-App abonniert über einen einzelnen `DaemonWsClient`
(`src/netron/ws-client.ts`), der den gemeinsamen Realtime-Store speist.
Die Statusleiste hält während der gesamten authentifizierten Console-Sitzung ein Abonnement aufrecht,
einschließlich des direkten Einstiegs in Access, Files oder Terminal. Seitenabonnements teilen sich
dieselbe Verbindung; das Verlassen einer Seite trennt die Statusleiste nicht.

**Live** bedeutet, dass sowohl die Authentifizierung als auch das Ereignisabonnement erfolgreich waren.
**Polling** bedeutet, dass Push nicht verfügbar ist und begrenztes Polling die Aktualisierungen liefert.
Das Freigeben des letzten Consumers setzt den Verbindungszustand sofort zurück; eine zuvor
verbundene Seite kann keinen veralteten Live-Indikator zurücklassen. Abmeldung und widerrufene
Sitzungen schließen ihre Abonnements. Diese Regeln gelten für jede autorisierte Rolle.

## Build- / Ausführungsmodi {#build--run-modes}

### Entwicklungsmodus {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Der RPC-Client verwendet eine relative `baseUrl`, sodass der Vite-Dev-Server
als Proxy zum Daemon fungiert (siehe `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (Daemon-HTTP) und `/ws` → der Netron-WebSocket-Transport
des Daemons auf `:9802`. Der Daemon muss bereits laufen (`omnitron up`).

Der Dev-Server läuft bewusst auf `9810`, außerhalb von `9800`–`9803`.
Früher forderte er `9802` an — den WebSocket-Port des Daemons — sodass er nicht
starten konnte, während der Daemon lief, mit dem er kommunizieren sollte,
und sein eigener `/ws`-Proxy auf sich selbst zurückverwies. Melden Sie sich mit demselben Konto an, das Sie auch für den
Produktions-Build verwenden — die Migration `001_initial_schema` legt beim ersten Daemon-Start einen einzelnen
`admin`-Benutzer mit dem Passwort `admin` an, und das
Passwort muss vor einer externen Freigabe über Settings → Security geändert werden. Der Console-Start fällt auf Loopback zurück, solange dieser Seed noch verwendet wird. Ein Master verweigert eine öffentliche TCP-/HTTP-/WebSocket-Registrierung, bis die Anmeldeinformationsprüfung bestätigt, dass der Seed nicht mehr akzeptiert wird; eine nicht verfügbare Prüfung verweigert die Veröffentlichung ebenfalls.

### Produktions-Build {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Das kompilierte Bundle landet in `webapp/dist/`. Es wird **nicht** direkt
vom Daemon ausgeliefert — `omnitron webapp start` startet einen
`omnitron-nginx`-Container, der `dist/` einbindet, es auf
`:9800` bereitstellt und `/netron/*` als Reverse-Proxy an den HTTP-Listener
des Daemons (`:9801`) sowie `/ws` an dessen WebSocket-Transport (`:9802`) weiterleitet.

Ein laufender nginx-Container kann dieses Verzeichnis direkt lesen. Für eine Validierung,
während die Console Datenverkehr bedient, verwenden Sie den [isolierten Build](#publishing-console-updates)
aus dem Stammverzeichnis des Omni-Repositorys. Das Ausgabeverzeichnis muss neu sein.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktivieren Sie Backend und Frontend gemeinsam, wenn eine Änderung RPC-Dienste hinzufügt.
`OmnitronAccess` und `OmnitronTerminal` werden beim Start des Masters registriert;
das bloße Kopieren von Browser-Assets kann sie nicht aktivieren. Planen Sie den Daemon-Neustart rund um
überwachte Workloads, verifizieren Sie die neuen Dienste über die CLI und tauschen Sie dann die
ausgelieferten Assets aus. Halten Sie das vorherige Frontend für ein Rollback bereit.

Erfassen Sie vor dem Neustart den Status jeder Anwendung sowie den Zustand der Kindprozesse,
nicht nur die aggregierte Online-Anzahl. Prüfen Sie, ob native ausführbare Dateien noch existieren,
ob der installierte Abhängigkeitsgraph die vorgesehene Titan-Instanz auflöst und
ob unveränderliche Runtime-Prüfungen bestehen. Langlebige Prozesse können gesund bleiben,
nachdem ihre Abhängigkeiten auf der Festplatte mit einem Neustart inkompatibel geworden sind.

Bewahren Sie das vorherige Backend, Frontend, die Konfiguration, einen konsistenten Datenbank-Snapshot,
Lockfiles und die tatsächlichen Abhängigkeitsartefakte auf. Eine Quellcode-Revision oder ein
Hash-Manifest allein kann eine nicht archivierte, über Development-Links eingebundene Runtime nicht rekonstruieren.
Ersetzen Sie nicht den alten Integritäts-Hash eines Experiments, um neue Abhängigkeiten zuzulassen;
registrieren Sie eine eigenständige Fortsetzung und behalten Sie die bisherigen Ergebnisse bei.

Überprüfen Sie nach der Aktivierung die effektiven Berechtigungen mit `omnitron access show`,
vergleichen Sie jeden zuvor laufenden Prozess mit der Ausgangsbasis und prüfen Sie neben dem
Prozessstatus auch den Anwendungszustand. Testen Sie Admin-, Operator- und Viewer-Ansichten,
den Sitzungswiderruf sowie eine unabhängig verifizierte SSH-Verbindung. Vergewissern Sie sich, dass
Trust-Änderungen und Terminal-Lebenszyklusereignisse im Audit erscheinen. Entfernen Sie temporäre
Testkonten und schließen Sie Test-Shells nach der Verifizierung.

### Web-App öffnen {#open-the-webapp}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron webapp build` | Kompiliert das Bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Startet den `omnitron-nginx`-Container für statische Auslieferung + Gateway (`-f`/`--force` erstellt ihn neu) |
| `omnitron webapp stop` | Stoppt und entfernt den nginx-Container |
| `omnitron webapp status` | Meldet, ob der Console-Container läuft / gesund ist |
| `omnitron webapp open` | Öffnet die laufende Web-App im Systembrowser (startet sie zuerst, falls gestoppt) |

Alle Console-Lebenszyklusbefehle unterstützen `--json` mit einem strukturierten Ergebnis ohne
Fortschrittsprosa. Ein fehlgeschlagener Folgeschritt nach erfolgreichem Start wird als
`outcome: "applied"` gemeldet, anstatt zu implizieren, dass die Console wieder gestoppt wurde.
Verwenden Sie `omnitron --json webapp status`, um den beobachteten Container-Zustand zu inspizieren;
siehe [CLI-Ausgabe und Lebenszyklus-Ergebnisse](./cli.md#webapp-console-ui).

## Projektumschalter {#project-switcher}

Die Kopfzeile zeigt den durch die aktuelle URL benannten Workspace an. Verwenden Sie das Workspace-Menü, um ein Projekt erneut aufzurufen. Wenn Sie einen Link zu einem anderen Projekt öffnen, gelangen Sie zum Eigentümer der Ressource, auch in einem neuen Tab. Mit der Zurück-Schaltfläche des Browsers kehren Sie zur vorherigen Adresse und deren Stack-Filter zurück.

## Leere und nicht verfügbare Daten {#empty--error-states}

Ein abgeschlossenes Inventar mit null Einträgen zeigt einen Leerzustand an. Ein initialer Lesefehler zeigt den entsprechenden Fehler sowie eine Aktion zum erneuten Versuch an. Wenn eine Aktualisierung nach einem früheren Erfolg fehlschlägt, kennzeichnen Seiten, die die letzte Beobachtung beibehalten, diese als veraltet. Eine Zugriffsverweigerung löscht geschützte Messwerte in der betroffenen Ansicht. Eine verspätete Antwort aus der vorherigen Ansicht kann diese nicht erneut befüllen. Prüfen Sie vor einem erneuten Versuch den aktuellen Workspace und die Berechtigung.

## Leistungsmerkmale {#performance-characteristics}

- **Code-Splitting** — jede Seite wird über `React.lazy` geladen.
- **HMR** — Vite + SWC; sofortige Aktualisierung in der Entwicklungsumgebung.
- **Polling + Push** — Seiten fragen den Daemon in einem Intervall ab, und der gemeinsame `zustand`-Realtime-Store wendet gepushte Ereignisse an; keine TanStack/React-Query-Cache-Schicht. `usePolledResource` und `usePollingEffect` binden das Polling in `useLayoutEffect` (und aktualisieren Callback-Refs erst nach abgeschlossenen Renders), sodass React `<Suspense>` Timer trennt und Hintergrund-Lesevorgänge pausiert, während eine Ansicht ausgesetzt oder ausgeblendet ist, und eingehängte Inventar-Reader während der Layout-Phase für Polls verfügbar bleiben.
- **WebSocket** für `OmnitronEvents`-Abonnenten — ein `DaemonWsClient`-Socket pro Tab.

## Eine neue Seite hinzufügen {#adding-a-new-page}

1. Legen Sie die Seite unter `src/pages/` ab und registrieren Sie ihre Lazy-Route in `src/routes/index.tsx`.
2. Deklarieren Sie den System- oder Projekt-Scope der Seite, die erforderlichen RPC-Berechtigungen und die Stack-Filter-Unterstützung in `src/routes/navigation.tsx`. Seitenleiste, Befehlspalette und Route-Guard lesen dieselbe Definition. Verwenden Sie für Links zu Ressourcen den gemeinsamen Workspace-URL-Builder.
3. Lesen Sie über den typisierten Netron-Dienst in `src/netron/client.ts`. Verwenden Sie das gemeinsame Inventar für Projektdaten und `usePolledResource` für unabhängig aktualisierte Messwerte wieder.
4. Testen Sie den direkten Einstieg, Workspace-Wechsel sowie die Rolle mit den geringsten Berechtigungen, die die Seite nutzen darf.

## Anti-Patterns {#anti-patterns}

- **Geheimnisse in `localStorage` speichern.** Verwenden Sie dort ausschließlich das Auth-Token; für eigentliche Geheimnisse ist `OmnitronSecrets` des Daemons der richtige Ort.
- **Polling statt Abonnement.** Wenn `OmnitronEvents` die Änderung bereits ausgibt, nutzen Sie dies — das erspart dem Daemon viele RPC-Roundtrips.
- **`AuthGuard` umgehen.** Jede geschützte Route sollte unter dem `<AuthGuard>`-Wrapper liegen; Ad-hoc-Authentifizierungsprüfungen pro Seite driften auseinander.
- **Den Daemon direkt mit `fetch` aufrufen.** Verwenden Sie die typisierten Service-Proxys aus `src/netron/client.ts` — sie übergeben das Bearer-Token und bieten Ihnen durchgängige Typen aus den Daemon-DTOs.

## SSH- und Rollenverwaltung {#ssh-and-role-administration}

Der [SSH-Workspace](./terminal.md) bietet unabhängige Terminal-Tabs, geteilte Ansichten, Suche, Einfügeprüfung sowie einen gemeinsamen CLI-/Backend-Lebenszyklus über Xec. Er wird per Lazy-Loading geladen und bleibt nach der ersten Verwendung bei Navigationen eingehängt.

[Zugriff](./access.md) zeigt jeder menschlichen Rolle die Richtlinie des laufenden Daemons an. Administratoren können Konten erstellen, Rollen ändern und Sitzungen widerrufen. Kontoänderungen und ihre Audit-Zeilen werden gemeinsam festgeschrieben; Abfragen des Kontoverzeichnisses geben niemals Passwort-Hashes oder Geheimnisse für den zweiten Faktor zurück.

## Kompakte Navigation und Scrollen {#compact-navigation-and-scrolling}

Console-Seiten verwenden einen einzigen Breadcrumb-Pfad zur Orientierung und Navigation. Eine ausgeblendete Überschrift der ersten Ebene und der Browser-Tab-Titel behalten den Seitennamen für Barrierefreiheit bei. Übergeordnete Breadcrumbs verwenden Client-seitiges Routing, sodass beim Navigieren zwischen Bereichen eingehängte Workspaces und deren SSH-Sitzungen erhalten bleiben. Seitenaktionen bleiben neben dem Pfad; Inhaltsüberschriften kennzeichnen weiterhin Karten und Unterabschnitte.

Der aktive Eintrag in der Seitenleiste kennzeichnet den Bereich, zu dem die geöffnete Ressource gehört. Übergeordnete Breadcrumbs verlinken auf Inventare, die der Operator lesen kann. Die Zurück-Schaltfläche des Browsers stellt die verweisende Seite mit ihrem ursprünglichen Workspace und Filter wieder her.

Die Anwendungs-Shell belegt den verfügbaren Viewport. Kopfzeile, Navigation und Statusleiste bleiben innerhalb des Fensters, während reguläre Seiten im Hauptbereich scrollen. SSH-Bereiche und die Topologie-Zeichenfläche verwalten ihr internes Scrollen selbst. Die Statusleiste blendet auf schmalen Bildschirmen schrittweise sekundäre Details aus, behält jedoch Verbindungs- und Anwendungszustand bei. Prism-Theme-Tokens liefern die Farben für Terminal-Hintergrund, Text, Cursor und Auswahl.


### Rückmeldung für Operationen {#feedback-for-operations}

Von Benutzern ausgelöste Vorgänge reagieren sofort am Ort der Aktion. Der gemeinsame `OperationStatus` der Console zeigt den Namen der Operation, den relevanten Kontext und die verstrichene Wartezeit an; MUI-Lade-Schaltflächen verhindern wiederholte Übermittlungen. Nach zehn Sekunden gibt der Status ausdrücklich an, dass noch auf Bestätigung gewartet wird. Dies sind Warteindikatoren, keine Fortschrittsschätzungen. Screenreader erhalten den Operationsstatus ohne sekündliche Sprachausgabe; Einstellungen für reduzierte Bewegung werden berücksichtigt.

SSH-Verbindung/-Schließung, Öffnen und Speichern von Dateien, Übertragungssteuerungen, Konto- und Rollenänderungen, Stack-Importe, Topologie-Lesevorgänge/-Pläne/-Änderungen, das Speichern von Automatisierungsdefinitionen, Release-Bereinigung und manuelle Node-Aktualisierungen nutzen diese Rückmeldung. Fehler verbleiben in dem Dialog oder Workspace, in dem die Operation angefordert wurde. Mutationen werden nicht automatisch erneut versucht. Eine Zeitüberschreitung einer Anfrage darf nicht als Beweis dafür dargestellt werden, dass die Remote-Operation fehlgeschlagen ist oder abgebrochen wurde.

Während einer Hintergrundaktualisierung kann die aktuelle autorisierte Ansicht den letzten erfolgreichen Messwert beibehalten. Eine explizite Aktualisierung zeigt ihren eigenen Wartezustand an. Übertragungen behalten den Byte-/Dateifortschritt vom Daemon bei; ein Upload, der auf Veröffentlichung wartet, impliziert nicht allein deshalb den Abschluss, weil alle Bytes übertragen wurden.

Der Designvertrag ist für jede neue Aktion derselbe: sofortige Bestätigung, ein wahrheitsgemäßer Wartezustand, ein bestätigtes Ergebnis oder ein handlungsfähiger Fehler sowie Details auf Abruf. Halten Sie die primäre Rückmeldung neben dem auslösenden Steuerelement; vermeiden Sie doppelte Banner und Dialoge. Ein unbekannter Abschluss ist ein eigener Zustand, niemals ein Erfolg oder ein erfundener Prozentsatz. Tastaturfokus und barrierefreie Statusankündigungen sind Teil der Aktion, kein zusätzlicher Interaktionsmodus.

CLI und Agents müssen dieselben Ergebniskategorien und Diagnose-IDs erhalten wie die Console. In HTTP-RPC unterscheiden stabile numerische Fehler zwischen verweigertem Zugriff (403), verlorener Identität (401), Konflikten (409) und nicht verfügbarer Autorität (503). Weder ein Spinner noch eine englische Fehlermeldung sind ein Automatisierungsvertrag.

### Ein erweitertes Log-Ereignis lesen {#reading-an-expanded-log-event}

Ein erweitertes Ereignis setzt die ausgewählte Zeile auf einer gemeinsamen Fläche fort, mit einem schmalen Level-Akzent und ausgerichtetem Kontext, getrennt durch dünne Trennlinien. Mehrzeilige Nachrichten behalten Zeilenumbrüche bei und lange Tokens werden innerhalb des Viewports umgebrochen. In schmalen Fenstern rückt die Nachricht unter Zeit, Anwendung und Level, und Metadatenfelder werden gestapelt.

**Enter** oder die **Leertaste** auf der Zeile erweitern diese. **Escape** klappt das Ereignis wieder ein und gibt den Fokus an das Aufklappelement zurück. Anwendungsfelder, Ereignis- und Erfassungszeiten, Quell-Stream, Trace und Labels bleiben lesbar, ohne eine JSON-Karte öffnen zu müssen. **Raw event** legt den vollständigen Originaldatensatz offen, einschließlich Erfassungssequenz und Empfangsmetadaten. **Copy JSON** kopiert diesen Datensatz und meldet einen Fehler der Zwischenablage mit einem auswählbaren Text-Fallback.

### Tabellen, Filter und Overlays {#tables-filters-and-overlays}

Die gemeinsamen Prism-Komponenten `Table` und `AdminDataTable` fassen horizontales Scrollen innerhalb von `TableViewport` ein. Fokussieren Sie einen benannten Tabellenbereich, um mit der Tastatur zu scrollen; Zeilen mit `onRowClick` akzeptieren ebenfalls Enter und die Leertaste, ohne verschachtelte Links oder Schaltflächen abzufangen. Die Paginierung bleibt außerhalb der scrollenden Zeilen und ordnet sich neu an, wenn ihr Container schmal ist. `maxHeight` begrenzt die Zeilen, nicht die Paginierung. Die Console gibt breiten operativen Tabellen eine lesbare Mindestbreite, anstatt deren Spalten in das Fenster zu quetschen.

Audit ist eine nur für Administratoren zugängliche Historie von Control-Plane-Aktionen über Projekte hinweg; der Workspace-Umschalter schränkt sie nicht ein. Ressourcen-, Aktions- und Akteur-Filter sind explizit. Jede Zeile zeigt einen kompakten Zeitstempel, die Aktion, das Ergebnis und den Akteur. Erweitern Sie sie per Klick, Enter oder Leertaste, um die genaue Zeit, Ressource, Herkunft und strukturierte Details über denselben Feld-Renderer wie bei Anwendungs-Logs zu lesen. Escape klappt die Details wieder ein. Lange Bezeichner werden innerhalb der Zeile umgebrochen.

Akteur-Badges behalten die Unterscheidung zwischen **Local client** (`omnitron-local`, CLI oder MCP, zugelassen über den privaten Unix-Socket), **System** (die eigene Aktion des Daemons), **Service** (ein anderer Control-Plane-Principal) und **User** (ein Console-Konto) bei. Die vollständige gespeicherte Identität bleibt in den Details verfügbar; ein Badge erfindet keinen Benutzernamen und führt keine unterschiedlichen Principals zusammen.

**Load older** friert die sichtbare Seite ein und folgt der ID des letzten Eintrags. Der Server sortiert identische Zeitstempel nach ID und vergleicht Zeitstempel innerhalb von PostgreSQL, sodass die geringere Zeitstempel-Präzision von JavaScript keine Datensätze überspringen kann. **Resume** oder **Refresh** kehren zur neuesten Seite zurück. Ein gelöschter Cursor erfordert eine Aktualisierung; eine nicht verfügbare Historie wird nicht als leeres, intaktes Protokoll dargestellt. Strukturierte Details sind begrenzt und Zugangsdaten werden sowohl beim Schreiben als auch beim Lesen geschwärzt, einschließlich verschachtelter Arrays aus älteren Datensätzen. Historische `[object]`-Platzhalter können Informationen nicht wiederherstellen, die nie gespeichert wurden.

Zugriff verwendet ein kompaktes Kontoaktionsmenü, eine einklappbare Rollenreferenz und eine löschbare Berechtigungssuche mit einem expliziten Zustand für fehlende Treffer. Berechtigungen stammen weiterhin vom Daemon; die visuelle Neuanordnung ändert nichts an der Richtlinie.

Formulare und Menüs erben die MUI-Überschreibungen von Prism. Dialoge füllen kleine Viewports über `100dvh`; ihr Inhalt scrollt, während Aktionsschaltflächen erreichbar bleiben. Lange Menübeschriftungen brechen um, Formularpaare stapeln sich in kleinen Fenstern, und sekundäre Kontoaktionen geben den Tastaturfokus beim Schließen an ihren Auslöser zurück. Öffnen Sie einen Bestätigungsdialog, um eine Operation zu überprüfen; das bloße Öffnen eines Menüs oder Formulars führt sie nicht aus.

Die Workspace-Auswahl verwendet dasselbe MUI-Menü und dieselben Prism-Abstände wie Zeilenaktionen, Select-Steuerelemente und Kontextmenüs. Menügruppen haben symmetrische Trennlinienabstände, und das Menü scrollt innerhalb des Viewports als ein einziger Tastaturbereich. Pfeiltasten bewegen zwischen Einträgen; Pos1/Ende erreichen die jeweiligen Enden. **Add project** öffnet das bestehende Registrierungsformular und wird nur mit `OmnitronProject.addProject` angeboten; das Öffnen des Formulars registriert noch nichts.

Führen Sie alle Console-Tests mit `pnpm --dir apps/omnitron/webapp test` aus. Dieser Befehl umfasst sowohl `test/webapp`- als auch gemeinsam abgelegte `webapp/src`-Tests unter Verwendung derselben Aliase wie die Paket-Suite, einschließlich realer Topologie-Node-Verbindungspunkte.

Die Console übergibt das gemeinsame `omnitronTheme` von Prism an `PrismProvider`. Das Theme liefert die hellen und dunklen Oberflächen, die Komponentengeometrie und die Interaktionszustände.

## Automatisierungs-Workspace {#automation-workspace}

Administratoren nutzen **Pipelines**, um Task-Abhängigkeiten zu bearbeiten, Ausführungsziele auszuwählen und eine exakte Definition vor dem Start eines Laufs zu überprüfen. Öffnen Sie einen aufgezeichneten Lauf, um seine Schritte und Ausgaben zu inspizieren. [Pipeline-Ausführung und -Wiederherstellung](./automation.md)

**Flows** verbindet Quellen, Entscheidungen und Ausgaben. Ein Administrator kann ein Beispielereignis testen und einen vorgeschlagenen Effekt prüfen, bevor er den Graphen im ausgewählten Workspace aktiviert. [Einen Event-Flow erstellen](./flows.md)

**Agent Studio** verbindet einen Operator über lokale Abonnement-Connectors mit einem Team. Im System-Workspace kann ein Interview einen Projekt-Starter empfehlen. In einem Projekt-Workspace gehört die Konversation zu diesem Projekt und kann auf einen Stack beschränkt werden. Entwürfe, Anhänge und ausstehende Sendevorgänge bleiben auf ihre ursprüngliche Konversation isoliert, und doppelte Abfrage-Ziel-IDs werden abgelehnt. Der Operator überprüft den Vorschlag. Dateierstellung und Deployment nutzen die Berechtigungen und den Überprüfungsprozess ihrer jeweiligen Dienste. [Agent Studio ausprobieren](./studio.md#try-agent-studio)

## Watch-Konfiguration {#watch-configuration}

Beim erneuten Aktivieren von Watch wird die zuletzt akzeptierte Boot- oder Reload-Konfiguration des Daemons verwendet, einschließlich einer Konfiguration, die aus einem registrierten Projekt ausgewählt wurde. Es wird keine unabhängige Konfiguration aus dem Arbeitsverzeichnis des Aufrufers neu ermittelt. Build-Watcher für registrierte Anwendungen erscheinen im selben Watch-Status wie klassische Datei-Watcher.

Definitionslesevorgänge, Initial-Builds und Watch-Rebuilds lösen Compiler-Quelllabels und Diagnosen relativ zum Quelleintrag auf. Sie hängen nicht vom Arbeitsverzeichnis des Controller-Prozesses ab. Der Quellcode von Workspace-Paketen wird unter derselben Auflösungsrichtlinie kompiliert; installierte Pakete behalten ihre Runtime-Abhängigkeitsidentität bei.


## Datei-Arbeitsbereich {#file-workspace}

[Dateien](./files.md) bietet zwei unabhängige Node-Speicherorte in Tabs, versionsgeprüfte Textbearbeitung und dauerhafte Node-übergreifende Kopiervorgänge. Prism-Tabs und Tabellen-Viewports teilen sich die Console-Shell; CodeMirror wird erst geladen, wenn ein Dokument geöffnet wird. Schmale Fenster behalten beide Panels hinter einem A/B-Umschalter bei. Der Standard-Export ist `/`, begrenzt durch die Administrator-Autorisierung und das OS-Konto des Daemons; die Node-Konfiguration kann Stammverzeichnisse einschränken, schreibgeschützt machen oder den Zugriff deaktivieren. Die Auswahl eines Verzeichnisses stellt explizite Archivdatei- sowie Pack-and-Restore-Modi bereit, wobei die Formate auf den ausgewählten Nodes geprüft werden. Der Übertragungsfortschritt unterscheidet zwischen Snapshots, Kodierung, Netzwerk-Bytes, Wiederherstellung und unvollständiger Veröffentlichung; bei Bereinigungsfehlern bleibt eine dedizierte Wiederholungsaktion verfügbar.


## Gemeinsame API-Verträge {#shared-api-contracts}

Console und CLI teilen sich die von `@omnitron-dev/omnitron/dto/services` exportierten Wire-Verträge. Backup-Abdeckung, Audit-Abfragen, Node-Zustand, Rollout-Fortschritt und Release-Build-Fortschritt sind in der gemeinsamen DTO-Schicht deklariert; die Daemon-Implementierungen nutzen dieselben Definitionen. Bestehende Service-Typexporte bleiben aus Kompatibilitätsgründen verfügbar. Das Typechecking der Console lädt keine Daemon-, Datenbank- oder Service-Implementierungen, und ein Compiler-Graph-Regressionstest erzwingt diese Grenze.

## Veröffentlichen von Console-Updates {#publishing-console-updates}

Aus einem Source-Checkout heraus führt `pnpm --filter @omnitron/console build` vor der Veröffentlichung ein Typechecking durch und erstellt das Build in einem temporären Verzeichnis. `omnitron webapp build` verwendet denselben Pfad. Es lässt niemals zu, dass Vite das von nginx ausgelieferte Verzeichnis leert.

Gehashte Assets werden aufgenommen, bevor das neue HTML atomar ersetzt wird, während das gemountete Verzeichnis bestehen bleibt. Bestehende URLs können ihre Bytes nicht ändern. Der Publisher behält mindestens drei Generationen und eine siebentägige Karenzzeit bei; die Bereinigung entfernt nur Dateien, die in seinem Publikations-Ledger verzeichnet sind und deren Bytes unverändert sind. Unbeteiligte Dateien werden niemals gelöscht. Das Ledger und ein exklusiver Schreib-Lock liegen neben `dist`, außerhalb des Web-Roots. Ein abgebrochener Publisher hinterlässt einen Lock mit seiner PID zur Überprüfung; vergewissern Sie sich, dass der Prozess beendet wurde, bevor Sie ihn entfernen.

Der Runtime-Freezer lehnt ein Paket ab, das ein `webapp`-Verzeichnis ohne `webapp/dist/index.html` enthält. Binden Sie die vollständige vorab gebaute Console vor dem Einfrieren ein; ein absichtlich headless ausgelegtes Paket lässt `webapp` vollständig weg. Ändern Sie niemals eine versiegelte Runtime, um fehlende Assets hinzuzufügen: Bereiten Sie ein vollständiges Artefakt vor, überprüfen Sie es, aktivieren Sie es dann über den [Backend-Handoff](./backend-handoff.md)-Workflow und gleichen Sie den Console-Container mit `omnitron webapp start` ab.

Nur erfolgreiche Asset-Antworten werden zwischengespeichert: inhaltsgehashte URLs sind unveränderlich; nicht gehashte Assets erfordern nach einer Stunde eine Revalidierung. Fehlgeschlagene Antworten, einschließlich fehlender Chunks (404), verwenden `Cache-Control: no-store`. Dies verhindert, dass eine vorübergehend fehlende Datei einen Browser nach der Wiederherstellung auf einer fehlgeschlagenen Route festhält. Browser, die solche Fehler aus älteren Versionen zwischengespeichert haben, erfordern möglicherweise ein erzwungenes Neuladen (Hard Reload).

Ein geöffneter Tab behält sein geladenes Build bei. Die Console vergleicht ihre Build-ID mithilfe des [Prism-Update-Monitors](../frontend/prism/components.md#update-notices) mit der Version in `/console-version.json`. Zwei Hinweise bieten aus unterschiedlichen Gründen **Neu laden** an.

- **Console-Update verfügbar.** Der Server hat eine andere Build-ID gemeldet.
- **Diese Seite konnte nicht geladen werden.** Eine Ressource konnte nicht geladen werden. Prüfen Sie die Verbindung, bevor Sie davon ausgehen, dass ein neues Build verfügbar ist.

Eine fehlgeschlagene Route lässt geöffnete Editoren und Terminals eingehängt. Speichern Sie Ihren Entwurf und überprüfen Sie alle ausstehenden Vorgänge, bevor Sie **Neu laden** wählen. Der Schutz vor ungespeicherten Änderungen des Dateieditors gilt auch für ein explizites Neuladen. Die Console aktualisiert die Seite nicht automatisch und wiederholt keinen Befehl.

Verwenden Sie im Omni-Quellstammverzeichnis `pnpm exec xec build-console --out-dir` mit einem neuen Zielverzeichnis, um einen Kandidaten zu prüfen, zu bündeln und mit einem Stempel zu versehen. Um aus einem geprüften Checkout heraus zu veröffentlichen, führen Sie den folgenden Befehl aus. Er erstellt ein erneutes Build und aktualisiert `webapp/dist` dieses Checkouts.

```bash
pnpm exec xec build-console
```

Bewahren Sie den vorherigen geprüften Checkout, den Lock und die Assets für eine Wiederherstellung auf. Ein reines Console-Update startet weder den Daemon noch Anwendungen oder Experiment-Worker neu. Das Aktualisieren von Backend-Code bleibt ein separater [Daemon-Wartungsvorgang](./daemon.md#updating-a-source-runtime).

Die Console konfiguriert die von Prism verwendete Diagramm-Engine mit den Linien-/Flächen- und Balken-Renderern, Legenden, Tastaturinteraktion, Symbolleiste, Exporten und Annotationen. Andere Prism-Konsumenten behalten ihre Standard-Engine bei. Fügen Sie weitere Diagramm-Imports in `src/charts.ts` der Console hinzu, wenn Sie einen anderen Diagrammtyp einführen. MUI/Emotion-Chunks bewahren die Quell-Initialisierungsreihenfolge; testen Sie die gebaute App nach Änderungen an den Chunking-Regeln in einem Browser und verlassen Sie sich nicht nur auf einen erfolgreichen Exit-Code des Bundlers.

Die Publisher-Regressionssuite umfasst unterbrochene HTML-Ersetzungen, bestehende Assets geöffneter Tabs, Konflikte unveränderlicher URLs und begrenzte Aufbewahrung. Führen Sie sie mit `pnpm --filter @omnitron-dev/omnitron test:console-publication` aus.

### Historische Abdeckung in der Node-Diagnose {#historical-coverage-in-node-diagnostics}

Die Replikationsanzeige trennt eine fehlerfreie aktuelle Warteschlange von der Abdeckung vor Einführung dauerhafter Empfangsbestätigungen. Klappen Sie **Verlauf vor Empfangsbestätigungen · Abdeckung und Lücken** auf, um für jeden auditierten Quellbereich geprüfte/erwartete Zeilen, vorhandene und wiederhergestellte Datensätze, Verifizierungszeitpunkt, beibehaltene Präzision und nicht verfügbare frühere Historie anzuzeigen. Dies verwendet dieselben Nachweise wie `omnitron node check`; siehe das [Wiederherstellungsverfahren](./cluster.md#history-before-delivery-receipts).

Wenn eine geprüfte Wiederherstellung eine bekannte Lücke schließt, zeigt der aufklappbare Bereich deren Erklärung, den Verifizierungszeitpunkt und die separate Nachweisquelle an. Das ursprüngliche Audit bleibt verfügbar; eine ungelöste Warnung wird durch eine erfolgreiche Anzeige der aktuellen Warteschlange nicht gelöscht.


### Live-Log-Tail und vollständiger Verlauf {#live-log-tail-and-complete-history}

Die Anwendungskarte startet mit bis zu 200 Log-Einträgen. Mit einem Cursor fragt der Live-Tail im Zwei-Sekunden-Intervall mit einem begrenzten Fenster von bis zu 50 passenden Ereignissen pro Abfrage ab und behält bis zu 2.000 Zeilen im Browser. Ein volles Fenster wird explizit markiert: Ein Laststoß kann das übersteigen, was der Tail anzeigt. Verwenden Sie einen historischen Zeitraum und Paginierung für den vollständigen gespeicherten Datenbankbestand, einschließlich verspätet eintreffender Ereignisse mit früheren Quell-Zeitstempeln. Die Indikatoren für Erfassung/Journal und Datenbankbestätigung beschreiben die dauerhafte Speicherung unabhängig von dieser begrenzten Anzeige. Ein fehlerfreier Ingestion-Indikator bedeutet nicht, dass aktuell jede gespeicherte Zeile auf dem Bildschirm sichtbar ist.


### Releases und aktuelle Deployments {#releases-and-current-deployments}

Die Ansicht **Deployment-Status** unter Releases und Stack-Details kombiniert das bestehende Projektinventar mit der Deployment-Historie. Sie zeigt für jeden Stack die tatsächliche Anzahl laufender/konfigurierter Anwendungen sowie die Erreichbarkeit der Nodes an. Das zuletzt aufgezeichnete Deployment wird separat datiert und verlinkt. Die Anzahl gespeicherter Artefakte des Controllers nutzt den ausgewählten Projektfilter. Das Erstellen eines Artefakts startet keinen Stack. Administratoren können **Releases → Bereinigen** öffnen, um eine projektbezogene oder systemweite Bereinigung (unter Schutz aktiver Stack-Auswahlen) in der Vorschau zu prüfen und die Löschung mit dem geprüften SHA-256-`review`-Digest der Vorschau zu bestätigen.

**Verlauf: Test** ist ein neutrales historisches Label. **Git: kein Remote-Branch** beschreibt eine Beobachtung aus der Versionskontrolle zum Build-Zeitpunkt, kein lokales Deployment. Prozesse, die ihr aktuelles Release nicht attestieren, zeigen **Aktuelles Release nicht gemeldet**. Fehlgeschlagene Lesevorgänge und nicht erreichbare Nodes bleiben unbekannt. Inventar-Aktualisierungen verwenden den gemeinsamen Workspace-Store wieder; ein Projektwechsel verwirft verspätete Antworten aus dem alten Workspace.

Verifizierte Start-Empfangsbestätigungen erscheinen getrennt von der Deployment-Historie, mit Abdeckung pro Node und konkreten Gründen für fehlende oder widersprüchliche Nachweise. **Installierte Dateien prüfen** startet einen expliziten schreibgeschützten Vergleich mit aufbewahrten Archiven. Die Aktion zeigt den Fortschritt an und hält ihr mit Zeitstempel versehenes Ergebnis getrennt von der Start-Identität: Geänderte installierte Dateien, mehrdeutige Basis-Releases und nicht unterstützte Node-Backends werden nicht zu einem verifizierten laufenden Release. Übereinstimmende Einstiegspunkte werden als Teilprüfungen gekennzeichnet, nicht als vollständige Installationsintegrität.

`omnitron release status <project>` verwendet dasselbe Lesemodell; fügen Sie `--inspect-installed` für denselben bedarfsweisen Datenträgervergleich hinzu. Siehe [Releases und Verifizierung](./releases.md#understand-what-is-built-and-what-is-running) für die Nachweisgrenzen, JSON und Exit-Codes.

## Siehe auch {#see-also}

- [CLI](./cli.md) — dieselbe Bedienoberfläche vom Terminal aus
- [Services-Referenz](./services-reference.md) — jeder RPC, den die Webapp nutzt
- [Architektur](./architecture.md) — wo die Webapp angesiedelt ist
- [Prism](../frontend/prism/index.md) — stellt den von der Webapp verwendeten RPC-Client `@omnitron-dev/prism/netron` sowie ausgewählte UI-Komponenten bereit (der Großteil der UI basiert auf MUI)
- [netron-browser](../frontend/netron/browser.md) — der zugrunde liegende Browser-RPC-Transport, auf dem der Netron-Client von Prism aufbaut
