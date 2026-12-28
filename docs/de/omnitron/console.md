---
sidebar_position: 11
id: "de/omnitron/console"
slug: "/de/docs/omnitron/console"
title: "Web-Konsole"
description: "Finden Sie die richtige Anwendung, werten Sie Readiness und Metriken gemeinsam aus und vergleichen Sie eine Console-Ansicht mit einer schreibgeschützten CLI-Prüfung."
locale: "de"
canonicalId: "omnitron/console"
canonicalSha256: "38d4c9b0e8505df7"
---

# Web-Konsole {#web-console}

Console hilft Ihnen, zwei verschiedene Fragen zu beantworten. **Ist der Prozess online?**
Prüfen Sie dessen Instanz und Generation. **Kann er Traffic bedienen?** Untersuchen Sie die
Readiness-Prüfungen der Anwendung und deren letzte Beobachtung.

Führen Sie auf einer von Ihnen betriebenen Installation zuerst `omnitron webapp status` aus. Wenn
Console läuft, öffnen Sie die URL aus diesem Bericht und melden Sie sich an. Die Kurzform
`omnitron webapp open` kann bei Bedarf auch eine temporäre Console-Instanz starten, falls sie gestoppt ist.
Nutzen Sie den Status-Befehl für eine schreibgeschützte Prüfung.

Dieser Leitfaden orientiert sich an [Console 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42/apps/omnitron/webapp).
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
3. Öffnen Sie **Metrics**. Seit dem Start des Prozesses haben drei Anfragen einen
   5xx-Status zurückgegeben. Die Latenz-Kachel deckt 60 Sekunden ab und die Diagramme zeigen fünf
   Minuten. Anhand dieser Gesamtzahl allein lassen sich die Fehler zeitlich nicht einordnen.
4. Verwenden Sie **View logs** in der Anwendungsübersicht, um das Zeitintervall
   rund um die Warnung zu untersuchen. Prüfen Sie, ob sich die Warteschlange
   leert, bevor Sie einen Neustart in Betracht ziehen. Die Anzahl allein verrät nicht,
   ob die Indexierung ins Stocken geraten ist.

