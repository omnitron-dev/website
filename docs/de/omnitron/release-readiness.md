---
id: "de/omnitron/release-readiness"
slug: "/de/docs/omnitron/release-readiness"
title: "Release-Bereitschaft"
description: "Geordneter Implementierungs- und Abnahmeplan für Control Plane, Ausführung, Sicherheit, Console und Paketintegrationen."
locale: "de"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "f773a777ed84bbf8"
---

# Release-Bereitschaft {#release-readiness}

Diese Seite definiert Implementierungs- und Abnahme-Gates. Sie ist kein Live-Statusbericht zu Releases. Jedes Gate erfordert Code, adversarielle Tests, Dokumentation und eine paketierte Verifizierung. Die Aktivierung einer Installation benötigt einen eigenen geprüften Nachweis. Erfassen Sie **implementiert**, **verifiziert** und **aktiviert** getrennt voneinander: Ein bestandener Quelltest belegt noch nicht, dass die laufende Flotte einen Fix erhalten hat. Ziehen Sie für diese Entscheidungen den Qualifizierungsbeleg des Kandidaten sowie den Status der jeweiligen Installation heran.

Der Umfang umfasst die bekannten Release-Blocker sowie die zuvor identifizierten Produkteinschränkungen. Verschieben Sie keinen Punkt stillschweigend, indem Sie ihn in ein Roadmap-Feature umbenennen. Wenn eine externe Abhängigkeit die Fertigstellung verhindert, dokumentieren Sie die genaue Abhängigkeit und halten Sie die Funktion so lange nicht verfügbar oder ausdrücklich eingeschränkt, bis ihre Abnahmekriterien erfüllt sind.

## Abschließende npm-Qualifizierung {#final-npm-qualification}

