---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Aus gepinnten Projekt- und Runtime-Commits bauen, Artefakte verifizieren, auf einem Stack attestieren und einen Wiederherstellungspfad vorhalten."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "c3fba497bf794aaa"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt den Build eines Artefakts von dessen Deployment. Ein Release
erfasst den **Projekt-Commit** und den **Omnitron-Commit**, die für den Build seiner
Anwendungen verwendet wurden. Der Build läuft in sauberen Klonen und speichert seine Gates,
Artefakte und das Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Geben Sie dem Build-Runner einen separaten Lesezugang. Verifizieren Sie vor dem Erstellen eines Releases, dass die gepinnten Versionen verfügbar sind.

Committen Sie exakte Plattform-Versionen in Ihrem pnpm-Katalog und das daraus resultierende
Registry-Lockfile. Mit einem lokalen Framework-Checkout bereitet `omnitron sdk init` einen kleinen
pnpm-Hook für das Consumer-Repository vor. Committen Sie diesen Hook und das aktualisierte Lockfile.
Stoppen Sie Anwendungen aus dem Arbeitsbaum, bevor Sie deren installierte Abhängigkeiten wechseln.
Aus dem Consumer-Workspace heraus:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl baut die ausgewählten Pakete und verifiziert ihre physische Auflösung
über alle Workspace-Importer hinweg. Ein privates Profil unter `.omnitron/dev-sdk` versorgt
normale Installationen, Testbefehle und IDEs mit den lokalen Overrides und dem pnpm-Lock.
Lassen Sie den Befehl laufen, während Sie die Plattform bearbeiten. Er überwacht Quellcode-Änderungen,
wartet auf erfolgreiche Builds und aktualisiert dann betroffene Online-Anwendungen, deren
Watch-Policy im angegebenen lokalen Stack aktiviert ist. Ein Vite-Frontend kann die
gebauten Module der ausgewählten Pakete über seinen normalen HMR-Pfad ausliefern. Lassen Sie `--stack`
weg, um den Anwendungs-Reload selbst zu steuern. Verwenden Sie `--no-watch`, um das Profil
separat zu installieren. Setzen Sie die Überwachung mit `omnitron sdk dev --stack dev` fort. Die gespeicherte Auswahl bleibt erhalten,
aber der Watcher ist ein Vordergrundprozess: Er stoppt, sobald dieser Befehl beendet wird.

Beim Ändern der Auswahl werden zunächst die aktuelle Abhängigkeitsinstallation und die
Build-Ausgaben in `OMNITRON_DEV_CACHE` gesichert. Diese Wiederherstellungskopie ist getrennt von
Datenbank-Backups der Anwendungen: Sie ermöglicht es `sdk recover`, exakt die
vorherigen SDK-Bytes ohne erneuten Build oder erneute Abhängigkeitsauflösung wiederherzustellen. Legen Sie den
Cache auf einem Entwicklungs-Volume mit ausreichend Speicherplatz für die gemeldeten gesicherten Bytes ab.
Ein expliziter einmaliger Rebuild oder ein geprüfter Start behält ebenfalls eine Wiederherstellungskopie bei,
wenn die Auswahl bereits aktiv ist. Ein Turbo-Cache-Treffer kann dennoch Dateien
im Ausgabeverzeichnis ersetzen.

Ab Omnitron 0.4.13 nennt jede SDK-Fortschrittszeile die nächste Phase und
gibt die Dauer der abgeschlossenen Phase zusammen mit der gesamten verstrichenen Zeit an.
Die Inventarisierung misst die ausgewählten Dateien. Die Sicherung kopiert sie und prüft die
Kopien. Die Verifizierung prüft die Originaldateien erneut und speichert den Wiederherstellungsnachweis.
Die gemeldete MiB-Angabe umfasst Abhängigkeiten und generierte Ausgaben.

Dateilesevorgänge, Eingabeprüfungen und unabhängige Kopiervorgänge laufen mit begrenzter Parallelität.
Der Nachweis erfasst Inhalt, Dateimodi und symbolische Links in deterministischer Reihenfolge.
Schlägt das Kopieren fehl, werden alle aktiven Schreibvorgänge beendet, bevor das private Staging-Verzeichnis
entfernt wird. Die Wiederherstellung verweigert fremde
Bearbeitungen oder einen unterbrochenen Schreibvorgang, dessen Urheberschaft nicht festgestellt werden kann. Stoppen Sie Quell-Consumer
vor der Wiederherstellung; ein Timeout ist kein Beweis dafür, dass ein alter Schreibprozess gestoppt wurde.

Bei einem absichtlich gestoppten Arbeitsbaum-Stack bestätigen Sie zunächst, dass beim letzten
Stopp die Infrastruktur beibehalten wurde. Holen Sie ein aktuelles Start-Review für diesen gestoppten
Zustand ein und übergeben Sie dessen Digest dann an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Der Watcher baut das SDK und fordert einen Start für diesen Stopp an. Die ersten
bestätigten Anwendungsgenerationen legen die SDK-Belege fest. Geht die Antwort
verloren, prüfen Sie den gemeldeten Zustand, bevor Sie es erneut versuchen. Anwendungen, die
ihr eigenes HMR verwalten (`watch: false`), werden separat gemeldet. Fügen Sie `--no-watch` für
einen einzelnen geprüften Start hinzu.

`omnitron --json sdk status` meldet den aktiven Ursprung und die Anzahl der verifizierten Imports.
Fügen Sie `--stack dev` hinzu, um bestehende Belege gegen die aktuellen
Generationen des Owners zu prüfen.
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl, der zur Distribution im Projekt-Lockfile passt.

| Projekt-Distribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit dem eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Archiv-Git-Blobs, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paketmanifest auf `"registry"` oder `"vendored"`, um diese Eingabe für Release-Builds vorzuschreiben. Geben Sie für ein Vendored-Release die vollständige Framework-Revision mit `--omni-commit` sowie das Quell-Repository zur Reproduktion an. Der Builder prüft die Archive, bevor er das Projekt installiert. Verwenden Sie `omnitron sdk recover`, falls ein Distributionswechsel unterbrochen wurde.

## Ein Artefakt neu bauen {#rebuilding-an-artifact}

Ein zielgerichteter Build löst dieselben Stack-Namen auf wie der Daemon. Er liest
`omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout
und wendet dann Deklarationen aus der Ecosystem-Datei an, wobei diese bei Namenskollisionen
Vorrang haben. Artefaktauswahl, Datenbankmigrationsprogramme und statische Gateway-Dateien
verwenden diese aufgelöste Zuordnung. Eine ungültige Stack-Datei stoppt den Build.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der Builder
klont das gesamte Repository am ausgewählten Commit und liest diese Konfiguration
von ihrem registrierten Pfad. Von dort ausgehend sucht er bis zum Repository-Root nach der nächstgelegenen
committeten `pnpm-lock.yaml`. Das Verzeichnis dieses Lockfiles steuert
die Abhängigkeitsinstallation, Workspace-Builds und Gates. Eine verschachtelte Konfiguration kann
das Monorepo-Lockfile mitnutzen. Das Manifest erfasst ihren relativen Pfad in
`project.directory`.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder Bootstrap-Anwendung.
Während der Paketierung löst der Builder deren öffentlichen Einstiegspunkt
innerhalb des installierten Anwendungsgraphen auf. Eine Titan-Abhängigkeit, die nur durch einen
übergeordneten Workspace bereitgestellt wird, lässt diese Prüfung fehlschlagen, bevor ein Archiv geschrieben wird.

Bauen Sie aus sauberen Projekt- und Framework-Commits mit den eingecheckten Lockfiles und
dem darin gepinnten Paketmanager. Der Build-Zeitstempel in einem sauberen Framework-Paket ist
die Commit-Zeit; der Release-Datensatz hält fest, wann der Build tatsächlich lief. Ein Quellcode-Export
ohne Git-Metadaten kann `SOURCE_DATE_EPOCH` in ganzen Unix-Sekunden
für den Build-Zeitstempel bereitstellen. CI vergleicht die SHA-256-Prüfsummen zweier unabhängig kompilierter und
gepackter Archive und verifiziert, dass eine Änderung von Dateiinhalten oder Ausführungsrechten
den Hash verändert.

Identische Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren für sich genommen weder
einen laufenden Prozess noch beweisen sie, dass für macOS gebaute native Abhängigkeiten unter
Linux laufen. Verwenden Sie beim Prüfen eines Stacks den Startbeleg und die Runtime des Ziels.

### Build-Speicherort wählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefaktinspektion und das Pruning verwenden alle
dasselbe `OMNITRON_RELEASES_DIR`. Ohne diese Variable liegen Releases in
`$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie diese Variable in
der Umgebung sowohl des Controllers als auch der CLI, um Quellcode-Checkouts,
installierte Build-Abhängigkeiten, Logs und Artefakte auf einem dedizierten Datenträger abzulegen.

Erstellen Sie die Verzeichnisse zuerst auf einem eingehängten Build-Datenträger. Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut angegeben werden und bereits existieren. Ein nicht verfügbarer Datenträger
lässt den Vorgang fehlschlagen; Omnitron erstellt keinen Ersatz-Mountpfad und weicht nicht
auf das Systemlaufwerk aus. Temporäre Build-Ausgaben verwenden ein eindeutiges privates Verzeichnis
unter dem temporären Wurzelverzeichnis des Betriebssystems (`TMPDIR` unter macOS/Linux, `TEMP`/`TMP` unter Windows).
Jeder Kindprozess erhält dieses private Verzeichnis; ein regulärer Abschluss, ein Fehlschlag und
ein Abbruch entfernen es. Ein abrupter Abbruch des Build-Prozesses kann
temporäre Daten zurücklassen. Halten Sie den Pfad des temporären Wurzelverzeichnisses kurz, wenn Tests Unix-Sockets
erstellen. `--keep-source` behält Quellcode-Checkouts bei, jedoch keine temporären Dateien.

