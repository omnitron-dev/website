---
id: "de/omnitron/release-readiness"
slug: "/de/docs/omnitron/release-readiness"
title: "Release-Bereitschaft"
description: "Strukturierter Implementierungs- und Abnahmeplan für Control Plane, Ausführung, Sicherheit, Console und Paketintegrationen."
locale: "de"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "05c065ab86797f86"
---

# Release-Bereitschaft {#release-readiness}

Diese Seite definiert Implementierungs- und Abnahme-Gates. Sie ist kein Live-Release-Statusbericht.
Jedes Gate erfordert Code, adversarielle Tests, Dokumentation und eine paketierte
Verifizierung. Die Aktivierung einer Installation benötigt einen eigenen geprüften Nachweis. Erfassen Sie
**implementiert**, **verifiziert** und **aktiviert** getrennt: Ein bestandener Quellcode-Test belegt nicht, dass die laufende
Flotte einen Fix erhalten hat. Nutzen Sie für diese Entscheidungen den Qualifizierungsbeleg des Kandidaten sowie den Status der jeweiligen
Installation.

Der Umfang umfasst die bekannten Release-Blocker und die zuvor identifizierten
Produkteinschränkungen. Verschieben Sie keinen Punkt stillschweigend, indem Sie ihn in ein Roadmap-Feature umbenennen. Falls eine
externe Abhängigkeit die Fertigstellung verhindert, dokumentieren Sie die genaue Abhängigkeit und belassen Sie die
Funktion nicht verfügbar oder ausdrücklich eingeschränkt, bis ihre Abnahmekriterien erfüllt sind.

## Finale npm-Qualifizierung {#final-npm-qualification}