Frieren Sie einen Quell-Commit ein und bereiten Sie dessen exakten Archiv-Batch vor. Prüfen Sie die Belege mit `--status`. Behalten Sie `--finish` dem [autorisierten Publisher](../community/contributing.md#release-process) in der Omnitron-Registry vor.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Große GitHub-Actions-Release-Artefakte (`8–160 MiB` auf `github.com`) werden in `1 MiB`-Byte-Bereichen über bis zu `6` parallele Worker (`300 s` Timeout pro Anfrage) heruntergeladen. Dabei werden verifizierte Bereiche im Arbeitsspeicher behalten und die Parallelität bei vorübergehenden `GET failed`-Fehlern über bis zu `2` Wiederholungsversuche hinweg bis auf `2` halbiert; der Empfänger verifiziert die vollständige ZIP-SHA-256-Prüfsumme sowie die exakte geplante Datei-Allowlist, bevor er `0600`-Dateien in einem `0700`-Staging-Verzeichnis schreibt.

Die Vorbereitung baut und packt einmalig und behält die Archive anschließend ein, bevor drei unabhängige npm-Consumer geprüft werden: die minimale Runtime, alle öffentlichen Pakete zusammen sowie Lumen allein. Jeder Consumer verifiziert die Identitäten der installierten Archive und führt ein Audit durch; der Lumen-Consumer prüft zusätzlich das SSR-, MCP- und Browser-Verhalten. `release.json` wird erst geschrieben, nachdem Abnahme und Bereinigung erfolgreich waren. Ein abgelehnter Consumer kann die Abnahme gegen denselben Producer und dieselben Archiv-Bytes erneut versuchen; bei geänderten Eingaben oder beschädigten Archiven wird eine Wiederverwendung verweigert.

`--status` und die Veröffentlichung verifizieren das abgenommene Archivinventar, die kanonischen Producer- und Abnahmebelege, den Quell-Commit, das Rezept, die Richtlinie und das Abhängigkeits-Lockfile. Die Veröffentlichung wiederholt weder Builds noch Consumer-Prüfungen oder das Hashing des Runtime-Baums. Der Veröffentlichungsprozess kann eine andere Node-Version oder Umgebung verwenden als der protokollierte Producer. Eine fehlende Abnahme, eine unvollständige Bereinigung oder geänderte Nachweise blockieren die Veröffentlichung.

Die Runtime-Qualifizierung ist ein separater Vorgang:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Sie verifiziert die abgenommene Vorbereitung als ersten sauberen Build, führt einen zweiten unabhängigen Build durch und erfordert CI sowie native Übergänge/Rollbacks auf den konfigurierten Node-Versionen. Vergleich, CI und native Qualifizierung laufen parallel und bewahren jeweils eigene Phasen-Nachweise auf. Eine fehlgeschlagene oder nicht verfügbare Phase bleibt fehlgeschlagen oder nicht verfügbar; die npm-Abnahme ersetzt sie nicht. Verwaltete Runtime-Updates setzen diese Qualifizierung voraus. Eine vollständige Runtime-Qualifizierung ist keine Voraussetzung für die npm-Veröffentlichung.

Die Runtime-Abnahme deckt außerdem den Zulassungsvertrag der Zielinstallation ab:

1. Die Remote-Release-Zulassung verwendet das verifizierte Protokoll des residenten Owners sowie das exakte Node-Ziel, das diese Installation nutzen wird. Eine eingefrorene Anwendung besitzt ihr eigenes SDK; die Übereinstimmung mit dem Git-Commit des Owners ist kein Kompatibilitätsvertrag. Eine fehlende Identität, ein nicht unterstütztes Owner-Protokoll, ein unvollständiger Abschluss oder ein abweichendes Ziel müssen die Auslieferung verweigern. Siehe [Release-Zulassung](./releases.md).
2. Compiler- und Linter-Prüfungen decken den Produktionscode sowie alle Test-Fixtures ab. Die Server-Tests von Omnitron erben dessen strikte Backend-Optionen; Console-Tests verwenden dessen Browser-Konfiguration. Beide gehören zum regulären Workspace-Typecheck.
3. Die native Qualifizierung liefert eine mit dem Kandidaten-SDK gebaute Anwendung über den vorherigen Execution-Owner aus, verifiziert deren privaten Abhängigkeitsgraphen, verwendet die verifizierte Installation erneut und stellt die beibehaltene Anwendung wieder her. Eine übereinstimmende Controller-Version allein ist noch kein Beleg für Anwendungskompatibilität. Protokollieren Sie die CLI- und Console-Abnahme getrennt von isolierten Fixtures.

Verwenden Sie kein bestandenes Ergebnis eines früheren Commits als Nachweis für den ausgewählten Commit. Vorbereitung und Veröffentlichung aktivieren die Flotte nicht. Jede erforderliche Live-Pause benötigt zunächst einen expliziten Übergangs-, Verifizierungs- und Rollback-Plan.

Für einen Maintainer-SDK-Export führen Sie das Reproduzierbarkeits-Gate aus dem Quell-Repository aus:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Dieser eigenständige Befehl führt die reguläre eingefrorene Installation und den vollständigen Build in zwei unabhängigen Checkouts aus und vergleicht anschließend sowohl die versiegelte Runtime als auch jedes normalisierte Paketarchiv. Eine erfolgreiche Ausgabe enthält `runtime/`, `sdk/framework-manifest.json`, die SDK-Archive und `QUALIFICATION.json`. Behandeln Sie den Qualifizierungsbeleg als Abschlussmarkierung; ein unvollständiges Verzeichnis ist kein abgenommener Export. Ohne `--revision` ist `HEAD` der ausgewählte Commit.

Der [Maintainer-Release-Workflow](../community/contributing.md#release-process) verwendet die abgenommene Vorbereitung als ersten Reproduzierbarkeits-Build weiter, während der eigenständige Befehl beide von Grund auf neu erstellt. Exportieren Sie aus den verifizierten Archiven. Ein sauberer Git-Status macht ein bestehendes Build-Verzeichnis noch nicht kanonisch: Die Console-Veröffentlichung behält ältere gehashte Assets bei, damit geöffnete Tabs ihre Chunks weiterhin laden können. Diese ausgelieferten Generationen gehören nicht in ein neues SDK-Archiv. Ersetzen Sie versiegelte Vorbereitungsarchive nicht durch ein späteres Paket eines Arbeits-Checkouts.

## Invarianten {#invariants}

- Ein Projekt besitzt mehrere Umgebungen/Stacks; eine Allokation identifiziert ihr Projekt, ihren Stack, ihren Workload, ihre Revision und ihre Node-Inkarnation. Anzeigenamen und Netzwerkadressen begründen keine Eigentümerschaft.
- Kysera verwaltet Datenbank-Primitive und die Migrationsmechanik; Titan stellt wiederverwendbare Lebenszyklus-, Richtlinien-, Vertrags- und Integrationsfunktionen bereit; Omnitron verantwortet Infrastruktur-Intent und -Betrieb. Xec verwaltet Ausführung und SSH; Prism stellt wiederverwendbare Interaktion bereit.
- CLI, Console und Agenten nutzen dieselben Serververträge, Berechtigungen, dasselbe Operationsjournal und dieselben Diagnosegründe. Clients entscheiden niemals selbst, ob ein Vorgang sicher ist.
- Jede Mutation wird anhand der aktuellen Autorität und der exakten Ressourcen zugelassen. Ein Timeout bedeutet bis zum Abgleich ein unbekanntes Ergebnis – weder Erfolg noch Erlaubnis zur Wiederholung.
- Laufende Anwendungen, gepinnte Experimente, Daten und historische Nachweise überstehen Entwicklungs- und Backend-Upgrades. Der Austausch des Prozess-Owners erfordert einen geprüften Pausen- und Rollback-Plan. Quell-Builds verwenden isolierte Ausgaben.
- Optionale Funktionen bleiben unabhängig importierbar. Ein einfacher Daemon benötigt weder ein Agent-SDK noch einen Browser-Editor, ein Cloud-Konto oder einen Konsensdienst.

## Geordnete Auslieferungs-Gates {#ordered-delivery-gates}

| Gate | Implementierungs- und Architekturgrenze | Abnahmenachweis | Abhängig von |
| --- | --- | --- | --- |
| G00 — Baseline | Quellcode-Revisionen, aktive Artefakte, Owner, Anwendungs-PIDs/-Startzeiten, Datenbankschema, Replikationsbelege und die fixierte Experimentumgebung inventarisieren. Eine reproduzierbare isolierte Testumgebung sowie Fehler-Fixtures aufbauen. | Vorher-/Nachher-Inventar, unveränderliche Rollback-Artefakte, kein Austausch aktiver Abhängigkeiten während der Entwicklung. | — |
| G01 — Cluster-Autorität | Anonyme Wahlautorität entfernen; Maschinenidentität an zulässige Operationen binden. Flüchtige Leadership-Annahmen durch persistente Koordination, explizite Fehlersemantik und Fencing ersetzen. Unsichere Netzwerkveröffentlichung mit initial hinterlegten Administrator-Zugangsdaten ablehnen. Exakt festlegen, welche Datenbank- und Koordinationsverfügbarkeit der Cluster benötigt. | Tests für gefälschte Identität, Replay, veraltete Epoche, Neustart, parallele Controller, Netzwerkpartition, ausgefallene Datenbank und verzögerte Antworten. Bei ungesicherter Autorität werden weder Leadership noch Effekte zugelassen. | G00 |
| G02 — Stack-Lebenszyklus | Vom Node bestätigter Stopp mit exakter Projekt-/Stack-/Allocation-Zugehörigkeit, Serialisierung und persistenter Operationsidentität. Remote-Beobachtung und Infrastruktur bei Teilausfall erhalten. Wiederholungsversuche, verlorene Antworten, nicht erreichbare Nodes und Legacy-Deployment-Identitäten behandeln, ohne einen anderen Stack zu stoppen. | Multi-Node-Tests mit einem nicht erreichbaren Node, fehlgeschlagenem Stopp, veralteter Inkarnation, Controller-Neustart und wiederholter Anfrage. CLI und Console stimmen bei gestoppten, partiellen und unbekannten Ergebnissen überein. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` verantwortet die geprüfte, von `ssh2` abgeleitete Protokollimplementierung samt MIT-Attribution, Client-Verträgen, SFTP und Verbindungs-Leases. Xec Core adaptiert dieses Paket für die Befehlsausführung; Anwendungen fügen keinen weiteren SSH-Client und keine eigene Protokollrichtlinie hinzu. Upstream-Defekte und den eigenen Fork auditieren; Trust, Streaming, PTY/Resize, Forwarding, Abbruch und Deadlines verifizieren. Öffentliche Typen und das Protokoll müssen sich aus denselben Archiven installieren lassen und funktionieren. | Unabhängige OpenSSH-Interoperabilitäts-Fixtures; Passwort-/Key-/Agent-Authentifizierung; Host-Key-Abweichung; Unicode-/Binärtransfer; parallele Kanäle; Backpressure; unterbrochene Übertragung; Tunnel-Bereinigung; keine geleakten Prozesse, Deskriptoren oder Secrets. Prüfungen der Abhängigkeitsgrenzen unterscheiden direkte Importe von transitiven Lock-Einträgen. Relevante Upstream-Meldungen reproduzieren und Gegenmaßnahmen dokumentieren. | G00; G02 vor der Flottenaktivierung |
| G04 — Gemeinsame Zugriffsrichtlinie | Ressourcenbezogene Berechtigungen, benutzerdefinierte Rollen, explizites Deny, Delegations-Obergrenzen, Sitzungswiderruf und Kontosperrung in der gemeinsamen Policy-Schicht vervollständigen. Menschliche, Service- und Agent-Identitäten trennen; privilegierte Maschinen-Zugangsdaten dürfen nicht zu einer Benutzerdelegation werden. MFA/SSO als optionale Identitätsadapter mit getestetem Enrollment und Recovery gestalten. | Identische Allow/Deny-Matrix über HTTP, Netron, CLI und Console; projektübergreifende Isolation; Live-Widerruf; Tests auf Rechteausweitung und veraltete Sitzungen; Anwendungs-Integrationstests. | G01 |
| G05 — Release-Transaktion | Alle veröffentlichbaren Workspaces ermitteln; Exporte und Abhängigkeitsreihenfolge validieren. Dry-Run schreibgeschützt auslegen, Prerelease-Tags korrekt setzen, Git-Änderungen eingrenzen, Tag-Push exakt ausführen und partielle Veröffentlichungen fortsetzbar machen, ohne bereits veröffentlichte Versionen zu überschreiben. Fehlende Publish-Einstiegspunkte reparieren. | Sandbox-Registry und Git-Remotes für unterbrochene Veröffentlichung, bereits existierende Version, abweichenden Tag, Dirty Tree, erneuten Lauf und Prerelease; Paketinventar ohne Lücken. Die Veröffentlichung bleibt eine separate Operator-Aktion. | G00 |
| G06 — Registry-Integration | Verifizierte Xec-/Kysera-Artefakte freigeben, Registry-Versionen in Omnitron- und Anwendungs-Manifesten konsumieren sowie Sibling-Pfade und Vendor-Overrides zur Release-Zeit entfernen. Bewusste Entwicklungs-Workspaces als expliziten Modus erhalten. Migrationen über die Omnitron-Fassade zugänglich halten. | Sauberer Install/Build/Test aus Tarballs ohne verfügbare Sibling-Repositories; Manifeste und Lock-Dateien stimmen überein; Runtime-Closure- und Migrationsprüfungen für jede Anwendung. | G03, G04, G05 |
| G07 — Erforderliche Qualitäts-Gates | Lint-/Typfehler, veraltete Fixtures und Testbefehle beheben, die Fehlschläge verdecken. Lint, Compiler, aussagekräftige Unit-/Integrations-/Sicherheitstests, Paket-Exporte, Dokumentation und Clean-Install-Prüfungen in der CI verpflichtend machen. Service-Fixtures isolieren und den ursprünglichen Fehler beim Cleanup bewahren. | Rote Tests lassen die CI fehlschlagen; nicht verfügbare erforderliche Fixtures schlagen eindeutig fehl; unterstützte Node-/Plattform-Matrix läuft erfolgreich durch; Website-Build inklusive Link-/Inhaltsprüfungen erfolgreich. | G01–G06; für jedes spätere Gate erweitern |
| G08 — Persistente Diagnose | Log-/Metrik-/Audit-Bestätigungen, begrenzte Warteschlangen, Fehlersignalisierung und Abfragebudgets vervollständigen. Exakte Zeitstempel/Mehrzeilen-Grenzen, Deduplizierungsidentitäten und explizite historische Lücken bewahren. Fortsetzbare Cursor und einen Titan-Benachrichtigungsadapter mit persistenter Zustellung, Wiederholungen und Dead-Letter-Transparenz ergänzen. | Absturz-/Timeout-/Replay-/Lasttests, Abgleich von Quelle zu Datenbank, begrenztes Speicher-/Storage-Verhalten, identische Diagnosecodes in CLI und Console. Sensitive Effekte besitzen einen persistenten Audit-Nachweis oder werden abgelehnt. | G01, G02, G04 |
| G09 — Kanonische Topologie | Umgebungs-, Allocation-, Ressourcenbindungs- und Routenmodelle vervollständigen, einschließlich Docker/Bare-Metal/Multi-Node und isolierter projektübergreifender Service-Verträge. Bestehenden Topologie-Editor und Read-Model erweitern; keine parallele Projekt-Registry einführen. | Portierbare Round-Trip-Konfiguration; eindeutige Eigentümerschaft; Abhängigkeitskanten aus deklarierten und beobachteten Nachweisen; veraltete und fehlende Nachweise unterscheidbar; barrierefreier Editor bei schmalen und breiten Ansichten. | G02, G04, G08 |
| G10 — Persistente Operationen und Wiederherstellung | Einen einheitlichen persistierten Planungs-/Zulassungs-/Ausführungs-/Verifizierungs-Lebenszyklus für Deployment, Migration, Austausch und Skalierung wiederverwenden. Node-Inkarnations-Fencing, Kapazitätsreservierungen, Fehlerdomänen, Reserve-Pools, Readiness-Budgets und Kompensation ergänzen. Stateful-Wiederherstellung erfordert einen providerspezifischen Daten- und Fencing-Vertrag. | Controller-Absturz bei jedem Übergang; doppelte Zustellung; Node-Ausfall; erschöpfte Kapazität; veralteter Owner; sicherer zustandsloser Austausch; providerspezifische Stateful-Wiederherstellungs- und Rollback-Übungen. Kein blindes Replay und kein automatisches Daten-Failover. | G01, G02, G08, G09 |
| G11 — Xec-Automatisierung | Unveränderliche ausführbare Revisionen und Eingaben speichern, Validierung/Fortschritt/Ausgabe sichtbar machen und persistentes Scheduling/Webhook-Admission ergänzen. Neustartbare Arbeit von Effekten trennen, die einen Abgleich erfordern. Nicht vertrauenswürdige Ausführung nutzt eine echte Isolationsgrenze mit Ressourcen- und Secret-Budgets. | Parität zwischen CLI und Console; Zurückweisung manipulierter Artefakte; Abbruch-/Neustartverhalten; Trigger-Deduplizierung; Sandbox-Ausbruchsgrenzen; begrenzte Ausgabe und Ressourcenverbrauch. | G03, G04, G08, G10 |
| G12 — Agent-Adapter | Optionale Provider-SDK-Adapter verwenden dieselben delegierten Identitäten und geprüften Operationsverträge. Analyse von Logs, Metriken, Topologie und Alerts vor privilegierter Ausführung unterstützen. Abonnement-/API-Authentifizierung über unterstützte Provider-Verträge auflösen, ohne Administrator-Tokens zu erben. | Serverseitige Durchsetzung pro Tool, Ressource, Zeit und Budget; widerrufene Berechtigungen stoppen nachfolgende Effekte; Genehmigung exakt definierter Pläne; reproduzierbares Audit; kein beliebiger Terminal-Bypass. | G04, G08, G10, G11 |
| G13 — Dateien und Terminal | Dual-/Multi-Panel-Modell beibehalten und zugleich effiziente Netron-Transfer-Streams, fortsetzbare Node-zu-Node-Kopien, Konflikt-/Versionsprüfungen, begrenzte Vorschauen und sicheres Editieren ergänzen. SSH-Lebenszyklus-Feedback sowie explizit autorisierte Sitzungswiederherstellung und -wiederanbindung vervollständigen. | Kopieren/Editieren auf echten Nodes mit Berechtigungsänderungen, Abbruch, Reconnect, partiellem Transfer und gleichzeitiger Bearbeitung; Pfad-/Symlink-Escape-Tests; Sitzungseigentümerschaft und -ablauf; Prüfung der Tastaturbedienung und mobiler Bildschirmgrößen. | G03, G04, G08 |
| G14 — Produktkonsistenz der Console | Ein einheitliches Prism-Interaktionsmodell auf Navigation, Tabellen, Filter, Menüs, Dialoge, Logs, Topologie, Metriken, Dateien und SSH anwenden. Sofortige Bestätigung, Operationsfortschritt, Wiederholen/Abbrechen und handlungsleitende Fehlermeldungen teilen denselben Backend-Zustand. Tastaturbefehle eingrenzen, ohne den Fokus einzusperren; auffindbare Tastenkürzel bereitstellen. Initiale Bundles anhand von Capability-Grenzen reduzieren. | Browser-Flows für Administrator-/Operator-/Viewer-/benutzerdefinierte Scopes, reine Tastaturbedienung, Fokus-Wiederherstellung, Screenreader-Labels, schmale/breite Viewports, Reconnect sowie langsame/fehlschlagende Operationen; gemessene Bundle- und Rendering-Budgets. | G02, G04, G08–G13 |
| G15 — Koordinierte Abnahme | Versiegelte Kandidaten bauen, Migrationserweiterung und Rollback verifizieren, das Backend möglichst ohne Wechsel der Anwendungs-Owner aktivieren und anschließend Anwendungen sowie öffentliche Schnittstellen validieren. Vollständige Paket-/API-/Betriebsdokumentation und Release Notes mit exakt benannten verbleibenden Grenzen veröffentlichen. | Vollständige Clean-Install-Suite, Website-Build, Rollen-/SSH-/Datei-/Deploy-Prüfungen über echte CLI und Console, stabile App-Identitäten, Replikations- und Belegabgleich, geschützte Experiment-Artefakte unverändert. | G00–G14 |

G05 kann vorbereitet werden, solange keine aktiven Runtime-Änderungen anstehen. G07 wächst
mit jedem umgesetzten Gate und wird nicht auf das Ende verschoben. Der Fortschritt erfolgt
über kleine, prüfbare Commits. Paketversionen werden erst dann zu Release-Kandidaten, wenn
ihre Runtime, öffentlichen Typen und gepackten Artefakte dieselben Verträge erfüllen.
SDK-Kompatibilität erfordert außerdem ein Anwendungs-Upgrade und ein Rollback über denselben
residenten Owner, einschließlich einer Entwicklungsinstallation, deren Bootstrap-Pfad
unverändert bleibt. Erfassen Sie die Owner-Capability `applicationRuntimeResolution: 1`
getrennt von der Backend-Version. Ein Start mit neuem Owner oder Importe in einer frischen
Shell qualifizieren diesen Übergang nicht.

## Aktivierungs- und Rollback-Vertrag {#activation-and-rollback-contract}

Jedes Aktivierungsprotokoll benennt die aktuellen und Kandidaten-Digests, betroffene Prozesse,
Konfigurations-/Schemaänderungen, exakte Befehle, Readiness-Frist, Abnahme-Probes,
Rollback-Auslöser und Rollback-Befehle. Erstellen Sie vor der Umschaltung Backups und
verifizieren Sie das Rollback-Artefakt, bevor Sie eine Pause anfordern. Behandeln Sie eine
reine Backend-Übergabe nicht als Erlaubnis, einen Execution-Owner zu ersetzen oder
Anwendungen neu zu starten.

Kompatible additive Schemaänderungen bleiben bei einem Binary-Rollback bestehen; ein
destruktives Schema-Rollback erfordert eine gesonderte Entscheidung zur Datenwiederherstellung.
Verifizieren Sie die unterstützten alten und neuen Binaries gegen das erweiterte Schema.
Halten Sie bei Remote-Lebenszyklusänderungen Beobachtung und Wiederherstellung auch dann
verfügbar, wenn ein Node einen Effekt nicht bestätigen kann.

Das Release-Protokoll muss zwischen Fehlschlägen, dem Warten auf Domänen-Readiness und
nicht verfügbaren Nachweisen unterscheiden. Es darf keinen Erfolg allein anhand einer grünen
Prozessanzeige melden, keine Warnung durch Abschwächung ihres Schwellenwerts verbergen und
nicht darauf schließen, dass ein nicht erreichbarer Prozess gestoppt wurde. Bestehende
Experimentidentitäten und historische Lücken bleiben unverändert.

### Eine Änderungsgruppe ausrollen {#roll-out-a-group-of-changes}

Wählen Sie einen sauberen Quell-Commit für den Batch aus und warten Sie dessen CI-Lauf ab.
Bauen Sie für jedes Ziel-OS, jede Zielarchitektur und jede Node-Runtime. Erfassen Sie die
aktuelle Backend-, Prozess-Owner- und Console-Revision getrennt, zusammen mit
Anwendungsidentität und -gesundheitszustand. Eine Backend-Übergabe kann den Controller
aktualisieren, während der bestehende Owner die Anwendungen weiter ausführt.

Aktualisieren Sie zuerst einen Test-Node. Prüfen Sie vor dem Wechsel zum nächsten Node
authentifiziertes RPC, fortschreitende Replikationsbestätigungen, die Zustellung eines
frischen Log-Eintrags sowie den Gesundheitszustand der Anwendung im Vergleich zur Baseline.
Auf einem Controller, der die Console bereitstellt, verifizieren Sie zusätzlich die
veröffentlichte Asset-Version und testen die betroffene UI. Wenn eine neue Funktion einen
anderen Owner oder einen Neustart der Console erfordert, dokumentieren Sie betroffene
Prozesse, Abbruchkriterien, Rollback-Artefakt und Wiederherstellungsbudget, bevor Sie dieses
Wartungsfenster öffnen. Erfassen Sie die zuletzt akzeptierte Revision für jede Komponente
und jeden Node.

## Dokumentationsvertrag {#documentation-contract}

Aktualisieren Sie die Dokumentation der jeweils zuständigen Schicht zusammen mit dem Code: Xec für die Ausführung, Kysera für Datenbank-Primitive, Titan für wiederverwendbare Integrationen, Omnitron für den Betrieb und die Console sowie Anwendungs-Repositories für domänenspezifisches Verhalten. Geben Sie zuerst einen kurzen funktionierenden Pfad an, gefolgt von Konfiguration, Fehler-/Wiederherstellungssemantik, Berechtigungen und Beispielen. Die öffentliche Framework-Dokumentation verwendet generische Beispielprojekte; private Deployment-Details gehören in die Betreibernachweise außerhalb des Pakets.

Die detaillierte Architektur verbleibt in [Resiliente Control Plane](./resilient-control-plane.md).
Dieser Plan liefert die Auslieferungsreihenfolge und die Abnahmekriterien, keine konkurrierende Architektur.


## Aktuelle Implementierungsnachweise {#current-implementation-evidence}

Die CI vergleicht Release-Artefakte aus zwei unabhängigen Checkouts. Omnitron 0.4.48 verwendet die veröffentlichten Xec-`^0.13.11`-Verträge für die dauerhafte Inspektion und Beendigung von Ausführungsressourcen, die Erstellung beibehaltener Releases sowie die separate `@xec-sh/ssh`-API (wobei `scripts/ci/workspace-build.mjs` Turbo-Task-Graphen und Input-Hashes überprüft, Xec eigenständige Source-Maps in gepackten Release-Archiven validiert, die CI-Abdeckung für versiegelte Installationen `@omnitron-dev/omnitron/storage-bootstrap` sowie das Anbinden bei Lease-Verlust über `node test/runtime/storage-bootstrap.js dist` prüft und `titan-storage`-S3-Paginierungsprüfungen unvollständige Listings mit einem Status ungleich 200 oder nach unten begrenztem `StartAfter`/`Delimiter` vor der Kontingentabrechnung ablehnen).
Das committete Lockfile erfasst die aufgelösten Versionen und deren Integrität. Die Release-Vorbereitung prüft sowohl die Deklarationen als auch die installierten Versionen, bevor Versionen geändert oder Builds erstellt werden. Die Qualifizierung prüft die tatsächlichen Archive und den installierten Abhängigkeitsgraphen; die Quittung eines früheren Releases qualifiziert keinen geänderten Kandidaten. Der npm-Auslieferungspfad lautet:

1. Veröffentlichen und verifizieren Sie die Xec-Pakete, die diese Verträge bereitstellen.
2. Generieren Sie das echte Registry-Lockfile und verifizieren Sie eine eingefrorene Omnitron-Installation.
   In isolierten Tests verwendete Quell-Aliase erfüllen dieses Kriterium nicht.
3. Bereiten Sie den versiegelten Archiv-Batch von Omnitron vor und verifizieren Sie dessen exakte npm-Konsumenten.
   Veröffentlichen Sie erst, nachdem Abnahme, Bereinigung und die kanonischen Quittungen bestätigt wurden.
4. Qualifizieren Sie Dokumentations-Konsumenten gegen die veröffentlichten Lumen- und Prism-Versionen.

Bevor Sie eine verwaltete Runtime aktualisieren, schließen Sie unabhängig voneinander den Build-Vergleich, die CI sowie den nativen Übergang bzw. das Rollback auf den ausgewählten Node-Versionen ab. Verwenden Sie Nachweise nur über den verifizierten Input-Identity-Vertrag des Rezepts wieder und wenden Sie anschließend den geprüften Übergangs- und Rollback-Plan der Installation an. Die Qualifizierung kann parallel zur npm-Auslieferung laufen; die Veröffentlichung bescheinigt nicht, dass sie bestanden wurde.

Hierbei handelt es sich um Abhängigkeits- und Abnahmeanforderungen, nicht um eine Aussage darüber, dass ein ausgewählter Kandidat bereits veröffentlicht, für Runtime-Änderungen qualifiziert oder aktiv ist.

Führen Sie `pnpm audit --audit-level low` aus, um Runtime- und Entwicklungsabhängigkeiten zu prüfen, und `pnpm check:packages`, um jeden öffentlichen Export in den gepackten Archiven zu verifizieren. CI und Release-Vorbereitung installieren die tatsächlichen Archive zusätzlich in einen unabhängigen npm-Konsumenten und prüfen dessen Produktionsabhängigkeiten: Workspace-Overrides schützen einen veröffentlichten Konsumenten nicht. KB veröffentlicht seinen getesteten Extraktions-Abhängigkeitsbaum über standardmäßige gebündelte npm-Abhängigkeiten. Die Framework-Zulassung prüft Identität, Dateien und deklarierte Abhängigkeitskanten jedes enthaltenen Pakets, sowohl in der npm-Installation als auch nach der Materialisierung des portablen Anwendungsgraphen. Nicht deklarierte Bundles, veränderte Dateien, fehlende Abhängigkeiten und Archiv-Links führen weiterhin zur Ablehnung.
Jedes Ziel benötigt weiterhin eine eigene Runtime-Identität, einen Startnachweis und einen Rollout-Datensatz.

G09 und G14 umfassen eine Chromium-Prüfung der produktiven Topologie-Komponente und ihres Routing-Workers. Führen Sie `pnpm --filter @omnitron/console test:browser` nach der Installation von Playwright Chromium aus. Die Testumgebung prüft gemeinsam genutzte Dienste bei 320, 768 und 1440 CSS-Pixeln. Alle deklarierten Verbindungen müssen gerendert werden, die Grenzen von Panel und Inspector müssen passen und per Zeigegerät oder Tastatur geänderte Positionen müssen ein Neuladen überstehen. Vergleichen Sie auf einer laufenden Installation zudem die Anzahl der gerenderten Verbindungen mit dem Inventar und öffnen Sie eine Verbindung, um deren Nachweise einzusehen. Siehe die [Topologie-Steuerelemente](./console.md#topology).

Lesen Sie für die [Systemansicht](./console.md#system) auf jedem meldenden Node einen frischen Snapshot aus und vergleichen Sie dessen Hostnamen und Daemon-PID mit demselben Ziel, das über den Controller in CLI und Console ausgewählt wurde. Die CI prüft, dass eine Maschinenidentität ihren eigenen Host melden kann und die benutzerorientierte Methode nicht verwenden kann, um eine Anfrage an einen dritten Node weiterzuleiten.

Die HTTP-Abnahmetests des Daemons prüfen öffentliche Liveness und Readiness, Authentifizierungsfehler für die fünf detaillierten Health-RPCs sowie den Lesezugriff durch Menschen und Maschinen. Die Replikationstests verwenden einen echten TCP-Peer, der eine ungeschützte Outbox bereitstellt, und verifizieren, dass der Controller sie ablehnt. Für reine Maschinenbestätigungen und den administrativen Abgleich gibt es separate Tests. Die WAL-Wiederherstellungstests umfassen verlorene Bestätigungen, Teilantworten, Festplattenfehler und Kapazitätsverdrängung.

G05 nutzt die Release-Operationen von Xec für Workspace-Erkennung, Vorbereitung unveränderlicher Archive, Tag-Verifizierung und Registry-Abgleich. Die CI probt eine unterbrochene Veröffentlichung, eine Fortsetzung, einen widersprüchlichen Digest, einen RC-Kanal und ein nicht zugehöriges Tag gegen isolierte Git- und npm-Endpunkte. Siehe das [Release-Verfahren für Maintainer](../community/contributing.md#release-process).

G01 und G02 implementieren eine signierte Empfängerzulassung für verwaltete Stack-Stopps und die Wiederherstellung beibehaltener Anwendungs-Releases. PostgreSQL identifiziert den aktuellen Leader und SQLite speichert die höchste Epoche jedes Empfängers. Der Übernahmetest überträgt die Führung nach dem Anwendungsschritt und verifiziert, dass der frühere Controller keine Infrastruktur außer Betrieb nehmen kann, selbst nach Neuerstellung des Empfängers. Node-Protokollmethoden erfordern eine Maschinenidentität. Die Übertragung der Führung erfordert einen Administrator. CLI und Console zeigen den Node, die Epoche und das Quittungsergebnis an. Die Wiederherstellungsabnahme überträgt einen echten PostgreSQL-Lease zwischen aufeinanderfolgenden Anwendungsstarts und prüft, dass der alte Controller den nächsten Start nicht auslösen kann. Owner-Tests prüfen echte Prozesse und Release-Nachweise. Flottenaktivierung und Live-Ende-zu-Ende-Abnahme sind separate Kriterien. Frühere Zuweisungen erfordern explizite Eigentumsnachweise. Provisioning, Routing und zustandsbehaftete Wiederherstellung benötigen weiterhin vorgangsspezifisches Fencing.

Der Xec-0.13-Kandidat von G03 verlagert die Protokollimplementierung in `@xec-sh/ssh`. Es handelt sich um einen eigenen, von `ssh2` abgeleiteten Fork mit der ursprünglichen MIT-Namensnennung; es ist kein neu erfundenes SSH-Protokoll. Das Paket verantwortet Authentifizierung, Host-Verifizierung, Kanäle, SFTP, Forwarding und Verbindungs-Leases. Core verantwortet die Ausführungsanpassung und bildet entfernte Fehler auf seinen gemeinsamen Ergebnisvertrag ab. Direkte SSH-Anwendungen importieren das gemeinsam genutzte Paket; die Omnitron-Automatisierung nutzt den Adapter von Core und ihr Terminal-Treiber verwendet `SSHClient`.

Vertrauens- und Authentifizierungsrichtlinien sind Teil der Verbindungsidentität. Eine gepoolte Verbindung validiert das Vertrauen vor jeder neuen Ausleihe erneut; eine Vertrauensverweigerung verhindert neue Arbeit, ohne einen anderen aktiven Lease stillschweigend zu beenden. Die strikte Host-Überprüfung ist der Standard. Befehle, weitergeleitete Listener und Übertragungen behalten ihre eigenen Anfragelimits und Abbruchregeln. Nach dem Absenden eines Befehls kann ein Transportverlust dessen Ergebnis ungewiss lassen; ein Abbruch ist kein Beweis dafür, dass der entfernte Prozess gestoppt wurde, und berechtigt niemals zu einer automatischen Wiederholung. Aktive Tunnel behalten ihre Leases über Leerlauf- und Lebensdauerfristen hinweg bei. Die normale Bereinigung wird nach der Freigabe fortgesetzt, und Bereinigungsfehler bleiben für den Eigentümer beobachtbar.

Die Tests des Pakets mit unabhängigen Peers und installierten Artefakten decken fehlerhafte Pakete, Empfangsfenster-Überläufe, gepufferte Schreibvorgänge während des Kanalschlusses, verschachtelte ChaCha-Schreibvorgänge, SFTP-Antwort- und Schließungsbehandlung, Authentifizierung, Host-Key-Vertrauen sowie begrenzte Bereinigung ab. Der Erfolg von Quelltests dient als Nachweis für diese Quelleingaben; er begründet keine Abnahme zukünftiger npm-Archive. G03 und G06 erfordern dieselben Tests und öffentlichen Konsumenten-Importe gegen den ausgewählten Core/SSH-Paketabschluss, ohne dass ein benachbarter Quell-Alias einen fehlenden Vertrag bereitstellt. Erfassen Sie nach der Aktivierung die laufende Version und wiederholen Sie die Rollen-, Host-Key- und Sitzungsprüfungen über CLI und Console auf den Ziel-Nodes.
