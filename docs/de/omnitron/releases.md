---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Erstellen Sie Builds aus gepinnten Projekt- und Runtime-Commits, verifizieren Sie Artefakte, attestieren Sie diese auf einem Stack und halten Sie einen Wiederherstellungspfad vor."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "4c7f32cea79de756"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt das Erstellen eines Artefakts von seinem Deployment. Ein Release
zeichnet den **Projekt-Commit** und den **Omnitron-Commit** auf, die zum Bauen seiner
Anwendungen verwendet wurden. Der Build läuft in sauberen Klonen und speichert seine Gates, Artefakte
und sein Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Geben Sie dem Build-Runner einen separaten Reader. Überprüfen Sie, ob die gepinnten Versionen verfügbar sind, bevor Sie ein Release erstellen.

Committen Sie exakte Plattformversionen in Ihrem pnpm-Katalog und dem daraus resultierenden
Registry-Lockfile. Bei einem lokalen Framework-Checkout bereitet `omnitron sdk init` einen kleinen
pnpm-Hook für das Consumer-Repository vor. Committen Sie diesen Hook und sein aktualisiertes Lockfile.
Stoppen Sie Anwendungen im Arbeitsbaum, bevor Sie deren installierte Abhängigkeiten wechseln.
Aus dem Consumer-Workspace:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl baut die ausgewählten Pakete und überprüft deren physische Auflösung
über Workspace-Importer hinweg. Ein privates Profil unter `.omnitron/dev-sdk` stellt
die lokalen Overrides und den pnpm-Lock für normale Installationen, Testbefehle und IDEs bereit.
Lassen Sie den Befehl laufen, während Sie die Plattform bearbeiten. Er überwacht Quelländerungen,
wartet auf erfolgreiche Builds und aktualisiert dann betroffene Online-Anwendungen, deren
Watch-Policy im benannten lokalen Stack aktiviert ist. Ein Vite-Frontend kann die
gebauten Module der ausgewählten Pakete über seinen normalen HMR-Pfad ausliefern. Lassen Sie `--stack` weg,
um das Neuladen der Anwendung selbst zu steuern. Verwenden Sie `--no-watch`, um das Profil
separat zu installieren. Fahren Sie mit `omnitron sdk dev --stack dev` fort. Die gespeicherte Auswahl bleibt bestehen,
aber der Watcher ist ein Vordergrundprozess: Er stoppt, wenn dieser Befehl beendet wird.

Eine Änderung der Auswahl sichert zunächst die aktuelle Abhängigkeitsinstallation und
Build-Ausgaben in `OMNITRON_DEV_CACHE`. Diese Wiederherstellungskopie ist getrennt von
Datenbank-Backups der Anwendung: Sie ermöglicht es `sdk recover`, exakt die
vorherigen SDK-Bytes ohne erneuten Build oder eine weitere Abhängigkeitsauflösung wiederherzustellen. Platzieren Sie den
Cache auf einem Entwicklungsvolume mit ausreichend Speicherplatz für die gemeldeten gesicherten Bytes.
Ein expliziter einmaliger Rebuild oder ein geprüfter Start behält ebenfalls eine Wiederherstellungskopie bei,
wenn die Auswahl bereits aktiv ist. Ein Turbo-Cache-Treffer kann dennoch Dateien
im Ausgabeverzeichnis ersetzen.

Für `node_modules`-Bäume ab `8 MiB` verwenden Dev- und Registry-Wiederherstellungs-Snapshots
das **SDK-Wiederherstellungsimage-Format 1** — zwei private Dateien (`data` als sequenzieller
Stream und `index`, der seitenweise SHA-256-Digests, Datei-Digests, Modi,
Zeitstempel, Verzeichnisse und Symlinks aufzeichnet). Die Wiederherstellung von Format-1-Snapshots erfordert eine
CLI, die Image-Format 1 unterstützt (frühere Verzeichnis-Snapshots bleiben lesbar).
`omnitron sdk dev --prepared` liest die Live-Installation und das Wiederherstellungsimage
gleichzeitig, `preflightRuntimeRegistrySdks` prüft den Git-Status vorab,
verifiziert bis zu drei unabhängige SDK-Roots gleichzeitig
(`REGISTRY_PROJECT_CONCURRENCY = 3`) mit erneuten Prüfungen von Cross-Peer-Registrierungslinks
bei jedem Abschluss und vor jedem neuen Slot, teilt deterministische geparste
Archivnachweise (`archiveScope`) über Reader hinweg und lässt lange Verzeichnisdurchläufe
dynamisch ungenutzte Worker-Threads an Laufgrenzen (`>= 128` verbleibende Einträge) ausleihen,
sobald kürzere Prüfungen abgeschlossen sind.

Ab Omnitron 0.4.13 nennt jede SDK-Fortschrittszeile die nächste Phase und
gibt die Dauer der abgeschlossenen Phase zusammen mit der gesamten verstrichenen Zeit an.
Die Inventarisierung misst die ausgewählten Dateien. Die Sicherung kopiert sie und prüft die
Kopien. Die Verifizierung prüft die Originaldateien erneut und speichert den Wiederherstellungsnachweis.
Die gemeldete MiB-Anzahl umfasst Abhängigkeiten und generierte Ausgaben.

Dateilesevorgänge, Eingabeprüfungen, Receipt-Hashing, Archivverifizierung und unabhängige
Kopien laufen mit begrenzter Parallelität (parallele Kopien von Geschwisterbäumen über gemeinsame
Lanes, abbrechbares Worker-Thread-Hashing für nicht-triviale Bäume und ein gemeinsames
Dateideskriptor-Budget während der Verifizierung installierter Framework-Archive). Fortschrittszeilen
melden abgeschlossene reguläre Dateien, symbolische Links und logische MiB höchstens
einmal alle 2 Sekunden während `retain` und einmal bei `verify` (wobei logische
Bytes einschließlich verworfener Cache-Kandidaten und geklonter Dateien abgedeckt werden, nicht die physische
Datenträgernutzung). Der Nachweis zeichnet Inhalt, Modi und symbolische Links in deterministischer
Reihenfolge auf. Schlägt das Kopieren fehl, beenden alle aktiven Writer ihre Arbeit, bevor das private
Staging-Verzeichnis entfernt wird. Die Wiederherstellung verweigert fremde Änderungen oder einen unterbrochenen Schreibvorgang,
dessen Eigentümerschaft nicht festgestellt werden kann. Stoppen Sie Quell-Consumer vor der Wiederherstellung; ein
Timeout ist kein Beweis dafür, dass ein alter Writer gestoppt hat.

Für einen absichtlich gestoppten Arbeitsbaum-Stack bestätigen Sie zunächst, dass sein letzter
Stopp die Infrastruktur beibehalten hat. Holen Sie ein aktuelles Start-Review für diesen gestoppten
Zustand ein und übergeben Sie dessen Digest dann an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Der Watcher baut das SDK und fordert einen Start für diesen Stopp an. Die ersten
bestätigten Anwendungsgenerationen etablieren die SDK-Receipts. Wenn die Antwort
verloren geht, inspizieren Sie den gemeldeten Zustand, bevor Sie es erneut versuchen. Anwendungen, die
ihr eigenes HMR verwalten (`watch: false`), werden separat gemeldet. Fügen Sie `--no-watch` für
einen einzelnen geprüften Start hinzu.