Frieren Sie einen Quell-Commit ein und bereiten Sie dessen exakten Archiv-Batch vor. Prüfen Sie die Belege mit `--status`. Behalten Sie `--finish` dem [autorisierten Publisher](../community/contributing.md#release-process) in der Omnitron-Registry vor.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Die Vorbereitung baut und packt einmalig und bewahrt die Archive anschließend auf, bevor
drei unabhängige npm-Consumer geprüft werden: die minimale Runtime, alle öffentlichen Pakete
zusammen und Lumen für sich allein. Jeder Consumer verifiziert die installierten Archiv-Identitäten und
führt ein Audit durch; der Lumen-Consumer prüft zudem SSR-, MCP- und Browser-Verhalten.
`release.json` wird erst geschrieben, nachdem Abnahme und Bereinigung erfolgreich waren. Ein abgewiesener
Consumer kann die Abnahme gegen denselben Producer und dieselben Archiv-Bytes erneut versuchen;
geänderte Eingaben oder beschädigte Archive verweigern die Wiederverwendung.

`--status` und die Veröffentlichung verifizieren den akzeptierten Archivbestand, die kanonischen
Producer- und Abnahmebelege, den Quell-Commit, das Rezept, die Policy und das Dependency-Lockfile.
Die Veröffentlichung wiederholt weder Builds noch Consumer-Prüfungen oder das Hashing des Runtime-Baums.
Der Veröffentlichungsprozess darf eine andere Node-Version oder Umgebung verwenden
als der protokollierte Producer. Eine fehlende Abnahme, eine unvollständige Bereinigung oder geänderte
Nachweise blockieren die Veröffentlichung.

Die Runtime-Qualifizierung ist ein separater Vorgang:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Sie verifiziert die akzeptierte Vorbereitung als ersten Clean Build, führt einen zweiten
unabhängigen Build durch und erfordert CI sowie native Transition/Rollback auf den konfigurierten
Node-Versionen. Vergleich, CI und native Qualifizierung laufen parallel und bewahren
ihre eigenen Stage-Nachweise auf. Eine fehlgeschlagene oder nicht verfügbare Stage bleibt fehlgeschlagen oder
nicht verfügbar; die npm-Abnahme ersetzt sie nicht. Verwaltete Runtime-Updates erfordern
diese Qualifizierung. Eine vollständige Runtime-Qualifizierung ist keine Voraussetzung für die npm-Veröffentlichung.

Die Runtime-Abnahme deckt auch den Zulassungsvertrag der Zielinstallation ab:

1. Die Remote-Release-Zulassung verwendet das verifizierte Protokoll des residenten Owners sowie das
   exakte Node-Ziel, das diese Installation einsetzen wird. Eine eingefrorene Anwendung besitzt ihr eigenes
   SDK; die Gleichheit mit dem Git-Commit des Owners ist kein Kompatibilitätsvertrag.
   Eine fehlende Identität, ein nicht unterstütztes Owner-Protokoll, eine unvollständige Closure oder ein
   abweichendes Ziel müssen die Auslieferung ablehnen. Siehe [Release-Zulassung](./releases.md).
2. Compiler- und Linter-Prüfungen decken den Produktionscode und alle Test-Fixtures ab.
   Die Server-Tests von Omnitron erben dessen strikte Backend-Optionen; Console-Tests verwenden
   ihre Browser-Konfiguration. Beide gehören zum regulären Workspace-Typecheck.
3. Die native Qualifizierung liefert eine mit dem Kandidaten-SDK gebaute Anwendung
   über den vorherigen Execution-Owner aus, verifiziert ihren privaten Abhängigkeitsgraphen,
   verwendet die verifizierte Installation weiter und stellt die beibehaltene Anwendung wieder her.
   Eine übereinstimmende Controller-Version allein ist kein Nachweis für die Anwendungskompatibilität.
   Erfassen Sie die Abnahme von CLI und Console getrennt von isolierten Fixtures.

Verwenden Sie ein bestandenes Ergebnis eines früheren Commits nicht erneut als Nachweis für den ausgewählten
Commit. Vorbereitung und Veröffentlichung aktivieren die Flotte nicht. Jede erforderliche Live-Pause
benötigt zunächst einen expliziten Transitions-, Verifizierungs- und Rollback-Plan.

Führen Sie für einen Maintainer-SDK-Export das Reproduzierbarkeits-Gate aus dem Quell-Repository heraus aus:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Dieser eigenständige Befehl führt das reguläre Frozen-Install und den vollständigen Build in
zwei unabhängigen Checkouts aus und vergleicht anschließend sowohl die versiegelte Runtime als auch jedes
normalisierte Paketarchiv. Eine erfolgreiche Ausgabe enthält `runtime/`,
`sdk/framework-manifest.json`, die SDK-Archive und `QUALIFICATION.json`. Betrachten Sie den
Qualifizierungsbeleg als Abschlussmarkierung; ein unvollständiges Verzeichnis ist kein
akzeptierter Export. Ohne `--revision` ist der ausgewählte Commit `HEAD`.

Der [Maintainer-Release-Workflow](../community/contributing.md#release-process)
verwendet die akzeptierte Vorbereitung als ersten Reproduzierbarkeits-Build weiter, während der
eigenständige Befehl beide von Grund auf neu erstellt. Exportieren Sie aus den verifizierten Archiven.
Ein sauberer Git-Status macht ein vorhandenes Build-Verzeichnis noch nicht kanonisch: Die
Console-Veröffentlichung behält ältere gehashte Assets bei, damit geöffnete Tabs weiterhin ihre
Chunks laden können. Diese ausgelieferten Generationen gehören nicht in ein neues SDK-Archiv. Ersetzen Sie
versiegelte Vorbereitungsarchive nicht durch ein späteres Packen eines Arbeits-Checkouts.

## Invarianten {#invariants}

- Ein Projekt besitzt mehrere Umgebungen/Stacks; eine Allokation identifiziert ihr
  Projekt, ihren Stack, ihre Workload, Revision und Node-Inkarnation. Anzeigenamen und Netzwerkadressen
  begründen keine Eigentümerschaft.
- Kysera verwaltet Datenbank-Primitive und die Migrationsmaschinerie; Titan stellt wiederverwendbare
  Lebenszyklen, Policies, Verträge und Integrationen bereit; Omnitron verantwortet Infrastruktur-Intent
  und Betrieb. Xec verantwortet Execution und SSH; Prism stellt wiederverwendbare Interaktion bereit.
- CLI, Console und Agenten nutzen dieselben Server-Verträge, Berechtigungen, das Operation-Journal
  und Diagnosegründe. Clients entscheiden niemals selbst, ob eine Operation sicher ist.
- Jede Mutation wird gegen die aktuelle Autorität und exakte Ressourcen zugelassen. Ein Timeout
  bedeutet bis zum Abgleich ein unbekanntes Ergebnis – weder Erfolg noch die Erlaubnis zur Wiederholung.
- Laufende Anwendungen, angepinnte Experimente, Daten und historische Nachweise überdauern
  Entwicklungs- und Backend-Upgrades. Der Austausch eines Prozess-Owners erfordert einen geprüften
  Pausen- und Rollback-Plan. Quellcode-Builds verwenden isolierte Ausgaben.
- Optionale Funktionen bleiben unabhängig importierbar. Ein einfacher Daemon benötigt weder
  ein Agent-SDK noch einen Browser-Editor, ein Cloud-Konto oder einen Konsensdienst.

## Geordnete Auslieferungs-Gates {#ordered-delivery-gates}

| Gate | Implementierungs- und Architekturgrenze | Abnahmenachweis | Hängt ab von |
| --- | --- | --- | --- |
| G00 — Baseline | Quellrevisionen, aktive Artefakte, Owner, Anwendungs-PIDs/Startzeiten, Datenbankschema, Replikationsquittungen und fixierte Experimentumgebung inventarisieren. Eine reproduzierbare isolierte Testumgebung und Fehler-Fixtures einrichten. | Vorher/Nachher-Inventar, unveränderliche Rollback-Artefakte, kein Live-Austausch von Abhängigkeiten während der Entwicklung. | — |
| G01 — Cluster-Autorität | Anonyme Wahl-Autorität entfernen; Maschinenidentität an zulässige Operationen binden. Flüchtige Leadership-Annahmen durch persistente Koordination, explizite Fehlersemantik und Fencing ersetzen. Unsichere Netzwerkveröffentlichung mit initial hinterlegten Administrator-Zugangsdaten ablehnen. Exakt angeben, welche Datenbank- und Koordinationsverfügbarkeit der Cluster benötigt. | Tests für gefälschte Identität, Replay, veraltete Epoche, Neustart, gleichzeitige Controller, Partitionierung, verlorene Datenbank und verzögerte Antworten. Bei unsicherer Autorität werden weder Leadership noch Effekte zugelassen. | G00 |
| G02 — Stack-Lebenszyklus | Vom Node bestätigtes Stoppen mit exakter Projekt-/Stack-/Allokations-Zuständigkeit, Serialisierung und persistenter Operationsidentität. Remote-Beobachtung und Infrastruktur bei Teilausfall erhalten. Wiederholungen, verlorene Antworten, nicht erreichbare Nodes und Legacy-Deployment-Identitäten behandeln, ohne einen anderen Stack zu stoppen. | Multi-Node-Tests mit einem nicht erreichbaren Node, Stopp-Fehlschlag, veralteter Inkarnation, Controller-Neustart und wiederholter Anfrage. CLI und Console stimmen bei gestoppten, teilweisen und unbekannten Ergebnissen überein. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` verantwortet die geprüfte, von `ssh2` abgeleitete Protokollimplementierung, deren MIT-Attribution, Client-Verträge, SFTP und Verbindungs-Leases. Xec Core adaptiert dieses Paket für die Befehlsausführung; Anwendungen fügen keinen weiteren SSH-Client und keine eigene Protokoll-Policy hinzu. Upstream-Defekte und den eigenen Fork auditieren; Trust, Streaming, PTY/Resize, Forwarding, Abbruch und Fristen verifizieren. Öffentliche Typen und das Protokoll müssen sich aus denselben Archiven installieren lassen und funktionieren. | Unabhängige OpenSSH-Interoperabilitäts-Fixtures; Passwort-/Schlüssel-/Agent-Authentifizierung; Host-Key-Abweichung; Unicode-/Binärübertragung; parallele Kanäle; Backpressure; unterbrochene Übertragung; Tunnel-Bereinigung; keine geleakten Prozesse, Deskriptoren oder Secrets. Abhängigkeitsgrenz-Prüfungen unterscheiden direkte Importe von transitiven Lock-Einträgen. Relevante Upstream-Meldungen reproduzieren und Gegenmaßnahmen dokumentieren. | G00; G02 vor Flottenaktivierung |
| G04 — Gemeinsame Zugriffsrichtlinie | Ressourcenbezogene Berechtigungen, benutzerdefinierte Rollen, explizite Verweigerung, Delegations-Obergrenzen, Sitzungswiderruf und Kontosperrung in der gemeinsamen Policy-Schicht vervollständigen. Menschliche, Service- und Agent-Identitäten trennen; privilegierte Maschinen-Zugangsdaten dürfen nicht zur Benutzerdelegation werden. MFA/SSO als optionale Identitäts-Adapter mit getesteter Registrierung und Wiederherstellung entwerfen. | Dieselbe Erlauben/Verweigern-Matrix über HTTP, Netron, CLI und Console; projektübergreifende Isolation; Live-Widerruf; Tests für Rechteausweitung und veraltete Sitzungen; Anwendungs-Integrationstests. | G01 |
| G05 — Release-Transaktion | Alle veröffentlichbaren Workspaces ermitteln; Exporte und Abhängigkeitsreihenfolge validieren. Dry-Run schreibgeschützt ausführen, Prerelease-Tags korrekt setzen, Git-Änderungen eingrenzen, Tag-Push exakt halten und Teilveröffentlichungen fortsetzbar machen, ohne bereits veröffentlichte Versionen zu überschreiben. Fehlende Publish-Einstiegspunkte reparieren. | Sandbox-Registry und Git-Remotes, die unterbrochene Veröffentlichung, vorhandene Version, abweichenden Tag, unsauberen Arbeitsbaum, erneuten Lauf und Prerelease abdecken; das Paket-Inventar weist keine Lücken auf. Die Veröffentlichung bleibt eine separate Operator-Aktion. | G00 |
| G06 — Registry-Integration | Verifizierte Xec-/Kysera-Artefakte veröffentlichen, Registry-Versionen in Omnitron- und Anwendungs-Manifesten nutzen und zur Release-Zeit Geschwisterpfade sowie Vendor-Overrides entfernen. Bewusste Entwicklungs-Workspaces als expliziten Modus erhalten. Migrationen über die Fassade von Omnitron zugänglich halten. | Saubere Installation, Build und Tests aus Tarballs bei nicht verfügbaren Geschwister-Repositories; Manifeste und Lock-Dateien stimmen überein; Runtime-Closure- und Migrationsprüfungen für jede Anwendung. | G03, G04, G05 |
| G07 — Erforderliche Qualitäts-Gates | Lint-/Typfehler, veraltete Fixtures und Testbefehle beheben, die Fehlschläge verdecken. Lint, Compiler, aussagekräftige Unit-/Integrations-/Sicherheitstests, Paket-Exporte, Dokumentation und Clean-Install-Prüfungen in der CI vorschreiben. Service-Fixtures isolieren und beim Aufräumen den ursprünglichen Fehler bewahren. | Rote Tests lassen die CI fehlschlagen; nicht verfügbare erforderliche Fixtures schlagen eindeutig fehl; die unterstützte Node-/Plattform-Matrix läuft durch; die Website wird mit Link- und Inhaltsprüfungen gebaut. | G01–G06; für jedes spätere Gate erweitern |
| G08 — Persistente Diagnostik | Log-/Metrik-/Audit-Bestätigungen, begrenzte Warteschlangen, Fehlersignalisierung und Abfragebudgets vervollständigen. Exakte Zeitstempel/Mehrzeilen-Grenzen, Deduplizierungsidentitäten und explizite historische Lücken bewahren. Fortsetzbare Cursor und einen Titan-Benachrichtigungsadapter mit persistenter Zustellung, Wiederholungen und Dead-Letter-Sichtbarkeit hinzufügen. | Absturz-/Timeout-/Replay-/Lasttests, Abgleich von Quelle zu Datenbank, begrenztes Speicher- und Storage-Verhalten, identische Diagnosecodes in CLI und Console. Sensitive Effekte verfügen über einen persistenten Audit-Nachweis oder werden abgelehnt. | G01, G02, G04 |
| G09 — Kanonische Topologie | Umgebungs-, Allokations-, Ressourcenbindungs- und Routenmodelle vervollständigen, einschließlich Docker/Bare-Metal/Multi-Node und isolierter projektübergreifender Service-Verträge. Den bestehenden Topologie-Editor und das Lesemodell erweitern; keine parallele Projekt-Registry einführen. | Round-Trip-fähige portable Konfiguration; eindeutige Zuständigkeit; Abhängigkeitskanten aus deklarierten und beobachteten Nachweisen; veraltete und fehlende Nachweise unterschieden; barrierefreier Editor bei schmalen und breiten Ansichtsgrößen. | G02, G04, G08 |
| G10 — Persistente Operationen und Wiederherstellung | Einen einzigen persistierten Lebenszyklus aus Plan, Zulassung, Ausführung und Verifizierung für Deployment, Migration, Ersetzung und Skalierung wiederverwenden. Node-Inkarnations-Fencing, Kapazitätsreservierungen, Fehlerdomänen, Reserve-Pools, Bereitschaftsbudgets und Kompensation hinzufügen. Zustandsbehaftete Wiederherstellung erfordert einen anbieterspezifischen Daten- und Fencing-Vertrag. | Controller-Absturz bei jedem Übergang; doppelte Zustellung; Node-Ausfall; erschöpfte Kapazität; veralteter Owner; sichere zustandslose Ersetzung; anbieterspezifische zustandsbehaftete Wiederherstellungs- und Rollback-Übungen. Kein blindes Replay und kein automatisches Daten-Failover. | G01, G02, G08, G09 |
| G11 — Xec-Automatisierung | Unveränderliche ausführbare Revisionen und Eingaben speichern, Validierung/Fortschritt/Ausgabe sichtbar machen sowie persistente Zeitplanung und Webhook-Zulassung hinzufügen. Neustartbare Arbeit von Effekten trennen, die eine Abstimmung erfordern. Nicht vertrauenswürdige Ausführung nutzt eine echte Isolationsgrenze mit Ressourcen- und Secret-Budgets. | Parität zwischen CLI und Console; Ablehnung manipulierter Artefakte; Abbruch-/Neustartverhalten; Trigger-Deduplizierung; Grenzen gegen Sandbox-Ausbruch; begrenzte Ausgabe und begrenzter Ressourcenverbrauch. | G03, G04, G08, G10 |
| G12 — Agent-Adapter | Optionale Anbieter-SDK-Adapter nutzen dieselben delegierten Identitäten und geprüften Operationsverträge. Die Analyse von Logs, Metriken, Topologie und Alarmen vor einer privilegierten Ausführung unterstützen. Abonnement-/API-Authentifizierung über unterstützte Anbieterverträge auflösen, ohne Administrator-Tokens zu erben. | Serverseitige Durchsetzung pro Tool, Ressource, Zeit und Budget; widerrufene Berechtigungen stoppen nachfolgende Effekte; Freigabe exakter Pläne; reproduzierbares Audit; keine beliebige Terminal-Umgehung. | G04, G08, G10, G11 |
| G13 — Dateien und Terminal | Das Dual-/Multi-Panel-Modell bewahren und zugleich effiziente Netron-Transfer-Streams, fortsetzbare Node-zu-Node-Kopien, Konflikt-/Versionsprüfungen, begrenzte Vorschauen und sicheres Bearbeiten hinzufügen. Vollständiges SSH-Lebenszyklus-Feedback sowie explizit autorisierte Sitzungswiederherstellung und Wiederanbindung bereitstellen. | Kopieren/Bearbeiten auf echten Nodes mit Berechtigungsänderungen, Abbruch, Wiederverbindung, Teilübertragung und gleichzeitiger Bearbeitung; Pfad-/Symlink-Ausbruchstests; Sitzungseigentum und -ablauf; Überprüfung per Tastatur und auf Mobilgrößen. | G03, G04, G08 |
| G14 — Produktkonsistenz der Console | Ein einziges Prism-Interaktionsmodell auf Navigation, Tabellen, Filter, Menüs, Dialoge, Logs, Topologie, Metriken, Dateien und SSH anwenden. Sofortige Bestätigung, Operationsfortschritt, Wiederholung/Abbruch und handlungsleitende Fehlermeldungen teilen denselben Backend-Zustand. Tastaturbefehle eingrenzen, ohne den Fokus einzusperren; auffindbare Tastenkürzel bereitstellen. Initiale Bundles entlang von Funktionsgrenzen reduzieren. | Browser-Abläufe für Administrator-/Operator-/Viewer-/benutzerdefinierten Scope, reine Tastaturnutzung, Fokus-Wiederherstellung, Screenreader-Beschriftungen, schmale/breite Viewports, Wiederverbindung sowie langsame/fehlschlagende Operationen; gemessene Bundle- und Rendering-Budgets. | G02, G04, G08–G13 |
| G15 — Koordinierte Abnahme | Versiegelte Kandidaten bauen, Migrationserweiterung und Rollback verifizieren, das Backend nach Möglichkeit ohne Wechsel der Anwendungs-Owner aktivieren und anschließend Anwendungen sowie öffentliche Schnittstellen validieren. Vollständige Paket-/API-/Betriebsdokumentation und Release Notes mit exakt benannten verbleibenden Grenzen veröffentlichen. | Vollständige Clean-Install-Suite, Website-Build, Rollen-/SSH-/Datei-/Deploy-Prüfungen über echte CLI und Console, stabile App-Identitäten, Replikations- und Quittungsabgleich, geschützte Experiment-Artefakte unverändert. | G00–G14 |

G05 kann vorbereitet werden, solange keine aktiven Runtime-Änderungen anstehen. G07 wächst mit jedem implementierten Gate mit und wird nicht bis zum Schluss aufgeschoben. Der Fortschritt erfolgt über kleine, prüfbare Commits. Paketversionen werden erst dann zu Release-Kandidaten, wenn ihre Runtime, ihre öffentlichen Typen und ihre gepackten Artefakte dieselben Verträge bestehen. SDK-Kompatibilität erfordert außerdem ein Anwendungs-Upgrade und ein Rollback über denselben residenten Owner, einschließlich einer Entwicklungsinstallation, deren Bootstrap-Pfad unverändert bleibt. Erfassen Sie die Owner-Fähigkeit `applicationRuntimeResolution: 1` getrennt von der Backend-Version. Ein Start mit neuem Owner und Importe in einer frischen Shell qualifizieren diesen Übergang nicht.

## Aktivierungs- und Rollback-Vertrag {#activation-and-rollback-contract}

Jeder Aktivierungsdatensatz nennt den aktuellen Digest und den Kandidaten-Digest, betroffene Prozesse, Konfigurations-/Schemaänderungen, exakte Befehle, Bereitschaftsfrist, Abnahmeprüfungen, Rollback-Auslöser und Rollback-Befehle. Erstellen Sie vor dem Wechsel Backups und verifizieren Sie das Rollback-Artefakt, bevor Sie eine Pause anfordern. Betrachten Sie eine reine Backend-Übergabe nicht als Erlaubnis, einen Execution-Owner auszutauschen oder Anwendungen neu zu starten.

Kompatible additive Schemaänderungen bleiben bei einem Binär-Rollback erhalten; ein destruktives Schema-Rollback erfordert eine gesonderte Entscheidung zur Datenwiederherstellung. Verifizieren Sie die unterstützten alten und neuen Binärdateien gegen das erweiterte Schema. Halten Sie bei Remote-Lebenszyklusänderungen Beobachtung und Wiederherstellung verfügbar, selbst wenn ein Node einen Effekt nicht bestätigen kann.

Der Release-Datensatz muss zwischen Fehlern, dem Warten auf Domänenbereitschaft und nicht verfügbaren Nachweisen unterscheiden. Er darf keinen Erfolg anhand einer grünen Prozessanzeige erklären, keine Warnung durch Abschwächen ihres Schwellenwerts verbergen und nicht daraus schließen, dass ein nicht erreichbarer Prozess gestoppt wurde. Bestehende Experimentidentitäten und historische Lücken bleiben unverändert erhalten.

### Eine Änderungsgruppe ausrollen {#roll-out-a-group-of-changes}

Wählen Sie einen sauberen Quell-Commit für den Batch aus und warten Sie dessen CI-Lauf ab. Bauen Sie für jedes Zielbetriebssystem, jede Architektur und jede Node-Runtime. Erfassen Sie die aktuelle Backend-, Prozess-Owner- und Console-Revision getrennt voneinander zusammen mit Anwendungsidentität und Zustand. Eine Backend-Übergabe kann den Controller voranbringen, während der bestehende Owner die Anwendungen weiter ausführt.

Aktualisieren Sie zuerst einen Test-Node. Prüfen Sie vor dem Wechsel zum nächsten Node authentifiziertes RPC, fortschreitende Replikationsbestätigungen, die Zustellung eines frischen Log-Eintrags sowie den Anwendungszustand gegenüber der Baseline. Verifizieren Sie auf einem Controller, der die Console bereitstellt, außerdem die veröffentlichte Asset-Version und testen Sie die betroffene UI. Wenn eine neue Funktion einen anderen Owner oder einen Console-Neustart erfordert, dokumentieren Sie die betroffenen Prozesse, Abbruchkriterien, das Rollback-Artefakt und das Wiederherstellungsbudget, bevor Sie dieses Wartungsfenster öffnen. Erfassen Sie die zuletzt akzeptierte Revision für jede Komponente und jeden Node.

## Dokumentationsvertrag {#documentation-contract}

Aktualisieren Sie die Dokumentation der jeweils zuständigen Ebene zusammen mit dem Code: Xec für die Ausführung, Kysera für Datenbank-Primitive, Titan für wiederverwendbare Integration, Omnitron für den Betrieb und die Console sowie Anwendungs-Repositories für domänenspezifisches Verhalten. Stellen Sie zunächst einen kurzen funktionsfähigen Pfad bereit, gefolgt von Konfiguration, Fehler-/Wiederherstellungssemantik, Berechtigungen und Beispielen. Die öffentliche Framework-Dokumentation verwendet generische Beispielprojekte; private Deployment-Details gehören in die Betreibernachweise außerhalb des Pakets.

Die detaillierte Architektur verbleibt in [Resiliente Control Plane](./resilient-control-plane.md). Dieser Plan liefert die Auslieferungsreihenfolge und Abnahmekriterien, keine konkurrierende Architektur.


## Aktuelle Implementierungsnachweise {#current-implementation-evidence}

Die CI vergleicht Release-Artefakte aus zwei unabhängigen Checkouts. Omnitron 0.4.47 verwendet die veröffentlichten Xec-`^0.13.11`-Verträge für die Inspektion und Beendigung dauerhafter Ausführungsressourcen, die Erstellung aufbewahrter Releases und die separate `@xec-sh/ssh`-API (wobei `scripts/ci/workspace-build.mjs` Turbo-Task-Graphen und Input-Hashes überprüft und Xec eigenständige Source Maps innerhalb gepackter Release-Archive validiert). Das eingecheckte Lockfile protokolliert aufgelöste Versionen und Integrität. Die Release-Vorbereitung prüft vor dem Ändern von Versionen oder dem Build sowohl Deklarationen als auch installierte Versionen. Die Qualifizierung prüft die tatsächlichen Archive und den installierten Abhängigkeitsgraphen; ein Beleg eines früheren Releases qualifiziert keinen geänderten Kandidaten. Der npm-Auslieferungspfad lautet:

1. Veröffentlichen und verifizieren Sie die Xec-Pakete, die diese Verträge bereitstellen.
2. Generieren Sie das echte Registry-Lockfile und verifizieren Sie eine eingefrorene Omnitron-Installation.
   In isolierten Tests verwendete Quell-Aliase erfüllen dieses Kriterium nicht.
3. Bereiten Sie den versiegelten Archiv-Batch von Omnitron vor und verifizieren Sie dessen exakte npm-Consumer.
   Veröffentlichen Sie erst, nachdem Abnahme, Bereinigung und die kanonischen Belege bestätigt wurden.
4. Qualifizieren Sie Dokumentations-Consumer gegen die veröffentlichten Lumen- und Prism-Versionen.

Führen Sie vor der Aktualisierung einer verwalteten Runtime den unabhängigen Build-Vergleich, die CI sowie den nativen Übergang/das Rollback auf den ausgewählten Node-Versionen separat durch. Verwenden Sie Nachweise nur über den verifizierten Input-Identitätsvertrag des Rezepts wieder und wenden Sie anschließend den geprüften Übergangs- und Rollback-Plan der Installation an. Die Qualifizierung kann parallel zur npm-Auslieferung laufen; eine Veröffentlichung bescheinigt nicht, dass sie bestanden wurde.

Dies sind Abhängigkeits- und Abnahmeanforderungen, keine Live-Aussage darüber, dass ein ausgewählter Kandidat veröffentlicht, für Runtime-Änderungen qualifiziert oder aktiv ist.

Führen Sie `pnpm audit --audit-level low` aus, um Runtime- und Entwicklungsabhängigkeiten zu prüfen, sowie `pnpm check:packages`, um jeden öffentlichen Export innerhalb der gepackten Archive zu verifizieren. Die CI und die Release-Vorbereitung installieren die tatsächlichen Archive zusätzlich in einen unabhängigen npm-Consumer und prüfen dessen Produktionsabhängigkeiten: Workspace-Overrides schützen keinen veröffentlichten Consumer. KB veröffentlicht seinen getesteten Extraktions-Abhängigkeitsbaum über standardmäßige gebündelte npm-Abhängigkeiten. Die Framework-Zulassung prüft Identität, Dateien und deklarierte Abhängigkeitskanten jedes enthaltenen Pakets, sowohl in der npm-Installation als auch nach der Materialisierung des portablen Anwendungsgraphen. Nicht deklarierte Bundles, veränderte Dateien, fehlende Abhängigkeiten und Archiv-Links führen weiterhin zur Ablehnung. Jedes Ziel benötigt weiterhin eine eigene Runtime-Identität, eigene Startnachweise und ein eigenes Rollout-Protokoll.

G09 und G14 umfassen eine Chromium-Prüfung der Produktions-Topologiekomponente und ihres Routing-Workers. Führen Sie nach der Installation von Playwright Chromium `pnpm --filter @omnitron/console test:browser` aus. Die Testumgebung prüft gemeinsam genutzte Dienste bei 320, 768 und 1440 CSS-Pixeln. Alle deklarierten Verknüpfungen müssen gerendert werden, die Grenzen von Panel und Inspector müssen passen, und per Zeigegerät oder Tastatur geänderte Positionen müssen ein Neuladen überstehen. Vergleichen Sie auf einer laufenden Installation außerdem die Anzahl der gerenderten Verknüpfungen mit dem Inventar und öffnen Sie eine Verbindung, um deren Nachweise zu prüfen. Siehe [Topologie-Steuerelemente](./console.md#topology).

Lesen Sie für die [Systemansicht](./console.md#system) auf jedem meldenden Node einen aktuellen Snapshot aus und vergleichen Sie anschließend dessen Hostnamen und Daemon-PID mit demselben Ziel, das über den Controller in CLI und Console ausgewählt wurde. Die CI prüft, dass eine Maschinenidentität ihren eigenen Host melden kann und die benutzerseitige Methode nicht verwenden kann, um eine Anfrage an einen dritten Node weiterzuleiten.

Die HTTP-Abnahmetests des Daemons prüfen öffentliche Liveness und Readiness, Authentifizierungsfehler für die fünf detaillierten Health-RPCs sowie menschlichen und maschinellen Lesezugriff. Die Replikationstests verwenden einen echten TCP-Peer, der eine ungeschützte Outbox bereitstellt, und verifizieren, dass der Controller diese ablehnt. Rein maschinelle Bestätigungen und administrativer Abgleich verfügen über separate Tests. WAL-Wiederherstellungstests umfassen verlorene Bestätigungen, Teilantworten, Datenträgerfehler und Kapazitätsverdrängung.

G05 verwendet die Release-Operationen von Xec für Workspace-Erkennung, unveränderliche Archivvorbereitung, Tag-Verifizierung und Registry-Abgleich. Die CI probt eine unterbrochene Veröffentlichung, eine Fortsetzung, einen widersprüchlichen Digest, einen RC-Kanal und ein nicht zugehöriges Tag gegen isolierte Git- und npm-Endpunkte. Siehe [Release-Verfahren für Maintainer](../community/contributing.md#release-process).

G01 und G02 implementieren eine signierte Empfängerzulassung für verwaltete Stack-Stopps und die Wiederherstellung aufbewahrter Anwendungs-Releases. PostgreSQL identifiziert den aktuellen Leader und SQLite speichert die höchste Epoche jedes Empfängers. Der Übernahmetest überträgt die Führung nach dem Anwendungsschritt und verifiziert, dass der frühere Controller keine Infrastruktur außer Betrieb nehmen kann, selbst nach Neuerstellung des Empfängers. Node-Protokollmethoden erfordern eine Maschinenidentität. Die Übertragung der Führung erfordert eine Administratorrolle. CLI und Console zeigen Node, Epoche und Belegergebnis an. Die Wiederherstellungsabnahme überträgt ein echtes PostgreSQL-Lease zwischen aufeinanderfolgenden Anwendungsstarts und prüft, dass der alte Controller den nächsten Start nicht auslösen kann. Owner-Tests prüfen echte Prozesse und Release-Nachweise. Flottenaktivierung und Live-End-to-End-Abnahme sind separate Kriterien. Frühere Zuweisungen erfordern ausdrückliche Eigentumsnachweise. Provisionierung, Routing und zustandsbehaftete Wiederherstellung benötigen weiterhin operationsspezifisches Fencing.

Der Xec-0.13-Kandidat von G03 verlagert die Protokollimplementierung in `@xec-sh/ssh`. Es handelt sich um einen eigenen, von `ssh2` abgeleiteten Fork mit der ursprünglichen MIT-Namensnennung; es ist kein neu erfundenes SSH-Protokoll. Das Paket ist zuständig für Authentifizierung, Host-Verifizierung, Kanäle, SFTP, Weiterleitung und Verbindungs-Leases. Core ist zuständig für die Ausführungsadaption und bildet Remote-Fehler auf seinen gemeinsamen Ergebnisvertrag ab. Direkte SSH-Anwendungen importieren das gemeinsam genutzte Paket; die Omnitron-Automatisierung verwendet den Adapter von Core und ihr Terminal-Treiber nutzt `SSHClient`.

Vertrauens- und Authentifizierungsrichtlinien sind Bestandteil der Verbindungsidentität. Eine Verbindung aus dem Pool validiert das Vertrauen vor jeder neuen Ausleihe erneut; eine Vertrauensablehnung verhindert neue Arbeit, ohne ein anderes aktives Lease stillschweigend zu beenden. Strikte Host-Prüfung ist die Standardeinstellung. Befehle, weitergeleitete Listener und Übertragungen behalten ihre eigenen Anfragelimits und Abbruchmechanismen bei. Nachdem ein Befehl abgesendet wurde, kann ein Transportverlust das Ergebnis unbekannt lassen; ein Abbruch ist kein Beweis dafür, dass der Remote-Prozess gestoppt wurde, und berechtigt niemals zu einer automatischen Wiederholung. Aktive Tunnel behalten ihre Leases über Leerlauf- und Lebensdauerfristen hinweg. Die reguläre Bereinigung wird nach der Freigabe fortgesetzt, und Bereinigungsfehler bleiben für den Eigentümer sichtbar.

Die Tests des Pakets mit unabhängigen Peers und installierten Artefakten decken fehlerhafte Pakete, Receive-Window-Überläufe, gepufferte Schreibvorgänge während der Kanalschließung, verschachtelte ChaCha-Schreibvorgänge, SFTP-Antwort- und Schließungsbehandlung, Authentifizierung, Host-Key-Vertrauen und begrenzte Bereinigung ab. Der Erfolg von Quelltests ist ein Nachweis für diese Quelleingaben; er begründet keine Abnahme der zukünftigen npm-Archive. G03 und G06 erfordern dieselben Tests und öffentlichen Consumer-Imports gegen die ausgewählte Core/SSH-Paket-Closure, ohne dass ein benachbarter Quell-Alias einen fehlenden Vertrag bereitstellt. Erfassen Sie nach der Aktivierung die laufende Version und wiederholen Sie Rollen-, Host-Key- und Sitzungsprüfungen über CLI und Console auf den Ziel-Nodes.
