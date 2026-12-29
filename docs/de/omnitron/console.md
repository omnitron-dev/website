---
sidebar_position: 11
id: "de/omnitron/console"
slug: "/de/docs/omnitron/console"
title: "Webkonsole"
description: "Finden Sie die richtige Anwendung, lesen Sie Readiness und Metriken im Zusammenhang und vergleichen Sie eine Console-Ansicht mit einer schreibgeschützten CLI-Prüfung."
locale: "de"
canonicalId: "omnitron/console"
canonicalSha256: "b5590473f3db9f96"
---

# Webkonsole {#web-console}

Console hilft Ihnen dabei, zwei verschiedene Fragen zu beantworten. **Ist der Prozess online?**
Prüfen Sie seine Instanz und Generation. **Kann er Traffic bedienen?** Untersuchen Sie
die Readiness-Prüfungen der Anwendung und deren aktuellste Beobachtung.

Führen Sie auf einer von Ihnen betriebenen Installation zuerst `omnitron webapp status` aus.
Wenn Console läuft, öffnen Sie die URL aus diesem Bericht und melden Sie sich an. Der Kurzbefehl
`omnitron webapp open` kann zudem eine temporäre Console starten, falls sie gestoppt ist.
Verwenden Sie den Statusbefehl für eine schreibgeschützte Prüfung.

Dieser Leitfaden orientiert sich an [Console 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43/apps/omnitron/webapp).
Sie nutzt dieselben Netron-RPC-Services wie die CLI. Der ausgewählte Workspace
und Ihre Berechtigungen bestimmen, welche Daten und Aktionen verfügbar sind.

## Eine Warnung lesen {#read-a-warning}

Die Screenshots verwenden Beispieldaten aus einem Preview-Build von Console.
Vergleichen Sie Stack, Readiness und Metriken. Wählen Sie ein Bild aus, um es in voller Größe zu öffnen.

<ConsoleGuide hydrate="visible" locale="de" />

1. Vergleichen Sie unter **Sample → staging → Overview** die Bereiche **Process** und **Health**
   für `search`. Alle sieben Anwendungen sind online. Eine meldet eine Warnung.
2. Öffnen Sie **search → Overview**. Vier von fünf Prüfungen sind bestanden. Die Index-Warteschlange
   meldet 42 wartende Dokumente, wobei das älteste vor 35 Sekunden eingereiht wurde.
3. Öffnen Sie **Metrics**. Seit dem Prozessstart haben drei Anfragen einen 5xx-Status
   zurückgegeben. Die Latenz-Kachel deckt 60 Sekunden ab und die Diagramme zeigen fünf
   Minuten. Allein aus dieser Gesamtzahl lässt sich der Zeitpunkt der Fehler nicht bestimmen.
4. Nutzen Sie **View logs** in der Anwendungsübersicht, um das Zeitfenster
   rund um die Warnung zu untersuchen. Prüfen Sie, ob die Warteschlange
   abgearbeitet wird, bevor Sie einen Neustart in Betracht ziehen. Die Anzahl allein sagt nicht aus,
   ob die Indexierung ins Stocken geraten ist.

