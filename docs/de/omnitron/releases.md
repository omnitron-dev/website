---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Aus fixierten Projekt- und Runtime-Commits bauen, Artefakte verifizieren, auf einem Stack testieren und einen Wiederherstellungspfad bewahren."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "99ea618b5987f3ed"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt das Bauen eines Artefakts von dessen Deployment. Ein Release erfasst den **Projekt-Commit** und den **Omnitron-Commit**, die zum Bauen seiner Anwendungen verwendet wurden. Der Build läuft in sauberen Klonen und speichert seine Gates, Artefakte und sein Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Geben Sie dem Build-Runner einen separaten Reader. Verifizieren Sie vor dem Erstellen eines Releases, dass die fixierten Versionen verfügbar sind.

Committen Sie exakte Plattformversionen in Ihrem pnpm-Katalog und das resultierende Registry-Lockfile. Bei einem lokalen Framework-Checkout bereitet `omnitron sdk init` einen kleinen pnpm-Hook für das Consumer-Repository vor. Committen Sie diesen Hook und das aktualisierte Lockfile. Stoppen Sie Anwendungen im Arbeitsbaum, bevor Sie deren installierte Abhängigkeiten wechseln. Aus dem Consumer-Workspace:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl baut die ausgewählten Pakete und verifiziert deren physische Auflösung über Workspace-Importer hinweg. Ein privates Profil unter `.omnitron/dev-sdk` stellt regulären Installationen, Testbefehlen und IDEs die lokalen Overrides und das pnpm-Lock zur Verfügung. Lassen Sie den Befehl laufen, während Sie die Plattform bearbeiten. Er überwacht Quellcode-Änderungen, wartet auf erfolgreiche Builds und aktualisiert anschließend betroffene laufende Anwendungen, deren Watch-Richtlinie im benannten lokalen Stack aktiviert ist. Ein Vite-Frontend kann die gebauten Module der ausgewählten Pakete über seinen normalen HMR-Pfad ausliefern. Lassen Sie `--stack` weg, um das Neuladen der Anwendungen selbst zu steuern. Verwenden Sie `--no-watch`, um das Profil separat zu installieren. Setzen Sie mit `omnitron sdk dev --stack dev` fort. Die gespeicherte Auswahl bleibt erhalten, aber der Watcher ist ein Vordergrundprozess: Er endet, sobald dieser Befehl beendet wird.

Eine Änderung der Auswahl sichert zunächst die aktuelle Abhängigkeitsinstallation und die Build-Ausgaben in `OMNITRON_DEV_CACHE`. Diese Wiederherstellungskopie ist von Anwendungsdatenbank-Backups getrennt: Sie ermöglicht es `sdk recover`, exakt die vorherigen SDK-Bytes ohne erneuten Build oder erneute Abhängigkeitsauflösung wiederherzustellen. Legen Sie den Cache auf ein Entwicklungsvolume mit ausreichend Speicherplatz für die gemeldeten gesicherten Bytes. Ein expliziter einmaliger Rebuild oder ein geprüfter Start sichert ebenfalls eine Wiederherstellungskopie, wenn die Auswahl bereits aktiv ist. Ein Turbo-Cache-Treffer kann dennoch Dateien im Ausgabeverzeichnis ersetzen.

Für `node_modules`-Bäume ab `8 MiB` verwenden Dev- und Registry-Wiederherstellungssnapshots das **SDK-Recovery-Image-Format 1** — zwei private Dateien (`data` als sequenzieller Datenstrom und `index`, der SHA-256-Digests pro Seite, Datei-Digests, Modi, Zeitstempel, Verzeichnisse und Symlinks aufzeichnet). Die Wiederherstellung von Format-1-Snapshots erfordert eine CLI, die Image-Format 1 unterstützt (frühere Verzeichnis-Snapshots bleiben lesbar). `omnitron sdk dev --prepared` liest die Live-Installation und das Recovery-Image nebenläufig; `preflightRuntimeRegistrySdks` prüft den Git-Status vorab, verifiziert bis zu drei unabhängige SDK-Roots nebenläufig (`REGISTRY_PROJECT_CONCURRENCY = 3`) mit erneuter Prüfung der Peer-übergreifenden Registrierungslinks bei jedem Abschluss und vor jedem neuen Slot, teilt deterministisch geparste Archivnachweise (`archiveScope`) zwischen Readern und lässt lange Verzeichnisdurchläufe an Laufgrenzen (`>= 128` verbleibende Einträge) dynamisch freie Worker-Threads ausleihen, sobald kürzere Prüfungen abgeschlossen sind.

Ab Omnitron 0.4.13 nennt jede SDK-Fortschrittszeile die nächste Phase und gibt die Dauer der abgeschlossenen Phase zusammen mit der insgesamt verstrichenen Zeit an. Die Inventarisierung misst die ausgewählten Dateien. Die Sicherung kopiert sie und prüft die Kopien. Die Verifizierung prüft die Originaldateien erneut und speichert den Wiederherstellungsnachweis. Die gemeldete MiB-Anzahl umfasst Abhängigkeiten und generierte Ausgaben.

Datei-Lesevorgänge, Eingabeprüfungen, Beleg-Hashing, Archivverifizierung und unabhängige Kopien laufen mit begrenzter Nebenläufigkeit (parallele Kopien von Geschwister-Verzeichnisbäumen über gemeinsame Lanes, abbrechbares Worker-Thread-Hashing für nichttriviale Bäume und ein gemeinsames Dateideskriptor-Budget während der Verifizierung installierter Framework-Archive). Fortschrittszeilen melden abgeschlossene reguläre Dateien, symbolische Links und logische MiB höchstens alle 2 Sekunden während `retain` und einmal bei `verify` (einschließlich logischer Bytes für verworfene Cache-Kandidaten und geklonte Dateien, nicht der physischen Festplattenbelegung). Der Nachweis erfasst Inhalte, Modi und symbolische Links in deterministischer Reihenfolge. Schlägt das Kopieren fehl, werden alle aktiven Schreibvorgänge abgeschlossen, bevor das private Staging-Verzeichnis entfernt wird. Die Wiederherstellung lehnt fremde Änderungen oder einen unterbrochenen Schreibvorgang ab, dessen Eigentümerschaft nicht festgestellt werden kann. Stoppen Sie Quell-Consumer vor der Wiederherstellung; ein Timeout ist kein Beweis dafür, dass ein alter Writer angehalten hat.

Bei einem absichtlich gestoppten Arbeitsbaum-Stack bestätigen Sie zunächst, dass beim letzten Stopp die Infrastruktur erhalten blieb. Holen Sie einen neuen Start-Review für diesen gestoppten Zustand ein und übergeben Sie dessen Digest anschließend an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Der Watcher baut das SDK und fordert einen Start für diesen Stopp an. Die ersten bestätigten Anwendungsgenerationen legen die SDK-Belege fest. Geht die Antwort verloren, prüfen Sie den gemeldeten Zustand, bevor Sie es erneut versuchen. Anwendungen, die ihr eigenes HMR verwalten (`watch: false`), werden separat gemeldet. Fügen Sie `--no-watch` für einen einzelnen geprüften Start hinzu.

`omnitron --json sdk status` meldet den aktiven Ursprung und die Anzahl verifizierter Imports. Fügen Sie `--explain` für eine Offline-Diagnose hinzu, die lokale Registry-Metadaten, Checkout-Revision/Baum, Lockfile/Eingaben, aufgelöste SDK-Versionen und `previous.identity` vergleicht (wobei ältere macOS-Belege als `device-changed-without-uuid` identifiziert werden — neue macOS-Belege binden APFS-Volume-UUID + Inode, sodass erneute Mounts verifizierbar bleiben, und `verifyPreparedRegistryInputs` unterstützt die Migration weg von älteren Gerätenummer-Belegen), ohne den Execution-Owner zu kontaktieren (`admission: "not-checked"`).
Fügen Sie `--stack dev` hinzu, um bestehende Belege gegen die aktuellen Generationen des Owners zu prüfen, einschließlich Ketten akzeptierter `local-sync`-Runtime-Updates, die über die schreibgeschützte `registrySdk`-Baseline verifiziert werden, welche während der geprüften lokalen Runtime-Vorbereitung aufgezeichnet wurde (die eine verknüpfte `registeredPath`-Grenze auf ihren physischen `root` auflöst und niemals Installationsbelege verändert oder SDK-Auswahl/Wiederherstellung autorisiert).
Um einen frischen `preserve`-Start (oder eine Änderung, die auf deklarierte `staticCheckoutFiles` beschränkt ist) auf einem unveränderten akzeptierten Registry-SDK zu bestätigen, ohne andere Stacks zu berühren, führen Sie
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]` aus
(oder `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Consumer-Repository-Revisionen in `sdk reattest` und SDK-Übergängen akzeptieren vollständige kleingeschriebene Git-Objekt-IDs entweder in **SHA-1 (40 Hex-Zeichen)** oder **SHA-256 (64 Hex-Zeichen)** passend zu `--show-object-format=storage` — abgekürzte Hashes und Tags werden abgelehnt, beide Checkouts in einem Übergang oder statischen Review müssen dasselbe Consumer-Objektformat verwenden, und Framework-/Runtime-Revisionen (`--omni-commit`, `--reader-commit`, `framework`) bleiben 40-stellige SHA-1-Hashes.
Wenn Sie lokale Peer-Projekte inspizieren, die während `sdk registry --prepare/--check/--review` eine andere pnpm-Version fixieren, setzen Sie `OMNITRON_SDK_INSPECTION_PNPM` auf einen absoluten Pfad zur pnpm-Programmdatei. Bei einem **ersten** bereichsbezogenen Registry-Übergang (`omnitron sdk registry --previous-registry-artifacts --stack <name>` mit `--prepare` oder `--prepared --start-stopped` und ohne vorherigen SDK-Startbeleg) kann der Planer genau einen committeten `@omnitron-dev/prism@<semver>`-Patch unter `patches/<name>.patch` (regulärer Git-Blob `<= 1 MiB`, referenziert durch `pnpm-workspace.yaml` und per SHA-256 im Lockfile fixiert) für ein Rollback aufbewahren, nachdem eine strikte In-Memory-Verifizierung exakter LF-Textersetzungen über bis zu 16 `dist/**/*.js`- / `dist/**/*.d.ts`-Dateien (`<= 8 MiB` insgesamt) erfolgt ist; der verifizierte Patch erscheint unter `plan.before.rollbackPatch` (abgedeckt durch den Review-Digest), während das Kandidaten-Release auf eine andere `@omnitron-dev/prism`-Version und einen anderen Framework-Commit **ohne** `@omnitron-dev/*`-Patches wechseln muss. Siehe
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/SDK-REATTEST.md).
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl, der zur Distribution im Projekt-Lockfile passt.

| Projektdistribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit dem eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Archiv-Git-Blobs, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paketmanifest auf `"registry"` oder `"vendored"`, um diese Eingabe für Release-Builds vorzuschreiben. Geben Sie bei einem Vendored-Release die vollständige Framework-Revision mit `--omni-commit` sowie das Quell-Repository für die Reproduktion an. Der Builder prüft die Archive, bevor er das Projekt installiert. Verwenden Sie `omnitron sdk recover`, falls ein Distributionswechsel unterbrochen wurde.

## Ein Artefakt neu bauen {#rebuilding-an-artifact}

Ein gezielter Build löst dieselben Stack-Namen wie der Daemon auf. Er liest `omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout und wendet dann Deklarationen aus der Ecosystem-Datei mit Vorrang bei Namenskollisionen an. Artefaktauswahl, Datenbankmigrationsprogramme und statische Gateway-Dateien verwenden diese aufgelöste Zuordnung. Eine ungültige Stack-Datei stoppt den Build.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der Builder klont das gesamte Repository am ausgewählten Commit und liest diese Konfiguration von ihrem registrierten Pfad. Von dort ausgehend sucht er bis zum Repository-Root nach der nächstgelegenen committeten `pnpm-lock.yaml`. Das Verzeichnis dieses Lockfiles steuert die Abhängigkeitsinstallation, Workspace-Builds und Gates. Eine verschachtelte Konfiguration kann das Monorepo-Lockfile gemeinsam nutzen. Das Manifest hält ihren relativen Pfad in `project.directory` fest.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder Bootstrap-Anwendung. Während der Paketierung löst der Builder seinen öffentlichen Einstiegspunkt innerhalb des installierten Anwendungsgraphen auf. Eine Titan-Abhängigkeit, die nur von einem übergeordneten Workspace bereitgestellt wird, lässt diese Prüfung fehlschlagen, bevor ein Archiv geschrieben wird.

Bauen Sie aus sauberen Projekt- und Framework-Commits mit den eingecheckten Lockfiles und deren fixiertem Paketmanager. Der Build-Zeitstempel in einem sauberen Framework-Paket ist die Commit-Zeit; der Release-Datensatz erfasst, wann der Build tatsächlich lief. Ein Quellexport ohne Git-Metadaten kann `SOURCE_DATE_EPOCH` in ganzen Unix-Sekunden für den Build-Zeitstempel angeben. Die CI vergleicht die SHA-256-Prüfsummen zweier unabhängig kompilierter und gepackter Archive und verifiziert, dass eine Änderung von Dateiinhalten oder Ausführungsrechten den Hash ändert.

Gleiche Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren für sich genommen weder einen laufenden Prozess noch beweisen sie, dass unter macOS gebaute native Abhängigkeiten unter Linux laufen. Verwenden Sie den Startbeleg und die Runtime des Zielsystems, wenn Sie einen Stack prüfen.

### Build-Speicher wählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefakt-Inspektion und das Pruning verwenden dasselbe `OMNITRON_RELEASES_DIR`. Ohne diese Variable liegen Releases in `$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie diese Variable in der Umgebung sowohl des Controllers als auch der CLI, um Source-Checkouts, installierte Build-Abhängigkeiten, Protokolle und Artefakte auf einem dedizierten Datenträger abzulegen.

Erstellen Sie die Verzeichnisse zuerst auf einem eingehängten Build-Datenträger. Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut sein und bereits existieren. Ein nicht verfügbarer Datenträger lässt den Vorgang fehlschlagen; Omnitron erstellt keinen Ersatz-Mount-Pfad und weicht nicht auf das Systemlaufwerk aus. Temporäre Build-Ausgaben verwenden ein eindeutiges privates Verzeichnis unter dem temporären Root-Verzeichnis des Betriebssystems (`TMPDIR` unter macOS/Linux, `TEMP`/`TMP` unter Windows). Jeder Kindprozess erhält dieses private Verzeichnis; regulärer Abschluss, Fehlschlag und Abbruch entfernen es. Ein abrupter Abbruch des Build-Prozesses kann temporäre Daten zurücklassen. Halten Sie den Pfad des temporären Root-Verzeichnisses kurz, wenn Tests Unix-Sockets erstellen. `--keep-source` behält Source-Checkouts, jedoch keine temporären Dateien.

