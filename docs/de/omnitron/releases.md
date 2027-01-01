---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Builds aus gepinnten Projekt- und Runtime-Commits erstellen, Artefakte verifizieren, auf einem Stack attestieren und einen Wiederherstellungspfad vorhalten."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "be73707090a3aaf6"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt das Erstellen eines Artefakts von seinem Deployment. Ein Release protokolliert den **Projekt-Commit** und den **Omnitron-Commit**, die zum Bauen seiner Anwendungen verwendet wurden. Der Build läuft in sauberen Klonen und speichert seine Gates, Artefakte und sein Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Geben Sie dem Build-Runner einen separaten Reader. Verifizieren Sie vor dem Erstellen eines Releases, dass die gepinnten Versionen verfügbar sind.

Committen Sie exakte Plattform-Versionen in Ihrem pnpm-Katalog und das daraus resultierende Registry-Lockfile. Bei einem lokalen Framework-Checkout bereitet `omnitron sdk init` einen kleinen pnpm-Hook für das Consumer-Repository vor. Committen Sie diesen Hook und sein aktualisiertes Lockfile. Stoppen Sie Anwendungen im Arbeitsverzeichnis, bevor Sie deren installierte Abhängigkeiten wechseln. Vom Consumer-Workspace aus:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl baut die ausgewählten Pakete und verifiziert deren physische Auflösung über die Workspace-Importer hinweg. Ein privates Profil unter `.omnitron/dev-sdk` stellt normalen Installationen, Testbefehlen und IDEs die lokalen Overrides und das pnpm-Lock bereit. Lassen Sie den Befehl laufen, während Sie die Plattform bearbeiten. Er überwacht Quellcode-Änderungen, wartet auf erfolgreiche Builds und aktualisiert anschließend betroffene laufende Anwendungen, deren Watch-Richtlinie im benannten lokalen Stack aktiviert ist. Ein Vite-Frontend kann die gebauten Module der ausgewählten Pakete über seinen normalen HMR-Pfad ausliefern. Lassen Sie `--stack` weg, um das Neuladen der Anwendungen selbst zu steuern. Verwenden Sie `--no-watch`, um das Profil separat zu installieren. Setzen Sie die Überwachung mit `omnitron sdk dev --stack dev` fort. Die gespeicherte Auswahl bleibt erhalten, der Watcher ist jedoch ein Vordergrundprozess: Er endet, sobald dieser Befehl beendet wird.

Eine Änderung der Auswahl sichert zunächst die aktuelle Abhängigkeitsinstallation und die Build-Ausgaben in `OMNITRON_DEV_CACHE`. Diese Wiederherstellungskopie ist von Anwendungs-Datenbank-Backups getrennt: Sie ermöglicht es `sdk recover`, exakt die vorherigen SDK-Bytes ohne erneuten Build oder erneute Abhängigkeitsauflösung wiederherzustellen. Legen Sie den Cache auf ein Entwicklungs-Volume mit ausreichend Speicherplatz für die gemeldeten gesicherten Bytes. Ein expliziter einmaliger Rebuild oder ein geprüfter Start sichert ebenfalls eine Wiederherstellungskopie, wenn die Auswahl bereits aktiv ist. Ein Turbo-Cache-Treffer kann dennoch Dateien im Ausgabeverzeichnis ersetzen.

Ab Omnitron 0.4.13 nennt jede SDK-Fortschrittszeile die nächste Phase und gibt die Dauer der abgeschlossenen Phase zusammen mit der insgesamt verstrichenen Zeit an. Die Inventarisierung misst die ausgewählten Dateien. Die Sicherung kopiert sie und prüft die Kopien. Die Verifizierung prüft die Originaldateien erneut und speichert den Wiederherstellungsnachweis. Die gemeldete MiB-Angabe umfasst Abhängigkeiten und generierte Ausgaben.

Dateilesevorgänge, Eingabeprüfungen, Receipt-Hashing, Archivverifizierung und unabhängige Kopiervorgänge laufen mit begrenzter Parallelität (parallele Kopien von Geschwister-Verzeichnisbäumen über gemeinsame Lanes, abbrechbares Worker-Thread-Hashing für nichttriviale Bäume sowie ein gemeinsames Dateideskriptor-Budget bei der Verifizierung installierter Framework-Archive). Fortschrittszeilen melden abgeschlossene reguläre Dateien, symbolische Links und logische MiB während `retain` höchstens alle 2 Sekunden und einmal bei `verify` (wobei logische Bytes einschließlich verworfener Cache-Kandidaten und geklonter Dateien erfasst werden, nicht die physische Festplattenbelegung). Der Nachweis protokolliert Inhalt, Dateimodi und symbolische Links in deterministischer Reihenfolge. Schlägt das Kopieren fehl, werden alle aktiven Schreibvorgänge abgeschlossen, bevor das private Staging-Verzeichnis entfernt wird. Die Wiederherstellung lehnt fremde Änderungen oder einen unterbrochenen Schreibvorgang ab, dessen Eigentümerschaft nicht festgestellt werden kann. Stoppen Sie Quell-Consumer vor der Wiederherstellung; ein Timeout ist kein Beweis dafür, dass ein alter Writer gestoppt wurde.

Für einen absichtlich gestoppten Stack im Arbeitsverzeichnis bestätigen Sie zunächst, dass beim letzten Stopp die Infrastruktur beibehalten wurde. Holen Sie ein neues Start-Review für diesen gestoppten Zustand ein und übergeben Sie dessen Digest dann an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Der Watcher baut das SDK und fordert einen Start für diesen Stopp an. Die ersten bestätigten Anwendungsgenerationen etablieren die SDK-Receipts. Falls die Antwort verloren geht, prüfen Sie den gemeldeten Zustand, bevor Sie es erneut versuchen. Anwendungen, die ihr eigenes HMR verwalten (`watch: false`), werden separat gemeldet. Fügen Sie `--no-watch` für einen einzelnen geprüften Start hinzu.