Für eine zweite Ansicht desselben Stacks verwenden Sie den
[schreibgeschützten Befehlsgenerator](./cli.md#inspect-one-stack) mit dem Projekt
`sample` und dem Stack `staging`. Falls einer der Namen von Ihrem aktuellen
Ziel abweicht, wechseln Sie zuerst den Workspace.

### Welchen Start sehe ich mir gerade an? {#which-launch}

Lesen Sie auf der lokalen Anwendungskarte **Runtime → Generation** zusammen mit dem
Controller-Handle und der Prozess-ID. Eine Anwendung kann ihren Namen über einen
Neustart hinweg behalten. Prüfen Sie diese drei Bereiche, bevor Sie eine Schlussfolgerung ziehen.

| Bereich | Was der angezeigte Wert abdeckt | Nächste Schritte |
| --- | --- | --- |
| **Overview** | Prozesszustand und Readiness sind getrennt. Ein Bericht aus einer anderen Generation kann diesen Start nicht verifizieren. | Lesen Sie zuerst Warnungen und Fehler. Wenn der Bericht abgelaufen ist oder die Aktualisierung fehlgeschlagen ist, prüfen Sie den Zeitstempel, bevor Sie sich auf frühere Ergebnisse verlassen. |
| **Logs** | Das Log-Tail folgt dem lokalen Anwendungs-Handle. Es kann mehrere Starts umfassen. | Vergleichen Sie die Zeitstempel mit dem Startzeitpunkt. Nutzen Sie **Pause**, um ein stabiles Zeitfenster zu lesen, und **Refresh logs**, um einmalig abzurufen. |
| **Metrics** | Die Aggregation gilt für das lokale Handle. Für den CPU- und Speicherverlauf ist eine separate Berechtigung erforderlich. | Wählen Sie **History** und dann **Data** für die aktuellen Werte, Durchschnittswerte und Spitzenwerte. Ein Gedankenstrich bedeutet, dass kein aktueller Messwert vorliegt. Eine Null bedeutet eine gemessene Null. |

**View logs** verschiebt den Fokus auf den Tab „Logs“. Sie können die Anwendungs-URL
mit `?tab=logs` oder `?tab=metrics` als Lesezeichen speichern. Suchtext wird nicht in der URL gespeichert.
Ein Wechsel des Bereichs stoppt die Hintergrundabfragen des vorherigen Bereichs.

## Workspace- und Stack-Bereich {#workspace-and-stack-scope}

**Omnitron** zeigt den Controller und seine lokalen Prozesse. **Projects** öffnet die Registry. Wählen Sie ein Projekt aus, um mit dessen Stacks, Anwendungen und Deployments zu arbeiten. Seiten wie **Logs** und **Topology** stehen in beiden Workspaces zur Verfügung und zeigen das jeweils zugehörige Inventar.

Angenommen, die Projekte `reports` und `billing` betreiben beide eine Anwendung namens `api` in einem `dev`-Stack. Öffnen Sie in der System-**Overview** die Zeile `reports/dev/api`. Das Ziel lautet `/projects/reports/apps/dev/api`. Die Kopfzeile kennzeichnet das Projekt und **Applications** ist in der Seitenleiste aktiv. Bei vorhandenem Inventarzugriff öffnet der übergeordnete Breadcrumb die Anwendungsliste. Ein geteilter Link, ein neuer Tab und ein Neuladen verweisen alle auf dieselbe Anwendung. Über „Zurück“ im Browser gelangen Sie wieder zu dem Workspace, aus dem Sie gekommen sind.

Wählen Sie **All stacks**, um das gesamte Inventar eines Projekts anzuzeigen. Wählen Sie einen Stack, um die Listen einzugrenzen, zum Beispiel `/projects/reports/apps?stack=dev`. Stack-Details haben eine eigene Adresse wie `/projects/reports/stacks/dev`. Ein Release gehört zu seinem Build-Projekt und kann Beobachtungen aus mehreren Stacks enthalten. Die Auswahl eines Stacks grenzt diese Beobachtungen ein und legt das anfängliche Deployment-Ziel fest.

Das Workspace-Badge zählt die Stacks des Projekts. Die Fußzeile fasst den aktuellen Geltungsbereich zusammen. Auf schmalen Bildschirmen zeigt die Kopfzeile nur den Stack-Namen an. Öffnen Sie die Auswahl, um einen langen Namen vollständig zu lesen.

## Konsistente Platzierung von Aktionen {#consistent-action-placement}

Horizontale Bedienelemente in Karten und Zeilen platzieren das Entfernen am Anfang, mit zusätzlichem
Abstand vor den regulären Befehlen. Karten-Fußzeilen halten diese regulären Befehle
am Ende zusammen, und Gruppen brechen auf schmalen Bildschirmen um. Reine Symbol-Steuerelemente
geben ihre Aktion und Ressource für assistive Technologien an.

Überlaufmenüs verwenden die gemeinsame Komponente `RowActions`: reguläre Befehle zuerst,
destruktive Befehle zuletzt hinter einem Trennstrich. Die Tastaturnavigation folgt dieser
Reihenfolge und Escape kehrt zum Auslöser zurück. Bestätigungsdialoge stellen „Abbrechen“
vor die explizite destruktive Bestätigung. Das Neuordnen von Steuerelementen entfernt niemals
Rollenprüfungen, Eigentumsbeschränkungen, deaktivierte Zustände oder Bestätigungsschritte.

## Ein einheitliches Tastaturmodell {#one-keyboard-model}

Console verwendet drei Fokusebenen: **Console → Workspace-Bereich → Steuerelement**.
Der sichtbare Fokusring markiert das aktive Steuerelement; die Dateiauswahl ist unabhängig vom
Cursor. Die Befehlspalette verwendet dieselbe autorisierte Navigation wie die Seitenleiste.
Tastaturbefehle rufen die vorhandenen Aktionen auf und wahren Berechtigungsprüfungen,
Bestätigungsdialoge und deaktivierte Zustände.

| Bereich | Tasten | Aktion |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Verfügbare Seite oder Befehl suchen |
| Console | Ctrl/Cmd+/ | Tastaturübersicht öffnen |
| Bereiche | F6 / Shift+F6 | Zwischen Navigation, Werkzeugen, Tabellen und Workspaces vorwärts / rückwärts wechseln |
| Aktuelle Ansicht | `/`, R | Verfügbare Suche fokussieren; aktuelle Ansicht aktualisieren |
| Steuerelemente | Tab / Shift+Tab | Zwischen Steuerelementen wechseln; Pfeiltasten bedienen Tabs und Menüs |
| Tabellen | Up/Down, Home/End, Page Up/Down | Durch Zeilen navigieren; Enter öffnet, Space wählt aus, Escape kehrt zum Viewport zurück |
| Dateiliste | Tab / Shift+Tab | Ein Panel in seiner Dateiliste betreten; zwischen A und B wechseln, auch auf schmalen Bildschirmen |
| Files | Escape | Zwischen der Dateiliste und ihren Steuerelementen wechseln |
| Dateiliste | Shift+Up/Down, Space, Ctrl/Cmd+A | Auswahl erweitern, Datei umschalten, geladene Einträge auswählen |
| Files | Enter, Left/Right, Alt+Left/Right | Öffnen, übergeordnetes/ausgewähltes Verzeichnis, Verzeichnisverlauf |
| Files | Ctrl/Cmd+L | Aktuellen Pfad bearbeiten |
| Files | F2, F4, F5, Delete | Umbenennen, öffnen/bearbeiten, in das andere Panel kopieren, in den Papierkorb verschieben |
| Logs | Home | Zu den neuesten angezeigten Logs springen |
| Topology | 0, 1 | Graphen einpassen, lesbaren Maßstab wiederherstellen |

Wenn Sie ein Datei-Panel per Tab aus der Seitenleiste, per F6 oder durch programmatischen Fokus betreten, landet der Fokus auf
der Dateiliste – genau wie beim Auswählen einer Zeile mit dem Mauszeiger. Tab wechselt dann zwischen A und B.
Escape wechselt in die Panel-Werkzeuge, in denen die reguläre Tab-Navigation zur Verfügung steht; ein weiteres Escape
führt zurück zur Liste. Ein Klick auf ein Eingabe- oder Auswahlfeld behält bewusst sein
natives Verhalten bei. F6 bewegt den Fokus zwischen Workspace-Bereichen, ausgenommen verschachtelte Breadcrumbs.
Es verlässt auch die SSH-Eingabe; in einem Editor-Dialog durchläuft es die Tabs, Werkzeuge
und das Dokument dieses Dialogs, niemals jedoch Steuerelemente im Hintergrund. Deren übrige Tastenkürzel und Texteingaben bleiben bei der jeweiligen Oberfläche;
Console fängt weder getippte Befehle noch laufende Textkompositionen oder bereits verarbeitete Tastenereignisse ab.
Dialoge setzen Hintergrundbefehle aus. Ein im Hintergrund vorgehaltener, ausgeblendeter Files- oder SSH-Workspace
kann keine Tastenkürzel für eine andere Seite ausführen.

Die Befehlspalette nutzt `CommandPalette` von Prism; das gemeinsame Tabellen- und Suchverhalten
stammt aus `TableViewport` und `SearchInput` von Prism. Neue Console-Bereiche sollten
diese Basiskomponenten sowie `data-keyboard-region` für sinnvolle Bereiche verwenden. Vorhandene
Such- und Aktualisierungsschaltflächen können `data-console-command` bereitstellen; spezialisierte Workspaces
registrieren Kontextaktionen mit `useConsoleActions`, die nur aktiviert sind, solange sie sichtbar sind.
Vermeiden Sie es, einen weiteren globalen keydown-Listener zu registrieren. Teilen Sie den Callback jedes Befehls
mit dem zugehörigen Zeiger-Steuerelement und prüfen Sie Berechtigungen an der RPC-Grenze erneut.

## Abhängigkeitsnachweise in Topology {#dependency-evidence-in-topology}

Topology kombiniert gemessene Prozess- und Container-Zustände mit konfigurierten Beziehungen.
`OmnitronProject.getTopology` verwendet dieselben Anwendungsdefinitionen, den Infrastructure-Resolver,
die Umgebungs-Priorisierung und die Stack-Vault-Referenzen wie der Launch-Builder.
Schreibgeschützte Diagnosen verwenden erfasste Bootstrap-Metadaten und Konfigurationsdateien;
sie importieren niemals Anwendungs-Bootstraps und kompilieren keinen Anwendungsquellcode. Metadaten
bleiben über Backend-Übergaben hinweg erhalten. Wenn keine erfasste Deklaration verfügbar ist,
werden Datei- und Umgebungsabhängigkeiten dennoch angezeigt und die Abdeckung als unvollständig markiert.
Es extrahiert Datenbank-, Redis-, S3- und deklarierte Dienst-Endpunkte sowie `dependsOn`.
Eine separate Graph-Konfiguration ist nicht erforderlich. Gemeinsam genutzte Dienste erhalten Verbindungen von
jedem Consumer; externe Endpunkte sind separate Knoten mit dem Status **configured / unknown**,
bis ein unabhängiger Runtime-Nachweis vorliegt.
Ein lokaler Loopback-Endpunkt kann einem gemeinsam genutzten Container in einem anderen Projekt auf
demselben Daemon zugeordnet werden, wenn sein Dienst und der veröffentlichte Port genau einen Provider eindeutig identifizieren.
Entfernte Loopback-Adressen bleiben auf ihrem physischen Knoten; mehrdeutige Zuordnungen bleiben
konfigurierte Endpunkte. Die Systemansicht beschränkt anwendungsspezifische Abdeckungswarnungen auf
die angezeigten Anwendungen, während Projektansichten ihre Stack-Abdeckung beibehalten.

Wählen Sie einen Knoten aus und öffnen Sie **Connections**, um Provider, Consumer und die
Konfigurationsschlüssel zu prüfen, die jede Beziehung herstellen. Pfeile zeigen vom Consumer zum
Provider; Eigentumsverbindungen sind mit **Provisioned for** beschriftet. Gestrichelte Abhängigkeitsverbindungen beschreiben
die Konfiguration, nicht den gemessenen Traffic. Benutzerinformationen, URL-Pfade, Query-Parameter, Hashes
und Zugangsdaten gelangen niemals in diese Topologie-Antwort. Fehlende Definitionen oder
nicht verfügbare Backend-Unterstützung erzeugen eine Meldung über unvollständige Daten statt eines
scheinbar vollständigen leeren Graphen.

Der System-Workspace kombiniert die Anwendungen und Container dieses Daemons mit entfernten
Stack-Beobachtungen über Projekte hinweg; ein Projekt-Workspace grenzt dieses Inventar ein. Dies ist kein Paket-Trace: Beliebige
Verbindungen, die ausschließlich im Anwendungscode erstellt werden, werden nicht abgeleitet, und die aktuelle
Konfiguration kann von einem noch nicht neu gestarteten Prozess abweichen. Ein grüner
Container bestätigt seinen gemeldeten Gesundheitszustand, nicht jedoch die Verbindung jedes einzelnen Consumers zu ihm.

Die CLI liefert dieselben Nachweise:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Consumer-/Provider-Bahnen lassen Platz für Verbindungen und brechen auf schmalen Bildschirmen in eine einzelne Spalte um.
Das Auswählen eines Knotens hebt seine Verbindungen hervor; der Inspektor bietet zudem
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
| Diagramme | Prism `Chart` / `useChart` (Lazy-loaded ApexCharts) |
| Graphen | `@xyflow/react` (Topologie, Abhängigkeitsgraphen) |
| State | `zustand`-Stores in `src/stores/` |
| Code-Splitting | Seitenweises `React.lazy()`; xterm wird mit SSH geladen; Prism-Komponenten verwenden explizite Subpfade |

## Dateisystem-Layout {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — statische Assets, die unverändert ausgeliefert werden
- `src/`
  - `main.tsx` — Einstiegspunkt
  - `app.tsx` — <App/>-Wurzelkomponente
  - `routes/` — Router-Definition
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Lazy-loaded Console-Bereiche
  - `components/` — gemeinsam genutzte UI-Bausteine
  - `hooks/` — benutzerdefinierte React-Hooks
  - `netron/` — Netron-Client und typisierte Daemon-Dienst-Bindings
  - `auth/` — Sitzung, effektive Berechtigungen und Seitenzugriff
  - `stores/` — zustand-State-Stores
  - `assets/` — Symbole
  - `utils/`
  - `stubs/` — fs/path-Stubs für von Prism eingebundene Node-Builtins
:::

## Routenübersicht {#route-map}

Die Seitenleiste und die Befehlspalette verwenden dieselben Ziele, Berechtigungen und fünf Aufgabengruppen (**Arbeitsbereich**, **Delivery**, **Observability**, **Infrastruktur** und **Administration**). Die Kopfzeile bietet einen beschrifteten Auslöser **Befehle** (`Ctrl/Cmd+K`) sowie ein **Konto**-Menü mit Ihrem Benutzernamen und Ihrer Rolle, expliziten Design-Optionen (**Hell**, **Dunkel**, **Systemdesign verwenden**), **Tastenkombinationen** und **Abmelden**. Der Daemon prüft jeden Lesevorgang und jede Aktion, sobald die Console sie aufruft. Nach der Anmeldung öffnen Sie eine Ressource über ihren Arbeitsbereich und ihren öffentlichen Namen. Ungültige oder nicht autorisierte Adressen zeigen einen Hinweis auf Nichtverfügbarkeit mit einem direkten Link zur ersten zugänglichen Startseite an, ohne abgelehnte Abfragen erneut auszuführen; gespeicherte Lesezeichen validieren vor der Navigation die Berechtigungen und vorhandenen Stacks.

| Wo | Bereiche | Beispiel-URLs |
| --- | --- | --- |
| System | Projekte, Nodes, Backups, SSH-Workspace, Dateien, Traces, Alarme, Zugriff, Audit, System, Einstellungen und Owner-Wiederherstellung | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Anwendungen und Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Beides | Übersicht, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metriken, Topologie, Container und Dashboard Builder | `/` und `/projects/reports`, `/flows` und `/projects/reports/flows`, `/metrics` und `/projects/reports/metrics?stack=dev` |

Eine lokale Projektanwendung öffnet sich im Bereich **Anwendungen** ihres Projekts. Ein Remote-Deployment öffnet den Stack, der es meldet. Ein eigenständiger Prozess gehört zum Controller und kann über die System-**Übersicht** inspiziert werden. Die Berechtigung eines Kontos, einen Prozess zu inspizieren, und seine Berechtigung, ihn zu starten oder zu stoppen, werden getrennt geprüft.

## Seite für Seite {#page-by-page}

### Übersicht {#dashboard}

Wählen Sie ein Projekt und einen Stack aus, um dessen Anwendungen anzuzeigen, einschließlich derjenigen, die auf einem Remote-Node beobachtet werden. Im System-Arbeitsbereich umfasst das Inventar die Prozesse dieses Daemons. Die Zusammenfassung zählt die Online-Anwendungen sowie die laufenden Stacks und summiert die für die Auswahl gemeldete CPU-Auslastung und den residenten Arbeitsspeicher.

Betrachten Sie **Prozess** und **Zustand** gemeinsam. Eine Anwendung kann online sein, während ihre Health-Probe fehlschlägt. **Zustand unbekannt** bedeutet, dass dem Controller keine Beobachtung vorliegt. Bestätigte Ausfälle und beeinträchtigte Anwendungen erscheinen zuerst. Verwenden Sie das Anwendungssuchfeld (**Anwendungen filtern**; Escape leert das Feld und behält den Fokus bei) zusammen mit **Aufmerksamkeit erforderlich**, um die Tabelle einzugrenzen. Gestoppte Anwendungen blenden Null-Platzhalterwerte für CPU, Arbeitsspeicher, Laufzeit und Neustarts aus; **Ressourcenverteilung** berücksichtigt nur Online-Anwendungen. Wenn die URL einen Stack auswählt, der im Projekt nicht mehr existiert, zeigt die Übersicht eine Warnung mit **Alle Stacks anzeigen** an. **Metriken** ist ebenfalls direkt vom System-Arbeitsbereich aus verlinkt. Bei entsprechender Berechtigung öffnet ein lokaler Name die jeweilige Anwendung und ein Remote-Name den Stack, der sie gemeldet hat.

Klappen Sie **Ressourcenverteilung** auf, um die sechs höchsten CPU- oder Arbeitsspeicherwerte in der Auswahl zu vergleichen. Ab Console 0.4.13 teilen sich der Titel und das Chevron-Symbol einen gemeinsamen Umschalter. Über die Tastatur lässt er sich mit Tab fokussieren und mit der Eingabetaste oder Leertaste umschalten. Die Skala richtet sich nach dem größten Messwert. Die CPU-Auslastung kann 100 % überschreiten, wenn mehrere Kerne genutzt werden. Eine fehlgeschlagene Aktualisierung benennt die Quelle und behält die zuletzt verfügbaren Messwerte bei. Vor dem ersten erfolgreichen Einlesen des Inventars zeigt die Console den Fehler an und bietet **Erneut versuchen** an. Das periodische Polling pausiert in einem ausgeblendeten Tab.

### Anwendungsliste & Details {#apps-list--detail}

Öffnen Sie **Anwendungen** in einem Projekt. Jede Zeile identifiziert ein Deployment sowie dessen Stack, Prozessstatus, beobachteten Zustand, Instanzen, PID, Laufzeit, CPU und Arbeitsspeicher. Suchen Sie nach dem Anwendungs- oder Stack-Namen oder filtern Sie nach dem Prozessstatus. Durch das Zurücksetzen dieser Filter wird das Inventar innerhalb des ausgewählten Stacks wiederhergestellt.

Bei einer lokalen Anwendung zeigt **Übersicht** die Prozessmesswerte, deklarierten Prozess-Pools und Health-Checks an. **Logs** zeigt ihre Log-Einträge und Level-Filter an, öffnet sich direkt für die ausgewählte Runtime und behält bei Ihrer Rückkehr Ihre vorherigen Listenfilter bei. **Metriken** lädt beim Öffnen den Verlauf. Betreiber mit den entsprechenden Berechtigungen können eine gestoppte Anwendung starten, eine laufende Anwendung neu starten oder stoppen oder die Beobachtungen aktualisieren. Jede Zeile validiert ihr qualifiziertes Anwendungs-Handle und hält eine synchrone In-Flight-Sperre pro Handle, sodass gleichzeitige Klicks auf einen Prozess keine Befehle duplizieren können, während andere Zeilen reaktionsfähig bleiben; Fehler bleiben auf dieses Projekt, diesen Stack und dieses Handle begrenzt. Läuft ein Befehl in ein Timeout oder verliert seine RPC-Bestätigung, empfiehlt die Console, den Prozess vor einem erneuten Versuch zu prüfen, und aktualisiert das Inventar, statt einen Fehlschlag als gesichert zu melden. Remote-Lebenszyklusaktionen gehören zum Ziel-Stack.

### Stacks {#stacks}

**Stacks** zeigt Karten für den aktuellen Bereich an, einschließlich Runtime-Status, Online- und konfigurierten Anwendungen sowie Node-Anzahl.

Öffnen Sie einen Stack, um seine Runtime zu inspizieren. Die Zusammenfassung zeigt die Bereitschaft, die Abdeckung (einschließlich `X/Y nodes observed`, wenn das Anwendungsinventar unvollständig ist), den Replikationszustand (wobei `Check replication on N node(s)` markiert wird, wenn ein Node einen Schweregrad oder einen letzten Fehler meldet, selbst bei aktueller Warteschlange) sowie alle beobachteten Fehler oder Aufbewahrungsprobleme (`Not ready`). **Runtime** listet Anwendungen und Infrastruktur zusammen mit einem Umschalter **Prozessdetails** auf, der die Spalten für PID, Laufzeit und Einzelinstanz eingeklappt hält, bis sie angefordert werden. **Releases & Verlauf** lädt Startnachweise und aufgezeichnete Ergebnisse erst beim Öffnen (lazy) und fragt den Release-Status nur ab, solange dieser aktiv ist. **Konfiguration** zeigt die Deklaration und die Infrastrukturrichtlinie an. Für einen Betreiber mit zulässiger Änderungsberechtigung heißt dieser Tab **Konfiguration & Aktionen**. Start, Deployment und Stopp nutzen die regulären Prüf- und Autorisierungspfade.

Ein Stack mit einem bestätigten signierten Stopp bietet Betreibern **Installierte Anwendungen fortsetzen** an. Die Detailseite zeigt für jedes Ziel die Quittung, die bestätigten Anwendungen und den Fehlergrund an. Nach einer teilweisen Wiederherstellung oder bei einer Legacy-Quittung öffnet **Neuen Stopp prüfen…** das Inventar für eine erneute Überprüfung. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).

**Diagnose** auf einer Stack-Karte oder ihrer Detailseite öffnet einen On-Demand-Bereitschaftsbericht. Sie ist vom Start getrennt: Sie stellt niemals Dienste bereit, startet keine Apps, führt keine Container-Health-Befehle aus und wendet keine Migrationen an. Die Fortschrittsanzeige erscheint sofort; Ergebnisse enthalten einen Beobachtungszeitpunkt, individuelle Gründe und nächste Aktionen. **Aufmerksamkeit erforderlich** blendet verifizierte Prüfungen aus. Eine fehlgeschlagene Aktualisierung behält den vorherigen Bericht bei und markiert ihn als veraltet.

Der Bericht unterscheidet zwischen **Verifiziert**, **Geplante Änderung**, **Blockiert** und **Nicht verifiziert**. Ein fehlender PostgreSQL-Container kann eine geplante Erstellung sein; ein Name, der einem anderen Stack gehört, oder ein belegter Port ist ein Blocker. Fehlende Images erfordern einen Pull; fehlende benannte Volumes starten leer. Fehlende Bind-Mounts blockieren den Start, anstatt als nutzbares leeres Konfigurationsverzeichnis behandelt zu werden.

Die schreibgeschützte Diagnose verwendet gespeicherte Bootstrap-Deklarationen und die aktuelle statische App-Konfiguration. Fehlende oder geänderte Deklarationen bleiben unverifiziert. Administratoren können **Deklarationen aktualisieren…** verwenden, wodurch vertrauenswürdiger Projektcode explizit in isolierten Prozessen importiert wird, und die Diagnose anschließend wiederholen. Dies ist eine von der Ansicht des Berichts unabhängige Berechtigung.

