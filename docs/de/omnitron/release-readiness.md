---
id: "de/omnitron/release-readiness"
slug: "/de/docs/omnitron/release-readiness"
title: "Release-Bereitschaft"
description: "Geordneter Implementierungs- und Abnahmeplan für Control Plane, Ausführung, Sicherheit, Console und Paketintegrationen."
locale: "de"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "0842e5c70084eb66"
---

# Release-Bereitschaft {#release-readiness}

Diese Seite definiert Implementierungs- und Abnahme-Gates. Sie ist kein Live-Statusbericht eines Releases. Jedes Gate erfordert Code, adversarielle Tests, Dokumentation und eine paketierte Verifizierung. Die Aktivierung einer Installation benötigt einen eigenen geprüften Nachweis. Verfolgen Sie **implementiert**, **verifiziert** und **aktiviert** getrennt: Ein bestandener Quelltest beweist nicht, dass die laufende Flotte einen Fix erhalten hat. Nutzen Sie für diese Entscheidungen den Qualifizierungsbeleg des Kandidaten und den Status jeder einzelnen Installation.

Der Umfang umfasst die bekannten Release-Blocker sowie die zuvor identifizierten Produktbeschränkungen. Verschieben Sie keinen Punkt stillschweigend, indem Sie ihn als Roadmap-Feature umbenennen. Wenn eine externe Abhängigkeit den Abschluss verhindert, erfassen Sie die genaue Abhängigkeit und halten Sie die Funktion nicht verfügbar oder ausdrücklich eingeschränkt, bis ihre Abnahmekriterien erfüllt sind.

## Finale npm-Qualifizierung {#final-npm-qualification}

