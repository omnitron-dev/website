---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Erstellen Sie Builds aus gepinnten Projekt- und Runtime-Commits, verifizieren Sie Artefakte, attestieren Sie diese auf einem Stack und halten Sie einen Wiederherstellungspfad bereit."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "d229b559ebb09879"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt das Erstellen eines Artefakts von dessen Deployment.
Ein Release erfasst den **Projekt-Commit** und den **Omnitron-Commit**, die zum
Erstellen seiner Anwendungen verwendet wurden. Der Build läuft in sauberen Klonen
und speichert seine Gates, Artefakte und sein Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Geben Sie dem Build-Runner einen separaten Reader. Verifizieren Sie vor dem Erstellen eines Releases, dass die gepinnten Versionen verfügbar sind.

Committen Sie exakte Plattformversionen in Ihrem pnpm-Katalog und dem daraus
resultierenden Registry-Lockfile. Bei einem lokalen Framework-Checkout bereitet
`omnitron sdk init` einen kleinen pnpm-Hook für das Consumer-Repository vor.
Committen Sie diesen Hook und sein aktualisiertes Lockfile. Stoppen Sie
Anwendungen im Arbeitsbaum, bevor Sie deren installierte Abhängigkeiten wechseln.
Vom Consumer-Workspace aus:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl baut die ausgewählten Pakete und verifiziert deren physische Auflösung
über alle Workspace-Importer hinweg. Ein privates Profil unter `.omnitron/dev-sdk`
stellt die lokalen Overrides und den pnpm-Lock für normale Installationen,
Testbefehle und IDEs bereit. Lassen Sie den Befehl laufen, während Sie die
Plattform bearbeiten. Er überwacht Quellcode-Änderungen, wartet auf erfolgreiche
Builds und aktualisiert dann betroffene Online-Anwendungen, deren Watch-Richtlinie
im benannten lokalen Stack aktiviert ist. Ein Vite-Frontend kann die gebauten
Module der ausgewählten Pakete über seinen normalen HMR-Pfad ausliefern. Lassen
Sie `--stack` weg, um das Neuladen der Anwendung selbst zu steuern. Verwenden
Sie `--no-watch`, um das Profil separat zu installieren. Setzen Sie mit
`omnitron sdk dev --stack dev` fort. Die gespeicherte Auswahl bleibt erhalten,
aber der Watcher ist ein Vordergrundprozess: Er stoppt, wenn dieser Befehl
beendet wird.

Beim Ändern der Auswahl werden zunächst die aktuelle Abhängigkeitsinstallation und
die Build-Ausgaben in `OMNITRON_DEV_CACHE` gesichert. Diese
Wiederherstellungskopie ist von Anwendungs-Datenbank-Backups getrennt: Sie
ermöglicht es `sdk recover`, die exakt vorherigen SDK-Bytes ohne erneuten Build
oder eine weitere Abhängigkeitsauflösung wiederherzustellen. Platzieren Sie den
Cache auf einem Entwicklungs-Volume mit ausreichend Speicherplatz für die
gemeldeten gesicherten Bytes. Ein expliziter einmaliger Rebuild oder ein
geprüfter Start sichert ebenfalls eine Wiederherstellungskopie, wenn die Auswahl
bereits aktiv ist. Ein Turbo-Cache-Treffer kann dennoch Dateien im
Ausgabeverzeichnis ersetzen.

Für `node_modules`-Bäume ab `8 MiB` verwenden Dev- und
Registry-Wiederherstellungs-Snapshots das **SDK-Recovery-Image-Format 1** — zwei
private Dateien (`data` als sequenzieller Stream und `index`, der seitenweise
SHA-256-Digests, Datei-Digests, Berechtigungsmodi, Zeitstempel, Verzeichnisse und
Symlinks aufzeichnet). Das Wiederherstellen von Format-1-Snapshots erfordert eine
CLI, die das Image-Format 1 unterstützt (frühere Verzeichnis-Snapshots bleiben
lesbar). `omnitron sdk dev --prepared` liest die Live-Installation und das
Wiederherstellungs-Image nebenläufig, `preflightRuntimeRegistrySdks` prüft den
Git-Status vorab, verifiziert bis zu drei unabhängige SDK-Roots gleichzeitig
(`REGISTRY_PROJECT_CONCURRENCY = 3`) mit erneuten
Cross-Peer-Registrierungslink-Prüfungen bei jedem Abschluss und vor jedem neuen
Slot, teilt deterministische geparste Archiv-Nachweise (`archiveScope`) zwischen
Readern und lässt lange Verzeichnisdurchläufe an Laufgrenzen (`>= 128`
verbleibende Einträge) dynamisch freie Worker-Threads ausleihen, sobald kürzere
Prüfungen abgeschlossen sind.

Ab Omnitron 0.4.13 nennt jede SDK-Fortschrittszeile die nächste Phase und gibt
die Dauer der abgeschlossenen Phase zusammen mit der insgesamt verstrichenen
Zeit an. Die Inventarisierung misst die ausgewählten Dateien. Die Sicherung
kopiert sie und prüft die Kopien. Die Verifizierung prüft die Originaldateien
erneut und speichert den Wiederherstellungsnachweis. Die gemeldete MiB-Anzahl
umfasst Abhängigkeiten und generierte Ausgaben.

Dateilesevorgänge, Eingabeprüfungen, Receipt-Hashing, Archiv-Verifizierung und
unabhängige Kopiervorgänge laufen mit begrenzter Nebenläufigkeit (parallele
Kopien von Geschwisterbäumen über gemeinsame Lanes, abbrechbares
Worker-Thread-Hashing für nichttriviale Bäume sowie ein gemeinsames
Dateideskriptor-Budget während der Verifizierung installierter Framework-Archive).
Fortschrittszeilen melden abgeschlossene reguläre Dateien, symbolische Links und
logische MiB während `retain` höchstens einmal alle 2 Sekunden und einmal bei
`verify` (wobei logische Bytes einschließlich verworfener Cache-Kandidaten und
geklonter Dateien abgedeckt werden, nicht die physische Festplattenbelegung). Der
Nachweis zeichnet Inhalt, Berechtigungsmodi und symbolische Links in
deterministischer Reihenfolge auf. Schlägt das Kopieren fehl, werden alle aktiven
Schreibvorgänge beendet, bevor das private Staging-Verzeichnis entfernt wird. Die
Wiederherstellung lehnt fremde Änderungen oder einen unterbrochenen
Schreibvorgang ab, dessen Eigentümerschaft nicht festgestellt werden kann. Stoppen
Sie Quell-Consumer vor der Wiederherstellung; ein Timeout ist kein Beweis dafür,
dass ein alter Writer gestoppt wurde.

Bestätigen Sie bei einem absichtlich gestoppten Arbeitsbaum-Stack zunächst, dass
beim letzten Stopp die Infrastruktur beibehalten wurde. Holen Sie ein neues
Start-Review für diesen gestoppten Zustand ein und übergeben Sie dessen Digest
anschließend an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
# Or wait for two distinct healthy observations of the same process generations:
omnitron stack start example dev --working-tree --infrastructure preserve --review <digest> --wait-healthy 120
```

Der Watcher baut das SDK und fordert einen Start für diesen Stopp an. Die ersten
bestätigten Anwendungsgenerationen etablieren die SDK-Receipts. Wenn die Antwort
verloren geht, prüfen Sie den gemeldeten Zustand, bevor Sie es erneut versuchen.
Anwendungen, die ihr eigenes HMR verwalten (`watch: false`), werden separat
gemeldet. Fügen Sie `--no-watch` für einen einzelnen geprüften Start hinzu.

`omnitron --json sdk status` meldet den aktiven Ursprung und die Anzahl
verifizierter Importe. Fügen Sie `--explain` für eine Offline-Diagnose hinzu, die
lokale Registry-Metadaten, Checkout-Revision/-Tree, Lockfile/Eingaben, aufgelöste
SDK-Versionen und `previous.identity` vergleicht (wobei ältere macOS-Receipts
als `device-changed-without-uuid` identifiziert werden — neue macOS-Receipts
binden APFS-Volume-UUID + Inode, sodass Remounts verifizierbar bleiben, und
`verifyPreparedRegistryInputs` unterstützt die Migration von älteren
Gerätenummer-Receipts), ohne den Execution Owner zu kontaktieren
(`admission: "not-checked"`).
Fügen Sie `--stack dev` hinzu, um bestehende Receipts gegen die aktuellen
Generationen des Owners zu prüfen, einschließlich Ketten akzeptierter
`local-sync`-Runtime-Updates, die über die während der geprüften lokalen
Runtime-Vorbereitung aufgezeichnete schreibgeschützte `registrySdk`-Baseline
verifiziert werden (die eine verknüpfte `registeredPath`-Grenze auf ihren
physischen `root` auflöst und niemals Installations-Receipts verändert oder eine
SDK-Auswahl/-Wiederherstellung autorisiert).
Um einen einzelnen frischen `preserve`-Start (oder eine auf deklarierte
`staticCheckoutFiles` beschränkte Änderung) auf einem unveränderten akzeptierten
Registry-SDK zu bestätigen, ohne andere Stacks zu berühren, führen Sie
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(oder `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`) aus.
Wenn ein Consumer-Checkout mit einem akzeptierten `scopedReview` zu einem
sauberen Commit voranschreitet, kann `xec update local-auto` außerdem vor der
Vorbereitung und erneut vor der Aktivierung ein unabhängig akzeptiertes
`stack-reattest` auf demselben Owner über
`omnitron --json sdk status --project-dir <root> --stack <stack>` verifizieren.
Consumer-Repository-Revisionen in `sdk reattest` und SDK-Übergängen akzeptieren
vollständige kleingeschriebene Git-Objekt-IDs entweder in **SHA-1 (40 Hex)** oder
**SHA-256 (64 Hex)** passend zu `--show-object-format=storage` — abgekürzte
Hashes und Tags werden abgelehnt, beide Checkouts in einem Übergang oder
statischen Review müssen dasselbe Consumer-Objektformat verwenden, und
Framework-/Runtime-Revisionen (`--omni-commit`, `--reader-commit`, `framework`)
bleiben 40-stelliges SHA-1.
Wenn Sie lokale Peer-Projekte inspizieren, die während
`sdk registry --prepare/--check/--review` eine andere pnpm-Version pinnen, setzen
Sie `OMNITRON_SDK_INSPECTION_PNPM` auf einen absoluten Pfad zu einer ausführbaren
pnpm-Datei. Bei einem **ersten** bereichsbezogenen Registry-Übergang
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` mit
`--prepare` oder `--prepared --start-stopped` und ohne vorheriges
SDK-Start-Receipt) kann der Planer genau einen committeten
`@omnitron-dev/prism@<semver>`-Patch unter `patches/<name>.patch` (regulärer
Git-Blob `<= 1 MiB`, referenziert durch `pnpm-workspace.yaml` und per SHA-256 im
Lockfile gepinnt) für ein Rollback nach strenger In-Memory-Verifizierung exakter
LF-Textersetzungen über bis zu 16 `dist/**/*.js`- / `dist/**/*.d.ts`-Dateien
(`<= 8 MiB` insgesamt) beibehalten; der verifizierte Patch erscheint unter
`plan.before.rollbackPatch` (abgedeckt durch den Review-Digest), während das
Kandidaten-Release auf eine andere `@omnitron-dev/prism`-Version und einen
anderen Framework-Commit **ohne** `@omnitron-dev/*`-Patches wechseln muss. Siehe
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/SDK-REATTEST.md).
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl, der zur Distribution im Projekt-Lockfile passt.

| Projektdistribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit dem eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Archiv-Git-Blobs, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paketmanifest auf `"registry"` oder `"vendored"`, um diese Eingabe für Release-Builds vorzuschreiben. Geben Sie für ein Vendored-Release die vollständige Framework-Revision mit `--omni-commit` und das Quell-Repository für die Reproduktion an. Der Builder prüft die Archive vor der Installation des Projekts. Verwenden Sie `omnitron sdk recover`, falls ein Distributionswechsel unterbrochen wurde.

## Artefakt neu bauen {#rebuilding-an-artifact}

Ein gezielter Build löst dieselben Stack-Namen auf wie der Daemon. Er liest
`omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout und
wendet anschließend Deklarationen aus der Ecosystem-Datei mit Vorrang bei
Namenskollisionen an. Die Artefaktauswahl, Datenbankmigrationsprogramme und
Gateway-Statics verwenden diese aufgelöste Zuordnung. Eine ungültige Stack-Datei
stoppt den Build.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der
Builder klont das gesamte Repository am ausgewählten Commit und liest diese
Konfiguration von ihrem registrierten Pfad. Von dort aus sucht er die
nächstgelegene committete `pnpm-lock.yaml` bis hinauf zum Repository-Root. Das
Verzeichnis dieses Lockfiles ist für die Abhängigkeitsinstallation,
Workspace-Builds und Gates zuständig. Eine verschachtelte Konfiguration kann das
Monorepo-Lockfile gemeinsam nutzen. Das Manifest erfasst seinen relativen Pfad in
`project.directory`.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder
Bootstrap-Anwendung. Während des Packagings löst der Builder dessen öffentlichen
Einstiegspunkt innerhalb des installierten Anwendungsgraphen auf. Eine
Titan-Abhängigkeit, die nur von einem übergeordneten Workspace bereitgestellt
wird, schlägt bei dieser Prüfung fehl, bevor ein Archiv geschrieben wird.

Erstellen Sie Builds aus sauberen Projekt- und Framework-Commits mit den
eingecheckten Lockfiles und deren gepinntem Paketmanager. Projekt-Commits über
Builds, Workspace-Auflösung, Testvorschauen (`previewTests`),
Artefaktinspektion, Wiederherstellungsqualifizierung (`probeCommit`),
Remote-Platzierung und Console-Dialoge hinweg akzeptieren vollständige
kleingeschriebene Git-OIDs entweder in **SHA-1 (40 Hex)** oder **SHA-256 (64 Hex)**
(`isGitOid`, exportiert aus `@omnitron-dev/omnitron/release-reading`), durchgesetzt
mit `--no-replace-objects`, exakter Commit-Gleichheit (sodass ein 40-Hex-SHA-1
keinen 64-Hex-SHA-256-Commit per Präfix matchen kann) und übereinstimmenden
Objektformaten zwischen `projectCommit` und `testBase`; Framework-Commits bleiben
40-stelliges SHA-1. Der Build-Zeitstempel in einem sauberen Framework-Paket ist
die Commit-Zeit; der Release-Datensatz erfasst, wann der Build tatsächlich
gelaufen ist. Ein Quell-Export ohne Git-Metadaten kann `SOURCE_DATE_EPOCH` in
ganzen Unix-Sekunden für den Build-Zeitstempel angeben. Die CI vergleicht die
SHA-256-Werte zweier unabhängig kompilierter und gepackter Archive und
verifiziert, dass eine Änderung von Dateiinhalten oder Ausführungsrechten den
Hash ändert.

Gleiche Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren für
sich genommen weder einen laufenden Prozess noch beweisen sie, dass für macOS
gebaute native Abhängigkeiten unter Linux laufen. Verwenden Sie bei der Prüfung
eines Stacks das Start-Receipt und die Runtime des Ziels.

### Build-Speicherort wählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefakt-Inspektion und das Pruning verwenden dasselbe `OMNITRON_RELEASES_DIR`. Ohne diese Angabe liegen Releases unter `$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie diese Variable sowohl in der Umgebung des Controllers als auch der CLI, um Source-Checkouts, installierte Build-Abhängigkeiten, Logs und Artefakte auf einem dedizierten Datenträger abzulegen.