`omnitron --json sdk status` meldet den aktiven Ursprung und die Anzahl verifizierter Imports.
Fügen Sie `--explain` für eine Offline-Diagnose hinzu, die lokale Registry-Metadaten,
Checkout-Revision/-Baum, Lockfile/Eingaben, aufgelöste SDK-Versionen und
`previous.identity` vergleicht (wobei ältere macOS-Receipts als
`device-changed-without-uuid` identifiziert werden — neue macOS-Receipts binden APFS-Volume-UUID + Inode,
sodass Remounts verifizierbar bleiben, und `verifyPreparedRegistryInputs` unterstützt
die Migration von älteren Gerätenummern-Receipts), ohne den Execution
Owner zu kontaktieren (`admission: "not-checked"`).
Fügen Sie `--stack dev` hinzu, um bestehende Receipts gegen die aktuellen Generationen des Owners
zu prüfen, einschließlich Ketten akzeptierter `local-sync`-Runtime-Updates, die
über die schreibgeschützte `registrySdk`-Baseline verifiziert werden, welche während der geprüften lokalen
Runtime-Vorbereitung aufgezeichnet wurde (die eine verlinkte `registeredPath`-Grenze auf ihren
physischen `root` auflöst und niemals Installations-Receipts verändert oder SDK-Auswahl/-Wiederherstellung
autorisiert).
Um einen neuen `preserve`-Start (oder eine Änderung, die auf deklarierte
`staticCheckoutFiles` beschränkt ist) auf einem unveränderten akzeptierten Registry-SDK zu bestätigen, ohne
andere Stacks zu berühren, führen Sie
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(oder `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`) aus.
Consumer-Repository-Revisionen in `sdk reattest` und SDK-Übergängen akzeptieren vollständige
kleingeschriebene Git-Objekt-IDs entweder in **SHA-1 (40 Hex)** oder **SHA-256 (64 Hex)**
passend zu `--show-object-format=storage` — abgekürzte Hashes und Tags werden
abgelehnt, beide Checkouts in einem Übergang oder statischen Review müssen dasselbe
Consumer-Objektformat verwenden, und Framework-/Runtime-Revisionen (`--omni-commit`,
`--reader-commit`, `framework`) bleiben 40-stellige SHA-1-Hashes.
Wenn Sie lokale Peer-Projekte inspizieren, die während
`sdk registry --prepare/--check/--review` eine andere pnpm-Version pinnen, setzen Sie `OMNITRON_SDK_INSPECTION_PNPM` auf
einen absoluten Pfad zu einer pnpm-Programmdatei. Bei einem **ersten** bereichsbezogenen Registry-Übergang
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` mit
`--prepare` oder `--prepared --start-stopped` und ohne vorheriges SDK-Launch-Receipt)
kann der Planer genau einen committeten `@omnitron-dev/prism@<semver>`-Patch
unter `patches/<name>.patch` (regulärer Git-Blob `<= 1 MiB`, referenziert durch
`pnpm-workspace.yaml` und per SHA-256 im Lockfile gepinnt) für das Rollback nach
strikter In-Memory-Verifizierung exakter LF-Textersetzungen über bis zu 16
`dist/**/*.js`- / `dist/**/*.d.ts`-Dateien (`<= 8 MiB` insgesamt) beibehalten; der verifizierte Patch
erscheint unter `plan.before.rollbackPatch` (abgedeckt durch den Review-Digest), während
das Kandidaten-Release zu einer anderen `@omnitron-dev/prism`-Version und einem anderen
Framework-Commit **ohne** `@omnitron-dev/*`-Patches wechseln muss. Siehe
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/SDK-REATTEST.md).
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl, der zur Distribution im Projekt-Lockfile passt.

| Projektdistribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit dem eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Archiv-Git-Blobs, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paketmanifest auf `"registry"` oder `"vendored"`, um diese Eingabe für Release-Builds vorzuschreiben. Für ein Vendored-Release geben Sie die vollständige Framework-Revision mit `--omni-commit` und das Quell-Repository zur Reproduktion an. Der Builder prüft die Archive, bevor er das Projekt installiert. Verwenden Sie `omnitron sdk recover`, wenn ein Distributionswechsel unterbrochen wurde.

## Ein Artefakt neu bauen {#rebuilding-an-artifact}

Ein gezielter Build löst dieselben Stack-Namen auf wie der Daemon. Er liest
`omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout
und wendet dann Deklarationen aus der Ecosystem-Datei mit Vorrang bei Namenskollisionen
an. Die Artefaktauswahl, Datenbankmigrationsprogramme und Gateway-Statics
verwenden diese aufgelöste Zuordnung. Eine ungültige Stack-Datei stoppt den Build.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der Builder
klont das gesamte Repository am ausgewählten Commit und liest diese Konfiguration
über ihren registrierten Pfad. Von dort aus sucht er das nächste committete
`pnpm-lock.yaml` bis hinauf zum Repository-Root. Das Verzeichnis dieses Lockfiles steuert
die Abhängigkeitsinstallation, Workspace-Builds und Gates. Eine verschachtelte Konfiguration kann
das Monorepo-Lockfile gemeinsam nutzen. Das Manifest zeichnet seinen relativen Pfad in
`project.directory` auf.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder Bootstrap-Anwendung.
Während der Paketierung löst der Builder deren öffentlichen Einstiegspunkt
innerhalb des installierten Anwendungsgraphen auf. Eine Titan-Abhängigkeit, die nur von einem
übergeordneten Workspace bereitgestellt wird, lässt diese Prüfung fehlschlagen, bevor ein Archiv geschrieben wird.

Bauen Sie aus sauberen Projekt- und Framework-Commits mit den eingecheckten Lockfiles und
ihrem gepinnten Paketmanager. Projekt-Commits über Builds, Workspace-Auflösung,
Testvorschauen (`previewTests`), Artefaktinspektion, Wiederherstellungsqualifizierung
(`probeCommit`), Remote-Platzierung und Console-Dialoge hinweg akzeptieren vollständige
kleingeschriebene Git-OIDs entweder in **SHA-1 (40 Hex)** oder **SHA-256 (64 Hex)**
(`isGitOid`, exportiert aus `@omnitron-dev/omnitron/release-reading`), erzwungen
mit `--no-replace-objects`, exakter Commit-Gleichheit (sodass ein 40-Hex-SHA-1 keinen
64-Hex-SHA-256-Commit per Präfix abgleichen kann) und übereinstimmenden Objektformaten zwischen
`projectCommit` und `testBase`; Framework-Commits bleiben 40-stellige SHA-1-Hashes. Der Build-Zeitstempel in einem sauberen Framework-Paket ist
die Commit-Zeit; der Release-Datensatz hält fest, wann der Build tatsächlich lief. Ein Quell-Export
ohne Git-Metadaten kann `SOURCE_DATE_EPOCH` in ganzen Unix-Sekunden
für den Build-Zeitstempel bereitstellen. Die CI vergleicht den SHA-256 zweier unabhängig kompilierter und
gepackter Archive und verifiziert, dass das Ändern von Dateiinhalten oder Ausführungsrechten
den Hash ändert.

Gleiche Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren für sich genommen weder
einen laufenden Prozess noch beweisen sie, dass für macOS gebaute native Abhängigkeiten unter
Linux laufen. Verwenden Sie das Launch-Receipt und die Runtime des Ziels, wenn Sie einen Stack prüfen.

### Build-Speicher wählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefakt-Inspektion und das Pruning verwenden dasselbe `OMNITRON_RELEASES_DIR`. Ohne diese Angabe liegen Releases unter `$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie diese Variable sowohl in der Umgebung des Controllers als auch der CLI, um Quellcode-Checkouts, installierte Build-Abhängigkeiten, Protokolle und Artefakte auf einem dedizierten Datenträger abzulegen.

Erstellen Sie zunächst die Verzeichnisse auf einem gemounteten Build-Datenträger. Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut sein und bereits existieren. Ein nicht verfügbarer Datenträger lässt den Vorgang fehlschlagen; Omnitron erstellt keinen Ersatz-Mountpfad und weicht nicht auf die Systemplatte aus. Temporäre Build-Ausgaben nutzen ein eindeutiges privates Verzeichnis unter dem temporären Wurzelverzeichnis des Betriebssystems (`TMPDIR` unter macOS/Linux, `TEMP`/`TMP` unter Windows). Jeder Kindprozess erhält dieses private Verzeichnis; bei regulärem Abschluss, Fehler oder Abbruch wird es entfernt. Ein abrupter Abbruch des Build-Prozesses kann temporäre Daten zurücklassen. Halten Sie das temporäre Wurzelverzeichnis kurz, wenn Tests Unix-Sockets anlegen. `--keep-source` behält Quellcode-Checkouts bei, jedoch keine temporären Dateien.

Die Speicherauswahl obliegt dem Host. Umgebungsvariablen-Überschreibungen pro Build können diese Pfade nicht ändern. Eine Änderung des Verzeichnisses migriert keinen bestehenden Katalog: Bewahren Sie dessen Artefakte und Registrierungen auf und stimmen Sie jede Verlagerung mit aktiven Builds und Deployments ab. Ein laufender Controller muss dieselbe Einstellung über seine reguläre, geprüfte Aktivierung erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit dem vom Projekt festgelegten Node-Ziel und der festgelegten pnpm-Version. Behalten Sie `verifyDepsBeforeRun: error` bei. Ein Symlink auf das gesamte `node_modules`-Verzeichnis eines anderen Checkouts verwendet auch dessen Workspace-Zustand und Verknüpfungen wieder; übereinstimmende Lockfiles allein machen es nicht zur Installation dieses Checkouts. Teilen Sie stattdessen den [inhaltsadressierbaren Store](https://pnpm.io/symlinked-node-modules-structure) des Paketmanagers. Führen Sie bei einem frischen Checkout die deklarierten Prüfungen des Projekts regulär aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits jedes erforderliche Paket enthält. Ein fehlendes Paket stellt eine nicht erfüllte Voraussetzung dar. Lassen Sie das Lockfile, die Archiv-Integritätsprüfungen und die zulässigen Build-Skripte unverändert. Das direkte Ausführen einer zugrunde liegenden Test-Binärdatei kann bei der Fehlerdiagnose helfen, beweist jedoch nicht, dass der reguläre Einstiegspunkt des Paketmanagers bestanden wurde. Native Abhängigkeiten müssen zum gewählten Node, Betriebssystem und zur Architektur passen.

Prüfungen der Arbeitskopie decken die Dateien ab, die während dieses Laufs vorhanden sind. Committen Sie für ein Release den vorgesehenen Quellcode und verwenden Sie den bestehenden Builder. Er erstellt frische Klone, installiert aus dem eingefrorenen Lockfile und zeichnet die deklarierten Gates und Artefakte auf. Geben Sie für eingebundene Framework-Archive deren vollständige Quellcode-Revision sowie ein lokales Repository an, das diese enthält; der Builder reproduziert und verifiziert deren Bytes. Die Reproduktion führt das vom Framework deklarierte `pnpm run build` aus, einschließlich aller ergänzenden Generierungs- und Deklarationsschritte, mit deaktivierten Turbo-Cache-Lesezugriffen. Sie ersetzt dies nicht durch eine Teilliste von Tasks. Das Ergebnis muss vor der Anwendungsinstallation oder der Ausführung von Gates mit dem SHA-512 jedes committeten Archivs übereinstimmen. Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler aus dem Workspace-Lockfile auf. Halten Sie für ein historisches SDK die von dieser Revision benötigten Build-Werkzeuge im `PATH` des isolierten Builders bereit. Wenn seine Build-Skripte `npx` aufrufen, binden Sie die mit der festgelegten Node.js-Distribution mitgelieferte npm-CLI ein. Führen Sie den deklarierten Build des Pakets im selben Image, mit demselben `PATH` und derselben Netzwerkrichtlinie aus, bevor Sie das vollständige Release qualifizieren. Die Quittung für den vollständigen Build identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungsregistrierungen und Ausgaben aus der Registrierung eines laufenden Controllers heraus. Erstellen Sie für den Versuch ein neues Verzeichnis, lassen Sie dessen Daemon gestoppt und verwenden Sie dasselbe Verzeichnis für beide Befehle:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält; dieses kann in einem Monorepo verschachtelt sein. Deklarieren Sie Gates über `omnitron.release.gates` in der `package.json` des Workspaces oder über dessen vorhandene Datei `scripts/gates.mjs` (die ein regulärer Git-Blob im festgelegten Commit sein muss), niemals über beides. Das optionale Feld `omnitron.release.gateTimeoutMinutes` ordnet deklarierten Namen in `omnitron.release.gates` Zeitlimits in ganzen Minuten zu (`1..1440`, Standard `120` Minuten, protokolliert in jedem `GateOutcome.timeoutMs`). Der Builder verifiziert die Gate-Namen in `package.json`, Timeouts, Git-Eingaben für `omnitronEsbuildRecovery` und Skript-Inhalte — sowie Vorhandensein und Typ von `scripts/gates.mjs` — nach der Installation und vor **jedem** Gate-Skript anhand des festgelegten Git-Commits, sodass Lifecycle-Hooks die Gate-Richtlinie nach dem Checkout nicht verändern können. Ist keines von beiden vorhanden, vermerkt das Manifest `not-run`; ein Artefakt ist kein Beleg dafür, dass Tests bestanden wurden. `OMNITRON_HOME` isoliert den Controller-Zustand, jedoch keine Testdatenbanken, Anwendungsports oder externen Dienste. Konfigurieren Sie diese separat für die Prüfungen des Projekts.

### Auflösungssemantik des Paketmanagers beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüftes Release bewahrt den Produktions-Abhängigkeitsgraphen, der aus seinem
eingefrorenen Lockfile installiert wurde. Die Build-Wiederverwendung hasht die effektiven pnpm-Override-Regeln, deren
Reihenfolge sowie die Inhalte lokaler Override-Archive. Versionsqualifizierte Dateien, Aliase,
Parent-spezifische Selektoren und Abhängigkeitsentfernungen fließen daher in dieselbe
Build-Identität ein, ohne in die Regeln eines anderen Paketmanagers konvertiert zu werden.
Das Ändern von Archiv-Bytes unter demselben Pfad macht die Wiederverwendung ungültig; ein identischer Checkout
unter einem anderen temporären Pfad hingegen nicht. Lokale Override-Archive müssen innerhalb des
ausgewählten Workspace verbleiben und ihre verifizierten Bytes beibehalten.

Ein mit npm installierbares Quell-Bundle ist ein anderes Ausgabeformat. Seine unterstützten Override-Formen
sind enger gefasst. Insbesondere zielt `parent>child` von pnpm auf ein unmittelbares
Kindelement ab, während ein verschachteltes npm-Override auch tiefere Nachkommen betrifft. Omnitron
lehnt eine nicht unterstützte Konvertierung ab, anstatt deren Wirkung auszuweiten.
Versionsqualifizierte lokale Archive erfordern zudem den geprüften Release-Pfad:

```bash
omnitron release build <project>
```

Dies paketiert den verifizierten installierten Graphen für das ausgewählte Ziel. Es lockert
weder die Prüfungen für Quellen, Lockfiles, Archive noch für die Runtime-Zulassung. Siehe die native
[pnpm-Override-Semantik](https://pnpm.io/settings/dependency-resolution#overrides)
und [npm-Bundle-Override-Semantik](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten trennen {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden in der CLI, in Console und in exportierten Manifesten zu öffentlicher Build-Provenienz.
Verwenden Sie für die Authentifizierung einen Git-Credential-Helper oder einen SSH-Agenten. Release-Builds
lehnen Remote-URLs ab, die HTTP-Benutzerinformationen, Passwörter, Query-Parameter
oder Fragmente enthalten, noch bevor diese Adressen geklont oder aufgezeichnet werden. Reguläre
SSH-Benutzernamen und lokale Repository-Pfade werden weiterhin unterstützt.

Ein bestehendes unsicheres oder fehlerhaftes Manifest wird als **ungültiges Manifest**
mit einem sicheren Ablehnungsgrund gemeldet; es wird nicht als unvollständiger Build dargestellt. Der
Katalog hält dessen Rohmetadaten einschließlich eingebetteter Producer-Manifeste zurück.
Die Zulassungsprüfung kontrolliert dieselben Identitäten, ohne deren gepinnte Bytes zu verändern. Stellen Sie
ein verifiziertes Originalmanifest wieder her oder erstellen Sie ein neues Release mit einem Remote ohne Zugangsdaten;
das Bearbeiten eines ausgewählten Manifests macht dessen Digest ungültig.

### Unabhängige Projektvorgänge {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder über **Releases → Build** in Console einreichen. Beide senden an denselben Netron-Dienst. Die zurückgegebene Job-ID identifiziert den Vorgang clientübergreifend. Wenn der Client geschlossen wird, bleibt der Job unter Controller-Aufsicht.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Tools, Build-Slots und die Publikationsunterstützung zu prüfen. Der Build-Dialog in Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit einem einzelnen exklusiven Builder. Verschiedene Projekte können gleichzeitig bauen. Eine doppelte Einreichung wird unter Angabe der bestehenden Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Der Controller startet standardmäßig bis zu zwei Builds, beziehungsweise einen auf einem Single-CPU-Builder. Setzen Sie `releaseBuildConcurrency` in der Instanzkonfiguration passend zur CPU-, Arbeitsspeicher-, Festplatten- und Testdienst-Kapazität. Weitere Projekte warten in der Reihenfolge ihrer Einreichung. Das Abbrechen eines Jobs in der Warteschlange entfernt ihn vor der Installation oder Ausführung. Jeder laufende Job besitzt ein eigenes Quellverzeichnis, eigene Logs, eigene Prozessgruppen und ein eigenes Abbruchsignal.

Wartende und laufende Jobs erscheinen in der **Releases**-Ansicht des Projekts. Der globale Workspace zeigt aktive Jobs projektübergreifend an. Operatoren können einen Job abbrechen. Betrachter können dessen Fortschritt einsehen. Umgebungs-Overrides erfordern Administratorzugriff. Die Job-Historie speichert die Namen von Umgebungsvariablen, lässt deren Werte jedoch weg. Nach einem Neustart des Controllers stellt ein finales Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Inspektion bereit. Verwenden Sie eine neue Einreichung, um ihn erneut auszuführen.

#### Qualifiziertes Release deployen {#deploy-a-qualified-release}

Bauen Sie auf einer Maschine, die dem Ausführungsziel entspricht, einschließlich der Node-Programmdatei, der ABI und der libc. Der Vordergrund-Einstiegspunkt `release build` unterstützt isolierte CI-Builder ohne laufenden Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Writer adressieren jede Payload per SHA-256 und schreiben einen Format-2-Index mithilfe eines bedingten S3-PUT. Gleichzeitige Publisher mit unterschiedlichen Builds unter derselben ID können die gewinnende Payload nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Reader verifizieren jede Payload und das Manifest, bevor sie das Release installieren.

Aktualisieren Sie die Controller, die in einen gemeinsamen Store veröffentlichen oder daraus abrufen, bevor Sie Format-2-Schreibvorgänge aktivieren. Aktuelle Reader akzeptieren auch Format 1. Ein unveränderter Legacy-Index bleibt im Format 1. Das Aktualisieren seiner Inhalte oder das Ausführen einer Reparatur veröffentlicht einen verifizierten Format-2-Snapshot. Bereits installierte Anwendungen verwenden ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

**Releases → Build a release** bietet **Publish verified build to shared store**, wenn der Controller ein konfiguriertes Ziel meldet. Beide Clients reichen denselben Job ein. Die Veröffentlichung beginnt, nachdem alle Gates bestanden wurden und die angeforderten Artefakte gebaut sind. Die abschließende Quittung enthält den SHA-256-Wert des Index. Wenn ein Controller die Antwort verliert, inspizieren Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Vordergrund-Build ausführen und sein geprüftes Verzeichnis von einer konfigurierten Maschine aus mit `release push` veröffentlichen.

**Releases → Deploy** sowie der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die erste Prüfung erfolgt schreibgeschützt. **Fetch and verify** überträgt ein fehlendes Release in den Controller-Katalog und wiederholt die Ziel-Zulassungsprüfung. Die Vorbereitung stellt außerdem die installierten Archive für einen lokalen Stack bereit. Operatoren verschiedener Stacks, die dasselbe fehlende Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt zur Untersuchung erhalten. Ein explizites `stack start --release` kann das Release selbst aus dem konfigurierten Store abrufen. Eine automatische Wiederaufnahme nutzt die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und Console laufend aktualisierte Node- und Anwendungsbeobachtungen für das ausgewählte Projekt, den Stack und das Release an. Der Dialog kann den Stack öffnen, während die Ausführung fortgesetzt wird. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließt den Start noch nicht ab. Prüfen Sie nach dem Deployment die Startquittungen und die Anwendungsbereitschaft. Ein Rollback verwendet das vorherige verifizierte Release über dieselben Zulassungs- und Startvorgänge. Prüfen Sie die Datenbankkompatibilität und bewahren Sie einen Stack-spezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten verändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Nodes deployen Projekte unabhängig voneinander. Unveränderliche Deployments warten bis zu fünf Minuten auf einen identifizierten Writer auf einem gemeinsam genutzten Node. Setzen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration auf einen Wert zwischen 0 und 1800. Null meldet Konflikte sofort. `stack progress` und die Deployment-Ansicht in Console zeigen den belegten Node sowie den Stack an, der das Lease hält. Andere belegte Nodes werden während des Wartens freigegeben. Der ersten Mutation nach einem Konflikt geht eine erneute Zulassungsprüfung voraus. Ein unaufgelöster Remote-Befehl erfordert eine Inspektion. Alle Ziel-Nodes müssen erreichbar sein, um deren Leases für ein unveränderliches Deployment zu erwerben.

Das Control-Plane-Design beschreibt die Zuständigkeitsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Audit und Design für Multi-Projekt-Deployments](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrations-Provenienz prüfen {#inspect-migration-provenance}

Ein Anwendungsartefakt erfasst sein besitzendes Git-Paket in
`artifacts[].packageSource`. Die Map `migrations` identifiziert getrackte Migrationsdateien;
`migrationPrograms` identifiziert die explizit deklarierten Eintragsmodule,
einschließlich Registries, deren Dateinamen nicht `migrations` enthalten.

Jeder deklarierte Eintrag erfasst den Quellpfad, Git-Blob und SHA-256 sowie den
kompilierten Pfad und SHA-256 aus dem tatsächlichen gepackten Abschluss (Closure). Der Builder verwendet dieselbe
Datenbank-Zuständigkeit und dieselben Stack-Overrides wie beim Deployment. Mit `--for <stack>`
erfasst er die Deklarationen dieses Stacks. Ohne ausgewählten Stack kombiniert er die
konfigurierten Stacks und lehnt widersprüchliche Bindings ab. Er verifiziert physische Dateien
und committete Quell-Bytes, ohne Anwendungs- oder Migrationscode auszuwerten.

Die Programm-Provenienz beweist weder, welche Migrationen in einer Datenbank ausgeführt wurden, noch
inventarisiert sie jede importierte Quelldatei. Eine Registry kann sich beim Hinzufügen einer
Migration ändern; ihr Fingerabdruck ist von der unveränderlichen Migrationsdatei-Map getrennt.
Der gemeinsame Kysera-Runner bleibt dafür verantwortlich, angewendete Migrationsinhalte
mit der Datenbankhistorie abzugleichen. Importierte Anwendungen behalten die Aufzeichnungen des
Producers bei. Fehlende Aufzeichnungen in einem älteren Artefakt bedeuten **unbekannt**, und eine leere
Migrationsdatei-Map beweist nicht das Fehlen von Migrationsprogrammen.

### Ein Archiv ohne Ausführung inspizieren {#inspect-an-archive-without-running-it}

Verwenden Sie den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/release-archive`, wenn Tooling
kompilierte Module, native Binärdateien oder statische Assets offline inspizieren muss:

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

Beziehen Sie `trustedManifestSha256` aus der geprüften Release-Auswahl, unabhängig
vom inspizierten Store. Das Ergebnis enthält das Consumer-Artefakt, seinen ursprünglichen
Producer und sein Ziel, die verifizierte Closure sowie Größe und SHA-256 jeder angeforderten Datei.
Der Standard-Store kann mit `releasesRoot` überschrieben werden.

Die Inspektion nutzt das Laden von Releases, die begrenzte Extraktion und die vollständige Closure-Verifizierung
wieder. Sie akzeptiert ein Ziel, das sich von der Inspektionsmaschine unterscheidet, und
importiert niemals Anwendungscode, startet keinen Owner und zeichnet keine Installation auf.
Angeforderte Dateien müssen physische reguläre Member sein. Das Hashing erfolgt gestreamt;
`includeContents` aktiviert optional Inhalte bis höchstens 4 MiB pro Datei und 16 MiB pro Anfrage.
Es dürfen zusätzlich zum Starteintrag bis zu 64 Dateien angefordert werden. Private
Scratch-Kopien werden sowohl bei Erfolg als auch bei Fehlschlag entfernt. Die bestehenden
Ressourcenlimits des Full-Tree-Verifizierers gelten weiterhin.

Dies beweist die Integrität gegenüber dem vertrauenswürdigen Manifest, jedoch nicht die Deployment-Berechtigung,
bestandene Release-Gates, das Anwendungsverhalten oder die Migrationssicherheit. Ein Legacy-Archiv
ohne aufgezeichneten kompilierten Start, Closure oder Ziel wird abgelehnt. Der gemeinsame
Loader verifiziert alle Archive im ausgewählten Release, sodass ein fehlendes oder beschädigtes
Geschwisterartefakt die Inspektion ebenfalls ablehnt.

### Ausführungsziel abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält den kompilierten Code, die Produktionsabhängigkeiten, installierte optionale Pakete sowie aufgelöste Peer-Abhängigkeiten. Erstellen Sie es für das Zielbetriebssystem, die Zielarchitektur, die Node-Binärdatei und die Ziel-libc. `omnitron release show <release>` und **Releases → Built with** zeigen das Ziel an. Ältere Manifeste zeigen *Target not recorded* an. Die JSON-Ausgabe enthält zusätzlich den Digest der ausführbaren Node-Datei.

Die Anwendung besitzt ihr vollständiges SDK und ihren Bootstrap-Adapter selbst. Sowohl bei der lokalen als auch bei der entfernten Installation bleibt derselbe archivierte Abhängigkeitsgraph erhalten: Paket-Bytes, Peer-Abhängigkeiten, optionale Abhängigkeiten und Modulidentitäten bleiben genau jene, die beim Build zugelassen wurden. Ein unabhängig aktualisierter Owner stellt die Prozessüberwachung und exakt die jeweilige ausführbare Node-Datei bereit; er ersetzt nicht die Titan- oder Omnitron-Pakete der Anwendung. Der SDK-Commit der Anwendung und der Owner-Commit sind getrennte Identitäten und dürfen voneinander abweichen.

Beide Pfade nutzen dieselbe begrenzte Archivextraktion und Closure-Verifizierung. Vor der Ausführung prüfen sie Archiv-Digest und -Größe, den kompilierten Start-Einstiegspunkt, den privaten Paketgraphen, die vollständige Payload, das Ziel sowie die zulässigen Node-Optionen. Die geprüfte Auslieferung läuft offline ab, ohne Abhängigkeiten zu installieren oder den Graphen neu zu binden. Bei einer Abweichung wird der Vorgang unter Angabe der Ursache abgelehnt; erstellen Sie das Archiv für das erforderliche Ziel neu oder korrigieren Sie die deklarierte Eingabe, statt ein installiertes Archiv zu verändern.

Die entfernte Zulassung und die geprüfte Auslieferung verwenden dieselbe authentifizierte native Owner-Probe. Sie verifiziert den registrierten Supervisor, den laufenden Prozess, die versiegelte Runtime sowie das private residente Netron-Ausführungsprotokoll 1. Die Probe ermittelt das Ziel mit der tatsächlichen ausführbaren Node-Datei des Owners, unabhängig vom Controller und der SSH-Login-Shell. Bei der Zulassung werden Plattform, Architektur, Node-Version, natives ABI, SHA-256 der ausführbaren Datei und libc mit dem Erzeuger jedes Artefakts abgeglichen. Ein übereinstimmender Framework-Commit kann diesen Nachweis nicht ersetzen; unterschiedliche Framework-Commits sind zulässig.

Das empfangende Backend stellt den Extraktor aus seiner attestierten Runtime bereit; der Owner stellt das Ausführungs-Binding bereit. Owner-ID, PID und Controller-Epoche werden vor Auslieferung, Registrierung und Start geprüft. Ein unbekanntes Protokoll, ein gekoppelter Daemon oder eine geänderte Berechtigung lehnen den Vorgang ab. Diese Prüfungen wahren die bestehenden Anforderungen an Rollen und Empfänger-Fencing; sie stellen keine knotenübergreifende Transaktion dar. Ein älterer Owner kann das eigene kompatible SDK seiner Anwendung ausführen, ohne neuere Launch-Receipt-Fähigkeiten zu beanspruchen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit dem im Archiv hinterlegten Wert übereinstimmen. Zusätzliche Modulpfade, Loader und Preloads können nicht attestiert werden. Die Release-Bootstrap-Verifizierung prüft Git-Trees in begrenzten Batches, die Verifizierung eingefrorener Anwendungen berechnet `treeSha256` in einem einzigen Durchlauf (und klassische Starts überspringen eine redundante Vorab-Introspektionsprüfung), und nach dem Start verifiziert der Owner den Anwendungseinstiegspunkt, die Runtime und den installierten Dateibaum. Das Start-Receipt ermöglicht es CLI und Console, den Auslieferungsverlauf von dem Release zu unterscheiden, das ein Prozess tatsächlich ausführt.

### Einen entfernten Start nach verlorener Antwort auswerten {#remote-start-evidence}

Eine unterbrochene Verbindung lässt zwei getrennte Fragen offen: Hat der empfangende Knoten die Anwendung gestartet? Kann der Controller bestätigen, welches Release läuft? Prüfen Sie das Start-Receipt des Empfängers, die Anzahl der aktiven Anwendungen und den Anwendungszustand, bevor Sie einen Start wiederholen.

Der Controller kann die bereichsbezogene Diagnose des Empfängers auslesen, nachdem eine SSH-Antwort verloren gegangen ist. Sie unterscheidet zwischen einem ausstehenden Ergebnis, einem Timeout, einer verlorenen Daemon-Verbindung und einer geänderten Konfiguration. Ein teilweiser Start kann die Anzahl der aktiven Anwendungen enthalten. Die rohe CLI-Ausgabe verbleibt auf dem empfangenden Knoten.

Die Provisionierung kann bis zu zwei Minuten warten, wenn die einzigen noch nicht abgeschlossenen Prüfungen die ersten Docker-Health-Probes sind. Sie prüft dieselben Container-Identitäten und das vollständige Provisionierungsergebnis vor der Installation der Anwendung.

### Einen lokalen Stack anheften {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout halten. Das ausgewählte Release bestimmt das Archiv und das Manifest, die für künftige Starts verwendet werden. Die Konfiguration des registrierten Projekts liefert weiterhin die Arbeitsverzeichnisse, die Umgebung, die Datenpfade und die Infrastruktur. Ein Stack, für den noch nie ein Release ausgewählt wurde, startet weiterhin aus seinem Arbeitsverzeichnis.

Bei der Zulassung werden die Quelleingaben der Konfiguration mit dem Release-Commit abgeglichen. Relative Importe dürfen benachbarte Konfigurationen oder gemeinsam genutzte Dateien überall im selben Repository einbinden; diese Dateien sowie ausgelieferte Konfigurationsverzeichnisse nehmen an der Prüfung teil. Sowohl ein verwendeter symbolischer Link als auch sein aufgelöstes Ziel werden einbezogen: Eine alleinige Änderung des Links kann nicht stillschweigend eine andere Konfiguration mit identischen aktuellen Bytes auswählen. Jeder verwendete Link muss getrackt sein, einschließlich Links in Verzeichnispfaden; sein aufgelöstes Ziel muss innerhalb desselben Repositories bleiben und darf keine ignorierte Quelleingabe sein. Dieselben Regeln gelten für Links, die von ausgelieferten Konfigurationsdateien verwendet werden. Nicht getrackte oder aus dem Repository herausführende Links, ignorierte Ziele, importierter Code außerhalb des Repositories sowie Quellen innerhalb eines Git-Submoduls ohne eigenes verifiziertes Binding führen zur Ablehnung der Zulassung.

Ein Fehler bei der Eingabeinventarisierung bricht die Vorbereitung ab; die Menge der geprüften Dateien wird dadurch nicht stillschweigend verkleinert. Gewöhnliche ignorierte Laufzeitdateien – etwa maschinenlokale Secrets, die explizit von der Konfiguration eingelesen werden – bleiben Laufzeiteingaben, deren Bytes nicht gegen den Release-Commit verifiziert werden. Diese Ausnahme macht weder ignorierten importierten Code noch das ignorierte Ziel eines verwendeten Symlinks zulässig. Ein Source-Receipt attestiert nicht jede externe Datei und jeden externen Dienst, den vertrauenswürdiger Konfigurationscode lesen kann.

1. Erstellen Sie das Projekt-Release für das lokale Ausführungsziel. Jede Anwendung benötigt einen paketierten Einstiegspunkt und einen vollständigen Produktionsabhängigkeitsgraphen. Bootstrap-Anwendungen müssen ihren eigenen kompatiblen Titan- und Omnitron-Adapter auflösen. Standardmäßig ist der paketierte Bootstrap `dist/bootstrap.js`. Setzen Sie `releaseEntry` der Anwendung, um eine andere kompilierte JavaScript-Datei innerhalb ihres Pakets auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>` aus. Die Vorbereitung verifiziert die Archive und legt sie in einem privaten Verzeichnis ab. Sie kann ausgeführt werden, während der Stack Datenverkehr bedient. Eine erfolgreiche Vorbereitung kann `prepared: true`, `ok: false`, `state: "requires-stop"` melden. Die Dateien sind bereit, aber laufende Anwendungen verwenden noch den bisherigen Code. Bei einem unabhängig verwalteten lokalen Stack bedeutet `declarations: "refresh-required"`, dass der Controller Deklarationen von genau diesem Kandidaten benötigt, bevor er die Erhaltung prüfen kann. Ein Administrator führt `omnitron topology refresh <project> <stack> --release <release>` aus, während das aktuelle Deployment läuft. Prüfen Sie eventuelle Erfassungsfehler pro Anwendung. Überprüfen Sie die Zulassung erneut und führen Sie `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` aus, um die tatsächlichen Ressourcen zu prüfen, bevor Sie den Stopp einplanen. Eine Platzierung, die einen Stopp erfordert, meldet weiterhin diesen Zustand.
3. Dokumentieren Sie die aktuelle Auswahl über `omnitron --json stack status <project> <stack>` und stimmen Sie ein Wartungsfenster für die Anwendungen ab. Um Datenbanken und andere Stack-Container weiterlaufen zu lassen, prüfen Sie `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie anschließend denselben Modus mit `--review <digest>` aus. Dadurch werden die Anwendungen gestoppt, die automatische Wiederaufnahme deaktiviert sowie die Infrastruktur-Eigentümerschaft und das ausgewählte Release beibehalten. Bestätigen Sie jedes Stop-Receipt, bevor Sie fortfahren. Lassen Sie `--keep-infrastructure` nur dann weg, wenn der geprüfte Plan das Entfernen von Containern vorsieht. Halten Sie das vorherige Release oder das Arbeitsverzeichnis für eine Wiederherstellung bereit.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus. Überprüfen Sie die Anwendungsbereitschaft und die quellspezifischen Health-Checks. Ein nachfolgender einfacher Start – einschließlich der Controller-Wiederherstellung – wählt dasselbe Manifest aus. Bei Projekt-Reloads bleibt der physische Release-Eintrag erhalten.

Der Controller speichert die ausgewählte ID und den Manifest-SHA-256 in SQLite. Der Owner hält die Anwendungen im Fence-Zustand, während sich ihre Definitionen ändern. Verliert der Owner während der Umschaltung eine Bestätigung, prüfen Sie den Stack, bevor Sie einen expliziten Start ausführen, um den Vorgang abzuschließen. Geänderte oder fehlende Release-Inhalte blockieren den Start.

Bevor Sie die Absturzwiederherstellung des Controllers testen, prüfen Sie, ob `execution.recovery.status` für die neue Generation auf `ready` steht. Das Stoppen oder Starten einer Anwendung macht das vorherige Zertifikat ungültig. Ein Absturz vor dem nächsten Zertifikat führt dazu, dass der residente Owner seine Anwendungen weiter bedient und der Supervisor auf den Abgleich wartet. Siehe [Wiederherstellung nach einem Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Für ein Rollback bestätigen Sie, dass die betroffenen Anwendungen gestoppt sind, und führen denselben Startbefehl mit der vorherigen Release-ID aus. War die ursprüngliche Quelle das Arbeitsverzeichnis, verwenden Sie `omnitron stack start <project> <stack> --working-tree`. Diese Wahl wirkt sich auf spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge und Ereignisse, die während der Ausfallzeit eingetroffen sind, benötigen einen eigenen Kompatibilitäts- und Wiederherstellungsplan. Ein Code-Rollback stellt diese Daten nicht wieder her.

Ein lokales Pinning erfordert einen verbundenen unabhängigen Execution-Owner unter macOS oder Linux sowie den beim Build aufgezeichneten Digest der ausführbaren Node-Datei. Eine Zuordnung, die einem anderen Controller gehört, übernimmt ihr Release von diesem Controller. Ein lokales Gateway, das ein veränderliches statisches Verzeichnis aus dem Arbeitsverzeichnis ausliefert, kann diese Release-Auswahl nicht nutzen. Eine Anwendung, die auf ein Skript oder einen Symlink außerhalb des Archivs angewiesen ist, muss diese Abhängigkeit paketieren, bevor sie angeheftet werden kann.

### Die Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, denselben geprüften Stopp und denselben expliziten Start, wenn ein lokaler Stack Anwendungen hinzufügt oder entfernt. Ein nicht angehefteter Entwicklungs-Stack nutzt denselben Owner-Vertrag mit seiner registrierten Konfiguration. Der Owner muss `stoppedStackReconciliation@1` ankündigen. Die CLI `stack prepare-release` sowie die Release-Zulassung der Console zeigen an, welche beibehaltenen Registrierungen stillgelegt werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das ausgewählte Release ändert.

1. Bewahren Sie die vorherige Konfiguration, das Release und den Datenwiederherstellungsplan auf. Bereiten Sie die neue Konfiguration und das neue Release vor, einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der Skript-Hash eines gemeinsam genutzten Workers allein heftet nicht das SDK an, das er importiert.
2. Prüfen und vollziehen Sie einen Stopp des **gesamten alten Stacks**. Sein beibehaltenes Inventar umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden. Verwenden Sie `--keep-infrastructure`, wenn seine Datenbanken und anderen Container erhalten bleiben müssen.
3. Starten Sie das neue Release explizit. Der Owner verifiziert die exakt gestoppten Generationen, beendet veraltete Source-Watches, aktualisiert beibehaltene Definitionen und legt Registrierungen außerhalb des Zielgraphen still. Anschließend lässt er den regulären, nach Abhängigkeiten geordneten Start zu. Logs, Artefakte und Infrastruktur bleiben erhalten.
4. Überprüfen Sie das beobachtete Release und den Zustand jeder Anwendung. Nach einer Unterbrechung des Controllers prüfen Sie den tatsächlichen Owner-Zustand und wiederholen den ausgewählten Start explizit. Eine Kaltwiederherstellung liest dieselbe SQLite-Auswahl. Systemstart und automatische Wiederaufnahme entfernen beibehaltene Anwendungen niemals eigenständig.

Für ein Rollback stoppen Sie den aktuellen Stack, stellen die vorherige Konfiguration wieder her und wählen explizit deren vorheriges Release aus. Zuvor stillgelegte Registrierungen werden aus jenen ursprünglichen versiegelten Artefakten wieder angelegt. Ein veralteter Plan, ein unbestätigtes Prozessende, ein unabgeschlossener Vorgang oder ein fehlgeschlagener dauerhafter Schreibvorgang blockiert den Übergang; dies wird nicht als erfolgreiche Entfernung gewertet.

Für umkehrbare Erweiterungen um eine einzelne Anwendung auf einem Empfänger, der `stoppedStackReconciliation` ankündigt, akzeptieren `omnitron stack check-release` und `omnitron stack start` die Optionen `--infrastructure preserve --add-application <name>` (für eine unabhängige Anwendung ohne Startabhängigkeiten oder Migrationen) und `--return-expansion <digest>` (mit `--deployment-review`), um sauber zurückzukehren.

Ein separater Entwicklungs-Stack kann dann HMR bereitstellen, während ein Stack für gemeinsam genutzte Dienste seinen versiegelten Producer-Graphen behält. Das Aufteilen eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller Anwendungen, die zu diesem alten Stack gehören. Dies bietet weder einen dauerhaften öffentlichen Stopp noch eine Quellauswahl pro Anwendung und macht eine Umschaltung des gesamten Stacks nicht ohne Prüfung der davon betroffenen gemeinsam genutzten Dienste sicher.

### Entwicklungsmodus und ein ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Working Tree oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht automatisch, dass der laufende Code aus diesem Checkout stammt. Prüfen Sie für jede Anwendung die beobachtete Release-Identität und den Einstiegspunkt. Ein paketierter statischer Webserver führt weder Vite aus noch stellt er HMR bereit; das Bearbeiten des Checkouts kann diesen Server nicht aktualisieren.

Die aktuelle persistente Auswahl gilt für den **gesamten Stack**. `stack start --working-tree` ändert spätere Starts für alle seine Anwendungen und erfordert ein überprüftes Stoppen dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften Wechsel pro Anwendung zwischen Working-Tree- und Release-Code. Ersetzen Sie keine installierte Payload und definieren Sie keinen Owner-Eintrag privat neu, um einen solchen Wechsel zu simulieren: Das umgeht die Auswahl und kann bei einer Wiederherstellung verloren gehen.

Ein zuverlässiger Übergang pro Anwendung erfordert dieselbe persistierte Quellauswahl bei Start, Reread und Diagnose sowie einen auf die ausgewählten Anwendungen begrenzten Owner-Übergang. Er muss andere Prozessidentitäten bewahren, eine Unterbrechung des Controllers überstehen und die vorherige Quelle für ein Rollback vorhalten. Solange dieser Vertrag nicht implementiert und qualifiziert ist, darf ein Stack mit gemeinsam genutzten wissenschaftlichen oder produktiven Services nicht als Frontend-Fix in den Entwicklungsmodus umgeschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine Anwendung aus einem unabhängig gebauten Producer-Release pinnen. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Ermitteln Sie dessen ID und den exakten `manifestSha256` mit `omnitron --json release show <release-id>`; die Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256**. Hinterlegen Sie beide Werte in der Consumer-Konfiguration:

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

Bauen Sie den Consumer über den regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, Archivgröße und -Digest, den eingefrorenen Einstiegspunkt, die Paketquelle und das Ausführungsziel. Ein altes Archiv ohne diese Nachweise kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; es baut das Archiv nicht neu und ersetzt nicht das SDK des Producers. Der Consumer führt die exakten Producer-Manifest-Bytes und dessen Archiv mit, sodass er eigenständig bleibt, falls das eigenständige Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz sowie deren unabhängige Gate-Ergebnisse.

Klappen Sie unter **Releases → Artifacts** die Quelle einer Anwendung auf, um deren Producer-Repository und -Commit, SDK-Commit, Ziel und Manifest-Kette einzusehen. CLI-Text und JSON zeigen dieselbe Herkunft pro Anwendung. Die obersten Quellfelder des Consumers beschreiben weiterhin seinen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen verbleiben unter **Deployment state**.

Importierte Anwendungen nutzen derzeit eine verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Executable, ABI und Plattform des Producers müssen zum lokalen Execution-Owner passen, und sein eigener Adapter sowie seine Abhängigkeiten müssen innerhalb des Archivs verbleiben. Sein Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` darf auf externe veränderliche Daten verweisen, darf jedoch keinen Runtime-Code oder Abhängigkeiten aus einem Entwicklungs-Checkout wieder einführen. Ein `releaseFrom`-Eintrag darf nicht zusätzlich `bootstrap`, `script`, `releaseEntry`, `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung verifiziert den Code, ohne den Producer-Bootstrap auszuführen. Voraussetzungs- und Topologiedetails bleiben unbekannt, bis seine Deklaration über den normalen Anwendungslebenszyklus verfügbar ist; ein unaufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen Migrationsprüfungen das tatsächliche Producer-Paket und seine vorhandenen Migrationsdateien. Fehlende frühere Herkunftsnachweise oder geänderte bereits angewendete Migrationen blockieren das Update.

Ein Remote-Deployment einer importierten Anwendung wird abgelehnt, bevor Provisioning- oder Registrierungsänderungen vorgenommen werden. Es benötigt vom Producer erfasste Deployment-Deklarationen und einen kompatiblen Remote-Owner; ein lokaler Import gewährt diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket ausführen, ohne eine Startquittung zu melden. Das ausgewählte Release und die geprüften Dateien bleiben nützliche Nachweise, aber keines von beiden wird als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einen lokalen Docker-Service einbinden {#mount-a-release-artifact-in-a-local-docker-service}

Verwenden Sie `infrastructure.artifactVolumes`, wenn ein Service wie etwa ein Gateway Dateien benötigt, die in einem Anwendungsartefakt ausgeliefert werden. Beispielsweise kann ein Gateway das Verzeichnis `dist/public` einer gepinnten Anwendung namens `web` ausliefern:

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

Deklarieren Sie `web` in `apps`. Setzen Sie `enabled: false`, wenn das Gateway dessen Dateien ausliefert und der Stack keinen Web-Prozess starten soll. Der Release-Builder bindet das referenzierte Artefakt ein, prüft die Mount-Deklaration und erfasst alle deklarierten Migrationsprogramme. Für den Build des ersten Consumer-Releases ist weder ein laufender Stack noch eine bestehende Consumer-Installation erforderlich.

Bereiten Sie vor dem Start des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron verifiziert die installierte Payload und hängt deren Verzeichnis schreibgeschützt unter `target` ein. Die Stack-Diagnose in CLI und Console nennt die Anwendung, den Service und das Ziel, die noch auf eine Auswahl warten. Die Topologie kann den deklarierten Service bereits anzeigen, bevor sein Artefakt installiert ist.

### Die Herkunft der ausgeführten Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/runtime` verwenden, um ihre dauerhafte Ausgabe mit den für ihren Start zugelassenen Bytes zu verknüpfen. Der reguläre Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über Titan-Dependency-Injection bereit, bevor Eager-Provider initialisiert werden. Dadurch entsteht für Titan selbst keine Abhängigkeit zu Omnitron.

`InstalledRuntimeContext` besitzt zwei explizite Zustände:

| Status | Bedeutung | Verhalten der Anwendung |
| --- | --- | --- |
| `verified` | Der kompilierte Einstiegspunkt, die installierte Payload, das SDK-Binding, die Node-Executable und die zulässigen Optionen stimmen mit der privaten Installationsquittung überein. | Die Producer- und Consumer-Identität zusammen mit neuen Ausgaben erfassen. |
| `unavailable` | Die Entwicklungsumgebung oder eine Legacy-Installation verfügt über keinen kompatiblen Herkunftsvertrag. | Unbekannte Herkunft melden oder einen Vorgang ablehnen, der diese erfordert. |

Fehlerhafte Metadaten, eine geänderte Payload oder eine nicht passende Runtime lösen `RuntimeOriginVerificationError` aus. Solche Fehler werden niemals zu einem nicht verfügbaren Kontext. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Working Tree behält ihren regulären Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten Release, Manifest, Archiv, Projekt-Commit und SDK-Commit des ursprünglichen Producers bei. Der Consumer erfasst das ausgewählte Release und den Anwendungs-Alias getrennt. Die lokale Vorbereitung und die Remote-Quittungserzeugung verwenden dasselbe Herkunfts-Mapping. Wenn ein kompatibler Owner ein Consumer-Binding verifiziert, gruppieren CLI und Console dessen Anwendungen unter diesem ausgewählten Release und behalten jeden ursprünglichen Producer in den aufgeklappten Nachweisen bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise für widersprüchliche Deployments gehalten. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; Legacy-Startquittungen behalten ihre ursprüngliche Bedeutung.
Remote-Importe unterliegen weiterhin den oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Payload-Verifizierung beim Start ist weder eine Startquittung des Process-Owners noch eine kontinuierliche Verifizierung des laufenden Speichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie bei einem eigenständigen kompilierten Skript `verifyInstalledRuntime(new URL(import.meta.url))` auf, bevor Sie mit der Arbeit beginnen. Dies verifiziert den tatsächlichen Skript-Einstiegspunkt; Umgebungsvariablen, der Git-HEAD eines Quell-Checkouts und eine Paketversion sind kein Ersatz dafür. Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsen validiert die sechs Identitätsfelder; es lässt weder ein Artefakt zu noch beweist es, dass ein Aufrufer wahrheitsgemäße Metadaten geliefert hat.

Schreiben Sie bei einem Data Collector eine Ingestion-Sitzung mit diesem Kontext fest, bevor Sie einen externen Stream öffnen, und bewahren Sie diese Sitzungsidentität über die gesamte nachgelagerte Verarbeitung hinweg. Versehen Sie historische Zeilen oder Nachrichten eines anderen Producers nicht mit der Runtime des aktuellen Aggregators. Halten Sie fehlende historische Nachweise explizit fest.

### Ein projektspezifisches Release paketieren {#package-a-project-specific-release}

Verwenden Sie den Headless-Einstiegspunkt `@omnitron-dev/omnitron/release-archive`, wenn ein Projekt ein eigenes signiertes Manifest oder native Artefakte hinzufügt. Befüllen Sie ein frisches Staging-Verzeichnis mit freigegebenen Dateien und erzeugen Sie dann die Hashes, bevor Sie Ihr Manifest hinzufügen.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` lehnt Symlinks ab. Der Archiv-Writer unterstützt außerdem interne relative Links für Abhängigkeitsgraphen, sortiert Einträge, behält Executable-Bits bei und entfernt Dateisystem-Zeitstempel. Eine exklusive Erstellung schützt ein bestehendes Release, wenn zwei Builder gleichzeitig fertig werden.

## Erstellen und inspizieren {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie seine `pnpm-lock.yaml`. Der ausgewählte
Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem Workspace-Importer.
  Der Controller löst die Registry-Konfiguration des Projekts auf, prüft die ursprünglichen
  Archive anhand der SHA-512-Digests des Lockfiles, verifiziert deren gemeinsamen
  Quell-Commit und überprüft die installierten Paketdateien. Ein paralleler Omnitron-Checkout
  ist nicht erforderlich. Archive müssen einen vollständigen `gitHead` enthalten; ältere
  Pakete ohne diesen Nachweis können ihren Framework-Commit nicht belegen. Registry-Zugangsdaten
  gehören in die Konfiguration des Paketmanagers, nicht in das Release-Manifest.
- **Eingecheckte Framework-Archive.** Ein Workspace kann lokale Framework-Tarballs
  in Git pinnen. Geben Sie den exakten Quell-Commit mit `--omni-commit <sha>` an.
  Der Release-Builder erstellt diesen Commit unabhängig aus der ausgewählten Quelle,
  vergleicht die Paketinhalte mit den Archiven, prüft deren SHA-512-Digests im
  Lockfile und verifiziert die installierten Paketdateien. Weder ein Hosting-Anbieter
  noch ein Branch-Name ist zwingend erforderlich. Ein vom konsumierenden Projekt
  geschriebenes Manifest kann die Paket-Herkunft nicht für sich allein nachweisen.
- **Verlinkter Checkout.** Verweisen Sie für die Framework-Entwicklung die Workspace-Links
  auf einen einzelnen Omnitron-Checkout. Der Controller erstellt die verlinkten Pakete
  aus dessen sauberem Klon. Das Mischen von verlinkten Framework-Paketen und solchen aus
  einer Registry lässt den Build fehlschlagen.

### Das Build-Ergebnis auslesen {#read-the-build-result}

Ein gespeichertes Manifest bedeutet, dass die Paketierung abgeschlossen wurde; es
bedeutet nicht, dass das Release seine Prüfungen bestanden hat. CLI und Console
interpretieren dieselben aufgezeichneten Gate- und Artefakt-Ergebnisse. `release build`
beendet sich nur dann mit **0**, wenn jede aufgezeichnete Prüfung bestanden wurde und
kein Artefakt fehlgeschlagen ist, mit **1** bei einer fehlgeschlagenen Prüfung oder
einem fehlgeschlagenen Artefakt und mit **2**, wenn Prüfungen fehlen oder nicht
abgeschlossen wurden (einschließlich `--skip-gates`, Zeitüberschreitungen und
abgebrochener Prüfungen). Ein Fehlschlag hat Vorrang vor nicht abgeschlossenen
Prüfungen. Signale und frühere Build-Ausnahmen behalten ihre üblichen Exit-Codes
ungleich null.

Die Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt den
konkreten Gate- oder Artefakt-Grund an und behält Release-ID, Manifest, Logs sowie
einzelne Ergebnisse zur Diagnose bei. Erfolgreiche Build-Prüfungen autorisieren noch
kein Deployment: Ziel-, Quell-, Runtime-, Rollen- und Lifecycle-Zulassung laufen bei
der Auswahl des Releases weiterhin durch.

### Eine SDK-Quelle auswählen {#choose-an-sdk-source}

Repository-Speicherort und Vertrauen sind getrennte Belange. Omnitron nutzt Git statt
der API eines Hosting-Anbieters, um die Quellhistorie zu untersuchen. GitHub, GitLab,
private Server, Spiegel und lokale Repositories verwenden denselben Vertrag. Das
Repository des offiziellen Pakets ist ein Standardwert aus dessen Metadaten, keine
Plattformanforderung.

Hinterlegen Sie Projektstandards neben den bestehenden Release-Gates in der `package.json`
des Workspaces:

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

`repository` wählt die eigentliche SDK-Quelle aus. `ref` ist optional: Ein vollständiges
`refs/heads/...` erfordert, dass der exakte Commit zu diesem Branch gehört; ein
vollständiges `refs/tags/...` erfordert, dass er diesem Tag entspricht. Das Weglassen
impliziert nicht `main`. Die Konfiguration wird aus dem ausgewählten Projekt-Commit
gelesen. Die Auswahl folgt einer festen Reihenfolge: einem Build-Override, dem
eingecheckten `omnitron.framework` und schließlich den Repository-Metadaten des
gesperrten Framework-Pakets. Ältere Pakete ohne Repository-Metadaten verwenden das
deklarierte Repository des Builder-Pakets. Bei der verlinkten Entwicklung wird der
verlinkte Checkout verwendet, sofern keine explizite Quelle ausgewählt wird. Eine
ungültige explizite Konfiguration schlägt fehl, anstatt stillschweigend eine andere
Quelle auszuwählen.

Ein gezielter Override pro Build ersetzt diese Auswahl:

Über die Console oder per RPC erfordert die Auswahl eines anderen SDK-Repositories oder
die Angabe eines nicht leeren Umgebungs-Overrides eine aktuelle Administrator-Sitzung
sowie eine dauerhafte Audit-Absichtserklärung, bevor der Build startet. Quell-Skripte
und Umgebungseinstellungen für Git, Paketmanager oder Interpreter können Code als
Betriebssystembenutzer des Controllers ausführen. Das Audit zeichnet die Namen der
Umgebungsvariablen auf, niemals deren Werte. Ein leeres Umgebungsobjekt stellt keinen
Override dar. Betreiber können registrierte Projekte weiterhin mit eingecheckten
Quelleinstellungen und der bestehenden Controller-Umgebung erstellen. Die lokale CLI
arbeitet mit den bestehenden Zugriffsrechten des aufrufenden Betriebssystembenutzers;
die Umgebungsvalidierung gilt dennoch.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrationen und Browser-Formulare können dieselbe Anfrage mit der reinen Funktion
`parseFrameworkSource` aus `@omnitron-dev/omnitron/release-source` validieren. Sie
gibt den Vertrag `FrameworkSource` zurück und lehnt unbekannte Felder, mehrdeutige
Refs und Zugangsdaten ab; sie ruft keinen Code ab und erteilt keine Berechtigung zum
Erstellen.

Der Build-Dialog der Console stellt dieselben Optionen unter **SDK source** bereit.
Gewöhnliche Builds benötigen keine zusätzlichen Felder. CLI und Console melden das
ausgewählte Repository, die Ref und den exakten Commit im Build-Fortschritt. Overrides
werden zusammen mit der Build-Anfrage aufgezeichnet, und das resultierende Manifest
bewahrt das aufgelöste Repository, den exakten Commit und jede erforderliche Ref auf.
Die Console deaktiviert Overrides ohne aktuellen Administrator-Zugriff oder wenn ein
älterer Controller keine Unterstützung meldet; solche Controller behalten ihr bisheriges
Quellauswahl-Verhalten bei. Zugangsdaten müssen im SSH-Agenten oder Credential-Helper
von Git verbleiben; URLs mit Passwörtern oder HTTP-Tokens werden abgelehnt, bevor die
Anfrage protokolliert wird.

Registry-Downloads verwenden die eigene Konfiguration, Authentifizierung und den
HTTP-Client von pnpm. Der saubere ausgewählte Workspace liefert `pnpm-workspace.yaml`
und `.npmrc`; die Benutzerkonfiguration liefert Zugangsdaten, einschließlich
benutzerspezifischer `tokenHelper`-Befehle. Scope-Registries, TLS- und Proxy-Optionen
folgen derselben Rangfolge wie die Frozen-Installation. Die Download-Verifizierung
führt niemals Paket-Lifecycle- oder `.pnpmfile`-Hooks aus. Die ursprünglichen
komprimierten Bytes müssen mit dem eingecheckten SHA-512 übereinstimmen, bevor ihr
Inhalt die Paketidentität begründen kann.

Führen Sie den Controller in einer gewöhnlichen Umgebung ohne Git-Repository- oder
Objekt-Umleitungen wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY` aus. Die
Quellverifizierung lehnt diese Overrides ab, da sie ändern können, welches Repository
untersucht wird. Der Release-Executor erbt umgebende Umgebungsschlüssel. Eine interne
Registry-Anfrage, die das Entfernen eines Schlüssels erfordert, wird vor dem Starten
eines Workers abgelehnt; eine partielle Umgebung wird nicht als isolierte
Prozessumgebung behandelt. Git-Credential-Helper und SSH-Konfiguration bleiben
verfügbar.

### Aus lokalen Quellen erstellen {#build-from-local-sources}

Der lokale Git-Checkout des registrierten Projekts liefert dessen ausgewählten Commit;
ein erreichbarer Projekt-Hosting-Dienst ist nicht erforderlich, um diese lokalen
Eingaben zu klonen. Verwenden Sie explizit ein lokales SDK-Repository, wenn dessen
Commit nur auf der Build-Maschine verfügbar ist:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Der Builder erstellt weiterhin saubere Klone, führt die Frozen-Installation sowie die
deklarierten Gates aus und verifiziert die Archivinhalte. Vorbereitete Abhängigkeiten
oder eine erreichbare Registry sind erforderlich; die Wahl von lokalem Git macht
fehlende Pakete nicht verfügbar. Bereiten Sie für einen vollständigen Offline-Build
zuerst diese Abhängigkeiten und alle Gate-Fixtures vor.

Die Quellveröffentlichung ist eine separate Beobachtung zur Build-Zeit. Ein lokales
Repository kann eine gültige Build-Eingabe sein, ohne remote veröffentlicht zu sein.
Ein Netzwerkfehler oder eine nicht verfügbare Abstammungslinie gilt als
**unverifiziert**, nicht als Beleg dafür, dass ein Commit unveröffentlicht
ist. Zwischengespeicherte Remote-Tracking-Branches allein belegen noch keine
Veröffentlichung. Die Richtlinie `release.requireOnRemote` des Stacks entscheidet, ob
für ein Deployment eine bestätigte Remote-Veröffentlichung erforderlich ist. Wenn sie
weggelassen wird oder `false` lautet, ist eine Veröffentlichung keine Voraussetzung;
ein Release muss dennoch jede andere Anforderung erfüllen. Ein explizites `true` wird
weiterhin durchgesetzt, auch für importierte Producer. Quell-Overrides überspringen
weder Gates noch Prüfsummenkontrollen oder diese Richtlinie. Diese Zustände geben
niemals an, wo eine Anwendung läuft. Die Offline-Nutzung setzt außerdem voraus, dass die
ausgewählten Quellen, Abhängigkeiten und deklarierten Gates in dieser Umgebung
verfügbar sind.

In der Console identifizieren **Releases → Built with** und der CLI-Befehl
`omnitron release show` die Framework-Quelle und die Paketanzahl. Verwenden Sie `--json`
in der CLI, um die aufgezeichneten npm-Versionen und Integritäts-Digests einzusehen.
Auf einem Remote-Stack erfordert ein Registry-Release einen verifizierten
Execution-Owner und ein kompatibles Node-Target. Sein Anwendungs-SDK bleibt der exakte
gepackte Graph, der vom Producer identifiziert wurde; es muss nicht denselben
SDK-Commit wie der Owner teilen. Ein Backend-Upgrade allein kann dazu führen, dass ein
älterer Owner weiterhin für die Anwendungen zuständig bleibt.

Die Release-Zulassung beschafft native Nachweise über dieselben registrierten
SSH-Zugangsdaten, dieselbe Host-Verifizierung und denselben privaten Netron-Endpunkt
wie die Installation. Sie leitet die Kompatibilität nicht aus der öffentlichen
Daemon-Version ab und verlangt auch nicht, dass eine Anwendung das SDK des
Controllers verwendet. Die aktuelle Remote-Prüfung für Managed-Owner unterstützt
Linux-systemd-Installationen; eine lokale Installation verifiziert ihren residenten
Owner und das native Executable auf dem lokalen Host. Ein geänderter Owner oder eine
geänderte Controller-Freigabe macht den Nachweis ungültig. Ein nicht verfügbarer Owner,
ein unvollständiges Target oder ein gekoppelter Daemon führt zu einer Ablehnung vor
jeder Migration oder jedem Anwendungsneustart. Beheben Sie die genannte Bedingung und
wiederholen Sie die Release-Prüfung; das Ändern eines Build-Zeitstempels stellt keine
Kompatibilität her.

Pinnen Sie `--project-commit`, um einen Build zu reproduzieren. Bei verlinkten Quellen
wählt `--omni-commit` eine Revision aus. Bei Registry-Paketen prüft es den exakten
Commit, der bereits durch deren Archive gepinnt ist.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bindet das statische Bundle für die Gateway-Umgebung dieses Stacks ein.
Das Deployment behält die Build-Verzeichnisse bei, die von laufenden und gestoppten
Gateways eingehängt sind, einschließlich älterer Gateways, die einen Build direkt
einhängen. Ein fehlender `current-<project>-<stack>`-Link identifiziert keinen anderen
Build: Der ursprüngliche Mount bleibt vor der Aufbewahrungsbereinigung geschützt.
Bestehende Browser-Tabs behalten Zugriff auf ihre inhaltsgehashten Assets, wenn ein
neuerer Build veröffentlicht wird.

`--keep-source` behält die Build-Klone nach erfolgreichem Abschluss bei. `--skip-gates`
zeichnet die Gates als nicht ausgeführt auf; es erzeugt kein verifiziertes Release,
das für einen Stack geeignet ist, der diese Gates erfordert.

Um die bestehenden Prüfungen des Workspaces als Release-Gates auszuführen, deklarieren
Sie deren Skriptnamen in der `package.json` des Workspaces. Setzen Sie beispielsweise
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`,
wenn beide Skripte existieren. Jedes läuft der Reihe nach über `pnpm run` mit einer
Frist pro Gate (`1..1440` ganze Minuten; nicht aufgeführte Gates verwenden standardmäßig
`120` Minuten und jedes `GateOutcome` zeichnet `timeoutMs` auf). Unbekannte Gate-Namen
oder Zeitüberschreitungen außerhalb des zulässigen Bereichs lassen sowohl Vorschau als
auch Build fehlschlagen, und der Builder überprüft vor jedem Gate erneut die in Git
gepinnte Gate-Richtlinie sowie die Skriptinhalte. Ein fehlgeschlagenes oder
unterbrochenes Skript lässt jedes nachfolgende Gate als `not-run` markiert zurück.
Verwenden Sie eine Gate-Definition pro Workspace. Ein Projekt, das sowohl diese Liste
(oder `gateTimeoutMinutes`) als auch `scripts/gates.mjs` bereitstellt, schlägt bei der
Validierung fehl.

Lesen Sie vor dem Deployment die Gate-Ergebnisse und die Artefaktliste. Das Manifest
beschreibt, was erstellt wurde; das Audit-Protokoll des Daemons beschreibt, welches
Release ein Stack übernommen hat.

## Verstehen, was gebaut wurde und was läuft {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build,
der auf mehrere Stacks deployed werden kann; das Bauen oder Herunterladen
startet noch keine Anwendungen. Halten Sie diese Beobachtungen auseinander:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Quell-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozessstatus, Anwendungsanzahl und Erreichbarkeit der Nodes |
| Letztes aufgezeichnetes Deployment | Der neueste `stack.start`-Audit-Eintrag für diesen Stack |
| Attestierung | Was Probes gemessen haben, auf welchem Stack und zu welchem Zeitpunkt |
| Git-Publikations-Snapshot | Das zum Build-Zeitpunkt aufgezeichnete Ergebnis der Quellpublikation; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**.
**Deployment state** listet die zugehörigen Stacks, deren Platzierung, die
Anzahl laufender/konfigurierter Anwendungen sowie das letzte aufgezeichnete
Deployment auf. Dieselbe Ansicht erscheint in den Release- und Stack-Details.
Stack- und Release-Links verbinden diese Ansichten miteinander. Die Artefaktliste
zählt den Speicherplatz auf dem Controller innerhalb des ausgewählten
Projektfilters. Sie gibt nicht die Anzahl aktiver Deployments an. **High host
load** protokolliert, wenn der Fünf-Minuten-Load-Average eines Build-Hosts beim
Abschluss der Prüfungen über der Anzahl seiner CPU-Kerne lag; Gate-Ergebnisse
bleiben davon getrennt.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6`
zwei konfigurierte Stacks, wobei nur der Remote-Stack läuft. Ein historisches
Release neben `test` beweist nach späteren Updates nicht, dass diese Prozesse
noch denselben Build verwenden. Aktualisierte Owner melden verifizierte
Startbelege (Launch Receipts): Die Release-ID, der ursprüngliche
Manifest-SHA-256, der Artefakt-SHA-256, die Launch-ID und der
Verifizierungszeitpunkt werden mit jeder Prozessbeobachtung mitgeführt. Die
Console zeigt **Launch release verified** nur dann an, wenn jede beobachtete
laufende Anwendung vollständige, konsistente Startnachweise aufweist. Fehlende
Peers, Legacy-Owner, widersprüchliche Manifeste und gemischte Releases bleiben
explizit sichtbar. Ein Beleg identifiziert das beim Start zugelassene Artefakt;
er prüft nicht fortlaufend bereits in den Arbeitsspeicher geladenen Code. Leiten
Sie die Startidentität niemals aus dem letzten Audit-Eintrag, einem
Verzeichnisnamen oder einem Build-Cache-Marker ab. Ein nicht erreichbarer Node
oder eine fehlgeschlagene Inventaranfrage bleibt unbekannt – nicht gestoppt
oder leer. Launch Receipts vertrauen dem Node, seinem Prozess-Owner und dem
lokalen Dateisystem; sie sind keine signierten Remote-Attestierungen gegen
einen kompromittierten Host oder einen anderen Prozess mit denselben Rechten des
Betriebssystembenutzers.

Der Owner meldet außerdem unabhängig von der `launchId` des Belegs die aktuelle
`generation` der Anwendung. Der gemeinsame Reader verlangt, dass diese
übereinstimmen, wenn der Owner eine Generation liefert. Dies umfasst
Thread-Worker, Prozess-Pools und reine Worker-Anwendungen ohne einzelne
Haupt-PID; `pid: null` bedeutet nicht, dass eine solche Anwendung gestoppt
wurde. Der Austausch eines Kindprozesses macht den aktuellen Beleg ungültig.
Bei installierten Anwendungen wiederholt der automatische Austausch vor dem
Spawnen die ursprüngliche Überprüfung der ausführbaren Datei und der
Loader-Umgebung. Sobald sich die Zugehörigkeit stabilisiert hat, prüft der
Owner das installierte Release erneut und bestätigt ausschließlich die exakten,
aktiven Supervisor-Kindprozesse und Pool-Worker, die während dieser gesamten
Prüfung beobachtet wurden. Eine geänderte Datei, eine fehlgeschlagene Zulassung,
ein fehlender Worker oder ein gleichzeitiger Stopp belässt den Grund explizit
bei **unreported**. Reguläres Worker-Recycling kann daher wieder einen
verifizierten Beleg erlangen, ohne die gesamte Anwendung neu zu starten. Eine
teilweise abgeschlossene Größenänderung (Resize) kann die tatsächlichen
Mitglieder bestätigen; Bereitschaft (Readiness) und die angeforderte
Worker-Anzahl bleiben getrennte Beobachtungen.

Eine veraltete oder fehlerhafte Generation lässt sich nicht durch eine positive
PID retten. Ältere Owner ohne Generation behalten ihre PID-basierte Auswertung
bei; Anwendungen ohne Haupt-PID bleiben **unreported**, bis ein aktualisierter
Owner ihren Start beobachten kann. Ein Backend-Update allein kann diesen
fehlenden Nachweis nicht erzeugen. Bei verteilten Stacks trägt jedes physische
Replikat seine eigene Generation und seinen eigenen Beleg; eine aggregierte
Zeile ersetzt niemals ein nicht verfügbares Replikat.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Dieser schreibgeschützte Befehl verwendet dasselbe Modell wie die Console.
Exit-Code `0` bedeutet, dass die verfügbaren Beobachtungen den Bericht
eindeutig auflösen; `2` steht für unvollständige Nachweise, einschließlich eines
nicht gemeldeten aktuellen Releases oder nicht verfügbarer Historie bzw. nicht
verfügbaren Inventars; `1` bedeutet einen Befehlsfehler. Die JSON-Ausgabe
trennt `inventory`, `history` und das jeweilige `runningRelease` pro Stack. Die
älteren JSON-Ausgaben von `list` und `show` behalten `deployedOn` aus
Kompatibilitätsgründen bei und kennzeichnen dessen Bedeutung mit
`deploymentEvidence: "audit-history"`.

Wenn Startnachweise fehlen oder sich eine Installation möglicherweise geändert
hat, verwenden Sie **Inspect installed files** in der Zeile des Deployment
state des Stacks oder `--inspect-installed` in der CLI. Dies ist eine
explizite, schreibgeschützte Operation, die Viewern zur Verfügung steht; sie
läuft niemals während des Status-Pollings und startet niemals Anwendungen neu.
Der Node verknüpft seinen Lesevorgang mit frischen Owner-Beobachtungen des
Prozesses, der Startzeit und des Einstiegspunkts und bildet anschließend die
Hashes der aufbewahrten Archive sowie des aktuellen Bootstraps. Der Controller
gleicht den SHA-256-Hash **und die Byte-Anzahl** des Archivs mit jedem
passenden Projektmanifest ab.

Das Ergebnis trennt ein aufbewahrtes Basis-Release von installierten
Änderungen. Ein geänderter Bootstrap oder ein anderer gemeldeter Framework-Build
gilt als **modified**. Wiederverwendete Artefakte können zu mehreren Releases
passen: Alle Kandidaten bleiben als mehrdeutig (ambiguous) sichtbar. Bei
eingefrorenen Installationen kann `InstalledArtifactObservation` zudem bis zu
zwei `retentionPins` (`{ releaseId, manifestSha256 }` aus dem privaten v2-Beleg,
die bei `changed-during-inspection` gelöscht werden) ausschließlich als positive
Aufbewahrungshinweise (Retention Hints) enthalten – niemals als Beweis für
geladenen Code und niemals als Erlaubnis, nicht gepinnte Releases zu löschen.
Ein übereinstimmender Bootstrap ist nur eine partielle Installationsprüfung;
andere Dateien und der geladene Arbeitsspeicher sind damit nicht nachgewiesen.
Festplattenbeobachtungen erzeugen niemals Launch Receipts. Fehlende Archive,
nicht unterstützte Node-Backends, nicht verfügbare Build-Stamps, Katalogfehler
und Änderungen während der Inspektion bleiben explizit sichtbar, statt zu einem
falschen Treffer zu führen. Die JSON-Ausgabe fügt eine separate
`installed`-Collection hinzu, ohne `runningRelease` zu verändern; Änderungen,
Mehrdeutigkeiten oder eine unvollständige Inspektion enden ebenfalls mit
Exit-Code `2`.

Die Inspektion ist begrenzt: ein Scan pro Node, höchstens 32 Anwendungs-Handles,
acht Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiveingabe pro
Node. Archiv-Subprozesse haben eine Frist von zehn Sekunden und eine begrenzte
Ausgabe; die Festplattenarbeit des Nodes hat eine Frist von 45 Sekunden. Ein
Stack inspiziert höchstens 16 Nodes mit vier gleichzeitigen Anfragen und meldet
alle Nodes, die wegen des Zeitbudgets ausgeschlossen wurden. Größere
Installationen oder fehlende Quellen erfordern eine separate
Integritätsuntersuchung. Vom Viewer werden keine Dateipfade, Umgebungsvariablen
oder Archivinhalte entgegengenommen.

Das neutrale Label **History: test** steht für ein aufgezeichnetes Deployment.
**Git: publication recorded** bedeutet, dass das Manifest ein positives Ergebnis
für die Quellpublikation aufgezeichnet hat. **Git: unpublished source** bedeutet,
dass ein negatives Ergebnis aufgezeichnet wurde, einschließlich einer explizit
lokalen Quelle. **Git: unverified** bedeutet, dass der Builder die Publikation
nicht feststellen konnte. Diese Labels beschreiben Quellnachweise, nicht eine
Ausführung auf localhost, den Upload-Status im Artifact Store oder die aktuelle
Verfügbarkeit eines Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origins ab.
Zwischengespeicherte Remote-Refs allein können eine Publikation nicht belegen.
Ältere Manifeste behalten die schwächere Remote-Tracking-Beobachtung ihres
Builders bei; ein Upgrade der Console stärkt diese Belege nicht und schreibt sie
auch nicht um. Führen Sie einen Rebuild durch, um die neue Beobachtung zu
erhalten. Die bestehende Stack-Policy `requireOnRemote` wertet weiterhin das
aufgezeichnete Ergebnis aus, sodass ein Upgrade gepinnte Releases oder ein
Rollback nicht stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace bei. Der
Deployment-Status verknüpft diesen Namespace mit dem kanonischen Projekt/Stack
und wählt den neuesten Datensatz aus. Widersprüchliche Datensätze oder ungültige
Zeitstempel bleiben explizit als Unsicherheit ausgewiesen; eine zusätzliche
Projektregistrierung ist nicht erforderlich.

Der browser-sichere Einstiegspunkt `@omnitron-dev/omnitron/release-reading`
exportiert `isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory`
und `readSourcePublication` für andere Clients. Er setzt die bestehenden Stack-
und Audit-APIs zusammen, ohne etwas bereitzustellen, zu starten, zu stoppen
oder zu deployen; `preparationFromRun` und `deploymentConfirmed` lehnen Issuer-
oder Deployment-Läufe ab, deren Schritte `remoteOutcome === 'unconfirmed'` melden.

## Abhängigkeitsidentität {#dependency-identity}

Führen Sie für die lokale SDK-Entwicklung `omnitron sdk init` aus, um den verwalteten pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides werden im Entwicklungsprofil ausgehend vom Consumer-Workspace aufgelöst, einschließlich transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte Pakete oder `omnitron sdk vendored` für committete Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides.
Es fragt pnpm nach den effektiven Overrides, validiert den Paketnamen jedes
Archivs und speichert dessen Version sowie den SHA-256-Hash in `BUNDLE.json`.
Das Zielsystem installiert exakt dieselben Bytes. Ein fehlendes Archiv oder ein
Archiv außerhalb seines Quell-Workspaces lässt den Build fehlschlagen, anstatt
stillschweigend das veröffentlichte Paket auszuwählen. Die Kopie wird vor
Abschluss des Bundles erneut überprüft; das Ändern eines Archivs während des
Packens lässt den Build fehlschlagen. Archivinhalte, die Auflösungs-Konfiguration
(Resolution Configuration) und Lockfiles fließen ebenfalls in den
Anwendungs-Build-Cache ein, einschließlich Ersetzungen mit gleicher Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden dasselbe Override
wie transitive Consumer. Auch Registry-Versions-Overrides bleiben erhalten.
Plattformspezifische Binärdateien werden auf dem Zielsystem installiert; ein
macOS-`node_modules`-Verzeichnisbaum wird niemals auf Linux kopiert. Aktualisieren
Sie nach der Veröffentlichung einer Abhängigkeit auf npm deren Version und das
Lockfile, entfernen Sie das lokale Archiv-Override und verifizieren Sie vor dem
Deployment eine saubere Installation.

### Eine Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie bei einem koordinierten Xec- oder Kysera-Release jede exakte
Version mit dem gespeicherten SHA-512-Hash des Publishers. Ein akzeptierter
Upload, ein Distribution-Tag und ein herunterladbares Tarball können zu
unterschiedlichen Zeitpunkten sichtbar werden. Laden Sie das Paket anhand des
Paketnamens und der exakten Version aus einem frischen Cache herunter, um
denselben Index wie bei einer Installation zu nutzen. Wenn dieser Lesevorgang
`ETARGET` zurückgibt, nachdem npm den Upload akzeptiert hat, behalten Sie den
ursprünglichen Beleg bei und wiederholen Sie den Lesevorgang, während sich der
Registry-Index aktualisiert.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Vergleichen Sie den SHA-512-Hash der heruntergeladenen Bytes sowohl mit der
Registry-Integrität als auch mit dem Vorbereitungsbeleg (Omnitron 0.4.49 pinnt
Xec `0.13.11` und Kysera `0.10.8`). Sobald der gesamte Batch übereinstimmt,
aktualisieren Sie die Manifeste und das Lockfile gemeinsam. Begrenzen Sie jede
Ausnahme für das Mindestalter von Releases (Minimum Release Age) auf eine exakte,
verifizierte Paketversion. Führen Sie zwei Builds aus separaten, sauberen
Checkouts mit derselben Node-Binärdatei, derselben pnpm-Version und demselben
Ziel aus. Vergleichen Sie die Runtime, die Anwendungsarchive und die statischen
Assets und testen Sie anschließend die Zulassung der resultierenden Archive
gegen die Ziel-Runtime. Produktive Release-Registrierungen verweisen weiterhin
auf ihre ursprünglichen Digests.

### Eine Remote-Übertragung verfolgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie
`omnitron --json stack progress <project> [stack]` aus. Jeder Remote-Stack-Start
weist der Bereitstellung und Auslieferung über seine Nodes hinweg eine
Operations-ID zu. Klappen Sie **Transfer details** auf, um diese ID, den
Zeitstempel oder das ausgewählte Release zu kopieren. Zwei Stacks, die sich
einen Host und einen Anwendungsnamen teilen, verfügen über getrennte
Beobachtungen. Der neueste Bericht für jeden Stack, jeden Node und jede
Anwendung wird im Arbeitsspeicher des Controllers vorgehalten. Ein älterer
Controller liefert möglicherweise Berichte ohne Workspace-Identität. Die Console
hält diese hinter einem expliziten Steuerelement verborgen. Verwenden Sie
**Audit** für aufgezeichnete Starts und **Releases** für Nachweise darüber,
welches Artefakt ein Prozess geladen hat.

## Verknüpfte Quellcode-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können einen benachbarten Omnitron-Checkout gemeinsam nutzen. Der Release-Builder reproduziert dieses relative Layout mit sauberen Klonen gepinnter Commits. Anwendungs-Tooling kann dieselbe Validierung über den reinen Node-Einstiegspunkt `@omnitron-dev/omnitron/source-layout` verwenden:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planer lehnt mehrere externe Quell-Roots, Nicht-Workspace-Ziele und Layouts ab, die aus dem isolierten Build-Verzeichnis ausbrechen. Das Tooling muss außerdem prüfen, ob die installierten Links und Paket-Manifeste vorhanden sind. Veröffentlichte Abhängigkeiten benötigen kein Layout mit benachbartem Checkout. Ersetzen Sie diese Validierung nicht durch eine zulässige Anzahl an Links: Das Hinzufügen eines Framework-Moduls ändert nichts daran, ob ein Layout reproduzierbar ist.

Bei der Verifizierung einer gepatchten Vorgänger-Lockfile während eines ersten Scoped-Registry-Übergangs exportiert `@omnitron-dev/omnitron/source-layout` außerdem `previousPrismLayout(lockfile, selector, digest)` (dies erfordert einen exakten Selektor `'@omnitron-dev/prism@<semver>'` sowie einen 64-stelligen Hex-SHA-256-Digest, der mit `patchedDependencies` der Lockfile und dem `patch_hash` jedes Prism-Snapshots übereinstimmt). `readReleaseGraph` und `readFrameworkLayout` lehnen weiterhin alle lokalen `@omnitron-dev/*`-Patches für Release-Kandidaten ab.

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## Das bereitgestellte System verifizieren {#verify-the-deployed-system}

Eine Attestierung protokolliert, was Probes über ein Release auf einem benannten Stack gemessen haben. Ein erfolgreicher Build allein belegt noch nicht, dass die bereitgestellte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die eigenen Probes des Releases auf dem Node des Stacks bereit und führt sie unter dessen Deployment-Lease aus. Das Projekt liefert seine eigene Probe-Implementierung. Der Daemon protokolliert die Ergebnisse sowie die Herkunft der Probe-Quellen.

Um stattdessen ein bereits erfasstes Ergebnis einzureichen:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie genau einen Eingabemodus: `--on-node` oder `--from`. Der Daemon prüft die Aktualität der Attestierung anhand der Deployment-Historie. Ein protokolliertes Fehlschlagen einer Probe bleibt ein Fehlschlag; das Speichern des Ergebnisses macht es nicht zu einem bestandenen Gate.

## Ein Release zwischen Maschinen verschieben {#move-a-release-between-machines}

Konfigurieren Sie `releaseStore` in der Daemon-Konfiguration und bewahren Sie die zugehörigen Zugangsdaten im Vault auf. Die Transfer-Befehle verwenden den Artifact Store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Ein Pull prüft das empfangene Release, bevor es lokal verfügbar gemacht wird. `--root <dir>` ändert das lokale Release-Stammverzeichnis. `push --repair` schreibt Objekte neu, wenn ein Store als beschädigt erkannt wurde; dies ist eine explizite Reparaturoperation.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einziger S3-Bucket kann Builder auf verschiedenen Maschinen bedienen. Verwenden Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Für einen an Loopback gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit dessen lokalem Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zu demselben Bucket hinzu. Omnitron verwendet Xec, um für jeden Transfer einen privaten Forwarding-Socket zu öffnen. Die CLI, Build-Jobs und die Console verwenden dieselbe Konfiguration.

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

Das SSH-Dienstkonto benötigt lediglich lokales Forwarding an die deklarierte numerische Loopback-Adresse und den Port. Beschränken Sie dessen Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent-Forwarding, PTYs und Remote-Forwarding deaktiviert. Ein verschlüsselter privater Schlüssel kann einen Vault-Eintrag in `ssh.passphrase` benennen. Bevor Sie die Route aktivieren, verifizieren Sie den SSH-Server-Fingerprint über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Beschränken Sie einen Writer auf die Objekte seines Projekts und gewähren Sie Readern nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Release erstellen**, um das konfigurierte Ziel einzusehen. Diese Prüfung liest die Konfiguration aus. Bestätigen Sie die tatsächliche Zustellung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host per Pull abrufen und den SHA-256-Hash des Index vergleichen. Eine geschlossene SSH-Route bricht den Transfer ab. Eine Wiederholung des Vorgangs prüft den S3-Index. Loopback-Endpunkte auf verschiedenen Maschinen sprechen getrennte Dienste an, sofern die Route nicht konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Format-2-Indizes in einen gemeinsam genutzten Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store unabhängige Writer-Zugangsdaten für das Präfix jedes Projekts und schreibgeschützte Zugangsdaten für dessen Consumer aus. Gewähren Sie Writern bedingtes PUT und GET auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein produktives Profil zuweisen. Ein Reader muss beim Schreiben scheitern, ein Builder muss beim Schreiben in das Präfix eines anderen Projekts scheitern, und ein anonymes GET eines bekannten Index muss fehlschlagen. Vergleichen Sie den tatsächlichen Index-Digest und die Archiv-Bytes nach einem Pull auf jedem beteiligten Host sowie nach einem unterbrochenen Transfer.

Ein reines Forwarding-OpenSSH-Konto kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie Unix-Socket- und Reverse-Forwarding, Agent-Forwarding, X11 und PTY-Zuweisung für dieses Konto. Geben Sie pro Node einen eigenen Schlüssel aus und machen Sie die autorisierten öffentlichen Schlüssel für das Konto lesbar. Bestätigen Sie die effektive Policy mittels `sshd -T -C` und testen Sie ein erlaubtes sowie ein abgelehntes Ziel. Bewahren Sie SSH-Zugangsdaten und S3-Zugangsdaten jeweils in den Vaults der entsprechenden Nodes auf.

Prüfen Sie sowohl den Sicherheits-Support des S3-Servers als auch dessen Kompatibilität mit bedingten Schreibvorgängen. Das archivierte MinIO-Community-Image vom September 2025 akzeptiert gefälschte Unsigned-Trailer-Schreibvorgänge unter den im Herstellerhinweis dokumentierten Bedingungen. Ein isolierter Bucket und ein privates Netzwerk verifizieren keine Anfragesignatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` meldet Prune lediglich, was entfernt würde. Über RPC (`OmnitronRelease.prune`) und in der Console unter **Releases → Bereinigen** erfordert das Löschen den 64-stelligen Hex-`review`-Digest, der von der Vorschau zurückgegeben wird (das veraltete `apply: true` wird abgelehnt), und unterstützt ein Scoping pro Projekt. Ein angewendetes Pruning schützt Releases, die in den neuesten Deployment-Datensätzen und aktiven Stack-Auswahlen (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` sowie Worker- oder Consumer-Nachweisen) genannt werden. Ist diese Historie nicht verfügbar oder hat ein protokolliertes Release keine Identität, verweigert das normale angewendete Pruning die Ausführung. Dieser Schutz attestiert nicht die aktuelle Prozessidentität; bewahren Sie Wiederherstellungsartefakte explizit auf und untersuchen Sie Out-of-Band-Deployments vor dem Löschen.

Das Aufbewahren eines Artefakts ist nur ein Teil der Wiederherstellung. Eine frühere Anwendung muss weiterhin mit dem aktuellen Schema kompatibel sein. Siehe [Produktionsbereitschaft](../deployment/production-readiness.md).

### Archiv-Ausmusterung nach Bestätigung {#post-confirmation-archive-retirement}

Im standardmäßigen, daemon-privaten Release-Store des Controllers (übersprungen, sobald `OMNITRON_RELEASES_DIR` gesetzt ist, Builds laufen oder in der Warteschlange stehen, Audit nicht verfügbar ist oder ein beliebiger Stack unvollendete Operationen, unvollständige Platzierungsnachweise oder unbestätigte Anwendungs-Releases aufweist) mustert ein frisches bestätigtes Deployment oder ein Handoff automatisch nicht referenzierte, veraltete Anwendungsarchive aus:

- **Geschützte Mengen:** Bewahrt die 5 neuesten vollständigen Builds pro physischem Projekt (`project` + `omni`-Identität), aktive Stack-Auswahlen, Startbestätigungen, aktive Deployment-Ziele und Rollback-Releases, Worker-/Consumer-Releases, importierte Producer-Ketten, Checkouts mit `src/` sowie aktive `files:job:*`-Transfers auf.
- **Freigabe verbrauchter Grants:** Gibt einen verbrauchten Files-Publikations-Grant erst frei, nachdem eine ununterbrochene, bestätigte Deployment-Kette mindestens zwei bestätigte Ersetzungen zurückverfolgt wurde (`depth >= 2`, um Rollback zu erhalten) und der einzelne abgeschlossene Transfer-Job gegen die Inode des physischen Release-Verzeichnisses verifiziert wurde.
- **Atomares Abtrennen und Rückgewinnung beim Empfänger:** Prüft unter dem SQLite-Writer-Lock erneut die Eigentümerschaft, benennt `<release>/artifacts` atomar in `<release>/.retired-artifacts` um und entfernt ausschließlich verifizierte `.tar.gz`-Archive (wobei beschädigte oder unvollständige Archive isoliert werden, statt unverifizierte Bytes zu löschen). Das Release-Verzeichnis, `statics/`-Gateway-Pfade, `manifest.json` und Vorbereitungsprotokolle bleiben intakt, installierte Worker-Bäume bleiben unberührt, ausgemusterte Releases fallen aus deploybaren Auflistungen heraus (`loadRelease` lehnt mit `'The release archives have been retired'` ab) und das Ergebnis wird als `release.retention.archived` oder `release.retention.deferred` auditiert. Nachdem eine bestätigte Controller-Beförderung ein veraltetes Archiv lokal ausgemustert hat, benachrichtigt der Controller außerdem inaktive empfangende Slaves über `OmnitronFileNode.confirmArchiveRetirement` (sofern `OMNITRON_RELEASES_DIR` nicht gesetzt ist), um verifizierte veraltete Release-Archive sowie nachweislich gestoppte Installationsbäume sicher über `O_NOFOLLOW`-Deskriptor-Durchläufe abzutrennen und zu entfernen (mit Auditierung als `release.retention.recipient-archived` oder `release.retention.recipient-deferred`), und greift bei nachfolgenden bestätigten Starts bis zu 4 der ältesten zurückgestellten Empfänger-Bereinigungen wieder auf.

## Integration von Projekt-Tools {#project-tool-integration}

Anwendungsspezifische Probes und Account-Tools gehören in das Anwendungs-Repository. Omnitron stellt den Node-Transport, die Deployment-Koordination und die Container-Adressen bereit.

Die Container-Umgebung verwendet `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` und `<PROJECT>_GATEWAY_CONTAINER`. Der Namespace leitet sich vom registrierten Projektnamen ab, in Großbuchstaben und mit Unterstrichen anstelle von Satzzeichen. Die Werte verwenden das tatsächliche Container-Präfix des Stacks. Ein Projekt namens `sample` erhält daher `SAMPLE_PG_CONTAINER`, selbst wenn seine Container ein benutzerdefiniertes Präfix verwenden.

Dieser Vertrag ermöglicht es, dass eine private Anwendung ein Integrationstestfeld bleibt, ohne ihre Identität Teil des Frameworks werden zu lassen.

Betreiberseitige TypeScript-Tools können `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und `StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations` importieren. Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus Browser-Bundles heraus und überlassen Sie dem Daemon die Aufbewahrung der Transport-Zugangsdaten in seinem Vault. Die reguläre CLI und die Console-Pipelines bleiben die Schnittstelle zum Ausführen und Verfolgen von Deployments.

### Einen Deployment-Beleg verifizieren {#deployment-target}

Eine Pipeline kann nach dem Staging eines Builds erfolgreich abschließen. Um festzustellen, ob sie auch die beabsichtigte Anwendung aktiviert hat, prüfen Sie das gespeicherte Ziel und den Ausführungsbeleg getrennt. Die Hilfsfunktionen in `@omnitron-dev/omnitron/deployment-target` beantworten drei Fragen.

| Frage | Prüfung |
| --- | --- |
| Ist dies die beabsichtigte Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem unbedingten Xec-Schritt ohne Wiederholungen oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss zum Schritt passen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Run- und Pipeline-IDs, die erwartete Definitionsrevision, das Ziel und den optionalen Review-Digest. Ein parametrisierter Lauf kann sich nicht qualifizieren. |
| Wurde die Aktivierung gemeldet? | `deploymentConfirmed` erfordert den Erfolg für den Lauf und den einzelnen Xec-Schritt, Exit-Code Null sowie eine abschließende JSON-Zeile, die ausschließlich `status: "confirmed"` und das passende `deployment` enthält. |

Verwenden Sie `checkedDeploymentCatalog` für die ersten beiden Ergebnisse einer Scoped Discovery. Es lehnt nicht zugehörige Zeilen älterer Controller ab, die den Scope ignorieren. Eine gespeicherte Route verleiht keine Berechtigung. Für den aktuellen Prozesszustand folgen Sie [das laufende Release](#understand-what-is-built-and-what-is-running).

## Befehlsreferenz {#command-reference}

| Befehl | Zweck |
| --- | --- |
| `omnitron release build <project>` | Gepinnte Projekt- und Runtime-Commits bauen |
| `omnitron release list` | Controller-Artefakte und protokollierte Deployment-Historie auflisten |
| `omnitron release status <project>` | Stack-Platzierung, Prozesszustand und getrennte Deployment-Historie einsehen |
| `omnitron release show <id>` | Commits, Gates und Artefakte inspizieren |
| `omnitron release attest <id>` | Probe-Ergebnisse für einen Stack protokollieren |
| `omnitron release push <id>` | In den konfigurierten Artifact Store hochladen |
| `omnitron release pull <id>` | Ein gespeichertes Release abrufen und verifizieren |
| `omnitron release prune` | Aufbewahrung vorschauen oder anwenden |

Verwenden Sie `--help` bei einem Befehl für dessen vollständigen Optionssatz.

## Vorbereitung ohne Beeinträchtigung des laufenden Releases {#prepare-without-damaging-the-running-release}

Die Remote-Anwendungsinstallation verwendet ein separates Verzeichnis, das durch die Paketversion und den Artifact-Digest identifiziert wird. Eine Neuinstallation einer Paketversion leert das aktuell laufende Verzeichnis nicht. Das erneute Öffnen einer bereits vorbereiteten Remote-Publikation verwendet die erfassten Anwendungspfade erneut (sowohl das primäre `directory`/`treeSha256` als auch `requestDirectory`/`requestTreeSha256` sowie `installationDigest` des verwalteten Handoffs) und validiert das vollständige Verzeichnis, das Konto und die Paarzuordnung **vor** dem Entpacken oder Anfassen einer Anwendung – wobei jedes geänderte Paar oder jede Verzeichnisabweichung abgelehnt wird, anstatt zusätzliche UUID-Kollisionsverzeichnisse zuzuweisen. Eine fehlgeschlagene Übertragung, Archivvalidierung oder Zielprüfung lässt bestehende Anwendungsdateien unverändert. Geprüfte Releases installieren bei Ankunft niemals Pakete. Der explizite Legacy-Entwicklungs-Bundle-Pfad verfügt über separate Installations- und Engine-Prüfungen; er ist kein Fallback für ein abgelehntes geprüftes Release.

Der Installationsbeleg zeichnet das unveränderte Anwendungs-SDK und die Payload, die Producer- und Consumer-Identitäten, das genaue Ausführungsziel und die physische Eigentümerbindung auf. Die Wiederverwendung des Belegs eines anderen Eigentümers wird abgelehnt, selbst wenn seine SDK-Bytes übereinstimmen. Die Vorbereitung wertet kein Anwendungsmodul aus. Ein installierter Eintrag muss seine Belegprüfung vor der Bootstrap-Introspektion oder Skriptausführung bestehen; ein fehlender oder geänderter Beleg kann ihn nicht stillschweigend in eine Entwicklungs-App umwandeln.

Für jeden Node müssen alle ausgewählten Artefakte erfolgreich installiert und migriert werden, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird kein Kandidat auf diesem Node aktiviert. Frühere erfolgreiche Migrationen können bereits festgeschrieben worden sein: Dies ist keine Transaktion über Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schemaänderungen und verifizierte Datenbank-Backups.

Die Publikation bewahrt Definitionen von Anwendungen außerhalb des ausgewählten Deployments, aktualisiert die Release-Pfade des expliziten Host-Upgrade-Vertrags unter Beibehaltung seiner Hooks und schreibt private Boot-Dateien durch atomaren Dateiaustausch. Ein privater On-Node-Registrierungs-Snapshot unterstützt die Wiederherstellung der vorherigen Konfiguration nach einem Publikations-/Registrierungsfehler. Eine Publikation mehrerer Dateien kann unterbrochen werden; der Host-Upgrade-Preflight lehnt inkonsistente Konfigurationen ab. Die Wiederherstellung der Konfiguration beweist für sich genommen nicht, dass laufende Prozesse zurückgesetzt wurden; prüfen Sie den Anwendungszustand und das Deployment-Ergebnis.

### Vorausbau vor dem laufenden Checkout {#published-source}

Angenommen, ein sauberer registrierter Checkout muss auf Revision A bleiben, während sein veröffentlichter Branch für Revision B bereit ist. Platzieren Sie für einen `xec update stack-auto`-Vorgang ein `publishedSource`-Objekt unter `builder` in einer separaten privaten Richtlinie. Es nimmt genau drei Felder entgegen.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständiger SHA von A. Der ausgecheckte Branch, seine lokale Branch-Ref und HEAD müssen übereinstimmen. |
| `commit` | Vollständiger SHA von B, ein anderer von A abstammender Commit. Die lokale Remote-Tracking-Ref und der vom Remote angekündigte Branch müssen beide auf B zeigen. |
| `remoteSha256` | Kleingeschriebener SHA-256 der genehmigten Fetch-URL ohne abschließenden Zeilenumbruch. Das Remote muss eine Fetch-URL und eine identische Push-URL haben. |

Der Issuer erstellt einen sauberen Snapshot aus der verifizierten Tracking-Ref und belässt den registrierten Checkout und seine Abhängigkeiten an Ort und Stelle. Eine Änderung einer der beiden Revisionen oder des Remotes vor der Auslieferung blockiert das Update. Behalten Sie dieselbe Richtlinie für Prüfung, Vorbereitung, Aktivierung und Abgleich nach einer verlorenen Antwort bei. Eine spätere Branch-Änderung kann Ihnen nicht sagen, ob ein ausgelieferter Vorgang ausgeführt wurde. Prüfen Sie seinen Beleg, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen Branch zu folgen. Prüfen Sie bei einem Backend-Handoff separat alle [historischen Mount-Belege](./backend-handoff.md#historical-mounts).

### Selektive Tests, Issuer-Builds und Offline-Bundles {#selective-tests-and-issuer-builds}

- **Selektive Testvorschau und -ausführung:** Zeigen Sie vor dem Start in der Vorschau an, welche Test-Gates ein Build bei einer festgelegten Revision ausführen würde:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (die Übergabe des zurückgegebenen `--test-scope <digest>` bindet den Build an genau diese Auswahl; beachten Sie, dass flache Klone ohne `--test-base`-Historie keine betroffene Menge nachweisen können). Projekte, die selektive Gates implementieren, stellen `scripts/gates.mjs --only=...` bereit. Stacks, die Producer-Artefakte importieren, können außerdem `release.requiredProducerGates` in `StackReleaseRequirements` erzwingen.
- **Issuer-Builds und Offline-Registry-Bundles:** Delegieren Sie die Release-Erstellung mit `omnitron release build ... --issuer <node-id> --run-id <uuid>` an einen registrierten Issuer-Node
  (wobei `--run-id` vor dem Auflösen von Test-Baselines validiert, der vollständige Stdout-Stream vor dem Validieren von Issuer-Build-Belegen geleert und `releaseBuild` immer dann zurückgehalten wird, wenn ein Remote-Schritt mit `remoteOutcome === 'unconfirmed'` endet; oder prüfen Sie den Build-Plan mit `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Stellen Sie für Linux-x64-Issuer-Builds ohne Live-Registry-Zugriff einen verifizierten Offline-Mirror über `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` bereit.
- **Verifizierung von Offline-Web-Subtree und nativem `sourceStamp`:**
  `inspectReleaseArtifact` verifiziert sowohl `subtree: { directory, manifestSha256, artifactSha256 }` für statische Web-Builds als auch `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) für native Artefakte.
- **Übernahme von Vendored SDKs und Rollback-Vorbereitung:** Übernehmen Sie eine saubere Omnitron-Revision als Vendor-Paket mit
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  und übernehmen Sie sie über `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Bevor Sie einen Consumer-Stack auf ein neues Registry-SDK-Release umstellen, bereiten Sie dessen Rollback-Snapshot mit
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>` vor
  und prüfen Sie anschließend das entstandene vorbereitete Token mit
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` und `--check` schließen sich gegenseitig aus, und `--previous` erfordert `--registry-artifacts`).

### Unveränderliche Pools für statische Assets {#immutable-static-asset-pools}

Um `ChunkLoadError` zu verhindern, wenn Benutzer Tabs über Frontend-Deployments hinweg geöffnet halten, bewahren Sie vorherige gehashte Assets im unveränderlichen Asset-Pool des Hosts unter
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` auf:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Jede Anfrage deklariert den Eigentümer `(project, stack, app)` und ein vollständiges Verzeichnis-SHA-256-Manifest. Die Publikation lehnt URL-Kollisionen mit unterschiedlichen Bytes ab, zeichnet ein dauerhaftes ausstehendes Manifest für die Absturzwiederherstellung auf und liefert für fehlende Assets echte `404`-Antworten mit `Cache-Control: no-store` (niemals ein SPA-HTML-Fallback). Serverseitige Deployment-Skripte können `RemoteDeployer.carryPreviousBuildForward` (eigentümerbezogen), `immutableAssetsRoot(owner)`, `publishLocalAssets` und `verifyLocalAssets` (`LocalAssetProof`) aus `@omnitron-dev/omnitron/operations` verwenden.

### Ein Gateway stagen, während die alte Website Traffic bedient {#prepare-gateway}

Fordern Sie für ein direktes Gateway das Staging während der **ersten** Files-Auslieferung an. Halten Sie von einem erstellten Controller-Checkout mit einer geprüften Anwendungsrichtlinie bei der Vorbereitung an, um das Ergebnis vor dem Umschalten zu inspizieren.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidatenbaum, während die ursprüngliche Website live bleibt. Eine bestehende Vorbereitung behält ihre ursprünglichen Eingaben. Bei der Aktivierung prüft der `preserve`-Übergang die laufende Infrastruktur sowie die geprüften Quell- und Zielbäume. Eine Rückkehr prüft ebenfalls die ausgewählte Generation.

Wenn das Release ein bestehendes OpenResty-Modul ändert, müssen beide Peers `--stage-gateway-lua` unterstützen. Fügen Sie es bei der ersten Vorbereitung zusammen mit `--stage-direct-gateway` hinzu. Im gemounteten Baum darf sich nur eine reguläre `lua/<name>.lua`-Datei mit dem Modus `0644` ändern. Das Verzeichnis muss im selben Gateway-Container schreibgeschützt gemountet bleiben.

Während des beibehaltenen Stopps verifiziert der Empfänger die gemounteten Bytes, testet die Konfiguration und erlaubt nach der Validierung ein Neuladen. Er muss stabile Ersatz-Worker unter demselben Master beobachten. Das Gateway-Wartungs-Fencing verwendet Redis-Lua-Compare-and-Set auf Deploy- und Notice-Schlüsseln, und sowohl Host-Upgrades als auch Anwendungs-Rollouts verifizieren `/` und `/api/main/health` (wobei JSON `status: "online"` erforderlich ist und ein SPA-HTML-Fallback abgelehnt wird) unter einer Gateway-Generation und einem Probe-Token. Die Rollout-Auslieferung von Anwendungen nutzt `OmnitronProject.dispatchReviewedRelease` (und bindet Einmal-Controller-Versuchszähler, sodass eine unterbrochene Auslieferung einmal sicher fortgesetzt werden kann, wobei 3 frische gesunde Beobachtungen im Abstand von mindestens 5 Sekunden erforderlich sind und `builder.sdk` sowie Worker-Pool-Handles verifiziert werden); unbeaufsichtigte Linux-Deployments können ebenfalls über `pnpm exec xec update deploy <policy>` gesteuert werden. Wenn eine Antwort fehlt oder Worker abdriften, behalten Sie beide Builds, den Stopp-Eintrag und das Empfängerjournal bei. Gleichen Sie den Vorgang vor einer weiteren Aktion ab. Wiederholen Sie das Neuladen nicht.

Wird ein direkter Gateway-Upload vor der Publikation abgelehnt, beendet sich die empfangende CLI mit `GATEWAY_UPLOAD_REFUSED` und bewahrt das Empfängerjournal auf, ohne den Live-Selektor oder laufende Anwendungen zu verändern. Sowohl der Controller als auch die empfangende CLI können einen einzelnen rein statischen Wiederholungsversuch prüfen:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Lassen Sie `--stage-direct-gateway` und `--stage-gateway-lua` bei Prüfung und Wiederholung weg; Xec stellt die ursprünglichen Staging-Eingaben aus dem Vorbereitungsjournal wieder her. Die Prüfung verifiziert die ursprüngliche Anfrage, beide installierten Anwendungsbäume auf dem Empfänger, den Live-Selektor und die Ablehnungsnachweise (Protokoll 1 prüft den einzelnen unberührten abgelehnten Upload hinsichtlich Archivgröße und SHA-256; Protokoll 2 verifiziert das typisierte Ablehnungssiegel). Ein Wiederholungsversuch stagt nur den statischen Baum, ohne Anwendungen neu zu installieren, den Selektor umzuschalten oder das Gateway neu zu laden.

Für einen lokalen Working-Tree-Stack mit beibehaltenen Containern finden Sie unter
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) Hinweise zum Prüfen und Testieren einer lokalen `lua/*.lua`-Änderung anhand von Git-Commits und live gemounteten Dateien.
Prüfen Sie nach einem Kaltstart auf einem deaktivierten lokalen Stack ohne aktiven Infrastruktur-Monitor zunächst die beibehaltenen Container mit
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (was `coldGateway: true` markiert und ein explizites `--review <digest>` zur Erfassung von `retainedGatewaySha256` erfordert), und führen Sie dann
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` aus.
Die Bestätigung des Cold Gateways lässt Anwendungen gestoppt (`savedStart: null`, `launch: "separate-review-required"`) und autorisiert keinen Start, kein SDK-Update, kein Backup und keine Datenbankmigration.

`omnitron fleet publish-assets` bewahrt unveränderliche öffentliche Assets separat auf. Wählen Sie eine Node-ID oder `--local` und übergeben Sie `--request` mit dem Eigentümer und den festgelegten Quellinventaren. Der Beleg meldet hinzugefügte und wiederverwendete Dateien. Dies kann alte gehashte Chunks über einen Wechsel hinweg für Browser verfügbar halten.

Das Deployment-Protokoll verwendet versteckte Empfängerbefehle, die als das registrierte Dienstkonto mit privaten `0600`-Archivdeskriptoren (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512-MiB-Limit) und Deskriptor-Identitätsprüfungen vor der Publikation ausgeführt werden:
`omnitron fleet verify-published` verifiziert beide installierten Anwendungsbäume und Eigentümernachweise, `omnitron fleet probe-static` prüft das Dienstkonto und das private Lock-Verzeichnis, `omnitron fleet receive-static` streamt und validiert das Archiv über stdin, `omnitron fleet review-static` inspiziert Ablehnungsnachweise schreibgeschützt, `omnitron fleet select-static` prüft oder schaltet den direkten Selektor um, und `omnitron fleet gateway-operation` wickelt eine genehmigte Publikation ab. Führen Sie den geprüften Deployment-Workflow aus, anstatt diese Worker manuell aufzurufen. Siehe den [Leitfaden für Host-Upgrades](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md).

Für additive PostgreSQL-Migrationen, die das Staging eines kompatiblen Return-Releases mit demselben SDK (`xec recovery-handlers`), das Verifizieren historischer Registry-Migrationsprogramme (`reviewRegistryCliRelease`) und die Koordination eines registrierten PostgreSQL-Dateneigentümers (`xec migrate-release`) erfordern, siehe [Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

### Nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das aktive Serving-Inventar mit der Konfiguration, die ein neuer Daemon von der Festplatte laden würde. Fehlende Anwendungen oder veraltete Release-Pfade führen bereits beim Preflight-Check zu einem Fehler, bevor der Daemon gestoppt wird. Die tatsächliche Node-Binärdatei eines geforkten Daemons wird erfasst und für den kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts zu ändern. Bei Systemd-Upgrades bleibt die erfasste Runtime-Bindung der Unit erhalten. Anwendungsspezifische Health-Checks müssen nach der Wiederherstellung bestanden werden.

Neue Nodes ohne Runtime verwenden standardmäßig Node 22.23.4. Bestehende Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die Engine-Kompatibilität der Anwendung und verwenden Sie eine explizit abgegrenzte Runtime- oder Supervisor-Konfiguration, wenn Sie ein Upgrade auf einem Host durchführen, auf dem weitere Software läuft.
