---
id: "de/omnitron/release-readiness"
slug: "/de/docs/omnitron/release-readiness"
title: "Release-Bereitschaft"
description: "Geordneter Implementierungs- und Abnahmeplan für Control Plane, Ausführung, Sicherheit, Console und Paketintegrationen."
locale: "de"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "cf9ba43e530767b6"
---

# Release-Bereitschaft {#release-readiness}

Diese Seite definiert Implementierungs- und Abnahme-Gates. Sie ist kein Live-Statusbericht
für Releases. Jedes Gate erfordert Code, adversariale Tests, Dokumentation und eine paketierte
Verifizierung. Die Aktivierung einer Installation benötigt einen eigenen geprüften Nachweis. Verfolgen Sie
**implementiert**, **verifiziert** und **aktiviert** getrennt: Ein bestandener Quelltest belegt nicht, dass die laufende
Flotte einen Fix erhalten hat. Verwenden Sie für diese Entscheidungen den Qualifikationsbeleg des Kandidaten
und den Status der jeweiligen Installation.

Der Umfang umfasst die bekannten Release-Blocker sowie die zuvor identifizierten Produkteinschränkungen.
Verschieben Sie keinen Punkt stillschweigend, indem Sie ihn als Roadmap-Feature umbenennen. Wenn eine
externe Abhängigkeit den Abschluss verhindert, dokumentieren Sie die genaue Abhängigkeit und halten Sie die
Funktion nicht verfügbar oder ausdrücklich eingeschränkt, bis ihre Abnahmekriterien erfüllt sind.

## Finale npm-Qualifikation {#final-npm-qualification}

