---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Aus gepinnten Projekt- und Runtime-Commits bauen, Artefakte verifizieren, auf einem Stack attestieren und einen Wiederherstellungspfad vorhalten."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "5ddac7f63569c6ef"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt den Build eines Artefakts von seinem Deployment. Ein
Release erfasst den **Projekt-Commit** und den **Omnitron-Commit**, die für
den Build seiner Anwendungen verwendet wurden. Der Build läuft in sauberen
Klonen und speichert seine Gates, Artefakte und sein Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Geben Sie dem Build-Runner einen separaten Reader. Verifizieren Sie vor dem Erstellen eines Releases, dass die gepinnten Versionen verfügbar sind.

Committen Sie exakte Plattformversionen in Ihrem pnpm-Katalog und das daraus
resultierende Registry-Lockfile. Bei einem lokalen Framework-Checkout bereitet
`omnitron sdk init` einen kleinen pnpm-Hook für das Consumer-Repository vor.
Committen Sie diesen Hook und sein aktualisiertes Lockfile. Stoppen Sie
Working-Tree-Anwendungen, bevor Sie deren installierte Abhängigkeiten wechseln.
Vom Consumer-Workspace aus:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl baut die ausgewählten Pakete und verifiziert deren physische
Auflösung über alle Workspace-Importer hinweg. Ein privates Profil unter
`.omnitron/dev-sdk` stellt die lokalen Overrides und den pnpm-Lock für normale
Installationen, Testbefehle und IDEs bereit. Lassen Sie den Befehl laufen,
während Sie die Plattform bearbeiten. Er überwacht Quellcode-Änderungen, wartet
auf erfolgreiche Builds und aktualisiert anschließend betroffene
Online-Anwendungen, deren Watch-Richtlinie im benannten lokalen Stack aktiviert
ist. Ein Vite-Frontend kann die gebauten Module der ausgewählten Pakete über
seinen normalen HMR-Pfad ausliefern. Lassen Sie `--stack` weg, um das Neuladen
der Anwendungen selbst zu steuern. Verwenden Sie `--no-watch`, um das Profil
separat zu installieren. Setzen Sie die Überwachung mit
`omnitron sdk dev --stack dev` fort. Die gespeicherte Auswahl bleibt erhalten,
aber der Watcher ist ein Vordergrundprozess: Er endet, sobald dieser Befehl
beendet wird.

Eine Änderung der Auswahl sichert zunächst die aktuelle Abhängigkeitsinstallation
und die Build-Ausgaben in `OMNITRON_DEV_CACHE`. Diese Wiederherstellungskopie
ist von den Anwendungsdatenbank-Backups getrennt: Sie ermöglicht es `sdk recover`,
exakt die vorherigen SDK-Bytes ohne erneuten Build oder erneute
Abhängigkeitsauflösung wiederherzustellen. Legen Sie den Cache auf ein
Entwicklungsvolume mit ausreichend Speicherplatz für die gemeldeten gesicherten
Bytes. Ein expliziter einmaliger Rebuild oder ein geprüfter Start sichert
ebenfalls eine Wiederherstellungskopie, wenn die Auswahl bereits aktiv ist. Ein
Turbo-Cache-Treffer kann dennoch Dateien im Ausgabeverzeichnis ersetzen.

Für `node_modules`-Bäume ab `8 MiB` verwenden Dev- und
Registry-Wiederherstellungs-Snapshots das **SDK-Recovery-Image-Format 1** —
zwei private Dateien (`data` als sequenzieller Stream und `index`, das
seitenweise SHA-256-Digests, Datei-Digests, Modi, Zeitstempel, Verzeichnisse
und Symlinks aufzeichnet). Die Wiederherstellung von Format-1-Snapshots
erfordert eine CLI, die das Image-Format 1 unterstützt (frühere
Verzeichnis-Snapshots bleiben lesbar). `omnitron sdk dev --prepared` liest die
Live-Installation und das Recovery-Image nebenläufig, und
`preflightRuntimeRegistrySdks` prüft vorab den Git-Status, verifiziert bis zu
zwei SDK-Wurzeln nebenläufig und teilt deterministisch geparste
Archivnachweise (`archiveScope`) über alle Reader hinweg.

Ab Omnitron 0.4.13 nennt jede SDK-Fortschrittszeile die nächste Phase und gibt
die Dauer der abgeschlossenen Phase zusammen mit der insgesamt verstrichenen
Zeit an. Die Inventarisierung misst die ausgewählten Dateien. Die Aufbewahrung
kopiert sie und prüft die Kopien. Die Verifizierung prüft die Originaldateien
erneut und speichert den Wiederherstellungsnachweis. Der gemeldete MiB-Wert
umfasst Abhängigkeiten und generierte Ausgaben.

Dateilesevorgänge, Eingabeprüfungen, Receipt-Hashing, Archivverifizierung und
unabhängige Kopien laufen mit begrenzter Nebenläufigkeit (parallele Kopien von
Geschwisterbäumen über gemeinsame Lanes, abbrechbares Worker-Thread-Hashing für
nicht-triviale Bäume sowie ein gemeinsames Dateideskriptor-Budget während der
Verifizierung installierter Framework-Archive). Fortschrittszeilen melden
abgeschlossene reguläre Dateien, symbolische Links und logische MiB höchstens
alle 2 Sekunden während `retain` und einmal bei `verify` (wobei logische Bytes
einschließlich verworfener Cache-Kandidaten und geklonter Dateien abgedeckt
werden, nicht die physische Festplattenbelegung). Der Nachweis erfasst Inhalte,
Modi und symbolische Links in deterministischer Reihenfolge. Schlägt das
Kopieren fehl, werden alle aktiven Schreibvorgänge beendet, bevor das private
Staging-Verzeichnis entfernt wird. Die Wiederherstellung lehnt fremde
Bearbeitungen oder einen unterbrochenen Schreibvorgang ab, dessen Eigentümerschaft
nicht festgestellt werden kann. Stoppen Sie Quell-Consumer vor der
Wiederherstellung; eine Zeitüberschreitung ist kein Beleg dafür, dass ein alter
Schreiber gestoppt wurde.

Bestätigen Sie bei einem absichtlich gestoppten Working-Tree-Stack zunächst,
dass beim letzten Stopp die Infrastruktur erhalten blieb. Holen Sie einen
frischen Start-Review für diesen gestoppten Zustand ein und übergeben Sie
dessen Digest an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Der Watcher baut das SDK und fordert einen Start für diesen Stopp an. Die
ersten bestätigten Anwendungsgenerationen etablieren die SDK-Receipts. Geht die
Antwort verloren, prüfen Sie den gemeldeten Zustand, bevor Sie es erneut
versuchen. Anwendungen, die ihr eigenes HMR verwalten (`watch: false`), werden
gesondert gemeldet. Fügen Sie `--no-watch` für einen einzelnen geprüften Start
hinzu.