Die erste Implementierung prüft lokale Docker-Voraussetzungen. Bei Remote-Stacks validiert sie die Konfiguration und Platzierung, lässt die Voraussetzungen auf dem Ziel-Host jedoch ausdrücklich unverifiziert; sie verwendet niemals das Docker dieser Workstation als Nachweis für einen Remote-Node. Nutzen Sie die Nodes-Diagnose und `omnitron infra inspect project/stack` für die ergänzenden RPC- und Host-Dienst-Nachweise. Datenbank-Zugangsdaten, Schema, Migrationen und ein erfolgreicher Anwendungsstart liegen außerhalb dieser Prüfung.

Stack- und Anwendungsverhältnisse bedeuten **laufende / konfigurierte** Stacks bzw. **Online- / konfigurierte Deployments**. Ein Projekt mit einem laufenden Remote-Stack und einem gestoppten lokalen Stack zeigt `1/2 stacks` an, und sechs in beiden Stacks deklarierte Apps zeigen `6/12 apps` an. Die Auswahl nur des lokalen Stacks ergibt `0/1` und `0/6`. Die Fußzeile und das Dashboard lesen Stacks und Apps aus derselben Inventar-Antwort; verspätete Antworten können die Zähler eines anderen Arbeitsbereichs nicht überschreiben. Fehlgeschlagene Beobachtungen behalten ihre Zählwerte mit einer Veraltet-Markierung bei. Das Arbeitsbereichs-Menü zeigt für inaktive Projekte die Gesamtzahl konfigurierter Stacks an, anstatt einen nicht beobachteten Status als live darzustellen.

Die Release-Karte eines lokalen Stacks beschriftet ihre dauerhafte Auswahl mit **Release für nächsten Start**. Öffnen Sie **Release deployen…**, um ein Release zu prüfen. **Release vorbereiten** verifiziert dessen Dateien vor einem Wartungsfenster. Falls die Deklarationen des Kandidaten fehlen oder veraltet sind, kann ein Administrator **Deklarationen aktualisieren…** für dieses Release und diesen Stack wählen. Der Dialog prüft die Zulassung nach der Erfassung erneut. **Stack inspizieren** öffnet das Ziel, wenn dessen aktuelle Prozesse gestoppt werden müssen. Nach einem bestätigten Stopp startet **Deployen** den ausgewählten Code. **Arbeitsverzeichnis verwenden…** erscheint bei gestoppten lokalen Stacks, die Quellcode-Starts erlauben. Es startet den Stack aus seinem registrierten Verzeichnis und ändert die Auswahl für zukünftige Neustarts.

Aktivieren Sie unter **Stopp prüfen…** die Option **Infrastruktur behalten**, um nur die Anwendungen zu stoppen. Die Bestätigung ändert sich zu **Anwendungen stoppen**, und das Inventar kennzeichnet beibehaltene Ressourcen mit **Beibehaltene Container**. Ist die Option deaktiviert, entfernt **Stack stoppen** nach dem Beenden der Anwendungen die aufgelisteten **Zu entfernende Container**. Ein Moduswechsel verwirft die vorherige Prüfung und holt einen neuen Digest ein; die Bestätigung bleibt deaktiviert, solange die Ersatzprüfung lädt, unvollständig ist oder vom Controller nicht unterstützt wird. Ein Betrachter kann dasselbe Inventar einsehen, aber keinen der beiden Stopps ausführen. Beibehaltene Container bleiben in der Runtime-Diagnose sichtbar, selbst wenn der Anwendungsstatus **Gestoppt** lautet. Keiner der beiden Modi löscht das ausgewählte Release, und beide deaktivieren die automatische Wiederaufnahme von Anwendungen bis zu einem expliziten Start.

