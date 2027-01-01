---
sidebar_position: 1
id: "de/community/contributing"
slug: "/de/docs/community/contributing"
title: "Mitwirken"
description: "Richten Sie das Quellcode- oder Dokumentations-Repository ein und verifizieren Sie eine gezielte Änderung."
locale: "de"
canonicalId: "community/contributing"
canonicalSha256: "6b0a5abdf94c539b"
---

# Mitwirken {#contributing}

Omnitron pflegt zwei öffentliche Repositories:

| Repository | Inhalt |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, Pakete, Supervisor, CLI und Web-Konsole |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Diese Dokumentations-Website |

Jedes Repository hat ein eigenes Paket-Manifest und eine eigene Lockfile. Sie
können deren Speicherorte unabhängig voneinander wählen. Dokumentations-Quellcodeprüfungen
erwarten den Pfad zu einem separat bezogenen Omni-Checkout als explizites
Argument; die Website ermittelt ihn nicht automatisch aus einem übergeordneten
Verzeichnis. Ersetzen Sie die unten stehenden absoluten Beispielpfade durch
Ihre eigenen Pfade.

## An der Runtime arbeiten {#work-on-the-runtime}

Verwenden Sie die [Runtime-Anforderungen](../getting-started/installation.md#prerequisites) für die von Ihnen gebauten Pakete sowie die in der `package.json` des Workspaces deklarierte pnpm-Version.
Für Tests, die externe Dienste nutzen, ist Docker erforderlich. [Paketzugriff prüfen](../getting-started/package-registry.md#access), bevor Sie mit der Installation beginnen. Das Projekt leitet Plattformpakete und Abhängigkeiten von Drittanbietern über die Omnitron-Registry. Für normale Installationen ist kein Konto erforderlich.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Führen Sie vor umfassenden Workspace-Prüfungen die relevanten Paketprüfungen aus:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitrons `pnpm -F @omnitron-dev/omnitron typecheck` prüft die Node.js-Implementierung
und jeden Server-Test. `typecheck:tests` führt die letztere Prüfung eigenständig
aus. Server-Fixtures behalten die strikten Einstellungen des Backends bei, mit
derselben Modulauflösung, die auch Vitest verwendet. `pnpm -F @omnitron/console typecheck`
prüft die Browser-Implementierung und alle Console-Tests gegen dieselben
Prism- und Browser-Contracts. Diese Befehle laufen im Typecheck-Job der Workspace-CI.
Ein Test, der erfolgreich ausgeführt wird, muss auch seinen aktuellen öffentlichen
Typen entsprechen; verbergen Sie veraltete Fixture-Felder oder fehlende Nachweise
nicht hinter Type-Casts.

Übergeben Sie Testpfade direkt an pnpm-Skripte, zum Beispiel:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Das Root-Skript `pnpm test` führt die Workspace-Suite aus. `pnpm test:ci` startet
ein dediziertes Compose-Projekt, führt diese Suite aus und entfernt die
Testressourcen sowohl bei Erfolg als auch bei Fehlschlag. Die CI führt die
vollständige Suite zusätzlich zu fokussierten Release- und Sicherheits-Gates aus;
ein bestandenes fokussiertes Gate ersetzt nicht den vollständigen Durchlauf.
Verwenden Sie für wiederholte lokale Tests stattdessen `pnpm test:up` und
`pnpm test:down`. Auch Redis-gestützte Suites nutzen in der CI echte Testinfrastruktur.
`USE_MOCK_REDIS=true` ist ein expliziter reiner Unit-Modus; ein nicht verfügbares
Redis wählt ihn nicht stillschweigend aus. Lesen Sie [Testen](../testing/index.md),
um die Unterschiede zwischen Unit-, Integrations- und Cross-Runtime-Tests
nachzuvollziehen.

## Abhängigkeiten gemeinsam aktualisieren {#update-dependencies-together}

Aktualisieren Sie Manifeste und die Lockfile in einem isolierten Checkout und
bauen sowie testen Sie anschließend, bevor Sie ein laufendes Deployment ändern.
Verwenden Sie die in `package.json` festgelegte Paketmanager-Version; ein älteres
pnpm kann nicht jede von pnpm 12 erzeugte Lockfile lesen. Der Workspace hält
Auflösungsregeln, Patches und explizite Lifecycle-Skript-Berechtigungen in
`pnpm-workspace.yaml` fest.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Prüfen Sie Major-Version-Migrationen und Peer-Ranges. Ein transitiver
Sicherheits-Override über eine Major-Version hinweg erfordert Kompatibilitätsprüfungen
für die tatsächlich konsumierende API; allein das Ändern der Auflösung belegt
noch keine Kompatibilität. Behalten Sie die Supply-Chain-Prüfungen des Paketmanagers
bei und prüfen Sie versionsspezifische Ausnahmen. Führen Sie Prüfungen für die
betroffenen Runtime-, Browser- und CLI-Pfade aus.

Der Workspace verwendet das in `pnpm-workspace.yaml` deklarierte Hoisted-pnpm-Layout
(wobei pnpm `12.31.0` in `package.json` fixiert ist, mit Root-`workspaces` und
`overrides` für optionale Bun-Kompatibilität).
Für die KB-Extraktions-Toolchain aktiviert er standardmäßige `bundledDependencies`-Archive:
`ts-morph` und sein Abhängigkeitsbaum werden aus der getesteten Lockfile gepackt.
Dadurch bleibt die korrigierte glob-Implementierung im veröffentlichten Paket
erhalten. Konsumenten wählen ihr eigenes Installationslayout und benötigen die
Workspace-Overrides von Omnitron nicht. Installieren Sie bei Änderungen am
Workspace-Layout mit `pnpm install --frozen-lockfile` neu; eine lokale
Paketmanager-Konfiguration darf das getrackte Layout nicht überschreiben.

Der Workspace installiert den nativen TypeScript-7-Compiler als `@typescript/native`
und die aktuelle kompatible Compiler-API als `typescript` über den npm-Alias
`@typescript/typescript6`. `tsc` verwendet den nativen Compiler; ESLint und
API-basierte Tooling-Werkzeuge nutzen das Kompatibilitätspaket. Beide sind
Entwicklungswerkzeuge und keine Runtime-Anforderungen für Anwendungen.

`pnpm check:packages` packt jeden öffentlichen Workspace und verifiziert, dass
alle deklarierten Exports, Typen, eigenständigen Source-Maps und Befehls-Einstiegspunkte
im Archiv vorhanden sind (`pnpm exec xec check-packages --archives <inventory.json>`
validiert ein bereits gepacktes Release-Inventar ohne erneutes Packen). Die CI
führt dies nach dem Build aus. Fügen Sie `--install-consumer /absolute/new/directory`
hinzu, um die Archive in drei unabhängigen Installationen zu testen. Die CLI-Runtime
und Lumen verwenden jeweils ein reguläres `npm install`. Das vollständige SDK
installiert aus einer frischen Lockfile mit `npm ci`. Jede Installation verifiziert
die Archive und führt ein Audit ihrer Produktionsabhängigkeiten durch. Die
Release-Vorbereitung erfordert dieses Audit sowie die öffentlichen Runtime-Prüfungen,
einschließlich TypeScript-Extraktion und eines SQLite-Journal-Schreib-/Lesevorgangs.
Ein nicht verfügbares Audit oder eine gemeldete Sicherheitslücke lässt die
Vorbereitung fehlschlagen; ein sauberes Workspace-Audit kann diese Konsumentenprüfung
nicht ersetzen.

Wenn eine Bibliothek eine Entwicklungsabhängigkeit einbettet, führen Sie deren
exakten Namen in `package.json#tsup.noExternal` auf und verwenden Sie diese Liste
im tsup-Build. Die Quellcodeprüfung akzeptiert diese Build-Eingabe; die Archivprüfung
weist einen JavaScript-Import oder eine Typdeklaration zurück, die das Paket
auf dem Rechner eines Konsumenten weiterhin erfordern würde.

Netron React stellt sowohl ESM- als auch CommonJS-Deklarationen bereit. Das
Testing-Paket nutzt für seine CommonJS-Einstiegsbedingungen die native
`require(esm)`-Unterstützung ab Node.js 22.12+. Validieren Sie konsumierende
Anwendungen gegen dieselben Paketartefakte und stellen Sie sicher, dass Titan
auf genau eine Instanz pro Anwendung aufgelöst wird. Bewahren Sie die vorherige
Lockfile, die Artefakte und den Zustands-Snapshot für ein Rollback auf. Ein
unveränderliches Experiment, das eine ältere Runtime pinnt, benötigt für ein
aktualisiertes Environment eine separate Registrierung; das Ersetzen seiner
aufgezeichneten Hashes verändert das Experiment, statt es zu reproduzieren.

Der Omnitron-Workspace pinnt Xec in seinem Root-Manifest. Paket-Manifeste und die
eingecheckte Lockfile identifizieren jede Abhängigkeit und deren Integrität. Die
Workspace-Konfiguration deklariert Overrides und Patches. Prüfen Sie bei der
Reproduktion älterer Builds das getaggte Release, einschließlich aller unter
`vendor/` erfassten Archive. Führen Sie bei Aktualisierungen dieser Eingaben die
Abhängigkeits- und Paket-Konsumentenprüfungen aus; fügen Sie Omnitron keinen
zweiten SSH-Transport hinzu.

Seit Omnitron 0.4.13 erfordert die Backup-Wiederherstellung den Execution-Ownership-Contract
von Xec Core 0.13.2. Die Release-Vorbereitung prüft sowohl die deklarierte
Anwendungsabhängigkeit als auch das installierte Paket, bevor Versionen geändert
oder ein Build gestartet wird. Lokale isolierte Builds wiederholen diese Prüfung
nach einer Frozen-Installation. Wenn Sie diesen Contract aktualisieren,
veröffentlichen Sie das erforderliche Xec-Paket und aktualisieren Sie die Lockfile
vor der Vorbereitung; ein fehlender Contract schlägt explizit fehl. Bereits
versiegelte Archive können weiterhin inspiziert oder veröffentlicht werden, ohne
sie neu zu bauen. Der Repository-Treiber bleibt die gepinnte veröffentlichte CLI;
eine lokal gebaute Xec-Binärdatei ist kein Ersatz für einen erforderlichen
veröffentlichten Runtime-Contract.

Ein Konsument, der gegen den Omnitron-Quellcode entwickelt, kann relative
`link:`-Abhängigkeiten in einen einzelnen Checkout verwenden. Halten Sie dessen
Manifeste und Workspace-Overrides in Übereinstimmung. Der Release-Builder
reproduziert dieses Layout mit sauberen Git-Klonen und prüft, dass jeder
Framework-Link in den ausgewählten Klon aufgelöst wird. pnpm-12-Lockfiles
enthalten separate YAML-Dokumente für Tooling- und Anwendungspakete; das
Release-Tooling liest den Anwendungs-Importer-Graphen über diese Dokumente hinweg.

## An der Dokumentation arbeiten {#work-on-the-documentation}

Klonen Sie die Website in ein Verzeichnis Ihrer Wahl. Ein Omni-Checkout ist
nicht erforderlich, um die Site mit ihrem veröffentlichten Renderer zu
installieren, in der Vorschau anzuzeigen oder zu bauen:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Der Entwicklungsserver gibt seine lokale URL aus. Führen Sie vor dem Einreichen
einer Änderung die folgenden Prüfungen aus dem Root-Verzeichnis des
Website-Repositories aus:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Der Produktions-Build lehnt defekte Seitenlinks und Anker ab. Testen Sie die
Suche gegen einen Produktions-Build mit `pnpm serve`; der lokale Suchindex wird
während des Builds generiert.

Quellinventar-Prüfungen benötigen zusätzlich die in `src/data/api-index.json`
erfasste Omni-Quellcode-Revision. Für reine Textänderungen erstellen die folgenden
Befehle einen separaten Quellcode-Checkout auf dieser Revision. Führen Sie sie
vom Website-Root aus und wählen Sie ein ungenutztes Zielverzeichnis für
`OMNI_SOURCE_DIR`; es muss kein gemeinsames Elternverzeichnis mit der Website
teilen:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Diese Inventarprüfungen erfordern weder die Installation noch den Build der
Omni-Runtime. Setzen Sie bei einem vorhandenen Quellcode-Checkout `OMNI_SOURCE_DIR`
auf dessen absoluten Pfad und verifizieren Sie den Commit mit
`git -C "$OMNI_SOURCE_DIR" rev-parse HEAD`, bevor Sie
`pnpm check:source "$OMNI_SOURCE_DIR"` vom Website-Root aus ausführen.

Diese Prüfungen vergleichen Inventare, CLI-Befehle, Paket-Subpfade, Standardwerte,
Dienstnamen und Katalogabdeckung mit dem Quellcode. Außerdem verifizieren sie
den generierten API-Index gegen den exakten Commit dieses Checkouts. Sie
belegen jedoch nicht, dass jedes Dokumentationsbeispiel ausführbar ist; führen
Sie die von Ihnen geänderten Beispiele selbst aus.

Wenn Sie neuere öffentliche APIs dokumentieren, setzen Sie `OMNI_SOURCE_DIR` auf
den sauberen, committeten Plattform-Checkout, der diese Änderungen enthält. Führen
Sie vom Website-Root aus `pnpm docs:api "$OMNI_SOURCE_DIR"` aus und prüfen Sie
den generierten Index zusammen mit den Änderungen am Leitfaden. Pushen Sie genau
diesen Omni-Commit, bevor Sie die Website pushen: Die CI checkt ihn vor der
Dokumentationsprüfung aus, und Deklarationslinks verweisen darauf. Eine nicht
veröffentlichte Quellcode-Revision schlägt beim Checkout mit `upload-pack: not our ref`
fehl; pushen Sie den geprüften Quellcode und führen Sie die Prüfung erneut aus,
ohne den Pin zu ändern. Der Site-Renderer und die Live-Beispiele verwenden
weiterhin die in der Website-Lockfile festgelegten veröffentlichten Lumen- und
Prism-Versionen.

## Eine nützliche Seite schreiben {#write-a-useful-page}

Nennen Sie zuerst das Ergebnis und die Voraussetzungen. Verwenden Sie vollständige
Dateinamen für ausführbare Beispiele und kennzeichnen Sie Auszüge ausdrücklich
als Auszüge. Erklären Sie Konfigurations-Standardwerte, Fehler,
Lifecycle-Verhalten und den nächsten operativen Schritt dort, wo sie für die
Lesenden relevant sind.

- Verwenden Sie eine normale Groß-/Kleinschreibung (Sentence Case), explizite Code-Sprachen und relative Links.
- Halten Sie Verweise auf Drittanbieter auf tatsächliche Abhängigkeiten oder Integrationen beschränkt.
- Verwenden Sie neutrale Beispielnamen und reservierte Beispieldomains.
- Verlinken Sie auf öffentliche Quellpfade, die ein frischer Checkout auflösen kann.
- Kennzeichnen Sie Vorschläge als **Design RFC** und grenzen Sie sie von ausgelieferten APIs ab.
- Fügen Sie eine Seite zu `src/data/sidebars.json` hinzu, damit Lesende sie entdecken können.

## Code ändern {#change-the-code}

Folgen Sie den bestehenden Konventionen des Pakets und den Repository-Anweisungen.
Entfernen Sie bei einem Refactoring veraltete Implementierungen, Aliase und
deren Aufrufer in derselben Änderung. Aktualisieren Sie öffentliche Exports, Tests
und Dokumentation gemeinsam und dokumentieren Sie die Migration, wenn sich der
öffentliche Contract ändert. Fügen Sie bei einer Fehlerbehebung einen
Regressionstest hinzu, der das fehlerhafte Verhalten abdeckt.

Halten Sie reine Typ-Importe explizit und verwenden Sie `.js`-Erweiterungen für
relative ESM-Importe. Verwenden Sie die Lint- und Formatierungskonfiguration des
Repositories.

## Eine Änderung einreichen {#submit-a-change}

Öffnen Sie einen fokussierten Pull Request in dem Repository, das Sie geändert
haben. Beschreiben Sie das Problem, das resultierende Verhalten und die Prüfungen,
die Sie tatsächlich ausgeführt haben. Verlinken Sie einen zugehörigen
Dokumentations-PR, wenn Code und Handbuch gemeinsam geändert werden müssen.

Verwenden Sie einen aussagekräftigen Conventional-Commit-Titel, wie zum Beispiel
`fix(titan-cache): invalidate tagged entries` oder
`docs(netron): explain HTTP startup`.

## Release-Prozess {#release-process}

Das Repository verwendet Xec als Scripting-Engine. Führen Sie die eingecheckten Rezepte über die gepinnte CLI aus, die durch `pnpm install --frozen-lockfile` installiert wird; `pnpm release` ist derselbe Einstiegspunkt wie `pnpm exec xec release`. Es sind weder ein temporärer Publisher noch eine persönliche Shell-Konfiguration erforderlich.

Die Implementierungen liegen in `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` und `update`. Sie registrieren ihre Optionen, Argumente und Update-Unterbefehle direkt bei Xec; es gibt keinen zweiten Argument-Parser und kein alternatives Release-Skript. Verwenden Sie `pnpm exec xec release --help`, `pnpm exec xec update --help` oder das `--help` eines bestimmten Unterbefehls. Unbekannte Optionen, zusätzliche Argumente und widersprüchliche Release-Operationen schlagen fehl, bevor die Aktion ausgeführt wird.

Wählen Sie ausgehend von einem sauberen `main` eine ungenutzte stabile `VERSION` und dokumentieren Sie die Änderungen unter `## [Unreleased]` in `CHANGELOG.md`. Prüfen Sie das Paket-Inventar und den Plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Der Probelauf (Dry Run) prüft die Verfügbarkeit des Remote-Tags und der Pakete, ohne die Version zu reservieren. Für ein vollständiges Release führt der vorgesehene Publisher den nächsten Befehl auf dem Operator-Host aus. **Dadurch werden der Quellcode und ein Tag gepusht, Pakete veröffentlicht und das GitHub-Release erstellt.** Laufende Dienste bleiben davon unberührt.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` fordert die Linux-Vorbereitung auf GitHub an und wartet auf die erforderlichen Source-CI-Jobs für genau diesen Commit. Xec verifiziert den versiegelten Batch und den Tag, bevor der lokale Publisher den Upload durchführen kann. Die abschließende Quittung mit `complete: true` folgt auf die Prüfungen von Archiv, Version, Git-Revision und Release Notes. `--published` vergleicht die Metadaten der öffentlichen Registry unabhängig von den lokalen Archiven mit dem GitHub-Tag und dem Inventar.

### Lokal vorbereiten {#prepare-a-release-locally}

Für eine getrennte lokale Vorbereitung und spätere Veröffentlichung beginnen Sie mit dem exakten Quell-Commit.

```sh
pnpm exec xec release <version> --prepare
```

Dieser Befehl committet synchronisierte öffentliche Versionen, baut und prüft die Paketarchive in einem isolierten Quellcode-Export und erstellt nach der Consumer-Abnahme einen lokalen annotierten Tag. Die Veröffentlichung verwendet genau diese abgenommenen Archive. Der unabhängige Build-Vergleich, die CI sowie die native Transition und das Rollback gehören zur separaten Runtime-Qualifizierung weiter unten; die npm-Veröffentlichung erfordert diese Qualifizierung nicht und aktiviert auch keine Installation.

Der Producer baut seine Runtime einmal und friert sie ein. Xec packt jedes öffentliche Paket einmal, fügt seine exakte Quell-Provenance hinzu, validiert es (einschließlich eigenständiger Source Maps in den gepackten Archiven) und bewahrt den resultierenden unveränderlichen Batch vor der Consumer-Abnahme auf. Die Consumer-Prüfungen lesen dieselben Archiv-Bytes; sie packen niemals einen Ersatz. Dieser Vertrag setzt veröffentlichte Xec Ops voraus. Für Omnitron 0.4.45 pinnen Workspace und CLI kompatible Xec-Pakete in `^0.13.11`. Behalten Sie das eingecheckte Lockfile bei.

Wenn die Abnahme fehlschlägt, wiederholen Sie `--prepare` ausgehend von demselben sauberen Commit und denselben Eingaben. Xec verifiziert `producer.json` sowie jedes Archiv und führt die Abnahme anschließend in einem frischen reinen Quellcode-Snapshot aus. Dabei werden Verifizierungswerkzeuge installiert, der Producer wird jedoch nicht neu gebaut. Die endgültige `release.json` wird erst geschrieben, nachdem Abnahme und Bereinigung erfolgreich waren. Eine geänderte Eingabe oder ein beschädigtes Archiv führt zu einer expliziten Ablehnung und nicht zu einem Cache-Miss, der stillschweigend einen weiteren Build startet.

Die Runtime-Qualifizierung verifiziert den abgenommenen ersten Build und führt einen weiteren Build aus einem frischen Checkout und einer eingefrorenen Installation durch. Vorbereitung und Runtime-Qualifizierung verwenden somit insgesamt zwei unabhängige saubere Builds. Beide nutzen denselben Commit, dieselbe Node-Version, Plattform, Architektur, das gepinnte pnpm und dieselbe Build-Policy, wobei Lesezugriffe auf den Build-Cache deaktiviert sind. Die Umgebung wird explizit ersetzt statt überlagert: Erforderliche System-, Tool- und Cache-Einstellungen sowie öffentliche Vite-Eingaben werden gezielt ausgewählt; Daemon-Autorität und umgebende Turbo-Zugangsdaten werden ausgeschlossen. Quittungen binden Umgebungs- und Konfigurations-Digests, das eingefrorene Lockfile und die installierte Xec-Treiber-Closure, ohne Zugangsdatenwerte aufzuzeichnen. `NODE_OPTIONS` darf Ressourcen- und Diagnoselimits setzen, jedoch keine externen Loader in den Producer injizieren. Beide Producer führen ausstehende Dependency-Builds gemäß der eingecheckten pnpm-Policy aus, ohne native Side-Effect-Caches wiederherzustellen. Die versiegelte Runtime, die Console und die normalisierten Paketarchive müssen übereinstimmen. Fehlende, geänderte oder inkompatible Vorbereitungsnachweise stoppen die Qualifizierung.
CI- und native Jobs führen weiterhin ihre eigenen zielspezifischen Builds aus. Das eigenständige Gate `pnpm check:reproducibility` führt zwei frische Builds durch, wenn keine Vorbereitung bereitgestellt wird.

Innerhalb jedes Workspace-Builds führt `pnpm build` das Skript `scripts/ci/workspace-build.mjs` aus, das `build` und `build:titan` in einem einzigen Turbo-Graphen anfordert und geplante Tasks sowie Eingabe-Hashes gegen `.turbo/runs/*.json` prüft, sodass gemeinsame Voraussetzungen genau einmal ausgeführt werden, während ihre deklarierte Reihenfolge eingehalten bleibt. `pnpm exec xec verify --ci --serial` führt die Verifizierungs-Suite mit `--concurrency=1` und `--workspace-concurrency=1` aus, wenn ressourcenbeschränkte Builder isoliert werden sollen. Der vollständige Workspace-Test-Job schließt diesen Build ab, bevor er `pnpm test:ci --only` mit `TURBO_FORCE=true` ausführt: Jeder normale Pakettest läuft ohne Wiederherstellung zwischengespeicherter Ergebnisse, und seine Build-Voraussetzungen sind bereits vorhanden. Der reguläre Entwicklerbefehl `pnpm test:ci` baut die Voraussetzungen weiterhin selbst. Diese Änderungen beseitigen doppelte Arbeit; die gesamte Release-Dauer hängt von den abgeschlossenen lokalen und entfernten Läufen ab.

Der CI-Reproduzierbarkeits-Job installiert denselben eingefrorenen Workspace, bevor er `pnpm check:reproducibility` ausführt, was die gepinnte Xec-Engine aufruft. Ein frischer Runner ist weder von einem global installierten Xec noch vom Build-Output eines anderen Jobs abhängig.

Führen Sie die Runtime-Qualifizierung für die Transition einer verwalteten Installation aus:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` pusht ausschließlich den exakten Quell-Branch für die CI; lassen Sie diese Option weg, wenn die Git-Veröffentlichung separat erfolgt. Der unabhängige Build-Vergleich, die CI sowie die native Transition und das Rollback laufen parallel. `.xec/release-policy.mjs` wählt den CI-Executor und die exakten Node-Versionen aus. Dieses Repository verwendet GitHub Actions; das Anwendungs-Deployment setzt GitHub nicht voraus.

Die Qualifizierung bindet jedes Ergebnis an den Kandidaten-Commit, das vorherige Backend, die Policy und die Build-Node-Version. Sie erfordert alle konfigurierten CI-Jobs sowie die native Transition und das Rollback auf jeder konfigurierten Node-Version. Diese Prüfungen lassen Runtime-Updates zu; die npm-Abnahme allein genügt dafür nicht. Eine verloren gegangene Workflow-Dispatch-Antwort wird über ihren gespeicherten Intent abgeglichen; ein Wiederholen des Befehls löst kein Duplikat aus. Ein fehlgeschlagener nativer Lauf bleibt fehlgeschlagen. Prüfen Sie ihn, bevor Sie den GitHub-Lauf explizit erneut anstoßen; Xec beobachtet den neuen Versuch, sobald die Qualifizierung fortgesetzt wird.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Die Vorbereitungsnachweise werden unter `.release-artifacts/qualification/<commit>/preparation/` aufbewahrt: `BUILD.json` der Runtime protokolliert die Erstellung, während `PREPARATION.json`, `sdk/` und `sdk-inventory.json` erst finalisiert werden, nachdem Xec den abgenommenen Batch versiegelt hat. `BUILD.json` allein stellt weder eine Consumer-Abnahme noch eine Veröffentlichungsautorität dar. Das Qualifizierungsverzeichnis bewahrt `qualification.json` mit den Nachweisen jeder Phase sowie `QUALIFICATION.json`, die Runtime- und die SDK-Archive des abgenommenen unabhängigen Builds auf. Beim Fortsetzen werden abgeschlossene Phasen erneut verifiziert und wiederverwendet. Ein unvollständiges Build-Verzeichnis ist keine abgeschlossene Quittung. Ein erneuter Aufruf von `--qualify` setzt diese Runtime-Qualifizierung fort; die Pakete werden dabei nicht veröffentlicht.

`pnpm exec xec release <version> --status` prüft die abgenommenen npm-Archive und Veröffentlichungsquittungen ohne Builds, Workflow-Dispatches oder Änderungen an den Quittungen. Es meldet die Veröffentlichungsbereitschaft, nicht die Bereitschaft zur Runtime-Aktivierung.

Die native CI bewahrt die tatsächlich getesteten Linux-Runtimes auf. Xec lädt sie herunter, verifiziert ihre Quelle, ihren Lauf, ihren Versuch, die Archiv-Prüfsumme und den Runtime-Digest und entpackt sie mit Omnitrons Archiv-Validator. Um ein externes Build-Volume zu verwenden, legen Sie den Release-Checkout, das temporäre Verzeichnis und die Paketmanager-Caches auf dieses Volume. Unter Unix verlangt Xec, dass `.release-artifacts` und sein Versionsverzeichnis echte Verzeichnisse sind, die dem Release-Operator gehören und den Modus `0700` besitzen. Schließen Sie den Vorgang aus diesem Checkout heraus ab, wobei `origin` auf das Projekt-Repository zeigt.

Die Paketvorbereitung testet die CLI und Netron React gemeinsam, das vollständige öffentliche SDK sowie Lumen für sich. Die SSR-, MCP- und Browser-Prüfungen von Lumen verwenden das installierte Paket und seine optionalen Abhängigkeiten. Prüfen Sie `release.json`, die SHA-512-Digests und `NOTES.md` unter `.release-artifacts/<version>/<commit>/`.

Veröffentlichen Sie den versiegelten Batch:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Die Veröffentlichung verifiziert das abgenommene Archiv-Inventar, die kanonischen Producer- und Abnahmequittungen, den Quell-Commit, das Rezept, die Policy und das Dependency-Lockfile. Eine fehlende Abnahme, eine unvollständige Bereinigung oder geänderte Nachweise verhindern die Veröffentlichung. Builds, Consumer-Prüfungen oder das Hashing des Runtime-Baums werden dabei nicht wiederholt; der Veröffentlichungsprozess darf eine andere Node-Version oder Umgebung verwenden als der protokollierte Producer.

Nur der verwaltete Publisher kann die versiegelten Archive hochladen. Der GitHub-Workflow lädt Abhängigkeiten anonym herunter und kann nicht veröffentlichen. Der lokale Operator benötigt den erfolgreichen Source-CI-Push für die exakte Revision auf `main`, selbst bei einem separat vorbereiteten Batch.

### Registry-Zugriff und Wiederherstellung {#browser-approval-for-a-package-batch}

Behalten Sie den ursprünglichen Versions-Commit, das annotierte Tag und das Verzeichnis `.release-artifacts/` bei. Verwenden Sie `pnpm exec xec release "$VERSION" --status`, um festzustellen, welche Schritte noch ausstehen.

| Beobachtung | Nächster Schritt |
| --- | --- |
| `waiting-for-preparation` | Wiederholen Sie das ursprüngliche `--ship --managed-registry` auf demselben Commit, um die erfasste GitHub-Anfrage aufzufinden. |
| `awaiting-acceptance` | Wiederholen Sie `--prepare` für eine lokale Vorbereitung. Xec verwendet die versiegelten Archive wieder. |
| `prepared` | Verwenden Sie `--finish --managed-registry`. Xec prüft den gesamten Batch, bevor das Tag gepusht wird. |
| `partial-publication` | Prüfen Sie die ursprünglichen Upload-Quittungen. Nachdem alle Unklarheiten geklärt sind, verwenden Sie `--resume --managed-registry` mit dem exakten Remote-Tag. |
| `registry-receipts-complete` | Verifizieren Sie mit `--published`. Stellen Sie das GitHub-Release separat wieder her, falls es fehlt. |

Ein unklarer Upload kann bereits erfolgreich gewesen sein. Bestätigen Sie die gespeicherte Version beim Registry-Betreiber, bevor Sie fortfahren. Lassen Sie das Journal unverändert. Ein zweiter Upload ist als Test nicht sicher.

Um ein fehlendes GitHub-Release wiederherzustellen, setzen Sie `CHECKOUT` auf das Stammverzeichnis eines sauberen Checkouts des ursprünglichen Tags mit den ursprünglichen Archiven, Notizen und Quittungen. Der aktuelle Treiber verifiziert das Tag und die heruntergeladenen Archive und kann das GitHub-Release erstellen. Er kann weder Pakete hochladen noch ein bestehendes Release ändern.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Einen nicht eingereichten Entwurf korrigieren {#correct-an-unsubmitted-draft}

Wenn die Qualifizierung nach der lokalen Vorbereitung einen Defekt feststellt, bewahren Sie den vorbereiteten Commit in einem sauberen Checkout desselben Repositorys mit seinen ursprünglichen Archiven auf. Committen Sie den Fix auf `main` und führen Sie anschließend `pnpm exec xec release <version> --supersede <old-checkout>` von `main` aus. Xec verifiziert die alten versiegelten Artefakte, lehnt jedes Publikationsjournal oder Remote-Tag ab und bewahrt das annotierte Objekt unter `refs/release-attempts/` auf, bevor das alte lokale Tag per Compare-and-Swap entfernt wird. Dabei werden niemals eine npm-Version oder eine Remote-Referenz geändert. Wiederholen Sie anschließend die Vorbereitung auf dem neuen Commit. Ein bereits eingereichtes Release muss entweder seine exakten Bytes fortsetzen oder eine neue Version verwenden.

### Verwaltete Controller-Updates {#managed-controller-updates}

Xec koordiniert das Update über die bestehende Lebenszyklus-API von Omnitron. Der Daemon verwaltet Rollenprüfungen, unveränderliche Runtime-Pins, Operationssperren, Fortschritt und Rollback. Xec stoppt keine Dienste über SSH und implementiert keinen eigenen Prozess-Owner.

Bereiten Sie vom qualifizierten Checkout aus ausgewählte registrierte Remote-Nodes für eine veröffentlichte Release-Version vor:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Das Rezept importiert die aufbewahrten nativen Runtimes, stellt passende Varianten im Staging bereit und gibt den dauerhaften Omnitron-Plan zurück. Es aktiviert sie nicht. Prüfen Sie diesen Plan und seine Auswirkungen, bevor Sie ihn anwenden (geben Sie `--release <version>` passend zum geprüften Plan sowie `--managed-registry` an, wenn Sie aus einer verwalteten Registry abrufen):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Um vor der Planung eine veröffentlichte Version zu qualifizieren oder eine Commit-Runtime abzurufen, verwenden Sie `pnpm exec xec update qualify <version>` oder `pnpm exec xec update fetch <commit>`.

Eine blockierte oder unklare Operation behält ihre Quittung bei und gibt einen Exit-Status ungleich null zusammen mit der Begründung des Controllers zurück. Eine Migrations-Inkompatibilität erfordert eine separate Datenbank-Transition; das Rezept umgeht diese Ablehnung nicht.

Verwenden Sie `--request-id <uuid>`, um eine bekannte Planungsanfrage wiederzuverwenden. Nach einer verloren gegangenen Aktivierungsantwort prüfen oder gleichen Sie diese ID ab; spielen Sie eine Aktivierung niemals blind erneut ab. Eine bereits qualifizierte Runtime von einem anderen Builder kann über `--runtime <directory>` angegeben werden. `--cli <executable>` wählt die Fleet-Controller-CLI aus.

Verwenden Sie für einen abgeschlossenen lokalen Entwicklungs-Batch den nativen Befehl local-sync (oder `local-auto`, wenn der Umfang des lokalen Stacks unverändert ist):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Die Vorbereitung liefert eine Übersicht über Supervision, Console und die exakte Auswahl der lokalen Stacks. Das Anwenden des Digests kann diese Anwendungen neu starten; prüfen Sie zuerst den Umfang und die Einschränkungen bei der Wiederherstellung. Nach einer Unterbrechung prüfen Sie den Status. Wenn der Kandidat den geprüften Zustand bereits ausliefert, verwenden Sie `local-sync --review <sha256> --reconcile`; dadurch wird die vollständige Abnahme festgestellt, ohne etwas neu zu starten. Fordern Sie bei Bedarf eine Wiederherstellung mit `local-sync --review <sha256> --rollback` an. Eine abgelaufene Abnahmebeobachtung bleibt unbestätigt und autorisiert für sich genommen keinen weiteren Neustart. Setzen Sie `OMNITRON_DEV_CACHE` oder verwenden Sie `--cache-dir`, um verifizierte Builds zwischen Batches aufzubewahren. Status, Abgleich und Wiederherstellung verwenden aufbewahrte Nachweise wieder und starten keinen Build. Unterstützende lokale Befehle umfassen `local-stage` (Kandidaten-Artefakte ohne Anwendung im Staging ablegen), `local-cleanup` (`--status` zur Prüfung von Build-Caches oder `--installed --status` und `--installed --review <sha256>`, um nicht referenzierte installierte Runtimes unter `$OMNITRON_HOME/runtime/releases/` auszumustern, wobei die 5 neuesten Versionen, kürzlich berührte Verzeichnisbäume sowie aktive/Rollback-/Docker-Referenzen geschützt bleiben), `revalidate` (`stack revalidate --checkout-restart` über eine versiegelte `--reader-commit`-CLI ausführen), `reattest` (den Preserve-Start eines lokalen Projekts bestätigen) sowie `local-sync --reserve-console` / `--discard-console` zur Verwaltung von Console-Container-Reservierungen. Saubere lokale Commits verwenden einen verifizierten eingefrorenen `node_modules`-Baum unter `.runtime-build.lock` wieder, während die Speicherplatzprüfungen für Builds den freien Speicherplatz alle 2 Sekunden abfragen (einschließlich automatischer Erkennung des Backing-Volumes von macOS-Disk-Images; erhöhen Sie die Untergrenze von 1/64 der Kapazität, begrenzt auf 1–8 GiB, mit `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Für unbeaufsichtigte Linux-Deployments und direkte kalte A→C-Host-Systemersetzungen verwenden Sie die vereinheitlichten Deployment-Befehle und den Launcher-Generator:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` übernimmt `kind: 'platform'` (direkte A→C-Linux-Transitionen), `kind: 'owner'` (projektseitig bereitgestelltes `ownerAdapter` mit Host-Ingress-Wartung) und registrierte Stack-Richtlinien (`stackAuto`). `xec host-client` schreibt einen `0700`-Launcher, der Root-Rechte über `runuser` ablegt, um die CLI des registrierten Dienstkontos auszuführen.

Für eine reine Backend-Transition bewahren die folgenden separaten Befehle den Execution-Owner. Xec führt das eigene Node und die eigene CLI des versiegelten Kandidaten aus, damit Zulassungsprüfungen dessen Anforderungen verstehen; `--cli` kann bei diesen lokalen Prüf-/Anwendungsoperationen keine ältere CLI einsetzen:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Diese Befehle behalten den Execution-Owner bei. Eine erforderliche Owner-, Guardian- oder Schema-Transition wird von Omnitron gemeldet und muss ihrem eigenen geprüften Plan folgen; sie wird niemals stillschweigend in ein Backend-Update integriert. Auch die Aktualisierung des Console-Containers ist eine separate Service-Operation, sofern dies durch die Deployment-Konfiguration erforderlich ist.

Die CI-Generalprobe führt das Release über die tatsächliche Xec-CLI gegen eine Loopback-Registry aus. Sie deckt partielle Publikationen, verzögerte Sichtbarkeit, widersprüchliche Digests und exakte Git-Refs ab. Qualifizierungstests decken fehlgeschlagene und übersprungene Jobs, verloren gegangene Dispatch-Antworten, fortgesetzte Builds und unvollständige Nachweise ab. Update-Tests verifizieren, dass die Planung kein Backend aktivieren kann und dass eine unklare Aktivierung nicht wiederholt wird.

## Ein Problem melden {#report-a-problem}

Geben Sie Paketversionen, Node.js-Version, Betriebssystem, erwartetes Verhalten, beobachtetes Verhalten sowie eine minimale Reproduktion in einem [Source-Issue](https://github.com/omnitron-dev/omni/issues/new) an. Melden Sie Dokumentationsprobleme im [Website-Repository](https://github.com/omnitron-dev/website/issues/new). Für Sicherheitsmeldungen folgen Sie bitte der [Sicherheitsrichtlinie](./security.md).

Beiträge unterliegen der MIT-Lizenz des Projekts.
