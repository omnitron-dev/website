---
sidebar_position: 1
id: "de/community/contributing"
slug: "/de/docs/community/contributing"
title: "Mitwirken"
description: "Richten Sie das Quellcode- oder Dokumentations-Repository ein und verifizieren Sie eine gezielte Änderung."
locale: "de"
canonicalId: "community/contributing"
canonicalSha256: "4caf7885fb7e61fe"
---

# Mitwirken {#contributing}

Omnitron pflegt zwei öffentliche Repositories:

| Repository | Inhalte |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, Pakete, Supervisor, CLI und Webkonsole |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Diese Dokumentationsseite |

Jedes Repository besitzt ein eigenes Paketmanifest und eine eigene Lockfile. Wählen Sie deren Speicherorte
unabhängig voneinander. Quellcode-Prüfungen der Dokumentation erwarten den Pfad zu einem separat bezogenen
Omni-Checkout als explizites Argument; die Website erkennt ihn nicht automatisch aus einem
übergeordneten Verzeichnis. Ersetzen Sie die untenstehenden absoluten Beispielpfade durch Ihre eigenen Pfade.

## An der Runtime arbeiten {#work-on-the-runtime}

Verwenden Sie die [Runtime-Anforderungen](../getting-started/installation.md#prerequisites) für die Pakete, die Sie bauen, sowie die in der `package.json` des Workspaces deklarierte pnpm-Version.
Docker ist für Tests erforderlich, die externe Dienste nutzen. [Prüfen Sie den Paketzugriff](../getting-started/package-registry.md#access) vor der Installation. Das Projekt leitet Plattform-Pakete und Abhängigkeiten von Drittanbietern über die Omnitron-Registry. Normale Installationen erfordern kein Konto.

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
und jeden Server-Test. `typecheck:tests` führt die letztgenannte Prüfung
eigenständig aus. Server-Fixtures behalten die strikten Einstellungen des Backends bei, mit der
von Vitest verwendeten Modulauflösung. `pnpm -F @omnitron/console typecheck` prüft
die Browser-Implementierung und alle Console-Tests gegen dieselben Prism- und
Browser-Verträge. Diese Befehle laufen im CI-Typecheck-Job des Workspaces.
Ein Test, der erfolgreich ausgeführt wird, muss auch seine aktuellen öffentlichen Typen erfüllen;
verstecken Sie keine veralteten Fixture-Felder oder fehlende Nachweise hinter Typ-Casts.

Übergeben Sie Testpfade direkt an pnpm-Skripte, zum Beispiel:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Das Root-Skript `pnpm test` führt die Workspace-Testsuite aus. `pnpm test:ci` startet ein dediziertes
Compose-Projekt, führt diese Suite aus und entfernt die Testressourcen bei Erfolg oder
Fehlschlag. Die CI führt zusätzlich zu gezielten Release- und Sicherheits-Gates die vollständige Suite aus;
ein bestandenes gezieltes Gate ersetzt nicht den vollständigen Durchlauf. Für wiederholte
lokale Tests verwenden Sie stattdessen `pnpm test:up` und `pnpm test:down`. Redis-gestützte Suites
nutzen auch in der CI eine echte Testinfrastruktur. `USE_MOCK_REDIS=true` ist ein expliziter
reiner Unit-Modus; ein nicht verfügbares Redis wählt diesen nicht stillschweigend aus. Lesen Sie
[Testen](../testing/index.md) für die Unterschiede zwischen Unit-,
Integrations- und Cross-Runtime-Tests.

## Abhängigkeiten gemeinsam aktualisieren {#update-dependencies-together}

Aktualisieren Sie Manifeste und die Lockfile in einem isolierten Checkout und führen Sie anschließend Build und Tests aus,
bevor Sie ein laufendes Deployment ändern. Verwenden Sie die in `package.json` festgelegte Paketmanager-Version;
ein älteres pnpm kann nicht jede von pnpm 12 erzeugte Lockfile lesen.
Der Workspace hält Auflösungsregeln, Patches und explizite Berechtigungen für Lifecycle-Skripte
in `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Überprüfen Sie Major-Version-Migrationen und Peer-Bereiche. Ein transitives Sicherheits-Override
über eine Major-Version hinweg erfordert Kompatibilitätsprüfungen für die tatsächlich konsumierende API;
eine Änderung der Auflösung allein weist noch keine Kompatibilität nach. Behalten Sie die Supply-Chain-Prüfungen
des Paketmanagers bei und prüfen Sie versionsspezifische Ausnahmen. Führen Sie Prüfungen für die
betroffenen Runtime-, Browser- und CLI-Pfade aus.

Der Workspace verwendet das in `pnpm-workspace.yaml` deklarierte Hoisted-pnpm-Layout.
Es aktiviert standardmäßige `bundledDependencies`-Archive für die KB-Extraktions-Toolchain:
`ts-morph` und sein Abhängigkeitsbaum werden aus der getesteten Lockfile gepackt. Dadurch bleibt
die korrigierte Glob-Implementierung im veröffentlichten Paket erhalten. Konsumenten wählen ihr
eigenes Installationslayout und benötigen keine Workspace-Overrides von Omnitron. Installieren Sie bei einer Änderung
des Workspace-Layouts mit `pnpm install --frozen-lockfile` neu; eine lokale
Paketmanager-Konfiguration darf das getrackte Layout nicht überschreiben.

Der Workspace installiert den nativen TypeScript-7-Compiler als `@typescript/native`
und die aktuelle kompatible Compiler-API als `typescript` über den
npm-Alias `@typescript/typescript6`. `tsc` verwendet den nativen Compiler; ESLint und
API-basiertes Tooling nutzen das Kompatibilitätspaket. Beide sind Entwicklungswerkzeuge und
keine Runtime-Anforderungen für Anwendungen.

`pnpm check:packages` packt jeden öffentlichen Workspace und verifiziert, dass alle deklarierten
Exporte, Typen und Befehls-Einstiegspunkte im Archiv vorhanden sind. Die CI führt dies nach dem
Build aus. Fügen Sie `--install-consumer /absolute/new/directory` hinzu, um die Archive
in drei unabhängigen Installationen zu testen. Die CLI-Runtime und Lumen nutzen jeweils ein gewöhnliches
`npm install`. Das vollständige SDK installiert aus einer frischen Lockfile mit `npm ci`.
Jede Installation verifiziert die Archive und prüft ihre Produktionsabhängigkeiten mit einem Audit.
Die Release-Vorbereitung erfordert dieses Audit und die öffentlichen Runtime-Prüfungen, einschließlich
TypeScript-Extraktion und eines SQLite-Journal-Schreib-/Lesevorgangs. Ein nicht verfügbares Audit oder eine
gemeldete Sicherheitslücke lässt die Vorbereitung fehlschlagen; ein sauberes Workspace-Audit kann diese
Konsumentenprüfung nicht ersetzen.

Wenn eine Bibliothek eine Entwicklungsabhängigkeit einbettet, führen Sie deren genauen Namen in
`package.json#tsup.noExternal` auf und verwenden Sie diese Liste im tsup-Build. Die Quellcode-Prüfung
akzeptiert diese Build-Eingabe; die Archiv-Prüfung weist einen JavaScript-Import oder eine
Typdeklaration zurück, die das Paket auf dem Rechner eines Konsumenten noch erfordern würde.

Netron React liefert sowohl ESM- als auch CommonJS-Deklarationen. Das Testing-Paket
nutzt die native `require(esm)`-Unterstützung von Node.js 22.12+ für seine CommonJS-Einstiegsbedingungen. Validieren Sie
Konsumenten-Anwendungen gegen dieselben Paketartefakte und stellen Sie sicher, dass Titan
auf genau eine Instanz pro Anwendung aufgelöst wird. Bewahren Sie die vorherige Lockfile,
Artefakte und den Zustands-Snapshot für ein Rollback auf. Ein unveränderliches Experiment, das
eine ältere Runtime festpinnt, benötigt eine separate Registrierung für eine aktualisierte Umgebung;
das Ersetzen seiner aufgezeichneten Hashes verändert das Experiment, anstatt es zu reproduzieren.

Der Omnitron-Workspace pinnt Xec in seinem Root-Manifest. Paketmanifeste und die committete Lockfile identifizieren jede Abhängigkeit und deren Integrität. Die Workspace-Konfiguration deklariert Overrides und Patches. Prüfen Sie das getaggte Release bei der Reproduktion älterer Builds, einschließlich aller unter `vendor/` erfassten Archive. Führen Sie die Abhängigkeits- und Paket-Konsumenten-Prüfungen aus,
wenn Sie diese Eingaben aktualisieren; fügen Sie Omnitron keinen zweiten SSH-Transport hinzu.

Seit Omnitron 0.4.13 erfordert die Backup-Wiederherstellung den Execution-Ownership-Vertrag von Xec Core 0.13.2.
Die Release-Vorbereitung prüft sowohl die deklarierte
Anwendungsabhängigkeit als auch das installierte Paket, bevor Versionen geändert oder
ein Build gestartet wird. Lokale isolierte Builds wiederholen diese Prüfung nach einem Frozen-Install.
Wenn Sie diesen Vertrag aktualisieren, veröffentlichen Sie das erforderliche Xec-Paket und aktualisieren Sie die
Lockfile vor der Vorbereitung; ein fehlender Vertrag schlägt explizit fehl. Bestehende versiegelte Archive können weiterhin inspiziert oder veröffentlicht werden,
ohne sie neu zu bauen. Der Repository-Treiber bleibt die festgepinnte veröffentlichte CLI;
eine lokal gebaute Xec-Binärdatei ist kein Ersatz für einen erforderlichen veröffentlichten Runtime-Vertrag.

Ein Konsument, der gegen Omnitron-Quellcode entwickelt, kann relative `link:`-Abhängigkeiten
in einen Checkout verwenden. Halten Sie dessen Manifeste und Workspace-Overrides in
Übereinstimmung. Der Release-Builder reproduziert dieses Layout mit sauberen Git-Klonen und
prüft, dass jeder Framework-Link in den ausgewählten Klon aufgelöst wird. pnpm-12-Lockfiles
enthalten separate YAML-Dokumente für Tooling- und Anwendungspakete;
das Release-Tooling liest den Anwendungs-Importer-Graphen über diese Dokumente hinweg.

## An der Dokumentation arbeiten {#work-on-the-documentation}

Klonen Sie die Website in ein Verzeichnis Ihrer Wahl. Ein Omni-Checkout ist nicht erforderlich,
um die Seite mit ihrem veröffentlichten Renderer zu installieren, in der Vorschau anzuzeigen oder zu bauen:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Der Entwicklungsserver gibt seine lokale URL aus. Führen Sie die folgenden Prüfungen aus dem
Root-Verzeichnis des Website-Repositories aus, bevor Sie eine Änderung einreichen:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Der Produktions-Build weist fehlerhafte Seitenlinks und Anker zurück. Testen Sie die Suche
gegen einen Produktions-Build mit `pnpm serve`; der lokale Suchindex wird
während des Builds generiert.

Quellen-Inventarprüfungen benötigen zusätzlich die in
`src/data/api-index.json` hinterlegte Omni-Quellcode-Revision. Für eine reine Textänderung erstellen die folgenden Befehle
einen separaten Quellcode-Checkout dieser Revision. Führen Sie sie vom Website-Root aus und
wählen Sie ein ungenutztes Zielverzeichnis für `OMNI_SOURCE_DIR`; es muss kein übergeordnetes Verzeichnis
mit der Website teilen:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Diese Inventarprüfungen erfordern weder die Installation noch das Bauen der Omni-Runtime.
Für einen bestehenden Quellcode-Checkout setzen Sie `OMNI_SOURCE_DIR` auf dessen absoluten Pfad und
verifizieren Sie seinen Commit mit `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD`, bevor Sie
`pnpm check:source "$OMNI_SOURCE_DIR"` vom Website-Root ausführen.

Diese Prüfungen vergleichen Inventare, CLI-Befehle, Paket-Subpfade, Standardwerte,
Dienstnamen und Katalogabdeckung mit dem Quellcode. Sie verifizieren außerdem den generierten
API-Index gegen den exakten Commit dieses Checkouts. Sie weisen nicht nach, dass jedes
Dokumentationsbeispiel läuft; führen Sie die von Ihnen geänderten Beispiele selbst aus.

Wenn Sie neuere öffentliche APIs dokumentieren, setzen Sie `OMNI_SOURCE_DIR` auf den sauberen, committeten
Plattform-Checkout, der diese Änderungen enthält. Führen Sie vom Website-Root aus
`pnpm docs:api "$OMNI_SOURCE_DIR"` aus und überprüfen Sie den generierten Index zusammen mit den
Änderungen am Leitfaden. Pushen Sie genau diesen Omni-Commit, bevor Sie die Website pushen: Die CI checkt ihn
vor der Verifizierung der Dokumentation aus,
und Deklarationslinks verweisen darauf. Eine unveröffentlichte Quellcode-Revision schlägt beim
Checkout mit `upload-pack: not our ref` fehl; pushen Sie den geprüften Quellcode und führen Sie
die Prüfung erneut aus, ohne den Pin zu ändern. Der Seiten-Renderer und Live-Beispiele verwenden weiterhin
die veröffentlichten Lumen- und Prism-Versionen aus der Website-Lockfile.

## Eine hilfreiche Seite schreiben {#write-a-useful-page}

Nennen Sie zuerst das Ergebnis und die Voraussetzungen. Verwenden Sie vollständige Dateinamen für
ausführbare Beispiele und kennzeichnen Sie Auszüge ausdrücklich als Auszüge. Erklären Sie Konfigurations-Standardwerte,
Fehler, das Lifecycle-Verhalten und den nächsten operativen Schritt, wo
sie für die Lesenden relevant sind.

- Verwenden Sie Standardsatzschreibweise (Sentence Case), explizite Code-Sprachen und relative Links.
- Halten Sie Verweise auf Drittanbieter auf tatsächliche Abhängigkeiten oder Integrationen beschränkt.
- Verwenden Sie neutrale Beispielnamen und reservierte Beispieldomains.
- Verlinken Sie auf öffentliche Quellcode-Pfade, die ein frischer Checkout auflösen kann.
- Kennzeichnen Sie Vorschläge als **Design RFC** und grenzen Sie sie von ausgelieferten APIs ab.
- Fügen Sie eine Seite zu `src/data/sidebars.json` hinzu, damit Lesende sie entdecken können.

## Den Code ändern {#change-the-code}

Befolgen Sie die bestehenden Konventionen des Pakets und die Repository-Anweisungen. Entfernen Sie bei einem
Refactoring ersetzte Implementierungen, Aliase und deren Aufrufer in
derselben Änderung. Aktualisieren Sie öffentliche Exporte, Tests und Dokumentation gemeinsam und
dokumentieren Sie die Migration, wenn sich der öffentliche Vertrag ändert. Fügen Sie bei einer Fehlerbehebung einen
Regressionstest hinzu, der das fehlgeschlagene Verhalten abdeckt.

Halten Sie reine Typ-Importe explizit und verwenden Sie `.js`-Erweiterungen für relative ESM-Importe.
Verwenden Sie die Lint- und Formatierungskonfiguration des Repositories.

## Eine Änderung einreichen {#submit-a-change}

Öffnen Sie einen fokussierten Pull Request in dem Repository, das Sie geändert haben. Beschreiben Sie das
Problem, das resultierende Verhalten und die Prüfungen, die Sie tatsächlich ausgeführt haben. Verlinken Sie einen
zugehörigen Dokumentations-PR, wenn Code und Handbuch gemeinsam geändert werden müssen.

Verwenden Sie einen aussagekräftigen Conventional-Commit-Titel, wie
`fix(titan-cache): invalidate tagged entries` oder
`docs(netron): explain HTTP startup`.

## Release-Prozess {#release-process}

Das Repository verwendet Xec als Scripting-Engine. Führen Sie die eingecheckten Rezepte über
das durch `pnpm install --frozen-lockfile` installierte, gepinnte CLI aus; `pnpm release` ist
derselbe Einstiegspunkt wie `pnpm exec xec release`. Es sind weder ein temporärer Publisher noch
eine persönliche Shell-Konfiguration erforderlich.

Die Implementierungen befinden sich in `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce` und `update`. Sie registrieren ihre Optionen, Argumente
und Update-Unterbefehle direkt bei Xec; es gibt keinen zweiten Argument-Parser und kein
alternatives Release-Skript. Verwenden Sie `pnpm exec xec release --help`,
`pnpm exec xec update --help` oder `--help` für einen bestimmten Unterbefehl. Unbekannte Optionen,
zusätzliche Argumente und widersprüchliche Release-Operationen schlagen bereits vor der Ausführung fehl.

Wählen Sie ausgehend von einem sauberen `main` eine noch nicht verwendete stabile `VERSION` und erfassen Sie die Änderungen
unter `## [Unreleased]` in `CHANGELOG.md`. Prüfen Sie das Paket-Inventar und den Plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Der Trockenlauf prüft die Verfügbarkeit des Remote-Tags und der Pakete, ohne die
Version zu reservieren. Für ein vollständiges Release führt der vorgesehene Publisher den nächsten
Befehl auf dem Operator-Host aus. **Dadurch werden Quellcode und Tag gepusht,
Pakete veröffentlicht und das GitHub-Release erstellt.** Laufende Dienste bleiben dabei unberührt.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` fordert die Linux-Vorbereitung auf GitHub an und wartet auf die erforderlichen
Quellcode-CI-Jobs für genau diesen Commit. Xec verifiziert den versiegelten Batch und das
Tag, bevor der lokale Publisher den Upload durchführen kann. Die abschließende Quittung `complete: true`
folgt auf Prüfungen von Archiv, Version, Git-Revision und Release Notes.
`--published` vergleicht die Metadaten der öffentlichen Registry unabhängig von den lokalen Archiven
mit dem GitHub-Tag und dem Inventar.

### Lokal vorbereiten {#prepare-a-release-locally}

Für eine getrennte lokale Vorbereitung und spätere Veröffentlichung beginnen Sie mit genau dem
betreffenden Quell-Commit.

```sh
pnpm exec xec release <version> --prepare
```

Dieser Befehl committet synchronisierte öffentliche Versionen, baut und prüft die Paketarchive
in einem isolierten Quell-Export und erstellt nach der Consumer-Abnahme ein lokales
annotiertes Tag. Die Veröffentlichung verwendet genau diese abgenommenen Archive. Unabhängiger Build-Vergleich,
CI sowie native Transition und Rollback gehören zur separaten Runtime-Qualifikation
weiter unten; die npm-Veröffentlichung setzt diese Qualifikation nicht voraus und
aktiviert auch keine Installation.

Der Producer baut und friert seine Runtime einmalig ein. Xec packt jedes öffentliche Paket
genau einmal, fügt seine exakte Quell-Provenienz hinzu, validiert es und bewahrt den entstehenden
unveränderlichen Batch vor der Consumer-Abnahme auf. Consumer-Prüfungen lesen genau diese
Archiv-Bytes; sie packen niemals einen Ersatz. Dieser Vertrag setzt veröffentlichte
Xec Ops voraus. Für Omnitron 0.4.43 pinnen der Workspace und das CLI kompatible Xec-Pakete
auf `^0.13.10`. Behalten Sie das eingecheckte Lockfile bei.

Wenn die Abnahme fehlschlägt, wiederholen Sie `--prepare` ausgehend von demselben sauberen Commit und denselben Eingaben.
Xec verifiziert `producer.json` und jedes Archiv und führt die Abnahme anschließend in einem frischen
reinen Quell-Snapshot aus. Dabei werden Verifizierungstools installiert, der Producer jedoch nicht neu
gebaut. Die abschließende `release.json` wird erst geschrieben, nachdem Abnahme und Bereinigung
erfolgreich waren. Eine geänderte Eingabe oder ein beschädigtes Archiv führt zu einer expliziten Ablehnung
und nicht zu einem Cache-Miss, der stillschweigend einen weiteren Build startet.

Die Runtime-Qualifikation verifiziert den abgenommenen ersten Build und führt einen weiteren
Build aus einem frischen Checkout und einer eingefrorenen Installation durch. Vorbereitung und
Runtime-Qualifikation verwenden somit insgesamt zwei unabhängige saubere Builds. Beide nutzen denselben Commit, dieselbe Node-Version,
Plattform, Architektur, das gepinnte pnpm und dieselbe Build-Policy, wobei Build-Cache-Lesevorgänge
deaktiviert sind. Die Umgebung wird explizit ersetzt statt überlagert: erforderliche
System-, Tool- und Cache-Einstellungen sowie öffentliche Vite-Eingaben werden gezielt ausgewählt; Daemon-Autorität
und umgebungsseitige Turbo-Zugangsdaten werden ausgeschlossen. Quittungen binden Umgebungs- und
Konfigurations-Digests, das eingefrorene Lockfile sowie die installierte Xec-Treiber-Closure,
ohne Zugangsdatenwerte aufzuzeichnen. `NODE_OPTIONS` darf Ressourcen- und Diagnose-Limits
setzen, aber keine externen Loader in den Producer injizieren. Beide Producer führen
ausstehende Abhängigkeits-Builds unter der eingecheckten pnpm-Policy aus, ohne native Side-Effect-Caches wiederherzustellen. Die versiegelte Runtime, die Console
und die normalisierten Paketarchive müssen übereinstimmen. Fehlende, geänderte oder inkompatible
Vorbereitungsnachweise stoppen die Qualifikation.
CI- und native Jobs führen weiterhin ihre eigenen zielspezifischen Builds aus. Das eigenständige
Gate `pnpm check:reproducibility` führt zwei frische Builds durch, wenn keine Vorbereitung
bereitgestellt wird.

Innerhalb jedes Workspace-Builds fordert `pnpm build` sowohl `build` als auch `build:titan` in
einem einzigen Turbo-Graphen an, sodass gemeinsame Voraussetzungen einmal ausgeführt werden, während ihre deklarierte
Reihenfolge weiterhin durchgesetzt wird. Der vollständige Workspace-Test-Job schließt diesen Build ab, bevor er
`pnpm test:ci --only` mit `TURBO_FORCE=true` ausführt: Jeder normale Pakettest läuft
ohne Wiederherstellung zwischengespeicherter Ergebnisse, und seine Build-Voraussetzungen sind bereits vorhanden.
Der reguläre Entwicklerbefehl `pnpm test:ci` baut weiterhin die Voraussetzungen. Diese Änderungen
beseitigen doppelte Arbeit; die gesamte Release-Dauer hängt von den abgeschlossenen
lokalen und Remote-Läufen ab.

Der CI-Reproduzierbarkeits-Job installiert denselben eingefrorenen Workspace, bevor er
`pnpm check:reproducibility` ausführt, das die gepinnte Xec-Engine aufruft. Ein frischer Runner
ist weder auf ein global installiertes Xec noch auf die Build-Ausgabe eines anderen Jobs angewiesen.

Führen Sie die Runtime-Qualifikation für die Transition einer verwalteten Installation aus:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` pusht nur genau den Quell-Branch für die CI; lassen Sie es weg, wenn die Git-Veröffentlichung
separat gehandhabt wird. Unabhängiger Build-Vergleich, CI sowie native
Transition und Rollback laufen parallel. `.xec/release-policy.mjs` wählt den CI-Executor
und die exakten Node-Versionen aus. Dieses Repository verwendet GitHub Actions; für das
Application-Deployment ist GitHub nicht erforderlich.

Die Qualifikation bindet jedes Ergebnis an den Kandidaten-Commit, das vorherige Backend,
die Policy und die Build-Node-Version. Sie erfordert alle konfigurierten CI-Jobs sowie native Transition
und Rollback auf jeder konfigurierten Node-Version. Diese Prüfungen lassen Runtime-Updates zu; die npm-Abnahme
allein genügt dafür nicht. Eine verloren gegangene Workflow-Dispatch-Antwort wird über
die gespeicherte Absicht abgeglichen; das Wiederholen des Befehls löst kein Duplikat aus.
Ein fehlgeschlagener nativer Lauf bleibt fehlgeschlagen. Untersuchen Sie ihn, bevor Sie den
GitHub-Lauf explizit erneut versuchen; Xec beobachtet den neuen Versuch, wenn die Qualifikation fortgesetzt wird.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Vorbereitungsnachweise werden unter
`.release-artifacts/qualification/<commit>/preparation/` aufbewahrt: `BUILD.json` der Runtime
protokolliert die Erstellung, während `PREPARATION.json`, `sdk/` und `sdk-inventory.json`
erst finalisiert werden, nachdem Xec den abgenommenen Batch versiegelt hat. `BUILD.json` allein
stellt weder eine Consumer-Abnahme noch eine Veröffentlichungsautorisierung dar. Das Qualifikationsverzeichnis bewahrt
`qualification.json` mit den Nachweisen jeder Phase sowie `QUALIFICATION.json`, Runtime- und
SDK-Archive des abgenommenen unabhängigen Builds auf. Bei einer Fortsetzung werden abgeschlossene
Phasen erneut verifiziert und wiederverwendet. Ein unvollständiges Build-Verzeichnis ist keine abgeschlossene
Quittung. Ein erneutes Ausführen von `--qualify` setzt diese Runtime-Qualifikation fort; es veröffentlicht
die Pakete nicht.

`pnpm exec xec release <version> --status` prüft die abgenommenen npm-Archive und
Veröffentlichungsquittungen ohne Builds, Workflow-Dispatches oder Quittungsänderungen. Es
meldet die Veröffentlichungsbereitschaft, nicht die Bereitschaft zur Runtime-Aktivierung.

Die native CI bewahrt die tatsächlich getesteten Linux-Runtimes auf. Xec lädt sie herunter, verifiziert
Quelle, Lauf, Versuch, Archiv-Prüfsumme und Runtime-Digest und entpackt sie
mit Omnitrons Archiv-Validator. Um ein externes Build-Volume zu nutzen, legen Sie den
Release-Checkout, das temporäre Verzeichnis und die Paketmanager-Caches auf dieses Volume.
Unter Unix verlangt Xec, dass `.release-artifacts` und sein Versionsverzeichnis echte
Verzeichnisse im Eigentum des Release-Operators mit dem Modus `0700` sind. Schließen Sie den Vorgang aus diesem
Checkout ab, wobei `origin` auf das Projekt-Repository zeigt.

Die Paketvorbereitung testet das CLI und Netron React zusammen, das vollständige
öffentliche SDK sowie Lumen eigenständig. Die SSR-, MCP- und Browser-Prüfungen von Lumen verwenden das
installierte Paket und seine optionalen Abhängigkeiten. Prüfen Sie `release.json`, die
SHA-512-Digests und `NOTES.md` unter `.release-artifacts/<version>/<commit>/`.

Veröffentlichen Sie den versiegelten Batch:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

Die Veröffentlichung verifiziert das abgenommene Archiv-Inventar, die kanonischen Producer- und
Abnahmequittungen, den Quell-Commit, das Rezept, die Policy und das Abhängigkeits-Lockfile. Eine fehlende
Abnahme, eine unvollständige Bereinigung oder geänderte Nachweise verhindern die Veröffentlichung. Builds,
Consumer-Prüfungen oder Runtime-Tree-Hashing werden dabei nicht wiederholt; der Veröffentlichungsprozess
kann eine andere Node-Version oder Umgebung als der protokollierte Producer verwenden.

Nur der verwaltete Publisher kann die versiegelten Archive hochladen. Der GitHub-Workflow
lädt Abhängigkeiten anonym herunter und kann nicht veröffentlichen. Der lokale
Operator benötigt den erfolgreichen Quellcode-CI-Push für exakt diese Revision auf
`main`, auch bei einem separat vorbereiteten Batch.

### Registry-Zugriff und Wiederherstellung {#browser-approval-for-a-package-batch}

Behalten Sie den ursprünglichen Versions-Commit, das annotierte Tag und das Verzeichnis `.release-artifacts/` bei. Verwenden Sie `pnpm exec xec release "$VERSION" --status`, um festzustellen, welche Schritte noch ausstehen.

| Beobachtung | Nächster Schritt |
| --- | --- |
| `waiting-for-preparation` | Wiederholen Sie das ursprüngliche `--ship --managed-registry` auf demselben Commit, um die aufgezeichnete GitHub-Anfrage aufzufinden. |
| `awaiting-acceptance` | Wiederholen Sie `--prepare` für eine lokale Vorbereitung. Xec verwendet die versiegelten Archive erneut. |
| `prepared` | Verwenden Sie `--finish --managed-registry`. Xec prüft den gesamten Batch, bevor das Tag gepusht wird. |
| `partial-publication` | Prüfen Sie die ursprünglichen Upload-Quittungen. Nachdem alle Unklarheiten geklärt wurden, verwenden Sie `--resume --managed-registry` mit dem exakten Remote-Tag. |
| `registry-receipts-complete` | Überprüfen Sie `--published`. Stellen Sie das GitHub-Release separat wieder her, falls es fehlt. |

Ein unklarer Upload kann bereits erfolgreich gewesen sein. Bestätigen Sie die gespeicherte Version beim Registry-Betreiber, bevor Sie fortfahren. Lassen Sie das Journal unverändert. Ein zweiter Upload ist als Test nicht sicher.

Um ein fehlendes GitHub-Release wiederherzustellen, setzen Sie `CHECKOUT` auf das Stammverzeichnis eines sauberen Checkouts des ursprünglichen Tags samt dessen ursprünglichen Archiven, Hinweisen und Quittungen. Der aktuelle Treiber verifiziert das Tag sowie die heruntergeladenen Archive und kann das GitHub-Release erstellen. Er kann keine Pakete hochladen oder ein bestehendes Release ändern.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Nicht eingereichten Entwurf korrigieren {#correct-an-unsubmitted-draft}

Wenn die Qualifizierung nach der lokalen Vorbereitung einen Fehler feststellt, bewahren Sie den vorbereiteten Commit in einem sauberen Checkout desselben Repositorys samt seinen ursprünglichen Archiven auf. Committen Sie den Fix auf `main` und führen Sie anschließend `pnpm exec xec release <version> --supersede <old-checkout>` von `main` aus. Xec verifiziert die alten versiegelten Artefakte, lehnt jedes Publikations-Journal oder Remote-Tag ab und sichert das annotierte Objekt unter `refs/release-attempts/`, bevor es das alte lokale Tag per Compare-and-Swap entfernt. Es ändert niemals eine npm-Version oder Remote-Referenz. Wiederholen Sie danach die Vorbereitung auf dem neuen Commit. Ein bereits eingereichtes Release muss mit exakt denselben Bytes fortgesetzt werden oder eine neue Version verwenden.

### Verwaltete Controller-Updates {#managed-controller-updates}

Xec koordiniert das Update über die bestehende Lifecycle-API von Omnitron. Der Daemon verwaltet Rollenprüfungen, unveränderliche Runtime-Pins, Operationssperren, Fortschritt und Rollback. Xec stoppt keine Dienste über SSH und implementiert keinen weiteren Prozess-Owner.

Bereiten Sie vom qualifizierten Checkout aus ausgewählte registrierte Remote-Nodes für eine veröffentlichte Release-Version vor:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Das Rezept importiert die aufbewahrten nativen Runtimes, stellt passende Varianten im Staging bereit und gibt den dauerhaften Omnitron-Plan zurück. Es aktiviert sie nicht. Prüfen Sie diesen Plan und seine Auswirkungen, bevor Sie ihn anwenden (geben Sie `--release <version>` passend zum geprüften Plan an sowie `--managed-registry`, wenn Sie aus einer verwalteten Registry beziehen):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Um eine veröffentlichte Version zu qualifizieren oder vor der Planung eine Commit-Runtime abzurufen, verwenden Sie `pnpm exec xec update qualify <version>` oder `pnpm exec xec update fetch <commit>`.

Eine blockierte oder unklare Operation behält ihre Quittung bei und gibt einen Exit-Status ungleich null zusammen mit der Begründung des Controllers zurück. Eine Migrations-Inkompatibilität erfordert eine separate Datenbankumstellung; das Rezept umgeht diese Ablehnung nicht.

Verwenden Sie `--request-id <uuid>`, um eine bekannte Planungsanfrage wiederzuverwenden. Nach einer verlorenen Aktivierungsantwort sollten Sie diese ID prüfen oder abgleichen; spielen Sie eine Aktivierung niemals blind erneut ab. Eine bereits von einem anderen Builder qualifizierte Runtime kann mit `--runtime <directory>` übergeben werden. `--cli <executable>` wählt die CLI des Flotten-Controllers aus.

Verwenden Sie für einen abgeschlossenen lokalen Entwicklungs-Batch den nativen local-sync-Befehl (oder `local-auto`, wenn der Umfang des lokalen Stacks unverändert ist):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Die Vorbereitung liefert eine Übersicht über die Überwachung (Supervision), die Console und die exakte Auswahl lokaler Stacks zurück. Das Anwenden des Digests kann diese Anwendungen neu starten; prüfen Sie zuerst den Umfang und die Einschränkungen bei der Wiederherstellung. Prüfen Sie nach einer Unterbrechung den Status. Wenn der Kandidat bereits den geprüften Zustand ausliefert, verwenden Sie `local-sync --review <sha256> --reconcile`; dies stellt die vollständige Akzeptanz fest, ohne etwas neu zu starten. Fordern Sie bei Bedarf eine Wiederherstellung mit `local-sync --review <sha256> --rollback` an. Eine abgelaufene Akzeptanzbeobachtung bleibt unbestätigt und autorisiert für sich genommen keinen weiteren Neustart. Setzen Sie `OMNITRON_DEV_CACHE` oder verwenden Sie `--cache-dir`, um verifizierte Builds zwischen Batches aufzubewahren. Status, Abgleich und Wiederherstellung nutzen vorhandene Nachweise erneut und starten keinen Build. Unterstützende lokale Befehle umfassen `local-stage` (Kandidaten-Artefakte ohne Anwendung im Staging ablegen), `local-cleanup` (`--status` zur Inspektion aufbewahrter lokaler Artefakte) sowie `local-sync --reserve-console` / `--discard-console` zur Verwaltung von Console-Container-Reservierungen.

Für eine reine Backend-Umstellung bewahren die folgenden separaten Befehle den Execution-Owner. Xec führt das eigene Node und die eigene CLI des versiegelten Kandidaten aus, damit die Zulassungsprüfungen dessen Anforderungen verstehen; `--cli` kann bei diesen lokalen Prüf-/Anwendungsoperationen keine ältere CLI ersetzen:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Diese Befehle behalten den Execution-Owner bei. Eine erforderliche Owner-, Guardian- oder Schema-Umstellung wird von Omnitron gemeldet und muss ihrem eigenen geprüften Plan folgen; sie wird niemals stillschweigend in ein Backend-Update integriert. Auch die Aktualisierung des Console-Containers ist eine separate Service-Operation, sofern dies durch die jeweilige Deployment-Konfiguration erforderlich ist.

Der CI-Probelauf führt das Release über die tatsächliche Xec-CLI gegen eine Loopback-Registry aus. Er deckt partielle Veröffentlichungen, verzögerte Sichtbarkeit, widersprüchliche Digests und exakte Git-Refs ab. Qualifizierungstests decken fehlgeschlagene und übersprungene Jobs, verlorene Dispatch-Antworten, fortgesetzte Builds und unvollständige Nachweise ab. Update-Tests verifizieren, dass die Planung kein Backend aktivieren kann und dass eine unklare Aktivierung nicht wiederholt wird.

## Ein Problem melden {#report-a-problem}

Geben Sie Paketversionen, Node.js-Version, Betriebssystem, erwartetes Verhalten, beobachtetes Verhalten sowie eine minimale Reproduktion in einem [Quellcode-Issue](https://github.com/omnitron-dev/omni/issues/new) an. Melden Sie Dokumentationsprobleme im [Website-Repository](https://github.com/omnitron-dev/website/issues/new). Befolgen Sie für Sicherheitsmeldungen die [Sicherheitsrichtlinie](./security.md).

Beiträge unterliegen der MIT-Lizenz des Projekts.