Frieren Sie einen Quell-Commit ein und bereiten Sie dessen exakten Archiv-Batch vor. Prüfen Sie die Belege mit `--status`. Reservieren Sie `--finish` für den [autorisierten Publisher](../community/contributing.md#release-process) in der Omnitron-Registry.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Die Vorbereitung erstellt und packt einmalig und bewahrt dann die Archive auf, bevor
drei unabhängige npm-Consumer geprüft werden: die minimale Runtime, alle öffentlichen Pakete
zusammen und Lumen allein. Jeder Consumer verifiziert die installierten Archividentitäten und
führt ein Audit durch; der Lumen-Consumer prüft zusätzlich SSR-, MCP- und Browser-Verhalten.
`release.json` wird erst geschrieben, nachdem Abnahme und Bereinigung erfolgreich waren. Ein abgelehnter
Consumer kann die Abnahme gegen denselben Producer und dieselben Archiv-Bytes erneut versuchen;
bei geänderten Eingaben oder beschädigten Archiven wird die Wiederverwendung verweigert.

`--status` und die Veröffentlichung verifizieren das akzeptierte Archivinventar, die kanonischen
Producer- und Abnahmebelege, den Quell-Commit, das Rezept, die Policy sowie das
Dependency-Lockfile. Die Veröffentlichung wiederholt weder Builds noch Consumer-Prüfungen oder das Hashing
des Runtime-Baums. Der Veröffentlichungsprozess darf eine andere Node-Version oder Umgebung
verwenden als der protokollierte Producer. Eine fehlende Abnahme, eine unvollständige Bereinigung oder geänderte
Nachweise blockieren die Veröffentlichung.

Die Runtime-Qualifikation ist ein separater Vorgang:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Sie verifiziert die akzeptierte Vorbereitung als ersten sauberen Build, führt einen zweiten
unabhängigen Build durch und erfordert CI sowie native Transition/Rollback auf den konfigurierten
Node-Versionen. Vergleich, CI und native Qualifikation laufen nebenläufig und bewahren jeweils
ihre eigenen Stage-Nachweise auf. Eine fehlgeschlagene oder nicht verfügbare Stage bleibt fehlgeschlagen oder
nicht verfügbar; eine npm-Abnahme ersetzt sie nicht. Verwaltete Runtime-Updates erfordern
diese Qualifikation. Eine vollständige Runtime-Qualifikation ist keine Voraussetzung für die npm-Veröffentlichung.

Die Runtime-Abnahme deckt auch den Zulassungsvertrag der Zielinstallation ab:

1. Die Remote-Release-Zulassung verwendet das verifizierte residente Owner-Protokoll und genau das
   Node-Ziel, das die Installation verwenden wird. Eine eingefrorene Anwendung besitzt ihr eigenes
   SDK; die Übereinstimmung mit dem Git-Commit des Owners ist kein Kompatibilitätsvertrag.
   Eine fehlende Identität, ein nicht unterstütztes Owner-Protokoll, ein unvollständiger Abschluss oder ein
   abweichendes Ziel müssen die Auslieferung verweigern. Siehe [Release-Zulassung](./releases.md).
2. Compiler- und Linter-Prüfungen decken den Produktionscode sowie alle Test-Fixtures ab.
   Die Server-Tests von Omnitron erben dessen strikte Backend-Optionen; Console-Tests verwenden
   dessen Browser-Konfiguration. Beide gehören zum regulären Workspace-Typecheck.
3. Die native Qualifikation liefert eine mit dem Kandidaten-SDK erstellte Anwendung
   über den vorherigen Ausführungs-Owner aus, verifiziert deren privaten Abhängigkeitsgraphen,
   verwendet die verifizierte Installation weiter und stellt die beibehaltene Anwendung wieder her.
   Eine übereinstimmende Controller-Version allein ist kein Nachweis für Anwendungskompatibilität.
   Protokollieren Sie die CLI- und Console-Abnahme getrennt von isolierten Fixtures.

Verwenden Sie ein bestandenes Ergebnis eines früheren Commits nicht erneut als Nachweis für den ausgewählten
Commit. Vorbereitung und Veröffentlichung aktivieren die Flotte nicht. Jede erforderliche Live-Pause
erfordert zunächst einen expliziten Transitions-, Verifizierungs- und Rollback-Plan.

Führen Sie für einen Maintainer-SDK-Export das Reproduzierbarkeits-Gate aus dem Quell-Repository heraus aus:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Dieser eigenständige Befehl führt die reguläre eingefrorene Installation und den vollständigen Build in
zwei unabhängigen Checkouts aus und vergleicht anschließend sowohl die versiegelte Runtime als auch jedes
normalisierte Paketarchiv. Eine erfolgreiche Ausgabe enthält `runtime/`,
`sdk/framework-manifest.json`, die SDK-Archive und `QUALIFICATION.json`. Behandeln Sie den
Qualifikationsbeleg als Abschlussmarkierung; ein unvollständiges Verzeichnis ist kein
akzeptierter Export. Ohne `--revision` ist der ausgewählte Commit `HEAD`.

Der [Maintainer-Release-Workflow](../community/contributing.md#release-process)
verwendet die akzeptierte Vorbereitung als ersten Reproduzierbarkeits-Build weiter, während der
eigenständige Befehl beide von Grund auf neu erstellt. Exportieren Sie aus den verifizierten Archiven.
Ein sauberer Git-Status macht ein vorhandenes Build-Verzeichnis noch nicht kanonisch: Die Console-Veröffentlichung
behält ältere gehashte Assets bei, damit geöffnete Tabs ihre Chunks weiter laden können.
Diese ausgelieferten Generationen gehören nicht in ein neues SDK-Archiv. Ersetzen Sie
versiegelte Vorbereitungsarchive nicht durch ein späteres Paket eines Arbeits-Checkouts.

## Invarianten {#invariants}

- Ein Projekt besitzt mehrere Umgebungen/Stacks; eine Allokation identifiziert ihr
  Projekt, ihren Stack, ihren Workload, ihre Revision und ihre Node-Inkarnation. Anzeigenamen und Netzwerkadressen
  begründen keine Eigentümerschaft.
- Kysera verwaltet Datenbankprimitive und Migrationsmechanismen; Titan stellt wiederverwendbaren
  Lebenszyklus, Policies, Verträge und Integration bereit; Omnitron verwaltet Infrastruktur-Intent
  und -Betrieb. Xec verwaltet Ausführung und SSH; Prism verwaltet wiederverwendbare Interaktion.
- CLI, Console und Agenten verwenden dieselben Serververträge, Berechtigungen, dasselbe Operationsjournal
  und dieselben Diagnosegründe. Clients entscheiden niemals, ob eine Operation sicher ist.
- Jede Mutation wird gegen die aktuelle Autorität und exakte Ressourcen zugelassen. Ein Timeout
  bedeutet bis zur Abstimmung ein unbekanntes Ergebnis, weder Erfolg noch die Erlaubnis zur Wiederholung.
- Laufende Anwendungen, gepinnte Experimente, Daten und historische Nachweise überdauern
  Entwicklungs- und Backend-Upgrades. Der Austausch des Prozess-Owners erfordert einen geprüften
  Pausen- und Rollback-Plan. Quell-Builds verwenden isolierte Ausgaben.
- Optionale Funktionen bleiben unabhängig importierbar. Ein einfacher Daemon erfordert kein
  Agenten-SDK, keinen Browser-Editor, kein Cloud-Konto und keinen Konsensdienst.

## Geordnete Auslieferungs-Gates {#ordered-delivery-gates}

| Gate | Implementierungs- und Architekturgrenze | Abnahmenachweis | Hängt ab von |
| --- | --- | --- | --- |
| G00 — Ausgangsbasis | Quellrevisionen, aktive Artefakte, Owner, Anwendungs-PIDs/-Startzeiten, Datenbankschema, Replikationsbelege und die fixierte Experimentumgebung inventarisieren. Eine reproduzierbare isolierte Testumgebung und Fehler-Fixtures aufbauen. | Vorher-/Nachher-Inventar, unveränderliche Rollback-Artefakte, kein Austausch von Live-Abhängigkeiten während der Entwicklung. | — |
| G01 — Cluster-Autorität | Anonyme Wahlautorität entfernen; Maschinenidentität an zulässige Operationen binden. Flüchtige Leadership-Annahmen durch dauerhafte Koordination, explizite Fehlersemantik und Fencing ersetzen. Unsichere Netzwerkveröffentlichung mit vorab gesetzten Administrator-Zugangsdaten ablehnen. Exakt angeben, welche Datenbank-/Koordinationsverfügbarkeit der Cluster benötigt. | Tests für gefälschte Identität, Replay, veraltete Epoche, Neustart, gleichzeitige Controller, Partitionierung, verlorene Datenbank und verzögerte Antworten. Bei unsicherer Autorität wird weder Leadership noch eine Auswirkung zugelassen. | G00 |
| G02 — Stack-Lebenszyklus | Durch den Node bestätigter Stopp mit exakter Projekt-/Stack-/Allokations-Zugehörigkeit, Serialisierung und dauerhafter Operationsidentität. Remote-Beobachtung und Infrastruktur bei Teilausfällen erhalten. Wiederholungsversuche, verlorene Antworten, unerreichbare Nodes und Legacy-Deployment-Identitäten behandeln, ohne einen anderen Stack zu stoppen. | Multi-Node-Tests mit einem unerreichbaren Node, Stopp-Fehler, veralteter Inkarnation, Controller-Neustart und wiederholter Anfrage. CLI und Console stimmen bei gestoppten, partiellen und unbekannten Ergebnissen überein. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` verwaltet die überprüfte, von `ssh2` abgeleitete Protokollimplementierung, ihre MIT-Zuschreibung, Client-Verträge, SFTP und Verbindungs-Leases. Xec Core passt dieses Paket für die Befehlsausführung an; Anwendungen fügen keinen weiteren SSH-Client und keine eigene Protokollrichtlinie hinzu. Upstream-Defekte und den eigenen Fork auditieren; Vertrauen, Streaming, PTY/Resize, Forwarding, Abbruch und Deadlines verifizieren. Öffentliche Typen und das Protokoll müssen sich aus denselben Archiven installieren lassen und funktionieren. | Unabhängige OpenSSH-Interoperabilitäts-Fixtures; Passwort-/Schlüssel-/Agent-Authentifizierung; Host-Key-Abweichung; Unicode-/Binärübertragung; parallele Kanäle; Backpressure; unterbrochene Übertragung; Tunnel-Freigabe; keine geleakten Prozesse, Deskriptoren oder Secrets. Abhängigkeitsgrenzprüfungen unterscheiden direkte Importe von transitiven Lock-Einträgen. Relevante Upstream-Meldungen reproduzieren und Gegenmaßnahmen dokumentieren. | G00; G02 vor der Flottenaktivierung |
| G04 — Gemeinsame Zugriffsrichtlinie | Ressourcenbezogene Berechtigungen, benutzerdefinierte Rollen, explizite Verweigerung, Delegationsobergrenzen, Sitzungswiderruf und Kontosperrung in der gemeinsamen Policy-Schicht vervollständigen. Menschliche, Service- und Agent-Identitäten trennen; privilegierte Maschinen-Zugangsdaten dürfen nicht zur Benutzerdelegation werden. MFA/SSO als optionale Identitätsadapter mit getesteter Registrierung und Wiederherstellung entwerfen. | Identische Allow-/Deny-Matrix über HTTP, Netron, CLI und Console; projektübergreifende Isolation; Live-Widerruf; Tests zu Rechteausweitung und veralteten Sitzungen; Anwendungs-Integrationstests. | G01 |
| G05 — Release-Transaktion | Alle veröffentlichbaren Workspaces ermitteln; Exporte und Abhängigkeitsreihenfolge validieren. Dry-Run schreibgeschützt gestalten, Prerelease-Tags korrekt setzen, Git-Änderungen eingrenzen, Tag-Push exakt ausführen und eine partielle Veröffentlichung fortsetzbar machen, ohne veröffentlichte Versionen zu überschreiben. Fehlende Publish-Einstiegspunkte reparieren. | Sandbox-Registry und Git-Remotes für unterbrochene Veröffentlichung, bereits vorhandene Version, abweichenden Tag, unsauberen Arbeitsbaum, erneuten Lauf und Prerelease; Paketinventar ohne Auslassungen. Die Veröffentlichung bleibt eine separate Operator-Aktion. | G00 |
| G06 — Registry-Integration | Verifizierte Xec-/Kysera-Artefakte veröffentlichen, Registry-Versionen in Omnitron- und Anwendungsmanifesten beziehen und Sibling-Pfade/Vendor-Overrides zur Release-Zeit entfernen. Bewusste Entwicklungs-Workspaces als expliziten Modus erhalten. Migrationen über die Fassade von Omnitron zugänglich halten. | Saubere Installation/Build/Test aus Tarballs bei nicht verfügbaren Sibling-Repositories; Manifeste und Lockfiles stimmen überein; Runtime-Closure- und Migrationsprüfungen für jede Anwendung. | G03, G04, G05 |
| G07 — Erforderliche Qualitäts-Gates | Lint-/Typfehler, veraltete Fixtures und Testbefehle, die Fehler verdecken, beheben. Lint, Compiler, aussagekräftige Unit-/Integrations-/Sicherheitstests, Paketexporte, Dokumentation und Clean-Install-Prüfungen in der CI vorschreiben. Service-Fixtures isolieren und den ursprünglichen Fehler beim Cleanup erhalten. | Rote Tests lassen die CI fehlschlagen; nicht verfügbare erforderliche Fixtures scheitern eindeutig; unterstützte Node-/Plattform-Matrix besteht; Website-Build inklusive Link-/Inhaltsprüfungen läuft durch. | G01–G06; für jedes spätere Gate erweitern |
| G08 — Dauerhafte Diagnose | Log-/Metrik-/Audit-Bestätigungen, begrenzte Warteschlangen, Fehlersignalisierung und Abfragebudgets vervollständigen. Exakte Zeitstempel/Mehrzeilen-Grenzen, Deduplizierungsidentitäten und explizite historische Lücken bewahren. Fortsetzbare Cursor und einen Titan-Benachrichtigungsadapter mit dauerhafter Zustellung, Wiederholungen und Dead-Letter-Sichtbarkeit hinzufügen. | Absturz-/Timeout-/Replay-/Lasttests, Abgleich zwischen Quelle und Datenbank, begrenztes Speicher-/Storage-Verhalten, identische Diagnosecodes in CLI und Console. Sensitive Auswirkungen haben dauerhafte Audit-Nachweise oder werden abgelehnt. | G01, G02, G04 |
| G09 — Kanonische Topologie | Umgebungs-, Allokations-, Ressourcenbindungs- und Routenmodelle vervollständigen, einschließlich Docker/Bare-Metal/Multi-Node und isolierter projektübergreifender Service-Verträge. Den bestehenden Topologie-Editor und das Read-Model erweitern; keine parallele Projekt-Registry einführen. | Durchgehend portierbare Konfiguration (Round-Trip); eindeutige Zuständigkeit; Abhängigkeitskanten aus deklarierten und beobachteten Nachweisen; Unterscheidung zwischen veralteten und fehlenden Nachweisen; barrierefreier Editor bei schmalen und breiten Ansichtsfenstern. | G02, G04, G08 |
| G10 — Dauerhafte Operationen und Wiederherstellung | Einen einzigen persistierten Plan-/Zulassungs-/Ausführungs-/Verifizierungs-Lebenszyklus für Deployment, Migration, Austausch und Skalierung wiederverwenden. Node-Inkarnations-Fencing, Kapazitätsreservierungen, Fehlerdomänen, Reserve-Pools, Readiness-Budgets und Kompensation hinzufügen. Zustandsbehaftete Wiederherstellung erfordert einen anbieterspezifischen Daten- und Fencing-Vertrag. | Controller-Absturz bei jedem Übergang; doppelte Zustellung; Node-Ausfall; erschöpfte Kapazität; veralteter Owner; sicherer zustandsloser Austausch; anbieterspezifische zustandsbehaftete Wiederherstellungs- und Rollback-Übungen. Kein blindes Replay und kein automatisches Daten-Failover. | G01, G02, G08, G09 |
| G11 — Xec-Automatisierung | Unveränderliche ausführbare Revisionen und Eingaben speichern, Validierung/Fortschritt/Ausgabe sichtbar machen und dauerhafte Zeitplan-/Webhook-Zulassung hinzufügen. Neustartbare Arbeit von Auswirkungen trennen, die einen Abgleich erfordern. Nicht vertrauenswürdige Ausführung nutzt eine echte Isolationsgrenze mit Ressourcen- und Secret-Budgets. | Parität zwischen CLI und Console; Ablehnung manipulierter Artefakte; Abbruch-/Neustartverhalten; Trigger-Deduplizierung; Grenzen gegen Sandbox-Ausbruch; begrenzte Ausgabe und begrenzter Ressourcenverbrauch. | G03, G04, G08, G10 |
| G12 — Agent-Adapter | Optionale Anbieter-SDK-Adapter verwenden dieselben delegierten Identitäten und geprüften Operationsverträge. Analyse von Logs, Metriken, Topologie und Alerts vor privilegierter Ausführung unterstützen. Abonnement-/API-Authentifizierung über unterstützte Anbieterverträge auflösen, ohne Administrator-Tokens zu erben. | Durchsetzung pro Tool, Ressource, Zeit und Budget auf dem Server; widerrufene Berechtigungen stoppen nachfolgende Auswirkungen; exakte Planfreigabe; reproduzierbares Audit; kein beliebiger Terminal-Bypass. | G04, G08, G10, G11 |
| G13 — Dateien und Terminal | Das Dual-/Multi-Panel-Modell beibehalten und gleichzeitig effiziente Netron-Übertragungsstreams, fortsetzbare Node-zu-Node-Kopien, Konflikt-/Versionsprüfungen, begrenzte Vorschauen und sicheres Bearbeiten hinzufügen. SSH-Lebenszyklus-Feedback und explizit autorisierte Sitzungswiederherstellung/-Wiederanbindung vervollständigen. | Kopieren/Bearbeiten auf echten Nodes mit Berechtigungsänderungen, Abbruch, Wiederverbindung, partieller Übertragung und gleichzeitiger Bearbeitung; Pfad-/Symlink-Escape-Tests; Sitzungsbesitz und -ablauf; Überprüfung per Tastatur und auf mobilen Bildschirmgrößen. | G03, G04, G08 |
| G14 — Produktkonsistenz der Console | Ein einheitliches Prism-Interaktionsmodell auf Navigation, Tabellen, Filter, Menüs, Dialoge, Logs, Topologie, Metriken, Dateien und SSH anwenden. Unmittelbare Bestätigung, Operationsfortschritt, Wiederholung/Abbruch und handlungsleitende Fehlermeldungen teilen denselben Backend-Zustand. Tastaturbefehle kontextbezogen eingrenzen, ohne den Fokus einzuschließen; auffindbare Tastenkürzel bereitstellen. Initiale Bundles entlang von Funktionsgrenzen verkleinern. | Browser-Abläufe für Administrator-/Operator-/Viewer-/benutzerdefinierten Scope, reine Tastaturnutzung, Fokuswiederherstellung, Screenreader-Labels, schmale/breite Viewports, Wiederverbindung sowie langsame/fehlschlagende Operationen; gemessene Bundle- und Rendering-Budgets. | G02, G04, G08–G13 |
| G15 — Koordinierte Abnahme | Versiegelte Kandidaten bauen, Migrationserweiterung und Rollback verifizieren, das Backend möglichst ohne Änderung der Anwendungs-Owner aktivieren und anschließend Anwendungen sowie öffentliche Schnittstellen validieren. Vollständige Paket-/API-/Betriebsdokumentation und Release Notes mit exakt angegebenen verbleibenden Grenzen veröffentlichen. | Vollständige Clean-Install-Suite, Website-Build, Rollen-/SSH-/Datei-/Deploy-Prüfungen über echte CLI und Console, stabile App-Identitäten, Replikations- und Belegabgleich, geschützte Experiment-Artefakte unverändert. | G00–G14 |

G05 kann vorbereitet werden, solange keine aktiven Runtime-Änderungen ausstehen. G07 wächst mit jedem implementierten Gate mit; es wird nicht bis zum Schluss aufgeschoben. Der Fortschritt erfolgt in kleinen, überprüfbaren Commits. Paketversionen werden erst dann zu Release Candidates, wenn ihre Runtime, öffentlichen Typen und gepackten Artefakte dieselben Verträge erfüllen. SDK-Kompatibilität erfordert zudem ein Anwendungs-Upgrade und -Rollback über denselben residenten Owner, einschließlich einer Entwicklungsinstallation, deren Bootstrap-Pfad unverändert bleibt. Erfassen Sie die Owner-Fähigkeit `applicationRuntimeResolution: 1` getrennt von der Backend-Version. Ein Start mit neuem Owner und Importe in einer frischen Shell qualifizieren diesen Übergang nicht.

## Aktivierungs- und Rollback-Vertrag {#activation-and-rollback-contract}

Jeder Aktivierungsdatensatz benennt den aktuellen und den Kandidaten-Digest, betroffene Prozesse, Konfigurations-/Schemaänderungen, exakte Befehle, die Readiness-Frist, Abnahme-Probes, den Rollback-Auslöser und die Rollback-Befehle. Erstellen Sie vor der Umstellung Backups und verifizieren Sie das Rollback-Artefakt, bevor Sie eine Pause anfordern. Betrachten Sie eine reine Backend-Übergabe nicht als Erlaubnis, einen Execution-Owner zu ersetzen oder Anwendungen neu zu starten.

Kompatible additive Schemaänderungen bleiben bei einem binären Rollback bestehen; ein destruktives Schema-Rollback erfordert eine gesonderte Entscheidung zur Datenwiederherstellung. Verifizieren Sie die unterstützten alten und neuen Binärdateien gegen das erweiterte Schema. Halten Sie bei Remote-Lebenszyklusänderungen Beobachtung und Wiederherstellung verfügbar, selbst wenn ein Node eine Auswirkung nicht bestätigen kann.

Der Release-Datensatz muss zwischen Fehlern, dem Warten auf Domain-Readiness und nicht verfügbaren Nachweisen unterscheiden. Er darf keinen Erfolg allein anhand einer grünen Prozessanzeige erklären, keine Warnung durch Abschwächen ihres Schwellenwerts verbergen und nicht daraus schließen, dass ein unerreichbarer Prozess gestoppt wurde. Bestehende Experiment-Identitäten und historische Lücken bleiben intakt.

### Eine Gruppe von Änderungen ausrollen {#roll-out-a-group-of-changes}

Wählen Sie einen sauberen Quell-Commit für den Batch aus und warten Sie dessen CI-Lauf ab. Bauen Sie für jedes Zielbetriebssystem, jede Architektur und jede Node-Runtime. Erfassen Sie die aktuelle Backend-, Prozess-Owner- und Console-Revision getrennt, zusammen mit Anwendungsidentität und -zustand. Eine Backend-Übergabe kann den Controller voranbringen, während der bestehende Owner die Anwendungen weiter ausführt.

Aktualisieren Sie zuerst einen Test-Node. Prüfen Sie vor dem Übergang zum nächsten Node authentifiziertes RPC, fortschreitende Replikationsbestätigungen, die Zustellung eines frischen Log-Datensatzes und den Anwendungszustand gegen die Ausgangsbasis. Verifizieren Sie auf einem Controller, der die Console ausliefert, außerdem die veröffentlichte Asset-Version und testen Sie die betroffene UI. Wenn ein neues Feature einen anderen Owner oder einen Console-Neustart erfordert, dokumentieren Sie die betroffenen Prozesse, Stoppkriterien, das Rollback-Artefakt und das Wiederherstellungsbudget, bevor Sie dieses Wartungsfenster öffnen. Erfassen Sie die zuletzt akzeptierte Revision für jede Komponente und jeden Node.

## Dokumentationsvertrag {#documentation-contract}

Aktualisieren Sie die Dokumentation der jeweils zuständigen Schicht zusammen mit dem Code: Xec für die Ausführung, Kysera für Datenbank-Primitive, Titan für wiederverwendbare Integrationen, Omnitron für den Betrieb und die Console sowie Anwendungs-Repositories für domänenspezifisches Verhalten.
Stellen Sie zunächst einen kurzen funktionsfähigen Pfad bereit und beschreiben Sie anschließend Konfiguration, Fehler-/Wiederherstellungssemantik, Berechtigungen und Beispiele. Die öffentliche Framework-Dokumentation verwendet generische Beispielprojekte; private Deployment-Details gehören in die Betreibernachweise außerhalb des Pakets.

Die detaillierte Architektur bleibt in [Ausfallsichere Control Plane](./resilient-control-plane.md) beschrieben.
Dieser Plan liefert die Auslieferungsreihenfolge und Akzeptanz-Gates, keine konkurrierende Architektur.


## Aktuelle Implementierungsnachweise {#current-implementation-evidence}

Die CI vergleicht Release-Artefakte aus zwei unabhängigen Checkouts. Omnitron 0.4.13
nutzt die veröffentlichten Xec-0.13.2-Verträge für die dauerhafte Inspektion und Beendigung von Ausführungsressourcen, die Erstellung beibehaltener Releases sowie die separate `@xec-sh/ssh`-API.
Das eingecheckte Lockfile protokolliert aufgelöste Versionen und Integrität. Die Release-Vorbereitung prüft sowohl die Deklarationen als auch die installierten Versionen, bevor Versionen geändert oder Builds erstellt werden. Die Qualifizierung prüft die tatsächlichen Archive und den installierten Abhängigkeitsgraphen; die Quittung eines früheren Releases qualifiziert keinen geänderten Kandidaten. Der npm-Auslieferungspfad lautet:

1. Veröffentlichen und verifizieren Sie die Xec-Pakete, die diese Verträge bereitstellen.
2. Generieren Sie das echte Registry-Lockfile und verifizieren Sie eine eingefrorene Omnitron-Installation.
   In isolierten Tests verwendete Quell-Aliase erfüllen dieses Gate nicht.
3. Bereiten Sie den versiegelten Archiv-Batch von Omnitron vor und verifizieren Sie dessen exakte npm-Konsumenten.
   Veröffentlichen Sie erst, nachdem Akzeptanz, Bereinigung und die kanonischen Quittungen bestätigt wurden.
4. Qualifizieren Sie Dokumentations-Konsumenten gegen die veröffentlichten Lumen- und Prism-Versionen.

Schließen Sie vor der Aktualisierung einer verwalteten Runtime den unabhängigen Build-Vergleich, die CI sowie Transition/Rollback nativ auf den ausgewählten Node-Versionen separat ab.
Verwenden Sie Nachweise nur über den verifizierten Eingabeidentitäts-Vertrag des Rezepts wieder und wenden Sie dann den geprüften Transitions- und Rollback-Plan der Installation an. Die Qualifizierung kann parallel zur npm-Auslieferung laufen; eine Veröffentlichung bescheinigt nicht, dass sie bestanden wurde.

Hierbei handelt es sich um Abhängigkeits- und Akzeptanzanforderungen, nicht um eine Live-Aussage darüber, dass ein ausgewählter Kandidat veröffentlicht, für Runtime-Änderungen qualifiziert oder aktiv ist.

Führen Sie `pnpm audit --audit-level low` aus, um Runtime- und Entwicklungsabhängigkeiten zu prüfen, sowie `pnpm check:packages`, um jeden öffentlichen Export innerhalb der gepackten Archive zu verifizieren.
CI und Release-Vorbereitung installieren die tatsächlichen Archive zusätzlich in einen unabhängigen npm-Konsumenten und prüfen dessen Produktionsabhängigkeiten: Workspace-Overrides schützen keinen veröffentlichten Konsumenten. KB veröffentlicht seinen getesteten Extraktions-Abhängigkeitsbaum über standardmäßige gebündelte npm-Abhängigkeiten. Die Framework-Zulassung prüft Identität, Dateien und deklarierte Abhängigkeitskanten jedes enthaltenen Pakets – sowohl in der npm-Installation als auch nach der Materialisierung des portablen Anwendungsgraphen. Undeklarierte Bundles, veränderte Dateien, fehlende Abhängigkeiten und Archiv-Links führen weiterhin zur Ablehnung.
Jedes Ziel benötigt dennoch weiterhin eine eigene Runtime-Identität, Startnachweise und ein Rollout-Protokoll.

G09 und G14 umfassen eine Chromium-Prüfung der produktiven Topologie-Komponente und ihres Routing-Workers. Führen Sie `pnpm --filter @omnitron/console test:browser` nach der Installation von Playwright Chromium aus. Die Fixture testet gemeinsam genutzte Dienste bei 320, 768 und 1440 CSS-Pixeln. Alle deklarierten Links müssen gerendert werden, Panel- und Inspektor-Grenzen müssen passen und mit Mauszeiger oder Tastatur geänderte Positionen müssen ein Neuladen überstehen. Vergleichen Sie auf einer laufenden Installation außerdem die Anzahl der gerenderten Links mit dem Inventar und öffnen Sie eine Verbindung, um deren Nachweise zu prüfen. Siehe [Topologie-Steuerelemente](./console.md#topology).

Lesen Sie für die [Systemansicht](./console.md#system) auf jedem meldenden Node einen frischen Snapshot aus und vergleichen Sie dessen Hostnamen und Daemon-PID mit demselben über den Controller in CLI und Console ausgewählten Ziel. Die CI prüft, dass eine Maschinenidentität ihren eigenen Host melden kann und die benutzerorientierte Methode nicht zum Weiterleiten einer Anfrage an einen dritten Node verwenden kann.

Die HTTP-Akzeptanztests des Daemons prüfen öffentliche Liveness und Readiness, Authentifizierungsfehler für die fünf detaillierten Health-RPCs sowie den Lesezugriff für Menschen und Maschinen. Die Replikationstests verwenden einen echten TCP-Peer, der eine ungeschützte Outbox bereitstellt, und verifizieren, dass der Controller sie ablehnt. Für maschinenexklusive Bestätigungen und administrative Abstimmung gibt es separate Tests. WAL-Wiederherstellungstests umfassen verlorene Bestätigungen, Teilantworten, Festplattenfehler und Kapazitätsverdrängung.

G05 nutzt die Release-Operationen von Xec für Workspace-Erkennung, unveränderliche Archivvorbereitung, Tag-Verifizierung und Registry-Abstimmung. Die CI probt eine unterbrochene Veröffentlichung, eine Fortsetzung, einen widersprüchlichen Digest, einen RC-Kanal und ein nicht zugehöriges Tag gegen isolierte Git- und npm-Endpunkte. Siehe das [Release-Verfahren für Maintainer](../community/contributing.md#release-process).

G01 und G02 implementieren eine signierte Empfängerzulassung für verwaltete Stack-Stopps und die Wiederherstellung beibehaltener Anwendungs-Releases. PostgreSQL identifiziert den aktuellen Leader und SQLite speichert die höchste Epoche jedes Empfängers. Der Übernahmetest überträgt die Führungsrolle nach dem Anwendungsschritt und verifiziert, dass der frühere Controller keine Infrastruktur außer Betrieb nehmen kann – selbst nach einer Neuerstellung des Empfängers. Node-Protokollmethoden erfordern eine Maschinenidentität. Die Übertragung der Führungsrolle erfordert einen Administrator. CLI und Console zeigen Node, Epoche und Quittungsergebnis an. Die Wiederherstellungsakzeptanz überträgt ein echtes PostgreSQL-Lease zwischen aufeinanderfolgenden Anwendungsstarts und prüft, dass der alte Controller den nächsten nicht absetzen kann. Owner-Tests prüfen echte Prozesse und Release-Nachweise. Flottenaktivierung und Live-End-to-End-Akzeptanz sind separate Gates. Frühere Zuweisungen erfordern explizite Eigentümernachweise. Provisionierung, Routing und zustandsbehaftete Wiederherstellung benötigen weiterhin operationsspezifisches Fencing.

Der Xec-0.13-Kandidat von G03 verlagert die Protokollimplementierung in `@xec-sh/ssh`.
Es handelt sich um einen eigenen, von `ssh2` abgeleiteten Fork mit der ursprünglichen MIT-Namensnennung; es ist kein neu erfundenes SSH-Protokoll. Das Paket verantwortet Authentifizierung, Host-Verifizierung, Kanäle, SFTP, Weiterleitung und Verbindungs-Leases. Core verantwortet die Ausführungsanpassung und bildet entfernte Fehler auf seinen gemeinsamen Ergebnisvertrag ab. Direkte SSH-Anwendungen importieren das gemeinsam genutzte Paket; die Omnitron-Automatisierung nutzt den Adapter von Core und ihr Terminal-Treiber verwendet `SSHClient`.

Vertrauens- und Authentifizierungsrichtlinien sind Bestandteil der Verbindungsidentität. Eine gepoolte Verbindung validiert das Vertrauen vor einer neuen Ausleihe erneut; eine Vertrauensablehnung verhindert neue Arbeit, ohne ein anderes aktives Lease stillschweigend zu beenden. Strenge Host-Prüfung ist der Standard. Befehle, weitergeleitete Listener und Übertragungen behalten ihre eigenen Anfragegrenzen und Abbruchmechanismen. Nachdem ein Befehl abgesetzt wurde, kann ein Transportverlust sein Ergebnis ungewiss lassen; ein Abbruch ist kein Beweis dafür, dass der entfernte Prozess gestoppt wurde, und autorisiert niemals eine automatische Wiederholung. Aktive Tunnel behalten ihre Leases über Leerlauf- und Lebensdauerfristen hinweg. Die normale Bereinigung wird nach der Freigabe fortgesetzt, und Bereinigungsfehler bleiben für den Eigentümer sichtbar.

Die Tests des Pakets mit unabhängigen Peers und installierten Artefakten decken fehlerhafte Pakete, Empfangsfenster-Überläufe, gepufferte Schreibvorgänge während des Kanalschlusses, verschachtelte ChaCha-Schreibvorgänge, SFTP-Antwort- und Schließbehandlung, Authentifizierung, Host-Key-Vertrauen sowie begrenzte Bereinigung ab. Der Erfolg von Quelltests ist ein Nachweis für diese Quelleingaben; er begründet keine Akzeptanz der zukünftigen npm-Archive. G03 und G06 erfordern dieselben Tests und öffentlichen Konsumenten-Importe gegen die ausgewählte Core/SSH-Paket-Closure, ohne dass ein Geschwister-Quellalias einen fehlenden Vertrag bereitstellt. Erfassen Sie nach der Aktivierung die laufende Version und wiederholen Sie Rollen-, Host-Key- und Sitzungsprüfungen über CLI und Console auf den Ziel-Nodes.
