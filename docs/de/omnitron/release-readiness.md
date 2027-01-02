---
id: "de/omnitron/release-readiness"
slug: "/de/docs/omnitron/release-readiness"
title: "Release-Bereitschaft"
description: "Geordneter Implementierungs- und Abnahmeplan für Control Plane, Execution, Sicherheit, Console und Paketintegrationen."
locale: "de"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "27e53cd9bdc8cea6"
---

# Release-Bereitschaft {#release-readiness}

Diese Seite definiert Implementierungs- und Abnahme-Gates. Sie ist kein
Live-Release-Statusbericht. Jedes Gate erfordert Code, adversariale Tests,
Dokumentation sowie eine paketierte Verifizierung. Die Aktivierung einer
Installation benötigt einen eigenen geprüften Nachweis. Verfolgen Sie
**implementiert**, **verifiziert** und **aktiviert** getrennt voneinander: Ein
bestandener Quellcode-Test belegt noch nicht, dass die laufende Flotte einen Fix
erhalten hat. Nutzen Sie für diese Entscheidungen die Qualifizierungsquittung des
Kandidaten und den Status jeder einzelnen Installation.

Der Umfang umfasst die bekannten Release-Blocker sowie die zuvor
identifizierten Produktbeschränkungen. Verschieben Sie keinen Punkt
stillschweigend, indem Sie ihn als Roadmap-Feature umbenennen. Wenn eine externe
Abhängigkeit die Fertigstellung verhindert, dokumentieren Sie exakt diese
Abhängigkeit und belassen Sie die Funktion als nicht verfügbar oder ausdrücklich
eingeschränkt, bis ihre Abnahmekriterien erfüllt sind.

## Abschließende npm-Qualifizierung {#final-npm-qualification}