Für eine zweite Sicht auf denselben Stack nutzen Sie den
[schreibgeschützten Befehls-Builder](./cli.md#inspect-one-stack) mit dem Projekt
`sample` und dem Stack `staging`. Falls einer der Namen von Ihrem aktuellen
Ziel abweicht, wechseln Sie zuerst den Workspace.

### Welchen Start lese ich gerade? {#which-launch}

Lesen Sie in der lokalen Anwendungskarte **Runtime → Generation** zusammen mit dem
Controller-Handle und der Prozess-ID. Eine Anwendung kann ihren Namen über einen
Neustart hinweg behalten. Prüfen Sie diese drei Bereiche, bevor Sie eine Schlussfolgerung ziehen.

| Bereich | Was der Messwert abdeckt | Nächste Schritte |
| --- | --- | --- |
| **Overview** | Prozesszustand und Readiness sind getrennt. Ein Bericht aus einer anderen Generation kann diesen Start nicht verifizieren. | Lesen Sie Warnungen und Fehlschläge zuerst. Wenn der Bericht abgelaufen oder die Aktualisierung fehlgeschlagen ist, prüfen Sie den Zeitstempel, bevor Sie sich auf frühere Ergebnisse verlassen. |
| **Logs** | Der Log-Tail folgt dem lokalen Anwendungs-Handle. Er kann mehrere Starts umfassen. | Vergleichen Sie die Zeitstempel mit dem Startzeitpunkt. Verwenden Sie **Pause**, um ein stabiles Zeitfenster zu lesen, und **Refresh logs**, um einmalig abzurufen. |
| **Metrics** | Das Aggregat gilt für das lokale Handle. Die CPU- und Speicherhistorie erfordert eine separate Berechtigung. | Wählen Sie **History** und dann **Data** für die aktuellsten, durchschnittlichen und maximalen Werte. Ein Gedankenstrich bedeutet, dass kein aktueller Messwert vorliegt. Eine Null steht für eine gemessene Null. |

**View logs** verschiebt den Fokus auf den Tab „Logs“. Setzen Sie ein Lesezeichen für die Anwendungs-URL
mit `?tab=logs` oder `?tab=metrics`. Suchtexte bleiben außerhalb der URL.
Ein Wechsel des Bereichs stoppt die Hintergrundlesevorgänge des vorherigen Bereichs.

## Workspace- und Stack-Kontext {#workspace-and-stack-scope}

**Omnitron** zeigt den Controller und seine lokalen Prozesse. **Projects** öffnet die Registry. Wählen Sie ein Projekt, um mit dessen Stacks, Anwendungen und Deployments zu arbeiten. Seiten wie **Logs** und **Topology** stehen in beiden Workspaces zur Verfügung und zeigen das jeweils zugehörige Inventar.

Angenommen, die Projekte `reports` und `billing` betreiben beide eine Anwendung namens `api` in einem `dev`-Stack. Öffnen Sie in der System-**Overview** die Zeile `reports/dev/api`. Das Ziel ist `/projects/reports/apps/dev/api`. Die Kopfzeile identifiziert das Projekt und in der Seitenleiste ist **Applications** aktiv. Mit Inventarzugriff öffnet der übergeordnete Breadcrumb die Anwendungsliste. Ein geteilter Link, ein neuer Tab und ein Neuladen der Seite verweisen alle auf dieselbe Anwendung. „Zurück“ im Browser führt zurück zu dem Workspace, aus dem Sie gekommen sind.

Wählen Sie **All stacks** für das vollständige Inventar eines Projekts. Wählen Sie einen Stack, um die Listen einzugrenzen, zum Beispiel `/projects/reports/apps?stack=dev`. Stack-Details haben ihre eigene Adresse, etwa `/projects/reports/stacks/dev`. Ein Release gehört zu seinem Build-Projekt und kann Beobachtungen aus mehreren Stacks enthalten. Die Auswahl eines Stacks grenzt diese Beobachtungen ein und legt das anfängliche Deployment-Ziel fest.

Das Workspace-Badge zählt die Stacks des Projekts. Die Fußzeile fasst den aktuellen Kontext zusammen. Auf schmalen Bildschirmen zeigt die Kopfzeile nur den Stack-Namen. Öffnen Sie die Auswahl, um einen langen Namen vollständig zu lesen.

## Konsistente Platzierung von Aktionen {#consistent-action-placement}

Horizontale Karten- und Zeilensteuerelemente platzieren Entfernungsaktionen am vorderen Rand, mit zusätzlichem
Abstand vor regulären Befehlen. Kartenfußzeilen halten diese regulären Befehle
am hinteren Rand zusammen, und Gruppen brechen auf schmalen Bildschirmen um. Reine Symbol-Steuerelemente
benennen ihre Aktion und Ressource für unterstützende Technologien.

Überlaufmenüs verwenden die gemeinsame Komponente `RowActions`: reguläre Befehle zuerst,
destruktive Befehle zuletzt hinter einem Trennstrich. Die Tastaturnavigation folgt dieser
Reihenfolge, und Escape kehrt zum Auslöser zurück. Bestätigungsdialoge behalten „Abbrechen“
vor der expliziten destruktiven Bestätigung. Das Neuordnen von Steuerelementen entfernt niemals
Rollenprüfungen, Eigentümerbeschränkungen, deaktivierte Zustände oder Bestätigungsschritte.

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
| Tabellen | Hoch/Runter, Pos1/Ende, Bild auf/ab | Zeilen durchsuchen; Eingabe öffnet, Leertaste wählt aus, Escape kehrt zum Viewport zurück |
| Dateiliste | Tab / Umschalt+Tab | Panel an der Dateiliste betreten; zwischen A und B wechseln, auch auf schmalen Bildschirmen |
| Dateien | Escape | Zwischen der Dateiliste und ihren Steuerelementen wechseln |
| Dateiliste | Umschalt+Hoch/Runter, Leertaste, Strg/Cmd+A | Auswahl erweitern, Datei umschalten, geladene Einträge auswählen |
| Dateien | Eingabe, Links/Rechts, Alt+Links/Rechts | Öffnen, übergeordnetes/ausgewähltes Verzeichnis, Verzeichnisverlauf |
| Dateien | Strg/Cmd+L | Aktuellen Pfad bearbeiten |
| Dateien | F2, F4, F5, Entf | Umbenennen, öffnen/bearbeiten, ins andere Panel kopieren, in den Papierkorb verschieben |
| Logs | Pos1 | Zu den neuesten angezeigten Logs springen |
| Topologie | 0, 1 | Graph einpassen, lesbaren Maßstab wiederherstellen |

Wenn Sie ein Dateipanel per Tab aus der Seitenleiste, per F6 oder über programmatischen Fokus betreten, landet der Fokus auf
dessen Dateiliste – genau wie beim Auswählen einer Zeile mit dem Mauszeiger. Tab wechselt dann zwischen A und B.
Escape wechselt zu den Panel-Werkzeugen, in denen die normale Tab-Navigation verfügbar ist; Escape
kehrt zur Liste zurück. Ein Klick auf ein Eingabe- oder Auswahlfeld behält bewusst dessen
natives Verhalten bei. F6 wechselt zwischen Workspace-Bereichen unter Ausschluss verschachtelter Breadcrumbs.
Es verlässt auch die SSH-Eingabe; in einem Editor-Dialog durchläuft es die Tabs, Werkzeuge
und das Dokument dieses Dialogs, niemals Hintergrundsteuerelemente. Deren übrige Tastenkürzel und Texteingaben verbleiben auf dieser Oberfläche;
Console fängt weder getippte Befehle noch zusammengesetzte Texteingaben oder bereits behandelte Tastenereignisse ab.
Dialoge setzen Hintergrundbefehle aus. Ein beibehaltener, ausgeblendeter Files- oder SSH-Workspace
kann keine Tastenkürzel für eine andere Seite ausführen.

Die Befehlspalette verwendet Prism `CommandPalette`; gemeinsames Tabellen- und Suchverhalten
stammt aus Prism `TableViewport` und `SearchInput`. Neue Console-Bereiche sollten
diese Bausteine sowie `data-keyboard-region` für sinnvolle Bereiche nutzen. Bestehende
Such- und Aktualisierungsschaltflächen können `data-console-command` bereitstellen; spezialisierte Workspaces
registrieren Kontextaktionen mit `useConsoleActions`, die nur aktiviert sind, solange sie sichtbar sind.
Vermeiden Sie die Registrierung eines weiteren globalen Keydown-Listeners. Teilen Sie den Callback jedes Befehls
mit dem zugehörigen Zeiger-Steuerelement und prüfen Sie Berechtigungen an der RPC-Grenze erneut.

## Abhängigkeitsnachweise in der Topologie {#dependency-evidence-in-topology}

Die Topologie kombiniert den gemessenen Prozess- und Containerstatus mit konfigurierten Beziehungen.
`OmnitronProject.getTopology` verwendet dieselben Anwendungsdefinitionen, den Infrastruktur-Resolver,
die Umgebungsprioritäten und die Stack-Vault-Referenzen wie der Launch-Builder.
Schreibgeschützte Diagnosen nutzen erfasste Bootstrap-Metadaten und Konfigurationsdateien;
sie importieren niemals Anwendungs-Bootstraps und kompilieren keinen Anwendungsquelltext. Metadaten
bleiben über Backend-Übergaben hinweg erhalten. Wenn keine erfasste Deklaration vorliegt,
werden Datei- und Umgebungsabhängigkeiten weiterhin angezeigt und die Abdeckung wird als unvollständig markiert.
Es werden Datenbank-, Redis-, S3- und deklarierte Service-Endpunkte sowie `dependsOn` extrahiert.
Eine separate Graph-Konfiguration ist nicht erforderlich. Gemeinsam genutzte Services erhalten Verbindungen von
jedem Consumer; externe Endpunkte sind separate Knoten mit dem Status **configured / unknown**,
bis ein unabhängiger Runtime-Nachweis vorliegt.
Ein lokaler Loopback-Endpunkt kann einem gemeinsam genutzten Container in einem anderen Projekt auf
demselben Daemon zugeordnet werden, wenn sein Service und der veröffentlichte Port genau einen Provider eindeutig identifizieren.
Entfernte Loopback-Adressen verbleiben auf ihrem physischen Knoten; mehrdeutige Treffer bleiben
konfigurierte Endpunkte. Die Systemansicht beschränkt anwendungsspezifische Abdeckungswarnungen auf
die von ihr angezeigten Anwendungen, während Projektansichten ihre Stack-Abdeckung beibehalten.

Wählen Sie einen Knoten aus und öffnen Sie **Connections**, um Provider, Consumer und die
Konfigurationsschlüssel zu prüfen, die jede Beziehung herstellen. Pfeile zeigen vom Consumer zum
Provider; Eigentumsverbindungen sind mit **Provisioned for** beschriftet. Gestrichelte Abhängigkeitsverbindungen beschreiben die
Konfiguration, nicht den gemessenen Datenverkehr. Benutzerinformationen, URL-Pfade, Abfrageparameter, Hashes
und Zugangsdaten gelangen niemals in diese Topologie-Antwort. Fehlende Definitionen oder
nicht verfügbare Backend-Unterstützung erzeugen eine Meldung über unvollständige Daten statt eines
scheinbar vollständigen leeren Graphen.

Der System-Workspace kombiniert die Anwendungen und Container dieses Daemons mit entfernten
Stack-Beobachtungen projektübergreifend; ein Projekt-Workspace grenzt dieses Inventar ein. Dies ist kein Paketmitschnitt: Beliebige
Verbindungen, die ausschließlich im Anwendungscode entstehen, werden nicht abgeleitet, und die aktuelle
Konfiguration kann von einem noch nicht neu gestarteten Prozess abweichen. Ein grüner
Container bestätigt seinen gemeldeten Gesundheitszustand, nicht die Verbindung jedes einzelnen Consumers zu ihm.

Die CLI liefert dieselben Nachweise:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Consumer-/Provider-Spalten lassen Platz für Verbindungen und brechen auf schmalen Bildschirmen in eine einzelne Spalte um.
Das Auswählen eines Knotens hebt seine Verbindungen hervor; der Inspektor bietet zudem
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
| Diagramme | Prism `Chart` / `useChart` (Lazy-loaded ApexCharts) |
| Graphen | `@xyflow/react` (Topologie, Abhängigkeitsgraphen) |
| State-Management | `zustand`-Stores in `src/stores/` |
| Code-Splitting | Seitenweises `React.lazy()`; xterm wird mit SSH geladen; Prism-Komponenten nutzen explizite Subpfade |

## Dateisystem-Aufbau {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — statische Assets, die unverändert ausgeliefert werden
- `src/`
  - `main.tsx` — Einstiegspunkt
  - `app.tsx` — <App/>-Root
  - `routes/` — Router-Definition
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — per Lazy Loading geladene Console-Bereiche
  - `components/` — gemeinsam genutzte UI-Bausteine
  - `hooks/` — benutzerdefinierte React-Hooks
  - `netron/` — Netron-Client und typisierte Daemon-Service-Bindings
  - `auth/` — Sitzung, effektive Berechtigungen und Seitenzugriff
  - `stores/` — zustand-State-Stores
  - `assets/` — Icons
  - `utils/`
  - `stubs/` — fs/path-Stubs für Node-Builtins, die von Prism eingebunden werden
:::

## Routenübersicht {#route-map}

Die Seitenleiste und die Befehlspalette verwenden dieselben Ziele, Berechtigungen und fünf
Aufgabengruppen (**Arbeitsbereich**, **Auslieferung**, **Observability**, **Infrastruktur**
und **Administration**). Die Kopfzeile bietet einen beschrifteten Auslöser für **Befehle**
(`Ctrl/Cmd+K`) sowie ein **Konto**-Menü mit Ihrem Benutzernamen und Ihrer Rolle, expliziten
Design-Optionen (**Hell**, **Dunkel**, **Systemdesign verwenden**), **Tastaturkürzel**
und **Abmelden**. Der Daemon prüft jeden Lesezugriff und jede Aktion, sobald die Console sie aufruft.
Nach der Anmeldung öffnen Sie eine Ressource über ihren Arbeitsbereich und ihren öffentlichen Namen. Ungültige oder
nicht autorisierte Adressen zeigen einen Hinweis zur Nichtverfügbarkeit mit einem direkten Link zur ersten
zugänglichen Startseite an, ohne abgelehnte Abfragen erneut auszuführen; gespeicherte Lesezeichen validieren
Berechtigungen und vorhandene Stacks vor der Navigation.

| Wo | Bereiche | Beispiel-URLs |
| --- | --- | --- |
| System | Projekte, Nodes, Backups, SSH-Arbeitsbereich, Dateien, Traces, Alerts, Zugriff, Audit, System, Einstellungen und Owner-Wiederherstellung | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projekt | Anwendungen und Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Beides | Übersicht, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metriken, Topologie, Container und Dashboard Builder | `/` und `/projects/reports`, `/flows` und `/projects/reports/flows`, `/metrics` und `/projects/reports/metrics?stack=dev` |

Eine lokale Projektanwendung wird im Bereich **Anwendungen** ihres Projekts geöffnet. Ein Remote-Deployment öffnet den Stack, der es meldet. Ein eigenständiger Prozess gehört zum Controller und kann über die System-**Übersicht** inspiziert werden. Die Berechtigung eines Kontos, einen Prozess zu inspizieren, und seine Berechtigung, ihn zu starten oder zu stoppen, werden getrennt geprüft.

## Seite für Seite {#page-by-page}

### Übersicht {#dashboard}

Wählen Sie ein Projekt und einen Stack aus, um dessen Anwendungen anzuzeigen, einschließlich derer, die auf einem
Remote-Node beobachtet wurden. Im System-Arbeitsbereich umfasst das Inventar die Prozesse dieses Daemons.
Die Zusammenfassung zählt die aktiven Anwendungen sowie laufenden Stacks und summiert die für die Auswahl gemeldete
CPU-Auslastung und den residenten Arbeitsspeicher.

Betrachten Sie **Prozess** und **Zustand (Health)** gemeinsam. Eine Anwendung kann online sein, während ihre
Health-Probe fehlschlägt. **Zustand unbekannt** bedeutet, dass dem Controller keine Beobachtung vorliegt.
Bestätigte Ausfälle und beeinträchtigte Anwendungen erscheinen zuerst. Nutzen Sie das Suchfeld für
Anwendungen (**Anwendungen filtern**, Escape leert das Feld unter Beibehaltung des Fokus)
zusammen mit **Erfordert Aufmerksamkeit**, um die Tabelle einzugrenzen. Gestoppte Anwendungen blenden
Platzhalter-Nullwerte für CPU, Arbeitsspeicher, Uptime und Neustarts aus; **Ressourcenverteilung**
erfasst nur Online-Anwendungen. Wenn die URL einen Stack auswählt, der im Projekt nicht mehr
existiert, zeigt die Übersicht eine Warnung mit **Alle Stacks anzeigen**. **Metriken**
ist auch direkt über den System-Arbeitsbereich verlinkt. Mit entsprechenden Zugriffsrechten öffnet ein
lokaler Name diese Anwendung und ein Remote-Name den Stack, der sie gemeldet hat.

Klappen Sie **Ressourcenverteilung** auf, um die sechs höchsten CPU- oder Arbeitsspeicherwerte
in der Auswahl zu vergleichen. Ab Console 0.4.13 teilen sich Titel und Chevron denselben Umschalter. Tastaturnutzer können ihn mit Tab fokussieren und mit Enter oder der Leertaste umschalten. Die Skala richtet sich nach dem höchsten Messwert. Die CPU-Auslastung kann 100 % überschreiten, wenn
mehrere Kerne genutzt werden. Eine fehlgeschlagene Aktualisierung benennt die Quelle und behält die
zuletzt verfügbaren Messwerte bei. Vor dem ersten erfolgreichen Einlesen des Inventars zeigt Console
den Fehler an und bietet **Erneut versuchen** an. Das periodische Polling pausiert in einem verborgenen Tab.

### App-Liste & Details {#apps-list--detail}

Öffnen Sie **Anwendungen** in einem Projekt. Jede Zeile identifiziert ein Deployment sowie dessen Stack, Prozessstatus, beobachteten Zustand (Health), Instanzen, PID, Uptime, CPU und Arbeitsspeicher. Suchen Sie nach Anwendungs- oder Stack-Namen oder filtern Sie nach dem Prozessstatus. Durch Zurücksetzen dieser Filter wird das Inventar innerhalb des ausgewählten Stacks wiederhergestellt.

Bei einer lokalen Anwendung zeigt **Übersicht** deren Prozessmesswerte, deklarierte Prozess-Pools und Health-Checks. **Logs** zeigt die Log-Einträge und Level-Filter an, öffnet direkt für die ausgewählte Runtime und behält bei Ihrer Rückkehr Ihre vorherigen Listenfilter bei. **Metriken** lädt beim Öffnen den Verlauf. Operatoren mit den entsprechenden Berechtigungen können eine gestoppte Anwendung starten, eine laufende neu starten oder stoppen sowie die Beobachtungen aktualisieren. Jede Zeile validiert ihren qualifizierten Anwendungs-Handle und hält eine synchrone In-Flight-Sperre pro Handle, sodass gleichzeitige Klicks auf einen Prozess keine Befehle duplizieren können, während andere Zeilen reaktionsfähig bleiben; Fehler bleiben auf das jeweilige Projekt, den Stack und den Handle begrenzt. Läuft ein Befehl in ein Timeout oder verliert er seine RPC-Bestätigung, empfiehlt Console, den Prozess vor einem erneuten Versuch zu prüfen, und aktualisiert das Inventar, statt einen Fehlschlag als sicher zu melden. Remote-Lebenszyklusaktionen gehören zum Ziel-Stack.

### Stacks {#stacks}

**Stacks** zeigt Karten für den aktuellen Bereich an, einschließlich Runtime-Status, Online-
und konfigurierter Anwendungen sowie der Node-Anzahl.

Öffnen Sie einen Stack, um dessen Runtime zu inspizieren. Die Zusammenfassung zeigt die Bereitschaft, Abdeckung
(einschließlich `X/Y nodes observed` bei unvollständigem Anwendungsinventar),
Replikationszustand (mit der Markierung `Check replication on N node(s)`, wenn ein Node
einen Schweregrad oder einen letzten Fehler meldet, selbst bei aktueller Warteschlange) sowie alle beobachteten
Fehler oder Erhaltungsprobleme (`Not ready`). **Runtime** listet Anwendungen und
Infrastruktur zusammen mit einem Umschalter für **Prozessdetails** auf, der die Spalten für PID, Uptime
und Einzelinstanzen eingeklappt lässt, bis sie angefordert werden. **Releases & Verlauf**
lädt Startnachweise und aufgezeichnete Ergebnisse beim Öffnen verzögert (lazy) und fragt den Release-Status
nur ab, solange er aktiv ist. **Konfiguration** zeigt die Deklaration und die Infrastrukturrichtlinie.
Für einen Operator mit zulässiger Änderungsberechtigung heißt dieser Tab **Konfiguration & Aktionen**.
Starten, Deployen und Stoppen nutzen die regulären Prüf- und Autorisierungspfade.

Ein Stack mit einem bestätigten signierten Stopp bietet Operatoren **Installierte Apps fortsetzen** an. Die Detailseite zeigt den Beleg jedes Ziels, bestätigte Anwendungen und den Fehlergrund. Nach einer teilweisen Wiederherstellung oder einem Legacy-Beleg öffnet **Neuen Stopp prüfen…** das Inventar für eine erneute Prüfung. Siehe [Installierte Anwendungen fortsetzen](./projects.md#resume-installed-applications).

**Diagnose**, auf einer Stack-Karte oder deren Detailseite, öffnet einen On-Demand-Bereitschaftsbericht.
Sie ist vom Start getrennt: Sie stellt niemals Dienste bereit, startet keine Apps,
führt keine Container-Health-Befehle aus und wendet keine Migrationen an. Die Fortschrittsanzeige
erscheint sofort; Ergebnisse enthalten einen Beobachtungszeitpunkt, individuelle Gründe und
nächste Aktionen. **Erfordert Aufmerksamkeit** blendet verifizierte Prüfungen aus. Eine fehlgeschlagene Aktualisierung behält
den vorherigen Bericht bei und markiert ihn als veraltet.

Der Bericht unterscheidet zwischen **Verifiziert**, **Geplante Änderung**, **Blockiert** und
**Nicht verifiziert**. Ein fehlender PostgreSQL-Container kann eine geplante Erstellung sein;
ein Name, der einem anderen Stack gehört, oder ein belegter Port ist ein Blocker. Fehlende Images
erfordern einen Pull; fehlende benannte Volumes starten leer. Fehlende Bind-Mounts blockieren
den Start, anstatt als nutzbares leeres Konfigurationsverzeichnis behandelt zu werden.

Die schreibgeschützte Diagnose verwendet gespeicherte Bootstrap-Deklarationen und die aktuelle statische
App-Konfiguration. Fehlende oder geänderte Deklarationen bleiben unverifiziert. Administratoren
können **Deklarationen aktualisieren…** verwenden, wodurch vertrauenswürdiger Projektcode explizit
in isolierten Prozessen importiert wird, und die Diagnose anschließend wiederholen. Dies ist eine vom
Anzeigen des Berichts unabhängige Berechtigung.

Die erste Implementierung prüft lokale Docker-Voraussetzungen. Bei Remote-Stacks
validiert sie Konfiguration und Platzierung, lässt aber die Voraussetzungen auf dem Ziel-Host
explizit unverifiziert; sie verwendet niemals das Docker dieser Workstation als Nachweis für
einen Remote-Node. Nutzen Sie die Nodes-Diagnose und `omnitron infra inspect project/stack`
für die ergänzenden RPC- und Host-Service-Nachweise. Datenbank-Zugangsdaten,
Schema, Migrationen und ein erfolgreicher Anwendungsstart liegen außerhalb dieser Prüfung.

Stack- und Anwendungsverhältnisse bedeuten **laufende / konfigurierte Stacks** bzw. **aktive (online) /
konfigurierte Deployments**. Ein Projekt mit einem laufenden Remote-Stack
und einem gestoppten lokalen Stack zeigt `1/2 stacks`, und sechs in beiden Stacks deklarierte
Apps zeigen `6/12 apps`. Die Auswahl nur des lokalen Stacks ergibt `0/1` und `0/6`.
Fußzeile und Dashboard lesen Stacks und Apps aus derselben Inventarantwort;
verspätete Antworten können die Zähler eines anderen Arbeitsbereichs nicht überschreiben. Fehlgeschlagene Beobachtungen
behalten ihre Zählwerte mit einer Veraltet-Markierung bei. Das Arbeitsbereichsmenü zeigt konfigurierte
Stack-Gesamtzahlen für inaktive Projekte an, statt einen unbeobachteten Status als live darzustellen.

Die Release-Karte eines lokalen Stacks beschriftet ihre dauerhafte Auswahl mit **Release für den nächsten Start**. Öffnen Sie **Release deployen…**, um ein Release zu prüfen. **Release vorbereiten** verifiziert dessen Dateien vor einem
Wartungsfenster. Wenn die Deklarationen des Kandidaten fehlen oder veraltet sind, kann ein
Administrator **Deklarationen aktualisieren…** für dieses Release und diesen Stack wählen.
Der Dialog prüft die Zulassung nach der Erfassung erneut. **Stack inspizieren** öffnet das
Ziel, wenn dessen aktuelle Prozesse gestoppt werden müssen.
Nach einem bestätigten Stopp startet **Deployen** den ausgewählten Code. **Arbeitsverzeichnis verwenden…**
erscheint bei gestoppten lokalen Stacks, die Starts aus dem Quellcode erlauben. Es startet den Stack
aus seinem registrierten Verzeichnis und ändert die Auswahl für zukünftige Neustarts.

Aktivieren Sie in **Stopp prüfen…** die Option **Infrastruktur behalten**, um nur die
Anwendungen zu stoppen. Die Bestätigung lautet dann **Anwendungen stoppen**, und das Inventar
kennzeichnet beibehaltene Ressourcen als **Beibehaltene Container**. Ist die Option deaktiviert,
entfernt **Stack stoppen** nach dem Beenden der Anwendungen die aufgeführten **Zu entfernenden Container**.
Ein Moduswechsel verwirft die vorherige Prüfung und holt einen neuen Digest ein; die Bestätigung
bleibt deaktiviert, solange die Ersatzprüfung lädt, unvollständig ist oder vom Controller nicht unterstützt
wird. Ein Betrachter kann dasselbe Inventar inspizieren, aber keinen der beiden
Stopps ausführen. Beibehaltene Container bleiben in der Runtime-Diagnose sichtbar, auch wenn der Anwendungsstatus
**Gestoppt** lautet. Keiner der beiden Modi löscht das ausgewählte Release, und beide deaktivieren
die automatische Wiederaufnahme von Anwendungen bis zu einem expliziten Start.

Die ausgewählte ID drückt die Startabsicht aus. Der aktuelle Anwendungszustand und etwaige Release-Nachweise
vom Owner beschreiben die tatsächliche Ausführung. Ein Übertragungsdatensatz oder eine
ausgewählte ID allein können nicht belegen, dass jeder laufende Prozess dieses Release geladen hat.
Siehe [Einen lokalen Stack fixieren](./releases.md#pin-a-local-stack) für die CLI- und
Datenwiederherstellungsgrenzen.

### Logs {#logs}

Der globale Viewer umfasst lokale und replizierte Anwendungslogs. Wählen Sie ein exaktes
Application-Handle und optional einen registrierten Remote-Node aus. Standardmäßig wird weiterhin
das Log des Daemons angezeigt; die Auswahl von **All Apps** entfernt diesen Anwendungsfilter.

**Nodes → Diagnostics → Running on this node → Logs** übernimmt sowohl die Anwendung
als auch den Registry-Node in `/logs?app=…&node=…`. Dies funktioniert auch für Anwendungen, deren
Produktionsprojekt nicht auf der lokalen Maschine registriert ist. Dieselbe Diagnose
zeigt die Gesamtbewertung des Systemzustands (Health Verdict) sowie einzelne Prüfungen jeder Anwendung getrennt von ihrem
Prozessstatus an: Ein laufender Prozess kann dennoch eine fehlerhafte Mail-Queue aufweisen.

Die Diagnose meldet RPC-Transport, Authentifizierung, Aktualität der Heartbeats und Retry-Timing getrennt von Replikationsrückstand (Backlog) und Bestätigungen. Lesefehler behalten ihre Ursache bei, statt als leere Queue oder ungeprüfter Node zu erscheinen. Historische Reparaturen zeigen getrennte Zähler für verifizierte und wiederhergestellte Einträge an; ein nicht lesbares Reconciliation-Journal bleibt eine Warnung. Dieselbe Interpretation steht über `omnitron node check <id>` zur Verfügung; siehe [Betriebsdiagnose](./diagnostics.md#rpc-connection-and-replication).

Die Diagnose trennt den Replikationskanal vom optionalen Telemetrie-Relay.
Jeder aktualisierte Node stellt seine Relay-Beobachtung bereit: Ein Controller kann einen lokalen
Datenbank-Aggregator melden; ein Worker meldet explizit **not applicable** und verweist auf die
dauerhafte Replikation. Ein fehlender Endpunkt auf einem älteren Backend bleibt **unavailable**,
ebenso wie Authentifizierungs- und Verbindungsfehler. CLI und Console interpretieren denselben
Vertrag; das Fehlen von Daten wird niemals als erfundener gesunder Zustand oder verlustfreier Messwert dargestellt.

Der Live-Modus fragt periodisch `OmnitronLogs.streamLogs` ab; für Zeitbereiche und ältere Seiten wird
`queryLogs` verwendet. Beide wenden dieselben Node-, Anwendungs-, Level- und Label-Filter an.
Die Verlaufs-Paginierung friert sowohl die `from`- als auch die `to`-Grenze ein und liest die Grenz-Zeile
auf jeder Seite erneut ein; verschiebt sich der Verlauf unter dem Cursor, fordert Console
Sie zum Aktualisieren auf, statt Einträge zu überspringen oder zu duplizieren. Beim Zurücksetzen der Filter
bleiben die ausgewählten Projekt- und Stack-URL-Parameter erhalten. Anwendungs-, Node- und Nachrichtensuche bleiben sichtbar. **Filters** klappt Labels,
Level, Zeitbereiche und den kopierbaren CLI-Befehl aus; der Zähler zeigt aktive erweiterte
Filtergruppen auch im eingeklappten Zustand an. Das Einklappen dieses Panels setzt die Abfrage nicht zurück.
Auf schmalen Bildschirmen beanspruchen Nachrichten eine eigene Zeile und lassen sich mit der Eingabetaste, der Leertaste oder
einem Zeigegerät erweitern – einschließlich Einträgen ohne strukturierte Metadaten. Text- und Schweregradfarben
folgen dem aktiven hellen oder dunklen Design.
Die Suche gleicht den Nachrichtentext in den gespeicherten Datensätzen wörtlich ab. Der Level-Filter passt in Live- und Verlaufsansichten exakt auf jedes ausgewählte Level. Wählen Sie `unknown`, um Nachrichten zu finden, deren Quelle keinen erkennbaren Schweregrad geliefert hat. Für dieselbe Auswahl auf einem Remote-Node verwenden Sie `omnitron logs <app> --node <node> --level unknown`. Ein abgestufter CLI-Filter wie `--level warn` schließt auch höhere Schweregrade ein. Erweitern Sie eine Zeile, um den Quell-Node und strukturierte Metadaten zu prüfen und – sofern eine `traceId` vorhanden ist – direkt zu diesem verteilten Trace in **Traces** zu springen, ohne Ihre Log-Filter zu verlieren.

Das Kopier-Steuerelement stellt `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
für den ausgewählten Anwendungs-/Node-Bereich bereit. Such-, Level- und Zeitfilter sind in
diesem Basisbefehl nicht enthalten; `--grep` im CLI ist ein regulärer Ausdruck. Verwenden Sie
**Clear filters**, um aktive Log-Filter zu löschen, ohne den ausgewählten
Arbeitsbereich zu verlieren.

Administratorinnen und Administratoren, deren Rolle `OmnitronTelemetry.previewReset` und
`OmnitronTelemetry.resetHistory` umfasst, sehen unter **Logs** außerdem **Reset history**. Die
Bestätigung nutzt Prism `ReviewDialog` mit einer einzugebenden Bestätigungsphrase
(`RESET LOGS` oder `RESET BOTH`) und bietet **Check audit record** an, falls die
Bestätigungsantwort verloren geht – analog zu [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriken {#metrics}

**Metrics** nutzt Prism-Diagramme für CPU und residenten Arbeitsspeicher mit Zeitfenstern von 5 Minuten,
15 Minuten und 1 Stunde. Die Buckets entsprechen Durchschnittswerten über 10 Sekunden, 30 Sekunden bzw. 1 Minute. Zeitbeschriftungen verwenden die lokale Zeitzone des Browsers; Byte-Werte
verwenden binäre Einheiten (KiB, MiB, GiB). Die CPU-Auslastung ist nicht auf 100 % begrenzt.

Im System-Arbeitsbereich fassen die Karten die Prozesse des Controllers zusammen. In einem Projekt zählen sie die Anwendungen in den ausgewählten Stacks und greifen dabei auf dasselbe Inventar wie **Applications** zurück. Verläufe bewahren die Identität von Metrik, Anwendung und
meldendem Node. Remote-Stack-Aliase werden über Stack-Deployments
und die Node-Registry aufgelöst; ein übereinstimmender Anwendungsname auf einer anderen Maschine wird nicht
einbezogen. Anwendungs-Gesamtwerte sind der Standard; Linien für Kindprozesse sind optional zuschaltbar (Opt-in) und
dürfen nicht zu den Gesamtwerten des Elternprozesses addiert werden.

- Wählen Sie einen Datenreihen-Chip per Zeigegerät oder Tastatur aus, um ihn ein- oder auszublenden, und vergleichen Sie beschriftete CPU- und Speicherquellen direkt (einschließlich barrierefreier Kompaktwerte auf mobilen Viewports).
- **Data** öffnet eine per Tastatur scrollbare Tabelle mit dem neuesten Wert, dem Mittelwert, dem Spitzenwert, der Stichprobenanzahl
  und dem Zeitpunkt der letzten Stichprobe. Mittelwert und Spitzenwert beziehen sich auf die zurückgegebenen Buckets, nicht auf rohe
  Extrema auf Ereignisebene.
- Fehlende Buckets unterbrechen die Linie. Ein leeres Zeitfenster und eine fehlgeschlagene Abfrage haben unterschiedliche
  Zustände; fehlgeschlagene Aktualisierungen behalten den vorherigen Graphen mit einer sichtbaren Warnung bei.
- **Live** steuert das 10-Sekunden-Polling. Eine manuelle Aktualisierung bleibt verfügbar. Beim Ändern
  des Bereichs oder Zeitfensters wird diese Auswahl einmalig geladen, selbst wenn Live pausiert ist.
- Die Log-Erfassung gilt ausdrücklich daemon-weit. Das optionale Panel **Log store** zeigt
  kumulative Zähler für alle Projekte, unabhängig vom ausgewählten Zeitfenster.
  Der Store-Scan läuft nur im ausgeklappten Zustand und automatisch höchstens einmal pro Minute.
- Administratorinnen und Administratoren mit `OmnitronTelemetry.previewReset` und
  `OmnitronTelemetry.resetHistory` können **Reset history** über **Metrics** öffnen,
  um eine Vorschau anzuzeigen und den Controller-Metrikverlauf zu kürzen (`RESET METRICS` oder
  `RESET BOTH` in `ReviewDialog`), wobei **Check audit record** verfügbar ist, falls die
  Antwort unbekannt ist.

Nutzen Sie den [Dashboard Builder](#dashboard-builder) in beiden Arbeitsbereichen, um Panels zusammenzustellen.
Seine CPU- und Speicherdiagramme greifen auf dieselben gespeicherten Messwerte zurück wie die Seite **Metrics** des Projekts.

### Topologie {#topology}

Die Aktion **Workspace** öffnet den [Ziel-Editor](./topology.md): versionierte Entwürfe,
Platzierungsvalidierung, Verbindungsnachweise und geprüfte Abnahme. Akzeptierte Ziele
sind von der Deployment- und Neustart-Konfiguration getrennt; Runtime-Migrationen werden
vom Editor nicht ausgeführt.

`/topology` ist ein Deployment-Diagramm, das aus `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` und `OmnitronInfra.listContainers` erstellt wird. Es zeigt die
Maschinen, Anwendungen, bereitgestellten Dienste und das Gateway des ausgewählten Stacks.
Kanten stellen deklarierte Dienst-Zuständigkeiten bzw. -Abhängigkeiten dar, keinen beobachteten Netzwerkverkehr.
Ein unvollständiger Lesevorgang wird ausdrücklich gekennzeichnet.

Der Graph öffnet sich in einem gut lesbaren Maßstab (100 %, wenn eine Karte hineinpasst), anstatt
jedes Deployment in das Fenster hinein zu verkleinern. Kompakte Prism-Karten zeigen Name,
Zustand und zentrale Messwerte; Prozesslisten, Image-Bezeichner und die vollständige Konfiguration
verbleiben im Inspector. Abhängigkeitsgraphen verwenden Consumer-/Provider-Spuren mit einem klaren Routing-Zwischenraum;
auf schmalen Bildschirmen werden sie einspaltig dargestellt. Graphen ohne Abhängigkeitsnachweise
nutzen ein kompaktes Raster. Der Connections-Inspector erläutert die Nachweise für jede Verknüpfung.

Die Symbolleiste bietet Node-Suche, Graph- und Listenansichten, Zoom, Platzierungssperre,
Vollbild und Aktualisierung. **Fit graph** zeigt jeden Node an. Klicken Sie auf die Prozentzahl, um
zu einem lesbaren Maßstab zurückzukehren. Ziehen Sie die Zeichenfläche zum Verschieben, nutzen Sie Pinch-to-Zoom oder halten Sie
Strg/Command beim Scrollen zum Zoomen gedrückt. Wenn die Zeichenfläche den Fokus hat, verschieben die Pfeiltasten den Ausschnitt,
`+` und `-` zoomen, `0` passt den Graphen ein und `1` stellt eine lesbare Ansicht wieder her.
Die Minimap verfügt über einen Innenabstand um ihren Viewport und erscheint, sobald die Zeichenfläche genügend
Platz bietet – auch wenn ein Inspector geöffnet ist.

Ziehen Sie eine Karte, um sie neu zu positionieren. Eine fokussierte Karte lässt sich mit den Pfeiltasten bewegen. Halten Sie
die Umschalttaste gedrückt, um sie weiter zu verschieben. **Lock node positions** verhindert ein versehentliches Verschieben.
Platzierungen bleiben in diesem Browser über Polling-Zyklen und Neuladen hinweg für das ausgewählte
Projekt und den ausgewählten Stack erhalten. **Arrange nodes** löscht diese Platzierungen und stellt das
responsive Layout wieder her. Durch Suchen oder Auswählen eines Nodes wird dieser in einem
lesbaren Maßstab in den sichtbaren Bereich gebracht. Das Verschieben einer Karte ändert ausschließlich ihre Position auf der Karte.

Deklarierte Verknüpfungen nutzen getrennte Ports und verlaufen um dazwischenliegende Karten herum. Gemeinsame
Abhängigkeiten verwenden separate Bahnen. Verbindungen zwischen Karten in derselben Spalte
nutzen den freien Raum daneben. Breite Zeichenflächen ordnen Deployment-Gruppen nebeneinander
an. Schmale Bildschirme stellen eine einzelne Spalte dar. Wählen Sie einen Node aus, um seine unmittelbaren Verknüpfungen hervorzuheben, oder wählen Sie **Focus links**,
um sie zu isolieren. Öffnen Sie **Connections** für die erfassten Nachweise. Falls eine Karte
einen Pfad verdeckt, bleibt ihre Beziehung in dieser Liste verfügbar.

Durch Auswählen eines Nodes öffnet sich auf breiten Fenstern ein Inspector neben dem Graphen und auf schmalen Fenstern ein modales
Sheet. Prism-Tabs bieten die verfügbaren Ansichten für Übersicht, Verbindungen, Konfiguration, Metriken
und Logs. Der CPU-/Speicherverlauf für lokale Apps stammt vom Metrik-Dienst, nicht
aus Stichproben, die beim Öffnen des Drawers erfunden werden. Messwerte aktualisieren sich beim Polling; ein Wechsel
des Bereichs hebt die alte Auswahl auf. Eine unbekannte Host-Kapazität wird nicht als Anzeigeinstrument (Gauge) gerendert.
Lokale Lebenszyklus-Steuerungen richten sich nach den Console-Berechtigungen; Remote-Anwendungen werden weiterhin
über ihren besitzenden Stack verwaltet.

### Container {#containers}

`/containers` im Omnitron-Workspace zeigt das Docker-Inventar dieses Controllers an, einschließlich Control-Plane- und nicht zugewiesener Container. In einem Projekt zeigt **Alle Stacks** lokale Container an, die diesem Projekt gehören, und verlinkt auf dessen Remote-Stacks. Die Auswahl eines lokalen Stacks grenzt die Tabelle auf dessen registrierte Eigentümer-Labels ein. **Lokale Gesamtanzahl** zählt die Zeilen in diesem Bereich.

Wenn Sie einen Remote- oder Cluster-Stack auswählen, wird eine schreibgeschützte, nach Nodes gruppierte Infrastrukturansicht mit denselben Beobachtungen wie auf der Stack-Detailseite angezeigt. Jede verfügbare Zeile zeigt den Service und den Container samt gemeldeten Ports, Lebenszyklus, Integritätsstatus und Setup. Ein Node kann ein leeres Inventar melden. Ein nicht verfügbares Inventar zeigt seine Abdeckung sowie einen etwaigen gemeldeten Grund an. Klappen Sie **Konfigurierte Services** auf, um Deklarationen zu prüfen, deren Runtime-Zustand noch nicht beobachtet wurde.

Beim direkten Aufruf werden fehlende Stack-Standorte über den gemeinsamen Projekt-Store geladen. Unbekannte Standorte zeigen einen Ladezustand; fehlgeschlagene Lesevorgänge erläutern den Fehler und bieten „Erneut versuchen“ an. Die Seite behandelt nicht verfügbare Stack-Metadaten niemals als Beweis dafür, dass keine Remote-Stacks existieren. Die Statusleiste steuert die fortlaufende Aktualisierung, und gleichzeitige Lesezugriffe teilen sich eine einzige Anfrage.

Das Inventar zeigt den beobachteten Status, das Image, den Integritätsstatus, veröffentlichte Ports und den Scope. **Nicht gemeldet** weist keine funktionierende Integrität nach. Über eine Zeile lassen sich Logs einsehen. Starten, Stoppen, Entfernen und das Laden von Logs binden jede Mutation an die exakte Docker-ID des geprüften Containers (`expectedContainerId`), zeigen den Fortschritt am betroffenen Container an und verhindern gleichzeitige doppelte Aktionen, sodass ein veralteter Klick nicht auf einen neu erstellten Container wirken kann. Nach einer Lebenszyklus-Anfrage aktualisiert die Console das beobachtete Inventar, bevor eine weitere Aktion freigegeben wird. Ein Timeout oder ein getrennter RPC bedeutet, dass die Bestätigung nicht verfügbar ist: Die Operation wurde möglicherweise bereits abgeschlossen. Die Console weist auf diese Unsicherheit hin und wiederholt die Mutation niemals automatisch. Wenn auch die Aktualisierung fehlschlägt, behält die Tabelle das letzte Inventar mit einem separaten Lesefehler bei; prüfen Sie den aktuellen Zustand, bevor Sie es erneut versuchen. Andere Fehler behalten den jeweils gemeldeten Grund bei. Lebenszyklus-Aktionen richten sich weiterhin nach Rollen und Eigentümerschaft. Ein Indikator **Schreibgeschützt** erläutert Cluster- oder Plattformbeschränkungen; fokussieren Sie ihn, um den Grund anzuzeigen.

### Deployments {#deployments}

Öffnen Sie **Deployments** im System-Workspace, um Transfers und aufgezeichnete Starts projektübergreifend anzuzeigen. Wählen Sie ein Projekt oder einen Stack aus, um die Tabelle einzugrenzen. Ein aufgezeichneter Stack mit bekanntem Eigentümer verlinkt auf den Stack dieses Projekts. Öffnen Sie **Stacks**, um dessen aktuellen Zustand zu prüfen, **Releases**, um einen Build auszuwählen, oder **Audit** für die vollständige Ereignishistorie.

Die Standardtabelle zeigt den jeweils letzten aufgezeichneten Start pro Stack an, einschließlich Quelle, Akteur und Release, sofern aufgezeichnet. Sie belegt nicht, was aktuell läuft. Die separate Legacy-App-Tabelle bewahrt ältere Einträge auf, deren angeforderte Versions-Labels und Erfolgsstatus kein Artefakt-Deployment nachgewiesen haben. Ihr alter Mutationspfad ist sowohl im RPC als auch in der Console deaktiviert; nutzen Sie den Release-/Stack-Workflow für das Deployment oder die Rückkehr zu einem vorherigen Release.

Transfer-Beobachtungen folgen dem ausgewählten Projekt und Stack, einschließlich importierter Konfigurationen. Jede Zeile zeigt den Node, die App, die letzte Phase und die Diagnosemeldung. **Transferdetails** legt die Operations-ID, den Beobachtungszeitpunkt und eine etwaige Release-ID offen. Eine veraltete oder unterbrochene Beobachtung weist darauf hin, dass der Abschluss unbekannt ist. Ältere Controller können nicht zugeordnete Beobachtungen zurückgeben, die in einer separaten aufklappbaren Liste erscheinen. Die Seite fordert nur die Ansichten an, die für den aktuellen Benutzer zulässig sind. Die CLI stellt dieselben Beobachtungen über `omnitron stack progress` bereit.

### Alarme {#alerts}

Öffnen Sie **Alarme** in der globalen Navigation, um Alarme über alle Workspaces hinweg anzuzeigen. Wenn die Statusleiste eine Anzahl ausgelöster Alarme anzeigt, wählen Sie diese aus, um direkt zu **Aktive Alarme** unter `/alerts#firing` zu gelangen. Dies funktioniert auch aus einem Projekt-Workspace heraus. Der Link in der Statusleiste erfordert die Berechtigung zum Lesen der Alarmzusammenfassung, der aktiven Alarme und der Regeln.

Desktop- und Tonbenachrichtigungen nutzen die Leseberechtigung für aktive Alarme. Der erste erfolgreiche Lesevorgang erfasst, was bereits ausgelöst ist. Nachfolgende Alarme mit einem Schweregrad, der mindestens dem unter **Einstellungen** gewählten entspricht, können Sie von jeder Seite aus benachrichtigen, auch aus einem Hintergrund-Tab. Der Entzug des Zugriffs oder das Abmelden verwirft ausstehende Lesevorgänge. Eine neu autorisierte Sitzung beginnt mit ihrer eigenen Liste aktiver Alarme.

Die Liste der aktiven Alarme zeigt bis zu 100 der zuletzt ausgelösten Alarme mit Schweregrad, Meldung und Auslösezeitpunkt an. Ein bestätigter Alarm verbleibt in der Liste, bis er behoben ist. Falls die Alarme behoben werden, bevor Sie den Link öffnen, zeigt der Bereich an, dass keine aktiven Alarme vorliegen. Das Bestätigen eines Alarms und das Bearbeiten seiner Regel erfordern jeweils die entsprechende Berechtigung; Regelaktualisierungen und -löschungen übergeben ein optimistisches `expectedRevision`, sodass gleichzeitige Bearbeitungen sauber fehlschlagen, statt sich stillschweigend gegenseitig zu überschreiben.

Ein einheitlicher Bereich **Benachrichtigungen** (umgesetzt mit `NotificationCenter` von Prism) fasst Alarm- und Flow-Benachrichtigungen in einem Feed zusammen und synchronisiert private Lesebestätigungen pro Konto über Tabs hinweg mittels `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` und dem Push-Ereignis `daemon.inbox_changed`. Prüfungsdialoge verwenden `ReviewDialog` von Prism, sodass Überschriften und Bestätigungsaktionen beim Scrollen langer Inventare im Blick bleiben.

### Pipelines {#pipelines}

Öffnen Sie **Pipelines**, um Definitionen zu bearbeiten, und **Ausführungen**, um die Schritte einer aufgezeichneten Ausführung zu prüfen. Der ausgewählte Workspace filtert Definitionen nach ihren aktuellen Zielen und Ausführungen nach den bei der Zulassung gespeicherten Zielen; Sie können Ausführungen direkt durchsuchen und den ursprünglichen Automatisierungsnamen jeder Ausführung zusammen mit ihrem Ziel-Scope einsehen. Eine Definition mit Zielen in mehreren Stacks erscheint in jedem passenden Workspace. Eine Legacy-Quittung, die nur ein Projekt enthält, erscheint unter **Alle Stacks** für dieses Projekt. Bei einer unterbrochenen Ausführung können Sie **Remote-Quittungen prüfen** verwenden, um das Ziel zu kontrollieren, oder **Verbleibende Schritte fortsetzen**, um die geprüfte Arbeit wiederaufzunehmen.

### Traces {#traces}

`/traces` ist der systemweite Distributed-Trace-Viewer, der auf `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` und `OmnitronTraces.getServiceMap` basiert. Das Navigieren über die `traceId` eines Log-Eintrags öffnet und lädt passende Traces direkt in einer einzigen Abfrage, wobei der Navigationskontext erhalten bleibt. Sowohl die Listen- als auch die Service-Map-RPCs laufen parallel über `Promise.allSettled` in einem 15-Sekunden-Abfrageintervall (mit manueller Aktualisierung über die Schaltfläche in der Symbolleiste oder `R`), sodass ein Fehler in einem Endpunkt eine Warnung ausgibt, ohne die andere Ansicht zu leeren.

Filtern Sie die Liste aktueller Traces (bis zu 50 passende Traces, paginiert über `AdminDataTable`) nach **Service**, **Operation** und **Min. Dauer (ms)** oder setzen Sie alle Filter mit einem Klick zurück. Durch Aufklappen einer Trace-Zeile öffnet sich die **SpanWaterfall**-Hierarchie, die für jeden Span den Service, die Operation, den relativen Zeitbalken, die Dauer und den Status-Chip `ok` / `error` anzeigt. Neben der Liste tabelliert **Service Map** die Aufrufanzahl von Quelle zu Ziel, die durchschnittliche Latenz und den Fehlerprozentsatz (hervorgehoben, wenn die Fehlerquote 5 % übersteigt).

### Nodes {#nodes}

`/nodes` — Flotten-Inventar der Nodes. Pro Node:
- Status, Hostname, Zeitstempel der letzten Sichtung.
- Uptime-Balken (90 Tage mit grünen/gelben/roten Segmenten — gestützt durch `getUptimeBar`).
- Der Zeitstempel des zuletzt aufgezeichneten Integritätstests (Health-Check) wird zusammen mit dem Node-Status aktualisiert, unabhängig von der langsameren historischen Aggregation. Bei einem nicht verfügbaren Verlaufs-Lesevorgang bleibt der letzte Nachweis erhalten und es wird eine Warnung angezeigt.
- SSH-Konnektivitätstest.
- Aktionen pro Node: Drain (Entleeren), Entfernen, Bearbeiten.
- Das Bearbeiten von Host, SSH-Port, Benutzer oder Authentifizierungsmethode eines Nodes löscht jeden eingegebenen Entwurf für SSH-Anmeldedaten und sperrt **Speichern**, bis explizit ein aufgelisteter Schlüssel oder ein Passwort für das neue Ziel ausgewählt wird; erkannte Schlüssel werden niemals automatisch ausgewählt. Beim Umbenennen eines Nodes bleiben seine gespeicherten Anmeldedaten erhalten. Das Ersetzen eines verschlüsselten Schlüssels erfordert entweder eine neue Passphrase oder das explizite Aktivieren der Option zum Entfernen der gespeicherten Passphrase. Geht der Zugriff auf die Schlüsselerkennung verloren, werden nur die Schlüssel- und Passphrase-Felder geleert.
- **Diagnose** meldet die Cluster-Beteiligung, fehlerhafte Node-Anwendungen (wobei veraltete Bereitschaftsprüfungen ablaufen, statt alte erfolgreiche Prüfungen als aktuell darzustellen) sowie die von diesem Backend angekündigten Empfänger-Operationen; Filter für fehlerhafte Nodes behalten bei der Untersuchung bereichsbezogener Diagnosen den Fokus bei. Fehlende Beteiligungsnachweise eines älteren Daemons werden als unbekannt angezeigt.

Unter **Nodes → Verwaltete Backend-Updates** wählt ein Administrator den Build und die Server-Reihenfolge aus. **Aus Controller-Katalog bereitstellen** verteilt eine passende versiegelte Runtime auf jeden Server. Die Vorbereitung liefert sofort einen Link zurück und zeigt den Qualifizierungsfortschritt an. Prüfen Sie für jeden Server den Kandidaten, den Eigentümer und das Rollback-Ziel, bevor Sie **Geprüften Plan anwenden** wählen. Betrachter können die Quittung erneut öffnen, um zu sehen, was abgeschlossen wurde und wo die Ausführung gestoppt hat. Informationen zum Artefakt-Staging, zu CLI-Befehlen und zur Wiederherstellung finden Sie unter [Flotten-Übergabe](./backend-handoff.md#upgrade-a-fleet-of-managed-backends).

### Backups {#backups}

Öffnen Sie **Infrastruktur → Backups** (`/backups`, System-Scope), um Backup-Abdeckung, Archiveinträge und Operationsquittungen einzusehen, ohne Mutationen auszuführen. Die Seite erfordert mindestens eine der Berechtigungen `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` oder `OmnitronBackups.listOperations`. Jeder Tab wird beim Öffnen unabhängig geladen, verfügt über eine Schaltfläche **Aktualisieren** für den manuellen Abruf und blendet vorherige Zeilen aus, wenn ein Lesevorgang fehlschlägt:

- **Abdeckung** (`getBackupStatus`): Warnungen zu Zulassungspausen oder unbestätigten Operationen, konfigurierte Zeitpläne (nächste Ausführung, Ergebnis des letzten Durchlaufs, Fehler sowie übersprungene und ausgeschlossene Elemente), geplante Ausschlüsse und Abdeckung pro Stack.
- **Archive** (`listBackups`): durchsuchbare Tabelle nach Herkunft, Datenbank, Bucket oder Archiv-ID mit UTC-Datum und -Größe, wobei ältere nicht erfasste Herkünfte und der Object-Body-Scope ausdrücklich vermerkt werden.
- **Operationen** (`listOperations`): ausstehende und geprüfte Backup-/Restore-Quittungen, einschließlich Operations-IDs und Zuständen vom Typ `Reviewed · outcome still unknown`.

Angezeigte Archiveinträge und Zeitplannamen stammen aus dem Controller-Index; sie überprüfen weder die Erreichbarkeit des Ziels noch weisen sie die Wiederherstellungsbereitschaft nach. Verwenden Sie [`omnitron backup`](./cli.md#backups) für Mutationen und die operative Wiederherstellung.

### Projekte {#projects}

`/projects` ist die systemweite Projekt-Registry, die alle 15 Sekunden aktualisiert wird, solange der Tab sichtbar ist, und vom Workspace-Umschalter in der Kopfzeile gespiegelt wird. Durchsuchen Sie registrierte Projekte nach Namen oder Pfad; jede Karte zeigt den Anzeigenamen und den Registry-Bezeichner des Projekts, die Anzahl aktiver versus insgesamt registrierter Stacks (getrennt nach primären und importierten Konfigurationsquellen), den absoluten Verzeichnispfad, aktivierte Stacks sowie das Registrierungsalter an; die Auswahl der Karte öffnet den Workspace dieses Projekts. Bearbeitungen an der Registrierung schützen vor veralteten Prüfständen, wenn sich Projektmetadaten gleichzeitig ändern.

Verfügbare Aktionen richten sich nach den `OmnitronProject`-Berechtigungen:

- **Projekt erstellen** (`reviewProjectCreation` und `createProject`) — erstellt das Grundgerüst eines geprüften Starter-Projekts.
- **Vorhandenes Projekt hinzufügen** (`addProject`) — registriert ein vorhandenes Repository-Verzeichnis mit einer Omnitron-Konfiguration (nach vorheriger Vorschau mit `omnitron init --existing --check`).
- **Stacks importieren** (`importConfiguration`) — bindet Stack-Konfigurationen aus Unterverzeichnissen in das ausgewählte Projekt ein.
- **Projekteinstellungen** (`updateProject`) — aktualisiert den registrierten Repository-Pfad und listet eingebundene Stack-Konfigurationen auf.
- **Projekt entfernen** (`removeProject`) — hebt die Registrierung des Projekts auf, ohne Dateien auf der Festplatte zu löschen. Das Entfernen bleibt deaktiviert, solange `runningStacks > 0` gilt, bis alle laufenden Stacks in diesem Projekt gestoppt wurden.

### System {#system}

Öffnen Sie `/system`, um den Host zu inspizieren, auf dem ein Daemon ausgeführt wird. **Host** wählt den verbundenen Daemon oder einen registrierten Mesh-Node aus, sofern Ihre Rolle Remote-Lesezugriffe erlaubt. Der ausgewählte Node und der Detail-Tab stehen in der URL. Jeder Messwert nennt den meldenden Host, den Erfassungszeitpunkt und die Dauer. **Live** fragt alle fünf Sekunden ab, solange der Tab sichtbar ist. Pausieren Sie die Aktualisierung, um Zahlen zu vergleichen, oder verwenden Sie **System-Snapshot aktualisieren** für eine einzelne Beobachtung.

In Omnitron 0.4.15 öffnet **Speicher inspizieren** die Hardware-Messwerte, wenn der ausgewählte Host einen Fehler meldet. Auf dem Tab **Speicher** bleiben Hardware-Zustand und Dateisystemkapazität unabhängig voneinander sichtbar. Sie können sehen, wie viele Mirror-Mitglieder synchron sind, selbst wenn ein Dateisystem noch reichlich freien Speicherplatz hat. Siehe [Einen degradierten Mirror diagnostizieren](diagnostics.md#host-storage-health).

Der Controller fordert vom ausgewählten Node über das authentifizierte Mesh dessen eigenen Snapshot an. Beide Seiten müssen diesen Lesevorgang unterstützen. Wenn ein älterer Node die Mesh-Anmeldeinformationen ablehnt, nennt die Seite den Node und die zu prüfende Berechtigung. Ein Viewer kann einen Node auswählen. Die Node-Anmeldeinformationen können nur für den eigenen Host antworten.

CPU-Auslastung, zugesicherter Arbeitsspeicher, der am stärksten ausgelastete Mountpoint und Netzwerkdurchsatz teilen sich eine kompakte Zusammenfassung. **Übersicht** umfasst Host- und Daemon-Laufzeit (Uptime), Prozessspeicher, den gemeldeten Build und eine aufklappbare Auslastung pro Kern. **Speicher** listet alle gemeldeten Mountpoints nach Auslastung mit ihren verfügbaren Bytes auf. **Netzwerk** listet die gemeldeten externen Schnittstellen mit beiden IP-Familien und der Verbindungsgeschwindigkeit auf. Bei aktualisierten Peers aggregiert die Rate aktive externe Schnittstellen, sobald Messwerte vorliegen. Ältere Peers melden ihren ursprünglichen Bereich der Netzwerkmessung.

Ein unvollständiger Snapshot nennt jeden fehlenden Collector und den jeweiligen Grund. Ein nicht erreichbarer Peer behält seine eigene letzte Beobachtung mit einer Warnung bei. Beim Wechsel des Hosts wird der vorherige Messwert gelöscht. Ein Snapshot, der älter als 15 Sekunden ist, wird als veraltet markiert. Eine Remote-Uhr, die mehr als 15 Sekunden vorausgeht, wird gesondert gemeldet. CLI und Agents können denselben Snapshot über `omnitron --json system --node <id>` abrufen.

### Dashboard-Builder {#dashboard-builder}

Öffnen Sie `/dashboard-builder`, wählen Sie ein Dashboard aus und wählen Sie anschließend **Layout bearbeiten**. Über **Panel hinzufügen** können Sie Anwendungsanzahlen und Ressourcensummen, aufbewahrte CPU- oder Speicherverläufe, Fehler und Neustarts, die Controller-Runtime oder aktive Alerts auswählen. Legen Sie Titel, Breite und optional den exakten Anwendungsnamen fest. Ein Anwendungs-Panel folgt dem ausgewählten Projekt und Stack. Controller-Panels weisen ihren Geltungsbereich explizit aus.

Nutzen Sie die Optionen eines Panels, um es zu bearbeiten, weiter nach vorne oder hinten zu verschieben (einschließlich direkter Tastaturverschiebung mit Konfliktschutz gegen gleichzeitige Layout-Änderungen) oder zu entfernen. Diese Aktionen funktionieren über die Tastatur. Auf schmalen Bildschirmen werden Karten einspaltig umgebrochen. Die Aktion **Daten** eines Diagramms öffnet die exakt zugrunde liegenden Beobachtungen. Historische Diagramme verwenden aufbewahrte Messpunkte mit ihren ursprünglichen Zeitstempeln. Fehlende Messpunkte hinterlassen Lücken. Eine nicht verfügbare Quelle oder eine fehlende Berechtigung wird auf dem betroffenen Panel angezeigt. Eine fehlgeschlagene Alert-Anfrage darf nicht zu einem Zählerstand von null führen.

Wenn **Live** pausiert ist, wird beim Auswählen einer anderen Datenquelle oder eines anderen Verlaufsfensters einmalig gelesen. **Aktualisieren** fordert eine weitere Beobachtung an.

**Dashboard-Optionen → Einstellungen** ändert Namen, Aktualisierungsintervall und Verlaufsfenster. **Neues Dashboard** startet ein leeres Board. **Duplizieren** erstellt ein unabhängiges Layout. **Layout exportieren** und **Layout importieren** übertragen versioniertes JSON zwischen Browsern. Beim Import wird das Layout validiert und ein separates Dashboard erstellt. Layout-Änderungen werden in diesem Browser gespeichert. Falls der Speicher das Schreiben verweigert, exportieren Sie das Sitzungs-Layout vor dem Schließen. Das Dokument enthält Panel-Definitionen und Filter. Messwerte und Berechtigungen stammen von der empfangenden Console.

### Einstellungen {#settings}

`/settings` verwendet vier Prism-Tabs für das angemeldete Konto und browserlokale Alert-Einstellungen:

- **Allgemein** — zeigt das aktuelle Kontoprofil (Benutzername, Anzeigename, Rolle, Benutzer-ID) zusammen mit der Karte **Backend-Runtime** (`BackendRuntimeCard`) an.
- **Sicherheit** — Passwortänderung im Self-Service, clientseitig mit `consolePasswordError` validiert, bevor `OmnitronAuth.changePassword` aufgerufen wird.
- **Sitzungen** — listet aktive Sitzungen aus `OmnitronAuth.getActiveSessions` auf, markiert die `current`-Sitzung, widerruft einzelne nicht-aktuelle Sitzungen über `OmnitronAuth.signOut` und stellt **Alle anderen widerrufen** bereit, wenn mehr als eine weitere Sitzung aktiv ist.
- **Benachrichtigungen** — browserlokale (`localStorage`) Umschalter für Desktop-Benachrichtigungen (wobei beim Aktivieren die Browser-Berechtigung `Notification` angefordert wird), akustische Alerts und den minimalen Schweregrad-Schwellenwert (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Die Theme-Auswahl (**Hell**, **Dunkel**, **Systemtheme verwenden**) befindet sich im Menü **Konto** in der Kopfzeile und nicht in einem eigenen Einstellungs-Tab.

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

Das Zugriffstoken wird in `sessionStorage` unter dem Schlüssel `omnitron_token` (über `SessionTokenStorage` von Prism) gespeichert. Bei der Abmeldung wird es gelöscht und `OmnitronAuth.signOut({ sessionId })` aufgerufen. Die Methoden `signIn`, `validateToken`, `validateSession`, `refreshSession` und `signOut` deklarieren anonymen Transportzugriff. Sitzungs-IDs bleiben Bearer-Anmeldeinformationen; bei der authentifizierten Abmeldung wird zusätzlich die Eigentümerschaft geprüft.

## RBAC in der Benutzeroberfläche {#rbac-in-the-ui}

Die Web-App nutzt die drei menschlichen Rollen des Daemons (`viewer`, `operator`, `admin`) über `OmnitronAccess.describe()`. Die Antwort wird aus den aktiven RPC-Dekoratoren und Autorisierungsregeln erzeugt. Es gibt im Browser keine unabhängig gepflegte Rollenmatrix.

| Bereich | Verhalten |
| --- | --- |
| Navigation und geschützte Seiten | Werden nur angezeigt, wenn die zugrunde liegende Lesemethode gewährt ist (`/audit` erfordert sowohl `OmnitronAudit.available` als auch `OmnitronAudit.list`; projektbezogenes `/pipelines` erfordert `OmnitronPipelines.listWorkspace`; `/backups` erfordert eine beliebige `OmnitronBackups`-Leseberechtigung) |
| Änderungssteuerelemente und Dialoge | Werden ausgeblendet, wenn die entsprechende RPC-Capability fehlt |
| Zugriff | Zeigt die Methodenberechtigungen des aktuellen Kontos an; Administrationssteuerelemente für Konten erfordern eigene Berechtigungen |
| SSH-Workspace | Nur für Administratoren, mit Live-Sitzungs- und Eigentümerschaftsprüfungen bei jeder Operation |
| Einstellungen | Einstellungen des aktuellen Kontos bzw. der aktuellen Sitzung sowie Passwortänderungen |

`useAccess()` und `Can` verarbeiten typisierte `service.method`-Capabilities; `AccessBoundary` nutzt den reinen Guard-Auth-Einstieg von Prism. Eine fehlende oder fehlgeschlagene Überprüfung gewährt keinerlei Rechte. Der Daemon erzwingt jede Anfrage unabhängig. Siehe [Console-Zugriff](./access.md) für Grenzen und Erweiterungspunkte.

## Echtzeit-Ereignisfluss {#real-time-event-flow}

Die Web-App nutzt `OmnitronEvents` für Live-Updates:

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

Kanäle werden gegen `ALL_EVENT_CHANNELS` validiert (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` usw. — unbekannte Namen liefern `400 Bad Request`), und `unsubscribe()` akzeptiert keine Argumente, da es das Abonnement des aufrufenden Peers freigibt. Die Console nutzt zwei Transporte für eine gemeinsame Netron-API. Typisierte Aufrufe wie `OmnitronLogs.queryLogs` und `OmnitronNodes.getKernelRollout` verwenden den HTTP-Transport unter `/netron/` (wobei mehrdeutige Transportabbrüche mit `isLostRpcAcknowledgement` aus `@omnitron-dev/omnitron/dto/services` von bestätigten Fehlern unterschieden werden). Push-Ereignisse nutzen den WebSocket-Transport unter `/ws`. Der Browser authentifiziert seinen Netron-Peer und abonniert über `OmnitronEvents`.

Die Web-App abonniert über einen einzelnen `DaemonWsClient` (`src/netron/ws-client.ts`), der den gemeinsamen Realtime-Store speist. Die Statusleiste hält während der gesamten authentifizierten Console-Sitzung ein Abonnement aufrecht, einschließlich beim direkten Einstieg in Access, Files oder Terminal. Seitenabonnements teilen sich dieselbe Verbindung; das Verlassen einer Seite trennt die Statusleiste nicht.

**Live** bedeutet, dass Authentifizierung und Ereignisabonnement beide erfolgreich waren. **Polling** bedeutet, dass Push nicht verfügbar ist und ein begrenztes Polling Aktualisierungen liefert. Das Freigeben des letzten Consumers setzt den Verbindungsstatus sofort zurück; eine zuvor verbundene Seite kann keinen veralteten Live-Indikator zurücklassen. Abmeldung und widerrufene Sitzungen schließen ihre Abonnements. Diese Regeln gelten für jede autorisierte Rolle.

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
Früher forderte er `9802` an – den WebSocket-Port des Daemons –, weshalb er
nicht starten konnte, solange der Daemon lief, mit dem er kommunizieren soll,
und sein eigener `/ws`-Proxy auf sich selbst zurückverwies. Melden Sie sich mit demselben Konto an, das Sie auch für den
Production-Build verwenden – die Migration `001_initial_schema` legt beim ersten Daemon-Start einen einzelnen
Benutzer `admin` mit dem Passwort `admin` an, und das
Passwort muss vor einer externen Bereitstellung über Settings → Security geändert werden. Solange dieser Standard-Seed aktiv ist, fällt der Start der Console auf Loopback zurück. Ein Master lehnt die öffentliche TCP/HTTP/WebSocket-Registrierung ab, bis die Anmeldedatenprüfung bestätigt, dass der Seed nicht mehr akzeptiert wird; ist die Prüfung nicht verfügbar, wird die Veröffentlichung ebenfalls abgelehnt.

### Production-Build {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Das kompilierte Bundle landet in `webapp/dist/`. Es wird **nicht** direkt
vom Daemon ausgeliefert – `omnitron webapp start` startet einen
`omnitron-nginx`-Container, der `dist/` einbindet, über
`:9800` ausliefert und per Reverse-Proxy `/netron/*` an den HTTP-Listener
des Daemons (`:9801`) sowie `/ws` an dessen WebSocket-Transport (`:9802`) weiterleitet.

Ein laufender nginx-Container kann dieses Verzeichnis direkt lesen. Zur Validierung,
während die Console Traffic bedient, verwenden Sie den [isolierten Build](#publishing-console-updates)
aus dem Stammverzeichnis des Omni-Repositorys. Das Ausgabeverzeichnis muss neu sein.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Aktivieren Sie Backend und Frontend gemeinsam, wenn eine Änderung RPC-Services hinzufügt.
`OmnitronAccess` und `OmnitronTerminal` werden beim Start des Masters registriert;
das bloße Kopieren von Browser-Assets kann sie nicht aktivieren. Planen Sie den Neustart des Daemons um
überwachte Workloads herum, prüfen Sie die neuen Services über die CLI und wechseln Sie anschließend die
ausgelieferten Assets. Halten Sie das vorherige Frontend für einen Rollback bereit.

Erfassen Sie vor dem Neustart den Status jeder Anwendung sowie den Zustand ihrer Kindprozesse,
nicht nur die aggregierte Online-Anzahl. Prüfen Sie, ob native ausführbare Dateien noch vorhanden sind,
ob der installierte Abhängigkeitsgraph die vorgesehene Titan-Instanz auflöst und
ob unveränderliche Runtime-Prüfungen bestanden werden. Langlebige Prozesse können weiterhin gesund bleiben,
obwohl ihre Abhängigkeiten auf der Festplatte mit einem Neustart nicht mehr kompatibel sind.

Bewahren Sie das vorherige Backend, Frontend, die Konfiguration, einen konsistenten Datenbank-Snapshot,
Lockfiles sowie die tatsächlichen Abhängigkeitsartefakte auf. Eine Quellcode-Revision oder ein
Hash-Manifest allein kann eine nicht archivierte, im Entwicklungsmodus verlinkte Runtime nicht rekonstruieren.
Ersetzen Sie nicht den alten Integritäts-Hash eines Experiments, um neue Abhängigkeiten zuzulassen;
registrieren Sie eine eigene Fortsetzung und behalten Sie die bisherigen Ergebnisse bei.

Prüfen Sie nach der Aktivierung die effektiven Berechtigungen mit `omnitron access show`,
vergleichen Sie jeden zuvor laufenden Prozess mit der Baseline und kontrollieren Sie neben dem Prozessstatus auch die Anwendungsgesundheit. Testen Sie die Ansichten für Admin, Operator und Viewer,
den Sitzungswiderruf sowie eine unabhängig verifizierte SSH-Verbindung. Vergewissern Sie sich, dass
Vertrauensänderungen und Terminal-Lebenszyklusereignisse im Audit erscheinen. Entfernen Sie temporäre
Testkonten und schließen Sie Test-Shells nach der Verifizierung.

### Webapp öffnen {#open-the-webapp}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron webapp build` | Das Bundle kompilieren (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Den `omnitron-nginx`-Container für statische Dateien und Gateway starten (`-f`/`--force` erstellt ihn neu) |
| `omnitron webapp stop` | Den nginx-Container stoppen und entfernen |
| `omnitron webapp status` | Melden, ob der Console-Container läuft / gesund ist |
| `omnitron webapp open` | Die laufende Webapp im Systembrowser öffnen (startet sie zuerst, falls sie gestoppt ist) |

Alle Console-Lebenszyklusbefehle unterstützen `--json` mit einem strukturierten Ergebnis und
ohne Fortschrittstext. Ein fehlgeschlagener Folgeschritt nach erfolgreichem Start wird als
`outcome: "applied"` gemeldet, anstatt zu implizieren, die Console sei wieder gestoppt worden.
Verwenden Sie `omnitron --json webapp status`, um den beobachteten Containerzustand zu inspizieren;
siehe [CLI-Ausgabe und Lebenszyklusergebnisse](./cli.md#webapp-console-ui).


## Projektumschalter {#project-switcher}

Die Kopfzeile zeigt den durch die aktuelle URL benannten Workspace an. Nutzen Sie das Workspace-Menü, um erneut zu einem Projekt zu wechseln. Wenn Sie einen Link zu einem anderen Projekt öffnen, gelangen Sie zum Eigentümer der Ressource, auch in einem neuen Tab. Die Zurück-Schaltfläche des Browsers kehrt zur vorherigen Adresse und deren Stack-Filter zurück.

## Leere und nicht verfügbare Daten {#empty--error-states}

Eine abgeschlossene Inventarisierung mit null Einträgen zeigt einen Leerzustand an. Ein initialer Lesefehler
zeigt die Fehlermeldung und eine Aktion zum erneuten Versuch an. Schlägt eine Aktualisierung nach einem
früheren Erfolg fehl, kennzeichnen Seiten, die den letzten Messwert behalten, diesen als veraltet.
Eine Zugriffsverweigerung löscht geschützte Messwerte in der betroffenen Ansicht. Eine verspätete Antwort
aus der vorherigen Ansicht kann sie nicht erneut befüllen. Prüfen Sie vor einem erneuten Versuch den aktuellen Workspace
und die Berechtigung.

## Performance-Merkmale {#performance-characteristics}

- **Code-Splitting** — jede Seite wird mit `React.lazy` geladen.
- **HMR** — Vite + SWC; im Dev-Modus sofort wirksam.
- **Polling + Push** — Seiten fragen den Daemon in einem Intervall ab und
  der gemeinsame `zustand`-Realtime-Store wendet gepushte Ereignisse an; keine
  TanStack/React-Query-Cache-Schicht. `usePolledResource` und
  `usePollingEffect` binden das Polling in `useLayoutEffect` ein (und aktualisieren Callback-Refs
  erst nach abgeschlossenen Renders), sodass React `<Suspense>` Timer trennt und
  Hintergrundlesevorgänge pausiert, während eine Ansicht ausgesetzt oder ausgeblendet ist, und gemountete
  Inventar-Reader während Layout-Phase-Polls verfügbar bleiben.
- **WebSocket** für `OmnitronEvents`-Abonnenten — ein
  `DaemonWsClient`-Socket pro Tab.

## Neue Seite hinzufügen {#adding-a-new-page}

1. Legen Sie die Seite unter `src/pages/` ab und registrieren Sie ihre Lazy-Route in `src/routes/index.tsx`.
2. Deklarieren Sie den System- oder Projektbereich der Seite, die erforderlichen RPC-Berechtigungen und die Unterstützung für Stack-Filter in `src/routes/navigation.tsx`. Seitenleiste, Befehlspalette und Route-Guard lesen dieselbe Definition. Verwenden Sie für Links zu Ressourcen den gemeinsamen Workspace-URL-Builder.
3. Lesen Sie über den typisierten Netron-Service in `src/netron/client.ts`. Verwenden Sie das gemeinsame Inventar für Projektdaten und `usePolledResource` für unabhängig aktualisierte Messwerte wieder.
4. Testen Sie den Direkteinstieg, Workspace-Wechsel sowie die Rolle mit den geringsten Rechten, die die Seite nutzen darf.

## Anti-Patterns {#anti-patterns}

- **Speichern von Secrets in `localStorage`.** Verwenden Sie dort nur das Auth-Token;
  für echte Secrets ist `OmnitronSecrets` des Daemons der richtige
  Ort.
- **Polling statt Abonnieren.** Wenn `OmnitronEvents`
  die Änderung bereits aussendet, nutzen Sie es — das erspart dem Daemon viele
  RPC-Roundtrips.
- **Umgehen von `AuthGuard`.** Jede geschützte Route sollte
  unter dem `<AuthGuard>`-Wrapper liegen; Ad-hoc-Auth-Prüfungen pro Seite
  laufen auseinander.
- **Direktes Aufrufen des Daemons mit `fetch`.** Verwenden Sie die typisierten
  Service-Proxys aus `src/netron/client.ts` — sie übermitteln das
  Bearer-Token und liefern Ihnen End-to-End-Typen aus den Daemon-DTOs.

## SSH- und Rollenverwaltung {#ssh-and-role-administration}

Der [SSH-Workspace](./terminal.md) bietet unabhängige Terminal-Tabs, geteilte Ansicht, Suche, Einfügeprüfung und einen gemeinsamen CLI-/Backend-Lebenszyklus über Xec. Er wird per Lazy-Loading geladen und bleibt nach der ersten Nutzung über Navigationen hinweg gemountet.

[Access](./access.md) zeigt die Richtlinie des laufenden Daemons für jede menschliche Rolle an. Administratoren können Konten anlegen, Rollen ändern und Sitzungen widerrufen. Kontoänderungen und die zugehörigen Audit-Zeilen werden gemeinsam festgeschrieben; Abfragen des Kontoverzeichnisses geben niemals Passwort-Hashes oder Secrets für den zweiten Faktor zurück.

## Kompakte Navigation und Scrollen {#compact-navigation-and-scrolling}

Console-Seiten verwenden eine einzelne Breadcrumb-Leiste zur Orientierung und Navigation. Eine ausgeblendete Überschrift der ersten Ebene sowie der Titel des Browser-Tabs bewahren den Seitennamen für die Barrierefreiheit. Übergeordnete Breadcrumb-Einträge nutzen clientseitiges Routing, sodass beim Navigieren zwischen Bereichen gemountete Workspaces und deren SSH-Sitzungen erhalten bleiben. Seitenaktionen verbleiben neben der Breadcrumb-Leiste; Inhaltsüberschriften kennzeichnen weiterhin Karten und Unterabschnitte.

Der aktive Eintrag in der Seitenleiste kennzeichnet den Bereich, zu dem die geöffnete Ressource gehört. Übergeordnete Breadcrumbs verlinken auf Bestandsübersichten, die der Operator lesen kann. Die Zurück-Schaltfläche des Browsers stellt die verweisende Seite mit ihrem ursprünglichen Workspace und Filter wieder her.

Die Anwendungsschale (Application Shell) füllt den verfügbaren Viewport aus. Kopfzeile, Navigation und Statusleiste bleiben innerhalb des Fensters fixiert, während normale Seiten im Hauptbereich scrollen. SSH-Bereiche und die Topologie-Zeichenfläche verwalten ihr internes Scrollen selbst. Die Statusleiste blendet auf schmalen Bildschirmen schrittweise sekundäre Details aus, behält jedoch den Verbindungs- und Anwendungsstatus (Health) bei. Prism-Theme-Tokens liefern die Farben für Terminal-Hintergrund, Text, Cursor und Auswahl.


### Feedback für Operationen {#feedback-for-operations}

Durch Benutzer ausgelöste Vorgänge reagieren unmittelbar am Ort der Aktion. Das gemeinsame `OperationStatus` der Console zeigt den Operationsnamen, den relevanten Kontext sowie die verstrichene Wartezeit an; MUI-Loading-Buttons verhindern mehrfache Übermittlungen. Nach zehn Sekunden weist der Status explizit darauf hin, dass weiterhin auf eine Bestätigung gewartet wird. Dabei handelt es sich um Warteindikatoren, nicht um Fortschrittsschätzungen. Screenreader erhalten den Operationsstatus, ohne dass jede Sekunde eine Sprachausgabe erfolgt; Einstellungen für reduzierte Bewegungen (Reduced Motion) werden berücksichtigt.

Dieses Feedback wird beim Herstellen und Schließen von SSH-Verbindungen, beim Öffnen und Speichern von Dateien, bei Übertragungssteuerungen, Konto- und Rollenänderungen, Stack-Importen, Topologie-Lesevorgängen/-Planungen/-Änderungen, beim Speichern von Automatisierungsdefinitionen, bei der Release-Bereinigung sowie bei manuellen Node-Aktualisierungen verwendet. Fehler verbleiben in dem Dialog oder Workspace, in dem die Operation angefordert wurde. Schreiboperationen (Mutationen) werden nicht automatisch wiederholt. Ein Request-Timeout darf nicht als Beweis dafür dargestellt werden, dass die entfernte Operation fehlgeschlagen ist oder abgebrochen wurde.

Während einer Aktualisierung im Hintergrund kann die aktuelle autorisierte Ansicht den letzten erfolgreichen Wert beibehalten. Eine explizite Aktualisierung zeigt ihren eigenen Wartezustand an. Übertragungen übernehmen den Byte- und Dateifortschritt vom Daemon; ein Upload, der auf die Veröffentlichung wartet, bedeutet nicht allein deshalb den Abschluss, weil alle Bytes übertragen wurden.

Der Design-Vertrag für jede neue Aktion lautet gleich: sofortige Rückmeldung, ein wahrheitsgemäßer Wartezustand, ein bestätigtes Ergebnis oder eine handlungsorientierte Fehlermeldung sowie Details auf Abruf. Platzieren Sie das primäre Feedback neben dem auslösenden Steuerelement; vermeiden Sie doppelte Banner und Dialoge. Ein unbekannter Abschluss ist ein eigenständiger Zustand – niemals ein Erfolg oder ein frei erfundener Prozentwert. Tastaturfokus und barrierefreie Statusansagen sind fester Bestandteil der Aktion und kein zusätzlicher Interaktionsmodus.

CLI und Agenten müssen dieselben Ergebniskategorien und Diagnose-IDs erhalten wie die Console. Im HTTP-RPC unterscheiden stabile numerische Fehlercodes zwischen verweigertem Zugriff (403), verlorener Identität (401), Konflikten (409) und nicht erreichbarer Autorität (503). Weder ein Lade-Spinner noch eine englische Fehlermeldung stellt einen Automatisierungsvertrag dar.

### Ein aufgeklapptes Log-Ereignis lesen {#reading-an-expanded-log-event}

Ein aufgeklapptes Ereignis führt die ausgewählte Zeile auf einer gemeinsamen Fläche fort, mit einer schmalen Akzentlinie für das Log-Level und ausgerichteten Kontextfeldern, die durch dünne Trennlinien abgesetzt sind. Mehrzeilige Nachrichten behalten Zeilenumbrüche bei, und lange Tokens werden innerhalb des Viewports umgebrochen. In schmalen Fenstern rückt die Nachricht unter Zeitstempel, Anwendung und Level, und die Metadatenfelder werden untereinander gestapelt.

Mit **Enter** oder der **Leertaste** auf der Zeile wird diese aufgeklappt. **Escape** klappt das Ereignis wieder ein und setzt den Fokus zurück auf das Aufklappelement. Anwendungsfelder, Ereignis- und Erfassungszeiten, Quell-Stream, Trace und Labels bleiben lesbar, ohne dass eine JSON-Ansicht geöffnet werden muss. **Rohes Ereignis** legt den vollständigen Originaldatensatz einschließlich Erfassungssequenz und Empfangs-Metadaten offen. **JSON kopieren** kopiert diesen Datensatz und meldet Fehler bei der Zwischenablage mit einem Fallback auf auswählbaren Text.

### Tabellen, Filter und Overlays {#tables-filters-and-overlays}

Die gemeinsam genutzten Prism-Komponenten `Table` und `AdminDataTable` kapseln horizontales Scrollen innerhalb von `TableViewport`. Fokussieren Sie einen benannten Tabellenbereich, um mit der Tastatur zu scrollen; Zeilen mit `onRowClick` akzeptieren ebenfalls Enter und Leertaste, ohne verschachtelte Links oder Schaltflächen abzufangen. Die Paginierung bleibt außerhalb der scrollenden Zeilen und ordnet sich neu an, wenn ihr Container schmal ist. `maxHeight` begrenzt die Zeilen, nicht die Paginierung. Die Console gibt breiten operativen Tabellen eine lesbare Mindestbreite, anstatt deren Spalten in das Fenster zu quetschen.

Das Audit ist ein ausschließlich für Administratoren zugänglicher Verlauf von Control-Plane-Aktionen über alle Projekte hinweg; die Workspace-Auswahl schränkt ihn nicht ein. Ressourcen-, Aktions- und Akteursfilter sind explizit. Jede Zeile zeigt einen kompakten Zeitstempel, die Aktion, das Ergebnis und den Akteur. Klappen Sie die Zeile per Klick, Enter oder Leertaste auf, um den genauen Zeitpunkt, die Ressource, den Ursprung sowie strukturierte Details über denselben Feld-Renderer wie bei Anwendungslogs zu lesen. Escape klappt die Details wieder ein. Lange Bezeichner werden innerhalb der Zeile umgebrochen.

Akteurs-Badges bewahren die Unterscheidung zwischen **Lokaler Client** (`omnitron-local`, CLI oder MCP, die über den privaten Unix-Socket zugelassen wurden), **System** (eine eigene Aktion des Daemons), **Service** (ein anderer Control-Plane-Principal) und **Benutzer** (ein Console-Konto). Die vollständige gespeicherte Identität bleibt in den Details verfügbar; ein Badge erfindet keinen Benutzernamen und führt keine unterschiedlichen Principals zusammen.

**Ältere laden** friert die sichtbare Seite ein und folgt der ID des letzten Eintrags. Bei identischen Zeitstempeln sortiert der Server nach der ID und vergleicht Zeitstempel direkt in PostgreSQL, sodass die geringere Zeitstempelpräzision von JavaScript keine Datensätze überspringen kann. **Fortsetzen** oder **Aktualisieren** kehrt zur neuesten Seite zurück. Ein gelöschter Cursor erfordert eine Aktualisierung; ein nicht verfügbarer Verlauf wird nicht als leeres, intaktes Protokoll dargestellt. Strukturierte Details sind in der Größe begrenzt, und Zugangsdaten werden sowohl beim Schreiben als auch beim Lesen geschwärzt – einschließlich verschachtelter Arrays aus älteren Datensätzen. Historische `[object]`-Platzhalter können Informationen, die nie gespeichert wurden, nicht wiederherstellen.

Der Zugriffsbereich nutzt ein kompaktes Menü für Kontoaktionen, eine einklappbare Rollenreferenz sowie eine zurücksetzbare Berechtigungssuche mit einem expliziten Zustand für fehlende Treffer. Berechtigungen stammen weiterhin vom Daemon; eine visuelle Neuanordnung ändert nichts an den Richtlinien.

Formulare und Menüs erben die MUI-Überschreibungen von Prism. Dialoge füllen kleine Viewports mithilfe von `100dvh` aus; ihr Inhalt scrollt, während Aktionsschaltflächen erreichbar bleiben. Lange Menübeschriftungen werden umgebrochen, Formularpaare stapeln sich auf kleinen Fenstern untereinander, und sekundäre Kontoaktionen geben beim Schließen den Tastaturfokus an ihren Auslöser zurück. Öffnen Sie einen Bestätigungsdialog, um eine Operation zu prüfen; das bloße Öffnen eines Menüs oder Formulars führt sie noch nicht aus.

Die Workspace-Auswahl verwendet dasselbe MUI-Menü und dieselben Prism-Abstände wie Zeilenaktionen, Select-Steuerelemente und Kontextmenüs. Menügruppen haben symmetrische Abstände zu Trennlinien, und das Menü scrollt innerhalb des Viewports als ein einziger Tastaturbereich. Pfeiltasten wechseln zwischen den Einträgen; Pos1/Ende springen an den Anfang bzw. das Ende. **Projekt hinzufügen** öffnet das bestehende Registrierungsformular und wird nur mit `OmnitronProject.addProject` angeboten; das Öffnen des Formulars registriert noch nichts.

Führen Sie alle Console-Tests mit `pnpm --dir apps/omnitron/webapp test` aus. Dieser Befehl umfasst sowohl `test/webapp` als auch die direkt im Quellcode liegenden Tests unter `webapp/src` mit denselben Aliasen wie die Paket-Suite, einschließlich realer Verbindungspunkte von Topologie-Knoten.

Die Console übergibt das gemeinsame `omnitronTheme` von Prism an `PrismProvider`. Das Theme liefert die hellen und dunklen Oberflächen, die Komponentengeometrie sowie die Interaktionszustände.

## Automatisierungs-Workspace {#automation-workspace}

Administratoren nutzen **Pipelines**, um Task-Abhängigkeiten zu bearbeiten, Ausführungsziele auszuwählen und eine exakte Definition zu prüfen, bevor sie einen Lauf starten. Öffnen Sie einen aufgezeichneten Lauf, um dessen Schritte und Ausgabe zu inspizieren. [Pipeline-Ausführung und -Wiederherstellung](./automation.md)

**Flows** verbindet Quellen, Entscheidungen und Ausgaben. Ein Administrator kann ein Beispielereignis testen und die vorgeschlagene Auswirkung prüfen, bevor der Graph im ausgewählten Workspace aktiviert wird. [Einen Ereignis-Flow erstellen](./flows.md)

**Agent Studio** verbindet einen Operator über lokale Subscription-Konnektoren mit einem Team. Im System-Workspace kann ein Interview einen Projekt-Starter empfehlen. In einem Projekt-Workspace gehört die Konversation zu diesem Projekt und kann auf einen einzelnen Stack beschränkt werden. Der Operator prüft den Vorschlag. Dateierstellung und Deployment nutzen die Berechtigungen und den Prüfprozess ihrer jeweiligen Services. [Agent Studio ausprobieren](./studio.md#try-agent-studio)

## Watch-Konfiguration {#watch-configuration}

Beim erneuten Aktivieren des Watch-Modus wird die zuletzt vom Daemon akzeptierte Boot- oder Reload-Konfiguration verwendet, einschließlich einer aus einem registrierten Projekt ausgewählten Konfiguration. Es wird keine fremde Konfiguration aus dem Arbeitsverzeichnis des Aufrufers neu ermittelt. Build-Watcher für registrierte Anwendungen erscheinen im selben Watch-Status wie klassische Datei-Watcher.

Das Einlesen von Definitionen, initiale Builds und Watch-Rebuilds lösen Compiler-Quelllabels und Diagnosen relativ zum Quelleinstiegspunkt auf. Sie hängen nicht vom Arbeitsverzeichnis des Controller-Prozesses ab. Der Quellcode von Workspace-Paketen wird nach derselben Auflösungsrichtlinie kompiliert; installierte Pakete behalten ihre Runtime-Abhängigkeitsidentität.


## Datei-Workspace {#file-workspace}

[Dateien](./files.md) bietet zwei unabhängige Node-Speicherorte in Tabs, versionsgeprüfte Textbearbeitung und dauerhafte Kopiervorgänge über Nodes hinweg. Prism-Tabs und Tabellen-Viewports teilen sich die Console-Shell; CodeMirror wird erst geladen, wenn ein Dokument geöffnet wird. Schmale Fenster behalten beide Bereiche über einen A/B-Umschalter bei. Der Standard-Export ist `/`, begrenzt durch die Administrator-Autorisierung und das Betriebssystemkonto des Daemons; die Node-Konfiguration kann Wurzelverzeichnisse einschränken, schreibgeschützt machen oder den Zugriff deaktivieren. Die Auswahl eines Verzeichnisses stellt explizite Modi für Archivdateien sowie Packen-und-Wiederherstellen bereit, wobei verfügbare Formate auf den gewählten Nodes geprüft werden. Der Übertragungsfortschritt unterscheidet zwischen Snapshots, Kodierung, Netzwerk-Bytes, Wiederherstellung und unvollständiger Veröffentlichung; bei Bereinigungsfehlern bleibt eine dedizierte Wiederholungsaktion erhalten.


## Gemeinsame API-Verträge {#shared-api-contracts}

Console und CLI teilen sich die von `@omnitron-dev/omnitron/dto/services` exportierten Wire-Verträge. Backup-Abdeckung, Audit-Abfragen, Node-Health, Rollout-Fortschritt und Release-Build-Fortschritt sind in der gemeinsamen DTO-Schicht deklariert; die Daemon-Implementierungen verwenden dieselben Definitionen. Bestehende Service-Typexporte bleiben aus Kompatibilitätsgründen verfügbar. Die Typprüfung der Console lädt keine Daemon-, Datenbank- oder Service-Implementierungen, und ein Compiler-Graph-Regressionstest erzwingt diese Grenze.

## Console-Updates veröffentlichen {#publishing-console-updates}

Aus einem Source-Checkout führt `pnpm --filter @omnitron/console build` eine Typprüfung durch und erstellt den Build vor der Veröffentlichung in einem temporären Verzeichnis. `omnitron webapp build` verwendet denselben Pfad. Es lässt Vite niemals das Verzeichnis leeren, das nginx ausliefert.

Gehashte Assets werden aufgenommen, bevor das neue HTML atomar ersetzt wird, während das eingehängte Verzeichnis an Ort und Stelle bleibt. Bestehende URLs können ihre Bytes nicht ändern. Der Publisher behält mindestens drei Generationen sowie eine siebentägige Schonfrist; die Bereinigung entfernt nur Dateien, die in seinem Publikations-Ledger verzeichnet sind und deren Bytes unverändert sind. Unbeteiligte Dateien werden niemals gelöscht. Das Ledger und ein exklusiver Schreib-Lock liegen neben `dist`, außerhalb des Web-Roots. Ein abgebrochener Publisher hinterlässt einen Lock mit seiner PID zur Überprüfung; vergewissern Sie sich, dass der Prozess beendet ist, bevor Sie ihn entfernen.

Der Runtime-Freezer lehnt ein Paket ab, das ein `webapp`-Verzeichnis ohne `webapp/dist/index.html` enthält. Schließen Sie die vollständige vorab gebaute Console vor dem Einfrieren ein; ein absichtlich Headless-Paket lässt `webapp` vollständig weg. Ändern Sie niemals eine versiegelte Runtime, um fehlende Assets hinzuzufügen: Erstellen Sie ein vollständiges Artefakt, verifizieren Sie es, aktivieren Sie es dann über den Workflow für die [Backend-Übergabe](./backend-handoff.md) und gleichen Sie den Console-Container mit `omnitron webapp start` ab.

Nur erfolgreiche Asset-Antworten werden zwischengespeichert: URLs mit Content-Hash sind unveränderlich; ungehashte Assets erfordern nach einer Stunde eine Revalidierung. Fehlgeschlagene Antworten, einschließlich fehlender Chunks (404), verwenden `Cache-Control: no-store`. Dies verhindert, dass eine vorübergehend fehlende Datei einen Browser nach der Wiederherstellung auf einer fehlgeschlagenen Route festhält. Browser, die solche Fehler aus älteren Versionen zwischengespeichert haben, erfordern möglicherweise ein erzwungenes Neuladen (Hard Reload).

Ein geöffneter Tab behält seinen geladenen Build bei. Console vergleicht seine Build-ID mithilfe des [Prism-Update-Monitors](../frontend/prism/components.md#update-notices) mit der Version in `/console-version.json`. Zwei Hinweise bieten aus unterschiedlichen Gründen **Neu laden** an.

- **Console-Update verfügbar.** Der Server hat eine andere Build-ID gemeldet.
- **Diese Seite konnte nicht geladen werden.** Eine Ressource konnte nicht geladen werden. Prüfen Sie die Verbindung, bevor Sie davon ausgehen, dass ein neuer Build verfügbar ist.

Eine fehlgeschlagene Route lässt geöffnete Editoren und Terminals eingehängt. Speichern Sie Ihren Entwurf und prüfen Sie ausstehende Vorgänge, bevor Sie **Neu laden** wählen. Die Schutzabfrage des Datei-Editors für ungespeicherte Änderungen gilt auch für ein explizites Neuladen. Console lädt die Seite nicht automatisch neu und wiederholt keinen Befehl.

Verwenden Sie vom Omni-Quellverzeichnis aus `pnpm exec xec build-console --out-dir` mit einem neuen Zielverzeichnis, um einen Kandidaten zu prüfen, zu bündeln und zu kennzeichnen. Um aus einem geprüften Checkout zu veröffentlichen, führen Sie den folgenden Befehl aus. Er erstellt den Build erneut und aktualisiert `webapp/dist` dieses Checkouts.

```bash
pnpm exec xec build-console
```

Bewahren Sie den vorherigen geprüften Checkout, den Lock und die Assets für eine Wiederherstellung auf. Ein reines Console-Update startet weder den Daemon noch Anwendungen oder Experiment-Worker neu. Die Aktualisierung von Backend-Code bleibt ein separater [Daemon-Wartungsvorgang](./daemon.md#updating-a-source-runtime).

Console konfiguriert die von Prism verwendete Chart-Engine mit den Linien-/Flächen- und Balken-Renderern, Legenden, Tastaturinteraktion, Symbolleiste, Exporten und Annotationen. Andere Prism-Konsumenten behalten ihre Standard-Engine bei. Fügen Sie weitere Chart-Importe in `src/charts.ts` von Console hinzu, wenn Sie einen weiteren Chart-Typ einführen. MUI/Emotion-Chunks bewahren die Initialisierungsreihenfolge der Quellen; testen Sie die gebaute App nach Änderungen an den Chunking-Regeln im Browser und verlassen Sie sich nicht nur auf einen erfolgreichen Exit-Code des Bundlers.

Die Publisher-Regressionssuite umfasst unterbrochenen HTML-Austausch, Assets bereits geöffneter Tabs, Konflikte bei unveränderlichen URLs und begrenzte Aufbewahrung. Führen Sie sie mit `pnpm --filter @omnitron-dev/omnitron test:console-publication` aus.

### Historische Abdeckung in der Node-Diagnose {#historical-coverage-in-node-diagnostics}

Die Replikationsanzeige trennt eine fehlerfreie aktuelle Warteschlange von der Abdeckung aus der Zeit, bevor dauerhafte Empfangsbestätigungen existierten. Erweitern Sie **Verlauf vor Empfangsbestätigungen · Abdeckung und Lücken** für jeden geprüften Quellbereich, geprüfte/erwartete Zeilen, vorhandene und wiederhergestellte Datensätze, Prüfzeitpunkt, beibehaltene Genauigkeit und nicht verfügbare frühere Historie. Dies verwendet dieselben Nachweise wie `omnitron node check`; siehe das [Wiederherstellungsverfahren](./cluster.md#history-before-delivery-receipts).

Wenn eine geprüfte Wiederherstellung eine bekannte Lücke schließt, zeigt der aufklappbare Bereich die zugehörige Erklärung, den Prüfzeitpunkt und eine separate Nachweisquelle an. Das ursprüngliche Audit bleibt verfügbar; keine ungelöste Warnung wird durch eine erfolgreiche Anzeige der aktuellen Warteschlange aufgehoben.


### Live-Log-Tail und vollständiger Verlauf {#live-log-tail-and-complete-history}

Die Anwendungskarte startet mit bis zu 200 Log-Einträgen. Mit einem Cursor fragt der Live-Tail im Zwei-Sekunden-Takt mit einem begrenzten Fenster von bis zu 50 passenden Ereignissen pro Abfrage ab und hält bis zu 2.000 Zeilen im Browser vor. Ein volles Fenster wird ausdrücklich markiert: Ein Laststoß kann das übersteigen, was der Tail anzeigt. Verwenden Sie einen historischen Zeitraum und Seitenumbruch für den vollständig gespeicherten Datenbankbestand, einschließlich verspätet eintreffender Ereignisse mit früheren Quell-Zeitstempeln. Die Indikatoren für Erfassung/Journal und Datenbankbestätigung beschreiben die dauerhafte Speicherung unabhängig von dieser begrenzten Anzeige. Ein fehlerfreier Erfassungsindikator bedeutet nicht, dass jede gespeicherte Zeile aktuell auf dem Bildschirm sichtbar ist.


### Releases und aktuelle Deployments {#releases-and-current-deployments}

Die Ansicht **Deployment-Status** unter Releases und Stack-Details kombiniert das vorhandene Projektinventar mit dem Deployment-Verlauf. Sie zeigt die tatsächliche Anzahl laufender/konfigurierter Anwendungen jedes Stacks sowie die Node-Erreichbarkeit an. Das zuletzt aufgezeichnete Deployment wird separat datiert und verlinkt. Die Anzahl der im Controller gespeicherten Artefakte nutzt den ausgewählten Projektfilter. Das Bauen eines Artefakts startet keinen Stack.

**Verlauf: Test** ist eine neutrale historische Bezeichnung. **Git: kein Remote-Branch** beschreibt eine Beobachtung aus der Versionskontrolle zur Build-Zeit, kein lokales Deployment. Prozesse, die ihr aktuelles Release nicht nachweisen, zeigen **Aktuelles Release nicht gemeldet** an. Fehlgeschlagene Lesevorgänge und nicht erreichbare Nodes bleiben unbekannt. Inventar-Aktualisierungen verwenden den gemeinsamen Workspace-Store wieder; ein Projektwechsel verwirft verspätete Antworten des alten Workspaces.

Verifizierte Startnachweise erscheinen getrennt vom Deployment-Verlauf, mit Abdeckung pro Node und konkreten Gründen für fehlende oder widersprüchliche Nachweise. **Installierte Dateien prüfen** startet einen expliziten schreibgeschützten Vergleich mit aufbewahrten Archiven. Die Aktion zeigt den Fortschritt an und hält ihr mit Zeitstempel versehenes Ergebnis getrennt von der Start-Identität: Geänderte installierte Dateien, mehrdeutige Basis-Releases und nicht unterstützte Node-Backends werden nicht zu einem verifizierten laufenden Release. Übereinstimmende Einstiegspunkte werden als Teilprüfungen gekennzeichnet, nicht als vollständige Installationsintegrität.

`omnitron release status <project>` verwendet dasselbe Lesemodell; fügen Sie `--inspect-installed` für denselben bedarfsweisen Festplattenvergleich hinzu. Siehe [Releases und Verifizierung](./releases.md#understand-what-is-built-and-what-is-running) für die Nachweisgrenzen, JSON und Exit-Codes.

## Siehe auch {#see-also}

- [CLI](./cli.md) — dieselbe Bedienoberfläche über das Terminal
- [Services-Referenz](./services-reference.md) — jeder RPC, den die Webapp nutzt
- [Architektur](./architecture.md) — wo die Webapp angesiedelt ist
- [Prism](../frontend/prism/index.md) — stellt den `@omnitron-dev/prism/netron`-RPC-Client bereit, den die Webapp verwendet, sowie ausgewählte UI-Komponenten (der Großteil der UI basiert auf MUI)
- [netron-browser](../frontend/netron/browser.md) — der zugrunde liegende Browser-RPC-Transport, auf dem der netron-Client von Prism aufbaut
