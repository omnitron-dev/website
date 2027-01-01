---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Erstellen Sie Builds aus gepinnten Projekt- und Runtime-Commits, verifizieren Sie Artefakte, attestieren Sie diese auf einem Stack und halten Sie einen Wiederherstellungspfad bereit."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "e028a816d5103a3f"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt das Erstellen eines Artefakts von dessen Deployment. Ein Release
zeichnet den **Projekt-Commit** und den **Omnitron-Commit** auf, die zum Bauen seiner
Anwendungen verwendet wurden. Der Build läuft in sauberen Klonen und speichert seine Gates, Artefakte
und sein Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Geben Sie dem Build-Runner einen separaten Reader. Stellen Sie sicher, dass die gepinnten Versionen verfügbar sind, bevor Sie ein Release erstellen.

Committen Sie exakte Plattformversionen in Ihrem pnpm-Katalog und das daraus resultierende Registry-Lockfile.
Bei einem lokalen Framework-Checkout bereitet `omnitron sdk init` einen kleinen
pnpm-Hook für das Consumer-Repository vor. Committen Sie diesen Hook und das aktualisierte Lockfile.
Stoppen Sie Anwendungen im Arbeitsverzeichnis (Working Tree), bevor Sie deren installierte Abhängigkeiten wechseln.
Aus dem Consumer-Workspace heraus:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl baut die ausgewählten Pakete und verifiziert deren physische Auflösung
über die Workspace-Importer hinweg. Ein privates Profil unter `.omnitron/dev-sdk` stellt
normalen Installationen, Testbefehlen und IDEs die lokalen Overrides und das pnpm-Lockfile bereit.
Lassen Sie den Befehl laufen, während Sie die Plattform bearbeiten. Er überwacht Quellcode-Änderungen,
wartet auf erfolgreiche Builds und aktualisiert anschließend betroffene Online-Anwendungen, deren
Watch-Richtlinie im benannten lokalen Stack aktiviert ist. Ein Vite-Frontend kann die
gebauten Module der ausgewählten Pakete über seinen normalen HMR-Pfad ausliefern. Lassen Sie `--stack` weg,
um das Neuladen der Anwendungen selbst zu steuern. Verwenden Sie `--no-watch`, um das Profil
separat zu installieren. Setzen Sie die Überwachung mit `omnitron sdk dev --stack dev` fort. Die gespeicherte Auswahl bleibt erhalten,
aber der Watcher ist ein Vordergrundprozess: Er stoppt, sobald dieser Befehl beendet wird.

Eine Änderung der Auswahl sichert zunächst die aktuelle Abhängigkeitsinstallation und
die Build-Ausgaben in `OMNITRON_DEV_CACHE`. Diese Wiederherstellungskopie ist getrennt von
Anwendungsdatenbank-Backups: Sie ermöglicht es `sdk recover`, exakt die
vorherigen SDK-Bytes ohne erneuten Build oder erneute Abhängigkeitsauflösung wiederherzustellen. Legen Sie den
Cache auf ein Entwicklungsvolume mit ausreichend Speicherplatz für die gemeldeten gesicherten Bytes.
Ein expliziter einmaliger Rebuild oder ein geprüfter Start sichert ebenfalls eine Wiederherstellungskopie,
wenn die Auswahl bereits aktiv ist. Ein Turbo-Cache-Treffer kann dennoch Dateien
im Ausgabeverzeichnis ersetzen.

Ab Omnitron 0.4.13 nennt jede SDK-Fortschrittszeile die nächste Phase und
gibt die Dauer der abgeschlossenen Phase zusammen mit der insgesamt verstrichenen Zeit an.
Die Inventarisierung misst die ausgewählten Dateien. Die Sicherung (Retention) kopiert sie und prüft die
Kopien. Die Verifizierung prüft die Originaldateien erneut und speichert den Wiederherstellungsnachweis.
Die gemeldete MiB-Angabe umfasst Abhängigkeiten und generierte Ausgaben.

Dateilesevorgänge, Eingabeprüfungen, Receipt-Hashing, Archivverifizierung und unabhängige
Kopien laufen mit begrenzter Parallelität (parallele Kopien von Geschwisterbäumen über gemeinsame
Lanes, abbrechbares Worker-Thread-Hashing für nicht-triviale Verzeichnisbäume und ein gemeinsames
Dateideskriptor-Budget während der Verifizierung installierter Framework-Archive). Fortschrittszeilen
melden abgeschlossene reguläre Dateien, symbolische Links und logische MiB höchstens
einmal alle 2 Sekunden während `retain` und einmal bei `verify` (einschließlich logischer
Bytes von verworfenen Cache-Kandidaten und geklonten Dateien, nicht der physischen Festplattenbelegung).
Der Nachweis zeichnet Inhalt, Dateimodi und symbolische Links in deterministischer
Reihenfolge auf. Schlägt das Kopieren fehl, werden alle aktiven Schreibvorgänge beendet, bevor das private
Staging-Verzeichnis entfernt wird. Die Wiederherstellung verweigert fremde Änderungen oder einen unterbrochenen Schreibvorgang,
dessen Eigentümerschaft nicht festgestellt werden kann. Stoppen Sie Quell-Consumer vor der Wiederherstellung; ein
Timeout ist kein Beweis dafür, dass ein alter Schreibprozess gestoppt wurde.

Bei einem absichtlich gestoppten Working-Tree-Stack bestätigen Sie zuerst, dass beim letzten
Stopp die Infrastruktur beibehalten wurde. Holen Sie ein frisches Start-Review für diesen gestoppten
Zustand ein und übergeben Sie dessen Digest dann an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Der Watcher baut das SDK und fordert einen Start für diesen Stopp an. Die ersten
bestätigten Anwendungsgenerationen etablieren die SDK-Receipts. Falls die Antwort
verloren geht, prüfen Sie den gemeldeten Zustand, bevor Sie es erneut versuchen. Anwendungen, die
ihr eigenes HMR verwalten (`watch: false`), werden separat gemeldet. Fügen Sie `--no-watch` für
einen einzelnen geprüften Start hinzu.

`omnitron --json sdk status` meldet den aktiven Ursprung (Origin) und die Anzahl verifizierter Imports.
Fügen Sie `--explain` hinzu für eine Offline-Diagnose, die lokale Registry-Metadaten,
Checkout-Revision/-Tree, Lockfile/Inputs, aufgelöste SDK-Versionen und
`previous.identity` vergleicht (wobei ältere macOS-Receipts als
`device-changed-without-uuid` identifiziert werden — neue macOS-Receipts binden APFS-Volume-UUID + Inode,
sodass Remounts verifizierbar bleiben, und `verifyPreparedRegistryInputs` unterstützt
die Migration weg von älteren Gerätenummer-Receipts), ohne den Execution
Owner zu kontaktieren (`admission: "not-checked"`).
Fügen Sie `--stack dev` hinzu, um bestehende Receipts gegen die aktuellen Generationen des Owners
zu prüfen, einschließlich Ketten akzeptierter `local-sync`-Runtime-Updates, die
über die schreibgeschützte `registrySdk`-Baseline verifiziert werden, welche während der geprüften lokalen
Runtime-Vorbereitung aufgezeichnet wurde (diese löst eine verlinkte `registeredPath`-Grenze auf ihren
physischen `root` auf und verändert niemals Installations-Receipts oder autorisiert eine SDK-Auswahl/-Wiederherstellung).
Um einen frischen `preserve`-Start (oder eine Änderung, die auf deklarierte
`staticCheckoutFiles` beschränkt ist) auf einem unveränderten akzeptierten Registry-SDK zu bestätigen, ohne
andere Stacks zu berühren, führen Sie
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(oder `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`) aus.
Wenn Sie lokale Peer-Projekte inspizieren, die während
`sdk registry --prepare/--check/--review` eine andere pnpm-Version pinnen, setzen Sie `OMNITRON_SDK_INSPECTION_PNPM` auf
einen absoluten Pfad zu einer ausführbaren pnpm-Datei. Siehe
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/SDK-REATTEST.md).
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl, der zur Distribution im Projekt-Lockfile passt.

| Projektdistribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit dem eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Archiv-Git-Blobs, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paketmanifest auf `"registry"` oder `"vendored"`, um diesen Input für Release-Builds vorzuschreiben. Geben Sie für ein Vendored-Release die vollständige Framework-Revision mit `--omni-commit` sowie das Quell-Repository für die Reproduktion an. Der Builder prüft die Archive, bevor er das Projekt installiert. Verwenden Sie `omnitron sdk recover`, falls ein Distributionswechsel unterbrochen wurde.

## Ein Artefakt neu bauen {#rebuilding-an-artifact}

Ein gezielter Build löst dieselben Stack-Namen auf wie der Daemon. Er liest
`omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout
und wendet dann Deklarationen aus der Ecosystem-Datei mit Vorrang bei Namenskollisionen an.
Artefaktauswahl, Datenbankmigrationsprogramme und statische Gateway-Dateien
nutzen diese aufgelöste Zuordnung. Eine ungültige Stack-Datei stoppt den Build.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der Builder
klont das gesamte Repository am ausgewählten Commit und liest diese Konfiguration
von ihrem registrierten Pfad. Von dort ausgehend sucht er das nächstgelegene committete
`pnpm-lock.yaml` bis hinauf zum Repository-Root. Das Verzeichnis dieses Lockfiles steuert
die Abhängigkeitsinstallation, Workspace-Builds und Gates. Eine verschachtelte Konfiguration kann
das Monorepo-Lockfile gemeinsam nutzen. Das Manifest zeichnet dessen relativen Pfad in
`project.directory` auf.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder Bootstrap-Anwendung.
Während der Paketierung löst der Builder dessen öffentlichen Einstiegspunkt
innerhalb des installierten Anwendungsgraphen auf. Eine Titan-Abhängigkeit, die nur von einem
übergeordneten Workspace bereitgestellt wird, lässt diese Prüfung fehlschlagen, bevor ein Archiv geschrieben wird.

Bauen Sie aus sauberen Projekt- und Framework-Commits mit den eingecheckten Lockfiles und
ihrem gepinnten Paketmanager. Der Build-Zeitstempel in einem sauberen Framework-Paket ist
die Commit-Zeit; der Release-Datensatz hält fest, wann der Build tatsächlich gelaufen ist. Ein Quell-Export
ohne Git-Metadaten kann `SOURCE_DATE_EPOCH` in ganzen Unix-Sekunden
für den Build-Zeitstempel bereitstellen. Die CI vergleicht die SHA-256-Hashes zweier unabhängig kompilierter und
gepackter Archive und verifiziert, dass eine Änderung von Dateiinhalten oder Ausführungsrechten
den Hash verändert.

Gleiche Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren für sich allein keinen
laufenden Prozess und beweisen auch nicht, dass für macOS gebaute native Abhängigkeiten unter
Linux laufen werden. Nutzen Sie das Launch-Receipt und die Runtime des Ziels, wenn Sie einen Stack prüfen.

### Build-Speicher wählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefaktinspektion und das Pruning verwenden dasselbe
`OMNITRON_RELEASES_DIR`. Ohne diese Variable liegen Releases in
`$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie diese Variable in
der Umgebung sowohl des Controllers als auch der CLI, um Quell-Checkouts,
installierte Build-Abhängigkeiten, Logs und Artefakte auf ein dediziertes Laufwerk zu legen.

Erstellen Sie die Verzeichnisse zuerst auf einem eingehängten Build-Laufwerk. Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut sein und bereits existieren. Ein nicht verfügbares Laufwerk
lässt den Vorgang fehlschlagen; Omnitron erstellt keinen Ersatz-Mount-Pfad und fällt nicht
auf die Systemfestplatte zurück. Temporäre Build-Ausgaben verwenden ein eindeutiges privates Verzeichnis
unter dem temporären Root-Verzeichnis des Betriebssystems (`TMPDIR` unter macOS/Linux, `TEMP`/`TMP` unter Windows).
Jeder Kindprozess erhält dieses private Verzeichnis; ein regulärer Abschluss, ein Fehlschlag und
ein Abbruch entfernen es. Ein abrupter Abbruch des Build-Prozesses kann
temporäre Daten zurücklassen. Halten Sie den temporären Root-Pfad kurz, wenn Tests Unix-Sockets
erstellen. `--keep-source` behält Quell-Checkouts bei, jedoch keine temporären Dateien.