Frieren Sie einen Quell-Commit ein und erstellen Sie dessen exakten Archiv-Batch. Prüfen Sie die Belege mit `--status`. Reservieren Sie `--finish` für den [autorisierten Publisher](../community/contributing.md#release-process) in der Omnitron-Registry.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Die Vorbereitung baut und packt einmalig und bewahrt die Archive auf, bevor drei unabhängige npm-Konsumenten geprüft werden: die minimale Runtime, alle öffentlichen Pakete zusammen sowie Lumen für sich allein. Jeder Konsument verifiziert die Identitäten der installierten Archive und führt ein Audit durch; der Lumen-Konsument prüft zusätzlich SSR-, MCP- und Browser-Verhalten. `release.json` wird erst geschrieben, nachdem Abnahme und Bereinigung erfolgreich waren. Ein abgelehnter Konsument kann die Abnahme gegen denselben Producer und dieselben Archiv-Bytes erneut versuchen; bei geänderten Eingaben oder beschädigten Archiven wird eine Wiederverwendung verweigert.

`--status` und die Veröffentlichung verifizieren das akzeptierte Archivinventar, die kanonischen Producer- und Abnahmebelege, den Quell-Commit, das Rezept, die Policy sowie das Dependency-Lockfile. Die Veröffentlichung wiederholt weder Builds noch Konsumentenprüfungen oder das Hashing des Runtime-Baums. Der Veröffentlichungsprozess darf eine andere Node-Version oder Umgebung verwenden als der protokollierte Producer. Eine fehlende Abnahme, eine unvollständige Bereinigung oder veränderte Nachweise blockieren die Veröffentlichung.

Die Runtime-Qualifizierung ist ein separater Vorgang:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Sie verifiziert die akzeptierte Vorbereitung als ersten sauberen Build, führt einen zweiten unabhängigen Build durch und erfordert CI sowie native Transition/Rollback auf den konfigurierten Node-Versionen. Vergleich, CI und native Qualifizierung laufen parallel und bewahren jeweils ihre eigenen Stage-Nachweise auf. Eine fehlgeschlagene oder nicht verfügbare Stage bleibt fehlgeschlagen oder nicht verfügbar; die npm-Abnahme ersetzt sie nicht. Verwaltete Runtime-Updates erfordern diese Qualifizierung. Eine vollständige Runtime-Qualifizierung ist keine Voraussetzung für die npm-Veröffentlichung.

Die Runtime-Abnahme deckt zudem den Zulassungsvertrag der Zielinstallation ab:

1. Die Remote-Release-Zulassung verwendet das verifizierte Protokoll des residenten Owners sowie das exakte Node-Ziel, das diese Installation nutzen wird. Eine eingefrorene Anwendung besitzt ihr eigenes SDK; die Übereinstimmung mit dem Git-Commit des Owners ist kein Kompatibilitätsvertrag. Eine fehlende Identität, ein nicht unterstütztes Owner-Protokoll, ein unvollständiger Abschluss (Closure) oder ein abweichendes Ziel müssen die Auslieferung ablehnen. Siehe [Release-Zulassung](./releases.md).
2. Compiler- und Linter-Prüfungen decken Produktionscode und alle Test-Fixtures ab. Die Server-Tests von Omnitron erben dessen strikte Backend-Optionen; Console-Tests verwenden ihre Browser-Konfiguration. Beide gehören zum regulären Typecheck des Workspaces.
3. Die native Qualifizierung liefert eine mit dem Kandidaten-SDK gebaute Anwendung über den vorherigen Execution-Owner aus, verifiziert ihren privaten Abhängigkeitsgraphen, nutzt die verifizierte Installation erneut und stellt die beibehaltene Anwendung wieder her. Eine übereinstimmende Controller-Version allein ist noch kein Beleg für Anwendungskompatibilität. Erfassen Sie die Abnahme von CLI und Console getrennt von isolierten Fixtures.

Verwenden Sie kein bestandenes Ergebnis eines früheren Commits als Nachweis für den ausgewählten Commit. Vorbereitung und Veröffentlichung aktivieren die Flotte nicht. Jede erforderliche Live-Pause benötigt vorab einen expliziten Transitions-, Verifizierungs- und Rollback-Plan.

Führen Sie für einen Maintainer-SDK-Export das Reproduzierbarkeits-Gate aus dem Quell-Repository aus:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Dieser eigenständige Befehl führt die reguläre eingefrorene Installation und den vollständigen Build in zwei unabhängigen Checkouts aus und vergleicht anschließend sowohl die versiegelte Runtime als auch jedes normalisierte Paketarchiv. Eine erfolgreiche Ausgabe enthält `runtime/`, `sdk/framework-manifest.json`, die SDK-Archive und `QUALIFICATION.json`. Betrachten Sie den Qualifizierungsbeleg als Abschlussmarkierung; ein unvollständiges Verzeichnis ist kein akzeptierter Export. Ohne `--revision` ist der ausgewählte Commit `HEAD`.

Der [Maintainer-Release-Workflow](../community/contributing.md#release-process) verwendet die akzeptierte Vorbereitung als ersten Reproduzierbarkeits-Build wieder, während der eigenständige Befehl beide von Grund auf neu erstellt. Exportieren Sie aus den verifizierten Archiven. Ein sauberer Git-Status macht ein vorhandenes Build-Verzeichnis nicht kanonisch: Die Console-Veröffentlichung behält ältere gehashte Assets bei, damit geöffnete Tabs ihre Chunks weiterhin laden können. Diese ausgelieferten Generationen gehören nicht in ein neues SDK-Archiv. Ersetzen Sie versiegelte Vorbereitungsarchive nicht durch ein späteres Paket eines Arbeits-Checkouts.

## Invarianten {#invariants}

- Ein Projekt besitzt mehrere Umgebungen/Stacks; eine Zuweisung identifiziert ihr Projekt, ihren Stack, ihre Workload, ihre Revision und ihre Node-Inkarnation. Anzeigenamen und Netzwerkadressen begründen keine Eigentümerschaft.
- Kysera verantwortet Datenbank-Primitive und die Migrationsmaschinerie; Titan stellt wiederverwendbare Lebenszyklus-, Policy-, Vertrags- und Integrationsbausteine bereit; Omnitron verantwortet Infrastruktur-Intent und den Betrieb. Xec verantwortet Ausführung und SSH; Prism verantwortet wiederverwendbare Interaktion.
- CLI, Console und Agenten verwenden dieselben Server-Verträge, Berechtigungen, dasselbe Operationsjournal und dieselben Diagnosegründe. Clients entscheiden niemals selbst, ob eine Operation sicher ist.
- Jede Mutation wird gegen die aktuelle Autorität und die exakten Ressourcen zugelassen. Ein Timeout bedeutet bis zum Abgleich ein unbekanntes Ergebnis – weder Erfolg noch eine Erlaubnis zur Wiederholung.
- Laufende Anwendungen, angeheftete Experimente, Daten und historische Nachweise überstehen Entwicklungs- und Backend-Upgrades. Der Austausch eines Prozess-Owners erfordert einen geprüften Pausen- und Rollback-Plan. Quell-Builds verwenden isolierte Ausgaben.
- Optionale Funktionen bleiben unabhängig importierbar. Ein einfacher Daemon benötigt weder ein Agent-SDK noch einen Browser-Editor, ein Cloud-Konto oder einen Konsensdienst.

## Geordnete Delivery-Gates {#ordered-delivery-gates}

| Gate | Implementierungs- und Architekturgrenze | Abnahmenachweis | Abhängig von |
| --- | --- | --- | --- |
| G00 — Baseline | Quellrevisionen, aktive Artefakte, Owner, Anwendungs-PIDs/Startzeiten, Datenbankschema, Replikationsquittungen und fixierte Experimentierumgebung inventarisieren. Eine reproduzierbare isolierte Testumgebung und Fehler-Fixtures einrichten. | Vorher-/Nachher-Inventar, unveränderliche Rollback-Artefakte, kein Live-Austausch von Abhängigkeiten während der Entwicklung. | — |
| G01 — Cluster-Autorität | Anonyme Wahlautorität entfernen; Maschinenidentität an zulässige Operationen binden. Flüchtige Leadership-Annahmen durch dauerhafte Koordination, explizite Fehlersemantik und Fencing ersetzen. Unsichere Netzwerkveröffentlichung mit vorab angelegten Administrator-Zugangsdaten ablehnen. Exakt festlegen, welche Datenbank- und Koordinationsverfügbarkeit der Cluster benötigt. | Tests zu gefälschter Identität, Replay, veralteter Epoche, Neustart, gleichzeitigen Controllern, Netzwerkpartition, verlorener Datenbank und verzögerten Antworten. Bei unsicherer Autorität wird weder Leadership noch eine Auswirkung zugelassen. | G00 |
| G02 — Stack-Lebenszyklus | Vom Node bestätigter Stopp mit exakter Projekt-/Stack-/Allokations-Zuständigkeit, Serialisierung und dauerhafter Operationsidentität. Remote-Beobachtung und Infrastruktur bei Teilfehlern erhalten. Wiederholungsversuche, verlorene Antworten, unerreichbare Nodes und ältere Deployment-Identitäten behandeln, ohne einen anderen Stack zu stoppen. | Multi-Node-Tests mit einem unerreichbaren Node, fehlgeschlagenem Stopp, veralteter Inkarnation, Controller-Neustart und wiederholter Anfrage. CLI und Console stimmen bei gestoppten, teilweisen und unbekannten Ergebnissen überein. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` verwaltet die geprüfte, von `ssh2` abgeleitete Protokollimplementierung samt MIT-Lizenzhinweis, Client-Verträgen, SFTP und Verbindungs-Leases. Xec Core passt dieses Paket für die Befehlsausführung an; Anwendungen fügen keinen weiteren SSH-Client und keine eigene Protokollrichtlinie hinzu. Upstream-Fehler und den eigenen Fork prüfen; Vertrauensstellung, Streaming, PTY/Resize, Forwarding, Abbruch und Fristen verifizieren. Öffentliche Typen und das Protokoll müssen sich aus denselben Archiven installieren lassen und funktionieren. | Unabhängige OpenSSH-Interoperabilitäts-Fixtures; Passwort-/Schlüssel-/Agent-Authentifizierung; Host-Key-Abweichung; Unicode-/Binärübertragung; parallele Kanäle; Backpressure; unterbrochene Übertragung; Tunnel-Bereinigung; keine geleakten Prozesse, Deskriptoren oder Secrets. Abhängigkeitsgrenzprüfungen unterscheiden direkte Importe von transitiven Lockfile-Einträgen. Relevante Upstream-Meldungen reproduzieren und Gegenmaßnahmen dokumentieren. | G00; G02 vor der Flottenaktivierung |
| G04 — Gemeinsame Zugriffsrichtlinie | Ressourcenbezogene Berechtigungen, benutzerdefinierte Rollen, explizite Verweigerungen, Delegations-Obergrenzen, Sitzungswiderruf und Kontosperrung in der gemeinsamen Policy-Schicht vervollständigen. Menschliche, Service- und Agent-Identitäten trennen; privilegierte Maschinen-Zugangsdaten dürfen nicht zur Benutzerdelegation werden. MFA/SSO als optionale Identitätsadapter mit getesteter Registrierung und Wiederherstellung auslegen. | Identische Allow/Deny-Matrix über HTTP, Netron, CLI und Console; projektübergreifende Isolation; Live-Widerruf; Tests zu Rechteausweitung und veralteten Sitzungen; Anwendungs-Integrationstests. | G01 |
| G05 — Release-Transaktion | Alle veröffentlichbaren Workspaces ermitteln; Exporte und Abhängigkeitsreihenfolge validieren. Dry-Run schreibgeschützt gestalten, Prerelease-Tags korrekt setzen, Git-Änderungen eingrenzen, Tag-Push exakt ausführen und eine teilweise Veröffentlichung fortsetzbar machen, ohne bereits veröffentlichte Versionen zu überschreiben. Fehlende Publish-Einstiegspunkte beheben. | Sandbox-Registry und Git-Remotes für unterbrochene Veröffentlichung, vorhandene Version, abweichendes Tag, unbereinigtes Arbeitsverzeichnis, Wiederholungslauf und Prerelease; das Paket-Inventar ist lückenlos. Die Veröffentlichung bleibt ein separater Operator-Schritt. | G00 |
| G06 — Registry-Integration | Verifizierte Xec/Kysera-Artefakte veröffentlichen, Registry-Versionen in Omnitron- und Anwendungs-Manifesten referenzieren und Release-zeitige Geschwisterpfade sowie Vendor-Overrides entfernen. Bewusste Entwicklungs-Workspaces als expliziten Modus erhalten. Migrationen über die Fassade von Omnitron zugänglich halten. | Saubere Installation, Build und Tests aus Tarballs ohne verfügbare Geschwister-Repositories; Manifeste und Lockfiles stimmen überein; Runtime-Closure- und Migrationsprüfungen für jede Anwendung. | G03, G04, G05 |
| G07 — Verpflichtende Qualitäts-Gates | Lint- und Typfehler, veraltete Fixtures sowie Testbefehle beheben, die Fehler verdecken. Lint, Compiler, aussagekräftige Unit-/Integrations-/Sicherheitstests, Paket-Exporte, Dokumentation und Clean-Install-Prüfungen in der CI vorschreiben. Service-Fixtures isolieren und beim Bereinigen den ursprünglichen Fehler bewahren. | Rote Tests lassen die CI fehlschlagen; nicht verfügbare erforderliche Fixtures schlagen eindeutig fehl; die unterstützte Node-/Plattform-Matrix besteht; die Website wird mit Link- und Inhaltsprüfungen gebaut. | G01–G06; für jedes spätere Gate erweitern |
| G08 — Dauerhafte Diagnose | Log-/Metrik-/Audit-Bestätigungen, begrenzte Warteschlangen, Fehlersignalisierung und Abfragebudgets vervollständigen. Exakte Zeitstempel, mehrzeilige Grenzen, Deduplizierungsidentitäten und explizite historische Lücken erhalten. Fortsetzbare Cursor und einen Titan-Benachrichtigungsadapter mit dauerhafter Zustellung, Wiederholungsversuchen und Dead-Letter-Sichtbarkeit hinzufügen. | Absturz-, Timeout-, Replay- und Lasttests, Abgleich von Quelle zu Datenbank, begrenztes Speicher-/Storage-Verhalten, identische Diagnosecodes in CLI und Console. Sensible Auswirkungen erzeugen einen dauerhaften Audit-Nachweis oder werden abgelehnt. | G01, G02, G04 |
| G09 — Kanonische Topologie | Umgebungs-, Allokations-, Ressourcenbindungs- und Routenmodelle vervollständigen, einschließlich Docker/Bare-Metal/Multi-Node und isolierter projektübergreifender Service-Verträge. Den bestehenden Topologie-Editor und das Lesemodell erweitern; keine parallele Projekt-Registry einführen. | Verlustfrei portierbare Konfiguration (Round-Trip); eindeutige Zuständigkeit; Abhängigkeitskanten aus deklarierten und beobachteten Nachweisen; veraltete und fehlende Nachweise werden unterschieden; barrierefreier Editor bei schmalen und breiten Ansichtsgrößen. | G02, G04, G08 |
| G10 — Dauerhafte Operationen und Wiederherstellung | Einen einzigen persistierten Lebenszyklus aus Planung, Zulassung, Ausführung und Verifizierung für Deployment, Migration, Austausch und Skalierung wiederverwenden. Node-Inkarnations-Fencing, Kapazitätsreservierungen, Fehlerdomänen, Reserve-Pools, Bereitschaftsbudgets und Kompensation hinzufügen. Zustandsbehaftete Wiederherstellung erfordert einen anbieterspezifischen Daten- und Fencing-Vertrag. | Controller-Absturz bei jedem Übergang; doppelte Zustellung; Node-Ausfall; erschöpfte Kapazität; veralteter Owner; sicherer zustandsloser Austausch; anbieterspezifische zustandsbehaftete Wiederherstellungs- und Rollback-Übungen. Kein blindes Replay und kein automatisches Daten-Failover. | G01, G02, G08, G09 |
| G11 — Xec-Automatisierung | Unveränderliche ausführbare Revisionen und Eingaben speichern, Validierung/Fortschritt/Ausgabe sichtbar machen und dauerhafte Zeitplan- sowie Webhook-Zulassung hinzufügen. Neu startbare Arbeit von Auswirkungen trennen, die einen Abgleich erfordern. Nicht vertrauenswürdige Ausführung nutzt eine echte Isolationsgrenze mit Ressourcen- und Secret-Budgets. | Parität zwischen CLI und Console; Zurückweisung manipulierter Artefakte; Abbruch-/Neustartverhalten; Trigger-Deduplizierung; Ausbruchsgrenzen der Sandbox; begrenzter Ausgabe- und Ressourcenverbrauch. | G03, G04, G08, G10 |
| G12 — Agent-Adapter | Optionale Anbieter-SDK-Adapter verwenden dieselben delegierten Identitäten und geprüften Operationsverträge. Analyse von Logs, Metriken, Topologie und Warnmeldungen vor privilegierter Ausführung unterstützen. Abonnement-/API-Authentifizierung über unterstützte Anbieterverträge auflösen, ohne Administrator-Tokens zu erben. | Serverseitige Durchsetzung pro Tool, Ressource, Zeit und Budget; widerrufene Berechtigungen stoppen nachfolgende Auswirkungen; Freigabe des exakten Plans; reproduzierbares Audit; keine beliebige Terminal-Umgehung. | G04, G08, G10, G11 |
| G13 — Dateien und Terminal | Das Zwei-/Mehrpanel-Modell beibehalten und gleichzeitig effiziente Netron-Übertragungsstreams, fortsetzbare Node-zu-Node-Kopien, Konflikt-/Versionsprüfungen, begrenzte Vorschauen und sicheres Bearbeiten hinzufügen. Rückmeldung zum SSH-Lebenszyklus sowie explizit autorisierte Sitzungswiederherstellung und -wiederanbindung vervollständigen. | Kopieren und Bearbeiten auf echten Nodes mit Berechtigungsänderungen, Abbruch, Wiederverbindung, teilweiser Übertragung und gleichzeitiger Bearbeitung; Pfad-/Symlink-Ausbruchstests; Sitzungseigentümerschaft und -ablauf; Prüfung der Tastaturbedienung und Mobilgrößen. | G03, G04, G08 |
| G14 — Produktkonsistenz der Console | Ein einheitliches Prism-Interaktionsmodell auf Navigation, Tabellen, Filter, Menüs, Dialoge, Logs, Topologie, Metriken, Dateien und SSH anwenden. Unmittelbare Rückmeldung, Operationsfortschritt, Wiederholung/Abbruch und handlungsleitende Fehlermeldungen teilen denselben Backend-Zustand. Tastaturbefehle kontextbezogen eingrenzen, ohne den Fokus einzusperren; auffindbare Tastenkürzel bereitstellen. Initiale Bundles anhand von Fähigkeitsgrenzen verkleinern. | Browser-Abläufe für Administrator-, Operator-, Viewer- und benutzerdefinierte Berechtigungsbereiche, reine Tastaturbedienung, Fokuswiederherstellung, Screenreader-Labels, schmale/breite Viewports, Wiederverbindung sowie langsame/fehlschlagende Operationen; gemessene Bundle- und Rendering-Budgets. | G02, G04, G08–G13 |
| G15 — Koordinierte Abnahme | Versiegelte Kandidaten bauen, Migrationserweiterung und Rollback verifizieren, das Backend nach Möglichkeit ohne Austausch der Anwendungs-Owner aktivieren und anschließend Anwendungen sowie öffentliche Schnittstellen validieren. Vollständige Paket-, API- und Betriebsdokumentation sowie Release-Notes mit exakt benannten verbleibenden Grenzen veröffentlichen. | Vollständige Clean-Install-Testsuite, Website-Build, Rollen-/SSH-/Datei-/Deployment-Prüfungen über echte CLI und Console, stabile Anwendungsidentitäten, Replikations- und Quittungsabgleich, geschützte Experimentartefakte unverändert. | G00–G14 |

G05 kann vorbereitet werden, solange keine aktiven Runtime-Änderungen ausstehen. G07 wächst mit jedem
implementierten Gate mit und wird nicht auf das Ende verschoben. Der Fortschritt erfolgt in kleinen,
prüfbaren Commits. Paketversionen werden erst dann zu Release-Kandidaten, wenn ihre
Runtime, ihre öffentlichen Typen und ihre gepackten Artefakte dieselben Verträge erfüllen. Die SDK-Kompatibilität
erfordert zudem ein Anwendungs-Upgrade und ein Rollback über denselben residenten Owner,
einschließlich einer Entwicklungsinstallation, deren Bootstrap-Pfad unverändert bleibt. Erfassen Sie
die Owner-Fähigkeit `applicationRuntimeResolution: 1` getrennt von der Backend-Version.
Der Start eines neuen Owners und Importe aus einer neuen Shell qualifizieren diesen Übergang nicht.

## Aktivierungs- und Rollback-Vertrag {#activation-and-rollback-contract}

Jeder Aktivierungsdatensatz benennt den aktuellen und den Kandidaten-Digest, die betroffenen Prozesse,
Konfigurations- und Schemaänderungen, die exakten Befehle, die Bereitschaftsfrist, die Abnahmeprüfungen,
den Rollback-Auslöser sowie die Rollback-Befehle. Erstellen Sie vor der Umstellung Backups und verifizieren Sie das
Rollback-Artefakt, bevor Sie eine Pause anfordern. Betrachten Sie eine reine Backend-Übergabe nicht als
Erlaubnis, einen Ausführungs-Owner auszutauschen oder Anwendungen neu zu starten.

Kompatible additive Schemaänderungen bleiben bei einem binären Rollback bestehen; ein destruktives
Schema-Rollback erfordert eine gesonderte Entscheidung zur Datenwiederherstellung. Verifizieren Sie die unterstützten alten
und neuen Binärdateien gegen das erweiterte Schema. Halten Sie bei Remote-Lebenszyklusänderungen
Beobachtung und Wiederherstellung selbst dann verfügbar, wenn ein Node eine Auswirkung nicht bestätigen kann.

Der Release-Datensatz muss zwischen Fehlern, dem Warten auf die Domänenbereitschaft und
nicht verfügbaren Nachweisen unterscheiden. Er darf keinen Erfolg anhand einer grünen Prozessanzeige erklären,
keine Warnung durch Abschwächen ihres Schwellenwerts verbergen und nicht daraus schließen, dass ein unerreichbarer Prozess
gestoppt wurde. Bestehende Experimentidentitäten und historische Lücken bleiben unverändert erhalten.

### Eine Gruppe von Änderungen ausrollen {#roll-out-a-group-of-changes}

Wählen Sie einen sauberen Quell-Commit für das Paket aus und warten Sie dessen CI-Lauf ab. Bauen Sie für
jedes Zielbetriebssystem, jede Architektur und jede Node-Runtime. Erfassen Sie die aktuelle Backend-,
Prozess-Owner- und Console-Revision getrennt voneinander, zusammen mit der Anwendungsidentität
und dem Zustand. Eine Backend-Übergabe kann den Controller aktualisieren, während der bestehende
Owner die Anwendungen weiter ausführt.

Aktualisieren Sie zuerst einen Test-Node. Bevor Sie zum nächsten Node übergehen, prüfen Sie authentifiziertes
RPC, fortschreitende Replikationsbestätigungen, die Zustellung eines neuen Log-Eintrags sowie den
Anwendungszustand im Vergleich zur Ausgangsbasis. Verifizieren Sie auf einem Controller, der die Console ausliefert,
auch die veröffentlichte Asset-Version und testen Sie die betroffene Benutzeroberfläche. Wenn eine neue
Funktion einen anderen Owner oder einen Neustart der Console erfordert, dokumentieren Sie vor dem Öffnen
dieses Wartungsfensters die betroffenen Prozesse, Abbruchkriterien, das Rollback-Artefakt und das Wiederherstellungsbudget. Erfassen Sie für jede Komponente und jeden Node die zuletzt akzeptierte Revision.

## Dokumentationsvertrag {#documentation-contract}

Aktualisieren Sie die Dokumentation der jeweils zuständigen Schicht zusammen mit dem Code: Xec für die Ausführung, Kysera für Datenbankprimitive, Titan für wiederverwendbare Integration, Omnitron für den Betrieb und die Console sowie Anwendungs-Repositories für domänenspezifisches Verhalten. Geben Sie zuerst einen kurzen funktionierenden Pfad an, gefolgt von Konfiguration, Fehler-/Wiederherstellungssemantik, Berechtigungen und Beispielen. Die öffentliche Framework-Dokumentation verwendet generische Beispielprojekte; private Deployment-Details gehören in die Betreibernachweise außerhalb des Pakets.

Die detaillierte Architektur verbleibt in [Resiliente Control Plane](./resilient-control-plane.md). Dieser Plan liefert die Auslieferungsreihenfolge und Abnahmekriterien, keine konkurrierende Architektur.


## Aktuelle Implementierungsnachweise {#current-implementation-evidence}

Die CI vergleicht Release-Artefakte aus zwei unabhängigen Checkouts. Omnitron 0.4.43 verwendet die veröffentlichten Xec-`^0.13.10`-Verträge für die dauerhafte Inspektion und Beendigung von Ausführungsressourcen, die Erstellung aufbewahrter Releases und die separate `@xec-sh/ssh`-API. Die eingecheckte Lockfile-Datei protokolliert aufgelöste Versionen und Integrität. Die Release-Vorbereitung prüft sowohl Deklarationen als auch installierte Versionen, bevor Versionen geändert oder Builds erstellt werden. Die Qualifizierung prüft die tatsächlichen Archive und den installierten Abhängigkeitsgraphen; die Quittung eines früheren Releases qualifiziert keinen geänderten Kandidaten. Der npm-Auslieferungspfad lautet:

1. Veröffentlichen und verifizieren Sie die Xec-Pakete, die diese Verträge bereitstellen.
2. Erzeugen Sie die echte Registry-Lockfile-Datei und verifizieren Sie eine eingefrorene Omnitron-Installation. In isolierten Tests verwendete Quell-Aliase erfüllen dieses Kriterium nicht.
3. Bereiten Sie den versiegelten Archiv-Batch von Omnitron vor und verifizieren Sie dessen exakte npm-Konsumenten. Veröffentlichen Sie erst, nachdem Abnahme, Bereinigung und die kanonischen Quittungen bestätigt wurden.
4. Qualifizieren Sie Dokumentations-Konsumenten gegen die veröffentlichten Lumen- und Prism-Versionen.

Schließen Sie vor der Aktualisierung einer verwalteten Runtime den unabhängigen Build-Vergleich, die CI sowie den nativen Übergang bzw. das Rollback auf den ausgewählten Node-Versionen separat ab. Verwenden Sie Nachweise ausschließlich über den verifizierten Eingabeidentitäts-Vertrag des Rezepts wieder und wenden Sie anschließend den geprüften Übergangs- und Rollback-Plan der Installation an. Die Qualifizierung kann parallel zur npm-Auslieferung laufen; eine Veröffentlichung bestätigt nicht, dass sie bestanden wurde.

Dies sind Abhängigkeits- und Abnahmeanforderungen, keine Live-Zusicherung, dass ein ausgewählter Kandidat veröffentlicht, für Runtime-Änderungen qualifiziert oder aktiv ist.

Führen Sie `pnpm audit --audit-level low` aus, um Runtime- und Entwicklungsabhängigkeiten zu prüfen, sowie `pnpm check:packages`, um jeden öffentlichen Export innerhalb der gepackten Archive zu verifizieren. CI und Release-Vorbereitung installieren zusätzlich die tatsächlichen Archive in einen unabhängigen npm-Konsumenten und auditieren dessen Produktionsabhängigkeiten: Workspace-Overrides schützen keinen veröffentlichten Konsumenten. KB veröffentlicht seinen getesteten Extraktions-Abhängigkeitsbaum über standardmäßige gebündelte npm-Abhängigkeiten. Die Framework-Zulassung prüft Identität, Dateien und deklarierte Abhängigkeitskanten jedes enthaltenen Pakets, sowohl in der npm-Installation als auch nach der Materialisierung des portablen Anwendungsgraphen. Nicht deklarierte Bundles, veränderte Dateien, fehlende Abhängigkeiten und Archiv-Links führen weiterhin zur Ablehnung.
Jedes Ziel benötigt weiterhin eine eigene Runtime-Identität, Startnachweise und ein Rollout-Protokoll.

G09 und G14 umfassen eine Chromium-Prüfung der Produktiv-Topologiekomponente und ihres Routing-Workers. Führen Sie nach der Installation von Playwright Chromium `pnpm --filter @omnitron/console test:browser` aus. Die Testumgebung testet gemeinsam genutzte Dienste bei 320, 768 und 1440 CSS-Pixeln. Alle deklarierten Links müssen gerendert werden, die Abmessungen von Panel und Inspektor müssen passen, und mit dem Zeiger oder der Tastatur geänderte Positionen müssen ein Neuladen überstehen. Vergleichen Sie bei einer laufenden Installation außerdem die Anzahl der gerenderten Links mit dem Inventar und öffnen Sie eine Verbindung, um deren Nachweise zu prüfen. Siehe die [Topologie-Steuerung](./console.md#topology).

Lesen Sie für die [Systemansicht](./console.md#system) auf jedem meldenden Node einen frischen Snapshot aus und vergleichen Sie anschließend dessen Hostnamen und Daemon-PID mit demselben Ziel, das über den Controller in CLI und Console ausgewählt wurde. Die CI prüft, dass eine Maschinenidentität ihren eigenen Host melden kann und die benutzerseitige Methode nicht verwenden darf, um eine Anfrage an einen dritten Node weiterzuleiten.

Die HTTP-Abnahmetests des Daemons prüfen öffentliche Liveness- und Readiness-Endpunkte, Authentifizierungsfehler für die fünf detaillierten Health-RPCs sowie den Lesezugriff für Menschen und Maschinen. Die Replikationstests verwenden einen echten TCP-Peer, der eine ungeschützte Outbox bereitstellt, und verifizieren, dass der Controller diese ablehnt. Für reine Maschinenbestätigungen und den administrativen Abgleich existieren separate Tests. Die WAL-Wiederherstellungstests umfassen verlorene Bestätigungen, Teilantworten, Festplattenfehler und Kapazitätsverdrängung.

G05 nutzt die Release-Operationen von Xec für Workspace-Erkennung, unveränderliche Archivvorbereitung, Tag-Verifizierung und Registry-Abgleich. Die CI probt eine unterbrochene Veröffentlichung, eine Wiederaufnahme, einen widersprüchlichen Digest, einen RC-Kanal und ein nicht zugehöriges Tag gegen isolierte Git- und npm-Endpunkte. Siehe das [Release-Verfahren für Maintainer](../community/contributing.md#release-process).

G01 und G02 implementieren die signierte Empfängerzulassung für verwaltete Stack-Stopps und die Wiederherstellung aufbewahrter Anwendungs-Releases. PostgreSQL identifiziert den aktuellen Leader, und SQLite speichert die höchste Epoche jedes Empfängers. Der Übernahmetest überträgt die Führung nach dem Anwendungsschritt und verifiziert, dass der frühere Controller keine Infrastruktur mehr außer Betrieb nehmen kann – selbst nach Neuerstellung des Empfängers. Node-Protokollmethoden erfordern eine Maschinenidentität. Die Übertragung der Führung erfordert einen Administrator. CLI und Console zeigen den Node, die Epoche und das Quittungsergebnis an. Die Wiederherstellungsabnahme überträgt eine echte PostgreSQL-Lease zwischen aufeinanderfolgenden Anwendungsstarts und prüft, dass der alte Controller den nächsten Start nicht anstoßen kann. Owner-Tests prüfen echte Prozesse und Release-Nachweise. Flottenaktivierung und Live-End-to-End-Abnahme sind separate Kriterien. Frühere Zuweisungen erfordern explizite Eigentümernachweise. Provisioning, Routing und zustandsbehaftete Wiederherstellung benötigen weiterhin operationsspezifisches Fencing.

Der Xec-0.13-Kandidat von G03 verlagert die Protokollimplementierung in `@xec-sh/ssh`. Es handelt sich um einen eigenen, von `ssh2` abgeleiteten Fork mit der ursprünglichen MIT-Namensnennung; es ist kein neu erfundenes SSH-Protokoll. Das Paket ist zuständig für Authentifizierung, Host-Verifizierung, Kanäle, SFTP, Forwarding und Verbindungs-Leases. Core übernimmt die Ausführungsadaption und bildet Remote-Fehler auf seinen gemeinsamen Ergebnisvertrag ab. Direkte SSH-Anwendungen importieren das gemeinsam genutzte Paket; die Omnitron-Automatisierung nutzt den Adapter von Core, und ihr Terminal-Treiber verwendet `SSHClient`.

Vertrauens- und Authentifizierungsrichtlinien sind Teil der Verbindungsidentität. Eine gepoolte Verbindung revalidiert das Vertrauen vor einer neuen Ausleihe; eine Vertrauensverweigerung verhindert neue Arbeit, ohne eine andere aktive Lease stillschweigend zu beenden. Strenge Host-Prüfung ist der Standard. Befehle, weitergeleitete Listener und Übertragungen behalten ihre eigenen Anfragelimits und ihren eigenen Abbruch bei. Nach dem Absetzen eines Befehls kann ein Transportverlust dessen Ergebnis ungewiss lassen; ein Abbruch ist kein Beweis dafür, dass der Remote-Prozess gestoppt wurde, und berechtigt niemals zu einer automatischen Wiederholung. Aktive Tunnel behalten ihre Leases über Leerlauf- und Lebensdauer-Fristen hinweg bei. Die normale Bereinigung wird nach der Freigabe fortgesetzt, und Bereinigungsfehler bleiben für den Eigentümer beobachtbar.

Die Tests des Pakets mit unabhängigen Peers und installierten Artefakten decken fehlerhafte Pakete, Überläufe des Empfangsfensters, gepufferte Schreibvorgänge während des Schließens eines Kanals, verschachtelte ChaCha-Schreibvorgänge, SFTP-Antwort- und Schließbehandlung, Authentifizierung, Host-Key-Vertrauen sowie begrenzte Bereinigung ab. Der Erfolg von Quelltests ist ein Nachweis für diese Quelleingaben; er begründet keine Abnahme der zukünftigen npm-Archive. G03 und G06 erfordern dieselben Tests und öffentlichen Konsumenten-Importe gegen den ausgewählten Core/SSH-Paketabschluss, ohne dass ein Geschwister-Quell-Alias einen fehlenden Vertrag bereitstellt. Erfassen Sie nach der Aktivierung die laufende Version und wiederholen Sie Rollen-, Host-Key- und Sitzungsprüfungen über CLI und Console auf den Ziel-Nodes.