Die Speicherwahl liegt beim Host. Build-spezifische Umgebungs-Overrides können diese Pfade nicht ändern. Eine Änderung des Verzeichnisses migriert keinen bestehenden Katalog: Bewahren Sie dessen Artefakte und Registrierungen auf und stimmen Sie jede Verlagerung mit aktiven Builds und Deployments ab. Ein laufender Controller muss dieselbe Einstellung über seine reguläre, geprüfte Aktivierung erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit dem vom Projekt festgelegten Node-Target und der gepinnten pnpm-Version. Behalten Sie `verifyDepsBeforeRun: error` bei. Ein Symlink auf das gesamte `node_modules`-Verzeichnis eines anderen Checkouts übernimmt auch dessen Workspace-Status und -Verknüpfungen; übereinstimmende Lockfiles allein machen daraus noch keine Installation für diesen Checkout. Nutzen Sie stattdessen gemeinsam den [inhaltsadressierbaren Store](https://pnpm.io/symlinked-node-modules-structure) des Paketmanagers. Führen Sie auf einem frischen Checkout die deklarierten Prüfungen des Projekts normal aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits jedes benötigte Paket enthält. Ein fehlendes Paket stellt eine nicht erfüllte Voraussetzung dar. Behalten Sie das Lockfile, die Integritätsprüfungen für Archive und die erlaubten Build-Skripte unverändert bei. Das direkte Ausführen einer zugrunde liegenden Test-Binary kann bei der Fehlerdiagnose helfen, beweist jedoch nicht, dass der reguläre Einstiegspunkt des Paketmanagers erfolgreich durchlaufen wurde. Native Abhängigkeiten müssen zu der ausgewählten Node-Version, dem Betriebssystem und der Architektur passen.

Prüfungen der Arbeitskopie erfassen die Dateien, die während dieses Laufs vorhanden sind. Committen Sie für ein Release den vorgesehenen Quellcode und verwenden Sie den vorhandenen Builder. Dieser erstellt frische Klone, installiert aus dem eingefrorenen Lockfile und zeichnet die deklarierten Gates und Artefakte auf. Geben Sie für eingebundene (vendored) Framework-Archive deren vollständige Quellrevision und ein lokales Repository an, das diese enthält; der Builder reproduziert und verifiziert deren Bytes. Die Reproduktion führt das vom Framework deklarierte `pnpm run build` einschließlich aller zusätzlichen Generierungs- und Deklarationsschritte aus, wobei Lesezugriffe auf den Turbo-Cache deaktiviert sind. Eine unvollständige Liste von Tasks wird dabei nicht als Ersatz herangezogen. Das Ergebnis muss mit dem SHA-512-Hash jedes committeten Archivs übereinstimmen, bevor die Anwendungsinstallation oder Gates ausgeführt werden. Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler über das Workspace-Lockfile auf. Halten Sie für ein historisches SDK die von dieser Revision benötigten Build-Tools im `PATH` des isolierten Builders bereit. Wenn dessen Build-Skripte `npx` aufrufen, binden Sie die mit der gepinnten Node.js-Distribution gebündelte npm-CLI ein. Führen Sie den deklarierten Build des Pakets im selben Image, mit demselben `PATH` und derselben Netzwerkrichtlinie aus, bevor Sie das vollständige Release qualifizieren. Der Beleg für den vollständigen Build identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungsregistrierungen und -ausgaben aus der Registry eines laufenden Controllers heraus. Erstellen Sie für den Versuch ein neues Verzeichnis, lassen Sie dessen Daemon gestoppt und verwenden Sie für beide Befehle dasselbe Verzeichnis:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält und auch in einem Monorepo verschachtelt sein kann. Deklarieren Sie Gates entweder über `omnitron.release.gates` in der `package.json` des Workspaces oder über dessen vorhandene `scripts/gates.mjs` (die ein regulärer Git-Blob im gepinnten Commit sein muss), niemals über beide. Das optionale Feld `omnitron.release.gateTimeoutMinutes` ordnet deklarierten Namen in `omnitron.release.gates` ganzzahlige Minutenfristen zu (`1..1440`, Standard `120` Minuten, aufgezeichnet in jedem `GateOutcome.timeoutMs`). Der Builder verifiziert Gate-Namen, Timeouts, `omnitronEsbuildRecovery`-Git-Inputs und Skriptinhalte in der `package.json` – sowie Vorhandensein und Typ von `scripts/gates.mjs` – nach der Installation und vor **jedem** Gate-Skript gegen den gepinnten Git-Commit, sodass Lifecycle-Hooks die Gate-Richtlinie nach dem Checkout nicht verändern können. Ist keines von beiden vorhanden, vermerkt das Manifest `not-run`; ein Artefakt ist kein Beleg dafür, dass Tests bestanden wurden. `OMNITRON_HOME` isoliert den Controller-Status, jedoch keine Testdatenbanken, Anwendungsports oder externen Dienste. Konfigurieren Sie diese für die Prüfungen des Projekts separat.

### Auflösungssemantik des Paketmanagers beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüftes Release bewahrt den aus seinem eingefrorenen Lockfile installierten Produktions-Abhängigkeitsgraphen. Die Build-Wiederverwendung hasht die wirksamen pnpm-Override-Regeln, deren Reihenfolge sowie die Inhalte lokaler Override-Archive. Versionsqualifizierte Dateien, Aliase, Parent-spezifische Selektoren und entfernte Abhängigkeiten fließen somit in dieselbe Build-Identität ein, ohne in die Regeln eines anderen Paketmanagers umgewandelt zu werden. Eine Änderung der Archiv-Bytes unter demselben Pfad macht die Wiederverwendung ungültig; ein identischer Checkout unter einem anderen temporären Pfad hingegen nicht. Lokale Override-Archive müssen innerhalb des ausgewählten Workspaces verbleiben und ihre verifizierten Bytes behalten.

Ein mit npm installierbares Source-Bundle ist ein anderes Ausgabeformat. Die darin unterstützten Override-Formen sind enger gefasst. Insbesondere zielt `parent>child` bei pnpm auf eine unmittelbare Kind-Abhängigkeit ab, während ein verschachteltes Override in npm auch tiefere Nachfahren betrifft. Omnitron lehnt eine nicht unterstützte Konvertierung ab, anstatt deren Wirkung auszuweiten. Versionsqualifizierte lokale Archive erfordern ebenfalls den geprüften Release-Pfad:

```bash
omnitron release build <project>
```

Dies verpackt den verifizierten installierten Graphen für das ausgewählte Target. Die Zulassungsprüfungen für Quellcode, Lockfile, Archive oder Runtime werden dadurch nicht gelockert. Siehe die native [pnpm-Override-Semantik](https://pnpm.io/settings/dependency-resolution#overrides) und die [npm-Bundle-Override-Semantik](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten trennen {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden in der CLI, der Console und exportierten Manifesten zu öffentlichen Build-Herkunftsnachweisen (Provenance). Verwenden Sie für die Authentifizierung einen Git-Credential-Helper oder einen SSH-Agenten. Release-Builds lehnen Remote-URLs, die HTTP-Benutzerinformationen, Passwörter, Query-Parameter oder Fragmente enthalten, ab, noch bevor diese Adressen geklont oder aufgezeichnet werden. Reguläre SSH-Benutzernamen und lokale Repository-Pfade bleiben weiterhin unterstützt.

Ein vorhandenes unsicheres oder fehlerhaft formatiertes Manifest wird mit einem sicheren Ablehnungsgrund als **invalid manifest** gemeldet; es wird nicht als unvollständiger Build dargestellt. Der Katalog hält dessen Rohmetadaten einschließlich eingebetteter Producer-Manifeste zurück. Die Zulassungsprüfung kontrolliert dieselben Identitäten, ohne deren gepinnte Bytes zu verändern. Stellen Sie ein verifiziertes Originalmanifest wieder her oder erstellen Sie ein neues Release mit einem Remote ohne Zugangsdaten; das Bearbeiten eines ausgewählten Manifests macht dessen Digest ungültig.

### Unabhängige Projektvorgänge {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder unter **Releases → Build** in der Console einreichen. Beide übermitteln den Auftrag an denselben Netron-Dienst. Die zurückgegebene Job-ID identifiziert den Vorgang clientübergreifend. Wenn der Client geschlossen wird, bleibt der Job unter der Überwachung des Controllers.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Werkzeuge, Build-Slots und die Veröffentlichungsunterstützung zu prüfen. Der Build-Dialog der Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit einem einzelnen exklusiven Builder. Verschiedene Projekte können gleichzeitig bauen. Eine doppelte Einreichung wird unter Angabe der vorhandenen Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Der Controller startet standardmäßig bis zu zwei Builds parallel bzw. einen auf einem Builder mit nur einer CPU. Setzen Sie `releaseBuildConcurrency` in der Instanzkonfiguration passend zur Kapazität von CPU, Arbeitsspeicher, Datenträger und Testdiensten. Weitere Projekte warten in der Reihenfolge ihrer Einreichung. Das Abbrechen eines in der Warteschlange stehenden Jobs entfernt diesen vor der Installation oder Ausführung. Jeder laufende Job verfügt über ein eigenes Quellverzeichnis, eigene Logs, eigene Prozessgruppen und ein eigenes Abbruchsignal.

In der Warteschlange stehende und laufende Jobs erscheinen in der Ansicht **Releases** des Projekts. Der globale Workspace zeigt aktive Jobs projektübergreifend an. Operatoren können einen Job abbrechen. Viewer können dessen Fortschritt einsehen. Umgebungs-Overrides erfordern Administratorzugriff. Die Job-Historie bewahrt die Namen der Umgebungsvariablen auf und lässt deren Werte weg. Nach einem Neustart des Controllers stellt ein finales Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Inspektion bereit. Reichen Sie einen neuen Job ein, um ihn erneut auszuführen.

#### Ein qualifiziertes Release bereitstellen {#deploy-a-qualified-release}

Bauen Sie auf einer Maschine, die zum Ausführungsziel passt – einschließlich Node-Executable, ABI und libc. Der Vordergrund-Einstiegspunkt `release build` unterstützt isolierte CI-Builder ohne laufenden Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Writer adressieren jede Payload anhand ihres SHA-256-Hashes und schreiben einen Index im Format 2 mittels bedingtem S3-PUT fest. Gleichzeitige Publisher mit unterschiedlichen Builds unter derselben ID können die erfolgreiche Payload nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Reader verifizieren jede Payload und das Manifest, bevor sie das Release installieren.

Aktualisieren Sie die Controller, die in einen gemeinsamen Store veröffentlichen oder daraus abrufen, bevor Sie Schreibvorgänge im Format 2 aktivieren. Aktuelle Reader akzeptieren auch Format 1. Ein unveränderter Legacy-Index bleibt im Format 1. Das Aktualisieren seines Inhalts oder das Auslösen einer Reparatur veröffentlicht einen verifizierten Format-2-Snapshot. Bereits installierte Anwendungen verwenden ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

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

**Releases → Build a release** bietet **Publish verified build to shared store** an, wenn der Controller ein konfiguriertes Ziel meldet. Beide Clients reichen denselben Job ein. Die Veröffentlichung beginnt, nachdem alle Gates bestanden wurden und die angeforderten Artefakte gebaut sind. Der finale Beleg enthält den SHA-256-Hash des Index. Falls ein Controller die Antwort verliert, prüfen Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Vordergrund-Build ausführen und sein geprüftes Verzeichnis mit `release push` von einer konfigurierten Maschine aus veröffentlichen.

**Releases → Deploy** und der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die initiale Prüfung erfolgt schreibgeschützt. **Fetch and verify** überträgt ein fehlendes Release in den Controller-Katalog und wiederholt die Ziel-Zulassungsprüfung. Die Vorbereitung stellt außerdem die installierten Archive für einen lokalen Stack bereit (Staging). Operatoren auf verschiedenen Stacks, die dasselbe fehlende Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt zur Untersuchung erhalten. Ein explizites `stack start --release` kann selbst aus dem konfigurierten Store abrufen. Die automatische Wiederaufnahme verwendet die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und die Console laufende Node- und Anwendungsbeobachtungen für das ausgewählte Projekt, den Stack und das Release an. Der Dialog kann den Stack öffnen, während die Ausführung weiterläuft. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließt den Start noch nicht ab. Prüfen Sie nach dem Deployment die Startbelege und die Anwendungsbereitschaft. Ein Rollback verwendet das vorherige verifizierte Release über dieselben Zulassungs- und Startvorgänge. Prüfen Sie die Datenbankkompatibilität und bewahren Sie einen stackspezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten verändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Nodes deployen Projekte unabhängig voneinander. Unveränderliche Deployments warten bis zu fünf Minuten auf einen identifizierten Writer auf einem gemeinsam genutzten Node. Setzen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration auf einen Wert von 0 bis 1800. Null meldet einen Ressourcenkonflikt sofort. `stack progress` und die Deployment-Ansicht der Console zeigen den belegten Node sowie den Stack an, der ihn hält. Andere belegte Nodes werden während des Wartens freigegeben. Vor der ersten Änderung nach einem Konflikt erfolgt eine erneute Zulassungsprüfung. Ein unaufgelöster Remote-Befehl erfordert eine Inspektion. Alle Ziel-Nodes müssen erreichbar sein, um ihre Leases für ein unveränderliches Deployment zu erwerben.

Das Design der Control-Plane beschreibt die Eigentumsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Audit und Design für Multi-Projekt-Deployments](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrationsherkunft prüfen {#inspect-migration-provenance}

Ein Anwendungsartefakt erfasst sein zugehöriges Git-Paket in
`artifacts[].packageSource`. Die Zuordnung `migrations` identifiziert verfolgte
Migrationsdateien; `migrationPrograms` identifiziert die explizit deklarierten
Einstiegsmodule, einschließlich Registries, deren Dateinamen kein `migrations`
enthalten.

Jeder deklarierte Eintrag erfasst den Quellpfad, den Git-Blob und den
SHA-256-Hash sowie den kompilierten Pfad und den SHA-256-Hash aus dem
tatsächlich gepackten Abschluss (Closure). Der Builder verwendet dieselbe
Datenbank-Zuständigkeit und dieselben Stack-Überschreibungen wie beim Deployment.
Mit `--for <stack>` erfasst er die Deklarationen dieses Stacks. Ohne einen
ausgewählten Stack kombiniert er die konfigurierten Stacks und lehnt
widersprüchliche Bindings ab. Er prüft physische Dateien und committete
Quellbytes, ohne Anwendungs- oder Migrationscode auszuführen.

Die Programmherkunft beweist weder, welche Migrationen in einer Datenbank
ausgeführt wurden, noch inventarisiert sie jede importierte Quelldatei. Eine
Registry kann sich beim Hinzufügen einer Migration ändern; ihr Fingerprint ist
von der unveränderlichen Migrationsdatei-Zuordnung getrennt. Der gemeinsame
Kysera-Runner bleibt dafür verantwortlich, angewendete Migrationsinhalte mit der
Datenbankhistorie abzugleichen. Importierte Anwendungen behalten die
Aufzeichnungen des Erstellers bei. Fehlende Aufzeichnungen in einem älteren
Artefakt bedeuten **unbekannt**, und eine leere Migrationsdatei-Zuordnung beweist
nicht das Fehlen von Migrationsprogrammen.

### Ein Archiv prüfen, ohne es auszuführen {#inspect-an-archive-without-running-it}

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
unabhängig vom inspizierten Store. Das Ergebnis enthält das Consumer-Artefakt,
seinen ursprünglichen Producer und sein Ziel, die verifizierte Closure sowie die
Größe und den SHA-256-Hash jeder angeforderten Datei. Der Standard-Store lässt
sich über `releasesRoot` überschreiben.

Die Inspektion nutzt das Laden von Releases, die begrenzte Extraktion und die
vollständige Closure-Verifizierung erneut. Sie akzeptiert ein Ziel, das sich
von der Prüfmaschine unterscheidet, importiert niemals Anwendungscode, startet
keinen Owner und protokolliert keine Installation. Angeforderte Dateien müssen
physische reguläre Archivmitglieder sein. Das Hashing erfolgt per Streaming;
`includeContents` erlaubt optional höchstens 4 MiB pro Datei und 16 MiB pro
Anfrage. Zusätzlich zum Start-Einstiegspunkt können bis zu 64 Dateien angefordert
werden. Private temporäre Kopien werden sowohl bei Erfolg als auch bei
Fehlschlag entfernt. Die bestehenden Ressourcenlimits des vollständigen
Baum-Prüfers gelten weiterhin.

Dies belegt die Integrität gegenüber dem vertrauenswürdigen Manifest, nicht
jedoch eine Deployment-Berechtigung, bestandene Release-Gates, das
Anwendungsverhalten oder die Migrationssicherheit. Ein Legacy-Archiv ohne
protokollierten kompilierten Start-Einstiegspunkt, ohne Closure oder ohne Ziel
wird abgelehnt. Der gemeinsame Loader prüft alle Archive im ausgewählten Release,
sodass ein fehlendes oder beschädigtes Geschwisterartefakt die Inspektion
ebenfalls ablehnt.

### Das Ausführungsziel abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält seinen kompilierten Code,
Produktionsabhängigkeiten, installierte optionale Pakete und aufgelöste
Peer-Dependencies. Erstellen Sie es mit dem Zielbetriebssystem, der
Zielarchitektur, dem Node-Binary und der Ziel-libc.
`omnitron release show <release>` und **Releases → Built with** zeigen das Ziel
an. Ältere Manifeste zeigen *Target not recorded* an. Die JSON-Ausgabe enthält
außerdem den Digest der Node-Programmdatei.

Die Anwendung besitzt ihr vollständiges SDK und ihren Bootstrap-Adapter selbst.
Sowohl die lokale als auch die Remote-Installation bewahren denselben
archivierten Abhängigkeitsgraphen: Paketbytes, Peer-Dependencies, optionale
Abhängigkeiten und Modulidentitäten bleiben genau jene, die durch den Build
zugelassen wurden. Ein unabhängig aktualisierter Owner stellt die
Prozessüberwachung und die exakte Node-Programmdatei bereit; er ersetzt nicht die
Titan- oder Omnitron-Pakete der Anwendung. Der Commit des Anwendungs-SDKs und
der Commit des Owners sind getrennte Identitäten und können voneinander
abweichen.

Beide Pfade nutzen dieselbe begrenzte Archivextraktion und
Closure-Verifizierung. Vor der Ausführung prüfen sie Archiv-Digest und -Größe,
den kompilierten Start-Einstiegspunkt, den privaten Paketgraphen, die
vollständige Nutzlast, das Ziel sowie die zulässigen Node-Optionen. Die geprüfte
Auslieferung erfolgt offline, ohne Abhängigkeiten zu installieren oder den
Graphen neu zu binden. Eine Abweichung lehnt den Vorgang unter Angabe der
Ursache ab; erstellen Sie das Artefakt für das erforderliche Ziel neu oder
korrigieren Sie die deklarierte Eingabe, statt ein installiertes Archiv zu
verändern.

Die Remote-Zulassung und die geprüfte Auslieferung verwenden dieselbe
authentifizierte native Owner-Probe. Sie prüft den registrierten Supervisor, den
laufenden Prozess, die versiegelte Runtime und das private Netron-Protokoll 1
für residente Ausführung. Die Probe misst das Ziel mit der tatsächlichen
Node-Programmdatei des Owners, unabhängig vom Controller und der
SSH-Login-Shell. Die Zulassung vergleicht Plattform, Architektur, Node-Version,
natives ABI, den SHA-256-Hash der Programmdatei und die libc mit dem Ersteller
jedes Artefakts. Ein übereinstimmender Framework-Commit kann diesen Nachweis
nicht ersetzen; unterschiedliche Framework-Commits sind zulässig.

Das empfangende Backend stellt den Extraktor aus seiner attestierten Runtime
bereit; der Owner liefert das Execution-Binding. Owner-ID, PID und
Controller-Epoche werden vor Auslieferung, Registrierung und Start geprüft. Ein
unbekanntes Protokoll, ein gekoppelter Daemon oder eine geänderte Berechtigung
lehnen den Vorgang ab. Diese Prüfungen wahren die bestehenden Anforderungen an
Rollen und Empfänger-Fencing; sie bilden keine knotenübergreifende Transaktion.
Ein älterer Owner kann das eigene kompatible SDK seiner Anwendung ausführen,
ohne neuere Fähigkeiten für Startquittungen (Launch Receipts) zu beanspruchen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit dem
im Archiv erfassten Wert übereinstimmen. Zusätzliche Modulpfade, Loader und
Preloads können nicht attestiert werden. Die Release-Bootstrap-Verifizierung
prüft Git-Trees in begrenzten Batches, die Verifizierung eingefrorener
Anwendungen berechnet `treeSha256` in einem einzigen Durchgang (und klassische
Starts überspringen eine redundante Verifizierung vor der Introspektion), und
nach dem Start prüft der Owner den Anwendungseinstiegspunkt, die Runtime sowie
den installierten Dateibaum. Anhand der Startquittung können CLI und Console die
Auslieferungshistorie von dem Release unterscheiden, das ein Prozess tatsächlich
ausführt.

### Einen Remote-Start nach verlorener Antwort interpretieren {#remote-start-evidence}

Eine unterbrochene Verbindung lässt zwei getrennte Fragen offen: Hat der empfangende Knoten die Anwendung gestartet? Kann der Controller bestätigen, welches Release ausgeführt wird? Prüfen Sie die Startquittung des Empfängers, die Anzahl der aktiven Anwendungen und den Anwendungszustand (Health), bevor Sie einen Start wiederholen.

Der Controller kann nach dem Verlust einer SSH-Antwort die bereichsbezogene Diagnose des Empfängers auslesen. Sie unterscheidet zwischen einem ausstehenden Ergebnis, einer Zeitüberschreitung, einer verlorenen Daemon-Verbindung und einer geänderten Konfiguration. Ein teilweiser Start kann die Anzahl der aktiven Anwendungen enthalten. Die rohe CLI-Ausgabe verbleibt auf dem empfangenden Knoten.

Das Provisioning kann bis zu zwei Minuten warten, wenn die einzigen noch nicht abgeschlossenen Prüfungen die ersten Docker-Health-Probes sind. Es prüft dieselben Container-Identitäten und das vollständige Provisioning-Ergebnis vor der Anwendungsinstallation.

### Einen lokalen Stack pinnen {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout
vorhalten. Sein ausgewähltes Release identifiziert das Archiv und das Manifest,
die für künftige Starts verwendet werden. Die Konfiguration des registrierten
Projekts liefert weiterhin seine Arbeitsverzeichnisse, Umgebung, Datenpfade und
Infrastruktur. Ein Stack, für den noch nie ein Release ausgewählt wurde, startet
weiterhin aus seinem Arbeitsbaum.

Die Zulassung vergleicht die Quelleingaben der Konfiguration mit dem
Release-Commit. Relative Importe können Geschwisterkonfigurationen oder
gemeinsam genutzte Dateien an beliebiger Stelle in demselben Repository
erreichen; diese Dateien und ausgelieferte Konfigurationsverzeichnisse nehmen an
der Prüfung teil. Ein verwendeter symbolischer Link und sein aufgelöstes Ziel
nehmen beide teil: Eine Änderung nur des Links kann nicht unbemerkt eine andere
Konfiguration mit identischen aktuellen Bytes auswählen. Jeder verwendete Link
muss getrackt sein, einschließlich Links in Verzeichnispfaden; sein aufgelöstes
Ziel muss innerhalb desselben Repositorys bleiben und darf keine ignorierte
Quelleingabe sein. Dieselben Regeln gelten für Links, die von ausgelieferten
Konfigurationsdateien verwendet werden. Nicht getrackte oder ausbrechende Links,
ignorierte Ziele, importierter Code außerhalb des Repositorys sowie Quellen
innerhalb eines Git-Submoduls ohne eigenes verifiziertes Binding führen zur
Ablehnung der Zulassung.

Ein Fehler bei der Eingabeinventarisierung stoppt die Vorbereitung; er
verkleinert nicht stillschweigend die Menge der geprüften Dateien. Gewöhnliche
ignorierte Laufzeitdateien, wie etwa maschinenlokale Secrets, die explizit von
der Konfiguration gelesen werden, bleiben Laufzeiteingaben, deren Bytes nicht
gegen den Release-Commit verifiziert werden. Diese Ausnahme macht weder
ignorierten importierten Code noch das ignorierte Ziel eines verwendeten Symlinks
zulässig. Eine Quellquittung (Source Receipt) attestiert nicht jede externe Datei
oder jeden externen Dienst, den vertrauenswürdiger Konfigurationscode lesen
kann.

1. Erstellen Sie das Projekt-Release für das lokale Ausführungsziel. Jede
   Anwendung benötigt einen gepackten Einstiegspunkt und einen vollständigen
   Produktionsabhängigkeitsgraphen. Bootstrap-Anwendungen müssen ihren eigenen
   kompatiblen Titan- und Omnitron-Adapter auflösen. Standardmäßig ist der
   gepackte Bootstrap `dist/bootstrap.js`. Setzen Sie `releaseEntry` der
   Anwendung, um eine andere kompilierte JavaScript-Datei innerhalb ihres
   Pakets auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>`
   aus. Die Vorbereitung prüft die Archive und stellt sie in einem privaten
   Verzeichnis bereit (Staging). Sie kann ausgeführt werden, während der Stack
   Traffic bedient. Eine erfolgreiche Vorbereitung kann `prepared: true`,
   `ok: false`, `state: "requires-stop"` melden. Die Dateien sind bereit, aber
   aktive Anwendungen verwenden noch den bisherigen Code. Bei einem unabhängig
   betriebenen lokalen Stack bedeutet `declarations: "refresh-required"`, dass
   der Controller Deklarationen von genau diesem Kandidaten benötigt, bevor er
   die Erhaltung prüfen kann. Ein Administrator führt
   `omnitron topology refresh <project> <stack> --release <release>` aus,
   während das aktuelle Deployment läuft. Prüfen Sie etwaige Erfassungsfehler
   pro Anwendung. Prüfen Sie die Zulassung erneut und führen Sie
   `stack start <project> <stack> --release <release> --infrastructure preserve
   --dry-run` aus, um die tatsächlichen Ressourcen vor dem Planen des Stopps zu
   überprüfen. Eine Platzierung, die einen Stopp erfordert, meldet weiterhin
   diesen Zustand.
3. Notieren Sie die aktuelle Auswahl aus
   `omnitron --json stack status <project> <stack>` und vereinbaren Sie ein
   Wartungsfenster für die Anwendungen. Um Datenbanken und andere
   Stack-Container weiterlaufen zu lassen, prüfen Sie
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und
   führen Sie dann denselben Modus mit `--review <digest>` aus. Dies stoppt die
   Anwendungen, deaktiviert die automatische Wiederaufnahme und bewahrt die
   Infrastruktur-Zuständigkeit sowie das ausgewählte Release. Bestätigen Sie
   jede Stopp-Quittung, bevor Sie fortfahren. Lassen Sie
   `--keep-infrastructure` nur dann weg, wenn der geprüfte Plan das Entfernen
   von Containern vorsieht. Halten Sie das vorherige Release oder den
   Arbeitsbaum für eine Wiederherstellung bereit.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus.
   Prüfen Sie die Anwendungsbereitschaft und quellenspezifische Health-Checks.
   Ein anschließender einfacher Start, einschließlich der
   Controller-Wiederherstellung, wählt dasselbe Manifest aus. Projekt-Reloads
   behalten den physischen Release-Einstiegspunkt bei.

Der Controller speichert die ausgewählte ID und den Manifest-SHA-256-Hash in
SQLite. Der Owner hält die Anwendungen im Fencing-Zustand, während sich ihre
Definitionen ändern. Wenn der Owner während des Wechsels eine Bestätigung
verliert, prüfen Sie den Stack, bevor Sie einen expliziten Start zum Abschluss
des Vorgangs auslösen. Geänderte oder fehlende Release-Inhalte blockieren den
Start.

Bevor Sie die Absturzwiederherstellung des Controllers testen, prüfen Sie, ob
`execution.recovery.status` für die neue Generation auf `ready` steht. Das
Stoppen oder Starten einer Anwendung macht das vorherige Zertifikat ungültig.
Ein Absturz vor dem nächsten Zertifikat führt dazu, dass der residente Owner
seine Anwendungen weiter bedient und der Supervisor auf den Abgleich
(Reconciliation) wartet. Siehe [Wiederherstellung nach einem
Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Für ein Rollback vergewissern Sie sich, dass die betroffenen Anwendungen
gestoppt sind, und führen denselben Startbefehl mit der vorherigen Release-ID
aus. War der Arbeitsbaum die ursprüngliche Quelle, verwenden Sie
`omnitron stack start <project> <stack> --working-tree`. Diese Wahl wirkt sich
auf spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge und
Ereignisse, die während der Ausfallzeit eingetroffen sind, erfordern einen
eigenen Kompatibilitäts- und Wiederherstellungsplan. Ein Code-Rollback stellt
diese Daten nicht wieder her.

Ein lokales Pinning erfordert einen verbundenen unabhängigen Execution-Owner
unter macOS oder Linux sowie den zur Build-Zeit erfassten Digest der
Node-Programmdatei. Eine Zuordnung, die einem anderen Controller gehört,
übernimmt ihr Release von diesem Controller. Ein lokales Gateway, das ein
veränderliches statisches Verzeichnis aus dem Arbeitsbaum ausliefert, kann diese
Release-Auswahl nicht nutzen. Eine Anwendung, die auf ein Skript oder einen
Symlink außerhalb des Archivs angewiesen ist, muss diese Abhängigkeit zunächst
paketieren, bevor sie gepinnt werden kann.

### Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, denselben geprüften Stopp und denselben expliziten Start, wenn ein lokaler Stack Anwendungen hinzufügt oder entfernt. Ein nicht gepinnter Entwicklungs-Stack nutzt denselben Owner-Vertrag mit seiner registrierten Konfiguration. Der Owner muss `stoppedStackReconciliation@1` ankündigen. Der CLI-Befehl `stack prepare-release` sowie die Release-Aufnahme in der Console zeigen an, welche beibehaltenen Registrierungen stillgelegt werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das ausgewählte Release ändert.

1. Bewahren Sie die vorherige Konfiguration, das vorherige Release und den Plan zur Datenwiederherstellung auf. Bereiten Sie die neue Konfiguration und das neue Release vor, einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der Skript-Hash eines gemeinsam genutzten Workers allein pinnt nicht das von ihm importierte SDK.
2. Prüfen und vollziehen Sie einen Stopp des **gesamten alten Stacks**. Sein beibehaltener Bestand umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden. Verwenden Sie `--keep-infrastructure`, wenn dessen Datenbanken und andere Container erhalten bleiben müssen.
3. Starten Sie das neue Release explizit. Der Owner verifiziert die exakten gestoppten Generationen, gibt veraltete Source-Watches frei, aktualisiert beibehaltene Definitionen und legt Registrierungen außerhalb des Zielgraphen still. Anschließend lässt er den regulären, nach Abhängigkeiten geordneten Start zu. Logs, Artefakte und Infrastruktur bleiben erhalten.
4. Überprüfen Sie das beobachtete Release und den Zustand jeder Anwendung. Nach einer Unterbrechung des Controllers prüfen Sie den tatsächlichen Owner-Zustand und wiederholen Sie den ausgewählten Start explizit. Eine Kaltwiederherstellung liest dieselbe SQLite-Auswahl. Boot-Vorgänge und automatische Wiederaufnahmen entfernen beibehaltene Anwendungen niemals eigenständig.

Für ein Rollback stoppen Sie den aktuellen Stack, stellen die vorherige Konfiguration wieder her und wählen explizit dessen vorheriges Release aus. Zuvor stillgelegte Registrierungen werden aus diesen ursprünglichen versiegelten Artefakten neu erstellt. Ein veralteter Plan, ein unbestätigtes Prozessende, eine unvollständige Operation oder ein fehlgeschlagener dauerhafter Schreibvorgang blockiert den Übergang; dies wird nicht als erfolgreiche Entfernung gewertet.

Für reversible Erweiterungen um eine einzelne Anwendung auf einem Empfänger, der `stoppedStackReconciliation` ankündigt, akzeptieren `omnitron stack check-release` und `omnitron stack start` die Optionen `--infrastructure preserve --add-application <name>` (für eine unabhängige Anwendung ohne Startabhängigkeiten oder Migrationen) sowie `--return-expansion <digest>` (mit `--deployment-review`), um sauber zurückzukehren.

Ein separater Entwicklungs-Stack kann dann HMR bereitstellen, während ein Stack für gemeinsam genutzte Dienste seinen versiegelten Producer-Graphen behält. Das Aufteilen eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller Anwendungen, die zu diesem alten Stack gehören. Dies bietet keinen dauerhaften öffentlichen Stopp oder eine Quellenauswahl pro Anwendung und macht einen Wechsel des gesamten Stacks ohne Prüfung der betroffenen gemeinsam genutzten Dienste nicht sicher.

### Entwicklungsmodus und ein ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Arbeitsbaum oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht automatisch, dass der laufende Code aus diesem Checkout stammt. Prüfen Sie die beobachtete Release-Identität und den Einstiegspunkt jeder Anwendung. Ein paketierter statischer Webserver führt kein Vite aus und bietet kein HMR; Änderungen im Checkout können diesen Server nicht aktualisieren.

Die aktuelle persistente Auswahl gilt für den **gesamten Stack**. `stack start --working-tree` ändert spätere Starts für alle seine Anwendungen und erfordert einen geprüften Stopp dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften Wechsel zwischen Arbeitsbaum- und Release-Code pro Anwendung. Ersetzen Sie keine installierte Nutzlast und definieren Sie keinen Owner-Eintrag privat neu, um dies zu simulieren: Dadurch wird die Auswahl umgangen, und die Änderung kann bei einer Wiederherstellung verloren gehen.

Ein zuverlässiger Übergang pro Anwendung erfordert dieselbe persistierte Quellenauswahl bei Start, Reread und Diagnose zusammen mit einem auf die ausgewählten Anwendungen begrenzten Owner-Übergang. Er muss andere Prozessidentitäten bewahren, eine Unterbrechung des Controllers überstehen und die vorherige Quelle für ein Rollback beibehalten. Solange dieser Vertrag nicht implementiert und qualifiziert ist, darf ein Stack mit gemeinsam genutzten wissenschaftlichen oder produktiven Diensten nicht als Frontend-Korrektur in den Entwicklungsmodus geschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine Anwendung aus einem unabhängig gebauten Producer-Release pinnen. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Ermitteln Sie dessen ID und den exakten `manifestSha256`-Wert mit `omnitron --json release show <release-id>`; die Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256**. Tragen Sie beide Werte in der Consumer-Konfiguration ein:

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

Bauen Sie den Consumer über den regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, die Archivgröße und den Digest, den eingefrorenen Einstiegspunkt, die Paketquelle und das Ausführungsziel. Ein altes Archiv ohne diese Einträge kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; es baut weder das Archiv neu noch ersetzt es das SDK des Producers. Der Consumer führt die exakten Bytes des Producer-Manifests sowie dessen Archiv mit sich, sodass er eigenständig bleibt, falls das eigenständige Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz und ihre unabhängigen Gate-Ergebnisse.

Klappen Sie unter **Releases → Artifacts** die Quelle einer Anwendung auf, um deren Producer-Repository und -Commit, SDK-Commit, Ziel und Manifest-Kette einzusehen. CLI-Text und JSON zeigen dieselbe Herkunft pro Anwendung. Die übergeordneten Quellfelder des Consumers beschreiben weiterhin dessen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen bleiben unter **Deployment state**.

Importierte Anwendungen verwenden derzeit eine verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Programmdatei, die ABI und die Plattform des Producers müssen zum lokalen Execution Owner passen, und dessen eigener Adapter sowie seine Abhängigkeiten müssen im Archiv verbleiben. Sein Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` kann externe veränderliche Daten benennen, darf jedoch keinen Runtime-Code und keine Abhängigkeiten aus einem Entwicklungs-Checkout wieder einführen. Ein `releaseFrom`-Eintrag darf nicht zusätzlich `bootstrap`, `script`, `releaseEntry`, `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung verifiziert den Code, ohne den Bootstrap des Producers auszuführen. Voraussetzungen und Topologiedetails bleiben unbekannt, bis seine Deklaration über den normalen Anwendungslebenszyklus verfügbar ist; ein unaufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen Migrationsprüfungen das tatsächliche Producer-Paket und seine vorhandenen Migrationsdateien. Eine fehlende vorherige Herkunft oder geänderte angewandte Migrationen blockieren das Update.

Das Remote-Deployment einer importierten Anwendung wird vor Änderungen an der Bereitstellung oder Registrierung abgelehnt. Dafür sind vom Producer erfasste Deployment-Deklarationen und ein kompatibler Remote-Owner erforderlich; ein lokaler Import gewährt diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket ausführen, ohne eine Startquittung zu melden. Das ausgewählte Release und die geprüften Dateien bleiben nützliche Nachweise, werden aber beide nicht als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einen lokalen Docker-Dienst einbinden {#mount-a-release-artifact-in-a-local-docker-service}

Verwenden Sie `infrastructure.artifactVolumes`, wenn ein Dienst wie beispielsweise ein Gateway Dateien benötigt, die in einem Anwendungsartefakt ausgeliefert werden. Ein Gateway kann zum Beispiel das Verzeichnis `dist/public` einer gepinnten Anwendung namens `web` ausliefern:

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

Deklarieren Sie `web` in `apps`. Setzen Sie `enabled: false`, wenn das Gateway dessen Dateien ausliefert und der Stack keinen Web-Prozess starten soll. Der Release-Builder bindet das referenzierte Artefakt ein, prüft die Mount-Deklaration und zeichnet alle deklarierten Migrationsprogramme auf. Das Bauen des ersten Consumer-Releases erfordert weder einen laufenden Stack noch eine bestehende Consumer-Installation.

Bereiten Sie vor dem Start des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron verifiziert die installierte Nutzlast und bindet deren Verzeichnis schreibgeschützt unter `target` ein. Die Stack-Diagnose in CLI und Console benennt die Anwendung, den Dienst und das Ziel, die noch auf eine Auswahl warten. Die Topologie kann den deklarierten Dienst bereits anzeigen, bevor sein Artefakt installiert ist.

### Die Herkunft der ausgeführten Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/runtime` verwenden, um ihre dauerhaften Ausgaben den für ihren Start zugelassenen Bytes zuzuordnen. Der reguläre Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über Titan Dependency Injection bereit, bevor Eager-Provider initialisiert werden. Dadurch entsteht für Titan selbst keine Abhängigkeit von Omnitron.

`InstalledRuntimeContext` hat zwei explizite Zustände:

| Zustand | Bedeutung | Anwendungsverhalten |
| --- | --- | --- |
| `verified` | Der kompilierte Einstiegspunkt, die installierte Nutzlast, das SDK-Binding, die Node-Programmdatei und die zulässigen Optionen stimmen mit der privaten Installationsquittung überein. | Die Producer- und Consumer-Identität zusammen mit neuer Ausgabe aufzeichnen. |
| `unavailable` | Die Entwicklungsumgebung oder eine Legacy-Installation verfügt über keinen kompatiblen Herkunftsvertrag. | Unbekannte Herkunft melden oder eine Operation ablehnen, die diese voraussetzt. |

Fehlerhafte Metadaten, eine geänderte Nutzlast oder eine nicht übereinstimmende Runtime lösen `RuntimeOriginVerificationError` aus. Diese Fehler werden niemals zu einem nicht verfügbaren Kontext. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Arbeitsbaum behält ihren regulären Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten das Release, das Manifest, das Archiv, den Projekt-Commit und den SDK-Commit des ursprünglichen Producers bei. Der Consumer zeichnet das ausgewählte Release und den Anwendungs-Alias getrennt auf. Lokale Vorbereitung und Remote-Quittungserstellung verwenden dieselbe Herkunftszuordnung. Wenn ein kompatibler Owner ein Consumer-Binding verifiziert, gruppieren CLI und Console dessen Anwendungen unter diesem ausgewählten Release und behalten jeden ursprünglichen Producer in den erweiterten Nachweisen bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise als widersprüchliche Deployments interpretiert. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; Legacy-Startquittungen behalten ihre ursprüngliche Bedeutung.
Remote-Importe unterliegen weiterhin den oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Verifizierung der Start-Nutzlast ist weder eine Startquittung des Prozess-Owners noch eine kontinuierliche Überprüfung des laufenden Arbeitsspeichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie bei einem eigenständigen kompilierten Skript `verifyInstalledRuntime(new URL(import.meta.url))` auf, bevor die Arbeit beginnt. Dies verifiziert den tatsächlichen Skript-Einstiegspunkt; Umgebungsvariablen, der Git-HEAD eines Quellcode-Checkouts und eine Paketversion sind kein Ersatz dafür. Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsen validiert die sechs Identitätsfelder; es lässt kein Artefakt zu und beweist nicht, dass ein Aufrufer wahrheitsgemäße Metadaten geliefert hat.

Bei einem Datensammler sollten Sie eine Ingestion-Sitzung mit diesem Kontext festschreiben, bevor Sie einen externen Stream öffnen, und diese Sitzungsidentität über die nachgelagerte Verarbeitung hinweg bewahren. Etikettieren Sie historische Zeilen oder Nachrichten eines anderen Producers nicht mit der Runtime des aktuellen Aggregators um. Halten Sie fehlende historische Nachweise explizit fest.

### Ein projektspezifisches Release paketieren {#package-a-project-specific-release}

Verwenden Sie den Headless-Einstiegspunkt `@omnitron-dev/omnitron/release-archive`, wenn ein Projekt ein eigenes signiertes Manifest oder native Artefakte hinzufügt. Befüllen Sie ein frisches Staging-Verzeichnis mit freigegebenen Dateien und generieren Sie dann die Hashes, bevor Sie Ihr Manifest hinzufügen.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` lehnt Symlinks ab. Der Archiv-Writer unterstützt außerdem interne relative Verknüpfungen für Abhängigkeitsgraphen, sortiert Einträge, bewahrt Ausführungsbits und entfernt Dateisystem-Zeitstempel. Die exklusive Erstellung schützt ein bestehendes Release, wenn zwei Builder gleichzeitig fertig werden.

## Erstellen und inspizieren {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie seine `pnpm-lock.yaml`. Der
ausgewählte Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem
  Workspace-Importer. Der Controller löst die Registry-Konfiguration des
  Projekts auf, prüft die Originalarchive gegen die SHA-512-Digests des
  Lockfiles, verifiziert deren gemeinsamen Quell-Commit und überprüft die
  installierten Paketdateien. Ein benachbarter Omnitron-Checkout ist nicht
  erforderlich. Archive müssen ein vollständiges `gitHead` enthalten; ältere
  Pakete ohne diesen Nachweis können ihren Framework-Commit nicht belegen.
  Registry-Zugangsdaten gehören in die Konfiguration des Paketmanagers, nicht
  in das Release-Manifest.
- **Eingecheckte Framework-Archive.** Ein Workspace kann lokale
  Framework-Tarballs in Git pinnen. Geben Sie den exakten Quell-Commit über
  `--omni-commit <sha>` an. Der Release-Builder baut diesen Commit unabhängig
  aus der ausgewählten Quelle, vergleicht die Paketinhalte mit den Archiven,
  prüft deren Lockfile-SHA-512-Digests und verifiziert die installierten
  Paketdateien. Weder ein Hosting-Anbieter noch ein Branch-Name ist
  verpflichtend. Ein vom konsumierenden Projekt geschriebenes Manifest kann die
  Paketherkunft nicht allein belegen.
- **Verlinkter Checkout.** Richten Sie Workspace-Links für die
  Framework-Entwicklung auf einen einzelnen Omnitron-Checkout aus. Der
  Controller baut die verlinkten Pakete aus seinem sauberen Klon. Das Mischen
  von verlinkten Framework-Paketen und Registry-Framework-Paketen lässt den
  Build fehlschlagen.

### Build-Ergebnis auslesen {#read-the-build-result}

Ein aufbewahrtes Manifest bedeutet, dass die Paketierung abgeschlossen wurde; es
bedeutet nicht, dass das Release seine Prüfungen bestanden hat. CLI und Console
interpretieren dieselben protokollierten Gate- und Artefaktergebnisse.
`release build` beendet sich nur dann mit **0**, wenn jede protokollierte
Prüfung bestanden wurde und kein Artefakt fehlgeschlagen ist, mit **1** bei einer
fehlgeschlagenen Prüfung oder einem fehlgeschlagenen Artefakt und mit **2**, wenn
Prüfungen fehlen oder unvollständig sind (einschließlich `--skip-gates`, Timeouts
und abgebrochener Prüfungen). Ein Fehlschlag hat Vorrang vor unvollständigen
Prüfungen. Signale und frühere Build-Ausnahmen behalten ihre regulären Exit-Codes
ungleich null.

Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt den
konkreten Gate- oder Artefaktgrund an und bewahrt Release-ID, Manifest, Logs
sowie Einzelergebnisse zur Diagnose auf. Erfolgreiche Build-Prüfungen
autorisieren noch kein Deployment: Ziel-, Quell-, Runtime-, Rollen- und
Lifecycle-Zulassungsprüfungen laufen weiterhin bei der Auswahl des Releases.

### SDK-Quelle auswählen {#choose-an-sdk-source}

Repository-Standort und Vertrauen sind getrennte Belange. Omnitron verwendet Git
statt der API eines Hosting-Anbieters, um die Quellhistorie zu untersuchen.
GitHub, GitLab, private Server, Mirrors und lokale Repositories nutzen denselben
Vertrag. Das Repository des offiziellen Pakets ist ein durch dessen Metadaten
bereitgestellter Standardwert, keine Plattformanforderung.

Halten Sie Projektstandards neben den vorhandenen Release-Gates in der
`package.json` des Workspaces fest:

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
vollständiges `refs/heads/...` erfordert, dass der exakte Commit zu diesem
Branch gehört; ein vollständiges `refs/tags/...` erfordert, dass er diesem Tag
entspricht. Das Weglassen impliziert nicht `main`. Die Konfiguration wird aus dem
ausgewählten Projekt-Commit gelesen. Die Auswahl folgt einer festen Reihenfolge:
ein Build-Override, das eingecheckte `omnitron.framework`, dann die
Repository-Metadaten des im Lockfile fixierten Framework-Pakets. Legacy-Pakete
ohne Repository-Metadaten verwenden das deklarierte Repository des
Builder-Pakets. Die verlinkte Entwicklung nutzt ihren verlinkten Checkout,
sofern keine explizite Quelle ausgewählt wird. Eine ungültige explizite
Konfiguration schlägt fehl, anstatt stillschweigend eine andere Quelle
auszuwählen.

Ein gezielter Override pro Build ersetzt diese Auswahl:

Über Console oder RPC erfordert die Auswahl eines anderen SDK-Repositories oder
die Angabe eines nicht leeren Umgebungs-Overrides eine aktuelle
Administrator-Sitzung sowie einen dauerhaften Audit-Intent, bevor der Build
startet. Quellskripte und Umgebungseinstellungen für Git, Paketmanager oder
Interpreter können Code als Betriebssystembenutzer des Controllers ausführen.
Das Audit protokolliert die Namen der Umgebungsvariablen, niemals deren Werte.
Ein leeres Umgebungsobjekt stellt keinen Override dar. Operatoren können
registrierte Projekte weiterhin mit eingecheckten Quelleinstellungen und der
bestehenden Controller-Umgebung bauen. Die lokale CLI arbeitet mit den
vorhandenen Berechtigungen des aufrufenden Betriebssystembenutzers; die
Umgebungsvalidierung gilt weiterhin.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrationen und Browser-Formulare können dieselbe Anfrage mit der reinen
Funktion `parseFrameworkSource` aus `@omnitron-dev/omnitron/release-source`
validieren. Sie gibt den `FrameworkSource`-Vertrag zurück und lehnt unbekannte
Felder, mehrdeutige Refs sowie Zugangsdaten ab; sie ruft keinen Code ab und
erteilt keine Berechtigung zum Bauen.

Der Build-Dialog in Console stellt dieselben Optionen unter **SDK-Quelle**
bereit. Reguläre Builds benötigen keine zusätzlichen Felder. CLI und Console
melden das ausgewählte Repository, die Ref und den exakten Commit im
Build-Fortschritt. Overrides werden zusammen mit der Build-Anfrage
aufgezeichnet, und das resultierende Manifest speichert das aufgelöste
Repository, den exakten Commit sowie jede erforderliche Ref. Console deaktiviert
Overrides ohne aktuellen Administratorzugriff oder wenn ein älterer Controller
keine Unterstützung meldet; solche Controller behalten ihr bisheriges
Quellenauswahlverhalten bei.
Zugangsdaten müssen im SSH-Agenten oder Credential-Helper von Git verbleiben;
URLs mit Passwörtern oder HTTP-Tokens werden abgelehnt, bevor die Anfrage
protokolliert wird.

Registry-Downloads verwenden die eigene Konfiguration, Authentifizierung und den
HTTP-Client von pnpm. Der saubere ausgewählte Workspace stellt
`pnpm-workspace.yaml` und `.npmrc` bereit; die Benutzerkonfiguration liefert
Zugangsdaten, einschließlich benutzerspezifischer `tokenHelper`-Befehle.
Scope-Registries, TLS- und Proxy-Optionen folgen derselben Rangfolge wie die
eingefrorene Installation. Die Download-Verifizierung führt niemals
Paket-Lifecycle- oder `.pnpmfile`-Hooks aus. Die ursprünglichen komprimierten
Bytes müssen mit dem eingecheckten SHA-512 übereinstimmen, bevor ihre Inhalte
die Paketidentität belegen können.

Betreiben Sie den Controller in einer regulären Umgebung ohne
Git-Repository-/Objekt-Umleitungen wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY`.
Die Quellenverifizierung lehnt diese Overrides ab, da sie verändern können,
welches Repository untersucht wird. Der Release-Executor erbt umgebende
Umgebungsschlüssel. Eine interne Registry-Anfrage, die das Entfernen eines
Schlüssels erfordert, wird abgelehnt, bevor ein Worker gestartet wird; eine
unvollständige Umgebung wird nicht als isolierte Prozessumgebung behandelt.
Git-Credential-Helper und die SSH-Konfiguration bleiben verfügbar.

### Aus lokalen Quellen erstellen {#build-from-local-sources}

Der lokale Git-Checkout des registrierten Projekts liefert den ausgewählten
Commit; ein erreichbarer Projekt-Hosting-Dienst ist nicht erforderlich, um diese
lokalen Eingaben zu klonen. Verwenden Sie explizit ein lokales SDK-Repository,
wenn dessen Commit nur auf der Build-Maschine verfügbar ist:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Der Builder erstellt weiterhin saubere Klone, führt die eingefrorene Installation
sowie die deklarierten Gates aus und verifiziert die Archivinhalte. Vorbereitete
Abhängigkeiten oder eine erreichbare Registry sind erforderlich; die Wahl von
lokalem Git macht fehlende Pakete nicht verfügbar. Bereiten Sie für einen
vollständig offline durchgeführten Build diese Abhängigkeiten und alle
Gate-Fixtures vorab vor.

Die Veröffentlichung der Quellen ist eine gesonderte Beobachtung zur Build-Zeit.
Ein lokales Repository kann eine gültige Build-Eingabe sein, ohne remote
veröffentlicht zu sein. Ein Netzwerkfehler oder eine nicht verfügbare
Abstammungshistorie ist **nicht verifiziert**, kein Beleg dafür, dass ein Commit
unveröffentlicht ist. Zwischengespeicherte Remote-Tracking-Branches allein
belegen noch keine Veröffentlichung. Die Policy `release.requireOnRemote` des
Stacks entscheidet, ob eine bestätigte Remote-Veröffentlichung für das
Deployment erforderlich ist. Wenn sie weggelassen wird oder `false` ist, ist eine
Veröffentlichung keine Voraussetzung; ein Release muss dennoch jede andere
Anforderung erfüllen. Ein explizites `true` bleibt durchgesetzt, auch für
importierte Producer. Quell-Overrides überspringen weder Gates noch
Prüfsummenkontrollen oder diese Policy. Diese Zustände geben niemals an, wo eine
Anwendung ausgeführt wird. Die Offline-Nutzung setzt außerdem voraus, dass die
ausgewählten Quellen, Abhängigkeiten und deklarierten Gates in dieser Umgebung
verfügbar sind.

In Console identifizieren **Releases → Erstellt mit** und der CLI-Befehl
`omnitron release show` die Framework-Quelle und die Paketanzahl. Verwenden Sie
`--json` in der CLI, um die protokollierten npm-Versionen und Integritäts-Digests
zu prüfen. Auf einem Remote-Stack erfordert ein Registry-Release einen
verifizierten Execution-Owner und ein kompatibles Node-Ziel. Sein Anwendungs-SDK
bleibt exakt der vom Producer identifizierte gepackte Graph; es muss nicht
denselben SDK-Commit wie der Owner teilen. Ein Backend-Upgrade allein kann einen
älteren Owner für die Anwendungen zuständig belassen.

Die Release-Zulassung beschafft native Nachweise über dieselben registrierten
SSH-Zugangsdaten, dieselbe Host-Verifizierung und denselben privaten
Netron-Endpunkt wie bei der Installation. Sie leitet die Kompatibilität nicht
aus der öffentlichen Daemon-Version ab und verlangt nicht, dass eine Anwendung
das SDK des Controllers verwendet. Die aktuelle Remote-Prüfung für verwaltete
Owner unterstützt Linux-systemd-Installationen; eine lokale Installation
verifiziert ihren residenten Owner und die native ausführbare Datei auf dem
lokalen Host. Ein geänderter Owner oder Controller-Grant macht den Nachweis
ungültig. Ein nicht erreichbarer Owner, ein unvollständiges Ziel oder ein
gekoppelter Daemon führt noch vor jeder Migration oder jedem Anwendungsneustart
zu einer Ablehnung. Beheben Sie den angegebenen Zustand und wiederholen Sie die
Release-Prüfung; das Ändern eines Build-Stempels stellt keine Kompatibilität
her.

Fixieren Sie `--project-commit`, um einen Build zu reproduzieren. Bei verlinkten
Quellen wählt `--omni-commit` eine Revision aus. Bei Registry-Paketen prüft es
den exakten Commit, der bereits durch deren Archive fixiert ist.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` schließt das statische Bundle für die Gateway-Umgebung dieses
Stacks ein. Das Deployment behält die Build-Verzeichnisse bei, die von laufenden
und gestoppten Gateways eingebunden sind, einschließlich älterer Gateways, die
einen Build direkt einbinden. Ein fehlender `current-<project>-<stack>`-Link
identifiziert keinen anderen Build: Der ursprüngliche Mount bleibt vor der
Aufbewahrungsbereinigung geschützt. Bestehende Browser-Tabs behalten den Zugriff
auf ihre inhaltsgehashten Assets, wenn ein neuerer Build veröffentlicht wird.

`--keep-source` bewahrt die Build-Klone nach erfolgreichem Abschluss auf.
`--skip-gates` protokolliert die Gates als nicht ausgeführt; dies erzeugt kein
verifiziertes Release, das für einen Stack geeignet ist, der diese Gates
erfordert.

Um die vorhandenen Prüfungen des Workspaces als Release-Gates auszuführen,
deklarieren Sie deren Skriptnamen in der `package.json` des Workspaces. Setzen
Sie beispielsweise
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`,
sofern beide Skripte vorhanden sind. Jedes Skript wird der Reihe nach über
`pnpm run` mit einem Zeitlimit pro Gate ausgeführt (`1..1440` ganze Minuten;
nicht aufgeführte Gates verwenden standardmäßig `120` Minuten, und jedes
`GateOutcome` protokolliert `timeoutMs`). Unbekannte Gate-Namen oder Timeouts
außerhalb des zulässigen Bereichs lassen sowohl Vorschau als auch Build
fehlschlagen, und der Builder verifiziert vor jedem Gate erneut die in Git
fixierte Gate-Policy sowie die Skriptinhalte. Ein fehlgeschlagenes oder
unterbrochenes Skript belässt jedes nachfolgende Gate mit der Markierung
`not-run`. Verwenden Sie eine Gate-Definition pro Workspace. Ein Projekt, das
sowohl diese Liste (oder `gateTimeoutMinutes`) als auch `scripts/gates.mjs`
bereitstellt, besteht die Validierung nicht.

Lesen Sie vor dem Deployment die Gate-Ergebnisse und die Artefaktliste. Das
Manifest beschreibt, was gebaut wurde; der Audit-Trail des Daemons beschreibt,
welches Release ein Stack übernommen hat.

## Verstehen, was gebaut wurde und was läuft {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build, der auf mehreren Stacks deployt werden kann; das Erstellen oder Herunterladen startet keine Applikationen. Halten Sie diese Beobachtungen getrennt:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Quell-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozessstatus, Applikationsanzahl und Erreichbarkeit der Nodes |
| Zuletzt aufgezeichnetes Deployment | Der letzte `stack.start`-Audit-Eintrag für diesen Stack |
| Attestierung | Was die Probes gemessen haben, auf welchem Stack und zu welchem Zeitpunkt |
| Git-Publikations-Snapshot | Das zum Build-Zeitpunkt aufgezeichnete Ergebnis der Quell-Publikation; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**. **Deployment state** listet dessen Stacks, die Platzierung, die Anzahl laufender/konfigurierter Applikationen sowie das zuletzt aufgezeichnete Deployment auf. Dieselbe Ansicht erscheint in den Release- und Stack-Details. Stack- und Release-Links verknüpfen diese Ansichten miteinander. Die Artefaktliste zählt den Speicherplatz auf dem Controller innerhalb des ausgewählten Projektfilters. Sie ist keine Zählung aktiver Deployments. **High host load** protokolliert, wenn der Fünf-Minuten-Load-Average eines Build-Hosts nach Abschluss der Prüfungen über dessen CPU-Kernanzahl liegt; die Gate-Ergebnisse bleiben davon getrennt.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6` zwei konfigurierte Stacks, von denen nur der Remote-Stack läuft. Ein historisches Release neben `test` beweist nicht, dass diese Prozesse nach späteren Updates weiterhin diesen Build verwenden. Aktualisierte Owner melden verifizierte Startbelege: Die Release-ID, der ursprüngliche Manifest-SHA-256, der Artefakt-SHA-256, die Launch-ID und der Verifizierungszeitpunkt werden mit jeder Prozessbeobachtung mitgeführt. Die Console zeigt **Launch release verified** nur dann an, wenn jede beobachtete laufende Applikation über vollständige, konsistente Startnachweise verfügt. Fehlende Peers, Legacy-Owner, widersprüchliche Manifeste und gemischte Releases bleiben explizit sichtbar. Ein Beleg identifiziert das beim Start zugelassene Artefakt; er inspiziert nicht fortlaufend bereits in den Arbeitsspeicher geladenen Code. Leiten Sie die Startidentität niemals aus dem letzten Audit-Eintrag, einem Verzeichnisnamen oder einem Build-Cache-Marker ab. Ein nicht erreichbarer Node oder eine fehlgeschlagene Inventarabfrage bleibt unbekannt, nicht gestoppt oder leer. Startbelege vertrauen dem Node, seinem Prozess-Owner und dem lokalen Dateisystem; sie sind keine signierten Remote-Attestierungen gegen einen kompromittierten Host oder einen anderen Prozess mit denselben Rechten des Betriebssystem-Benutzers.

Der Owner meldet außerdem die aktuelle `generation` der Applikation, unabhängig von der `launchId` ihres Belegs. Der gemeinsame Reader verlangt, dass diese übereinstimmen, wenn der Owner eine Generation liefert. Dies umfasst Thread-Worker, Prozess-Pools und reine Worker-Applikationen, die keine einzelne Haupt-PID haben; `pid: null` bedeutet nicht, dass eine solche Applikation gestoppt wurde. Ein Austausch von Kindprozessen macht den aktuellen Beleg ungültig. Bei installierten Applikationen wiederholt der automatische Austausch vor dem Spawnen die ursprüngliche Verifizierung von ausführbarer Datei und Loader-Umgebung. Sobald sich die Mitgliedschaft stabilisiert hat, prüft der Owner das installierte Release erneut und bestätigt nur exakt jene aktiven Supervisor-Kindprozesse und Pool-Worker, die während dieser gesamten Prüfung beobachtet wurden. Eine geänderte Datei, eine fehlgeschlagene Zulassung, ein fehlender Worker oder ein gleichzeitiger Stopp hält den Grund explizit auf **unreported**. Normales Worker-Recycling kann daher wieder einen verifizierten Beleg erlangen, ohne die gesamte Applikation neu zu starten. Eine teilweise abgeschlossene Größenänderung kann die tatsächlichen Mitglieder bestätigen; Readiness und die angeforderte Worker-Anzahl bleiben getrennte Beobachtungen.

Eine veraltete oder fehlerhafte Generation lässt sich nicht durch eine positive PID retten. Ältere Owner ohne Generation behalten ihre PID-basierte Auswertung bei; Applikationen ohne Haupt-PID bleiben **unreported**, bis ein aktualisierter Owner ihren Start beobachten kann. Ein Backend-Update allein kann diesen fehlenden Nachweis nicht nachträglich erzeugen. Bei verteilten Stacks trägt jedes physische Replikat seine eigene Generation und seinen eigenen Beleg; eine aggregierte Zeile ersetzt niemals ein nicht verfügbares Replikat.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Dieser schreibgeschützte Befehl nutzt dasselbe Modell wie die Console. Exit-Code `0` bedeutet, dass die verfügbaren Beobachtungen den Bericht auflösen; `2` bedeutet unvollständige Nachweise, einschließlich eines nicht gemeldeten aktuellen Releases oder einer nicht verfügbaren Historie bzw. eines nicht verfügbaren Inventars; `1` bedeutet einen Befehlsfehler. JSON trennt `inventory`, `history` und `runningRelease` pro Stack. Die älteren `list`- und `show`-JSON-Ausgaben behalten `deployedOn` aus Kompatibilitätsgründen bei und kennzeichnen dessen Bedeutung mit `deploymentEvidence: "audit-history"`.

Wenn Startnachweise fehlen oder sich eine Installation geändert haben könnte, verwenden Sie **Inspect installed files** in der Zeile „Deployment state“ des Stacks oder `--inspect-installed` in der CLI. Dies ist eine explizite, schreibgeschützte Operation, die Viewern zur Verfügung steht; sie läuft niemals während des Status-Pollings und startet niemals Applikationen neu. Der Node verknüpft seinen Lesevorgang mit frischen Owner-Beobachtungen des Prozesses, der Startzeit und des Einstiegspunkts und hasht anschließend die aufbewahrten Archive sowie den aktuellen Bootstrap. Der Controller gleicht SHA-256 **und Byte-Anzahl** des Archivs mit jedem passenden Projektmanifest ab.

Das Ergebnis trennt ein aufbewahrtes Basis-Release von installierten Modifikationen. Ein geänderter Bootstrap oder ein abweichend gemeldeter Framework-Build ist **modified**. Wiederverwendete Artefakte können zu mehreren Releases passen: Alle Kandidaten bleiben als mehrdeutig sichtbar. Bei eingefrorenen Installationen kann `InstalledArtifactObservation` außerdem bis zu zwei `retentionPins` (`{ releaseId, manifestSha256 }` aus dem privaten v2-Beleg, die bei `changed-during-inspection` gelöscht werden) ausschließlich als positive Aufbewahrungshinweise mitführen – niemals als Beweis für geladenen Code und niemals als Erlaubnis zum Löschen nicht gepinnter Releases. Ein übereinstimmender Bootstrap ist nur eine partielle Installationsprüfung; andere Dateien und der geladene Arbeitsspeicher sind damit nicht nachgewiesen. Festplattenbeobachtungen erzeugen niemals Startbelege. Fehlende Archive, nicht unterstützte Node-Backends, nicht verfügbare Build-Stamps, Katalogfehler und Änderungen während der Inspektion bleiben explizit sichtbar, statt zu einem falschen Treffer zu werden. JSON fügt eine separate `installed`-Collection hinzu, ohne `runningRelease` zu verändern; Modifikationen, Mehrdeutigkeit oder eine unvollständige Inspektion enden ebenfalls mit Exit-Code `2`.

Die Inspektion ist begrenzt: ein Scan pro Node, höchstens 32 Applikations-Handles, acht Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiveingabe pro Node. Archiv-Subprozesse haben ein Zeitlimit von zehn Sekunden und eine begrenzte Ausgabe; die Datenträgerarbeit des Nodes hat ein Zeitlimit von 45 Sekunden. Ein Stack inspiziert höchstens 16 Nodes mit vier gleichzeitigen Anfragen und meldet alle Nodes, die aufgrund des Zeitbudgets ausgeschlossen wurden. Größere Installationen oder fehlende Quellen erfordern eine separate Integritätsuntersuchung. Vom Viewer werden keine Dateipfade, Umgebungsvariablen oder Archivinhalte entgegengenommen.

Das neutrale Label **History: test** bedeutet ein aufgezeichnetes Deployment. **Git: publication recorded** bedeutet, dass das Manifest ein positives Ergebnis der Quell-Publikation aufgezeichnet hat. **Git: unpublished source** bedeutet, dass es ein negatives Ergebnis aufgezeichnet hat, einschließlich einer explizit lokalen Quelle. **Git: unverified** bedeutet, dass der Builder die Publikation nicht feststellen konnte. Diese Labels beschreiben Quellnachweise, nicht die Ausführung auf localhost, den Upload-Status im Artifact-Store oder die aktuelle Verfügbarkeit eines Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origin ab. Zwischengespeicherte Remote-Refs allein können keine Publikation belegen. Ältere Manifeste behalten die schwächere Remote-Tracking-Beobachtung ihres Builders bei; ein Upgrade der Console stärkt diese Belege nicht und schreibt sie nicht um. Erstellen Sie einen neuen Build, um die neue Beobachtung zu erhalten. Die bestehende Stack-Policy `requireOnRemote` wertet weiterhin das aufgezeichnete Ergebnis aus, sodass ein Upgrade gepinnte Releases oder Rollbacks nicht stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace bei. Der Deployment-Status verknüpft diesen Namespace mit dem kanonischen Projekt/Stack und wählt den neuesten Eintrag aus. Widersprüchliche Einträge oder ungültige Zeitstempel bleiben als explizite Unsicherheit bestehen; eine zusätzliche Projektregistrierung ist nicht erforderlich.

Der browser-sichere Einstiegspunkt `@omnitron-dev/omnitron/release-reading` exportiert `readReleaseDeploymentState`, `stackDeploymentHistory` und `readSourcePublication` für andere Clients. Er setzt die bestehenden Stack- und Audit-APIs zusammen, ohne etwas bereitzustellen, zu starten, zu stoppen oder zu deployen.

## Abhängigkeitsidentität {#dependency-identity}

Führen Sie für die lokale SDK-Entwicklung `omnitron sdk init` aus, um den verwalteten pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides werden im Entwicklungsprofil aus dem Consumer-Workspace aufgelöst, einschließlich transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte Pakete oder `omnitron sdk vendored` für committete Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides. Es fragt pnpm nach den effektiven Overrides, validiert den Paketnamen jedes Archivs und zeichnet dessen Version sowie SHA-256 in `BUNDLE.json` auf. Das Ziel installiert genau dieselben Bytes. Ein fehlendes Archiv oder ein Archiv außerhalb seines Quell-Workspace lässt den Build fehlschlagen, statt stillschweigend das veröffentlichte Paket auszuwählen. Die Kopie wird vor Abschluss des Bundles erneut verifiziert; das Ändern eines Archivs während des Packens lässt den Build fehlschlagen. Archivinhalte, Auflösungs-Konfiguration und Lockfiles fließen ebenfalls in den Applikations-Build-Cache ein, einschließlich Ersetzungen mit derselben Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden dasselbe Override wie transitive Consumer. Registry-Version-Overrides bleiben ebenfalls erhalten. Plattformspezifische Binärdateien werden auf dem Ziel installiert; ein macOS-`node_modules`-Baum wird niemals nach Linux kopiert. Aktualisieren Sie nach der Veröffentlichung einer Abhängigkeit auf npm deren Version und Lockfile, entfernen Sie ihr lokales Archiv-Override und verifizieren Sie vor dem Deployment eine saubere Installation.

### Eine Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie bei einem koordinierten Xec- oder Kysera-Release jede exakte Version mit der vom Publisher gespeicherten SHA-512-Prüfsumme. Ein akzeptierter Upload, ein Distribution-Tag und ein herunterladbares Tarball können zu unterschiedlichen Zeiten sichtbar werden. Laden Sie nach Paketname und exakter Version aus einem frischen Cache herunter, um denselben Index wie bei einer Installation zu prüfen. Wenn dieser Lesevorgang `ETARGET` zurückgibt, nachdem npm den Upload akzeptiert hat, bewahren Sie den ursprünglichen Beleg auf und wiederholen Sie den Lesevorgang, während sich der Registry-Index aktualisiert.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Vergleichen Sie den SHA-512-Hash der heruntergeladenen Bytes sowohl mit der Registry-Integrität als auch mit dem Vorbereitungsbeleg (Omnitron 0.4.48 pinnt Xec `0.13.11` und Kysera `0.10.8`). Sobald der gesamte Batch übereinstimmt, aktualisieren Sie die Manifeste und das Lockfile gemeinsam. Halten Sie jede Ausnahme für das Mindest-Release-Alter auf eine exakte, verifizierte Paketversion beschränkt. Führen Sie zwei Builds aus separaten sauberen Checkouts mit derselben Node-Executable, derselben pnpm-Version und demselben Target durch. Vergleichen Sie die Runtime, die Applikationsarchive und die statischen Assets und testen Sie anschließend die Zulassung der resultierenden Archive gegen die Ziel-Runtime. Live-Release-Registrierungen verweisen weiterhin auf ihre ursprünglichen Digests.

### Einem Remote-Transfer folgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie `omnitron --json stack progress <project> [stack]` aus. Jeder Remote-Stack-Start weist der Bereitstellung und Auslieferung über seine Nodes hinweg eine Operations-ID zu. Klappen Sie **Transfer details** auf, um diese ID, den Zeitstempel oder das ausgewählte Release zu kopieren. Zwei Stacks, die sich einen Host und einen Applikationsnamen teilen, verfügen über getrennte Beobachtungen. Der neueste Bericht für jeden Stack, jeden Node und jede Applikation wird im Speicher des Controllers vorgehalten. Ein früherer Controller liefert möglicherweise Berichte ohne Workspace-Identität. Die Console hält diese hinter einem expliziten Bedienelement. Nutzen Sie **Audit** für aufgezeichnete Starts und **Releases** für Nachweise darüber, welches Artefakt ein Prozess geladen hat.

## Verknüpfte Quell-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können sich einen benachbarten Omnitron-Checkout teilen. Der
Release-Builder reproduziert dieses relative Layout mithilfe sauberer Klone von
gepinnten Commits. Anwendungs-Tooling kann dieselbe Validierung über den reinen
Node-Einstiegspunkt `@omnitron-dev/omnitron/source-layout` nutzen:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planer lehnt mehrere externe Quell-Roots, Nicht-Workspace-Ziele und Layouts
ab, die aus dem isolierten Build-Verzeichnis ausbrechen. Das Tooling muss
außerdem prüfen, ob die installierten Links und Paket-Manifeste vorhanden sind.
Veröffentlichte Abhängigkeiten benötigen kein Layout mit benachbarten Checkouts.
Ersetzen Sie diese Validierung nicht durch eine zulässige Anzahl an Links: Das
Hinzufügen eines Framework-Moduls ändert nichts daran, ob ein Layout
reproduzierbar ist.

Bei der Überprüfung eines gepatchten Vorgänger-Lockfiles während eines ersten
Übergangs zu einer Scoped-Registry exportiert `@omnitron-dev/omnitron/source-layout`
außerdem `previousPrismLayout(lockfile, selector, digest)` (erfordert einen
exakten Selektor `'@omnitron-dev/prism@<semver>'` sowie einen 64-stelligen
hexadezimalen SHA-256-Digest, der mit `patchedDependencies` des Lockfiles und
dem `patch_hash` jedes Prism-Snapshots übereinstimmt). `readReleaseGraph` und
`readFrameworkLayout` lehnen weiterhin alle lokalen `@omnitron-dev/*`-Patches
bei Release-Kandidaten ab.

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

Eine Attestierung protokolliert, was Probes über ein Release auf einem benannten
Stack gemessen haben. Ein erfolgreicher Build allein beweist noch nicht, dass
die deployte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die eigenen Probes des Releases auf dem Node des Stacks
bereit und führt sie unter dessen Deployment-Lease aus. Das Projekt stellt
seine Probe-Implementierung bereit. Der Daemon zeichnet die Ergebnisse sowie
die Herkunft der Probe-Quellen auf.

Um stattdessen ein bereits erfasstes Ergebnis zu übermitteln:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie genau einen Eingabemodus: `--on-node` oder `--from`. Der Daemon
prüft die Aktualität der Attestierung anhand der Deployment-Historie. Ein
protokollierter Probe-Fehlschlag bleibt ein Fehlschlag; durch das Speichern des
Ergebnisses wird daraus kein bestandenes Gate.

## Ein Release zwischen Maschinen verschieben {#move-a-release-between-machines}

Konfigurieren Sie `releaseStore` in der Daemon-Konfiguration und bewahren Sie
die zugehörigen Zugangsdaten im Vault auf. Die Transfer-Befehle verwenden den
Artifact-Store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Ein Pull prüft das empfangene Release, bevor es lokal verfügbar gemacht wird.
`--root <dir>` ändert das lokale Release-Root-Verzeichnis. `push --repair`
schreibt Objekte neu, wenn ein Store als beschädigt erkannt wurde; dies ist ein
expliziter Reparaturvorgang.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einzelner S3-Bucket kann Builder auf verschiedenen Maschinen bedienen. Verwenden Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Bei einem an Loopback gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit seinem lokalen Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zu demselben Bucket hinzu. Omnitron verwendet Xec, um für jeden Transfer einen privaten Forwarding-Socket zu öffnen. CLI, Build-Jobs und Console nutzen dieselbe Konfiguration.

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

Das SSH-Dienstkonto benötigt lediglich lokales Forwarding an die deklarierte numerische Loopback-Adresse und den Port. Beschränken Sie seinen Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent-Forwarding, PTYs und Remote-Forwarding deaktiviert. Ein verschlüsselter privater Schlüssel kann einen Vault-Eintrag in `ssh.passphrase` angeben. Bevor Sie die Route aktivieren, verifizieren Sie den SSH-Server-Fingerprint über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Beschränken Sie einen Writer auf die Objekte seines Projekts und gewähren Sie Readern nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Build a release**, um das konfigurierte Ziel einzusehen. Diese Prüfung liest die Konfiguration aus. Bestätigen Sie die tatsächliche Zustellung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host per Pull abrufen und den SHA-256-Wert des Index vergleichen. Eine geschlossene SSH-Route bricht den Transfer ab. Eine Wiederholung des Vorgangs prüft den S3-Index. Loopback-Endpunkte auf verschiedenen Maschinen sprechen getrennte Dienste an, sofern keine Route konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Format-2-Indizes in einen gemeinsam genutzten Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store unabhängige Writer-Zugangsdaten für das Präfix jedes Projekts und schreibgeschützte Zugangsdaten für dessen Consumer aus. Gewähren Sie Writern bedingtes PUT und GET auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein produktives Profil zuweisen. Ein Reader muss beim Schreiben scheitern, ein Builder muss beim Schreiben in das Präfix eines anderen Projekts scheitern und ein anonymes GET eines bekannten Index muss fehlschlagen. Vergleichen Sie nach einem Pull auf jedem beteiligten Host sowie nach einem unterbrochenen Transfer den tatsächlichen Index-Digest und die Archiv-Bytes.

Ein reines Forwarding-Konto in OpenSSH kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie Unix-Socket- und Reverse-Forwarding, Agent-Forwarding, X11 sowie die PTY-Zuweisung für dieses Konto. Stellen Sie pro Node einen eigenen Schlüssel aus und sorgen Sie dafür, dass die autorisierten öffentlichen Schlüssel für das Konto lesbar sind. Prüfen Sie die effektive Policy mit `sshd -T -C` und testen Sie sowohl ein zulässiges als auch ein abgelehntes Ziel. Bewahren Sie SSH-Zugangsdaten und S3-Zugangsdaten in den jeweiligen Node-Vaults auf.

Prüfen Sie sowohl den Sicherheits-Support des S3-Servers als auch dessen Kompatibilität mit bedingten Schreibvorgängen. Das archivierte MinIO-Community-Image vom September 2025 akzeptiert unter den im Herstellerhinweis dokumentierten Bedingungen gefälschte Schreibvorgänge ohne signierten Trailer. Ein isolierter Bucket und ein privates Netzwerk verifizieren keine Anfrage-Signatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` meldet Prune lediglich, was entfernt werden würde. Über RPC
(`OmnitronRelease.prune`) und in der Console unter **Releases → Prune** erfordert
das Löschen den 64-stelligen hexadezimalen `review`-Digest, der von der Vorschau
zurückgegeben wird (das veraltete `apply: true` wird abgelehnt), und unterstützt
eine projektspezifische Eingrenzung. Ein ausgeführtes Prune schützt Releases, die
in den neuesten Deployment-Einträgen und aktiven Stack-Auswahlen genannt werden
(`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease` sowie Worker- oder
Consumer-Nachweise). Ist diese Historie nicht verfügbar oder besitzt ein
protokolliertes Release keine Identität, verweigert das reguläre Prune die
Ausführung. Dieser Schutz attestiert nicht die aktuelle Prozessidentität;
bewahren Sie Wiederherstellungsartefakte explizit auf und untersuchen Sie
Out-of-Band-Deployments vor dem Löschen.

Das Aufbewahren eines Artefakts ist nur ein Teil der Wiederherstellung. Eine
frühere Anwendung muss weiterhin mit dem aktuellen Schema kompatibel sein. Siehe
[Produktionsreife](../deployment/production-readiness.md).

### Archiv-Ausmusterung nach Bestätigung {#post-confirmation-archive-retirement}

Im standardmäßigen Daemon-privaten Release-Store des Controllers (wird
übersprungen, sobald `OMNITRON_RELEASES_DIR` gesetzt ist, Builds laufen oder in
der Warteschlange stehen, das Audit nicht verfügbar ist oder ein Stack
unvollendete Operationen, unvollständige Platzierungsnachweise oder
unbestätigte Anwendungs-Releases aufweist) mustert ein neues bestätigtes
Deployment oder eine Übergabe automatisch nicht referenzierte, veraltete
Anwendungsarchive aus:

- **Geschützte Bestände:** behält die 5 neuesten vollständigen Builds pro
  physischem Projekt (`project` + `omni`-Identität), aktive Stack-Auswahlen,
  Startbestätigungen, aktive Deployment-Ziele und Rollback-Releases,
  Worker-/Consumer-Releases, importierte Producer-Ketten, Checkouts mit `src/`
  sowie aktive `files:job:*`-Transfers.
- **Freigabe verbrauchter Grants:** gibt ein verbrauchtes Files-Publikations-Grant
  erst frei, nachdem eine ununterbrochene Kette bestätigter Deployments um
  mindestens zwei bestätigte Ersetzungen zurückverfolgt (`depth >= 2`, sodass ein
  Rollback erhalten bleibt) und der einzige abgeschlossene Transfer-Job gegen die
  Inode des physischen Release-Verzeichnisses verifiziert wurde.
- **Atomare Abtrennung:** prüft unter dem SQLite-Writer-Lock erneut die
  Eigentümerschaft, benennt `<release>/artifacts` atomar in
  `<release>/.retired-artifacts` um und entfernt per Unlink ausschließlich
  verifizierte `.tar.gz`-Archive. Das Release-Verzeichnis,
  `statics/`-Gateway-Pfade, `manifest.json` und Vorbereitungs-Logs bleiben
  intakt, installierte Worker-Verzeichnisbäume bleiben unberührt, ausgemusterte
  Releases fallen aus den deploybaren Auflistungen heraus (`loadRelease` lehnt
  mit `'The release archives have been retired'` ab) und das Ergebnis wird als
  `release.retention.archived` oder `release.retention.deferred` auditiert.

## Integration von Projekt-Tools {#project-tool-integration}

Anwendungsspezifische Probes und Konto-Tools gehören in das
Anwendungs-Repository. Omnitron stellt den Node-Transport, die
Deployment-Koordination und die Container-Adressen bereit.

Die Container-Umgebung verwendet `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` und `<PROJECT>_GATEWAY_CONTAINER`. Der Namespace
stammt vom registrierten Projektnamen in Großbuchstaben, wobei Satzzeichen
durch Unterstriche ersetzt werden. Die Werte verwenden das tatsächliche
Container-Präfix des Stacks. Ein Projekt namens `sample` erhält daher
`SAMPLE_PG_CONTAINER`, selbst wenn seine Container ein benutzerdefiniertes
Präfix nutzen.

Dieser Vertrag ermöglicht es, dass eine private Anwendung als
Integrationstestumgebung dient, ohne dass ihre Identität Teil des Frameworks
wird.

Operator-seitige TypeScript-Tools können `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und
`StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations`
importieren. Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus
Browser-Bundles fern und lassen Sie den Daemon die Transport-Zugangsdaten in
seinem Vault aufbewahren. Die reguläre CLI und die Console-Pipelines bleiben die
Schnittstelle zum Ausführen und Nachverfolgen von Deployments.

### Einen Deployment-Beleg verifizieren {#deployment-target}

Eine Pipeline kann nach dem Bereitstellen eines Builds erfolgreich abgeschlossen
werden. Um festzustellen, ob sie auch die vorgesehene Anwendung aktiviert hat,
prüfen Sie das gespeicherte Ziel und den Ausführungsbeleg getrennt voneinander.
Die Hilfsfunktionen in `@omnitron-dev/omnitron/deployment-target` beantworten drei
Fragen.

| Frage | Prüfung |
| --- | --- |
| Handelt es sich um die vorgesehene Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem einzelnen, bedingungslosen Xec-Schritt ohne Wiederholungen oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss mit dem Schritt übereinstimmen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Run- und Pipeline-IDs, die erwartete Definitionsrevision, das Ziel sowie den optionalen Review-Digest. Ein parametrisierter Lauf kann sich nicht qualifizieren. |
| Wurde die Aktivierung gemeldet? | `deploymentConfirmed` erfordert den Erfolg des Laufs und des einzelnen Xec-Schritts, den Exit-Code null sowie eine abschließende JSON-Zeile, die ausschließlich `status: "confirmed"` und das zugehörige `deployment` enthält. |

Verwenden Sie `checkedDeploymentCatalog` für die ersten beiden Ergebnisse der
bereichsbezogenen Erkennung. Sie lehnt nicht zugehörige Zeilen älterer
Controller ab, die den Scope ignorieren. Eine gespeicherte Route gewährt keine
Autorisierung. Für den aktuellen Prozesszustand folgen Sie
[dem laufenden Release](#understand-what-is-built-and-what-is-running).

## Befehlsreferenz {#command-reference}

| Befehl | Zweck |
| --- | --- |
| `omnitron release build <project>` | Gepinnte Projekt- und Runtime-Commits bauen |
| `omnitron release list` | Controller-Artefakte und protokollierte Deployment-Historie auflisten |
| `omnitron release status <project>` | Stack-Platzierung, Prozesszustand und separate Deployment-Historie einsehen |
| `omnitron release show <id>` | Commits, Gates und Artefakte inspizieren |
| `omnitron release attest <id>` | Probe-Ergebnisse für einen Stack protokollieren |
| `omnitron release push <id>` | In den konfigurierten Artifact-Store hochladen |
| `omnitron release pull <id>` | Ein gespeichertes Release abrufen und verifizieren |
| `omnitron release prune` | Aufbewahrung vorschauen oder anwenden |

Verwenden Sie `--help` bei einem Befehl, um dessen vollständigen Optionssatz
anzuzeigen.

## Vorbereitung ohne Beschädigung des laufenden Release {#prepare-without-damaging-the-running-release}

Die Remote-Anwendungsinstallation verwendet ein separates Verzeichnis, das durch Paketversion und Artifact-Digest identifiziert wird. Eine Neuinstallation einer Paketversion löscht nicht das aktuell laufende Verzeichnis. Das erneute Öffnen einer bereits vorbereiteten Remote-Veröffentlichung nutzt die aufgezeichneten Anwendungspfade wieder (sowohl das primäre `directory`/`treeSha256` als auch die Managed-Handoff-Pfade `requestDirectory`/`requestTreeSha256` sowie `installationDigest`) und validiert die vollständige Verzeichnis-, Konto- und Paar-Zuordnung, **bevor** eine Anwendung entpackt oder angefasst wird — dabei wird jedes geänderte Paar oder jede Verzeichnisabweichung abgelehnt, anstatt zusätzliche UUID-Kollisionsverzeichnisse zuzuweisen. Eine fehlgeschlagene Übertragung, Archivvalidierung oder Zielprüfung belässt bestehende Anwendungsdateien unverändert. Geprüfte Releases installieren bei Ankunft niemals Pakete. Der explizite Legacy-Entwicklungsbundle-Pfad verfügt über separate Installations- und Engine-Prüfungen; er dient nicht als Fallback für ein abgelehntes geprüftes Release.

Die Installationsquittung zeichnet das unveränderte Anwendungs-SDK und die Nutzlast, Producer- und Consumer-Identitäten, das exakte Ausführungsziel sowie die physische Owner-Bindung auf. Die Wiederverwendung der Quittung eines anderen Owners wird selbst dann abgelehnt, wenn die SDK-Bytes übereinstimmen. Bei der Vorbereitung wird kein Anwendungsmodul ausgewertet. Ein installierter Eintrag muss seine Quittungsprüfung vor der Bootstrap-Introspektion oder Skriptausführung bestehen; eine fehlende oder geänderte Quittung kann ihn nicht stillschweigend in eine Entwicklungsanwendung umwandeln.

Auf jedem Node müssen alle ausgewählten Artifacts erfolgreich installiert und migriert werden, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird auf diesem Node kein Kandidat aktiviert. Zuvor erfolgreiche Migrationen wurden unter Umständen bereits festgeschrieben (committed): Dies ist keine Transaktion über Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schemaänderungen und verifizierte Datenbank-Backups.

Die Veröffentlichung bewahrt Definitionen von Anwendungen außerhalb des ausgewählten Deployments, aktualisiert die Release-Pfade des expliziten Host-Upgrade-Vertrags unter Beibehaltung seiner Hooks und schreibt private Boot-Dateien durch atomaren Dateiaustausch. Ein privater Registrierungs-Snapshot auf dem Node unterstützt die Wiederherstellung der vorherigen Konfiguration nach einem Veröffentlichungs- oder Registrierungsfehler. Eine Mehrdatei-Veröffentlichung kann unterbrochen werden; der Host-Upgrade-Preflight lehnt eine inkonsistente Konfiguration ab. Die Wiederherstellung der Konfiguration beweist für sich allein nicht, dass laufende Prozesse zurückgesetzt wurden; prüfen Sie die Anwendungsintegrität (Health) und das Deployment-Ergebnis.

### Vor dem laufenden Checkout bauen {#published-source}

Angenommen, ein sauberer registrierter Checkout muss auf Revision A bleiben, während sein veröffentlichter Branch bereits für Revision B bereitsteht. Hinterlegen Sie für einen `xec update stack-auto`-Vorgang ein `publishedSource`-Objekt unter `builder` in einer separaten privaten Richtlinie. Es akzeptiert genau drei Felder.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständiger SHA von A. Der ausgecheckte Branch, seine lokale Branch-Ref und HEAD müssen übereinstimmen. |
| `commit` | Vollständiger SHA von B, ein anderer, von A abstammender Commit. Die lokale Remote-Tracking-Ref und der vom Remote beworbene Branch müssen beide auf B verweisen. |
| `remoteSha256` | Kleingeschriebener SHA-256 der genehmigten Fetch-URL ohne abschließenden Zeilenumbruch. Das Remote muss eine Fetch-URL und eine identische Push-URL haben. |

Der Issuer erstellt einen sauberen Snapshot aus der verifizierten Tracking-Ref und belässt den registrierten Checkout sowie seine Abhängigkeiten unverändert. Eine Änderung an einer der beiden Revisionen oder am Remote vor dem Versand blockiert das Update. Behalten Sie dieselbe Richtlinie für Prüfung, Vorbereitung, Aktivierung und Abgleich nach einer verlorenen Antwort bei. Eine spätere Branch-Änderung gibt keine Auskunft darüber, ob ein versandter Vorgang ausgeführt wurde. Prüfen Sie die zugehörige Quittung, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen Branch zu folgen. Prüfen Sie bei einem Backend-Handoff alle [historischen Mount-Quittungen](./backend-handoff.md#historical-mounts) separat.

### Selektive Tests, Issuer-Builds und Offline-Bundles {#selective-tests-and-issuer-builds}

- **Vorschau und Ausführung selektiver Tests:** Zeigen Sie vor dem Start eines Builds an, welche Test-Gates bei einer fixierten Revision ausgeführt würden:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (die Übergabe des zurückgegebenen `--test-scope <digest>` bindet den Build an genau diese Auswahl; beachten Sie, dass flache Klone (Shallow Clones) ohne `--test-base`-Verlauf keine betroffene Menge nachweisen können). Projekte, die selektive Gates implementieren, stellen `scripts/gates.mjs --only=...` bereit. Stacks, die Producer-Artifacts importieren, können außerdem `release.requiredProducerGates` in `StackReleaseRequirements` erzwingen.
- **Issuer-Builds und Offline-Registry-Bundles:** Delegieren Sie die Release-Erstellung mit `omnitron release build ... --issuer <node-id> --run-id <uuid>` an einen registrierten Issuer-Node (oder prüfen Sie den Build-Plan mit `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Stellen Sie für Linux-x64-Issuer-Builds ohne Live-Registry-Zugriff einen verifizierten Offline-Mirror über `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` bereit.
- **Verifizierung von Offline-Web-Subtrees und nativem `sourceStamp`:**
  `inspectReleaseArtifact` verifiziert sowohl `subtree: { directory, manifestSha256, artifactSha256 }` für statische Web-Builds als auch `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) für native Artifacts.
- **Übernahme von gevendorten SDKs und Rollback-Vorbereitung:** Vendoren Sie eine saubere Omnitron-Revision mit `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` und übernehmen Sie diese über `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Bevor Sie einen Consumer-Stack auf ein neues Registry-SDK-Release umstellen, bereiten Sie dessen Rollback-Snapshot mit
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`
  vor und prüfen Sie anschließend das resultierende vorbereitete Token mit
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` und `--check` schließen sich gegenseitig aus, und `--previous` erfordert `--registry-artifacts`).

### Unveränderliche Pools für statische Assets {#immutable-static-asset-pools}

Um `ChunkLoadError`-Fehler zu vermeiden, wenn Benutzer Tabs über Frontend-Deployments hinweg geöffnet halten, bewahren Sie frühere gehashte Assets im unveränderlichen Asset-Pool des Hosts unter `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` auf:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Jede Anfrage deklariert den Owner `(project, stack, app)` sowie ein SHA-256-Manifest über das gesamte Verzeichnis. Die Veröffentlichung lehnt URL-Kollisionen mit unterschiedlichen Bytes ab, zeichnet ein dauerhaftes ausstehendes Manifest für die Absturzwiederherstellung auf und liefert für nicht vorhandene Assets echte `404`-Antworten mit `Cache-Control: no-store` aus (niemals einen SPA-HTML-Fallback). Serverseitige Deployment-Skripte können `RemoteDeployer.carryPreviousBuildForward` (Owner-bezogen), `immutableAssetsRoot(owner)`, `publishLocalAssets` und `verifyLocalAssets` (`LocalAssetProof`) aus `@omnitron-dev/omnitron/operations` verwenden.

### Ein Gateway bereitstellen, während die alte Website Traffic bedient {#prepare-gateway}

Fordern Sie bei einem direkten Gateway das Staging während der **ersten** Files-Auslieferung an. Halten Sie ausgehend von einem gebauten Controller-Checkout mit geprüfter Anwendungsrichtlinie bei der Vorbereitung an, um das Ergebnis vor dem Umschalten zu prüfen.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidatenbaum, während die ursprüngliche Website live bleibt. Eine bestehende Vorbereitung behält ihre ursprünglichen Eingaben. Bei der Aktivierung prüft der `preserve`-Übergang die laufende Infrastruktur sowie die geprüften Quell- und Zielbäume. Eine Rückkehr prüft zusätzlich die ausgewählte Generation.

Wenn das Release ein bestehendes OpenResty-Modul ändert, müssen beide Peers `--stage-gateway-lua` unterstützen. Geben Sie es bei der ersten Vorbereitung zusammen mit `--stage-direct-gateway` an. Im eingehängten Verzeichnisbaum darf sich nur eine reguläre Datei `lua/<name>.lua` mit dem Modus `0644` ändern. Das Verzeichnis muss schreibgeschützt im selben Gateway-Container eingehängt bleiben.

Während des beibehaltenen Stopps verifiziert der Empfänger die eingehängten Bytes, testet die Konfiguration und erlaubt nach der Validierung einen einzigen Reload. Dabei muss er stabile Ersatz-Worker unter demselben Master-Prozess beobachten. Das Gateway-Wartungs-Fencing verwendet Redis-Lua-Compare-and-Set auf Deploy- und Notice-Schlüsseln, und sowohl Host-Upgrades als auch Anwendungs-Rollouts verifizieren `/` und `/api/main/health` (erforderlich ist JSON `status: "online"`, ein SPA-HTML-Fallback wird abgelehnt) unter einer einzigen Gateway-Generation und einem Probe-Token. Der Versand von Anwendungs-Rollouts nutzt `OmnitronProject.dispatchReviewedRelease` (wobei einmalig verwendbare Controller-Versuchszähler gebunden werden, sodass ein unterbrochener Versand einmal sicher fortgesetzt werden kann, 3 frische gesunde Beobachtungen im Abstand von mindestens 5 Sekunden erforderlich sind und `builder.sdk` sowie Worker-Pool-Handles verifiziert werden); unbeaufsichtigte Linux-Deployments können ebenfalls über `pnpm exec xec update deploy <policy>` gesteuert werden. Fehlt eine Antwort oder weichen Worker ab, bewahren Sie beide Builds, das Stopp-Protokoll und das Empfänger-Journal auf. Gleichen Sie den Vorgang vor jeder weiteren Aktion ab. Wiederholen Sie den Reload nicht.

Wird ein direkter Gateway-Upload vor der Veröffentlichung abgelehnt, beendet sich die empfangende CLI mit `GATEWAY_UPLOAD_REFUSED` und bewahrt das Empfänger-Journal auf, ohne den Live-Selektor oder laufende Anwendungen zu verändern. Sowohl der Controller als auch die empfangende CLI können einen einzelnen rein statischen Wiederholungsversuch prüfen:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Lassen Sie `--stage-direct-gateway` und `--stage-gateway-lua` bei Prüfung und Wiederholungsversuch weg; Xec stellt die ursprünglichen Staging-Eingaben aus dem Vorbereitungsjournal wieder her. Die Prüfung verifiziert die ursprüngliche Anfrage, beide installierten Anwendungsbäume auf dem Empfänger, den Live-Selektor sowie den Ablehnungsnachweis (Protokoll 1 prüft den einzelnen unberührten abgelehnten Upload hinsichtlich übereinstimmender Archivgröße und SHA-256; Protokoll 2 verifiziert das typisierte Ablehnungssiegel). Beim Wiederholungsversuch wird nur der statische Baum bereitgestellt, ohne Anwendungen neu zu installieren, den Selektor umzuschalten oder das Gateway neu zu laden.

Informationen zum Prüfen und Attestieren einer einzelnen lokalen `lua/*.lua`-Änderung anhand von Git-Commits und live eingehängten Dateien für einen lokalen Arbeitsbaum-Stack mit beibehaltenen Containern finden Sie unter [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway). Nach einem Kaltstart auf einem deaktivierten lokalen Stack ohne aktiven Infrastruktur-Monitor prüfen Sie zunächst die beibehaltenen Container mit `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (was `coldGateway: true` setzt und ein explizites `--review <digest>` erfordert, um `retainedGatewaySha256` aufzuzeichnen), und führen Sie anschließend `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` aus. Die Bestätigung des kalten Gateways belässt Anwendungen im gestoppten Zustand (`savedStart: null`, `launch: "separate-review-required"`) und autorisiert weder einen Start noch ein SDK-Update, Backup oder eine Datenbankmigration.

`omnitron fleet publish-assets` bewahrt unveränderliche öffentliche Assets separat auf. Wählen Sie eine Node-ID oder `--local` und übergeben Sie `--request` mit dem Owner und den fixierten Quellinventaren. Die Quittung meldet hinzugefügte und wiederverwendete Dateien. Dadurch bleiben alte gehashte Chunks über ein Umschalten hinweg für Browser verfügbar.

Das Deployment-Protokoll nutzt versteckte Empfängerbefehle, die unter dem registrierten Dienstkonto mit privaten `0600`-Archivdeskriptoren (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512-MiB-Limit) und Deskriptor-Identitätsprüfungen vor der Veröffentlichung ausgeführt werden: `omnitron fleet verify-published` verifiziert beide installierten Anwendungsbäume und den Owner-Nachweis, `omnitron fleet probe-static` prüft das Dienstkonto und das private Sperrverzeichnis, `omnitron fleet receive-static` streamt und validiert das Archiv über stdin, `omnitron fleet review-static` untersucht Ablehnungsnachweise schreibgeschützt, `omnitron fleet select-static` prüft oder schaltet den direkten Selektor um, und `omnitron fleet gateway-operation` führt eine genehmigte Veröffentlichung aus. Führen Sie den geprüften Deployment-Workflow aus, anstatt diese Worker manuell aufzurufen. Siehe die [Host-Upgrade-Anleitung](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md).

Informationen zu additiven PostgreSQL-Migrationen, die das Bereitstellen eines kompatiblen Rückkehr-Release mit demselben SDK (`xec recovery-handlers`), die Verifizierung historischer Registry-Migrationsprogramme (`reviewRegistryCliRelease`) und die Koordinierung eines registrierten PostgreSQL-Data-Owners (`xec migrate-release`) erfordern, finden Sie unter [Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

### Nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das aktive Serving-Inventar mit der Konfiguration, die ein frisch gestarteter Daemon vom Datenträger laden würde. Fehlende Anwendungen oder veraltete Release-Pfade führen bereits im Preflight-Check zu einem Fehler, bevor der Daemon gestoppt wird. Die tatsächliche Node-Binärdatei eines geforkten Daemons wird erfasst und für einen kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts zu verändern. Systemd-Upgrades behalten die erfasste Runtime-Bindung der Unit bei. Anwendungsspezifische Health-Checks müssen nach der Wiederherstellung erfolgreich durchlaufen.

Neue Nodes ohne Runtime verwenden standardmäßig Node 22.23.4. Bestehende Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die Engine-Kompatibilität der Anwendung und verwenden Sie eine explizit abgegrenzte Runtime- oder Supervisor-Konfiguration, wenn Sie einen Host upgraden, auf dem weitere Software läuft.
