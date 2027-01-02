---
id: "de/omnitron/release-readiness"
slug: "/de/docs/omnitron/release-readiness"
title: "Release-Bereitschaft"
description: "Geordneter Implementierungs- und Abnahmeplan für Control Plane, Ausführung, Sicherheit, Console und Paketintegrationen."
locale: "de"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "22e9a2bc4f33007d"
---

# Release-Bereitschaft {#release-readiness}

Diese Seite definiert Implementierungs- und Abnahmekriterien (Gates). Sie ist kein
Live-Release-Statusbericht. Jedes Gate erfordert Code, adversariale Tests,
Dokumentation und paketierte Verifizierung. Die Aktivierung einer Installation
benötigt einen eigenen geprüften Nachweis. Verfolgen Sie **implementiert**, **verifiziert**
und **aktiviert** getrennt: Ein bestandener Quelltest belegt nicht, dass die
laufende Flotte einen Fix erhalten hat. Nutzen Sie für diese Entscheidungen den
Qualifizierungsnachweis des Kandidaten sowie den Status der jeweiligen Installation.

Der Umfang umfasst die bekannten Release-Blocker und die zuvor identifizierten
Produkteinschränkungen. Verschieben Sie keinen Punkt stillschweigend, indem Sie ihn
in ein Roadmap-Feature umbenennen. Verhindert eine externe Abhängigkeit den Abschluss,
dokumentieren Sie die genaue Abhängigkeit und belassen Sie die Funktion so lange
nicht verfügbar oder ausdrücklich eingeschränkt, bis ihre Abnahmekriterien erfüllt sind.

## Abschließende npm-Qualifizierung {#final-npm-qualification}

