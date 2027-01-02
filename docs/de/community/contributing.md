---
sidebar_position: 1
id: "de/community/contributing"
slug: "/de/docs/community/contributing"
title: "Mitwirken"
description: "Richten Sie das Quellcode- oder Dokumentations-Repository ein und verifizieren Sie eine gezielte Änderung."
locale: "de"
canonicalId: "community/contributing"
canonicalSha256: "6a72f5993480029a"
---

# Mitwirken {#contributing}

Omnitron pflegt zwei öffentliche Repositories:

| Repository | Inhalt |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, Pakete, Supervisor, CLI und Web-Console |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Diese Dokumentationswebsite |

Jedes Repository verfügt über ein eigenes Paketmanifest und ein eigenes Lockfile.
Wählen Sie deren Speicherorte unabhängig voneinander. Quellcode-Prüfungen für die
Dokumentation nehmen den Pfad zu einem separat bezogenen Omni-Checkout als explizites
Argument entgegen; die Website ermittelt ihn nicht automatisch aus einem übergeordneten
Verzeichnis. Ersetzen Sie die nachstehenden absoluten Beispielpfade durch Ihre eigenen Pfade.

## An der Runtime arbeiten {#work-on-the-runtime}

Verwenden Sie die [Runtime-Anforderungen](../getting-started/installation.md#prerequisites) für die Pakete, die Sie bauen, sowie die im Workspace-`package.json` deklarierte pnpm-Version.
Docker wird für Tests benötigt, die externe Dienste nutzen. [Prüfen Sie den Paketzugang](../getting-started/package-registry.md#access) vor der Installation. Das Projekt leitet Plattformpakete und Drittanbieter-Abhängigkeiten über die Omnitron-Registry. Normale Installationen erfordern kein Konto.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Führen Sie die relevanten Paketprüfungen vor umfassenden Workspace-Prüfungen aus:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitrons `pnpm -F @omnitron-dev/omnitron typecheck` prüft die Node.js-Implementierung
und jeden Server-Test. `typecheck:tests` führt die letztgenannte Prüfung eigenständig
aus. Server-Fixtures behalten die strengen Einstellungen des Backends bei, mit der
von Vitest verwendeten Modulauflösung. `pnpm -F @omnitron/console typecheck` prüft
die Browser-Implementierung und alle Console-Tests gegen dieselben Prism- und
Browser-Verträge. Diese Befehle laufen im CI-Typecheck-Job des Workspaces.
Ein Test, der erfolgreich ausgeführt wird, muss auch seine aktuellen öffentlichen Typen
erfüllen; verbergen Sie veraltete Fixture-Felder oder fehlende Nachweise nicht hinter Casts.

Übergeben Sie Testpfade direkt an pnpm-Skripte, zum Beispiel:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Das Root-Skript `pnpm test` führt die Workspace-Suite aus. `pnpm test:ci` startet ein
dediziertes Compose-Projekt, führt diese Suite aus und entfernt seine Testressourcen
bei Erfolg oder Fehlschlag. CI führt zusätzlich zu fokussierten Release- und Sicherheits-Gates
die vollständige Suite aus; ein bestandenes fokussiertes Gate ersetzt keinen vollständigen Durchlauf.
Für wiederholte lokale Tests verwenden Sie stattdessen `pnpm test:up` und `pnpm test:down`.
Redis-gestützte Suites nutzen auch in CI eine echte Testinfrastruktur. `USE_MOCK_REDIS=true`
ist ein expliziter reiner Unit-Modus; ein nicht erreichbares Redis wählt ihn nicht stillschweigend aus.
Lesen Sie [Tests](../testing/index.md) für die Unterscheidung zwischen Unit-, Integrations-
und Cross-Runtime-Tests.

## Abhängigkeiten gemeinsam aktualisieren {#update-dependencies-together}

Aktualisieren Sie Manifeste und das Lockfile in einem isolierten Checkout, bauen und testen Sie
anschließend, bevor Sie ein laufendes Deployment ändern. Verwenden Sie die in `package.json`
festgepinnte Paketmanager-Version; ein älteres pnpm kann nicht jedes von pnpm 12 erzeugte
Lockfile lesen. Der Workspace hält Auflösungsregeln, Patches und explizite
Lifecycle-Skript-Berechtigungen in `pnpm-workspace.yaml` vor.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Überprüfen Sie Major-Version-Migrationen und Peer-Ranges. Ein transitiver Security-Override
über eine Major-Version hinweg erfordert Kompatibilitätsprüfungen für die tatsächlich
konsumierende API; die alleinige Änderung der Auflösung begründet noch keine Kompatibilität.
Behalten Sie Supply-Chain-Prüfungen des Paketmanagers bei und prüfen Sie versionsspezifische
Ausnahmen. Führen Sie Prüfungen für die betroffenen Runtime-, Browser- und CLI-Pfade aus.

Der Workspace nutzt das in `pnpm-workspace.yaml` deklarierte Hoisted-pnpm-Layout
(mit Fixierung auf pnpm `12.31.0` in `package.json`, sowie Root-`workspaces` und `overrides`
für optionale Bun-Kompatibilität).
Er aktiviert Standard-`bundledDependencies`-Archive für die KB-Extraktions-Toolchain:
`ts-morph` und sein Abhängigkeitsbaum werden aus dem getesteten Lockfile gepackt. Dies hält
die korrigierte glob-Implementierung im veröffentlichten Paket. Konsumenten wählen ihr
eigenes Installationslayout und benötigen Omnitrons Workspace-Overrides nicht. Installieren Sie
bei Änderungen am Workspace-Layout mit `pnpm install --frozen-lockfile` neu; eine lokale
Paketmanager-Konfiguration darf das getrackte Layout nicht überschreiben.

Der Workspace installiert den nativen TypeScript-7-Compiler als `@typescript/native`
und die aktuelle kompatible Compiler-API als `typescript` über den npm-Alias
`@typescript/typescript6`. `tsc` verwendet den nativen Compiler; ESLint und
API-basiertes Tooling verwenden das Kompatibilitätspaket. Beide sind Entwicklungswerkzeuge
und keine Runtime-Anforderungen für Anwendungen.

`pnpm check:packages` packt jeden öffentlichen Workspace und verifiziert, dass alle deklarierten
Exporte, Typen, eigenständigen Source Maps und Befehls-Einstiegspunkte im Archiv vorhanden sind
(`pnpm exec xec check-packages --archives <inventory.json>` validiert ein bereits gepacktes
Release-Inventar ohne erneutes Packen). CI führt dies nach dem Build aus. Fügen Sie
`--install-consumer /absolute/new/directory` hinzu, um die Archive in drei unabhängigen
Installationen zu testen. Die CLI-Runtime und Lumen verwenden jeweils ein normales
`npm install`. Das vollständige SDK wird aus einem frischen Lockfile mit `npm ci` installiert.
Jede Installation verifiziert die Archive und prüft ihre Produktionsabhängigkeiten (Audit).
Die Release-Vorbereitung erfordert dieses Audit und die öffentlichen Runtime-Prüfungen, einschließlich
TypeScript-Extraktion und eines SQLite-Journal-Schreib-/Lesevorgangs. Ein nicht verfügbares Audit
oder eine gemeldete Schwachstelle lässt die Vorbereitung fehlschlagen; ein sauberes Workspace-Audit
kann diese Konsumentenprüfung nicht ersetzen.

Wenn eine Bibliothek eine Entwicklungsabhängigkeit einbettet, führen Sie deren genauen Namen in
`package.json#tsup.noExternal` auf und verwenden Sie diese Liste im tsup-Build. Die Quellcode-Prüfung
akzeptiert diesen Build-Input; die Archivprüfung lehnt einen JavaScript-Import oder eine
Typdeklaration ab, die das Paket auf der Maschine eines Konsumenten weiterhin erfordern würde.

Netron React stellt sowohl ESM- als auch CommonJS-Deklarationen bereit. Das Testing-Paket
nutzt die native `require(esm)`-Unterstützung von Node.js 22.12+ für seine CommonJS-Einstiegsbedingungen.
Validieren Sie Konsumentenanwendungen gegen dieselben Paketartefakte und stellen Sie sicher, dass Titan
pro Anwendung auf genau eine Instanz aufgelöst wird. Bewahren Sie das vorherige Lockfile,
die Artefakte und den Zustands-Snapshot für ein Rollback auf. Ein unveränderliches Experiment, das
eine ältere Runtime pinnt, benötigt eine separate Registrierung für eine aktualisierte Umgebung;
das Ersetzen seiner aufgezeichneten Hashes verändert das Experiment, anstatt es zu reproduzieren.

Der Omnitron-Workspace pinnt Xec im Root-Manifest. Paketmanifeste und das eingecheckte Lockfile
identifizieren jede Abhängigkeit und ihre Integrität. Die Workspace-Konfiguration deklariert
Overrides und Patches. Prüfen Sie beim Reproduzieren älterer Builds das getaggte Release,
einschließlich aller unter `vendor/` erfassten Archive. Führen Sie die Abhängigkeits- und
Paketkonsumenten-Prüfungen aus, wenn Sie diese Eingaben aktualisieren; fügen Sie Omnitron keinen
zweiten SSH-Transport hinzu.

Seit Omnitron 0.4.13 erfordert die Backup-Wiederherstellung den Execution-Ownership-Vertrag
von Xec Core 0.13.2. Die Release-Vorbereitung prüft sowohl die deklarierte
Anwendungsabhängigkeit als auch das installierte Paket, bevor Versionen geändert oder ein Build
gestartet wird. Lokale isolierte Builds wiederholen diese Prüfung nach einem Frozen Install.
Wenn Sie diesen Vertrag aktualisieren, veröffentlichen Sie das erforderliche Xec-Paket und
aktualisieren Sie das Lockfile vor der Vorbereitung; ein fehlender Vertrag schlägt explizit fehl.
Bestehende versiegelte Archive können weiterhin inspiziert oder veröffentlicht werden, ohne sie neu zu bauen.
Der Repository-Treiber bleibt die gepinnte veröffentlichte CLI; ein lokal gebautes Xec-Binary ist kein
Ersatz für einen erforderlichen veröffentlichten Runtime-Vertrag.

Ein Konsument, der gegen den Omnitron-Quellcode entwickelt, kann relative `link:`-Abhängigkeiten
in einen einzelnen Checkout verwenden. Halten Sie dessen Manifeste und Workspace-Overrides in
Übereinstimmung. Der Release-Builder reproduziert dieses Layout mit sauberen Git-Klonen und
prüft, ob jeder Framework-Link in den ausgewählten Klon auflöst. pnpm-12-Lockfiles
enthalten separate YAML-Dokumente für Tooling- und Anwendungspakete; Release-Tooling liest
den Anwendungs-Importer-Graphen über diese Dokumente hinweg.

## An der Dokumentation arbeiten {#work-on-the-documentation}

Klonen Sie die Website in ein Verzeichnis Ihrer Wahl. Ein Omni-Checkout ist nicht erforderlich,
um die Website mit ihrem veröffentlichten Renderer zu installieren, in der Vorschau anzuzeigen oder zu bauen:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Der Entwicklungsserver gibt seine lokale URL aus. Führen Sie die folgenden Prüfungen vom
Wurzelverzeichnis des Website-Repositories aus, bevor Sie eine Änderung einreichen:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Der Produktions-Build lehnt defekte Seitenlinks und Anker ab. Testen Sie die Suche
gegen einen Produktions-Build mit `pnpm serve`; der lokale Suchindex wird während des Builds
erzeugt.

Quell-Inventarprüfungen benötigen zusätzlich die in `src/data/api-index.json` erfasste
Omni-Quellrevision. Für eine reine Textänderung erstellen die folgenden Befehle einen
separaten Quell-Checkout bei dieser Revision. Führen Sie sie vom Website-Wurzelverzeichnis aus
und wählen Sie ein unbenutztes Ziel für `OMNI_SOURCE_DIR`; es muss kein übergeordnetes Verzeichnis
mit der Website teilen:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Diese Inventarprüfungen erfordern weder die Installation noch den Build der Omni-Runtime.
Für einen vorhandenen Quell-Checkout setzen Sie `OMNI_SOURCE_DIR` auf dessen absoluten Pfad und
verifizieren Sie seinen Commit mit `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD`, bevor Sie
`pnpm check:source "$OMNI_SOURCE_DIR"` vom Website-Wurzelverzeichnis ausführen.

Diese Prüfungen vergleichen Inventare, CLI-Befehle, Paket-Subpfade, Standardwerte,
Dienstnamen und Katalogabdeckung mit dem Quellcode. Sie verifizieren außerdem den generierten
API-Index gegen den exakten Commit dieses Checkouts. Sie belegen nicht, dass jedes
Dokumentationsbeispiel läuft; führen Sie die Beispiele aus, die Sie ändern.

Wenn Sie neuere öffentliche APIs dokumentieren, setzen Sie `OMNI_SOURCE_DIR` auf den sauberen,
committeten Plattform-Checkout, der diese Änderungen enthält. Führen Sie vom Website-Wurzelverzeichnis
`pnpm docs:api "$OMNI_SOURCE_DIR"` aus und prüfen Sie den generierten Index zusammen mit den
Guide-Änderungen. Pushen Sie diesen exakten Omni-Commit, bevor Sie die Website pushen: CI checkt ihn
vor der Verifizierung der Dokumentation aus,
und Deklarationslinks verweisen auf ihn. Eine unveröffentlichte Quellrevision schlägt beim
Checkout mit `upload-pack: not our ref` fehl; pushen Sie den geprüften Quellcode und führen Sie die
Prüfung erneut aus, ohne den Pin zu ändern. Der Website-Renderer und die Live-Beispiele verwenden
weiterhin die im Website-Lockfile hinterlegten veröffentlichten Lumen- und Prism-Versionen.

## Eine hilfreiche Seite schreiben {#write-a-useful-page}

Nennen Sie zuerst das Ergebnis und die Voraussetzungen. Verwenden Sie vollständige Dateinamen für
ausführbare Beispiele und kennzeichnen Sie Auszüge als Auszüge. Erklären Sie Konfigurations-Standardwerte,
Fehler, Lifecycle-Verhalten und den nächsten operativen Schritt, wo sie den Lesenden betreffen.

- Verwenden Sie Sentence Case (normale Satzgroßschreibung), explizite Codesprachen und relative Links.
- Halten Sie Verweise auf Drittanbieter relevant für tatsächliche Abhängigkeiten oder Integrationen.
- Verwenden Sie neutrale Beispielnamen und reservierte Beispieldomains.
- Verlinken Sie auf öffentliche Quellpfade, die ein frischer Checkout auflösen kann.
- Kennzeichnen Sie Vorschläge als **Design RFC** und grenzen Sie sie von ausgelieferten APIs ab.
- Fügen Sie eine Seite zu `src/data/sidebars.json` hinzu, damit Lesende sie entdecken können.

## Code ändern {#change-the-code}

Befolgen Sie die bestehenden Konventionen des Pakets und die Repository-Anweisungen. Entfernen Sie
während eines Refactorings veraltete Implementierungen, Aliase und deren Aufrufer in derselben
Änderung. Aktualisieren Sie öffentliche Exporte, Tests und Dokumentation gemeinsam und
dokumentieren Sie die Migration, wenn sich der öffentliche Vertrag ändert. Fügen Sie bei einem
Bugfix einen Regressionstest hinzu, der das fehlgeschlagene Verhalten ausübt.

Halten Sie reine Typ-Importe explizit und verwenden Sie `.js`-Erweiterungen für relative ESM-Importe.
Nutzen Sie die Lint- und Formatierungskonfiguration des Repositories.

## Eine Änderung einreichen {#submit-a-change}

Öffnen Sie einen fokussierten Pull Request in dem Repository, das Sie geändert haben. Beschreiben Sie
das Problem, das resultierende Verhalten und die Prüfungen, die Sie tatsächlich ausgeführt haben.
Verlinken Sie einen zugehörigen Dokumentations-PR, wenn Code und Handbuch gemeinsam geändert werden müssen.

Verwenden Sie einen aussagekräftigen Conventional-Commit-Titel, wie etwa
`fix(titan-cache): invalidate tagged entries` oder
`docs(netron): explain HTTP startup`.

## Release-Prozess {#release-process}

Das Repository verwendet Xec als Scripting-Engine. Führen Sie die eingecheckten Rezepte über
die gepinnte CLI aus, die durch `pnpm install --frozen-lockfile` installiert wird; `pnpm release` ist
derselbe Einstiegspunkt wie `pnpm exec xec release`. Es sind weder ein temporärer Publisher noch eine
persönliche Shell-Konfiguration erforderlich.

Die Implementierungen befinden sich in `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce` und `update`. Sie registrieren ihre Optionen, Argumente
und Update-Unterbefehle direkt bei Xec; es gibt keinen zweiten Argument-Parser und kein alternatives
Release-Skript. Nutzen Sie `pnpm exec xec release --help`,
`pnpm exec xec update --help` oder `--help` eines bestimmten Unterbefehls. Unbekannte Optionen,
zusätzliche Argumente und miteinander in Konflikt stehende Release-Operationen schlagen noch vor der eigentlichen Aktion fehl.

Wählen Sie ausgehend von einem sauberen `main` eine noch nicht verwendete stabile `VERSION` und tragen Sie die Änderungen
unter `## [Unreleased]` in `CHANGELOG.md` ein. Prüfen Sie das Paket-Inventar und den Release-Plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Der Probelauf prüft die Verfügbarkeit des Remote-Tags und der Pakete, ohne die
Version zu reservieren. Für ein vollständiges Release führt der vorgesehene Publisher den nächsten
Befehl auf dem Operator-Host aus. **Dadurch werden der Quellcode und ein Tag gepusht, Pakete
veröffentlicht und das GitHub-Release erstellt.** Laufende Dienste bleiben dabei unberührt.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` fordert die Linux-Vorbereitung auf GitHub an und wartet auf die erforderlichen
Source-CI-Jobs für genau diesen Commit. Xec verifiziert den versiegelten Batch und den
Tag, bevor der lokale Publisher hochladen kann. Der abschließende Beleg mit `complete: true`
folgt auf die Prüfung von Archiven, Version, Git-Revision und Release Notes.
`--published` vergleicht die öffentlichen Registry-Metadaten unabhängig von den lokalen Archiven
mit dem GitHub-Tag und dem Inventar.

### Lokal vorbereiten {#prepare-a-release-locally}

Für eine getrennte lokale Vorbereitung und eine spätere Veröffentlichung beginnen Sie mit dem exakten
Quellcode-Commit.

```sh
pnpm exec xec release <version> --prepare
```

Dieser Befehl committet synchronisierte öffentliche Versionen, baut und prüft die Paketarchive
in einem isolierten Quellcode-Export und erstellt nach erfolgreicher Consumer-Abnahme einen lokalen
annotierten Tag. Für die Veröffentlichung werden genau diese abgenommenen Archive verwendet. Der unabhängige
Build-Vergleich, die CI sowie der native Übergang bzw. Rollback gehören zur separaten
Runtime-Qualifizierung weiter unten; eine npm-Veröffentlichung setzt diese Qualifizierung nicht voraus und
aktiviert auch keine Installation.

Der Producer baut seine Runtime einmalig und friert sie ein. Xec packt jedes öffentliche Paket
einmal, fügt die exakte Quellcode-Provenienz hinzu, validiert es (einschließlich eigenständiger
Source Maps innerhalb der gepackten Archive) und bewahrt den entstandenen
unveränderlichen Batch vor der Consumer-Abnahme auf. Die Consumer-Prüfungen lesen genau dieselben
Archiv-Bytes; sie packen niemals einen Ersatz. Dieser Vertrag setzt veröffentlichte
Xec Ops voraus. Für Omnitron 0.4.51 pinnen der Workspace und die CLI kompatible Xec-Pakete
in `^0.13.11`. Behalten Sie das eingecheckte Lockfile bei.

Schlägt die Abnahme fehl, wiederholen Sie `--prepare` ausgehend von demselben sauberen Commit und denselben Eingaben.
Xec verifiziert `producer.json` sowie jedes Archiv und führt die Abnahme anschließend in einem frischen
reinen Quellcode-Snapshot durch. Dabei werden Verifizierungswerkzeuge installiert, der Producer jedoch nicht
neu gebaut. Die abschließende `release.json` wird erst geschrieben, nachdem Abnahme und Bereinigung
erfolgreich waren. Eine geänderte Eingabe oder ein beschädigtes Archiv führt zu einer expliziten Ablehnung und
nicht zu einem Cache Miss, der stillschweigend einen weiteren Build startet.

Die Runtime-Qualifizierung verifiziert den abgenommenen ersten Build und führt einen weiteren
Build auf Basis eines frischen Checkouts und einer eingefrorenen Installation durch. Vorbereitung und Runtime-Qualifizierung
verwenden somit insgesamt zwei unabhängige saubere Builds. Beide nutzen denselben Commit, dieselbe Node-Version,
Plattform und Architektur sowie das gepinnte pnpm und dieselbe Build-Policy, wobei Lesezugriffe auf den Build-Cache
deaktiviert sind. Die Umgebung wird explizit ersetzt statt überlagert: Erforderliche
System-, Tool- und Cache-Einstellungen sowie öffentliche Vite-Eingaben werden gezielt ausgewählt; Daemon-Autorität
und umgebungsseitige Turbo-Zugangsdaten werden ausgeschlossen. Die Belege binden Umgebungs- und
Konfigurations-Digests, das eingefrorene Lockfile und die installierte Xec-Treiber-Closure,
ohne Zugangsdatenwerte zu protokollieren. `NODE_OPTIONS` darf Ressourcen- und Diagnoselimits
setzen, jedoch keine externen Loader in den Producer injizieren. Beide Producer führen
ausstehende Abhängigkeits-Builds unter der eingecheckten pnpm-Policy aus, ohne native Side-Effect-Caches wiederherzustellen. Die versiegelte Runtime, die Console
und die normalisierten Paketarchive müssen übereinstimmen. Fehlende, geänderte oder inkompatible
Vorbereitungsnachweise stoppen die Qualifizierung.
CI- und native Jobs führen weiterhin ihre eigenen zielspezifischen Builds aus. Das eigenständige
Gate `pnpm check:reproducibility` führt zwei frische Builds durch, wenn keine Vorbereitung
bereitgestellt wird.

Innerhalb jedes Workspace-Builds führt `pnpm build` die Datei `scripts/ci/workspace-build.mjs` aus,
fordert `build` und `build:titan` in einem einzigen Turbo-Graphen an und prüft geplante
Tasks sowie Eingabe-Hashes gegen `.turbo/runs/*.json`, sodass gemeinsame Voraussetzungen nur einmal ausgeführt werden,
während ihre deklarierte Reihenfolge eingehalten bleibt. `pnpm exec xec verify --ci --serial`
führt die Verifizierungssuite mit `--concurrency=1` und `--workspace-concurrency=1` aus,
wenn ressourcenbeschränkte Builder isoliert werden sollen. Der vollständige Workspace-Test-Job schließt diesen Build ab, bevor er
`pnpm test:ci --only` mit `TURBO_FORCE=true` ausführt: Jeder reguläre Pakettest läuft
ohne Wiederherstellung zwischengespeicherter Ergebnisse, und seine Build-Voraussetzungen sind bereits vorhanden.
Der gewöhnliche Entwicklerbefehl `pnpm test:ci` baut weiterhin zuerst die Voraussetzungen. Diese
Änderungen beseitigen Doppelarbeit; die gesamte Release-Dauer hängt von den abgeschlossenen
lokalen und entfernten Läufen ab.

Der CI-Reproduzierbarkeits-Job installiert denselben eingefrorenen Workspace, bevor er
`pnpm check:reproducibility` ausführt, was wiederum die gepinnte Xec-Engine aufruft. Ein frischer Runner
ist weder auf ein global installiertes Xec noch auf die Build-Ausgabe eines anderen Jobs angewiesen.

Führen Sie die Runtime-Qualifizierung für den Übergang einer verwalteten Installation aus:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` pusht ausschließlich den exakten Quellcode-Branch für die CI; lassen Sie diese Option weg, wenn die Git-Veröffentlichung
separat erfolgt. Der unabhängige Build-Vergleich, die CI sowie der native
Übergang bzw. Rollback laufen parallel. `.xec/release-policy.mjs` wählt den CI-Executor
und die exakten Node-Versionen aus. Dieses Repository verwendet GitHub Actions; für das Anwendungs-Deployment
wird GitHub nicht benötigt.

Die Qualifizierung bindet jedes Ergebnis an den Kandidaten-Commit, das vorherige Backend,
die Policy und die Build-Node-Version. Sie erfordert alle konfigurierten CI-Jobs sowie den nativen Übergang
und Rollback auf jeder konfigurierten Node-Version. Diese Prüfungen geben Runtime-Updates frei; die npm-Abnahme
allein reicht dafür nicht aus. Eine verloren gegangene Antwort eines Workflow-Dispatch wird über die gespeicherte
Absicht abgeglichen; ein Wiederholen des Befehls löst kein Duplikat aus.
Ein fehlgeschlagener nativer Lauf bleibt fehlgeschlagen. Prüfen Sie ihn, bevor Sie den
GitHub-Lauf explizit erneut starten; Xec beobachtet den neuen Versuch, sobald die Qualifizierung fortgesetzt wird.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Die Vorbereitungsnachweise werden unter
`.release-artifacts/qualification/<commit>/preparation/` aufbewahrt: Die `BUILD.json` der Runtime
dokumentiert die Erstellung, während `PREPARATION.json`, `sdk/` und `sdk-inventory.json`
erst finalisiert werden, nachdem Xec den abgenommenen Batch versiegelt hat. `BUILD.json` allein
stellt weder eine Consumer-Abnahme noch eine Berechtigung zur Veröffentlichung dar. Das Qualifizierungsverzeichnis speichert
`qualification.json` mit den Nachweisen jeder Phase sowie `QUALIFICATION.json`,
Runtime- und SDK-Archive des abgenommenen unabhängigen Builds. Beim Fortsetzen werden abgeschlossene
Phasen erneut verifiziert und wiederverwendet. Ein unvollständiges Build-Verzeichnis ist kein vollständiger
Beleg. Ein erneutes Ausführen von `--qualify` setzt diese Runtime-Qualifizierung fort; es veröffentlicht die Pakete nicht.

`pnpm exec xec release <version> --status` prüft die abgenommenen npm-Archive und
Veröffentlichungsbelege ohne Builds, Workflow-Dispatches oder Änderungen an den Belegen. Der Befehl
meldet die Veröffentlichungsbereitschaft, nicht die Bereitschaft zur Runtime-Aktivierung.

Die native CI bewahrt die tatsächlich getesteten Linux-Runtimes auf. Xec lädt sie herunter, verifiziert
Quelle, Lauf, Versuch, Archiv-Prüfsumme und Runtime-Digest und entpackt sie
mit dem Archiv-Validator von Omnitron. Um ein externes Build-Volume zu nutzen, legen Sie den
Release-Checkout, das temporäre Verzeichnis und die Caches des Paketmanagers auf diesem Volume ab.
Unter Unix verlangt Xec, dass `.release-artifacts` und sein Versionsverzeichnis echte
Verzeichnisse sind, die dem Release-Operator gehören und die Berechtigung `0700` besitzen. Schließen Sie den Vorgang aus diesem
Checkout ab, wobei `origin` auf das Projekt-Repository verweist.

Die Paketvorbereitung prüft die CLI und Netron React gemeinsam, das vollständige
öffentliche SDK sowie Lumen eigenständig. Die SSR-, MCP- und Browser-Prüfungen von Lumen verwenden das
installierte Paket und seine optionalen Abhängigkeiten. Prüfen Sie `release.json`, die
SHA-512-Digests und `NOTES.md` unter `.release-artifacts/<version>/<commit>/`.

Veröffentlichen Sie den versiegelten Batch:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Die Veröffentlichung verifiziert das abgenommene Archiv-Inventar, die kanonischen Producer- und
Abnahmebelege, den Quellcode-Commit, das Rezept, die Policy und das Abhängigkeits-Lockfile. Eine fehlende
Abnahme, eine unvollständige Bereinigung oder geänderte Nachweise verhindern die Veröffentlichung. Builds,
Consumer-Prüfungen oder das Hashing des Runtime-Baums werden dabei nicht wiederholt; der Veröffentlichungsprozess
darf eine andere Node-Version oder Umgebung verwenden als der protokollierte Producer.

Nur der verwaltete Publisher kann die versiegelten Archive hochladen. Der GitHub-Workflow
lädt Abhängigkeiten anonym herunter und kann nicht veröffentlichen. Der lokale
Operator benötigt den erfolgreichen Source-CI-Push für die exakte Revision auf
`main`, selbst bei einem separat vorbereiteten Batch.

### Registry-Zugriff und Wiederherstellung {#browser-approval-for-a-package-batch}

Behalten Sie den ursprünglichen Versions-Commit, den annotierten Tag und das Verzeichnis `.release-artifacts/` bei. Verwenden Sie `pnpm exec xec release "$VERSION" --status`, um zu entscheiden, was noch aussteht.

| Beobachtung | Nächster Schritt |
| --- | --- |
| `waiting-for-preparation` | Wiederholen Sie das ursprüngliche `--ship --managed-registry` auf demselben Commit, um die protokollierte GitHub-Anfrage zu finden. |
| `awaiting-acceptance` | Wiederholen Sie `--prepare` für eine lokale Vorbereitung. Xec verwendet die versiegelten Archive wieder. |
| `prepared` | Verwenden Sie `--finish --managed-registry`. Xec prüft den gesamten Batch, bevor der Tag gepusht wird. |
| `partial-publication` | Prüfen Sie die ursprünglichen Upload-Belege. Nachdem jede Unklarheit beseitigt wurde, verwenden Sie `--resume --managed-registry` mit dem exakten Remote-Tag. |
| `registry-receipts-complete` | Verifizieren Sie `--published`. Stellen Sie das GitHub-Release separat wieder her, falls es fehlt. |

Ein unklarer Upload kann bereits erfolgreich gewesen sein. Bestätigen Sie die gespeicherte Version mit dem Registry-Betreiber, bevor Sie fortfahren. Lassen Sie das Journal unverändert. Ein zweiter Upload ist als Test unsicher.

Um ein fehlendes GitHub-Release wiederherzustellen, setzen Sie `CHECKOUT` auf das Stammverzeichnis eines sauberen Checkouts des ursprünglichen Tags samt dessen ursprünglichen Archiven, Hinweisen und Belegen. Der aktuelle Treiber verifiziert den Tag sowie die heruntergeladenen Archive und kann das GitHub-Release erstellen. Er kann keine Pakete hochladen oder ein bestehendes Release ändern.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Einen nicht eingereichten Entwurf korrigieren {#correct-an-unsubmitted-draft}

Falls die Qualifizierung nach der lokalen Vorbereitung einen Defekt feststellt, bewahren Sie den vorbereiteten Commit in einem sauberen Checkout desselben Repositorys mit seinen ursprünglichen Archiven auf. Committen Sie den Fix auf `main` und führen Sie anschließend `pnpm exec xec release <version> --supersede <old-checkout>` von `main` aus. Xec verifiziert die alten versiegelten Artefakte, lehnt jedes Veröffentlichungsjournal oder jeden Remote-Tag ab und bewahrt das annotierte Objekt unter `refs/release-attempts/` auf, bevor es den alten lokalen Tag per Compare-and-Swap entfernt. Es ändert niemals eine npm-Version oder Remote-Referenz. Wiederholen Sie danach die Vorbereitung auf dem neuen Commit. Ein Release, das bereits eingereicht wurde, muss exakt seine ursprünglichen Bytes fortsetzen oder eine neue Version verwenden.

### Verwaltete Controller-Updates {#managed-controller-updates}

Xec koordiniert das Update über die bestehende Lifecycle-API von Omnitron. Der Daemon übernimmt Rollenprüfungen, unveränderliche Runtime-Pins, Operationssperren, Fortschritt und Rollback. Xec stoppt keine Dienste über SSH und implementiert keinen weiteren Prozess-Owner.

Bereiten Sie vom qualifizierten Checkout aus ausgewählte registrierte Remote-Nodes für eine veröffentlichte Release-Version vor:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Das Rezept importiert die aufbewahrten nativen Runtimes, stellt passende Varianten bereit und gibt den dauerhaften Omnitron-Plan zurück. Es aktiviert sie nicht. Prüfen Sie diesen Plan und seine Auswirkungen, bevor Sie ihn anwenden (geben Sie dabei `--release <version>` passend zum geprüften Plan sowie `--managed-registry` an, wenn Sie aus einer verwalteten Registry abrufen):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Um vor der Planung eine veröffentlichte Version zu qualifizieren oder eine Commit-Runtime abzurufen, verwenden Sie `pnpm exec xec update qualify <version>` oder `pnpm exec xec update fetch <commit>`.

Eine blockierte oder unklare Operation behält ihren Beleg und gibt einen Exit-Status ungleich null zusammen mit der Begründung des Controllers zurück. Eine Migrations-Inkompatibilität erfordert eine separate Datenbank-Transition; das Rezept umgeht diese Ablehnung nicht.

Verwenden Sie `--request-id <uuid>`, um eine bekannte Planungsanfrage wiederzuverwenden. Nach einer verloren gegangenen Aktivierungsantwort inspizieren oder gleichen Sie diese ID ab; wiederholen Sie eine Aktivierung niemals blind. Eine bereits von einem anderen Builder qualifizierte Runtime kann mit `--runtime <directory>` übergeben werden. `--cli <executable>` wählt die Fleet-Controller-CLI aus.

Für einen abgeschlossenen lokalen Entwicklungs-Batch verwenden Sie den nativen `local-sync`-Befehl (oder `local-auto`, wenn der Umfang der lokalen Stacks unverändert ist):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Die Vorbereitung gibt eine Übersicht über Supervision, Console und die exakten lokalen Stack-Auswahlen zurück. Das Anwenden des Digests kann diese Anwendungen neu starten; prüfen Sie zuerst den Umfang und die Wiederherstellungseinschränkungen. Inspizieren Sie nach einer Unterbrechung den Status. Wenn der Kandidat bereits den geprüften Zustand ausliefert, verwenden Sie `local-sync --review <sha256> --reconcile`; dies stellt die vollständige Abnahme fest, ohne etwas neu zu starten. Fordern Sie bei Bedarf eine Wiederherstellung mit `local-sync --review <sha256> --rollback` an. Eine abgelaufene Abnahmebeobachtung bleibt unbestätigt und autorisiert für sich genommen keinen weiteren Neustart. Setzen Sie `OMNITRON_DEV_CACHE` oder verwenden Sie `--cache-dir`, um verifizierte Builds zwischen Batches aufzubewahren. Status, Abgleich und Wiederherstellung verwenden aufbewahrte Nachweise wieder und starten keinen Build. Unterstützende lokale Befehle umfassen `local-stage` (Kandidatenartefakte ohne Anwendung bereitstellen), `local-cleanup` (`--status` zur Inspektion von Build-Caches oder `--installed --status` und `--installed --review <sha256>`, um nicht referenzierte installierte Runtimes unter `$OMNITRON_HOME/runtime/releases/` auszumustern, während die 5 neuesten Versionen, kürzlich berührte Verzeichnisbäume sowie aktive/Rollback-/Docker-Referenzen geschützt bleiben), `revalidate` (`stack revalidate --checkout-restart` über eine versiegelte `--reader-commit`-CLI ausführen), `reattest` (den Preserve-Start eines lokalen Projekts bestätigen; sowohl `reattest` als auch `local-auto` akzeptieren vollständige SHA-1- oder SHA-256-Consumer-Commits entsprechend dem Objektformat des Repositorys, während `--reader-commit` und Framework-Commits 40-stellige SHA-1-Hashes bleiben, und `local-auto` verifiziert jede separat akzeptierte `stack-reattest`-Übergabe vom Typ `scopedReview` über `omnitron --json sdk status --project-dir <root> --stack <stack>` vor der Vorbereitung und vor der Aktivierung) sowie `local-sync --reserve-console` / `--discard-console` zur Verwaltung von Console-Container-Reservierungen. Saubere lokale Commits verwenden einen verifizierten eingefrorenen `node_modules`-Baum unter `.runtime-build.lock` wieder, während Prüfungen des Build-Speicherplatzes den freien Speicherplatz alle 2 Sekunden abfragen (einschließlich automatischer Erkennung des Backing-Volumes von macOS-Disk-Images; erhöhen Sie die Kapazitätsuntergrenze von 1/64, begrenzt auf 1–8 GiB, mit `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Für unbeaufsichtigte Linux-Deployments und direkte kalte A→C-Hostsystem-Ersetzungen verwenden Sie die vereinheitlichten Deployment-Befehle und den Launcher-Generator:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
pnpm exec xec publish-initial-runtime <commit> --previous <prev> --work <0700-dir> --reader-artifact <sha256> --linux-fs <tgz>
pnpm exec xec publish-initial-runtime <commit> --source <sealed-dir> --artifact <sha256> --reader-artifact <sha256> --linux-fs <tgz>
```

`xec update deploy` verarbeitet `kind: 'platform'` (direkte A→C-Linux-Transitionen), `kind: 'owner'` (projektspezifischer `ownerAdapter` mit Host-Ingress-Wartung) und registrierte Stack-Richtlinien (`stackAuto`). `xec host-client` schreibt einen `0700`-Launcher, der Root-Rechte über `runuser` abgibt, um die CLI des registrierten Dienstkontos auszuführen. `xec publish-initial-runtime` qualifiziert/setzt fort oder importiert eine verifizierte Linux-x64-Distribution `v24.10.0` für die Erstinstallation mit gepinntem `@xec-sh/linux-fs` `0.13.10` in `$OMNITRON_HOME/initial-node-catalog/<artifact>` für Console **Install Omnitron**.

Für eine reine Backend-Transition bewahren die folgenden separaten Befehle den Execution Owner. Xec führt das eigene Node und die eigene CLI des versiegelten Kandidaten aus, sodass Zulassungsprüfungen dessen Anforderungen verstehen; `--cli` kann bei diesen lokalen Prüf-/Anwendungsoperationen keine ältere CLI ersetzen:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Diese Befehle behalten den Execution Owner bei. Eine erforderliche Owner-, Guardian- oder Schema-Transition wird von Omnitron gemeldet und muss ihrem eigenen geprüften Plan folgen; sie wird niemals stillschweigend in ein Backend-Update integriert. Auch das Aktualisieren des Console-Containers ist ein separater Dienstvorgang, wenn dies durch die Deployment-Konfiguration erforderlich ist.

Die CI-Generalprobe führt das Release über die tatsächliche Xec-CLI gegen eine Loopback-Registry aus. Sie deckt Teilveröffentlichungen, verzögerte Sichtbarkeit, widersprüchliche Digests und exakte Git-Refs ab. Qualifizierungstests decken fehlgeschlagene und übersprungene Jobs, verlorene Dispatch-Antworten, fortgesetzte Builds und unvollständige Nachweise ab. Update-Tests verifizieren, dass die Planung kein Backend aktivieren kann und dass eine unklare Aktivierung nicht wiederholt wird.

## Ein Problem melden {#report-a-problem}

Geben Sie Paketversionen, Node.js-Version, Betriebssystem, erwartetes Verhalten, beobachtetes Verhalten und eine minimale Reproduktion in einem [Quellcode-Issue](https://github.com/omnitron-dev/omni/issues/new) an.
Melden Sie Dokumentationsprobleme im [Website-Repository](https://github.com/omnitron-dev/website/issues/new).
Für Sicherheitsmeldungen befolgen Sie die [Sicherheitsrichtlinie](./security.md).

Beiträge unterliegen der MIT-Lizenz des Projekts.