Erstellen Sie die Verzeichnisse zunächst auf einem eingehängten Build-Datenträger. Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut sein und bereits existieren. Ein nicht verfügbarer Datenträger führt zum Fehlschlag des Vorgangs; Omnitron erstellt keinen Ersatz-Mount-Pfad und weicht nicht auf die Systemfestplatte aus. Temporäre Build-Ausgaben nutzen ein eindeutiges privates Verzeichnis unter dem temporären Stammverzeichnis des Betriebssystems (`TMPDIR` unter macOS/Linux, `TEMP`/`TMP` unter Windows). Jeder Kindprozess erhält dieses private Verzeichnis; bei regulärem Abschluss, Fehler oder Abbruch wird es entfernt. Ein abrupter Abbruch des Build-Prozesses kann temporäre Daten zurücklassen. Halten Sie den Pfad des temporären Stammverzeichnisses kurz, wenn Tests Unix-Sockets anlegen. `--keep-source` behält Source-Checkouts bei, jedoch keine temporären Dateien.

Die Speicherortwahl liegt in der Verantwortung des Hosts. Umgebungsvariablen-Überschreibungen pro Build können diese Pfade nicht ändern. Eine Änderung des Verzeichnisses migriert keinen bestehenden Katalog: Bewahren Sie dessen Artefakte und Registrierungen auf und stimmen Sie jede Verlagerung mit aktiven Builds und Deployments ab. Ein laufender Controller muss dieselbe Einstellung über seine reguläre, geprüfte Aktivierung erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit dem vom Projekt festgelegten Node-Ziel und der festgelegten pnpm-Version. Belassen Sie `verifyDepsBeforeRun: error`. Ein Symlink auf das gesamte `node_modules`-Verzeichnis eines anderen Checkouts übernimmt auch den Workspace-Zustand und die Verknüpfungen jenes Checkouts; übereinstimmende Lockfiles allein machen es noch nicht zur Installation dieses Checkouts. Nutzen Sie stattdessen gemeinsam den [inhaltsadressierbaren Store](https://pnpm.io/symlinked-node-modules-structure) des Paketmanagers. Führen Sie auf einem frischen Checkout die deklarierten Prüfungen des Projekts regulär aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits alle benötigten Pakete enthält. Ein fehlendes Paket stellt eine nicht erfüllte Voraussetzung dar. Belassen Sie das Lockfile, die Archiv-Integritätsprüfungen und die zulässigen Build-Skripte unverändert. Das direkte Ausführen eines zugrunde liegenden Test-Binaries kann bei der Fehlerdiagnose helfen, beweist jedoch nicht, dass der reguläre Einstiegspunkt des Paketmanagers erfolgreich durchlaufen wurde. Native Abhängigkeiten müssen zum gewählten Node, Betriebssystem und zur Architektur passen.

Prüfungen auf einer Arbeitskopie erfassen die während dieses Laufs vorhandenen Dateien. Committen Sie für ein Release den vorgesehenen Quellcode und verwenden Sie den vorhandenen Builder. Dieser erstellt frische Klone, installiert aus dem eingefrorenen Lockfile und zeichnet die deklarierten Gates und Artefakte auf. Geben Sie für gevendorte Framework-Archive deren vollständige Quell-Revision sowie ein lokales Repository an, das diese enthält; der Builder reproduziert und verifiziert deren Bytes. Die Reproduktion führt das vom Framework deklarierte `pnpm run build` einschließlich aller zusätzlichen Generierungs-/Deklarationsschritte aus, wobei Lesezugriffe auf den Turbo-Cache deaktiviert sind. Dabei wird keine unvollständige Aufgabenliste als Ersatz verwendet. Das Ergebnis muss mit dem SHA-512 jedes committeten Archivs übereinstimmen, bevor die Anwendungsinstallation oder Gates ausgeführt werden. Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler aus dem Workspace-Lockfile auf. Halten Sie für ein historisches SDK die von jener Revision benötigten Build-Tools im `PATH` des isolierten Builders bereit. Wenn dessen Build-Skripte `npx` aufrufen, binden Sie die mit der festgelegten Node.js-Distribution mitgelieferte npm-CLI ein. Führen Sie den deklarierten Build des Pakets im selben Image, mit demselben `PATH` und derselben Netzwerkrichtlinie aus, bevor Sie das vollständige Release qualifizieren. Der Nachweis für den vollständigen Build identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungs-Registrierungen und Ausgaben aus der Registry eines laufenden Controllers fern. Erstellen Sie ein frisches Verzeichnis für den Versuch, lassen Sie dessen Daemon gestoppt und verwenden Sie dasselbe Verzeichnis für beide Befehle:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält; dieses kann in einem Monorepo verschachtelt sein. Deklarieren Sie Gates über `omnitron.release.gates` in der `package.json` des Workspaces oder über dessen vorhandene `scripts/gates.mjs` (die ein regulärer Git-Blob im festgelegten Commit sein muss), niemals über beides. Das optionale `omnitron.release.gateTimeoutMinutes` ordnet deklarierten `omnitron.release.gates`-Namen Fristen in ganzen Minuten zu (`1..1440`, Standard `120` Minuten, erfasst in jedem `GateOutcome.timeoutMs`). Der Builder verifiziert nach der Installation und vor **jedem** Gate-Skript die `package.json`-Gate-Namen, Timeouts, `omnitronEsbuildRecovery`-Git-Eingaben und Skript-Rümpfe — sowie Vorhandensein und Typ von `scripts/gates.mjs` — gegen den festgelegten Git-Commit, sodass Lifecycle-Hooks die Gate-Richtlinie nach dem Checkout nicht verändern können. Fehlt beides, verzeichnet das Manifest `not-run`; ein Artefakt ist kein Beleg dafür, dass Tests bestanden wurden. `OMNITRON_HOME` isoliert den Controller-Zustand, nicht jedoch Testdatenbanken, Anwendungsports oder externe Dienste. Konfigurieren Sie diese separat für die Prüfungen des Projekts.

### Semantik der Paketmanager-Auflösung beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüftes Release bewahrt den Produktions-Abhängigkeitsgraphen, der aus dessen
eingefrorenem Lockfile installiert wurde. Die Build-Wiederverwendung hasht die
wirksamen pnpm-Override-Regeln, deren Reihenfolge sowie die Inhalte lokaler
Override-Archive. Versionsqualifizierte Dateien, Aliase, elternspezifische Selektoren
und Entfernungen von Abhängigkeiten fließen daher in dieselbe Build-Identität ein,
ohne in die Regeln eines anderen Paketmanagers konvertiert zu werden.
Eine Änderung der Archiv-Bytes unter demselben Pfad macht die Wiederverwendung
ungültig; ein identischer Checkout unter einem anderen temporären Pfad hingegen nicht.
Lokale Override-Archive müssen innerhalb des ausgewählten Workspace verbleiben und
ihre verifizierten Bytes beibehalten.

Ein per npm installierbares Source-Bundle ist ein anderes Ausgabeformat. Dessen
unterstützte Override-Formen sind enger gefasst. Insbesondere zielt `parent>child`
bei pnpm auf eine direkte Unterabhängigkeit (Immediate Child), während ein
verschachteltes npm-Override auch tiefere Nachfahren betrifft. Omnitron lehnt eine
nicht unterstützte Konvertierung ab, statt deren Wirkung auszuweiten.
Versionsqualifizierte lokale Archive erfordern zudem den Pfad für geprüfte Releases:

```bash
omnitron release build <project>
```

Dies paketiert den verifizierten installierten Graphen für das ausgewählte Ziel.
Quell-, Lockfile-, Archiv- oder Runtime-Zulassungsprüfungen werden dadurch nicht
gelockert. Siehe die native
[pnpm-Override-Semantik](https://pnpm.io/settings/dependency-resolution#overrides)
und die [npm-Bundle-Override-Semantik](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten trennen {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden zu öffentlicher Build-Provenienz in der CLI, in Console
und in exportierten Manifesten. Verwenden Sie für die Authentifizierung einen
Git-Credential-Helper oder einen SSH-Agenten. Release-Builds weisen Remote-URLs,
die HTTP-Benutzerinformationen, Passwörter, Query-Parameter oder Fragmente enthalten,
ab, bevor sie geklont oder diese Adressen aufgezeichnet werden. Reguläre
SSH-Benutzernamen und lokale Repository-Pfade bleiben weiterhin unterstützt.

Ein vorhandenes unsicheres oder fehlerhaft formatiertes Manifest wird mit einem
sicheren Ablehnungsgrund als **ungültiges Manifest** (**invalid manifest**) gemeldet;
es wird nicht als unvollständiger Build dargestellt. Der Katalog hält dessen
Roh-Metadaten zurück, einschließlich eingebetteter Producer-Manifeste. Die Zulassung
prüft dieselben Identitäten, ohne deren fixierte Bytes zu verändern. Stellen Sie ein
verifiziertes Originalmanifest wieder her oder erstellen Sie ein neues Release mit
einem Remote ohne Zugangsdaten; das Bearbeiten eines ausgewählten Manifests macht
dessen Digest ungültig.

### Unabhängige Projektvorgänge {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder über **Releases → Build** in Console einreichen. Beide übermitteln an denselben Netron-Dienst. Die zurückgegebene Job-ID identifiziert den Vorgang clientübergreifend. Wenn der Client geschlossen wird, bleibt der Job unter der Aufsicht des Controllers.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Tools, Build-Slots und Publikationsunterstützung zu prüfen. Der Build-Dialog in Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit nur einem exklusiven Builder. Verschiedene Projekte können gleichzeitig bauen. Eine doppelte Einreichung wird unter Angabe der bestehenden Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Der Controller startet standardmäßig bis zu zwei Builds oder einen auf einem Einzel-CPU-Builder. Konfigurieren Sie `releaseBuildConcurrency` in der Instanzkonfiguration passend zur Kapazität von CPU, Arbeitsspeicher, Festplatte und Testdiensten. Weitere Projekte warten in der Reihenfolge ihrer Einreichung. Das Abbrechen eines eingereihten Jobs entfernt diesen vor der Installation oder Ausführung. Jeder laufende Job verfügt über ein eigenes Quellverzeichnis, eigene Logs, eigene Prozessgruppen und ein eigenes Abbruchsignal.

Eingereihte und laufende Jobs erscheinen in der Ansicht **Releases** des Projekts. Der globale Workspace zeigt aktive Jobs projektübergreifend an. Operatoren können einen Job abbrechen. Betrachter können dessen Fortschritt einsehen. Umgebungs-Overrides erfordern Administratorzugriff. Der Jobverlauf speichert Umgebungsnamen und lässt deren Werte aus. Nach einem Neustart des Controllers stellt ein finales Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Inspektion bereit. Reichen Sie für einen erneuten Versuch einen neuen Job ein.

#### Ein qualifiziertes Release deployen {#deploy-a-qualified-release}

Erstellen Sie den Build auf einer Maschine, die dem Ausführungsziel entspricht, einschließlich Node-Executable, ABI und libc. Der Vordergrund-Einstiegspunkt `release build` unterstützt isolierte CI-Builder ohne laufenden Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Writer adressieren jede Payload per SHA-256 und schreiben einen Index im Format 2 mittels bedingtem S3-PUT. Gleichzeitige Publisher mit unterschiedlichen Builds unter derselben ID können die siegreiche Payload nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Reader verifizieren jede Payload und das Manifest, bevor sie das Release installieren.

Aktualisieren Sie die Controller, die in einen gemeinsam genutzten Store veröffentlichen oder daraus abrufen, bevor Sie Schreibvorgänge im Format 2 aktivieren. Aktuelle Reader akzeptieren auch Format 1. Ein unveränderter Legacy-Index bleibt im Format 1. Eine Aktualisierung seines Inhalts oder das Ausführen einer Reparatur veröffentlicht einen verifizierten Format-2-Snapshot. Bereits installierte Anwendungen verwenden ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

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

**Releases → Build a release** bietet **Publish verified build to shared store** an, wenn der Controller ein konfiguriertes Ziel meldet. Beide Clients reichen denselben Job ein. Die Veröffentlichung beginnt, nachdem alle Gates bestanden wurden und die angeforderten Artefakte erstellt sind. Der abschließende Beleg enthält den Index-SHA-256. Falls ein Controller die Antwort verliert, inspizieren Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Vordergrund-Build ausführen und sein geprüftes Verzeichnis mit `release push` von einer konfigurierten Maschine aus veröffentlichen.

**Releases → Deploy** und der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die anfängliche Prüfung ist schreibgeschützt. **Fetch and verify** überträgt ein fehlendes Release in den Controller-Katalog und wiederholt die Zielzulassung. Die Vorbereitung stellt zudem die installierten Archive für einen lokalen Stack bereit (Staging). Operatoren auf verschiedenen Stacks, die dasselbe fehlende Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt zur Untersuchung erhalten. Ein explizites `stack start --release` kann selbst aus dem konfigurierten Store abrufen. Die automatische Wiederaufnahme verwendet die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und Console sich ändernde Node- und Anwendungsbeobachtungen für das ausgewählte Projekt, den Stack und das Release an. Der Dialog kann den Stack öffnen, während die Ausführung weiterläuft. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließt den Start noch nicht ab. Prüfen Sie nach dem Deployment die Startbelege und die Anwendungsbereitschaft. Ein Rollback verwendet das vorherige verifizierte Release über dieselben Zulassungs- und Startvorgänge. Prüfen Sie die Datenbankkompatibilität und bewahren Sie einen stackspezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten verändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Nodes deployen Projekte unabhängig voneinander. Unveränderliche Deployments warten bis zu fünf Minuten auf einen identifizierten Writer auf einem gemeinsam genutzten Node. Legen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration auf einen Wert von 0 bis 1800 fest. Null meldet Konflikte (Contention) sofort. `stack progress` und die Deployment-Ansicht in Console zeigen den belegten Node sowie den Stack, der ihn hält. Andere erworbene Nodes werden während des Wartens freigegeben. Vor der ersten Änderung nach einem Konflikt erfolgt eine neue Zulassungsprüfung. Ein unaufgelöster Remote-Befehl erfordert eine Inspektion. Alle Ziel-Nodes müssen erreichbar sein, um deren Leases für ein unveränderliches Deployment zu erwerben.

Das Control-Plane-Design beschreibt die Eigentumsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Audit und Design für projektübergreifende Deployments](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrations-Provenienz inspizieren {#inspect-migration-provenance}

Ein Anwendungsartefakt speichert sein zugehöriges Git-Paket in
`artifacts[].packageSource`. Die Zuordnung `migrations` identifiziert verfolgte
Migrationsdateien; `migrationPrograms` identifiziert die explizit deklarierten
Einstiegsmodule, einschließlich Registries, deren Dateinamen `migrations` nicht
enthalten.

Jeder deklarierte Eintrag erfasst den Quellpfad, Git-Blob und SHA-256 sowie den
kompilierten Pfad und SHA-256 aus der tatsächlich gepackten Closure. Der Builder
verwendet dieselbe Datenbank-Zugehörigkeit und dieselben Stack-Overrides wie das
Deployment. Mit `--for <stack>` zeichnet er die Deklarationen dieses Stacks auf.
Ohne ausgewählten Stack kombiniert er die konfigurierten Stacks und lehnt
widersprüchliche Bindings ab. Er verifiziert physische Dateien und committete
Quell-Bytes, ohne Anwendungs- oder Migrationscode auszuwerten.

Die Programm-Provenienz beweist weder, welche Migrationen in einer Datenbank
ausgeführt wurden, noch inventarisiert sie jede importierte Quelldatei. Eine
Registry kann sich beim Hinzufügen einer Migration ändern; ihr Fingerabdruck ist
von der unveränderlichen Migrationsdatei-Zuordnung getrennt. Der gemeinsame
Kysera-Runner bleibt dafür verantwortlich, die Inhalte angewandter Migrationen mit
der Datenbankhistorie abzugleichen. Importierte Anwendungen behalten die
Aufzeichnungen des Producers bei. Fehlende Aufzeichnungen in einem älteren
Artefakt bedeuten **unbekannt** (**unknown**), und eine leere
Migrationsdatei-Zuordnung beweist nicht die Abwesenheit von Migrationsprogrammen.

### Ein Archiv inspizieren, ohne es auszuführen {#inspect-an-archive-without-running-it}

Verwenden Sie den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/release-archive`,
wenn Tooling kompilierte Module, native Binärdateien oder statische Assets offline
inspizieren muss:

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
vom inspizierten Store. Das Ergebnis enthält das Consumer-Artefakt, dessen
ursprünglichen Producer und das Ziel, die verifizierte Closure sowie Größe und
SHA-256 jeder angeforderten Datei. Der Standard-Store kann mit `releasesRoot`
überschrieben werden.

Die Inspektion nutzt das Laden von Releases, die begrenzte Extraktion und die
vollständige Closure-Verifizierung wieder. Sie akzeptiert ein Ziel, das sich von
der Inspektionsmaschine unterscheidet, und importiert niemals Anwendungscode,
startet keinen Owner und zeichnet keine Installation auf. Angeforderte Dateien
müssen physische reguläre Archiveinträge sein. Das Hashing erfolgt gestreamt;
`includeContents` aktiviert optional Inhalte bis höchstens 4 MiB pro Datei und
16 MiB pro Anfrage. Zusätzlich zum Start-Einstiegspunkt können bis zu 64 Dateien
angefordert werden. Private temporäre Arbeitskopien werden sowohl bei Erfolg als
auch bei Fehlschlag entfernt. Die bestehenden Ressourcenlimits des
Full-Tree-Verifiers gelten weiterhin.

Dies belegt die Integrität gegenüber dem vertrauenswürdigen Manifest, nicht jedoch
eine Deployment-Berechtigung, bestandene Release-Gates, das Anwendungsverhalten oder
die Migrationssicherheit. Ein Legacy-Archiv ohne aufgezeichneten kompilierten
Starteintrag, Closure oder Ziel wird abgelehnt. Der gemeinsame Loader verifiziert
alle Archive im ausgewählten Release, sodass ein fehlendes oder beschädigtes
Geschwister-Artefakt ebenfalls zur Ablehnung der Inspektion führt.

### Ausführungsziel abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält den kompilierten Code, die Produktionsabhängigkeiten,
installierte optionale Pakete und aufgelöste Peer-Dependencies. Erstellen Sie es mit dem
Zielbetriebssystem, der Zielarchitektur, der Node-Binärdatei und der libc.
`omnitron release show <release>` und **Releases → Built with** zeigen das Ziel an.
Ältere Manifeste zeigen *Target not recorded* an. Die JSON-Ausgabe enthält außerdem den
Digest der ausführbaren Node-Datei.

Die Anwendung besitzt ihr vollständiges SDK und ihren eigenen Bootstrap-Adapter. Lokale und
Remote-Installationen bewahren denselben archivierten Abhängigkeitsgraphen: Paket-Bytes,
Peer-Dependencies, optionale Abhängigkeiten und Modulidentitäten bleiben genau diejenigen, die
durch den Build zugelassen wurden. Ein unabhängig aktualisierter Owner stellt die
Prozessüberwachung und die exakte ausführbare Node-Datei bereit; er ersetzt nicht die Titan-
oder Omnitron-Pakete der Anwendung. Der Commit des Anwendungs-SDK und der Owner-Commit sind
getrennte Identitäten und können voneinander abweichen.

Beide Pfade verwenden dieselbe begrenzte Archiventpackung und Abschlussprüfung
(Closure-Verifizierung). Vor der Ausführung prüfen sie den Archiv-Digest und die Größe, den
kompilierten Starteinstiegspunkt, den privaten Paketgraphen, die vollständige Payload, das
Ziel und die zulässigen Node-Optionen. Die geprüfte Auslieferung läuft offline ab, ohne
Abhängigkeiten zu installieren oder den Graphen neu zu binden. Bei einer Abweichung wird der
Vorgang unter Angabe der Ursache abgelehnt; erstellen Sie das Artefakt für das erforderliche
Ziel neu oder korrigieren Sie die deklarierte Eingabe, anstatt ein installiertes Archiv zu
verändern.

Die Remote-Zulassung und die geprüfte Auslieferung verwenden dieselbe authentifizierte native
Owner-Probe. Sie prüft den registrierten Supervisor, den laufenden Prozess, die versiegelte
Runtime und das private residente Ausführungsprotokoll 1 von Netron. Die Probe ermittelt das
Ziel direkt mit der tatsächlichen ausführbaren Node-Datei des Owners, unabhängig vom
Controller und der SSH-Login-Shell. Bei der Zulassung werden Plattform, Architektur,
Node-Version, natives ABI, SHA-256 der ausführbaren Datei und libc mit dem Producer jedes
Artefakts verglichen. Ein übereinstimmender Framework-Commit kann diesen Nachweis nicht
ersetzen; unterschiedliche Framework-Commits sind zulässig.

Das empfangende Backend stellt den Extraktor aus seiner attestierten Runtime bereit; der Owner
stellt das Execution-Binding bereit. Owner-ID, PID und Controller-Epoche werden vor der
Auslieferung, Registrierung und dem Start geprüft. Ein unbekanntes Protokoll, ein gekoppelter
Daemon oder eine geänderte Berechtigung (Grant) lehnt den Vorgang ab. Diese Prüfungen wahren
die bestehenden Anforderungen an Rollen- und Empfänger-Fencing; sie stellen keine
knotenübergreifende Transaktion dar. Ein älterer Owner kann das eigene kompatible SDK seiner
Anwendung ausführen, ohne neuere Launch-Receipt-Funktionen beanspruchen zu müssen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit dem im Archiv
hinterlegten Wert übereinstimmen. Zusätzliche Modulpfade, Loader und Preloads können nicht
attestiert werden. Die Release-Bootstrap-Verifizierung untersucht Git-Trees in begrenzten
Batches, die Verifizierung eingefrorener Anwendungen berechnet `treeSha256` in einem einzigen
Durchlauf (und klassische Starts überspringen die redundante Vorab-Introspektionsprüfung),
und nach dem Start verifiziert der Owner den Anwendungseinstiegspunkt, die Runtime sowie den
installierten Dateibaum. Das Launch-Receipt ermöglicht es CLI und Console, zwischen der
Auslieferungshistorie und dem Release zu unterscheiden, das tatsächlich in einem Prozess läuft.

### Remote-Start nach einer verlorenen Antwort auswerten {#remote-start-evidence}

Eine unterbrochene Verbindung lässt zwei getrennte Fragen offen: Hat der empfangende Node die
Anwendung gestartet? Und kann der Controller bestätigen, welches Release ausgeführt wird?
Prüfen Sie das Launch-Receipt des Empfängers, die Anzahl der aktiven Anwendungen und den
Anwendungszustand (Health), bevor Sie einen Start wiederholen.

Der Controller kann die bereichsbezogene Diagnose des Empfängers auslesen, nachdem eine
SSH-Antwort verloren gegangen ist. Dabei wird zwischen einem ausstehenden Ergebnis, einer
Zeitüberschreitung (Timeout), einer verlorenen Daemon-Verbindung und einer geänderten
Konfiguration unterschieden. Ein Teilstart kann die Anzahl der aktiven Anwendungen enthalten.
Die unverarbeitete CLI-Ausgabe verbleibt auf dem empfangenden Node.

Die Bereitstellung (Provisioning) kann bis zu zwei Minuten warten, wenn die einzigen noch nicht
abgeschlossenen Prüfungen die ersten Docker-Health-Probes sind. Sie prüft vor der
Anwendungsinstallation dieselben Container-Identitäten und das vollständige
Provisioning-Ergebnis.

### Lokalen Stack pinnen {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout vorhalten. Sein
ausgewähltes Release identifiziert das Archiv und das Manifest, die für zukünftige Starts
verwendet werden. Die Konfiguration des registrierten Projekts liefert weiterhin die
Arbeitsverzeichnisse, die Umgebung, die Speicherorte für Daten und die Infrastruktur. Ein
Stack, für den noch nie ein Release ausgewählt wurde, startet weiterhin aus seinem Arbeitsbaum
(Working Tree).

Bei der Zulassung werden die Quelleingaben der Konfiguration mit dem Release-Commit
verglichen. Relative Importe dürfen auf benachbarte Konfigurationen oder gemeinsam genutzte
Dateien an beliebiger Stelle im selben Repository verweisen; diese Dateien sowie ausgelieferte
Konfigurationsverzeichnisse fließen in die Prüfung ein. Sowohl ein verwendeter symbolischer Link
als auch sein aufgelöstes Ziel werden berücksichtigt: Eine alleinige Änderung des Links kann
nicht stillschweigend eine andere Konfiguration mit aktuell identischen Bytes auswählen. Jeder
verwendete Link muss getrackt sein, einschließlich Links in Verzeichnispfaden; sein
aufgelöstes Ziel muss innerhalb desselben Repositories bleiben und darf keine ignorierte
Quelleingabe sein. Dieselben Regeln gelten für Links, die von ausgelieferten
Konfigurationsdateien verwendet werden. Nicht getrackte oder aus dem Repository ausbrechende
Links, ignorierte Ziele, importierter Code außerhalb des Repositories sowie Quellcode
innerhalb eines Git-Submoduls ohne eigenes verifiziertes Binding führen zur Ablehnung der
Zulassung.

Ein Fehler bei der Eingabeinventarisierung bricht die Vorbereitung ab; die Menge der geprüften
Dateien wird dadurch nicht stillschweigend verkleinert. Reguläre ignorierte Laufzeitdateien –
etwa maschinenlokale Secrets, die explizit von der Konfiguration gelesen werden – bleiben
Laufzeiteingaben, deren Bytes nicht gegen den Release-Commit verifiziert werden. Diese Ausnahme
macht weder ignorierten importierten Code noch das ignorierte Ziel eines verwendeten Symlinks
zulässig. Ein Source-Receipt attestiert nicht jede externe Datei oder jeden externen Dienst,
den vertrauenswürdiger Konfigurationscode lesen kann.

1. Erstellen Sie das Projekt-Release für das lokale Ausführungsziel. Jede Anwendung benötigt
   einen paketierten Einstiegspunkt und einen vollständigen Produktionsabhängigkeitsgraphen.
   Bootstrap-Apps müssen ihren eigenen kompatiblen Titan- und Omnitron-Adapter auflösen.
   Standardmäßig ist der paketierte Bootstrap `dist/bootstrap.js`. Setzen Sie `releaseEntry`
   der App, um eine andere kompilierte JavaScript-Datei innerhalb ihres Pakets auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>` aus.
   Die Vorbereitung verifiziert die Archive und stellt sie in einem privaten Verzeichnis bereit.
   Dies kann geschehen, während der Stack Datenverkehr verarbeitet. Eine erfolgreiche
   Vorbereitung kann `prepared: true`, `ok: false`, `state: "requires-stop"` melden. Die Dateien
   sind bereit, aber aktive Anwendungen nutzen noch den vorherigen Code. Bei einem lokalen
   Stack mit eigenständigem Owner bedeutet `declarations: "refresh-required"`, dass der
   Controller Deklarationen von genau diesem Kandidaten benötigt, bevor er die Erhaltung
   prüfen kann. Ein Administrator führt `omnitron topology refresh <project> <stack>
   --release <release>` aus, während das aktuelle Deployment läuft. Prüfen Sie etwaige
   Erfassungsfehler pro Anwendung. Prüfen Sie die Zulassung erneut und führen Sie
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` aus,
   um die tatsächlichen Ressourcen zu überprüfen, bevor Sie den Stopp planen. Eine
   Platzierung, die einen Stopp erfordert, meldet diesen Status weiterhin.
3. Notieren Sie die aktuelle Auswahl aus `omnitron --json stack status <project> <stack>` und
   stimmen Sie ein Wartungsfenster für die Anwendung ab. Um Datenbanken und andere
   Stack-Container weiterlaufen zu lassen, prüfen Sie
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie
   anschließend denselben Modus mit `--review <digest>` aus. Dadurch werden die Anwendungen
   gestoppt, die automatische Wiederaufnahme deaktiviert und die Infrastruktur-Eigentümerschaft
   sowie das ausgewählte Release beibehalten. Bestätigen Sie jedes Stop-Receipt, bevor Sie
   fortfahren. Lassen Sie `--keep-infrastructure` nur dann weg, wenn der geprüfte Plan das
   Entfernen von Containern vorsieht. Halten Sie das vorherige Release oder den Working Tree
   für eine Wiederherstellung verfügbar.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus. Überprüfen Sie
   die Betriebsbereitschaft der Anwendungen und die quellenspezifischen Health-Checks. Ein
   anschließender einfacher Start – einschließlich der Controller-Wiederherstellung – wählt
   dasselbe Manifest aus. Bei Projekt-Reloads bleibt der physische Release-Eintrag erhalten.

Der Controller speichert die ausgewählte ID und den Manifest-SHA-256 in SQLite. Der Owner hält
die Anwendungen gefenced, während sich ihre Definitionen ändern. Verliert der Owner während
der Umschaltung eine Bestätigung, prüfen Sie den Stack, bevor Sie einen expliziten Start
auslösen, um den Vorgang abzuschließen. Veränderte oder fehlende Release-Inhalte blockieren
den Start.

Bevor Sie die Absturzwiederherstellung (Crash Recovery) des Controllers testen, prüfen Sie, ob
`execution.recovery.status` für die neue Generation auf `ready` steht. Das Stoppen oder
Starten einer Anwendung macht das vorherige Zertifikat ungültig. Ein Absturz vor dem nächsten
Zertifikat führt dazu, dass der residente Owner seine Anwendungen weiter bedient und der
Supervisor auf den Abgleich (Reconciliation) wartet. Siehe [Wiederherstellung nach einem
Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Für ein Rollback stellen Sie sicher, dass die betroffenen Anwendungen gestoppt sind, und führen
denselben Startbefehl mit der vorherigen Release-ID aus. War die ursprüngliche Quelle der
Working Tree, verwenden Sie `omnitron stack start <project> <stack> --working-tree`. Diese
Wahl wirkt sich auf spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge und
Ereignisse, die während der Ausfallzeit eingetroffen sind, erfordern einen eigenen
Kompatibilitäts- und Wiederherstellungsplan. Ein Code-Rollback stellt diese Daten nicht wieder
her.

Ein lokaler Pin erfordert einen verbundenen eigenständigen Execution-Owner unter macOS oder
Linux sowie den zur Build-Zeit aufgezeichneten Digest der ausführbaren Node-Datei. Eine
Allokation, die einem anderen Controller gehört, bezieht ihr Release von diesem Controller. Ein
lokales Gateway, das ein veränderliches statisches Verzeichnis aus dem Working Tree
ausliefert, kann diese Release-Auswahl nicht verwenden. Eine Anwendung, die auf ein Skript
oder einen Symlink außerhalb des Archivs angewiesen ist, muss diese Abhängigkeit paketieren,
bevor sie gepinnt werden kann.

### Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, denselben geprüften Stopp und denselben expliziten
Start, wenn ein lokaler Stack Anwendungen hinzufügt oder entfernt. Ein nicht gepinnter
Entwicklungs-Stack verwendet denselben Owner-Vertrag mit seiner registrierten Konfiguration.
Der Owner muss `stoppedStackReconciliation@1` ankündigen. Der CLI-Befehl `stack prepare-release`
und die Release-Zulassung in der Console zeigen an, welche beibehaltenen Registrierungen
stillgelegt werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das
ausgewählte Release ändert.

1. Bewahren Sie die vorherige Konfiguration, das vorherige Release und den
   Datenwiederherstellungsplan auf. Bereiten Sie die neue Konfiguration und das neue Release vor,
   einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der
   Skript-Hash eines gemeinsam genutzten Workers allein pinnt nicht das SDK, das er importiert.
2. Prüfen und vollziehen Sie einen Stopp des **gesamten alten Stacks**. Sein beibehaltener
   Bestand umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden.
   Verwenden Sie `--keep-infrastructure`, wenn seine Datenbanken und anderen Container
   erhalten bleiben müssen.
3. Starten Sie das neue Release explizit. Der Owner verifiziert die exakt gestoppten
   Generationen, verwirft veraltete Source-Watches, aktualisiert beibehaltene Definitionen und
   legt Registrierungen außerhalb des Zielgraphen still. Anschließend lässt er den normalen
   Start in Abhängigkeitsreihenfolge zu. Protokolle, Artefakte und Infrastruktur bleiben
   erhalten.
4. Überprüfen Sie das beobachtete Release und den Zustand (Health) jeder Anwendung. Prüfen Sie
   nach einer Controller-Unterbrechung den tatsächlichen Zustand des Owners und wiederholen
   Sie den ausgewählten Start explizit. Eine Kaltwiederherstellung (Cold Recovery) liest
   dieselbe SQLite-Auswahl. Bootvorgänge und automatische Wiederaufnahmen entfernen
   beibehaltene Anwendungen niemals eigenständig.

Für ein Rollback stoppen Sie den aktuellen Stack, stellen die vorherige Konfiguration wieder her
und wählen explizit dessen vorheriges Release aus. Zuvor stillgelegte Registrierungen werden
aus diesen ursprünglichen versiegelten Artefakten neu erstellt. Ein veralteter Plan, ein
unbestätigtes Prozessende, ein unabgeschlossener Vorgang oder ein fehlgeschlagener dauerhafter
Schreibvorgang blockiert den Übergang; er wird nicht als erfolgreiches Entfernen gewertet.

Für reversible Erweiterungen um eine einzelne Anwendung auf einem Empfänger, der
`stoppedStackReconciliation` ankündigt, akzeptieren `omnitron stack check-release` und
`omnitron stack start` die Optionen `--infrastructure preserve --add-application <name>` (für
eine unabhängige App ohne Startabhängigkeiten oder Migrationen) sowie
`--return-expansion <digest>` (mit `--deployment-review`) für eine saubere Rückkehr.

Ein separater Entwicklungs-Stack kann dann HMR bereitstellen, während ein Stack für gemeinsam
genutzte Dienste (Shared Services) seinen versiegelten Producer-Graphen behält. Das Aufteilen
eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller
Anwendungen, die zu diesem alten Stack gehören. Dies bietet weder ein dauerhaftes öffentliches
Stoppen oder eine Quellenauswahl pro Anwendung noch macht es den Wechsel eines gesamten Stacks
ohne Überprüfung der betroffenen gemeinsam genutzten Dienste sicher.

### Entwicklungsmodus und ein ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Working Tree oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht automatisch, dass der ausgeführte Code aus diesem Checkout stammt. Prüfen Sie die beobachtete Release-Identität und den Entry-Point jeder Anwendung. Ein paketierter statischer Webserver führt kein Vite aus und bietet kein HMR; Änderungen am Checkout können diesen Server nicht aktualisieren.

Die aktuelle persistente Auswahl gilt für den **gesamten Stack**. `stack start --working-tree` ändert spätere Starts für alle zugehörigen Anwendungen und erfordert einen geprüften Stopp dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften anwendungsbezogenen Wechsel zwischen Working-Tree- und Release-Code. Ersetzen Sie keine installierte Payload und definieren Sie keinen Owner-Eintrag privat neu, um einen solchen Wechsel zu simulieren: Das umgeht die Auswahl und kann bei einer Wiederherstellung verloren gehen.

Ein zuverlässiger anwendungsbezogener Übergang erfordert dieselbe persistierte Quellauswahl beim Start, beim erneuten Einlesen und in der Diagnose sowie einen Owner-Übergang, der auf die ausgewählten Anwendungen beschränkt ist. Er muss andere Prozessidentitäten bewahren, eine Unterbrechung des Controllers überstehen und die vorherige Quelle für ein Rollback beibehalten. Solange dieser Vertrag nicht implementiert und qualifiziert ist, darf ein Stack, der gemeinsam genutzte wissenschaftliche oder produktive Services enthält, nicht als Frontend-Fix in den Entwicklungsmodus umgeschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine Anwendung aus einem unabhängig erstellten Producer-Release pinnen. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Ermitteln Sie dessen ID und den genauen `manifestSha256` mit `omnitron --json release show <release-id>`; die Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256** an. Tragen Sie beide Werte in der Consumer-Konfiguration ein:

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

Erstellen Sie den Consumer über den regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, die Archivgröße und den Digest, den eingefrorenen Entry, die Paketquelle und das Ausführungsziel. Ein altes Archiv ohne diese Einträge kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; es erstellt das Archiv nicht neu und ersetzt auch nicht das SDK des Producers. Der Consumer führt die exakten Manifest-Bytes des Producers sowie dessen Archiv mit sich und bleibt somit eigenständig, falls das eigenständige Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz und deren unabhängige Gate-Ergebnisse.

Klappen Sie unter **Releases → Artifacts** die Quelle einer Anwendung auf, um deren Producer-Repository und -Commit, SDK-Commit, Ziel und Manifest-Kette einzusehen. CLI-Text und JSON zeigen dieselbe anwendungsbezogene Herkunft an. Die Top-Level-Quellfelder des Consumers beschreiben weiterhin seinen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen verbleiben unter **Deployment state**.

Importierte Anwendungen nutzen derzeit eine verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Programmdatei, das ABI und die Plattform des Producers müssen zum lokalen Execution-Owner passen, und sein eigener Adapter sowie seine Abhängigkeiten müssen im Archiv verbleiben. Sein Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` darf auf externe veränderliche Daten verweisen, darf jedoch keinen Runtime-Code und keine Abhängigkeiten aus einem Entwicklungs-Checkout wieder einführen. Ein `releaseFrom`-Eintrag darf nicht zusätzlich `bootstrap`, `script`, `releaseEntry` oder `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung verifiziert den Code, ohne den Bootstrap des Producers auszuführen. Voraussetzungs- und Topologiedetails bleiben unbekannt, bis seine Deklaration über den normalen Anwendungslebenszyklus verfügbar ist; ein nicht aufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen Migrationsprüfungen das tatsächliche Producer-Paket und seine vorhandenen Migrationsdateien. Eine fehlende vorherige Herkunftsangabe oder geänderte bereits angewendete Migrationen blockieren das Update.

Ein Remote-Deployment einer importierten Anwendung wird vor Änderungen an Provisionierung oder Registrierung abgelehnt. Dafür sind vom Producer erfasste Deployment-Deklarationen und ein kompatibler Remote-Owner erforderlich; ein lokaler Import gewährt diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket zwar ausführen, melden dabei aber keinen Startbeleg (Launch Receipt). Das ausgewählte Release und die geprüften Dateien bleiben nützliche Nachweise, werden aber beide nicht als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einem lokalen Docker-Service mounten {#mount-a-release-artifact-in-a-local-docker-service}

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

Deklarieren Sie `web` unter `apps`. Setzen Sie `enabled: false`, wenn das Gateway dessen Dateien ausliefert und der Stack keinen Web-Prozess starten soll. Der Release-Builder bindet das referenzierte Artefakt ein, prüft die Mount-Deklaration und erfasst alle deklarierten Migrationsprogramme. Für den Build des ersten Consumer-Releases ist weder ein laufender Stack noch eine bestehende Consumer-Installation erforderlich.

Bereiten Sie vor dem Starten des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron verifiziert die installierte Payload und mountet deren Verzeichnis schreibgeschützt unter `target`. Die Stack-Diagnose in CLI und Console nennt die Anwendung, den Service und das Ziel, die noch auf die Auswahl warten. Die Topologie kann den deklarierten Service bereits anzeigen, bevor sein Artefakt installiert ist.

### Die Herkunft der ausgeführten Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Entry-Point `@omnitron-dev/omnitron/runtime` nutzen, um ihre dauerhaften Ausgaben den für ihren Start zugelassenen Bytes zuzuordnen. Der reguläre Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über Titan-Dependency-Injection bereit, bevor Eager-Provider initialisiert werden. Dadurch entsteht in Titan selbst keine Abhängigkeit von Omnitron.

`InstalledRuntimeContext` besitzt zwei explizite Zustände:

| Zustand | Bedeutung | Anwendungsverhalten |
| --- | --- | --- |
| `verified` | Der kompilierte Entry, die installierte Payload, das SDK-Binding, die Node-Programmdatei und die zulässigen Optionen stimmen mit dem privaten Installationsbeleg überein. | Producer- und Consumer-Identität zusammen mit neuen Ausgaben protokollieren. |
| `unavailable` | Entwicklungsumgebung oder eine Legacy-Installation besitzt keinen kompatiblen Herkunftsvertrag. | Unbekannte Herkunft melden oder einen Vorgang ablehnen, der diese voraussetzt. |

Fehlerhafte Metadaten, eine veränderte Payload oder eine nicht passende Runtime lösen `RuntimeOriginVerificationError` aus. Solche Fehler werden niemals zu einem nicht verfügbaren Kontext. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Working Tree behält ihren regulären Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten Release, Manifest, Archiv, Projekt-Commit und SDK-Commit des ursprünglichen Producers bei. Der Consumer erfasst das ausgewählte Release und den Anwendungs-Alias getrennt. Lokale Vorbereitung und Remote-Belegerstellung verwenden dieselbe Herkunftszuordnung. Wenn ein kompatibler Owner ein Consumer-Binding verifiziert, gruppieren CLI und Console dessen Anwendungen unter diesem ausgewählten Release und behalten jeden ursprünglichen Producer in den aufgeklappten Nachweisen bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise als widersprüchliche Deployments interpretiert. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; Legacy-Startbelege behalten ihre ursprüngliche Bedeutung.
Für Remote-Importe gelten weiterhin die oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Payload-Verifizierung beim Start ist weder ein Startbeleg des Prozess-Owners noch eine fortlaufende Verifizierung des laufenden Speichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie bei einem eigenständigen kompilierten Skript `verifyInstalledRuntime(new URL(import.meta.url))` auf, bevor die Arbeit beginnt. Dies verifiziert den tatsächlichen Skript-Entry; Umgebungsvariablen, der Git-HEAD eines Quell-Checkouts und eine Paketversion sind kein Ersatz dafür. Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsing validiert die sechs Identitätsfelder; es lässt kein Artefakt zu und beweist nicht, dass ein Aufrufer wahrheitsgemäße Metadaten übergeben hat.

Legen Sie bei einem Datensammler eine Ingestion-Sitzung mit diesem Kontext verbindlich an, bevor Sie einen externen Stream öffnen, und bewahren Sie diese Sitzungsidentität über die gesamte nachgelagerte Verarbeitung hinweg auf. Versehen Sie historische Zeilen oder Nachrichten eines anderen Producers nicht nachträglich mit der Runtime des aktuellen Aggregators. Halten Sie fehlende historische Nachweise explizit fest.

### Ein projektspezifisches Release paketieren {#package-a-project-specific-release}

Verwenden Sie den Headless-Entry-Point `@omnitron-dev/omnitron/release-archive`, wenn ein Projekt ein eigenes signiertes Manifest oder native Artefakte hinzufügt. Befüllen Sie ein frisches Staging-Verzeichnis mit freigegebenen Dateien und erzeugen Sie dann die Hashes, bevor Sie Ihr Manifest hinzufügen.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` lehnt Symlinks ab. Der Archiv-Writer unterstützt zudem interne relative Links für Abhängigkeitsgraphen, sortiert Einträge, erhält Ausführungsbits und entfernt Dateisystem-Zeitstempel. Die exklusive Erstellung schützt ein bestehendes Release, wenn zwei Builder gleichzeitig fertig werden.

## Erstellen und inspizieren {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie dessen `pnpm-lock.yaml`. Der ausgewählte
Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem Workspace-Importer.
  Der Controller löst die Registry-Konfiguration des Projekts auf, prüft die ursprünglichen
  Archive gegen die SHA-512-Digests der Lockdatei, verifiziert deren gemeinsamen Quell-Commit
  und prüft die installierten Paketdateien. Ein benachbarter Omnitron-Checkout ist nicht
  erforderlich. Archive müssen einen vollständigen `gitHead` enthalten; ältere Pakete ohne
  diesen Nachweis können ihren Framework-Commit nicht belegen. Registry-Zugangsdaten
  gehören in die Konfiguration des Paketmanagers, nicht in das Release-Manifest.
- **Committete Framework-Archive.** Ein Workspace kann lokale Framework-Tarballs
  in Git fixieren. Geben Sie den exakten Quell-Commit mit `--omni-commit <sha>` an.
  Der Release-Builder erstellt diesen Commit unabhängig aus der ausgewählten Quelle,
  vergleicht die Paketinhalte mit den Archiven, prüft deren SHA-512-Digests in der
  Lockdatei und verifiziert die installierten Paketdateien. Weder ein Hosting-Anbieter noch ein
  Branch-Name ist zwingend erforderlich. Ein vom konsumierenden Projekt geschriebenes
  Manifest kann die Paketherkunft nicht allein nachweisen.
- **Verknüpfter Checkout.** Für die Framework-Entwicklung richten Sie Workspace-Links auf einen
  einzelnen Omnitron-Checkout aus. Der Controller erstellt die verknüpften Pakete aus dessen
  sauberem Klon. Das Mischen von verknüpften Framework-Paketen und Registry-Paketen lässt den Build fehlschlagen.

### Build-Ergebnis auslesen {#read-the-build-result}

Ein aufbewahrtes Manifest bedeutet, dass die Paketierung abgeschlossen wurde; es bedeutet nicht, dass das Release
seine Prüfungen bestanden hat. CLI und Console interpretieren dieselben aufgezeichneten Gate- und Artefakt-Ergebnisse.
`release build` beendet sich nur dann mit **0**, wenn jede aufgezeichnete Prüfung bestanden wurde und kein Artefakt
fehlgeschlagen ist, mit **1** bei einer fehlgeschlagenen Prüfung oder einem fehlgeschlagenen Artefakt und mit **2**, wenn Prüfungen fehlen oder
unvollständig sind (einschließlich `--skip-gates`, Timeouts und abgebrochener Prüfungen). Ein Fehlschlag hat
Vorrang vor unvollständigen Prüfungen. Signale und frühere Build-Ausnahmen behalten
ihre regulären Exit-Codes ungleich null.

Die Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt den spezifischen Gate- oder
Artefaktgrund an und bewahrt dessen Release-ID, Manifest, Protokolle und Einzelergebnisse
zur Diagnose auf. Erfolgreiche Build-Prüfungen autorisieren noch kein Deployment: Ziel-,
Quell-, Runtime-, Rollen- und Lifecycle-Zulassung laufen bei der Auswahl des Releases weiterhin ab.

### SDK-Quelle auswählen {#choose-an-sdk-source}

Repository-Speicherort und Vertrauen sind getrennte Belange. Omnitron verwendet Git statt
der API eines Hosting-Anbieters, um die Quellhistorie zu inspizieren. GitHub, GitLab, private
Server, Mirrors und lokale Repositories nutzen denselben Vertrag. Das Repository des offiziellen
Pakets ist ein durch dessen Metadaten gelieferter Standardwert, keine Plattformanforderung.

Hinterlegen Sie Projektstandards neben den vorhandenen Release-Gates in der `package.json`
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

`repository` wählt die tatsächliche SDK-Quelle aus. `ref` ist optional: Ein vollständiges
`refs/heads/...` erfordert, dass der exakte Commit zu diesem Branch gehört; ein vollständiges
`refs/tags/...` erfordert, dass er diesem Tag entspricht. Das Weglassen impliziert nicht `main`.
Die Konfiguration wird aus dem ausgewählten Projekt-Commit gelesen. Die Auswahl folgt einer festen
Reihenfolge: eine Build-Überschreibung, das committete `omnitron.framework` und anschließend die
Repository-Metadaten des im Lockfile fixierten Framework-Pakets. Ältere Pakete ohne Repository-Metadaten
verwenden das im Builder-Paket deklarierte Repository. Die verknüpfte Entwicklung nutzt
ihren verknüpften Checkout, sofern keine explizite Quelle ausgewählt wird. Eine ungültige explizite
Konfiguration schlägt fehl, anstatt stillschweigend eine andere Quelle auszuwählen.

Eine bewusste Überschreibung pro Build ersetzt diese Auswahl:

Über die Console oder RPC erfordert die Auswahl eines anderen SDK-Repositories oder die Angabe einer
nicht leeren Umgebungsüberschreibung vor dem Start des Builds eine aktuelle Administrator-Sitzung sowie einen
dauerhaften Audit-Intent. Quellskripte und Umgebungseinstellungen für Git, Paketmanager oder Interpreter
können Code als OS-Benutzer des Controllers ausführen. Das Audit protokolliert die Namen der Umgebungsvariablen, niemals deren
Werte. Ein leeres Umgebungsobjekt stellt keine Überschreibung dar.
Operatoren können registrierte Projekte weiterhin mit den committeten Quelleinstellungen
und der vorhandenen Controller-Umgebung erstellen. Die lokale CLI arbeitet mit den bestehenden Zugriffsrechten
des aufrufenden OS-Benutzers; die Umgebungsvalidierung gilt weiterhin.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrationen und Browser-Formulare können dieselbe Anfrage mit der reinen Funktion
`parseFrameworkSource` aus `@omnitron-dev/omnitron/release-source` validieren.
Sie gibt den Vertrag `FrameworkSource` zurück und lehnt unbekannte Felder, mehrdeutige
Refs sowie Zugangsdaten ab; sie ruft keinen Code ab und erteilt keine Build-Berechtigung.

Der Build-Dialog der Console stellt dieselben Optionen unter **SDK source** bereit. Reguläre
Builds benötigen keine zusätzlichen Felder. CLI und Console melden das ausgewählte Repository, die Ref
und den exakten Commit im Build-Fortschritt. Überschreibungen werden zusammen mit der Build-Anfrage aufgezeichnet, und
das resultierende Manifest bewahrt das aufgelöste Repository, den exakten Commit sowie jede
erforderliche Ref auf. Die Console deaktiviert Überschreibungen ohne aktuellen Administrator-Zugriff oder
wenn ein älterer Controller keine Unterstützung meldet; diese Controller behalten ihr
bisheriges Verhalten bei der Quellenauswahl bei.
Zugangsdaten müssen im SSH-Agenten oder Credential-Helper von Git verbleiben; URLs, die
Passwörter oder HTTP-Token enthalten, werden noch vor der Protokollierung der Anfrage abgelehnt.

Registry-Downloads verwenden die eigene Konfiguration, Authentifizierung und den HTTP-Client von pnpm.
Der saubere ausgewählte Workspace liefert `pnpm-workspace.yaml` und `.npmrc`; die Benutzerkonfiguration
liefert Zugangsdaten, einschließlich benutzerspezifischer `tokenHelper`-Befehle.
Scope-Registries, TLS- und Proxy-Optionen folgen derselben Rangfolge wie bei der Frozen-Installation.
Die Download-Verifizierung führt niemals Paket-Lifecycle- oder `.pnpmfile`-Hooks aus.
Die ursprünglichen komprimierten Bytes müssen mit dem committeten SHA-512 übereinstimmen, bevor ihr
Inhalt die Paketidentität feststellen kann.

Führen Sie den Controller in einer gewöhnlichen Umgebung ohne Git-Repository-/Objektumleitungen
wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY` aus. Die Quellenverifizierung lehnt
diese Überschreibungen ab, da sie verändern können, welches Repository inspiziert wird. Der
Release-Executor erbt umgebende Umgebungsschlüssel. Eine interne Registry-Anfrage,
die das Entfernen eines Schlüssels erfordert, wird vor dem Start eines Workers abgelehnt; eine Teilumgebung
wird nicht als isolierte Prozessumgebung behandelt. Git-Credential-Helper
und die SSH-Konfiguration bleiben verfügbar.

### Aus lokalen Quellen erstellen {#build-from-local-sources}

Der lokale Git-Checkout des registrierten Projekts liefert seinen ausgewählten Commit; ein
erreichbarer Projekt-Hosting-Dienst ist nicht erforderlich, um diese lokalen Eingaben zu klonen.
Verwenden Sie explizit ein lokales SDK-Repository, wenn dessen Commit nur auf der
Build-Maschine verfügbar ist:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Der Builder erstellt weiterhin saubere Klone, führt die Frozen-Installation sowie die deklarierten
Gates aus und verifiziert die Archivinhalte. Vorbereitete Abhängigkeiten oder eine erreichbare
Registry sind erforderlich; die Auswahl von lokalem Git macht fehlende Pakete nicht verfügbar.
Bereiten Sie für einen vollständig offline durchgeführten Build zuerst diese Abhängigkeiten und alle Gate-Fixtures vor.

Die Quellenveröffentlichung ist eine separate Beobachtung zur Build-Zeit. Ein lokales Repository
kann eine gültige Build-Eingabe sein, ohne remote veröffentlicht zu sein. Ein Netzwerkfehler
oder eine nicht verfügbare Abstammung gilt als **nicht verifiziert**, nicht als Beleg dafür, dass ein Commit
unveröffentlicht ist. Zwischengespeicherte Remote-Tracking-Branches allein belegen keine Veröffentlichung.
Die Policy `release.requireOnRemote` des Stacks entscheidet, ob eine bestätigte Remote-Veröffentlichung
für das Deployment erforderlich ist. Wenn sie weggelassen wird oder `false` ist, ist eine Veröffentlichung
keine Voraussetzung; ein Release muss dennoch jede andere Anforderung erfüllen.
Ein explizites `true` bleibt durchgesetzt, auch für importierte Producer. Quellenüberschreibungen
überspringen weder Gates noch Prüfsummenprüfungen oder diese Policy. Diese Zustände geben niemals an, wo eine Anwendung
läuft. Die Offline-Nutzung erfordert außerdem, dass die ausgewählten Quellen, Abhängigkeiten
und deklarierten Gates in dieser Umgebung verfügbar sind.

In der Console unter **Releases → Built with** sowie über den CLI-Befehl `omnitron release show`
werden die Framework-Quelle und die Paketanzahl ausgewiesen. Verwenden Sie `--json` in der CLI, um
die aufgezeichneten npm-Versionen und Integritäts-Digests zu inspizieren. Auf einem Remote-Stack erfordert ein
Registry-Release einen verifizierten Ausführungs-Owner und ein kompatibles Node-Ziel.
Sein Anwendungs-SDK bleibt exakt der vom Producer identifizierte gepackte Graph;
es muss nicht denselben SDK-Commit wie der Owner teilen. Ein Backend-Upgrade allein kann
einen älteren Owner für die Anwendungen verantwortlich lassen.

Die Release-Zulassung beschafft native Nachweise über dieselben registrierten SSH-Zugangsdaten,
Host-Verifizierung und den privaten Netron-Endpunkt wie die Installation. Sie
leitet die Kompatibilität nicht aus der öffentlichen Daemon-Version ab und verlangt auch nicht, dass eine
Anwendung das SDK des Controllers verwendet. Die aktuelle Probe für verwaltete Remote-Owner
unterstützt Linux-systemd-Installationen; die lokale Installation verifiziert ihren residenten
Owner und die native ausführbare Datei auf dem lokalen Host. Ein geänderter Owner oder Controller-Grant
macht den Nachweis ungültig. Ein nicht verfügbarer Owner, ein unvollständiges Ziel oder ein gekoppelter
Daemon führt zu einer Ablehnung, noch bevor eine Migration oder ein Anwendungsneustart stattfindet. Beheben Sie
die angegebene Bedingung und wiederholen Sie die Release-Prüfung; das Ändern eines Build-Zeitstempels
stellt keine Kompatibilität her.

Fixieren Sie `--project-commit`, um einen Build zu reproduzieren. Bei verknüpften Quellen
wählt `--omni-commit` eine Revision aus. Bei Registry-Paketen prüft es den exakten
Commit, der bereits durch deren Archive fixiert ist.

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
Gateways gemountet werden, einschließlich älterer Gateways, die einen Build direkt mounten. Ein fehlender
`current-<project>-<stack>`-Link identifiziert keinen anderen Build: Der ursprüngliche
Mount bleibt vor der Aufbewahrungsbereinigung geschützt. Bestehende Browser-Tabs behalten
den Zugriff auf ihre per Content-Hash adressierten Assets, wenn ein neuerer Build veröffentlicht wird.

`--keep-source` behält die Build-Klone nach erfolgreichem Abschluss bei. `--skip-gates` protokolliert
die Gates als nicht ausgeführt; es erzeugt kein verifiziertes Release, das für einen
Stack geeignet ist, der diese Gates erfordert.

Um die vorhandenen Prüfungen des Workspaces als Release-Gates auszuführen, deklarieren Sie deren Skriptnamen
in der `package.json` des Workspaces. Setzen Sie beispielsweise
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`,
wenn beide Skripte existieren. Jedes Skript läuft der Reihe nach über `pnpm run` mit einer Frist pro Gate
(`1..1440` ganze Minuten; nicht aufgeführte Gates verwenden standardmäßig `120` Minuten und
jedes `GateOutcome` zeichnet `timeoutMs` auf). Unbekannte Gate-Namen oder Timeouts außerhalb des gültigen Bereichs
lassen sowohl Vorschau als auch Build fehlschlagen, und der Builder überprüft vor jedem Gate erneut die in Git fixierte
Gate-Policy sowie die Skriptkörper. Ein fehlgeschlagenes oder unterbrochenes Skript
lässt jedes nachfolgende Gate als `not-run` markiert. Verwenden Sie eine Gate-Definition pro Workspace.
Ein Projekt, das sowohl diese Liste (oder `gateTimeoutMinutes`) als auch
`scripts/gates.mjs` bereitstellt, scheitert an der Validierung.

Lesen Sie die Gate-Ergebnisse und die Artefaktliste vor dem Deployment. Das Manifest
beschreibt, was gebaut wurde; das Audit-Protokoll des Daemons beschreibt, welches Release
ein Stack übernommen hat.

## Verstehen, was gebaut wurde und was läuft {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build, der auf mehrere Stacks ausgerollt werden kann; das Bauen oder Herunterladen startet noch keine Anwendungen. Halten Sie diese Beobachtungen auseinander:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Quell-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozessstatus, Anwendungsanzahl und Erreichbarkeit der Nodes |
| Letztes protokolliertes Deployment | Der neueste `stack.start`-Audit-Eintrag für diesen Stack |
| Attestierung | Was Probes gemessen haben, auf welchem Stack und zu welchem Zeitpunkt |
| Git-Veröffentlichungs-Snapshot | Das zum Build-Zeitpunkt protokollierte Ergebnis der Quellveröffentlichung; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**. **Deployment-Status** listet dessen Stacks, die Platzierung, die Anzahl laufender/konfigurierter Anwendungen sowie das letzte protokollierte Deployment auf. Dieselbe Ansicht erscheint auch in den Release- und Stack-Details. Stack- und Release-Links verbinden diese Ansichten miteinander. Die Artefaktliste zählt den Speicherplatz auf dem Controller innerhalb des ausgewählten Projektfilters. Sie ist keine Zählung aktiver Deployments. **Hohe Host-Last** protokolliert einen Fünf-Minuten-Load-Average eines Build-Hosts über dessen CPU-Kernanzahl zum Zeitpunkt des Abschlusses der Prüfungen; Gate-Ergebnisse bleiben davon getrennt.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6` zwei konfigurierte Stacks, von denen nur der Remote-Stack läuft. Ein historisches Release neben `test` beweist nicht, dass diese Prozesse nach späteren Updates weiterhin diesen Build verwenden. Aktualisierte Owner melden verifizierte Startbelege: Die Release-ID, der ursprüngliche Manifest-SHA-256, der Artefakt-SHA-256, die Launch-ID und der Verifizierungszeitpunkt werden mit jeder Prozessbeobachtung mitgeführt. Die Console zeigt **Start-Release verifiziert** nur dann an, wenn jede beobachtete laufende Anwendung über vollständige, konsistente Startnachweise verfügt. Fehlende Peers, Legacy-Owner, widersprüchliche Manifeste und gemischte Releases bleiben explizit sichtbar. Ein Beleg identifiziert das beim Start zugelassene Artefakt; er inspiziert nicht kontinuierlich bereits in den Speicher geladenen Code. Leiten Sie die Startidentität niemals aus dem letzten Audit-Eintrag, einem Verzeichnisnamen oder einer Build-Cache-Markierung ab. Ein nicht erreichbarer Node oder eine fehlgeschlagene Inventaranfrage bleibt unbekannt – nicht gestoppt oder leer. Startbelege vertrauen dem Node, seinem Prozess-Owner und dem lokalen Dateisystem; sie sind keine signierten Remote-Attestierungen gegen einen kompromittierten Host oder einen anderen Prozess mit denselben OS-Benutzerrechten.

Der Owner meldet außerdem unabhängig von der `launchId` seines Belegs die aktuelle `generation` der Anwendung. Der gemeinsame Reader verlangt, dass diese übereinstimmen, wenn der Owner eine Generation liefert. Dies umfasst Thread-Worker, Prozess-Pools und reine Worker-Anwendungen, die keine einzelne Haupt-PID haben; `pid: null` bedeutet nicht, dass eine solche Anwendung gestoppt wurde. Der Austausch eines Child-Prozesses macht den aktuellen Beleg ungültig. Bei installierten Anwendungen wiederholt ein automatischer Austausch vor dem Spawnen die ursprüngliche Überprüfung der ausführbaren Datei und der Loader-Umgebung. Sobald sich die Mitgliedschaft stabilisiert hat, prüft der Owner das installierte Release erneut und bestätigt ausschließlich die exakten, aktiven Supervisor-Children und Pool-Worker, die während dieser gesamten Prüfung beobachtet wurden. Eine geänderte Datei, eine fehlgeschlagene Zulassung, ein fehlender Worker oder ein gleichzeitiger Stopp belässt den Grund explizit auf **nicht gemeldet**. Normales Worker-Recycling kann daher wieder einen verifizierten Beleg erlangen, ohne die gesamte Anwendung neu zu starten. Eine teilweise abgeschlossene Größenänderung kann die tatsächlichen Mitglieder bestätigen; Readiness und die angeforderte Worker-Anzahl bleiben getrennte Beobachtungen.

Eine veraltete oder fehlerhaft formatierte Generation lässt sich nicht durch eine positive PID retten. Ältere Owner ohne Generation behalten ihre PID-basierte Auswertung bei; Anwendungen ohne Haupt-PID bleiben **nicht gemeldet**, bis ein aktualisierter Owner ihren Start beobachten kann. Ein Backend-Update allein kann diese fehlenden Nachweise nicht erzeugen. Bei verteilten Stacks trägt jedes physische Replikat seine eigene Generation und seinen eigenen Beleg; eine aggregierte Zeile ersetzt niemals ein nicht verfügbares Replikat.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Dieser schreibgeschützte Befehl verwendet dasselbe Modell wie die Console. Exit-Code `0` bedeutet, dass die verfügbaren Beobachtungen den Bericht auflösen; `2` bedeutet unvollständige Nachweise, einschließlich eines nicht gemeldeten aktuellen Releases oder nicht verfügbarer Verlaufs-/Inventardaten; `1` bedeutet einen Befehlsfehler. JSON trennt `inventory`, `history` und das jeweilige `runningRelease` pro Stack. Das ältere `list`- und `show`-JSON behält `deployedOn` aus Kompatibilitätsgründen bei und kennzeichnet dessen Bedeutung mit `deploymentEvidence: "audit-history"`.

Wenn Startnachweise fehlen oder sich eine Installation möglicherweise geändert hat, verwenden Sie **Installierte Dateien prüfen** in der Zeile zum Deployment-Status des Stacks oder `--inspect-installed` in der CLI. Dies ist eine explizite, schreibgeschützte Operation, die Viewern zur Verfügung steht; sie läuft niemals während des Status-Pollings und startet niemals Anwendungen neu. Der Node bindet seinen Lesevorgang an frische Owner-Beobachtungen des Prozesses, der Startzeit und des Einstiegspunkts und bildet anschließend Hashes der vorgehaltenen Archive sowie des aktuellen Bootstraps. Der Controller gleicht den SHA-256 **und die Byte-Anzahl** des Archivs mit jedem passenden Projektmanifest ab.

Das Ergebnis trennt ein vorgehaltenes Basis-Release von installierten Modifikationen. Ein geänderter Bootstrap oder ein abweichend gemeldeter Framework-Build ist **modifiziert**. Wiederverwendete Artefakte können zu mehreren Releases passen: Alle Kandidaten bleiben als mehrdeutig sichtbar. Bei eingefrorenen Installationen kann `InstalledArtifactObservation` außerdem bis zu zwei `retentionPins` (`{ releaseId, manifestSha256 }` aus dem privaten v2-Beleg, die bei `changed-during-inspection` gelöscht werden) ausschließlich als positive Aufbewahrungshinweise mitführen – niemals als Beweis für geladenen Code und niemals als Erlaubnis, nicht gepinnte Releases zu löschen. Ein passender Bootstrap ist nur eine teilweise Installationsprüfung; andere Dateien und der geladene Speicher sind dadurch nicht bewiesen. Festplattenbeobachtungen erzeugen niemals Startbelege. Fehlende Archive, nicht unterstützte Node-Backends, nicht verfügbare Build-Stempel, Katalogfehler und Änderungen während der Prüfung bleiben explizit sichtbar, statt zu einem falschen Treffer zu werden. JSON fügt eine separate `installed`-Collection hinzu, ohne `runningRelease` zu verändern; Modifikationen, Mehrdeutigkeit oder eine unvollständige Prüfung führen ebenfalls zu Exit-Code `2`.

Die Prüfung ist begrenzt: ein Scan pro Node, höchstens 32 Anwendungs-Handles, acht Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiveingabe pro Node. Archiv-Subprozesse haben Fristen von zehn Sekunden und eine begrenzte Ausgabe; die Datenträgerarbeit des Nodes hat eine Frist von 45 Sekunden. Ein Stack prüft höchstens 16 Nodes mit vier gleichzeitigen Anfragen und meldet alle Nodes, die aufgrund des Zeitbudgets ausgeschlossen wurden. Größere Installationen oder fehlende Quellen erfordern eine separate Integritätsuntersuchung. Vom Viewer werden weder Dateipfade noch Umgebungsvariablen oder Archivinhalte akzeptiert.

Die neutrale Bezeichnung **Verlauf: test** steht für ein protokolliertes Deployment. **Git: Veröffentlichung protokolliert** bedeutet, dass das Manifest ein positives Ergebnis der Quellveröffentlichung aufgezeichnet hat. **Git: unveröffentlichte Quelle** bedeutet, dass ein negatives Ergebnis protokolliert wurde, einschließlich einer explizit lokalen Quelle. **Git: unverifiziert** bedeutet, dass der Builder die Veröffentlichung nicht feststellen konnte. Diese Bezeichnungen beschreiben Quellnachweise, nicht die Ausführung auf localhost, den Upload-Status im Artefakt-Store oder die aktuelle Verfügbarkeit eines Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origins ab. Zwischengespeicherte Remote-Refs allein können eine Veröffentlichung nicht belegen. Ältere Manifeste behalten die schwächere Remote-Tracking-Beobachtung ihres Builders bei; ein Upgrade der Console stärkt diese Belege nicht und schreibt sie auch nicht um. Bauen Sie neu, um die neue Beobachtung zu erhalten. Die bestehende Stack-Richtlinie `requireOnRemote` wertet weiterhin das protokollierte Ergebnis aus, sodass ein Upgrade gepinnte Releases oder ein Rollback nicht stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace bei. Der Deployment-Status verknüpft diesen Namespace mit dem kanonischen Projekt/Stack und wählt den neuesten Datensatz aus. Widersprüchliche Datensätze oder ungültige Zeitstempel bleiben explizite Unsicherheit; es ist keine zusätzliche Projektregistrierung erforderlich.

Der browser-sichere Einstiegspunkt `@omnitron-dev/omnitron/release-reading` exportiert `isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory` und `readSourcePublication` für andere Clients. Er setzt die bestehenden Stack- und Audit-APIs zusammen, ohne etwas bereitzustellen, zu starten, zu stoppen oder auszurollen; `preparationFromRun` und `deploymentConfirmed` lehnen Issuer- oder Deployment-Läufe ab, deren Schritte `remoteOutcome === 'unconfirmed'` melden.

## Abhängigkeitsidentität {#dependency-identity}

Führen Sie für die lokale SDK-Entwicklung `omnitron sdk init` aus, um den verwalteten pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides werden im Entwicklungsprofil aus dem Consumer-Workspace aufgelöst, einschließlich transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte Pakete oder `omnitron sdk vendored` für committete Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides. Es fragt pnpm nach den effektiven Overrides, validiert den Paketnamen jedes Archivs und zeichnet dessen Version sowie den SHA-256 in `BUNDLE.json` auf. Das Ziel installiert genau dieselben Bytes. Ein fehlendes Archiv oder ein Archiv außerhalb seines Quell-Workspaces lässt den Build fehlschlagen, statt stillschweigend das veröffentlichte Paket auszuwählen. Die Kopie wird vor Abschluss des Bundles erneut verifiziert; das Ändern eines Archivs während des Packens lässt den Build fehlschlagen. Archivinhalte, Auflösungskonfiguration und Lockfiles fließen ebenfalls in den Anwendungs-Build-Cache ein, einschließlich Ersetzungen mit derselben Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden dasselbe Override wie transitive Consumer. Registry-Versions-Overrides bleiben ebenfalls erhalten. Plattformspezifische Binärdateien werden auf dem Ziel installiert; ein `node_modules`-Baum von macOS wird niemals nach Linux kopiert. Nach der Veröffentlichung einer Abhängigkeit auf npm aktualisieren Sie deren Version und das Lockfile, entfernen ihr lokales Archiv-Override und verifizieren vor dem Deployment eine saubere Installation.

### Eine Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie für ein koordiniertes Xec- oder Kysera-Release jede exakte Version mit dem gespeicherten SHA-512 des Publishers. Ein akzeptierter Upload, ein Distribution-Tag und ein herunterladbarer Tarball können zu unterschiedlichen Zeiten sichtbar werden. Laden Sie nach Paketname und exakter Version aus einem frischen Cache herunter, um denselben Index wie bei einer Installation zu verwenden. Wenn dieser Lesevorgang `ETARGET` zurückgibt, nachdem npm den Upload akzeptiert hat, behalten Sie den ursprünglichen Beleg bei und wiederholen den Lesevorgang, sobald sich der Registry-Index aktualisiert.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Vergleichen Sie den SHA-512 der heruntergeladenen Bytes sowohl mit der Registry-Integrität als auch mit dem Vorbereitungsbeleg (Omnitron 0.4.51 pinnt Xec `0.13.11` und Kysera `0.10.8`). Sobald der gesamte Batch übereinstimmt, aktualisieren Sie die Manifeste und das Lockfile gemeinsam. Beschränken Sie jede Ausnahme von der Minimum-Release-Age-Regel auf eine exakte, verifizierte Paketversion. Führen Sie zwei Builds aus separaten, sauberen Checkouts mit derselben Node-Programmdatei, derselben pnpm-Version und demselben Ziel aus. Vergleichen Sie die Runtime, die Anwendungsarchive und die statischen Assets und testen Sie anschließend die Zulassung der resultierenden Archive gegen die Ziel-Runtime. Live-Release-Registrierungen verweisen weiterhin auf ihre ursprünglichen Digests.

### Eine Remote-Übertragung verfolgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie `omnitron --json stack progress <project> [stack]` aus. Jeder Remote-Stack-Start weist der Bereitstellung und Auslieferung über seine Nodes hinweg eine Operations-ID zu. Erweitern Sie **Übertragungsdetails**, um diese ID, den Zeitstempel oder das ausgewählte Release zu kopieren. Zwei Stacks, die sich einen Host und einen Anwendungsnamen teilen, haben getrennte Beobachtungen. Der neueste Bericht für jeden Stack, jeden Node und jede Anwendung wird im Speicher des Controllers vorgehalten. Ein früherer Controller liefert möglicherweise Berichte ohne Workspace-Identität. Die Console hält diese hinter einem expliziten Steuerelement bereit. Verwenden Sie **Audit** für protokollierte Starts und **Releases** als Nachweis dafür, welches Artefakt ein Prozess geladen hat.

## Verknüpfte Source-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können ein benachbartes Omnitron-Checkout gemeinsam nutzen. Der Release-Builder reproduziert dieses relative Layout mit sauberen Clones der gepinnten Commits. Anwendungs-Tooling kann dieselbe Validierung über den reinen Node-Einstiegspunkt `@omnitron-dev/omnitron/source-layout` verwenden:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planner lehnt mehrere externe Source-Roots, Nicht-Workspace-Ziele sowie Layouts ab, die aus dem isolierten Build-Verzeichnis ausbrechen. Das Tooling muss zudem prüfen, ob die installierten Verknüpfungen und Paket-Manifeste vorhanden sind. Veröffentlichte Abhängigkeiten benötigen kein Sibling-Checkout-Layout. Ersetzen Sie diese Validierung nicht durch eine zulässige Anzahl von Verknüpfungen: Das Hinzufügen eines Framework-Moduls ändert nichts daran, ob ein Layout reproduzierbar ist.

Bei der Verifizierung einer gepatchten Vorgänger-Lockfile während eines ersten Scoped-Registry-Übergangs exportiert `@omnitron-dev/omnitron/source-layout` außerdem `previousPrismLayout(lockfile, selector, digest)` (erfordert einen exakten `'@omnitron-dev/prism@<semver>'`-Selektor und einen 64-stelligen Hex-SHA-256-Digest, der zu den `patchedDependencies` der Lockfile und dem `patch_hash` jedes Prism-Snapshots passt). `readReleaseGraph` und `readFrameworkLayout` lehnen weiterhin alle lokalen `@omnitron-dev/*`-Patches bei Kandidaten-Releases ab.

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

## Das deployte System verifizieren {#verify-the-deployed-system}

Eine Attestierung protokolliert, was Probes für ein Release auf einem benannten Stack gemessen haben. Ein erfolgreicher Build allein beweist noch nicht, dass die deployte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die eigenen Probes des Releases auf dem Node des Stacks bereit und führt sie unter dessen Deployment-Lease aus. Das Projekt liefert seine Probe-Implementierung. Der Daemon protokolliert die Ergebnisse und die Herkunft der Probe-Quellen.

Um stattdessen ein bereits erfasstes Ergebnis zu übermitteln:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie genau einen Eingabemodus: `--on-node` oder `--from`. Der Daemon prüft die Aktualität der Attestierung anhand der Deployment-Historie. Ein protokolliertes Probe-Fehlschlagen bleibt ein Fehlschlag; das Speichern des Ergebnisses macht es nicht zu einem bestandenen Gate.

## Ein Release zwischen Maschinen verschieben {#move-a-release-between-machines}

Konfigurieren Sie `releaseStore` in der Daemon-Konfiguration und bewahren Sie die zugehörigen Zugangsdaten im Vault auf. Die Transfer-Befehle nutzen den Artifact Store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Ein Pull prüft das empfangene Release, bevor es lokal verfügbar gemacht wird. `--root <dir>` ändert das lokale Release-Root-Verzeichnis. `push --repair` schreibt Objekte neu, wenn ein Store als beschädigt erkannt wurde; dabei handelt es sich um einen expliziten Reparaturvorgang.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einzelner S3-Bucket kann Builder auf verschiedenen Maschinen bedienen. Verwenden Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Für einen an Loopback gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit seinem lokalen Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zu demselben Bucket hinzu. Omnitron verwendet Xec, um für jeden Transfer einen privaten Forwarding-Socket zu öffnen. CLI, Build-Jobs und Console verwenden dieselbe Konfiguration.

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

Das SSH-Dienstkonto benötigt lediglich lokales Forwarding an die deklarierte numerische Loopback-Adresse und den entsprechenden Port. Beschränken Sie seinen Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent-Forwarding, PTYs und Remote-Forwarding deaktiviert. Ein verschlüsselter Private Key kann einen Vault-Eintrag in `ssh.passphrase` benennen. Überprüfen Sie vor dem Aktivieren der Route den SSH-Server-Fingerprint über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Beschränken Sie einen Writer auf die Objekte seines Projekts und gewähren Sie Lesern nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Build a release**, um das konfigurierte Ziel anzuzeigen. Diese Prüfung liest die Konfiguration aus. Bestätigen Sie die tatsächliche Zustellung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host abrufen und den SHA-256-Wert des Index vergleichen. Eine geschlossene SSH-Route bricht den Transfer ab. Eine Wiederholung des Vorgangs prüft den S3-Index. Loopback-Endpunkte auf verschiedenen Maschinen sprechen getrennte Dienste an, sofern keine Route konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Format-2-Indizes in einen gemeinsam genutzten Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store unabhängige Writer-Zugangsdaten für den Präfix jedes Projekts und schreibgeschützte Zugangsdaten für dessen Consumer aus. Gewähren Sie Writern bedingte PUT- und GET-Rechte auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein Arbeitsprofil zuweisen. Ein Reader muss beim Schreiben scheitern, ein Builder muss beim Schreiben in den Präfix eines anderen Projekts scheitern und ein anonymes GET eines bekannten Index muss fehlschlagen. Vergleichen Sie den tatsächlichen Index-Digest und die Archiv-Bytes nach einem Pull auf jedem beteiligten Host sowie nach einem unterbrochenen Transfer.

Ein reines Forwarding-OpenSSH-Konto kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie für dieses Konto Unix-Socket- und Reverse-Forwarding, Agent-Forwarding, X11 sowie die PTY-Zuweisung. Stellen Sie pro Node einen eigenen Schlüssel aus und machen Sie die autorisierten Public Keys für das Konto lesbar. Bestätigen Sie die effektive `sshd -T -C`-Policy und testen Sie ein erlaubtes sowie ein abgelehntes Ziel. Bewahren Sie SSH- und S3-Zugangsdaten jeweils im Vault des betreffenden Nodes auf.

Prüfen Sie sowohl den Security-Support des S3-Servers als auch dessen Kompatibilität mit bedingten Schreibvorgängen (Conditional Writes). Das archivierte MinIO-Community-Image vom September 2025 akzeptiert gefälschte Unsigned-Trailer-Schreibvorgänge unter den im Sicherheitshinweis des Herstellers dokumentierten Bedingungen. Ein isolierter Bucket und ein privates Netzwerk verifizieren keine Request-Signatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` meldet Prune lediglich, was entfernt würde. Über RPC (`OmnitronRelease.prune`) und in der Console unter **Releases → Prune** erfordert das Löschen den 64-stelligen Hex-`review`-Digest aus der Vorschau (das veraltete `apply: true` wird abgelehnt) und unterstützt eine projektspezifische Eingrenzung. Angewandtes Pruning schützt Releases, die in den neuesten Deployment-Einträgen und aktiven Stack-Auswahlen genannt werden (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` sowie Worker- oder Consumer-Nachweise). Wenn diese Historie nicht verfügbar ist oder ein protokolliertes Release keine Identität besitzt, verweigert das reguläre angewandte Pruning die Ausführung. Dieser Schutz attestiert nicht die aktuelle Prozessidentität; bewahren Sie Wiederherstellungsartefakte explizit auf und untersuchen Sie Out-of-Band-Deployments vor dem Löschen.

Das Aufbewahren eines Artefakts ist nur ein Teil der Wiederherstellung. Eine frühere Anwendung muss weiterhin mit dem aktuellen Schema kompatibel sein. Siehe [Produktionsreife](../deployment/production-readiness.md).

### Archiv-Bereinigung nach Bestätigung {#post-confirmation-archive-retirement}

Im standardmäßigen Daemon-privaten Release-Store des Controllers (übersprungen, sobald `OMNITRON_RELEASES_DIR` gesetzt ist, Builds laufen oder in der Warteschlange stehen, das Audit nicht verfügbar ist oder ein Stack unabgeschlossene Operationen, unvollständige Platzierungsnachweise oder unbestätigte Anwendungs-Releases aufweist) legt ein frisch bestätigtes Deployment oder ein Handoff automatisch nicht mehr referenzierte, veraltete Anwendungsarchive still:

- **Geschützte Mengen:** Behält die 5 neuesten vollständigen Builds pro physischem Projekt (`project`- + `omni`-Identität), aktive Stack-Auswahlen, Startbestätigungen, aktive Deployment-Ziele und Rollback-Releases, Worker-/Consumer-Releases, importierte Producer-Ketten, Checkouts mit `src/` sowie aktive `files:job:*`-Transfers bei.
- **Freigabe verbrauchter Grants:** Gibt einen verbrauchten Files-Publikations-Grant erst frei, nachdem eine ununterbrochene, bestätigte Deployment-Kette mindestens zwei bestätigte Ersetzungen zurückverfolgt wurde (`depth >= 2`, sodass ein Rollback erhalten bleibt) und der einzelne abgeschlossene Transfer-Job gegen die physische Inode des Release-Verzeichnisses verifiziert wurde.
- **Atomares Abtrennen und Rückgewinnung auf Empfängerseite:** Prüft unter dem SQLite-Writer-Lock erneut die Eigentümerschaft, benennt `<release>/artifacts` atomar in `<release>/.retired-artifacts` um und löscht (unlinks) ausschließlich verifizierte `.tar.gz`-Archive (wobei beschädigte oder unvollständige Archive isoliert statt unverifizierter Bytes gelöscht werden). Das Release-Verzeichnis, `statics/`-Gateway-Pfade, `manifest.json` und Vorbereitungslogs bleiben intakt, installierte Worker-Verzeichnisbäume bleiben unberührt, stillgelegte Releases fallen aus den deploybaren Auflistungen heraus (`loadRelease` lehnt mit `'The release archives have been retired'` ab), und das Ergebnis wird als `release.retention.archived` oder `release.retention.deferred` im Audit protokolliert. Nachdem eine bestätigte Controller-Promotion ein veraltetes Archiv lokal stillgelegt hat, benachrichtigt der Controller zudem untätige empfangende Slaves über `OmnitronFileNode.confirmArchiveRetirement` (sofern `OMNITRON_RELEASES_DIR` nicht gesetzt ist), um verifizierte veraltete Release-Archive und nachweislich gestoppte Installationsbäume über `O_NOFOLLOW`-Deskriptor-Traversierungen sicher abzutrennen und zu entfernen (mit Audit-Protokollierung als `release.retention.recipient-archived` oder `release.retention.recipient-deferred`), und greift bei nachfolgenden bestätigten Starts bis zu 4 der ältesten zurückgestellten Empfänger-Bereinigungen erneut auf.

## Integration von Projekt-Tools {#project-tool-integration}

Anwendungsspezifische Probes und Konto-Tools gehören in das Anwendungs-Repository. Omnitron stellt den Node-Transport, die Deployment-Koordination und die Container-Adressen bereit.

Die Container-Umgebung verwendet `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` und `<PROJECT>_GATEWAY_CONTAINER`. Der Namespace leitet sich vom registrierten Projektnamen ab, in Großbuchstaben und mit Unterstrichen anstelle von Satzzeichen. Die Werte verwenden das tatsächliche Container-Präfix des Stacks. Ein Projekt namens `sample` erhält daher `SAMPLE_PG_CONTAINER`, selbst wenn seine Container ein benutzerdefiniertes Präfix verwenden.

Dieser Vertrag ermöglicht es, eine private Anwendung als Integrationstestumgebung zu nutzen, ohne deren Identität zu einem Bestandteil des Frameworks zu machen.

Operator-seitige TypeScript-Tools können `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und `StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations` importieren. Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus Browser-Bundles fern und überlassen Sie es dem Daemon, Transport-Zugangsdaten in seinem Vault aufzubewahren. Die reguläre CLI und die Console-Pipelines bleiben die Schnittstelle zum Ausführen und Nachverfolgen von Deployments.

### Deployment-Quittung verifizieren {#deployment-target}

Eine Pipeline kann nach dem Staging eines Builds erfolgreich abgeschlossen werden. Um festzustellen, ob sie auch die vorgesehene Anwendung aktiviert hat, prüfen Sie das gespeicherte Ziel und die Ausführungsquittung getrennt voneinander. Die Hilfsfunktionen in `@omnitron-dev/omnitron/deployment-target` beantworten drei Fragen.

| Frage | Prüfung |
| --- | --- |
| Ist dies die vorgesehene Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem einzelnen bedingungslosen Xec-Schritt ohne Wiederholungsversuche oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss mit dem Schritt übereinstimmen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Run- und Pipeline-IDs, die erwartete Definitionsrevision, das Ziel sowie den optionalen Review-Digest. Ein parametrisierter Lauf kann sich dafür nicht qualifizieren. |
| Wurde die Aktivierung gemeldet? | `deploymentConfirmed` erfordert den Erfolg des Laufs und des einzelnen Xec-Schritts, den Exit-Code null sowie eine abschließende JSON-Zeile, die ausschließlich `status: "confirmed"` und das passende `deployment` enthält. |

Verwenden Sie `checkedDeploymentCatalog` für die ersten beiden Ergebnisse der Scoped-Discovery. Es lehnt nicht zugehörige Zeilen älterer Controller ab, die den Scope ignorieren. Eine gespeicherte Route verleiht keine Berechtigung. Für den aktuellen Prozessstatus folgen Sie [dem laufenden Release](#understand-what-is-built-and-what-is-running).

## Befehlsreferenz {#command-reference}

| Befehl | Zweck |
| --- | --- |
| `omnitron release build <project>` | Gepinnte Projekt- und Runtime-Commits bauen |
| `omnitron release list` | Controller-Artefakte und protokollierte Deployment-Historie auflisten |
| `omnitron release status <project>` | Stack-Platzierung, Prozessstatus und separate Deployment-Historie einsehen |
| `omnitron release show <id>` | Commits, Gates und Artefakte inspizieren |
| `omnitron release attest <id>` | Probe-Ergebnisse für einen Stack protokollieren |
| `omnitron release push <id>` | In den konfigurierten Artifact Store hochladen |
| `omnitron release pull <id>` | Ein gespeichertes Release abrufen und verifizieren |
| `omnitron release prune` | Aufbewahrung als Vorschau anzeigen oder anwenden |

Verwenden Sie `--help` bei einem Befehl, um den vollständigen Optionssatz anzuzeigen.

## Vorbereiten, ohne das laufende Release zu beschädigen {#prepare-without-damaging-the-running-release}

Die Remote-Anwendungsinstallation verwendet ein separates Verzeichnis, das über Paketversion und Artifact-Digest identifiziert wird. Eine Neuinstallation einer Paketversion löscht das aktuell laufende Verzeichnis nicht. Das erneute Öffnen einer bereits vorbereiteten Remote-Publikation verwendet deren protokollierte Anwendungspfade wieder (sowohl die primären `directory`/`treeSha256` als auch die für verwaltete Übergaben vorgesehenen `requestDirectory`/`requestTreeSha256` sowie `installationDigest`) und validiert die vollständige Verzeichnis-, Konto- und Paar-Zuordnung, **bevor** eine Anwendung entpackt oder verändert wird — dabei wird jedes geänderte Paar oder jede Verzeichnisabweichung abgelehnt, anstatt zusätzliche UUID-Kollisionsverzeichnisse zuzuweisen. Eine fehlgeschlagene Übertragung, Archivvalidierung oder Zielprüfung lässt bestehende Anwendungsdateien unverändert. Geprüfte Releases installieren bei Ankunft niemals Pakete. Der explizite Legacy-Pfad für Entwicklungs-Bundles verfügt über eigene Installations- und Engine-Prüfungen; er dient nicht als Fallback für ein abgelehntes geprüftes Release.

Der Installationsbeleg erfasst das unveränderte Anwendungs-SDK und die Nutzlast, Producer- und Consumer-Identitäten, das exakte Ausführungsziel sowie die physische Owner-Bindung. Die Wiederverwendung des Belegs eines anderen Owners wird selbst dann abgelehnt, wenn dessen SDK-Bytes übereinstimmen. Bei der Vorbereitung wird kein Anwendungsmodul ausgewertet. Ein installierter Eintrag muss seine Belegprüfung vor der Bootstrap-Introspektion oder Skriptausführung bestehen; ein fehlender oder veränderter Beleg kann ihn nicht stillschweigend in eine Entwicklungsanwendung umwandeln.

Auf jedem Node müssen alle ausgewählten Artifacts erfolgreich installiert und migriert werden, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird kein Kandidat auf diesem Node aktiviert. Zuvor erfolgreiche Migrationen wurden möglicherweise bereits festgeschrieben: Es handelt sich hierbei nicht um eine Transaktion über Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schemaänderungen und verifizierte Datenbank-Backups.

Die Veröffentlichung behält Definitionen von Anwendungen außerhalb des ausgewählten Deployments bei, aktualisiert die Release-Pfade des expliziten Host-Upgrade-Vertrags unter Beibehaltung seiner Hooks und schreibt private Boot-Dateien mittels atomarer Dateiersetzung. Ein privater On-Node-Registrierungs-Snapshot unterstützt die Wiederherstellung der vorherigen Konfiguration nach einem Veröffentlichungs- oder Registrierungsfehler. Eine Veröffentlichung mehrerer Dateien kann unterbrochen werden; der Host-Upgrade-Preflight lehnt eine inkonsistente Konfiguration ab. Die Wiederherstellung der Konfiguration allein beweist noch nicht, dass laufende Prozesse zurückgesetzt wurden; prüfen Sie den Anwendungszustand und das Deployment-Ergebnis.

### Vor dem laufenden Checkout bauen {#published-source}

Angenommen, ein sauberer registrierter Checkout muss auf Revision A bleiben, während sein veröffentlichter Branch bereits für Revision B bereit ist. Hinterlegen Sie für einen einzelnen `xec update stack-auto`-Vorgang ein `publishedSource`-Objekt unter `builder` in einer separaten privaten Policy. Es akzeptiert genau drei Felder.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständiger SHA von A. Der ausgecheckte Branch, seine lokale Branch-Referenz und HEAD müssen übereinstimmen. |
| `commit` | Vollständiger SHA von B, einem anderen Commit, der von A abstammt. Sowohl die lokale Remote-Tracking-Referenz als auch der vom Remote angekündigte Branch müssen auf B zeigen. |
| `remoteSha256` | Klein geschriebener SHA-256-Hash der genehmigten Fetch-URL ohne abschließenden Zeilenumbruch. Das Remote darf nur eine Fetch-URL und eine identische Push-URL besitzen. |

Der Issuer erstellt einen sauberen Snapshot aus der verifizierten Tracking-Referenz und lässt den registrierten Checkout sowie seine Abhängigkeiten unverändert. Eine Änderung an einer der beiden Revisionen oder am Remote vor dem Versand blockiert das Update. Behalten Sie dieselbe Policy für Prüfung, Vorbereitung, Aktivierung und Abgleich nach einer verlorenen Antwort bei. Eine spätere Branch-Änderung gibt keine Auskunft darüber, ob ein abgesendeter Vorgang ausgeführt wurde. Prüfen Sie dessen Beleg, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen Branch zu folgen. Bei einer Backend-Übergabe prüfen Sie etwaige [historische Mount-Belege](./backend-handoff.md#historical-mounts) gesondert.

### Selektive Tests, Issuer-Builds und Offline-Bundles {#selective-tests-and-issuer-builds}

- **Vorschau und Ausführung selektiver Tests:** Zeigen Sie vorab an, welche Test-Gates ein Build bei einer fixierten Revision ausführen würde, bevor Sie ihn starten:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (Die Übergabe des zurückgegebenen `--test-scope <digest>` bindet den Build an genau diese Auswahl; beachten Sie, dass Shallow-Klone ohne `--test-base`-Historie keine betroffene Menge nachweisen können). Projekte, die selektive Gates implementieren, stellen `scripts/gates.mjs --only=...` bereit. Stacks, die Producer-Artifacts importieren, können außerdem `release.requiredProducerGates` in `StackReleaseRequirements` erzwingen.
- **Issuer-Builds und Offline-Registry-Bundles:** Delegieren Sie die Release-Erstellung mit `omnitron release build ... --issuer <node-id> --run-id <uuid>` an einen registrierten Issuer-Node (dabei wird `--run-id` vor dem Auflösen von Test-Baselines validiert, der vollständige stdout-Stream vor der Validierung der Issuer-Build-Belege geleert und `releaseBuild` immer dann zurückgehalten, wenn ein Remote-Schritt mit `remoteOutcome === 'unconfirmed'` endet; alternativ prüfen Sie den Build-Plan mit `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Für Linux-x64-Issuer-Builds ohne direkten Registry-Zugriff stellen Sie einen verifizierten Offline-Mirror über `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` bereit.
- **Verifizierung von Offline-Web-Subtrees und nativem `sourceStamp`:**
  `inspectReleaseArtifact` prüft sowohl `subtree: { directory, manifestSha256, artifactSha256 }` für statische Web-Builds als auch `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) für native Artifacts.
- **Übernahme von Vendored SDKs und Rollback-Vorbereitung:** Überführen Sie eine saubere Omnitron-Revision als Vendored SDK mit `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` und übernehmen Sie sie über `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Bevor Sie einen Consumer-Stack auf ein neues Registry-SDK-Release umstellen, bereiten Sie dessen Rollback-Snapshot mit
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`
  vor und prüfen Sie anschließend das resultierende vorbereitete Token mit
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` und `--check` schließen sich gegenseitig aus, und `--previous` erfordert `--registry-artifacts`).

### Unveränderliche Pools für statische Assets {#immutable-static-asset-pools}

Um `ChunkLoadError` zu vermeiden, wenn Benutzer Tabs über Frontend-Deployments hinweg geöffnet halten, behalten Sie frühere gehashte Assets im unveränderlichen Asset-Pool des Hosts unter `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` bei:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Jede Anfrage deklariert den `(project, stack, app)`-Owner sowie ein SHA-256-Manifest des gesamten Verzeichnisses. Die Veröffentlichung lehnt URL-Kollisionen mit unterschiedlichen Bytes ab, zeichnet ein dauerhaftes ausstehendes Manifest zur Absturzwiederherstellung auf und liefert für nicht vorhandene Assets echte `404`-Antworten mit `Cache-Control: no-store` aus (niemals ein SPA-HTML-Fallback). Serverseitige Deployment-Skripte können `RemoteDeployer.carryPreviousBuildForward` (Owner-bezogen), `immutableAssetsRoot(owner)`, `publishLocalAssets` und `verifyLocalAssets` (`LocalAssetProof`) aus `@omnitron-dev/omnitron/operations` verwenden.

### Gateway vorab bereitstellen, während die alte Site Traffic bedient {#prepare-gateway}

Fordern Sie bei einem direkten Gateway das Staging während der **ersten** Files-Auslieferung an. Halten Sie ausgehend von einem gebauten Controller-Checkout mit einer geprüften Anwendungs-Policy bei der Vorbereitung an, um das Ergebnis vor dem Umschalten zu prüfen.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidaten-Verzeichnisbaum, während die ursprüngliche Site weiterhin live bleibt. Eine bestehende Vorbereitung behält ihre ursprünglichen Eingaben bei. Bei der Aktivierung prüft der `preserve`-Übergang die laufende Infrastruktur sowie den geprüften Quell- und Zielbaum. Eine Rückkehr prüft ebenfalls die ausgewählte Generation.

Ändert das Release ein einzelnes bestehendes OpenResty-Modul, müssen beide Peers `--stage-gateway-lua` unterstützen. Geben Sie diese Option bei der ersten Vorbereitung zusammen mit `--stage-direct-gateway` an. Im gemounteten Verzeichnisbaum darf sich nur eine einzige reguläre Datei `lua/<name>.lua` mit dem Modus `0644` ändern. Das Verzeichnis muss im selben Gateway-Container schreibgeschützt gemountet bleiben.

Während des beibehaltenen Stopps verifiziert der Empfänger die gemounteten Bytes, testet die Konfiguration und erlaubt nach der Validierung genau einen Reload. Er muss stabile Ersatz-Worker unter demselben Master-Prozess beobachten. Das Maintenance-Fencing des Gateways nutzt Redis-Lua-Compare-and-Set auf Deploy- und Notice-Keys, und sowohl Host-Upgrades als auch Anwendungs-Rollouts prüfen `/` sowie `/api/main/health` (wobei JSON mit `status: "online"` erforderlich ist und ein SPA-HTML-Fallback abgelehnt wird) unter einer einzigen Gateway-Generation und einem Probe-Token. Die Verteilung von Anwendungs-Rollouts nutzt `OmnitronProject.dispatchReviewedRelease` (mit Bindung an einmalige Controller-Versuchszähler, sodass ein unterbrochener Versand einmalig sicher fortgesetzt werden kann, wobei 3 frische gesunde Beobachtungen im Abstand von mindestens 5 Sekunden verlangt und `builder.sdk` sowie Worker-Pool-Handles verifiziert werden); unbeaufsichtigte Linux-Deployments können außerdem über `pnpm exec xec update deploy <policy>` gesteuert werden. Bleibt eine Antwort aus oder weichen Worker ab, behalten Sie beide Builds, den Stopp-Eintrag und das Empfänger-Journal bei. Gleichen Sie den Vorgang ab, bevor Sie eine weitere Aktion ausführen. Wiederholen Sie den Reload nicht.

Wird ein direkter Gateway-Upload vor der Veröffentlichung abgelehnt, beendet sich die empfangende CLI mit `GATEWAY_UPLOAD_REFUSED` und bewahrt das Empfänger-Journal auf, ohne den Live-Selektor oder laufende Anwendungen zu verändern. Sowohl der Controller als auch die empfangende CLI können einen einzelnen rein statischen Wiederholungsversuch prüfen:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Lassen Sie `--stage-direct-gateway` und `--stage-gateway-lua` bei Prüfung und Wiederholung weg; Xec stellt die ursprünglichen Staging-Eingaben aus dem Vorbereitungs-Journal wieder her. Die Prüfung verifiziert die ursprüngliche Anfrage, beide installierten Anwendungsbäume auf dem Empfänger, den Live-Selektor und die Ablehnungsnachweise (Protokoll 1 prüft den einzelnen unberührten abgelehnten Upload hinsichtlich Archivgröße und SHA-256; Protokoll 2 verifiziert das typisierte Ablehnungssiegel). Ein erneuter Versuch stellt ausschließlich den statischen Baum bereit, ohne Anwendungen neu zu installieren, den Selektor umzuschalten oder das Gateway neu zu laden.

Für einen lokalen Working-Tree-Stack mit erhaltenen Containern finden Sie unter [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) Hinweise zum Prüfen und Testieren einer einzelnen lokalen `lua/*.lua`-Änderung anhand von Git-Commits und live gemounteten Dateien. Nach einem Kaltstart auf einem deaktivierten lokalen Stack ohne aktiven Infrastruktur-Monitor prüfen Sie zunächst die beibehaltenen Container mit `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (was `coldGateway: true` setzt und ein explizites `--review <digest>` zur Erfassung von `retainedGatewaySha256` erfordert), und führen Sie danach `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` aus. Die Bestätigung des Cold Gateways belässt Anwendungen im gestoppten Zustand (`savedStart: null`, `launch: "separate-review-required"`) und autorisiert weder einen Start noch ein SDK-Update, ein Backup oder eine Datenbankmigration.

`omnitron fleet publish-assets` behält unveränderliche öffentliche Assets separat bei. Wählen Sie eine Node-ID oder `--local` und übergeben Sie `--request` mit dem Owner und den fixierten Quell-Inventaren. Der Beleg weist hinzugefügte und wiederverwendete Dateien aus. So bleiben alte gehashte Chunks für Browser über eine Umschaltung hinweg verfügbar.

Das Deployment-Protokoll verwendet versteckte Empfängerbefehle, die als das registrierte Service-Konto mit privaten `0600`-Archiv-Deskriptoren (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512-MiB-Limit) und Deskriptor-Identitätsprüfungen vor der Veröffentlichung ausgeführt werden: `omnitron fleet verify-published` prüft beide installierten Anwendungsbäume sowie Owner-Nachweise, `omnitron fleet probe-static` prüft das Service-Konto und das private Lock-Verzeichnis, `omnitron fleet receive-static` streamt und validiert das Archiv über stdin, `omnitron fleet review-static` inspiziert Ablehnungsnachweise schreibgeschützt, `omnitron fleet select-static` prüft den direkten Selektor oder schaltet ihn um, und `omnitron fleet gateway-operation` wickelt eine genehmigte Veröffentlichung ab. Führen Sie den geprüften Deployment-Workflow aus, anstatt diese Worker manuell aufzurufen. Siehe den [Host-Upgrade-Leitfaden](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md).

Informationen zu additiven PostgreSQL-Migrationen, die das Bereitstellen eines kompatiblen Return-Releases mit demselben SDK (`xec recovery-handlers`), die Prüfung historischer Registry-Migrationsprogramme (`reviewRegistryCliRelease`) sowie die Koordination eines registrierten PostgreSQL-Daten-Owners (`xec migrate-release`) erfordern, finden Sie unter [Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

### Nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das aktive Serving-Inventar mit der Konfiguration, die ein neuer Daemon vom Datenträger laden würde. Fehlende Anwendungen oder veraltete Release-Pfade lassen die Preflight-Prüfung fehlschlagen, bevor der Daemon gestoppt wird. Die tatsächlich verwendete Node-Programmdatei eines geforkten Daemons wird erfasst und für den kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts zu verändern. Systemd-Upgrades behalten die erfasste Runtime-Bindung der Unit bei. Anwendungsspezifische Health-Checks müssen nach der Wiederherstellung erfolgreich bestanden werden.

Neue Nodes ohne Runtime verwenden standardmäßig Node 22.23.4. Bestehende Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die Engine-Kompatibilität Ihrer Anwendungen und verwenden Sie eine explizit abgegrenzte Runtime- oder Supervisor-Konfiguration, wenn Sie ein Upgrade auf einem Host durchführen, auf dem noch andere Software läuft.
