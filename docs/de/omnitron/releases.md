---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Aus gepinnten Projekt- und Runtime-Commits bauen, Artefakte verifizieren, auf einem Stack attestieren und einen Wiederherstellungspfad beibehalten."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "c4dc8d1fb979b6c7"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt das Bauen eines Artefakts von dessen Deployment. Ein
Release protokolliert den **Projekt-Commit** und den **Omnitron-Commit**, mit
denen die Anwendungen gebaut wurden. Der Build läuft in sauberen Klonen ab und
speichert seine Gates, Artefakte und das Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Stellen Sie dem Build-Runner einen separaten Reader bereit. Verifizieren Sie vor dem Erstellen eines Releases, dass die gepinnten Versionen verfügbar sind.

Committen Sie exakte Plattformversionen in Ihrem pnpm-Katalog und dem daraus
resultierenden Registry-Lockfile. Bei einem lokalen Framework-Checkout bereitet
`omnitron sdk init` einen kleinen pnpm-Hook für das Consumer-Repository vor.
Committen Sie diesen Hook samt aktualisiertem Lockfile. Stoppen Sie
Working-Tree-Anwendungen, bevor Sie deren installierte Abhängigkeiten wechseln.
Aus dem Consumer-Workspace heraus:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl baut die ausgewählten Pakete und verifiziert deren physische
Auflösung über alle Workspace-Importer hinweg. Ein privates Profil unter
`.omnitron/dev-sdk` stellt normalen Installationen, Testbefehlen und IDEs die
lokalen Overrides sowie den pnpm-Lock bereit. Lassen Sie den Befehl laufen,
während Sie die Plattform bearbeiten. Er überwacht Quellcode-Änderungen, wartet
auf erfolgreiche Builds und aktualisiert anschließend betroffene laufende
Anwendungen, deren Watch-Richtlinie im benannten lokalen Stack aktiviert ist.
Ein Vite-Frontend kann die gebauten Module der ausgewählten Pakete über seinen
regulären HMR-Pfad ausliefern. Lassen Sie `--stack` weg, um das Neuladen der
Anwendung selbst zu steuern. Verwenden Sie `--no-watch`, um das Profil separat
zu installieren. Fahren Sie mit `omnitron sdk dev --stack dev` fort. Die
gespeicherte Auswahl bleibt erhalten, der Watcher ist jedoch ein
Vordergrundprozess: Er endet, sobald der Befehl beendet wird.

Beim Ändern der Auswahl werden zunächst die aktuelle Abhängigkeitsinstallation
und die Build-Ausgaben in `OMNITRON_DEV_CACHE` aufbewahrt. Diese
Wiederherstellungskopie ist getrennt von Backups der Anwendungsdatenbank: Sie
ermöglicht es `sdk recover`, exakt die vorherigen SDK-Bytes ohne erneuten Build
oder erneute Abhängigkeitsauflösung wiederherzustellen. Legen Sie den Cache auf
einem Entwicklungs-Volume mit ausreichend Speicherplatz für die gemeldete
aufbewahrte Byte-Menge ab. Ein expliziter One-Shot-Rebuild oder ein geprüfter
Start bewahrt ebenfalls eine Wiederherstellungskopie auf, wenn die Auswahl
bereits aktiv ist. Ein Turbo-Cache-Treffer kann dennoch Dateien im
Ausgabeverzeichnis ersetzen.

Ab Omnitron 0.4.13 nennt jede SDK-Fortschrittszeile die nächste Phase und gibt
die Dauer der abgeschlossenen Phase zusammen mit der verstrichenen Gesamtzeit
an. Die Inventarisierung misst die ausgewählten Dateien. Die Aufbewahrung
kopiert sie und prüft die Kopien. Die Verifizierung prüft die Originaldateien
erneut und speichert den Wiederherstellungsnachweis. Der gemeldete MiB-Wert
umfasst Abhängigkeiten und generierte Ausgaben.

Dateilesevorgänge, Eingabeprüfungen, Receipt-Hashing, Archivverifizierung und
unabhängige Kopiervorgänge laufen mit begrenzter Parallelität (parallele Kopien
von Geschwister-Verzeichnisbäumen über gemeinsame Lanes, abbrechbares Hashing in
Worker-Threads für nicht-triviale Bäume sowie ein gemeinsames
Dateideskriptor-Budget bei der Verifizierung installierter Framework-Archive).
Fortschrittszeilen melden abgeschlossene reguläre Dateien, symbolische Links und
logische MiB höchstens einmal alle 2 Sekunden während `retain` und einmal bei
`verify` (wobei logische Bytes einschließlich verworfener Cache-Kandidaten und
geklonter Dateien gezählt werden, nicht die physische Festplattenbelegung). Der
Nachweis protokolliert Inhalte, Dateimodi und symbolische Links in
deterministischer Reihenfolge. Schlägt das Kopieren fehl, beenden alle aktiven
Schreiber ihre Arbeit, bevor das private Staging-Verzeichnis entfernt wird. Die
Wiederherstellung verweigert fremde Änderungen oder einen unterbrochenen
Schreibvorgang, dessen Urheberschaft nicht festgestellt werden kann. Stoppen Sie
Quell-Consumer vor der Wiederherstellung; ein Timeout ist kein Beweis dafür,
dass ein alter Schreiber beendet wurde.

Bestätigen Sie bei einem absichtlich gestoppten Working-Tree-Stack zunächst, dass
dessen letzter Stopp die Infrastruktur beibehalten hat. Holen Sie ein frisches
Start-Review für diesen gestoppten Zustand ein und übergeben Sie dessen Digest
dann an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Der Watcher baut das SDK und fordert einen einzelnen Start für diesen Stopp an.
Die ersten bestätigten Anwendungsgenerationen legen die SDK-Receipts fest. Geht
die Antwort verloren, prüfen Sie den gemeldeten Zustand, bevor Sie es erneut
versuchen. Anwendungen, die ihr eigenes HMR verwalten (`watch: false`), werden
separat gemeldet. Fügen Sie `--no-watch` für einen einzelnen geprüften Start
hinzu.