`omnitron --json sdk status` meldet die aktive Herkunft und die Anzahl der
verifizierten Imports. Fügen Sie `--explain` für eine Offline-Diagnose hinzu,
die lokale Registry-Metadaten, Checkout-Revision/-Tree, Lockfile/Eingaben,
aufgelöste SDK-Versionen und `previous.identity` vergleicht (wobei ältere
macOS-Receipts als `device-changed-without-uuid` identifiziert werden — neue
macOS-Receipts binden APFS-Volume-UUID + Inode, sodass Remounts verifizierbar
bleiben, und `verifyPreparedRegistryInputs` unterstützt die Migration weg von
älteren Gerätenummern-Receipts), ohne den Execution Owner zu kontaktieren
(`admission: "not-checked"`).
Fügen Sie `--stack dev` hinzu, um bestehende Receipts gegen die aktuellen
Generationen des Owners zu prüfen, einschließlich Ketten akzeptierter
`local-sync`-Runtime-Updates, die über die schreibgeschützte
`registrySdk`-Baseline verifiziert werden, welche während der geprüften lokalen
Runtime-Vorbereitung aufgezeichnet wurde (diese löst eine verknüpfte
`registeredPath`-Grenze auf ihren physischen `root` auf und verändert niemals
Installations-Receipts oder autorisiert SDK-Auswahl/-Wiederherstellung).
Um einen frischen `preserve`-Start (oder eine Änderung, die auf deklarierte
`staticCheckoutFiles` beschränkt ist) auf einem unveränderten akzeptierten
Registry-SDK zu bestätigen, ohne andere Stacks zu berühren, führen Sie
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(oder `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`) aus.
Consumer-Repository-Revisionen in `sdk reattest` und SDK-Übergängen
akzeptieren vollständige kleingeschriebene Git-Objekt-IDs entweder in **SHA-1
(40 Hex-Zeichen)** oder **SHA-256 (64 Hex-Zeichen)** passend zu
`--show-object-format=storage` — abgekürzte Hashes und Tags werden abgelehnt,
beide Checkouts in einem Übergang oder statischen Review müssen dasselbe
Consumer-Objektformat verwenden, und Framework-/Runtime-Revisionen
(`--omni-commit`, `--reader-commit`, `framework`) bleiben 40-stellige SHA-1-Hashes.
Wenn Sie lokale Peer-Projekte prüfen, die während
`sdk registry --prepare/--check/--review` ein anderes pnpm pinnen, setzen Sie
`OMNITRON_SDK_INSPECTION_PNPM` auf einen absoluten Pfad zu einer ausführbaren
pnpm-Datei. Bei einem **ersten** bereichsbezogenen Registry-Übergang
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` mit
`--prepare` oder `--prepared --start-stopped` und ohne vorheriges
SDK-Launch-Receipt) kann der Planer genau einen committeten
`@omnitron-dev/prism@<semver>`-Patch unter `patches/<name>.patch` (regulärer
Git-Blob `<= 1 MiB`, referenziert von `pnpm-workspace.yaml` und per SHA-256 im
Lockfile gepinnt) für das Rollback aufbewahren, nachdem exakte
LF-Textersetzungen über bis zu 16 `dist/**/*.js`- / `dist/**/*.d.ts`-Dateien
(`<= 8 MiB` gesamt) strikt im Arbeitsspeicher verifiziert wurden; der
verifizierte Patch erscheint unter `plan.before.rollbackPatch` (vom
Review-Digest abgedeckt), während das Kandidaten-Release auf eine andere
`@omnitron-dev/prism`-Version und einen anderen Framework-Commit **ohne**
`@omnitron-dev/*`-Patches wechseln muss. Siehe
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/SDK-REATTEST.md).
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl, der zur Distribution im Projekt-Lockfile passt.

| Projektdistribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit dem eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Archiv-Git-Blobs, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paketmanifest auf `"registry"` oder `"vendored"`, um diese Eingabe für Release-Builds vorzuschreiben. Geben Sie für ein Vendored-Release die vollständige Framework-Revision mit `--omni-commit` und das Quell-Repository zur Reproduktion an. Der Builder prüft die Archive, bevor er das Projekt installiert. Verwenden Sie `omnitron sdk recover`, falls ein Distributionswechsel unterbrochen wurde.

## Ein Artefakt neu bauen {#rebuilding-an-artifact}

Ein gezielter Build löst dieselben Stack-Namen auf wie der Daemon. Er liest
`omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout
und wendet anschließend Deklarationen aus der Ecosystem-Datei an, wobei diese
bei Namenskollisionen Vorrang haben. Artefaktauswahl,
Datenbankmigrationsprogramme und Gateway-Statiken verwenden diese aufgelöste
Zuordnung. Eine ungültige Stack-Datei stoppt den Build.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der
Builder klont das gesamte Repository beim ausgewählten Commit und liest diese
Konfiguration von ihrem registrierten Pfad. Von dort ausgehend sucht er bis zur
Repository-Wurzel nach der nächsten committeten `pnpm-lock.yaml`. Das
Verzeichnis dieses Lockfiles steuert die Abhängigkeitsinstallation,
Workspace-Builds und Gates. Eine verschachtelte Konfiguration kann das
Monorepo-Lockfile mitbenutzen. Das Manifest erfasst ihren relativen Pfad in
`project.directory`.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder
Bootstrap-Anwendung. Während der Paketierung löst der Builder dessen
öffentlichen Einstiegspunkt innerhalb des installierten Anwendungsgraphen auf.
Eine Titan-Abhängigkeit, die nur durch einen übergeordneten Workspace
bereitgestellt wird, lässt diese Prüfung fehlschlagen, bevor ein Archiv
geschrieben wird.

Bauen Sie aus sauberen Projekt- und Framework-Commits mit den eingecheckten
Lockfiles und dem darin gepinnten Paketmanager. Der Build-Zeitstempel in einem
sauberen Framework-Paket ist die Commit-Zeit; der Release-Datensatz erfasst,
wann der Build tatsächlich lief. Ein Quellexport ohne Git-Metadaten kann
`SOURCE_DATE_EPOCH` in ganzen Unix-Sekunden für den Build-Zeitstempel liefern.
CI vergleicht den SHA-256-Hash zweier unabhängig kompilierter und gepackter
Archive und verifiziert, dass eine Änderung von Dateiinhalten oder
Ausführungsrechten den Hash ändert.

Gleiche Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren
für sich genommen keinen laufenden Prozess und beweisen nicht, dass native
Abhängigkeiten, die für macOS gebaut wurden, unter Linux laufen. Verwenden Sie
beim Prüfen eines Stacks das Launch-Receipt und die Runtime des Zielsystems.

### Build-Speicher wählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefaktinspektion und das Pruning
verwenden dasselbe `OMNITRON_RELEASES_DIR`. Ohne diese Variable liegen Releases
in `$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie
diese Variable in der Umgebung sowohl des Controllers als auch der CLI, um
Quell-Checkouts, installierte Build-Abhängigkeiten, Protokolle und Artefakte
auf ein dediziertes Laufwerk zu legen.

Erstellen Sie die Verzeichnisse zuerst auf einem eingehängten Build-Laufwerk. Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut sein und bereits existieren. Ein nicht
verfügbares Laufwerk lässt den Vorgang fehlschlagen; Omnitron erstellt keinen
Ersatz-Mountpfad und fällt nicht auf das Systemlaufwerk zurück. Temporäre
Build-Ausgaben verwenden ein eindeutiges privates Verzeichnis unter dem
temporären Root-Verzeichnis des Betriebssystems (`TMPDIR` unter macOS/Linux,
`TEMP`/`TMP` unter Windows). Jeder Kindprozess erhält dieses private
Verzeichnis; normaler Abschluss, Fehlschlag und Abbruch entfernen es. Ein
abrupter Abbruch des Build-Prozesses kann temporäre Daten zurücklassen. Halten
Sie das temporäre Root-Verzeichnis kurz, wenn Tests Unix-Sockets erstellen.
`--keep-source` behält Quell-Checkouts, jedoch keine temporären Dateien.

Die Speicherwahl gehört zum Host. Build-spezifische Umgebungs-Overrides können
diese Pfade nicht ändern. Eine Änderung des Verzeichnisses migriert keinen
bestehenden Katalog: Bewahren Sie dessen Artefakte und Registrierungen und
stimmen Sie jede Verlagerung mit aktiven Builds und Deployments ab. Ein
laufender Controller muss dieselbe Einstellung über seine normale, geprüfte
Aktivierung erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit der vom Projekt festgelegten Node-Zielversion und pnpm-Version. Belassen Sie `verifyDepsBeforeRun: error`. Ein Symlink auf das gesamte `node_modules`-Verzeichnis eines anderen Checkouts übernimmt auch dessen Workspace-Zustand und Verknüpfungen; übereinstimmende Lockfiles allein machen es nicht zur Installation dieses Checkouts. Teilen Sie stattdessen den [inhaltsadressierbaren Store](https://pnpm.io/symlinked-node-modules-structure) des Paketmanagers. Führen Sie auf einem frischen Checkout die deklarierten Prüfungen des Projekts regulär aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits alle benötigten Pakete enthält. Ein fehlendes Paket gilt als nicht erfüllte Voraussetzung. Belassen Sie das Lockfile, die Archiv-Integritätsprüfungen und die zulässigen Build-Skripte unverändert. Das direkte Ausführen einer zugrunde liegenden Test-Binary kann bei der Fehlerdiagnose helfen, beweist jedoch nicht, dass der reguläre Einstiegspunkt des Paketmanagers erfolgreich war. Native Abhängigkeiten müssen zur gewählten Node-Version, zum Betriebssystem und zur Architektur passen.

Prüfungen der Arbeitskopie erfassen die Dateien, die während dieses Laufs vorhanden sind. Committen Sie für ein Release den vorgesehenen Quellcode und verwenden Sie den vorhandenen Builder. Dieser erstellt frische Klone, installiert aus dem eingefrorenen Lockfile und zeichnet die deklarierten Gates und Artefakte auf. Geben Sie bei vendorierten Framework-Archiven deren vollständige Quellrevision sowie ein lokales Repository an, das sie enthält; der Builder reproduziert und verifiziert deren Bytes. Die Reproduktion führt das deklarierte `pnpm run build` des Frameworks einschließlich aller ergänzenden Generierungs- und Deklarationsschritte aus, wobei Turbo-Cache-Lesezugriffe deaktiviert sind. Eine unvollständige Aufgabenliste wird dabei nicht als Ersatz verwendet. Das Ergebnis muss mit der SHA-512-Prüfsumme jedes committeten Archivs übereinstimmen, bevor die Anwendungsinstallation oder die Gates ausgeführt werden. Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler über das Workspace-Lockfile auf. Halten Sie bei einem historischen SDK die für diese Revision erforderlichen Build-Tools im `PATH` des isolierten Builders bereit. Wenn dessen Build-Skripte `npx` aufrufen, binden Sie die mit der festgelegten Node.js-Distribution mitgelieferte npm-CLI ein. Führen Sie den deklarierten Build des Pakets im selben Image, mit demselben `PATH` und derselben Netzwerkrichtlinie aus, bevor Sie das vollständige Release qualifizieren. Der Beleg für den vollständigen Build identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungsregistrierungen und -ausgaben aus der Registry eines laufenden Controllers heraus. Erstellen Sie für den Versuch ein neues Verzeichnis, lassen Sie dessen Daemon gestoppt und verwenden Sie für beide Befehle dasselbe Verzeichnis:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält; dieses kann in einem Monorepo verschachtelt sein. Deklarieren Sie Gates entweder über `omnitron.release.gates` in der `package.json` des Workspaces oder über die vorhandene Datei `scripts/gates.mjs` (die ein regulärer Git-Blob im festgelegten Commit sein muss), niemals über beide. Das optionale Feld `omnitron.release.gateTimeoutMinutes` ordnet den deklarierten Namen in `omnitron.release.gates` Fristen in ganzen Minuten zu (`1..1440`, Standardwert `120` Minuten, aufgezeichnet in jedem `GateOutcome.timeoutMs`). Der Builder verifiziert die Gate-Namen, Timeouts, `omnitronEsbuildRecovery`-Git-Eingaben und Skriptinhalte der `package.json` – sowie Vorhandensein und Typ von `scripts/gates.mjs` – nach der Installation und vor **jedem** Gate-Skript anhand des festgelegten Git-Commits, sodass Lifecycle-Hooks die Gate-Richtlinie nach dem Checkout nicht verändern können. Ist keines von beiden vorhanden, verzeichnet das Manifest `not-run`; ein Artefakt ist kein Beleg für bestandene Tests. `OMNITRON_HOME` isoliert den Controller-Zustand, nicht jedoch Testdatenbanken, Anwendungs-Ports oder externe Dienste. Konfigurieren Sie diese separat für die Prüfungen des Projekts.

### Auflösungssemantik des Paketmanagers beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüftes Release bewahrt den aus seinem eingefrorenen Lockfile installierten Produktions-Abhängigkeitsgraphen. Die Build-Wiederverwendung hasht die effektiven pnpm-Override-Regeln, deren Reihenfolge sowie die Inhalte lokaler Override-Archive. Versionsqualifizierte Dateien, Aliase, Parent-spezifische Selektoren und das Entfernen von Abhängigkeiten fließen daher in dieselbe Build-Identität ein, ohne in die Regeln eines anderen Paketmanagers konvertiert zu werden. Eine Änderung der Archiv-Bytes unter demselben Pfad macht die Wiederverwendung ungültig; ein identischer Checkout unter einem anderen temporären Pfad hingegen nicht. Lokale Override-Archive müssen innerhalb des ausgewählten Workspaces verbleiben und ihre verifizierten Bytes behalten.

Ein über npm installierbares Source-Bundle ist eine andere Ausgabeform. Seine unterstützten Override-Formen sind enger gefasst. Insbesondere zielt `parent>child` bei pnpm auf ein direktes Kindpaket ab, während ein verschachteltes Override bei npm auch tiefere Nachkommen beeinflusst. Omnitron lehnt eine nicht unterstützte Konvertierung ab, anstatt deren Wirkung auszuweiten. Versionsqualifizierte lokale Archive erfordern ebenfalls den Pfad für geprüfte Releases:

```bash
omnitron release build <project>
```

Damit wird der verifizierte installierte Graph für das ausgewählte Ziel verpackt. Quellcode-, Lockfile-, Archiv- oder Runtime-Zulassungsprüfungen werden dadurch nicht gelockert. Siehe die native [pnpm-Override-Semantik](https://pnpm.io/settings/dependency-resolution#overrides) und die [npm-Bundle-Override-Semantik](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten trennen {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden in der CLI, der Console und in exportierten Manifesten zu öffentlicher Build-Provenance. Verwenden Sie zur Authentifizierung einen Git-Credential-Helper oder einen SSH-Agenten. Release-Builds lehnen Remote-URLs ab, die HTTP-Benutzerinformationen, Passwörter, Query-Parameter oder Fragmente enthalten, noch bevor diese geklont oder aufgezeichnet werden. Reguläre SSH-Benutzernamen und lokale Repository-Pfade bleiben weiterhin unterstützt.

Ein vorhandenes unsicheres oder fehlerhaft formatiertes Manifest wird mit einem sicheren Ablehnungsgrund als **invalid manifest** gemeldet; es wird nicht als unvollständiger Build dargestellt. Der Katalog hält dessen Rohmetadaten einschließlich eingebetteter Producer-Manifeste zurück. Die Zulassungsprüfung kontrolliert dieselben Identitäten, ohne deren festgelegte Bytes zu verändern. Stellen Sie ein verifiziertes Originalmanifest wieder her oder erstellen Sie ein neues Release mit einem Remote ohne Zugangsdaten; das Bearbeiten eines ausgewählten Manifests macht dessen Digest ungültig.

### Unabhängige Projektvorgänge {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder über **Releases → Build** in der Console einreichen. Beide übermitteln den Auftrag an denselben Netron-Dienst. Die zurückgegebene Job-ID identifiziert den Vorgang clientübergreifend. Wenn der Client geschlossen wird, verbleibt der Job unter der Aufsicht des Controllers.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Werkzeuge, Build-Slots und die Veröffentlichungsunterstützung zu prüfen. Der Build-Dialog in der Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit einem einzigen exklusiven Builder. Verschiedene Projekte können gleichzeitig bauen. Eine doppelte Einreichung wird unter Angabe der bestehenden Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Standardmäßig startet der Controller bis zu zwei Builds gleichzeitig, beziehungsweise einen auf einem Single-CPU-Builder. Passen Sie `releaseBuildConcurrency` in der Instanzkonfiguration an die Kapazität von CPU, Arbeitsspeicher, Datenträger und Testdiensten an. Weitere Projekte warten in der Reihenfolge ihrer Einreichung. Das Abbrechen eines eingereihten Jobs entfernt ihn vor der Installation oder Ausführung. Jeder laufende Job besitzt ein eigenes Quellverzeichnis, eigene Logs, eigene Prozessgruppen und ein eigenes Abbruchsignal.

Eingereihte und laufende Jobs erscheinen in der Ansicht **Releases** des Projekts. Der globale Workspace zeigt aktive Jobs projektübergreifend an. Operatoren können einen Job abbrechen. Betrachter können dessen Fortschritt einsehen. Umgebungs-Overrides erfordern Administratorzugriff. Der Job-Verlauf speichert die Namen der Umgebungsvariablen und lässt deren Werte weg. Nach einem Neustart des Controllers stellt ein abschließendes Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Prüfung bereit. Verwenden Sie eine neue Einreichung, um ihn erneut auszuführen.

#### Ein qualifiziertes Release deployen {#deploy-a-qualified-release}

Erstellen Sie Builds auf einer Maschine, die dem Ausführungsziel entspricht, einschließlich der Node-Binärdatei, der ABI und der libc. Der Vordergrund-Einstiegspunkt `release build` unterstützt isolierte CI-Builder ohne laufenden Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Writer adressieren jede Payload per SHA-256 und schreiben einen Format-2-Index mittels bedingtem S3-PUT. Gleichzeitige Publisher mit unterschiedlichen Builds unter derselben ID können die erfolgreiche Payload nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Reader verifizieren jede Payload und das Manifest, bevor sie das Release installieren.

Aktualisieren Sie die Controller, die in einen gemeinsamen Store veröffentlichen oder aus ihm abrufen, bevor Sie Schreibvorgänge im Format 2 aktivieren. Aktuelle Reader akzeptieren ebenfalls Format 1. Ein unveränderter Legacy-Index verbleibt in Format 1. Das Aktualisieren seines Inhalts oder das Ausführen einer Reparatur veröffentlicht einen verifizierten Format-2-Snapshot. Bereits installierte Anwendungen verwenden ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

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

**Releases → Build a release** bietet die Option **Publish verified build to shared store**, wenn der Controller ein konfiguriertes Ziel meldet. Beide Clients reichen denselben Job ein. Die Veröffentlichung beginnt, nachdem alle Gates bestanden wurden und die angeforderten Artefakte gebaut sind. Der abschließende Beleg enthält die SHA-256-Prüfsumme des Index. Wenn ein Controller die Antwort verliert, prüfen Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Build im Vordergrund ausführen und sein geprüftes Verzeichnis mit `release push` von einer konfigurierten Maschine aus veröffentlichen.

**Releases → Deploy** sowie der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die initiale Prüfung erfolgt schreibgeschützt. **Fetch and verify** überträgt ein fehlendes Release in den Controller-Katalog und wiederholt die Ziel-Zulassungsprüfung. Die Vorbereitung stellt außerdem die installierten Archive für einen lokalen Stack bereit. Operatoren auf verschiedenen Stacks, die dasselbe fehlende Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt zur Untersuchung erhalten. Ein explizites `stack start --release` kann das Release selbst aus dem konfigurierten Store abrufen. Die automatische Wiederaufnahme verwendet die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und die Console aktuelle Knoten- und Anwendungsbeobachtungen für das ausgewählte Projekt, den Stack und das Release an. Der Dialog kann den Stack öffnen, während die Ausführung weiterläuft. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließt den Start noch nicht ab. Prüfen Sie nach dem Deployment die Startbelege und die Anwendungsbereitschaft. Ein Rollback verwendet das vorherige verifizierte Release über dieselben Zulassungs- und Startvorgänge. Prüfen Sie die Datenbankkompatibilität und bewahren Sie einen stack-spezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten verändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Knoten deployen Projekte unabhängig voneinander. Unveränderliche Deployments warten bis zu fünf Minuten auf einen identifizierten Writer auf einem gemeinsam genutzten Knoten. Legen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration auf einen Wert zwischen 0 und 1800 fest. Null meldet einen Ressourcenkonflikt sofort. `stack progress` und die Deployment-Ansicht in der Console zeigen den belegten Knoten sowie den Stack an, der ihn hält. Andere bereits erworbene Knoten werden während des Wartens freigegeben. Eine neue Zulassungsprüfung geht der ersten Änderung nach einem Konflikt voraus. Ein nicht aufgelöster Remote-Befehl erfordert eine Überprüfung. Alle Zielknoten müssen erreichbar sein, um ihre Leases für ein unveränderliches Deployment zu erwerben.

Das Design der Control Plane beschreibt die Zuständigkeitsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Audit und Design für projektübergreifende Deployments](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrationsherkunft prüfen {#inspect-migration-provenance}

Ein Anwendungsartefakt erfasst das zugehörige Git-Paket in
`artifacts[].packageSource`. Die Zuordnung `migrations` identifiziert nachverfolgte
Migrationsdateien; `migrationPrograms` identifiziert die explizit deklarierten
Einstiegsmodule, einschließlich Registries, deren Dateinamen `migrations` nicht
enthalten.

Jeder deklarierte Eintrag erfasst den Quellpfad, den Git-Blob und den SHA-256-Hash
sowie den kompilierten Pfad und den SHA-256-Hash aus der tatsächlichen gepackten
Closure. Der Builder verwendet dieselbe Datenbank-Inhaberschaft und dieselben
Stack-Überschreibungen wie das Deployment. Mit `--for <stack>` erfasst er die
Deklarationen dieses Stacks. Ohne ausgewählten Stack kombiniert er die
konfigurierten Stacks und lehnt widersprüchliche Bindings ab. Er verifiziert
physische Dateien und committete Quell-Bytes, ohne Anwendungs- oder
Migrationscode auszuwerten.

Die Programmherkunft beweist weder, welche Migrationen in einer Datenbank
ausgeführt wurden, noch inventarisiert sie jede importierte Quelldatei. Eine
Registry kann sich beim Hinzufügen einer Migration ändern; ihr Fingerabdruck ist
von der unveränderlichen Migrationsdatei-Zuordnung getrennt. Der gemeinsame
Kysera-Runner bleibt dafür verantwortlich, angewendete Migrationsinhalte mit dem
Datenbankverlauf abzugleichen. Importierte Anwendungen behalten die Einträge des
Erzeugers bei. Fehlende Einträge in einem älteren Artefakt bedeuten **unbekannt**,
und eine leere Migrationsdatei-Zuordnung beweist nicht das Fehlen von
Migrationsprogrammen.

### Ein Archiv ohne Ausführung prüfen {#inspect-an-archive-without-running-it}

Verwenden Sie den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/release-archive`,
wenn Tooling kompilierte Module, native Binärdateien oder statische Assets
offline prüfen muss:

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

Beziehen Sie `trustedManifestSha256` aus der geprüften Release-Auswahl,
unabhängig vom untersuchten Store. Das Ergebnis enthält das Consumer-Artefakt,
seinen ursprünglichen Erzeuger und sein Ziel, die verifizierte Closure sowie
Größe und SHA-256-Hash jeder angeforderten Datei. Der Standard-Store kann mit
`releasesRoot` überschrieben werden.

Die Prüfung verwendet erneut das Laden von Releases, begrenzte Extraktion und
vollständige Closure-Verifizierung. Sie akzeptiert ein Ziel, das sich von der
Prüfmaschine unterscheidet, und importiert niemals Anwendungscode, startet keinen
Owner und erfasst keine Installation. Angeforderte Dateien müssen physische
reguläre Archiveinträge sein. Das Hashing erfolgt per Streaming;
`includeContents` aktiviert den Abruf von höchstens 4 MiB pro Datei und 16 MiB
pro Anfrage. Es dürfen bis zu 64 Dateien angefordert werden, zusätzlich zum
Start-Einstiegspunkt. Private temporäre Kopien werden bei Erfolg und Fehler
entfernt. Die bestehenden Ressourcenlimits des Full-Tree-Verifiers gelten
weiterhin.

Dies beweist die Integrität gegenüber dem vertrauenswürdigen Manifest, nicht
jedoch Deployment-Berechtigungen, bestandene Release-Gates, Anwendungsverhalten
oder Migrationssicherheit. Ein Legacy-Archiv ohne aufgezeichneten kompilierten
Start-Einstiegspunkt, ohne Closure oder ohne Ziel wird abgelehnt. Der gemeinsame
Loader verifiziert alle Archive im ausgewählten Release, sodass auch ein
fehlendes oder beschädigtes Geschwister-Artefakt zur Ablehnung der Prüfung führt.

### Das Ausführungsziel abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält seinen kompilierten Code,
Produktionsabhängigkeiten, installierte optionale Pakete und aufgelöste Peers.
Erstellen Sie es mit dem Zielbetriebssystem, der Zielarchitektur, dem
Node-Binary und der libc. `omnitron release show <release>` und
**Releases → Built with** zeigen das Ziel an. Ältere Manifeste zeigen
*Target not recorded* an. Die JSON-Ausgabe enthält außerdem den Digest der
Node-Programmdatei.

Die Anwendung besitzt ihr vollständiges SDK und ihren Bootstrap-Adapter selbst.
Lokale und Remote-Installationen bewahren denselben archivierten
Abhängigkeitsgraphen: Paket-Bytes, Peers, optionale Abhängigkeiten und
Modulidentitäten bleiben diejenigen, die beim Build zugelassen wurden. Ein
unabhängig aktualisierter Owner stellt die Prozessüberwachung und die exakte
Node-Programmdatei bereit; er ersetzt nicht die Titan- oder Omnitron-Pakete der
Anwendung. Der SDK-Commit der Anwendung und der Owner-Commit sind getrennte
Identitäten und dürfen voneinander abweichen.

Beide Pfade nutzen dieselbe begrenzte Archivextraktion und
Closure-Verifizierung. Vor der Ausführung verifizieren sie Archiv-Digest und
-Größe, den kompilierten Start-Einstiegspunkt, den privaten Paketgraphen, die
vollständige Payload, das Ziel und die erlaubten Node-Optionen. Die geprüfte
Auslieferung läuft offline ab, ohne Abhängigkeiten zu installieren oder den
Graphen neu zu binden. Eine Abweichung lehnt den Vorgang mit Angabe der Ursache
ab; bauen Sie für das erforderliche Ziel neu oder korrigieren Sie die
deklarierte Eingabe, anstatt ein installiertes Archiv zu verändern.

Remote-Zulassung und geprüfte Auslieferung nutzen dieselbe authentifizierte
native Owner-Probe. Sie verifiziert den registrierten Supervisor, den laufenden
Prozess, die versiegelte Runtime und das private Netron-Resident-Execution-Protokoll 1.
Die Probe misst das Ziel mit der tatsächlichen Node-Programmdatei des Owners,
unabhängig vom Controller und der SSH-Login-Shell. Die Zulassung vergleicht
Plattform, Architektur, Node-Version, native ABI, SHA-256-Hash der Programmdatei
und libc mit dem Erzeuger jedes Artefakts. Ein übereinstimmender
Framework-Commit kann diesen Nachweis nicht ersetzen; unterschiedliche
Framework-Commits sind gültig.

Das empfangende Backend stellt den Extraktor aus seiner attestierten Runtime
bereit; der Owner stellt das Execution-Binding bereit. Owner-ID, PID und
Controller-Epoche werden vor Auslieferung, Registrierung und Start geprüft. Ein
unbekanntes Protokoll, ein gekoppelter Daemon oder ein geänderter Grant lehnt
den Vorgang ab. Diese Prüfungen bewahren die bestehenden Rollen- und
Recipient-Fencing-Anforderungen; sie stellen keine Transaktion über mehrere Nodes
hinweg dar. Ein älterer Owner kann das eigene kompatible SDK seiner Anwendung
ausführen, ohne neuere Launch-Receipt-Fähigkeiten zu beanspruchen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit dem
im Archiv aufgezeichneten Wert übereinstimmen. Zusätzliche Modulpfade, Loader
und Preloads können nicht attestiert werden. Die Release-Bootstrap-Verifizierung
prüft Git-Bäume in begrenzten Batches, die Verifizierung eingefrorener
Anwendungen berechnet `treeSha256` in einem einzigen Durchgang (und klassische
Starts überspringen redundante Pre-Introspection-Prüfungen), und nach dem Start
verifiziert der Owner den Einstiegspunkt der Anwendung, die Runtime und den
installierten Dateibaum. Das Launch-Receipt ermöglicht es CLI und Console,
Auslieferungshistorie von dem Release zu unterscheiden, das ein Prozess
tatsächlich ausführt.

### Einen Remote-Start nach verlorener Antwort auswerten {#remote-start-evidence}

Eine unterbrochene Verbindung hinterlässt zwei getrennte Fragen. Hat der
empfangende Node die Anwendung gestartet? Kann der Controller bestätigen,
welches Release läuft? Prüfen Sie das Launch-Receipt des Empfängers, die Anzahl
der Online-Anwendungen und den Anwendungszustand (Health), bevor Sie einen Start
wiederholen.

Der Controller kann nach einer verlorenen SSH-Antwort die bereichsbezogene
Diagnose des Empfängers auslesen. Sie unterscheidet zwischen einem ausstehenden
Ergebnis, einem Timeout, einer verlorenen Daemon-Verbindung und einer geänderten
Konfiguration. Ein teilweiser Start kann die Anzahl der Online-Anwendungen
enthalten. Die rohe CLI-Ausgabe verbleibt auf dem empfangenden Node.

Das Provisioning kann bis zu zwei Minuten warten, wenn die einzigen
unabgeschlossenen Prüfungen die ersten Docker-Health-Probes sind. Es prüft vor
der Anwendungsinstallation dieselben Container-Identitäten und das vollständige
Provisioning-Ergebnis.

### Einen lokalen Stack fixieren {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout
halten. Sein ausgewähltes Release identifiziert das Archiv und das Manifest,
die für künftige Starts verwendet werden. Die Konfiguration des registrierten
Projekts liefert weiterhin seine Arbeitsverzeichnisse, Umgebung, Datenpfade und
Infrastruktur. Ein Stack, der noch nie ein Release ausgewählt hat, startet
weiterhin aus seinem Arbeitsbaum.

Die Zulassung vergleicht die Quelleingaben der Konfiguration mit dem
Release-Commit. Relative Importe dürfen Geschwister-Konfigurationen oder
gemeinsam genutzte Dateien überall in demselben Repository erreichen; diese
Dateien und ausgelieferte Konfigurationsverzeichnisse nehmen an der Prüfung
teil. Ein verwendeter symbolischer Link und sein aufgelöstes Ziel nehmen beide
teil: Eine Änderung allein des Links kann nicht unbemerkt eine andere
Konfiguration mit identischen aktuellen Bytes auswählen. Jeder verwendete Link
muss nachverfolgt sein, einschließlich Links in Verzeichnispfaden; sein
aufgelöstes Ziel muss innerhalb desselben Repositories bleiben und darf keine
ignorierte Quelleingabe sein. Dieselben Regeln gelten für Links, die von
ausgelieferten Konfigurationsdateien verwendet werden. Nicht nachverfolgte oder
ausbrechende Links, ignorierte Ziele, importierter Code außerhalb des
Repositories sowie Quellen innerhalb eines Git-Submoduls ohne eigenes
verifiziertes Binding führen zur Ablehnung der Zulassung.

Ein Fehler bei der Eingabe-Inventarisierung stoppt die Vorbereitung; er
verkleinert nicht stillschweigend die Menge der geprüften Dateien. Gewöhnliche
ignorierte Runtime-Dateien, wie etwa maschinenlokale Secrets, die explizit von
der Konfiguration gelesen werden, bleiben Runtime-Eingaben, deren Bytes nicht
gegen den Release-Commit verifiziert werden. Diese Ausnahme macht weder
ignorierten importierten Code noch das ignorierte Ziel eines verwendeten Symlinks
zulässig. Ein Quell-Receipt attestiert nicht jede externe Datei oder jeden
externen Dienst, den vertrauenswürdiger Konfigurationscode lesen kann.

1. Bauen Sie das Projekt-Release für das lokale Ausführungsziel. Jede Anwendung
   benötigt einen paketierten Einstiegspunkt und einen vollständigen
   Produktionsabhängigkeitsgraphen. Bootstrap-Apps müssen ihren eigenen
   kompatiblen Titan- und Omnitron-Adapter auflösen. Standardmäßig ist der
   gepackte Bootstrap `dist/bootstrap.js`. Setzen Sie `releaseEntry` der App, um
   eine andere kompilierte JavaScript-Datei innerhalb ihres Pakets auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>`
   aus. Die Vorbereitung verifiziert die Archive und legt sie im Staging in
   einem privaten Verzeichnis ab. Sie kann laufen, während der Stack Traffic
   bedient. Eine erfolgreiche Vorbereitung kann `prepared: true`, `ok: false`,
   `state: "requires-stop"` melden. Die Dateien sind bereit, aber aktive
   Anwendungen nutzen noch den vorherigen Code.
   Bei einem unabhängig betriebenen lokalen Stack bedeutet
   `declarations: "refresh-required"`, dass der Controller Deklarationen von
   diesem spezifischen Kandidaten benötigt, bevor er die Beibehaltung prüfen
   kann. Ein Administrator führt
   `omnitron topology refresh <project> <stack> --release <release>` aus,
   während das aktuelle Deployment aktiv ist. Prüfen Sie etwaige
   Capture-Fehlschläge pro Anwendung. Prüfen Sie die Zulassung erneut und
   führen Sie `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` aus, um die tatsächlichen Ressourcen zu
   überprüfen, bevor Sie den Stopp einplanen. Eine Platzierung, die einen Stopp
   erfordert, meldet weiterhin diesen Zustand.
3. Notieren Sie die aktuelle Auswahl aus
   `omnitron --json stack status <project> <stack>` und vereinbaren Sie ein
   Wartungsfenster für die Anwendung. Um Datenbanken und andere Stack-Container
   weiterlaufen zu lassen, prüfen Sie
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und
   führen dann denselben Modus mit `--review <digest>` aus. Dadurch werden die
   Anwendungen gestoppt, automatisches Fortsetzen deaktiviert sowie die
   Infrastruktur-Inhaberschaft und das ausgewählte Release beibehalten.
   Bestätigen Sie vor dem Fortfahren jedes Stop-Receipt. Lassen Sie
   `--keep-infrastructure` nur dann weg, wenn der geprüfte Plan das Entfernen
   von Containern vorsieht. Halten Sie das vorherige Release oder den
   Arbeitsbaum für eine Wiederherstellung verfügbar.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus.
   Überprüfen Sie die Anwendungsbereitschaft und quellenspezifische Health-Checks.
   Ein einfacher nachfolgender Start, einschließlich der Controller-Wiederherstellung,
   wählt dasselbe Manifest aus. Projekt-Reloads bewahren den physischen
   Release-Eintrag.

Der Controller speichert die ausgewählte ID und den Manifest-SHA-256-Hash in
SQLite. Der Owner hält die Anwendungen im Fence, während sich ihre Definitionen
ändern. Wenn der Owner während des Umschaltens eine Bestätigung verliert,
prüfen Sie den Stack, bevor Sie einen expliziten Start zum Abschluss des
Vorgangs auslösen. Geänderte oder fehlende Release-Inhalte blockieren den Start.

Bevor Sie die Wiederherstellung nach einem Controller-Absturz testen, prüfen
Sie, ob `execution.recovery.status` für die neue Generation `ready` ist. Das
Stoppen oder Starten einer Anwendung macht das vorherige Zertifikat ungültig.
Ein Absturz vor dem nächsten Zertifikat lässt den residenten Owner seine
Anwendungen weiter ausführen und den Supervisor auf die Abstimmung (Reconciliation)
warten. Siehe [Wiederherstellung nach einem Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Für ein Rollback bestätigen Sie, dass die betroffenen Anwendungen gestoppt sind,
und führen denselben Startbefehl mit der vorherigen Release-ID aus. Wenn die
ursprüngliche Quelle der Arbeitsbaum war, verwenden Sie
`omnitron stack start <project> <stack> --working-tree`. Diese Wahl wirkt sich
auf spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge und
Ereignisse, die während der Ausfallzeit eingetroffen sind, benötigen ihren
eigenen Kompatibilitäts- und Wiederherstellungsplan. Ein Code-Rollback stellt
diese Daten nicht wieder her.

Eine lokale Fixierung erfordert einen verbundenen unabhängigen Execution-Owner
unter macOS oder Linux sowie den beim Build aufgezeichneten Digest der
Node-Programmdatei. Eine Allokation, die einem anderen Controller gehört, bezieht
ihr Release von diesem Controller. Ein lokales Gateway, das ein veränderliches
statisches Arbeitsbaum-Verzeichnis ausliefert, kann diese Release-Auswahl nicht
nutzen. Eine Anwendung, die auf ein Skript oder einen Symlink außerhalb des
Archivs angewiesen ist, muss diese Abhängigkeit paketieren, bevor sie fixiert
werden kann.

### Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, denselben geprüften Stopp und denselben expliziten Start, wenn ein lokaler Stack Anwendungen hinzufügt oder entfernt. Ein nicht fixierter Entwicklungs-Stack verwendet denselben Owner-Vertrag mit seiner registrierten Konfiguration. Der Owner muss `stoppedStackReconciliation@1` ankündigen. Der CLI-Befehl `stack prepare-release` und die Release-Freigabe der Console zeigen, welche beibehaltenen Registrierungen stillgelegt werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das ausgewählte Release ändert.

1. Behalten Sie die vorherige Konfiguration, das Release und den Datenwiederherstellungsplan bei. Bereiten Sie die neue Konfiguration und das neue Release vor, einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der Skript-Hash eines gemeinsamen Workers allein fixiert noch nicht das SDK, das er importiert.
2. Prüfen Sie einen Stopp des **gesamten alten Stacks** und führen Sie ihn vollständig durch. Sein beibehaltener Bestand umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden. Verwenden Sie `--keep-infrastructure`, wenn seine Datenbanken und andere Container erhalten bleiben müssen.
3. Starten Sie das neue Release explizit. Der Owner verifiziert die exakten gestoppten Generationen, verwirft veraltete Source-Watches, aktualisiert beibehaltene Definitionen und legt Registrierungen außerhalb des Zielgraphen still. Anschließend lässt er den normalen, nach Abhängigkeiten geordneten Start zu. Protokolle, Artefakte und Infrastruktur bleiben erhalten.
4. Verifizieren Sie das beobachtete Release und den Health-Status jeder Anwendung. Prüfen Sie nach einer Controller-Unterbrechung den tatsächlichen Owner-Zustand und wiederholen Sie den ausgewählten Start explizit. Eine Cold-Recovery liest dieselbe SQLite-Auswahl. Bootvorgänge und automatische Wiederaufnahmen entfernen beibehaltene Anwendungen niemals eigenständig.

Für ein Rollback stoppen Sie den aktuellen Stack, stellen die vorherige Konfiguration wieder her und wählen explizit ihr vorheriges Release aus. Zuvor stillgelegte Registrierungen werden aus diesen ursprünglichen versiegelten Artefakten neu erstellt. Ein veralteter Plan, ein unbestätigtes Prozessende, eine unvollständige Operation oder ein fehlgeschlagener dauerhafter Schreibvorgang blockiert den Übergang; dies wird nicht als erfolgreiche Entfernung gewertet.

Für umkehrbare Erweiterungen um eine einzelne Anwendung auf einem Empfänger, der `stoppedStackReconciliation` ankündigt, akzeptieren `omnitron stack check-release` und `omnitron stack start` `--infrastructure preserve --add-application <name>` (für eine unabhängige App ohne Startabhängigkeiten oder Migrationen) sowie `--return-expansion <digest>` (mit `--deployment-review`), um sauber zurückzukehren.

Ein separater Entwicklungs-Stack kann dann HMR bereitstellen, während ein Stack für gemeinsame Dienste seinen versiegelten Producer-Graphen behält. Das Aufteilen eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller zu diesem alten Stack gehörenden Anwendungen. Dies bietet keinen dauerhaften öffentlichen Stopp und keine dauerhafte Quellenauswahl pro Anwendung und macht einen Wechsel des gesamten Stacks nicht sicher, ohne die betroffenen gemeinsamen Dienste zu prüfen.

### Entwicklungsmodus und ein ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Working-Tree oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht automatisch, dass der ausgeführte Code aus diesem Checkout stammt. Prüfen Sie die beobachtete Release-Identität und den Einstiegspunkt jeder Anwendung. Ein paketierter statischer Webserver führt weder Vite aus noch stellt er HMR bereit; Änderungen am Checkout können diesen Server nicht aktualisieren.

Die aktuelle persistente Auswahl gilt für den **gesamten Stack**. `stack start --working-tree` ändert spätere Starts für alle seine Anwendungen und erfordert einen geprüften Stopp dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften Umschalter pro Anwendung zwischen Working-Tree- und Release-Code. Ersetzen Sie keine installierte Payload und definieren Sie keinen Owner-Eintrag privat neu, um einen solchen Umschalter zu simulieren: Das umgeht die Auswahl und kann bei einer Wiederherstellung verloren gehen.

Ein zuverlässiger Übergang pro Anwendung erfordert dieselbe persistierte Quellenauswahl beim Start, beim erneuten Einlesen und in der Diagnose, zusammen mit einem Owner-Übergang, der auf die ausgewählten Anwendungen begrenzt ist. Er muss andere Prozessidentitäten bewahren, eine Controller-Unterbrechung überstehen und die vorherige Quelle für ein Rollback beibehalten. Solange dieser Vertrag nicht implementiert und qualifiziert ist, darf ein Stack mit gemeinsamen wissenschaftlichen Diensten oder Produktivdiensten nicht als Frontend-Fix in den Entwicklungsmodus umgeschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine Anwendung aus einem unabhängig erstellten Producer-Release fixieren. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Ermitteln Sie dessen ID und die exakte `manifestSha256` mit `omnitron --json release show <release-id>`; die Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256** an. Tragen Sie beide Werte in der Consumer-Konfiguration ein:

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

Erstellen Sie den Consumer über den regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, die Archivgröße und den Digest, den eingefrorenen Einstiegspunkt, die Paketquelle und das Ausführungsziel. Ein altes Archiv ohne diese Datensätze kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; er baut das Archiv nicht neu und ersetzt nicht das SDK des Producers. Der Consumer enthält die exakten Producer-Manifest-Bytes und dessen Archiv, sodass er eigenständig bleibt, falls das eigenständige Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz und deren unabhängige Gate-Ergebnisse.

Erweitern Sie unter **Releases → Artifacts** die Quelle einer Anwendung, um deren Producer-Repository und -Commit, den SDK-Commit, das Ziel und die Manifest-Kette anzuzeigen. CLI-Text und JSON zeigen dieselbe Herkunft pro Anwendung. Die Quellfelder auf oberster Ebene des Consumers beschreiben weiterhin seinen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen verbleiben im **Deployment state**.

Importierte Anwendungen verwenden derzeit eine verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Programmdatei, die ABI und die Plattform des Producers müssen zum lokalen Execution-Owner passen, und sein eigener Adapter sowie seine Abhängigkeiten müssen im Archiv verbleiben. Sein Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` kann externe veränderliche Daten benennen, darf jedoch keinen Runtime-Code oder Abhängigkeiten aus einem Entwicklungs-Checkout wieder einführen. Ein `releaseFrom`-Eintrag darf nicht zusätzlich `bootstrap`, `script`, `releaseEntry` oder `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung verifiziert den Code, ohne den Producer-Bootstrap auszuführen. Details zu Voraussetzungen und Topologie bleiben unbekannt, bis seine Deklaration über den normalen Anwendungslebenszyklus verfügbar ist; ein unaufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen Migrationsprüfungen das tatsächliche Producer-Paket und seine vorhandenen Migrationsdateien. Eine fehlende vorherige Herkunft oder geänderte angewendete Migrationen blockieren das Update.

Ein Remote-Deployment einer importierten Anwendung wird abgelehnt, bevor Bereitstellungs- oder Registrierungsänderungen erfolgen. Es erfordert vom Producer erfasste Deployment-Deklarationen und einen kompatiblen Remote-Owner; ein lokaler Import gewährt diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket ausführen, melden dabei jedoch keine Startquittung. Das ausgewählte Release und die geprüften Dateien bleiben nützliche Nachweise, werden aber beide nicht als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einem lokalen Docker-Dienst einbinden {#mount-a-release-artifact-in-a-local-docker-service}

Verwenden Sie `infrastructure.artifactVolumes`, wenn ein Dienst wie beispielsweise ein Gateway Dateien benötigt, die in einem Anwendungsartefakt ausgeliefert werden. Ein Gateway kann zum Beispiel das Verzeichnis `dist/public` einer fixierten Anwendung namens `web` ausliefern:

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

Deklarieren Sie `web` in `apps`. Setzen Sie `enabled: false`, wenn das Gateway dessen Dateien ausliefert und der Stack keinen Web-Prozess starten soll. Der Release-Builder bindet das referenzierte Artefakt ein, prüft die Mount-Deklaration und zeichnet alle deklarierten Migrationsprogramme auf. Das Erstellen des ersten Consumer-Releases erfordert weder einen laufenden Stack noch eine bestehende Consumer-Installation.

Bereiten Sie vor dem Starten des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron verifiziert die installierte Payload und bindet ihr Verzeichnis schreibgeschützt unter `target` ein. Die Stack-Diagnose in CLI und Console nennt die Anwendung, den Dienst und das Ziel, die noch auf die Auswahl warten. Die Topologie kann den deklarierten Dienst bereits anzeigen, bevor sein Artefakt installiert ist.

### Herkunft der ausgeführten Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/runtime` verwenden, um ihre dauerhafte Ausgabe den für ihren Start zugelassenen Bytes zuzuordnen. Der reguläre Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über Titan Dependency Injection bereit, bevor Eager-Provider initialisiert werden. Dies fügt Titan selbst keine Abhängigkeit zu Omnitron hinzu.

`InstalledRuntimeContext` hat zwei explizite Zustände:

| Zustand | Bedeutung | Anwendungsverhalten |
| --- | --- | --- |
| `verified` | Der kompilierte Einstiegspunkt, die installierte Payload, das SDK-Binding, die Node-Programmdatei und die zulässigen Optionen stimmen mit der privaten Installationsquittung überein. | Zeichnen Sie die Producer- und Consumer-Identität zusammen mit der neuen Ausgabe auf. |
| `unavailable` | Die Entwicklungsumgebung oder eine Legacy-Installation verfügt über keinen kompatiblen Herkunftsvertrag. | Melden Sie eine unbekannte Herkunft oder lehnen Sie eine Operation ab, die diese erfordert. |

Fehlerhafte Metadaten, eine geänderte Payload oder eine nicht passende Runtime lösen `RuntimeOriginVerificationError` aus. Diese Fehler werden niemals zu einem Kontext im Zustand `unavailable`. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Working-Tree behält ihren regulären Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten das Release, Manifest, Archiv, den Projekt-Commit und den SDK-Commit des ursprünglichen Producers bei. Der Consumer zeichnet das ausgewählte Release und den Anwendungs-Alias separat auf. Die lokale Vorbereitung und die Remote-Quittungserstellung verwenden dieselbe Herkunftszuordnung. Wenn ein kompatibler Owner ein Consumer-Binding verifiziert, gruppieren CLI und Console dessen Anwendungen unter diesem ausgewählten Release und behalten jeden ursprünglichen Producer in den erweiterten Nachweisen bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise als widersprüchliche Deployments interpretiert. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; Legacy-Startquittungen behalten ihre ursprüngliche Bedeutung.
Remote-Importe unterliegen weiterhin den oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Verifizierung der Payload beim Start ist keine Prozess-Owner-Startquittung und keine kontinuierliche Verifizierung des laufenden Arbeitsspeichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie bei einem eigenständigen kompilierten Skript `verifyInstalledRuntime(new URL(import.meta.url))` auf, bevor Sie mit der Arbeit beginnen. Dies verifiziert den tatsächlichen Skript-Einstiegspunkt; Umgebungsvariablen, der Git-HEAD eines Quell-Checkouts und eine Paketversion sind kein Ersatz dafür. Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsing validiert die sechs Identitätsfelder; es lässt kein Artefakt zu und beweist nicht, dass ein Aufrufer wahrheitsgemäße Metadaten geliefert hat.

Schreiben Sie bei einem Datensammler eine Ingestion-Sitzung mit diesem Kontext fest, bevor Sie einen externen Stream öffnen, und bewahren Sie diese Sitzungsidentität während der nachgelagerten Verarbeitung. Versehen Sie historische Zeilen oder Nachrichten eines anderen Producers nicht nachträglich mit der Runtime des aktuellen Aggregators. Halten Sie fehlende historische Nachweise explizit fest.

### Ein projektspezifisches Release paketieren {#package-a-project-specific-release}

Verwenden Sie den Headless-Einstiegspunkt `@omnitron-dev/omnitron/release-archive`, wenn ein Projekt ein eigenes signiertes Manifest oder native Artefakte hinzufügt. Befüllen Sie ein neues Staging-Verzeichnis mit freigegebenen Dateien und generieren Sie anschließend die Hashes, bevor Sie Ihr Manifest hinzufügen.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` lehnt Symlinks ab. Der Archiv-Writer unterstützt außerdem interne relative Links für Abhängigkeitsgraphen, sortiert Einträge, erhält Executable-Bits und entfernt Dateisystem-Zeitstempel. Eine exklusive Erstellung schützt ein bestehendes Release, wenn zwei Builder gleichzeitig fertig werden.

## Erstellen und prüfen {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie dessen `pnpm-lock.yaml`. Der ausgewählte Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem Workspace-Importer.
  Der Controller löst die Registry-Konfiguration des Projekts auf, prüft die
  Originalarchive gegen die SHA-512-Digests des Lockfiles, verifiziert ihren
  gemeinsamen Quell-Commit und überprüft die installierten Paketdateien. Ein
  benachbarter Omnitron-Checkout ist nicht erforderlich. Archive müssen einen
  vollständigen `gitHead` enthalten; ältere Pakete ohne diesen Nachweis können
  ihren Framework-Commit nicht belegen. Registry-Zugangsdaten gehören in die
  Konfiguration des Paketmanagers, nicht in das Release-Manifest.
- **Eingecheckte Framework-Archive.** Ein Workspace kann lokale Framework-Tarballs
  in Git pinnen. Geben Sie den exakten Quell-Commit mit `--omni-commit <sha>` an.
  Der Release-Builder erstellt diesen Commit unabhängig aus der ausgewählten
  Quelle, vergleicht die Paketinhalte mit den Archiven, prüft deren
  Lockfile-SHA-512-Digests und verifiziert die installierten Paketdateien. Weder
  ein Hosting-Anbieter noch ein Branch-Name ist zwingend erforderlich. Ein vom
  nutzenden Projekt geschriebenes Manifest kann die Paketherkunft nicht allein
  belegen.
- **Verknüpfter Checkout.** Für die Framework-Entwicklung richten Sie
  Workspace-Links auf einen einzelnen Omnitron-Checkout aus. Der Controller
  erstellt die verknüpften Pakete aus dessen sauberem Klon. Das Mischen von
  verknüpften Framework-Paketen und Registry-Paketen lässt den Build fehlschlagen.

### Das Build-Ergebnis lesen {#read-the-build-result}

Ein gespeichertes Manifest bedeutet, dass das Packaging abgeschlossen wurde; es
bedeutet nicht, dass das Release seine Prüfungen bestanden hat. CLI und Console
interpretieren dieselben aufgezeichneten Gate- und Artefakt-Ergebnisse.
`release build` endet nur dann mit **0**, wenn jede aufgezeichnete Prüfung
bestanden wurde und kein Artefakt fehlgeschlagen ist, mit **1** bei einer
fehlgeschlagenen Prüfung oder einem fehlgeschlagenen Artefakt und mit **2**,
wenn Prüfungen fehlen oder unvollständig sind (einschließlich `--skip-gates`,
Timeouts und abgebrochener Prüfungen). Ein Fehlschlag hat Vorrang vor
unvollständigen Prüfungen. Signale und frühere Build-Ausnahmen behalten ihre
üblichen Exit-Codes ungleich null.

Die Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt den
konkreten Gate- oder Artefakt-Grund an und behält Release-ID, Manifest, Logs und
Einzelergebnisse zur Diagnose bei. Erfolgreiche Build-Prüfungen autorisieren noch
kein Deployment: Die Zulassungsprüfungen für Ziel, Quelle, Runtime, Rolle und
Lifecycle laufen bei der Auswahl des Releases weiterhin durch.

### Eine SDK-Quelle wählen {#choose-an-sdk-source}

Repository-Speicherort und Vertrauen sind getrennte Belange. Omnitron nutzt Git
anstelle der API eines Hosting-Anbieters, um die Quellhistorie zu prüfen. GitHub,
GitLab, private Server, Mirrors und lokale Repositories verwenden denselben
Contract. Das Repository des offiziellen Pakets ist ein Standardwert aus dessen
Metadaten und keine Plattformvorgabe.

Hinterlegen Sie Projektstandards neben den bestehenden Release-Gates in der
`package.json` des Workspaces:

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

`repository` wählt die eigentliche SDK-Quelle aus. `ref` ist optional: Ein
vollständiges `refs/heads/...` erfordert, dass der exakte Commit zu diesem Branch
gehört; ein vollständiges `refs/tags/...` erfordert, dass er diesem Tag
entspricht. Das Weglassen impliziert nicht `main`. Die Konfiguration wird aus dem
ausgewählten Projekt-Commit gelesen. Die Auswahl folgt einer festen Reihenfolge:
ein Build-Override, das committete `omnitron.framework` und schließlich die
Repository-Metadaten des im Lockfile fixierten Framework-Pakets. Legacy-Pakete
ohne Repository-Metadaten verwenden das deklarierte Repository des Builder-Pakets.
Die verknüpfte Entwicklung nutzt ihren verknüpften Checkout, sofern keine
explizite Quelle ausgewählt wird. Eine ungültige explizite Konfiguration schlägt
fehl, anstatt stillschweigend eine andere Quelle auszuwählen.

Ein gezielter Override pro Build ersetzt diese Auswahl:

Über Console oder RPC erfordert die Auswahl eines anderen SDK-Repositorys oder
die Angabe eines nicht-leeren Umgebungs-Overrides eine aktuelle
Administrator-Sitzung sowie einen dauerhaften Audit-Intent, bevor der Build
startet. Quellskripte und Umgebungseinstellungen für Git, Paketmanager oder
Interpreter können Code als OS-Benutzer des Controllers ausführen. Das Audit
protokolliert die Namen der Umgebungsvariablen, niemals deren Werte. Ein leeres
Umgebungsobjekt stellt keinen Override dar. Operatoren können registrierte
Projekte weiterhin mit den committeten Quelleinstellungen und der bestehenden
Controller-Umgebung bauen. Die lokale CLI arbeitet mit den vorhandenen Rechten
des aufrufenden OS-Benutzers; die Umgebungsvalidierung gilt dennoch.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrationen und Browser-Formulare können dieselbe Anfrage mit der reinen
Funktion `parseFrameworkSource` aus `@omnitron-dev/omnitron/release-source`
validieren. Sie gibt den `FrameworkSource`-Contract zurück und weist unbekannte
Felder, mehrdeutige Refs sowie Zugangsdaten ab; sie ruft keinen Code ab und
erteilt keine Build-Berechtigung.

Der Build-Dialog der Console stellt dieselben Optionen unter **SDK source**
bereit. Reguläre Builds benötigen keine zusätzlichen Felder. CLI und Console
melden im Build-Fortschritt das ausgewählte Repository, den Ref und den exakten
Commit. Overrides werden zusammen mit der Build-Anfrage protokolliert, und das
resultierende Manifest hält das aufgelöste Repository, den exakten Commit sowie
jeden erforderlichen Ref fest. Die Console deaktiviert Overrides, wenn kein
aktueller Administratorzugriff besteht oder ein älterer Controller keine
Unterstützung meldet; diese Controller behalten ihr bisheriges
Quellenauswahlverhalten bei. Zugangsdaten müssen im SSH-Agenten oder
Credential-Helper von Git verbleiben; URLs mit Passwörtern oder HTTP-Tokens
werden bereits vor dem Protokollieren der Anfrage abgewiesen.

Registry-Downloads verwenden die eigene Konfiguration, Authentifizierung und den
HTTP-Client von pnpm. Der saubere ausgewählte Workspace liefert
`pnpm-workspace.yaml` und `.npmrc`; die Benutzerkonfiguration liefert
Zugangsdaten, einschließlich benutzerspezifischer `tokenHelper`-Befehle.
Scope-Registries, TLS- und Proxy-Optionen folgen derselben Rangfolge wie beim
Frozen-Install. Die Download-Verifizierung führt niemals Paket-Lifecycle- oder
`.pnpmfile`-Hooks aus. Die ursprünglichen komprimierten Bytes müssen mit dem
committeten SHA-512 übereinstimmen, bevor ihr Inhalt die Paketidentität
feststellen kann.

Betreiben Sie den Controller in einer regulären Umgebung ohne Git-Repository-
oder Objekt-Umleitungen wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY`. Die
Quellenverifizierung lehnt diese Overrides ab, da sie ändern können, welches
Repository geprüft wird. Der Release-Executor erbt umgebende
Umgebungsschlüssel. Eine interne Registry-Anfrage, die das Entfernen eines
Schlüssels erfordert, wird vor dem Start eines Workers abgewiesen; eine
Teilumgebung wird nicht als isolierte Prozessumgebung behandelt.
Git-Credential-Helper und die SSH-Konfiguration bleiben verfügbar.

### Aus lokalen Quellen erstellen {#build-from-local-sources}

Der lokale Git-Checkout des registrierten Projekts liefert dessen ausgewählten
Commit; ein erreichbarer Projekt-Hosting-Dienst ist zum Klonen dieser lokalen
Eingaben nicht erforderlich. Verwenden Sie ein lokales SDK-Repository explizit,
wenn dessen Commit nur auf der Build-Maschine verfügbar ist:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Der Builder erstellt weiterhin saubere Klone, führt den Frozen-Install und die
deklarierten Gates aus und verifiziert die Archivinhalte. Vorbereitete
Abhängigkeiten oder eine erreichbare Registry sind erforderlich; die Wahl von
lokalem Git stellt fehlende Pakete nicht bereit. Für einen vollständig
offlinefähigen Build bereiten Sie diese Abhängigkeiten und alle Gate-Fixtures
zuerst vor.

Die Quellenveröffentlichung ist eine separate Beobachtung zur Build-Zeit. Ein
lokales Repository kann eine gültige Build-Eingabe sein, ohne remote
veröffentlicht zu sein. Ein Netzwerkfehler oder eine nicht verfügbare
Abstammungshistorie gilt als **unbestätigt** und ist kein Beleg dafür, dass ein
Commit unveröffentlicht ist. Zwischengespeicherte Remote-Tracking-Branches
allein begründen noch keine Veröffentlichung. Die Policy
`release.requireOnRemote` des Stacks entscheidet, ob eine bestätigte
Remote-Veröffentlichung für das Deployment erforderlich ist. Wenn sie weggelassen
wird oder `false` ist, ist die Veröffentlichung keine Voraussetzung; ein Release
muss dennoch jede andere Anforderung erfüllen. Ein explizites `true` bleibt
durchgesetzt, auch für importierte Producer. Quellen-Overrides überspringen
weder Gates noch Prüfsummenkontrollen oder diese Policy. Diese Zustände zeigen
niemals an, wo eine Anwendung läuft. Die Offline-Nutzung setzt außerdem voraus,
dass die ausgewählten Quellen, Abhängigkeiten und deklarierten Gates in dieser
Umgebung verfügbar sind.

In der Console identifizieren **Releases → Built with** und der CLI-Befehl
`omnitron release show` die Framework-Quelle und die Paketanzahl. Verwenden Sie
`--json` in der CLI, um die aufgezeichneten npm-Versionen und
Integritäts-Digests zu prüfen. Auf einem Remote-Stack erfordert ein
Registry-Release einen verifizierten Execution-Owner und ein kompatibles
Node-Target. Das zugehörige Anwendungs-SDK bleibt der exakte gepackte Graph, der
vom Producer identifiziert wurde; es muss nicht denselben SDK-Commit wie der
Owner teilen. Ein Backend-Upgrade allein kann einen älteren Owner für die
Anwendungen zuständig lassen.

Die Release-Zulassung beschafft native Nachweise über dieselben registrierten
SSH-Zugangsdaten, Host-Verifizierung und privaten Netron-Endpunkte wie die
Installation. Sie leitet die Kompatibilität nicht aus der öffentlichen
Daemon-Version ab und verlangt nicht, dass eine Anwendung das SDK des
Controllers verwendet. Die aktuelle Remote-Prüfung für Managed-Owner unterstützt
Linux-systemd-Installationen; eine lokale Installation verifiziert ihren
residenten Owner und das native Executable auf dem lokalen Host. Ein geänderter
Owner- oder Controller-Grant macht den Nachweis ungültig. Ein nicht verfügbarer
Owner, ein unvollständiges Target oder ein gekoppelter Daemon führt zu einer
Ablehnung vor jeder Migration oder jedem Anwendungsneustart. Beheben Sie den
angegebenen Zustand und wiederholen Sie die Release-Prüfung; das Ändern eines
Build-Zeitstempels stellt keine Kompatibilität her.

Pinnen Sie `--project-commit`, um einen Build zu reproduzieren. Bei verknüpften
Quellen wählt `--omni-commit` eine Revision aus. Bei Registry-Paketen prüft es
den exakten Commit, der bereits durch deren Archive festgelegt ist.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bindet das statische Bundle für die Gateway-Umgebung dieses
Stacks ein. Das Deployment behält die Build-Verzeichnisse bei, die von laufenden
und gestoppten Gateways eingehängt sind, einschließlich älterer Gateways, die
einen Build direkt einhängen. Ein fehlender `current-<project>-<stack>`-Link
identifiziert keinen anderen Build: Der ursprüngliche Mount bleibt vor der
Aufbewahrungsbereinigung geschützt. Bestehende Browser-Tabs behalten den Zugriff
auf ihre Content-gehashten Assets, wenn ein neuerer Build veröffentlicht wird.

`--keep-source` behält die Build-Klone nach erfolgreichem Abschluss bei.
`--skip-gates` zeichnet die Gates als nicht ausgeführt auf; es erzeugt kein
verifiziertes Release, das für einen Stack geeignet wäre, der diese Gates
erfordert.

Um die bestehenden Prüfungen des Workspaces als Release-Gates auszuführen,
deklarieren Sie deren Skriptnamen in der `package.json` des Workspaces. Setzen
Sie beispielsweise
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`,
wenn beide Skripte existieren. Jedes Skript läuft der Reihe nach über
`pnpm run` mit einer eigenen Frist pro Gate (`1..1440` ganze Minuten; nicht
aufgeführte Gates verwenden standardmäßig `120` Minuten und jedes `GateOutcome`
zeichnet `timeoutMs` auf). Unbekannte Gate-Namen oder Timeouts außerhalb des
zulässigen Bereichs lassen sowohl Preview als auch Build fehlschlagen, und der
Builder überprüft vor jedem Gate erneut die in Git gepinnte Gate-Policy sowie die
Skriptinhalte. Ein fehlgeschlagenes oder unterbrochenes Skript belässt jedes
nachfolgende Gate mit der Markierung `not-run`. Verwenden Sie pro Workspace nur
eine Gate-Definition. Ein Projekt, das sowohl diese Liste (oder
`gateTimeoutMinutes`) als auch `scripts/gates.mjs` bereitstellt, schlägt bei der
Validierung fehl.

Lesen Sie die Gate-Ergebnisse und die Artefaktliste vor dem Deployment. Das
Manifest beschreibt, was gebaut wurde; das Audit-Protokoll des Daemons
beschreibt, welches Release ein Stack übernommen hat.

## Verstehen, was gebaut wurde und was läuft {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build, der
auf mehreren Stacks bereitgestellt werden kann; das Erstellen oder Herunterladen
startet keine Anwendungen. Halten Sie diese Beobachtungen auseinander:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Quell-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozessstatus, Anwendungsanzahl und Erreichbarkeit der Nodes |
| Zuletzt aufgezeichnetes Deployment | Der neueste `stack.start`-Audit-Eintrag für diesen Stack |
| Attestierung | Was Probes auf welchem Stack und zu welchem Zeitpunkt gemessen haben |
| Git-Publikations-Snapshot | Das zum Build-Zeitpunkt aufgezeichnete Ergebnis der Quell-Publikation; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**. **Deployment state**
listet dessen Stacks, Platzierung, die Anzahl laufender/konfigurierter Anwendungen
sowie das zuletzt aufgezeichnete Deployment auf. Dieselbe Ansicht erscheint in den
Release- und Stack-Details. Stack- und Release-Links verbinden diese Ansichten. Die
Artefaktliste zählt den Speicherplatz auf dem Controller innerhalb des ausgewählten
Projektfilters. Sie gibt nicht die Anzahl aktiver Deployments an. **High host load**
erfasst, wenn der Fünf-Minuten-Load-Average eines Build-Hosts beim Abschluss der
Prüfungen über der Anzahl seiner CPU-Kerne lag; Gate-Ergebnisse bleiben davon getrennt.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6` zwei
konfigurierte Stacks, wobei nur der Remote-Stack läuft. Ein historisches Release neben
`test` beweist nicht, dass diese Prozesse nach späteren Updates noch diesen Build
verwenden. Aktualisierte Owner melden verifizierte Startbelege (Launch Receipts): Die
Release-ID, der ursprüngliche Manifest-SHA-256, der Artefakt-SHA-256, die Launch-ID
und der Verifizierungszeitpunkt werden mit jeder Prozessbeobachtung mitgeführt. Die
Console zeigt **Launch release verified** nur dann an, wenn jede beobachtete laufende
Anwendung vollständige, konsistente Startnachweise besitzt. Fehlende Peers, Legacy-Owner,
widersprüchliche Manifeste und gemischte Releases bleiben explizit sichtbar. Ein Beleg
identifiziert das beim Start zugelassene Artefakt; er inspiziert nicht fortlaufend
bereits in den Speicher geladenen Code. Leiten Sie die Startidentität niemals aus dem
letzten Audit-Eintrag, einem Verzeichnisnamen oder einem Build-Cache-Marker ab. Ein
nicht erreichbarer Node oder eine fehlgeschlagene Inventaranfrage bleibt unbekannt,
nicht gestoppt oder leer. Startbelege vertrauen dem Node, seinem Prozess-Owner und
dem lokalen Dateisystem; sie sind keine signierten Remote-Attestierungen gegen einen
kompromittierten Host oder einen anderen Prozess mit denselben Rechten des
Betriebssystem-Benutzers.

Der Owner meldet außerdem die aktuelle `generation` der Anwendung, unabhängig von
der `launchId` ihres Belegs. Der gemeinsame Reader verlangt, dass diese übereinstimmen,
wenn der Owner eine Generation liefert. Dies deckt Thread-Worker, Prozess-Pools und
reine Worker-Anwendungen ab, die keine einzelne Haupt-PID besitzen; `pid: null`
bedeutet nicht, dass eine solche Anwendung gestoppt ist. Das Ersetzen eines Kindprozesses
macht den aktuellen Beleg ungültig. Bei installierten Anwendungen wiederholt die
automatische Ersetzung vor dem Spawnen die ursprüngliche Überprüfung der ausführbaren
Datei und der Loader-Umgebung. Sobald sich die Zugehörigkeit stabilisiert hat, prüft
der Owner das installierte Release erneut und bestätigt ausschließlich die exakten,
aktiven Supervisor-Kindprozesse und Pool-Worker, die während dieser gesamten Prüfung
beobachtet wurden. Eine geänderte Datei, eine fehlgeschlagene Zulassung, ein fehlender
Worker oder ein gleichzeitiger Stopp belässt den Grund explizit auf **unreported**.
Reguläres Worker-Recycling kann daher wieder einen verifizierten Beleg erhalten, ohne
die gesamte Anwendung neu zu starten. Eine teilweise abgeschlossene Größenänderung kann
die tatsächlichen Mitglieder bestätigen; Readiness und die angeforderte Worker-Anzahl
bleiben getrennte Beobachtungen.

Eine veraltete oder fehlerhafte Generation lässt sich nicht durch eine positive PID
retten. Ältere Owner ohne Generation behalten ihre PID-basierte Erfassung bei;
Anwendungen ohne Haupt-PID bleiben **unreported**, bis ein aktualisierter Owner ihren
Start beobachten kann. Ein Backend-Update allein kann diesen fehlenden Nachweis nicht
erfinden. Bei verteilten Stacks trägt jedes physische Replikat seine eigene Generation
und seinen eigenen Beleg; eine aggregierte Zeile ersetzt niemals ein nicht verfügbares
Replikat.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Dieser schreibgeschützte Befehl verwendet dasselbe Modell wie die Console. Exit-Code
`0` bedeutet, dass die verfügbaren Beobachtungen den Bericht eindeutig auflösen; `2`
bedeutet unvollständige Nachweise, einschließlich eines nicht gemeldeten aktuellen
Releases oder nicht verfügbarer Historie bzw. nicht verfügbaren Inventars; `1` bedeutet
Befehlsfehler. JSON trennt `inventory`, `history` und `runningRelease` pro Stack.
Die älteren `list`- und `show`-JSON-Ausgaben behalten `deployedOn` aus
Kompatibilitätsgründen bei und kennzeichnen dessen Bedeutung mit
`deploymentEvidence: "audit-history"`.

Wenn Startnachweise fehlen oder sich eine Installation möglicherweise geändert hat,
verwenden Sie **Inspect installed files** in der Deployment-state-Zeile des Stacks
oder `--inspect-installed` in der CLI. Dies ist eine explizite, schreibgeschützte
Operation, die Viewern zur Verfügung steht; sie läuft niemals während des
Status-Pollings und startet niemals Anwendungen neu. Der Node bindet seinen Lesevorgang
an frische Owner-Beobachtungen des Prozesses, der Startzeit und des Einstiegspunkts
und hasht anschließend die vorgehaltenen Archive sowie den aktuellen Bootstrap. Der
Controller gleicht den SHA-256 **und die Byte-Anzahl** des Archivs mit jedem passenden
Projektmanifest ab.

Das Ergebnis trennt ein vorgehaltenes Basis-Release von installierten Modifikationen.
Ein geänderter Bootstrap oder ein abweichend gemeldeter Framework-Build gilt als
**modified**. Wiederverwendete Artefakte können zu mehreren Releases passen: Alle
Kandidaten bleiben als mehrdeutig sichtbar. Ein übereinstimmender Bootstrap ist nur
eine Teilprüfung der Installation; andere Dateien und der geladene Speicher sind damit
nicht nachgewiesen. Datenträgerbeobachtungen erzeugen niemals Startbelege. Fehlende
Archive, nicht unterstützte Node-Backends, nicht verfügbare Build-Stempel,
Katalogfehler und Änderungen während der Inspektion bleiben explizit sichtbar, statt
zu einer falschen Übereinstimmung zu führen. JSON fügt eine separate
`installed`-Sammlung hinzu, ohne `runningRelease` zu verändern; Modifikationen,
Mehrdeutigkeit oder eine unvollständige Inspektion führen ebenfalls zu Exit-Code `2`.

Die Inspektion ist begrenzt: ein Scan pro Node, höchstens 32 Anwendungs-Handles, acht
Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiv-Eingabe pro Node.
Archiv-Unterprozesse haben ein Zeitlimit von zehn Sekunden und eine begrenzte Ausgabe;
die Datenträgerarbeit des Nodes hat ein Zeitlimit von 45 Sekunden. Ein Stack inspiziert
höchstens 16 Nodes mit vier gleichzeitigen Anfragen und meldet alle Nodes, die wegen
des Zeitbudgets ausgeschlossen wurden. Größere Installationen oder fehlende Quellen
erfordern eine separate Integritätsuntersuchung. Vom Viewer werden keine Dateipfade,
Umgebungsvariablen oder Archivinhalte akzeptiert.

Das neutrale Label **History: test** bezeichnet ein aufgezeichnetes Deployment. **Git:
publication recorded** bedeutet, dass das Manifest ein positives Ergebnis der
Quell-Publikation aufgezeichnet hat. **Git: unpublished source** bedeutet, dass es ein
negatives Ergebnis aufgezeichnet hat, einschließlich einer explizit lokalen Quelle.
**Git: unverified** bedeutet, dass der Builder die Publikation nicht feststellen konnte.
Diese Labels beschreiben Quellnachweise, nicht die Ausführung auf localhost, den
Upload-Status im Artefakt-Store oder die aktuelle Verfügbarkeit eines Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origins ab.
Zwischengespeicherte Remote-Refs allein können eine Publikation nicht belegen. Ältere
Manifeste behalten die schwächere Remote-Tracking-Beobachtung ihres Builders bei; ein
Upgrade der Console stärkt oder überschreibt diese Belege nicht. Führen Sie einen
Rebuild durch, um die neue Beobachtung zu erhalten. Die bestehende Stack-Policy
`requireOnRemote` wertet weiterhin das aufgezeichnete Ergebnis aus, sodass ein Upgrade
gepinnte Releases oder ein Rollback nicht stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace bei. Der Deployment-Status
verknüpft diesen Namespace mit dem kanonischen Projekt/Stack und wählt den neuesten
Datensatz aus. Widersprüchliche Datensätze oder ungültige Zeitstempel bleiben als
explizite Unsicherheit sichtbar; eine zusätzliche Projektregistrierung ist nicht
erforderlich.

Der Browser-sichere Einstiegspunkt `@omnitron-dev/omnitron/release-reading` exportiert
`readReleaseDeploymentState`, `stackDeploymentHistory` und `readSourcePublication` für
andere Clients. Er setzt die bestehenden Stack- und Audit-APIs zusammen, ohne etwas
zu provisionieren, zu starten, zu stoppen oder bereitzustellen.

## Abhängigkeitsidentität {#dependency-identity}

Führen Sie für die lokale SDK-Entwicklung `omnitron sdk init` aus, um den verwalteten pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides werden im Entwicklungsprofil ausgehend vom Consumer-Workspace aufgelöst, einschließlich transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte Pakete oder `omnitron sdk vendored` für eingecheckte Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides. Es
fragt pnpm nach den effektiven Overrides, validiert den Paketnamen jedes Archivs und
zeichnet dessen Version sowie SHA-256 in `BUNDLE.json` auf. Das Ziel installiert genau
dieselben Bytes. Ein fehlendes Archiv oder ein Archiv außerhalb seines Quell-Workspaces
lässt den Build fehlschlagen, anstatt stillschweigend das veröffentlichte Paket
auszuwählen. Die Kopie wird vor Abschluss des Bundles erneut überprüft; wird ein
Archiv während des Packens verändert, schlägt der Build fehl. Archivinhalte,
Auflösungskonfiguration und Lockfiles fließen ebenfalls in den Build-Cache der
Anwendung ein, einschließlich Ersetzungen bei gleicher Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden dasselbe Override wie
transitive Consumer. Registry-Versions-Overrides bleiben ebenfalls erhalten.
Plattformspezifische Binärdateien werden auf dem Ziel installiert; ein
macOS-`node_modules`-Baum wird niemals nach Linux kopiert. Nach der Veröffentlichung
einer Abhängigkeit auf npm aktualisieren Sie deren Version und Lockfile, entfernen ihr
lokales Archiv-Override und verifizieren vor dem Deployment eine saubere Installation.

### Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie bei einem koordinierten Xec- oder Kysera-Release jede exakte Version
mit dem vom Publisher gespeicherten SHA-512. Ein akzeptierter Upload, ein
Distribution-Tag und ein herunterladbarer Tarball können zu unterschiedlichen
Zeitpunkten sichtbar werden. Laden Sie anhand des Paketnamens und der exakten Version
aus einem frischen Cache herunter, um denselben Index wie bei einer Installation zu
prüfen. Wenn dieser Lesevorgang `ETARGET` zurückgibt, nachdem npm den Upload akzeptiert
hat, bewahren Sie den ursprünglichen Beleg auf und wiederholen Sie den Lesevorgang,
während sich der Registry-Index aktualisiert.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Vergleichen Sie den SHA-512 der heruntergeladenen Bytes sowohl mit der
Registry-Integrität als auch mit dem Vorbereitungsbeleg (Omnitron 0.4.47 fixiert Xec
`0.13.11` und Kysera `0.10.8`). Sobald der gesamte Batch übereinstimmt, aktualisieren
Sie die Manifeste und das Lockfile gemeinsam. Beschränken Sie jede Ausnahme für das
Mindestalter eines Releases auf eine exakte, verifizierte Paketversion. Führen Sie zwei
Builds aus separaten sauberen Checkouts mit derselben Node-Programmdatei, pnpm-Version
und demselben Ziel durch. Vergleichen Sie die Runtime, Anwendungsarchive und statischen
Assets und testen Sie anschließend die Zulassung der resultierenden Archive gegen die
Ziel-Runtime. Aktive Release-Registrierungen verweisen weiterhin auf ihre ursprünglichen
Digests.

### Remote-Übertragung verfolgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie
`omnitron --json stack progress <project> [stack]` aus. Jeder Remote-Stack-Start weist
der Provisionierung und Auslieferung über seine Nodes hinweg eine Operations-ID zu.
Klappen Sie **Transfer details** auf, um diese ID, den Zeitstempel oder das ausgewählte
Release zu kopieren. Zwei Stacks, die sich einen Host und einen Anwendungsnamen teilen,
haben getrennte Beobachtungen. Der neueste Bericht für jeden Stack, jeden Node und
jede Anwendung wird im Speicher des Controllers vorgehalten. Ein älterer Controller
liefert möglicherweise Berichte ohne Workspace-Identität. Die Console hält diese hinter
einem expliziten Bedienelement zurück. Verwenden Sie **Audit** für aufgezeichnete Starts
und **Releases** für Nachweise darüber, welches Artefakt ein Prozess geladen hat.

## Verknüpfte Quell-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können sich einen benachbarten Omnitron-Checkout teilen. Der
Release-Builder reproduziert dieses relative Layout mit sauberen Klonen gepinnter
Commits. Anwendungs-Tooling kann dieselbe Validierung über den reinen
Node-Einstiegspunkt `@omnitron-dev/omnitron/source-layout` nutzen:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planer lehnt mehrere externe Quell-Stammverzeichnisse, Nicht-Workspace-Ziele und
Layouts ab, die aus dem isolierten Build-Verzeichnis ausbrechen. Das Tooling muss
außerdem prüfen, ob die installierten Links und Paketmanifeste existieren.
Veröffentlichte Abhängigkeiten benötigen kein Layout mit benachbartem Checkout. Ersetzen
Sie diese Validierung nicht durch eine zulässige Anzahl von Links: Das Hinzufügen
eines Framework-Moduls ändert nichts daran, ob ein Layout reproduzierbar ist.

Bei der Verifizierung eines gepatchten Vorgänger-Lockfiles während eines ersten
gescopeten Registry-Übergangs exportiert `@omnitron-dev/omnitron/source-layout`
außerdem `previousPrismLayout(lockfile, selector, digest)` (was einen exakten Selektor
`'@omnitron-dev/prism@<semver>'` und einen 64-stelligen Hex-SHA-256-Digest erfordert,
der mit `patchedDependencies` des Lockfiles und dem `patch_hash` jedes
Prism-Snapshots übereinstimmt). `readReleaseGraph` und `readFrameworkLayout` lehnen
weiterhin alle lokalen `@omnitron-dev/*`-Patches bei Release-Kandidaten ab.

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

Eine Attestierung zeichnet auf, was Probes über ein Release auf einem benannten Stack gemessen haben.
Ein erfolgreicher Build allein belegt noch nicht, dass die bereitgestellte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die release-eigenen Probes auf dem Node des Stacks bereit und führt sie
unter dessen Deployment-Lease aus. Das Projekt liefert seine eigene Probe-Implementierung.
Der Daemon protokolliert die Ergebnisse und die Herkunft der Probe-Quellen.

Um stattdessen ein bereits erfasstes Ergebnis zu übermitteln:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie genau einen Eingabemodus: `--on-node` oder `--from`. Der Daemon prüft die Aktualität
der Attestierung anhand der Deployment-Historie. Ein aufgezeichneter Probe-Fehler bleibt ein
Fehler; das Speichern des Ergebnisses macht daraus kein bestandenes Gate.

## Ein Release zwischen Maschinen übertragen {#move-a-release-between-machines}

Konfigurieren Sie `releaseStore` in der Daemon-Konfiguration und legen Sie die zugehörigen Zugangsdaten
im Vault ab. Die Übertragungsbefehle nutzen den Artifact Store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Ein Pull prüft das empfangene Release, bevor es lokal verfügbar gemacht wird.
`--root <dir>` ändert das lokale Release-Stammverzeichnis. `push --repair` schreibt Objekte neu,
wenn ein Store als beschädigt erkannt wurde; dabei handelt es sich um eine explizite Reparaturoperation.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einziger S3-Bucket kann Builder auf verschiedenen Maschinen bedienen. Verwenden Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Für einen an Loopback gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit seinem lokalen Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zum selben Bucket hinzu. Omnitron verwendet Xec, um für jede Übertragung einen privaten Weiterleitungs-Socket zu öffnen. CLI, Build-Jobs und Console verwenden dieselbe Konfiguration.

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

Das SSH-Dienstkonto benötigt lediglich eine lokale Weiterleitung zur deklarierten numerischen Loopback-Adresse und zum angegebenen Port. Beschränken Sie den Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent-Forwarding, PTYs und Remote-Forwarding deaktiviert. Ein verschlüsselter privater Schlüssel kann in `ssh.passphrase` auf einen Vault-Eintrag verweisen. Prüfen Sie vor dem Aktivieren der Route den SSH-Server-Fingerprint über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Beschränken Sie Schreibberechtigungen auf die Objekte des jeweiligen Projekts und gewähren Sie Lesern nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Build a release**, um das konfigurierte Ziel einzusehen. Diese Prüfung liest lediglich die Konfiguration. Bestätigen Sie die tatsächliche Zustellung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host abrufen und den SHA-256-Wert des Index vergleichen. Eine geschlossene SSH-Route bricht die Übertragung ab. Ein Wiederholen des Vorgangs prüft den S3-Index. Loopback-Endpunkte auf verschiedenen Maschinen sprechen getrennte Dienste an, sofern keine Route konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Format-2-Indizes in einen gemeinsamen Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store unabhängige Schreib-Zugangsdaten für das Präfix jedes Projekts sowie schreibgeschützte Zugangsdaten für dessen Consumer aus. Gewähren Sie Schreibern bedingtes PUT und GET auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein Produktivprofil zuweisen. Ein Leser darf nicht schreiben können, ein Builder darf nicht in das Präfix eines anderen Projekts schreiben können, und ein anonymes GET eines bekannten Index muss fehlschlagen. Vergleichen Sie den tatsächlichen Index-Digest und die Archiv-Bytes nach einem Pull auf jedem beteiligten Host sowie nach einer unterbrochenen Übertragung.

Ein reines OpenSSH-Weiterleitungskonto kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie für dieses Konto Unix-Socket- und Reverse-Forwarding, Agent-Forwarding, X11 und PTY-Zuweisung. Stellen Sie pro Node einen eigenen Schlüssel aus und machen Sie die autorisierten öffentlichen Schlüssel für das Konto lesbar. Bestätigen Sie die effektive Richtlinie über `sshd -T -C` und testen Sie sowohl ein erlaubtes als auch ein abgelehntes Ziel. Bewahren Sie SSH-Zugangsdaten und S3-Zugangsdaten in den jeweiligen Node-Vaults auf.

Prüfen Sie sowohl die Sicherheitswartung des S3-Servers als auch dessen Kompatibilität mit bedingten Schreibvorgängen. Das archivierte MinIO-Community-Image vom September 2025 akzeptiert unter den im Herstellerhinweis dokumentierten Bedingungen gefälschte Schreibvorgänge mit unsigniertem Trailer. Ein isolierter Bucket und ein privates Netzwerk ersetzen keine Verifizierung der Request-Signatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` meldet Prune lediglich, was entfernt würde. Über RPC (`OmnitronRelease.prune`)
und in der Console unter **Releases → Prune** erfordert das Löschen den 64-stelligen hexadezimalen `review`-Digest,
der von der Vorschau zurückgegeben wird (das veraltete `apply: true` wird abgelehnt), und unterstützt
eine projektspezifische Eingrenzung. Ein ausgeführtes Prune schützt Releases, die in den neuesten
Deployment-Einträgen und aktiven Stack-Auswahlen (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` sowie Worker-
oder Consumer-Nachweisen) referenziert sind. Ist diese Historie nicht verfügbar
oder hat ein aufgezeichnetes Release keine Identität, verweigert das reguläre ausgeführte Prune die Löschung. Dieser
Schutz attestiert nicht die aktuelle Prozessidentität; bewahren Sie Wiederherstellungsartefakte
explizit auf und untersuchen Sie Out-of-Band-Deployments vor dem Löschen.

Das Aufbewahren eines Artefakts ist nur ein Teil der Wiederherstellung. Eine frühere Anwendung
muss weiterhin mit dem aktuellen Schema kompatibel sein. Siehe
[Produktionsreife](../deployment/production-readiness.md).

## Integration von Projekt-Tools {#project-tool-integration}

Anwendungsspezifische Probes und Account-Tools gehören in das Anwendungs-Repository.
Omnitron stellt den Node-Transport, die Deployment-Koordination und
die Container-Adressen bereit.

Die Container-Umgebung verwendet `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` und `<PROJECT>_GATEWAY_CONTAINER`. Der Namespace
leitet sich vom registrierten Projektnamen ab, in Großbuchstaben und mit Unterstrichen
statt Satzzeichen. Die Werte verwenden das tatsächliche Container-Präfix des Stacks. Ein Projekt
namens `sample` erhält daher `SAMPLE_PG_CONTAINER`, selbst wenn seine
Container ein benutzerdefiniertes Präfix nutzen.

Durch diesen Vertrag kann eine private Anwendung als Integrationstestumgebung dienen,
ohne dass ihre Identität Teil des Frameworks wird.

Operator-seitige TypeScript-Tools können `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und
`StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations` importieren.
Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus Browser-Bundles heraus und überlassen Sie
dem Daemon die Speicherung der Transport-Zugangsdaten in seinem Vault. Die regulären CLI- und Console-Pipelines
bleiben die Schnittstelle zum Ausführen und Nachverfolgen von Deployments.

### Eine Deployment-Quittung verifizieren {#deployment-target}

Eine Pipeline kann nach dem Bereitstellen eines Builds erfolgreich enden. Um festzustellen, ob sie
auch die vorgesehene Anwendung aktiviert hat, prüfen Sie das gespeicherte Ziel und die
Ausführungsquittung getrennt. Die Hilfsfunktionen in
`@omnitron-dev/omnitron/deployment-target` beantworten drei Fragen.

| Frage | Prüfung |
| --- | --- |
| Ist dies die vorgesehene Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem einzelnen bedingungslosen Xec-Schritt ohne Wiederholungen oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss mit dem Schritt übereinstimmen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Run- und Pipeline-IDs, die erwartete Definitionsrevision, das Ziel sowie den optionalen Review-Digest. Ein parametrisierter Run kann sich nicht qualifizieren. |
| Wurde eine Aktivierung gemeldet? | `deploymentConfirmed` erfordert den Erfolg des Runs und des einzelnen Xec-Schritts, den Exit-Code null sowie eine abschließende JSON-Zeile, die ausschließlich `status: "confirmed"` und das zugehörige `deployment` enthält. |

Wenden Sie `checkedDeploymentCatalog` auf die ersten beiden Ergebnisse der bereichsbezogenen Erkennung an.
Es weist nicht zugehörige Zeilen älterer Controller zurück, die den Scope ignorieren.
Eine gespeicherte Route verleiht keine Berechtigung. Für den aktuellen Prozesszustand folgen Sie
[dem laufenden Release](#understand-what-is-built-and-what-is-running).

## Befehlsreferenz {#command-reference}

| Befehl | Zweck |
| --- | --- |
| `omnitron release build <project>` | Gepinnte Projekt- und Runtime-Commits bauen |
| `omnitron release list` | Controller-Artefakte und aufgezeichnete Deployment-Historie auflisten |
| `omnitron release status <project>` | Stack-Platzierung, Prozesszustand und separate Deployment-Historie beobachten |
| `omnitron release show <id>` | Commits, Gates und Artefakte inspizieren |
| `omnitron release attest <id>` | Probe-Ergebnisse für einen Stack aufzeichnen |
| `omnitron release push <id>` | In den konfigurierten Artifact Store hochladen |
| `omnitron release pull <id>` | Ein gespeichertes Release abrufen und verifizieren |
| `omnitron release prune` | Aufbewahrungsvorschau anzeigen oder Bereinigung anwenden |

Verwenden Sie `--help` bei einem Befehl, um alle verfügbaren Optionen anzuzeigen.

## Vorbereitung ohne Beeinträchtigung des laufenden Releases {#prepare-without-damaging-the-running-release}

Die Remote-Installation einer Anwendung nutzt ein separates Verzeichnis, das durch Paketversion
und Artefakt-Digest identifiziert wird. Eine erneute Installation derselben Paketversion löscht das
aktuell laufende Verzeichnis nicht. Eine fehlgeschlagene Übertragung, Archivvalidierung oder Zielprüfung
lässt bestehende Anwendungsdateien unverändert. Geprüfte Releases installieren bei Ankunft niemals
Pakete. Der explizite Legacy-Pfad für Entwicklungs-Bundles verfügt über eigene
Installations- und Engine-Prüfungen; er ist kein Fallback für ein abgelehntes geprüftes Release.

Die Installationsquittung protokolliert das unveränderte Anwendungs-SDK und die Payload,
Producer- und Consumer-Identitäten, das exakte Ausführungsziel sowie die physische Owner-Bindung.
Die Wiederverwendung der Quittung eines anderen Owners wird selbst dann abgelehnt, wenn die SDK-Bytes
übereinstimmen. Die Vorbereitung wertet kein Anwendungsmodul aus. Ein installierter Eintrag
muss vor der Bootstrap-Introspektion oder Skriptausführung die Quittungsprüfung bestehen;
eine fehlende oder veränderte Quittung kann ihn nicht stillschweigend in eine Entwicklungsanwendung umwandeln.

Für jeden Node müssen alle ausgewählten Artefakte erfolgreich installiert und migriert werden, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird kein Kandidat auf diesem Node aktiviert. Zuvor erfolgreiche Migrationen sind möglicherweise bereits festgeschrieben worden: Dies ist keine Transaktion über Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schemaänderungen und verifizierte Datenbank-Backups.

Die Veröffentlichung bewahrt Definitionen von Anwendungen außerhalb des ausgewählten Deployments, aktualisiert die Release-Pfade des expliziten Host-Upgrade-Vertrags unter Beibehaltung seiner Hooks und schreibt private Boot-Dateien mittels atomarer Dateiersetzung. Ein privater On-Node-Registrierungs-Snapshot unterstützt die Wiederherstellung der vorherigen Konfiguration nach einem Veröffentlichungs- oder Registrierungsfehler. Eine Veröffentlichung mehrerer Dateien kann unterbrochen werden; der Host-Upgrade-Preflight lehnt eine inkonsistente Konfiguration ab. Eine Wiederherstellung der Konfiguration beweist für sich genommen noch nicht, dass laufende Prozesse zurückgerollt wurden; prüfen Sie den Anwendungszustand und das Deployment-Ergebnis.

### Vorausbauen vor dem laufenden Checkout {#published-source}

Angenommen, ein sauberer registrierter Checkout muss auf Revision A bleiben, während sein
veröffentlichter Branch bereits für Revision B bereit ist. Hinterlegen Sie für einen einzelnen `xec update stack-auto`-Vorgang
ein `publishedSource`-Objekt unter `builder` in einer separaten
privaten Richtlinie. Es erwartet genau drei Felder.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständiger SHA von A. Der ausgecheckte Branch, seine lokale Branch-Referenz und HEAD müssen übereinstimmen. |
| `commit` | Vollständiger SHA von B, einem anderen Commit, der von A abstammt. Die lokale Remote-Tracking-Referenz und der vom Remote angekündigte Branch müssen beide auf B zeigen. |
| `remoteSha256` | Kleinbuchstaben-SHA-256 der genehmigten Fetch-URL, ohne abschließenden Zeilenumbruch. Das Remote muss genau eine Fetch-URL und eine identische Push-URL haben. |

Der Aussteller erstellt einen sauberen Snapshot aus der verifizierten Tracking-Referenz und belässt
den registrierten Checkout samt seinen Abhängigkeiten unverändert. Eine Änderung an einer der beiden
Revisionen oder am Remote vor dem Versand blockiert das Update. Verwenden Sie dieselbe
Richtlinie für Prüfung, Vorbereitung, Aktivierung und Abgleich nach einer verlorenen
Antwort. Eine spätere Branch-Änderung kann Ihnen nicht verraten, ob ein versendeter Vorgang
ausgeführt wurde. Prüfen Sie die zugehörige Quittung, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen
Branch zu folgen. Bei einem Backend-Handoff prüfen Sie zusätzlich etwaige
[historische Mount-Quittungen](./backend-handoff.md#historical-mounts).

### Selektive Tests, Issuer-Builds und Offline-Bundles {#selective-tests-and-issuer-builds}

- **Selektive Testvorschau und -ausführung:** Zeigen Sie vor dem Start in der
  Vorschau an, welche Test-Gates ein Build bei einer fixierten Revision
  ausführen würde:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (die Übergabe des zurückgegebenen `--test-scope <digest>` bindet den Build
  exakt an diese Auswahl; beachten Sie, dass flache Klone ohne
  `--test-base`-Historie keine Menge betroffener Komponenten nachweisen können).
  Projekte, die selektive Gates implementieren, stellen
  `scripts/gates.mjs --only=...` bereit. Stacks, die Producer-Artefakte
  importieren, können außerdem `release.requiredProducerGates` in
  `StackReleaseRequirements` erzwingen.
- **Issuer-Builds und Offline-Registry-Bundles:** Delegieren Sie die
  Release-Erstellung mit `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  an einen registrierten Issuer-Knoten (oder prüfen Sie den Build-Plan mit
  `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Für Linux-x64-Issuer-Builds ohne direkten Registry-Zugriff stellen Sie über
  `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` einen
  verifizierten Offline-Mirror bereit.
- **Prüfung von Offline-Web-Subtrees und nativem `sourceStamp`:**
  `inspectReleaseArtifact` verifiziert sowohl `subtree: { directory, manifestSha256, artifactSha256 }`
  für statische Web-Builds als auch `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) für native Artefakte.
- **Übernahme von Vendored SDKs und Rollback-Vorbereitung:** Überführen Sie
  eine saubere Omnitron-Revision mit
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` in
  das Vendoring und übernehmen Sie sie über
  `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Bevor Sie einen Consumer-Stack auf ein neues Registry-SDK-Release umstellen,
  bereiten Sie dessen Rollback-Snapshot mit
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`
  vor und prüfen Sie anschließend das resultierende vorbereitete Token mit
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` und `--check` schließen sich gegenseitig aus, und `--previous`
  erfordert `--registry-artifacts`).

### Unveränderliche Pools für statische Assets {#immutable-static-asset-pools}

Um `ChunkLoadError` zu vermeiden, wenn Benutzer Tabs über Frontend-Deployments
hinweg geöffnet halten, bewahren Sie frühere gehashte Assets im
unveränderlichen Asset-Pool des Hosts unter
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

Jede Anfrage deklariert den Eigentümer `(project, stack, app)` sowie ein
vollständiges Verzeichnis-SHA-256-Manifest. Die Veröffentlichung lehnt
URL-Kollisionen mit abweichenden Bytes ab, speichert ein dauerhaftes
ausstehendes Manifest zur Absturzwiederherstellung und liefert für fehlende
Assets echte `404`-Antworten mit `Cache-Control: no-store` aus (niemals ein
SPA-HTML-Fallback). Serverseitige Deployment-Skripte können
`RemoteDeployer.carryPreviousBuildForward` (eigentümerbezogen),
`immutableAssetsRoot(owner)`, `publishLocalAssets` und `verifyLocalAssets`
(`LocalAssetProof`) aus `@omnitron-dev/omnitron/operations` verwenden.

### Ein Gateway stagen, während die alte Website Traffic bedient {#prepare-gateway}

Fordern Sie bei einem direkten Gateway das Staging während der **ersten**
Files-Auslieferung an. Halten Sie ausgehend von einem gebauten
Controller-Checkout mit geprüfter Anwendungsrichtlinie bei der Vorbereitung an,
um das Ergebnis vor dem Umschalten zu inspizieren.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidaten-Verzeichnisbaum, während die
ursprüngliche Website weiterhin live bleibt. Eine bestehende Vorbereitung
behält ihre ursprünglichen Eingaben bei. Bei der Aktivierung prüft der Übergang
`preserve` die laufende Infrastruktur sowie die geprüften Quell- und Zielbäume.
Eine Rückkehr prüft außerdem die ausgewählte Generation.

Wenn das Release ein bestehendes OpenResty-Modul ändert, müssen beide Peers
`--stage-gateway-lua` unterstützen. Geben Sie es bei der ersten Vorbereitung
zusammen mit `--stage-direct-gateway` an. Im eingehängten Verzeichnisbaum darf
sich nur eine reguläre Datei `lua/<name>.lua` mit Modus `0644` ändern. Das
Verzeichnis muss im selben Gateway-Container schreibgeschützt eingehängt
bleiben.

Während des beibehaltenen Stopps verifiziert der Empfänger die eingehängten
Bytes, testet die Konfiguration und erlaubt nach erfolgreicher Validierung
genau ein Neuladen. Dabei müssen stabile Ersatz-Worker unter demselben
Master-Prozess beobachtet werden. Das Wartungs-Fencing des Gateways nutzt
Redis-Lua-Compare-and-Set auf Deploy- und Notice-Schlüsseln, und sowohl
Host-Upgrades als auch Anwendungs-Rollouts prüfen `/` und `/api/main/health`
(wobei JSON `status: "online"` erforderlich ist und ein SPA-HTML-Fallback
abgelehnt wird) unter derselben Gateway-Generation und demselben Probe-Token.
Der Versand von Anwendungs-Rollouts verwendet
`OmnitronProject.dispatchReviewedRelease` (wobei einmalige
Controller-Versuchszähler gebunden werden, sodass ein unterbrochener Versand
einmal sicher fortgesetzt werden kann, 3 aktuelle gesunde Beobachtungen im
Abstand von mindestens 5 Sekunden verlangt sowie `builder.sdk` und
Worker-Pool-Handles verifiziert); unbeaufsichtigte Linux-Deployments lassen sich
auch über `pnpm exec xec update deploy <policy>` steuern. Falls eine Antwort
ausbleibt oder Worker auseinanderlaufen, behalten Sie beide Builds, den
Stopp-Eintrag und das Empfängerjournal. Bereinigen Sie den Vorgang, bevor Sie
eine weitere Aktion ausführen. Wiederholen Sie das Neuladen nicht.

Wird ein direkter Gateway-Upload vor der Veröffentlichung abgelehnt, beendet
sich die empfangende CLI mit `GATEWAY_UPLOAD_REFUSED` und bewahrt das
Empfängerjournal auf, ohne den Live-Selektor oder laufende Anwendungen zu
verändern. Sowohl der Controller als auch die empfangende CLI können einen
einzelnen rein statischen Wiederholungsversuch prüfen:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Lassen Sie `--stage-direct-gateway` und `--stage-gateway-lua` bei Prüfung und
Wiederholung weg; Xec stellt die ursprünglichen Staging-Eingaben aus dem
Vorbereitungsjournal wieder her. Die Prüfung verifiziert die ursprüngliche
Anfrage, beide installierten Anwendungsbäume auf dem Empfänger, den
Live-Selektor sowie den Ablehnungsnachweis (Protokoll 1 prüft den einzelnen
unberührten abgelehnten Upload hinsichtlich Archivgröße und SHA-256; Protokoll 2
verifiziert das typisierte Ablehnungssiegel). Der Wiederholungsversuch stagt
ausschließlich den statischen Baum, ohne Anwendungen neu zu installieren, den
Selektor umzuschalten oder das Gateway neu zu laden.

Für einen lokalen Arbeitsverzeichnis-Stack mit beibehaltenen Containern finden
Sie unter [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)
Informationen zum Prüfen und Testieren einer lokalen `lua/*.lua`-Änderung
anhand von Git-Commits und live eingehängten Dateien. Nach einem Kaltstart auf
einem deaktivierten lokalen Stack ohne aktiven Infrastruktur-Monitor prüfen Sie
zunächst die beibehaltenen Container mit
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (was
`coldGateway: true` markiert und ein explizites `--review <digest>` erfordert, um
`retainedGatewaySha256` zu protokollieren) und führen dann
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`
aus. Die Bestätigung des kalten Gateways belässt Anwendungen gestoppt
(`savedStart: null`, `launch: "separate-review-required"`) und autorisiert keinen
Start, kein SDK-Update, kein Backup und keine Datenbankmigration.

`omnitron fleet publish-assets` bewahrt unveränderliche öffentliche Assets
separat auf. Wählen Sie eine Knoten-ID oder `--local` und übergeben Sie
`--request` mit dem Eigentümer und den fixierten Quell-Inventaren. Der Beleg
meldet hinzugefügte und wiederverwendete Dateien. So bleiben ältere gehashte
Chunks für Browser über eine Umschaltung hinweg verfügbar.

Das Deployment-Protokoll nutzt versteckte Empfängerbefehle, die unter dem
registrierten Dienstkonto mit privaten `0600`-Archivdeskriptoren
(`O_CREAT|O_EXCL|O_NOFOLLOW`, 512-MiB-Limit) und Deskriptor-Identitätsprüfungen
vor der Veröffentlichung ausgeführt werden: `omnitron fleet verify-published`
verifiziert beide installierten Anwendungsbäume und Eigentümernachweise,
`omnitron fleet probe-static` prüft das Dienstkonto und das private
Lock-Verzeichnis, `omnitron fleet receive-static` streamt und validiert das
Archiv über stdin, `omnitron fleet review-static` inspiziert Ablehnungsnachweise
schreibgeschützt, `omnitron fleet select-static` prüft oder schaltet den
direkten Selektor um, und `omnitron fleet gateway-operation` verarbeitet eine
genehmigte Veröffentlichung. Führen Sie den geprüften Deployment-Workflow aus,
statt diese Worker manuell aufzurufen. Weitere Informationen finden Sie im
[Leitfaden für Host-Upgrades](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md).

Für additive PostgreSQL-Migrationen, die das Staging eines kompatiblen
Rückkehr-Releases mit demselben SDK (`xec recovery-handlers`), die
Verifizierung historischer Registry-Migrationsprogramme
(`reviewRegistryCliRelease`) sowie die Koordination eines registrierten
PostgreSQL-Dateneigentümers (`xec migrate-release`) erfordern, siehe
[Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

### Nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das laufende
Inventar mit der Konfiguration, die ein neu gestarteter Daemon von der
Festplatte laden würde. Fehlende Anwendungen oder veraltete Release-Pfade lassen
den Preflight fehlschlagen, bevor der Daemon gestoppt wird. Die tatsächliche
Node-Programmdatei eines geforkten Daemons wird erfasst und für den
kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts
zu verändern. Systemd-Upgrades bewahren die erfasste Runtime-Bindung der Unit.
Nach der Wiederherstellung müssen die anwendungsspezifischen Health-Checks
bestanden werden.

Neue Knoten ohne Runtime verwenden standardmäßig Node 22.23.4. Bestehende
Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die
Engine-Kompatibilität der Anwendung und verwenden Sie eine explizit abgegrenzte
Runtime- oder Supervisor-Konfiguration, wenn Sie einen Host aktualisieren, auf
dem weitere Software läuft.