Die Speicherwahl liegt beim Host. Umgebungsvariablen-Overrides pro Build können
diese Pfade nicht ändern. Eine Änderung des Verzeichnisses migriert keinen bestehenden Katalog:
Bewahren Sie dessen Artefakte und Registrierungen auf und stimmen Sie jede Verlagerung mit
aktiven Builds und Deployments ab. Ein laufender Controller muss dieselbe
Einstellung über seine reguläre, geprüfte Aktivierung erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit dem Node-Ziel und der pnpm-Version,
die vom Projekt gepinnt sind. Behalten Sie `verifyDepsBeforeRun: error` bei. Ein Symlink auf das gesamte
`node_modules` eines anderen Checkouts übernimmt auch den Workspace-Zustand und die Links dieses Checkouts;
übereinstimmende Lockfiles allein machen es nicht zur Installation dieses Checkouts.
Teilen Sie stattdessen den [inhaltsadressierbaren Store](https://pnpm.io/symlinked-node-modules-structure)
des Paketmanagers. Führen Sie in einem frischen Checkout die deklarierten Prüfungen des Projekts regulär aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits jedes benötigte
Paket enthält. Ein fehlendes Paket stellt eine nicht erfüllte Voraussetzung dar. Lassen Sie das Lockfile, die
Archiv-Integritätsprüfungen und die erlaubten Build-Skripte unverändert. Das direkte Ausführen einer zugrunde liegenden
Test-Binärdatei kann bei der Fehlerdiagnose helfen, beweist aber nicht, dass der reguläre
Einstiegspunkt des Paketmanagers bestanden wurde. Native Abhängigkeiten müssen zum ausgewählten
Node, Betriebssystem und zur Architektur passen.

Arbeitskopie-Prüfungen decken die während dieses Laufs vorhandenen Dateien ab. Committen Sie für ein Release
den vorgesehenen Quellcode und verwenden Sie den vorhandenen Builder. Er erstellt frische Klone,
installiert aus dem eingefrorenen Lockfile und erfasst die deklarierten Gates und Artefakte.
Geben Sie für Vendored-Framework-Archive deren vollständige Quellcode-Revision und ein lokales
Repository an, das sie enthält; der Builder reproduziert und verifiziert deren Bytes.
Die Reproduktion führt das im Framework deklarierte `pnpm run build` einschließlich aller
ergänzenden Generierungs-/Deklarationsschritte bei deaktivierten Turbo-Cache-Lesezugriffen aus. Sie ersetzt dies nicht
durch eine Teilliste von Tasks. Das Ergebnis muss dem SHA-512 jedes committeten
Archivs entsprechen, bevor die Anwendungsinstallation oder Gates ausgeführt werden.
Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler aus dem Workspace-Lockfile auf. Halten Sie für
ein historisches SDK die von dieser Revision benötigten Build-Tools im `PATH` des isolierten
Builders bereit. Wenn dessen Build-Skripte `npx` aufrufen, binden Sie die mit der gepinnten
Node.js-Distribution mitgelieferte npm-CLI ein. Führen Sie den deklarierten Build des Pakets im
selben Image, mit demselben `PATH` und derselben Netzwerkrichtlinie aus, bevor Sie das vollständige
Release qualifizieren. Der Beleg für den vollständigen Build identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungsregistrierungen und Ausgaben aus der
Registry eines laufenden Controllers heraus. Erstellen Sie für den Versuch ein neues Verzeichnis,
lassen Sie dessen Daemon gestoppt und verwenden Sie dasselbe Verzeichnis für beide Befehle:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält und auch in einem
Monorepo verschachtelt liegen kann. Deklarieren Sie Gates über `omnitron.release.gates` in der
`package.json` des Workspaces oder über dessen vorhandene `scripts/gates.mjs`, niemals über beides. Fehlt beides,
erfasst das Manifest `not-run`; ein Artefakt ist kein Nachweis dafür, dass Tests bestanden wurden.
`OMNITRON_HOME` isoliert den Controller-Zustand, nicht jedoch Testdatenbanken, Anwendungsports
oder externe Dienste. Konfigurieren Sie diese separat für die Prüfungen des Projekts.

### Auflösungssemantik des Paketmanagers beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüftes Release behält den Produktions-Abhängigkeitsgraphen bei, der aus seinem eingefrorenen Lockfile installiert wurde. Die Build-Wiederverwendung hasht die wirksamen pnpm-Override-Regeln, deren Reihenfolge sowie die Inhalte lokaler Override-Archive. Versionsqualifizierte Dateien, Aliase, Parent-spezifische Selektoren und Abhängigkeitsentfernungen fließen daher in dieselbe Build-Identität ein, ohne in die Regeln eines anderen Paketmanagers konvertiert zu werden. Eine Änderung der Archiv-Bytes unter demselben Pfad macht die Wiederverwendung ungültig; ein identischer Checkout unter einem anderen temporären Pfad hingegen nicht. Lokale Override-Archive müssen innerhalb des ausgewählten Arbeitsbereichs verbleiben und ihre verifizierten Bytes behalten.

Ein mit npm installierbares Source-Bundle ist ein anderes Ausgabeformat. Seine unterstützten Override-Formen sind enger gefasst. Insbesondere zielt `parent>child` in pnpm auf eine direkte Kindabhängigkeit ab, während ein verschachteltes npm-Override auch tiefere Nachfolger betrifft. Omnitron lehnt eine nicht unterstützte Konvertierung ab, anstatt ihre Wirkung auszuweiten. Versionsqualifizierte lokale Archive erfordern ebenfalls den geprüften Release-Pfad:

```bash
omnitron release build <project>
```

Dies paketiert den verifizierten installierten Graphen für das ausgewählte Ziel. Es lockert weder Quellcode-, Lockfile-, Archiv- noch Runtime-Zulassungsprüfungen. Siehe die native [pnpm-Override-Semantik](https://pnpm.io/settings/dependency-resolution#overrides) und die [npm-Bundle-Override-Semantik](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten trennen {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden zu öffentlicher Build-Provenance in der CLI, der Console und in exportierten Manifesten. Verwenden Sie einen Git-Credential-Helper oder einen SSH-Agenten für die Authentifizierung. Release-Builds lehnen Remote-URLs, die HTTP-Benutzerinformationen, Passwörter, Query-Parameter oder Fragmente enthalten, vor dem Klonen oder Aufzeichnen dieser Adressen ab. Reguläre SSH-Benutzernamen und lokale Repository-Pfade bleiben weiterhin unterstützt.

Ein bestehendes unsicheres oder fehlerhaft formatiertes Manifest wird als **ungültiges Manifest** (**invalid manifest**) mit einem sicheren Ablehnungsgrund gemeldet; es wird nicht als unvollständiger Build dargestellt. Der Katalog hält dessen Rohmetadaten zurück, einschließlich eingebetteter Producer-Manifeste. Die Zulassungsprüfung kontrolliert dieselben Identitäten, ohne deren gepinnte Bytes zu verändern. Stellen Sie ein verifiziertes Originalmanifest wieder her oder erstellen Sie ein neues Release mit einem Remote ohne Zugangsdaten; das Bearbeiten eines ausgewählten Manifests macht dessen Digest ungültig.

### Unabhängiger Projektbetrieb {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder über **Releases → Build** in der Console einreichen. Beide übermitteln den Auftrag an denselben Netron-Dienst. Die zurückgegebene Job-ID identifiziert den Vorgang clientübergreifend. Wenn Sie den Client schließen, verbleibt der Job unter der Aufsicht des Controllers.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Werkzeuge, Build-Slots und die Veröffentlichungsunterstützung zu prüfen. Der Build-Dialog in der Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit einem exklusiven Builder. Verschiedene Projekte können gleichzeitig bauen. Eine doppelte Einreichung wird mit der bestehenden Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Der Controller startet standardmäßig bis zu zwei Builds – oder einen auf einem Builder mit nur einer CPU. Setzen Sie `releaseBuildConcurrency` in der Instanzkonfiguration passend zur CPU-, Arbeitsspeicher-, Festplatten- und Test-Service-Kapazität. Weitere Projekte warten in der Reihenfolge ihrer Einreichung. Das Abbrechen eines in der Warteschlange stehenden Jobs entfernt ihn vor der Installation oder Ausführung. Jeder laufende Job verfügt über ein eigenes Quellverzeichnis, eigene Logs, eigene Prozessgruppen und ein eigenes Abbruchsignal.

Wartende und laufende Jobs erscheinen in der **Releases**-Ansicht des Projekts. Der globale Arbeitsbereich zeigt aktive Jobs projektübergreifend an. Operatoren können einen Job abbrechen. Betrachter können dessen Fortschritt einsehen. Umgebungs-Overrides erfordern Administratorzugriff. Die Job-Historie bewahrt die Namen der Umgebungsvariablen auf und lässt deren Werte weg. Nach einem Neustart des Controllers stellt ein abschließendes Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Inspektion bereit. Reichen Sie einen neuen Job ein, um ihn erneut auszuführen.

#### Ein qualifiziertes Release deployen {#deploy-a-qualified-release}

Bauen Sie auf einer Maschine, die dem Ausführungsziel entspricht, einschließlich der Node-Programmdatei, der ABI und der libc. Der Vordergrund-Einstiegspunkt `release build` unterstützt isolierte CI-Builder ohne laufenden Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Schreiber adressieren jede Payload per SHA-256 und schreiben einen Format-2-Index mittels eines bedingten S3-PUT fest. Gleichzeitige Publisher mit unterschiedlichen Builds unter derselben ID können die gewinnende Payload nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Leser verifizieren jede Payload und das Manifest, bevor sie das Release installieren.

Aktualisieren Sie die Controller, die in einen gemeinsamen Store veröffentlichen oder daraus abrufen, bevor Sie Format-2-Schreibvorgänge aktivieren. Aktuelle Leser akzeptieren ebenfalls Format 1. Ein unveränderter Legacy-Index verbleibt in Format 1. Das Aktualisieren seiner Inhalte oder das Auslösen einer Reparatur veröffentlicht einen verifizierten Format-2-Snapshot. Bereits installierte Anwendungen verwenden ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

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

**Releases → Build a release** bietet **Publish verified build to shared store** an, wenn der Controller ein konfiguriertes Ziel meldet. Beide Clients reichen denselben Job ein. Die Veröffentlichung beginnt, nachdem alle Gates bestanden wurden und die angeforderten Artefakte gebaut sind. Die abschließende Quittung enthält die SHA-256-Prüfsumme des Index. Wenn ein Controller die Antwort verliert, inspizieren Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Vordergrund-Build ausführen und sein geprüftes Verzeichnis mit `release push` von einer konfigurierten Maschine aus veröffentlichen.

**Releases → Deploy** und der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die erste Prüfung erfolgt schreibgeschützt. **Fetch and verify** überträgt ein fehlendes Release in den Controller-Katalog und wiederholt die Ziel-Zulassungsprüfung. Die Vorbereitung stellt außerdem die installierten Archive für einen lokalen Stack bereit. Operatoren auf verschiedenen Stacks, die dasselbe fehlende Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt zur Untersuchung erhalten. Ein explizites `stack start --release` kann selbst aus dem konfigurierten Store abrufen. Die automatische Wiederaufnahme verwendet die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und die Console laufend aktualisierte Knoten- und Anwendungsbeobachtungen für das ausgewählte Projekt, den Stack und das Release an. Der Dialog kann den Stack öffnen, während die Ausführung weiterläuft. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließt den Startvorgang nicht ab. Prüfen Sie nach dem Deployment die Startquittungen und die Anwendungsbereitschaft. Ein Rollback verwendet das vorherige verifizierte Release über dieselben Zulassungs- und Startvorgänge. Prüfen Sie die Datenbankkompatibilität und bewahren Sie einen stack-spezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten verändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Knoten deployen Projekte unabhängig voneinander. Unveränderliche Deployments warten bis zu fünf Minuten auf einen identifizierten Schreiber auf einem gemeinsam genutzten Knoten. Setzen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration auf einen Wert von 0 bis 1800. Null meldet Konflikte sofort. `stack progress` und die Deployment-Ansicht der Console zeigen den belegten Knoten und den Stack an, der ihn hält. Andere erworbene Knoten werden während des Wartens freigegeben. Der ersten Mutation nach einem Konflikt geht eine erneute Zulassungsprüfung voraus. Ein ungelöster Remote-Befehl erfordert eine Inspektion. Alle Zielknoten müssen erreichbar sein, um ihre Leases für ein unveränderliches Deployment zu erwerben.

Das Design der Control Plane beschreibt die Zuständigkeitsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Audit und Design für projektübergreifende Deployments](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrations-Provenance inspizieren {#inspect-migration-provenance}

Ein Anwendungsartefakt zeichnet sein besitzendes Git-Paket in `artifacts[].packageSource` auf. Die `migrations`-Map identifiziert nachverfolgte Migrationsdateien; `migrationPrograms` identifiziert die explizit deklarierten Einstiegsmodule, einschließlich Registries, deren Dateinamen kein `migrations` enthalten.

Jeder deklarierte Eintrag zeichnet den Quellpfad, den Git-Blob und die SHA-256-Prüfsumme sowie den kompilierten Pfad und die SHA-256-Prüfsumme aus der tatsächlich gepackten Closure auf. Der Builder verwendet dieselbe Datenbank-Zuständigkeit und dieselben Stack-Overrides wie das Deployment. Mit `--for <stack>` zeichnet er die Deklarationen dieses Stacks auf. Ohne ausgewählten Stack kombiniert er die konfigurierten Stacks und lehnt widersprüchliche Bindungen ab. Er verifiziert physische Dateien und committete Quell-Bytes, ohne Anwendungs- oder Migrationscode auszuführen.

Die Programm-Provenance beweist weder, welche Migrationen in einer Datenbank ausgeführt wurden, noch inventarisiert sie jede importierte Quelldatei. Eine Registry kann sich beim Hinzufügen einer Migration ändern; ihr Fingerabdruck ist von der unveränderlichen Migrationsdatei-Map getrennt. Der gemeinsame Kysera-Runner bleibt für den Vergleich angewendeter Migrationsinhalte mit der Datenbankhistorie verantwortlich. Importierte Anwendungen behalten die Aufzeichnungen des Producers bei. Fehlende Aufzeichnungen in einem älteren Artefakt bedeuten **unbekannt**, und eine leere Migrationsdatei-Map beweist nicht das Fehlen von Migrationsprogrammen.

### Ein Archiv inspizieren, ohne es auszuführen {#inspect-an-archive-without-running-it}

Verwenden Sie den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/release-archive`, wenn Werkzeuge kompilierte Module, native Binärdateien oder statische Assets offline inspizieren müssen:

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

Beziehen Sie `trustedManifestSha256` aus der geprüften Release-Auswahl, unabhängig vom inspizierten Store. Das Ergebnis enthält das Consumer-Artefakt, seinen ursprünglichen Producer und sein ursprüngliches Ziel, die verifizierte Closure sowie die Größe und SHA-256-Prüfsumme jeder angeforderten Datei. Der Standard-Store kann mit `releasesRoot` überschrieben werden.

Die Inspektion verwendet das Laden von Releases, die begrenzte Extraktion und die vollständige Closure-Verifizierung wieder. Sie akzeptiert ein Ziel, das sich von der Inspektionsmaschine unterscheidet, und importiert niemals Anwendungscode, startet keinen Owner und zeichnet keine Installation auf. Angeforderte Dateien müssen physische reguläre Archiveinträge sein. Das Hashing erfolgt per Streaming; `includeContents` aktiviert optional höchstens 4 MiB pro Datei und 16 MiB pro Anfrage. Zusätzlich zum Start-Einstiegspunkt können bis zu 64 Dateien angefordert werden. Private temporäre Arbeitskopien werden sowohl bei Erfolg als auch bei Fehlschlag entfernt. Die bestehenden Ressourcenlimits des Vollbaum-Prüfers gelten weiterhin.

Dies beweist die Integrität gegenüber dem vertrauenswürdigen Manifest – nicht jedoch Deployment-Berechtigungen, bestandene Release-Gates, das Anwendungsverhalten oder die Migrationssicherheit. Ein Legacy-Archiv ohne aufgezeichneten kompilierten Start-Einstiegspunkt, ohne Closure oder ohne Ziel wird abgelehnt. Der gemeinsame Loader verifiziert alle Archive im ausgewählten Release, sodass ein fehlendes oder beschädigtes Geschwister-Artefakt die Inspektion ebenfalls verweigert.

### Ausführungsziel abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält den kompilierten Code, die Produktionsabhängigkeiten,
installierte optionale Pakete sowie aufgelöste Peer-Dependencies. Erstellen Sie es mit dem
Zielbetriebssystem, der Zielarchitektur, der Node-Binary und libc. `omnitron release show <release>`
und **Releases → Built with** zeigen das Ziel an. Ältere Manifeste zeigen *Target not
recorded* an. Die JSON-Ausgabe enthält außerdem den Digest der ausführbaren Node-Datei.

Die Anwendung besitzt ihr vollständiges SDK und ihren Bootstrap-Adapter selbst. Sowohl bei
der lokalen als auch bei der Remote-Installation bleibt derselbe archivierte Abhängigkeitsgraph
erhalten: Paket-Bytes, Peer-Dependencies, optionale Abhängigkeiten und Modulidentitäten bleiben
genau jene, die beim Build zugelassen wurden. Ein unabhängig aktualisierter Owner stellt die
Prozessüberwachung und die exakte ausführbare Node-Datei bereit; er ersetzt weder die Titan- noch
die Omnitron-Pakete der Anwendung. Der SDK-Commit der Anwendung und der Owner-Commit sind
getrennte Identitäten und dürfen voneinander abweichen.

Beide Pfade verwenden dieselbe begrenzte Archiv-Extraktion und Closure-Verifizierung.
Vor der Ausführung werden Archiv-Digest und -Größe, der kompilierte Start-Einstiegspunkt,
der private Paketgraph, die vollständige Payload, das Ziel sowie die zulässigen Node-Optionen
überprüft. Die geprüfte Auslieferung erfolgt offline, ohne Abhängigkeiten zu installieren oder
den Graphen neu zu binden. Bei einer Abweichung wird der Vorgang unter Angabe der Ursache
abgelehnt; erstellen Sie das Artefakt für das benötigte Ziel neu oder korrigieren Sie die
deklarierte Eingabe, statt ein installiertes Archiv zu verändern.

Die Remote-Zulassung (Admission) und die geprüfte Auslieferung verwenden dieselbe
authentifizierte native Owner-Probe. Sie verifiziert den registrierten Supervisor, den laufenden
Prozess, die versiegelte Runtime sowie das private residente Netron-Ausführungsprotokoll 1.
Die Probe ermittelt das Ziel direkt mit der tatsächlichen ausführbaren Node-Datei des Owners,
unabhängig vom Controller und der SSH-Login-Shell. Die Zulassungsprüfung vergleicht Plattform,
Architektur, Node-Version, native ABI, SHA-256-Wert der ausführbaren Datei und libc mit dem
jeweiligen Ersteller des Artefakts. Ein übereinstimmender Framework-Commit kann diesen Nachweis
nicht ersetzen; unterschiedliche Framework-Commits sind zulässig.

Das empfangende Backend stellt den Extraktor aus seiner attestierten Runtime bereit; der
Owner liefert das Execution-Binding. Owner-ID, PID und Controller-Epoche werden vor
Auslieferung, Registrierung und Start geprüft.
Ein unbekanntes Protokoll, ein gekoppelter Daemon oder ein geänderter Grant führen zur
Ablehnung des Vorgangs. Diese Prüfungen wahren die bestehenden Anforderungen an Rollen und
Empfänger-Fencing; es handelt sich dabei nicht um eine knotenübergreifende Transaktion. Ein
älterer Owner kann das eigene kompatible SDK der Anwendung ausführen, ohne neuere
Launch-Receipt-Funktionen zu beanspruchen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit dem im
Archiv hinterlegten Wert übereinstimmen. Zusätzliche Modulpfade, Loader und Preloads können
nicht attestiert werden. Nach dem Start verifiziert der Owner den Einstiegspunkt der Anwendung,
die Runtime und den installierten Dateibaum. Anhand des Launch-Receipts können CLI und Console
zwischen der Auslieferungshistorie und dem tatsächlich von einem Prozess ausgeführten Release
unterscheiden.

### Remote-Start nach verlorener Antwort auswerten {#remote-start-evidence}

Eine unterbrochene Verbindung lässt zwei getrennte Fragen offen: Hat der empfangende Knoten die Anwendung gestartet? Kann der Controller bestätigen, welches Release gerade läuft? Prüfen Sie das Launch-Receipt des Empfängers, die Anzahl der aktiven Anwendungen und den Anwendungszustand (Health), bevor Sie einen Start wiederholen.

**Verfügbar ab 0.4.16.** Der Controller kann nach dem Verlust einer SSH-Antwort die bereichsbezogene Diagnose des Empfängers auslesen. Sie unterscheidet zwischen einem ausstehenden Ergebnis, einem Timeout, einer verlorenen Daemon-Verbindung und einer geänderten Konfiguration. Ein teilweiser Start kann die Anzahl der aktiven Anwendungen enthalten. Die rohe CLI-Ausgabe verbleibt auf dem empfangenden Knoten. [Implementierung](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b38d207a3a7e07a3a7e07)

In derselben Quellcode-Revision kann die Provisionierung bis zu zwei Minuten warten, wenn die einzigen noch ausstehenden Prüfungen die ersten Docker-Health-Probes sind. Sie prüft vor der Anwendungsinstallation dieselben Container-Identitäten und das vollständige Provisionierungsergebnis. [Änderung an der Provisionierung](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### Lokalen Stack pinnen {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout vorhalten.
Das ausgewählte Release identifiziert das Archiv und das Manifest, die für künftige Starts
verwendet werden. Die Konfiguration des registrierten Projekts liefert weiterhin die
Arbeitsverzeichnisse, die Umgebung, die Datenpfade und die Infrastruktur. Ein Stack, für den
noch nie ein Release ausgewählt wurde, startet weiterhin aus seinem Working Tree.

Bei der Zulassungsprüfung (Admission) werden die Quelleingaben der Konfiguration mit dem
Release-Commit verglichen. Relative Importe können Geschwisterkonfigurationen oder gemeinsam
genutzte Dateien an beliebiger Stelle innerhalb desselben Repositories erreichen; diese Dateien
und ausgelieferte Konfigurationsverzeichnisse werden in die Prüfung einbezogen. Ein verwendeter
symbolischer Link und sein aufgelöstes Ziel nehmen beide teil: Eine bloße Änderung des Links
kann nicht stillschweigend eine andere Konfiguration mit aktuell identischen Bytes auswählen.
Jeder verwendete Link muss getrackt sein, einschließlich Links in Verzeichnispfaden; sein
aufgelöstes Ziel muss innerhalb desselben Repositories bleiben und darf keine ignorierte
Quelleingabe sein. Dieselben Regeln gelten für Links, die von ausgelieferten Konfigurationsdateien
verwendet werden. Nicht getrackte oder ausbrechende Links, ignorierte Ziele, importierter Code
außerhalb des Repositories sowie Quellcode innerhalb eines Git-Submoduls ohne eigenes
verifiziertes Binding führen zur Ablehnung der Zulassung.

Ein Fehler bei der Inventarisierung der Eingaben stoppt die Vorbereitung; die Menge der
geprüften Dateien wird nicht stillschweigend reduziert. Gewöhnliche ignorierte Laufzeitdateien,
wie etwa maschinenlokale Secrets, die explizit durch die Konfiguration eingelesen werden,
bleiben Runtime-Eingaben, deren Bytes nicht gegen den Release-Commit verifiziert werden.
Diese Ausnahme macht weder ignorierten importierten Code noch das ignorierte Ziel eines
verwendeten Symlinks zulässig. Ein Source-Receipt attestiert nicht jede externe Datei und jeden
externen Dienst, die von vertrauenswürdigem Konfigurationscode gelesen werden können.

1. Erstellen Sie das Projekt-Release für das lokale Ausführungsziel. Jede Anwendung
   benötigt einen paketierten Einstiegspunkt und einen vollständigen Produktionsabhängigkeitsgraphen.
   Bootstrap-Anwendungen müssen ihren eigenen kompatiblen Titan- und Omnitron-Adapter
   auflösen. Standardmäßig ist die paketierte Bootstrap-Datei `dist/bootstrap.js`. Setzen Sie
   `releaseEntry` der Anwendung, um eine andere kompilierte JavaScript-Datei innerhalb des
   Pakets auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>` aus.
   Die Vorbereitung verifiziert die Archive und legt sie in einem privaten Verzeichnis bereit
   (Staging). Dies kann geschehen, während der Stack produktiven Traffic verarbeitet. Eine
   erfolgreiche Vorbereitung kann `prepared: true`, `ok: false`, `state: "requires-stop"` melden.
   Die Dateien sind bereit, aber aktive Anwendungen nutzen noch den vorherigen Code.
   Bei einem unabhängig betriebenen lokalen Stack bedeutet `declarations: "refresh-required"`,
   dass der Controller Deklarationen dieses konkreten Kandidaten benötigt, bevor er die
   Erhaltung prüfen kann. Ein Administrator führt
   `omnitron topology refresh <project> <stack> --release <release>` aus, während das aktuelle
   Deployment läuft. Prüfen Sie etwaige Capture-Fehler einzelner Anwendungen.
   Prüfen Sie die Zulassung erneut und führen Sie `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` aus, um die tatsächlichen Ressourcen zu überprüfen, bevor
   Sie den Stopp einplanen. Eine Platzierung, die einen Stopp erfordert, meldet diesen Zustand weiterhin.
3. Protokollieren Sie die aktuelle Auswahl über `omnitron --json stack status <project> <stack>`
   und vereinbaren Sie ein Wartungsfenster für die Anwendung. Um Datenbanken und andere
   Stack-Container weiterlaufen zu lassen, prüfen Sie
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie
   denselben Modus anschließend mit `--review <digest>` aus. Dadurch werden die Anwendungen
   gestoppt, die automatische Wiederaufnahme deaktiviert und die Infrastruktur-Eigentümerschaft
   sowie das ausgewählte Release beibehalten. Bestätigen Sie vor dem Fortfahren jedes Stopp-Receipt.
   Lassen Sie `--keep-infrastructure` nur dann weg, wenn der geprüfte Plan das Entfernen von
   Containern vorsieht. Halten Sie das vorherige Release oder den Working Tree für eine
   Wiederherstellung bereit.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus. Überprüfen Sie
   die Betriebsbereitschaft der Anwendungen und die quellenspezifischen Health-Checks. Ein
   einfacher nachfolgender Start, einschließlich einer Controller-Wiederherstellung, wählt
   dasselbe Manifest aus. Bei Projekt-Reloads bleibt der physische Release-Einstiegspunkt erhalten.

Der Controller speichert die ausgewählte ID und den Manifest-SHA-256 in SQLite. Der Owner
hält die Anwendungen gefenced, während sich ihre Definitionen ändern. Falls dem Owner während
der Umschaltung eine Bestätigung verloren geht, inspizieren Sie den Stack, bevor Sie einen
expliziten Start zum Abschluss des Vorgangs absetzen. Veränderte oder fehlende Release-Inhalte
blockieren den Start.

Bevor Sie die Wiederherstellung nach einem Controller-Absturz testen, prüfen Sie, ob
`execution.recovery.status` für die neue Generation auf `ready` steht. Das Stoppen oder
Starten einer Anwendung macht das vorherige Zertifikat ungültig. Ein Absturz vor dem nächsten
Zertifikat führt dazu, dass der residente Owner seine Anwendungen weiter bedient und der
Supervisor auf den Abgleich (Reconciliation) wartet. Siehe [Wiederherstellung nach einem
Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Für ein Rollback stellen Sie sicher, dass die betroffenen Anwendungen gestoppt sind, und führen
denselben Startbefehl mit der vorherigen Release-ID aus. War die ursprüngliche Quelle der
Working Tree, verwenden Sie `omnitron stack start <project> <stack> --working-tree`.
Diese Wahl wirkt sich auf spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge
und Ereignisse, die während der Ausfallzeit eingetroffen sind, benötigen einen eigenen
Kompatibilitäts- und Wiederherstellungsplan. Ein Code-Rollback stellt diese Daten nicht wieder her.

Ein lokaler Pin erfordert einen verbundenen unabhängigen Execution-Owner unter macOS oder Linux
sowie den beim Build aufgezeichneten Digest der ausführbaren Node-Datei. Eine Allokation, die
einem anderen Controller gehört, übernimmt ihr Release von diesem Controller. Ein lokales Gateway,
das ein veränderliches Static-Verzeichnis aus dem Working Tree ausliefert, kann diese
Release-Auswahl nicht nutzen. Eine Anwendung, die auf ein Skript oder einen Symlink außerhalb
des Archivs angewiesen ist, muss diese Abhängigkeit paketieren, bevor sie gepinnt werden kann.

### Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, denselben geprüften Stopp und denselben expliziten Start, wenn in einem lokalen Stack Anwendungen hinzugefügt oder entfernt werden. Ein nicht fixierter Entwicklungs-Stack nutzt denselben Owner-Vertrag mit seiner registrierten Konfiguration. Der Owner muss `stoppedStackReconciliation@1` ausweisen. Der CLI-Befehl `stack prepare-release` und die Release-Zulassung in der Console zeigen an, welche beibehaltenen Registrierungen stillgelegt werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das ausgewählte Release ändert.

1. Bewahren Sie die vorherige Konfiguration, das vorherige Release und den Plan zur Datenwiederherstellung auf. Bereiten Sie die neue Konfiguration und das neue Release vor, einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der Skript-Hash eines gemeinsam genutzten Workers allein fixiert das von ihm importierte SDK nicht.
2. Prüfen und vollziehen Sie einen Stopp des **gesamten alten Stacks**. Sein beibehaltener Bestand umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden. Verwenden Sie `--keep-infrastructure`, wenn die zugehörigen Datenbanken und anderen Container erhalten bleiben müssen.
3. Starten Sie das neue Release explizit. Der Owner überprüft die exakten gestoppten Generationen, beendet veraltete Source-Watches, aktualisiert beibehaltene Definitionen und legt Registrierungen außerhalb des Zielgraphen still. Anschließend lässt er den regulären, nach Abhängigkeiten geordneten Start zu. Protokolle, Artefakte und Infrastruktur bleiben erhalten.
4. Überprüfen Sie das beobachtete Release und den Zustand jeder Anwendung. Untersuchen Sie nach einer Unterbrechung des Controllers den tatsächlichen Owner-Zustand und wiederholen Sie den ausgewählten Start explizit. Die Kaltwiederherstellung liest dieselbe SQLite-Auswahl. Bootvorgang und automatische Wiederaufnahme entfernen beibehaltene Anwendungen niemals eigenständig.

Stoppen Sie für ein Rollback den aktuellen Stack, stellen Sie die vorherige Konfiguration wieder her und wählen Sie explizit das vorherige Release aus. Zuvor stillgelegte Registrierungen werden aus diesen ursprünglichen versiegelten Artefakten erstellt. Ein veralteter Plan, ein unbestätigtes Prozessende, ein unvollständiger Vorgang oder ein fehlgeschlagener dauerhafter Schreibvorgang blockiert den Übergang; dies wird nicht als erfolgreiche Entfernung gewertet.

Ein separater Entwicklungs-Stack kann dann HMR bereitstellen, während ein Shared-Services-Stack seinen versiegelten Producer-Graphen beibehält. Das Aufteilen eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller Anwendungen, die zu diesem alten Stack gehören. Dies bietet keinen dauerhaften öffentlichen Stopp und keine dauerhafte Quellenauswahl pro Anwendung und macht einen Wechsel des gesamten Stacks nicht sicher, ohne die betroffenen gemeinsamen Dienste zu prüfen.

### Entwicklungsmodus und ein ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Arbeitsbaum (Working Tree) oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht automatisch, dass der laufende Code aus diesem Checkout stammt. Prüfen Sie bei jeder Anwendung die beobachtete Release-Identität und den Einstiegspunkt. Ein paketierter statischer Webserver führt kein Vite aus und bietet kein HMR; das Bearbeiten des Checkouts kann diesen Server nicht aktualisieren.

Die aktuelle persistente Auswahl gilt für den **gesamten Stack**. `stack start --working-tree` ändert spätere Starts für alle seine Anwendungen und erfordert einen geprüften Stopp dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften Wechsel pro Anwendung zwischen Working-Tree- und Release-Code. Ersetzen Sie keine installierte Payload und definieren Sie keinen Owner-Eintrag privat neu, um einen solchen Wechsel zu simulieren: Das umgeht die Auswahl und kann bei einer Wiederherstellung verloren gehen.

Ein zuverlässiger Übergang pro Anwendung erfordert dieselbe persistierte Quellenauswahl bei Start, Neueinlesen und Diagnose sowie einen Owner-Übergang, der auf die ausgewählten Anwendungen beschränkt ist. Er muss andere Prozessidentitäten bewahren, eine Unterbrechung des Controllers überstehen und die vorherige Quelle für ein Rollback beibehalten. Bis dieser Vertrag implementiert und qualifiziert ist, darf ein Stack mit gemeinsam genutzten wissenschaftlichen oder produktiven Diensten nicht als Frontend-Fix in den Entwicklungsmodus umgeschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine Anwendung aus einem unabhängig erstellten Producer-Release fixieren. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Ermitteln Sie dessen ID und den exakten Wert `manifestSha256` mit `omnitron --json release show <release-id>`; die Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256** an. Tragen Sie beide Werte in die Consumer-Konfiguration ein:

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

Erstellen Sie den Consumer über den regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, die Archivgröße und den Digest, den eingefrorenen Einstiegspunkt, die Paketquelle und das Ausführungsziel. Ein altes Archiv ohne diese Einträge kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; er baut das Archiv nicht neu und ersetzt nicht das SDK des Producers. Der Consumer enthält die exakten Producer-Manifest-Bytes sowie dessen Archiv und bleibt somit eigenständig, falls das eigenständige Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz und ihre unabhängigen Gate-Ergebnisse.

Klappen Sie unter **Releases → Artifacts** die Quelle einer Anwendung auf, um deren Producer-Repository und -Commit, den SDK-Commit, das Ziel und die Manifest-Kette anzuzeigen. CLI-Text und JSON zeigen dieselbe Herkunft pro Anwendung. Die übergeordneten Quellfelder des Consumers beschreiben weiterhin seinen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen verbleiben unter **Deployment state**.

Importierte Anwendungen verwenden derzeit die verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Programmdatei, die ABI und die Plattform des Producers müssen zum lokalen Execution-Owner passen, und sein eigener Adapter sowie seine Abhängigkeiten müssen im Archiv verbleiben. Sein Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` kann externe veränderliche Daten benennen, darf jedoch keinen Runtime-Code und keine Abhängigkeiten aus einem Entwicklungs-Checkout wieder einführen. Ein `releaseFrom`-Eintrag darf nicht zusätzlich `bootstrap`, `script`, `releaseEntry` oder `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung überprüft Code, ohne den Producer-Bootstrap auszuführen. Details zu Voraussetzungen und Topologie bleiben unbekannt, bis deren Deklaration über den normalen Anwendungslebenszyklus verfügbar ist; ein nicht aufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen Migrationsprüfungen das tatsächliche Producer-Paket und seine vorhandenen Migrationsdateien. Fehlende vorherige Herkunftsnachweise oder geänderte angewendete Migrationen blockieren das Update.

Ein Remote-Deployment einer importierten Anwendung wird vor der Provisionierung oder vor Registrierungsänderungen abgelehnt. Es erfordert vom Producer erfasste Deployment-Deklarationen und einen kompatiblen Remote-Owner; ein lokaler Import verleiht diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket ausführen, ohne einen Startbeleg zu melden. Das ausgewählte Release und die geprüften Dateien bleiben nützliche Nachweise, doch keines von beiden wird als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einem lokalen Docker-Dienst einbinden {#mount-a-release-artifact-in-a-local-docker-service}

Verwenden Sie `infrastructure.artifactVolumes`, wenn ein Dienst – etwa ein Gateway – Dateien benötigt, die in einem Anwendungsartefakt ausgeliefert werden. Ein Gateway kann beispielsweise das Verzeichnis `dist/public` einer fixierten Anwendung namens `web` bereitstellen:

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

Deklarieren Sie `web` in `apps`. Setzen Sie `enabled: false`, wenn das Gateway die Dateien ausliefert und der Stack keinen Web-Prozess starten soll. Der Release-Builder bindet das referenzierte Artefakt ein, prüft die Mount-Deklaration und erfasst alle deklarierten Migrationsprogramme. Das Erstellen des ersten Consumer-Releases erfordert weder einen laufenden Stack noch eine bestehende Consumer-Installation.

Bereiten Sie vor dem Start des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron überprüft die installierte Payload und bindet deren Verzeichnis schreibgeschützt unter `target` ein. Die Stack-Diagnose in CLI und Console nennt die Anwendung, den Dienst und das Ziel, die noch auf eine Auswahl warten. Die Topologie kann den deklarierten Dienst bereits anzeigen, bevor sein Artefakt installiert ist.

### Die Herkunft der ausgeführten Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/runtime` nutzen, um ihre dauerhafte Ausgabe mit den für ihren Start zugelassenen Bytes zu verknüpfen. Der reguläre Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über die Titan-Dependency-Injection bereit, bevor Eager-Provider initialisiert werden. Dadurch entsteht für Titan selbst keine Abhängigkeit zu Omnitron.

`InstalledRuntimeContext` hat zwei explizite Zustände:

| Zustand | Bedeutung | Anwendungsverhalten |
| --- | --- | --- |
| `verified` | Der kompilierte Einstiegspunkt, die installierte Payload, die SDK-Bindung, die Node-Programmdatei und die zulässigen Optionen stimmen mit dem privaten Installationsbeleg überein. | Erfassen Sie die Producer- und Consumer-Identität zusammen mit der neuen Ausgabe. |
| `unavailable` | Die Entwicklungsumgebung oder eine ältere Installation verfügt über keinen kompatiblen Herkunftsvertrag. | Melden Sie eine unbekannte Herkunft oder verweigern Sie einen Vorgang, der sie erfordert. |

Fehlerhafte Metadaten, eine veränderte Payload oder eine nicht passende Runtime lösen `RuntimeOriginVerificationError` aus. Solche Fehler werden niemals zu einem nicht verfügbaren Kontext. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Working Tree behält ihren regulären Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten das Release, das Manifest, das Archiv, den Projekt-Commit und den SDK-Commit des ursprünglichen Producers. Der Consumer zeichnet das ausgewählte Release und den Anwendungs-Alias getrennt auf. Lokale Vorbereitung und Remote-Belegerstellung verwenden dieselbe Herkunftszuordnung. Wenn ein kompatibler Owner eine Consumer-Bindung verifiziert, gruppieren CLI und Console seine Anwendungen unter diesem ausgewählten Release und behalten jeden ursprünglichen Producer in den aufgeklappten Nachweisen bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise als widersprüchliche Deployments interpretiert. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; ältere Startbelege behalten ihre ursprüngliche Bedeutung.
Remote-Importe unterliegen weiterhin den oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Überprüfung der Payload beim Start ist weder ein Startbeleg des Prozess-Owners noch eine fortlaufende Verifizierung des laufenden Arbeitsspeichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie bei einem eigenständigen kompilierten Skript `verifyInstalledRuntime(new URL(import.meta.url))` auf, bevor die eigentliche Arbeit beginnt. Dadurch wird der tatsächliche Skript-Einstiegspunkt verifiziert; Umgebungsvariablen, der Git-HEAD eines Quell-Checkouts und eine Paketversion sind kein Ersatz dafür. Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsen validiert die sechs Identitätsfelder; es lässt kein Artefakt zu und beweist nicht, dass ein Aufrufer wahrheitsgemäße Metadaten geliefert hat.

Schreiben Sie bei einem Data-Collector eine Ingestions-Sitzung mit diesem Kontext fest, bevor Sie einen externen Stream öffnen, und bewahren Sie diese Sitzungsidentität während der nachgelagerten Verarbeitung. Etikettieren Sie historische Zeilen oder Nachrichten eines anderen Producers nicht mit der Runtime des aktuellen Aggregators um. Halten Sie fehlende historische Nachweise explizit fest.

### Ein projektspezifisches Release paketieren {#package-a-project-specific-release}

Verwenden Sie den Headless-Einstiegspunkt `@omnitron-dev/omnitron/release-archive`, wenn ein Projekt ein eigenes signiertes Manifest oder native Artefakte hinzufügt. Befüllen Sie ein frisches Staging-Verzeichnis mit freigegebenen Dateien und generieren Sie anschließend die Hashes, bevor Sie Ihr Manifest hinzufügen.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` lehnt Symlinks ab. Der Archiv-Writer unterstützt außerdem interne relative Links für Abhängigkeitsgraphen, sortiert Einträge, erhält Ausführungsbits und entfernt Dateisystem-Zeitstempel. Die exklusive Erstellung schützt ein bestehendes Release, wenn zwei Builder gleichzeitig fertig werden.

## Erstellen und prüfen {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie dessen `pnpm-lock.yaml`. Der
ausgewählte Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem
  Workspace-Importer. Der Controller löst die Registry-Konfiguration des
  Projekts auf, gleicht die Originalarchive mit den SHA-512-Digests des
  Lockfiles ab, verifiziert deren gemeinsamen Quell-Commit und prüft die
  installierten Paketdateien. Ein benachbarter Omnitron-Checkout ist nicht
  erforderlich. Archive müssen einen vollständigen `gitHead` enthalten; ältere
  Pakete ohne diesen Nachweis können ihren Framework-Commit nicht belegen.
  Registry-Zugangsdaten gehören in die Konfiguration des Paketmanagers, nicht in
  das Release-Manifest.
- **Committete Framework-Archive.** Ein Workspace kann lokale
  Framework-Tarballs in Git pinnen. Geben Sie den exakten Quell-Commit mit
  `--omni-commit <sha>` an. Der Release-Builder erstellt diesen Commit
  unabhängig aus der ausgewählten Quelle, vergleicht die Paketinhalte mit den
  Archiven, prüft deren SHA-512-Digests im Lockfile und verifiziert die
  installierten Paketdateien. Weder ein Hosting-Anbieter noch ein Branch-Name
  ist zwingend erforderlich. Ein vom konsumierenden Projekt geschriebenes
  Manifest allein kann die Paketherkunft nicht belegen.
- **Verknüpfter Checkout.** Richten Sie für die Framework-Entwicklung
  Workspace-Links auf einen einzelnen Omnitron-Checkout aus. Der Controller
  erstellt die verknüpften Pakete aus seinem sauberen Klon. Das Mischen von
  verknüpften Framework-Paketen und Registry-Paketen lässt den Build
  fehlschlagen.

### Build-Ergebnis auslesen {#read-the-build-result}

Ein gespeichertes Manifest bedeutet, dass die Paketierung abgeschlossen wurde;
es bedeutet nicht, dass das Release seine Prüfungen bestanden hat. CLI und
Console interpretieren dieselben aufgezeichneten Gate- und Artefaktergebnisse.
`release build` wird nur dann mit **0** beendet, wenn jede aufgezeichnete
Prüfung bestanden wurde und kein Artefakt fehlgeschlagen ist, mit **1** bei
einer fehlgeschlagenen Prüfung oder einem fehlgeschlagenen Artefakt und mit
**2**, wenn Prüfungen fehlen oder nicht abgeschlossen wurden (einschließlich
`--skip-gates`, Timeouts und abgebrochener Prüfungen). Ein Fehlschlag hat
Vorrang vor nicht abgeschlossenen Prüfungen. Signale und frühere
Build-Ausnahmen behalten ihre regulären Exit-Codes ungleich null bei.

Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt den
konkreten Gate- oder Artefaktgrund an und bewahrt die Release-ID, das Manifest,
die Protokolle sowie die Einzelergebnisse zur Diagnose auf. Erfolgreiche
Build-Prüfungen autorisieren noch kein Deployment: Ziel-, Quell-, Runtime-,
Rollen- und Lifecycle-Zulassung laufen weiterhin bei der Auswahl des Releases.

### SDK-Quelle auswählen {#choose-an-sdk-source}

Repository-Speicherort und Vertrauen sind getrennte Belange. Omnitron verwendet
Git anstelle der API eines Hosting-Anbieters, um die Quellhistorie zu prüfen.
GitHub, GitLab, private Server, Mirrors und lokale Repositories nutzen
denselben Vertrag. Das Repository des offiziellen Pakets ist ein durch dessen
Metadaten vorgegebener Standardwert, keine Plattformanforderung.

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

`repository` wählt die eigentliche SDK-Quelle aus. `ref` ist optional: Ein
vollständiges `refs/heads/...` erfordert, dass der exakte Commit zu diesem
Branch gehört; ein vollständiges `refs/tags/...` erfordert, dass er diesem Tag
entspricht. Das Weglassen impliziert nicht `main`. Die Konfiguration wird aus
dem ausgewählten Projekt-Commit gelesen. Die Auswahl folgt einer festen
Reihenfolge: einem Build-Override, dem committeten `omnitron.framework` und
schließlich den Repository-Metadaten des im Lockfile fixierten
Framework-Pakets. Legacy-Pakete ohne Repository-Metadaten verwenden das im
Builder-Paket deklarierte Repository. Die verknüpfte Entwicklung nutzt ihren
verknüpften Checkout, sofern keine explizite Quelle ausgewählt wird. Eine
ungültige explizite Konfiguration schlägt fehl, anstatt stillschweigend eine
andere Quelle auszuwählen.

Ein gezielter Override pro Build ersetzt diese Auswahl:

Über Console oder RPC erfordert die Auswahl eines anderen SDK-Repositories oder
die Angabe eines nicht-leeren Umgebungs-Overrides vor dem Start des Builds eine
aktuelle Administrator-Sitzung sowie einen dauerhaften Audit-Intent.
Quellskripte und Umgebungseinstellungen für Git, Paketmanager oder Interpreter
können Code als OS-Benutzer des Controllers ausführen. Das Audit protokolliert
die Namen der Umgebungsvariablen, niemals deren Werte. Ein leeres
Umgebungsobjekt stellt keinen Override dar. Betreiber können registrierte
Projekte weiterhin mit den committeten Quelleinstellungen und der bestehenden
Controller-Umgebung erstellen. Die lokale CLI arbeitet mit dem vorhandenen
Zugriff des aufrufenden OS-Benutzers; die Umgebungsvalidierung gilt dennoch.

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
erteilt keine Build-Berechtigung.

Der Build-Dialog in Console stellt dieselben Optionen unter **SDK-Quelle**
bereit. Reguläre Builds benötigen keine zusätzlichen Felder. CLI und Console
melden das ausgewählte Repository, die Ref und den exakten Commit im
Build-Fortschritt. Overrides werden zusammen mit der Build-Anfrage
aufgezeichnet, und das resultierende Manifest speichert das aufgelöste
Repository, den exakten Commit sowie jede erforderliche Ref. Console deaktiviert
Overrides ohne aktuellen Administratorzugriff oder wenn ein älterer Controller
keine Unterstützung meldet; diese Controller behalten ihr bisheriges Verhalten
bei der Quellenauswahl bei.
Zugangsdaten müssen im SSH-Agent oder Credential Helper von Git verbleiben;
URLs mit Passwörtern oder HTTP-Tokens werden bereits vor dem Protokollieren der
Anfrage abgelehnt.

Registry-Downloads verwenden die eigene Konfiguration, Authentifizierung und
den HTTP-Client von pnpm. Der saubere ausgewählte Workspace liefert
`pnpm-workspace.yaml` und `.npmrc`; die Benutzerkonfiguration liefert
Zugangsdaten, einschließlich benutzerspezifischer `tokenHelper`-Befehle.
Scope-Registries, TLS- und Proxy-Optionen folgen derselben Rangfolge wie die
Frozen-Installation. Die Download-Verifizierung führt niemals
Paket-Lifecycle-Hooks oder `.pnpmfile`-Hooks aus. Die ursprünglichen
komprimierten Bytes müssen dem committeten SHA-512 entsprechen, bevor ihr
Inhalt die Paketidentität belegen kann.

Führen Sie den Controller in einer regulären Umgebung ohne Git-Repository- oder
Objekt-Umleitungen wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY` aus. Die
Quellverifizierung lehnt diese Overrides ab, da sie ändern können, welches
Repository geprüft wird. Der Release-Executor erbt umgebende
Umgebungsvariablen. Eine interne Registry-Anfrage, die das Entfernen eines
Schlüssels erfordert, wird vor dem Start eines Workers abgelehnt; eine
partielle Umgebung wird nicht als isolierte Prozessumgebung behandelt.
Git-Credential-Helper und die SSH-Konfiguration bleiben verfügbar.

### Aus lokalen Quellen erstellen {#build-from-local-sources}

Der lokale Git-Checkout des registrierten Projekts liefert dessen ausgewählten
Commit; ein erreichbarer Projekt-Hosting-Dienst ist nicht erforderlich, um
diese lokalen Eingaben zu klonen. Verwenden Sie ein lokales SDK-Repository
explizit, wenn dessen Commit nur auf der Build-Maschine verfügbar ist:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Der Builder erstellt weiterhin saubere Klone, führt die Frozen-Installation
sowie die deklarierten Gates aus und verifiziert die Archivinhalte. Vorbereitete
Abhängigkeiten oder eine erreichbare Registry sind erforderlich; die Wahl von
lokalem Git macht fehlende Pakete nicht verfügbar. Bereiten Sie für einen
vollständig offline durchgeführten Build diese Abhängigkeiten und alle
Gate-Fixtures zuerst vor.

Die Quellveröffentlichung ist eine separate Beobachtung zur Build-Zeit. Ein
lokales Repository kann eine gültige Build-Eingabe sein, ohne remote
veröffentlicht worden zu sein. Ein Netzwerkfehler oder eine nicht verfügbare
Commit-Abstammung gilt als **nicht verifiziert**, nicht als Nachweis dafür,
dass ein Commit unveröffentlicht ist. Zwischengespeicherte
Remote-Tracking-Branches allein belegen keine Veröffentlichung. Die Richtlinie
`release.requireOnRemote` des Stacks entscheidet, ob für ein Deployment eine
bestätigte Remote-Veröffentlichung erforderlich ist. Wenn sie weggelassen wird
oder `false` ist, ist die Veröffentlichung keine Voraussetzung; ein Release
muss dennoch alle anderen Anforderungen erfüllen. Ein explizites `true` bleibt
durchgesetzt, auch für importierte Producer. Quell-Overrides überspringen weder
Gates noch Prüfsummenkontrollen oder diese Richtlinie. Diese Zustände geben
niemals an, wo eine Anwendung läuft. Die Offline-Nutzung setzt außerdem voraus,
dass die ausgewählten Quellen, Abhängigkeiten und deklarierten Gates in dieser
Umgebung verfügbar sind.

In Console identifizieren **Releases → Erstellt mit** und der CLI-Befehl
`omnitron release show` die Framework-Quelle und die Paketanzahl. Verwenden Sie
`--json` in der CLI, um die aufgezeichneten npm-Versionen und
Integritäts-Digests zu prüfen. Auf einem Remote-Stack erfordert ein
Registry-Release einen verifizierten Execution-Owner sowie ein kompatibles
Node-Ziel. Sein Anwendungs-SDK bleibt der exakte gepackte Graph, der vom
Producer identifiziert wurde; es muss nicht denselben SDK-Commit wie der Owner
teilen. Ein Backend-Upgrade allein kann einen älteren Owner für die Anwendungen
zuständig belassen.

Die Release-Zulassung bezieht native Nachweise über dieselben registrierten
SSH-Zugangsdaten, dieselbe Host-Verifizierung und denselben privaten
Netron-Endpunkt wie die Installation. Sie leitet die Kompatibilität nicht aus
der öffentlichen Daemon-Version ab und verlangt nicht, dass eine Anwendung das
SDK des Controllers verwendet. Die aktuelle Remote-Prüfung für verwaltete Owner
unterstützt Linux-systemd-Installationen; eine lokale Installation verifiziert
ihren residenten Owner und die native ausführbare Datei auf dem lokalen Host.
Ein geänderter Owner oder ein geänderter Controller-Grant macht den Nachweis
ungültig. Ein nicht verfügbarer Owner, ein unvollständiges Ziel oder ein
gekoppelter Daemon führt zu einer Ablehnung vor jeder Migration oder jedem
Anwendungsneustart. Beheben Sie die angegebene Bedingung und wiederholen Sie
die Release-Prüfung; das Ändern eines Build-Stempels stellt keine Kompatibilität
her.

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
Stacks ein. Das Deployment behält die Build-Verzeichnisse bei, die von
laufenden und gestoppten Gateways eingehängt sind, einschließlich älterer
Gateways, die einen Build direkt einhängen. Ein fehlender
`current-<project>-<stack>`-Link identifiziert keinen anderen Build: Der
ursprüngliche Mount bleibt vor der Aufbewahrungsbereinigung geschützt.
Bestehende Browser-Tabs behalten den Zugriff auf ihre inhaltsgehashten Assets,
wenn ein neuerer Build veröffentlicht wird.

`--keep-source` behält die Build-Klone nach erfolgreichem Abschluss bei.
`--skip-gates` protokolliert die Gates als nicht ausgeführt; dadurch entsteht
kein verifiziertes Release, das für einen Stack geeignet ist, der diese Gates
erfordert.

Um die bestehenden Prüfungen des Workspaces als Release-Gates auszuführen,
deklarieren Sie deren Skriptnamen in der `package.json` des Workspaces. Setzen
Sie beispielsweise `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`,
wenn beide Skripte vorhanden sind. Jedes wird der Reihe nach über `pnpm run`
ausgeführt. Ein fehlgeschlagenes oder unterbrochenes Skript belässt jedes
nachfolgende Gate mit der Markierung `not-run`. Verwenden Sie eine
Gate-Definition pro Workspace. Ein Projekt, das sowohl diese Liste als auch
`scripts/gates.mjs` bereitstellt, schlägt bei der Validierung fehl.

Prüfen Sie vor dem Deployment die Gate-Ergebnisse und die Artefaktliste. Das
Manifest beschreibt, was erstellt wurde; das Audit-Protokoll des Daemons
beschreibt, welches Release ein Stack übernommen hat.

## Verstehen, was gebaut wurde und was läuft {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build, der
auf mehreren Stacks bereitgestellt werden kann; das Bauen oder Herunterladen
startet noch keine Anwendungen. Halten Sie diese Beobachtungen getrennt:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Quell-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozesszustand, Anwendungsanzahl und Node-Erreichbarkeit |
| Zuletzt aufgezeichnetes Deployment | Der neueste `stack.start`-Audit-Eintrag für diesen Stack |
| Attestierung | Was Probes gemessen haben, auf welchem Stack und zu welchem Zeitpunkt |
| Git-Veröffentlichungs-Snapshot | Das zum Build-Zeitpunkt aufgezeichnete Ergebnis der Quellveröffentlichung; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**. **Deployment-Status** listet
die zugehörigen Stacks, deren Platzierung, die Anzahl laufender/konfigurierter Anwendungen sowie das zuletzt aufgezeichnete
Deployment auf. Dieselbe Ansicht erscheint in den Release- und Stack-Details. Stack- und Release-Links
verbinden diese Ansichten miteinander. Die Artefaktliste zählt den Speicherplatz auf dem Controller
innerhalb des ausgewählten Projektfilters. Sie gibt nicht die Anzahl aktiver Deployments an.
**Hohe Host-Last** erfasst, wenn der Fünf-Minuten-Load-Average eines Build-Hosts nach Abschluss der Prüfungen
über der Anzahl seiner CPU-Kerne lag; Gate-Ergebnisse bleiben davon getrennt.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6` zwei
konfigurierte Stacks, bei denen nur der Remote-Stack läuft. Ein historisches Release neben
`test` beweist nicht, dass diese Prozesse nach späteren Updates noch denselben Build verwenden.
Aktualisierte Owner melden verifizierte Startbelege: Die Release-ID, der ursprüngliche Manifest-SHA-256,
der Artefakt-SHA-256, die Launch-ID und der Verifizierungszeitpunkt werden bei jeder Prozessbeobachtung
mitgeführt. Die Console zeigt **Launch-Release verifiziert** nur dann an, wenn jede beobachtete
laufende Anwendung über vollständige, konsistente Startnachweise verfügt. Fehlende Peers,
ältere Owner, widersprüchliche Manifeste und gemischte Releases bleiben explizit sichtbar. Ein Beleg
identifiziert das beim Start zugelassene Artefakt; er überprüft nicht fortlaufend bereits
in den Speicher geladenen Code. Leiten Sie die Startidentität niemals aus dem letzten Audit-Eintrag,
einem Verzeichnisnamen oder einem Build-Cache-Marker ab. Ein nicht erreichbarer Node oder eine fehlgeschlagene
Inventaranfrage bleibt unbekannt – nicht gestoppt oder leer. Startbelege vertrauen dem Node,
seinem Prozess-Owner und dem lokalen Dateisystem; sie sind keine signierten Remote-Attestierungen
gegen einen kompromittierten Host oder einen anderen Prozess mit denselben Betriebssystem-Benutzerrechten.

Der Owner meldet zudem die aktuelle `generation` der Anwendung, unabhängig von
der `launchId` ihres Belegs. Der gemeinsame Reader verlangt, dass diese übereinstimmen, wenn der
Owner eine Generation liefert. Dies umfasst Thread-Worker, Prozess-Pools und
reine Worker-Anwendungen, die keine einzelne Haupt-PID haben; `pid: null` bedeutet nicht,
dass eine solche Anwendung gestoppt wurde. Ein Austausch eines Kindprozesses macht den aktuellen Beleg ungültig.
Bei installierten Anwendungen wiederholt der automatische Austausch vor dem Spawnen die ursprüngliche Verifizierung
der ausführbaren Datei und der Loader-Umgebung. Sobald sich die Mitgliedschaft stabilisiert hat, prüft der
Owner das installierte Release erneut und bestätigt nur exakt die aktiven
Supervisor-Kindprozesse und Pool-Worker, die während dieser gesamten Prüfung beobachtet wurden. Eine geänderte
Datei, eine fehlgeschlagene Zulassung, ein fehlender Worker oder ein gleichzeitiger Stopp belässt den Grund
explizit auf **nicht gemeldet**. Normales Worker-Recycling kann daher wieder einen verifizierten
Beleg erlangen, ohne die gesamte Anwendung neu zu starten. Eine teilweise abgeschlossene Größenänderung
kann die tatsächlichen Mitglieder bestätigen; Bereitschaft und angeforderte Worker-Anzahl bleiben
getrennte Beobachtungen.

Eine veraltete oder fehlerhaft formatierte Generation lässt sich durch eine positive PID nicht retten. Ältere
Owner ohne Generation behalten ihre PID-basierte Auswertung bei; Anwendungen ohne
Haupt-PID bleiben **nicht gemeldet**, bis ein aktualisierter Owner ihren Start beobachten kann.
Ein Backend-Update allein kann diesen fehlenden Nachweis nicht erzeugen. Bei verteilten
Stacks trägt jede physische Replik ihre eigene Generation und ihren eigenen Beleg; eine aggregierte
Zeile ersetzt niemals eine nicht verfügbare Replik.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Dieser schreibgeschützte Befehl verwendet dasselbe Modell wie die Console. Exit-Code `0` bedeutet, dass die verfügbaren
Beobachtungen den Bericht vollständig auflösen; `2` bedeutet unvollständige Nachweise, einschließlich eines
nicht gemeldeten aktuellen Releases oder nicht verfügbarem Verlauf bzw. Inventar; `1` bedeutet einen Befehlsfehler.
Die JSON-Ausgabe trennt `inventory`, `history` und `runningRelease` pro Stack.
Das ältere JSON von `list` und `show` behält aus Kompatibilitätsgründen `deployedOn` bei und kennzeichnet
dessen Bedeutung mit `deploymentEvidence: "audit-history"`.

Wenn Startnachweise fehlen oder sich eine Installation möglicherweise geändert hat, verwenden Sie **Installierte
Dateien inspizieren** in der Deployment-Status-Zeile des Stacks oder `--inspect-installed` in
der CLI. Dies ist ein expliziter, schreibgeschützter Vorgang, der auch Viewern zur Verfügung steht; er läuft niemals
während des Status-Pollings und startet niemals Anwendungen neu. Der Node bindet seinen
Lesevorgang an frische Owner-Beobachtungen des Prozesses, der Startzeit und des Einstiegspunkts
und hasht anschließend die aufbewahrten Archive sowie den aktuellen Bootstrap. Der Controller gleicht
den SHA-256-Wert **und die Byte-Anzahl** des Archivs mit jedem passenden Projektmanifest ab.

Das Ergebnis trennt ein aufbewahrtes Basis-Release von installierten Modifikationen. Ein
geänderter Bootstrap oder ein anderer gemeldeter Framework-Build gilt als **modifiziert**. Wiederverwendete
Artefakte können zu mehreren Releases passen: Alle Kandidaten bleiben als mehrdeutig sichtbar.
Ein übereinstimmender Bootstrap ist nur eine Teilprüfung der Installation; andere Dateien und der geladene
Arbeitsspeicher sind damit nicht nachgewiesen. Festplattenbeobachtungen erzeugen niemals Startbelege.
Fehlende Archive, nicht unterstützte Node-Backends, nicht verfügbare Build-Stempel, Katalogfehler
und Änderungen während der Inspektion bleiben explizit sichtbar, anstatt zu einer
falschen Übereinstimmung zu werden. JSON fügt eine separate Sammlung `installed` hinzu, ohne
`runningRelease` zu verändern; Modifikationen, Mehrdeutigkeiten oder eine unvollständige Inspektion beenden den Befehl ebenfalls mit Exit-Code `2`.

Die Inspektion ist begrenzt: ein Scan pro Node, maximal 32 Anwendungs-Handles, acht
Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiveingabe pro Node.
Archiv-Subprozesse haben eine Frist von zehn Sekunden und eine begrenzte Ausgabe; die
Festplattenarbeit des Nodes hat eine Frist von 45 Sekunden. Ein Stack inspiziert höchstens 16 Nodes mit vier
gleichzeitigen Anfragen und meldet alle Nodes, die wegen des Zeitbudgets ausgeschlossen wurden. Größere
Installationen oder fehlende Quellen erfordern eine separate Integritätsuntersuchung. Vom Viewer werden
keine Dateipfade, Umgebungsvariablen oder Archivinhalte akzeptiert.

Die neutrale Kennzeichnung **Verlauf: test** steht für ein aufgezeichnetes Deployment. **Git:
Veröffentlichung aufgezeichnet** bedeutet, dass das Manifest ein positives Ergebnis der Quellveröffentlichung
aufgezeichnet hat. **Git: unveröffentlichte Quelle** bedeutet, dass ein negatives Ergebnis aufgezeichnet wurde, einschließlich
einer explizit lokalen Quelle. **Git: unverifiziert** bedeutet, dass der Builder keine
Veröffentlichung feststellen konnte. Diese Kennzeichnungen beschreiben Quellnachweise, nicht die Ausführung auf
localhost, den Upload-Status im Artifact-Store oder die aktuelle Verfügbarkeit eines Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origins ab. Zwischengespeicherte Remote-Refs
allein können eine Veröffentlichung nicht belegen. Ältere Manifeste behalten die schwächere
Remote-Tracking-Beobachtung ihres Builders bei; ein Upgrade der Console verstärkt
diese Belege nicht und schreibt sie nicht um. Führen Sie einen erneuten Build durch, um die neue Beobachtung zu erhalten.
Die bestehende Stack-Richtlinie `requireOnRemote` wertet weiterhin das aufgezeichnete
Ergebnis aus, sodass ein Upgrade angeheftete Releases oder ein Rollback nicht stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace bei. Der Deployment-Status verknüpft
diesen Namespace mit dem kanonischen Projekt/Stack und wählt den neuesten Eintrag aus.
Widersprüchliche Einträge oder ungültige Zeitstempel bleiben als explizite Unsicherheit sichtbar; es ist keine zusätzliche
Projektregistrierung erforderlich.

Der browser-sichere Einstiegspunkt `@omnitron-dev/omnitron/release-reading` exportiert
`readReleaseDeploymentState`, `stackDeploymentHistory` und
`readSourcePublication` für andere Clients. Er kombiniert die bestehenden Stack- und
Audit-APIs, ohne etwas zu provisionieren, zu starten, zu stoppen oder bereitzustellen.

## Abhängigkeitsidentität {#dependency-identity}

Führen Sie für die lokale SDK-Entwicklung `omnitron sdk init` aus, um den verwalteten pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides werden im Entwicklungsprofil vom Consumer-Workspace aus aufgelöst, einschließlich transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte Pakete oder `omnitron sdk vendored` für eingecheckte Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides.
Es fragt pnpm nach den effektiven Overrides, validiert den Paketnamen jedes Archivs
und zeichnet dessen Version sowie den SHA-256-Wert in `BUNDLE.json` auf. Das Ziel installiert
exakt dieselben Bytes. Ein fehlendes Archiv oder ein Archiv außerhalb seines Quell-Workspace
lässt den Build fehlschlagen, anstatt stillschweigend das veröffentlichte Paket auszuwählen. Die Kopie wird
vor Abschluss des Bundles erneut verifiziert; wird ein Archiv während des Packens verändert,
schlägt der Build fehl. Archivinhalte, Auflösungskonfiguration und Lockfiles fließen ebenfalls
in den Anwendungs-Build-Cache ein, einschließlich Ersetzungen mit derselben Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden dasselbe Override wie transitive
Consumer. Registry-Versions-Overrides bleiben ebenfalls erhalten. Plattformspezifische Binärdateien
werden auf dem Zielsystem installiert; ein macOS-`node_modules`-Verzeichnisbaum wird niemals nach
Linux kopiert. Aktualisieren Sie nach der Veröffentlichung einer Abhängigkeit auf npm deren Version und Lockfile,
entfernen Sie das lokale Archiv-Override und verifizieren Sie vor dem Deployment eine saubere Installation.

### Eine Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie bei einem koordinierten Xec- oder Kysera-Release jede exakte Version mit dem
gespeicherten SHA-512-Wert des Publishers. Ein akzeptierter Upload, ein Distribution-Tag und ein
herunterladbarer Tarball können zu unterschiedlichen Zeitpunkten sichtbar werden. Laden Sie anhand des Paketnamens
und der exakten Version aus einem frischen Cache herunter, um denselben Index wie bei einer
Installation zu nutzen. Wenn dieser Lesevorgang `ETARGET` zurückgibt, nachdem npm den Upload akzeptiert hat, behalten Sie den
ursprünglichen Beleg und wiederholen Sie den Lesevorgang, während sich der Registry-Index aktualisiert.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Vergleichen Sie den SHA-512-Wert der heruntergeladenen Bytes sowohl mit der Registry-Integrität
als auch mit dem Vorbereitungsbeleg. Sobald der gesamte Batch übereinstimmt, aktualisieren Sie die
Manifeste und das Lockfile gemeinsam. Beschränken Sie jede Ausnahme für das Mindestalter eines Releases
auf eine exakte, verifizierte Paketversion. Führen Sie zwei Builds aus separaten
sauberen Checkouts mit derselben Node-Programmdatei, pnpm-Version und demselben Zielsystem aus.
Vergleichen Sie die Runtime, die Anwendungsarchive und die statischen Assets und testen Sie anschließend
die Zulassung der entstandenen Archive gegen die Ziel-Runtime. Aktive Release-Registrierungen
verweisen weiterhin auf ihre ursprünglichen Digests.

### Eine Remote-Übertragung verfolgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie
`omnitron --json stack progress <project> [stack]` aus. Jeder Remote-Stack-Start
weist der Provisionierung und Auslieferung über alle zugehörigen Nodes hinweg eine Operations-ID zu.
Klappen Sie **Übertragungsdetails** auf, um diese ID, den Zeitstempel oder das ausgewählte Release zu kopieren.
Zwei Stacks, die sich einen Host und einen Anwendungsnamen teilen, erhalten getrennte Beobachtungen.
Der neueste Bericht für jeden Stack, jeden Node und jede Anwendung wird im Arbeitsspeicher des
Controllers gehalten. Ein früherer Controller liefert möglicherweise Berichte ohne Workspace-Identität.
Die Console hält diese hinter einem expliziten Steuerelement. Nutzen Sie **Audit** für aufgezeichnete
Starts und **Releases** als Nachweis dafür, welches Artefakt ein Prozess geladen hat.

## Verknüpfte Quell-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können sich einen benachbarten Omnitron-Checkout teilen. Der Release-Builder
reproduziert dieses relative Layout mit sauberen Klonen angehefteter Commits.
Anwendungs-Tooling kann dieselbe Validierung über den reinen Node-Einstiegspunkt
`@omnitron-dev/omnitron/source-layout` nutzen:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planner lehnt mehrere externe Quell-Wurzelverzeichnisse, Nicht-Workspace-Ziele und
Layouts ab, die aus dem isolierten Build-Verzeichnis ausbrechen. Das Tooling muss außerdem prüfen, dass die
installierten Links und Paketmanifeste existieren. Veröffentlichte Abhängigkeiten benötigen kein
Layout mit benachbartem Checkout. Ersetzen Sie diese Validierung nicht durch eine zulässige Anzahl an
Links: Das Hinzufügen eines Framework-Moduls ändert nichts daran, ob ein Layout reproduzierbar ist.

## Bereitgestelltes System verifizieren {#verify-the-deployed-system}

Eine Attestierung protokolliert, welche Messwerte Probes für ein Release auf einem benannten Stack erfasst haben. Ein erfolgreicher Build allein belegt noch nicht, dass die bereitgestellte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die release-eigenen Probes auf dem Node des Stacks bereit und führt sie unter dessen Deployment-Lease aus. Das Projekt liefert die jeweilige Probe-Implementierung. Der Daemon protokolliert die Ergebnisse sowie die Herkunft der Probe-Quellen.

Um stattdessen ein bereits erfasstes Ergebnis zu übermitteln:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie genau einen Eingabemodus: `--on-node` oder `--from`. Der Daemon prüft die Aktualität der Attestierung anhand der Deployment-Historie. Ein protokollierter Probe-Fehlschlag bleibt ein Fehlschlag; das Speichern des Ergebnisses macht daraus kein bestandenes Gate.

## Ein Release zwischen Maschinen übertragen {#move-a-release-between-machines}

Konfigurieren Sie `releaseStore` in der Daemon-Konfiguration und legen Sie die zugehörigen Zugangsdaten im Vault ab. Die Übertragungsbefehle nutzen den Artifact Store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Ein Pull prüft das empfangene Release, bevor es lokal verfügbar gemacht wird. `--root <dir>` ändert das lokale Release-Stammverzeichnis. `push --repair` schreibt Objekte neu, wenn ein Store als beschädigt erkannt wurde; dies ist ein expliziter Reparaturvorgang.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einzelner S3-Bucket kann Builder auf verschiedenen Maschinen bedienen. Verwenden Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Für einen an Loopback gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit seinem lokalen Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zum selben Bucket hinzu. Omnitron nutzt Xec, um für jede Übertragung einen privaten Weiterleitungs-Socket zu öffnen. CLI, Build-Jobs und Console verwenden dieselbe Konfiguration.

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

Das SSH-Dienstkonto benötigt lediglich eine lokale Weiterleitung zur deklarierten numerischen Loopback-Adresse und dem angegebenen Port. Beschränken Sie seinen Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent Forwarding, PTYs und Remote Forwarding deaktiviert. Ein verschlüsselter privater Schlüssel kann einen Vault-Eintrag in `ssh.passphrase` benennen. Prüfen Sie vor dem Aktivieren der Route den SSH-Server-Fingerprint über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Beschränken Sie Schreibrechte auf die Objekte des jeweiligen Projekts und gewähren Sie Lesern nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Build a release**, um das konfigurierte Ziel anzuzeigen. Diese Prüfung liest die Konfiguration aus. Bestätigen Sie die tatsächliche Zustellung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host per Pull abrufen und den SHA-256-Hash des Index vergleichen. Eine geschlossene SSH-Route bricht die Übertragung ab. Durch Wiederholen des Vorgangs wird der S3-Index geprüft. Loopback-Endpunkte auf verschiedenen Maschinen sprechen getrennte Dienste an, sofern die Route nicht konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Format-2-Indizes in einen gemeinsam genutzten Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store unabhängige Schreib-Zugangsdaten für das Präfix jedes Projekts sowie schreibgeschützte Zugangsdaten für dessen Consumer aus. Gewähren Sie Schreibern bedingtes PUT und GET auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein Arbeitsprofil zuweisen. Ein Leser muss beim Schreiben scheitern, ein Builder muss beim Schreiben in das Präfix eines anderen Projekts scheitern und ein anonymer GET-Aufruf eines bekannten Index muss fehlschlagen. Vergleichen Sie den tatsächlichen Index-Digest und die Archiv-Bytes nach einem Pull auf jedem beteiligten Host sowie nach einer unterbrochenen Übertragung.

Ein reines OpenSSH-Weiterleitungskonto kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie Unix-Socket- und Reverse-Forwarding, Agent Forwarding, X11 sowie PTY-Zuweisung für dieses Konto. Stellen Sie pro Node einen eigenen Schlüssel aus und machen Sie die autorisierten öffentlichen Schlüssel für das Konto lesbar. Überprüfen Sie die wirksame `sshd -T -C`-Richtlinie und testen Sie sowohl ein erlaubtes als auch ein abgewiesenes Ziel. Bewahren Sie SSH- und S3-Zugangsdaten in den jeweiligen Node-Vaults auf.

Prüfen Sie sowohl den Security-Support des S3-Servers als auch dessen Kompatibilität mit bedingten Schreibvorgängen (Conditional Writes). Das archivierte MinIO-Community-Image vom September 2025 akzeptiert gefälschte Schreibvorgänge mit unsigniertem Trailer unter den im Hersteller-Advisory dokumentierten Bedingungen. Ein isolierter Bucket und ein privates Netzwerk verifizieren keine Request-Signatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` meldet `prune`, was entfernt werden würde. Ein ausgeführtes Prune schützt Releases, die in den neuesten Deployment-Einträgen genannt sind. Ist diese Historie nicht verfügbar oder besitzt ein protokolliertes Release keine Identität, verweigert ein regulär ausgeführtes Prune den Vorgang. Dieser Schutz attestiert nicht die aktuelle Prozessidentität; bewahren Sie Wiederherstellungsartefakte explizit auf und untersuchen Sie Out-of-Band-Deployments vor dem Löschen.

Das Aufbewahren eines Artefakts ist nur ein Teil der Wiederherstellung. Eine frühere Anwendung muss weiterhin mit dem aktuellen Schema kompatibel sein. Siehe [Produktionsreife](../deployment/production-readiness.md).

## Integration von Projekt-Tools {#project-tool-integration}

Anwendungsspezifische Probes und Konto-Tools gehören in das Anwendungs-Repository. Omnitron stellt Node-Transport, Deployment-Koordination und Container-Adressen bereit.

Die Container-Umgebung verwendet `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` und `<PROJECT>_GATEWAY_CONTAINER`. Der Namensraum leitet sich vom registrierten Projektnamen ab, in Großbuchstaben und mit Unterstrichen anstelle von Satzzeichen. Die Werte verwenden das tatsächliche Container-Präfix des Stacks. Ein Projekt namens `sample` erhält daher `SAMPLE_PG_CONTAINER`, selbst wenn seine Container ein benutzerdefiniertes Präfix nutzen.

Dieser Vertrag ermöglicht es, dass eine private Anwendung als Integrationstestumgebung dient, ohne dass ihre Identität Teil des Frameworks wird.

Operator-seitige TypeScript-Tools können `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und `StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations` importieren. Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus Browser-Bundles heraus und lassen Sie den Daemon die Transport-Zugangsdaten in seinem Vault aufbewahren. Die reguläre CLI und die Console-Pipelines bleiben die Schnittstelle zum Ausführen und Nachverfolgen von Deployments.

### Deployment-Quittung verifizieren {#deployment-target}

Eine Pipeline kann nach dem Bereitstellen eines Builds erfolgreich abgeschlossen werden. Um festzustellen, ob sie auch die vorgesehene Anwendung aktiviert hat, prüfen Sie das gespeicherte Ziel und die Ausführungsquittung getrennt. Die Hilfsfunktionen in `@omnitron-dev/omnitron/deployment-target` beantworten drei Fragen.

| Frage | Prüfung |
| --- | --- |
| Ist dies die vorgesehene Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem einzelnen, bedingungslosen Xec-Schritt ohne Wiederholungsversuche oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss zum Schritt passen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Run- und Pipeline-IDs, die erwartete Definitionsrevision, das Ziel sowie einen optionalen Review-Digest. Ein parametrisierter Run kann sich nicht qualifizieren. |
| Wurde die Aktivierung gemeldet? | `deploymentConfirmed` erfordert den Erfolg für den Run und den einzelnen Xec-Schritt, den Exit-Code null sowie eine abschließende JSON-Zeile, die nur `status: "confirmed"` und das passende `deployment` enthält. |

Verwenden Sie `checkedDeploymentCatalog` für die ersten beiden Ergebnisse einer bereichsbeschränkten Ermittlung (Scoped Discovery). Die Funktion weist nicht zugehörige Zeilen älterer Controller zurück, die den Bereich ignorieren. Eine gespeicherte Route erteilt keine Berechtigung. Für den aktuellen Prozessstatus folgen Sie [dem laufenden Release](#understand-what-is-built-and-what-is-running).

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
| `omnitron release prune` | Aufbewahrungsbereinigung vorschauen oder anwenden |

Verwenden Sie `--help` bei einem Befehl, um dessen vollständigen Optionsumfang anzuzeigen.

## Vorbereiten, ohne das laufende Release zu beschädigen {#prepare-without-damaging-the-running-release}

Die Remote-Anwendungsinstallation verwendet ein separates Verzeichnis, das durch Paketversion und Artifact-Digest identifiziert wird. Die erneute Installation einer Paketversion leert nicht das aktuell laufende Verzeichnis. Eine fehlgeschlagene Übertragung, Archivvalidierung oder Zielprüfung lässt bestehende Anwendungsdateien unverändert. Geprüfte Releases installieren niemals Pakete bei der Ankunft. Der explizite Legacy-Pfad für Entwicklungs-Bundles verfügt über eigene Installations- und Engine-Prüfungen; er dient nicht als Fallback für ein abgelehntes geprüftes Release.

Der Installationsbeleg (Installation Receipt) erfasst das unveränderte Anwendungs-SDK und die Nutzlast, Producer- und Consumer-Identitäten, das exakte Ausführungsziel sowie die physische Owner-Bindung. Die Wiederverwendung des Belegs eines anderen Owners wird selbst dann abgelehnt, wenn die SDK-Bytes übereinstimmen. Die Vorbereitung wertet kein Anwendungsmodul aus. Ein installierter Eintrag muss seine Belegprüfung vor der Bootstrap-Introspektion oder Skriptausführung bestehen; ein fehlender oder geänderter Beleg kann ihn nicht stillschweigend in eine Entwicklungs-App umwandeln.

Auf jedem Node müssen alle ausgewählten Artifacts erfolgreich installiert und migriert werden, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird kein Kandidat auf diesem Node aktiviert. Zuvor erfolgreiche Migrationen wurden möglicherweise bereits festgeschrieben (committed): Dies ist keine Transaktion über Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schemaänderungen und verifizierte Datenbank-Backups.

Die Veröffentlichung behält Definitionen von Anwendungen außerhalb des ausgewählten Deployments bei, aktualisiert die Release-Pfade des expliziten Host-Upgrade-Contracts unter Beibehaltung seiner Hooks und schreibt private Boot-Dateien über atomares Ersetzen von Dateien. Ein privater Registrierungs-Snapshot auf dem Node unterstützt die Wiederherstellung der vorherigen Konfiguration nach einem Veröffentlichungs- oder Registrierungsfehler. Eine Veröffentlichung mehrerer Dateien kann unterbrochen werden; der Host-Upgrade-Preflight lehnt inkonsistente Konfigurationen ab. Die Wiederherstellung der Konfiguration allein beweist nicht, dass laufende Prozesse zurückgesetzt wurden; prüfen Sie den Anwendungszustand und das Deployment-Ergebnis.

### Vor dem laufenden Checkout bauen {#published-source}

Angenommen, ein sauberer registrierter Checkout muss auf Revision A bleiben, während sein veröffentlichter Branch für Revision B bereit ist. Für eine `xec update stack-auto`-Operation fügen Sie in einer separaten privaten Policy ein `publishedSource`-Objekt unter `builder` ein. Es akzeptiert genau drei Felder.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständiger SHA von A. Der ausgecheckte Branch, seine lokale Branch-Ref und HEAD müssen übereinstimmen. |
| `commit` | Vollständiger SHA von B, einem anderen Commit, der von A abstammt. Die lokale Remote-Tracking-Ref und der vom Remote gemeldete Branch müssen beide auf B zeigen. |
| `remoteSha256` | Kleingeschriebener SHA-256-Hash der genehmigten Fetch-URL ohne abschließenden Zeilenumbruch. Das Remote muss genau eine Fetch-URL und eine identische Push-URL haben. |

Der Aussteller (Issuer) erstellt einen sauberen Snapshot aus der verifizierten Tracking-Ref und belässt den registrierten Checkout sowie dessen Abhängigkeiten unverändert. Eine Änderung an einer der beiden Revisionen oder am Remote vor dem Versand blockiert das Update. Behalten Sie dieselbe Policy für Prüfung, Vorbereitung, Aktivierung und Abgleich (Reconciliation) nach einer verlorenen Antwort bei. Eine spätere Branch-Änderung gibt keine Auskunft darüber, ob eine versendete Operation ausgeführt wurde. Prüfen Sie deren Beleg, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen Branch zu folgen. Für ein Backend-Handoff verifizieren Sie separat alle [historischen Mount-Belege](./backend-handoff.md#historical-mounts).

### Ein Gateway bereitstellen, während die alte Website Traffic bedient {#prepare-gateway}

Fordern Sie bei einem direkten Gateway das Staging während der **ersten** Files-Auslieferung an. Stoppen Sie ausgehend von einem gebauten Controller-Checkout mit einer geprüften Anwendungs-Policy bei der Vorbereitung, um das Ergebnis vor dem Umschalten zu inspizieren.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidaten-Baum, während die ursprüngliche Website live bleibt. Eine bestehende Vorbereitung behält ihre ursprünglichen Eingaben bei. Bei der Aktivierung prüft der `preserve`-Übergang die laufende Infrastruktur sowie die geprüften Quell- und Zielbäume. Eine Rückkehr prüft zusätzlich die ausgewählte Generation.

Wenn das Release ein bestehendes OpenResty-Modul ändert, müssen beide Peers `--stage-gateway-lua` unterstützen. Geben Sie dieses Flag bei der ersten Vorbereitung zusammen mit `--stage-direct-gateway` an. Im eingehängten Verzeichnisbaum darf sich nur eine reguläre `lua/<name>.lua`-Datei mit dem Modus `0644` ändern. Das Verzeichnis muss im selben Gateway-Container schreibgeschützt (read-only) eingehängt bleiben.

Während des beibehaltenen Stopps verifiziert der Empfänger die eingehängten Bytes, testet die Konfiguration und erlaubt genau einen Reload nach der Validierung. Er muss stabile Ersatz-Worker unter demselben Master-Prozess beobachten. Falls eine Antwort fehlt oder Worker abweichen, bewahren Sie beide Builds, das Stopp-Protokoll und das Journal des Empfängers auf. Gleichen Sie die Operation vor jeder weiteren Aktion ab. Wiederholen Sie den Reload nicht.

`omnitron fleet publish-assets` bewahrt unveränderliche öffentliche Assets separat auf. Wählen Sie eine Node-ID oder `--local` und übergeben Sie `--request` mit dem Owner und den fixierten Quell-Inventaren. Der Beleg meldet hinzugefügte und wiederverwendete Dateien. So bleiben ältere gehashte Chunks für Browser über einen Wechsel hinweg verfügbar.

Das Deployment-Protokoll verwendet drei versteckte Empfänger-Befehle. `omnitron fleet stage-static` verifiziert einen hochgeladenen Baum, `omnitron fleet select-static` prüft oder schaltet den direkten Selektor um, und `omnitron fleet gateway-operation` verarbeitet eine genehmigte Veröffentlichung. Führen Sie den geprüften Deployment-Workflow aus, statt diese Worker manuell aufzurufen. Siehe die [Host-Upgrade-Anleitung](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/HOST-UPGRADES.md).

### Den nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das ausliefernde Inventar mit der Konfiguration, die ein neuer Daemon von der Festplatte laden würde. Fehlende Anwendungen oder veraltete Release-Pfade lassen den Preflight fehlschlagen, bevor der Daemon gestoppt wird. Das tatsächliche Node-Executable eines geforkten Daemons wird erfasst und für den kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts zu verändern. Systemd-Upgrades bewahren die Runtime-Bindung der erfassten Unit. Anwendungsspezifische Health-Checks müssen nach der Wiederherstellung bestanden werden.

Neue Nodes ohne Runtime verwenden standardmäßig Node 22.23.4. Bestehende Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die Engine-Kompatibilität der Anwendung und verwenden Sie eine explizit eingegrenzte Runtime- oder Supervisor-Konfiguration, wenn Sie einen Host aktualisieren, auf dem andere Software läuft.