`omnitron --json sdk status` meldet den aktiven Ursprung und die Anzahl
verifizierter Imports. Fügen Sie `--explain` für eine Offline-Diagnose hinzu,
die lokale Registry-Metadaten, Checkout-Revision/-Baum, Lockfile/Eingaben,
aufgelöste SDK-Versionen und `previous.identity` vergleicht (wobei ältere
macOS-Receipts als `device-changed-without-uuid` identifiziert werden — neue
macOS-Receipts binden APFS-Volume-UUID + Inode, sodass Remounts verifizierbar
bleiben, und `verifyPreparedRegistryInputs` unterstützt die Migration weg von
älteren Gerätenummer-Receipts), ohne den Execution-Owner zu kontaktieren
(`admission: "not-checked"`).
Fügen Sie `--stack dev` hinzu, um vorhandene Receipts gegen die aktuellen
Generationen des Owners zu prüfen, einschließlich Ketten akzeptierter
`local-sync`-Runtime-Updates, die über die schreibgeschützte
`registrySdk`-Baseline verifiziert werden, welche während der geprüften lokalen
Runtime-Vorbereitung aufgezeichnet wurde (diese löst eine verlinkte
`registeredPath`-Grenze auf ihren physischen `root` auf und verändert niemals
Installations-Receipts oder autorisiert eine SDK-Auswahl/-Wiederherstellung).
Um einen frischen `preserve`-Start (oder eine auf deklarierte
`staticCheckoutFiles` beschränkte Änderung) auf einem unveränderten
akzeptierten Registry-SDK zu bestätigen, ohne andere Stacks zu berühren, führen
Sie
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(oder `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`)
aus.
Consumer-Repository-Revisionen in `sdk reattest` und SDK-Übergängen akzeptieren
vollständige klein geschriebene Git-Objekt-IDs entweder in **SHA-1 (40 Hex)**
oder **SHA-256 (64 Hex)** passend zu `--show-object-format=storage` — abgekürzte
Hashes und Tags werden abgelehnt, beide Checkouts in einem Übergang oder
statischen Review müssen dasselbe Consumer-Objektformat verwenden, und
Framework-/Runtime-Revisionen (`--omni-commit`, `--reader-commit`, `framework`)
bleiben 40-stelliges SHA-1.
Wenn Sie lokale Peer-Projekte inspizieren, die während
`sdk registry --prepare/--check/--review` ein anderes pnpm pinnen, setzen Sie
`OMNITRON_SDK_INSPECTION_PNPM` auf einen absoluten Pfad zur ausführbaren
pnpm-Datei. Bei einem **ersten** gescopeten Registry-Übergang
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` mit
`--prepare` oder `--prepared --start-stopped` und ohne vorheriges
SDK-Launch-Receipt) kann der Planner einen exakt committeten
`@omnitron-dev/prism@<semver>`-Patch unter `patches/<name>.patch` (regulärer
Git-Blob `<= 1 MiB`, referenziert in `pnpm-workspace.yaml` und per SHA-256 im
Lockfile gepinnt) für das Rollback beibehalten, nachdem eine strikte
In-Memory-Verifizierung exakter LF-Textersetzungen über bis zu 16
`dist/**/*.js`- / `dist/**/*.d.ts`-Dateien (`<= 8 MiB` gesamt) erfolgt ist; der
verifizierte Patch erscheint unter `plan.before.rollbackPatch` (abgedeckt durch
den Review-Digest), während das Kandidaten-Release auf eine andere
`@omnitron-dev/prism`-Version und einen anderen Framework-Commit **ohne**
`@omnitron-dev/*`-Patches wechseln muss. Siehe
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl, der zur Distribution im Projekt-Lockfile passt.

| Projektdistribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit dem eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Archiv-Git-Blobs, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paketmanifest auf `"registry"` oder `"vendored"`, um diese Eingabe für Release-Builds vorzuschreiben. Geben Sie bei einem Vendored-Release die vollständige Framework-Revision über `--omni-commit` sowie das Quell-Repository zur Reproduktion an. Der Builder prüft die Archive, bevor er das Projekt installiert. Verwenden Sie `omnitron sdk recover`, falls ein Distributionswechsel unterbrochen wurde.

## Ein Artefakt neu bauen {#rebuilding-an-artifact}

Ein gezielter Build löst dieselben Stack-Namen auf wie der Daemon. Er liest
`omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout
und wendet anschließend Deklarationen aus der Ecosystem-Datei an, wobei diese
bei Namenskollisionen Vorrang haben. Artefaktauswahl,
Datenbankmigrationsprogramme und Gateway-Statics verwenden diese aufgelöste
Zuordnung. Eine ungültige Stack-Datei stoppt den Build.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der
Builder klont das gesamte Repository am ausgewählten Commit und liest diese
Konfiguration von ihrem registrierten Pfad. Von dort ausgehend sucht er bis zum
Repository-Root nach der nächstgelegenen committeten `pnpm-lock.yaml`. Das
Verzeichnis dieses Lockfiles ist für die Abhängigkeitsinstallation,
Workspace-Builds und Gates zuständig. Eine verschachtelte Konfiguration kann das
Monorepo-Lockfile mitbenutzen. Das Manifest speichert ihren relativen Pfad in
`project.directory`.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder
Bootstrap-Anwendung. Während des Packagings löst der Builder dessen
öffentlichen Einstiegspunkt innerhalb des installierten Anwendungsgraphen auf.
Eine Titan-Abhängigkeit, die nur von einem übergeordneten Workspace
bereitgestellt wird, lässt diese Prüfung fehlschlagen, bevor ein Archiv
geschrieben wird.

Bauen Sie aus sauberen Projekt- und Framework-Commits mit den eingecheckten
Lockfiles und dem darin gepinnten Paketmanager. Der Build-Zeitstempel in einem
sauberen Framework-Paket ist die Commit-Zeit; der Release-Eintrag protokolliert,
wann der Build tatsächlich lief. Ein Quell-Export ohne Git-Metadaten kann
`SOURCE_DATE_EPOCH` in ganzen Unix-Sekunden für den Build-Stempel liefern. Die
CI vergleicht den SHA-256-Hash zweier unabhängig kompilierter und gepackter
Archive und verifiziert, dass das Ändern von Dateiinhalten oder
Ausführungsrechten den Hash verändert.

Gleiche Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren für
sich allein keinen laufenden Prozess und beweisen auch nicht, dass für macOS
gebaute native Abhängigkeiten unter Linux laufen. Verwenden Sie bei der
Prüfung eines Stacks das Launch-Receipt und die Runtime des Zielsystems.

### Build-Speicher wählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefaktinspektion und das Pruning
verwenden dasselbe `OMNITRON_RELEASES_DIR`. Ohne diese Variable liegen Releases
unter `$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie
diese Variable in der Umgebung sowohl des Controllers als auch der CLI, um
Quell-Checkouts, installierte Build-Abhängigkeiten, Logs und Artefakte auf
einem dedizierten Datenträger abzulegen.

Erstellen Sie die Verzeichnisse zuerst auf einem eingehängten Build-Datenträger.
Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut sein und bereits existieren. Ein nicht
verfügbarer Datenträger lässt den Vorgang fehlschlagen; Omnitron legt keinen
Ersatz-Mount-Pfad an und weicht nicht auf das Systemlaufwerk aus. Temporäre
Build-Ausgaben nutzen ein eindeutiges privates Verzeichnis unter dem
temporären Wurzelverzeichnis des Betriebssystems (`TMPDIR` unter macOS/Linux,
`TEMP`/`TMP` unter Windows). Jeder Kindprozess erhält dieses private
Verzeichnis; regulärer Abschluss, Fehlschlag und Abbruch entfernen es. Ein
abruptes Beenden des Build-Prozesses kann temporäre Daten zurücklassen. Halten
Sie den Pfad zum temporären Wurzelverzeichnis kurz, wenn Tests Unix-Sockets
erstellen. `--keep-source` behält Quell-Checkouts bei, jedoch keine temporären
Dateien.

Die Speicherauswahl gehört zum Host. Umgebungs-Overrides pro Build können diese
Pfade nicht ändern. Eine Änderung des Verzeichnisses migriert keinen bestehenden
Katalog: Bewahren Sie dessen Artefakte und Registrierungen auf und stimmen Sie
jede Verlagerung mit aktiven Builds und Deployments ab. Ein laufender
Controller muss dieselbe Einstellung über seine reguläre, geprüfte Aktivierung
erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit dem Node-Ziel und der vom Projekt festgelegten pnpm-Version. Belassen Sie `verifyDepsBeforeRun: error`. Ein Symlink auf das gesamte `node_modules`-Verzeichnis eines anderen Checkouts verwendet auch den Workspace-Status und die Links jenes Checkouts weiter; übereinstimmende Lockfiles allein machen es nicht zur Installation dieses Checkouts. Teilen Sie stattdessen den [inhaltsadressierbaren Store](https://pnpm.io/symlinked-node-modules-structure) des Paketmanagers. Führen Sie bei einem frischen Checkout die deklarierten Prüfungen des Projekts regulär aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits jedes erforderliche Paket enthält. Ein fehlendes Paket ist eine fehlgeschlagene Voraussetzung. Behalten Sie das Lockfile, die Archiv-Integritätsprüfungen und die zulässigen Build-Skripte unverändert bei. Die direkte Ausführung eines zugrunde liegenden Test-Binarys kann bei der Fehlerdiagnose helfen, beweist jedoch nicht, dass der reguläre Einstiegspunkt des Paketmanagers erfolgreich durchlaufen wurde. Native Abhängigkeiten müssen zu der gewählten Node-Version, dem Betriebssystem und der Architektur passen.

Prüfungen der Arbeitskopie decken die während dieses Laufs vorhandenen Dateien ab. Committen Sie für ein Release den vorgesehenen Quellcode und verwenden Sie den vorhandenen Builder. Dieser erstellt frische Klone, installiert aus dem eingefrorenen Lockfile und zeichnet die deklarierten Gates und Artefakte auf. Geben Sie für als Vendor-Archive eingebundene Framework-Archive deren vollständige Quellrevision sowie ein lokales Repository an, das diese enthält; der Builder reproduziert und verifiziert deren Bytes. Die Reproduktion führt das deklarierte `pnpm run build` des Frameworks – einschließlich aller Hilfsschritte zur Generierung und Deklaration – mit deaktivierten Turbo-Cache-Lesevorgängen aus. Sie ersetzt dies nicht durch eine unvollständige Aufgabenliste. Das Ergebnis muss mit der SHA-512-Prüfsumme jedes committeten Archivs übereinstimmen, bevor die Anwendungsinstallation oder Gates ausgeführt werden. Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler über das Workspace-Lockfile auf. Halten Sie bei einem historischen SDK die für diese Revision erforderlichen Build-Tools im `PATH` des isolierten Builders bereit. Wenn dessen Build-Skripte `npx` aufrufen, binden Sie die mit der festgelegten Node.js-Distribution gebündelte npm-CLI ein. Führen Sie den deklarierten Build des Pakets im selben Image, mit demselben `PATH` und derselben Netzwerkrichtlinie aus, bevor Sie das vollständige Release qualifizieren. Der Beleg für den vollständigen Build identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungsregistrierungen und Ausgaben aus der Registry eines laufenden Controllers heraus. Erstellen Sie für den Versuch ein neues Verzeichnis, lassen Sie dessen Daemon gestoppt und verwenden Sie dasselbe Verzeichnis für beide Befehle:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält und auch in einem Monorepo verschachtelt sein kann. Deklarieren Sie Gates entweder über `omnitron.release.gates` in der `package.json` des Workspaces oder über dessen vorhandene `scripts/gates.mjs` (die ein regulärer Git-Blob im festgelegten Commit sein muss), niemals über beides. Das optionale Feld `omnitron.release.gateTimeoutMinutes` ordnet deklarierten Namen unter `omnitron.release.gates` Zeitlimits in ganzen Minuten zu (`1..1440`, Standard `120` Minuten, aufgezeichnet in jedem `GateOutcome.timeoutMs`). Der Builder verifiziert Gate-Namen in `package.json`, Timeouts, `omnitronEsbuildRecovery`-Git-Inputs und Skript-Bodies – sowie das Vorhandensein und den Typ von `scripts/gates.mjs` – nach der Installation und vor **jedem** Gate-Skript gegen den festgelegten Git-Commit, damit Lifecycle-Hooks die Gate-Richtlinie nach dem Checkout nicht verändern können. Ist keines von beiden vorhanden, verzeichnet das Manifest `not-run`; ein Artefakt ist kein Beleg für bestandene Tests. `OMNITRON_HOME` isoliert den Controller-Status, jedoch keine Testdatenbanken, Anwendungsports oder externen Dienste. Konfigurieren Sie diese separat für die Prüfungen des Projekts.

### Auflösungssemantik des Paketmanagers beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüftes Release bewahrt den aus seinem eingefrorenen Lockfile installierten Produktions-Abhängigkeitsgraphen. Die Build-Wiederverwendung hasht die wirksamen pnpm-Override-Regeln, deren Reihenfolge sowie die Inhalte lokaler Override-Archive. Versionsqualifizierte Dateien, Aliase, Parent-spezifische Selektoren und das Entfernen von Abhängigkeiten fließen daher in dieselbe Build-Identität ein, ohne in die Regeln eines anderen Paketmanagers umgewandelt zu werden. Eine Änderung der Archiv-Bytes unter demselben Pfad macht die Wiederverwendung ungültig; ein identischer Checkout unter einem anderen temporären Pfad hingegen nicht. Lokale Override-Archive müssen innerhalb des ausgewählten Workspaces verbleiben und ihre verifizierten Bytes behalten.

Ein über npm installierbares Quellcode-Bundle ist ein anderes Ausgabeformat. Seine unterstützten Override-Formen sind enger gefasst. Insbesondere zielt `parent>child` bei pnpm auf ein unmittelbares Kindpaket ab, während ein verschachteltes npm-Override auch tiefere Nachkommen betrifft. Omnitron lehnt eine nicht unterstützte Konvertierung ab, anstatt deren Wirkung auszuweiten. Versionsqualifizierte lokale Archive erfordern ebenfalls den geprüften Release-Pfad:

```bash
omnitron release build <project>
```

Dies paketiert den verifizierten installierten Graphen für das gewählte Ziel. Es lockert weder Quellcode-, Lockfile-, Archiv- noch Runtime-Zulassungsprüfungen. Siehe die native [pnpm-Override-Semantik](https://pnpm.io/settings/dependency-resolution#overrides) und die [npm-Bundle-Override-Semantik](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten getrennt halten {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden in der CLI, der Console und in exportierten Manifesten zu öffentlicher Build-Provenance. Verwenden Sie für die Authentifizierung einen Git-Credential-Helper oder SSH-Agenten. Release-Builds weisen Remote-URLs, die HTTP-Benutzerinformationen, Passwörter, Query-Parameter oder Fragmente enthalten, bereits vor dem Klonen oder Aufzeichnen dieser Adressen zurück. Gewöhnliche SSH-Benutzernamen und lokale Repository-Pfade bleiben weiterhin unterstützt.

Ein vorhandenes unsicheres oder fehlerhaftes Manifest wird als **ungültiges Manifest** („invalid manifest“) mit einem sicheren Ablehnungsgrund gemeldet; es wird nicht als unvollständiger Build dargestellt. Der Katalog hält dessen Rohmetadaten einschließlich eingebetteter Producer-Manifeste zurück. Die Zulassungsprüfung kontrolliert dieselben Identitäten, ohne deren festgelegte Bytes zu verändern. Stellen Sie ein verifiziertes Originalmanifest wieder her oder erstellen Sie ein neues Release mit einem Remote ohne Zugangsdaten; das Bearbeiten eines ausgewählten Manifests macht dessen Digest ungültig.

### Unabhängige Projektvorgänge {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder in der Console über **Releases → Build** einreichen. Beide übermitteln an denselben Netron-Dienst. Die zurückgegebene Job-ID identifiziert den Vorgang clientübergreifend. Wenn der Client geschlossen wird, bleibt der Job unter der Aufsicht des Controllers.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Tools, Build-Slots und Veröffentlichungsunterstützung zu prüfen. Der Build-Dialog der Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit einem einzigen exklusiven Builder. Verschiedene Projekte können gleichzeitig bauen. Eine doppelte Einreichung wird unter Angabe der vorhandenen Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Der Controller startet standardmäßig bis zu zwei Builds gleichzeitig, beziehungsweise einen auf einem Single-CPU-Builder. Passen Sie `releaseBuildConcurrency` in der Instanzkonfiguration an die Kapazitäten von CPU, Arbeitsspeicher, Datenträger und Testdiensten an. Weitere Projekte warten in der Reihenfolge ihrer Einreichung. Das Abbrechen eines in der Warteschlange stehenden Jobs entfernt ihn vor der Installation oder Ausführung. Jeder laufende Job verfügt über sein eigenes Quellverzeichnis, eigene Logs, eigene Prozessgruppen und ein eigenes Abbruchsignal.

In der Warteschlange stehende und laufende Jobs erscheinen in der Ansicht **Releases** des Projekts. Der globale Workspace zeigt aktive Jobs projektübergreifend an. Operatoren können einen Job abbrechen. Betrachter können seinen Fortschritt einsehen. Umgebungs-Overrides erfordern Administratorzugriff. Der Job-Verlauf speichert Umgebungsnamen und lässt deren Werte aus. Nach einem Neustart des Controllers stellt ein finales Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Prüfung bereit. Starten Sie für einen erneuten Versuch eine neue Einreichung.

#### Ein qualifiziertes Release deployen {#deploy-a-qualified-release}

Führen Sie den Build auf einer Maschine aus, die dem Ausführungsziel entspricht – einschließlich Node-Executable, ABI und libc. Der Vordergrund-Einstiegspunkt `release build` unterstützt isolierte CI-Builder ohne laufenden Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Writer adressieren jede Payload per SHA-256 und schreiben einen Format-2-Index mittels eines bedingten S3-PUT fest. Gleichzeitige Publisher mit unterschiedlichen Builds unter derselben ID können die gewinnende Payload nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Reader verifizieren jede Payload und das Manifest, bevor das Release installiert wird.

Aktualisieren Sie die Controller, die in einen gemeinsam genutzten Store veröffentlichen oder daraus abrufen, bevor Sie Format-2-Schreibvorgänge aktivieren. Aktuelle Reader akzeptieren auch Format 1. Ein unveränderter Legacy-Index verbleibt in Format 1. Eine Aktualisierung seiner Inhalte oder das Ausführen einer Reparatur veröffentlicht einen verifizierten Format-2-Snapshot. Bereits installierte Anwendungen verwenden ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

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

**Releases → Build a release** bietet die Option **Publish verified build to shared store** an, wenn der Controller ein konfiguriertes Ziel meldet. Beide Clients übermitteln denselben Job. Die Veröffentlichung beginnt, nachdem alle Gates bestanden wurden und die angeforderten Artefakte gebaut sind. Der finale Beleg enthält die SHA-256-Prüfsumme des Index. Wenn ein Controller die Antwort verliert, prüfen Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Vordergrund-Build ausführen und dessen geprüftes Verzeichnis mit `release push` von einer konfigurierten Maschine aus veröffentlichen.

**Releases → Deploy** und der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die erste Prüfung ist schreibgeschützt. **Fetch and verify** überträgt ein fehlendes Release in den Controller-Katalog und wiederholt die Ziel-Zulassungsprüfung. Die Vorbereitung stellt außerdem die installierten Archive für einen lokalen Stack bereit. Operatoren auf verschiedenen Stacks, die dasselbe fehlende Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt zur Untersuchung erhalten. Ein explizites `stack start --release` kann das Release selbst aus dem konfigurierten Store abrufen. Die automatische Wiederaufnahme verwendet die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und die Console laufende Node- und Anwendungsbeobachtungen für das gewählte Projekt, den Stack und das Release an. Der Dialog kann den Stack öffnen, während die Ausführung weiterläuft. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließt den Startvorgang nicht ab. Prüfen Sie nach dem Deployment die Startbelege und die Anwendungsbereitschaft. Ein Rollback verwendet das vorherige verifizierte Release über dieselben Zulassungs- und Startvorgänge. Prüfen Sie die Datenbankkompatibilität und bewahren Sie einen Stack-spezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten verändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Nodes deployen Projekte unabhängig voneinander. Unveränderliche Deployments warten bis zu fünf Minuten auf einen identifizierten Writer auf einem gemeinsam genutzten Node. Setzen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration auf einen Wert von 0 bis 1800. Der Wert Null meldet Ressourcenkonflikte sofort. `stack progress` und die Deployment-Ansicht in der Console zeigen den belegten Node sowie den Stack an, der das Lease hält. Andere belegte Nodes werden während des Wartens freigegeben. Vor der ersten Mutation nach einem Ressourcenkonflikt erfolgt eine neue Zulassungsprüfung. Ein nicht abgeschlossener Remote-Befehl erfordert eine Überprüfung. Alle Ziel-Nodes müssen erreichbar sein, um ihre Leases für ein unveränderliches Deployment zu erwerben.

Das Design der Control Plane beschreibt die Zuständigkeitsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Audit und Design für projektübergreifendes Deployment](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrationsherkunft prüfen {#inspect-migration-provenance}

Ein Anwendungsartefakt erfasst sein zugehöriges Git-Paket in
`artifacts[].packageSource`. Die Map `migrations` identifiziert getrackte
Migrationsdateien; `migrationPrograms` identifiziert die explizit deklarierten
Einstiegsmodule, einschließlich Registries, deren Dateinamen `migrations` nicht
enthalten.

Jeder deklarierte Eintrag erfasst den Quellpfad, den Git-Blob und den
SHA-256-Hash sowie den kompilierten Pfad und SHA-256-Hash aus der tatsächlich
gepackten Closure. Der Builder verwendet dieselbe Datenbank-Eigentümerschaft und
dieselben Stack-Overrides wie das Deployment. Mit `--for <stack>` erfasst er
die Deklarationen dieses Stacks. Ohne einen ausgewählten Stack kombiniert er die
konfigurierten Stacks und lehnt widersprüchliche Bindings ab. Er verifiziert
physische Dateien und committete Quell-Bytes, ohne Anwendungs- oder
Migrationscode auszuwerten.

Die Programmherkunft beweist weder, welche Migrationen in einer Datenbank
ausgeführt wurden, noch inventarisiert sie jede importierte Quelldatei. Eine
Registry kann sich beim Hinzufügen einer Migration ändern; ihr Fingerprint ist
von der unveränderlichen Migrationsdatei-Map getrennt. Der gemeinsame
Kysera-Runner bleibt für den Vergleich angewendeter Migrationsinhalte mit dem
Datenbankverlauf verantwortlich. Importierte Anwendungen behalten die Einträge
des Erzeugers bei. Fehlende Einträge in einem älteren Artefakt bedeuten
**unbekannt**, und eine leere Migrationsdatei-Map beweist nicht das Fehlen von
Migrationsprogrammen.

### Ein Archiv prüfen, ohne es auszuführen {#inspect-an-archive-without-running-it}

Verwenden Sie den öffentlichen Einstiegspunkt
`@omnitron-dev/omnitron/release-archive`, wenn Tooling kompilierte Module,
native Binärdateien oder statische Assets offline prüfen muss:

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
dessen ursprünglichen Erzeuger und Zielumgebung, die verifizierte Closure sowie
Größe und SHA-256-Hash jeder angeforderten Datei. Der Standard-Store kann mit
`releasesRoot` überschrieben werden.

Die Inspektion nutzt das Release-Laden, die begrenzte Extraktion und die
vollständige Closure-Verifizierung wieder. Sie akzeptiert ein Ziel, das sich
von der Prüfmaschine unterscheidet, und importiert niemals Anwendungscode,
startet keinen Owner und zeichnet keine Installation auf. Angeforderte Dateien
müssen physische reguläre Archivmitglieder sein. Das Hashing erfolgt gestreamt;
`includeContents` aktiviert den Abruf von höchstens 4 MiB pro Datei und
16 MiB pro Anfrage. Zusätzlich zum Start-Einstiegspunkt dürfen bis zu 64 Dateien
angefordert werden. Private temporäre Kopien werden sowohl bei Erfolg als auch
bei Fehlern entfernt. Die bestehenden Ressourcenlimits des Full-Tree-Verifizierers
gelten weiterhin.

Dies beweist die Integrität gegenüber dem vertrauenswürdigen Manifest, nicht
jedoch die Deployment-Berechtigung, bestandene Release-Gates, das
Anwendungsverhalten oder die Migrationssicherheit. Ein Legacy-Archiv ohne
aufgezeichneten kompilierten Start-Einstiegspunkt, ohne Closure oder ohne Ziel
wird abgelehnt. Der gemeinsame Loader verifiziert alle Archive im ausgewählten
Release, sodass ein fehlendes oder beschädigtes Geschwisterartefakt ebenfalls
zur Ablehnung der Inspektion führt.

### Das Ausführungsziel abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält seinen kompilierten Code,
Produktionsabhängigkeiten, installierte optionale Pakete und aufgelöste
Peer-Abhängigkeiten. Erstellen Sie es mit dem Zielbetriebssystem, der
Zielarchitektur, dem Node-Binary und der Ziel-libc.
`omnitron release show <release>` und **Releases → Built with** zeigen das Ziel
an. Ältere Manifeste zeigen *Target not recorded* an. Die JSON-Ausgabe enthält
außerdem den Digest der Node-Programmdatei.

Die Anwendung besitzt ihr vollständiges SDK und ihren Bootstrap-Adapter selbst.
Sowohl die lokale als auch die Remote-Installation bewahren denselben
archivierten Abhängigkeitsgraphen: Paket-Bytes, Peer-Abhängigkeiten, optionale
Abhängigkeiten und Modulidentitäten bleiben genau jene, die durch den Build
zugelassen wurden. Ein unabhängig aktualisierter Owner stellt die
Prozessüberwachung und die exakte Node-Programmdatei bereit; er ersetzt nicht die
Titan- oder Omnitron-Pakete der Anwendung. Der SDK-Commit der Anwendung und der
Owner-Commit sind getrennte Identitäten und können voneinander abweichen.

Beide Pfade verwenden dieselbe begrenzte Archivextraktion und
Closure-Verifizierung. Vor der Ausführung prüfen sie Digest und Größe des
Archivs, den kompilierten Start-Einstiegspunkt, den privaten Paketgraphen, die
vollständige Payload, das Ziel sowie die zulässigen Node-Optionen. Die geprüfte
Auslieferung läuft offline ab, ohne Abhängigkeiten zu installieren oder den
Graphen neu zu binden. Bei einer Abweichung wird der Vorgang unter Angabe der
Ursache abgelehnt; erstellen Sie das Archiv für das erforderliche Ziel neu oder
korrigieren Sie die deklarierte Eingabe, statt ein installiertes Archiv zu
verändern.

Die Remote-Zulassung und die geprüfte Auslieferung verwenden dieselbe
authentifizierte native Owner-Probe. Sie verifiziert den registrierten
Supervisor, den laufenden Prozess, die versiegelte Runtime und das private
Netron-Resident-Execution-Protokoll 1. Die Probe misst das Ziel direkt mit der
tatsächlichen Node-Programmdatei des Owners, unabhängig vom Controller und der
SSH-Login-Shell. Die Zulassung vergleicht Plattform, Architektur, Node-Version,
native ABI, den SHA-256-Hash der Programmdatei sowie die libc mit dem Erzeuger
jedes Artefakts. Ein übereinstimmender Framework-Commit kann diesen Nachweis
nicht ersetzen; unterschiedliche Framework-Commits sind zulässig.

Das empfangende Backend stellt den Extraktor aus seiner testierten Runtime
bereit; der Owner liefert das Ausführungs-Binding. Owner-ID, PID und
Controller-Epoche werden vor Auslieferung, Registrierung und Start geprüft. Ein
unbekanntes Protokoll, ein gekoppelter Daemon oder eine geänderte Berechtigung
lehnen den Vorgang ab. Diese Prüfungen wahren die bestehenden Anforderungen an
Rollen und Recipient-Fencing; sie stellen keine knotenübergreifende Transaktion
dar. Ein älterer Owner kann das eigene kompatible SDK seiner Anwendung
ausführen, ohne neuere Launch-Receipt-Fähigkeiten zu beanspruchen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit dem
im Archiv erfassten Wert übereinstimmen. Zusätzliche Modulpfade, Loader und
Preloads können nicht testiert werden. Nach dem Start verifiziert der Owner den
Einstiegspunkt der Anwendung, die Runtime und den installierten Dateibaum. Das
Launch-Receipt ermöglicht es CLI und Console, den Auslieferungsverlauf von dem
Release zu unterscheiden, das ein Prozess tatsächlich ausführt.

### Einen Remote-Start nach verlorener Antwort interpretieren {#remote-start-evidence}

Eine unterbrochene Verbindung lässt zwei getrennte Fragen offen: Hat der empfangende Knoten die Anwendung gestartet? Kann der Controller bestätigen, welches Release ausgeführt wird? Prüfen Sie das Launch-Receipt des Empfängers, die Anzahl der aktiven Anwendungen und den Anwendungszustand, bevor Sie einen Start wiederholen.

Der Controller kann die bereichsbezogene Diagnose des Empfängers auslesen, nachdem eine SSH-Antwort verloren gegangen ist. Er unterscheidet zwischen einem ausstehenden Ergebnis, einem Timeout, einer verlorenen Daemon-Verbindung und einer geänderten Konfiguration. Ein teilweiser Start kann die Anzahl der aktiven Anwendungen enthalten. Die rohe CLI-Ausgabe verbleibt auf dem empfangenden Knoten.

Das Provisioning kann bis zu zwei Minuten warten, wenn die einzigen noch nicht abgeschlossenen Prüfungen die ersten Docker-Health-Probes sind. Es prüft dieselben Container-Identitäten und das vollständige Provisioning-Ergebnis vor der Anwendungsinstallation.

### Einen lokalen Stack pinnen {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout
halten. Sein ausgewähltes Release identifiziert das Archiv und das Manifest, die
für künftige Starts verwendet werden. Die Konfiguration des registrierten
Projekts liefert weiterhin die Arbeitsverzeichnisse, die Umgebung, die
Datenspeicherorte und die Infrastruktur. Ein Stack, für den noch nie ein Release
ausgewählt wurde, startet weiterhin aus seinem Working Tree.

Die Zulassung vergleicht die Quelleingaben der Konfiguration mit dem
Release-Commit. Relative Importe können Geschwisterkonfigurationen oder
gemeinsam genutzte Dateien überall im selben Repository erreichen; diese Dateien
und mitgelieferte Konfigurationsverzeichnisse nehmen an der Prüfung teil. Sowohl
ein verwendeter symbolischer Link als auch sein aufgelöstes Ziel werden
einbezogen: Eine bloße Änderung des Links kann nicht unbemerkt eine andere
Konfiguration mit aktuell identischen Bytes auswählen. Jeder verwendete Link
muss getrackt sein, einschließlich Links in Verzeichnispfaden; sein aufgelöstes
Ziel muss innerhalb desselben Repositories bleiben und darf keine ignorierte
Quelleingabe sein. Dieselben Regeln gelten für Links, die von mitgelieferten
Konfigurationsdateien verwendet werden. Nicht getrackte oder ausbrechende Links,
ignorierte Ziele, importierter Code außerhalb des Repositories sowie Quellen
innerhalb eines Git-Submoduls ohne eigenes verifiziertes Binding führen zur
Ablehnung der Zulassung.

Ein Fehler bei der Eingabe-Inventarisierung stoppt die Vorbereitung; die Menge
der geprüften Dateien wird dadurch nicht stillschweigend verkleinert.
Gewöhnliche ignorierte Laufzeitdateien, wie etwa maschinenlokale Secrets, die
explizit von der Konfiguration gelesen werden, bleiben Laufzeiteingaben, deren
Bytes nicht gegen den Release-Commit verifiziert werden. Diese Ausnahme macht
weder ignorierten importierten Code noch das ignorierte Ziel eines verwendeten
Symlinks zulässig. Ein Source-Receipt testiert nicht jede externe Datei und
jeden externen Dienst, die von vertrauenswürdigem Konfigurationscode gelesen
werden können.

1. Erstellen Sie das Projekt-Release für das lokale Ausführungsziel. Jede
   Anwendung benötigt einen gepackten Einstiegspunkt und einen vollständigen
   Produktionsabhängigkeitsgraphen. Bootstrap-Apps müssen ihren eigenen
   kompatiblen Titan- und Omnitron-Adapter auflösen. Standardmäßig ist der
   gepackte Bootstrap `dist/bootstrap.js`. Setzen Sie `releaseEntry` der App,
   um eine andere kompilierte JavaScript-Datei innerhalb ihres Pakets
   auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>`
   aus. Die Vorbereitung verifiziert die Archive und legt sie in einem privaten
   Verzeichnis bereit. Sie kann ausgeführt werden, während der Stack Traffic
   verarbeitet. Eine erfolgreiche Vorbereitung kann `prepared: true`, `ok: false`,
   `state: "requires-stop"` melden. Die Dateien sind bereit, aber aktive
   Anwendungen verwenden noch den vorherigen Code. Bei einem unabhängig
   verwalteten lokalen Stack bedeutet `declarations: "refresh-required"`, dass
   der Controller Deklarationen von genau diesem Kandidaten benötigt, bevor er
   die Beibehaltung prüfen kann. Ein Administrator führt
   `omnitron topology refresh <project> <stack> --release <release>` aus, während
   das aktuelle Deployment läuft. Prüfen Sie eventuelle Erfassungsfehler pro
   Anwendung. Prüfen Sie die Zulassung erneut und führen Sie
   `stack start <project> <stack> --release <release> --infrastructure preserve
   --dry-run` aus, um die tatsächlichen Ressourcen zu überprüfen, bevor Sie den
   Stopp einplanen. Eine Platzierung, die einen Stopp erfordert, meldet diesen
   Zustand weiterhin.
3. Notieren Sie die aktuelle Auswahl aus
   `omnitron --json stack status <project> <stack>` und stimmen Sie ein
   Wartungsfenster für die Anwendungen ab. Um Datenbanken und andere
   Stack-Container weiterlaufen zu lassen, prüfen Sie
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und
   führen Sie denselben Modus anschließend mit `--review <digest>` aus. Dadurch
   werden die Anwendungen gestoppt, die automatische Wiederaufnahme deaktiviert
   sowie die Infrastruktur-Eigentümerschaft und das ausgewählte Release
   beibehalten. Bestätigen Sie jedes Stop-Receipt, bevor Sie fortfahren. Lassen
   Sie `--keep-infrastructure` nur dann weg, wenn der geprüfte Plan das
   Entfernen von Containern vorsieht. Halten Sie das vorherige Release oder den
   Working Tree für eine Wiederherstellung verfügbar.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus.
   Verifizieren Sie die Anwendungsbereitschaft und die quellenspezifischen
   Health-Checks. Ein einfacher nachfolgender Start, einschließlich einer
   Controller-Wiederherstellung, wählt dasselbe Manifest aus. Projekt-Reloads
   bewahren den physischen Release-Eintrag.

Der Controller speichert die ausgewählte ID und den Manifest-SHA-256 in SQLite.
Der Owner hält die Anwendungen gefenced, während sich ihre Definitionen ändern.
Wenn der Owner während des Wechsels eine Bestätigung verliert, inspizieren Sie
den Stack, bevor Sie einen expliziten Start zum Abschließen des Vorgangs
auslösen. Geänderte oder fehlende Release-Inhalte blockieren den Start.

Bevor Sie die Crash-Wiederherstellung des Controllers testen, prüfen Sie, dass
`execution.recovery.status` für die neue Generation `ready` ist. Das Stoppen
oder Starten einer Anwendung macht das vorherige Zertifikat ungültig. Ein
Absturz vor dem nächsten Zertifikat führt dazu, dass der residente Owner seine
Anwendungen weiter bedient und der Supervisor auf den Abgleich wartet. Siehe
[Wiederherstellung nach einem Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Um ein Rollback durchzuführen, bestätigen Sie, dass die betroffenen Anwendungen
gestoppt wurden, und führen Sie denselben Startbefehl mit der vorherigen
Release-ID aus. Wenn die ursprüngliche Quelle der Working Tree war, verwenden
Sie `omnitron stack start <project> <stack> --working-tree`. Diese Wahl wirkt
sich auf spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge und
Ereignisse, die während der Ausfallzeit eingetroffen sind, benötigen einen
eigenen Kompatibilitäts- und Wiederherstellungsplan. Ein Code-Rollback stellt
diese Daten nicht wieder her.

Ein lokaler Pin erfordert einen verbundenen unabhängigen Execution-Owner unter
macOS oder Linux sowie den zur Build-Zeit erfassten Digest der
Node-Programmdatei. Eine Allokation, die einem anderen Controller gehört, bezieht
ihr Release von jenem Controller. Ein lokales Gateway, das ein veränderliches
statisches Verzeichnis aus dem Working Tree ausliefert, kann diese
Release-Auswahl nicht verwenden. Eine Anwendung, die auf ein Skript oder einen
Symlink außerhalb des Archivs angewiesen ist, muss diese Abhängigkeit zuerst
paketieren, bevor sie gepinnt werden kann.

### Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, denselben geprüften Stopp und denselben expliziten Start, wenn ein lokaler Stack Anwendungen hinzufügt oder entfernt. Ein nicht gepinnter Entwicklungs-Stack nutzt denselben Owner-Vertrag mit seiner registrierten Konfiguration. Der Owner muss `stoppedStackReconciliation@1` ankündigen. Der CLI-Befehl `stack prepare-release` und die Release-Zulassung der Console zeigen, welche beibehaltenen Registrierungen stillgelegt werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das ausgewählte Release ändert.

1. Bewahren Sie die vorherige Konfiguration, das vorherige Release und den Plan zur Datenwiederherstellung auf. Bereiten Sie die neue Konfiguration und das neue Release vor, einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der Skript-Hash eines gemeinsam genutzten Workers allein pinnt nicht das von ihm importierte SDK.
2. Prüfen und vollziehen Sie einen Stopp des **gesamten alten Stacks**. Sein beibehaltener Bestand umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden. Verwenden Sie `--keep-infrastructure`, wenn die zugehörigen Datenbanken und anderen Container erhalten bleiben müssen.
3. Starten Sie das neue Release explizit. Der Owner verifiziert die exakten gestoppten Generationen, entfernt veraltete Source-Watches, aktualisiert beibehaltene Definitionen und legt Registrierungen außerhalb des Zielgraphen still. Anschließend lässt er den normalen Start in Abhängigkeitsreihenfolge zu. Protokolle, Artefakte und Infrastruktur bleiben erhalten.
4. Überprüfen Sie das beobachtete Release und den Zustand (Health) jeder Anwendung. Nach einer Unterbrechung des Controllers inspizieren Sie den tatsächlichen Owner-Zustand und wiederholen den ausgewählten Start explizit. Eine Kaltwiederherstellung liest dieselbe SQLite-Auswahl. Bootvorgang und automatische Wiederaufnahme entfernen beibehaltene Anwendungen niemals selbstständig.

Für ein Rollback stoppen Sie den aktuellen Stack, stellen die vorherige Konfiguration wieder her und wählen explizit das vorherige Release aus. Zuvor stillgelegte Registrierungen werden aus diesen ursprünglichen versiegelten Artefakten wiederhergestellt. Ein veralteter Plan, ein unbestätigtes Prozessende, eine unvollendete Operation oder ein fehlgeschlagener dauerhafter Schreibvorgang blockiert den Übergang; dies wird nicht als erfolgreiche Entfernung gewertet.

Für umkehrbare Erweiterungen um eine einzelne Anwendung auf einem Empfänger, der `stoppedStackReconciliation` ankündigt, akzeptieren `omnitron stack check-release` und `omnitron stack start` die Optionen `--infrastructure preserve --add-application <name>` (für eine unabhängige App ohne Startabhängigkeiten oder Migrationen) sowie `--return-expansion <digest>` (mit `--deployment-review`) für eine saubere Rückkehr.

Ein separater Entwicklungs-Stack kann dann HMR bereitstellen, während ein Stack für gemeinsam genutzte Dienste seinen versiegelten Producer-Graphen beibehält. Das Aufteilen eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller Anwendungen, die zu diesem alten Stack gehören. Dies bietet keinen dauerhaften öffentlichen Stopp oder eine Quellenauswahl pro Anwendung und macht einen Wechsel des gesamten Stacks nicht sicher, ohne die betroffenen gemeinsam genutzten Dienste zu prüfen.

### Entwicklungsmodus und ein ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Arbeitsbaum (Working Tree) oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht automatisch, dass der ausgeführte Code aus diesem Checkout stammt. Prüfen Sie die beobachtete Release-Identität und den Einstiegspunkt jeder Anwendung. Ein paketierter statischer Webserver führt weder Vite aus noch bietet er HMR; Änderungen am Checkout können diesen Server nicht aktualisieren.

Die aktuelle persistente Auswahl gilt für den **gesamten Stack**. `stack start --working-tree` ändert spätere Starts für alle seine Anwendungen und erfordert einen geprüften Stopp dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften Wechsel pro Anwendung zwischen Working-Tree- und Release-Code. Ersetzen Sie keine installierte Payload und definieren Sie keinen Owner-Eintrag privat um, um einen solchen Wechsel zu simulieren: Das umgeht die Auswahl und kann bei einer Wiederherstellung verloren gehen.

Ein zuverlässiger Übergang pro Anwendung erfordert dieselbe persistierte Quellenauswahl beim Start, beim erneuten Einlesen und in der Diagnose, zusammen mit einem auf die ausgewählten Anwendungen begrenzten Owner-Übergang. Er muss andere Prozessidentitäten bewahren, eine Unterbrechung des Controllers überstehen und die vorherige Quelle für ein Rollback beibehalten. Solange dieser Vertrag nicht implementiert und qualifiziert ist, darf ein Stack mit gemeinsam genutzten wissenschaftlichen oder produktiven Diensten nicht als Frontend-Fix in den Entwicklungsmodus umgeschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine Anwendung aus einem unabhängig erstellten Producer-Release pinnen. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Ermitteln Sie seine ID und den exakten `manifestSha256`-Wert mit `omnitron --json release show <release-id>`; die Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256** an. Tragen Sie beide Werte in die Consumer-Konfiguration ein:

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

Erstellen Sie den Consumer über den regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, die Archivgröße und den Digest, den eingefrorenen Einstiegspunkt, die Paketquelle und das Ausführungsziel. Ein altes Archiv ohne diese Einträge kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; es erstellt das Archiv nicht neu und ersetzt auch nicht das SDK des Producers. Der Consumer führt die exakten Producer-Manifest-Bytes und sein Archiv mit, sodass er eigenständig bleibt, falls das eigenständige Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz sowie ihre unabhängigen Gate-Ergebnisse.

Klappen Sie unter **Releases → Artifacts** die Quelle einer Anwendung auf, um Producer-Repository und -Commit, SDK-Commit, Ziel und Manifest-Kette einzusehen. Die CLI-Text- und JSON-Ausgabe zeigen dieselbe Herkunft pro Anwendung. Die Top-Level-Quellfelder des Consumers beschreiben weiterhin seinen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen verbleiben im **Deployment state**.

Importierte Anwendungen nutzen derzeit eine verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Programmdatei, die ABI und die Plattform des Producers müssen zum lokalen Execution-Owner passen, und sein eigener Adapter sowie seine Abhängigkeiten müssen im Archiv verbleiben. Das Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` kann externe veränderliche Daten angeben, darf jedoch keinen Runtime-Code und keine Abhängigkeiten aus einem Entwicklungs-Checkout wieder einführen. Ein `releaseFrom`-Eintrag kann nicht zusätzlich `bootstrap`, `script`, `releaseEntry` oder `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung verifiziert den Code, ohne den Producer-Bootstrap auszuführen. Voraussetzungen und Topologie-Details bleiben unbekannt, bis deren Deklaration über den normalen Anwendungslebenszyklus verfügbar ist; ein nicht aufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen die Migrationsprüfungen das tatsächliche Producer-Paket und seine vorhandenen Migrationsdateien. Eine fehlende frühere Herkunft (Provenance) oder geänderte angewendete Migrationen blockieren das Update.

Ein Remote-Deployment einer importierten Anwendung wird abgelehnt, bevor Provisioning- oder Registrierungsänderungen erfolgen. Es erfordert vom Producer erfasste Deployment-Deklarationen und einen kompatiblen Remote-Owner; ein lokaler Import gewährt diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket ausführen, melden dabei aber keine Startquittung. Das ausgewählte Release und die inspizierten Dateien bleiben nützliche Nachweise, werden jedoch beide nicht als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einem lokalen Docker-Dienst einbinden {#mount-a-release-artifact-in-a-local-docker-service}

Verwenden Sie `infrastructure.artifactVolumes`, wenn ein Dienst wie ein Gateway Dateien benötigt, die in einem Anwendungsartefakt ausgeliefert werden. Beispielsweise kann ein Gateway das Verzeichnis `dist/public` einer gepinnten Anwendung namens `web` bereitstellen:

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

Bereiten Sie vor dem Starten des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron verifiziert die installierte Payload und bindet deren Verzeichnis schreibgeschützt unter `target` ein. Die Stack-Diagnose in CLI und Console nennt die Anwendung, den Dienst und das Ziel, die noch auf eine Auswahl warten. Die Topologie kann den deklarierten Dienst bereits anzeigen, bevor sein Artefakt installiert ist.

### Herkunft der ausgeführten Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/runtime` verwenden, um ihre dauerhafte Ausgabe mit den für ihren Start zugelassenen Bytes zu verknüpfen. Der reguläre Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über die Dependency Injection von Titan bereit, bevor Eager-Provider initialisiert werden. Dadurch entsteht keine Abhängigkeit von Omnitron in Titan selbst.

`InstalledRuntimeContext` kennt zwei explizite Zustände:

| Zustand | Bedeutung | Anwendungsverhalten |
| --- | --- | --- |
| `verified` | Der kompilierte Einstiegspunkt, die installierte Payload, das SDK-Binding, die Node-Programmdatei und die zulässigen Optionen stimmen mit der privaten Installationsquittung überein. | Producer- und Consumer-Identität zusammen mit neuer Ausgabe protokollieren. |
| `unavailable` | Die Entwicklungsumgebung oder eine Legacy-Installation verfügt über keinen kompatiblen Herkunftsvertrag. | Unbekannte Herkunft melden oder eine Operation ablehnen, die sie erfordert. |

Fehlerhafte Metadaten, eine veränderte Payload oder eine nicht übereinstimmende Runtime lösen `RuntimeOriginVerificationError` aus. Solche Fehler werden niemals zu einem `unavailable`-Kontext. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Working Tree behält ihren regulären Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten Release, Manifest, Archiv, Projekt-Commit und SDK-Commit des ursprünglichen Producers bei. Der Consumer erfasst das ausgewählte Release und den Anwendungsalias getrennt. Die lokale Vorbereitung und die Remote-Quittungserstellung verwenden dieselbe Herkunftszuordnung. Wenn ein kompatibler Owner ein Consumer-Binding verifiziert, gruppieren CLI und Console dessen Anwendungen unter diesem ausgewählten Release und behalten jeden ursprünglichen Producer in den erweiterten Nachweisen bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise als widersprüchliche Deployments interpretiert. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; Legacy-Startquittungen behalten ihre ursprüngliche Bedeutung.
Remote-Importe unterliegen weiterhin den oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Überprüfung der Start-Payload ist keine Startquittung des Prozess-Owners und keine fortlaufende Überprüfung des laufenden Arbeitsspeichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie für ein eigenständiges kompiliertes Skript `verifyInstalledRuntime(new URL(import.meta.url))` auf, bevor die Arbeit beginnt. Dies verifiziert den tatsächlichen Skript-Einstiegspunkt; Umgebungsvariablen, der Git-HEAD eines Quell-Checkouts und eine Paketversion sind kein Ersatz dafür. Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsen validiert die sechs Identitätsfelder; es lässt kein Artefakt zu und beweist nicht, dass ein Aufrufer wahrheitsgemäße Metadaten geliefert hat.

Schreiben Sie bei einem Datensammler eine Ingestion-Sitzung mit diesem Kontext fest, bevor Sie einen externen Stream öffnen, und bewahren Sie diese Sitzungsidentität über die gesamte nachgelagerte Verarbeitung hinweg. Versehen Sie historische Zeilen oder Nachrichten eines anderen Producers nicht nachträglich mit der Runtime des aktuellen Aggregators. Halten Sie fehlende historische Nachweise explizit fest.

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

`releaseFileHashes` lehnt Symlinks ab. Der Archiv-Writer unterstützt außerdem interne relative Links für Abhängigkeitsgraphen, sortiert Einträge, bewahrt Ausführungsbits und entfernt Dateisystem-Zeitstempel. Eine exklusive Erstellung schützt ein bestehendes Release, wenn zwei Builder gleichzeitig fertig werden.

## Erstellen und inspizieren {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie seine `pnpm-lock.yaml`. Der ausgewählte Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem Workspace-Importer.
  Der Controller löst die Registry-Konfiguration des Projekts auf, gleicht die
  Originalarchive mit den SHA-512-Digests des Lockfiles ab, verifiziert ihren
  gemeinsamen Quell-Commit und prüft die installierten Paketdateien. Ein
  benachbarter Omnitron-Checkout ist nicht erforderlich. Archive müssen ein
  vollständiges `gitHead` enthalten; ältere Pakete ohne diesen Nachweis können
  ihren Framework-Commit nicht belegen. Registry-Zugangsdaten gehören in die
  Paketmanager-Konfiguration, nicht in das Release-Manifest.
- **Committete Framework-Archive.** Ein Workspace kann lokale Framework-Tarballs
  in Git pinnen. Geben Sie den exakten Quell-Commit mit `--omni-commit <sha>` an.
  Der Release-Builder erstellt diesen Commit unabhängig aus der ausgewählten
  Quelle, vergleicht die Paketinhalte mit den Archiven, prüft deren
  Lockfile-SHA-512-Digests und verifiziert die installierten Paketdateien. Weder
  ein Hosting-Anbieter noch ein Branch-Name ist zwingend erforderlich. Ein vom
  konsumierenden Projekt geschriebenes Manifest kann die Paketherkunft nicht
  allein nachweisen.
- **Verknüpfter Checkout.** Für die Framework-Entwicklung verweisen Sie
  Workspace-Links auf einen einzelnen Omnitron-Checkout. Der Controller erstellt
  die verknüpften Pakete aus dessen sauberem Klon. Das Mischen von verknüpften
  und Registry-Framework-Paketen lässt den Build fehlschlagen.

### Build-Ergebnis auslesen {#read-the-build-result}

Ein aufbewahrtes Manifest bedeutet, dass die Paketierung abgeschlossen wurde; es
bedeutet nicht, dass das Release seine Prüfungen bestanden hat. CLI und Console
interpretieren dieselben protokollierten Gate- und Artefakt-Ergebnisse.
`release build` beendet sich nur dann mit **0**, wenn jede protokollierte
Prüfung bestanden wurde und kein Artefakt fehlgeschlagen ist, mit **1** bei einer
fehlgeschlagenen Prüfung oder einem fehlgeschlagenen Artefakt und mit **2**, wenn
Prüfungen fehlen oder nicht abgeschlossen wurden (einschließlich `--skip-gates`,
Timeouts und abgebrochener Prüfungen). Ein Fehlschlag hat Vorrang vor nicht
abgeschlossenen Prüfungen. Signale und frühere Build-Ausnahmen behalten ihre
regulären Exit-Codes ungleich null.

Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt den
konkreten Gate- oder Artefakt-Grund an und bewahrt Release-ID, Manifest, Logs
sowie Einzelergebnisse für die Diagnose auf. Erfolgreiche Build-Prüfungen
autorisieren noch kein Deployment: Ziel-, Quellen-, Runtime-, Rollen- und
Lebenszyklus-Zulassung laufen bei der Auswahl des Releases weiterhin durch.

### SDK-Quelle auswählen {#choose-an-sdk-source}

Repository-Standort und Vertrauen sind getrennte Belange. Omnitron nutzt Git
statt der API eines Hosting-Anbieters, um die Quellhistorie zu inspizieren.
GitHub, GitLab, private Server, Mirrors und lokale Repositories verwenden
denselben Vertrag. Das Repository des offiziellen Pakets ist ein von seinen
Metadaten gelieferter Standardwert, keine Plattformanforderung.

Bewahren Sie Projekt-Standardwerte neben den bestehenden Release-Gates in der
`package.json` des Workspaces auf:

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

`repository` wählt die eigentliche SDK-Quelle aus. `ref` ist optional: ein
vollständiges `refs/heads/...` verlangt, dass der exakte Commit zu diesem
Branch gehört; ein vollständiges `refs/tags/...` verlangt, dass er diesem Tag
entspricht. Das Weglassen impliziert nicht `main`. Die Konfiguration wird aus
dem ausgewählten Projekt-Commit gelesen. Die Auswahl folgt einer festen
Reihenfolge: ein Build-Override, committetes `omnitron.framework`, danach die
Repository-Metadaten des im Lockfile fixierten Framework-Pakets. Legacy-Pakete
ohne Repository-Metadaten verwenden das deklarierte Repository des
Builder-Pakets. Die verknüpfte Entwicklung nutzt ihren verknüpften Checkout,
sofern keine explizite Quelle ausgewählt wird. Eine ungültige explizite
Konfiguration schlägt fehl, statt stillschweigend eine andere Quelle
auszuwählen.

Ein gezielter Override pro Build ersetzt diese Auswahl:

Über Console oder RPC erfordern die Auswahl eines anderen SDK-Repositories oder
die Angabe eines nicht-leeren Umgebungs-Overrides eine aktuelle
Administrator-Sitzung und eine dauerhafte Audit-Absichtserklärung, bevor der
Build startet. Quell-Skripte und Umgebungseinstellungen für Git, Paketmanager
oder Interpreter können Code als OS-Benutzer des Controllers ausführen. Das Audit
protokolliert die Namen der Umgebungsvariablen, niemals deren Werte. Ein leeres
Umgebungsobjekt stellt keinen Override dar. Betreiber können registrierte
Projekte weiterhin mit committeten Quell-Einstellungen und der bestehenden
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
validieren. Sie gibt den `FrameworkSource`-Vertrag zurück und lehnt unbekannte
Felder, mehrdeutige Refs und Zugangsdaten ab; sie ruft keinen Code ab und
erteilt keine Berechtigung zum Bauen.

Der Console-Build-Dialog bietet dieselben Optionen unter **SDK-Quelle**.
Gewöhnliche Builds benötigen keine zusätzlichen Felder. CLI und Console melden
das ausgewählte Repository, den Ref und den exakten Commit im Build-Fortschritt.
Overrides werden zusammen mit der Build-Anfrage protokolliert, und das
resultierende Manifest speichert das aufgelöste Repository, den exakten Commit
sowie jeden erforderlichen Ref. Console deaktiviert Overrides ohne aktuellen
Administrator-Zugriff oder wenn ein älterer Controller keine Unterstützung
meldet; diese Controller behalten ihr bisheriges Verhalten bei der
Quellenauswahl bei. Zugangsdaten müssen im SSH-Agent oder Credential-Helper von
Git verbleiben; URLs mit Passwörtern oder HTTP-Tokens werden abgelehnt, bevor
die Anfrage protokolliert wird.

Registry-Downloads verwenden die eigene Konfiguration, Authentifizierung und den
HTTP-Client von pnpm. Der saubere ausgewählte Workspace stellt
`pnpm-workspace.yaml` und `.npmrc` bereit; die Benutzerkonfiguration liefert
Zugangsdaten, einschließlich benutzerspezifischer `tokenHelper`-Befehle.
Scope-Registries, TLS- und Proxy-Optionen folgen derselben Rangfolge wie die
Frozen-Installation. Die Download-Verifizierung führt niemals Paket-Lifecycle-
oder `.pnpmfile`-Hooks aus. Die ursprünglichen komprimierten Bytes müssen mit
dem committeten SHA-512 übereinstimmen, bevor ihr Inhalt die Paketidentität
begründen kann.

Betreiben Sie den Controller in einer gewöhnlichen Umgebung ohne
Git-Repository-/Objekt-Umleitungen wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY`.
Die Quellenverifizierung lehnt diese Overrides ab, da sie verändern können,
welches Repository inspiziert wird. Der Release-Executor erbt umgebende
Umgebungsschlüssel. Eine interne Registry-Anfrage, die das Entfernen eines
Schlüssels erfordert, wird abgelehnt, bevor ein Worker gestartet wird; eine
Teilumgebung wird nicht als isolierte Prozessumgebung behandelt.
Git-Credential-Helper und die SSH-Konfiguration bleiben verfügbar.

### Aus lokalen Quellen bauen {#build-from-local-sources}

Der lokale Git-Checkout des registrierten Projekts liefert dessen ausgewählten
Commit; ein erreichbarer Projekt-Hosting-Dienst ist zum Klonen dieser lokalen
Eingaben nicht erforderlich. Verwenden Sie explizit ein lokales SDK-Repository,
wenn dessen Commit nur auf der Build-Maschine verfügbar ist:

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
durchgeführten Build bereiten Sie diese Abhängigkeiten und alle Gate-Fixtures
zuerst vor.

Die Quellenveröffentlichung ist eine separate Beobachtung zur Build-Zeit. Ein
lokales Repository kann eine gültige Build-Eingabe sein, ohne remote
veröffentlicht zu sein. Ein Netzwerkfehler oder eine nicht verfügbare Abstammung
gilt als **nicht verifiziert** (unverified), nicht als Beweis dafür, dass ein
Commit unveröffentlicht ist. Zwischengespeicherte Remote-Tracking-Branches
allein belegen keine Veröffentlichung. Die Richtlinie `release.requireOnRemote`
des Stacks entscheidet, ob für das Deployment eine bestätigte
Remote-Veröffentlichung erforderlich ist. Wenn sie weggelassen wird oder `false`
ist, ist die Veröffentlichung keine Voraussetzung; ein Release muss dennoch jede
andere Anforderung erfüllen. Ein explizites `true` bleibt durchgesetzt, auch für
importierte Producer. Quellen-Overrides überspringen weder Gates noch
Prüfsummenkontrollen oder diese Richtlinie. Diese Zustände geben niemals an, wo
eine Anwendung läuft. Die Offline-Nutzung setzt außerdem voraus, dass die
ausgewählten Quellen, Abhängigkeiten und deklarierten Gates in dieser Umgebung
verfügbar sind.

In Console identifizieren **Releases → Erstellt mit** und der CLI-Befehl
`omnitron release show` die Framework-Quelle und die Paketanzahl. Verwenden Sie
`--json` in der CLI, um die protokollierten npm-Versionen und
Integritäts-Digests zu inspizieren. Auf einem Remote-Stack erfordert ein
Registry-Release einen verifizierten Ausführungs-Owner und ein kompatibles
Node-Ziel. Sein Anwendungs-SDK bleibt exakt der vom Producer identifizierte
gepackte Graph; es muss nicht denselben SDK-Commit wie der Owner teilen. Ein
Backend-Upgrade allein kann einen älteren Owner für die Anwendungen
verantwortlich belassen.

Die Release-Zulassung beschafft native Nachweise über dieselben registrierten
SSH-Zugangsdaten, dieselbe Host-Verifizierung und denselben privaten
Netron-Endpunkt wie die Installation. Sie leitet die Kompatibilität nicht aus
der öffentlichen Daemon-Version ab und verlangt nicht, dass eine Anwendung das
SDK des Controllers verwendet. Die aktuelle Remote-Prüfung für verwaltete Owner
unterstützt Linux-systemd-Installationen; eine lokale Installation verifiziert
ihren residenten Owner und die native ausführbare Datei auf dem lokalen Host.
Ein geänderter Owner oder eine geänderte Controller-Berechtigung macht den
Nachweis ungültig. Ein nicht verfügbarer Owner, ein unvollständiges Ziel oder
ein gekoppelter Daemon führt noch vor jeder Migration oder jedem
Anwendungsneustart zu einer Ablehnung. Beheben Sie den angegebenen Zustand und
wiederholen Sie die Release-Prüfung; das Ändern eines Build-Stempels stellt
keine Kompatibilität her.

Pinnen Sie `--project-commit`, um einen Build zu reproduzieren. Bei verknüpften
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

`--for <stack>` bindet das statische Bundle für die Gateway-Umgebung dieses
Stacks ein. Das Deployment behält die Build-Verzeichnisse bei, die von laufenden
und gestoppten Gateways eingehängt sind, einschließlich älterer Gateways, die
einen Build direkt einhängen. Ein fehlender `current-<project>-<stack>`-Link
identifiziert keinen anderen Build: der ursprüngliche Mount bleibt vor der
Aufbewahrungsbereinigung geschützt. Bestehende Browser-Tabs behalten den Zugriff
auf ihre inhaltsgehashten Assets, wenn ein neuerer Build veröffentlicht wird.

`--keep-source` behält die Build-Klone nach Erfolg bei. `--skip-gates`
protokolliert die Gates als nicht ausgeführt; es erzeugt kein verifiziertes
Release, das für einen Stack geeignet ist, der diese Gates erfordert.

Um die bestehenden Prüfungen des Workspaces als Release-Gates auszuführen,
deklarieren Sie deren Skriptnamen in der `package.json` des Workspaces. Setzen
Sie beispielsweise
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`,
wenn beide Skripte existieren. Jedes Skript läuft der Reihe nach über
`pnpm run` mit einer Frist pro Gate (`1..1440` ganze Minuten; nicht aufgeführte
Gates verwenden standardmäßig `120` Minuten, und jedes `GateOutcome`
protokolliert `timeoutMs`). Unbekannte Gate-Namen oder Timeouts außerhalb des
zulässigen Bereichs lassen sowohl Vorschau als auch Build fehlschlagen, und der
Builder verifiziert vor jedem Gate erneut die in Git gepinnte Gate-Richtlinie und
die Skriptkörper. Ein fehlgeschlagenes oder unterbrochenes Skript belässt jedes
nachfolgende Gate mit der Markierung `not-run`. Verwenden Sie pro Workspace eine
einzige Gate-Definition. Ein Projekt, das sowohl diese Liste (oder
`gateTimeoutMinutes`) als auch `scripts/gates.mjs` bereitstellt, besteht die
Validierung nicht.

Lesen Sie vor dem Deployment die Gate-Ergebnisse und die Artefaktliste. Das
Manifest beschreibt, was gebaut wurde; der Audit-Trail des Daemons beschreibt,
welches Release ein Stack übernommen hat.

## Verstehen, was gebaut wurde und was läuft {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build,
der auf mehreren Stacks bereitgestellt werden kann; durch das Erstellen oder
Herunterladen werden keine Anwendungen gestartet. Halten Sie diese
Beobachtungen getrennt:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Quell-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozesszustand, Anwendungsanzahl und Erreichbarkeit der Nodes |
| Letztes protokolliertes Deployment | Der neueste `stack.start`-Audit-Eintrag für diesen Stack |
| Attestierung | Was Probes gemessen haben, auf welchem Stack und zu welchem Zeitpunkt |
| Git-Veröffentlichungs-Snapshot | Das zum Build-Zeitpunkt protokollierte Ergebnis der Quellveröffentlichung; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**.
**Deployment-Status** listet die Stacks, deren Platzierung, die Anzahl
laufender/konfigurierter Anwendungen sowie das letzte protokollierte Deployment
auf. Dieselbe Ansicht erscheint in den Release- und Stack-Details. Stack- und
Release-Links verbinden diese Ansichten. Die Artefaktliste zählt den
Speicherplatz auf dem Controller innerhalb des ausgewählten Projektfilters. Sie
gibt nicht die Anzahl aktiver Deployments an. **Hohe Host-Auslastung**
protokolliert, wenn der Fünf-Minuten-Load-Average eines Build-Hosts beim
Abschluss der Prüfungen über der Anzahl seiner CPU-Kerne lag; Gate-Ergebnisse
bleiben davon getrennt.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6`
zwei konfigurierte Stacks, bei denen nur der Remote-Stack läuft. Ein historisches
Release neben `test` beweist nicht, dass diese Prozesse nach späteren Updates
noch diesen Build verwenden. Aktualisierte Owner melden verifizierte Startbelege:
Die Release-ID, der ursprüngliche Manifest-SHA-256, der Artefakt-SHA-256, die
Launch-ID und der Verifizierungszeitpunkt werden mit jeder Prozessbeobachtung
mitgeführt. Die Console zeigt **Launch-Release verifiziert** nur dann an, wenn
jede beobachtete laufende Anwendung vollständige, konsistente Startnachweise
besitzt. Fehlende Peers, Legacy-Owner, widersprüchliche Manifeste und gemischte
Releases bleiben explizit sichtbar. Ein Beleg identifiziert das beim Start
zugelassene Artefakt; er prüft nicht fortlaufend bereits in den Arbeitsspeicher
geladenen Code. Leiten Sie die Startidentität niemals aus dem letzten
Audit-Eintrag, einem Verzeichnisnamen oder einem Build-Cache-Marker ab. Ein
nicht erreichbarer Node oder eine fehlgeschlagene Inventaranfrage bleibt
unbekannt, nicht gestoppt oder leer. Startbelege vertrauen dem Node, seinem
Prozess-Owner und dem lokalen Dateisystem; sie sind keine signierten
Remote-Attestierungen gegen einen kompromittierten Host oder einen anderen
Prozess mit denselben Rechten des Betriebssystembenutzers.

Der Owner meldet außerdem unabhängig von der `launchId` seines Belegs die
aktuelle `generation` der Anwendung. Der gemeinsame Reader verlangt, dass diese
übereinstimmen, wenn der Owner eine Generation liefert. Dies deckt
Thread-Worker, Prozess-Pools und reine Worker-Anwendungen ab, die keine einzelne
Haupt-PID haben; `pid: null` bedeutet nicht, dass eine solche Anwendung gestoppt
wurde. Ein Ersetzen von Kindprozessen macht den aktuellen Beleg ungültig. Bei
installierten Anwendungen wiederholt der automatische Austausch vor dem Starten
die ursprüngliche Verifizierung der ausführbaren Datei und der Loader-Umgebung.
Sobald sich die Zugehörigkeit stabilisiert hat, prüft der Owner das installierte
Release erneut und bestätigt ausschließlich die exakten, aktiven
Supervisor-Kindprozesse und Pool-Worker, die während dieser gesamten Prüfung
beobachtet wurden. Eine geänderte Datei, eine fehlgeschlagene Zulassung, ein
fehlender Worker oder ein gleichzeitiger Stopp belässt den Grund explizit auf
**nicht gemeldet**. Normales Worker-Recycling kann daher wieder einen
verifizierten Beleg erhalten, ohne die gesamte Anwendung neu zu starten. Eine
teilweise abgeschlossene Größenänderung kann die tatsächlichen Mitglieder
bestätigen; Bereitschaft und die angeforderte Worker-Anzahl bleiben getrennte
Beobachtungen.

Eine veraltete oder fehlerhafte Generation lässt sich nicht durch eine positive
PID retten. Ältere Owner ohne Generation behalten ihre PID-basierte Auslesung
bei; Anwendungen ohne Haupt-PID bleiben **nicht gemeldet**, bis ein
aktualisierter Owner ihren Start beobachten kann. Ein Backend-Update allein kann
diesen fehlenden Nachweis nicht erfinden. Bei verteilten Stacks trägt jede
physische Replik ihre eigene Generation und ihren eigenen Beleg; eine
aggregierte Zeile ersetzt niemals eine nicht verfügbare Replik.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Dieser schreibgeschützte Befehl verwendet dasselbe Modell wie die Console.
Exit-Code `0` bedeutet, dass die verfügbaren Beobachtungen den Bericht
auflösen; `2` bedeutet unvollständige Nachweise, einschließlich eines nicht
gemeldeten aktuellen Releases oder einer nicht verfügbaren Historie bzw. eines
nicht verfügbaren Inventars; `1` bedeutet einen Befehlsfehler. JSON trennt
`inventory`, `history` und `runningRelease` pro Stack. Die älteren
JSON-Ausgaben von `list` und `show` behalten `deployedOn` aus
Kompatibilitätsgründen bei und kennzeichnen dessen Bedeutung mit
`deploymentEvidence: "audit-history"`.

Wenn Startnachweise fehlen oder sich eine Installation möglicherweise geändert
hat, verwenden Sie **Installierte Dateien prüfen** in der Zeile
„Deployment-Status“ des Stacks oder `--inspect-installed` in der CLI. Dies ist
ein expliziter, schreibgeschützter Vorgang, der auch Viewern zur Verfügung steht;
er läuft niemals während des Status-Pollings und startet niemals Anwendungen
neu. Der Node bindet seinen Lesevorgang an frische Owner-Beobachtungen des
Prozesses, der Startzeit und des Einstiegspunkts und hasht anschließend die
vorgehaltenen Archive sowie das aktuelle Bootstrap. Der Controller gleicht den
SHA-256-Hash des Archivs **und die Byte-Anzahl** mit jedem passenden
Projektmanifest ab.

Das Ergebnis trennt ein vorgehaltenes Basis-Release von installierten
Änderungen. Ein geändertes Bootstrap oder ein anderer gemeldeter Framework-Build
gilt als **geändert**. Wiederverwendete Artefakte können zu mehreren Releases
passen: Alle Kandidaten bleiben als mehrdeutig sichtbar. Ein übereinstimmendes
Bootstrap ist nur eine Teilprüfung der Installation; andere Dateien und
geladener Arbeitsspeicher sind damit nicht nachgewiesen. Beobachtungen auf dem
Datenträger erzeugen niemals Startbelege. Fehlende Archive, nicht unterstützte
Node-Backends, nicht verfügbare Build-Stempel, Katalogfehler und Änderungen
während der Prüfung bleiben explizit sichtbar, statt zu einem falschen Treffer
zu werden. JSON fügt eine separate `installed`-Sammlung hinzu, ohne
`runningRelease` zu verändern; Änderungen, Mehrdeutigkeiten oder eine
unvollständige Prüfung enden ebenfalls mit Exit-Code `2`.

Die Prüfung ist begrenzt: ein Scan pro Node, maximal 32 Anwendungs-Handles,
acht Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiveingabe pro
Node. Archiv-Unterprozesse haben ein Zeitlimit von zehn Sekunden und eine
begrenzte Ausgabe; die Datenträgerarbeit des Nodes hat ein Zeitlimit von
45 Sekunden. Ein Stack prüft maximal 16 Nodes mit vier gleichzeitigen Anfragen
und meldet alle Nodes, die wegen des Zeitbudgets ausgeschlossen wurden. Größere
Installationen oder fehlende Quellen erfordern eine separate
Integritätsuntersuchung. Vom Viewer werden weder Dateipfade noch
Umgebungsvariablen oder Archivinhalte akzeptiert.

Das neutrale Label **Verlauf: test** kennzeichnet ein protokolliertes Deployment.
**Git: Veröffentlichung protokolliert** bedeutet, dass das Manifest ein
positives Ergebnis der Quellveröffentlichung festgehalten hat. **Git:
unveröffentlichte Quelle** bedeutet, dass ein negatives Ergebnis protokolliert
wurde, einschließlich einer explizit lokalen Quelle. **Git: nicht verifiziert**
bedeutet, dass der Builder die Veröffentlichung nicht feststellen konnte. Diese
Labels beschreiben Quellnachweise, nicht die Ausführung auf localhost, den
Upload-Status im Artifact-Store oder die aktuelle Verfügbarkeit eines
Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origin ab.
Zwischengespeicherte Remote-Refs allein können keine Veröffentlichung belegen.
Ältere Manifeste behalten die schwächere Remote-Tracking-Beobachtung ihres
Builders bei; ein Upgrade der Console stärkt oder überschreibt diese Belege
nicht. Führen Sie einen neuen Build aus, um die neue Beobachtung zu erhalten.
Die bestehende Stack-Policy `requireOnRemote` wertet weiterhin das
protokollierte Ergebnis aus, sodass ein Upgrade fixierte Releases oder Rollbacks
nicht stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace bei. Der
Deployment-Status verknüpft diesen Namespace mit dem kanonischen Projekt/Stack
und wählt den neuesten Eintrag. Widersprüchliche Einträge oder ungültige
Zeitstempel bleiben explizite Unsicherheit; es ist keine zusätzliche
Projektregistrierung erforderlich.

Der Browser-sichere Einstiegspunkt `@omnitron-dev/omnitron/release-reading`
exportiert `readReleaseDeploymentState`, `stackDeploymentHistory` und
`readSourcePublication` für andere Clients. Er setzt die bestehenden Stack- und
Audit-APIs zusammen, ohne etwas zu provisionieren, zu starten, zu stoppen oder
bereitzustellen.

## Identität von Abhängigkeiten {#dependency-identity}

Führen Sie für die lokale SDK-Entwicklung `omnitron sdk init` aus, um den verwalteten pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides werden im Entwicklungsprofil vom Consumer-Workspace aus aufgelöst, einschließlich transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte Pakete oder `omnitron sdk vendored` für committete Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides.
Es fragt pnpm nach den effektiven Overrides, validiert den Paketnamen jedes
Archivs und protokolliert dessen Version sowie den SHA-256 in `BUNDLE.json`.
Das Zielsystem installiert genau diese Bytes. Ein fehlendes Archiv oder ein
Archiv außerhalb seines Quell-Workspace lässt den Build fehlschlagen, statt
stillschweigend das veröffentlichte Paket auszuwählen. Die Kopie wird vor
Fertigstellung des Bundles erneut verifiziert; eine Änderung eines Archivs
während des Packens lässt den Build fehlschlagen. Archivinhalte,
Auflösungskonfiguration und Lockfiles fließen ebenfalls in den
Anwendungs-Build-Cache ein, einschließlich Ersetzungen mit identischer Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden denselben Override
wie transitive Consumer. Registry-Versions-Overrides bleiben ebenfalls erhalten.
Plattformspezifische Binärdateien werden auf dem Zielsystem installiert; ein
macOS-`node_modules`-Verzeichnisbaum wird niemals auf Linux kopiert.
Aktualisieren Sie nach der Veröffentlichung einer Abhängigkeit auf npm deren
Version und das Lockfile, entfernen Sie den lokalen Archiv-Override und
verifizieren Sie vor dem Deployment eine saubere Installation.

### Eine Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie bei einem koordinierten Xec- oder Kysera-Release jede exakte
Version mit dem gespeicherten SHA-512 des Publishers. Ein akzeptierter Upload,
ein Distribution-Tag und ein herunterladbarer Tarball können zu
unterschiedlichen Zeiten sichtbar werden. Laden Sie anhand des Paketnamens und
der exakten Version aus einem frischen Cache herunter, um denselben Index wie
bei einer Installation zu verwenden. Wenn dieser Lesevorgang nach der Annahme
des Uploads durch npm `ETARGET` zurückgibt, behalten Sie den ursprünglichen
Beleg und wiederholen Sie den Lesevorgang, sobald sich der Registry-Index
aktualisiert.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Vergleichen Sie den SHA-512 der heruntergeladenen Bytes sowohl mit der
Registry-Integrität als auch mit dem Vorbereitungsbeleg (Omnitron 0.4.46
fixiert Xec `0.13.11` und Kysera `0.10.8`). Sobald der gesamte Batch
übereinstimmt, aktualisieren Sie die Manifeste und das Lockfile gemeinsam.
Beschränken Sie jede Ausnahme für das Mindestalter eines Releases auf eine
exakte, verifizierte Paketversion. Führen Sie zwei Builds aus getrennten,
sauberen Checkouts mit derselben Node-Programmdatei, derselben pnpm-Version und
demselben Ziel durch. Vergleichen Sie die Runtime, die Anwendungsarchive und
die statischen Assets und testen Sie anschließend die Zulassung der entstandenen
Archive gegen die Ziel-Runtime. Live-Release-Registrierungen verweisen
weiterhin auf ihre ursprünglichen Digests.

### Eine Remote-Übertragung verfolgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie
`omnitron --json stack progress <project> [stack]` aus. Jeder Remote-Stack-Start
weist der Provisionierung und Auslieferung über seine Nodes hinweg eine
Operations-ID zu. Klappen Sie **Transferdetails** auf, um diese ID, den
Zeitstempel oder das ausgewählte Release zu kopieren. Zwei Stacks, die sich
einen Host und einen Anwendungsnamen teilen, erhalten getrennte Beobachtungen.
Der neueste Bericht für jeden Stack, jeden Node und jede Anwendung wird im
Speicher des Controllers vorgehalten. Ein älterer Controller liefert
möglicherweise Berichte ohne Workspace-Identität. Die Console hält diese hinter
einem expliziten Bedienelement zurück. Verwenden Sie **Audit** für
protokollierte Starts und **Releases** für Nachweise darüber, welches Artefakt
ein Prozess geladen hat.

## Verlinkte Source-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können sich ein benachbartes Omnitron-Checkout teilen.
Der Release-Builder reproduziert dieses relative Layout mit sauberen Klonen
fixierter Commits. Anwendungs-Tooling kann dieselbe Validierung über den reinen
Node-Einstiegspunkt `@omnitron-dev/omnitron/source-layout` nutzen:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planer lehnt mehrere externe Quell-Roots, Nicht-Workspace-Ziele und Layouts
ab, die aus dem isolierten Build-Verzeichnis ausbrechen. Tooling muss außerdem
prüfen, ob die installierten Links und Paketmanifeste existieren.
Veröffentlichte Abhängigkeiten benötigen kein benachbartes Checkout-Layout.
Ersetzen Sie diese Validierung nicht durch eine zulässige Anzahl an Links: Das
Hinzufügen eines Framework-Moduls ändert nichts daran, ob ein Layout
reproduzierbar ist.

Bei der Verifizierung eines gepatchten Vorgänger-Lockfiles während eines ersten
Scoped-Registry-Übergangs exportiert `@omnitron-dev/omnitron/source-layout`
außerdem `previousPrismLayout(lockfile, selector, digest)` (dies erfordert einen
exakten Selektor `'@omnitron-dev/prism@<semver>'` und einen 64-stelligen
Hex-SHA-256-Digest, der zu `patchedDependencies` des Lockfiles und dem
`patch_hash` jedes Prism-Snapshots passt). `readReleaseGraph` und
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

## Das bereitgestellte System verifizieren {#verify-the-deployed-system}

Eine Attestierung protokolliert, was Probes über ein Release auf einem benannten Stack gemessen haben.
Ein erfolgreicher Build allein beweist noch nicht, dass die bereitgestellte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die eigenen Probes des Releases auf dem Node des Stacks bereit und führt sie
unter dessen Deployment-Lease aus. Das Projekt liefert seine eigene Probe-Implementierung.
Der Daemon protokolliert die Ergebnisse sowie die Herkunft der Probe-Quellen.

Um stattdessen ein bereits erfasstes Ergebnis zu übermitteln:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie genau einen Eingabemodus: `--on-node` oder `--from`. Der Daemon prüft die
Aktualität der Attestierung anhand der Deployment-Historie. Ein protokolliertes Probe-Fehlschlagen bleibt ein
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
wenn ein Store als beschädigt erkannt wurde; dies ist ein expliziter Reparaturvorgang.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einzelner S3-Bucket kann Builder auf verschiedenen Rechnern bedienen. Verwenden Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Bei einem an Loopback gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit seinem lokalen Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zu demselben Bucket hinzu. Omnitron verwendet Xec, um für jede Übertragung einen privaten Weiterleitungs-Socket zu öffnen. Die CLI, Build-Jobs und die Console nutzen dieselbe Konfiguration.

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

Das SSH-Dienstkonto benötigt lediglich lokale Weiterleitung an die deklarierte numerische Loopback-Adresse und den Port. Beschränken Sie seinen Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent-Forwarding, PTYs und Remote-Forwarding deaktiviert. Ein verschlüsselter privater Schlüssel kann einen Vault-Eintrag in `ssh.passphrase` benennen. Verifizieren Sie vor dem Aktivieren der Route den SSH-Server-Fingerprint über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Beschränken Sie Schreibberechtigte auf die Objekte ihres jeweiligen Projekts und gewähren Sie Leseberechtigten nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Build a release**, um das konfigurierte Ziel anzuzeigen. Diese Prüfung liest die Konfiguration aus. Bestätigen Sie die tatsächliche Zustellung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host per Pull abrufen und die Index-SHA-256-Prüfsumme vergleichen. Eine geschlossene SSH-Route bricht die Übertragung ab. Durch Wiederholen des Vorgangs wird der S3-Index geprüft. Loopback-Endpunkte auf verschiedenen Rechnern adressieren getrennte Dienste, sofern keine Route konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Format-2-Indizes in einen gemeinsam genutzten Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store unabhängige Schreib-Zugangsdaten für das Präfix jedes Projekts und schreibgeschützte Zugangsdaten für dessen Consumer aus. Gewähren Sie Schreibberechtigten bedingtes PUT und GET auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein Produktivprofil zuweisen. Ein Lese-Client darf nicht schreiben können, ein Builder darf nicht in das Präfix eines anderen Projekts schreiben können, und ein anonymes GET auf einen bekannten Index muss fehlschlagen. Vergleichen Sie den tatsächlichen Index-Digest und die Archiv-Bytes nach einem Pull auf jedem beteiligten Host sowie nach einer unterbrochenen Übertragung.

Ein reines Weiterleitungskonto in OpenSSH kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie für dieses Konto Unix-Socket- und Reverse-Forwarding, Agent-Forwarding, X11 sowie die PTY-Zuweisung. Stellen Sie pro Node einen eigenen Schlüssel aus und machen Sie die autorisierten öffentlichen Schlüssel für das Konto lesbar. Überprüfen Sie die effektive `sshd -T -C`-Richtlinie und testen Sie sowohl ein erlaubtes als auch ein abgelehntes Ziel. Bewahren Sie SSH-Zugangsdaten und S3-Zugangsdaten in den jeweiligen Node-Vaults auf.

Prüfen Sie sowohl den Sicherheits-Support des S3-Servers als auch dessen Kompatibilität mit bedingten Schreibvorgängen. Das archivierte MinIO-Community-Image vom September 2025 akzeptiert unter den im Herstellerhinweis dokumentierten Bedingungen gefälschte Schreibvorgänge mit unsigniertem Trailer. Ein isolierter Bucket und ein privates Netzwerk verifizieren keine Request-Signatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` meldet prune, was entfernt werden würde. Über RPC (`OmnitronRelease.prune`)
und in der Console unter **Releases → Prune** erfordert das Löschen den 64-stelligen Hex-`review`-Digest,
der von der Vorschau zurückgegeben wird (das veraltete `apply: true` wird abgelehnt), und unterstützt
eine Eingrenzung pro Projekt. Angewendetes Pruning schützt Releases, die in den neuesten
Deployment-Datensätzen und aktiven Stack-Auswahlen (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` sowie Worker-
oder Consumer-Nachweisen) genannt sind. Ist diese Historie nicht verfügbar
oder hat ein protokolliertes Release keine Identität, verweigert das reguläre angewendete Pruning die Ausführung. Dieser
Schutz attestiert nicht die aktuelle Prozessidentität; bewahren Sie Wiederherstellungsartefakte
explizit auf und untersuchen Sie Out-of-Band-Deployments vor dem Löschen.

Das Aufbewahren eines Artefakts ist nur ein Teil der Wiederherstellung. Eine frühere Anwendung
muss weiterhin mit dem aktuellen Schema kompatibel sein. Siehe
[Produktionsreife](../deployment/production-readiness.md).

## Integration von Projekt-Tools {#project-tool-integration}

Anwendungsspezifische Probes und Account-Tools gehören in das Anwendungs-Repository.
Omnitron stellt den Node-Transport, die Deployment-Koordination und
Container-Adressen bereit.

Die Container-Umgebung verwendet `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` und `<PROJECT>_GATEWAY_CONTAINER`. Der Namespace
stammt vom registrierten Projektnamen in Großbuchstaben, wobei Satzzeichen durch
Unterstriche ersetzt werden. Die Werte verwenden das tatsächliche Container-Präfix des Stacks. Ein Projekt
namens `sample` erhält daher `SAMPLE_PG_CONTAINER`, selbst wenn seine
Container ein benutzerdefiniertes Präfix verwenden.

Dieser Vertrag ermöglicht es einer privaten Anwendung, als Integrationstest-Umgebung zu dienen,
ohne ihre Identität zum Bestandteil des Frameworks zu machen.

Operator-seitige TypeScript-Tools können `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und
`StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations` importieren.
Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus Browser-Bundles heraus und überlassen Sie es dem
Daemon, Transport-Zugangsdaten in seinem Vault aufzubewahren. Die regulären CLI- und Console-Pipelines
bleiben die Schnittstelle zum Ausführen und Verfolgen von Deployments.

### Eine Deployment-Quittung verifizieren {#deployment-target}

Eine Pipeline kann erfolgreich abschließen, nachdem sie einen Build bereitgestellt hat. Um festzustellen, ob sie
auch die vorgesehene Anwendung aktiviert hat, prüfen Sie das gespeicherte Ziel und die
Ausführungsquittung getrennt voneinander. Die Hilfsfunktionen in
`@omnitron-dev/omnitron/deployment-target` beantworten drei Fragen.

| Frage | Prüfung |
| --- | --- |
| Ist dies die vorgesehene Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem einzelnen bedingungslosen Xec-Schritt ohne Wiederholungsversuche oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss zum Schritt passen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Run- und Pipeline-IDs, die erwartete Definitionsrevision, das Ziel und den optionalen Review-Digest. Ein parametrisierter Run qualifiziert sich nicht. |
| Wurde eine Aktivierung gemeldet? | `deploymentConfirmed` erfordert den Erfolg des Runs und des einzelnen Xec-Schritts, den Exit-Code null sowie eine abschließende JSON-Zeile, die ausschließlich `status: "confirmed"` und das passende `deployment` enthält. |

Verwenden Sie `checkedDeploymentCatalog` für die ersten beiden Ergebnisse der bereichsbezogenen Erkennung.
Es lehnt nicht zugehörige Zeilen von älteren Controllern ab, die den Bereich ignorieren.
Eine gespeicherte Route gewährt keine Berechtigung. Für den aktuellen Prozesszustand folgen Sie
[dem laufenden Release](#understand-what-is-built-and-what-is-running).

## Befehlsreferenz {#command-reference}

| Befehl | Zweck |
| --- | --- |
| `omnitron release build <project>` | Fixierte Projekt- und Runtime-Commits bauen |
| `omnitron release list` | Controller-Artefakte und protokollierte Deployment-Historie auflisten |
| `omnitron release status <project>` | Stack-Platzierung, Prozesszustand und separate Deployment-Historie prüfen |
| `omnitron release show <id>` | Commits, Gates und Artefakte inspizieren |
| `omnitron release attest <id>` | Probe-Ergebnisse für einen Stack protokollieren |
| `omnitron release push <id>` | In den konfigurierten Artifact-Store hochladen |
| `omnitron release pull <id>` | Ein gespeichertes Release abrufen und verifizieren |
| `omnitron release prune` | Vorschau anzeigen oder Aufbewahrung anwenden |

Verwenden Sie `--help` bei einem Befehl, um alle verfügbaren Optionen anzuzeigen.

## Vorbereitung ohne Beeinträchtigung des laufenden Releases {#prepare-without-damaging-the-running-release}

Die Remote-Anwendungsinstallation verwendet ein separates Verzeichnis, das durch Paketversion und Artefakt-Digest identifiziert wird. Eine erneute Installation einer Paketversion leert das aktuell laufende Verzeichnis nicht. Bei einer fehlgeschlagenen Übertragung, Archivvalidierung oder Zielprüfung bleiben vorhandene Anwendungsdateien unverändert erhalten. Geprüfte Releases installieren Pakete niemals bei Eintreffen. Der explizite Legacy-Pfad für Entwicklungs-Bundles verfügt über eigene Installations- und Engine-Prüfungen; er dient nicht als Fallback für ein abgelehntes geprüftes Release.

Der Installationsbeleg dokumentiert das unveränderte Anwendungs-SDK und die Nutzdaten, die Producer- und Consumer-Identitäten, das exakte Ausführungsziel sowie die Bindung an den physischen Owner. Die Wiederverwendung des Belegs eines anderen Owners wird selbst dann abgelehnt, wenn die SDK-Bytes übereinstimmen. Bei der Vorbereitung wird kein Anwendungsmodul ausgewertet. Ein installierter Eintrag muss seine Belegprüfung bestehen, bevor eine Bootstrap-Introspektion oder Skriptausführung erfolgt; ein fehlender oder geänderter Beleg kann ihn nicht stillschweigend in eine Entwicklungs-App umwandeln.

Auf jedem Node müssen alle ausgewählten Artefakte erfolgreich installiert und migriert werden, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird auf diesem Node kein Kandidat aktiviert. Frühere erfolgreiche Migrationen können jedoch bereits festgeschrieben worden sein: Dies ist keine Transaktion über Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schemaänderungen und verifizierte Datenbank-Backups.

Die Veröffentlichung bewahrt Definitionen von Anwendungen außerhalb des ausgewählten Deployments, aktualisiert die Release-Pfade des expliziten Host-Upgrade-Vertrags unter Beibehaltung seiner Hooks und schreibt private Boot-Dateien über eine atomare Dateiersetzung. Ein privater Registrierungs-Snapshot auf dem Node unterstützt die Wiederherstellung der vorherigen Konfiguration nach einem Veröffentlichungs- oder Registrierungsfehler. Eine Veröffentlichung mehrerer Dateien kann unterbrochen werden; der Host-Upgrade-Preflight lehnt eine inkonsistente Konfiguration ab. Die Wiederherstellung der Konfiguration beweist für sich genommen noch nicht, dass laufende Prozesse zurückgesetzt wurden; prüfen Sie den Zustand der Anwendung und das Ergebnis des Deployments.

### Vorauslaufend zum laufenden Checkout bauen {#published-source}

Angenommen, ein sauberer registrierter Checkout soll auf Revision A bleiben, während sein veröffentlichter Branch bereits für Revision B bereit ist. Hinterlegen Sie für einen einzelnen `xec update stack-auto`-Vorgang ein `publishedSource`-Objekt unter `builder` in einer separaten privaten Policy. Es erwartet genau drei Felder.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständiger SHA von A. Der ausgecheckte Branch, seine lokale Branch-Referenz und HEAD müssen übereinstimmen. |
| `commit` | Vollständiger SHA von B, einem anderen Commit, der von A abstammt. Die lokale Remote-Tracking-Referenz und der vom Remote gemeldete Branch müssen beide auf B zeigen. |
| `remoteSha256` | SHA-256 in Kleinbuchstaben der genehmigten Fetch-URL ohne abschließenden Zeilenumbruch. Das Remote muss genau eine Fetch-URL und eine identische Push-URL haben. |

Der Issuer erstellt einen sauberen Snapshot aus der verifizierten Tracking-Referenz und lässt den registrierten Checkout samt seiner Abhängigkeiten unverändert. Eine Änderung an einer der beiden Revisionen oder am Remote vor dem Versand blockiert das Update. Behalten Sie dieselbe Policy für Prüfung, Vorbereitung, Aktivierung und Abgleich nach einer verlorenen Antwort bei. Eine spätere Branch-Änderung gibt keine Auskunft darüber, ob ein versandter Vorgang ausgeführt wurde. Prüfen Sie seinen Beleg, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen Branch zu folgen. Prüfen Sie bei einem Backend-Handoff separat alle [historischen Mount-Belege](./backend-handoff.md#historical-mounts).

### Selektive Tests, Issuer-Builds und Offline-Bundles {#selective-tests-and-issuer-builds}

- **Vorschau und Ausführung selektiver Tests:** Zeigen Sie vor dem Start eines Builds eine Vorschau an, welche Test-Gates bei einer festgeschriebenen Revision ausgeführt würden:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (die Übergabe des zurückgegebenen `--test-scope <digest>` bindet den Build an genau diese Auswahl; beachten Sie, dass flache Klone ohne `--test-base`-Historie keine betroffene Teilmenge nachweisen können). Projekte, die selektive Gates implementieren, stellen
  `scripts/gates.mjs --only=...` bereit. Stacks, die Producer-Artefakte importieren, können zudem
  `release.requiredProducerGates` in `StackReleaseRequirements` erzwingen.
- **Issuer-Builds und Offline-Registry-Bundles:** Delegieren Sie die Release-Erstellung mit
  `omnitron release build ... --issuer <node-id> --run-id <uuid>` an einen registrierten Issuer-Node
  (oder prüfen Sie den Build-Plan mit `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Für Linux-x64-Issuer-Builds ohne Live-Zugriff auf die Registry übergeben Sie einen verifizierten
  Offline-Mirror über `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Prüfung von Offline-Web-Subtrees und nativem `sourceStamp`:**
  `inspectReleaseArtifact` verifiziert sowohl `subtree: { directory, manifestSha256, artifactSha256 }`
  für statische Web-Builds als auch `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) für native Artefakte.
- **Übernahme eines eingebetteten SDKs (Vendoring) und Rollback-Vorbereitung:** Betten Sie eine saubere Omnitron-Revision
  mit `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` ein
  und übernehmen Sie sie über `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Bevor Sie einen Consumer-Stack auf ein neues Registry-SDK-Release umstellen, bereiten Sie dessen
  Rollback-Snapshot mit `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` vor.

### Unveränderliche Pools für statische Assets {#immutable-static-asset-pools}

Um `ChunkLoadError` zu vermeiden, wenn Benutzer Tabs über Frontend-Deployments hinweg geöffnet lassen, behalten Sie frühere gehashte Assets im unveränderlichen Asset-Pool des Hosts unter
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Jede Anfrage deklariert den `(project, stack, app)`-Owner sowie ein SHA-256-Manifest des gesamten Verzeichnisses. Die Veröffentlichung lehnt URL-Kollisionen mit abweichenden Bytes ab, schreibt ein dauerhaftes ausstehendes Manifest zur Absturzwiederherstellung und liefert für nicht vorhandene Assets echte `404`-Antworten mit `Cache-Control: no-store` aus (niemals ein SPA-HTML-Fallback). Serverseitige Deployment-Skripte können `RemoteDeployer.carryPreviousBuildForward`
(auf den Owner bezogen), `immutableAssetsRoot(owner)`, `publishLocalAssets` und
`verifyLocalAssets` (`LocalAssetProof`) aus
`@omnitron-dev/omnitron/operations` verwenden.

### Gateway bereitlegen, während die alte Website Traffic bedient {#prepare-gateway}

Fordern Sie bei einem direkten Gateway das Staging während der **ersten** Bereitstellung der Dateien an.
Halten Sie ausgehend von einem gebauten Controller-Checkout mit einer geprüften Anwendungs-Policy
bei der Vorbereitung an, um das Ergebnis vor dem Umschalten zu inspizieren.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidatenbaum, während die ursprüngliche Website live bleibt.
Eine bestehende Vorbereitung behält ihre ursprünglichen Eingaben. Bei der Aktivierung prüft der
`preserve`-Übergang die laufende Infrastruktur sowie den geprüften
Quell- und Zielbaum. Eine Rückkehr prüft zusätzlich die ausgewählte Generation.

Wenn das Release ein vorhandenes OpenResty-Modul ändert, müssen beide Peers
`--stage-gateway-lua` unterstützen. Geben Sie es bei der ersten Vorbereitung zusammen mit `--stage-direct-gateway`
an. Im gemounteten Verzeichnisbaum darf sich nur eine reguläre Datei `lua/<name>.lua` mit Modus `0644`
ändern. Das Verzeichnis muss im selben Gateway-Container weiterhin schreibgeschützt gemountet bleiben.

Während des beibehaltenen Stopps verifiziert der Empfänger die gemounteten Bytes, testet die
Konfiguration und erlaubt nach der Validierung genau ein Neuladen. Dabei muss er stabile
Ersatz-Worker unter demselben Master beobachten. Das Wartungs-Fencing des Gateways nutzt
Redis-Lua-Compare-and-Set auf Deploy- und Notice-Keys, und sowohl Host-Upgrades als auch
Anwendungs-Rollouts verifizieren `/` und `/api/main/health` (wobei JSON
`status: "online"` erforderlich ist und ein SPA-HTML-Fallback abgelehnt wird) unter einer Gateway-Generation
und einem Probe-Token. Der Versand von Anwendungs-Rollouts verwendet
`OmnitronProject.dispatchReviewedRelease` (wodurch einmal verwendbare Controller-Versuchszähler
gebunden werden, sodass ein unterbrochener Versand sicher einmal fortgesetzt werden kann, 3 frische
gesunde Beobachtungen im Abstand von mindestens 5 Sekunden erforderlich sind und `builder.sdk` sowie
Worker-Pool-Handles verifiziert werden); unbeaufsichtigte Linux-Deployments können auch über
`pnpm exec xec update deploy <policy>` gesteuert werden. Wenn eine Antwort fehlt oder Worker
abdriften, behalten Sie beide Builds, den Stopp-Datensatz und das Empfänger-Journal bei. Gleichen Sie
den Vorgang vor einer weiteren Aktion ab. Wiederholen Sie das Neuladen nicht.

Wird ein direkter Gateway-Upload vor der Veröffentlichung abgelehnt, beendet sich die empfangende CLI
mit `GATEWAY_UPLOAD_REFUSED` und bewahrt das Empfänger-Journal, ohne
den Live-Selektor oder laufende Anwendungen zu verändern. Sowohl der Controller als auch die empfangende
CLI können einen einzelnen, rein statischen Wiederholungsversuch prüfen:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Lassen Sie `--stage-direct-gateway` und `--stage-gateway-lua` bei Prüfung und Wiederholungsversuch weg; Xec
stellt die ursprünglichen Staging-Eingaben aus dem Vorbereitungs-Journal wieder her. Die Prüfung verifiziert
die ursprüngliche Anfrage, beide installierten Anwendungsbäume auf dem Empfänger, den Live-Selektor
und den Ablehnungsnachweis (Protokoll 1 prüft den einzelnen unberührten abgelehnten
Upload hinsichtlich passender Archivgröße und SHA-256; Protokoll 2 verifiziert das typisierte Ablehnungssiegel).
Der Wiederholungsversuch legt nur den statischen Baum bereit, ohne Anwendungen neu zu installieren,
den Selektor umzuschalten oder das Gateway neu zu laden.

Für einen lokalen Arbeitsbaum-Stack mit beibehaltenen Containern finden Sie unter
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) Hinweise zum Prüfen und
Testieren einer lokalen `lua/*.lua`-Änderung gegen Git-Commits und live gemountete Dateien.
Nach einem Kaltstart auf einem deaktivierten lokalen Stack ohne aktiven Infrastruktur-Monitor
prüfen Sie zunächst die beibehaltenen Container mit
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (was
`coldGateway: true` markiert und ein explizites `--review <digest>` zur Erfassung von
`retainedGatewaySha256` erfordert), und führen anschließend
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` aus.
Die Bestätigung des kalten Gateways belässt Anwendungen im gestoppten Zustand (`savedStart: null`,
`launch: "separate-review-required"`) und autorisiert weder einen Start noch ein SDK-Update,
ein Backup oder eine Datenbankmigration.

`omnitron fleet publish-assets` hält unveränderliche öffentliche Assets separat vor.
Wählen Sie eine Node-ID oder `--local` und übergeben Sie `--request` mit dem Owner sowie den
festgeschriebenen Quellinventaren. Der Beleg weist hinzugefügte und wiederverwendete Dateien aus.
So bleiben alte gehashte Chunks für Browser über eine Umschaltung hinweg verfügbar.

Das Deployment-Protokoll nutzt versteckte Empfängerbefehle, die unter dem registrierten
Service-Konto mit privaten `0600`-Archivdeskriptoren (`O_CREAT|O_EXCL|O_NOFOLLOW`,
512-MiB-Limit) und Deskriptor-Identitätsprüfungen vor der Veröffentlichung ausgeführt werden:
`omnitron fleet verify-published` verifiziert beide installierten Anwendungsbäume und
den Owner-Nachweis, `omnitron fleet probe-static` prüft das Service-Konto und
das private Lock-Verzeichnis, `omnitron fleet receive-static` streamt und validiert
das Archiv über stdin, `omnitron fleet review-static` inspiziert den Ablehnungsnachweis
schreibgeschützt, `omnitron fleet select-static` prüft oder schaltet den direkten Selektor um,
und `omnitron fleet gateway-operation` führt eine genehmigte Veröffentlichung aus. Führen Sie den
geprüften Deployment-Workflow aus, statt diese Worker manuell aufzurufen. Siehe den
[Leitfaden für Host-Upgrades](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md).

Für additive PostgreSQL-Migrationen, die das Bereitlegen eines kompatiblen Rückkehr-Releases mit demselben SDK
(`xec recovery-handlers`), das Verifizieren historischer Registry-Migrationsprogramme
(`reviewRegistryCliRelease`) und die Koordination eines registrierten
PostgreSQL-Daten-Owners (`xec migrate-release`) erfordern, siehe
[Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

### Den nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das bedienende Inventar mit der Konfiguration, die ein neu gestarteter Daemon von der Festplatte laden würde. Fehlende Anwendungen oder veraltete Release-Pfade lassen den Preflight fehlschlagen, bevor der Daemon gestoppt wird. Die tatsächliche Node-Programmdatei eines geforkten Daemons wird erfasst und für den kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts zu verändern. Systemd-Upgrades bewahren die erfasste Runtime-Bindung der Unit. Anwendungsspezifische Health-Checks müssen nach der Wiederherstellung bestehen.

Neue Nodes ohne Runtime verwenden standardmäßig Node 22.23.4. Bestehende Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die Engine-Kompatibilität der Anwendung und verwenden Sie eine explizit abgegrenzte Runtime- oder Supervisor-Konfiguration, wenn Sie einen Host aktualisieren, auf dem weitere Software läuft.