Frieren Sie einen Quell-Commit ein und bereiten Sie dessen exakten Archiv-Batch vor.
Prüfen Sie die Nachweise mit `--status`. Behalten Sie `--finish` dem
[autorisierten Publisher](../community/contributing.md#release-process) in der
Omnitron-Registry vor.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Öffentliche GitHub-Actions-Transfers setzen sowohl beim Preflight als auch bei der
Download-Auswahl einheitlich ein natives Archivlimit von `160 MiB` durch. Für die
Release-Qualifizierung laden `xec update qualify`, `xec update fetch` und
`xec host-operator` Archive ab `>= 8 MiB` in parallelen `1 MiB`-Byte-Ranges über
bis zu `6` gleichzeitige Worker herunter (`300 s` Timeout pro Anfrage). Sobald im
ersten Durchlauf `5` (`width - 1`) Ranges ins Stocken geraten und zurückgestellt
werden, wiederholt der Dispatcher diese stockenden Ranges, bevor der Transfer auf
einen einzelnen Worker degradiert, der das Ende serialisiert; verifizierte Ranges
verbleiben im Speicher, die Parallelität halbiert sich über Wiederholungen bei
vorübergehenden `GET failed`-Fehlern bis auf `2`, und ein einzelner feststeckender
Range teilt sich in zwei Sub-Ranges auf, ohne verifizierte Downloads erneut zu
übertragen. Kleine Archive (`< 8 MiB`) und CI-Wiederherstellungen nutzen ein
einzelnes begrenztes natives ZIP-GET, das durch die gesamte Transferfrist sowie
einen 5-minütigen (`300 s`) Inaktivitäts-Watchdog gesteuert wird (mit
Fortschrittsmeldungen alle `16 MiB`, Ablehnung unvollständiger Bodys und
Wiederholung über Ranges innerhalb derselben Frist nur dann, wenn der Fehler
auftritt, bevor Bytes eingetroffen sind, nachdem die Artefaktauswahl erneut
verifiziert wurde). `xec host-operator` schreibt den Transferfortschritt auf `stderr`
und behält seinen JSON-Nachweis auf `stdout`. Übergeben Sie `--native-archive <file>`
an `xec update fetch` oder `xec host-operator`, um ein privates verifiziertes ZIP
nach einem fehlgeschlagenen Transfer wiederzuverwenden (wobei Run-ID und SHA-256
unabhängig erneut geprüft werden). Fehlgeschlagene CI-Jobs werden während der
Archivvorbereitung explizit gemeldet, und der Empfänger verifiziert die vollständige
ZIP-SHA-256 sowie die exakte geplante Datei-Allowlist, bevor er `0600`-Dateien im
`0700`-Staging schreibt.

Die Vorbereitung baut und packt genau einmal und behält die Archive anschließend ein,
bevor drei unabhängige npm-Consumer geprüft werden: die minimale Runtime, alle
öffentlichen Pakete zusammen sowie Lumen für sich allein. Jeder Consumer verifiziert
die installierten Archividentitäten und führt ein Audit aus; der Lumen-Consumer
prüft zusätzlich SSR-, MCP- und Browser-Verhalten. `release.json` wird erst
geschrieben, nachdem Abnahme und Bereinigung erfolgreich waren. Ein abgelehnter
Consumer kann die Abnahme gegen denselben Producer und dieselben Archiv-Bytes erneut
versuchen; geänderte Eingaben oder beschädigte Archive verweigern die Wiederverwendung.

`--status` und die Veröffentlichung verifizieren das abgenommene Archivinventar,
die kanonischen Producer- und Abnahmenachweise, den Quell-Commit, das Rezept, die
Policy und das Abhängigkeits-Lockfile. Die Veröffentlichung wiederholt weder Builds
noch Consumer-Prüfungen oder das Hashing des Runtime-Baums. Der
Veröffentlichungsprozess darf eine andere Node-Version oder Umgebung verwenden als
der aufgezeichnete Producer. Eine fehlende Abnahme, eine unvollständige Bereinigung
oder geänderte Nachweise blockieren die Veröffentlichung.

Die Runtime-Qualifizierung ist ein separater Vorgang:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Sie verifiziert die abgenommene Vorbereitung als ersten sauberen Build, führt einen
zweiten unabhängigen Build durch und erfordert CI sowie native Übergänge/Rollbacks
auf den konfigurierten Node-Versionen. Vergleich, CI und native Qualifizierung
laufen nebenläufig und behalten jeweils ihre eigenen Stage-Nachweise. Eine
fehlgeschlagene oder nicht verfügbare Stage bleibt fehlgeschlagen oder nicht
verfügbar; die npm-Abnahme ersetzt sie nicht. Verwaltete Runtime-Updates setzen
diese Qualifizierung voraus. Eine vollständige Runtime-Qualifizierung ist keine
Voraussetzung für die npm-Veröffentlichung.

Die Runtime-Abnahme deckt zudem den Zulassungsvertrag der Zielinstallation ab:

1. Die Remote-Release-Zulassung nutzt das verifizierte residente Owner-Protokoll und
   genau das Node-Target, das diese Installation verwenden wird. Eine eingefrorene
   Anwendung besitzt ihr eigenes SDK; die Gleichheit mit dem Git-Commit des Owners
   ist kein Kompatibilitätsvertrag. Eine fehlende Identität, ein nicht unterstütztes
   Owner-Protokoll, eine unvollständige Closure oder ein abweichendes
   Target müssen die Auslieferung verweigern. Siehe [Release-Zulassung](./releases.md).
2. Compiler- und Linter-Prüfungen decken Produktivcode sowie alle Test-Fixtures ab.
   Die Server-Tests von Omnitron erben dessen strikte Backend-Optionen; Console-Tests
   verwenden dessen Browser-Konfiguration. Beides gehört zum regulären
   Workspace-Typecheck.
3. Die native Qualifizierung liefert eine mit dem Kandidaten-SDK gebaute Anwendung
   über den vorherigen Execution-Owner aus, verifiziert ihren privaten
   Abhängigkeitsgraphen, verwendet die verifizierte Installation wieder und stellt
   die beibehaltene Anwendung wieder her. Eine übereinstimmende Controller-Version
   allein ist kein Nachweis der Anwendungskompatibilität. Protokollieren Sie CLI- und
   Console-Abnahme getrennt von isolierten Fixtures.

Verwenden Sie ein bestandenes Ergebnis eines früheren Commits nicht als Nachweis
für den ausgewählten Commit. Vorbereitung und Veröffentlichung aktivieren die Flotte
nicht. Jede erforderliche Live-Pause benötigt vorab einen expliziten Übergangs-,
Verifizierungs- und Rollback-Plan.

Für einen Maintainer-SDK-Export führen Sie das Reproduzierbarkeits-Gate aus dem
Quell-Repository heraus aus:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Dieser eigenständige Befehl führt den regulären Frozen-Install und den vollständigen
Build in zwei unabhängigen Checkouts aus und vergleicht anschließend sowohl die
versiegelte Runtime als auch jedes normalisierte Paketarchiv. Eine erfolgreiche
Ausgabe enthält `runtime/`, `sdk/framework-manifest.json`, die SDK-Archive und
`QUALIFICATION.json`. Betrachten Sie den Qualifizierungsnachweis als
Abschlussmarkierung; ein unvollständiges Verzeichnis ist kein abgenommener Export.
Ohne `--revision` ist der ausgewählte Commit `HEAD`.

Der [Maintainer-Release-Workflow](../community/contributing.md#release-process)
verwendet die abgenommene Vorbereitung als ersten Reproduzierbarkeits-Build wieder,
während der eigenständige Befehl beide von Grund auf neu erstellt. Exportieren Sie
aus den verifizierten Archiven. Ein sauberer Git-Status macht ein bestehendes
Build-Verzeichnis nicht kanonisch: Die Console-Veröffentlichung behält ältere
gehashte Assets bei, damit geöffnete Tabs ihre Chunks weiter laden können. Diese
ausgelieferten Generationen gehören nicht in ein neues SDK-Archiv. Ersetzen Sie
versiegelte Vorbereitungsarchive nicht durch ein späteres Paket eines
Arbeits-Checkouts.

## Invarianten {#invariants}

- Ein Projekt besitzt mehrere Umgebungen/Stacks; eine Allokation identifiziert ihr
  Projekt, ihren Stack, ihren Workload, ihre Revision und ihre Node-Inkarnation.
  Anzeigenamen und Netzwerkadressen begründen keine Eigentümerschaft.
- Kysera besitzt Datenbank-Primitive und Migrationsmechanismen; Titan stellt
  wiederverwendbare Lifecycle-, Policy-, Vertrags- und Integrationsbausteine bereit;
  Omnitron besitzt Infrastruktur-Intent und -Betrieb. Xec besitzt Ausführung und
  SSH; Prism besitzt wiederverwendbare Interaktion.
- CLI, Console und Agenten nutzen dieselben Server-Verträge, Berechtigungen,
  Operationsjournale und Diagnosegründe. Clients entscheiden niemals selbst, ob eine
  Operation sicher ist.
- Jede Mutation wird gegen die aktuelle Autorität und die exakten Ressourcen
  zugelassen. Ein Timeout bedeutet bis zur Abgleichung (Reconciliation) einen
  unbekannten Ausgang – keinen Erfolg und keine Erlaubnis zur Wiederholung.
- Laufende Anwendungen, angepinnte Experimente, Daten und historische Nachweise
  überstehen Entwicklungs- und Backend-Upgrades. Der Austausch des Prozess-Owners
  erfordert einen geprüften Pause- und Rollback-Plan. Quell-Builds nutzen isolierte
  Ausgaben.
- Optionale Funktionen bleiben unabhängig importierbar. Ein Basis-Daemon erfordert
  weder ein Agent-SDK noch einen Browser-Editor, ein Cloud-Konto oder einen
  Konsensdienst.

## Geordnete Delivery-Gates {#ordered-delivery-gates}

| Gate | Implementierungs- und Architekturgrenze | Abnahmenachweise | Abhängig von |
| --- | --- | --- | --- |
| G00 — Baseline | Quellcode-Revisionen, aktive Artefakte, Owner, Anwendungs-PIDs/-Startzeiten, Datenbankschema, Replikationsbestätigungen und fixierte Experimentumgebung inventarisieren. Eine reproduzierbare isolierte Testumgebung und Fehler-Fixtures aufbauen. | Vorher/Nachher-Inventar, unveränderliche Rollback-Artefakte, kein Austausch von Abhängigkeiten im laufenden Betrieb während der Entwicklung. | — |
| G01 — Cluster-Autorität | Anonyme Wahlautorität entfernen; Maschinenidentität an zulässige Operationen binden. Flüchtige Leadership-Annahmen durch dauerhafte Koordination, explizite Fehlersemantik und Fencing ersetzen. Unsichere Netzwerkveröffentlichung mit vorbefüllten Administrator-Zugangsdaten ablehnen. Exakt angeben, welche Datenbank-/Koordinationsverfügbarkeit der Cluster benötigt. | Tests für gefälschte Identität, Replay, veraltete Epoche, Neustart, gleichzeitige Controller, Partitionierung, verlorene Datenbank und verzögerte Antworten. Bei unsicherer Autorität werden weder Leadership noch Effekte zugelassen. | G00 |
| G02 — Stack-Lebenszyklus | Vom Node bestätigter Stopp mit exakter Projekt-/Stack-/Allokations-Eigentümerschaft, Serialisierung und dauerhafter Operationsidentität. Remote-Beobachtung und Infrastruktur bei Teilausfall erhalten. Wiederholungen, verlorene Antworten, unerreichbare Nodes und Legacy-Deployment-Identitäten behandeln, ohne einen anderen Stack zu stoppen. | Multi-Node-Tests mit einem unerreichbaren Node, fehlgeschlagenem Stopp, veralteter Inkarnation, Controller-Neustart und wiederholter Anfrage. CLI und Console stimmen bei gestoppten, teilweisen und unbekannten Ergebnissen überein. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` hält die geprüfte, von `ssh2` abgeleitete Protokollimplementierung, deren MIT-Attribution, Client-Verträge, SFTP und Verbindungs-Leases. Xec Core passt dieses Paket an die Befehlsausführung an; Anwendungen fügen keinen weiteren SSH-Client und keine weitere Protokollrichtlinie hinzu. Upstream-Defekte und den eigenen Fork auditieren; Trust, Streaming, PTY/Resize, Forwarding, Abbruch und Deadlines verifizieren. Öffentliche Typen und das Protokoll müssen sich aus denselben Archiven installieren lassen und funktionieren. | Unabhängige OpenSSH-Interoperabilitäts-Fixtures; Passwort-/Schlüssel-/Agent-Authentifizierung; Host-Key-Mismatch; Unicode-/Binärtransfer; parallele Kanäle; Backpressure; unterbrochener Transfer; Tunnel-Bereinigung; keine geleakten Prozesse, Deskriptoren oder Secrets. Prüfungen der Abhängigkeitsgrenzen unterscheiden direkte Importe von transitiven Lock-Einträgen. Relevante Upstream-Berichte reproduzieren und Gegenmaßnahmen dokumentieren. | G00; G02 vor der Flottenaktivierung |
| G04 — Gemeinsame Zugriffsrichtlinie | Ressourcenbezogene Berechtigungen, benutzerdefinierte Rollen, explizite Verweigerung (Deny), Delegationsobergrenzen, Sitzungswiderruf und Kontosperrung in der gemeinsamen Policy-Schicht vervollständigen. Menschliche, Service- und Agent-Identitäten trennen; privilegierte Maschinen-Zugangsdaten dürfen nicht zu einer Benutzerdelegation werden. MFA/SSO als optionale Identitätsadapter mit getesteter Registrierung und Wiederherstellung entwerfen. | Dieselbe Allow/Deny-Matrix über HTTP, Netron, CLI und Console; projektübergreifende Isolation; Live-Widerruf; Tests zu Rechteausweitung und veralteten Sitzungen; Anwendungsintegrationstests. | G01 |
| G05 — Release-Transaktion | Alle veröffentlichbaren Workspaces ermitteln; Exporte und Abhängigkeitsreihenfolge validieren. Dry-Run schreibgeschützt ausführen, Prerelease-Tags korrekt setzen, Git-Änderungen eingrenzen, Tag-Push exakt halten und Teilveröffentlichungen fortsetzbar machen, ohne bereits veröffentlichte Versionen zu überschreiben. Fehlende Publish-Einstiegspunkte reparieren. | Sandbox-Registry und Git-Remotes für unterbrochene Veröffentlichung, vorhandene Version, abweichenden Tag, Dirty Tree, Wiederholungslauf und Prerelease; das Paketverzeichnis enthält keine Lücken. Die Veröffentlichung bleibt eine separate Betreiberaktion. | G00 |
| G06 — Registry-Integration | Verifizierte Xec/Kysera-Artefakte veröffentlichen, Registry-Versionen in Omnitron- und Anwendungsmanifesten verwenden und geschwisterliche Pfade/Vendor-Overrides zur Release-Zeit entfernen. Bewusste Entwicklungs-Workspaces als expliziten Modus beibehalten. Migrationen über die Fassade von Omnitron zugänglich halten. | Saubere Installation/Build/Tests aus Tarballs ohne verfügbare Geschwister-Repositories; Manifeste und Lockfiles stimmen überein; Runtime-Closure- und Migrationsprüfungen für jede Anwendung. | G03, G04, G05 |
| G07 — Erforderliche Qualitäts-Gates | Lint-/Typfehler, veraltete Fixtures und Testbefehle beheben, die Fehlschläge verdecken. Lint, Compiler, aussagekräftige Unit-/Integrations-/Sicherheitstests, Paketexporte, Dokumentation und Clean-Install-Prüfungen in der CI vorschreiben. Service-Fixtures isolieren und den ursprünglichen Fehler beim Cleanup bewahren. | Rote Tests lassen die CI fehlschlagen; nicht verfügbare erforderliche Fixtures schlagen eindeutig fehl; die unterstützte Node-/Plattform-Matrix besteht; die Website wird mit Link-/Inhaltsprüfungen gebaut. | G01–G06; für jedes spätere Gate erweitern |
| G08 — Dauerhafte Diagnostik | Log-/Metrik-/Audit-Bestätigungen, begrenzte Warteschlangen, Fehlersignalisierung und Abfragebudgets vervollständigen. Exakte Zeitstempel/Mehrzeilen-Grenzen, Deduplizierungsidentitäten und explizite historische Lücken bewahren. Fortsetzbare Cursor und einen Titan-Benachrichtigungsadapter mit dauerhafter Zustellung, Wiederholungen und Dead-Letter-Sichtbarkeit hinzufügen. | Absturz-/Timeout-/Replay-/Lasttests, Abgleich von Quelle zu Datenbank, begrenztes Speicher-/Storage-Verhalten, identische Diagnosecodes in CLI und Console. Sensitive Effekte besitzen einen dauerhaften Audit-Nachweis oder werden abgelehnt. | G01, G02, G04 |
| G09 — Kanonische Topologie | Umgebungs-, Allokations-, Ressourcenbindungs- und Routenmodelle vervollständigen, einschließlich Docker/Bare-Metal/Multi-Node und isolierter projektübergreifender Service-Verträge. Den bestehenden Topologie-Editor und das Lesemodell erweitern; keine parallele Projekt-Registry einführen. | Portierbare Round-Trip-Konfiguration; eindeutige Eigentümerschaft; Abhängigkeitskanten aus deklarierten und beobachteten Nachweisen; Unterscheidung veralteter/fehlender Nachweise; barrierefreier Editor bei schmalen und breiten Ansichtsgrößen. | G02, G04, G08 |
| G10 — Dauerhafte Operationen und Wiederherstellung | Einen einzigen persistierten Plan-/Zulassungs-/Ausführungs-/Verifizierungs-Lebenszyklus für Deployment, Migration, Austausch und Skalierung wiederverwenden. Node-Inkarnations-Fencing, Kapazitätsreservierungen, Fehlerdomänen, Reserve-Pools, Readiness-Budgets und Kompensation hinzufügen. Zustandsbehaftete Wiederherstellung erfordert einen anbieterspezifischen Daten- und Fencing-Vertrag. | Controller-Absturz bei jedem Übergang; doppelte Zustellung; Node-Verlust; erschöpfte Kapazität; veralteter Owner; sicherer zustandsloser Austausch; anbieterspezifische Übungen zu zustandsbehafteter Wiederherstellung und Rollback. Kein blindes Replay und kein automatisches Daten-Failover. | G01, G02, G08, G09 |
| G11 — Xec-Automatisierung | Unveränderliche ausführbare Revisionen und Eingaben speichern, Validierung/Fortschritt/Ausgabe sichtbar machen und dauerhafte Zeitplanungs-/Webhook-Zulassung hinzufügen. Neustartfähige Arbeit von Effekten trennen, die einen Abgleich erfordern. Nicht vertrauenswürdige Ausführung nutzt eine echte Isolationsgrenze mit Ressourcen- und Secret-Budgets. | Parität zwischen CLI und Console; Zurückweisung manipulierter Artefakte; Abbruch-/Neustartverhalten; Trigger-Deduplizierung; Grenzen gegen Sandbox-Ausbruch; begrenzte Ausgabe und begrenzter Ressourcenverbrauch. | G03, G04, G08, G10 |
| G12 — Agent-Adapter | Optionale Anbieter-SDK-Adapter verwenden dieselben delegierten Identitäten und geprüften Operationsverträge. Analyse von Logs, Metriken, Topologie und Alerts vor privilegierter Ausführung unterstützen. Abonnement-/API-Authentifizierung über unterstützte Anbieterverträge auflösen, ohne Administrator-Tokens zu erben. | Durchsetzung pro Tool, Ressource, Zeit und Budget auf dem Server; widerrufene Berechtigungen stoppen nachfolgende Effekte; exakte Planfreigabe; reproduzierbares Audit; keine willkürliche Terminal-Umgehung. | G04, G08, G10, G11 |
| G13 — Dateien und Terminal | Das Dual-/Multi-Panel-Modell beibehalten und gleichzeitig effiziente Netron-Transfer-Streams, fortsetzbare Node-zu-Node-Kopien, Konflikt-/Versionsprüfungen, begrenzte Vorschauen und sichere Bearbeitung hinzufügen. SSH-Lebenszyklus-Feedback und explizit autorisierte Sitzungswiederherstellung/-Wiederanbindung vervollständigen. | Kopieren/Bearbeiten auf realen Nodes mit Berechtigungsänderungen, Abbruch, Neuverbindung, Teiltransfer und gleichzeitiger Bearbeitung; Pfad-/Symlink-Ausbruchstests; Sitzungseigentümerschaft und -ablauf; Überprüfung per Tastatur und in Mobilgrößen. | G03, G04, G08 |
| G14 — Produktkonsistenz der Console | Ein einheitliches Prism-Interaktionsmodell auf Navigation, Tabellen, Filter, Menüs, Dialoge, Logs, Topologie, Metriken, Dateien und SSH anwenden. Sofortige Bestätigung, Operationsfortschritt, Wiederholung/Abbruch und handlungsleitende Fehlermeldungen teilen denselben Backend-Zustand. Tastaturbefehle eingrenzen, ohne den Fokus einzusperren; auffindbare Tastenkürzel bereitstellen. Initiale Bundles nach Funktionsgrenzen verkleinern. | Browser-Abläufe für Administrator-/Operator-/Viewer-/benutzerdefinierten Scope, reine Tastaturnutzung, Fokuswiederherstellung, Screenreader-Labels, schmale/breite Viewports, Neuverbindung sowie langsame/fehlschlagende Operationen; gemessene Bundle- und Rendering-Budgets. | G02, G04, G08–G13 |
| G15 — Koordinierte Abnahme | Versiegelte Kandidaten bauen, Migrationserweiterung und Rollback verifizieren, das Backend wo möglich ohne Änderung der Anwendungs-Owner aktivieren und anschließend Anwendungen sowie öffentliche Schnittstellen validieren. Vollständige Paket-/API-/Betriebsdokumentation und Release Notes mit exakt angegebenen verbleibenden Grenzen veröffentlichen. | Vollständige Clean-Install-Suite, Website-Build, Rollen-/SSH-/Datei-/Deploy-Prüfungen über echte CLI und Console, stabile App-Identitäten, Replikations- und Bestätigungsabgleich, unveränderte geschützte Experimentartefakte. | G00–G14 |

G05 kann vorbereitet werden, solange keine aktiven Runtime-Änderungen ausstehen. G07 wächst mit jedem implementierten Gate mit und wird nicht auf das Ende verschoben. Der Fortschritt erfolgt in kleinen, prüfbaren Commits. Paketversionen werden erst dann zu Release-Kandidaten, wenn ihre Runtime, öffentlichen Typen und gepackten Artefakte dieselben Verträge bestehen. Die SDK-Kompatibilität erfordert außerdem ein Anwendungs-Upgrade und ein Rollback über denselben residenten Owner, einschließlich einer Entwicklungsinstallation, deren Bootstrap-Pfad unverändert bleibt. Erfassen Sie die Owner-Fähigkeit `applicationRuntimeResolution: 1` getrennt von der Backend-Version. Ein Neustart mit frischem Owner und Importe in einer frischen Shell qualifizieren diesen Übergang nicht.

## Aktivierungs- und Rollback-Vertrag {#activation-and-rollback-contract}

Jeder Aktivierungsdatensatz nennt die aktuellen und Kandidaten-Digests, betroffene Prozesse, Konfigurations-/Schemaänderungen, exakte Befehle, Readiness-Frist, Abnahmeprüfungen, Rollback-Auslöser und Rollback-Befehle. Erstellen Sie vor dem Wechsel Backups und verifizieren Sie das Rollback-Artefakt, bevor Sie eine Pause anfordern. Behandeln Sie eine reine Backend-Übergabe nicht als Erlaubnis, einen Ausführungs-Owner auszutauschen oder Anwendungen neu zu starten.

Kompatible additive Schemaänderungen bleiben während eines Binär-Rollbacks bestehen; ein destruktiver Schema-Rollback erfordert eine separate Entscheidung zur Datenwiederherstellung. Verifizieren Sie die unterstützten alten und neuen Binärdateien gegen das erweiterte Schema. Halten Sie bei Remote-Lebenszyklusänderungen Beobachtung und Wiederherstellung verfügbar, selbst wenn ein Node einen Effekt nicht bestätigen kann.

Der Release-Datensatz muss zwischen Fehlern, dem Warten auf Domänen-Readiness und nicht verfügbaren Nachweisen unterscheiden. Er darf keinen Erfolg aus einer grünen Prozessanzeige ableiten, keine Warnung durch Abschwächen ihres Schwellenwerts verbergen und nicht darauf schließen, dass ein unerreichbarer Prozess gestoppt wurde. Bestehende Experimentidentitäten und historische Lücken bleiben unverändert.

### Eine Änderungsgruppe ausrollen {#roll-out-a-group-of-changes}

Wählen Sie einen sauberen Quell-Commit für das Paket aus und warten Sie dessen CI-Lauf ab. Bauen Sie für jedes Zielbetriebssystem, jede Architektur und jede Node-Runtime. Erfassen Sie die aktuelle Backend-, Prozess-Owner- und Console-Revision getrennt, zusammen mit Anwendungsidentität und -zustand. Eine Backend-Übergabe kann den Controller voranbringen, während der bestehende Owner die Anwendungen weiter ausführt.

Aktualisieren Sie zuerst einen Test-Node. Prüfen Sie vor dem Wechsel zum nächsten Node authentifiziertes RPC, fortschreitende Replikationsbestätigungen, die Zustellung eines frischen Log-Datensatzes und den Anwendungszustand im Vergleich zur Baseline. Verifizieren Sie auf einem Controller, der die Console bereitstellt, außerdem die veröffentlichte Asset-Version und testen Sie die betroffene UI. Wenn ein neues Feature einen anderen Owner oder einen Console-Neustart erfordert, dokumentieren Sie vor dem Öffnen dieses Fensters die betroffenen Prozesse, Stoppkriterien, das Rollback-Artefakt und das Wiederherstellungsbudget. Erfassen Sie für jede Komponente und jeden Node die zuletzt akzeptierte Revision.

## Dokumentationsvertrag {#documentation-contract}

Aktualisieren Sie die Dokumentation der jeweils zuständigen Schicht zusammen mit dem Code: Xec für die Ausführung, Kysera für Datenbank-Primitive, Titan für wiederverwendbare Integration, Omnitron für den Betrieb und die Console sowie Anwendungs-Repositories für domänenspezifisches Verhalten. Beschreiben Sie zunächst einen kurzen funktionsfähigen Pfad und danach Konfiguration, Fehler- und Recovery-Semantik, Berechtigungen sowie Beispiele. Die öffentliche Framework-Dokumentation verwendet generische Beispielprojekte; private Deployment-Details gehören in Betreibernachweise außerhalb des Pakets.

Die detaillierte Architektur verbleibt in [Resiliente Control Plane](./resilient-control-plane.md). Dieser Plan legt die Auslieferungsreihenfolge und Abnahme-Gates fest, keine konkurrierende Architektur.


## Aktuelle Implementierungsnachweise {#current-implementation-evidence}

Die CI vergleicht Release-Artefakte aus zwei unabhängigen Checkouts. Omnitron 0.4.51 verwendet die veröffentlichten Xec-Verträge `^0.13.11` für die Prüfung und Beendigung dauerhafter Ausführungsressourcen, die Erstellung aufbewahrter Releases und die separate `@xec-sh/ssh`-API (wobei `scripts/ci/workspace-build.mjs` Turbo-Task-Graphen und Input-Hashes überprüft, `Workspace tests (application-1..3)` die Suite von Omnitron auf drei CI-Shards mit 100-%-Prüfung der Vitest-Dateilistenabdeckung und `application-closure.mjs`-Probe auf `application-2` aufteilt, Xec in sich geschlossene Source-Maps in gepackten Release-Archiven validiert, die CI-Abdeckung für versiegelte Installationen `@omnitron-dev/omnitron/storage-bootstrap` und exklusive Durable-Journal-Recovery unter Node 24 über `node test/runtime/storage-bootstrap.js dist "$GITHUB_SHA" --require-journal` prüft und `titan-storage`-S3-Paginierungsprüfungen unvollständige Nicht-200- oder nach unten begrenzte `StartAfter`/`Delimiter`-Auflistungen vor der Kontingentabrechnung ablehnen).
Die committete Lockfile erfasst aufgelöste Versionen und Integritätswerte. Die Release-Vorbereitung prüft sowohl Deklarationen als auch installierte Versionen, bevor Versionen geändert werden oder ein Build gestartet wird. Die Qualifizierung prüft die tatsächlichen Archive und den installierten Abhängigkeitsgraphen; die Quittung eines früheren Releases qualifiziert keinen geänderten Kandidaten. Der npm-Auslieferungspfad lautet:

1. Veröffentlichen und verifizieren Sie die Xec-Pakete, die diese Verträge bereitstellen.
2. Erzeugen Sie die echte Registry-Lockfile und verifizieren Sie eine eingefrorene Omnitron-Installation.
   Quell-Aliase, die in isolierten Tests verwendet werden, erfüllen dieses Gate nicht.
3. Bereiten Sie den versiegelten Archiv-Batch von Omnitron vor und verifizieren Sie dessen exakte npm-Consumer.
   Veröffentlichen Sie erst, nachdem Abnahme, Bereinigung und die kanonischen Quittungen bestätigt wurden.
4. Qualifizieren Sie Dokumentations-Consumer gegen die veröffentlichten Lumen- und Prism-Versionen.

Schließen Sie vor der Aktualisierung einer verwalteten Runtime separat den unabhängigen Build-Vergleich, die CI sowie den nativen Übergang bzw. Rollback auf den ausgewählten Node-Versionen ab. Verwenden Sie Nachweise nur über den verifizierten Input-Identitätsvertrag des Rezepts wieder und wenden Sie anschließend den geprüften Übergangs- und Rollback-Plan der Installation an. Die Qualifizierung kann parallel zur npm-Auslieferung laufen; eine Veröffentlichung bescheinigt nicht, dass sie bestanden wurde.

Dies sind Abhängigkeits- und Abnahmeanforderungen, keine aktuelle Aussage darüber, dass ein ausgewählter Kandidat veröffentlicht, für Runtime-Änderungen qualifiziert oder aktiv ist.

Führen Sie `pnpm audit --audit-level low` aus, um Runtime- und Entwicklungsabhängigkeiten zu prüfen, und `pnpm check:packages`, um jeden öffentlichen Export in den gepackten Archiven zu verifizieren. CI und Release-Vorbereitung installieren die tatsächlichen Archive zusätzlich in einen unabhängigen npm-Consumer und prüfen dessen Produktionsabhängigkeiten: Workspace-Overrides schützen keinen veröffentlichten Consumer. KB veröffentlicht seinen getesteten Extraktions-Abhängigkeitsbaum über standardmäßige gebündelte npm-Abhängigkeiten. Die Framework-Zulassung prüft Identität, Dateien und deklarierte Abhängigkeitskanten jedes enthaltenen Pakets sowohl in der npm-Installation als auch nach der Materialisierung des portablen Anwendungsgraphen. Nicht deklarierte Bundles, veränderte Dateien, fehlende Abhängigkeiten und Archiv-Links führen weiterhin zur Ablehnung.
Jedes Ziel benötigt dennoch eine eigene Runtime-Identität, Startnachweise und ein eigenes Rollout-Protokoll.

G09 und G14 umfassen eine Chromium-Prüfung der Produktiv-Topologiekomponente und ihres Routing-Workers. Führen Sie nach der Installation von Playwright Chromium `pnpm --filter @omnitron/console test:browser` aus. Das Test-Fixture prüft gemeinsam genutzte Dienste bei 320, 768 und 1440 CSS-Pixeln. Alle deklarierten Verknüpfungen müssen gerendert werden, Panel- und Inspektor-Begrenzungen müssen passen, und per Zeigegerät oder Tastatur geänderte Positionen müssen ein Neuladen überstehen. Vergleichen Sie in einer laufenden Installation außerdem die Anzahl der gerenderten Verknüpfungen mit dem Inventar und öffnen Sie eine Verbindung, um deren Nachweise zu prüfen. Siehe [Topologie-Steuerelemente](./console.md#topology).

Lesen Sie für die [Systemansicht](./console.md#system) auf jedem meldenden Node einen aktuellen Snapshot aus und vergleichen Sie anschließend dessen Hostnamen und Daemon-PID mit demselben Ziel, das über den Controller in CLI und Console ausgewählt wurde. Die CI prüft, dass eine Maschinenidentität ihren eigenen Host melden kann und die benutzerseitige Methode nicht verwenden darf, um eine Anfrage an einen dritten Node weiterzuleiten.

Die HTTP-Abnahmetests des Daemons prüfen öffentliche Liveness und Readiness, Authentifizierungsfehler für die fünf detaillierten Health-RPCs sowie den Lesezugriff für Menschen und Maschinen. Die Replikationstests verwenden einen echten TCP-Peer, der eine ungeschützte Outbox bereitstellt, und verifizieren, dass der Controller ihn ablehnt. Für reine Maschinenbestätigungen und den administrativen Abgleich gibt es separate Tests. WAL-Recovery-Tests umfassen verlorene Bestätigungen, Teilantworten, Datenträgerfehler und Verdrängung bei Kapazitätsengpässen.

G05 verwendet die Release-Operationen von Xec für Workspace-Erkennung, Vorbereitung unveränderlicher Archive, Tag-Verifizierung und Registry-Abgleich. Die CI probt eine unterbrochene Veröffentlichung, eine Fortsetzung, einen widersprüchlichen Digest, einen RC-Kanal und ein nicht zugehöriges Tag gegen isolierte Git- und npm-Endpunkte. Siehe das [Release-Verfahren für Maintainer](../community/contributing.md#release-process).

G01 und G02 implementieren eine signierte Empfängerzulassung für verwaltete Stack-Stopps und die Recovery aufbewahrter Anwendungs-Releases. PostgreSQL identifiziert den aktuellen Leader, und SQLite speichert die höchste Epoche jedes Empfängers. Der Übernahmetest überträgt die Führung nach dem Anwendungsschritt und verifiziert, dass der frühere Controller die Infrastruktur selbst nach Neuerstellung des Empfängers nicht außer Betrieb nehmen kann. Node-Protokollmethoden erfordern eine Maschinenidentität. Die Übertragung der Führung erfordert einen Administrator. CLI und Console zeigen Node, Epoche und Quittungsergebnis an. Die Recovery-Abnahme überträgt ein echtes PostgreSQL-Lease zwischen aufeinanderfolgenden Anwendungsstarts und prüft, dass der alte Controller den nächsten Start nicht auslösen kann. Owner-Tests prüfen echte Prozesse und Release-Nachweise. Flottenaktivierung und Live-End-to-End-Abnahme sind separate Gates. Frühere Zuweisungen erfordern ausdrückliche Eigentumsnachweise. Provisioning, Routing und zustandsbehaftete Recovery benötigen weiterhin vorgangsspezifisches Fencing.

Der Xec-0.13-Kandidat von G03 verlagert die Protokollimplementierung nach `@xec-sh/ssh`. Dabei handelt es sich um einen eigenen, von `ssh2` abgeleiteten Fork mit ursprünglicher MIT-Urheberrechtsnennung; es ist kein neu erfundenes SSH-Protokoll. Das Paket ist zuständig für Authentifizierung, Host-Verifizierung, Channels, SFTP, Forwarding und Verbindungs-Leases. Core übernimmt die Ausführungsadaption und bildet Remote-Fehler auf seinen gemeinsamen Outcome-Vertrag ab. Direkte SSH-Anwendungen importieren das gemeinsame Paket; die Omnitron-Automatisierung nutzt den Adapter von Core, und ihr Terminal-Treiber verwendet `SSHClient`.

Vertrauens- und Authentifizierungsrichtlinien sind Teil der Verbindungsidentität. Eine gepoolte Verbindung validiert das Vertrauen vor jeder neuen Ausleihe erneut; eine Vertrauensablehnung verhindert neue Aufträge, ohne stillschweigend ein anderes aktives Lease zu beenden. Strikte Host-Prüfung ist die Standardeinstellung. Befehle, weitergeleitete Listener und Übertragungen behalten ihre eigenen Anfragelimits und Abbruchsemantiken. Nachdem ein Befehl abgesendet wurde, kann ein Transportverlust das Ergebnis ungewiss lassen; ein Abbruch ist kein Beweis dafür, dass der Remote-Prozess beendet wurde, und berechtigt niemals zu einer automatischen Wiederholung. Aktive Tunnel behalten ihre Leases über Leerlauf- und Lebensdauerfristen hinweg. Die reguläre Bereinigung wird nach der Freigabe fortgesetzt, und Bereinigungsfehler bleiben für den Eigentümer beobachtbar.

Die Tests des Pakets mit unabhängigen Peers und installierten Artefakten decken fehlerhafte Pakete, Empfangsfenster-Überläufe, gepufferte Schreibvorgänge während des Schließens eines Channels, verschachtelte ChaCha-Schreibvorgänge, SFTP-Antwort- und Close-Behandlung, Authentifizierung, Host-Key-Vertrauen sowie begrenzte Bereinigung ab. Erfolgreiche Quelltests sind ein Nachweis für diese Quelleingaben; sie begründen keine Abnahme der künftigen npm-Archive. G03 und G06 erfordern dieselben Tests und öffentlichen Consumer-Imports gegen den ausgewählten Core/SSH-Paketabschluss, ohne dass ein benachbarter Quell-Alias einen fehlenden Vertrag bereitstellt. Erfassen Sie nach der Aktivierung die laufende Version und wiederholen Sie Rollen-, Host-Key- und Sitzungsprüfungen über CLI und Console auf den Ziel-Nodes.