`omnitron --json sdk status` meldet den aktiven Ursprung und die Anzahl verifizierter Imports.
Fügen Sie `--explain` hinzu für eine Offline-Diagnose, die lokale Registry-Metadaten, Checkout-Revision/-Tree, Lockfile/Eingaben, aufgelöste SDK-Versionen und `previous.identity` vergleicht (wobei ältere macOS-Receipts als `device-changed-without-uuid` identifiziert werden — neue macOS-Receipts binden APFS-Volume-UUID + Inode, sodass erneute Mounts verifizierbar bleiben, und `verifyPreparedRegistryInputs` unterstützt die Migration weg von älteren Device-Number-Receipts), ohne den Execution-Owner zu kontaktieren (`admission: "not-checked"`).
Fügen Sie `--stack dev` hinzu, um bestehende Receipts gegen die aktuellen Generationen des Owners zu prüfen, einschließlich Ketten akzeptierter `local-sync`-Runtime-Updates, die über die schreibgeschützte `registrySdk`-Baseline verifiziert werden, welche während der geprüften lokalen Runtime-Vorbereitung aufgezeichnet wurde (diese löst eine verknüpfte `registeredPath`-Grenze auf ihren physischen `root` auf und verändert niemals Installations-Receipts oder autorisiert SDK-Auswahl/-Wiederherstellung).
Um einen neuen `preserve`-Start (oder eine auf deklarierte `staticCheckoutFiles` beschränkte Änderung) auf einem unveränderten akzeptierten Registry-SDK zu bestätigen, ohne andere Stacks anzutasten, führen Sie
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(oder `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`) aus.
Consumer-Repository-Revisionen in `sdk reattest` und SDK-Übergängen akzeptieren vollständige Git-Objekt-IDs in Kleinbuchstaben entweder im Format **SHA-1 (40 Hex-Zeichen)** oder **SHA-256 (64 Hex-Zeichen)** entsprechend `--show-object-format=storage` — abgekürzte Hashes und Tags werden abgelehnt, beide Checkouts in einem Übergang oder statischen Review müssen dasselbe Consumer-Objektformat verwenden, und Framework-/Runtime-Revisionen (`--omni-commit`, `--reader-commit`, `framework`) bleiben 40-stellige SHA-1-Hashes.
Wenn Sie lokale Peer-Projekte prüfen, die während `sdk registry --prepare/--check/--review` eine andere pnpm-Version pinnen, setzen Sie `OMNITRON_SDK_INSPECTION_PNPM` auf einen absoluten Pfad zu einer pnpm-Programmdatei. Bei einem **ersten** bereichsbezogenen Registry-Übergang (`omnitron sdk registry --previous-registry-artifacts --stack <name>` mit `--prepare` oder `--prepared --start-stopped` und ohne vorheriges SDK-Launch-Receipt) kann der Planer genau einen committeten `@omnitron-dev/prism@<semver>`-Patch unter `patches/<name>.patch` (regulärer Git-Blob `<= 1 MiB`, referenziert durch `pnpm-workspace.yaml` und per SHA-256 im Lockfile gepinnt) für ein Rollback nach strenger In-Memory-Verifizierung exakter LF-Textersetzungen über bis zu 16 `dist/**/*.js`- / `dist/**/*.d.ts`-Dateien (`<= 8 MiB` insgesamt) vorhalten; der verifizierte Patch erscheint unter `plan.before.rollbackPatch` (vom Review-Digest abgedeckt), während das Kandidaten-Release auf eine andere `@omnitron-dev/prism`-Version und einen anderen Framework-Commit **ohne** `@omnitron-dev/*`-Patches wechseln muss. Siehe [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl, der zur Distribution im Projekt-Lockfile passt.

| Projektdistribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit dem eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Archiv-Git-Blobs, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paket-Manifest auf `"registry"` oder `"vendored"`, um diese Eingabe für Release-Builds vorzuschreiben. Für ein Vendored-Release geben Sie die vollständige Framework-Revision mit `--omni-commit` sowie das Quell-Repository zur Reproduktion an. Der Builder prüft die Archive vor der Installation des Projekts. Verwenden Sie `omnitron sdk recover`, falls ein Distributionswechsel unterbrochen wurde.

## Ein Artefakt neu bauen {#rebuilding-an-artifact}

Ein gezielter Build löst dieselben Stack-Namen wie der Daemon auf. Er liest `omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout und wendet anschließend Deklarationen aus der Ecosystem-Datei an, wobei diese bei Namenskollisionen Vorrang haben. Artefaktauswahl, Datenbank-Migrationsprogramme und statische Gateway-Dateien verwenden diese aufgelöste Zuordnung. Eine ungültige Stack-Datei stoppt den Build.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der Builder klont das gesamte Repository am ausgewählten Commit und liest diese Konfiguration aus ihrem registrierten Pfad. Von dort aus sucht er aufwärts bis zum Repository-Root nach der nächstgelegenen committeten `pnpm-lock.yaml`. Das Verzeichnis dieses Lockfiles steuert die Abhängigkeitsinstallation, Workspace-Builds und Gates. Eine verschachtelte Konfiguration kann das Monorepo-Lockfile mitbenutzen. Das Manifest protokolliert ihren relativen Pfad in `project.directory`.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder Bootstrap-Anwendung. Während des Packagings löst der Builder deren öffentlichen Einstiegspunkt innerhalb des installierten Anwendungsgraphen auf. Eine Titan-Abhängigkeit, die nur von einem übergeordneten Workspace bereitgestellt wird, lässt diese Prüfung fehlschlagen, bevor ein Archiv geschrieben wird.

Bauen Sie aus sauberen Projekt- und Framework-Commits mit den eingecheckten Lockfiles und dem darin gepinnten Paketmanager. Der Build-Zeitstempel in einem sauberen Framework-Paket ist die Commit-Zeit; der Release-Datensatz protokolliert, wann der Build tatsächlich lief. Ein Quell-Export ohne Git-Metadaten kann `SOURCE_DATE_EPOCH` in ganzen Unix-Sekunden für den Build-Zeitstempel angeben. CI vergleicht die SHA-256-Hashes zweier unabhängig kompilierter und gepackter Archive und verifiziert, dass eine Änderung von Dateiinhalten oder Ausführungsrechten den Hash ändert.

Gleiche Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren für sich genommen keinen laufenden Prozess und beweisen auch nicht, dass für macOS gebaute native Abhängigkeiten unter Linux laufen. Verwenden Sie das Launch-Receipt und die Runtime des Ziels, wenn Sie einen Stack prüfen.

### Build-Speicherort wählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefaktinspektion und das Pruning verwenden dasselbe `OMNITRON_RELEASES_DIR`. Ohne diese Variable liegen Releases in `$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie diese Variable in der Umgebung sowohl des Controllers als auch der CLI, um Quell-Checkouts, installierte Build-Abhängigkeiten, Logs und Artefakte auf einem dedizierten Datenträger abzulegen.

Erstellen Sie die Verzeichnisse zuerst auf einem eingehängten Build-Datenträger. Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut sein und bereits existieren. Ein nicht verfügbarer Datenträger lässt den Vorgang fehlschlagen; Omnitron erstellt keinen Ersatz-Mount-Pfad und weicht nicht auf die Systemfestplatte aus. Temporäre Build-Ausgaben verwenden ein eindeutiges privates Verzeichnis unter dem temporären Stammverzeichnis des Betriebssystems (`TMPDIR` unter macOS/Linux, `TEMP`/`TMP` unter Windows). Jeder Kindprozess erhält dieses private Verzeichnis; ein regulärer Abschluss, ein Fehler oder ein Abbruch entfernt es. Ein abrupter Abbruch des Build-Prozesses kann temporäre Arbeitsdaten zurücklassen. Halten Sie das temporäre Stammverzeichnis kurz, wenn Tests Unix-Sockets anlegen. `--keep-source` behält Quell-Checkouts bei, jedoch keine temporären Dateien.

Die Speicherwahl liegt beim Host. Umgebungsvariablen-Overrides pro Build können diese Pfade nicht ändern. Eine Änderung des Verzeichnisses migriert keinen bestehenden Katalog: Bewahren Sie dessen Artefakte und Registrierungen auf und stimmen Sie jede Verlagerung mit aktiven Builds und Deployments ab. Ein laufender Controller muss dieselbe Einstellung über seine reguläre, geprüfte Aktivierung erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit dem vom Projekt festgelegten Node-Ziel und der gepinnten pnpm-Version. Belassen Sie `verifyDepsBeforeRun: error`. Ein Symlink auf das gesamte `node_modules`-Verzeichnis eines anderen Checkouts verwendet auch den Workspace-Status und die Links dieses Checkouts wieder; übereinstimmende Lockfiles allein machen es noch nicht zur Installation dieses Checkouts. Teilen Sie stattdessen den [inhaltsadressierbaren Store](https://pnpm.io/symlinked-node-modules-structure) des Paketmanagers. Führen Sie auf einem frischen Checkout die deklarierten Prüfungen des Projekts normal aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits jedes erforderliche Paket enthält. Ein fehlendes Paket stellt eine fehlgeschlagene Voraussetzung dar. Lassen Sie das Lockfile, die Archiv-Integritätsprüfungen und die erlaubten Build-Skripte unverändert. Das direkte Ausführen einer zugrunde liegenden Test-Binärdatei kann bei der Fehlerdiagnose helfen, beweist jedoch nicht, dass der reguläre Einstiegspunkt des Paketmanagers bestanden wurde. Native Abhängigkeiten müssen zur gewählten Node-Version, zum Betriebssystem und zur Architektur passen.

Prüfungen in der Arbeitskopie erfassen die während dieses Laufs vorhandenen Dateien. Committen Sie für ein Release den vorgesehenen Quellcode und verwenden Sie den vorhandenen Builder. Dieser erstellt frische Klone, installiert aus dem Frozen-Lockfile und zeichnet die deklarierten Gates und Artefakte auf. Geben Sie für eingebundene (vendored) Framework-Archive deren vollständige Quell-Revision und ein lokales Repository an, das diese enthält; der Builder reproduziert und verifiziert deren Bytes. Die Reproduktion führt das deklarierte `pnpm run build` des Frameworks aus, einschließlich aller ergänzenden Generierungs- und Deklarationsschritte, wobei Turbo-Cache-Lesezugriffe deaktiviert sind. Eine Teilliste von Tasks dient hierfür nicht als Ersatz. Das Ergebnis muss vor der Anwendungsinstallation oder dem Ausführen von Gates mit der SHA-512-Prüfsumme jedes committeten Archivs übereinstimmen. Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler über das Workspace-Lockfile auf. Halten Sie für ein historisches SDK die von dieser Revision benötigten Build-Werkzeuge im `PATH` des isolierten Builders bereit. Wenn dessen Build-Skripte `npx` aufrufen, binden Sie die mit der gepinnten Node.js-Distribution mitgelieferte npm-CLI ein. Führen Sie den deklarierten Build des Pakets im selben Image, mit demselben `PATH` und derselben Netzwerkrichtlinie aus, bevor Sie das vollständige Release qualifizieren. Der Beleg für den vollständigen Build identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungsregistrierungen und -ausgaben aus der Registry eines laufenden Controllers heraus. Erstellen Sie für den Versuch ein neues Verzeichnis, lassen Sie dessen Daemon gestoppt und verwenden Sie dasselbe Verzeichnis für beide Befehle:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält und auch in einem Monorepo verschachtelt sein kann. Deklarieren Sie Gates entweder über `omnitron.release.gates` in der `package.json` des Workspaces oder über dessen vorhandene `scripts/gates.mjs` (die ein regulärer Git-Blob im gepinnten Commit sein muss), niemals über beides. Das optionale Feld `omnitron.release.gateTimeoutMinutes` ordnet den deklarierten Namen in `omnitron.release.gates` Fristen in ganzen Minuten zu (`1..1440`, Standard `120` Minuten, aufgezeichnet in jedem `GateOutcome.timeoutMs`). Der Builder verifiziert die Gate-Namen in `package.json`, Timeouts, `omnitronEsbuildRecovery`-Git-Eingaben und Skriptinhalte — sowie Vorhandensein und Typ von `scripts/gates.mjs` — nach der Installation und vor **jedem** Gate-Skript gegen den gepinnten Git-Commit, damit Lifecycle-Hooks die Gate-Richtlinie nach dem Checkout nicht verändern können. Ist keines von beiden vorhanden, verzeichnet das Manifest `not-run`; ein Artefakt ist kein Beleg für bestandene Tests. `OMNITRON_HOME` isoliert den Controller-Status, jedoch keine Testdatenbanken, Anwendungsports oder externen Dienste. Konfigurieren Sie diese separat für die Prüfungen des Projekts.

### Auflösungssemantik des Paketmanagers beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüftes Release bewahrt den aus seinem Frozen-Lockfile installierten Produktions-Abhängigkeitsgraphen. Die Build-Wiederverwendung hasht die wirksamen pnpm-Override-Regeln, deren Reihenfolge sowie die Inhalte lokaler Override-Archive. Versionsqualifizierte Dateien, Aliase, Parent-spezifische Selektoren und das Entfernen von Abhängigkeiten fließen daher in dieselbe Build-Identität ein, ohne in die Regeln eines anderen Paketmanagers umgewandelt zu werden. Eine Änderung der Archiv-Bytes unter demselben Pfad macht die Wiederverwendung ungültig; ein identischer Checkout unter einem anderen temporären Pfad hingegen nicht. Lokale Override-Archive müssen innerhalb des ausgewählten Workspaces bleiben und ihre verifizierten Bytes beibehalten.

Ein mit npm installierbares Quell-Bundle ist eine andere Ausgabeart. Die darin unterstützten Override-Formen sind enger gefasst. Insbesondere zielt `parent>child` bei pnpm auf ein unmittelbares Kindpaket ab, während ein verschachteltes npm-Override auch tiefere Nachkommen beeinflusst. Omnitron lehnt eine nicht unterstützte Konvertierung ab, anstatt deren Wirkung auszuweiten. Versionsqualifizierte lokale Archive erfordern ebenfalls den Pfad des geprüften Releases:

```bash
omnitron release build <project>
```

Dies paketiert den verifizierten installierten Graphen für das gewählte Ziel. Prüfungen von Quellcode, Lockfile, Archiven oder der Runtime-Zulassung werden dadurch nicht gelockert. Siehe die native [pnpm-Override-Semantik](https://pnpm.io/settings/dependency-resolution#overrides) und die [npm-Bundle-Override-Semantik](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten getrennt halten {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden in der CLI, in der Console und in exportierten Manifesten als öffentlicher Build-Herkunftsnachweis (Provenance) abgelegt. Verwenden Sie zur Authentifizierung einen Git-Credential-Helper oder einen SSH-Agent. Release-Builds weisen Remote-URLs, die HTTP-Benutzerinformationen, Passwörter, Query-Parameter oder Fragmente enthalten, zurück, bevor diese Adressen geklont oder aufgezeichnet werden. Reguläre SSH-Benutzernamen und lokale Repository-Pfade bleiben weiterhin unterstützt.

Ein vorhandenes unsicheres oder fehlerhaft formatiertes Manifest wird als **ungültiges Manifest** (**invalid manifest**) mit einem sicheren Ablehnungsgrund gemeldet; es wird nicht als unvollständiger Build dargestellt. Der Katalog hält dessen Rohmetadaten einschließlich eingebetteter Producer-Manifeste zurück. Die Zulassungsprüfung kontrolliert dieselben Identitäten, ohne deren gepinnte Bytes zu verändern. Stellen Sie ein verifiziertes Originalmanifest wieder her oder erstellen Sie ein neues Release mit einem Remote ohne Zugangsdaten; das Bearbeiten eines ausgewählten Manifests macht dessen Digest ungültig.

### Unabhängige Projektvorgänge {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder über **Releases → Build** in der Console einreichen. Beide übermitteln den Auftrag an denselben Netron-Dienst. Die zurückgegebene Job-ID identifiziert den Vorgang clientübergreifend. Wenn der Client geschlossen wird, verbleibt der Job unter der Aufsicht des Controllers.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Werkzeuge, Build-Slots und die Veröffentlichungsunterstützung zu prüfen. Der Build-Dialog der Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit einem einzigen exklusiven Builder. Verschiedene Projekte können gleichzeitig bauen. Eine doppelte Einreichung wird unter Angabe der vorhandenen Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Der Controller startet standardmäßig bis zu zwei Builds gleichzeitig, beziehungsweise einen auf einem Builder mit nur einer CPU. Setzen Sie `releaseBuildConcurrency` in der Instanzkonfiguration passend zur Kapazität von CPU, Arbeitsspeicher, Festplatte und Testdiensten. Weitere Projekte warten in der Reihenfolge ihrer Einreichung. Das Abbrechen eines in der Warteschlange stehenden Jobs entfernt diesen vor der Installation oder Ausführung. Jeder laufende Job verfügt über ein eigenes Quellverzeichnis, eigene Logs, eigene Prozessgruppen und ein eigenes Abbruchsignal.

Wartende und laufende Jobs erscheinen in der Ansicht **Releases** des Projekts. Der globale Workspace zeigt aktive Jobs projektübergreifend an. Operatoren können einzelne Jobs abbrechen. Betrachter können den Fortschritt einsehen. Umgebungsüberschreibungen erfordern Administratorzugriff. Die Job-Historie speichert die Namen von Umgebungsvariablen und lässt deren Werte weg. Nach einem Neustart des Controllers stellt ein finales Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Prüfung bereit. Starten Sie eine neue Einreichung, um ihn erneut auszuführen.

#### Ein qualifiziertes Release deployen {#deploy-a-qualified-release}

Bauen Sie auf einer Maschine, die zum Ausführungsziel passt, einschließlich der Node-Binärdatei, ABI und libc. Der Vordergrund-Einstiegspunkt `release build` unterstützt isolierte CI-Builder ohne laufenden Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird erst veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Writer adressieren jede Payload über SHA-256 und schreiben einen Format-2-Index mithilfe eines bedingten S3-PUT. Gleichzeitige Publisher mit unterschiedlichen Builds unter derselben ID können die gewinnende Payload nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Reader verifizieren jede Payload und das Manifest, bevor sie das Release installieren.

Aktualisieren Sie die Controller, die in einen gemeinsamen Store veröffentlichen oder daraus abrufen, bevor Sie Schreibvorgänge im Format 2 aktivieren. Aktuelle Reader akzeptieren ebenfalls Format 1. Ein unveränderter älterer Index verbleibt im Format 1. Das Aktualisieren seiner Inhalte oder das Auslösen einer Reparatur veröffentlicht einen verifizierten Format-2-Snapshot. Bereits installierte Anwendungen nutzen ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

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

**Releases → Build a release** bietet die Option **Publish verified build to shared store**, wenn der Controller ein konfiguriertes Ziel bereitstellt. Beide Clients übermitteln denselben Job. Die Veröffentlichung beginnt, nachdem alle Gates bestanden wurden und die angeforderten Artefakte gebaut sind. Der abschließende Beleg enthält den Index-SHA-256. Wenn ein Controller die Antwort verliert, prüfen Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Vordergrund-Build ausführen und sein geprüftes Verzeichnis von einer konfigurierten Maschine aus mit `release push` veröffentlichen.

**Releases → Deploy** und der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die initiale Prüfung erfolgt schreibgeschützt. **Fetch and verify** überträgt ein fehlendes Release in den Controller-Katalog und wiederholt die Ziel-Zulassungsprüfung. Die Vorbereitung stellt außerdem die installierten Archive für einen lokalen Stack bereit. Operatoren auf unterschiedlichen Stacks, die dasselbe fehlende Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt zur Untersuchung erhalten. Ein explizites `stack start --release` kann das Release selbst aus dem konfigurierten Store abrufen. Die automatische Wiederaufnahme nutzt die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und die Console fortlaufende Node- und Anwendungsbeobachtungen für das gewählte Projekt, den Stack und das Release an. Der Dialog kann den Stack öffnen, während die Ausführung weiterläuft. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließen den Start noch nicht ab. Prüfen Sie nach dem Deployment die Startbelege und die Anwendungsbereitschaft. Ein Rollback verwendet das vorherige verifizierte Release über dieselben Zulassungs- und Startvorgänge. Prüfen Sie die Datenbankkompatibilität und bewahren Sie einen Stack-spezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten verändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Nodes deployen Projekte unabhängig voneinander. Unveränderliche (immutable) Deployments warten bis zu fünf Minuten auf einen identifizierten schreibenden Prozess auf einem gemeinsam genutzten Node. Legen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration zwischen 0 und 1800 fest. Der Wert Null meldet einen Konflikt sofort. `stack progress` und die Deployment-Ansicht der Console zeigen den belegten Node und den Stack an, der das Lease hält. Andere bereits erworbene Nodes werden während des Wartens freigegeben. Nach einem Konflikt geht der ersten Änderung eine erneute Zulassungsprüfung voraus. Ein nicht abgeschlossener Remote-Befehl erfordert eine Überprüfung. Alle Ziel-Nodes müssen erreichbar sein, um deren Leases für ein unveränderliches Deployment zu erwerben.

Das Control-Plane-Design beschreibt die Zuständigkeitsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Audit und Design für projektübergreifende Deployments](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrationsherkunft prüfen {#inspect-migration-provenance}

Ein Anwendungsartefakt erfasst das zugehörige Git-Paket in
`artifacts[].packageSource`. Die Zuordnung `migrations` identifiziert nachverfolgte
Migrationsdateien; `migrationPrograms` identifiziert die explizit deklarierten
Einstiegsmodule, einschließlich Registries, deren Dateinamen `migrations` nicht enthalten.

Jeder deklarierte Eintrag erfasst den Quellpfad, den Git-Blob und den SHA-256-Hash
sowie den kompilierten Pfad und den SHA-256-Hash aus der tatsächlich gepackten Closure.
Der Builder verwendet dieselbe Datenbank-Zuständigkeit und dieselben
Stack-Überschreibungen wie beim Deployment. Mit `--for <stack>` erfasst er die
Deklarationen dieses Stacks. Ohne ausgewählten Stack kombiniert er die konfigurierten
Stacks und lehnt widersprüchliche Bindungen ab. Er verifiziert physische Dateien
und committete Quell-Bytes, ohne Anwendungs- oder Migrationscode auszuwerten.

Die Programmherkunft beweist weder, welche Migrationen in einer Datenbank ausgeführt
wurden, noch inventarisiert sie jede importierte Quelldatei. Eine Registry kann sich
beim Hinzufügen einer Migration ändern; ihr Fingerabdruck ist von der unveränderlichen
Migrationsdatei-Zuordnung getrennt. Der gemeinsame Kysera-Runner bleibt für den
Abgleich angewendeter Migrationsinhalte mit der Datenbankhistorie verantwortlich.
Importierte Anwendungen behalten die Aufzeichnungen des Erzeugers bei. Fehlende
Aufzeichnungen in einem älteren Artefakt bedeuten **unknown**, und eine leere
Migrationsdatei-Zuordnung beweist nicht das Fehlen von Migrationsprogrammen.

### Ein Archiv prüfen, ohne es auszuführen {#inspect-an-archive-without-running-it}

Verwenden Sie den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/release-archive`,
wenn Tooling kompilierte Module, native Binärdateien oder statische Assets offline
prüfen muss:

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
vom untersuchten Store. Das Ergebnis umfasst das Consumer-Artefakt, seinen
ursprünglichen Erzeuger und sein Ziel, die verifizierte Closure sowie Größe und
SHA-256 jeder angeforderten Datei. Der Standard-Store lässt sich mit `releasesRoot`
überschreiben.

Die Prüfung nutzt das Laden des Releases, die begrenzte Extraktion und die
vollständige Closure-Verifizierung erneut. Sie akzeptiert ein Ziel, das sich vom
Prüfungsrechner unterscheidet, und importiert niemals Anwendungscode, startet keinen
Owner und protokolliert keine Installation. Angeforderte Dateien müssen physische
reguläre Bestandteile sein. Das Hashing erfolgt per Streaming; `includeContents`
aktiviert optional Inhalte von höchstens 4 MiB pro Datei und 16 MiB pro Anfrage.
Zusätzlich zum Start-Einstiegspunkt können bis zu 64 Dateien angefordert werden.
Private temporäre Arbeitskopien werden sowohl bei Erfolg als auch bei Fehlschlag
entfernt. Die Ressourcenlimits des bestehenden Verifizierers für den vollständigen
Dateibaum gelten weiterhin.

Dies beweist die Integrität gegenüber dem vertrauenswürdigen Manifest, nicht jedoch
eine Deployment-Berechtigung, bestandene Release-Gates, das Anwendungsverhalten oder
die Migrationssicherheit. Ein Legacy-Archiv ohne protokollierten kompilierten
Starteinstieg, ohne Closure oder ohne Ziel wird abgelehnt. Der gemeinsame Loader
verifiziert alle Archive im ausgewählten Release, sodass auch ein fehlendes oder
beschädigtes Geschwister-Artefakt die Prüfung ablehnt.

### Das Ausführungsziel abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält den kompilierten Code, Produktionsabhängigkeiten,
installierte optionale Pakete und aufgelöste Peer-Abhängigkeiten. Erstellen Sie es
mit dem Zielbetriebssystem, der Zielarchitektur, der Node-Binärdatei und der libc.
`omnitron release show <release>` und **Releases → Built with** zeigen das Ziel an.
Ältere Manifeste zeigen *Target not recorded* an. Die JSON-Ausgabe enthält zudem den
Digest der ausführbaren Node-Datei.

Die Anwendung besitzt ihr vollständiges SDK und ihren Bootstrap-Adapter. Lokale und
Remote-Installationen bewahren denselben archivierten Abhängigkeitsgraphen:
Paket-Bytes, Peer-Abhängigkeiten, optionale Abhängigkeiten und Modulidentitäten bleiben
genau jene, die durch den Build zugelassen wurden. Ein unabhängig aktualisierter Owner
stellt die Prozessüberwachung und die exakte ausführbare Node-Datei bereit; er ersetzt
nicht die Titan- oder Omnitron-Pakete der Anwendung. Der Anwendungs-SDK-Commit und der
Owner-Commit sind getrennte Identitäten und dürfen voneinander abweichen.

Beide Pfade verwenden dieselbe begrenzte Archiv-Extraktion und Closure-Verifizierung.
Vor der Ausführung prüfen sie den Archiv-Digest und die Größe, den kompilierten
Starteinstieg, den privaten Paketgraphen, die vollständige Payload, das Ziel und die
zulässigen Node-Optionen. Die geprüfte Auslieferung erfolgt offline, ohne
Abhängigkeiten zu installieren oder den Graphen neu zu binden. Eine Abweichung lehnt
den Vorgang unter Angabe der Ursache ab; erstellen Sie das Archiv für das
erforderliche Ziel neu oder korrigieren Sie die deklarierte Eingabe, anstatt ein
installiertes Archiv zu verändern.

Die Remote-Zulassung und die geprüfte Auslieferung verwenden dieselbe authentifizierte
native Owner-Probe. Sie verifiziert den registrierten Supervisor, den laufenden
Prozess, die versiegelte Runtime und das private Netron-Resident-Execution-Protokoll 1.
Die Probe ermittelt das Ziel mit der tatsächlichen ausführbaren Node-Datei des Owners,
unabhängig vom Controller und der SSH-Login-Shell. Die Zulassung vergleicht Plattform,
Architektur, Node-Version, native ABI, SHA-256 der ausführbaren Datei und libc mit
dem Erzeuger jedes Artefakts. Ein übereinstimmender Framework-Commit kann diesen
Nachweis nicht ersetzen; unterschiedliche Framework-Commits sind zulässig.

Das empfangende Backend stellt den Extraktor aus seiner attestierten Runtime bereit;
der Owner stellt die Ausführungsbindung bereit. Owner-ID, PID und Controller-Epoche
werden vor der Auslieferung, Registrierung und dem Start geprüft. Ein unbekanntes
Protokoll, ein gekoppelter Daemon oder eine geänderte Berechtigung lehnen den Vorgang
ab. Diese Prüfungen wahren die bestehenden Anforderungen an Rollen und
Empfänger-Fencing; sie stellen keine knotenübergreifende Transaktion dar. Ein älterer
Owner kann das eigene kompatible SDK seiner Anwendung ausführen, ohne neuere
Fähigkeiten für Startquittungen zu beanspruchen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit dem
im Archiv erfassten Wert übereinstimmen. Zusätzliche Modulpfade, Loader und Preloads
können nicht attestiert werden. Nach dem Start verifiziert der Owner den
Einstiegspunkt der Anwendung, die Runtime und den installierten Dateibaum. Die
Startquittung ermöglicht es CLI und Console, die Auslieferungshistorie von dem Release
zu unterscheiden, das ein Prozess tatsächlich ausführt.

### Einen Remote-Start nach verlorener Antwort interpretieren {#remote-start-evidence}

Eine unterbrochene Verbindung lässt zwei getrennte Fragen offen: Hat der empfangende Knoten die Anwendung gestartet? Kann der Controller bestätigen, welches Release läuft? Prüfen Sie die Startquittung des Empfängers, die Anzahl der aktiven Online-Anwendungen und den Anwendungszustand (Health), bevor Sie einen Start wiederholen.

Der Controller kann die bereichsbezogene Diagnose des Empfängers auslesen, nachdem eine SSH-Antwort verloren gegangen ist. Sie unterscheidet zwischen einem ausstehenden Ergebnis, einer Zeitüberschreitung, einer verlorenen Daemon-Verbindung und einer geänderten Konfiguration. Ein Teilstart kann die Anzahl der Online-Anwendungen enthalten. Die rohe CLI-Ausgabe verbleibt auf dem empfangenden Knoten.

Die Bereitstellung kann bis zu zwei Minuten warten, wenn die einzigen noch nicht abgeschlossenen Prüfungen die ersten Docker-Health-Probes sind. Sie prüft dieselben Container-Identitäten und das vollständige Bereitstellungsergebnis vor der Anwendungsinstallation.

### Einen lokalen Stack pinnen {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout halten.
Sein ausgewähltes Release identifiziert das Archiv und das Manifest, die für
zukünftige Starts verwendet werden. Die Konfiguration des registrierten Projekts liefert
weiterhin die Arbeitsverzeichnisse, die Umgebung, die Speicherorte für Daten und die
Infrastruktur. Ein Stack, für den noch nie ein Release ausgewählt wurde, startet
weiterhin aus seinem Arbeitsbaum.

Die Zulassung vergleicht die Quelleingaben der Konfiguration mit dem Release-Commit.
Relative Importe dürfen auf benachbarte Konfigurationen oder gemeinsam genutzte Dateien
an beliebiger Stelle im selben Repository zugreifen; diese Dateien und ausgelieferte
Konfigurationsverzeichnisse nehmen an der Prüfung teil. Ein verwendeter symbolischer
Link und sein aufgelöstes Ziel nehmen beide teil: Eine alleinige Änderung des Links
kann nicht stillschweigend eine andere Konfiguration mit aktuell identischen Bytes
auswählen. Jeder verwendete Link muss nachverfolgt werden, einschließlich Links in
Verzeichnispfaden; sein aufgelöstes Ziel muss innerhalb desselben Repositories bleiben
und darf keine ignorierte Quelleingabe sein. Dieselben Regeln gelten für Links, die von
ausgelieferten Konfigurationsdateien verwendet werden. Nicht nachverfolgte oder aus dem
Repository herausführende Links, ignorierte Ziele, importierter Code außerhalb des
Repositories sowie Quellcode innerhalb eines Git-Submoduls ohne eigene verifizierte
Bindung führen zur Ablehnung der Zulassung.

Ein Fehler bei der Eingabe-Inventarisierung stoppt die Vorbereitung; er verkleinert die
Menge der geprüften Dateien nicht stillschweigend. Gewöhnliche ignorierte
Laufzeitdateien, wie etwa maschinenlokale Secrets, die explizit durch die Konfiguration
gelesen werden, bleiben Laufzeiteingaben, deren Bytes nicht gegen den Release-Commit
verifiziert werden. Diese Ausnahme macht weder ignorierten importierten Code noch das
ignorierte Ziel eines verwendeten Symlinks zulässig. Eine Quellquittung attestiert
nicht jede externe Datei oder jeden externen Dienst, den vertrauenswürdiger
Konfigurationscode lesen kann.

1. Erstellen Sie das Projekt-Release für das lokale Ausführungsziel. Jede Anwendung
   benötigt einen gepackten Einstiegspunkt und einen vollständigen
   Produktionsabhängigkeitsgraphen. Bootstrap-Anwendungen müssen ihren eigenen
   kompatiblen Titan- und Omnitron-Adapter auflösen. Standardmäßig ist der gepackte
   Bootstrap `dist/bootstrap.js`. Setzen Sie `releaseEntry` der Anwendung, um eine
   andere kompilierte JavaScript-Datei innerhalb ihres Pakets auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>` aus.
   Die Vorbereitung verifiziert die Archive und stellt sie in einem privaten
   Verzeichnis bereit. Sie kann ausgeführt werden, während der Stack Datenverkehr
   verarbeitet. Eine erfolgreiche Vorbereitung kann `prepared: true`, `ok: false`,
   `state: "requires-stop"` melden. Die Dateien sind bereit, aber aktive Anwendungen
   verwenden noch den bisherigen Code.
   Bei einem lokalen Stack mit unabhängigem Owner bedeutet
   `declarations: "refresh-required"`, dass der Controller Deklarationen von genau
   diesem Kandidaten benötigt, bevor er die Beibehaltung prüfen kann. Ein Administrator
   führt `omnitron topology refresh <project> <stack> --release <release>` aus,
   während das aktuelle Deployment läuft. Prüfen Sie eventuelle Erfassungsfehler pro
   Anwendung. Prüfen Sie die Zulassung erneut und führen Sie
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   aus, um die tatsächlichen Ressourcen vor dem Planen des Stopps zu überprüfen. Eine
   Platzierung, die einen Stopp erfordert, meldet diesen Zustand weiterhin.
3. Notieren Sie die aktuelle Auswahl aus
   `omnitron --json stack status <project> <stack>` und stimmen Sie ein Wartungsfenster
   für die Anwendungen ab. Um Datenbanken und andere Stack-Container weiterlaufen zu
   lassen, prüfen Sie
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und führen
   Sie denselben Modus anschließend mit `--review <digest>` aus. Dadurch werden die
   Anwendungen gestoppt, die automatische Wiederaufnahme deaktiviert sowie die
   Infrastruktur-Zuständigkeit und das ausgewählte Release beibehalten. Bestätigen Sie
   jede Stopp-Quittung, bevor Sie fortfahren. Lassen Sie `--keep-infrastructure` nur
   dann weg, wenn der geprüfte Plan das Entfernen von Containern vorsieht. Halten Sie
   das vorherige Release oder den Arbeitsbaum für eine Wiederherstellung verfügbar.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus.
   Verifizieren Sie die Anwendungsbereitschaft und quellenspezifische Health-Checks.
   Ein einfacher nachfolgender Start, einschließlich der Controller-Wiederherstellung,
   wählt dasselbe Manifest aus. Das Neuladen von Projekten bewahrt den physischen
   Release-Einstieg.

Der Controller speichert die ausgewählte ID und den Manifest-SHA-256-Hash in SQLite.
Der Owner hält die Anwendungen gefenced (abgeschottet), solange sich ihre Definitionen
ändern. Verliert der Owner während des Wechsels eine Bestätigung, prüfen Sie den
Stack, bevor Sie einen expliziten Start zum Abschluss des Vorgangs absetzen. Geänderte
oder fehlende Release-Inhalte blockieren den Start.

Bevor Sie die Absturzwiederherstellung des Controllers testen, prüfen Sie, ob
`execution.recovery.status` für die neue Generation auf `ready` steht. Das Stoppen oder
Starten einer Anwendung macht das vorherige Zertifikat ungültig. Bei einem Absturz vor
dem nächsten Zertifikat bedient der residente Owner weiterhin seine Anwendungen,
während der Supervisor auf den Abgleich wartet. Siehe [Wiederherstellung nach einem
Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Für ein Rollback bestätigen Sie, dass die betroffenen Anwendungen gestoppt wurden, und
führen denselben Startbefehl mit der vorherigen Release-ID aus. War die ursprüngliche
Quelle der Arbeitsbaum, verwenden Sie
`omnitron stack start <project> <stack> --working-tree`. Diese Wahl wirkt sich auf
spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge und Ereignisse,
die während der Ausfallzeit eingetroffen sind, benötigen einen eigenen Kompatibilitäts-
und Wiederherstellungsplan. Ein Code-Rollback stellt diese Daten nicht wieder her.

Ein lokales Pinning erfordert einen verbundenen unabhängigen Execution Owner unter
macOS oder Linux sowie den zum Build-Zeitpunkt erfassten Digest der ausführbaren
Node-Datei. Eine Allokation im Besitz eines anderen Controllers bezieht ihr Release von
jenem Controller. Ein lokales Gateway, das ein veränderliches statisches Verzeichnis aus
dem Arbeitsbaum ausliefert, kann diese Release-Auswahl nicht nutzen. Eine Anwendung,
die auf ein Skript oder einen Symlink außerhalb des Archivs angewiesen ist, muss diese
Abhängigkeit paketieren, bevor sie gepinnt werden kann.

### Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, denselben geprüften Stopp und denselben expliziten Start, wenn ein lokaler Stack Anwendungen hinzufügt oder entfernt. Ein nicht gepinnter Entwicklungs-Stack verwendet denselben Owner-Vertrag mit seiner registrierten Konfiguration. Der Owner muss `stoppedStackReconciliation@1` ankündigen. Der CLI-Befehl `stack prepare-release` und die Release-Aufnahme der Console zeigen, welche beibehaltenen Registrierungen stillgelegt werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das ausgewählte Release ändert.

1. Behalten Sie die vorherige Konfiguration, das vorherige Release und den Datenwiederherstellungsplan bei. Bereiten Sie die neue Konfiguration und das neue Release vor, einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der Script-Hash eines Shared-Workers allein pinnt das von ihm importierte SDK nicht.
2. Prüfen und vollziehen Sie einen Stopp des **gesamten alten Stacks**. Sein beibehaltenes Inventar umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden. Verwenden Sie `--keep-infrastructure`, wenn die zugehörigen Datenbanken und anderen Container erhalten bleiben müssen.
3. Starten Sie das neue Release explizit. Der Owner verifiziert die exakten gestoppten Generationen, entfernt veraltete Source-Watches, aktualisiert beibehaltene Definitionen und legt Registrierungen außerhalb des Zielgraphen still. Anschließend lässt er den normalen, nach Abhängigkeiten geordneten Start zu. Logs, Artefakte und Infrastruktur bleiben erhalten.
4. Überprüfen Sie das beobachtete Release und den Zustand jeder Anwendung. Inspizieren Sie nach einer Controller-Unterbrechung den tatsächlichen Owner-Zustand und wiederholen Sie den ausgewählten Start explizit. Die Kaltwiederherstellung liest dieselbe SQLite-Auswahl. Boot-Vorgang und automatische Wiederaufnahme entfernen beibehaltene Anwendungen niemals eigenständig.

Für ein Rollback stoppen Sie den aktuellen Stack, stellen die vorherige Konfiguration wieder her und wählen explizit dessen vorheriges Release aus. Zuvor stillgelegte Registrierungen werden aus diesen ursprünglichen versiegelten Artefakten neu erstellt. Ein veralteter Plan, ein unbestätigtes Prozessende, eine unvollendete Operation oder ein fehlgeschlagener dauerhafter Schreibvorgang blockiert den Übergang; dies wird nicht als erfolgreiche Entfernung gewertet.

Für reversible Erweiterungen um einzelne Anwendungen auf einem Empfänger, der `stoppedStackReconciliation` ankündigt, akzeptieren `omnitron stack check-release` und `omnitron stack start` die Optionen `--infrastructure preserve --add-application <name>` (für eine unabhängige Anwendung ohne Startabhängigkeiten oder Migrationen) sowie `--return-expansion <digest>` (mit `--deployment-review`) für eine saubere Rückkehr.

Ein separater Entwicklungs-Stack kann dann HMR bereitstellen, während ein Stack für gemeinsame Dienste seinen versiegelten Producer-Graphen behält. Das Aufteilen eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller Anwendungen, die zu diesem alten Stack gehören. Dies bietet keine dauerhafte öffentliche Stopp- oder Quellenauswahl pro Anwendung und macht einen Wechsel des gesamten Stacks nicht sicher, ohne die betroffenen gemeinsamen Dienste zu prüfen.

### Entwicklungsmodus und ein ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Working-Tree oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht automatisch, dass der ausgeführte Code aus diesem Checkout stammt. Prüfen Sie die beobachtete Release-Identität und den Einstiegspunkt jeder Anwendung. Ein paketierter statischer Webserver führt kein Vite aus und bietet kein HMR; Änderungen im Checkout können diesen Server nicht aktualisieren.

Die aktuelle persistente Auswahl gilt für den **gesamten Stack**. `stack start --working-tree` ändert spätere Starts für alle zugehörigen Anwendungen und erfordert einen geprüften Stopp dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften Umschalter pro Anwendung zwischen Working-Tree- und Release-Code. Ersetzen Sie keine installierte Payload und definieren Sie keinen Owner-Eintrag privat neu, um dies zu simulieren: Das umgeht die Auswahl und kann bei der Wiederherstellung verloren gehen.

Ein zuverlässiger Übergang pro Anwendung erfordert dieselbe persistierte Quellenauswahl bei Start, Reread und Diagnose zusammen mit einem auf die ausgewählten Anwendungen begrenzten Owner-Übergang. Er muss andere Prozessidentitäten bewahren, eine Controller-Unterbrechung überstehen und die vorherige Quelle für ein Rollback beibehalten. Solange dieser Vertrag nicht implementiert und qualifiziert ist, darf ein Stack, der gemeinsame wissenschaftliche Dienste oder Produktionsdienste enthält, nicht als Frontend-Fix in den Entwicklungsmodus umgeschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine Anwendung aus einem unabhängig gebauten Producer-Release pinnen. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Ermitteln Sie dessen ID und die exakte `manifestSha256` mit `omnitron --json release show <release-id>`; die Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256**. Tragen Sie beide Werte in die Consumer-Konfiguration ein:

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

Bauen Sie den Consumer über den regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, die Archivgröße und den Digest, den eingefrorenen Einstiegspunkt, die Paketquelle und das Ausführungsziel. Ein altes Archiv ohne diese Datensätze kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; es baut das Archiv nicht neu und ersetzt auch nicht das SDK des Producers. Der Consumer trägt die exakten Producer-Manifest-Bytes und sein Archiv mit sich, sodass er eigenständig bleibt, falls das eigenständige Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz sowie deren unabhängige Gate-Ergebnisse.

Klappen Sie unter **Releases → Artifacts** die Quelle einer Anwendung auf, um deren Producer-Repository und -Commit, SDK-Commit, Ziel und Manifest-Kette anzuzeigen. CLI-Text und JSON zeigen dieselbe Herkunft pro Anwendung. Die Top-Level-Quellfelder des Consumers beschreiben weiterhin seinen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen bleiben unter **Deployment state**.

Importierte Anwendungen verwenden derzeit die verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Programmdatei, die ABI und die Plattform des Producers müssen zum lokalen Execution-Owner passen, und sein eigener Adapter sowie seine Abhängigkeiten müssen im Archiv verbleiben. Sein Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` kann externe veränderliche Daten benennen, darf aber keinen Runtime-Code oder Abhängigkeiten aus einem Entwicklungs-Checkout wieder einführen. Ein `releaseFrom`-Eintrag darf nicht zusätzlich `bootstrap`, `script`, `releaseEntry`, `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung verifiziert den Code, ohne den Producer-Bootstrap auszuführen. Voraussetzungen und Topologie-Details bleiben unbekannt, bis deren Deklaration über den normalen Anwendungslebenszyklus verfügbar ist; ein nicht aufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen Migrationsprüfungen das tatsächliche Producer-Paket und seine vorhandenen Migrationsdateien. Eine fehlende frühere Herkunftsangabe oder geänderte angewandte Migrationen blockieren das Update.

Das Remote-Deployment einer importierten Anwendung wird abgelehnt, bevor Provisioning- oder Registrierungsänderungen stattfinden. Dafür sind vom Producer erfasste Deployment-Deklarationen und ein kompatibler Remote-Owner erforderlich; ein lokaler Import gewährt diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket ausführen, melden dabei aber keine Startquittung. Das ausgewählte Release und die inspizierten Dateien bleiben nützliche Nachweise, aber keines von beiden wird als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einem lokalen Docker-Dienst einbinden {#mount-a-release-artifact-in-a-local-docker-service}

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

Deklarieren Sie `web` in `apps`. Setzen Sie `enabled: false`, wenn das Gateway die Dateien ausliefert und der Stack keinen Web-Prozess starten soll. Der Release-Builder bindet das referenzierte Artefakt ein, prüft die Mount-Deklaration und zeichnet alle deklarierten Migrationsprogramme auf. Das Erstellen des ersten Consumer-Releases erfordert weder einen laufenden Stack noch eine bestehende Consumer-Installation.

Bereiten Sie vor dem Starten des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron verifiziert die installierte Payload und bindet ihr Verzeichnis schreibgeschützt unter `target` ein. Die Stack-Diagnose in CLI und Console nennt die Anwendung, den Dienst und das Ziel, die noch auf eine Auswahl warten. Die Topologie kann den deklarierten Dienst bereits anzeigen, bevor sein Artefakt installiert ist.

### Die Herkunft der ausgeführten Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/runtime` verwenden, um ihre dauerhafte Ausgabe mit den für ihren Start zugelassenen Bytes zu verknüpfen. Der normale Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über die Dependency Injection von Titan bereit, bevor Eager-Provider initialisiert werden. Dadurch entsteht keine Abhängigkeit von Titan selbst zu Omnitron.

`InstalledRuntimeContext` hat zwei explizite Zustände:

| Zustand | Bedeutung | Anwendungsverhalten |
| --- | --- | --- |
| `verified` | Der kompilierte Einstiegspunkt, die installierte Payload, das SDK-Binding, die Node-Programmdatei und die zulässigen Optionen stimmen mit der privaten Installationsquittung überein. | Zeichnen Sie die Producer- und Consumer-Identität zusammen mit neuen Ausgaben auf. |
| `unavailable` | Die Entwicklungsumgebung oder eine Legacy-Installation verfügt über keinen kompatiblen Herkunftsvertrag. | Melden Sie eine unbekannte Herkunft oder lehnen Sie eine Operation ab, die diese erfordert. |

Fehlerhafte Metadaten, eine geänderte Payload oder eine nicht übereinstimmende Runtime lösen `RuntimeOriginVerificationError` aus. Diese Fehler werden niemals zu einem nicht verfügbaren Kontext. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Working-Tree behält ihren regulären Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten das Release, das Manifest, das Archiv, den Projekt-Commit und den SDK-Commit des ursprünglichen Producers bei. Der Consumer zeichnet das ausgewählte Release und den Anwendungs-Alias getrennt auf. Lokale Vorbereitung und Remote-Quittungserstellung verwenden dasselbe Herkunfts-Mapping. Wenn ein kompatibler Owner ein Consumer-Binding verifiziert, gruppieren CLI und Console dessen Anwendungen unter diesem ausgewählten Release und behalten jeden ursprünglichen Producer in den aufgeklappten Nachweisen bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise als widersprüchliche Deployments interpretiert. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; Legacy-Startquittungen behalten ihre ursprüngliche Bedeutung.
Remote-Importe unterliegen weiterhin den oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Verifizierung der Start-Payload ist weder eine Startquittung des Prozess-Owners noch eine kontinuierliche Verifizierung des laufenden Arbeitsspeichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie bei einem eigenständigen kompilierten Skript `verifyInstalledRuntime(new URL(import.meta.url))` auf, bevor Sie mit der Arbeit beginnen. Dies verifiziert den tatsächlichen Skript-Einstiegspunkt; Umgebungsvariablen, der Git-HEAD eines Quellcode-Checkouts und eine Paketversion sind kein Ersatz dafür. Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsen validiert die sechs Identitätsfelder; es lässt kein Artefakt zu und beweist nicht, dass ein Aufrufer wahrheitsgemäße Metadaten geliefert hat.

Bei einem Data Collector committen Sie eine Ingestion-Session mit diesem Kontext, bevor Sie einen externen Stream öffnen, und bewahren Sie diese Session-Identität über die nachgelagerte Verarbeitung hinweg auf. Kennzeichnen Sie historische Zeilen oder Nachrichten eines anderen Producers nicht mit der Runtime des aktuellen Aggregators um. Halten Sie fehlende historische Nachweise explizit sichtbar.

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

`releaseFileHashes` lehnt Symlinks ab. Der Archiv-Writer unterstützt außerdem interne relative Links für Abhängigkeitsgraphen, sortiert Einträge, erhält Ausführungsrechte und entfernt Dateisystem-Zeitstempel. Eine exklusive Erstellung schützt ein bestehendes Release, wenn zwei Builder gleichzeitig fertig werden.

## Erstellen und prüfen {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie dessen `pnpm-lock.yaml`. Der
ausgewählte Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem
  Workspace-Importer. Der Controller löst die Registry-Konfiguration des
  Projekts auf, prüft die Originalarchive anhand der SHA-512-Digests des
  Lockfiles, verifiziert deren gemeinsamen Quell-Commit und prüft die
  installierten Paketdateien. Ein benachbarter Omnitron-Checkout ist nicht
  erforderlich. Archive müssen ein vollständiges `gitHead` enthalten; ältere
  Pakete ohne diesen Nachweis können ihren Framework-Commit nicht belegen.
  Registry-Zugangsdaten gehören in die Konfiguration des Paketmanagers, nicht
  in das Release-Manifest.
- **Committete Framework-Archive.** Ein Workspace kann lokale
  Framework-Tarballs in Git pinnen. Geben Sie den exakten Quell-Commit mit
  `--omni-commit <sha>` an. Der Release-Builder erstellt diesen Commit
  unabhängig aus der ausgewählten Quelle, vergleicht die Paketinhalte mit den
  Archiven, prüft deren Lockfile-SHA-512-Digests und verifiziert die
  installierten Paketdateien. Weder ein Hosting-Anbieter noch ein Branch-Name
  ist zwingend erforderlich. Ein vom konsumierenden Projekt geschriebenes
  Manifest allein kann die Paketherkunft nicht belegen.
- **Verknüpfter Checkout.** Für die Framework-Entwicklung richten Sie
  Workspace-Links auf einen einzelnen Omnitron-Checkout. Der Controller baut die
  verknüpften Pakete aus dessen sauberem Klon. Das Mischen von verknüpften
  Framework-Paketen und Paketen aus einer Registry lässt den Build
  fehlschlagen.

### Das Build-Ergebnis lesen {#read-the-build-result}

Ein aufbewahrtes Manifest bedeutet, dass die Paketierung abgeschlossen wurde; es
bedeutet nicht, dass das Release seine Prüfungen bestanden hat. CLI und Console
interpretieren dieselben protokollierten Gate- und Artefakt-Ergebnisse.
`release build` endet nur dann mit **0**, wenn jede protokollierte Prüfung
bestanden wurde und kein Artefakt fehlgeschlagen ist, mit **1** bei einer
fehlgeschlagenen Prüfung oder einem fehlgeschlagenen Artefakt und mit **2**,
wenn Prüfungen fehlen oder nicht abgeschlossen wurden (einschließlich
`--skip-gates`, Zeitüberschreitungen und abgebrochener Prüfungen). Ein Fehlschlag
hat Vorrang vor nicht abgeschlossenen Prüfungen. Signale und frühere
Build-Ausnahmen behalten ihre regulären Exit-Codes ungleich null.

Die Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt
den konkreten Gate- oder Artefakt-Grund an und bewahrt dessen Release-ID,
Manifest, Logs und Einzelergebnisse zur Diagnose auf. Erfolgreiche
Build-Prüfungen autorisieren noch kein Deployment: Ziel-, Quellen-, Runtime-,
Rollen- und Lifecycle-Zulassungsprüfungen laufen weiterhin bei der Auswahl des
Releases.

### Eine SDK-Quelle auswählen {#choose-an-sdk-source}

Repository-Standort und Vertrauen sind getrennte Aspekte. Omnitron verwendet Git
statt der API eines Hosting-Anbieters, um die Quellhistorie zu prüfen. GitHub,
GitLab, private Server, Mirrors und lokale Repositories nutzen denselben Vertrag.
Das Repository des offiziellen Pakets ist ein durch dessen Metadaten
vorgegebener Standardwert, keine Plattformanforderung.

Bewahren Sie Projekt-Standardwerte neben den bestehenden Release-Gates in der
`package.json` des Workspace auf:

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
entspricht. Das Weglassen impliziert nicht `main`. Die Konfiguration wird aus
dem ausgewählten Projekt-Commit gelesen. Die Auswahl folgt einer festen
Reihenfolge: ein Build-Override, das committete `omnitron.framework` und
anschließend die Repository-Metadaten des im Lockfile fixierten
Framework-Pakets. Legacy-Pakete ohne Repository-Metadaten verwenden das
deklarierte Repository des Builder-Pakets. Die verknüpfte Entwicklung nutzt
ihren verknüpften Checkout, sofern keine explizite Quelle ausgewählt wird. Eine
ungültige explizite Konfiguration schlägt fehl, statt stillschweigend eine
andere Quelle zu wählen.

Ein gezielter Override pro Build ersetzt diese Auswahl:

Über Console oder RPC erfordert die Auswahl eines anderen SDK-Repositorys oder
die Angabe eines nicht leeren Umgebungs-Overrides eine aktuelle
Administrator-Sitzung sowie einen dauerhaften Audit-Eintrag vor dem Start des
Builds. Quell-Skripte und Umgebungseinstellungen für Git, Paketmanager oder
Interpreter können Code als OS-Benutzer des Controllers ausführen. Das Audit
protokolliert die Namen der Umgebungsvariablen, niemals deren Werte. Ein leeres
Umgebungsobjekt stellt keinen Override dar. Betreiber können registrierte
Projekte weiterhin mit committeten Quelleinstellungen und der bestehenden
Controller-Umgebung bauen. Die lokale CLI arbeitet mit den bestehenden
Zugriffsrechten des aufrufenden OS-Benutzers; die Umgebungsvalidierung gilt
dennoch.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrationen und Browser-Formulare können dieselbe Anfrage mit der reinen
Funktion `parseFrameworkSource` aus `@omnitron-dev/omnitron/release-source`
validieren. Sie gibt den `FrameworkSource`-Vertrag zurück und weist unbekannte
Felder, mehrdeutige Refs und Zugangsdaten ab; sie ruft keinen Code ab und
erteilt keine Berechtigung zum Bauen.

Der Build-Dialog der Console stellt dieselben Optionen unter **SDK source**
bereit. Gewöhnliche Builds benötigen keine zusätzlichen Felder. CLI und Console
melden im Build-Fortschritt das ausgewählte Repository, das Ref und den exakten
Commit. Overrides werden zusammen mit der Build-Anfrage protokolliert, und das
resultierende Manifest hält das aufgelöste Repository, den exakten Commit sowie
ein gegebenenfalls erforderliches Ref fest. Die Console deaktiviert Overrides
ohne aktuellen Administratorzugriff oder wenn ein älterer Controller keine
Unterstützung meldet; diese Controller behalten ihr bisheriges Verhalten zur
Quellenauswahl bei. Zugangsdaten müssen im SSH-Agent oder Credential-Helper von
Git verbleiben; URLs mit Passwörtern oder HTTP-Tokens werden bereits vor der
Protokollierung der Anfrage abgelehnt.

Registry-Downloads verwenden die eigene Konfiguration, Authentifizierung und den
HTTP-Client von pnpm. Der saubere ausgewählte Workspace liefert
`pnpm-workspace.yaml` und `.npmrc`; die Benutzerkonfiguration liefert
Zugangsdaten, einschließlich benutzerspezifischer `tokenHelper`-Befehle.
Scope-Registries, TLS- und Proxy-Optionen folgen derselben Rangfolge wie die
Frozen-Installation. Die Download-Verifizierung führt niemals Paket-Lifecycle-
oder `.pnpmfile`-Hooks aus. Die ursprünglichen komprimierten Bytes müssen mit
dem committeten SHA-512 übereinstimmen, bevor ihr Inhalt die Paketidentität
feststellen kann.

Betreiben Sie den Controller in einer regulären Umgebung ohne
Git-Repository-/Objekt-Umleitungen wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY`.
Die Quellenverifizierung lehnt diese Overrides ab, da sie verändern können,
welches Repository inspiziert wird. Der Release-Executor erbt umgebende
Umgebungsschlüssel. Eine interne Registry-Anfrage, die das Entfernen eines
Schlüssels erfordert, wird vor dem Start eines Workers abgewiesen; eine
Teilumgebung wird nicht als isolierte Prozessumgebung behandelt.
Git-Credential-Helper und SSH-Konfiguration bleiben verfügbar.

### Aus lokalen Quellen bauen {#build-from-local-sources}

Der lokale Git-Checkout des registrierten Projekts liefert dessen ausgewählten
Commit; ein erreichbarer Projekt-Hosting-Dienst ist nicht erforderlich, um
diese lokalen Eingaben zu klonen. Verwenden Sie explizit ein lokales
SDK-Repository, wenn dessen Commit nur auf der Build-Maschine verfügbar ist:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Der Builder erstellt weiterhin saubere Klone, führt die Frozen-Installation
sowie die deklarierten Gates aus und verifiziert die Archivinhalte. Vorbereitete
Abhängigkeiten oder eine erreichbare Registry sind erforderlich; die Wahl von
lokalem Git macht fehlende Pakete nicht verfügbar. Für einen vollständig offline
ausgeführten Build bereiten Sie diese Abhängigkeiten und alle Gate-Fixtures
zuerst vor.

Die Quellenveröffentlichung ist eine separate Beobachtung zur Build-Zeit. Ein
lokales Repository kann eine gültige Build-Eingabe sein, ohne remote
veröffentlicht zu sein. Ein Netzwerkfehler oder eine nicht verfügbare
Abstammungshistorie ist **unverifiziert**, kein Beweis dafür, dass ein Commit
unveröffentlicht ist. Zwischengespeicherte Remote-Tracking-Branches allein
belegen keine Veröffentlichung. Die Richtlinie `release.requireOnRemote` des
Stacks entscheidet, ob eine bestätigte Remote-Veröffentlichung für das
Deployment erforderlich ist. Wenn sie weggelassen wird oder `false` ist, ist
eine Veröffentlichung keine Voraussetzung; ein Release muss dennoch jede andere
Anforderung erfüllen. Ein explizites `true` bleibt durchgesetzt, auch für
importierte Producer. Quellen-Overrides überspringen weder Gates noch
Prüfsummenkontrollen oder diese Richtlinie. Diese Zustände zeigen niemals an, wo
eine Anwendung läuft. Die Offline-Nutzung setzt außerdem voraus, dass die
ausgewählten Quellen, Abhängigkeiten und deklarierten Gates in dieser Umgebung
verfügbar sind.

In der Console weisen **Releases → Built with** sowie der CLI-Befehl
`omnitron release show` die Framework-Quelle und die Paketanzahl aus. Verwenden
Sie `--json` in der CLI, um die protokollierten npm-Versionen und
Integritäts-Digests einzusehen. Auf einem Remote-Stack erfordert ein
Registry-Release einen verifizierten Ausführungs-Owner und ein kompatibles
Node-Ziel. Sein Anwendungs-SDK bleibt der exakt vom Producer identifizierte
gepackte Graph; es muss nicht denselben SDK-Commit wie der Owner teilen. Ein
Backend-Upgrade allein kann einen älteren Owner für die Anwendungen zuständig
lassen.

Die Release-Zulassung beschafft native Nachweise über dieselben registrierten
SSH-Zugangsdaten, Host-Verifizierung und denselben privaten Netron-Endpunkt wie
die Installation. Sie leitet die Kompatibilität nicht aus der öffentlichen
Daemon-Version ab und verlangt nicht, dass eine Anwendung das SDK des
Controllers verwendet. Die aktuelle Remote-Probe für verwaltete Owner
unterstützt Linux-systemd-Installationen; eine lokale Installation verifiziert
ihren residenten Owner und die native ausführbare Datei auf dem lokalen Host.
Ein geänderter Owner oder Controller-Grant macht den Nachweis ungültig. Ein
nicht verfügbarer Owner, ein unvollständiges Ziel oder ein gekoppelter Daemon
führt zu einer Ablehnung vor jeder Migration oder jedem Anwendungsneustart.
Beheben Sie den angegebenen Zustand und wiederholen Sie die Release-Prüfung; das
Ändern eines Build-Stempels stellt keine Kompatibilität her.

Pinnen Sie `--project-commit`, um einen Build zu reproduzieren. Bei verknüpften
Quellen wählt `--omni-commit` eine Revision aus. Bei Registry-Paketen prüft es
den exakten Commit, der bereits durch deren Archive gepinnt ist.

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
und gestoppten Gateways gemountet sind, einschließlich älterer Gateways, die
einen Build direkt mounten. Ein fehlender `current-<project>-<stack>`-Link
identifiziert keinen anderen Build: Der ursprüngliche Mount bleibt vor der
Aufbewahrungsbereinigung geschützt. Bestehende Browser-Tabs behalten den Zugriff
auf ihre per Content-Hash adressierten Assets, wenn ein neuerer Build
veröffentlicht wird.

`--keep-source` behält die Build-Klone nach Erfolg bei. `--skip-gates`
protokolliert die Gates als nicht ausgeführt; es erzeugt kein verifiziertes
Release, das für einen Stack geeignet ist, der diese Gates erfordert.

Um die bestehenden Prüfungen des Workspace als Release-Gates auszuführen,
deklarieren Sie deren Skriptnamen in der `package.json` des Workspace. Setzen
Sie beispielsweise `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`,
wenn beide Skripte existieren. Jedes läuft der Reihe nach über `pnpm run` mit
einer Gate-spezifischen Frist (`1..1440` ganze Minuten; nicht aufgeführte Gates
erhalten standardmäßig `120` Minuten, und jedes `GateOutcome` protokolliert
`timeoutMs`). Unbekannte Gate-Namen oder Zeitlimits außerhalb des gültigen
Bereichs lassen sowohl Vorschau als auch Build fehlschlagen, und der Builder
verifiziert vor jedem Gate erneut die in Git gepinnte Gate-Richtlinie sowie die
Skriptinhalte. Ein fehlgeschlagenes oder unterbrochenes Skript lässt jedes
nachfolgende Gate als `not-run` markiert zurück. Verwenden Sie eine
Gate-Definition pro Workspace. Ein Projekt, das sowohl diese Liste (oder
`gateTimeoutMinutes`) als auch `scripts/gates.mjs` bereitstellt, schlägt bei
der Validierung fehl.

Lesen Sie die Gate-Ergebnisse und die Artefaktliste vor dem Deployment. Das
Manifest beschreibt, was gebaut wurde; der Audit-Trail des Daemons beschreibt,
welches Release ein Stack übernommen hat.

## Verstehen, was gebaut wurde und was läuft {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build, der
auf mehreren Stacks bereitgestellt werden kann; durch das Bauen oder Herunterladen
werden keine Anwendungen gestartet. Halten Sie diese Beobachtungen auseinander:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Quell-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozesszustand, Anwendungsanzahlen und Erreichbarkeit der Nodes |
| Letztes protokolliertes Deployment | Der neueste `stack.start`-Audit-Eintrag für diesen Stack |
| Attestierung | Was Probes gemessen haben, auf welchem Stack und zu welchem Zeitpunkt |
| Git-Publikations-Snapshot | Das zum Build-Zeitpunkt protokollierte Ergebnis der Quellpublikation; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**. **Deployment state**
listet dessen Stacks, die Platzierung, die Anzahl laufender/konfigurierter Anwendungen
sowie das letzte protokollierte Deployment auf. Dieselbe Ansicht erscheint in den
Release- und Stack-Details. Stack- und Release-Links verbinden diese Ansichten miteinander.
Die Artefaktliste zählt den Speicherplatz auf dem Controller innerhalb des ausgewählten
Projektfilters. Sie ist keine Zählung aktiver Deployments.
**High host load** protokolliert, wenn der Fünf-Minuten-Load-Average eines Build-Hosts
beim Abschluss der Prüfungen über der Anzahl seiner CPU-Kerne lag; die Gate-Ergebnisse
bleiben davon getrennt.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6`
zwei konfigurierte Stacks, bei denen nur der Remote-Stack läuft. Ein historisches Release
neben `test` beweist nicht, dass diese Prozesse nach späteren Updates noch denselben
Build verwenden. Aktualisierte Owner melden verifizierte Startbelege (Launch Receipts):
Die Release-ID, der ursprüngliche Manifest-SHA-256, der Artefakt-SHA-256, die Launch-ID
und der Verifizierungszeitpunkt werden bei jeder Prozessbeobachtung mitgeführt. Die Console
zeigt **Launch release verified** nur dann an, wenn jede beobachtete laufende Anwendung
vollständige, konsistente Startnachweise besitzt. Fehlende Peers, Legacy-Owner,
widersprüchliche Manifeste und gemischte Releases bleiben explizit sichtbar. Ein Receipt
identifiziert das beim Start zugelassene Artefakt; es prüft nicht fortlaufend bereits in
den Speicher geladenen Code. Leiten Sie die Startidentität niemals aus dem letzten
Audit-Eintrag, einem Verzeichnisnamen oder einem Build-Cache-Marker ab. Ein nicht
erreichbarer Node oder eine fehlgeschlagene Inventarabfrage bleibt unbekannt – nicht
gestoppt oder leer. Launch Receipts vertrauen dem Node, seinem Prozess-Owner und dem
lokalen Dateisystem; sie sind keine signierten Remote-Attestierungen gegen einen
kompromittierten Host oder einen anderen Prozess mit denselben Rechten des
Betriebssystembenutzers.

Der Owner meldet zudem die aktuelle `generation` der Anwendung, unabhängig von der
`launchId` ihres Receipts. Der gemeinsame Reader verlangt, dass diese übereinstimmen,
sobald der Owner eine Generation liefert. Dies umfasst Thread-Worker, Prozess-Pools und
reine Worker-Anwendungen ohne einzelne Haupt-PID; `pid: null` bedeutet nicht, dass eine
solche Anwendung gestoppt wurde. Der Austausch eines Kindprozesses macht das aktuelle
Receipt ungültig. Bei installierten Anwendungen wiederholt der automatische Austausch vor
dem Spawnen die ursprüngliche Verifizierung der ausführbaren Datei und der
Loader-Umgebung. Sobald sich die Zugehörigkeit stabilisiert hat, prüft der Owner das
installierte Release erneut und bestätigt ausschließlich die exakten, aktiven
Supervisor-Kindprozesse und Pool-Worker, die während dieser gesamten Prüfung beobachtet
wurden. Eine geänderte Datei, eine fehlgeschlagene Zulassung, ein fehlender Worker oder
ein gleichzeitiger Stopp belässt den Grund ausdrücklich auf **unreported**. Normales
Worker-Recycling kann daher wieder ein verifiziertes Receipt erlangen, ohne dass die
gesamte Anwendung neu gestartet werden muss. Ein teilweise abgeschlossener Resize kann
die tatsächlichen Mitglieder bestätigen; Readiness und die angeforderte Worker-Anzahl
bleiben getrennte Beobachtungen.

Eine veraltete oder fehlerhafte Generation lässt sich durch eine positive PID nicht
retten. Ältere Owner ohne Generation behalten ihre PID-basierte Auswertung bei;
Anwendungen ohne Haupt-PID bleiben **unreported**, bis ein aktualisierter Owner ihren
Start beobachten kann. Ein Backend-Update allein kann diesen fehlenden Nachweis nicht
herbeiführen. Bei verteilten Stacks trägt jede physische Replik ihre eigene Generation
und ihr eigenes Receipt; eine aggregierte Zeile ersetzt niemals eine nicht verfügbare
Replik.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Dieser schreibgeschützte Befehl verwendet dasselbe Modell wie die Console. Exit-Code `0`
bedeutet, dass die verfügbaren Beobachtungen den Bericht auflösen; `2` steht für
unvollständige Nachweise, einschließlich eines nicht gemeldeten aktuellen Releases oder
einer nicht verfügbaren Historie bzw. eines nicht verfügbaren Inventars; `1` bedeutet
einen Befehlsfehler. Das JSON trennt `inventory`, `history` und `runningRelease` pro
Stack. Das ältere `list`- und `show`-JSON behält `deployedOn` aus Kompatibilitätsgründen
bei und kennzeichnet dessen Bedeutung mit `deploymentEvidence: "audit-history"`.

Wenn Startnachweise fehlen oder sich eine Installation möglicherweise geändert hat,
verwenden Sie **Inspect installed files** in der Zeile des Deployment-Zustands des
Stacks oder `--inspect-installed` in der CLI. Dies ist eine explizite, schreibgeschützte
Operation, die Viewern zur Verfügung steht; sie läuft niemals während des
Status-Pollings und startet niemals Anwendungen neu. Der Node bindet seinen Lesevorgang
an aktuelle Owner-Beobachtungen des Prozesses, der Startzeit und des Einstiegspunkts und
hasht anschließend die vorgehaltenen Archive sowie den aktuellen Bootstrap. Der
Controller gleicht den SHA-256 des Archivs **und die Byteanzahl** mit jedem passenden
Projektmanifest ab.

Das Ergebnis trennt ein beibehaltenes Basis-Release von installierten Modifikationen.
Ein geänderter Bootstrap oder ein abweichend gemeldeter Framework-Build gilt als
**modified**. Wiederverwendete Artefakte können zu mehreren Releases passen: Alle
Kandidaten bleiben als mehrdeutig sichtbar. Ein passender Bootstrap ist nur eine partielle
Installationsprüfung; andere Dateien und der geladene Arbeitsspeicher wurden damit nicht
nachgewiesen. Festplattenbeobachtungen erzeugen niemals Launch Receipts. Fehlende
Archive, nicht unterstützte Node-Backends, nicht verfügbare Build-Stempel, Katalogfehler
und Änderungen während der Inspektion bleiben explizit sichtbar, statt zu einem falschen
Treffer zu werden. Das JSON fügt eine separate `installed`-Sammlung hinzu, ohne
`runningRelease` zu verändern; Modifikationen, Mehrdeutigkeit oder eine unvollständige
Inspektion beenden ebenfalls mit Exit-Code `2`.

Die Inspektion ist begrenzt: ein Scan pro Node, höchstens 32 Anwendungs-Handles, acht
Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiv-Eingabe pro Node.
Archiv-Unterprozesse haben ein Zeitlimit von zehn Sekunden und eine begrenzte Ausgabe;
die Festplattenarbeit des Nodes hat ein Zeitlimit von 45 Sekunden. Ein Stack inspiziert
höchstens 16 Nodes mit vier gleichzeitigen Anfragen und meldet alle Nodes, die aufgrund
des Zeitbudgets ausgeschlossen wurden. Größere Installationen oder fehlende Quellen
erfordern eine separate Integritätsuntersuchung. Vom Viewer werden keine Dateipfade,
Umgebungsvariablen oder Archivinhalte entgegengenommen.

Das neutrale Label **History: test** steht für ein protokolliertes Deployment. **Git:
publication recorded** bedeutet, dass das Manifest ein positives Ergebnis der
Quellpublikation aufgezeichnet hat. **Git: unpublished source** bedeutet, dass ein
negatives Ergebnis aufgezeichnet wurde, einschließlich einer explizit lokalen Quelle.
**Git: unverified** bedeutet, dass der Builder die Publikation nicht feststellen konnte.
Diese Labels beschreiben Quellnachweise – nicht die Ausführung auf localhost, den
Upload-Status im Artefaktspeicher oder die aktuelle Verfügbarkeit eines Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origins ab.
Zwischengespeicherte Remote-Refs allein können keine Publikation belegen. Ältere Manifeste
behalten die schwächere Remote-Tracking-Beobachtung ihres Builders bei; ein Upgrade der
Console verstärkt oder überschreibt diese Receipts nicht. Bauen Sie neu, um die neue
Beobachtung zu erhalten. Die bestehende Stack-Richtlinie `requireOnRemote` wertet
weiterhin das protokollierte Ergebnis aus, sodass ein Upgrade gepinnte Releases oder ein
Rollback nicht stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace bei. Der Deployment-Status
verknüpft diesen Namespace mit dem kanonischen Projekt/Stack und wählt den neuesten
Eintrag aus. Widersprüchliche Einträge oder ungültige Zeitstempel bleiben eine explizite
Unsicherheit; eine zusätzliche Projektregistrierung ist nicht erforderlich.

Der browserkompatible Einstiegspunkt `@omnitron-dev/omnitron/release-reading` exportiert
`readReleaseDeploymentState`, `stackDeploymentHistory` und `readSourcePublication` für
andere Clients. Er setzt die bestehenden Stack- und Audit-APIs zusammen, ohne etwas
bereitzustellen, zu starten, zu stoppen oder zu deployen.

## Abhängigkeitsidentität {#dependency-identity}

Führen Sie für die lokale SDK-Entwicklung `omnitron sdk init` aus, um den verwalteten
pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides
werden im Entwicklungsprofil aus dem Consumer-Workspace aufgelöst, einschließlich
transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte
Pakete oder `omnitron sdk vendored` für eingecheckte Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides. Es fragt
pnpm nach den effektiven Overrides, validiert den Paketnamen jedes Archivs und zeichnet
dessen Version sowie SHA-256 in `BUNDLE.json` auf. Das Ziel installiert exakt dieselben
Bytes. Ein fehlendes Archiv oder ein Archiv außerhalb seines Quell-Workspaces lässt den
Build fehlschlagen, anstatt stillschweigend das veröffentlichte Paket auszuwählen. Die
Kopie wird vor Abschluss des Bundles erneut verifiziert; wird ein Archiv während des
Packens verändert, schlägt der Build fehl. Archivinhalte, Auflösungskonfiguration und
Lockfiles fließen ebenfalls in den Anwendungs-Build-Cache ein, einschließlich Ersetzungen
derselben Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden dasselbe Override wie
transitive Consumer. Registry-Versions-Overrides bleiben ebenfalls erhalten.
Plattformspezifische Binärdateien werden auf dem Ziel installiert; ein
macOS-`node_modules`-Verzeichnisbaum wird niemals auf Linux kopiert. Nach der
Veröffentlichung einer Abhängigkeit auf npm aktualisieren Sie deren Version und das
Lockfile, entfernen ihr lokales Archiv-Override und verifizieren vor dem Deployment eine
saubere Neuinstallation.

### Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie bei einem koordinierten Xec- oder Kysera-Release jede exakte Version mit
dem vom Publisher gespeicherten SHA-512. Ein akzeptierter Upload, ein Distribution-Tag und
ein herunterladbarer Tarball können zu unterschiedlichen Zeitpunkten sichtbar werden.
Laden Sie nach Paketname und exakter Version aus einem frischen Cache herunter, um
denselben Index wie bei einer Installation zu nutzen. Falls dieser Lesevorgang `ETARGET`
zurückgibt, nachdem npm den Upload akzeptiert hat, bewahren Sie das ursprüngliche Receipt
auf und wiederholen Sie den Lesevorgang, sobald sich der Registry-Index aktualisiert.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Vergleichen Sie den SHA-512 der heruntergeladenen Bytes sowohl mit der
Registry-Integrität als auch mit dem Vorbereitungs-Receipt (Omnitron 0.4.46 pinnt Xec
`0.13.11` und Kysera `0.10.8`). Sobald der gesamte Batch übereinstimmt, aktualisieren Sie
die Manifeste und das Lockfile gemeinsam. Beschränken Sie jede Ausnahme vom
Mindestveröffentlichungsalter auf eine exakte, verifizierte Paketversion. Führen Sie zwei
Builds aus getrennten, sauberen Checkouts mit derselben Node-Programmdatei, derselben
pnpm-Version und demselben Ziel aus. Vergleichen Sie die Runtime, die Anwendungsarchive
und die statischen Assets und testen Sie anschließend die Zulassung der resultierenden
Archive gegen die Ziel-Runtime. Aktive Release-Registrierungen verweisen weiterhin auf
ihre ursprünglichen Digests.

### Eine Remote-Übertragung verfolgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie
`omnitron --json stack progress <project> [stack]` aus. Jeder Remote-Stack-Start weist
der Bereitstellung und Auslieferung über seine Nodes hinweg eine Operations-ID zu. Klappen
Sie **Transfer details** auf, um diese ID, den Zeitstempel oder das ausgewählte Release
zu kopieren. Zwei Stacks, die sich einen Host und einen Anwendungsnamen teilen, haben
getrennte Beobachtungen. Der neueste Bericht für jeden Stack, jeden Node und jede
Anwendung wird im Speicher des Controllers vorgehalten. Ein älterer Controller liefert
möglicherweise Berichte ohne Workspace-Identität. Die Console hält diese hinter einem
expliziten Bedienelement zurück. Verwenden Sie **Audit** für protokollierte Starts und
**Releases** für den Nachweis, welches Artefakt ein Prozess geladen hat.

## Verknüpfte Quell-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können sich ein benachbartes Omnitron-Checkout teilen. Der
Release-Builder reproduziert dieses relative Layout mit sauberen Klonen gepinnter Commits.
Anwendungs-Tooling kann dieselbe Validierung über den reinen Node-Einstiegspunkt
`@omnitron-dev/omnitron/source-layout` nutzen:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planer weist mehrere externe Quellwurzeln, Nicht-Workspace-Ziele und Layouts zurück,
die aus dem isolierten Build-Verzeichnis ausbrechen. Das Tooling muss außerdem prüfen, ob
die installierten Links und Paketmanifeste vorhanden sind. Veröffentlichte Abhängigkeiten
benötigen kein Layout mit benachbarten Checkouts. Ersetzen Sie diese Validierung nicht
durch eine zulässige Anzahl an Links: Das Hinzufügen eines Framework-Moduls ändert nichts
daran, ob ein Layout reproduzierbar ist.

Bei der Verifizierung eines gepatchten Vorgänger-Lockfiles während eines ersten
Scoped-Registry-Übergangs exportiert `@omnitron-dev/omnitron/source-layout` außerdem
`previousPrismLayout(lockfile, selector, digest)` (erfordert einen exakten
`'@omnitron-dev/prism@<semver>'`-Selektor und einen 64-stelligen Hex-SHA-256-Digest, der
mit `patchedDependencies` des Lockfiles und dem `patch_hash` jedes Prism-Snapshots
übereinstimmt). `readReleaseGraph` und `readFrameworkLayout` weisen weiterhin alle
lokalen `@omnitron-dev/*`-Patches bei Release-Kandidaten zurück.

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

Eine Attestierung protokolliert, was Probes über ein Release auf einem benannten Stack gemessen haben.
Ein erfolgreicher Build allein belegt noch nicht, dass die bereitgestellte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die release-eigenen Probes auf dem Node des Stacks bereit und führt sie
unter dessen Deployment-Lease aus. Das Projekt liefert seine Probe-Implementierung.
Der Daemon protokolliert die Ergebnisse sowie die Herkunft der Probe-Quellen.

Um stattdessen ein bereits erfasstes Ergebnis zu übermitteln:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie genau einen Eingabemodus: `--on-node` oder `--from`. Der Daemon prüft die Aktualität
der Attestierung anhand des Deployment-Verlaufs. Ein protokollierter Probe-Fehlschlag bleibt ein
Fehlschlag; das Speichern des Ergebnisses macht daraus kein bestandenes Gate.

## Ein Release zwischen Rechnern übertragen {#move-a-release-between-machines}

Konfigurieren Sie `releaseStore` in der Daemon-Konfiguration und bewahren Sie die zugehörigen Zugangsdaten
im Vault auf. Die Übertragungsbefehle verwenden den Artifact-Store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Ein Pull prüft das empfangene Release, bevor es lokal verfügbar gemacht wird.
`--root <dir>` ändert das lokale Release-Stammverzeichnis. `push --repair` schreibt Objekte neu,
wenn ein Store als beschädigt erkannt wurde; dies ist eine explizite Reparaturoperation.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einzelner S3-Bucket kann Builder auf verschiedenen Rechnern bedienen. Verwenden Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Für einen an Loopback gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit seinem lokalen Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zu demselben Bucket hinzu. Omnitron verwendet Xec, um für jede Übertragung einen privaten Forwarding-Socket zu öffnen. CLI, Build-Jobs und Console nutzen dieselbe Konfiguration.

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

Das SSH-Dienstkonto benötigt lediglich lokales Forwarding zur deklarierten numerischen Loopback-Adresse und zum angegebenen Port. Beschränken Sie dessen Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent-Forwarding, PTYs und Remote-Forwarding deaktiviert. Ein verschlüsselter privater Schlüssel kann in `ssh.passphrase` einen Vault-Eintrag angeben. Verifizieren Sie vor dem Aktivieren der Route den SSH-Server-Fingerprint über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Beschränken Sie schreibende Konten auf die Objekte ihres jeweiligen Projekts und gewähren Sie lesenden Konten nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Build a release**, um das konfigurierte Ziel anzuzeigen. Diese Prüfung liest lediglich die Konfiguration. Bestätigen Sie die tatsächliche Zustellung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host abrufen und die SHA-256-Prüfsumme des Index vergleichen. Eine geschlossene SSH-Route bricht die Übertragung ab. Durch Wiederholen des Vorgangs wird der S3-Index geprüft. Loopback-Endpunkte auf verschiedenen Rechnern sprechen unterschiedliche Dienste an, sofern die Route nicht konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Indizes im Format 2 in einen gemeinsam genutzten Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store für das Präfix jedes Projekts unabhängige Schreib-Zugangsdaten und für dessen Konsumenten Nur-Lese-Zugangsdaten aus. Gewähren Sie schreibenden Konten bedingtes PUT und GET auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein produktives Profil zuweisen. Ein lesendes Konto darf nicht schreiben können, ein Builder darf nicht in das Präfix eines anderen Projekts schreiben können, und ein anonymes GET auf einen bekannten Index muss fehlschlagen. Vergleichen Sie den tatsächlichen Index-Digest und die Archiv-Bytes nach einem Pull auf jedem beteiligten Host sowie nach einer unterbrochenen Übertragung.

Ein reines OpenSSH-Forwarding-Konto kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie für dieses Konto Unix-Socket- und Reverse-Forwarding, Agent-Forwarding, X11- sowie PTY-Zuweisung. Stellen Sie pro Node einen eigenen Schlüssel aus und machen Sie die autorisierten öffentlichen Schlüssel für das Konto lesbar. Überprüfen Sie die wirksame `sshd -T -C`-Richtlinie und testen Sie sowohl ein erlaubtes als auch ein abgelehntes Ziel. Bewahren Sie SSH-Zugangsdaten und S3-Zugangsdaten in den jeweiligen Node-Vaults auf.

Prüfen Sie sowohl den Sicherheits-Support des S3-Servers als auch dessen Kompatibilität mit bedingten Schreibvorgängen. Das archivierte MinIO-Community-Image vom September 2025 akzeptiert unter den im Sicherheitshinweis des Herstellers dokumentierten Bedingungen gefälschte Schreibvorgänge mit unsigniertem Trailer. Ein isolierter Bucket und ein privates Netzwerk verifizieren keine Anfragesignatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` gibt Prune lediglich aus, was entfernt werden würde. Über RPC (`OmnitronRelease.prune`)
und in der Console unter **Releases → Prune** erfordert das Löschen den 64-stelligen hexadezimalen `review`-Digest,
der von der Vorschau zurückgegeben wird (veraltetes `apply: true` wird abgelehnt), und unterstützt
eine Eingrenzung pro Projekt. Ein ausgeführtes Prune schützt Releases, die in den neuesten
Deployment-Datensätzen und aktiven Stack-Auswahlen genannt werden (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` sowie Worker-
oder Consumer-Nachweise). Ist dieser Verlauf nicht verfügbar
oder besitzt ein protokolliertes Release keine Identität, verweigert ein reguläres ausgeführtes Prune die Ausführung. Dieser
Schutz attestiert nicht die aktuelle Prozessidentität; bewahren Sie Wiederherstellungsartefakte
explizit auf und untersuchen Sie Out-of-Band-Deployments vor dem Löschen.

Das Aufbewahren eines Artefakts ist nur ein Teil der Wiederherstellung. Eine frühere Anwendung
muss weiterhin mit dem aktuellen Schema kompatibel sein. Siehe
[Produktionsreife](../deployment/production-readiness.md).

## Integration von Projektwerkzeugen {#project-tool-integration}

Anwendungsspezifische Probes und Kontowerkzeuge gehören in das Anwendungs-Repository.
Omnitron stellt den Node-Transport, die Deployment-Koordination und die
Container-Adressen bereit.

Die Container-Umgebung verwendet `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` und `<PROJECT>_GATEWAY_CONTAINER`. Der Namespace
ergibt sich aus dem registrierten Projektnamen in Großbuchstaben, wobei Satzzeichen durch
Unterstriche ersetzt werden. Die Werte verwenden das tatsächliche Container-Präfix des Stacks. Ein Projekt
namens `sample` erhält daher `SAMPLE_PG_CONTAINER`, selbst wenn seine
Container ein benutzerdefiniertes Präfix verwenden.

Dieser Vertrag ermöglicht es, dass eine private Anwendung als Integrationstestumgebung dient,
ohne dass ihre Identität Teil des Frameworks wird.

Operator-seitige TypeScript-Tools können `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und
`StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations` importieren.
Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus Browser-Bundles heraus und lassen Sie den
Daemon die Transport-Zugangsdaten in seinem Vault aufbewahren. Die regulären CLI- und Console-Pipelines
bleiben die Schnittstelle zum Ausführen und Verfolgen von Deployments.

### Einen Deployment-Beleg verifizieren {#deployment-target}

Eine Pipeline kann nach dem Bereitstellen eines Builds erfolgreich abgeschlossen werden. Um festzustellen, ob sie
auch die beabsichtigte Anwendung aktiviert hat, prüfen Sie das gespeicherte Ziel und den
Ausführungsbeleg getrennt. Die Hilfsfunktionen in
`@omnitron-dev/omnitron/deployment-target` beantworten drei Fragen.

| Frage | Prüfung |
| --- | --- |
| Ist dies die beabsichtigte Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem einzelnen, unbedingten Xec-Schritt ohne Wiederholungen oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss mit dem Schritt übereinstimmen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Ausführungs- und Pipeline-IDs, die erwartete Definitionsrevision, das Ziel sowie den optionalen Review-Digest. Eine parametrisierte Ausführung kann sich nicht qualifizieren. |
| Wurde die Aktivierung gemeldet? | `deploymentConfirmed` erfordert einen Erfolg sowohl für die Ausführung als auch für den einzelnen Xec-Schritt, den Exit-Code null sowie eine abschließende JSON-Zeile, die ausschließlich `status: "confirmed"` und das passende `deployment` enthält. |

Verwenden Sie `checkedDeploymentCatalog` auf den ersten beiden Ergebnissen der bereichsbezogenen Erkennung (Scoped Discovery).
Die Funktion weist nicht zugehörige Zeilen älterer Controller zurück, die den Bereich ignorieren.
Eine gespeicherte Route verleiht keine Berechtigung. Für den aktuellen Prozesszustand folgen Sie
[dem laufenden Release](#understand-what-is-built-and-what-is-running).

## Befehlsreferenz {#command-reference}

| Befehl | Zweck |
| --- | --- |
| `omnitron release build <project>` | Fixierte Projekt- und Runtime-Commits bauen |
| `omnitron release list` | Controller-Artefakte und protokollierten Deployment-Verlauf auflisten |
| `omnitron release status <project>` | Stack-Platzierung, Prozesszustand und separaten Deployment-Verlauf beobachten |
| `omnitron release show <id>` | Commits, Gates und Artefakte inspizieren |
| `omnitron release attest <id>` | Probe-Ergebnisse für einen Stack protokollieren |
| `omnitron release push <id>` | In den konfigurierten Artifact-Store hochladen |
| `omnitron release pull <id>` | Ein gespeichertes Release abrufen und verifizieren |
| `omnitron release prune` | Aufbewahrungsbereinigung in der Vorschau anzeigen oder anwenden |

Verwenden Sie `--help` bei einem Befehl, um dessen vollständigen Optionssatz anzuzeigen.

## Vorbereiten, ohne das laufende Release zu beschädigen {#prepare-without-damaging-the-running-release}

Die Remote-Installation von Anwendungen verwendet ein separates Verzeichnis, das durch Paketversion
und Artefakt-Digest identifiziert wird. Die Neuinstallation einer Paketversion löscht nicht das
derzeit laufende Verzeichnis. Eine fehlgeschlagene Übertragung, Archivvalidierung oder Zielprüfung
lässt bestehende Anwendungsdateien unverändert. Geprüfte Releases installieren bei der Ankunft niemals
Pakete. Der explizite Legacy-Entwicklungs-Bundle-Pfad verfügt über eigene Installations- und Engine-Prüfungen;
er ist kein Fallback für ein abgelehntes geprüftes Release.

Der Installationsbeleg protokolliert das unveränderte Anwendungs-SDK und die Nutzdaten,
Producer- und Consumer-Identitäten, das exakte Ausführungsziel sowie die Bindung an den physischen Eigentümer.
Die Wiederverwendung des Belegs eines anderen Eigentümers wird selbst dann abgelehnt, wenn dessen SDK-Bytes
übereinstimmen. Die Vorbereitung wertet kein Anwendungsmodul aus. Ein installierter Eintrag
muss seine Belegprüfung vor der Bootstrap-Introspektion oder Skriptausführung bestehen;
ein fehlender oder geänderter Beleg kann ihn nicht stillschweigend in eine Entwicklungs-App umwandeln.

Für jeden Node müssen alle ausgewählten Artefakte erfolgreich installiert und migriert werden, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird kein Kandidat auf diesem Node aktiviert. Zuvor erfolgreiche Migrationen wurden möglicherweise bereits festgeschrieben: Dies ist keine Transaktion über mehrere Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schemaänderungen und verifizierte Datenbank-Backups.

Die Veröffentlichung bewahrt Definitionen von Anwendungen außerhalb des ausgewählten Deployments, aktualisiert die Release-Pfade des expliziten Host-Upgrade-Vertrags unter Beibehaltung seiner Hooks und schreibt private Boot-Dateien mittels atomarer Dateiersetzung. Ein privater On-Node-Registrierungs-Snapshot unterstützt die Wiederherstellung der vorherigen Konfiguration nach einem Veröffentlichungs- oder Registrierungsfehler. Eine Veröffentlichung mehrerer Dateien kann unterbrochen werden; der Host-Upgrade-Preflight lehnt inkonsistente Konfigurationen ab. Die Wiederherstellung der Konfiguration beweist für sich allein nicht, dass laufende Prozesse zurückgerollt wurden; prüfen Sie den Anwendungszustand und das Deployment-Ergebnis.

### Im Voraus vor dem laufenden Checkout bauen {#published-source}

Angenommen, ein sauberer registrierter Checkout muss auf Revision A bleiben, während sein
veröffentlichter Branch bereits für Revision B bereit ist. Hinterlegen Sie für eine `xec update stack-auto`-Operation
ein `publishedSource`-Objekt unter `builder` in einer separaten
privaten Richtlinie. Es akzeptiert genau drei Felder.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständiger SHA von A. Der ausgecheckte Branch, seine lokale Branch-Ref und HEAD müssen übereinstimmen. |
| `commit` | Vollständiger SHA von B, ein anderer Commit, der von A abstammt. Die lokale Remote-Tracking-Ref und der vom Remote angekündigte Branch müssen beide auf B zeigen. |
| `remoteSha256` | Kleinbuchstaben-SHA-256 der genehmigten Fetch-URL ohne abschließenden Zeilenumbruch. Das Remote muss genau eine Fetch-URL und eine identische Push-URL besitzen. |

Der Aussteller baut einen sauberen Snapshot aus der verifizierten Tracking-Ref und belässt
den registrierten Checkout sowie seine Abhängigkeiten unverändert. Eine Änderung an einer der beiden
Revisionen oder am Remote vor der Auslieferung blockiert das Update. Behalten Sie dieselbe
Richtlinie für Review, Vorbereitung, Aktivierung und Abgleich nach einer verlorenen
Antwort bei. Eine spätere Branch-Änderung kann Ihnen nicht sagen, ob eine ausgelieferte Operation
gelaufen ist. Prüfen Sie deren Beleg, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen
Branch zu folgen. Verifizieren Sie bei einer Backend-Übergabe separat alle
[historischen Mount-Belege](./backend-handoff.md#historical-mounts).

### Selektive Tests, Issuer-Builds und Offline-Bundles {#selective-tests-and-issuer-builds}

- **Selektive Testvorschau und -ausführung:** Zeigen Sie vor dem Start an, welche Test-Gates ein Build bei einer gepinnten Revision ausführen würde:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (Die Übergabe des zurückgegebenen `--test-scope <digest>` bindet den Build exakt an diese Auswahl; beachten Sie, dass flache Klone ohne `--test-base`-Historie eine betroffene Teilmenge nicht nachweisen können). Projekte, die selektive Gates implementieren, stellen `scripts/gates.mjs --only=...` bereit. Stacks, die Producer-Artefakte importieren, können zudem `release.requiredProducerGates` in `StackReleaseRequirements` erzwingen.
- **Issuer-Builds und Offline-Registry-Bundles:** Delegieren Sie die Release-Erstellung mit `omnitron release build ... --issuer <node-id> --run-id <uuid>` an einen registrierten Issuer-Node (oder prüfen Sie den Build-Plan mit `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Für Linux-x64-Issuer-Builds ohne Live-Zugriff auf die Registry stellen Sie einen verifizierten Offline-Mirror über `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` bereit.
- **Offline-Web-Subtree- und native `sourceStamp`-Verifizierung:**
  `inspectReleaseArtifact` verifiziert sowohl `subtree: { directory, manifestSha256, artifactSha256 }` für statische Web-Builds als auch `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) für native Artefakte.
- **Übernahme von Vendored-SDKs und Vorbereitung eines Rollbacks:** Vendorn Sie eine saubere Omnitron-Revision mit `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` und übernehmen Sie diese über `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Bevor Sie einen Consumer-Stack auf ein neues Registry-SDK-Release umstellen, bereiten Sie dessen Rollback-Snapshot mit `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>` vor und prüfen Sie anschließend das resultierende vorbereitete Token mit `omnitron sdk registry --prepared <token> [--start-stopped] --check` (`--prepare` und `--check` schließen sich gegenseitig aus, und `--previous` erfordert `--registry-artifacts`).

### Unveränderliche Pools für statische Assets {#immutable-static-asset-pools}

Um `ChunkLoadError` zu verhindern, wenn Benutzer Tabs über Frontend-Deployments hinweg geöffnet lassen, bewahren Sie frühere gehashte Assets im unveränderlichen Asset-Pool des Hosts unter `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` auf:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Jede Anfrage deklariert den Eigentümer `(project, stack, app)` sowie ein SHA-256-Manifest des gesamten Verzeichnisses. Die Veröffentlichung lehnt URL-Kollisionen mit abweichenden Bytes ab, zeichnet ein dauerhaftes ausstehendes Manifest für die Absturzwiederherstellung auf und liefert für nicht vorhandene Assets echte `404`-Antworten mit `Cache-Control: no-store` aus (niemals ein SPA-HTML-Fallback). Serverseitige Deployment-Skripte können `RemoteDeployer.carryPreviousBuildForward` (auf den Eigentümer beschränkt), `immutableAssetsRoot(owner)`, `publishLocalAssets` und `verifyLocalAssets` (`LocalAssetProof`) aus `@omnitron-dev/omnitron/operations` verwenden.

### Ein Gateway stagen, während die alte Website Traffic bedient {#prepare-gateway}

Fordern Sie für ein direktes Gateway das Staging während der **ersten** Files-Auslieferung an. Halten Sie ausgehend von einem gebauten Controller-Checkout mit geprüfter Anwendungs-Policy bei der Vorbereitung an, um das Ergebnis vor der Umschaltung zu prüfen.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidaten-Baum, während die ursprüngliche Website live bleibt. Eine bestehende Vorbereitung behält ihre ursprünglichen Eingaben bei. Bei der Aktivierung prüft der `preserve`-Übergang die laufende Infrastruktur sowie die geprüften Quell- und Zielbäume. Eine Rückkehr prüft zudem die ausgewählte Generation.

Wenn das Release ein einzelnes bestehendes OpenResty-Modul ändert, müssen beide Peers `--stage-gateway-lua` unterstützen. Geben Sie diese Option bei der ersten Vorbereitung zusammen mit `--stage-direct-gateway` an. Im eingehängten Verzeichnisbaum darf sich nur eine reguläre `lua/<name>.lua`-Datei mit dem Modus `0644` ändern. Das Verzeichnis muss in demselben Gateway-Container schreibgeschützt (read-only) eingehängt bleiben.

Während des beibehaltenen Stopps verifiziert der Empfänger die eingehängten Bytes, testet die Konfiguration und erlaubt nach der Validierung ein einziges Neuladen (Reload). Dabei muss er stabile Ersatz-Worker unter demselben Master beobachten. Das Gateway-Wartungs-Fencing verwendet Redis-Lua-Compare-and-Set auf Deploy- und Notice-Schlüsseln, und sowohl Host-Upgrades als auch Anwendungs-Rollouts verifizieren `/` und `/api/main/health` (wobei JSON `status: "online"` erforderlich ist und ein SPA-HTML-Fallback abgelehnt wird) unter einer Gateway-Generation und einem Probe-Token. Der Versand von Anwendungs-Rollouts nutzt `OmnitronProject.dispatchReviewedRelease` (wobei einmalig verwendbare Controller-Versuchszähler gebunden werden, sodass ein unterbrochener Versand einmalig sicher fortgesetzt werden kann, 3 neue gesunde Beobachtungen im Abstand von mindestens 5 Sekunden erforderlich sind und `builder.sdk` sowie Worker-Pool-Handles verifiziert werden); unbeaufsichtigte Linux-Deployments können außerdem über `pnpm exec xec update deploy <policy>` gesteuert werden. Falls eine Antwort ausbleibt oder Worker driften, bewahren Sie beide Builds, den Stopp-Datensatz und das Empfänger-Journal auf. Bereinigen Sie den Vorgang, bevor Sie eine weitere Aktion ausführen. Wiederholen Sie das Neuladen nicht.

Wenn ein direkter Gateway-Upload vor der Veröffentlichung abgelehnt wird, beendet sich die empfangende CLI mit `GATEWAY_UPLOAD_REFUSED` und bewahrt das Empfänger-Journal auf, ohne den Live-Selektor oder laufende Anwendungen zu verändern. Sowohl der Controller als auch die empfangende CLI können einen einzelnen rein statischen Wiederholungsversuch prüfen:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Lassen Sie `--stage-direct-gateway` und `--stage-gateway-lua` bei Prüfung und Wiederholungsversuch weg; Xec stellt die ursprünglichen Staging-Eingaben aus dem Vorbereitungs-Journal wieder her. Die Prüfung verifiziert die ursprüngliche Anfrage, beide installierten Anwendungsbäume auf dem Empfänger, den Live-Selektor sowie die Ablehnungsnachweise (Protokoll 1 prüft den einzelnen unberührten abgelehnten Upload hinsichtlich passender Archivgröße und SHA-256; Protokoll 2 verifiziert das typisierte Ablehnungssiegel). Ein Wiederholungsversuch stagt nur den statischen Baum, ohne Anwendungen neu zu installieren, den Selektor umzuschalten oder das Gateway neu zu laden.

Für einen lokalen Working-Tree-Stack mit erhaltenen Containern lesen Sie [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), um eine einzelne lokale `lua/*.lua`-Änderung gegen Git-Commits und live eingehängte Dateien zu prüfen und zu attestieren. Prüfen Sie nach einem Kaltstart auf einem deaktivierten lokalen Stack ohne aktiven Infrastruktur-Monitor zunächst die beibehaltenen Container mit `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (was `coldGateway: true` markiert und ein explizites `--review <digest>` erfordert, um `retainedGatewaySha256` aufzuzeichnen), und führen Sie anschließend `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` aus. Die Bestätigung des kalten Gateways belässt Anwendungen im gestoppten Zustand (`savedStart: null`, `launch: "separate-review-required"`) und autorisiert keinen Start, kein SDK-Update, kein Backup und keine Datenbankmigration.

`omnitron fleet publish-assets` bewahrt unveränderliche öffentliche Assets separat auf. Wählen Sie eine Node-ID oder `--local` und übergeben Sie `--request` mit dem Eigentümer und den gepinnten Quell-Inventaren. Der Beleg meldet hinzugefügte und wiederverwendete Dateien. Dadurch können alte gehashte Chunks für Browser über eine Umschaltung hinweg verfügbar bleiben.

Das Deployment-Protokoll verwendet versteckte Empfänger-Befehle, die als registriertes Service-Konto mit privaten `0600`-Archivdeskriptoren (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512-MiB-Limit) und Deskriptor-Identitätsprüfungen vor der Veröffentlichung ausgeführt werden: `omnitron fleet verify-published` verifiziert beide installierten Anwendungsbäume und Eigentümernachweise, `omnitron fleet probe-static` prüft das Service-Konto und das private Lock-Verzeichnis, `omnitron fleet receive-static` streamt und validiert das Archiv über stdin, `omnitron fleet review-static` inspiziert Ablehnungsnachweise schreibgeschützt, `omnitron fleet select-static` prüft oder schaltet den direkten Selektor um, und `omnitron fleet gateway-operation` führt eine genehmigte Veröffentlichung durch. Führen Sie den geprüften Deployment-Workflow aus, anstatt diese Worker manuell aufzurufen. Siehe die [Anleitung für Host-Upgrades](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md).

Für additive PostgreSQL-Migrationen, die das Staging eines kompatiblen Rückkehr-Releases mit demselben SDK (`xec recovery-handlers`), die Verifizierung historischer Registry-Migrationsprogramme (`reviewRegistryCliRelease`) und die Koordination eines registrierten PostgreSQL-Dateneigentümers (`xec migrate-release`) erfordern, siehe [Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

### Nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das ausliefernde Inventar mit der Konfiguration, die ein neuer Daemon von der Festplatte laden würde. Fehlende Anwendungen oder veraltete Release-Pfade lassen den Preflight-Check fehlschlagen, bevor der Daemon gestoppt wird. Die tatsächliche Node-Programmdatei eines geforkten Daemons wird erfasst und für einen kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts zu verändern. Systemd-Upgrades bewahren die erfasste Runtime-Bindung der Unit. Anwendungsspezifische Health-Checks müssen nach der Wiederherstellung bestanden werden.

Neue Nodes ohne Runtime verwenden standardmäßig Node 22.23.4. Bestehende Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die Engine-Kompatibilität der Anwendung und verwenden Sie eine explizit abgegrenzte Runtime- oder Supervisor-Konfiguration, wenn Sie einen Host upgraden, auf dem weitere Software läuft.