Frieren Sie einen Quell-Commit ein und bereiten Sie dessen exakten Archiv-Batch
vor. Prüfen Sie die Quittungen mit `--status`. Behalten Sie `--finish` dem
[autorisierten Publisher](../community/contributing.md#release-process) in der
Omnitron-Registry vor.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Große GitHub-Actions-Release-Artefakte (`8–160 MiB` auf `github.com`) werden
während der Linux-Qualifizierung über einen einzigen begrenzten nativen ZIP-GET
gestreamt und fallen nur dann auf `1 MiB`-Byte-Ranges über bis zu `6`
gleichzeitige Worker (`300 s` Timeout pro Anfrage) zurück, wenn der GET
fehlschlägt, bevor Bytes eintreffen. Verifizierte Ranges verbleiben im
Arbeitsspeicher, die Parallelität halbiert sich bei Wiederholungsversuchen nach
transienten `GET failed`-Fehlern bis auf `2`, und ein einzelner zurückgebliebener
Range wird in zwei Teil-Ranges abgeschlossen, ohne verifizierte Downloads erneut
auszuführen. Übergeben Sie `--native-archive <file>` an `xec update fetch` oder
`xec host-operator`, um ein privates verifiziertes ZIP nach einer
fehlgeschlagenen Übertragung wiederzuverwenden (wobei Run-ID und SHA-256
unabhängig erneut geprüft werden). Fehlgeschlagene CI-Jobs werden während der
Archivvorbereitung explizit gemeldet, und der Empfänger verifiziert die
vollständige ZIP-SHA-256 sowie die exakte geplante Datei-Allowlist, bevor er
`0600`-Dateien in einem `0700`-Staging-Verzeichnis schreibt.

Die Vorbereitung baut und packt genau einmal und behält die Archive anschließend
ein, bevor drei unabhängige npm-Konsumenten geprüft werden: die minimale
Runtime, alle öffentlichen Pakete zusammen sowie Lumen für sich allein. Jeder
Konsument verifiziert die installierten Archiv-Identitäten und führt ein Audit
durch; der Lumen-Konsument prüft zusätzlich SSR-, MCP- und Browser-Verhalten.
`release.json` wird erst geschrieben, nachdem Abnahme und Bereinigung erfolgreich
abgeschlossen wurden. Ein abgelehnter Konsument kann die Abnahme gegen denselben
Producer und dieselben Archiv-Bytes erneut versuchen; geänderte Eingaben oder
beschädigte Archive verweigern die Wiederverwendung.

`--status` und die Veröffentlichung verifizieren das akzeptierte Archivinventar,
die kanonischen Producer- und Abnahmequittungen, den Quell-Commit, das Recipe,
die Policy sowie das Abhängigkeits-Lockfile. Die Veröffentlichung wiederholt weder
Builds noch Konsumentenprüfungen oder das Hashing des Runtime-Trees. Der
Veröffentlichungsprozess darf eine andere Node-Version oder Umgebung verwenden
als der protokollierte Producer. Eine fehlende Abnahme, eine unvollständige
Bereinigung oder geänderte Nachweise blockieren die Veröffentlichung.

Die Runtime-Qualifizierung ist ein separater Vorgang:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Sie verifiziert die akzeptierte Vorbereitung als ersten sauberen Build, führt
einen zweiten unabhängigen Build durch und erfordert CI sowie native
Übergangs-/Rollback-Tests auf den konfigurierten Node-Versionen. Vergleich, CI
und native Qualifizierung laufen parallel und bewahren jeweils ihre eigenen
Stage-Nachweise auf. Eine fehlgeschlagene oder nicht verfügbare Stage bleibt
fehlgeschlagen oder nicht verfügbar; die npm-Abnahme ersetzt sie nicht. Verwaltete
Runtime-Updates erfordern diese Qualifizierung. Eine vollständige
Runtime-Qualifizierung ist keine Voraussetzung für die npm-Veröffentlichung.

Die Runtime-Abnahme deckt zudem den Zulassungsvertrag der Zielinstallation ab:

1. Die Remote-Release-Zulassung nutzt das verifizierte residente Owner-Protokoll
   und genau das Node-Target, das diese Installation verwenden wird. Eine
   eingefrorene Anwendung besitzt ihr eigenes SDK; die Gleichheit mit dem
   Git-Commit des Owners ist kein Kompatibilitätsvertrag. Eine fehlende Identität,
   ein nicht unterstütztes Owner-Protokoll, eine unvollständige Closure oder ein
   abweichendes Target müssen die Auslieferung verweigern. Siehe
   [Release-Zulassung](./releases.md).
2. Compiler- und Linter-Prüfungen decken Produktionscode und alle Test-Fixtures
   ab. Die Server-Tests von Omnitron erben dessen strikte Backend-Optionen;
   Console-Tests verwenden dessen Browser-Konfiguration. Beide gehören zum
   regulären Workspace-Typecheck.
3. Die native Qualifizierung liefert eine mit dem Kandidaten-SDK gebaute
   Anwendung über den vorherigen Execution Owner aus, verifiziert deren privaten
   Abhängigkeitsgraphen, verwendet die verifizierte Installation erneut und
   stellt die beibehaltene Anwendung wieder her. Eine übereinstimmende
   Controller-Version allein ist kein Nachweis für Anwendungskompatibilität.
   Erfassen Sie CLI- und Console-Abnahme getrennt von isolierten Fixtures.

Verwenden Sie ein bestandenes Ergebnis eines früheren Commits nicht als Nachweis
für den ausgewählten Commit. Vorbereitung und Veröffentlichung aktivieren die
Flotte nicht. Jede erforderliche Live-Pause benötigt zunächst einen expliziten
Übergangs-, Verifizierungs- und Rollback-Plan.

Führen Sie für einen Maintainer-SDK-Export das Reproduzierbarkeits-Gate aus dem
Quell-Repository heraus aus:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Dieser eigenständige Befehl führt das reguläre eingefrorene Install und den
vollständigen Build in zwei unabhängigen Checkouts aus und vergleicht
anschließend sowohl die versiegelte Runtime als auch jedes normalisierte
Paketarchiv. Eine erfolgreiche Ausgabe enthält `runtime/`,
`sdk/framework-manifest.json`, die SDK-Archive und `QUALIFICATION.json`.
Betrachten Sie die Qualifizierungsquittung als Abschlussmarker; ein
unvollständiges Verzeichnis ist kein akzeptierter Export. Ohne `--revision` ist
der ausgewählte Commit `HEAD`.

Der [Maintainer-Release-Workflow](../community/contributing.md#release-process)
verwendet die akzeptierte Vorbereitung als ersten Reproduzierbarkeits-Build
erneut, während der eigenständige Befehl beide Builds von Grund auf neu erstellt.
Exportieren Sie aus den verifizierten Archiven. Ein sauberer Git-Status macht ein
vorhandenes Build-Verzeichnis noch nicht kanonisch: Die Console-Veröffentlichung
behält ältere gehashte Assets bei, damit geöffnete Tabs ihre Chunks weiterhin
laden können. Diese ausgelieferten Generationen gehören nicht in ein neues
SDK-Archiv. Ersetzen Sie versiegelte Vorbereitungsarchive nicht durch ein
späteres Packen eines Arbeits-Checkouts.

## Invarianten {#invariants}

- Ein Projekt besitzt mehrere Environments/Stacks; eine Allokation identifiziert
  Projekt, Stack, Workload, Revision und Node-Inkarnation. Anzeigenamen und
  Netzwerkadressen begründen keine Eigentümerschaft.
- Kysera besitzt Datenbank-Primitive und Migrationsmechanik; Titan stellt
  wiederverwendbare(n) Lifecycle, Policy, Contracts und Integration bereit;
  Omnitron besitzt Infrastruktur-Intent und -Betrieb. Xec besitzt Execution und
  SSH; Prism besitzt wiederverwendbare Interaktion.
- CLI, Console und Agenten nutzen dieselben Server-Contracts, Berechtigungen,
  dasselbe Operationsjournal und dieselben Diagnosegründe. Clients entscheiden
  niemals selbst, ob eine Operation sicher ist.
- Jede Mutation wird gegen die aktuelle Autorität und exakten Ressourcen
  zugelassen. Ein Timeout bedeutet bis zur Abstimmung einen unbekannten Ausgang –
  weder Erfolg noch die Erlaubnis zur Wiederholung.
- Laufende Anwendungen, gepinnte Experimente, Daten und historische Nachweise
  überstehen Entwicklungs- und Backend-Upgrades. Der Austausch des Process-Owners
  erfordert einen geprüften Pausen- und Rollback-Plan. Quellcode-Builds nutzen
  isolierte Ausgaben.
- Optionale Features bleiben unabhängig importierbar. Ein einfacher Daemon
  benötigt weder ein Agenten-SDK noch einen Browser-Editor, ein Cloud-Konto oder
  einen Konsensdienst.

## Geordnete Delivery-Gates {#ordered-delivery-gates}

| Gate | Implementierungs- und Architekturgrenze | Abnahmenachweis | Abhängig von |
| --- | --- | --- | --- |
| G00 — Baseline | Quellrevisionen, aktive Artefakte, Owner, Anwendungs-PIDs/-Startzeiten, Datenbankschema, Replikationsbelege und fixierte Experimentumgebung inventarisieren. Eine reproduzierbare isolierte Testumgebung und Fehler-Fixtures aufbauen. | Vorher-/Nachher-Inventar, unveränderliche Rollback-Artefakte, kein Austausch von Live-Abhängigkeiten während der Entwicklung. | — |
| G01 — Cluster-Autorität | Anonyme Wahlautorität entfernen; Maschinenidentität an zulässige Operationen binden. Flüchtige Leadership-Annahmen durch dauerhafte Koordination, explizite Fehlersemantik und Fencing ersetzen. Unsichere Netzwerkveröffentlichung mit vorab hinterlegten Administrator-Zugangsdaten ablehnen. Exakt festlegen, welche Datenbank-/Koordinationsverfügbarkeit der Cluster benötigt. | Tests für gefälschte Identität, Replay, veraltete Epoche, Neustart, gleichzeitige Controller, Partitionierung, verlorene Datenbank und verzögerte Antworten. Bei unsicherer Autorität werden weder Leadership noch Effekte zugelassen. | G00 |
| G02 — Stack-Lebenszyklus | Vom Node bestätigter Stopp mit exakter Projekt-/Stack-/Allokations-Eigentümerschaft, Serialisierung und dauerhafter Operationsidentität. Remote-Beobachtung und Infrastruktur bei Teilfehlern bewahren. Wiederholungsversuche, verlorene Antworten, nicht erreichbare Nodes und Legacy-Deployment-Identitäten behandeln, ohne einen anderen Stack zu stoppen. | Multi-Node-Tests mit einem nicht erreichbaren Node, fehlgeschlagenem Stopp, veralteter Inkarnation, Controller-Neustart und wiederholter Anfrage. CLI und Console stimmen bei gestoppten, teilweisen und unbekannten Ergebnissen überein. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` besitzt die geprüfte Protokollimplementierung auf Basis von `ssh2`, deren MIT-Attribution, Client-Verträge, SFTP und Verbindungs-Leases. Xec Core adaptiert dieses Paket für die Befehlsausführung; Anwendungen fügen keinen weiteren SSH-Client und keine eigene Protokollrichtlinie hinzu. Upstream-Defekte und den eigenen Fork auditieren; Vertrauen, Streaming, PTY/Resize, Forwarding, Abbruch und Deadlines verifizieren. Öffentliche Typen und das Protokoll müssen sich aus denselben Archiven installieren lassen und funktionieren. | Unabhängige OpenSSH-Interoperabilitäts-Fixtures; Passwort-/Schlüssel-/Agent-Authentifizierung; Host-Key-Abweichung; Unicode-/Binärtransfer; parallele Kanäle; Backpressure; unterbrochene Übertragung; Tunnel-Bereinigung; keine geleakten Prozesse, Deskriptoren oder Secrets. Prüfungen der Abhängigkeitsgrenzen unterscheiden direkte Imports von transitiven Lock-Einträgen. Relevante Upstream-Meldungen reproduzieren und Gegenmaßnahmen dokumentieren. | G00; G02 vor der Flottenaktivierung |
| G04 — Gemeinsame Zugriffsrichtlinie | Ressourcenbezogene Berechtigungen, benutzerdefinierte Rollen, explizite Verweigerung, Delegations-Obergrenzen, Sitzungswiderruf und Kontosperrung in der gemeinsamen Policy-Schicht vervollständigen. Menschliche, Dienst- und Agenten-Identitäten trennen; privilegierte Maschinen-Zugangsdaten dürfen nicht zu einer Benutzerdelegation werden. MFA/SSO als optionale Identitätsadapter mit getestetem Enrollment und getesteter Wiederherstellung entwerfen. | Identische Allow-/Deny-Matrix über HTTP, Netron, CLI und Console; projektübergreifende Isolation; Live-Widerruf; Tests auf Rechteausweitung und veraltete Sitzungen; Anwendungsintegrationstests. | G01 |
| G05 — Release-Transaktion | Alle veröffentlichbaren Workspaces ermitteln; Exporte und Abhängigkeitsreihenfolge validieren. Dry-Run schreibgeschützt ausführen, Prerelease-Tags korrekt setzen, Git-Änderungen eingrenzen, Tag-Push exakt halten und teilweise Veröffentlichungen fortsetzbar machen, ohne veröffentlichte Versionen zu überschreiben. Fehlende Publish-Einstiegspunkte reparieren. | Sandbox-Registry und Git-Remotes, die unterbrochene Veröffentlichung, vorhandene Version, abweichendes Tag, Dirty-Tree, erneuten Lauf und Prerelease abdecken; das Paket-Inventar weist keine Lücken auf. Die Veröffentlichung bleibt eine separate Operator-Aktion. | G00 |
| G06 — Registry-Integration | Verifizierte Xec-/Kysera-Artefakte veröffentlichen, Registry-Versionen in Omnitron- und Anwendungsmanifesten verwenden und zur Release-Zeit Sibling-Pfade sowie Vendor-Overrides entfernen. Bewusste Entwicklungs-Workspaces als expliziten Modus beibehalten. Migrationen über die Fassade von Omnitron zugänglich halten. | Sauberes Installieren/Bauen/Testen aus Tarballs ohne verfügbare Sibling-Repositories; Manifeste und Lockfiles stimmen überein; Runtime-Closure- und Migrationsprüfungen für jede Anwendung. | G03, G04, G05 |
| G07 — Erforderliche Qualitäts-Gates | Lint-/Typfehler, veraltete Fixtures und Testbefehle, die Fehler maskieren, beheben. Lint, Compiler, aussagekräftige Unit-/Integrations-/Sicherheitstests, Paketexporte, Dokumentation und Clean-Install-Prüfungen in der CI vorschreiben. Service-Fixtures isolieren und den ursprünglichen Fehler beim Cleanup erhalten. | Rote Tests lassen die CI fehlschlagen; nicht verfügbare erforderliche Fixtures schlagen eindeutig fehl; die unterstützte Node-/Plattform-Matrix besteht; die Website baut mit Link-/Inhaltsprüfungen. | G01–G06; für jedes spätere Gate erweitern |
| G08 — Dauerhafte Diagnose | Log-/Metrik-/Audit-Bestätigungen, begrenzte Warteschlangen, Fehlersignalisierung und Abfragebudgets vervollständigen. Exakte Zeitstempel/Mehrzeilen-Grenzen, Deduplizierungsidentitäten und explizite historische Lücken bewahren. Fortsetzbare Cursor und einen Titan-Benachrichtigungsadapter mit dauerhafter Zustellung, Wiederholungsversuchen und Dead-Letter-Sichtbarkeit hinzufügen. | Absturz-/Timeout-/Replay-/Lasttests, Abgleich zwischen Quelle und Datenbank, begrenztes Speicher-/Storage-Verhalten, identische Diagnosecodes in CLI und Console. Sensitive Effekte verfügen über einen dauerhaften Audit-Nachweis oder werden abgewiesen. | G01, G02, G04 |
| G09 — Kanonische Topologie | Umgebungs-, Allokations-, Ressourcenbindungs- und Routenmodelle vervollständigen, einschließlich Docker/Bare-Metal/Multi-Node sowie isolierter projektübergreifender Service-Verträge. Den bestehenden Topologie-Editor und das Read-Model erweitern; keine parallele Projekt-Registry einführen. | Portierbare Round-Trip-Konfiguration; eindeutige Eigentümerschaft; Abhängigkeitskanten aus deklarierten und beobachteten Nachweisen; Unterscheidung zwischen veralteten und fehlenden Nachweisen; barrierefreier Editor bei schmalen und breiten Ansichten. | G02, G04, G08 |
| G10 — Dauerhafte Operationen und Wiederherstellung | Einen einzigen persistierten Plan-/Zulassungs-/Ausführungs-/Verifizierungs-Lebenszyklus für Deployment, Migration, Ersetzung und Skalierung wiederverwenden. Node-Inkarnations-Fencing, Kapazitätsreservierungen, Fehlerdomänen, Reserve-Pools, Readiness-Budgets und Kompensation hinzufügen. Zustandsbehaftete Wiederherstellung erfordert einen anbieterspezifischen Daten- und Fencing-Vertrag. | Controller-Absturz bei jedem Übergang; doppelte Zustellung; Node-Ausfall; erschöpfte Kapazität; veralteter Owner; sichere zustandslose Ersetzung; anbieterspezifische zustandsbehaftete Wiederherstellungs- und Rollback-Übungen. Kein blindes Replay und kein automatisches Daten-Failover. | G01, G02, G08, G09 |
| G11 — Xec-Automatisierung | Unveränderliche ausführbare Revisionen und Eingaben speichern, Validierung/Fortschritt/Ausgabe sichtbar machen und dauerhafte Zeitplanungs-/Webhook-Zulassung hinzufügen. Neustartbare Arbeit von Effekten trennen, die eine Abstimmung erfordern. Nicht vertrauenswürdige Ausführung nutzt eine echte Isolationsgrenze mit Ressourcen- und Secret-Budgets. | Parität zwischen CLI und Console; Ablehnung manipulierter Artefakte; Abbruch-/Neustartverhalten; Trigger-Deduplizierung; Sandbox-Ausbruchsgrenzen; begrenzte Ausgabe und begrenzter Ressourcenverbrauch. | G03, G04, G08, G10 |
| G12 — Agenten-Adapter | Optionale Provider-SDK-Adapter verwenden dieselben delegierten Identitäten und geprüften Operationsverträge. Analyse von Logs, Metriken, Topologie und Alerts vor privilegierter Ausführung unterstützen. Abonnement-/API-Authentifizierung über unterstützte Provider-Verträge auflösen, ohne Administrator-Tokens zu erben. | Durchsetzung pro Tool, Ressource, Zeit und Budget auf dem Server; widerrufene Berechtigungen stoppen nachfolgende Effekte; Genehmigung des exakten Plans; reproduzierbares Audit; keine willkürliche Terminal-Umgehung. | G04, G08, G10, G11 |
| G13 — Dateien und Terminal | Das Dual-/Multi-Panel-Modell beibehalten und gleichzeitig effiziente Netron-Transferstreams, fortsetzbare Node-zu-Node-Kopien, Konflikt-/Versionsprüfungen, begrenzte Vorschauen und sicheres Bearbeiten hinzufügen. Vollständiges SSH-Lebenszyklus-Feedback sowie explizit autorisierte Sitzungswiederherstellung/-Wiederanbindung umsetzen. | Kopieren/Bearbeiten auf echten Nodes mit Berechtigungsänderungen, Abbruch, Wiederverbindung, teilweiser Übertragung und gleichzeitiger Bearbeitung; Pfad-/Symlink-Escape-Tests; Sitzungseigentümerschaft und -ablauf; Prüfung von Tastaturbedienung und mobilen Bildschirmgrößen. | G03, G04, G08 |
| G14 — Produktkonsistenz der Console | Ein einheitliches Prism-Interaktionsmodell auf Navigation, Tabellen, Filter, Menüs, Dialoge, Logs, Topologie, Metriken, Dateien und SSH anwenden. Sofortige Bestätigung, Operationsfortschritt, Wiederholung/Abbruch und umsetzbare Fehlermeldungen teilen denselben Backend-Zustand. Tastaturbefehle eingrenzen, ohne den Fokus einzufangen; auffindbare Tastenkürzel bereitstellen. Initiale Bundles anhand von Fähigkeitsgrenzen verkleinern. | Browser-Abläufe für Administrator-/Operator-/Viewer-/benutzerdefinierten Scope, reine Tastaturnutzung, Fokuswiederherstellung, Screenreader-Labels, schmale/breite Viewports, Wiederverbindung sowie langsame/fehlschlagende Operationen; gemessene Bundle- und Rendering-Budgets. | G02, G04, G08–G13 |
| G15 — Koordinierte Abnahme | Versiegelte Kandidaten bauen, Migrationserweiterung und Rollback verifizieren, das Backend möglichst ohne Änderung der Anwendungs-Owner aktivieren und anschließend Anwendungen sowie öffentliche Schnittstellen validieren. Vollständige Paket-/API-/Betriebsdokumentation und Release Notes mit exakt benannten verbleibenden Grenzen veröffentlichen. | Vollständige Clean-Install-Suite, Website-Build, Rollen-/SSH-/Datei-/Deploy-Prüfungen über echte CLI und Console, stabile App-Identitäten, Replikations- und Belegabgleich, geschützte Experiment-Artefakte unverändert. | G00–G14 |

G05 kann vorbereitet werden, solange keine aktiven Runtime-Änderungen ausstehen. G07
wächst mit jedem implementierten Gate mit und wird nicht bis zum Schluss
aufgeschoben. Der Fortschritt erfolgt in kleinen, prüfbaren Commits.
Paketversionen werden erst dann zu Release-Kandidaten, wenn ihre Runtime,
öffentlichen Typen und gepackten Artefakte dieselben Verträge erfüllen.
SDK-Kompatibilität erfordert zudem ein Anwendungs-Upgrade und ein Rollback über
denselben residenten Owner, einschließlich einer Entwicklungsinstallation, deren
Bootstrap-Pfad unverändert bleibt. Erfassen Sie die Owner-Fähigkeit
`applicationRuntimeResolution: 1` getrennt von der Backend-Version. Ein
Neustart des Owners oder frische Shell-Imports qualifizieren diesen Übergang nicht.

## Aktivierungs- und Rollback-Vertrag {#activation-and-rollback-contract}

Jeder Aktivierungsdatensatz benennt die aktuellen und Kandidaten-Digests,
betroffene Prozesse, Konfigurations-/Schemaänderungen, exakte Befehle,
Readiness-Frist, Abnahmeprüfungen, Rollback-Auslöser und Rollback-Befehle.
Erstellen Sie vor der Umstellung Backups und verifizieren Sie das
Rollback-Artefakt, bevor Sie eine Pause anfordern. Betrachten Sie eine reine
Backend-Übergabe nicht als Erlaubnis, einen Ausführungs-Owner auszutauschen oder
Anwendungen neu zu starten.

Kompatible additive Schemaänderungen bleiben bei einem binären Rollback
bestehen; ein destruktiver Schema-Rollback erfordert eine gesonderte
Entscheidung zur Datenwiederherstellung. Verifizieren Sie die unterstützten
alten und neuen Binaries gegen das erweiterte Schema. Halten Sie bei
Remote-Lebenszyklusänderungen Beobachtung und Wiederherstellung auch dann
verfügbar, wenn ein Node einen Effekt nicht bestätigen kann.

Der Release-Datensatz muss zwischen Fehlern, dem Warten auf Domain-Readiness
und nicht verfügbaren Nachweisen unterscheiden. Er darf keinen Erfolg aus einer
grünen Prozessanzeige ableiten, keine Warnung durch Abschwächen ihres
Schwellenwerts verbergen und nicht daraus schließen, dass ein nicht erreichbarer
Prozess gestoppt wurde. Bestehende Experiment-Identitäten und historische
Lücken bleiben erhalten.

### Eine Änderungsgruppe ausrollen {#roll-out-a-group-of-changes}

Wählen Sie einen sauberen Quell-Commit für das Batch aus und warten Sie dessen
CI-Lauf ab. Bauen Sie für jedes Zielbetriebssystem, jede Architektur und jede
Node-Runtime. Erfassen Sie die aktuelle Backend-, Prozess-Owner- und
Console-Revision getrennt, zusammen mit Anwendungsidentität und
Gesundheitszustand. Eine Backend-Übergabe kann den Controller voranbringen,
während der bestehende Owner die Anwendungen weiter betreibt.

Aktualisieren Sie zuerst einen Test-Node. Bevor Sie zum nächsten Node
übergehen, prüfen Sie authentifiziertes RPC, fortschreitende
Replikationsbestätigungen, die Zustellung eines frischen Log-Datensatzes sowie
den Gesundheitszustand der Anwendungen gegen die Baseline. Auf einem
Controller, der die Console bereitstellt, verifizieren Sie außerdem die
veröffentlichte Asset-Version und testen die betroffene UI. Wenn ein neues
Feature einen anderen Owner oder einen Neustart der Console erfordert,
dokumentieren Sie vor dem Öffnen dieses Zeitfensters die betroffenen Prozesse,
Abbruchkriterien, das Rollback-Artefakt und das Wiederherstellungsbudget.
Erfassen Sie die zuletzt akzeptierte Revision für jede Komponente und jeden Node.

## Dokumentationsvertrag {#documentation-contract}

Aktualisieren Sie die Dokumentation der jeweils zuständigen Schicht zusammen mit dem Code: Xec für die Ausführung,
Kysera für Datenbank-Primitive, Titan für wiederverwendbare Integrationen, Omnitron für
Betrieb und Console sowie Anwendungs-Repositories für domänenspezifisches Verhalten.
Geben Sie zuerst einen kurzen funktionierenden Pfad an, gefolgt von Konfiguration, Fehler-/Recovery-Semantik,
Berechtigungen und Beispielen. Öffentliche Framework-Dokumentation verwendet generische Beispielprojekte;
private Deployment-Details gehören in Betreibernachweise außerhalb des Pakets.

Die detaillierte Architektur verbleibt in [Resiliente Steuerungsebene](./resilient-control-plane.md).
Dieser Plan liefert die Auslieferungsreihenfolge und Abnahmekriterien, keine konkurrierende Architektur.


## Aktuelle Implementierungsnachweise {#current-implementation-evidence}

Die CI vergleicht Release-Artefakte aus zwei unabhängigen Checkouts. Omnitron 0.4.49
nutzt die veröffentlichten Xec-Verträge `^0.13.11` für die dauerhafte Inspektion und
Beendigung von Ausführungsressourcen, die Erstellung aufbewahrter Releases und die separate `@xec-sh/ssh`-API
(wobei `scripts/ci/workspace-build.mjs` Turbo-Task-Graphen und Eingabe-Hashes verifiziert,
Xec in sich geschlossene Source Maps in gepackten Release-Archiven validiert,
die CI für versiegelte Installationen `@omnitron-dev/omnitron/storage-bootstrap`
sowie die Anhangsbehandlung bei Lease-Verlust über `node test/runtime/storage-bootstrap.js dist` abdeckt und
`titan-storage`-S3-Paginierungsprüfungen unvollständige Nicht-200- oder nach unten begrenzte
`StartAfter`/`Delimiter`-Auflistungen vor der Kontingentabrechnung ablehnen).
Die eingecheckte Lock-Datei zeichnet die aufgelösten Versionen und deren Integrität auf. Die
Release-Vorbereitung prüft sowohl Deklarationen als auch installierte Versionen vor Versionsänderungen
oder dem Build. Die Qualifizierung prüft tatsächliche Archive und den installierten
Abhängigkeitsgraphen; der Beleg eines früheren Releases qualifiziert keinen geänderten
Kandidaten. Der npm-Auslieferungspfad lautet:

1. Veröffentlichen und verifizieren Sie die Xec-Pakete, die diese Verträge bereitstellen.
2. Erzeugen Sie die echte Registry-Lock-Datei und verifizieren Sie eine eingefrorene Omnitron-Installation.
   Quell-Aliase, die in isolierten Tests verwendet werden, erfüllen dieses Abnahmekriterium nicht.
3. Bereiten Sie den versiegelten Archiv-Batch von Omnitron vor und verifizieren Sie dessen exakte npm-Konsumenten.
   Veröffentlichen Sie erst, nachdem Abnahme, Bereinigung und die kanonischen Belege bestätigt wurden.
4. Qualifizieren Sie Dokumentationskonsumenten gegen die veröffentlichten Lumen- und Prism-Versionen.

Schließen Sie vor der Aktualisierung einer verwalteten Runtime den unabhängigen Build-Vergleich,
die CI sowie den nativen Übergang und Rollback auf den ausgewählten Node-Versionen separat ab.
Verwenden Sie Nachweise ausschließlich über den verifizierten Input-Identity-Vertrag des Rezepts wieder
und wenden Sie anschließend den geprüften Übergangs- und Rollback-Plan der Installation an. Die Qualifizierung
kann parallel zur npm-Auslieferung laufen; eine Veröffentlichung bestätigt nicht, dass sie bestanden wurde.

Hierbei handelt es sich um Abhängigkeits- und Abnahmeanforderungen, nicht um eine Live-Zusicherung,
dass ein ausgewählter Kandidat veröffentlicht, für Runtime-Änderungen qualifiziert oder aktiv ist.

Führen Sie `pnpm audit --audit-level low` aus, um Runtime- und Entwicklungsabhängigkeiten zu prüfen,
sowie `pnpm check:packages`, um jeden öffentlichen Export in den gepackten Archiven zu verifizieren.
CI und Release-Vorbereitung installieren die tatsächlichen Archive zusätzlich in einen unabhängigen
npm-Konsumenten und prüfen dessen Produktionsabhängigkeiten: Workspace-Overrides schützen
einen veröffentlichten Konsumenten nicht. KB veröffentlicht seinen getesteten Extraktions-Abhängigkeitsbaum
mithilfe von standardmäßigen gebündelten npm-Abhängigkeiten. Die Framework-Zulassung prüft Identität,
Dateien und deklarierte Abhängigkeitskanten jedes enthaltenen Pakets, sowohl in der npm-Installation als auch
nachdem der portable Anwendungsgraph materialisiert wurde. Nicht deklarierte Bundles, veränderte Dateien,
fehlende Abhängigkeiten und Archiv-Links führen weiterhin zur Ablehnung.
Jedes Ziel benötigt weiterhin eine eigene Runtime-Identität, Startnachweise und ein Rollout-Protokoll.

G09 und G14 umfassen eine Chromium-Prüfung der produktiven Topologiekomponente und ihres
Routing-Workers. Führen Sie nach der Installation von Playwright Chromium
`pnpm --filter @omnitron/console test:browser` aus. Die Testumgebung prüft gemeinsam genutzte Dienste bei
320, 768 und 1440 CSS-Pixeln. Alle deklarierten Verbindungen müssen gerendert werden, die Abmessungen von Panel
und Inspektor müssen passen, und per Zeiger oder Tastatur geänderte Positionen müssen ein Neuladen überstehen.
Vergleichen Sie auf einer laufenden Installation außerdem die Anzahl der gerenderten Verbindungen mit dem Inventar
und öffnen Sie eine Verbindung, um deren Nachweise zu inspizieren. Siehe die [Topologie-Steuerung](./console.md#topology).

Lesen Sie für die [Systemansicht](./console.md#system) auf jedem meldenden Node einen frischen Snapshot aus
und vergleichen Sie dann dessen Hostnamen und Daemon-PID mit demselben Ziel, das über den Controller
in CLI und Console ausgewählt wurde. Die CI prüft, dass eine Maschinenidentität ihren eigenen Host melden kann
und die benutzerorientierte Methode nicht verwenden darf, um eine Anfrage an einen dritten Node weiterzuleiten.

Die HTTP-Abnahmetests des Daemons prüfen die öffentliche Liveness und Readiness, Authentifizierungsfehler für die fünf detaillierten Health-RPCs sowie den Lesezugriff für Menschen und Maschinen. Die Replikationstests verwenden einen echten TCP-Peer, der eine ungeschützte Outbox bereitstellt, und verifizieren, dass der Controller sie ablehnt. Für reine Maschinenbestätigungen und administrative Abstimmung gibt es separate Tests. Die WAL-Recovery-Tests umfassen verlorene Bestätigungen, Teilantworten, Festplattenfehler und Verdrängung bei Kapazitätsgrenzen.

G05 nutzt die Release-Operationen von Xec für Workspace-Erkennung, unveränderliche
Archivvorbereitung, Tag-Verifizierung und Registry-Abstimmung. Die CI probt eine
unterbrochene Veröffentlichung, eine Wiederaufnahme, einen widersprüchlichen Digest, einen RC-Kanal sowie ein
fremdes Tag gegen isolierte Git- und npm-Endpunkte. Siehe das
[Release-Verfahren für Maintainer](../community/contributing.md#release-process).

G01 und G02 implementieren eine signierte Empfängerzulassung für verwaltete Stack-Stopps und die Wiederherstellung aufbewahrter Anwendungs-Releases. PostgreSQL
identifiziert den aktuellen Leader, und SQLite behält die jeweils höchste Epoche jedes Empfängers bei.
Der Übernahmetest überträgt die Führung nach dem Anwendungsschritt und verifiziert, dass
der frühere Controller die Infrastruktur selbst nach Neuerstellung des Empfängers nicht außer Betrieb nehmen kann.
Node-Protokollmethoden erfordern eine Maschinenidentität. Die Führungsübertragung
erfordert eine Administratorrolle. CLI und Console zeigen den Node, die Epoche und das Quittungsergebnis an.
Die Wiederherstellungsabnahme überträgt ein echtes PostgreSQL-Lease zwischen aufeinanderfolgenden Anwendungsstarts und prüft, dass der alte Controller den nächsten nicht auslösen kann. Owner-Tests prüfen echte Prozesse und Release-Nachweise. Flottenaktivierung und Live-End-to-End-Abnahme sind separate Abnahmekriterien. Frühere Zuweisungen
erfordern ausdrückliche Eigentumsnachweise. Provisioning, Routing und zustandsbehaftete Wiederherstellung
benötigen weiterhin vorgangsspezifisches Fencing.

Der Xec-0.13-Kandidat von G03 verlagert die Protokollimplementierung in `@xec-sh/ssh`.
Es handelt sich um einen eigenen, von `ssh2` abgeleiteten Fork mit der ursprünglichen MIT-Namensnennung;
es ist kein neu erfundenes SSH-Protokoll. Das Paket verantwortet Authentifizierung,
Host-Verifizierung, Kanäle, SFTP, Forwarding und Verbindungs-Leases. Core verantwortet die
Ausführungsadaption und bildet entfernte Fehler auf seinen gemeinsamen Ergebnisvertrag ab.
Direkte SSH-Anwendungen importieren das gemeinsame Paket; die Omnitron-Automatisierung nutzt
den Adapter von Core, und ihr Terminaltreiber verwendet `SSHClient`.

Vertrauens- und Authentifizierungsrichtlinien sind Teil der Verbindungsidentität. Eine gepoolte
Verbindung revalidiert das Vertrauen vor einer neuen Ausleihe; eine Vertrauensablehnung verhindert neue
Arbeit, ohne ein anderes aktives Lease stillschweigend zu beenden. Strenge Host-Prüfung
ist der Standard. Befehle, weitergeleitete Listener und Übertragungen behalten ihre eigenen
Anfragelimits und ihren eigenen Abbruch bei. Nachdem ein Befehl abgesetzt wurde, kann ein Transportverlust
dessen Ergebnis unbekannt lassen; ein Abbruch ist kein Beweis dafür, dass der entfernte Prozess
gestoppt wurde, und berechtigt niemals zu einer automatischen Wiederholung. Aktive Tunnel behalten ihre Leases
über Leerlauf- und Lebensdauerfristen hinweg bei. Die reguläre Bereinigung wird nach der Freigabe fortgesetzt, und
Bereinigungsfehler bleiben für den Eigentümer sichtbar.

Die Tests des Pakets mit unabhängigen Peers und installierten Artefakten decken fehlerhafte
Pakete, Empfangsfenster-Überläufe, gepufferte Schreibvorgänge während des Kanalschließens, verschachtelte
ChaCha-Schreibvorgänge, SFTP-Antwort- und Schließbehandlung, Authentifizierung, Host-Key-Vertrauen
und begrenzte Bereinigung ab. Der Erfolg von Quelltests ist ein Nachweis für diese Quelleingaben;
er begründet keine Abnahme der zukünftigen npm-Archive. G03 und G06 erfordern
dieselben Tests und öffentlichen Konsumenten-Imports gegen die ausgewählte Core/SSH-Paket-Closure,
ohne dass ein benachbarter Quell-Alias einen fehlenden Vertrag bereitstellt. Erfassen Sie nach der
Aktivierung die laufende Version und wiederholen Sie Rollen-, Host-Key- und Sitzungsprüfungen
über CLI und Console auf den Ziel-Nodes.