Die Speicherwahl obliegt dem Host. Umgebungsvariablen-Overrides pro Build können
diese Pfade nicht ändern. Eine Änderung des Verzeichnisses migriert keinen bestehenden Katalog:
Bewahren Sie dessen Artefakte und Registrierungen auf und stimmen Sie jede Verlagerung mit
aktiven Builds und Deployments ab. Ein laufender Controller muss dieselbe
Einstellung über seine normale, geprüfte Aktivierung erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit dem vom Projekt fixierten Node-Ziel und der entsprechenden pnpm-Version. Behalten Sie `verifyDepsBeforeRun: error` bei. Ein Symlink auf das gesamte `node_modules`-Verzeichnis eines anderen Checkouts verwendet auch dessen Workspace-Zustand und Verknüpfungen wieder; übereinstimmende Lockfiles allein machen dies nicht zu einer Installation dieses Checkouts. Nutzen Sie stattdessen gemeinsam den [inhaltsadressierbaren Store](https://pnpm.io/symlinked-node-modules-structure) des Paketmanagers. Führen Sie auf einem frischen Checkout die deklarierten Prüfungen des Projekts regulär aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits jedes benötigte Paket enthält. Ein fehlendes Paket gilt als nicht erfüllte Voraussetzung. Belassen Sie das Lockfile, die Archiv-Integritätsprüfungen sowie die zulässigen Build-Skripte unverändert. Das direkte Ausführen einer zugrunde liegenden Test-Binärdatei kann bei der Fehlerdiagnose helfen, beweist jedoch nicht, dass der reguläre Einstiegspunkt des Paketmanagers erfolgreich durchlaufen wurde. Native Abhängigkeiten müssen zum ausgewählten Node, Betriebssystem und zur Architektur passen.

Prüfungen der Arbeitskopie erfassen die Dateien, die während dieses Durchlaufs vorhanden sind. Committen Sie für ein Release den vorgesehenen Quellcode und verwenden Sie den vorhandenen Builder. Dieser erstellt frische Klone, installiert anhand des eingefrorenen Lockfiles und protokolliert die deklarierten Gates und Artefakte. Geben Sie für eingebundene Framework-Archive deren vollständige Quell-Revision und ein lokales Repository an, das diese enthält; der Builder reproduziert und verifiziert deren Bytes. Die Reproduktion führt das deklarierte `pnpm run build` des Frameworks einschließlich aller unterstützenden Generierungs- und Deklarationsschritte bei deaktivierten Turbo-Cache-Lesezugriffen aus. Es wird keine Teilliste von Tasks ersatzweise ausgeführt. Das Ergebnis muss mit der SHA-512-Prüfsumme jedes committeten Archivs übereinstimmen, bevor die Anwendungsinstallation oder Gates ausgeführt werden. Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler über das Workspace-Lockfile auf. Halten Sie bei einem historischen SDK die für diese Revision erforderlichen Build-Werkzeuge im `PATH` des isolierten Builders bereit. Wenn dessen Build-Skripte `npx` aufrufen, binden Sie die mit der fixierten Node.js-Distribution gebündelte npm-CLI ein. Führen Sie den deklarierten Build des Pakets im selben Image, mit demselben `PATH` und derselben Netzwerkrichtlinie aus, bevor Sie das vollständige Release qualifizieren. Der Beleg für den vollständigen Build identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungsregistrierungen und -ausgaben aus der Registry eines laufenden Controllers heraus. Erstellen Sie für den Versuch ein neues Verzeichnis, lassen Sie dessen Daemon gestoppt und verwenden Sie für beide Befehle dasselbe Verzeichnis:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält; es kann auch in einem Monorepo verschachtelt sein. Deklarieren Sie Gates über `omnitron.release.gates` in der `package.json` des Workspace oder über die vorhandene Datei `scripts/gates.mjs` (die ein regulärer Git-Blob im fixierten Commit sein muss), niemals über beides. Das optionale `omnitron.release.gateTimeoutMinutes` ordnet den deklarierten Namen unter `omnitron.release.gates` Fristen in ganzen Minuten zu (`1..1440`, Standard `120` Minuten, erfasst in jedem `GateOutcome.timeoutMs`). Der Builder verifiziert die Gate-Namen in `package.json`, Timeouts, `omnitronEsbuildRecovery`-Git-Eingaben und Skriptinhalte — sowie Vorhandensein und Typ von `scripts/gates.mjs` — nach der Installation und vor **jedem** Gate-Skript gegen den fixierten Git-Commit, sodass Lifecycle-Hooks die Gate-Richtlinie nach dem Checkout nicht verändern können. Ist keines von beiden vorhanden, verzeichnet das Manifest `not-run`; ein Artefakt ist kein Nachweis für bestandene Tests. `OMNITRON_HOME` isoliert den Controller-Zustand, nicht jedoch Testdatenbanken, Anwendungsports oder externe Dienste. Konfigurieren Sie diese separat für die Prüfungen des Projekts.

### Auflösungssemantik des Paketmanagers beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüftes Release bewahrt den aus seinem eingefrorenen Lockfile installierten Produktions-Abhängigkeitsgraphen. Die Build-Wiederverwendung hasht die wirksamen pnpm-Override-Regeln, deren Reihenfolge sowie die Inhalte lokaler Override-Archive. Versionsqualifizierte Dateien, Aliase, elternspezifische Selektoren und das Entfernen von Abhängigkeiten fließen daher in dieselbe Build-Identität ein, ohne in die Regeln eines anderen Paketmanagers umgewandelt zu werden. Eine Änderung der Archiv-Bytes unter demselben Pfad macht die Wiederverwendung ungültig; ein identischer Checkout unter einem anderen temporären Pfad hingegen nicht. Lokale Override-Archive müssen innerhalb des ausgewählten Workspace verbleiben und ihre verifizierten Bytes behalten.

Ein über npm installierbares Quell-Bundle ist ein anderes Ausgabeformat. Seine unterstützten Override-Formen sind enger gefasst. Insbesondere zielt `parent>child` bei pnpm auf ein direktes Kind-Paket ab, während ein verschachteltes npm-Override auch tiefere Nachkommen betrifft. Omnitron lehnt eine nicht unterstützte Konvertierung ab, anstatt deren Wirkung auszuweiten. Versionsqualifizierte lokale Archive erfordern ebenfalls den geprüften Release-Pfad:

```bash
omnitron release build <project>
```

Dies paketiert den verifizierten installierten Graphen für das ausgewählte Ziel. Es lockert weder Quellcode-, Lockfile-, Archiv- noch Runtime-Zulassungsprüfungen. Siehe die native [pnpm-Override-Semantik](https://pnpm.io/settings/dependency-resolution#overrides) und die [npm-Bundle-Override-Semantik](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten getrennt halten {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden in der CLI, der Console und in exportierten Manifesten zu öffentlicher Build-Provenienz. Verwenden Sie zur Authentifizierung einen Git-Credential-Helper oder einen SSH-Agenten. Release-Builds lehnen Remote-URLs, die HTTP-Benutzerinformationen, Passwörter, Query-Parameter oder Fragmente enthalten, ab, bevor sie diese Adressen klonen oder aufzeichnen. Reguläre SSH-Benutzernamen und lokale Repository-Pfade bleiben weiterhin unterstützt.

Ein vorhandenes unsicheres oder fehlerhaft formatiertes Manifest wird als **invalid manifest** mit einem sicheren Ablehnungsgrund gemeldet; es wird nicht als unvollendeter Build dargestellt. Der Katalog hält dessen Rohmetadaten einschließlich eingebetteter Producer-Manifeste zurück. Die Zulassung prüft dieselben Identitäten, ohne deren fixierte Bytes zu verändern. Stellen Sie ein verifiziertes Originalmanifest wieder her oder erstellen Sie ein neues Release mit einem Remote ohne Zugangsdaten; das Bearbeiten eines ausgewählten Manifests macht dessen Digest ungültig.

### Unabhängige Projektvorgänge {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder über **Releases → Build** in der Console einreichen. Beide übermitteln an denselben Netron-Dienst. Die zurückgegebene Job-ID identifiziert den Vorgang clientübergreifend. Wenn Sie den Client schließen, bleibt der Job unter der Aufsicht des Controllers.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Werkzeuge, Build-Slots und die Veröffentlichungsunterstützung zu prüfen. Der Build-Dialog der Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit einem einzigen exklusiven Builder. Verschiedene Projekte können gleichzeitig bauen. Eine doppelte Einreichung wird unter Angabe der bestehenden Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Der Controller startet standardmäßig bis zu zwei Builds, oder einen auf einem Einzel-CPU-Builder. Legen Sie `releaseBuildConcurrency` in der Instanzkonfiguration passend zur CPU-, Arbeitsspeicher-, Festplatten- und Testdienst-Kapazität fest. Weitere Projekte warten in der Reihenfolge ihrer Einreichung. Das Abbrechen eines in der Warteschlange stehenden Jobs entfernt diesen vor der Installation oder Ausführung. Jeder laufende Job besitzt sein eigenes Quellverzeichnis, eigene Logs, eigene Prozessgruppen und ein eigenes Abbruchsignal.

Wartende und laufende Jobs erscheinen in der Ansicht **Releases** des Projekts. Der globale Workspace zeigt aktive Jobs projektübergreifend an. Operatoren können einen Job abbrechen. Betrachter können seinen Fortschritt einsehen. Umgebungs-Overrides erfordern Administratorzugriff. Der Job-Verlauf speichert die Namen der Umgebungsvariablen und lässt deren Werte weg. Nach einem Neustart des Controllers stellt ein finales Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Inspektion bereit. Reichen Sie einen neuen Job ein, um ihn erneut auszuführen.

#### Ein qualifiziertes Release deployen {#deploy-a-qualified-release}

Führen Sie Builds auf einer Maschine aus, die dem Ausführungsziel entspricht, einschließlich Node-Executable, ABI und libc. Der Einstiegspunkt `release build` im Vordergrund unterstützt isolierte CI-Builder ohne laufenden Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Writer adressieren jede Payload per SHA-256 und schreiben einen Format-2-Index mittels bedingtem S3-PUT fest. Gleichzeitige Publisher mit unterschiedlichen Builds unter derselben ID können die maßgebliche Payload nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Reader verifizieren jede Payload und das Manifest, bevor sie das Release installieren.

Aktualisieren Sie die Controller, die in einen gemeinsamen Store veröffentlichen oder daraus abrufen, bevor Sie Format-2-Schreibvorgänge aktivieren. Aktuelle Reader akzeptieren auch Format 1. Ein unveränderter Legacy-Index verbleibt in Format 1. Das Aktualisieren seines Inhalts oder das Auslösen einer Reparatur veröffentlicht einen verifizierten Format-2-Snapshot. Bereits installierte Anwendungen verwenden ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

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

**Releases → Build a release** bietet die Option **Publish verified build to shared store**, wenn der Controller ein konfiguriertes Ziel meldet. Beide Clients reichen denselben Job ein. Die Veröffentlichung beginnt, nachdem alle Gates bestanden sind und die angeforderten Artefakte gebaut wurden. Der finale Beleg enthält die SHA-256-Prüfsumme des Index. Wenn ein Controller die Antwort verliert, prüfen Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Build im Vordergrund ausführen und sein geprüftes Verzeichnis mit `release push` von einer konfigurierten Maschine aus veröffentlichen.

**Releases → Deploy** und der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die initiale Prüfung erfolgt schreibgeschützt. **Fetch and verify** überträgt ein fehlendes Release in den Controller-Katalog und wiederholt die Ziel-Zulassungsprüfung. Die Vorbereitung stellt außerdem die installierten Archive für einen lokalen Stack bereit. Operatoren auf verschiedenen Stacks, die dasselbe fehlende Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt zur Untersuchung erhalten. Ein explizites `stack start --release` kann selbst aus dem konfigurierten Store abrufen. Die automatische Wiederaufnahme verwendet die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und die Console sich ändernde Node- und Anwendungsbeobachtungen für das ausgewählte Projekt, den Stack und das Release an. Der Dialog kann den Stack öffnen, während die Ausführung weiterläuft. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließt den Start noch nicht ab. Prüfen Sie nach dem Deployment die Startbelege und die Anwendungsbereitschaft. Ein Rollback verwendet das vorherige verifizierte Release über dieselben Zulassungs- und Startvorgänge. Prüfen Sie die Datenbankkompatibilität und bewahren Sie einen stack-spezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten verändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Nodes deployen Projekte unabhängig voneinander. Unveränderliche Deployments warten bis zu fünf Minuten auf einen identifizierten Writer auf einem gemeinsam genutzten Node. Legen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration auf einen Wert zwischen 0 und 1800 fest. Null meldet einen Ressourcenkonflikt sofort. `stack progress` und die Deployment-Ansicht der Console zeigen den belegten Node sowie den Stack an, der das Lease hält. Andere bereits erworbene Nodes werden während des Wartens freigegeben. Vor der ersten Änderung nach einem Konflikt erfolgt eine erneute Zulassungsprüfung. Ein nicht abgeschlossener Remote-Befehl erfordert eine Inspektion. Alle Ziel-Nodes müssen erreichbar sein, um ihre Leases für ein unveränderliches Deployment zu erwerben.

Das Control-Plane-Design beschreibt die Eigentumsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Audit und Design für projektübergreifende Deployments](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrationsherkunft prüfen {#inspect-migration-provenance}

Ein Anwendungsartefakt erfasst das zugehörige Git-Paket in
`artifacts[].packageSource`. Die Zuordnung `migrations` identifiziert getrackte
Migrationsdateien; `migrationPrograms` identifiziert die explizit deklarierten
Einstiegsmodule, einschließlich Registries, deren Dateinamen `migrations` nicht
enthalten.

Jeder deklarierte Eintrag erfasst den Quellpfad, den Git-Blob und den
SHA-256-Hash sowie den kompilierten Pfad und den SHA-256-Hash aus der
tatsächlich gepackten Closure. Der Builder verwendet dieselben
Datenbank-Zuständigkeiten und Stack-Überschreibungen wie das Deployment. Mit
`--for <stack>` erfasst er die Deklarationen dieses Stacks. Ohne ausgewählten
Stack kombiniert er die konfigurierten Stacks und lehnt widersprüchliche
Bindings ab. Er verifiziert physische Dateien und committete Quell-Bytes, ohne
Anwendungs- oder Migrationscode auszuwerten.

Die Programmherkunft beweist weder, welche Migrationen in einer Datenbank
ausgeführt wurden, noch inventarisiert sie jede importierte Quelldatei. Eine
Registry kann sich beim Hinzufügen einer Migration ändern; ihr Fingerabdruck ist
von der unveränderlichen Migrationsdatei-Zuordnung getrennt. Der gemeinsame
Kysera-Runner bleibt dafür verantwortlich, angewendete Migrationsinhalte mit
dem Datenbankverlauf abzugleichen. Importierte Anwendungen behalten die
Aufzeichnungen des Erzeugers bei. Fehlende Aufzeichnungen in einem älteren
Artefakt bedeuten **unbekannt**, und eine leere Migrationsdatei-Zuordnung
beweist nicht das Fehlen von Migrationsprogrammen.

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
unabhängig vom untersuchten Store. Das Ergebnis enthält das Consumer-Artefakt,
dessen ursprünglichen Producer und das Target, die verifizierte Closure sowie
Größe und SHA-256 jeder angeforderten Datei. Der Standard-Store lässt sich mit
`releasesRoot` überschreiben.

Die Prüfung verwendet das Laden von Releases, die begrenzte Extraktion und die
vollständige Closure-Verifizierung wieder. Sie akzeptiert ein Target, das sich
von der Prüfmaschine unterscheidet, importiert niemals Anwendungscode, startet
keinen Owner und zeichnet keine Installation auf. Angeforderte Dateien müssen
physische reguläre Elemente sein. Das Hashing erfolgt per Streaming;
`includeContents` aktiviert optional höchstens 4 MiB pro Datei und 16 MiB pro
Anfrage. Zusätzlich zum Start-Einstiegspunkt sind bis zu 64 angeforderte
Dateien zulässig. Private temporäre Kopien werden sowohl bei Erfolg als auch bei
Fehlschlag entfernt. Die bestehenden Ressourcenlimits des vollständigen
Baum-Verifizierers gelten weiterhin.

Dies beweist die Integrität gegenüber dem vertrauenswürdigen Manifest – nicht
jedoch eine Deployment-Berechtigung, bestandene Release-Gates,
Anwendungsverhalten oder Migrationssicherheit. Ein Legacy-Archiv ohne
aufgezeichneten kompilierten Start-Einstieg, ohne Closure oder ohne Target wird
abgelehnt. Der gemeinsame Loader verifiziert alle Archive im ausgewählten
Release, sodass auch ein fehlendes oder beschädigtes Geschwisterartefakt zur
Ablehnung der Prüfung führt.

### Ausführungs-Target abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält seinen kompilierten Code,
Produktionsabhängigkeiten, installierte optionale Pakete und aufgelöste Peers.
Erstellen Sie es mit dem Zielbetriebssystem, der Architektur, dem Node-Binary
und der libc. `omnitron release show <release>` und **Releases → Built with**
zeigen das Target an. Ältere Manifeste zeigen *Target not recorded* an. Die
JSON-Ausgabe enthält außerdem den Digest der ausführbaren Node-Datei.

Die Anwendung besitzt ihr vollständiges SDK und ihren Bootstrap-Adapter.
Lokale und Remote-Installationen bewahren denselben archivierten
Abhängigkeitsgraphen: Paket-Bytes, Peers, optionale Abhängigkeiten und
Modulidentitäten bleiben genau jene, die durch den Build zugelassen wurden.
Ein unabhängig aktualisierter Owner stellt die Prozessüberwachung und die exakte
ausführbare Node-Datei bereit; er ersetzt nicht die Titan- oder Omnitron-Pakete
der Anwendung. Der SDK-Commit der Anwendung und der Owner-Commit sind getrennte
Identitäten und können voneinander abweichen.

Beide Pfade nutzen dieselbe begrenzte Archivextraktion und Closure-Verifizierung.
Vor der Ausführung verifizieren sie Archiv-Digest und -Größe, den kompilierten
Start-Einstiegspunkt, den privaten Paketgraphen, die vollständige Payload, das
Target und die zulässigen Node-Optionen. Die geprüfte Auslieferung läuft
offline, ohne Abhängigkeiten zu installieren oder den Graphen neu zu binden.
Bei einer Abweichung wird der Vorgang unter Angabe der Ursache abgelehnt;
erstellen Sie den Build für das erforderliche Target neu oder korrigieren Sie
die deklarierte Eingabe, anstatt ein installiertes Archiv zu verändern.

Remote-Zulassung und geprüfte Auslieferung verwenden dieselbe authentifizierte
native Owner-Probe. Sie verifiziert den registrierten Supervisor, den laufenden
Prozess, die versiegelte Runtime und das private residente
Netron-Ausführungsprotokoll 1. Die Probe misst das Target mit der tatsächlichen
ausführbaren Node-Datei des Owners, unabhängig vom Controller und der
SSH-Login-Shell. Die Zulassung vergleicht Plattform, Architektur, Node-Version,
native ABI, SHA-256 der ausführbaren Datei und libc mit dem Producer jedes
Artefakts. Ein übereinstimmender Framework-Commit kann diesen Nachweis nicht
ersetzen; unterschiedliche Framework-Commits sind zulässig.

Das empfangende Backend stellt den Extraktor aus seiner testierten Runtime
bereit; der Owner stellt das Ausführungs-Binding bereit. Owner-ID, PID und
Controller-Epoche werden vor Auslieferung, Registrierung und Start geprüft.
Ein unbekanntes Protokoll, ein gekoppelter Daemon oder eine geänderte Berechtigung
lehnt den Vorgang ab. Diese Prüfungen wahren die bestehenden Anforderungen an
Rollen und Empfänger-Fencing; sie stellen keine knotenübergreifende Transaktion
dar. Ein älterer Owner kann das eigene kompatible SDK seiner Anwendung
ausführen, ohne neuere Startquittungsfunktionen zu beanspruchen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit
dem im Archiv erfassten Wert übereinstimmen. Zusätzliche Modulpfade, Loader und
Preloads können nicht testiert werden. Nach dem Start verifiziert der Owner den
Anwendungseinstiegspunkt, die Runtime und den installierten Dateibaum. Anhand der
Startquittung können CLI und Console die Auslieferungshistorie von dem Release
unterscheiden, das ein Prozess tatsächlich ausführt.

### Remote-Start nach verlorener Antwort interpretieren {#remote-start-evidence}

Eine unterbrochene Verbindung lässt zwei getrennte Fragen offen: Hat der empfangende Node die Anwendung gestartet? Kann der Controller bestätigen, welches Release ausgeführt wird? Prüfen Sie die Startquittung des Empfängers, die Anzahl der aktiven Anwendungen und den Anwendungszustand, bevor Sie einen Start wiederholen.

Der Controller kann nach dem Verlust einer SSH-Antwort die bereichsbezogene Diagnose des Empfängers auslesen. Er unterscheidet zwischen einem ausstehenden Ergebnis, einem Timeout, einer verlorenen Daemon-Verbindung und einer geänderten Konfiguration. Ein Teilstart kann die Anzahl der aktiven Anwendungen enthalten. Die rohe CLI-Ausgabe verbleibt auf dem empfangenden Node.

Die Provisionierung kann bis zu zwei Minuten warten, wenn die ersten Docker-Health-Probes die einzigen noch ausstehenden Prüfungen sind. Sie prüft dieselben Container-Identitäten und das vollständige Provisionierungsergebnis vor der Anwendungsinstallation.

### Einen lokalen Stack pinnen {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout
halten. Sein ausgewähltes Release identifiziert das Archiv und das Manifest,
die für künftige Starts verwendet werden. Die Konfiguration des registrierten
Projekts liefert weiterhin die Arbeitsverzeichnisse, die Umgebung, die
Speicherorte für Daten und die Infrastruktur. Ein Stack, für den noch nie ein
Release ausgewählt wurde, startet weiterhin aus seinem Working Tree.

Die Zulassung vergleicht die Quelleingaben der Konfiguration mit dem
Release-Commit. Relative Importe können Geschwisterkonfigurationen oder
gemeinsam genutzte Dateien an beliebiger Stelle im selben Repository erreichen;
diese Dateien sowie ausgelieferte Konfigurationsverzeichnisse nehmen an der
Prüfung teil. Ein verwendeter symbolischer Link und sein aufgelöstes Ziel
nehmen beide teil: Eine alleinige Änderung des Links kann nicht stillschweigend
eine andere Konfiguration mit identischen aktuellen Bytes auswählen. Jeder
verwendete Link muss getrackt sein, einschließlich Links in Verzeichnispfaden;
sein aufgelöstes Ziel muss innerhalb desselben Repositorys bleiben und darf
keine ignorierte Quelleingabe sein. Dieselben Regeln gelten für Links, die von
ausgelieferten Konfigurationsdateien verwendet werden. Nicht getrackte oder
ausbrechende Links, ignorierte Ziele, importierter Code außerhalb des
Repositorys sowie Quellen innerhalb eines Git-Submoduls ohne eigenes
verifiziertes Binding führen zur Ablehnung der Zulassung.

Ein Fehler bei der Eingabeinventarisierung stoppt die Vorbereitung; die Menge
der geprüften Dateien wird dabei nicht stillschweigend reduziert. Gewöhnliche
ignorierte Runtime-Dateien, wie etwa maschinenlokale Secrets, die explizit von
der Konfiguration gelesen werden, bleiben Runtime-Eingaben, deren Bytes nicht
gegen den Release-Commit verifiziert werden. Diese Ausnahme macht ignorierten
importierten Code oder das ignorierte Ziel eines verwendeten Symlinks nicht
zulässig. Eine Quellquittung testiert nicht jede externe Datei und jeden
externen Dienst, die vertrauenswürdiger Konfigurationscode lesen kann.

1. Erstellen Sie das Projekt-Release für das lokale Ausführungs-Target. Jede
   Anwendung benötigt einen gepackten Einstiegspunkt und einen vollständigen
   Produktionsabhängigkeitsgraphen. Bootstrap-Apps müssen ihren eigenen
   kompatiblen Titan- und Omnitron-Adapter auflösen. Standardmäßig ist der
   gepackte Bootstrap `dist/bootstrap.js`. Setzen Sie `releaseEntry` der App,
   um eine andere kompilierte JavaScript-Datei innerhalb ihres Pakets
   auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>`
   aus. Die Vorbereitung verifiziert die Archive und legt sie in einem privaten
   Verzeichnis bereit. Sie kann ausgeführt werden, während der Stack Traffic
   bedient. Eine erfolgreiche Vorbereitung kann `prepared: true`, `ok: false`,
   `state: "requires-stop"` melden. Die Dateien sind bereit, aber aktive
   Anwendungen verwenden noch den bisherigen Code.
   Bei einem lokal mit eigenständigem Owner betriebenen Stack bedeutet
   `declarations: "refresh-required"`, dass der Controller Deklarationen von
   diesem spezifischen Kandidaten benötigt, bevor er den Erhalt prüfen kann.
   Ein Administrator führt `omnitron topology refresh <project> <stack> --release <release>`
   aus, während das aktuelle Deployment läuft. Prüfen Sie etwaige
   Erfassungsfehler pro Anwendung. Prüfen Sie die Zulassung erneut und führen
   Sie `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` aus, um die tatsächlichen Ressourcen zu
   überprüfen, bevor Sie den Stopp einplanen. Eine Platzierung, die einen
   Stopp erfordert, meldet weiterhin diesen Status.
3. Notieren Sie die aktuelle Auswahl aus `omnitron --json stack status <project> <stack>`
   und vereinbaren Sie ein Wartungsfenster für die Anwendung. Um Datenbanken
   und andere Stack-Container weiterlaufen zu lassen, prüfen Sie
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und
   führen Sie anschließend denselben Modus mit `--review <digest>` aus. Dadurch
   werden die Anwendungen gestoppt, die automatische Wiederaufnahme deaktiviert
   und sowohl die Infrastruktur-Zuständigkeit als auch das ausgewählte Release
   beibehalten. Bestätigen Sie jede Stopp-Quittung, bevor Sie fortfahren. Lassen
   Sie `--keep-infrastructure` nur weg, wenn der geprüfte Plan das Entfernen
   von Containern vorsieht. Halten Sie das vorherige Release oder den Working
   Tree für eine Wiederherstellung verfügbar.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus.
   Verifizieren Sie die Anwendungsbereitschaft und quellenspezifische
   Health-Checks. Ein einfacher nachfolgender Start, einschließlich einer
   Controller-Wiederherstellung, wählt dasselbe Manifest aus. Bei
   Projekt-Reloads bleibt der physische Release-Einstiegspunkt erhalten.

Der Controller speichert die ausgewählte ID und den Manifest-SHA-256 in SQLite.
Der Owner hält die Anwendungen im Fencing-Zustand, während sich ihre
Definitionen ändern. Wenn der Owner während des Wechsels eine Bestätigung
verliert, prüfen Sie den Stack, bevor Sie einen expliziten Start zum Abschluss
des Vorgangs auslösen. Geänderte oder fehlende Release-Inhalte blockieren den
Start.

Prüfen Sie vor dem Testen der Controller-Absturzwiederherstellung, dass
`execution.recovery.status` für die neue Generation `ready` ist. Das Stoppen
oder Starten einer Anwendung macht das vorherige Zertifikat ungültig. Bei einem
Absturz vor dem nächsten Zertifikat bedient der residente Owner weiterhin seine
Anwendungen, während der Supervisor auf den Abgleich wartet. Siehe
[Wiederherstellung nach einem Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Für ein Rollback vergewissern Sie sich, dass die betroffenen Anwendungen
gestoppt sind, und führen denselben Startbefehl mit der vorherigen Release-ID
aus. Wenn die ursprüngliche Quelle der Working Tree war, verwenden Sie
`omnitron stack start <project> <stack> --working-tree`. Diese Wahl wirkt sich
auf spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge und
Ereignisse, die während der Ausfallzeit eingetroffen sind, erfordern einen
eigenen Kompatibilitäts- und Wiederherstellungsplan. Ein Code-Rollback stellt
diese Daten nicht wieder her.

Ein lokales Pinning erfordert einen verbundenen eigenständigen
Ausführungs-Owner unter macOS oder Linux sowie den zur Build-Zeit erfassten
Digest der ausführbaren Node-Datei. Eine Allokation im Besitz eines anderen
Controllers bezieht ihr Release von diesem Controller. Ein lokales Gateway, das
ein veränderliches statisches Verzeichnis aus dem Working Tree ausliefert, kann
diese Release-Auswahl nicht nutzen. Eine Anwendung, die auf ein Skript oder
einen Symlink außerhalb des Archivs angewiesen ist, muss diese Abhängigkeit
paketieren, bevor sie gepinnt werden kann.

### Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, den geprüften Stopp und den expliziten Start, wenn ein lokaler Stack Anwendungen hinzufügt oder entfernt. Ein nicht gepinnter Entwicklungs-Stack nutzt denselben Owner-Vertrag mit seiner registrierten Konfiguration. Der Owner muss `stoppedStackReconciliation@1` ankündigen. Der CLI-Befehl `stack prepare-release` und die Release-Aufnahme der Console zeigen, welche beibehaltenen Registrierungen stillgelegt werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das ausgewählte Release ändert.

1. Bewahren Sie die vorherige Konfiguration, das vorherige Release und den Datenwiederherstellungsplan auf. Bereiten Sie die neue Konfiguration und das neue Release vor, einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der Skript-Hash eines gemeinsam genutzten Workers allein pinnt nicht das von ihm importierte SDK.
2. Prüfen und vollziehen Sie einen Stopp des **gesamten alten Stacks**. Sein beibehaltener Bestand umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden. Verwenden Sie `--keep-infrastructure`, wenn die zugehörigen Datenbanken und anderen Container erhalten bleiben müssen.
3. Starten Sie das neue Release explizit. Der Owner überprüft die exakt gestoppten Generationen, beendet veraltete Source-Watches, aktualisiert beibehaltene Definitionen und legt Registrierungen außerhalb des Zielgraphen still. Anschließend lässt er den normalen, nach Abhängigkeiten geordneten Start zu. Logs, Artefakte und Infrastruktur bleiben erhalten.
4. Überprüfen Sie das beobachtete Release und den Zustand (Health) jeder Anwendung. Prüfen Sie nach einer Unterbrechung des Controllers den tatsächlichen Owner-Zustand und wiederholen Sie den ausgewählten Start explizit. Die Kaltwiederherstellung (Cold Recovery) liest dieselbe SQLite-Auswahl. Bootvorgänge und automatische Wiederaufnahmen entfernen niemals selbstständig beibehaltene Anwendungen.

Für ein Rollback stoppen Sie den aktuellen Stack, stellen die vorherige Konfiguration wieder her und wählen explizit dessen vorheriges Release aus. Zuvor stillgelegte Registrierungen werden aus diesen ursprünglichen versiegelten Artefakten neu erstellt. Ein veralteter Plan, ein unbestätigtes Prozessende, eine unvollständige Operation oder ein fehlgeschlagener dauerhafter Schreibvorgang blockiert den Übergang; dies wird nicht als erfolgreiche Entfernung gewertet.

Für reversible Erweiterungen um eine einzelne Anwendung auf einem Empfänger, der `stoppedStackReconciliation` ankündigt, akzeptieren `omnitron stack check-release` und `omnitron stack start` die Optionen `--infrastructure preserve --add-application <name>` (für eine unabhängige App ohne Startabhängigkeiten oder Migrationen) sowie `--return-expansion <digest>` (zusammen mit `--deployment-review`), um sauber zurückzukehren.

Ein separater Entwicklungs-Stack kann dann HMR bereitstellen, während ein Stack für gemeinsam genutzte Dienste seinen versiegelten Producer-Graphen behält. Das Aufteilen eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller Anwendungen, die zu diesem alten Stack gehören. Dies bietet keinen dauerhaften öffentlichen Stopp oder eine Quellenauswahl pro Anwendung und macht einen Wechsel des gesamten Stacks nicht sicher, ohne die betroffenen gemeinsam genutzten Dienste zu prüfen.

### Entwicklungsmodus und ein ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Working Tree oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht automatisch, dass der laufende Code aus diesem Checkout stammt. Prüfen Sie die beobachtete Release-Identität und den Einstiegspunkt jeder Anwendung. Ein paketierter statischer Webserver führt kein Vite aus und bietet kein HMR; das Bearbeiten des Checkouts kann diesen Server nicht aktualisieren.

Die aktuelle persistente Auswahl gilt für den **gesamten Stack**. `stack start --working-tree` ändert spätere Starts für alle zugehörigen Anwendungen und erfordert einen geprüften Stopp dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften Wechsel pro Anwendung zwischen Working-Tree- und Release-Code. Ersetzen Sie keine installierte Payload und definieren Sie keinen Owner-Eintrag privat neu, um einen solchen Wechsel zu simulieren: Das umgeht die Auswahl und kann bei einer Wiederherstellung verloren gehen.

Ein zuverlässiger Übergang pro Anwendung erfordert dieselbe persistierte Quellenauswahl bei Start, Reread und Diagnose zusammen mit einem auf die ausgewählten Anwendungen begrenzten Owner-Übergang. Er muss andere Prozessidentitäten bewahren, eine Controller-Unterbrechung überstehen und die vorherige Quelle für ein Rollback beibehalten. Solange dieser Vertrag nicht implementiert und qualifiziert ist, darf ein Stack, der gemeinsam genutzte wissenschaftliche oder produktive Dienste enthält, nicht als Frontend-Fix in den Entwicklungsmodus umgeschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine Anwendung aus einem unabhängig gebauten Producer-Release pinnen. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Ermitteln Sie dessen ID und den exakten Wert von `manifestSha256` mit `omnitron --json release show <release-id>`; die Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256** an. Tragen Sie beide Werte in die Consumer-Konfiguration ein:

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

Bauen Sie den Consumer über den regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, Archivgröße und Digest, den eingefrorenen Einstiegspunkt (Frozen Entry), die Paketquelle und das Ausführungsziel (Execution Target). Ein altes Archiv ohne diese Einträge kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; es baut das Archiv nicht neu und ersetzt auch nicht das SDK des Producers. Der Consumer enthält die exakten Manifest-Bytes des Producers sowie dessen Archiv und bleibt somit eigenständig, falls das eigenständige Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz und deren unabhängige Gate-Ergebnisse.

Erweitern Sie unter **Releases → Artifacts** die Quelle einer Anwendung, um deren Producer-Repository und -Commit, SDK-Commit, Ziel und Manifest-Kette anzuzeigen. CLI-Text und JSON zeigen dieselbe Herkunft pro Anwendung. Die Top-Level-Quellfelder des Consumers beschreiben weiterhin seinen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen verbleiben im **Deployment state**.

Importierte Anwendungen verwenden derzeit eine verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Programmdatei, die ABI und die Plattform des Producers müssen zum lokalen Execution Owner passen, und der eigene Adapter sowie die eigenen Abhängigkeiten müssen im Archiv verbleiben. Das Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` kann externe veränderliche Daten benennen, darf aber keinen Runtime-Code und keine Abhängigkeiten aus einem Entwicklungs-Checkout wieder einführen. Ein `releaseFrom`-Eintrag darf nicht zusätzlich `bootstrap`, `script`, `releaseEntry` oder `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung verifiziert den Code, ohne den Producer-Bootstrap auszuführen. Voraussetzungen und Topologiedetails bleiben unbekannt, bis seine Deklaration über den normalen Anwendungslebenszyklus verfügbar ist; ein unaufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen Migrationsprüfungen das tatsächliche Producer-Paket mit seinen vorhandenen Migrationsdateien. Eine fehlende vorherige Herkunftsnachweisbarkeit (Provenance) oder geänderte angewendete Migrationen blockieren das Update.

Ein Remote-Deployment einer importierten Anwendung wird abgelehnt, bevor Änderungen an Provisionierung oder Registrierung vorgenommen werden. Es erfordert vom Producer erfasste Deployment-Deklarationen und einen kompatiblen Remote-Owner; ein lokaler Import gewährt diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket ausführen, ohne eine Startquittung (Launch Receipt) zu melden. Das ausgewählte Release und die geprüften Dateien bleiben nützliche Nachweise, werden jedoch beide nicht als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einem lokalen Docker-Dienst einbinden {#mount-a-release-artifact-in-a-local-docker-service}

Verwenden Sie `infrastructure.artifactVolumes`, wenn ein Dienst wie beispielsweise ein Gateway Dateien benötigt, die in einem Anwendungsartefakt ausgeliefert werden. Beispielsweise kann ein Gateway das Verzeichnis `dist/public` einer gepinnten Anwendung namens `web` bereitstellen:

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

Deklarieren Sie `web` in `apps`. Setzen Sie `enabled: false`, wenn das Gateway deren Dateien ausliefert und der Stack keinen Web-Prozess starten soll. Der Release Builder bindet das referenzierte Artefakt ein, prüft die Mount-Deklaration und erfasst alle deklarierten Migrationsprogramme. Für den Build des ersten Consumer-Releases ist weder ein laufender Stack noch eine bestehende Consumer-Installation erforderlich.

Bereiten Sie vor dem Start des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron verifiziert die installierte Payload und bindet deren Verzeichnis schreibgeschützt unter `target` ein. Die Stack-Diagnose in CLI und Console nennt die Anwendung, den Dienst und das Ziel, die noch auf die Auswahl warten. Die Topologie kann den deklarierten Dienst bereits anzeigen, bevor sein Artefakt installiert ist.

### Herkunft der laufenden Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/runtime` verwenden, um ihre dauerhaften Ausgaben mit den für ihren Start zugelassenen Bytes zu verknüpfen. Der reguläre Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über Titan-Dependency-Injection bereit, bevor Eager-Provider initialisiert werden. Dadurch wird Titan selbst keine Abhängigkeit zu Omnitron hinzugefügt.

`InstalledRuntimeContext` hat zwei explizite Zustände:

| Zustand | Bedeutung | Anwendungsverhalten |
| --- | --- | --- |
| `verified` | Der kompilierte Einstiegspunkt, die installierte Payload, das SDK-Binding, die Node-Programmdatei und die zulässigen Optionen stimmen mit der privaten Installationsquittung überein. | Erfassen Sie die Producer- und Consumer-Identität zusammen mit neuen Ausgaben. |
| `unavailable` | Die Entwicklungsumgebung oder eine ältere Installation verfügt über keinen kompatiblen Herkunftsvertrag. | Melden Sie eine unbekannte Herkunft oder lehnen Sie eine Operation ab, die diese voraussetzt. |

Fehlerhafte Metadaten, eine geänderte Payload oder eine nicht passende Runtime lösen `RuntimeOriginVerificationError` aus. Solche Fehler werden niemals zu einem `unavailable`-Kontext. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Working Tree behält ihren regulären Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten Release, Manifest, Archiv, Projekt-Commit und SDK-Commit des ursprünglichen Producers. Der Consumer erfasst das ausgewählte Release und den Anwendungsalias separat. Die lokale Vorbereitung und die Remote-Quittungserstellung verwenden dieselbe Herkunftszuordnung. Wenn ein kompatibler Owner ein Consumer-Binding verifiziert, gruppieren CLI und Console dessen Anwendungen unter diesem ausgewählten Release und behalten in den erweiterten Nachweisen jeden ursprünglichen Producer bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise als widersprüchliche Deployments interpretiert. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; ältere Startquittungen behalten ihre ursprüngliche Bedeutung.
Remote-Importe unterliegen weiterhin den oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Payload-Verifizierung beim Start ist weder eine Startquittung eines Prozess-Owners noch eine kontinuierliche Überprüfung des laufenden Arbeitsspeichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie für ein eigenständiges kompiliertes Skript `verifyInstalledRuntime(new URL(import.meta.url))` auf, bevor die eigentliche Arbeit beginnt. Dies verifiziert den tatsächlichen Skript-Einstiegspunkt; Umgebungsvariablen, der Git-HEAD eines Quell-Checkouts und eine Paketversion sind kein Ersatz dafür. Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsing validiert die sechs Identitätsfelder; es lässt kein Artefakt zu und beweist nicht, dass ein Aufrufer wahrheitsgemäße Metadaten geliefert hat.

Schreiben Sie bei einem Datensammler vor dem Öffnen eines externen Streams eine Ingestions-Sitzung mit diesem Kontext fest und bewahren Sie diese Sitzungsidentität über die nachgelagerte Verarbeitung hinweg. Kennzeichnen Sie historische Zeilen oder Nachrichten eines anderen Producers nicht mit der Runtime des aktuellen Aggregators um. Halten Sie fehlende historische Nachweise explizit fest.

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

`releaseFileHashes` lehnt Symlinks ab. Der Archiv-Writer unterstützt außerdem interne relative Links für Abhängigkeitsgraphen, sortiert Einträge, behält Ausführungsbits bei und entfernt Dateisystem-Zeitstempel. Die exklusive Erstellung schützt ein bestehendes Release, wenn zwei Builder gleichzeitig fertig werden.

## Erstellen und inspizieren {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie seine `pnpm-lock.yaml`. Der ausgewählte Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem Workspace-Importer. Der Controller löst die Registry-Konfiguration des Projekts auf, gleicht die Originalarchive mit den SHA-512-Digests des Lockfiles ab, verifiziert ihren gemeinsamen Quell-Commit und prüft die installierten Paketdateien. Ein benachbarter Omnitron-Checkout ist nicht erforderlich. Archive müssen einen vollständigen `gitHead` enthalten; ältere Pakete ohne diesen Nachweis können ihren Framework-Commit nicht belegen. Registry-Zugangsdaten gehören in die Paketmanager-Konfiguration, nicht in das Release-Manifest.
- **Committete Framework-Archive.** Ein Workspace darf lokale Framework-Tarballs in Git pinnen. Übergeben Sie den exakten Quell-Commit mit `--omni-commit <sha>`. Der Release-Builder erstellt diesen Commit unabhängig aus der ausgewählten Quelle, vergleicht die Paketinhalte mit den Archiven, prüft ihre SHA-512-Digests im Lockfile und verifiziert die installierten Paketdateien. Weder ein Hosting-Anbieter noch ein Branch-Name ist vorgeschrieben. Ein vom konsumierenden Projekt geschriebenes Manifest kann die Paketherkunft nicht allein nachweisen.
- **Verknüpfter Checkout.** Richten Sie für die Framework-Entwicklung die Workspace-Links auf einen einzelnen Omnitron-Checkout aus. Der Controller erstellt die verknüpften Pakete aus seinem sauberen Klon. Das Mischen von verknüpften und Registry-Framework-Paketen führt zum Fehlschlagen des Builds.

### Build-Ergebnis auslesen {#read-the-build-result}

Ein aufbewahrtes Manifest bedeutet, dass die Paketierung abgeschlossen wurde; es bedeutet nicht, dass das Release seine Prüfungen bestanden hat. CLI und Console interpretieren dieselben protokollierten Gate- und Artefakt-Ergebnisse. `release build` beendet sich nur dann mit **0**, wenn jede protokollierte Prüfung bestanden wurde und kein Artefakt fehlgeschlagen ist, mit **1** bei einer fehlgeschlagenen Prüfung oder einem fehlgeschlagenen Artefakt und mit **2**, wenn Prüfungen fehlen oder unvollständig sind (einschließlich `--skip-gates`, Timeouts und abgebrochener Prüfungen). Ein Fehlschlag hat Vorrang vor unvollständigen Prüfungen. Signale und frühere Build-Ausnahmen behalten ihre regulären Exit-Codes ungleich null.

Die Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt den spezifischen Gate- oder Artefakt-Grund an und bewahrt Release-ID, Manifest, Logs und Einzelergebnisse zur Diagnose auf. Erfolgreiche Build-Prüfungen autorisieren noch kein Deployment: Ziel-, Quellen-, Runtime-, Rollen- und Lifecycle-Zulassungsprüfungen laufen weiterhin bei der Auswahl des Releases.

### SDK-Quelle auswählen {#choose-an-sdk-source}

Speicherort des Repositorys und Vertrauen sind getrennte Belange. Omnitron nutzt Git statt der API eines Hosting-Anbieters, um die Quellcode-Historie zu inspizieren. GitHub, GitLab, private Server, Mirrors und lokale Repositorys verwenden denselben Vertrag. Das Repository des offiziellen Pakets ist ein Standardwert aus dessen Metadaten, keine Plattformanforderung.

Hinterlegen Sie Projektstandards neben den bestehenden Release-Gates in der `package.json` des Workspaces:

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

`repository` wählt die eigentliche SDK-Quelle aus. `ref` ist optional: Ein vollständiges `refs/heads/...` verlangt, dass der exakte Commit zu diesem Branch gehört; ein vollständiges `refs/tags/...` verlangt, dass er mit diesem Tag übereinstimmt. Das Weglassen impliziert nicht `main`. Die Konfiguration wird aus dem ausgewählten Projekt-Commit gelesen. Die Auswahl folgt einer festen Reihenfolge: ein Build-Override, das committete `omnitron.framework`, dann die Repository-Metadaten des gesperrten Framework-Pakets. Ältere Pakete ohne Repository-Metadaten verwenden das im Builder-Paket deklarierte Repository. Die verknüpfte Entwicklung nutzt ihren verknüpften Checkout, sofern keine explizite Quelle ausgewählt wird. Eine ungültige explizite Konfiguration schlägt fehl, anstatt stillschweigend eine andere Quelle auszuwählen.

Ein gezielter Override pro Build ersetzt diese Auswahl:

Über Console oder RPC erfordert die Auswahl eines anderen SDK-Repositorys oder die Angabe eines nicht leeren Umgebungs-Overrides eine aktive Administrator-Sitzung sowie einen dauerhaft protokollierten Audit-Intent vor Start des Builds. Quell-Skripte und Umgebungseinstellungen für Git, Paketmanager oder Interpreter können Code als OS-Benutzer des Controllers ausführen. Das Audit erfasst Namen von Umgebungsvariablen, niemals deren Werte. Ein leeres Umgebungsobjekt stellt keinen Override dar. Betreiber können registrierte Projekte weiterhin mit committeten Quelleneinstellungen und der bestehenden Controller-Umgebung bauen. Die lokale CLI arbeitet mit den bestehenden Berechtigungen des aufrufenden OS-Benutzers; die Umgebungsvalidierung gilt dennoch.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrationen und Browser-Formulare können dieselbe Anfrage mit der reinen Funktion `parseFrameworkSource` aus `@omnitron-dev/omnitron/release-source` validieren. Sie gibt den `FrameworkSource`-Vertrag zurück und lehnt unbekannte Felder, mehrdeutige Refs sowie Zugangsdaten ab; sie ruft keinen Code ab und erteilt keine Build-Berechtigung.

Der Build-Dialog der Console bietet dieselben Optionen unter **SDK source**. Reguläre Builds benötigen keine zusätzlichen Felder. CLI und Console melden das ausgewählte Repository, die Ref und den exakten Commit im Build-Fortschritt. Overrides werden zusammen mit der Build-Anfrage aufgezeichnet, und das resultierende Manifest speichert das aufgelöste Repository, den exakten Commit sowie jede erforderliche Ref. Die Console deaktiviert Overrides ohne aktiven Administrator-Zugriff oder wenn ein älterer Controller keine Unterstützung meldet; diese Controller behalten ihr bisheriges Verhalten bei der Quellenauswahl bei. Zugangsdaten müssen im SSH-Agenten oder Credential-Helper von Git bleiben; URLs mit Passwörtern oder HTTP-Tokens werden abgelehnt, bevor die Anfrage protokolliert wird.

Registry-Downloads verwenden die eigene Konfiguration, Authentifizierung und den HTTP-Client von pnpm. Der saubere ausgewählte Workspace stellt `pnpm-workspace.yaml` und `.npmrc` bereit; die Benutzerkonfiguration liefert Zugangsdaten, einschließlich benutzerspezifischer `tokenHelper`-Befehle. Scope-Registrys, TLS- und Proxy-Optionen folgen derselben Rangfolge wie die Frozen-Installation. Die Download-Verifizierung führt niemals Paket-Lifecycle- oder `.pnpmfile`-Hooks aus. Die ursprünglichen komprimierten Bytes müssen mit dem committeten SHA-512 übereinstimmen, bevor ihr Inhalt die Paketidentität belegen kann.

Betreiben Sie den Controller in einer regulären Umgebung ohne Git-Repository-/Objekt-Umleitungen wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY`. Die Quellenverifizierung lehnt solche Overrides ab, weil sie ändern können, welches Repository inspiziert wird. Der Release-Executor erbt umgebende Umgebungsvariablen. Eine interne Registry-Anfrage, die das Entfernen eines Schlüssels erfordert, wird vor dem Start eines Workers abgelehnt; eine Teilumgebung wird nicht als isolierte Prozessumgebung behandelt. Git-Credential-Helper und SSH-Konfiguration bleiben verfügbar.

### Aus lokalen Quellen bauen {#build-from-local-sources}

Der lokale Git-Checkout des registrierten Projekts liefert seinen ausgewählten Commit; ein erreichbarer Projekt-Hosting-Dienst ist zum Klonen dieser lokalen Eingaben nicht erforderlich. Verwenden Sie explizit ein lokales SDK-Repository, wenn dessen Commit nur auf der Build-Maschine verfügbar ist:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Der Builder erstellt weiterhin saubere Klone, führt die Frozen-Installation sowie die deklarierten Gates aus und verifiziert die Archivinhalte. Vorbereitete Abhängigkeiten oder eine erreichbare Registry sind erforderlich; die Wahl von lokalem Git macht fehlende Pakete nicht verfügbar. Bereiten Sie für einen vollständig offline durchgeführten Build diese Abhängigkeiten und etwaige Gate-Fixtures vorab vor.

Die Quellenveröffentlichung ist eine eigenständige Beobachtung zur Build-Zeit. Ein lokales Repository kann eine gültige Build-Eingabe sein, ohne remote veröffentlicht worden zu sein. Ein Netzwerkfehler oder eine nicht verfügbare Abstammung gilt als **unverified** (nicht verifiziert) und ist kein Beleg dafür, dass ein Commit unveröffentlicht ist. Zwischengespeicherte Remote-Tracking-Branches allein belegen keine Veröffentlichung. Die Stack-Richtlinie `release.requireOnRemote` entscheidet, ob eine bestätigte Remote-Veröffentlichung für das Deployment erforderlich ist. Ist sie weggelassen oder `false`, ist die Veröffentlichung keine Voraussetzung; ein Release muss dennoch jede andere Anforderung erfüllen. Ein explizites `true` bleibt durchgesetzt, auch für importierte Producer. Quellen-Overrides überspringen weder Gates noch Prüfsummenkontrollen oder diese Richtlinie. Diese Zustände geben niemals an, wo eine Anwendung läuft. Die Offline-Nutzung setzt außerdem voraus, dass die ausgewählten Quellen, Abhängigkeiten und deklarierten Gates in dieser Umgebung verfügbar sind.

In der Console zeigen **Releases → Built with** und der CLI-Befehl `omnitron release show` die Framework-Quelle und die Paketanzahl an. Verwenden Sie `--json` in der CLI, um die aufgezeichneten npm-Versionen und Integritäts-Digests einzusehen. Auf einem Remote-Stack erfordert ein Registry-Release einen verifizierten Execution Owner und ein kompatibles Node-Target. Sein Anwendungs-SDK bleibt der exakt vom Producer identifizierte gepackte Graph; es muss nicht denselben SDK-Commit wie der Owner teilen. Ein reines Backend-Upgrade kann einen älteren Owner für die Anwendungen zuständig lassen.

Die Release-Zulassung beschafft native Nachweise über dieselben registrierten SSH-Zugangsdaten, dieselbe Host-Verifizierung und denselben privaten Netron-Endpunkt wie die Installation. Sie leitet die Kompatibilität nicht aus der öffentlichen Daemon-Version ab und verlangt auch nicht, dass eine Anwendung das SDK des Controllers verwendet. Die aktuelle Remote-Prüfung für Managed Owner unterstützt Linux-systemd-Installationen; eine lokale Installation verifiziert ihren residenten Owner und die native ausführbare Datei auf dem lokalen Host. Ein geänderter Owner oder Controller-Grant macht den Nachweis ungültig. Ein nicht verfügbarer Owner, ein unvollständiges Ziel oder ein gekoppelter Daemon führt vor jeder Migration oder jedem Anwendungsneustart zu einer Ablehnung. Beheben Sie die angegebene Bedingung und wiederholen Sie die Release-Prüfung; das Ändern eines Build-Stempels stellt keine Kompatibilität her.

Pinnen Sie `--project-commit`, um einen Build zu reproduzieren. Bei verknüpften Quellen wählt `--omni-commit` eine Revision aus. Bei Registry-Paketen prüft es den exakten Commit, der bereits durch deren Archive gepinnt ist.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bindet das statische Bundle für die Gateway-Umgebung dieses Stacks ein. Das Deployment behält die Build-Verzeichnisse bei, die von laufenden und gestoppten Gateways eingehängt sind, einschließlich älterer Gateways, die einen Build direkt einhängen. Ein fehlender `current-<project>-<stack>`-Link identifiziert keinen anderen Build: Der ursprüngliche Mount bleibt vor der Aufbewahrungsbereinigung geschützt. Bestehende Browser-Tabs behalten den Zugriff auf ihre inhaltsgehashten Assets, wenn ein neuerer Build veröffentlicht wird.

`--keep-source` behält die Build-Klone nach erfolgreichem Abschluss bei. `--skip-gates` protokolliert die Gates als nicht ausgeführt; es erzeugt kein verifiziertes Release, das für einen Stack geeignet wäre, der diese Gates erfordert.

Um die bestehenden Prüfungen des Workspaces als Release-Gates auszuführen, deklarieren Sie deren Skriptnamen in der `package.json` des Workspaces. Setzen Sie beispielsweise `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`, sofern beide Skripte existieren. Jedes Skript läuft der Reihe nach über `pnpm run` mit einer Frist pro Gate (`1..1440` volle Minuten; nicht aufgeführte Gates erhalten standardmäßig `120` Minuten und jedes `GateOutcome` zeichnet `timeoutMs` auf). Unbekannte Gate-Namen oder Timeouts außerhalb des zulässigen Bereichs lassen sowohl Vorschau als auch Build fehlschlagen, und der Builder verifiziert die per Git gepinnte Gate-Richtlinie sowie die Skriptinhalte vor jedem Gate erneut. Ein fehlgeschlagenes oder unterbrochenes Skript belässt jedes nachfolgende Gate als `not-run` markiert. Verwenden Sie eine einzige Gate-Definition pro Workspace. Ein Projekt, das sowohl diese Liste (oder `gateTimeoutMinutes`) als auch `scripts/gates.mjs` bereitstellt, schlägt bei der Validierung fehl.

Lesen Sie vor dem Deployment die Gate-Ergebnisse und die Artefaktliste. Das Manifest beschreibt, was gebaut wurde; der Audit-Trail des Daemons beschreibt, welches Release ein Stack übernommen hat.

## Verstehen, was gebaut wurde und was läuft {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build, der
auf mehreren Stacks deployed werden kann; durch das Erstellen oder Herunterladen
werden noch keine Anwendungen gestartet. Halten Sie diese Beobachtungen getrennt:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Quell-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozessstatus, Anwendungsanzahl und Erreichbarkeit der Nodes |
| Letztes protokolliertes Deployment | Der neueste `stack.start`-Audit-Eintrag für diesen Stack |
| Attestierung | Was Probes auf welchem Stack und zu welchem Zeitpunkt gemessen haben |
| Git-Veröffentlichungs-Snapshot | Das zum Build-Zeitpunkt protokollierte Ergebnis der Quell-Veröffentlichung; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**.
**Deployment-Status** listet dessen Stacks, Platzierung, die Anzahl
laufender/konfigurierter Anwendungen sowie das zuletzt protokollierte Deployment
auf. Dieselbe Ansicht erscheint in den Release- und Stack-Details. Stack- und
Release-Links verbinden diese Ansichten miteinander. Die Artefaktliste zählt den
Speicherplatz auf dem Controller innerhalb des ausgewählten Projektfilters. Sie
gibt nicht die Anzahl aktiver Deployments an. **Hohe Host-Last** verzeichnet,
wenn der Fünf-Minuten-Lastdurchschnitt eines Build-Hosts beim Abschluss der
Prüfungen über dessen Anzahl an CPU-Kernen lag; die Gate-Ergebnisse bleiben
davon getrennt.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6`
zwei konfigurierte Stacks, bei denen nur der Remote-Stack läuft. Ein historisches
Release neben `test` beweist nach späteren Updates nicht, dass diese Prozesse
weiterhin diesen Build verwenden. Aktualisierte Owner melden verifizierte
Start-Belege (Launch Receipts): Die Release-ID, der ursprüngliche
Manifest-SHA-256, der Artefakt-SHA-256, die Launch-ID und der
Verifizierungszeitpunkt werden mit jeder Prozessbeobachtung mitgeführt. Die
Console zeigt **Start-Release verifiziert** nur dann an, wenn jede beobachtete
laufende Anwendung vollständige, konsistente Startnachweise besitzt. Fehlende
Peers, veraltete Owner (Legacy Owners), widersprüchliche Manifeste und gemischte
Releases bleiben explizit sichtbar. Ein Beleg identifiziert das beim Start
zugelassene Artefakt; er überprüft nicht fortlaufend bereits in den
Arbeitsspeicher geladenen Code. Leiten Sie die Start-Identität niemals aus dem
letzten Audit-Eintrag, einem Verzeichnisnamen oder einem Build-Cache-Marker ab.
Ein nicht erreichbarer Node oder eine fehlgeschlagene Inventar-Anfrage bleibt
unbekannt – nicht gestoppt oder leer. Start-Belege vertrauen dem Node, seinem
Prozess-Owner und dem lokalen Dateisystem; sie sind keine signierten
Remote-Attestierungen gegen einen kompromittierten Host oder einen anderen
Prozess mit denselben Rechten des Betriebssystem-Benutzers.

Der Owner meldet außerdem die aktuelle `generation` der Anwendung, unabhängig
von der `launchId` ihres Belegs. Der gemeinsame Reader verlangt, dass diese
übereinstimmen, wenn der Owner eine Generation liefert. Dies gilt auch für
Thread-Worker, Prozess-Pools und reine Worker-Anwendungen ohne einzelne
Haupt-PID; `pid: null` bedeutet nicht, dass eine solche Anwendung gestoppt
wurde. Der Austausch eines Kindprozesses macht den aktuellen Beleg ungültig.
Bei installierten Anwendungen wiederholt der automatische Austausch vor dem
Spawnen die ursprüngliche Verifizierung der ausführbaren Datei und der
Loader-Umgebung. Sobald sich die Zugehörigkeit stabilisiert hat, prüft der Owner
das installierte Release erneut und bestätigt ausschließlich die exakten,
aktiven Supervisor-Kindprozesse und Pool-Worker, die während dieser gesamten
Prüfung beobachtet wurden. Eine geänderte Datei, eine fehlgeschlagene
Zulassung, ein fehlender Worker oder ein gleichzeitiger Stopp belässt den Grund
explizit auf **nicht gemeldet**. Durch reguläres Worker-Recycling kann daher
wieder ein verifizierter Beleg erlangt werden, ohne die gesamte Anwendung neu zu
starten. Eine teilweise abgeschlossene Größenänderung (Resize) kann die
tatsächlichen Mitglieder bestätigen; Einsatzbereitschaft (Readiness) und die
angeforderte Worker-Anzahl bleiben getrennte Beobachtungen.

Eine veraltete oder fehlerhafte Generation lässt sich nicht durch eine positive
PID retten. Ältere Owner ohne Generation behalten ihre PID-basierte Auswertung
bei; Anwendungen ohne Haupt-PID bleiben **nicht gemeldet**, bis ein
aktualisierter Owner ihren Start beobachten kann. Ein Backend-Update allein kann
diesen fehlenden Nachweis nicht herbeiführen. Bei verteilten Stacks trägt jede
physische Replik ihre eigene Generation und ihren eigenen Beleg; eine
aggregierte Zeile ersetzt niemals eine nicht verfügbare Replik.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Dieser schreibgeschützte Befehl verwendet dasselbe Modell wie die Console.
Exit-Code `0` bedeutet, dass die verfügbaren Beobachtungen den Bericht eindeutig
auflösen; `2` steht für unvollständige Nachweise, einschließlich eines nicht
gemeldeten aktuellen Releases oder einer nicht verfügbaren Historie bzw. eines
nicht verfügbaren Inventars; `1` bedeutet einen Befehlsfehler. Die JSON-Ausgabe
trennt `inventory`, `history` und das stackbezogene `runningRelease`. Das ältere
`list`- und `show`-JSON behält `deployedOn` aus Kompatibilitätsgründen bei und
kennzeichnet dessen Bedeutung mit `deploymentEvidence: "audit-history"`.

Wenn Startnachweise fehlen oder sich eine Installation möglicherweise geändert
hat, nutzen Sie **Installierte Dateien prüfen** in der Zeile
„Deployment-Status“ des Stacks oder `--inspect-installed` in der CLI. Dies ist
eine explizite, schreibgeschützte Operation, die Viewern zur Verfügung steht;
sie läuft niemals während des Status-Pollings und startet niemals Anwendungen
neu. Der Node verknüpft seinen Lesevorgang mit frischen Owner-Beobachtungen des
Prozesses, der Startzeit sowie des Einstiegspunkts und bildet anschließend
Hashes der vorgehaltenen Archive und des aktuellen Bootstraps. Der Controller
gleicht den SHA-256-Hash **und die Byte-Anzahl** des Archivs mit jedem passenden
Projektmanifest ab.

Das Ergebnis trennt ein vorgehaltenes Basis-Release von installierten
Änderungen. Ein geänderter Bootstrap oder ein abweichend gemeldeter
Framework-Build gilt als **modifiziert**. Wiederverwendete Artefakte können zu
mehreren Releases passen: Alle Kandidaten bleiben als mehrdeutig sichtbar. Ein
passender Bootstrap ist nur eine Teilprüfung der Installation; andere Dateien
und der geladene Arbeitsspeicher sind damit nicht nachgewiesen.
Festplatten-Beobachtungen erzeugen niemals Start-Belege. Fehlende Archive, nicht
unterstützte Node-Backends, nicht verfügbare Build-Stempel, Katalogfehler und
Änderungen während der Prüfung bleiben explizit sichtbar, anstatt zu einem
falschen Treffer zu führen. JSON fügt eine separate `installed`-Sammlung hinzu,
ohne `runningRelease` zu verändern; Modifikationen, Mehrdeutigkeit oder eine
unvollständige Prüfung enden ebenfalls mit Exit-Code `2`.

Die Prüfung ist begrenzt: ein Scan pro Node, höchstens 32 Anwendungs-Handles,
acht Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiv-Eingabe pro
Node. Archiv-Unterprozesse haben ein Zeitlimit von zehn Sekunden sowie eine
begrenzte Ausgabe; die Festplattenarbeit des Nodes hat ein Zeitlimit von
45 Sekunden. Ein Stack prüft höchstens 16 Nodes mit vier gleichzeitigen Anfragen
und meldet alle Nodes, die aufgrund des Zeitbudgets ausgeschlossen wurden.
Größere Installationen oder fehlende Quellen erfordern eine separate
Integritätsuntersuchung. Vom Viewer werden keine Dateipfade,
Umgebungsvariablen oder Archivinhalte entgegengenommen.

Das neutrale Label **Verlauf: test** steht für ein protokolliertes Deployment.
**Git: Veröffentlichung protokolliert** bedeutet, dass das Manifest ein
positives Ergebnis der Quell-Veröffentlichung festgehalten hat. **Git:
unveröffentlichte Quelle** bedeutet, dass es ein negatives Ergebnis festgehalten
hat, einschließlich einer explizit lokalen Quelle. **Git: nicht verifiziert**
bedeutet, dass der Builder die Veröffentlichung nicht feststellen konnte. Diese
Labels beschreiben Quellnachweise – nicht die Ausführung auf localhost, den
Upload-Status im Artefakt-Store oder die aktuelle Verfügbarkeit eines
Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origins ab.
Zwischengespeicherte Remote-Refs allein können eine Veröffentlichung nicht
belegen. Ältere Manifeste behalten die schwächere Remote-Tracking-Beobachtung
ihres Builders bei; ein Upgrade der Console stärkt oder überschreibt diese
Belege nicht. Führen Sie einen neuen Build durch, um die neue Beobachtung zu
erhalten. Die bestehende Stack-Richtlinie `requireOnRemote` wertet weiterhin das
protokollierte Ergebnis aus, damit ein Upgrade gepinnte Releases oder ein
Rollback nicht stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace bei. Der
Deployment-Status verknüpft diesen Namespace mit dem kanonischen Projekt/Stack
und wählt den neuesten Eintrag aus. Widersprüchliche Einträge oder ungültige
Zeitstempel bleiben als explizite Unsicherheit sichtbar; eine zusätzliche
Projektregistrierung ist nicht erforderlich.

Der browsersichere Einstiegspunkt `@omnitron-dev/omnitron/release-reading`
exportiert `readReleaseDeploymentState`, `stackDeploymentHistory` und
`readSourcePublication` für andere Clients. Er setzt die bestehenden Stack- und
Audit-APIs zusammen, ohne etwas zu provisionieren, zu starten, zu stoppen oder
zu deployen.

## Abhängigkeits-Identität {#dependency-identity}

Führen Sie für die lokale SDK-Entwicklung `omnitron sdk init` aus, um den verwalteten pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides werden im Entwicklungsprofil aus dem Consumer-Workspace aufgelöst, einschließlich transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte Pakete oder `omnitron sdk vendored` für eingecheckte Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides.
Es fragt pnpm nach den effektiven Overrides, validiert den Paketnamen jedes
Archivs und protokolliert dessen Version sowie den SHA-256-Hash in
`BUNDLE.json`. Das Zielsystem installiert genau diese Bytes. Ein fehlendes Archiv
oder ein Archiv außerhalb seines Quell-Workspaces lässt den Build fehlschlagen,
anstatt stillschweigend das veröffentlichte Paket auszuwählen. Die Kopie wird vor
dem Abschluss des Bundles erneut verifiziert; eine Änderung eines Archivs während
des Packens lässt den Build fehlschlagen. Archivinhalte, Auflösungs-Konfiguration
und Lockfiles fließen ebenfalls in den Build-Cache der Anwendung ein,
einschließlich Ersetzungen bei gleicher Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden denselben Override
wie transitive Consumer. Auch Registry-Versions-Overrides bleiben erhalten.
Plattformspezifische Binärdateien werden auf dem Zielsystem installiert; ein
macOS-`node_modules`-Verzeichnisbaum wird niemals auf Linux kopiert. Nach der
Veröffentlichung einer Abhängigkeit auf npm aktualisieren Sie deren Version und
das Lockfile, entfernen den lokalen Archiv-Override und verifizieren vor dem
Deployment eine saubere Installation.

### Eine Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie bei einem koordinierten Xec- oder Kysera-Release jede exakte
Version mit dem gespeicherten SHA-512-Hash des Publishers. Ein akzeptierter
Upload, ein Distribution-Tag und ein herunterladbarer Tarball können zu
unterschiedlichen Zeitpunkten sichtbar werden. Laden Sie das Paket anhand des
Paketnamens und der exakten Version aus einem frischen Cache herunter, um
denselben Index wie bei einer Installation zu nutzen. Falls dieser Lesevorgang
`ETARGET` zurückgibt, nachdem npm den Upload akzeptiert hat, bewahren Sie den
ursprünglichen Beleg auf und wiederholen Sie den Lesevorgang, während sich der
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
Registry-Integrität als auch mit dem Vorbereitungsbeleg (Omnitron 0.4.45 pinnt
Xec `0.13.11` und Kysera `0.10.8`). Sobald der gesamte Batch übereinstimmt,
aktualisieren Sie die Manifeste und das Lockfile gemeinsam. Beschränken Sie jede
Ausnahme für das Mindestalter von Releases (Minimum-Release-Age) auf eine
exakte, verifizierte Paketversion. Führen Sie zwei Builds aus getrennten,
sauberen Checkouts mit derselben Node-Binärdatei, pnpm-Version und demselben
Zielsystem durch. Vergleichen Sie die Runtime, die Anwendungsarchive und die
statischen Assets und testen Sie anschließend die Zulassung der resultierenden
Archive gegen die Ziel-Runtime. Aktive Release-Registrierungen verweisen
weiterhin auf ihre ursprünglichen Digests.

### Einen Remote-Transfer verfolgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie
`omnitron --json stack progress <project> [stack]` aus. Jeder Remote-Stack-Start
weist der Provisionierung und Auslieferung über seine Nodes hinweg eine
Operations-ID zu. Klappen Sie **Transfer-Details** auf, um diese ID, den
Zeitstempel oder das ausgewählte Release zu kopieren. Zwei Stacks, die sich
einen Host und einen Anwendungsnamen teilen, erhalten getrennte Beobachtungen.
Der neueste Bericht für jeden Stack, jeden Node und jede Anwendung wird im
Arbeitsspeicher des Controllers gehalten. Ein früherer Controller liefert
möglicherweise Berichte ohne Workspace-Identität. Die Console hält diese hinter
einem expliziten Steuerelement bereit. Nutzen Sie **Audit** für protokollierte
Starts und **Releases** für Nachweise darüber, welches Artefakt ein Prozess
geladen hat.

## Verknüpfte Quell-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können sich einen benachbarten Omnitron-Checkout
teilen. Der Release-Builder reproduziert dieses relative Layout mithilfe
sauberer Klone von gepinnten Commits. Anwendungs-Tooling kann dieselbe
Validierung über den reinen Node-Einstiegspunkt
`@omnitron-dev/omnitron/source-layout` nutzen:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planner lehnt mehrere externe Quell-Wurzeln (Source Roots),
Nicht-Workspace-Ziele sowie Layouts ab, die aus dem isolierten Build-Verzeichnis
ausbrechen. Das Tooling muss außerdem prüfen, ob die installierten Links und
Paketmanifeste vorhanden sind. Veröffentlichte Abhängigkeiten benötigen kein
Sibling-Checkout-Layout. Ersetzen Sie diese Validierung nicht durch eine
zulässige Anzahl an Links: Das Hinzufügen eines Framework-Moduls ändert nichts
daran, ob ein Layout reproduzierbar ist.

## Das bereitgestellte System verifizieren {#verify-the-deployed-system}

Eine Attestierung dokumentiert, was Probes über ein Release auf einem benannten Stack gemessen haben.
Ein erfolgreicher Build allein belegt noch nicht, dass die bereitgestellte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die release-eigenen Probes auf dem Node des Stacks bereit und führt sie
unter dessen Deployment-Lease aus. Das Projekt liefert seine Probe-Implementierung selbst.
Der Daemon zeichnet die Ergebnisse sowie die Herkunft der Probe-Quellen auf.

Um stattdessen ein bereits erfasstes Ergebnis zu übermitteln:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie genau einen Eingabemodus: `--on-node` oder `--from`. Der Daemon prüft die
Aktualität der Attestierung anhand der Deployment-Historie. Ein aufgezeichneter Probe-Fehler bleibt ein
Fehler; das Speichern des Ergebnisses macht daraus kein bestandenes Gate.

## Ein Release zwischen Maschinen verschieben {#move-a-release-between-machines}

Konfigurieren Sie `releaseStore` in der Daemon-Konfiguration und bewahren Sie die zugehörigen Zugangsdaten
im Vault auf. Die Übertragungsbefehle nutzen den Artifact Store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Ein Pull prüft das empfangene Release, bevor es lokal verfügbar gemacht wird.
`--root <dir>` ändert das lokale Release-Stammverzeichnis. `push --repair` schreibt Objekte neu,
wenn ein Store als beschädigt erkannt wurde; dabei handelt es sich um eine explizite Reparaturoperation.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einzelner S3-Bucket kann Builder auf verschiedenen Maschinen bedienen. Verwenden Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Für einen an Loopback gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit seinem lokalen Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zu demselben Bucket hinzu. Omnitron verwendet Xec, um für jede Übertragung einen privaten Weiterleitungs-Socket zu öffnen. Die CLI, Build-Jobs und die Console verwenden dieselbe Konfiguration.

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

Das SSH-Dienstkonto benötigt lediglich eine lokale Weiterleitung zur deklarierten numerischen Loopback-Adresse und zum entsprechenden Port. Beschränken Sie dessen Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent-Forwarding, PTYs und Remote-Forwarding deaktiviert. Ein verschlüsselter privater Schlüssel kann einen Vault-Eintrag in `ssh.passphrase` angeben. Bevor Sie die Route aktivieren, verifizieren Sie den SSH-Server-Fingerprint über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Beschränken Sie einen Writer auf die Objekte seines Projekts und gewähren Sie Readern nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Build a release**, um das konfigurierte Ziel anzuzeigen. Diese Prüfung liest die Konfiguration aus. Bestätigen Sie die tatsächliche Auslieferung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host per Pull abrufen und den SHA-256-Wert des Index vergleichen. Eine geschlossene SSH-Route bricht die Übertragung ab. Ein Wiederholen des Vorgangs prüft den S3-Index. Loopback-Endpunkte auf verschiedenen Maschinen sprechen getrennte Dienste an, sofern die Route nicht konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Format-2-Indizes in einen gemeinsam genutzten Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store für das Präfix jedes Projekts unabhängige Writer-Zugangsdaten und für dessen Konsumenten schreibgeschützte Zugangsdaten aus. Gewähren Sie Writern bedingtes PUT und GET auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein Produktivprofil zuweisen. Ein Reader darf nicht schreiben können, ein Builder darf nicht in das Präfix eines anderen Projekts schreiben können, und ein anonymes GET auf einen bekannten Index muss fehlschlagen. Vergleichen Sie den tatsächlichen Index-Digest und die Archiv-Bytes nach einem Pull auf jedem beteiligten Host sowie nach einer unterbrochenen Übertragung.

Ein reines Weiterleitungs-OpenSSH-Konto kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie Unix-Socket- und Reverse-Forwarding, Agent-Forwarding, X11 und die PTY-Zuweisung für dieses Konto. Stellen Sie pro Node einen separaten Schlüssel aus und machen Sie die autorisierten öffentlichen Schlüssel für das Konto lesbar. Überprüfen Sie die effektive `sshd -T -C`-Richtlinie und testen Sie sowohl ein erlaubtes als auch ein abgelehntes Ziel. Bewahren Sie SSH-Zugangsdaten und S3-Zugangsdaten in den jeweiligen Node-Vaults auf.

Prüfen Sie sowohl den Sicherheits-Support des S3-Servers als auch dessen Kompatibilität mit bedingten Schreibvorgängen (Conditional Writes). Das archivierte MinIO-Community-Image vom September 2025 akzeptiert gefälschte Schreibvorgänge mit unsigniertem Trailer unter den im Sicherheitshinweis des Anbieters dokumentierten Bedingungen. Ein isolierter Bucket und ein privates Netzwerk verifizieren keine Request-Signatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` meldet Prune lediglich, was entfernt werden würde. Über RPC (`OmnitronRelease.prune`)
und in der Console unter **Releases → Prune** erfordert das Löschen den 64-stelligen hexadezimalen `review`-Digest,
der von der Vorschau zurückgegeben wird (das veraltete `apply: true` wird abgelehnt), und unterstützt
eine projektbezogene Eingrenzung. Das ausgeführte Prunen schützt Releases, die in den neuesten
Deployment-Einträgen und aktiven Stack-Auswahlen (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` sowie Worker-
oder Consumer-Nachweisen) genannt werden. Ist diese Historie nicht verfügbar
oder hat ein aufgezeichnetes Release keine Identität, lehnt das reguläre ausgeführte Prunen den Vorgang ab. Dieser
Schutz attestiert nicht die aktuelle Prozessidentität; bewahren Sie Wiederherstellungsartefakte explizit auf
und untersuchen Sie Out-of-Band-Deployments vor dem Löschen.

Das Aufbewahren eines Artefakts ist nur ein Teil der Wiederherstellung. Eine frühere Anwendung
muss weiterhin mit dem aktuellen Schema kompatibel sein. Siehe
[Produktionsreife](../deployment/production-readiness.md).

## Integration von Projekt-Tools {#project-tool-integration}

Anwendungsspezifische Probes und Account-Tools gehören in das Anwendungs-Repository.
Omnitron stellt den Node-Transport, die Deployment-Koordination und die
Container-Adressen bereit.

Die Container-Umgebung verwendet `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` und `<PROJECT>_GATEWAY_CONTAINER`. Der Namespace
leitet sich vom registrierten Projektnamen ab, in Großbuchstaben umgewandelt und mit durch Unterstriche
ersetzten Satzzeichen. Die Werte verwenden das tatsächliche Container-Präfix des Stacks. Ein Projekt
namens `sample` erhält daher `SAMPLE_PG_CONTAINER`, selbst wenn seine
Container ein benutzerdefiniertes Präfix verwenden.

Dieser Vertrag ermöglicht es, dass eine private Anwendung als Integrationstestumgebung dient,
ohne dass ihre Identität Teil des Frameworks wird.

Operator-seitige TypeScript-Tools können `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und
`StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations` importieren.
Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus Browser-Bundles fern und lassen Sie den
Daemon die Transport-Zugangsdaten in seinem Vault aufbewahren. Die reguläre CLI und die Console-Pipelines
bleiben die Schnittstelle zum Ausführen und Nachverfolgen von Deployments.

### Eine Deployment-Quittung verifizieren {#deployment-target}

Eine Pipeline kann nach dem Bereitstellen eines Builds erfolgreich abgeschlossen werden. Um festzustellen, ob sie
auch die vorgesehene Anwendung aktiviert hat, prüfen Sie das gespeicherte Ziel und die
Ausführungsquittung separat. Die Hilfsfunktionen in
`@omnitron-dev/omnitron/deployment-target` beantworten drei Fragen.

| Frage | Prüfung |
| --- | --- |
| Handelt es sich um die vorgesehene Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem einzelnen bedingungslosen Xec-Schritt ohne Wiederholungsversuche oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss mit dem Schritt übereinstimmen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Run- und Pipeline-IDs, die erwartete Definitionsrevision, das Ziel und den optionalen Review-Digest. Ein parametrisierter Run kann sich nicht qualifizieren. |
| Wurde die Aktivierung gemeldet? | `deploymentConfirmed` erfordert den Erfolg des Runs und des einzelnen Xec-Schritts, den Exit-Code null sowie eine abschließende JSON-Zeile, die ausschließlich `status: "confirmed"` und das zugehörige `deployment` enthält. |

Verwenden Sie `checkedDeploymentCatalog` für die ersten beiden Ergebnisse einer eingegrenzten Erkennung (Scoped Discovery).
Die Funktion weist nicht zugehörige Zeilen von älteren Controllern zurück, die den Scope ignorieren.
Eine gespeicherte Route verleiht keine Berechtigung. Für den aktuellen Prozessstatus folgen Sie
[dem laufenden Release](#understand-what-is-built-and-what-is-running).

## Befehlsreferenz {#command-reference}

| Befehl | Zweck |
| --- | --- |
| `omnitron release build <project>` | Gepinnte Projekt- und Runtime-Commits bauen |
| `omnitron release list` | Controller-Artefakte und aufgezeichnete Deployment-Historie auflisten |
| `omnitron release status <project>` | Stack-Platzierung, Prozessstatus und separate Deployment-Historie beobachten |
| `omnitron release show <id>` | Commits, Gates und Artefakte inspizieren |
| `omnitron release attest <id>` | Probe-Ergebnisse für einen Stack aufzeichnen |
| `omnitron release push <id>` | In den konfigurierten Artifact Store hochladen |
| `omnitron release pull <id>` | Ein gespeichertes Release abrufen und verifizieren |
| `omnitron release prune` | Aufbewahrung als Vorschau anzeigen oder anwenden |

Verwenden Sie `--help` bei einem Befehl, um den vollständigen Optionssatz anzuzeigen.

## Vorbereiten, ohne das laufende Release zu beschädigen {#prepare-without-damaging-the-running-release}

Die Remote-Anwendungsinstallation verwendet ein separates Verzeichnis, das durch Paketversion und Artefakt-Digest identifiziert wird. Eine erneute Installation einer Paketversion leert nicht das aktuell laufende Verzeichnis. Eine fehlgeschlagene Übertragung, Archivvalidierung oder Zielprüfung belässt bestehende Anwendungsdateien unverändert an Ort und Stelle. Geprüfte Releases installieren bei Ankunft niemals Pakete. Der explizite Legacy-Pfad für Entwicklungs-Bundles verfügt über eigene Installations- und Engine-Prüfungen; er dient nicht als Fallback für ein abgelehntes geprüftes Release.

Der Installationsbeleg (Receipt) erfasst das unveränderte Anwendungs-SDK und die Payload, Producer- und Consumer-Identitäten, das exakte Ausführungsziel sowie die physische Owner-Bindung. Die Wiederverwendung des Belegs eines anderen Owners wird auch dann verweigert, wenn dessen SDK-Bytes übereinstimmen. Die Vorbereitung wertet kein Anwendungsmodul aus. Ein installierter Eintrag muss seine Belegprüfung vor der Bootstrap-Introspektion oder Skriptausführung bestehen; ein fehlender oder veränderter Beleg kann ihn nicht stillschweigend in eine Entwicklungs-App umwandeln.

Für jeden Node müssen alle ausgewählten Artefakte erfolgreich installiert und migriert werden, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird kein Kandidat auf diesem Node aktiviert. Frühere erfolgreiche Migrationen können bereits festgeschrieben (committed) worden sein: Dies ist keine Transaktion über Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schemaänderungen und verifizierte Datenbank-Backups.

Die Veröffentlichung bewahrt Definitionen von Anwendungen außerhalb des ausgewählten Deployments, aktualisiert die Release-Pfade des expliziten Host-Upgrade-Vertrags unter Beibehaltung seiner Hooks und schreibt private Boot-Dateien durch atomaren Dateiaustausch. Ein privater Registrierungs-Snapshot auf dem Node unterstützt die Wiederherstellung der vorherigen Konfiguration nach einem Veröffentlichungs- oder Registrierungsfehler. Eine Veröffentlichung mehrerer Dateien kann unterbrochen werden; der Host-Upgrade-Preflight lehnt eine inkonsistente Konfiguration ab. Die Wiederherstellung der Konfiguration allein beweist noch nicht, dass laufende Prozesse zurückgesetzt wurden; prüfen Sie den Anwendungszustand und das Deployment-Ergebnis.

### Vorausbau gegenüber dem laufenden Checkout {#published-source}

Angenommen, ein sauberer registrierter Checkout muss auf Revision A bleiben, während sein veröffentlichter Branch bereits für Revision B bereit ist. Fügen Sie für einen `xec update stack-auto`-Vorgang ein `publishedSource`-Objekt unter `builder` in einer separaten privaten Policy ein. Es nimmt genau drei Felder entgegen.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständiger SHA von A. Der ausgecheckte Branch, seine lokale Branch-Ref und HEAD müssen übereinstimmen. |
| `commit` | Vollständiger SHA von B, einem anderen Commit, der von A abstammt. Die lokale Remote-Tracking-Ref und der vom Remote angekündigte Branch müssen beide auf B zeigen. |
| `remoteSha256` | SHA-256 in Kleinbuchstaben der genehmigten Fetch-URL ohne abschließenden Zeilenumbruch. Das Remote muss eine Fetch-URL und eine identische Push-URL haben. |

Der Issuer erstellt einen sauberen Snapshot aus der verifizierten Tracking-Ref und lässt den registrierten Checkout sowie seine Abhängigkeiten unverändert. Eine Änderung an einer der beiden Revisionen oder am Remote vor dem Versand blockiert das Update. Behalten Sie dieselbe Policy für Review, Vorbereitung, Aktivierung und Abgleich (Reconciliation) nach einer verlorenen Antwort bei. Eine spätere Branch-Änderung kann Ihnen nicht sagen, ob ein versendeter Vorgang ausgeführt wurde. Prüfen Sie den zugehörigen Beleg, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen Branch zu folgen. Prüfen Sie bei einer Backend-Übergabe separat alle [historischen Mount-Belege](./backend-handoff.md#historical-mounts).

### Selektive Tests, Issuer-Builds und Offline-Bundles {#selective-tests-and-issuer-builds}

- **Vorschau und Ausführung selektiver Tests:** Zeigen Sie vor dem Start eines Builds eine Vorschau an, welche Test-Gates bei einer angehefteten Revision ausgeführt würden:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (die Übergabe des zurückgegebenen `--test-scope <digest>` bindet den Build an genau diese Auswahl; beachten Sie, dass flache Klone ohne `--test-base`-Verlauf keine betroffene Teilmenge nachweisen können). Projekte, die selektive Gates implementieren, stellen `scripts/gates.mjs --only=...` bereit. Stacks, die Producer-Artefakte importieren, können zudem `release.requiredProducerGates` in `StackReleaseRequirements` erzwingen.
- **Issuer-Builds und Offline-Registry-Bundles:** Delegieren Sie die Release-Erstellung mit `omnitron release build ... --issuer <node-id> --run-id <uuid>` an einen registrierten Issuer-Node (oder prüfen Sie den Build-Plan mit `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Für Linux-x64-Issuer-Builds ohne Live-Zugriff auf die Registry geben Sie über `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` einen verifizierten Offline-Mirror an.
- **Verifizierung von Offline-Web-Subtrees und nativem `sourceStamp`:**
  `inspectReleaseArtifact` prüft sowohl `subtree: { directory, manifestSha256, artifactSha256 }` für statische Web-Builds als auch `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) für native Artefakte.
- **Übernahme eines eingebundenen (Vendored) SDKs und Rollback-Vorbereitung:** Binden Sie eine saubere Omnitron-Revision mit `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` ein und übernehmen Sie diese über `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Bevor Sie einen Consumer-Stack auf ein neues Registry-SDK-Release umstellen, bereiten Sie dessen Rollback-Snapshot mit `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` vor.

### Unveränderliche Pools für statische Assets {#immutable-static-asset-pools}

Um `ChunkLoadError` zu vermeiden, wenn Benutzer Tabs über Frontend-Deployments hinweg geöffnet halten, bewahren Sie frühere gehashte Assets im unveränderlichen Asset-Pool des Hosts unter `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` auf:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Jede Anfrage deklariert den Owner `(project, stack, app)` sowie ein SHA-256-Manifest über das gesamte Verzeichnis. Die Veröffentlichung lehnt URL-Kollisionen mit unterschiedlichen Bytes ab, zeichnet ein dauerhaftes ausstehendes Manifest zur Absturzwiederherstellung auf und liefert für nicht vorhandene Assets echte `404`-Antworten mit `Cache-Control: no-store` aus (niemals einen SPA-HTML-Fallback). Serverseitige Deployment-Skripte können `RemoteDeployer.carryPreviousBuildForward` (Owner-bezogen), `immutableAssetsRoot(owner)`, `publishLocalAssets` und `verifyLocalAssets` (`LocalAssetProof`) aus `@omnitron-dev/omnitron/operations` verwenden.

### Ein Gateway bereitstellen, während die alte Website Traffic bedient {#prepare-gateway}

Fordern Sie bei einem direkten Gateway das Staging während der **ersten** Bereitstellung von Files an. Halten Sie ausgehend von einem gebauten Controller-Checkout mit einer geprüften Anwendungs-Policy bei der Vorbereitung an, um das Ergebnis vor dem Umschalten zu inspizieren.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidaten-Verzeichnisbaum, während die ursprüngliche Website weiterhin live bleibt. Eine bestehende Vorbereitung behält ihre ursprünglichen Eingaben bei. Bei der Aktivierung prüft der `preserve`-Übergang die laufende Infrastruktur sowie den geprüften Quell- und Zielbaum. Eine Rückkehr prüft zudem die ausgewählte Generation.

Wenn das Release ein bestehendes OpenResty-Modul ändert, müssen beide Peers `--stage-gateway-lua` unterstützen. Geben Sie es bei der ersten Vorbereitung zusammen mit `--stage-direct-gateway` an. Es darf sich nur eine reguläre `lua/<name>.lua`-Datei mit Modus `0644` im gemounteten Verzeichnisbaum ändern. Das Verzeichnis muss im selben Gateway-Container schreibgeschützt (read-only) gemountet bleiben.

Während des beibehaltenen Stopps verifiziert der Empfänger die gemounteten Bytes, testet die Konfiguration und erlaubt nach erfolgreicher Validierung genau ein Neuladen (Reload). Er muss stabile Ersatz-Worker unter demselben Master beobachten. Das Wartungs-Fencing des Gateways verwendet Redis-Lua-Compare-and-Set auf Deploy- und Notice-Keys, und sowohl Host-Upgrades als auch Anwendungs-Rollouts verifizieren `/` und `/api/main/health` (wobei JSON `status: "online"` erforderlich ist und ein SPA-HTML-Fallback abgelehnt wird) unter derselben Gateway-Generation und demselben Probe-Token. Der Versand von Anwendungs-Rollouts verwendet `OmnitronProject.dispatchReviewedRelease` (mit Bindung an einmalige Controller-Versuchszähler, sodass ein unterbrochener Versand einmal sicher fortgesetzt werden kann, wobei 3 frische gesunde Beobachtungen im Abstand von mindestens 5 Sekunden erforderlich sind und `builder.sdk` sowie Worker-Pool-Handles verifiziert werden); unbeaufsichtigte Linux-Deployments können auch über `pnpm exec xec update deploy <policy>` gesteuert werden. Wenn eine Antwort fehlt oder Worker abdriften, behalten Sie beide Builds, den Stopp-Datensatz und das Empfänger-Journal bei. Gleichen Sie den Vorgang ab, bevor Sie eine weitere Aktion ausführen. Wiederholen Sie das Neuladen nicht.

Wird ein direkter Gateway-Upload vor der Veröffentlichung abgelehnt, beendet sich die empfangende CLI mit `GATEWAY_UPLOAD_REFUSED` und bewahrt das Empfänger-Journal, ohne den Live-Selektor oder laufende Anwendungen zu verändern. Sowohl der Controller als auch die empfangende CLI können einen einzelnen rein statischen Wiederholungsversuch prüfen:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Lassen Sie `--stage-direct-gateway` und `--stage-gateway-lua` bei Prüfung und Wiederholungsversuch weg; Xec stellt die ursprünglichen Staging-Eingaben aus dem Vorbereitungs-Journal wieder her. Die Prüfung verifiziert die ursprüngliche Anfrage, beide installierten Anwendungsbäume auf dem Empfänger, den Live-Selektor und den Ablehnungsnachweis (Protokoll 1 prüft den einzelnen unberührten abgelehnten Upload anhand von Archivgröße und SHA-256; Protokoll 2 verifiziert das typisierte Ablehnungssiegel). Ein Wiederholungsversuch stellt nur den statischen Verzeichnisbaum bereit, ohne Anwendungen neu zu installieren, den Selektor umzuschalten oder das Gateway neu zu laden.

Informationen zu einem lokalen Working-Tree-Stack mit erhaltenen Containern finden Sie unter [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), um eine einzelne lokale `lua/*.lua`-Änderung anhand von Git-Commits und live gemounteten Dateien zu prüfen und zu testieren. Prüfen Sie nach einem Kaltstart auf einem deaktivierten lokalen Stack ohne aktiven Infrastruktur-Monitor zunächst die erhaltenen Container mit `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (was `coldGateway: true` markiert und ein explizites `--review <digest>` erfordert, um `retainedGatewaySha256` aufzuzeichnen), und führen Sie anschließend `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` aus. Die Bestätigung des kalten Gateways belässt Anwendungen im gestoppten Zustand (`savedStart: null`, `launch: "separate-review-required"`) und autorisiert weder einen Start noch ein SDK-Update, ein Backup oder eine Datenbankmigration.

`omnitron fleet publish-assets` bewahrt unveränderliche öffentliche Assets separat auf. Wählen Sie eine Node-ID oder `--local` und übergeben Sie `--request` mit dem Owner sowie den angehefteten Quell-Inventaren. Der Beleg meldet hinzugefügte und wiederverwendete Dateien. Dadurch können alte gehashte Chunks über einen Wechsel hinweg für Browser verfügbar bleiben.

Das Deployment-Protokoll verwendet versteckte Empfängerbefehle, die unter dem registrierten Service-Konto mit privaten `0600`-Archivdeskriptoren (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512-MiB-Limit) und Prüfungen der Deskriptor-Identität vor der Veröffentlichung ausgeführt werden: `omnitron fleet verify-published` verifiziert beide installierten Anwendungsbäume und den Owner-Nachweis, `omnitron fleet probe-static` prüft das Service-Konto und das private Lock-Verzeichnis, `omnitron fleet receive-static` streamt und validiert das Archiv über stdin, `omnitron fleet review-static` untersucht Ablehnungsnachweise schreibgeschützt, `omnitron fleet select-static` prüft oder schaltet den direkten Selektor um, und `omnitron fleet gateway-operation` führt eine genehmigte Veröffentlichung aus. Führen Sie den geprüften Deployment-Workflow aus, anstatt diese Worker manuell aufzurufen. Siehe die [Host-Upgrade-Anleitung](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-UPGRADES.md).

Für additive PostgreSQL-Migrationen, die das Staging eines kompatiblen Rückkehr-Release mit demselben SDK (`xec recovery-handlers`), die Verifizierung historischer Registry-Migrationsprogramme (`reviewRegistryCliRelease`) und die Koordination eines registrierten PostgreSQL-Daten-Owners (`xec migrate-release`) erfordern, siehe [Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

### Den nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das ausliefernde Inventar mit der Konfiguration, die ein frisch gestarteter Daemon von der Festplatte laden würde. Fehlende Anwendungen oder veraltete Release-Pfade lassen den Preflight fehlschlagen, bevor der Daemon gestoppt wird. Das tatsächliche Node-Executable eines geforkten Daemons wird erfasst und für einen kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts zu verändern. Systemd-Upgrades bewahren die erfasste Runtime-Bindung der Unit. Anwendungsspezifische Health-Checks müssen nach der Wiederherstellung bestehen.

Neue Nodes ohne Runtime verwenden standardmäßig Node 22.23.4. Bestehende Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die Engine-Kompatibilität der Anwendung und verwenden Sie beim Upgrade eines Hosts, auf dem weitere Software läuft, eine explizit eingegrenzte Runtime- oder Supervisor-Konfiguration.
