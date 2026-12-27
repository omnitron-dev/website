---
sidebar_position: 1
id: "de/community/contributing"
slug: "/de/docs/community/contributing"
title: "Mitwirken"
description: "Richten Sie das Quellcode- oder Dokumentations-Repository ein und verifizieren Sie eine gezielte Änderung."
locale: "de"
canonicalId: "community/contributing"
canonicalSha256: "8726291470933d8a"
---

# Mitwirken {#contributing}

Omnitron pflegt zwei öffentliche Repositories:

| Repository | Inhalt |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, Pakete, Supervisor, CLI und Web-Console |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Diese Dokumentationsseite |

Jedes Repository besitzt sein eigenes Paket-Manifest und sein eigenes Lockfile. Wählen Sie deren Speicherorte
unabhängig voneinander. Quellcode-Prüfungen der Dokumentation nehmen den Pfad zu einem separat bezogenen
Omni-Checkout als explizites Argument entgegen; die Website erkennt ihn nicht aus einem
übergeordneten Verzeichnis. Ersetzen Sie die absoluten Beispielpfade unten durch Ihre eigenen Pfade.

## An der Runtime arbeiten {#work-on-the-runtime}

Verwenden Sie die [Runtime-Anforderungen](../getting-started/installation.md#prerequisites) für die Pakete, die Sie bauen, sowie die im `package.json` des Workspace deklarierte pnpm-Version.
Docker wird für Tests benötigt, die externe Dienste verwenden. [Prüfen Sie den Paketzugriff](../getting-started/package-registry.md#access) vor der Installation. Das Projekt leitet Plattformpakete und Abhängigkeiten von Drittanbietern über die Omnitron-Registry. Normale Installationen erfordern kein Konto.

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
und jeden Server-Test. `typecheck:tests` führt letztere Prüfung eigenständig aus.
Server-Fixtures behalten die strikten Einstellungen des Backends bei, mit der
von Vitest verwendeten Modulauflösung. `pnpm -F @omnitron/console typecheck` prüft
die Browser-Implementierung und alle Console-Tests gegen dieselben Prism- und
Browser-Verträge. Diese Befehle laufen im Typecheck-Job der Workspace-CI.
Ein Test, der erfolgreich ausgeführt wird, muss auch seine aktuellen öffentlichen Typen erfüllen;
verstecken Sie veraltete Fixture-Felder oder fehlende Nachweise nicht hinter Casts.

Übergeben Sie Testpfade direkt an pnpm-Skripte, zum Beispiel:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Das Root-Skript `pnpm test` führt die Workspace-Suite aus. `pnpm test:ci` startet ein dediziertes
Compose-Projekt, führt diese Suite aus und entfernt seine Testressourcen bei Erfolg oder
Fehler. Die CI führt die vollständige Suite zusätzlich zu fokussierten Release- und Sicherheits-Gates
aus; ein bestandenes fokussiertes Gate ersetzt nicht den vollständigen Durchlauf. Für wiederholte
lokale Tests verwenden Sie stattdessen `pnpm test:up` und `pnpm test:down`. Redis-gestützte Suites
verwenden auch in der CI echte Testinfrastruktur. `USE_MOCK_REDIS=true` ist ein expliziter
reiner Unit-Modus; ein nicht verfügbares Redis wählt ihn nicht stillschweigend aus. Lesen Sie
[Testen](../testing/index.md) für die Unterscheidungen zwischen Unit-,
Integrations- und Cross-Runtime-Tests.

## Abhängigkeiten gemeinsam aktualisieren {#update-dependencies-together}

Aktualisieren Sie Manifeste und das Lockfile in einem isolierten Checkout, bauen und testen Sie dann,
bevor Sie ein laufendes Deployment ändern. Verwenden Sie die in `package.json` gepinnte Paketmanager-Version;
ein älteres pnpm kann nicht jedes von pnpm 12 erzeugte Lockfile lesen.
Der Workspace hält Auflösungsregeln, Patches und explizite Berechtigungen für Lifecycle-Skripte
in `pnpm-workspace.yaml` vor.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Prüfen Sie Major-Version-Migrationen und Peer-Ranges. Ein transitiver Sicherheits-Override
über eine Major-Version hinweg erfordert Kompatibilitätsprüfungen für die tatsächlich konsumierende API;
die Änderung seiner Auflösung allein begründet keine Kompatibilität. Behalten Sie Supply-Chain-Prüfungen
des Paketmanagers bei und prüfen Sie versionsspezifische Ausnahmen. Führen Sie Prüfungen für die
betroffenen Runtime-, Browser- und CLI-Pfade aus.

Der Workspace verwendet das in `pnpm-workspace.yaml` deklarierte Hoisted-pnpm-Layout.
Es aktiviert standardmäßige `bundledDependencies`-Archive für die KB-Extraktions-Toolchain:
`ts-morph` und sein Abhängigkeitsbaum werden aus dem getesteten Lockfile gepackt. Dadurch bleibt
die korrigierte glob-Implementierung im veröffentlichten Paket erhalten. Konsumenten wählen ihr
eigenes Installationslayout und benötigen die Workspace-Overrides von Omnitron nicht. Installieren Sie
bei Änderungen am Workspace-Layout mit `pnpm install --frozen-lockfile` neu; eine lokale
Paketmanager-Konfiguration darf das nachverfolgte Layout nicht überschreiben.

Der Workspace installiert den nativen TypeScript-7-Compiler als `@typescript/native`
und die aktuell kompatible Compiler-API als `typescript` über den
npm-Alias `@typescript/typescript6`. `tsc` verwendet den nativen Compiler; ESLint und
API-basiertes Tooling verwenden das Kompatibilitätspaket. Beide sind Entwicklungswerkzeuge,
keine Runtime-Anforderungen für Anwendungen.

`pnpm check:packages` packt jeden öffentlichen Workspace und verifiziert, dass alle deklarierten
Exports, Typen und Befehls-Einstiegspunkte im Archiv vorhanden sind. Die CI führt dies nach dem
Build aus. Fügen Sie `--install-consumer /absolute/new/directory` hinzu, um die Archive
in drei unabhängigen Installationen zu testen. Die CLI-Runtime und Lumen verwenden jeweils ein gewöhnliches
`npm install`. Das vollständige SDK wird aus einem frischen Lockfile mit `npm ci` installiert.
Jede Installation verifiziert die Archive und auditiert ihre Produktionsabhängigkeiten.
Die Release-Vorbereitung erfordert dieses Audit und die öffentlichen Runtime-Prüfungen, einschließlich
TypeScript-Extraktion sowie eines SQLite-Journal-Schreib-/Lesevorgangs. Ein nicht verfügbares Audit oder eine
gemeldete Sicherheitslücke lässt die Vorbereitung fehlschlagen; ein sauberes Workspace-Audit kann diese
Konsumentenprüfung nicht ersetzen.

Wenn eine Bibliothek eine Entwicklungsabhängigkeit einbettet, führen Sie deren exakten Namen in
`package.json#tsup.noExternal` auf und verwenden Sie diese Liste im tsup-Build. Die Quellcode-Prüfung
akzeptiert diese Build-Eingabe; die Archivprüfung lehnt einen JavaScript-Import oder eine
Typdeklaration ab, die das Paket auf der Maschine eines Konsumenten weiterhin erfordern würde.

Netron React liefert sowohl ESM- als auch CommonJS-Deklarationen. Das Testing-Paket
nutzt die native `require(esm)`-Unterstützung von Node.js 22.12+ für seine CommonJS-Einstiegsbedingungen. Validieren Sie
Konsumentenanwendungen gegen dieselben Paketartefakte und stellen Sie sicher, dass Titan
pro Anwendung zu einer einzigen Instanz aufgelöst wird. Bewahren Sie das vorherige Lockfile,
die Artefakte und den Zustands-Snapshot für ein Rollback auf. Ein unveränderliches Experiment, das
eine ältere Runtime pinnt, benötigt eine separate Registrierung für eine aktualisierte Umgebung;
das Ersetzen seiner aufgezeichneten Hashes verändert das Experiment, statt es zu reproduzieren.

Der Omnitron-Workspace pinnt Xec in seinem Root-Manifest. Paket-Manifeste und das committete Lockfile identifizieren jede Abhängigkeit und deren Integrität. Die Workspace-Konfiguration deklariert Overrides und Patches. Prüfen Sie beim Reproduzieren älterer Builds das getaggte Release, einschließlich aller unter `vendor/` aufgezeichneten Archive. Führen Sie die Abhängigkeits- und Paketkonsumentenprüfungen aus,
wenn Sie diese Eingaben aktualisieren; fügen Sie Omnitron keinen zweiten SSH-Transport hinzu.

Seit Omnitron 0.4.13 erfordert die Backup-Wiederherstellung den Execution-Ownership-Vertrag von Xec Core 0.13.2. Die Release-Vorbereitung prüft sowohl die deklarierte
Anwendungsabhängigkeit als auch das installierte Paket, bevor Versionen geändert oder
ein Build gestartet wird. Lokale isolierte Builds wiederholen diese Prüfung nach einem Frozen-Install.
Wenn Sie diesen Vertrag aktualisieren, veröffentlichen Sie das erforderliche Xec-Paket und aktualisieren Sie das
Lockfile vor der Vorbereitung; ein fehlender Vertrag schlägt explizit fehl. Bestehende versiegelte Archive können weiterhin inspiziert oder veröffentlicht werden,
ohne sie neu zu bauen. Der Repository-Treiber bleibt die gepinnte veröffentlichte CLI;
ein lokal gebautes Xec-Binary ist kein Ersatz für einen erforderlichen veröffentlichten Runtime-Vertrag.

Ein Konsument, der gegen den Omnitron-Quellcode entwickelt, kann relative `link:`-Abhängigkeiten
in einen Checkout verwenden. Halten Sie dessen Manifeste und Workspace-Overrides
in Einklang. Der Release-Builder reproduziert dieses Layout mit sauberen Git-Clones und
prüft, dass jeder Framework-Link in den ausgewählten Clone aufgelöst wird. pnpm-12-Lockfiles
enthalten separate YAML-Dokumente für Tooling- und Anwendungspakete;
Release-Tooling liest den Anwendungs-Importer-Graphen über diese Dokumente hinweg.

## An der Dokumentation arbeiten {#work-on-the-documentation}

Klonen Sie die Website in ein von Ihnen gewähltes Verzeichnis. Ein Omni-Checkout ist nicht erforderlich,
um die Website mit ihrem veröffentlichten Renderer zu installieren, in der Vorschau anzuzeigen oder zu bauen:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Der Entwicklungsserver gibt seine lokale URL aus. Führen Sie die folgenden Prüfungen vom
Stammverzeichnis des Website-Repositories aus, bevor Sie eine Änderung einreichen:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Der Produktions-Build lehnt defekte Seitenlinks und Anker ab. Testen Sie die Suche
gegen einen Produktions-Build mit `pnpm serve`; der lokale Suchindex wird
während des Builds erzeugt.

Quellinventar-Prüfungen benötigen zusätzlich die in
`src/data/api-index.json` aufgezeichnete Omni-Quellrevision. Für eine reine Prosa-Änderung erstellen die folgenden Befehle
einen separaten Quellcode-Checkout auf dieser Revision. Führen Sie sie vom Website-Stammverzeichnis aus und
wählen Sie ein ungenutztes Ziel für `OMNI_SOURCE_DIR`; es muss kein gemeinsames übergeordnetes Verzeichnis
mit der Website teilen:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Diese Inventarprüfungen erfordern weder die Installation noch den Build der Omni-Runtime.
Für einen vorhandenen Quellcode-Checkout setzen Sie `OMNI_SOURCE_DIR` auf dessen absoluten Pfad und
verifizieren Sie dessen Commit mit `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD`, bevor Sie
`pnpm check:source "$OMNI_SOURCE_DIR"` vom Website-Stammverzeichnis aus ausführen.

Diese Prüfungen vergleichen Inventare, CLI-Befehle, Paket-Subpfade, Standardwerte,
Dienstnamen und Katalogabdeckung mit dem Quellcode. Sie verifizieren außerdem den generierten
API-Index gegen den exakten Commit dieses Checkouts. Sie belegen nicht, dass jedes
Dokumentationsbeispiel läuft; führen Sie die Beispiele aus, die Sie ändern.

Wenn Sie neuere öffentliche APIs dokumentieren, setzen Sie `OMNI_SOURCE_DIR` auf den sauberen, committeten
Plattform-Checkout, der diese Änderungen enthält. Führen Sie vom Website-Stammverzeichnis aus
`pnpm docs:api "$OMNI_SOURCE_DIR"` aus und prüfen Sie den generierten Index zusammen mit den
Anleitungsänderungen. Pushen Sie diesen exakten Omni-Commit, bevor Sie die Website pushen: Die CI checkt ihn
vor der Verifizierung der Dokumentation aus,
und Deklarationslinks verweisen auf ihn. Eine unveröffentlichte Quellrevision schlägt beim
Checkout mit `upload-pack: not our ref` fehl; pushen Sie den geprüften Quellcode und führen Sie
die Prüfung erneut aus, ohne den Pin zu ändern. Der Site-Renderer und Live-Beispiele verwenden weiterhin
die im Website-Lockfile enthaltenen veröffentlichten Lumen- und Prism-Versionen.

## Eine nützliche Seite verfassen {#write-a-useful-page}

Nennen Sie das Ergebnis und die Voraussetzungen zuerst. Verwenden Sie vollständige Dateinamen für
ausführbare Beispiele und kennzeichnen Sie Auszüge als Auszüge. Erklären Sie Konfigurations-Standardwerte,
Fehler, das Lifecycle-Verhalten und den nächsten operativen Schritt dort, wo
sie den Leser betreffen.

- Verwenden Sie Normalschreibung (Sentence Case), explizite Codesprachen und relative Links.
- Beschränken Sie Verweise auf Drittanbieter auf tatsächliche Abhängigkeiten oder Integrationen.
- Verwenden Sie neutrale Beispielnamen und reservierte Beispieldomains.
- Verlinken Sie auf öffentliche Quellpfade, die ein frischer Checkout auflösen kann.
- Kennzeichnen Sie Vorschläge als **Design RFC** und grenzen Sie sie von ausgelieferten APIs ab.
- Fügen Sie eine Seite zu `src/data/sidebars.json` hinzu, damit Leser sie entdecken können.

## Den Code ändern {#change-the-code}

Folgen Sie den bestehenden Konventionen des Pakets und den Repository-Anweisungen. Entfernen Sie beim
Refactoring abgelöste Implementierungen, Aliase und deren Aufrufer in derselben
Änderung. Aktualisieren Sie öffentliche Exports, Tests und Dokumentation gemeinsam und
dokumentieren Sie die Migration, wenn sich der öffentliche Vertrag ändert. Fügen Sie bei einem Bugfix einen
Regressionstest hinzu, der das fehlgeschlagene Verhalten ausführt.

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

Das Repository verwendet Xec als Scripting-Engine. Führen Sie die eingecheckten
Rezepte über die festgeschriebene CLI aus, die durch `pnpm install --frozen-lockfile`
installiert wird; `pnpm release` ist derselbe Einstiegspunkt wie `pnpm exec xec release`.
Es ist kein temporärer Publisher und keine persönliche Shell-Einrichtung erforderlich.

Die Implementierungen befinden sich in `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce` und `update`. Sie registrieren ihre Optionen, Argumente
und Update-Unterbefehle direkt bei Xec; es gibt keinen zweiten Argument-Parser und kein
alternatives Release-Skript. Verwenden Sie `pnpm exec xec release --help`,
`pnpm exec xec update --help` oder `--help` für einen bestimmten Unterbefehl. Unbekannte
Optionen, zusätzliche Argumente und widersprüchliche Release-Operationen schlagen fehl,
bevor die Aktion ausgeführt wird.

Wählen Sie auf einem sauberen `main`-Branch eine ungenutzte stabile `VERSION` und tragen
Sie die Änderungen unter `## [Unreleased]` in `CHANGELOG.md` ein. Prüfen Sie das
Paketinventar und den Plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Der Testlauf prüft die Verfügbarkeit von Remote-Tag und Paketen, ohne die Version zu
reservieren. Für ein vollständiges Release führt der vorgesehene Publisher den nächsten
Befehl auf dem Operator-Host aus. **Dadurch werden der Quellcode und ein Tag gepusht,
Pakete veröffentlicht und das GitHub-Release erstellt.** Laufende Dienste bleiben davon
unberührt.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` fordert die Linux-Vorbereitung auf GitHub an und wartet auf die erforderlichen
Quellcode-CI-Jobs für den exakten Commit. Xec verifiziert den versiegelten Batch und das
Tag, bevor der lokale Publisher den Upload durchführen kann. Die abschließende Quittung
`complete: true` folgt auf die Prüfung von Archiven, Version, Git-Revision und Release-Notes.
`--published` vergleicht die Metadaten der öffentlichen Registry unabhängig von den
lokalen Archiven mit dem GitHub-Tag und dem Inventar.

### Lokal vorbereiten {#prepare-a-release-locally}

Für eine separate lokale Vorbereitung und spätere Veröffentlichung beginnen Sie mit dem
exakten Quellcode-Commit.

```sh
pnpm exec xec release <version> --prepare
```

Dieser Befehl committet synchronisierte öffentliche Versionen, erstellt und prüft die
Paketarchive in einem isolierten Quellcode-Export und legt nach der Consumer-Abnahme
ein lokales annotiertes Tag an. Die Veröffentlichung verwendet genau diese abgenommenen
Archive. Der unabhängige Build-Vergleich, CI sowie der native Übergang/Rollback gehören
zur separaten Runtime-Qualifizierung weiter unten; die npm-Veröffentlichung setzt diese
Qualifizierung nicht voraus und aktiviert keine Installation.

Der Producer erstellt seine Runtime einmalig und friert sie ein. Xec packt jedes
öffentliche Paket einmal, fügt dessen exakte Quellcode-Provenance hinzu, validiert es und
bewahrt den entstandenen unveränderlichen Batch vor der Consumer-Abnahme auf. Die
Consumer-Prüfungen lesen exakt dieselben Archiv-Bytes; sie packen niemals einen Ersatz.
Dieser Vertrag setzt veröffentlichte Xec Ops voraus. Für Omnitron 0.4.39 fixieren der
Workspace und die CLI kompatible Xec-Pakete in `^0.13.10`. Behalten Sie das eingecheckte
Lockfile bei.

Schlägt die Abnahme fehl, wiederholen Sie `--prepare` ausgehend von demselben sauberen
Commit und denselben Eingaben. Xec verifiziert `producer.json` sowie jedes Archiv und
führt die Abnahme anschließend in einem frischen reinen Quellcode-Snapshot aus. Dabei
werden Verifizierungswerkzeuge installiert, der Producer jedoch nicht neu gebaut. Die
endgültige `release.json` wird erst geschrieben, nachdem Abnahme und Bereinigung
erfolgreich waren. Eine geänderte Eingabe oder ein beschädigtes Archiv führt zu einer
expliziten Ablehnung und ist kein Cache-Miss, der stillschweigend einen weiteren Build
startet.

Die Runtime-Qualifizierung verifiziert den abgenommenen ersten Build und führt einen
weiteren Build aus einem frischen Checkout mit festgeschriebener Installation durch.
Vorbereitung und Runtime-Qualifizierung nutzen daher insgesamt zwei unabhängige saubere
Builds. Beide verwenden denselben Commit, dieselbe Node-Version, Plattform, Architektur,
dieselbe festgeschriebene pnpm-Version und Build-Richtlinie, wobei Build-Cache-Lesezugriffe
deaktiviert sind. Die Umgebung wird explizit ersetzt statt überlagert: Erforderliche
System-, Tool- und Cache-Einstellungen sowie öffentliche Vite-Eingaben werden ausgewählt;
Daemon-Autorität und umgebungsseitige Turbo-Zugangsdaten werden ausgeschlossen. Quittungen
binden Umgebungs- und Konfigurations-Digests, das festgeschriebene Lockfile und den
installierten Abschluss der Xec-Treiber ein, ohne Zugangsdatenwerte aufzuzeichnen.
`NODE_OPTIONS` darf Ressourcen- und Diagnoselimits setzen, jedoch keine externen Loader
in den Producer injizieren. Beide Producer führen ausstehende Abhängigkeits-Builds gemäß
der eingecheckten pnpm-Richtlinie aus, ohne Caches für native Seiteneffekte
wiederherzustellen. Die versiegelte Runtime, die Console und die normalisierten Paketarchive
müssen übereinstimmen. Fehlende, geänderte oder inkompatible Vorbereitungsnachweise stoppen
die Qualifizierung.
CI- und native Jobs führen weiterhin ihre eigenen zielspezifischen Builds durch. Das
eigenständige Gate `pnpm check:reproducibility` führt zwei frische Builds durch, wenn
keine Vorbereitung übergeben wird.

Innerhalb jedes Workspace-Builds fordert `pnpm build` sowohl `build` als auch `build:titan`
in einem einzigen Turbo-Graphen an, sodass gemeinsame Voraussetzungen genau einmal
ausgeführt werden, während ihre deklarierte Reihenfolge eingehalten bleibt. Der
vollständige Workspace-Test-Job schließt diesen Build ab, bevor `pnpm test:ci --only`
mit `TURBO_FORCE=true` ausgeführt wird: Jeder normale Pakettest läuft ohne
Wiederherstellung zwischengespeicherter Ergebnisse, und seine Build-Voraussetzungen sind
bereits vorhanden. Der reguläre Entwicklerbefehl `pnpm test:ci` baut die Voraussetzungen
weiterhin mit. Diese Änderungen beseitigen doppelte Arbeit; die gesamte Release-Dauer
hängt von den abgeschlossenen lokalen und Remote-Läufen ab.

Der CI-Reproduzierbarkeits-Job installiert denselben festgeschriebenen Workspace, bevor er
`pnpm check:reproducibility` ausführt, was die festgeschriebene Xec-Engine aufruft. Ein
frischer Runner ist weder von einem global installierten Xec noch vom Build-Output eines
anderen Jobs abhängig.

Führen Sie die Runtime-Qualifizierung für den Übergang einer verwalteten Installation aus:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` pusht nur den exakten Quellcode-Branch für die CI; lassen Sie diese Option
weg, wenn die Git-Veröffentlichung separat erfolgt. Unabhängiger Build-Vergleich, CI und
nativer Übergang/Rollback laufen parallel. `.xec/release-policy.mjs` wählt den CI-Executor
und die exakten Node-Versionen aus. Dieses Repository nutzt GitHub Actions; für das
Deployment der Anwendung ist GitHub nicht erforderlich.

Die Qualifizierung bindet jedes Ergebnis an den Kandidaten-Commit, das vorherige Backend,
die Richtlinie und die Build-Node-Version. Sie erfordert alle konfigurierten CI-Jobs sowie
den nativen Übergang und Rollback auf jeder konfigurierten Node-Version. Diese Prüfungen
geben Runtime-Updates frei; eine npm-Abnahme allein reicht dafür nicht aus. Eine verloren
gegangene Workflow-Dispatch-Antwort wird über die gespeicherte Absicht abgeglichen; ein
Wiederholen des Befehls löst kein Duplikat aus. Ein fehlgeschlagener nativer Lauf bleibt
fehlgeschlagen. Prüfen Sie ihn, bevor Sie den GitHub-Lauf explizit erneut versuchen; Xec
erkennt den neuen Versuch, sobald die Qualifizierung fortgesetzt wird.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Vorbereitungsnachweise werden unter
`.release-artifacts/qualification/<commit>/preparation/` aufbewahrt: Die `BUILD.json` der
Runtime protokolliert die Erstellung, während `PREPARATION.json`, `sdk/` und
`sdk-inventory.json` erst finalisiert werden, nachdem Xec den abgenommenen Batch
versiegelt hat. `BUILD.json` allein stellt weder eine Consumer-Abnahme noch eine
Veröffentlichungsberechtigung dar. Das Qualifizierungsverzeichnis speichert
`qualification.json` mit den Nachweisen jeder Phase sowie die `QUALIFICATION.json`,
Runtime- und SDK-Archive des abgenommenen unabhängigen Builds. Beim Fortsetzen werden
abgeschlossene Phasen erneut verifiziert und wiederverwendet. Ein unvollständiges
Build-Verzeichnis ist keine abgeschlossene Quittung. Ein erneuter Aufruf von `--qualify`
setzt diese Runtime-Qualifizierung fort; er veröffentlicht keine Pakete.

`pnpm exec xec release <version> --status` prüft die abgenommenen npm-Archive und
Veröffentlichungsquittungen ohne Builds, Workflow-Dispatches oder Änderungen an
Quittungen. Es meldet die Veröffentlichungsbereitschaft, nicht die Bereitschaft zur
Runtime-Aktivierung.

Die native CI bewahrt die tatsächlich getesteten Linux-Runtimes auf. Xec lädt sie herunter,
verifiziert ihre Quelle, ihren Lauf, Versuch, ihre Archiv-Prüfsumme und ihren
Runtime-Digest und entpackt sie mit dem Archiv-Validator von Omnitron. Um ein externes
Build-Volume zu verwenden, legen Sie den Release-Checkout, das temporäre Verzeichnis und
die Paketmanager-Caches auf dieses Volume. Unter Unix verlangt Xec, dass
`.release-artifacts` und sein Versionsverzeichnis echte Verzeichnisse sind, die dem
Release-Operator gehören und den Modus `0700` besitzen. Schließen Sie den Vorgang aus
diesem Checkout heraus ab, wobei `origin` auf das Projekt-Repository zeigt.

Die Paketvorbereitung prüft die CLI und Netron React gemeinsam, das vollständige
öffentliche SDK sowie Lumen eigenständig. Die SSR-, MCP- und Browser-Prüfungen von Lumen
verwenden das installierte Paket und seine optionalen Abhängigkeiten. Prüfen Sie
`release.json`, die SHA-512-Digests und `NOTES.md` unter
`.release-artifacts/<version>/<commit>/`.

Veröffentlichen Sie den versiegelten Batch:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

Die Veröffentlichung verifiziert das abgenommene Paketarchiv-Inventar, die kanonischen
Producer- und Abnahmequittungen, den Quellcode-Commit, das Rezept, die Richtlinie und
das Abhängigkeits-Lockfile. Eine fehlende Abnahme, eine unvollständige Bereinigung oder
geänderte Nachweise verhindern die Veröffentlichung. Dabei werden weder Builds noch
Consumer-Prüfungen oder das Hashing des Runtime-Verzeichnisbaums wiederholt; der
Veröffentlichungsprozess darf eine andere Node-Version oder Umgebung als der protokollierte
Producer verwenden.

Nur der verwaltete Publisher kann die versiegelten Archive hochladen. Der GitHub-Workflow
lädt Abhängigkeiten anonym herunter und kann nicht veröffentlichen. Der lokale Operator
benötigt den erfolgreichen Quellcode-CI-Push für die exakte Revision auf `main`, selbst bei
einem separat vorbereiteten Batch.

### Registry-Zugriff und Wiederherstellung {#browser-approval-for-a-package-batch}

Bewahren Sie den ursprünglichen Versions-Commit, das annotierte Tag und das Verzeichnis `.release-artifacts/` auf. Verwenden Sie `pnpm exec xec release "$VERSION" --status`, um zu bestimmen, welche Schritte noch ausstehen.

| Beobachtung | Nächster Schritt |
| --- | --- |
| `waiting-for-preparation` | Wiederholen Sie das ursprüngliche `--ship --managed-registry` auf demselben Commit, um die aufgezeichnete GitHub-Anfrage zu finden. |
| `awaiting-acceptance` | Wiederholen Sie `--prepare` für eine lokale Vorbereitung. Xec verwendet die versiegelten Archive erneut. |
| `prepared` | Verwenden Sie `--finish --managed-registry`. Xec prüft den gesamten Batch, bevor das Tag gepusht wird. |
| `partial-publication` | Prüfen Sie die ursprünglichen Upload-Quittungen. Nachdem eventuelle Unklarheiten geklärt sind, verwenden Sie `--resume --managed-registry` mit dem exakten Remote-Tag. |
| `registry-receipts-complete` | Verifizieren Sie `--published`. Stellen Sie das GitHub-Release separat wieder her, falls es fehlt. |

Ein unklarer Upload kann bereits erfolgreich gewesen sein. Bestätigen Sie die gespeicherte Version beim Registry-Betreiber, bevor Sie fortfahren. Lassen Sie das Journal unverändert. Ein zweiter Upload ist als Test nicht sicher.

Um ein fehlendes GitHub-Release wiederherzustellen, setzen Sie `CHECKOUT` auf das Stammverzeichnis eines sauberen Checkouts des ursprünglichen Tags samt den ursprünglichen Archiven, Hinweisen und Quittungen. Der aktuelle Treiber verifiziert das Tag und die heruntergeladenen Archive und kann das GitHub-Release erstellen. Er kann jedoch keine Pakete hochladen oder ein bestehendes Release ändern.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Einen nicht eingereichten Entwurf korrigieren {#correct-an-unsubmitted-draft}

Wenn die Qualifizierung nach der lokalen Vorbereitung einen Fehler feststellt, bewahren Sie den vorbereiteten Commit in einem sauberen Checkout desselben Repositorys mit seinen ursprünglichen Archiven auf. Committen Sie den Fix auf `main` und führen Sie anschließend `pnpm exec xec release <version> --supersede <old-checkout>` von `main` aus. Xec verifiziert die alten versiegelten Artefakte, lehnt jedes Veröffentlichungs-Journal oder Remote-Tag ab und bewahrt das annotierte Objekt unter `refs/release-attempts/` auf, bevor das alte lokale Tag per Compare-and-Swap entfernt wird. Dabei wird niemals eine npm-Version oder eine Remote-Referenz geändert. Wiederholen Sie danach die Vorbereitung auf dem neuen Commit. Ein bereits eingereichtes Release muss mit seinen exakten Bytes fortgesetzt werden oder eine neue Version verwenden.

### Verwaltete Controller-Updates {#managed-controller-updates}

Xec koordiniert das Update über die bestehende Lifecycle-API von Omnitron. Der Daemon übernimmt Rollenprüfungen, unveränderliche Runtime-Pins, Operationssperren, Fortschrittsverfolgung und Rollbacks. Xec stoppt keine Dienste über SSH und implementiert keinen eigenen Process-Owner.

Bereiten Sie aus dem qualifizierten Checkout ausgewählte registrierte Remote-Nodes vor:

```sh
pnpm exec xec update plan <candidate-commit> --node test-controller --node production-controller
```

Das Rezept importiert die aufbewahrten nativen Runtimes, stellt passende Varianten bereit (Staging) und gibt den dauerhaften Omnitron-Plan zurück. Es aktiviert sie noch nicht. Prüfen Sie diesen Plan und seine Auswirkungen, bevor Sie ihn anwenden:

```sh
pnpm exec xec update apply <plan-id>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Eine blockierte oder unklare Operation behält ihre Quittung und gibt einen Exit-Status ungleich null mit der Begründung des Controllers zurück. Eine Migrations-Inkompatibilität erfordert eine separate Datenbank-Umstellung; das Rezept umgeht diese Ablehnung nicht.

Verwenden Sie `--request-id <uuid>`, um eine bekannte Planungsanfrage wiederzuverwenden. Nach einer verloren gegangenen Aktivierungsantwort prüfen oder gleichen Sie diese ID ab; spielen Sie eine Aktivierung niemals blind erneut ab. Eine bereits qualifizierte Runtime von einem anderen Builder kann mit `--runtime <directory>` angegeben werden. `--cli <executable>` wählt die Fleet-Controller-CLI aus.

Verwenden Sie für einen abgeschlossenen lokalen Entwicklungs-Batch den nativen Befehl local-sync:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
```

Die Vorbereitung liefert eine Übersicht über Supervision, Console und die exakte Auswahl der lokalen Stacks zurück. Das Anwenden des Digests kann diese Anwendungen neu starten; prüfen Sie zunächst den Umfang und die Einschränkungen der Wiederherstellung. Prüfen Sie nach einer Unterbrechung den Status. Wenn der Kandidat bereits den geprüften Zustand ausliefert, verwenden Sie `local-sync --review <sha256> --reconcile`; dies stellt die vollständige Abnahme fest, ohne etwas neu zu starten. Fordern Sie bei Bedarf mit `local-sync --review <sha256> --rollback` eine Wiederherstellung an. Eine abgelaufene Abnahmebeobachtung bleibt unbestätigt und autorisiert für sich genommen keinen weiteren Neustart. Setzen Sie `OMNITRON_DEV_CACHE` oder verwenden Sie `--cache-dir`, um verifizierte Builds zwischen Batches aufzubewahren. Statusprüfung, Abgleich und Wiederherstellung nutzen vorhandene Nachweise erneut und starten keinen Build.

Für einen reinen Backend-Übergang erhalten die unten stehenden separaten Befehle den Execution-Owner. Xec führt das eigene Node und die eigene CLI des versiegelten Kandidaten aus, damit Zulassungsprüfungen dessen Anforderungen verstehen; `--cli` kann für diese lokalen Check-/Apply-Operationen keine ältere CLI einsetzen:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Diese Befehle behalten den Execution-Owner bei. Ein erforderlicher Owner-, Guardian- oder Schema-Übergang wird von Omnitron gemeldet und muss einem eigenen geprüften Plan folgen; er wird niemals stillschweigend in ein Backend-Update integriert. Auch die Aktualisierung des Console-Containers ist eine separate Service-Operation, sofern dies durch seine Deployment-Konfiguration erforderlich ist.

Der CI-Probelauf führt das Release über die tatsächliche Xec-CLI gegen eine Loopback-Registry aus. Er deckt teilweise Veröffentlichungen, verzögerte Sichtbarkeit, widersprüchliche Digests und exakte Git-Refs ab. Qualifizierungstests prüfen fehlgeschlagene und übersprungene Jobs, verloren gegangene Dispatch-Antworten, fortgesetzte Builds und unvollständige Nachweise. Update-Tests verifizieren, dass die Planung kein Backend aktivieren kann und dass eine unklare Aktivierung nicht wiederholt wird.

## Ein Problem melden {#report-a-problem}

Geben Sie in einem [Quellcode-Issue](https://github.com/omnitron-dev/omni/issues/new) die Paketversionen, die Node.js-Version, das Betriebssystem, das erwartete Verhalten, das beobachtete Verhalten sowie eine minimale Reproduktion an. Melden Sie Dokumentationsprobleme im [Website-Repository](https://github.com/omnitron-dev/website/issues/new). Folgen Sie bei Sicherheitsmeldungen der [Sicherheitsrichtlinie](./security.md).

Beiträge unterliegen der MIT-Lizenz des Projekts.