Die ausgewählte ID stellt die Startabsicht dar. Der aktuelle Anwendungszustand sowie etwaige Release-Nachweise des Owners beschreiben die tatsächliche Ausführung. Ein Transferprotokoll oder eine ausgewählte ID allein kann nicht belegen, dass jeder laufende Prozess dieses Release geladen hat. Siehe [Einen lokalen Stack fixieren](./releases.md#pin-a-local-stack) für die CLI- und Datenwiederherstellungsgrenzen.

### Logs {#logs}

Der globale Viewer umfasst lokale und replizierte Anwendungs-Logs. Wählen Sie ein genaues Anwendungs-Handle und optional einen registrierten Remote-Knoten aus. Standardmäßig bleibt das Daemon-Log ausgewählt; durch Auswahl von **Alle Apps** wird dieser Anwendungsfilter entfernt.

**Knoten → Diagnose → Auf diesem Knoten ausgeführt → Logs** übernimmt sowohl die Anwendung als auch den Registry-Knoten in `/logs?app=…&node=…`. Dies funktioniert auch für Anwendungen, deren Produktionsprojekt nicht auf dem lokalen Rechner registriert ist. Dieselbe Diagnose zeigt die Zustandsbewertung und die einzelnen Prüfungen jeder Anwendung getrennt von ihrem Prozessstatus an: Ein laufender Online-Prozess kann dennoch eine fehlerhafte Mail-Warteschlange aufweisen.

Die Diagnose meldet RPC-Transport, Authentifizierung, Heartbeat-Aktualität und Wiederholungszeiten getrennt vom Replikationsrückstand und den Bestätigungen. Lesefehler behalten ihre Ursache bei, anstatt als leere Warteschlange oder als ungeprüfter Knoten zu erscheinen. Historische Reparaturen zeigen getrennte Anzahlen für verifizierte und wiederhergestellte Einträge; ein nicht lesbares Abgleichsjournal bleibt eine Warnung. Dieselbe Interpretation steht über `omnitron node check <id>` zur Verfügung; siehe [Betriebsdiagnose](./diagnostics.md#rpc-connection-and-replication).

Die Diagnose trennt den Replikationskanal vom optionalen Telemetrie-Relay. Jeder aktualisierte Knoten legt seine Relay-Beobachtung offen: Ein Controller kann einen lokalen Datenbank-Aggregator melden; ein Worker meldet ausdrücklich **nicht zutreffend** und verweist auf die dauerhafte Replikation. Ein fehlender Endpunkt auf einem älteren Backend bleibt **nicht verfügbar**, ebenso wie Authentifizierungs- und Verbindungsfehler. CLI und Console interpretieren denselben Vertrag; eine fehlende Angabe wird niemals zu einem erfundenen gesunden Messwert oder einem Verlustwert von null.

Der Live-Modus fragt `OmnitronLogs.streamLogs` ab; Zeitbereiche und ältere Seiten verwenden `queryLogs`. Beide wenden dieselben Knoten-, Anwendungs-, Level- und Label-Filter an. Die Verlaufs-Paginierung friert sowohl die `from`- als auch die `to`-Grenze ein und liest die Grenzzeile auf jeder Seite erneut; verschiebt sich der Verlauf unter dem Cursor, fordert die Console Sie zur Aktualisierung auf, statt Einträge zu überspringen oder zu duplizieren. Beim Zurücksetzen der Filter bleiben die ausgewählten Projekt- und Stack-URL-Parameter erhalten. Die Anwendungs-, Knoten- und Nachrichtensuche bleibt sichtbar. **Filter** klappt Labels, Levels, Zeitbereiche und den kopierbaren CLI-Befehl aus; der Zähler zeigt aktive erweiterte Filtergruppen auch im eingeklappten Zustand an. Das Einklappen dieses Bereichs setzt die Abfrage nicht zurück. Nachrichten nehmen auf schmalen Bildschirmen eine eigene Zeile ein und lassen sich mit Enter, Leertaste oder Zeiger ausklappen, einschließlich Einträgen ohne strukturierte Metadaten. Text- und Schweregradfarben folgen dem aktiven hellen oder dunklen Design.
Die Suche gleicht wörtlichen Nachrichtentext in gespeicherten Datensätzen ab. Der Level-Filter gleicht jedes ausgewählte Level in Live- und Verlaufsansichten exakt ab. Wählen Sie `unknown`, um Nachrichten zu finden, deren Quelle keinen erkennbaren Schweregrad geliefert hat. Verwenden Sie für dieselbe Auswahl auf einem Remote-Knoten `omnitron logs <app> --node <node> --level unknown`. Ein abgestufter CLI-Filter wie `--level warn` schließt auch höhere Schweregrade ein. Klappen Sie eine Zeile auf, um den Quellknoten und die strukturierten Metadaten einzusehen und – sofern eine `traceId` vorhanden ist – direkt zu diesem verteilten Trace in **Traces** zu springen, ohne Ihre Log-Filter zu verlieren.

Das Kopierelement stellt `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` für den ausgewählten Anwendungs-/Knotenbereich bereit. Such-, Level- und Zeitfilter sind in diesem Basisbefehl nicht enthalten; `--grep` in der CLI ist ein regulärer Ausdruck. Verwenden Sie **Filter zurücksetzen**, um aktive Log-Filter zu löschen, ohne den ausgewählten Workspace zu verlieren.

Administratoren, deren Rolle `OmnitronTelemetry.previewReset` und `OmnitronTelemetry.resetHistory` umfasst, sehen unter **Logs** außerdem **Verlauf zurücksetzen**. Die Bestätigung verwendet den `ReviewDialog` von Prism mit einer einzugebenden Bestätigungsphrase (`RESET LOGS` oder `RESET BOTH`) und bietet **Audit-Eintrag prüfen**, falls die Bestätigungsantwort verloren geht – analog zu [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriken {#metrics}

**Metriken** nutzt Prism-Diagramme für CPU und residenten Arbeitsspeicher mit Zeitfenstern von 5 Minuten, 15 Minuten und 1 Stunde. Die Buckets sind Durchschnittswerte über jeweils 10 Sekunden, 30 Sekunden bzw. 1 Minute. Zeitbeschriftungen verwenden die lokale Zeitzone des Browsers; Byte-Werte nutzen binäre Einheiten (KiB, MiB, GiB). Die CPU-Auslastung ist nicht auf 100 % begrenzt.

Im System-Workspace fassen die Karten die Prozesse des Controllers zusammen. In einem Projekt zählen sie die Anwendungen in den ausgewählten Stacks und verwenden dabei dasselbe Inventar wie **Anwendungen**. Verläufe bewahren die Identität von Metrik, Anwendung und meldendem Knoten. Remote-Stack-Aliase werden über Stack-Deployments und die Knoten-Registry aufgelöst; ein übereinstimmender Anwendungsname auf einem anderen Rechner wird nicht einbezogen. Anwendungs-Gesamtwerte sind der Standard; Linien für Kindprozesse müssen explizit aktiviert werden und dürfen nicht zu den Gesamtwerten des Elternprozesses addiert werden.

- Wählen Sie einen Reihen-Chip per Zeiger oder Tastatur aus, um ihn ein- oder auszublenden, und vergleichen Sie beschriftete CPU- und Speicherquellen direkt miteinander (einschließlich barrierefreier kompakter Messwerte auf mobilen Viewports).
- **Daten** öffnet eine per Tastatur scrollbare Tabelle mit dem neuesten Wert, dem Mittelwert, dem Spitzenwert, der Stichprobenanzahl und dem Zeitpunkt der letzten Stichprobe. Mittelwert und Spitzenwert beziehen sich auf die zurückgegebenen Buckets, nicht auf rohe Extremwerte auf Ereignisebene.
- Fehlende Buckets unterbrechen die Linie. Ein leeres Zeitfenster und eine fehlgeschlagene Abfrage haben unterschiedliche Zustände; fehlgeschlagene Aktualisierungen behalten das vorherige Diagramm mit einer sichtbaren Warnung bei.
- **Live** steuert das 10-Sekunden-Polling. Eine manuelle Aktualisierung bleibt weiterhin verfügbar. Eine Änderung des Bereichs oder des Zeitfensters lädt diese Auswahl einmalig, selbst wenn Live pausiert ist.
- Die Log-Erfassung erfolgt ausdrücklich daemonweit. Der optionale Bereich **Log-Speicher** zeigt kumulative Zähler für alle Projekte unabhängig vom ausgewählten Zeitfenster an. Der zugehörige Speicher-Scan läuft nur im ausgeklappten Zustand und automatisch höchstens einmal pro Minute.
- Administratoren mit `OmnitronTelemetry.previewReset` und `OmnitronTelemetry.resetHistory` können **Verlauf zurücksetzen** über **Metriken** öffnen, um eine Vorschau anzuzeigen und den Controller-Metrikverlauf zu kürzen (`RESET METRICS` oder `RESET BOTH` im `ReviewDialog`), wobei **Audit-Eintrag prüfen** verfügbar ist, falls die Antwort unbekannt ist.

Verwenden Sie den [Dashboard Builder](#dashboard-builder) in beiden Workspaces, um Panels zusammenzustellen. Seine CPU- und Speicherdiagramme nutzen dieselben gespeicherten Beobachtungen wie die Seite **Metriken** des Projekts.

### Topologie {#topology}

Die Aktion **Workspace** öffnet den [Ziel-Editor](./topology.md): versionierte Entwürfe, Platzierungsvalidierung, Verbindungsnachweise und geprüfte Freigabe. Freigegebene Ziele sind von der Deployment- und Neustartkonfiguration getrennt; Runtime-Migrationen werden vom Editor nicht ausgeführt.

`/topology` ist ein Deployment-Diagramm, das aus `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` und `OmnitronInfra.listContainers` erstellt wird. Es zeigt die Maschinen, Anwendungen, bereitgestellten Dienste und das Gateway des ausgewählten Stacks. Kanten stellen deklarierte Dienst-Zuständigkeiten bzw. -Abhängigkeiten dar, keinen beobachteten Netzwerkverkehr. Ein unvollständiger Lesevorgang wird ausdrücklich gekennzeichnet.

Der Graph öffnet in einem lesbaren Maßstab (100 %, wenn eine Karte passt), anstatt jedes Deployment in das Fenster zu verkleinern. Kompakte Prism-Karten zeigen Name, Zustand und wichtige Messwerte; Prozesslisten, Image-Bezeichner und die vollständige Konfiguration bleiben im Inspektor. Abhängigkeitsgraphen verwenden Consumer-/Provider-Spuren mit einem übersichtlichen Routing-Zwischenraum; auf schmalen Bildschirmen werden sie einspaltig dargestellt. Graphen ohne Abhängigkeitsnachweise verwenden ein kompaktes Raster. Der Inspektor für Verbindungen erläutert den Nachweis für jede Verknüpfung.

Die Symbolleiste bietet Knotensuche, Graph- und Listenansichten, Zoom, Platzierungssperre, Vollbild und Aktualisierung. **Graph einpassen** zeigt jeden Knoten an. Klicken Sie auf den Prozentwert, um zu einem lesbaren Maßstab zurückzukehren. Ziehen Sie die Zeichenfläche zum Verschieben, nutzen Sie Pinch-to-Zoom oder halten Sie beim Scrollen Strg/Command zum Zoomen gedrückt. Wenn die Zeichenfläche den Fokus hat, verschieben die Pfeiltasten den Ausschnitt, `+` und `-` zoomen, `0` passt den Graphen ein und `1` stellt eine lesbare Ansicht wieder her. Die Minimap verfügt über einen Randabstand um ihren Viewport und erscheint, sobald die Zeichenfläche genügend Platz bietet, auch wenn ein Inspektor geöffnet ist.

Ziehen Sie eine Karte, um sie neu zu positionieren. Eine fokussierte Karte bewegt sich mit den Pfeiltasten. Halten Sie die Umschalttaste gedrückt, um sie weiter zu bewegen. **Knotenpositionen sperren** verhindert ein versehentliches Verschieben. Platzierungen bleiben über Polling-Vorgänge und Neuladen hinweg in diesem Browser für das ausgewählte Projekt und den ausgewählten Stack erhalten. **Knoten anordnen** löscht diese Platzierungen und stellt das responsive Layout wieder her. Durch Suchen oder Auswählen eines Knotens wird dieser in einem lesbaren Maßstab ins Blickfeld gerückt. Das Verschieben einer Karte ändert ausschließlich ihre Position auf der Karte.

Deklarierte Verknüpfungen nutzen eigene Ports und verlaufen um dazwischenliegende Karten herum. Gemeinsame Abhängigkeiten verwenden getrennte Bahnen. Verbindungen zwischen Karten derselben Spalte nutzen den freien Raum daneben. Breite Zeichenflächen ordnen Deployment-Gruppen nebeneinander an. Schmale Bildschirme stellen eine Spalte dar. Wählen Sie einen Knoten aus, um seine direkten Verknüpfungen hervorzuheben, oder wählen Sie **Verbindungen fokussieren**, um sie zu isolieren. Öffnen Sie **Verbindungen**, um die erfassten Nachweise einzusehen. Falls eine Karte einen Pfad verdeckt, bleibt ihre Beziehung in dieser Liste verfügbar.

Durch Auswählen eines Knotens öffnet sich auf breiten Fenstern ein Inspektor neben dem Graphen und auf schmalen Fenstern ein modales Sheet. Prism-Tabs bieten die verfügbaren Ansichten für Übersicht, Verbindungen, Konfiguration, Metriken und Logs. Der CPU-/Speicherverlauf für lokale Apps stammt vom Metrikdienst und nicht aus Messwerten, die beim Öffnen des Drawers erzeugt wurden. Messwerte werden mit dem Polling aktualisiert; ein Wechsel des Bereichs hebt die alte Auswahl auf. Eine unbekannte Host-Kapazität wird nicht als Anzeigeinstrument dargestellt. Lokale Lebenszyklus-Steuerelemente folgen den Console-Berechtigungen; Remote-Anwendungen werden weiterhin über ihren besitzenden Stack verwaltet.

### Container {#containers}

`/containers` im Omnitron-Workspace zeigt das Docker-Inventar dieses Controllers an, einschließlich Control-Plane- und nicht zugewiesener Container. In einem Projekt zeigt **Alle Stacks** lokale Container, die zu diesem Projekt gehören, sowie Links zu dessen Remote-Stacks. Die Auswahl eines lokalen Stacks grenzt die Tabelle auf dessen registrierte Eigentümer-Labels ein. **Lokale Gesamtanzahl** zählt die Zeilen in diesem Bereich.

Die Auswahl eines Remote- oder Cluster-Stacks zeigt schreibgeschützte Infrastruktur gruppiert nach Node an, mit denselben Beobachtungen wie auf der Stack-Detailseite. Jede verfügbare Zeile zeigt den Service und den Container mitsamt den gemeldeten Ports, dem Lebenszyklus, dem Zustand (Health) und dem Setup an. Ein Node kann ein leeres Inventar melden. Ein nicht verfügbares Inventar zeigt seine Abdeckung und jeden gemeldeten Grund an. Klappen Sie **Konfigurierte Services** auf, um Deklarationen zu prüfen, deren Runtime-Zustand noch nicht beobachtet wurde.

Bei direktem Aufruf werden fehlende Stack-Standorte über den gemeinsamen Projekt-Store geladen. Unbekannte Standorte zeigen einen Ladezustand; fehlgeschlagene Lesevorgänge erläutern den Fehler und bieten die Option „Erneut versuchen“. Die Seite behandelt nicht verfügbare Stack-Metadaten niemals als Beleg dafür, dass keine Remote-Stacks existieren. Die Statusleiste übernimmt die fortlaufende Aktualisierung, und gleichzeitige Leser teilen sich eine Anfrage.

Das Inventar zeigt den beobachteten Status, das Image, den Zustand (Health), die veröffentlichten Ports und den Geltungsbereich an. **Nicht gemeldet** belegt keinen gesunden Zustand. Logs lassen sich direkt aus einer Zeile heraus prüfen. Starten, Stoppen, Entfernen und das Laden von Logs binden jede Mutation an die exakte Docker-ID des geprüften Containers (`expectedContainerId`), zeigen den Fortschritt am betroffenen Container an und verhindern gleichzeitige doppelte Aktionen, sodass ein veralteter Klick nicht auf einen neu erstellten Container wirken kann. Nach einer Lebenszyklus-Anfrage aktualisiert die Console das beobachtete Inventar, bevor eine weitere Aktion aktiviert wird. Ein Timeout oder ein getrennter RPC bedeutet, dass die Bestätigung nicht verfügbar ist: Die Operation könnte bereits abgeschlossen sein. Die Console zeigt diese Unsicherheit an und wiederholt die Mutation niemals automatisch. Wenn auch die Aktualisierung fehlschlägt, behält die Tabelle das letzte Inventar zusammen mit einem separaten Lesefehler bei; prüfen Sie den aktuellen Zustand, bevor Sie es erneut versuchen. Andere Fehler behalten ihren gemeldeten Grund bei. Lebenszyklus-Aktionen beachten weiterhin Rollen und Eigentümerschaft. Ein Indikator **Schreibgeschützt** erläutert Cluster- oder Plattformbeschränkungen; fokussieren Sie ihn, um den Grund anzuzeigen.

### Deployments {#deployments}

Öffnen Sie **Deployments** im System-Workspace, um Transfers und protokollierte Starts projektübergreifend anzuzeigen. Wählen Sie ein Projekt oder einen Stack, um die Tabelle einzugrenzen. Ein protokollierter Stack mit bekanntem Eigentümer verlinkt auf den Stack dieses Projekts. Öffnen Sie **Stacks**, um seinen aktuellen Zustand zu prüfen, **Releases**, um einen Build auszuwählen, oder **Audit** für den vollständigen Ereignisverlauf.

Die Standardtabelle zeigt den zuletzt protokollierten Start pro Stack an, einschließlich Quelle, Akteur und Release, sofern protokolliert. Sie beweist nicht, was aktuell läuft. Die separate Legacy-App-Tabelle bewahrt ältere Einträge auf, deren angeforderte Versions-Labels und Erfolgsstatus kein Artefakt-Deployment nachgewiesen haben. Ihr alter Mutationspfad ist sowohl im RPC als auch in der Console deaktiviert; nutzen Sie den Release-/Stack-Workflow für ein Deployment oder für die Rückkehr zu einem vorherigen Release.

Transferbeobachtungen folgen dem ausgewählten Projekt und Stack, einschließlich importierter Konfigurationen. Jede Zeile zeigt Node, App, letzte Phase und Diagnosemeldung an. **Transferdetails** legt die Operations-ID, den Beobachtungszeitpunkt und eine etwaige Release-ID offen. Eine veraltete oder unterbrochene Beobachtung zeigt an, dass der Abschluss unbekannt ist. Ältere Controller können nicht zugeordnete Beobachtungen zurückgeben, für die eine separate aufklappbare Liste existiert. Die Seite fordert nur die Ansichten an, die für den aktuellen Benutzer zulässig sind. Die CLI stellt dieselben Beobachtungen über `omnitron stack progress` bereit.

### Alarme {#alerts}

Öffnen Sie **Alarme** in der globalen Navigation, um Alarme über alle Workspaces hinweg anzuzeigen. Wenn die Statusleiste eine Anzahl ausgelöster Alarme anzeigt, wählen Sie sie aus, um direkt zu **Aktive Alarme** unter `/alerts#firing` zu springen. Dies funktioniert auch aus einem Projekt-Workspace heraus. Der Link in der Statusleiste erfordert die Berechtigung zum Lesen der Alarmzusammenfassung, der aktiven Alarme und der Regeln.

Desktop- und Tonbenachrichtigungen nutzen die Leseberechtigung für aktive Alarme. Der erste erfolgreiche Lesevorgang erfasst, was bereits ausgelöst ist. Nachfolgende Alarme ab dem in **Einstellungen** gewählten Schweregrad können Sie von jeder Seite aus benachrichtigen, auch aus einem Hintergrund-Tab. Der Entzug des Zugriffs oder das Abmelden verwirft ausstehende Lesevorgänge. Eine neu autorisierte Sitzung beginnt mit ihrer eigenen Liste aktiver Alarme.

Die aktive Liste zeigt bis zu 100 der zuletzt ausgelösten Alarme mit ihrem Schweregrad, ihrer Meldung und dem Auslösezeitpunkt an. Ein bestätigter Alarm bleibt in der Liste, bis er behoben ist. Falls die Alarme abklingen, bevor Sie den Link öffnen, zeigt der Abschnitt an, dass keine aktiven Alarme vorliegen. Das Bestätigen eines Alarms und das Bearbeiten seiner Regel erfordern jeweils die entsprechende Berechtigung; Regelaktualisierungen und -löschungen übergeben eine optimistische `expectedRevision`, sodass gleichzeitige Bearbeitungen sauber fehlschlagen, statt sich stillschweigend gegenseitig zu überschreiben.

Ein einheitlicher Bereich **Benachrichtigungen** (erstellt mit `NotificationCenter` von Prism) kombiniert Alarm- und Flow-Benachrichtigungen in einem Feed und synchronisiert private Lesebestätigungen pro Konto über Tabs hinweg mittels `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` und dem Push-Ereignis `daemon.inbox_changed`. Prüfdialoge verwenden `ReviewDialog` von Prism, sodass Überschriften und Bestätigungsaktionen beim Scrollen durch lange Inventare sichtbar bleiben.

### Pipelines {#pipelines}

Öffnen Sie **Pipelines**, um Definitionen zu bearbeiten, und **Runs**, um die Schritte eines protokollierten Laufs zu prüfen. Der ausgewählte Workspace filtert Definitionen nach ihren aktuellen Zielen und Läufe nach den bei der Aufnahme gespeicherten Zielen; Sie können Läufe direkt durchsuchen und den ursprünglichen Automatisierungsnamen jedes Laufs zusammen mit seinem Zielbereich prüfen. Eine Definition mit Zielen in mehreren Stacks erscheint in jedem passenden Workspace. Eine Legacy-Quittung, die nur ein Projekt enthält, erscheint unter **Alle Stacks** für dieses Projekt. Nutzen Sie bei einem unterbrochenen Lauf **Remote-Quittungen prüfen**, um das Ziel zu überprüfen, oder **Verbleibende Schritte fortsetzen**, um die geprüfte Arbeit wiederaufzunehmen.

### Traces {#traces}

`/traces` ist der systemweite Viewer für verteilte Traces, der von `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` und `OmnitronTraces.getServiceMap` unterstützt wird. Die Navigation über die `traceId` eines Logeintrags öffnet und lädt passende Traces direkt in einer Abfrage und bewahrt dabei den Navigationskontext. Sowohl Listen- als auch Service-Map-RPCs laufen parallel über `Promise.allSettled` in einem 15-Sekunden-Abfrageintervall (mit manueller Aktualisierung über die Schaltfläche in der Symbolleiste oder `R`), sodass ein Fehler in einem Endpunkt eine Warnung ausgibt, ohne die andere Ansicht zu leeren.

Filtern Sie die Liste der aktuellen Traces (bis zu 50 passende Traces, paginiert über `AdminDataTable`) nach **Service**, **Operation** und **Mindestdauer (ms)**, oder setzen Sie alle Filter mit einem Klick zurück. Das Aufklappen einer Trace-Zeile öffnet die **SpanWaterfall**-Hierarchie, die für jeden Span den Service, die Operation, den relativen Zeitachsenbalken, die Dauer sowie den Status-Chip `ok` / `error` anzeigt. Neben der Liste tabelliert **Service Map** die Aufrufanzahl von Quelle zu Ziel, die durchschnittliche Latenz und den Fehlerprozentsatz (hervorgehoben, wenn die Fehlerrate 5 % übersteigt).

### Nodes {#nodes}

`/nodes` – Flotten-Node-Inventar. Pro Node:
- Status, Hostname, Zeitstempel der letzten Sichtung.
- Verfügbarkeitsbalken (90 Tage mit grünen/gelben/roten Segmenten – unterstützt durch `getUptimeBar`).
- Der Zeitpunkt des zuletzt protokollierten Health-Checks wird zusammen mit dem Node-Status aktualisiert, unabhängig von der langsameren historischen Aggregation. Ein nicht verfügbarer Verlaufslesevorgang behält den letzten Nachweis bei und zeigt eine Warnung an.
- SSH-Konnektivitätstest.
- Aktionen pro Node: Drain, Entfernen, Bearbeiten.
- Das Bearbeiten von Host, SSH-Port, Benutzer oder Authentifizierungsmethode eines Nodes löscht jeden eingegebenen SSH-Anmeldeentwurf und blockiert **Speichern**, bis für das neue Ziel ausdrücklich ein aufgeführter Schlüssel oder ein Passwort ausgewählt wurde; erkannte Schlüssel werden niemals automatisch ausgewählt. Das Umbenennen eines Nodes behält seine gespeicherten Anmeldedaten bei. Das Ersetzen eines verschlüsselten Schlüssels erfordert entweder eine neue Passphrase oder das ausdrückliche Aktivieren der Option zum Entfernen der gespeicherten Passphrase. Der Verlust des Zugriffs auf die Schlüsselerkennung löscht nur die Felder für Schlüssel und Passphrase.
- **Diagnose** meldet die Cluster-Beteiligung, fehlerhafte Node-Anwendungen (wobei veraltete Bereitschaftsprüfungen ablaufen, statt alte bestandene Prüfungen als aktuell darzustellen) sowie die von diesem Backend angekündigten Empfängeroperationen; Filter für fehlerhafte Nodes behalten den Fokus bei, während bereichsbezogene Diagnosen untersucht werden. Fehlende Beteiligungsnachweise eines älteren Daemons werden als unbekannt angezeigt.

Unter **Nodes → Verwaltete Backend-Updates** wählt ein Administrator den Build und die Server-Reihenfolge aus. **Aus Controller-Katalog stagen** verteilt eine passende versiegelte Runtime auf jeden Server. Die Vorbereitung gibt sofort einen Link zurück und zeigt den Qualifizierungsfortschritt an. Prüfen Sie für jeden Server den Kandidaten, den Eigentümer und das Rollback-Ziel, bevor Sie **Geprüften Plan anwenden** wählen. Betrachter können die Quittung erneut öffnen, um zu sehen, was abgeschlossen wurde und wo die Ausführung gestoppt wurde. Siehe [Flottenübergabe](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) für Artefakt-Staging, CLI-Befehle und Wiederherstellung.

### Backups {#backups}

Öffnen Sie **Infrastruktur → Backups** (`/backups`, System-Scope), um Backup-Abdeckung, Archivdatensätze und Operationsquittungen einzusehen, ohne Mutationen auszuführen. Die Seite erfordert mindestens eine der Methoden `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` oder `OmnitronBackups.listOperations`. Jeder Tab lädt beim Öffnen unabhängig mit einer manuellen Schaltfläche **Aktualisieren** und blendet vorherige Zeilen aus, wenn ein Lesevorgang fehlschlägt:

- **Abdeckung** (`getBackupStatus`): Warnungen zur Aufnahmepause oder zu unbestätigten Operationen, konfigurierte Zeitpläne (nächster Lauf, Ergebnis des letzten Durchlaufs, Fehlschläge, übersprungene und ausgeschlossene Anzahlen), geplante Ausschlüsse und Abdeckung pro Stack.
- **Archive** (`listBackups`): nach Ursprung, Datenbank, Bucket oder Archiv-ID durchsuchbare Tabelle mit UTC-Datum und Größe, die ausdrücklich auf ältere nicht protokollierte Ursprünge und den Umfang von Objektinhalten hinweist.
- **Operationen** (`listOperations`): ausstehende und geprüfte Backup-/Restore-Quittungen, einschließlich Operations-IDs und Zuständen wie `Reviewed · outcome still unknown`.

Angezeigte Archivdatensätze und Zeitplannamen stammen aus dem Controller-Index; sie überprüfen weder die Erreichbarkeit des Ziels noch beweisen sie die Wiederherstellungsbereitschaft. Verwenden Sie [`omnitron backup`](./cli.md#backups) für Mutationen und betriebliche Wiederherstellung.

### Projekte {#projects}

`/projects` ist die systemweite Projekt-Registry, die alle 15 Sekunden aktualisiert wird, solange der Tab sichtbar ist, und vom Workspace-Umschalter im Header gespiegelt wird. Durchsuchen Sie registrierte Projekte nach Namen oder Pfad; jede Karte zeigt den Anzeigenamen und die Registry-ID des Projekts, die Anzahl aktiver im Vergleich zu insgesamt registrierten Stacks (getrennt nach primären und importierten Konfigurationsquellen), den absoluten Verzeichnispfad, aktivierte Stacks und das Registrierungsalter; durch Auswahl der Karte wird der Workspace dieses Projekts geöffnet. Bearbeitungen der Registrierung schützen vor veralteten Prüfergebnissen, wenn sich Projektmetadaten gleichzeitig ändern.

Verfügbare Aktionen richten sich nach den `OmnitronProject`-Berechtigungen:

- **Projekt erstellen** (`reviewProjectCreation` und `createProject`) — erstellt das Grundgerüst für ein geprüftes Starter-Projekt.
- **Bestehendes Projekt hinzufügen** (`addProject`) — registriert ein vorhandenes Repository-Verzeichnis mit einer Omnitron-Konfiguration (nach einer Vorschau mit `omnitron init --existing --check`).
- **Stacks importieren** (`importConfiguration`) — bindet Stack-Konfigurationen aus Unterverzeichnissen in das ausgewählte Projekt ein.
- **Projekteinstellungen** (`updateProject`) — aktualisiert den registrierten Repository-Pfad und listet angehängte Stack-Konfigurationen auf.
- **Projekt entfernen** (`removeProject`) — hebt die Registrierung des Projekts auf, ohne Dateien auf der Festplatte zu löschen. Das Entfernen bleibt deaktiviert, solange `runningStacks > 0` gilt, bis alle laufenden Stacks in diesem Projekt gestoppt sind.

### System {#system}

Öffnen Sie `/system`, um den Host zu untersuchen, auf dem ein Daemon läuft. **Host** wählt den verbundenen Daemon oder einen registrierten Mesh-Node aus, sofern Ihre Rolle Remote-Lesevorgänge zulässt. Der ausgewählte Node und der Detail-Tab sind in der URL enthalten. Jeder Messwert nennt den meldenden Host, den Erfassungszeitpunkt und die Dauer. **Live** fragt alle fünf Sekunden ab, solange der Tab sichtbar ist. Pausieren Sie den Live-Modus, um Werte zu vergleichen, oder nutzen Sie **System-Snapshot aktualisieren** für eine einzelne Messung.

In Omnitron 0.4.15 öffnet **Speicher untersuchen** die Hardware-Messwerte, wenn der ausgewählte Host einen Fehler meldet. Auf dem Tab **Speicher** bleiben Hardwarezustand und Dateisystemkapazität unabhängig voneinander sichtbar. Sie können sehen, wie viele Mirror-Mitglieder synchron sind, selbst wenn ein Dateisystem noch reichlich freien Speicherplatz hat. Siehe [Degradierten Mirror diagnostizieren](diagnostics.md#host-storage-health).

Der Controller fragt den ausgewählten Node über das authentifizierte Mesh nach dessen eigenem Snapshot. Beide Seiten müssen diesen Lesevorgang unterstützen. Wenn ein älterer Node die Mesh-Anmeldeinformationen ablehnt, nennt die Seite den Node und die zu prüfende Berechtigung. Ein Viewer kann einen Node auswählen. Die Node-Anmeldeinformationen können nur für den eigenen Host antworten.

CPU-Last, zugesicherter Arbeitsspeicher, der am stärsten ausgelastete Mount und Netzwerkdurchsatz teilen sich eine kompakte Übersicht. **Übersicht** umfasst Host- und Daemon-Uptime, Prozessspeicher, den gemeldeten Build und eine aufklappbare Auslastung pro Kern. **Speicher** listet alle gemeldeten Mounts nach Auslastung mit ihren verfügbaren Bytes auf. **Netzwerk** listet die gemeldeten externen Schnittstellen mit beiden IP-Familien und der Verbindungsgeschwindigkeit auf. Bei aktualisierten Peers aggregiert die Rate aktive externe Schnittstellen, sobald Messproben verfügbar sind. Ältere Peers melden ihren ursprünglichen Umfang der Netzwerkmessung.

Ein partieller Snapshot nennt jeden fehlenden Collector und den zugehörigen Grund. Ein nicht erreichbarer Peer behält seine letzte eigene Beobachtung mit einer Warnung bei. Ein Host-Wechsel löscht die vorherige Messung. Ein Snapshot, der älter als 15 Sekunden ist, wird als veraltet markiert. Eine Remote-Uhr, die mehr als 15 Sekunden vorgeht, wird separat gemeldet. CLI und Agents können denselben Snapshot mit `omnitron --json system --node <id>` abrufen.

### Dashboard-Builder {#dashboard-builder}

Öffnen Sie `/dashboard-builder`, wählen Sie ein Dashboard aus und klicken Sie dann auf **Layout bearbeiten**. Über **Panel hinzufügen** können Sie Anwendungsanzahlen und Ressourcensummen, gespeicherte CPU- oder Speicherverläufe, Fehler und Neustarts, Controller-Runtime oder auslösende Alarme auswählen. Legen Sie Titel, Breite und optional den exakten Anwendungsnamen fest. Ein Anwendungs-Panel folgt dem ausgewählten Projekt und Stack. Controller-Panels weisen ihren Geltungsbereich explizit aus.

Nutzen Sie die Optionen eines Panels, um es zu bearbeiten, nach vorne oder hinten zu verschieben (einschließlich direkter Verschiebungen per Tastatur mit Konfliktschutz gegen gleichzeitige Layout-Bearbeitungen) oder zu entfernen. Diese Aktionen funktionieren über die Tastatur. Auf schmalen Bildschirmen ordnen sich die Karten einspaltig an. Die Aktion **Daten** eines Diagramms öffnet die exakten zugrunde liegenden Beobachtungen. Verlaufsdiagramme verwenden gespeicherte Messproben mit ihren ursprünglichen Zeitstempeln. Fehlende Messproben hinterlassen Lücken. Eine nicht verfügbare Quelle oder fehlende Berechtigung wird auf dem betroffenen Panel angezeigt. Eine fehlgeschlagene Alarmanfrage darf nicht zu einem Zählerstand von null führen.

Wenn **Live** pausiert ist, liest die Auswahl einer anderen Datenquelle oder eines anderen Verlaufsfensters diese einmalig ein. **Aktualisieren** fordert eine weitere Beobachtung an.

**Dashboard-Optionen → Einstellungen** ändert den Namen, das Aktualisierungsintervall und das Verlaufsfenster. **Neues Dashboard** startet ein leeres Board. **Duplizieren** erstellt ein unabhängiges Layout. **Layout exportieren** und **Layout importieren** übertragen versioniertes JSON zwischen Browsern. Importe validieren das Layout und legen ein separates Dashboard an. Layout-Bearbeitungen werden in diesem Browser gespeichert. Wenn der Speicher einen Schreibvorgang ablehnt, exportieren Sie das Sitzungs-Layout vor dem Schließen. Das Dokument enthält Panel-Definitionen und Filter. Messwerte und Berechtigungen stammen von der empfangenden Console.

### Einstellungen {#settings}

`/settings` nutzt vier Prism-Tabs für das angemeldete Konto und browserlokale Benachrichtigungseinstellungen:

- **Allgemein** — zeigt das aktuelle Kontoprofil (Benutzername, Anzeigename, Rolle, Benutzer-ID) zusammen mit der Karte **Backend-Runtime** (`BackendRuntimeCard`).
- **Sicherheit** — Self-Service-Passwortänderung, die clientseitig mit `consolePasswordError` validiert wird, bevor `OmnitronAuth.changePassword` aufgerufen wird.
- **Sitzungen** — listet aktive Sitzungen aus `OmnitronAuth.getActiveSessions` auf, markiert die `current`-Sitzung, widerruft einzelne nicht-aktuelle Sitzungen über `OmnitronAuth.signOut` und stellt **Alle anderen widerrufen** bereit, wenn mehr als eine weitere Sitzung aktiv ist.
- **Benachrichtigungen** — browserlokale (`localStorage`) Umschalter für Desktop-Benachrichtigungen (wobei beim Aktivieren die Browser-Berechtigung `Notification` angefordert wird), akustische Alarme und den minimalen Schweregrad-Schwellenwert (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Die Designauswahl (**Hell**, **Dunkel**, **Systemdesign verwenden**) befindet sich im Header-Menü **Konto** statt in einem separaten Einstellungs-Tab.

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

Das Zugriffstoken wird im `sessionStorage` unter dem Schlüssel `omnitron_token` (über `SessionTokenStorage` von Prism) vorgehalten. Beim Abmelden wird es gelöscht und `OmnitronAuth.signOut({ sessionId })` aufgerufen. Die Methoden `signIn`, `validateToken`, `validateSession`, `refreshSession` und `signOut` deklarieren anonymen Transportzugriff. Sitzungs-IDs bleiben Bearer-Anmeldeinformationen; eine authentifizierte Abmeldung prüft zusätzlich die Eigentümerschaft.

## RBAC in der Benutzeroberfläche {#rbac-in-the-ui}

Die Webapp verwendet die drei menschlichen Rollen des Daemons (`viewer`, `operator`, `admin`) über `OmnitronAccess.describe()`. Die Antwort wird aus den aktiven RPC-Dekoratoren und Autorisierungsregeln erstellt. Es gibt keine unabhängig gepflegte Rollenmatrix im Browser.

| Bereich | Verhalten |
| --- | --- |
| Navigation und geschützte Seiten | Werden nur angezeigt, wenn die zugrunde liegende Lesemethode gewährt ist (`/audit` erfordert sowohl `OmnitronAudit.available` als auch `OmnitronAudit.list`; projektbezogenes `/pipelines` erfordert `OmnitronPipelines.listWorkspace`; `/backups` erfordert eine beliebige `OmnitronBackups`-Leseberechtigung) |
| Änderungssteuerelemente und Dialoge | Werden ausgeblendet, wenn die entsprechende RPC-Fähigkeit fehlt |
| Access | Zeigt die Methodenberechtigungen des aktuellen Kontos; Administrator-Kontosteuerungen erfordern eigene Berechtigungen |
| SSH-Workspace | Nur für Administratoren, mit Live-Sitzungs- und Eigentümerschaftsprüfungen bei jeder Operation |
| Einstellungen | Konten-/Sitzungseinstellungen und Passwortänderungen des aktuellen Kontos |

`useAccess()` und `Can` konsumieren typisierte `service.method`-Fähigkeiten; `AccessBoundary` nutzt den reinen Guard-Authentifizierungseinstieg von Prism. Eine fehlende oder fehlgeschlagene Überprüfung gewährt nichts. Der Daemon erzwingt jede Anfrage unabhängig. Siehe [Console-Zugriff](./access.md) für Grenzen und Erweiterungspunkte.

## Echtzeit-Ereignisfluss {#real-time-event-flow}

Die Webapp verwendet `OmnitronEvents` für Live-Aktualisierungen:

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

Die Webapp abonniert über einen einzelnen `DaemonWsClient` (`src/netron/ws-client.ts`), der den gemeinsamen Echtzeit-Store speist. Die Statusleiste hält während der gesamten authentifizierten Console eine Subscription aufrecht, einschließlich beim direkten Einstieg in Access, Files oder Terminal. Seiten-Subscriptions teilen sich dieselbe Verbindung; das Verlassen einer Seite trennt die Statusleiste nicht.

**Live** bedeutet, dass sowohl Authentifizierung als auch Ereignis-Subscription erfolgreich waren. **Polling** bedeutet, dass Push nicht verfügbar ist und begrenztes Polling Aktualisierungen liefert. Das Freigeben des letzten Konsumenten setzt den Verbindungszustand sofort zurück; eine zuvor verbundene Seite kann keine veraltete Live-Anzeige zurücklassen. Abmeldung und widerrufene Sitzungen schließen ihre Subscriptions. Diese Regeln gelten für jede autorisierte Rolle.

## Build- und Ausführungsmodi {#build--run-modes}

### Entwicklungsmodus {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Der RPC-Client verwendet eine relative `baseUrl`, sodass der Vite-Dev-Server
die Anfragen an den Daemon weiterleitet (siehe `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (Daemon-HTTP) und `/ws` → der Netron-WebSocket-Transport
des Daemons auf `:9802`. Der Daemon muss bereits laufen (`omnitron up`).

Der Dev-Server läuft bewusst auf `9810`, außerhalb des Bereichs `9800`–`9803`.
Früher forderte er `9802` an — den WebSocket-Port des Daemons —, sodass er
nicht starten konnte, während der Daemon lief, mit dem er kommunizieren sollte,
und sein eigener `/ws`-Proxy auf sich selbst zurückverwies. Melden Sie sich mit demselben Konto an, das Sie auch für den
Production-Build verwenden — die Migration `001_initial_schema` legt beim ersten Daemon-Start einen einzelnen Benutzer
`admin` mit dem Passwort `admin` an, und das
Passwort muss vor einer externen Freigabe über Settings → Security geändert werden. Solange diese Standard-Zugangsdaten verwendet werden, fällt der Console-Start auf Loopback zurück. Ein Master verweigert die öffentliche TCP/HTTP/WebSocket-Registrierung, bis die Anmeldedaten-Prüfung bestätigt, dass die Standard-Zugangsdaten nicht mehr akzeptiert werden; auch eine nicht verfügbare Prüfung verweigert die Veröffentlichung.

### Production-Build {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Das kompilierte Bundle landet in `webapp/dist/`. Es wird **nicht** direkt
vom Daemon ausgeliefert — `omnitron webapp start` startet einen
`omnitron-nginx`-Container, der `dist/` einhängt, auf `:9800` bereitstellt
und `/netron/*` per Reverse-Proxy an den HTTP-Listener des Daemons (`:9801`)
sowie `/ws` an dessen WebSocket-Transport (`:9802`) weiterleitet.

Ein laufender nginx-Container kann dieses Verzeichnis direkt lesen. Für die Validierung,
während die Console Datenverkehr bedient, verwenden Sie den [isolierten Build](#publishing-console-updates)
aus dem Root-Verzeichnis des Omni-Repositories. Das Ausgabeverzeichnis muss neu sein.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktivieren Sie Backend und Frontend gemeinsam, wenn eine Änderung RPC-Dienste hinzufügt.
`OmnitronAccess` und `OmnitronTerminal` werden beim Start des Masters registriert;
das bloße Kopieren von Browser-Assets kann sie nicht aktivieren. Planen Sie den Neustart des Daemons unter Berücksichtigung
überwachter Workloads, überprüfen Sie die neuen Dienste über die CLI und wechseln Sie dann die
ausgelieferten Assets. Halten Sie das vorherige Frontend für ein Rollback bereit.

Erfassen Sie vor dem Neustart den Status jeder Anwendung und den Zustand ihrer Kindprozesse,
nicht nur die aggregierte Anzahl der Online-Prozesse. Prüfen Sie, ob native ausführbare Dateien noch vorhanden sind,
ob der installierte Abhängigkeitsgraph die vorgesehene Titan-Instanz auflöst und
ob unveränderliche Runtime-Prüfungen erfolgreich sind. Langlebige Prozesse können weiterhin gesund bleiben,
obwohl ihre Abhängigkeiten auf der Festplatte inzwischen mit einem Neustart unvereinbar geworden sind.

Bewahren Sie das vorherige Backend, Frontend, die Konfiguration, einen konsistenten Datenbank-Snapshot,
Lockfiles und die tatsächlichen Abhängigkeitsartefakte auf. Eine Quellcode-Revision oder ein
Hash-Manifest allein kann eine nicht archivierte, im Entwicklungsmodus verlinkte Runtime nicht rekonstruieren.
Ersetzen Sie nicht den alten Integritäts-Hash eines Experiments, um neue Abhängigkeiten zuzulassen;
registrieren Sie eine eigenständige Fortsetzung und behalten Sie die bisherigen Ergebnisse bei.

Überprüfen Sie nach der Aktivierung die effektiven Berechtigungen mit `omnitron access show`,
vergleichen Sie jeden zuvor laufenden Prozess mit der Baseline und prüfen Sie neben dem Prozessstatus
auch den Anwendungszustand (Health). Testen Sie Admin-, Operator- und Viewer-Ansichten,
den Widerruf von Sitzungen sowie eine unabhängig verifizierte SSH-Verbindung. Vergewissern Sie sich, dass
Änderungen an Vertrauensstellungen und Terminal-Lifecycle-Ereignisse im Audit erscheinen. Entfernen Sie temporäre
Testkonten und schließen Sie Test-Shells nach der Überprüfung.

### Webapp öffnen {#open-the-webapp}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron webapp build` | Bundle kompilieren (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Den `omnitron-nginx`-Container für statische Dateien + Gateway starten (`-f`/`--force` erstellt ihn neu) |
| `omnitron webapp stop` | Den nginx-Container stoppen und entfernen |
| `omnitron webapp status` | Melden, ob der Console-Container läuft / gesund ist |
| `omnitron webapp open` | Die laufende Webapp im Systembrowser öffnen (startet sie zuerst, falls gestoppt) |

Alle Lifecycle-Befehle der Console unterstützen `--json` mit genau einem strukturierten Ergebnis und
ohne Fortschrittstexte. Ein fehlgeschlagener Folgeschritt nach erfolgreichem Start wird als
`outcome: "applied"` gemeldet, anstatt zu implizieren, dass die Console wieder gestoppt wurde.
Verwenden Sie `omnitron --json webapp status`, um den beobachteten Container-Zustand zu prüfen;
siehe [CLI-Ausgabe und Lifecycle-Ergebnisse](./cli.md#webapp-console-ui).


## Projektwechsler {#project-switcher}

Die Kopfzeile zeigt den durch die aktuelle URL benannten Workspace an. Nutzen Sie das Workspace-Menü, um ein Projekt erneut aufzurufen. Das Öffnen eines Links zu einem anderen Projekt führt Sie zum Eigentümer der Ressource, auch in einem neuen Tab. Die Zurück-Schaltfläche des Browsers kehrt zur vorherigen Adresse und deren Stack-Filter zurück.

## Leere und nicht verfügbare Daten {#empty--error-states}

Eine abgeschlossene Bestandsaufnahme mit null Einträgen zeigt einen Leerzustand an. Ein initialer
Lesefehler zeigt den entsprechenden Fehler sowie eine Aktion zum erneuten Versuch an. Schlägt eine Aktualisierung nach einem
früheren Erfolg fehl, kennzeichnen Seiten, die den letzten beobachteten Wert beibehalten, diesen als veraltet.
Eine Zugriffsverweigerung löscht geschützte Messwerte in der betroffenen Ansicht. Eine verspätete Antwort
aus der vorherigen Ansicht kann diese nicht wieder befüllen. Prüfen Sie den aktuellen Workspace
und die Berechtigung, bevor Sie es erneut versuchen.

## Performance-Eigenschaften {#performance-characteristics}

- **Code-Splitting** — jede Seite wird über `React.lazy` geladen.
- **HMR** — Vite + SWC; im Entwicklungsmodus sofort verfügbar.
- **Polling + Push** — Seiten fragen den Daemon in einem Intervall ab und
  der gemeinsame `zustand`-Echtzeit-Store wendet gepushte Ereignisse an; keine
  TanStack-/React-Query-Cache-Schicht. `usePolledResource` und
  `usePollingEffect` binden das Polling in `useLayoutEffect` (und aktualisieren Callback-Refs
  erst nach abgeschlossenen Renders), sodass React `<Suspense>` Timer trennt und
  Hintergrund-Lesevorgänge pausiert, während eine Ansicht pausiert oder ausgeblendet ist, und gemountete
  Inventar-Reader während Abfragen in der Layout-Phase verfügbar bleiben.
- **WebSocket** für `OmnitronEvents`-Abonnenten — ein
  `DaemonWsClient`-Socket pro Tab.

## Neue Seite hinzufügen {#adding-a-new-page}

1. Legen Sie die Seite unter `src/pages/` ab und registrieren Sie ihre Lazy-Route in `src/routes/index.tsx`.
2. Deklarieren Sie den System- oder Projekt-Scope der Seite, die erforderlichen RPC-Berechtigungen und die Unterstützung für Stack-Filter in `src/routes/navigation.tsx`. Seitenleiste, Befehlspalette und Route-Guard lesen dieselbe Definition. Verwenden Sie den gemeinsamen Workspace-URL-Builder für Links zu Ressourcen.
3. Lesen Sie über den typisierten Netron-Dienst in `src/netron/client.ts`. Nutzen Sie das gemeinsame Inventar für Projektdaten und `usePolledResource` für unabhängig aktualisierte Werte.
4. Testen Sie den direkten Einstieg, Workspace-Wechsel sowie die am geringsten privilegierte Rolle, die die Seite nutzen darf.

## Anti-Patterns {#anti-patterns}

- **Secrets in `localStorage` speichern.** Verwenden Sie dort nur das Auth-Token;
  für echte Secrets ist `OmnitronSecrets` des Daemons der richtige
  Ort.
- **Polling statt Abonnieren.** Wenn `OmnitronEvents`
  die Änderung bereits aussendet, nutzen Sie dieses Ereignis — das erspart dem Daemon viele
  RPC-Roundtrips.
- **`AuthGuard` umgehen.** Jede geschützte Route sollte
  vom `<AuthGuard>`-Wrapper umschlossen sein; Ad-hoc-Authentifizierungsprüfungen pro Seite
  driften mit der Zeit auseinander.
- **Den Daemon direkt mit `fetch` aufrufen.** Verwenden Sie die typisierten
  Service-Proxys aus `src/netron/client.ts` — sie übermitteln das
  Bearer-Token und bieten Ihnen End-to-End-Typen aus den Daemon-DTOs.

## SSH- und Rollenverwaltung {#ssh-and-role-administration}

Der [SSH-Workspace](./terminal.md) bietet unabhängige Terminal-Tabs, geteilte Ansicht, Suche, Überprüfung vor dem Einfügen und einen gemeinsamen CLI-/Backend-Lifecycle über Xec. Er wird per Lazy-Loading geladen und bleibt nach der ersten Nutzung über Navigationswechsel hinweg gemountet.

[Access](./access.md) zeigt jeder menschlichen Rolle die Richtlinie des laufenden Daemons an. Administratoren können Konten erstellen, Rollen ändern und Sitzungen widerrufen. Kontoänderungen und die zugehörigen Audit-Einträge werden gemeinsam festgeschrieben (Commit); Abfragen des Kontoverzeichnisses geben niemals Passwort-Hashes oder Zweitfaktor-Secrets zurück.

## Kompakte Navigation und Scrollen {#compact-navigation-and-scrolling}

Console-Seiten verwenden einen einzigen Breadcrumb-Pfad für Standort und Navigation. Eine ausgeblendete Überschrift der ersten Ebene sowie der Titel des Browser-Tabs behalten den Seitennamen für die Barrierefreiheit bei. Übergeordnete Breadcrumbs nutzen clientseitiges Routing, sodass beim Navigieren zwischen Bereichen eingehängte Workspaces und deren SSH-Sitzungen erhalten bleiben. Seitenaktionen bleiben neben dem Pfad; Inhaltsüberschriften kennzeichnen weiterhin Karten und Unterabschnitte.

Der aktive Eintrag in der Seitenleiste kennzeichnet den Bereich, zu dem die geöffnete Ressource gehört. Übergeordnete Breadcrumbs verlinken auf Bestandsübersichten, die der Operator lesen darf. Die Zurück-Schaltfläche des Browsers stellt die verweisende Seite mit ihrem ursprünglichen Workspace und Filter wieder her.

Die Anwendungs-Shell nutzt den verfügbaren Viewport aus. Kopfzeile, Navigation und Statusleiste bleiben innerhalb des Fensters, während gewöhnliche Seiten im Hauptbereich scrollen. SSH-Bereiche und die Topologie-Zeichenfläche verwalten ihr eigenes internes Scrollen. Auf schmalen Bildschirmen blendet die Statusleiste sekundäre Details schrittweise aus, behält jedoch den Verbindungs- und Anwendungsstatus bei. Prism-Theme-Tokens liefern die Farben für Terminal-Hintergrund, Text, Cursor und Auswahl.


### Feedback für Operationen {#feedback-for-operations}

Vom Benutzer ausgelöste Vorgänge reagieren sofort an ihrem Auslösepunkt. Der gemeinsame `OperationStatus` der Console zeigt den Namen der Operation, den relevanten Kontext und die verstrichene Wartezeit an; MUI-Lade-Buttons verhindern wiederholte Übermittlungen. Nach zehn Sekunden weist der Status ausdrücklich darauf hin, dass weiterhin auf eine Bestätigung gewartet wird. Dabei handelt es sich um Warteindikatoren, nicht um Fortschrittsschätzungen. Screenreader erhalten den Operationsstatus ohne sekündliche Sprachausgabe; Einstellungen für reduzierte Bewegung werden berücksichtigt.

Das Herstellen und Schließen von SSH-Verbindungen, das Öffnen und Speichern von Dateien, Übertragungssteuerungen, Konto- und Rollenänderungen, Stack-Importe, das Lesen, Planen und Ändern von Topologien, das Speichern von Automatisierungsdefinitionen, die Release-Bereinigung sowie die manuelle Knotenaktualisierung nutzen dieses Feedback. Fehler verbleiben in dem Dialog oder Workspace, in dem die Operation angefordert wurde. Mutationen werden nicht automatisch wiederholt. Ein Request-Timeout darf nicht als Beleg dafür gewertet werden, dass die Remote-Operation fehlgeschlagen ist oder abgebrochen wurde.

Während einer Aktualisierung im Hintergrund kann die aktuelle autorisierte Ansicht den letzten erfolgreichen Stand beibehalten. Eine explizite Aktualisierung zeigt ihren eigenen Wartezustand an. Übertragungen übernehmen den Byte- und Dateifortschritt vom Daemon; ein Upload, der auf seine Veröffentlichung wartet, gilt nicht allein deshalb als abgeschlossen, weil alle Bytes übertragen wurden.

Der Design-Vertrag für jede neue Aktion lautet gleich: sofortige Rückmeldung, ein wahrheitsgemäßer Wartezustand, ein bestätigtes Ergebnis oder ein handlungsorientierter Fehler sowie Details bei Bedarf. Halten Sie das primäre Feedback neben dem auslösenden Steuerelement und vermeiden Sie doppelte Banner und Dialoge. Ein unbekannter Abschluss ist ein eigenständiger Zustand – niemals ein Erfolg oder ein erfundener Prozentwert. Tastaturfokus und barrierefreie Statusansagen sind Teil der Aktion, kein zusätzlicher Interaktionsmodus.

CLI und Agents müssen dieselben Ergebniskategorien und Diagnose-IDs erhalten wie die Console. Im HTTP-RPC unterscheiden stabile numerische Fehlercodes zwischen verweigertem Zugriff (403), verlorener Identität (401), Konflikten (409) und nicht verfügbarer Autorität (503). Weder ein Lade-Spinner noch eine englische Fehlermeldung stellen einen Automatisierungsvertrag dar.

### Ein aufgeklapptes Log-Ereignis lesen {#reading-an-expanded-log-event}

Ein aufgeklapptes Ereignis setzt die ausgewählte Zeile auf derselben Fläche fort, mit einem schmalen Level-Akzent und ausgerichtetem Kontext, getrennt durch dünne Trennlinien. Mehrzeilige Nachrichten behalten Zeilenumbrüche bei und lange Tokens werden innerhalb des Viewports umgebrochen. In schmalen Fenstern rückt die Nachricht unter Zeitstempel, Anwendung und Level, und Metadatenfelder werden gestapelt dargestellt.

Mit **Enter** oder der **Leertaste** auf der Zeile wird das Ereignis aufgeklappt. **Escape** klappt das Ereignis wieder zu und setzt den Fokus zurück auf das Aufklappelement. Anwendungsfelder, Ereignis- und Erfassungszeiten, Quell-Stream, Trace und Labels bleiben lesbar, ohne dass eine JSON-Karte geöffnet werden muss. **Raw event** legt den vollständigen Originaldatensatz einschließlich Erfassungssequenz und Empfangs-Metadaten offen. **Copy JSON** kopiert diesen Datensatz und meldet Fehler der Zwischenablage mit einem Fallback auf auswählbaren Text.

### Tabellen, Filter und Overlays {#tables-filters-and-overlays}

Die gemeinsamen Prism-Komponenten `Table` und `AdminDataTable` kapseln horizontales Scrollen innerhalb von `TableViewport`. Fokussieren Sie einen benannten Tabellenbereich, um mit der Tastatur zu scrollen; Zeilen mit `onRowClick` akzeptieren ebenfalls Enter und die Leertaste, ohne verschachtelte Links oder Schaltflächen abzufangen. Die Paginierung bleibt außerhalb der scrollenden Zeilen und ordnet sich neu an, wenn ihr Container schmal ist. `maxHeight` begrenzt die Zeilen, nicht die Paginierung. Die Console gibt breiten Betriebstabellen eine lesbare Mindestbreite, anstatt deren Spalten in das Fenster zu zwängen.

Das Audit ist ein ausschließlich Administratoren zugänglicher Verlauf von Control-Plane-Aktionen über alle Projekte hinweg; die Workspace-Auswahl schränkt ihn nicht ein. Ressourcen-, Aktions- und Akteursfilter sind explizit. Jede Zeile zeigt einen kompakten Zeitstempel, die Aktion, das Ergebnis und den Akteur. Klappen Sie die Zeile per Klick, Enter oder Leertaste auf, um genaue Uhrzeit, Ressource, Herkunft und strukturierte Details über denselben Feld-Renderer wie bei Anwendungs-Logs zu lesen. Mit Escape werden die Details wieder eingeklappt. Lange Bezeichner werden innerhalb der Zeile umgebrochen.

Akteur-Badges behalten die Unterscheidung zwischen **Local client** (`omnitron-local`, CLI oder MCP, die über den privaten Unix-Socket zugelassen wurden), **System** (eine eigene Aktion des Daemons), **Service** (ein weiterer Control-Plane-Principal) und **User** (ein Console-Konto) bei. Die vollständige gespeicherte Identität bleibt in den Details verfügbar; ein Badge erfindet keinen Benutzernamen und führt keine unterschiedlichen Principals zusammen.

**Load older** friert die sichtbare Seite ein und folgt der ID des letzten Eintrags. Der Server sortiert gleiche Zeitstempel nach der ID und vergleicht Zeitstempel innerhalb von PostgreSQL, sodass die geringere Zeitstempelpräzision von JavaScript keine Datensätze überspringen kann. **Resume** oder **Refresh** kehrt zur neuesten Seite zurück. Ein gelöschter Cursor erfordert eine Aktualisierung; ein nicht verfügbarer Verlauf wird nicht als leerer, intakter Audit-Pfad dargestellt. Strukturierte Details sind begrenzt und Zugangsdaten werden sowohl beim Schreiben als auch beim Lesen geschwärzt, einschließlich verschachtelter Arrays aus älteren Datensätzen. Historische `[object]`-Platzhalter können Informationen, die nie gespeichert wurden, nicht wiederherstellen.

Der Zugriffsbereich nutzt ein kompaktes Kontoaktionsmenü, eine einklappbare Rollenreferenz und eine löschbare Berechtigungssuche mit explizitem Zustand für fehlende Treffer. Berechtigungen stammen weiterhin vom Daemon; eine visuelle Neuanordnung ändert nichts an der Policy.

Formulare und Menüs erben die MUI-Überschreibungen von Prism. Dialoge füllen kleine Viewports mit `100dvh` aus; ihr Inhalt scrollt, während Aktionsschaltflächen erreichbar bleiben. Lange Menübeschriftungen brechen um, Formularpaare stapeln sich in kleinen Fenstern, und sekundäre Kontoaktionen geben beim Schließen den Tastaturfokus an ihren Auslöser zurück. Öffnen Sie einen Bestätigungsdialog, um eine Operation zu prüfen; das bloße Öffnen eines Menüs oder Formulars führt sie noch nicht aus.

Die Workspace-Auswahl verwendet dasselbe MUI-Menü und dieselben Prism-Abstände wie Zeilenaktionen, Select-Steuerelemente und Kontextmenüs. Menügruppen haben symmetrische Trennlinienabstände, und das Menü scrollt innerhalb des Viewports als ein einziger Tastaturbereich. Die Pfeiltasten bewegen den Fokus zwischen den Einträgen; Pos1/Ende erreichen die jeweiligen Enden. **Add project** öffnet das vorhandene Registrierungsformular und wird nur mit `OmnitronProject.addProject` angeboten; das Öffnen des Formulars registriert noch nichts.

Führen Sie alle Console-Tests mit `pnpm --dir apps/omnitron/webapp test` aus. Dieser Befehl umfasst sowohl `test/webapp` als auch kolokierte `webapp/src`-Tests unter Verwendung derselben Aliase wie die Paket-Suite, einschließlich realer Verbindungspunkte von Topologieknoten.

Die Console übergibt das gemeinsame `omnitronTheme` von Prism an `PrismProvider`. Das Theme liefert die hellen und dunklen Oberflächen, Komponentengeometrien und Interaktionszustände.

## Automatisierungs-Workspace {#automation-workspace}

Administratoren nutzen **Pipelines**, um Task-Abhängigkeiten zu bearbeiten, Ausführungsziele auszuwählen und eine genaue Definition vor dem Start eines Durchlaufs zu prüfen. Öffnen Sie einen aufgezeichneten Durchlauf, um seine Schritte und Ausgaben zu inspizieren. [Pipeline-Ausführung und -Wiederherstellung](./automation.md)

**Flows** verbindet Quellen, Entscheidungen und Ausgaben. Ein Administrator kann ein Beispielereignis testen und die vorgeschlagene Auswirkung prüfen, bevor der Graph im ausgewählten Workspace aktiviert wird. [Ereignis-Flow erstellen](./flows.md)

**Agent Studio** verbindet einen Operator über lokale Subscription-Konnektoren mit einem Team. Im System-Workspace kann ein Interview einen Projekt-Starter empfehlen. In einem Projekt-Workspace gehört die Konversation zu diesem Projekt und kann auf einen einzelnen Stack beschränkt werden. Der Operator prüft den Vorschlag. Dateierstellung und Deployment nutzen die Berechtigungen und den Prüfprozess der jeweiligen Dienste. [Agent Studio ausprobieren](./studio.md#try-agent-studio)

## Watch-Konfiguration {#watch-configuration}

Das erneute Aktivieren von Watch verwendet die zuletzt akzeptierte Boot- oder Reload-Konfiguration des Daemons, einschließlich einer aus einem registrierten Projekt ausgewählten Konfiguration. Es wird keine unabhängige Konfiguration aus dem Arbeitsverzeichnis des Aufrufers neu gesucht. Build-Watcher für registrierte Anwendungen erscheinen in demselben Watch-Status wie klassische Datei-Watcher.

Das Einlesen von Definitionen, initiale Builds und Watch-Rebuilds lösen Compiler-Quelllabels und Diagnosen relativ zum Quelleinstiegspunkt auf. Sie hängen nicht vom Arbeitsverzeichnis des Controller-Prozesses ab. Quellcode von Workspace-Paketen wird unter derselben Auflösungsrichtlinie kompiliert; installierte Pakete behalten ihre Runtime-Abhängigkeitsidentität bei.


## Datei-Workspace {#file-workspace}

[Dateien](./files.md) bietet zwei unabhängige Knotenstandorte in Tabs, versionsgeprüfte Textbearbeitung und dauerhafte knotenübergreifende Kopien. Prism-Tabs und Tabellen-Viewports teilen sich die Console-Shell; CodeMirror wird erst geladen, wenn ein Dokument geöffnet wird. Schmale Fenster behalten beide Bereiche hinter einem A/B-Umschalter bei. Der Standard-Export ist `/`, begrenzt durch die Administrator-Autorisierung und das OS-Konto des Daemons; die Knotenkonfiguration kann Stammverzeichnisse einschränken, schreibgeschützt machen oder den Zugriff deaktivieren. Die Auswahl eines Verzeichnisses legt explizite Modi für Archivdateien sowie Packen und Wiederherstellen offen, wobei die Formate auf den gewählten Knoten geprüft werden. Der Übertragungsfortschritt unterscheidet zwischen Snapshots, Kodierung, Netzwerk-Bytes, Wiederherstellung und unvollständiger Veröffentlichung; Bereinigungsfehler behalten eine eigene Wiederholungsaktion bei.


## Gemeinsame API-Verträge {#shared-api-contracts}

Console und CLI teilen sich die von `@omnitron-dev/omnitron/dto/services` exportierten Wire-Verträge. Backup-Abdeckung, Audit-Abfragen, Knotenzustand, Rollout-Fortschritt und Release-Build-Fortschritt sind in der gemeinsamen DTO-Schicht deklariert; die Daemon-Implementierungen verwenden dieselben Definitionen. Vorhandene Service-Typexporte bleiben aus Kompatibilitätsgründen verfügbar. Das Typechecking der Console lädt keine Daemon-, Datenbank- oder Service-Implementierungen, und ein Compiler-Graph-Regressionstest erzwingt diese Grenze.

## Console-Updates veröffentlichen {#publishing-console-updates}

In einem Quellcode-Checkout führt `pnpm --filter @omnitron/console build` eine Typprüfung durch und
erstellt das Build vor der Veröffentlichung in einem temporären Verzeichnis. `omnitron webapp build`
verwendet denselben Pfad. Dabei lässt es Vite niemals das Verzeichnis leeren, das nginx ausliefert.

Gehashte Assets werden aufgenommen, bevor das neue HTML atomar ersetzt wird, während das
eingehängte Verzeichnis an Ort und Stelle bleibt. Bestehende URLs können ihre Bytes nicht ändern.
Der Publisher behält mindestens drei Generationen sowie eine siebentägige Schonfrist;
die Bereinigung entfernt nur Dateien, die in seinem Publikations-Ledger verzeichnet sind und deren Bytes
unverändert geblieben sind. Unabhängige Dateien werden niemals entfernt. Das Ledger und ein exklusives
Schreib-Lock liegen neben `dist` außerhalb des Web-Roots. Ein abgebrochener Publisher hinterlässt ein Lock
mit seiner PID zur Überprüfung; vergewissern Sie sich, dass der Prozess beendet wurde, bevor Sie es entfernen.

Der Runtime-Freezer lehnt ein Paket ab, das ein `webapp`-Verzeichnis ohne
`webapp/dist/index.html` enthält. Binden Sie vor dem Einfrieren die vollständig vorab erstellte Console ein;
ein bewusst headless betriebenes Paket lässt `webapp` vollständig weg. Verändern Sie niemals eine versiegelte
Runtime, um fehlende Assets hinzuzufügen: Bereiten Sie ein vollständiges Artefakt vor, prüfen Sie es,
aktivieren Sie es anschließend über den [Backend-Handoff](./backend-handoff.md)-Workflow und
gleichen Sie den Console-Container mit `omnitron webapp start` ab.

Nur erfolgreiche Asset-Antworten werden zwischengespeichert: Inhaltsgehashte URLs sind unveränderlich;
nicht gehashte Assets erfordern nach einer Stunde eine Revalidierung. Fehlgeschlagene Antworten, einschließlich
fehlender Chunks (404), verwenden `Cache-Control: no-store`. Dies verhindert, dass eine vorübergehend
fehlende Datei einen Browser nach der Wiederherstellung auf einer fehlgeschlagenen Route festhält. Browser,
die solche Fehler aus älteren Versionen zwischengespeichert haben, erfordern möglicherweise ein erzwungenes Neuladen.

Ein geöffneter Tab behält sein geladenes Build bei. Console vergleicht seine Build-ID mithilfe des
[Prism-Update-Monitors](../frontend/prism/components.md#update-notices) mit der
Version in `/console-version.json`.
Zwei Hinweise bieten aus unterschiedlichen Gründen **Reload** (Neu laden) an:

- **Console update available.** Der Server hat eine andere Build-ID gemeldet.
- **This page could not load.** Eine Ressource konnte nicht geladen werden. Prüfen Sie die
  Verbindung, bevor Sie davon ausgehen, dass ein neues Build verfügbar ist.

Bei einer fehlgeschlagenen Route bleiben geöffnete Editoren und Terminals eingehängt. Speichern Sie Ihren Entwurf
und prüfen Sie ausstehende Vorgänge, bevor Sie **Reload** wählen. Der Schutz vor ungespeicherten Änderungen
des Dateieditors gilt auch für ein explizites Neuladen. Console
aktualisiert die Seite nicht automatisch und wiederholt keinen Befehl.

Verwenden Sie im Omni-Quellcode-Stammverzeichnis `pnpm exec xec build-console --out-dir`
mit einem neuen Zielpfad, um einen Kandidaten zu prüfen, zu bündeln und zu stempeln. Um
aus einem geprüften Checkout heraus zu veröffentlichen, führen Sie den folgenden Befehl aus. Er erstellt das Build erneut
und aktualisiert das Verzeichnis `webapp/dist` dieses Checkouts.

```bash
pnpm exec xec build-console
```

Bewahren Sie den vorherigen geprüften Checkout, das Lock und die Assets für eine Wiederherstellung auf. Ein reines Console-Update startet weder den
Daemon noch Anwendungen oder Experiment-Worker neu. Das Aktualisieren von Backend-Code bleibt ein
separater [Daemon-Wartungsvorgang](./daemon.md#updating-a-source-runtime).

Console konfiguriert die von Prism verwendete Diagramm-Engine mit den Linien-/Flächen- und Balken-Renderern,
Legenden, Tastaturinteraktion, Symbolleiste, Exporten und Annotationen.
Andere Prism-Konsumenten behalten ihre Standard-Engine bei. Fügen Sie weitere Diagramm-Imports in
`src/charts.ts` von Console hinzu, wenn Sie einen anderen Diagrammtyp einführen. MUI/Emotion-Chunks
bewahren die Initialisierungsreihenfolge des Quellcodes; testen Sie die gebaute App nach Änderungen an den
Chunking-Regeln im Browser und verlassen Sie sich nicht nur auf einen erfolgreichen Exit-Code des Bundlers.

Die Publisher-Regressionssuite deckt unterbrochenes Ersetzen von HTML, bestehende
Assets in geöffneten Tabs, Konflikte bei unveränderlichen URLs sowie begrenzte Aufbewahrung ab. Führen Sie sie mit
`pnpm --filter @omnitron-dev/omnitron test:console-publication` aus.

### Historische Abdeckung in der Node-Diagnose {#historical-coverage-in-node-diagnostics}

Der Replikationsmesswert trennt eine intakte aktuelle Warteschlange von der Abdeckung aus der Zeit,
bevor dauerhafte Empfangsbestätigungen existierten. Klappen Sie **History before receipts · coverage and gaps** auf,
um für jeden geprüften Quellbereich die überprüften/erwarteten Zeilen, vorhandenen und wiederhergestellten
Datensätze, den Verifizierungszeitpunkt, die beibehaltene Genauigkeit sowie nicht verfügbare frühere Verläufe einzusehen.
Dies nutzt dieselben Nachweise wie `omnitron node check`; siehe das
[Wiederherstellungsverfahren](./cluster.md#history-before-delivery-receipts).

Wenn eine geprüfte Wiederherstellung eine bekannte Lücke schließt, zeigt der aufklappbare Bereich deren Begründung,
den Verifizierungszeitpunkt und die separate Nachweisquelle an. Das ursprüngliche Audit bleibt erhalten;
eine ungelöste Warnung wird durch einen erfolgreichen Messwert der aktuellen Warteschlange nicht aufgehoben.


### Live-Log-Tail und vollständiger Verlauf {#live-log-tail-and-complete-history}

Die Anwendungskarte startet mit bis zu 200 Logeinträgen. Mit einem Cursor fragt der
Live-Tail alle zwei Sekunden ein begrenztes Fenster von bis zu 50 passenden
Ereignissen pro Abfrage ab und behält bis zu 2.000 Zeilen im Browser. Ein voll
ausgeschöpftes Fenster wird ausdrücklich markiert: Eine Lastspitze kann das übersteigen, was der Tail anzeigt. Verwenden Sie einen
historischen Zeitraum und Paginierung für den vollständigen gespeicherten Datenbankbestand,
einschließlich verspätet eintreffender Ereignisse mit früheren Quellzeitstempeln. Die Erfassungs-/Journal-
und Datenbank-Bestätigungsindikatoren beschreiben die dauerhafte Speicherung unabhängig von
dieser begrenzten Anzeige. Ein intakter Ingestion-Indikator bedeutet nicht, dass jede
gespeicherte Zeile aktuell auf dem Bildschirm zu sehen ist.


### Releases und aktuelle Deployments {#releases-and-current-deployments}

Die Ansicht **Deployment state** unter „Releases“ und in den Stack-Details kombiniert das bestehende
Projektinventar mit der Deployment-Historie. Sie zeigt die tatsächliche Anzahl laufender/konfigurierter
Anwendungen jedes Stacks sowie die Erreichbarkeit der Nodes. Das zuletzt aufgezeichnete
Deployment wird separat datiert und verlinkt. Die Anzahl der auf dem Controller gespeicherten Artefakte
richtet sich nach dem ausgewählten Projektfilter. Das Erstellen eines Artefakts startet keinen Stack.

**History: test** ist eine neutrale historische Kennzeichnung. **Git: no remote branch** beschreibt
eine Beobachtung aus der Versionskontrolle zum Build-Zeitpunkt, kein lokales Deployment. Prozesse, die
ihr aktuelles Release nicht attestieren, zeigen **Current release not reported** an. Fehlgeschlagene
Lesevorgänge und nicht erreichbare Nodes bleiben unbekannt. Inventar-Aktualisierungen verwenden den gemeinsamen
Workspace-Store erneut; ein Projektwechsel verwirft verspätete Antworten des alten Workspace.

Verifizierte Startbestätigungen erscheinen getrennt von der Deployment-Historie, mit Abdeckung pro Node
und konkreten Gründen für fehlende oder widersprüchliche Nachweise. **Inspect
installed files** startet einen expliziten schreibgeschützten Abgleich mit den aufbewahrten Archiven.
Die Aktion zeigt den Fortschritt an und hält ihr mit Zeitstempel versehenes Ergebnis getrennt von der Startidentität:
geänderte installierte Dateien, mehrdeutige Basis-Releases und nicht unterstützte Node-Backends
werden nicht zu einem verifizierten laufenden Release. Übereinstimmende Einstiegspunkte werden
als Teilprüfungen gekennzeichnet, nicht als vollständige Installationsintegrität.

`omnitron release status <project>` verwendet dasselbe Lesemodell; fügen Sie
`--inspect-installed` für denselben bedarfsweisen Datenträgerabgleich hinzu. Siehe
[Releases und Verifizierung](./releases.md#understand-what-is-built-and-what-is-running)
für die Nachweisgrenzen, das JSON-Format und die Exit-Codes.

## Siehe auch {#see-also}

- [CLI](./cli.md) — dieselbe Bedienoberfläche im Terminal
- [Services-Referenz](./services-reference.md) — jeder RPC, den die
  Webapp nutzt
- [Architektur](./architecture.md) — wo die Webapp angesiedelt ist
- [Prism](../frontend/prism/index.md) — stellt den von der Webapp
  verwendeten `@omnitron-dev/prism/netron`-RPC-Client sowie
  ausgewählte UI-Komponenten bereit (der Großteil der UI basiert auf MUI)
- [netron-browser](../frontend/netron/browser.md) — der zugrunde liegende
  Browser-RPC-Transport, auf dem der Netron-Client von Prism aufbaut
