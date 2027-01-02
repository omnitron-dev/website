---
sidebar_position: 1
id: "de/community/contributing"
slug: "/de/docs/community/contributing"
title: "Mitwirken"
description: "Richten Sie das Quellcode- oder Dokumentations-Repository ein und verifizieren Sie eine gezielte Änderung."
locale: "de"
canonicalId: "community/contributing"
canonicalSha256: "c4cce922706936e8"
---

# Mitwirken {#contributing}

Omnitron pflegt zwei öffentliche Repositories:

| Repository | Inhalte |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, Pakete, Supervisor, CLI und Web-Console |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Diese Dokumentationsseite |

Jedes Repository verfügt über ein eigenes Paket-Manifest und ein eigenes Lockfile. Wählen Sie deren Speicherorte
unabhängig voneinander. Dokumentations-Quellcode-Prüfungen erwarten den Pfad zu einem separat bezogenen
Omni-Checkout als explizites Argument; die Website erkennt diesen nicht anhand eines
übergeordneten Verzeichnisses. Ersetzen Sie die nachfolgenden absoluten Beispielpfade durch Ihre eigenen Pfade.

## An der Runtime arbeiten {#work-on-the-runtime}

Verwenden Sie die [Runtime-Anforderungen](../getting-started/installation.md#prerequisites) für die Pakete, die Sie bauen, sowie die in der `package.json` des Workspace deklarierte pnpm-Version.
Docker wird für Tests benötigt, die externe Dienste nutzen. [Prüfen Sie den Paketzugriff](../getting-started/package-registry.md#access) vor der Installation. Das Projekt leitet Plattform-Pakete und Drittanbieter-Abhängigkeiten über die Omnitron-Registry. Normale Installationen erfordern kein Konto.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Führen Sie vor umfassenden Workspace-Prüfungen die jeweiligen Paketprüfungen aus:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitrons `pnpm -F @omnitron-dev/omnitron typecheck` prüft die Node.js-Implementierung
und jeden Server-Test. `typecheck:tests` führt nur die letztere Prüfung
aus. Server-Fixtures behalten die strikten Einstellungen des Backends bei, mit der
von Vitest verwendeten Modulauflösung. `pnpm -F @omnitron/console typecheck` prüft
die Browser-Implementierung und alle Console-Tests gegen dieselben Prism- und
Browser-Verträge. Diese Befehle laufen im CI-Typecheck-Job des Workspace.
Ein Test, der erfolgreich ausgeführt wird, muss auch seine aktuellen öffentlichen Typen erfüllen;
verbergen Sie veraltete Fixture-Felder oder fehlende Nachweise nicht hinter Type-Casts.

Übergeben Sie Testpfade direkt an pnpm-Skripte, zum Beispiel:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Das Root-Skript `pnpm test` führt die Workspace-Suite aus. `pnpm test:ci` startet ein dediziertes
Compose-Projekt, führt diese Suite aus und entfernt die Testressourcen bei Erfolg oder
Fehlschlag. Die CI führt zusätzlich zu fokussierten Release- und Sicherheits-Gates
die vollständige Suite aus; ein bestandenes fokussiertes Gate ersetzt nicht den vollständigen Durchlauf. Verwenden Sie für wiederholte
lokale Tests stattdessen `pnpm test:up` und `pnpm test:down`. Redis-gestützte Suiten
nutzen auch in der CI echte Testinfrastruktur. `USE_MOCK_REDIS=true` ist ein expliziter
reiner Unit-Modus; ein nicht verfügbares Redis wählt diesen nicht stillschweigend aus. Lesen Sie
[Testen](../testing/index.md), um die Unterschiede zwischen Unit-,
Integrations- und Cross-Runtime-Tests kennenzulernen.

## Abhängigkeiten gemeinsam aktualisieren {#update-dependencies-together}

Aktualisieren Sie Manifeste und das Lockfile in einem isolierten Checkout, bauen und testen Sie anschließend,
bevor Sie ein laufendes Deployment ändern. Verwenden Sie die in `package.json` fixierte Paketmanager-Version;
eine ältere pnpm-Version kann nicht jedes von pnpm 12 erzeugte Lockfile lesen.
Der Workspace hält Auflösungsregeln, Patches und explizite Lifecycle-Skript-Berechtigungen
in `pnpm-workspace.yaml` vor.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Prüfen Sie Major-Version-Migrationen und Peer-Bereiche. Ein transitiver Sicherheits-Override
über eine Major-Version hinweg erfordert Kompatibilitätsprüfungen für die tatsächlich konsumierende API;
das bloße Ändern der Auflösung begründet noch keine Kompatibilität. Behalten Sie die Supply-Chain-Prüfungen
des Paketmanagers bei und prüfen Sie versionsspezifische Ausnahmen. Führen Sie Prüfungen für die
betroffenen Runtime-, Browser- und CLI-Pfade durch.

Der Workspace nutzt das in `pnpm-workspace.yaml` deklarierte Hoisted-pnpm-Layout
(Fixierung von pnpm `12.31.0` in `package.json`, mit Root-`workspaces` und `overrides`
für optionale Bun-Kompatibilität).
Er aktiviert standardmäßige `bundledDependencies`-Archive für die KB-Extraktions-Toolchain:
`ts-morph` und sein Abhängigkeitsbaum werden aus dem getesteten Lockfile gepackt. Dies erhält
die korrigierte glob-Implementierung im veröffentlichten Paket. Konsumenten wählen ihr
eigenes Installationslayout und benötigen die Workspace-Overrides von Omnitron nicht. Installieren Sie bei einer Änderung des Workspace-Layouts
mit `pnpm install --frozen-lockfile` neu; eine lokale
Paketmanager-Konfiguration darf das versionierte Layout nicht überschreiben.

Der Workspace installiert den nativen TypeScript-7-Compiler als `@typescript/native`
und die aktuelle kompatible Compiler-API als `typescript` über den
npm-Alias `@typescript/typescript6`. `tsc` nutzt den nativen Compiler; ESLint und
API-basierte Tooling-Werkzeuge verwenden das Kompatibilitätspaket. Beide sind Entwicklungswerkzeuge
und keine Runtime-Anforderungen für Anwendungen.

`pnpm check:packages` packt jeden öffentlichen Workspace und verifiziert, dass alle deklarierten
Exporte, Typen, eigenständigen Source Maps und Befehls-Einstiegspunkte im Archiv
vorhanden sind (`pnpm exec xec check-packages --archives <inventory.json>` validiert ein
bereits gepacktes Release-Inventar ohne erneutes Packen). Die CI führt dies nach dem
Build aus. Fügen Sie `--install-consumer /absolute/new/directory` hinzu, um die Archive
in drei unabhängigen Installationen zu testen. Die CLI-Runtime und Lumen verwenden jeweils ein normales
`npm install`. Das vollständige SDK wird aus einem frischen Lockfile mit `npm ci` installiert.
Jede Installation verifiziert die Archive und prüft ihre Produktionsabhängigkeiten mit einem Audit.
Die Release-Vorbereitung erfordert dieses Audit sowie die öffentlichen Runtime-Prüfungen, einschließlich
TypeScript-Extraktion und eines SQLite-Journal-Schreib-/Lesevorgangs. Ein nicht verfügbares Audit oder eine
gemeldete Schwachstelle lässt die Vorbereitung fehlschlagen; ein sauberes Workspace-Audit kann diese
Konsumentenprüfung nicht ersetzen.

Wenn eine Bibliothek eine Entwicklungsabhängigkeit einbettet, führen Sie deren genauen Namen in
`package.json#tsup.noExternal` auf und verwenden Sie diese Liste im tsup-Build. Die Quellcode-Prüfung
akzeptiert diese Build-Eingabe; die Archivprüfung lehnt einen JavaScript-Import oder eine
Typdeklaration ab, die das Paket auf der Maschine eines Konsumenten weiterhin erfordern würde.

Netron React stellt sowohl ESM- als auch CommonJS-Deklarationen bereit. Das Testing-Paket
nutzt die native `require(esm)`-Unterstützung von Node.js 22.12+ für seine CommonJS-Einstiegsbedingungen. Validieren Sie
Konsumenten-Anwendungen gegen dieselben Paketartefakte und stellen Sie sicher, dass Titan
auf genau eine Instanz pro Anwendung aufgelöst wird. Bewahren Sie das vorherige Lockfile,
Artefakte und den Zustands-Snapshot für ein Rollback auf. Ein unveränderliches Experiment, das eine
ältere Runtime fixiert, benötigt eine separate Registrierung für eine aktualisierte Umgebung;
das Ersetzen seiner aufgezeichneten Hashes verändert das Experiment, anstatt es zu reproduzieren.

Der Omnitron-Workspace fixiert Xec in seinem Root-Manifest. Paket-Manifeste und das committete Lockfile identifizieren jede Abhängigkeit und ihre Integrität. Die Workspace-Konfiguration deklariert Overrides und Patches. Prüfen Sie beim Reproduzieren älterer Builds das getaggte Release, einschließlich aller unter `vendor/` erfassten Archive. Führen Sie die Abhängigkeits- und Paket-Konsumenten-Prüfungen aus,
wenn Sie diese Eingaben aktualisieren; fügen Sie Omnitron keinen zweiten SSH-Transport hinzu.

Seit Omnitron 0.4.13 erfordert die Backup-Wiederherstellung den
Execution-Ownership-Vertrag von Xec Core 0.13.2. Die Release-Vorbereitung prüft sowohl die deklarierte
Anwendungsabhängigkeit als auch das installierte Paket, bevor Versionen geändert oder
ein Build gestartet wird. Lokale isolierte Builds wiederholen diese Prüfung nach dem Frozen Install.
Wenn Sie diesen Vertrag aktualisieren, veröffentlichen Sie das erforderliche Xec-Paket und aktualisieren Sie das
Lockfile vor der Vorbereitung; ein fehlender Vertrag schlägt explizit fehl. Bestehende versiegelte Archive können weiterhin inspiziert oder veröffentlicht werden,
ohne sie neu zu bauen. Der Repository-Treiber bleibt die fixierte veröffentlichte CLI;
ein lokal gebautes Xec-Binary ist kein Ersatz für einen erforderlichen veröffentlichten Runtime-Vertrag.

Ein Konsument, der gegen Omnitron-Quellcode entwickelt, kann relative `link:`-Abhängigkeiten
in einen Checkout verwenden. Halten Sie dessen Manifeste und Workspace-Overrides in
Übereinstimmung. Der Release-Builder reproduziert dieses Layout mit sauberen Git-Klonen und
prüft, ob jeder Framework-Link in den ausgewählten Klon auflöst. pnpm-12-Lockfiles
enthalten separate YAML-Dokumente für Tooling- und Anwendungspakete;
Release-Tooling liest den Anwendungs-Importer-Graphen über diese Dokumente hinweg.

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

Der Entwicklungsserver gibt seine lokale URL aus. Führen Sie vor dem Einreichen einer Änderung die folgenden Prüfungen
vom Root-Verzeichnis des Website-Repositorys aus:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Der Produktions-Build lehnt defekte Seitenlinks und Anker ab. Testen Sie die Suche
gegen einen Produktions-Build mit `pnpm serve`; der lokale Suchindex wird
während des Builds generiert.

Quellcode-Inventarprüfungen benötigen zusätzlich die in
`src/data/api-index.json` erfasste Omni-Quellcode-Revision. Für eine reine Textänderung erstellen die folgenden Befehle
einen separaten Quellcode-Checkout auf dieser Revision. Führen Sie sie vom Website-Root aus und
wählen Sie ein unbenutztes Zielverzeichnis für `OMNI_SOURCE_DIR`; es muss kein gemeinsames übergeordnetes Verzeichnis
mit der Website teilen:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Diese Inventarprüfungen erfordern weder die Installation noch das Bauen der Omni-Runtime.
Setzen Sie bei einem bestehenden Quellcode-Checkout `OMNI_SOURCE_DIR` auf dessen absoluten Pfad und
verifizieren Sie dessen Commit mit `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD`, bevor Sie
`pnpm check:source "$OMNI_SOURCE_DIR"` vom Website-Root ausführen.

Diese Prüfungen vergleichen Inventare, CLI-Befehle, Paket-Subpfade, Standardwerte,
Dienstnamen und Katalogabdeckung mit dem Quellcode. Sie verifizieren auch den generierten
API-Index gegen den exakten Commit dieses Checkouts. Sie weisen nicht nach, dass jedes
Dokumentationsbeispiel läuft; führen Sie die Beispiele aus, die Sie ändern.

Wenn Sie neuere öffentliche APIs dokumentieren, setzen Sie `OMNI_SOURCE_DIR` auf den sauberen, committeten
Plattform-Checkout, der diese Änderungen enthält. Führen Sie vom Website-Root aus
`pnpm docs:api "$OMNI_SOURCE_DIR"` aus und prüfen Sie den generierten Index zusammen mit den
Leitfaden-Änderungen. Pushen Sie genau diesen Omni-Commit, bevor Sie die Website pushen: Die CI checkt ihn
vor der Verifizierung der Dokumentation aus,
und Deklarationslinks verweisen darauf. Eine unveröffentlichte Quellcode-Revision schlägt beim
Checkout mit `upload-pack: not our ref` fehl; pushen Sie den geprüften Quellcode und führen Sie
die Prüfung erneut aus, ohne die Fixierung zu ändern. Der Website-Renderer und Live-Beispiele verwenden weiterhin
die veröffentlichten Lumen- und Prism-Versionen aus dem Website-Lockfile.

## Eine hilfreiche Seite schreiben {#write-a-useful-page}

Nennen Sie zuerst das Ergebnis und die Voraussetzungen. Verwenden Sie vollständige Dateinamen für
ausführbare Beispiele und kennzeichnen Sie Auszüge als Auszüge. Erklären Sie Konfigurations-Standardwerte,
Fehler, das Lifecycle-Verhalten und den nächsten operativen Schritt dort, wo sie
den Leser betreffen.

- Verwenden Sie normale Satzschreibung, explizite Code-Sprachen und relative Links.
- Halten Sie Verweise auf Drittanbieter relevant für tatsächliche Abhängigkeiten oder Integrationen.
- Verwenden Sie neutrale Beispielnamen und reservierte Beispieldomänen.
- Verlinken Sie auf öffentliche Quellcode-Pfade, die ein frischer Checkout auflösen kann.
- Kennzeichnen Sie Vorschläge als **Design RFC** und grenzen Sie sie von ausgelieferten APIs ab.
- Fügen Sie eine Seite zu `src/data/sidebars.json` hinzu, damit Leser sie entdecken können.

## Den Code ändern {#change-the-code}

Befolgen Sie die bestehenden Konventionen des Pakets und die Repository-Anweisungen. Entfernen Sie während eines
Refactorings überholte Implementierungen, Aliase und deren Aufrufer in derselben
Änderung. Aktualisieren Sie öffentliche Exporte, Tests und Dokumentation gemeinsam und
dokumentieren Sie die Migration, wenn sich der öffentliche Vertrag ändert. Fügen Sie bei einer Fehlerbehebung einen
Regressionstest hinzu, der das fehlgeschlagene Verhalten abdeckt.

Halten Sie reine Typ-Importe explizit und verwenden Sie `.js`-Erweiterungen für relative ESM-Importe.
Verwenden Sie die Lint- und Formatierungskonfiguration des Repositorys.

## Eine Änderung einreichen {#submit-a-change}

Öffnen Sie einen fokussierten Pull Request in dem Repository, das Sie geändert haben. Beschreiben Sie das
Problem, das resultierende Verhalten und die Prüfungen, die Sie tatsächlich ausgeführt haben. Verlinken Sie einen
zugehörigen Dokumentations-PR, wenn Code und Handbuch gemeinsam geändert werden müssen.

Verwenden Sie einen aussagekräftigen Conventional-Commit-Titel, wie zum Beispiel
`fix(titan-cache): invalidate tagged entries` oder
`docs(netron): explain HTTP startup`.

## Release-Prozess {#release-process}

Das Repository verwendet Xec als Scripting-Engine. Führen Sie die eingecheckten Rezepte über die von `pnpm install --frozen-lockfile` installierte, gepinnte CLI aus; `pnpm release` ist derselbe Einstiegspunkt wie `pnpm exec xec release`. Ein temporärer Publisher oder eine persönliche Shell-Einrichtung ist nicht erforderlich.

Die Implementierungen befinden sich in `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` und `update`. Sie registrieren ihre Optionen, Argumente und Update-Unterbefehle direkt bei Xec; es gibt keinen zweiten Argument-Parser und kein alternatives Release-Skript. Verwenden Sie `pnpm exec xec release --help`, `pnpm exec xec update --help` oder `--help` für einen bestimmten Unterbefehl. Unbekannte Optionen, zusätzliche Argumente und widersprüchliche Release-Operationen schlagen fehl, bevor die Aktion ausgeführt wird.

Wählen Sie ausgehend von einem sauberen `main` eine ungenutzte stabile `VERSION` und erfassen Sie die Änderungen unter `## [Unreleased]` in `CHANGELOG.md`. Prüfen Sie das Paket-Inventar und den Plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Der Probelauf prüft die Verfügbarkeit von Remote-Tag und Paketen, ohne die Version zu reservieren. Für ein vollständiges Release führt der designierte Publisher den nächsten Befehl auf dem Operator-Host aus. **Dabei werden der Quellcode und ein Tag gepusht, Pakete veröffentlicht und das GitHub-Release erstellt.** Laufende Dienste bleiben davon unberührt.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` fordert die Linux-Vorbereitung auf GitHub an und wartet auf die erforderlichen Source-CI-Jobs für genau diesen Commit. Xec verifiziert den versiegelten Batch und das Tag, bevor der lokale Publisher den Upload starten kann. Die abschließende Quittung `complete: true` folgt auf die Prüfungen von Archiv, Version, Git-Revision und Release-Notes. `--published` vergleicht die öffentlichen Registry-Metadaten unabhängig von den lokalen Archiven mit dem GitHub-Tag und dem Inventar.

### Lokal vorbereiten {#prepare-a-release-locally}

Für eine separate lokale Vorbereitung und spätere Veröffentlichung beginnen Sie mit dem exakten Quellcode-Commit.

```sh
pnpm exec xec release <version> --prepare
```

Dieser Befehl committet synchronisierte öffentliche Versionen, erstellt und prüft die Paketarchive in einem isolierten Quellcode-Export und legt nach der Consumer-Abnahme ein lokales annotiertes Tag an. Für die Veröffentlichung werden diese abgenommenen Archive verwendet. Der unabhängige Build-Vergleich, die CI sowie die native Transition und das Rollback gehören zur separaten Runtime-Qualifizierung weiter unten; die npm-Veröffentlichung setzt diese Qualifizierung nicht voraus und aktiviert auch keine Installation.

Der Producer erstellt und friert seine Runtime einmalig ein. Xec verpackt jedes öffentliche Paket einmal, fügt seine exakte Quellcode-Provenance hinzu, validiert es (einschließlich eigenständiger Source-Maps innerhalb der gepackten Archive) und bewahrt den resultierenden unveränderlichen Batch vor der Consumer-Abnahme auf. Consumer-Prüfungen lesen genau diese Archiv-Bytes; sie packen niemals einen Ersatz. Dieser Vertrag erfordert veröffentlichte Xec Ops. Für Omnitron 0.4.47 pinnen der Workspace und die CLI kompatible Xec-Pakete in `^0.13.11`. Behalten Sie das eingecheckte Lockfile bei.

Schlägt die Abnahme fehl, wiederholen Sie `--prepare` ausgehend von demselben sauberen Commit und denselben Eingaben. Xec verifiziert `producer.json` und jedes Archiv und führt die Abnahme anschließend in einem frischen reinen Quellcode-Snapshot aus. Dabei werden Verifizierungswerkzeuge installiert, der Producer wird jedoch nicht neu gebaut. Die endgültige `release.json` wird erst geschrieben, nachdem Abnahme und Bereinigung erfolgreich waren. Eine geänderte Eingabe oder ein beschädigtes Archiv führt zu einer expliziten Ablehnung und ist kein Cache-Miss, der stillschweigend einen weiteren Build startet.

Die Runtime-Qualifizierung verifiziert den abgenommenen ersten Build und führt einen weiteren Build aus einem frischen Checkout und einer eingefrorenen Installation durch. Vorbereitung und Runtime-Qualifizierung verwenden daher insgesamt zwei unabhängige saubere Builds. Beide nutzen denselben Commit, dieselbe Node-Version, Plattform, Architektur, gepinnte pnpm-Version und Build-Richtlinie, wobei das Lesen aus dem Build-Cache deaktiviert ist. Die Umgebung wird explizit ersetzt statt überlagert: Erforderliche System-, Tool- und Cache-Einstellungen sowie öffentliche Vite-Eingaben werden ausgewählt; Daemon-Autorität und umgebende Turbo-Zugangsdaten werden ausgeschlossen. Quittungen binden Umgebungs- und Konfigurations-Digests, das eingefrorene Lockfile und die installierte Xec-Driver-Closure, ohne Zugangsdatenwerte aufzuzeichnen. `NODE_OPTIONS` darf Ressourcen- und Diagnoselimits festlegen, jedoch keine externen Loader in den Producer injizieren. Beide Producer führen ausstehende Abhängigkeits-Builds gemäß der eingecheckten pnpm-Richtlinie aus, ohne native Side-Effect-Caches wiederherzustellen. Die versiegelte Runtime, Console und die normalisierten Paketarchive müssen übereinstimmen. Fehlende, geänderte oder inkompatible Vorbereitungsnachweise stoppen die Qualifizierung.
CI- und native Jobs führen weiterhin ihre eigenen zielspezifischen Builds durch. Das eigenständige Gate `pnpm check:reproducibility` führt zwei frische Builds durch, wenn keine Vorbereitung bereitgestellt wird.

Innerhalb jedes Workspace-Builds führt `pnpm build` das Skript `scripts/ci/workspace-build.mjs` aus, fordert `build` und `build:titan` in einem einzigen Turbo-Graphen an und gleicht geplante Tasks sowie Eingabe-Hashes mit `.turbo/runs/*.json` ab, sodass gemeinsame Voraussetzungen einmalig ausgeführt werden, während ihre deklarierte Reihenfolge durchgesetzt bleibt. `pnpm exec xec verify --ci --serial` führt die Verifizierungs-Suite mit `--concurrency=1` und `--workspace-concurrency=1` aus, wenn ressourcenbeschränkte Builder isoliert werden sollen. Der vollständige Workspace-Test-Job schließt diesen Build ab, bevor er `pnpm test:ci --only` mit `TURBO_FORCE=true` startet: Jeder reguläre Pakettest läuft ohne Wiederherstellung zwischengespeicherter Ergebnisse, und seine Build-Voraussetzungen sind bereits vorhanden. Der reguläre Entwicklerbefehl `pnpm test:ci` baut die Voraussetzungen weiterhin mit. Diese Änderungen vermeiden Doppelarbeit; die tatsächliche Release-Laufzeit hängt von den abgeschlossenen lokalen und entfernten Läufen ab.

Der CI-Reproduzierbarkeits-Job installiert denselben eingefrorenen Workspace, bevor er `pnpm check:reproducibility` ausführt, was die gepinnte Xec-Engine aufruft. Ein frischer Runner ist weder von einem global installierten Xec noch von den Build-Ausgaben eines anderen Jobs abhängig.

Führen Sie die Runtime-Qualifizierung für die Transition einer verwalteten Installation aus:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` pusht nur den exakten Quell-Branch für die CI; lassen Sie die Option weg, wenn die Git-Veröffentlichung separat erfolgt. Der unabhängige Build-Vergleich, die CI sowie die native Transition und das Rollback laufen nebenläufig. `.xec/release-policy.mjs` wählt den CI-Executor und die exakten Node-Versionen aus. Dieses Repository nutzt GitHub Actions; das Anwendungs-Deployment erfordert GitHub jedoch nicht.

Die Qualifizierung bindet jedes Ergebnis an den Kandidaten-Commit, das vorherige Backend, die Richtlinie und die Build-Node-Version. Sie erfordert alle konfigurierten CI-Jobs sowie die native Transition und das Rollback auf jeder konfigurierten Node-Version. Diese Prüfungen lassen Runtime-Updates zu; die npm-Abnahme allein genügt dafür nicht. Eine verlorene Antwort auf einen Workflow-Dispatch wird anhand des gespeicherten Intents abgeglichen; ein erneutes Ausführen des Befehls löst kein Duplikat aus. Ein fehlgeschlagener nativer Lauf bleibt fehlgeschlagen. Prüfen Sie ihn, bevor Sie den GitHub-Lauf explizit wiederholen; Xec beobachtet den neuen Versuch, sobald die Qualifizierung fortgesetzt wird.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Vorbereitungsnachweise werden unter `.release-artifacts/qualification/<commit>/preparation/` aufbewahrt: Die `BUILD.json` der Runtime protokolliert die Erstellung, während `PREPARATION.json`, `sdk/` und `sdk-inventory.json` erst finalisiert werden, nachdem Xec den abgenommenen Batch versiegelt hat. `BUILD.json` allein stellt weder eine Consumer-Abnahme noch eine Veröffentlichungsautorität dar. Das Qualifizierungsverzeichnis bewahrt `qualification.json` mit den Nachweisen jeder Stufe sowie die `QUALIFICATION.json`, Runtime- und SDK-Archive des abgenommenen unabhängigen Builds auf. Bei einer Fortsetzung werden abgeschlossene Stufen erneut verifiziert und wiederverwendet. Ein unvollständiges Build-Verzeichnis ist keine abgeschlossene Quittung. Ein erneutes Ausführen von `--qualify` setzt diese Runtime-Qualifizierung fort; es veröffentlicht die Pakete nicht.

`pnpm exec xec release <version> --status` prüft die abgenommenen npm-Archive und Veröffentlichungsquittungen ohne Builds, Workflow-Dispatches oder Quittungsänderungen. Es meldet die Bereitschaft zur Veröffentlichung, nicht die Bereitschaft zur Runtime-Aktivierung.

Die native CI bewahrt die tatsächlich getesteten Linux-Runtimes auf. Xec lädt sie herunter, verifiziert ihre Quelle, den Lauf, den Versuch, die Archiv-Prüfsumme und den Runtime-Digest und entpackt sie mit dem Archiv-Validator von Omnitron. Um ein externes Build-Volume zu verwenden, legen Sie den Release-Checkout, das temporäre Verzeichnis und die Paketmanager-Caches auf diesem Volume ab. Unter Unix verlangt Xec, dass `.release-artifacts` und sein Versionsverzeichnis echte Verzeichnisse sind, die dem Release-Operator gehören und den Modus `0700` besitzen. Schließen Sie den Vorgang aus diesem Checkout ab, wobei `origin` auf das Projekt-Repository zeigt.

Die Paketvorbereitung prüft die CLI und Netron React zusammen, das vollständige öffentliche SDK sowie Lumen eigenständig. Die SSR-, MCP- und Browser-Prüfungen von Lumen verwenden das installierte Paket und seine optionalen Abhängigkeiten. Prüfen Sie `release.json`, die SHA-512-Digests und `NOTES.md` unter `.release-artifacts/<version>/<commit>/`.

Veröffentlichen Sie den versiegelten Batch:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Die Veröffentlichung verifiziert das abgenommene Archiv-Inventar, die kanonischen Producer- und Abnahmequittungen, den Quellcode-Commit, das Rezept, die Richtlinie und das Abhängigkeits-Lockfile. Eine fehlende Abnahme, eine unvollständige Bereinigung oder geänderte Nachweise verhindern die Veröffentlichung. Builds, Consumer-Prüfungen oder das Hashing des Runtime-Baums werden dabei nicht wiederholt; der Veröffentlichungsprozess darf eine andere Node-Version oder Umgebung als der protokollierte Producer verwenden.

Nur der verwaltete Publisher kann die versiegelten Archive hochladen. Der GitHub-Workflow lädt Abhängigkeiten anonym herunter und kann nicht veröffentlichen. Der lokale Operator benötigt den erfolgreichen Source-CI-Push für genau diese Revision auf `main`, selbst bei einem separat vorbereiteten Batch.

### Registry-Zugriff und Wiederherstellung {#browser-approval-for-a-package-batch}

Behalten Sie den ursprünglichen Versions-Commit, den annotierten Tag und das Verzeichnis
`.release-artifacts/`. Verwenden Sie `pnpm exec xec release "$VERSION" --status`, um
zu bestimmen, welche Schritte noch ausstehen.

| Beobachtung | Nächster Schritt |
| --- | --- |
| `waiting-for-preparation` | Wiederholen Sie den ursprünglichen Befehl `--ship --managed-registry` auf demselben Commit, um die aufgezeichnete GitHub-Anfrage zu finden. |
| `awaiting-acceptance` | Wiederholen Sie `--prepare` für eine lokale Vorbereitung. Xec verwendet die versiegelten Archive erneut. |
| `prepared` | Verwenden Sie `--finish --managed-registry`. Xec prüft das gesamte Paket-Batch, bevor der Tag gepusht wird. |
| `partial-publication` | Prüfen Sie die ursprünglichen Upload-Belege. Verwenden Sie nach Klärung etwaiger Unklarheiten `--resume --managed-registry` mit dem exakten Remote-Tag. |
| `registry-receipts-complete` | Überprüfen Sie `--published`. Stellen Sie das GitHub-Release separat wieder her, falls es fehlt. |

Ein unklarer Upload kann bereits erfolgreich gewesen sein. Bestätigen Sie die
gespeicherte Version beim Registry-Betreiber, bevor Sie fortfahren. Lassen Sie das
Journal unverändert. Ein zweiter Upload ist als Test nicht sicher.

Um ein fehlendes GitHub-Release wiederherzustellen, setzen Sie `CHECKOUT` auf das
Stammverzeichnis eines sauberen Checkouts des ursprünglichen Tags mit den
ursprünglichen Archiven, Hinweisen und Belegen. Der aktuelle Treiber verifiziert den
Tag sowie die heruntergeladenen Archive und kann das GitHub-Release erstellen. Er kann
jedoch keine Pakete hochladen oder ein bestehendes Release ändern.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Einen noch nicht eingereichten Entwurf korrigieren {#correct-an-unsubmitted-draft}

Falls bei der Qualifizierung nach der lokalen Vorbereitung ein Fehler gefunden wird,
sichern Sie den vorbereiteten Commit in einem sauberen Checkout desselben Repositorys
mit seinen ursprünglichen Archiven. Committen Sie den Fix auf `main` und führen Sie
anschließend `pnpm exec xec release <version> --supersede <old-checkout>` von `main`
aus. Xec verifiziert die alten versiegelten Artefakte, lehnt jedes
Veröffentlichungsjournal und jeden Remote-Tag ab und bewahrt das annotierte Objekt
unter `refs/release-attempts/` auf, bevor der alte lokale Tag per Compare-and-Swap
entfernt wird. Dabei werden niemals eine npm-Version oder eine Remote-Referenz
geändert. Wiederholen Sie anschließend die Vorbereitung auf dem neuen Commit. Ein
bereits eingereichtes Release muss exakt dieselben Bytes fortsetzen oder eine neue
Version verwenden.

### Verwaltete Controller-Updates {#managed-controller-updates}

Xec koordiniert das Update über die bestehende Lifecycle-API von Omnitron. Der Daemon
verwaltet Rollenprüfungen, unveränderliche Runtime-Pins, Operationssperren, Fortschritt
und Rollback. Xec stoppt keine Dienste über SSH und implementiert keinen weiteren
Prozess-Owner.

Bereiten Sie aus dem qualifizierten Checkout ausgewählte registrierte Remote-Nodes für
eine veröffentlichte Release-Version vor:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Das Rezept importiert die aufbewahrten nativen Runtimes, stellt passende Varianten
bereit und gibt den dauerhaften Omnitron-Plan zurück. Es aktiviert sie noch nicht.
Prüfen Sie diesen Plan und seine Auswirkungen, bevor Sie ihn anwenden (geben Sie
`--release <version>` passend zum geprüften Plan sowie `--managed-registry` an, wenn
Sie aus einer verwalteten Registry abrufen):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Um eine veröffentlichte Version zu qualifizieren oder vor der Planung eine
Commit-Runtime abzurufen, verwenden Sie `pnpm exec xec update qualify <version>` oder
`pnpm exec xec update fetch <commit>`.

Eine blockierte oder unklare Operation behält ihren Beleg und liefert einen
Exit-Status ungleich null mit der Begründung des Controllers zurück. Eine
Migrationsinkompatibilität erfordert eine separate Datenbankumstellung; das Rezept
umgeht diese Ablehnung nicht.

Verwenden Sie `--request-id <uuid>`, um eine bekannte Planungsanfrage
wiederzuverwenden. Nach einer verlorenen Aktivierungsantwort prüfen oder gleichen Sie
diese ID ab; wiederholen Sie eine Aktivierung niemals blind. Eine bereits
qualifizierte Runtime von einem anderen Builder kann über `--runtime <directory>`
bereitgestellt werden. `--cli <executable>` wählt die CLI des Fleet-Controllers aus.

Verwenden Sie für einen abgeschlossenen lokalen Entwicklungs-Batch den nativen
local-sync-Befehl (oder `local-auto`, wenn der Umfang des lokalen Stacks unverändert
ist):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Die Vorbereitung liefert eine Übersicht über Supervision, Console und die exakte
Auswahl der lokalen Stacks. Das Anwenden des Digests kann diese Anwendungen neu
starten; prüfen Sie zuerst den Umfang und die Einschränkungen für die
Wiederherstellung. Prüfen Sie nach einer Unterbrechung den Status. Wenn der Kandidat
den geprüften Zustand bereits bereitstellt, verwenden Sie
`local-sync --review <sha256> --reconcile`; dies stellt die vollständige Abnahme fest,
ohne etwas neu zu starten. Fordern Sie bei Bedarf die Wiederherstellung mit
`local-sync --review <sha256> --rollback` an. Eine abgelaufene Abnahmebeobachtung
bleibt unbestätigt und autorisiert für sich genommen keinen weiteren Neustart. Setzen
Sie `OMNITRON_DEV_CACHE` oder verwenden Sie `--cache-dir`, um verifizierte Builds
zwischen Batches aufzubewahren. Statusprüfung, Abgleich und Wiederherstellung verwenden
aufbewahrte Nachweise erneut und starten keinen Build. Zu den unterstützenden lokalen
Befehlen gehören `local-stage` (Kandidatenartefakte ohne Anwendung bereitstellen),
`local-cleanup` (`--status` zur Prüfung von Build-Caches oder `--installed --status`
und `--installed --review <sha256>`, um nicht referenzierte installierte Runtimes unter
`$OMNITRON_HOME/runtime/releases/` außer Betrieb zu nehmen, während die 5 neuesten
Versionen, kürzlich geänderte Verzeichnisbäume sowie aktive/Rollback-/Docker-Referenzen
geschützt bleiben), `revalidate` (`stack revalidate --checkout-restart` über eine
versiegelte `--reader-commit`-CLI ausführen), `reattest` (den Preserve-Start eines
einzelnen lokalen Projekts bestätigen; sowohl `reattest` als auch `local-auto`
akzeptieren vollständige SHA-1- oder SHA-256-Consumer-Commits passend zum Objektformat
des Repositorys, während `--reader-commit`- und Framework-Commits 40-stellige
SHA-1-Hashes bleiben) sowie `local-sync --reserve-console` / `--discard-console` zur
Verwaltung von Console-Container-Reservierungen. Saubere lokale Commits verwenden einen
verifizierten eingefrorenen `node_modules`-Baum unter `.runtime-build.lock` wieder,
während Speicherplatzprüfungen beim Build alle 2 Sekunden den freien Speicherplatz
abfragen (einschließlich automatischer Erkennung des zugrunde liegenden Volumes bei
macOS-Disk-Images; erhöhen Sie die Untergrenze von 1/64 der Kapazität, begrenzt auf
1–8 GiB, mit `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Verwenden Sie für unbeaufsichtigte Linux-Deployments und direkte kalte
A→C-Hostsystemersetzungen die vereinheitlichten Deployment-Befehle und den
Launcher-Generator:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` verarbeitet `kind: 'platform'` (direkte A→C-Linux-Übergänge),
`kind: 'owner'` (vom Projekt bereitgestellter `ownerAdapter` mit Host-Ingress-Wartung)
sowie registrierte Stack-Richtlinien (`stackAuto`). `xec host-client` schreibt einen
`0700`-Launcher, der über `runuser` Root-Rechte ablegt, um die CLI des registrierten
Dienstkontos auszuführen.

Für eine reine Backend-Umstellung bewahren die folgenden separaten Befehle den
Execution-Owner. Xec führt das eigene Node und die eigene CLI des versiegelten
Kandidaten aus, sodass Zulassungsprüfungen dessen Anforderungen verstehen; `--cli` kann
bei diesen lokalen Check-/Apply-Operationen keine ältere CLI einsetzen:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Diese Befehle behalten den Execution-Owner bei. Eine erforderliche Owner-, Guardian-
oder Schema-Umstellung wird von Omnitron gemeldet und muss ihrem eigenen geprüften Plan
folgen; sie wird niemals stillschweigend in ein Backend-Update integriert. Auch das
Aktualisieren des Console-Containers ist ein separater Dienstvorgang, sofern die
Deployment-Konfiguration dies erfordert.

Der CI-Probelauf führt das Release über die tatsächliche Xec-CLI gegen eine
Loopback-Registry aus. Er deckt teilweise Veröffentlichungen, verzögerte
Sichtbarkeit, widersprüchliche Digests und exakte Git-Refs ab. Qualifizierungstests
prüfen fehlgeschlagene und übersprungene Jobs, verlorene Dispatch-Antworten,
fortgesetzte Builds und unvollständige Nachweise. Update-Tests verifizieren, dass die
Planung kein Backend aktivieren kann und dass eine unklare Aktivierung nicht wiederholt
wird.

## Ein Problem melden {#report-a-problem}

Geben Sie Paketversionen, die Node.js-Version, das Betriebssystem, das erwartete
Verhalten, das beobachtete Verhalten sowie eine minimale Reproduktion in einem
[Quellcode-Issue](https://github.com/omnitron-dev/omni/issues/new) an. Melden Sie
Dokumentationsprobleme im
[Website-Repository](https://github.com/omnitron-dev/website/issues/new). Befolgen Sie
für Sicherheitsmeldungen die [Sicherheitsrichtlinie](./security.md).

Beiträge unterliegen der MIT-Lizenz des Projekts.
